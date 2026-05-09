import * as cheerio from "cheerio";
import * as fs from "fs";
import * as dotenv from "dotenv";
dotenv.config();

const RELA_URL = process.env.RELA_URL;
const RELA_USERNAME = process.env.RELA_USERNAME;
const RELA_PASSWORD = process.env.RELA_PASSWORD;

function buildCookieHeader(cookies) { return cookies.map(c => c.split(";")[0]).join("; "); }
function extractCookies(headers, existing) {
  const nc = [...existing];
  for (const s of (headers.getSetCookie?.() || [])) {
    const n = s.split("=")[0];
    const i = nc.findIndex(c => c.startsWith(n + "="));
    if (i >= 0) nc[i] = s; else nc.push(s);
  }
  return nc;
}
function extractFields($) {
  return {
    vs: $('input[name="__VIEWSTATE"]').val() || "",
    ev: $('input[name="__EVENTVALIDATION"]').val() || "",
    vsg: $('input[name="__VIEWSTATEGENERATOR"]').val() || "",
  };
}
function decodeHref(h) { return (h||"").replace(/&#39;/g,"'").replace(/&amp;/g,"&"); }
function extractPB(h) {
  const m = decodeHref(h).match(/__doPostBack\('([^']+)','([^']*)'\)/);
  return m ? { t: m[1], a: m[2] } : null;
}
async function postBack(url, $p, et, ea, cookies) {
  const f = extractFields($p);
  const fa = $p("form#aspnetForm").attr("action") || url;
  const pu = new URL(fa, url).href;
  const form = new URLSearchParams();
  form.append("__VIEWSTATE", f.vs); form.append("__VIEWSTATEGENERATOR", f.vsg);
  form.append("__EVENTVALIDATION", f.ev); form.append("__EVENTTARGET", et); form.append("__EVENTARGUMENT", ea || "");
  const r = await fetch(pu, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: buildCookieHeader(cookies) }, body: form.toString(), redirect: "follow" });
  cookies = extractCookies(r.headers, cookies);
  return { html: await r.text(), cookies, url: r.url };
}

async function login() {
  const loginUrl = `${RELA_URL}/Access/Login.aspx`;
  const gr = await fetch(loginUrl, { redirect: "manual" });
  let cookies = extractCookies(gr.headers, []);
  const gh = await gr.text();
  const $g = cheerio.load(gh);
  const f = extractFields($g);
  const ui = $g('input[type="text"]').filter((_,e)=>($g(e).attr("name")||"").toLowerCase().includes("user")).first();
  const pi = $g('input[type="password"]').first();
  const lb = $g('input[type="submit"]').filter((_,e)=>($g(e).attr("name")||"").toLowerCase().includes("login")).first();
  const fd = new URLSearchParams();
  fd.append("__VIEWSTATE", f.vs); fd.append("__VIEWSTATEGENERATOR", f.vsg); fd.append("__EVENTVALIDATION", f.ev);
  fd.append(ui.attr("name"), RELA_USERNAME); fd.append(pi.attr("name"), RELA_PASSWORD); fd.append(lb.attr("name"), lb.attr("value"));
  const lr = await fetch(loginUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: buildCookieHeader(cookies) }, body: fd.toString(), redirect: "manual" });
  cookies = extractCookies(lr.headers, cookies);
  let loc = lr.headers.get("location");
  while (loc) { const r = await fetch(new URL(loc, RELA_URL).href, { headers: { Cookie: buildCookieHeader(cookies) }, redirect: "manual" }); cookies = extractCookies(r.headers, cookies); loc = r.headers.get("location"); }
  return cookies;
}

async function navigateToList(cookies) {
  const mr = await fetch(`${RELA_URL}/Main/Ascx.aspx`, { headers: { Cookie: buildCookieHeader(cookies) }, redirect: "follow" });
  cookies = extractCookies(mr.headers, cookies);
  const $m = cheerio.load(await mr.text());
  const sl = $m("a").filter((_,e)=>$m(e).text().trim()==="Startseite").first();
  const sp = extractPB(sl.attr("href")||"");
  const sr = await postBack(mr.url, $m, sp.t, sp.a, cookies); cookies = sr.cookies;
  const $s = cheerio.load(sr.html);
  const el = $s("a").filter((_,e)=>$s(e).text().includes("Eingelagerte Rads")).first();
  const ep = extractPB(el.attr("href")||"");
  const er = await postBack(sr.url, $s, ep.t, ep.a, cookies); cookies = er.cookies;
  return { html: er.html, url: er.url, cookies };
}

async function searchPlate(plate, listHtml, listUrl, cookies) {
  const filterData = `Kennzeichen\t${plate}|SelectedItem\t1`;
  const filterUrl = `${RELA_URL}/Actions/Filter.ashx`;
  
  // Apply filter
  await fetch(filterUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: buildCookieHeader(cookies) }, body: `Filter=${encodeURIComponent(filterData)}`, redirect: "follow" });
  
  // Submit form to get filtered results
  const $list = cheerio.load(listHtml);
  const f = extractFields($list);
  const fa = $list("form#aspnetForm").attr("action") || listUrl;
  const submitUrl = new URL(fa, listUrl).href;
  const sf = new URLSearchParams();
  sf.append("__VIEWSTATE", f.vs); sf.append("__VIEWSTATEGENERATOR", f.vsg); sf.append("__EVENTVALIDATION", f.ev);
  const psf = $list("select[id*='lbxPageSize']").attr("name");
  if (psf) sf.append(psf, "200");
  
  const sr = await fetch(submitUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: buildCookieHeader(cookies) }, body: sf.toString(), redirect: "follow" });
  cookies = extractCookies(sr.headers, cookies);
  const resultHtml = await sr.text();
  
  // Reset filter
  await fetch(filterUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: buildCookieHeader(cookies) }, body: `Filter=${encodeURIComponent(`Kennzeichen\t{-1}|SelectedItem\t1`)}`, redirect: "follow" });
  
  return { html: resultHtml, url: sr.url, cookies };
}

function parseResults(html) {
  const $ = cheerio.load(html);
  const results = [];
  const seen = new Set();
  
  // Count all rows and OpenScreen links
  const allRows = $("tr").length;
  const osLinks = html.match(/OpenScreen/g)?.length || 0;
  console.log(`   Total rows: ${allRows}, OpenScreen occurrences: ${osLinks}`);
  
  $("tr").each((_, el) => {
    const $row = $(el);
    const allCells = $row.find("> td");
    
    const rowHtml = $.html(el).replace(/&#39;/g, "'");
    const osMatch = rowHtml.match(/OpenScreen\('([^']+)'\)/);
    if (!osMatch) return;
    
    // Log rows that have OpenScreen but get filtered
    const rpLink = $row.find("a[onclick*='OpenScreen']").first();
    const rp = rpLink.text().trim();
    
    if (allCells.length < 5) {
      console.log(`   Row with OpenScreen skipped: cells=${allCells.length}, rp="${rp}"`);
      return;
    }
    
    if (!rp) {
      console.log(`   Row with OpenScreen skipped: empty reifenpass, cells=${allCells.length}`);
      return;
    }
    
    // More relaxed Reifenpass pattern: 3-4 uppercase letters optionally followed by a digit
    if (!/^[A-Z]{3,4}\d?$/.test(rp)) {
      console.log(`   Row with OpenScreen skipped: bad reifenpass pattern "${rp}", cells=${allCells.length}`);
      return;
    }
    
    const key = `${rp}-${osMatch[1]}`;
    if (seen.has(key)) return;
    seen.add(key);
    
    // Extract license plate from all cells
    let plate = "";
    allCells.each((_, c) => {
      if (plate) return;
      const $c = $(c);
      if ($c.find("a[onclick*='OpenScreen']").length > 0) return;
      const divs = $c.find("div");
      divs.each((_, d) => {
        if (plate) return;
        const t = $(d).text().trim();
        if (/^[A-Z]{2}\s+\d{1,6}$/.test(t)) plate = t;
      });
    });
    
    results.push({ rp, plate, detailId: osMatch[1], cells: allCells.length });
  });
  
  return results;
}

async function main() {
  console.log("=== Full Debug: Rela Search ===\n");
  
  console.log("1. Logging in...");
  let cookies = await login();
  console.log("   OK\n");
  
  console.log("2. Navigating to Eingelagerte Radsätze...");
  let list = await navigateToList(cookies);
  cookies = list.cookies;
  console.log(`   OK, page size: ${list.html.length}\n`);
  
  // Save initial list for analysis
  fs.writeFileSync("/tmp/rela-initial-list.html", list.html);
  
  // Parse the initial list to see what's there
  console.log("   Initial list parse:");
  const initialParsed = parseResults(list.html);
  console.log(`   Found ${initialParsed.length} entries in initial list`);
  for (const p of initialParsed.slice(0, 5)) {
    console.log(`   -> ${p.rp} | ${p.plate} | cells=${p.cells}`);
  }
  console.log();
  
  const plates = ["ZH 5231", "ZH 957963", "ZH 29282"];
  
  for (const plate of plates) {
    console.log(`3. Searching for ${plate}...`);
    
    // IMPORTANT: Always re-navigate to get fresh ViewState
    console.log("   Re-navigating to list...");
    list = await navigateToList(cookies);
    cookies = list.cookies;
    
    const result = await searchPlate(plate, list.html, list.url, cookies);
    cookies = result.cookies;
    
    console.log(`   Response size: ${result.html.length}`);
    console.log(`   Contains plate text: ${result.html.includes(plate)}`);
    
    // Save for analysis
    fs.writeFileSync(`/tmp/rela-search-${plate.replace(/\s/g,"")}.html`, result.html);
    
    const parsed = parseResults(result.html);
    console.log(`   Parsed results: ${parsed.length}`);
    for (const p of parsed) {
      console.log(`   -> ${p.rp} | ${p.plate} | ${p.detailId}`);
    }
    console.log();
  }
}

main().catch(e => { console.error("FATAL:", e); process.exit(1); });
