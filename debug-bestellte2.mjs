// Debug script to explore the Rela "Bestellte Radsätze" page
// Uses the same login flow as relaClient.ts
import * as cheerio from 'cheerio';
import * as fs from 'fs';

const RELA_URL = process.env.RELA_URL || 'https://rela.sdnord.de/S4490-R524.RelaWeb';
const RELA_USERNAME = process.env.RELA_USERNAME;
const RELA_PASSWORD = process.env.RELA_PASSWORD;

if (!RELA_USERNAME || !RELA_PASSWORD) {
  console.error('Missing RELA_USERNAME or RELA_PASSWORD');
  process.exit(1);
}

const baseUrl = RELA_URL.replace(/\/$/, '');
let cookies = [];

function buildCookieHeader() {
  return cookies.map(c => c.split(';')[0]).join('; ');
}

function extractCookies(headers) {
  const setCookies = headers.getSetCookie?.() || [];
  for (const sc of setCookies) {
    const name = sc.split('=')[0];
    const idx = cookies.findIndex(c => c.startsWith(name + '='));
    if (idx >= 0) cookies[idx] = sc;
    else cookies.push(sc);
  }
}

function extractAspNetFields($) {
  return {
    viewState: $('input[name="__VIEWSTATE"]').val() || '',
    eventValidation: $('input[name="__EVENTVALIDATION"]').val() || '',
    viewStateGenerator: $('input[name="__VIEWSTATEGENERATOR"]').val() || '',
  };
}

function decodeHref(href) {
  return (href || '').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function extractPostBack(href) {
  const decoded = decodeHref(href);
  const match = decoded.match(/__doPostBack\('([^']+)','([^']*)'\)/);
  if (!match) return null;
  return { target: match[1], argument: match[2] };
}

async function doPostBack(url, $page, eventTarget, eventArgument) {
  const fields = extractAspNetFields($page);
  const formAction = $page('form#aspnetForm').attr('action') || url;
  const postUrl = new URL(formAction, url).href;

  const form = new URLSearchParams();
  form.append('__VIEWSTATE', fields.viewState);
  form.append('__VIEWSTATEGENERATOR', fields.viewStateGenerator);
  form.append('__EVENTVALIDATION', fields.eventValidation);
  form.append('__EVENTTARGET', eventTarget);
  form.append('__EVENTARGUMENT', eventArgument || '');

  const resp = await fetch(postUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: buildCookieHeader(),
    },
    body: form.toString(),
    redirect: 'follow',
  });
  extractCookies(resp.headers);
  const html = await resp.text();
  return { html, url: resp.url };
}

async function login() {
  console.log('=== Step 1: Login ===');
  const loginUrl = `${baseUrl}/Access/Login.aspx`;
  
  const getResp = await fetch(loginUrl, { redirect: 'manual' });
  extractCookies(getResp.headers);
  const getHtml = await getResp.text();
  const $get = cheerio.load(getHtml);
  const fields = extractAspNetFields($get);

  // Find login fields dynamically
  const userInput = $get('input[type="text"]').filter((_, el) => {
    const name = ($get(el).attr('name') || '').toLowerCase();
    return name.includes('username') || name.includes('user');
  }).first();
  const pwdInput = $get('input[type="password"]').first();
  const loginBtn = $get('input[type="submit"], input[type="image"]').filter((_, el) => {
    const name = ($get(el).attr('name') || '').toLowerCase();
    const val = ($get(el).attr('value') || '').toLowerCase();
    return name.includes('login') || val.includes('login') || val.includes('anmelden');
  }).first();

  const userFieldName = userInput.attr('name') || 'ctl00$ctl00$PageContent$cphMain$logApplication$UserName';
  const pwdFieldName = pwdInput.attr('name') || 'ctl00$ctl00$PageContent$cphMain$logApplication$Password';
  const loginBtnName = loginBtn.attr('name') || 'ctl00$ctl00$PageContent$cphMain$logApplication$LoginButton';
  const loginBtnValue = loginBtn.attr('value') || 'Login';

  console.log('  Fields:', { userFieldName, pwdFieldName, loginBtnName });

  const formData = new URLSearchParams();
  formData.append('__VIEWSTATE', fields.viewState);
  formData.append('__VIEWSTATEGENERATOR', fields.viewStateGenerator);
  formData.append('__EVENTVALIDATION', fields.eventValidation);
  formData.append(userFieldName, RELA_USERNAME);
  formData.append(pwdFieldName, RELA_PASSWORD);
  formData.append(loginBtnName, loginBtnValue);

  const postResp = await fetch(loginUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: buildCookieHeader(),
    },
    body: formData.toString(),
    redirect: 'manual',
  });
  extractCookies(postResp.headers);
  console.log('  Login response:', postResp.status);

  // Follow redirects
  let loc = postResp.headers.get('location');
  while (loc) {
    const nextUrl = new URL(loc, baseUrl).href;
    const r = await fetch(nextUrl, {
      headers: { Cookie: buildCookieHeader() },
      redirect: 'manual',
    });
    extractCookies(r.headers);
    loc = r.headers.get('location');
  }
  console.log('  Login complete');
}

async function navigateToStartseite() {
  console.log('\n=== Step 2: Navigate to Startseite ===');
  const mainUrl = `${baseUrl}/Main/Ascx.aspx`;
  const mainResp = await fetch(mainUrl, {
    headers: { Cookie: buildCookieHeader() },
    redirect: 'follow',
  });
  extractCookies(mainResp.headers);
  const mainHtml = await mainResp.text();
  const $main = cheerio.load(mainHtml);

  const startseiteLink = $main('a').filter((_, el) => {
    return $main(el).text().trim() === 'Startseite';
  }).first();

  if (!startseiteLink.length) {
    console.error('  Startseite link not found!');
    return null;
  }

  const pb = extractPostBack(startseiteLink.attr('href') || '');
  if (!pb) {
    console.error('  Startseite PostBack not parsable!');
    return null;
  }

  const result = await doPostBack(mainResp.url, $main, pb.target, pb.argument);
  console.log('  Startseite loaded');
  
  // Save for analysis
  fs.writeFileSync('/tmp/rela-startseite.html', result.html);
  
  return { $: cheerio.load(result.html), url: result.url };
}

async function navigateToBestellte($start, startUrl) {
  console.log('\n=== Step 3: Navigate to Bestellte Radsätze ===');
  
  // Find ALL links and look for "Bestellte"
  const allLinks = [];
  $start('a').each((_, el) => {
    const text = $start(el).text().trim();
    const href = $start(el).attr('href') || '';
    if (text.includes('Rads') || text.includes('estellt') || text.includes('ingelager') || text.includes('orbereitet')) {
      allLinks.push({ text, href: href.substring(0, 100) });
    }
  });
  console.log('  Relevant links found:', allLinks);

  // Find the "Bestellte Radsätze" link
  const bestellteLink = $start('a').filter((_, el) => {
    return $start(el).text().includes('Bestellte Rads');
  }).first();

  if (!bestellteLink.length) {
    console.error('  "Bestellte Radsätze" link not found!');
    return null;
  }

  const pb = extractPostBack(bestellteLink.attr('href') || '');
  if (!pb) {
    console.error('  Bestellte PostBack not parsable!');
    return null;
  }

  console.log('  PostBack target:', pb.target);
  const result = await doPostBack(startUrl, $start, pb.target, pb.argument);
  
  // Save for analysis
  fs.writeFileSync('/tmp/rela-bestellte.html', result.html);
  console.log('  Bestellte Radsätze loaded, saved to /tmp/rela-bestellte.html');
  
  return { $: cheerio.load(result.html), url: result.url };
}

async function analyzePage($, label) {
  console.log(`\n=== Analyzing: ${label} ===`);
  
  // Check for table rows with data
  const dataRows = $('tr').filter((_, row) => {
    const tds = $(row).find('> td');
    return tds.length > 5;
  });
  console.log('  Data rows:', dataRows.length);
  
  // Print headers (first row with th or bold)
  const headers = [];
  $('th').each((_, el) => {
    const text = $(el).text().trim();
    if (text) headers.push(text);
  });
  if (headers.length) {
    console.log('  Headers:', headers.join(' | '));
  }
  
  // Print first 5 data rows
  dataRows.slice(0, 5).each((i, row) => {
    const cells = [];
    $(row).find('> td').each((_, td) => {
      const text = $(td).text().trim().replace(/\s+/g, ' ').substring(0, 40);
      if (text) cells.push(text);
    });
    console.log(`  Row ${i}: ${cells.join(' | ')}`);
  });
  
  // Check for OpenScreen links
  let openScreenCount = 0;
  $('a').each((_, el) => {
    const href = decodeHref($(el).attr('href') || '');
    if (href.includes('OpenScreen')) openScreenCount++;
  });
  console.log('  OpenScreen links:', openScreenCount);
  
  // Check for filter fields
  const filters = [];
  $('input[type="text"]').each((_, el) => {
    const id = $(el).attr('id') || '';
    const name = $(el).attr('name') || '';
    if (id.includes('txt') || name.includes('txt')) {
      filters.push(name || id);
    }
  });
  if (filters.length) console.log('  Filter fields:', filters);
  
  // Check for page size
  $('select').each((_, el) => {
    const id = $(el).attr('id') || '';
    if (id.includes('PageSize') || id.includes('pageSize')) {
      const opts = [];
      $(el).find('option').each((_, opt) => opts.push($(opt).attr('value')));
      console.log('  PageSize options:', opts);
    }
  });
  
  // Check column structure by looking at first data row cells
  if (dataRows.length > 0) {
    const firstRow = dataRows.first();
    const cellCount = firstRow.find('> td').length;
    console.log('  Cells per row:', cellCount);
    
    // Check for links in cells
    firstRow.find('> td').each((i, td) => {
      const links = $(td).find('a');
      if (links.length) {
        const href = decodeHref(links.first().attr('href') || '');
        const text = links.first().text().trim();
        console.log(`  Cell ${i} has link: "${text}" -> ${href.substring(0, 80)}`);
      }
    });
  }
}

async function main() {
  try {
    await login();
    const startResult = await navigateToStartseite();
    if (!startResult) return;
    
    const bestellteResult = await navigateToBestellte(startResult.$, startResult.url);
    if (!bestellteResult) return;
    
    await analyzePage(bestellteResult.$, 'Bestellte Radsätze');
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err.stack);
  }
}

main();
