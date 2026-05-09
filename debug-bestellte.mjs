// Debug script to explore the Rela "Bestellte Radsätze" page
import * as cheerio from 'cheerio';

const RELA_URL = process.env.RELA_URL;
const RELA_USERNAME = process.env.RELA_USERNAME;
const RELA_PASSWORD = process.env.RELA_PASSWORD;

if (!RELA_URL || !RELA_USERNAME || !RELA_PASSWORD) {
  console.error('Missing RELA env vars');
  process.exit(1);
}

const baseUrl = RELA_URL.replace(/\/$/, '');
const cookieJar = new Map();

function parseCookies(headers) {
  const setCookies = headers.getSetCookie?.() || [];
  for (const sc of setCookies) {
    const [pair] = sc.split(';');
    const [name, ...rest] = pair.split('=');
    cookieJar.set(name.trim(), rest.join('=').trim());
  }
}

function getCookieHeader() {
  return [...cookieJar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function fetchPage(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    redirect: 'manual',
    headers: { ...opts.headers, Cookie: getCookieHeader() },
  });
  parseCookies(res.headers);
  return res;
}

function getFormFields($) {
  const fields = {};
  $('input[type="hidden"]').each((_, el) => {
    const name = $(el).attr('name');
    const value = $(el).attr('value') || '';
    if (name) fields[name] = value;
  });
  return fields;
}

async function login() {
  console.log('=== Step 1: GET login page ===');
  const loginRes = await fetchPage(`${baseUrl}/Main/login.aspx`);
  const loginHtml = await loginRes.text();
  const $ = cheerio.load(loginHtml);
  
  // Find login field names dynamically
  const userField = $('input[type="text"][id*="UserName"]').attr('name');
  const passField = $('input[type="password"][id*="Password"]').attr('name');
  const loginBtn = $('input[type="submit"][id*="Login"]').attr('name');
  
  console.log('Login fields:', { userField, passField, loginBtn });
  
  const formFields = getFormFields($);
  formFields[userField] = RELA_USERNAME;
  formFields[passField] = RELA_PASSWORD;
  formFields[loginBtn] = 'Anmelden';
  
  console.log('=== Step 2: POST login ===');
  const body = new URLSearchParams(formFields).toString();
  const postRes = await fetchPage(`${baseUrl}/Main/login.aspx`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  console.log('Login response:', postRes.status, postRes.headers.get('location'));
  
  if (postRes.status >= 300 && postRes.status < 400) {
    const loc = postRes.headers.get('location');
    if (loc) {
      const followUrl = loc.startsWith('http') ? loc : `${baseUrl}${loc.startsWith('/') ? '' : '/Main/'}${loc}`;
      await fetchPage(followUrl);
    }
  }
}

async function navigateToStartseite() {
  console.log('\n=== Step 3: GET Ascx.aspx ===');
  const ascxRes = await fetchPage(`${baseUrl}/Main/Ascx.aspx`);
  const ascxHtml = await ascxRes.text();
  const $ = cheerio.load(ascxHtml);
  
  // Find Startseite PostBack target
  const formFields = getFormFields($);
  const formAction = $('form').attr('action') || './Ascx.aspx';
  
  // Find the Startseite link
  let startseiteTarget = '';
  $('a').each((_, el) => {
    const href = $(el).attr('href') || '';
    const text = $(el).text().trim();
    if (text === 'Startseite' || href.includes('lbtnStartseite')) {
      const match = href.match(/__doPostBack\('([^']+)'/);
      if (match) startseiteTarget = match[1];
    }
  });
  
  console.log('Startseite target:', startseiteTarget);
  
  if (startseiteTarget) {
    formFields['__EVENTTARGET'] = startseiteTarget;
    formFields['__EVENTARGUMENT'] = '';
    
    console.log('\n=== Step 4: POST Startseite ===');
    const actionUrl = `${baseUrl}/Main/${formAction.replace('./', '')}`;
    const postRes = await fetchPage(actionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(formFields).toString(),
    });
    const startHtml = await postRes.text();
    return cheerio.load(startHtml);
  }
  return $;
}

async function navigateToBestellte($start) {
  // Find "Bestellte Radsätze" link
  let bestellteTarget = '';
  $start('a').each((_, el) => {
    const href = $start(el).attr('href') || '';
    const text = $start(el).text().trim();
    if (text.includes('Bestellte Rads') || text.includes('Bestellte')) {
      const match = href.match(/__doPostBack\('([^']+)'/);
      if (match) bestellteTarget = match[1];
      console.log(`Found link: "${text}" -> target: ${match?.[1] || 'N/A'}`);
    }
  });
  
  if (!bestellteTarget) {
    console.log('No "Bestellte Radsätze" link found. Looking for all links...');
    $start('a').each((_, el) => {
      const text = $start(el).text().trim();
      const href = $start(el).attr('href') || '';
      if (text && (text.includes('Rads') || text.includes('estellt') || text.includes('ingelager'))) {
        console.log(`  Link: "${text}" -> ${href.substring(0, 80)}`);
      }
    });
    return null;
  }
  
  const formFields = getFormFields($start);
  const formAction = $start('form').attr('action') || './Ascx.aspx';
  formFields['__EVENTTARGET'] = bestellteTarget;
  formFields['__EVENTARGUMENT'] = '';
  
  console.log('\n=== Step 5: POST Bestellte Radsätze ===');
  const actionUrl = `${baseUrl}/Main/${formAction.replace('./', '')}`;
  const postRes = await fetchPage(actionUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(formFields).toString(),
  });
  const bestellteHtml = await postRes.text();
  
  // Save HTML for analysis
  const fs = await import('fs');
  fs.writeFileSync('/tmp/rela-bestellte.html', bestellteHtml);
  console.log('Saved HTML to /tmp/rela-bestellte.html');
  
  return cheerio.load(bestellteHtml);
}

async function analyzeBestelltePage($) {
  if (!$) {
    console.log('No page to analyze');
    return;
  }
  
  console.log('\n=== Analyzing Bestellte Radsätze page ===');
  
  // Check title
  const title = $('title').text();
  console.log('Title:', title);
  
  // Check for table
  const tables = $('table');
  console.log('Tables found:', tables.length);
  
  // Look for the data table (gridview/gvList)
  let dataTable = null;
  tables.each((_, table) => {
    const id = $(table).attr('id') || '';
    if (id.includes('gv') || id.includes('grid') || id.includes('List')) {
      console.log(`  Data table found: id="${id}"`);
      dataTable = $(table);
    }
  });
  
  // Check for column headers
  const headers = [];
  $('th, .HeaderStyle td, tr:first-child td[style*="bold"]').each((_, el) => {
    const text = $(el).text().trim();
    if (text) headers.push(text);
  });
  console.log('Headers:', headers.join(' | '));
  
  // Check for data rows
  const rows = $('tr').filter((_, row) => {
    const tds = $(row).find('> td');
    return tds.length > 5;
  });
  console.log('Data rows found:', rows.length);
  
  // Parse first few rows
  rows.slice(0, 3).each((i, row) => {
    const cells = [];
    $(row).find('> td').each((_, td) => {
      cells.push($(td).text().trim().substring(0, 30));
    });
    console.log(`  Row ${i}: ${cells.join(' | ')}`);
  });
  
  // Check for OpenScreen links (detail links)
  const openScreenLinks = [];
  $('a[href*="OpenScreen"]').each((_, el) => {
    openScreenLinks.push($(el).text().trim());
  });
  console.log('OpenScreen links:', openScreenLinks.length, openScreenLinks.slice(0, 5));
  
  // Check for page size selector
  const pageSize = $('select[id*="PageSize"], select[id*="pageSize"]');
  if (pageSize.length) {
    const options = [];
    pageSize.find('option').each((_, opt) => {
      options.push($(opt).attr('value'));
    });
    console.log('PageSize options:', options);
  }
  
  // Check form action
  const formAction = $('form').attr('action');
  console.log('Form action:', formAction);
  
  // Check for filter fields
  $('input[type="text"]').each((_, el) => {
    const id = $(el).attr('id') || '';
    const name = $(el).attr('name') || '';
    if (id.includes('txt') || name.includes('txt')) {
      console.log(`  Filter field: id="${id}" name="${name}"`);
    }
  });
}

async function main() {
  try {
    await login();
    const $start = await navigateToStartseite();
    const $bestellte = await navigateToBestellte($start);
    await analyzeBestelltePage($bestellte);
  } catch (err) {
    console.error('Error:', err.message);
  }
}

main();
