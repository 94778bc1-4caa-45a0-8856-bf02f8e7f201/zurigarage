/**
 * Rela Partner System Client
 * Handles web scraping of the ASP.NET WebForms Rela tire storage system.
 * Supports: login, search by license plate, get wheel set details, set delivery date.
 *
 * Navigation flow (discovered via reverse-engineering):
 * 1. Login → POST to /Access/Login.aspx (dynamic field names)
 * 2. GET /Main/Ascx.aspx → empty shell with menu
 * 3. PostBack "Startseite" → overview page with Eingelagerte Radsätze link
 * 4. PostBack "Eingelagerte Radsätze" → list page (Radsatzübersicht)
 * 5. Filter via AJAX POST to /Actions/Filter.ashx + form submit
 * 6. Detail via GET /Go.aspx?Id=Autohaus.300.Radsatzuebersicht.Form|{id}
 */
import * as cheerio from "cheerio";
import { ENV } from "./_core/env";

// ---- Types ----

export interface RelaWheelSet {
  /** Reifenpass code (e.g. ALRK) */
  reifenpass: string;
  /** Order number */
  orderNumber: string;
  /** License plate */
  licensePlate: string;
  /** Vehicle ID number */
  vehicleIdNr: string;
  /** Vehicle brand */
  brand: string;
  /** Vehicle model */
  model: string;
  /** Customer number in Rela */
  customerNumber: string;
  /** Rim type (Leichtmetall, Stahl) */
  rimType: string;
  /** Tire type (Winter, Sommer) */
  tireType: string;
  /** Number of tires */
  tireCount: number;
  /** Storage date */
  storedDate: string;
  /** Delivery date (if set) */
  deliveryDate: string;
  /** Status text */
  status: string;
  /** Customer note */
  note: string;
  /** Detail page ID (e.g. "Autohaus.300.Radsatzuebersicht.Form|11818") */
  detailCm: string;
  /** Individual tire details */
  tires: RelaTireDetail[];
}

export interface RelaOrderedWheelSet {
  /** Row number */
  rowNumber: number;
  /** Reifenpass code (e.g. ALG270846) */
  reifenpass: string;
  /** License plate */
  licensePlate: string;
  /** Vehicle description */
  vehicle: string;
  /** Customer/Automobilist number */
  customerNumber: string;
  /** Abgeholt date (pickup date) */
  abgeholtDate: string;
  /** Lagerfristende (storage deadline) */
  lagerfristende: string;
  /** Liefertermin (delivery date) */
  liefertermin: string;
  /** Bestellt by (who ordered) */
  bestelltVon: string;
  /** Status icons (e.g. "angefordert", "Datenpflege erfolgt") */
  statusIcons: string[];
  /** Tire type code (e.g. "TS", "KA") */
  tireTypeCode: string;
  /** Dimension (e.g. "R20") */
  dimension: string;
  /** Detail ID for Liefertermin.Form page */
  lieferterminDetailId: string;
  /** Detail ID for Radsatzuebersicht.Form page (from checkbox span) */
  radsatzDetailId: string;
}

export interface RelaTireDetail {
  position: string;
  brand: string;
  profile: string;
  dimension: string;
  dotNumber: string;
  winterMarking: string;
  treadDepth: string;
}

// ---- Session Management ----

interface RelaSession {
  cookies: string[];
  /** The URL of the Radsatzübersicht list page (after navigation) */
  listPageUrl: string;
  /** The HTML of the list page (for form submission) */
  listPageHtml: string;
  expiresAt: number;
}

let cachedSession: RelaSession | null = null;

// Cache for tire types by reifenpass (persists across requests)
const tireTypeCache = new Map<string, string>();

function getBaseUrl(): string {
  return ENV.relaUrl || "https://rela.sdnord.de/S4490-R524.RelaWeb";
}

function buildCookieHeader(cookies: string[]): string {
  return cookies
    .map((c) => c.split(";")[0])
    .join("; ");
}

function extractCookies(headers: Headers, existing: string[]): string[] {
  const newCookies = [...existing];
  const setCookies = headers.getSetCookie?.() || [];
  for (const sc of setCookies) {
    const name = sc.split("=")[0];
    const idx = newCookies.findIndex((c) => c.startsWith(name + "="));
    if (idx >= 0) newCookies[idx] = sc;
    else newCookies.push(sc);
  }
  return newCookies;
}

function extractAspNetFields($: cheerio.CheerioAPI): {
  viewState: string;
  eventValidation: string;
  viewStateGenerator: string;
} {
  return {
    viewState: $('input[name="__VIEWSTATE"]').val() as string || "",
    eventValidation: $('input[name="__EVENTVALIDATION"]').val() as string || "",
    viewStateGenerator: $('input[name="__VIEWSTATEGENERATOR"]').val() as string || "",
  };
}

function decodeHref(href: string): string {
  return (href || "").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

function extractPostBack(href: string): { target: string; argument: string } | null {
  const decoded = decodeHref(href);
  const match = decoded.match(/__doPostBack\('([^']+)','([^']*)'\)/);
  if (!match) return null;
  return { target: match[1], argument: match[2] };
}

async function doPostBack(
  url: string,
  $page: cheerio.CheerioAPI,
  eventTarget: string,
  eventArgument: string,
  cookies: string[]
): Promise<{ html: string; cookies: string[]; url: string }> {
  const fields = extractAspNetFields($page);
  const formAction = $page("form#aspnetForm").attr("action") || url;
  const postUrl = new URL(formAction, url).href;

  const form = new URLSearchParams();
  form.append("__VIEWSTATE", fields.viewState);
  form.append("__VIEWSTATEGENERATOR", fields.viewStateGenerator);
  form.append("__EVENTVALIDATION", fields.eventValidation);
  form.append("__EVENTTARGET", eventTarget);
  form.append("__EVENTARGUMENT", eventArgument || "");

  const resp = await fetch(postUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(cookies),
    },
    body: form.toString(),
    redirect: "follow",
  });
  cookies = extractCookies(resp.headers, cookies);
  const html = await resp.text();
  return { html, cookies, url: resp.url };
}

// ---- Login & Navigation ----

/**
 * Login to Rela and navigate to the "Eingelagerte Radsätze" list page.
 * Multi-step process:
 * 1. POST login credentials
 * 2. GET /Main/Ascx.aspx (shell page)
 * 3. PostBack "Startseite" (overview page)
 * 4. PostBack "Eingelagerte Radsätze" (list page)
 */
async function loginAndNavigateToList(): Promise<RelaSession> {
  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/Access/Login.aspx`;

  // ===== Step 1: GET login page =====
  const getResp = await fetch(loginUrl, { redirect: "manual" });
  let cookies = extractCookies(getResp.headers, []);
  const getHtml = await getResp.text();
  const $get = cheerio.load(getHtml);
  const fields = extractAspNetFields($get);

  // Dynamically find login form field names
  const userInput = $get('input[type="text"]').filter((_, el) => {
    const name = ($get(el).attr("name") || "").toLowerCase();
    return name.includes("username") || name.includes("user") || name.includes("txtuser");
  }).first();
  const pwdInput = $get('input[type="password"]').first();
  const loginBtn = $get('input[type="submit"], input[type="image"]').filter((_, el) => {
    const name = ($get(el).attr("name") || "").toLowerCase();
    const val = ($get(el).attr("value") || "").toLowerCase();
    return name.includes("login") || val.includes("login") || val.includes("anmelden");
  }).first();

  const userFieldName = userInput.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$UserName";
  const pwdFieldName = pwdInput.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$Password";
  const loginBtnName = loginBtn.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$LoginButton";
  const loginBtnValue = loginBtn.attr("value") || "Login";

  // ===== Step 2: POST login =====
  const formData = new URLSearchParams();
  formData.append("__VIEWSTATE", fields.viewState);
  formData.append("__VIEWSTATEGENERATOR", fields.viewStateGenerator);
  formData.append("__EVENTVALIDATION", fields.eventValidation);
  formData.append(userFieldName, ENV.relaUsername);
  formData.append(pwdFieldName, ENV.relaPassword);
  formData.append(loginBtnName, loginBtnValue);

  const postResp = await fetch(loginUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(cookies),
    },
    body: formData.toString(),
    redirect: "manual",
  });
  cookies = extractCookies(postResp.headers, cookies);

  // Follow all redirects from login
  let loc = postResp.headers.get("location");
  if (!loc) {
    const respHtml = await postResp.text();
    if (respHtml.includes("LoginButton") || respHtml.includes("logApplication")) {
      throw new Error("Rela Login fehlgeschlagen - Zugangsdaten prüfen");
    }
  }
  while (loc) {
    const nextUrl = new URL(loc, baseUrl).href;
    const r = await fetch(nextUrl, {
      headers: { Cookie: buildCookieHeader(cookies) },
      redirect: "manual",
    });
    cookies = extractCookies(r.headers, cookies);
    loc = r.headers.get("location");
  }

  // ===== Step 3: GET main page shell =====
  const mainUrl = `${baseUrl}/Main/Ascx.aspx`;
  const mainResp = await fetch(mainUrl, {
    headers: { Cookie: buildCookieHeader(cookies) },
    redirect: "follow",
  });
  cookies = extractCookies(mainResp.headers, cookies);
  const mainHtml = await mainResp.text();
  const $main = cheerio.load(mainHtml);

  if (mainHtml.includes("logApplication$UserName")) {
    throw new Error("Rela Login fehlgeschlagen - Session nicht gültig");
  }

  // ===== Step 4: PostBack "Startseite" =====
  const startseiteLink = $main("a").filter((_, el) => {
    return $main(el).text().trim() === "Startseite";
  }).first();

  if (!startseiteLink.length) {
    throw new Error("Rela Navigation: Startseite-Link nicht gefunden");
  }

  const startPb = extractPostBack(startseiteLink.attr("href") || "");
  if (!startPb) {
    throw new Error("Rela Navigation: Startseite-PostBack nicht parsbar");
  }

  const startResult = await doPostBack(mainResp.url, $main, startPb.target, startPb.argument, cookies);
  cookies = startResult.cookies;

  // ===== Step 5: PostBack "Eingelagerte Radsätze" =====
  const $start = cheerio.load(startResult.html);
  const eingelagertLink = $start("a").filter((_, el) => {
    return $start(el).text().includes("Eingelagerte Rads");
  }).first();

  if (!eingelagertLink.length) {
    throw new Error("Rela Navigation: Eingelagerte Radsätze-Link nicht gefunden");
  }

  const einPb = extractPostBack(eingelagertLink.attr("href") || "");
  if (!einPb) {
    throw new Error("Rela Navigation: Eingelagerte Radsätze-PostBack nicht parsbar");
  }

  const einResult = await doPostBack(startResult.url, $start, einPb.target, einPb.argument, cookies);
  cookies = einResult.cookies;

  if (!einResult.html.includes("Radsatz") && !einResult.html.includes("Kennzeichen")) {
    throw new Error("Rela Navigation: Radsatzübersicht nicht erreicht");
  }

  const session: RelaSession = {
    cookies,
    listPageUrl: einResult.url,
    listPageHtml: einResult.html,
    expiresAt: Date.now() + 12 * 60 * 1000,
  };

  cachedSession = session;
  console.log("[RelaClient] Successfully navigated to Radsatzübersicht");
  return session;
}

async function getSession(): Promise<RelaSession> {
  if (cachedSession && cachedSession.expiresAt > Date.now()) {
    return cachedSession;
  }
  return loginAndNavigateToList();
}

// ---- Search by License Plate ----

export async function searchByLicensePlate(
  licensePlate: string
): Promise<RelaWheelSet[]> {
  // CRITICAL: Always re-navigate to get a fresh list page with valid ViewState.
  // The ASP.NET ViewState becomes stale after a filter+submit cycle,
  // so reusing the cached HTML for subsequent searches causes empty results.
  const session = await loginAndNavigateToList();
  const baseUrl = getBaseUrl();

  // The Rela filter works via:
  // 1. AJAX POST to /Actions/Filter.ashx with filter parameters
  // 2. Form submit to reload the page with filtered data
  // Filter format: "Key\tValue|Key\tValue" (tab-separated key-value pairs, pipe-separated)

  const filterData = `Kennzeichen\t${licensePlate}|SelectedItem\t1`;

  // Step 1: POST filter to Filter.ashx
  const filterUrl = `${baseUrl}/Actions/Filter.ashx`;
  const filterResp = await fetch(filterUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(session.cookies),
    },
    body: `Filter=${encodeURIComponent(filterData)}`,
    redirect: "follow",
  });
  session.cookies = extractCookies(filterResp.headers, session.cookies);

  // Step 2: Submit the list page form to reload with filter applied
  const $list = cheerio.load(session.listPageHtml);
  const listFields = extractAspNetFields($list);
  const formAction = $list("form#aspnetForm").attr("action") || session.listPageUrl;
  const submitUrl = new URL(formAction, session.listPageUrl).href;

  const submitForm = new URLSearchParams();
  submitForm.append("__VIEWSTATE", listFields.viewState);
  submitForm.append("__VIEWSTATEGENERATOR", listFields.viewStateGenerator);
  submitForm.append("__EVENTVALIDATION", listFields.eventValidation);
  const pageSizeField = $list("select[id*='lbxPageSize']").attr("name");
  if (pageSizeField) {
    submitForm.append(pageSizeField, "200");
  }

  const submitResp = await fetch(submitUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(session.cookies),
    },
    body: submitForm.toString(),
    redirect: "follow",
  });
  session.cookies = extractCookies(submitResp.headers, session.cookies);
  const resultHtml = await submitResp.text();

  console.log(`[RelaClient] Search for "${licensePlate}": response ${submitResp.status}, size ${resultHtml.length}, contains plate: ${resultHtml.includes(licensePlate)}, contains OpenScreen: ${resultHtml.includes('OpenScreen')}`);

  // Step 3: Clear the filter (best-effort, not critical since we re-navigate each time)
  const resetFilterData = `Kennzeichen\t{-1}|SelectedItem\t1`;
  await fetch(filterUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(session.cookies),
    },
    body: `Filter=${encodeURIComponent(resetFilterData)}`,
    redirect: "follow",
  }).catch(() => {}); // Non-critical

  return parseWheelSetList(resultHtml, licensePlate);
}

// ---- Parse List Results ----

function parseWheelSetList(html: string, searchPlate: string): RelaWheelSet[] {
  const $ = cheerio.load(html);
  const results: RelaWheelSet[] = [];
  const normalizedSearch = searchPlate.replace(/\s+/g, "").toUpperCase();
  const seenReifenpass = new Set<string>();

  // The Rela list page has data rows with cells in this order:
  // 0: Row number
  // 1: Checkbox
  // 2: Status icons
  // 3: Reifenpass (link with OpenScreen) + Order number (div)
  // 4: Storage date (dd.MM.yyyy)
  // 5: Delivery date (if set)
  // 6: Status icons
  // 7: License plate (div) + Vehicle ID (div) + Brand/Model (italic div)
  // 8: Customer number (div) + Customer name (div)
  // 9+: Tire info, notes, etc.

  $("tr").each((_, el) => {
    const $row = $(el);
    const rowHtml = $.html(el);

    // Only process data rows with enough cells (skip header/action rows)
    const allCells = $row.find("> td");
    if (allCells.length < 5) return;

    // Find OpenScreen link (this is the Reifenpass detail link)
    const decoded = rowHtml.replace(/&#39;/g, "'");
    const openScreenMatch = decoded.match(/OpenScreen\('([^']+)'\)/);
    if (!openScreenMatch) return;
    const detailId = openScreenMatch[1];

    // Extract Reifenpass from the link text
    const reifenpassLink = $row.find("a[onclick*='OpenScreen']").first();
    const reifenpass = reifenpassLink.text().trim();
    // Reifenpass format: 2-4 uppercase letters, optionally followed by 1-2 digits (e.g. ALRK, ALQ5, ALQ3)
    if (!reifenpass || !/^[A-Z]{2,4}\d{0,2}$/.test(reifenpass)) return;

    // Deduplicate (some rows appear twice due to nested tables)
    const rowKey = `${reifenpass}-${detailId}`;
    if (seenReifenpass.has(rowKey)) return;
    seenReifenpass.add(rowKey);

    // Extract order number from the Reifenpass cell
    const reifenpassCell = reifenpassLink.closest("td");
    const orderNumber = reifenpassCell.find("div").first().text().trim();

    let licensePlate = "";
    let vehicleIdNr = "";
    let brand = "";
    let model = "";
    let customerNumber = "";
    let storedDate = "";
    let deliveryDate = "";

    allCells.each((_, c) => {
      const $cell = $(c);
      const divs = $cell.find("div");

      // Skip the Reifenpass cell (it contains the OpenScreen link)
      if ($cell.find("a[onclick*='OpenScreen']").length > 0) return;

      // License plate cell: contains a div with Swiss plate pattern (XX NNNN)
      // and an italic div with brand/model
      if (!licensePlate && divs.length >= 2) {
        const firstDivText = divs.first().text().trim();
        const hasItalic = $cell.find("div[style*='italic']").length > 0;

        // Swiss plates: 2 uppercase letters + space + 1-6 digits
        if (/^[A-Z]{2}\s+\d{1,6}$/.test(firstDivText) ||
            (/^[A-Z]{2}\d{1,6}$/.test(firstDivText) && hasItalic)) {
          licensePlate = firstDivText;
          const secondDiv = divs.eq(1);
          if (secondDiv.length) vehicleIdNr = secondDiv.text().trim();
          const modelDiv = $cell.find("div[style*='italic']").first();
          if (modelDiv.length) {
            const brandModel = modelDiv.text().trim();
            const parts = brandModel.split(/\s+/);
            brand = parts[0] || "";
            model = parts.slice(1).join(" ");
          }
        }
      }

      // Date cells: exactly dd.MM.yyyy
      const cellText = $cell.text().trim();
      const dateMatch = cellText.match(/^(\d{2}\.\d{2}\.\d{4})$/);
      if (dateMatch) {
        if (!storedDate) storedDate = dateMatch[1];
        else if (!deliveryDate) deliveryDate = dateMatch[1];
      }
    });

    // Customer number: find cell with 3-6 digit number that's not the plate cell
    if (!customerNumber) {
      allCells.each((_, c) => {
        const $cell = $(c);
        if ($cell.find("a[onclick*='OpenScreen']").length > 0) return;
        if ($cell.find("div[style*='italic']").length > 0) return;
        const divs = $cell.find("div");
        const firstDivText = divs.first().text().trim();
        if (/^\d{3,6}$/.test(firstDivText) && !customerNumber) {
          customerNumber = firstDivText;
        }
      });
    }

    // Filter: only include rows matching the search plate
    if (normalizedSearch) {
      const normalizedPlate = licensePlate.replace(/\s+/g, "").toUpperCase();
      if (normalizedPlate !== normalizedSearch) return;
    }

    results.push({
      reifenpass,
      orderNumber,
      licensePlate,
      vehicleIdNr,
      brand,
      model,
      customerNumber,
      rimType: "",
      tireType: "",
      tireCount: 4,
      storedDate,
      deliveryDate,
      status: "eingelagert",
      note: "",
      detailCm: detailId,
      tires: [],
    });
  });

  return results;
}

// ---- Get Wheel Set Details ----

export async function getWheelSetDetails(
  detailCm: string
): Promise<RelaWheelSet | null> {
  const session = await getSession();
  const baseUrl = getBaseUrl();

  // Navigate to detail page via Go.aspx?Id=...
  // detailCm is either:
  // - "Autohaus.300.Radsatzuebersicht.Form|11818" (new format from OpenScreen)
  // - A cm number (legacy format)
  let detailUrl: string;
  if (detailCm.includes("|") || detailCm.includes("Autohaus")) {
    detailUrl = `${baseUrl}/Go.aspx?Id=${encodeURIComponent(detailCm)}`;
  } else {
    detailUrl = `${baseUrl}/Main/Ascx.aspx?cm=${detailCm}`;
  }

  const resp = await fetch(detailUrl, {
    headers: { Cookie: buildCookieHeader(session.cookies) },
    redirect: "follow",
  });
  session.cookies = extractCookies(resp.headers, session.cookies);
  const html = await resp.text();

  return parseWheelSetDetail(html, detailCm);
}

function parseWheelSetDetail(
  html: string,
  detailCm: string
): RelaWheelSet | null {
  const $ = cheerio.load(html);

  const getValue = (idPart: string): string => {
    const el = $(`input[id*="${idPart}"], textarea[id*="${idPart}"]`).first();
    return (el.val() as string || "").trim();
  };

  const orderNumber = getValue("txtOrderNumb");
  const licensePlate = getValue("txtKFZ");
  const vehicleIdNr = getValue("txtFzg");
  const brand = getValue("txtMarke");
  const model = getValue("txtModell");
  const customerNumber = getValue("txtCustNumb");
  const note = getValue("txtKundenbemerkung") || getValue("txtBemerkung");

  if (!licensePlate && !orderNumber) return null;

  const titleText = $("body").text();
  // Reifenpass: 2-4 uppercase letters + optional 1-2 digits (e.g. ALRK, ALQ5, ALQ3)
  const reifenpassMatch = titleText.match(/Reifenpass:\s*([A-Z]{2,4}\d{0,2})/);
  const reifenpass = reifenpassMatch ? reifenpassMatch[1] : "";

  let rimType = "";
  let tireType = "";
  let tireCount = 4;
  let storedDate = "";
  let deliveryDate = "";

  $("td, th").each((_, el) => {
    const text = $(el).text().trim();
    const nextTd = $(el).next("td");
    const nextText = nextTd.text().trim();

    if (text === "Felgenart") rimType = nextText;
    if (text === "Reifenart") tireType = nextText;
    if (text === "Anzahl Reifen") tireCount = parseInt(nextText) || 4;
    if (text.includes("Eingelagert")) {
      const dateMatch = nextText.match(/(\d{2}\.\d{2}\.\d{4})/);
      if (dateMatch) storedDate = dateMatch[1];
    }
    if (text === "Liefertermin") {
      const dateMatch = nextText.match(/(\d{2}\.\d{2}\.\d{4})/);
      if (dateMatch) deliveryDate = dateMatch[1];
    }
  });

  const tires: RelaTireDetail[] = [];
  const positions = ["vorne links", "vorne rechts", "hinten links", "hinten rechts"];

  // Find the innermost table that has a header row with "vorne links"
  // The tire detail table has rows like: header | vorne links | vorne rechts | hinten links | hinten rechts
  // followed by: Marke | Pirelli | Pirelli | Pirelli | Pirelli
  const tireTable = $("table").filter((_, el) => {
    // Must be the innermost table (no nested tables with tire data)
    const directRows = $(el).find("> tbody > tr, > tr");
    const hasHeader = directRows.filter((_, r) => {
      const firstCell = $(r).find("> td, > th").first().text().trim();
      return firstCell === "" || firstCell === "Marke";
    }).length > 0;
    const hasVorneLinks = directRows.filter((_, r) => {
      return $(r).find("> td, > th").filter((_, c) => $(c).text().trim() === "vorne links").length > 0;
    }).length > 0;
    return hasHeader && hasVorneLinks;
  }).last(); // Use last() to get the innermost matching table

  if (tireTable.length) {
    const tireRows = tireTable.find("> tbody > tr, > tr");

    const findRow = (label: string, exact: boolean = true) => {
      return tireRows.filter((_, el) => {
        const firstCell = $(el).find("> td").first().text().trim();
        return exact ? firstCell === label : firstCell.includes(label);
      }).first();
    };

    const brandRow = findRow("Marke");
    const profileRow = findRow("Profil");
    const dimRow = findRow("Reifendimension");
    const dotRow = findRow("DOT", false);
    const winterRow = findRow("Winterreifen", false);
    const depthRow = findRow("Profiltiefe", false);

    for (let i = 0; i < 4; i++) {
      tires.push({
        position: positions[i],
        brand: brandRow.find("> td").eq(i + 1).text().trim(),
        profile: profileRow.find("> td").eq(i + 1).text().trim(),
        dimension: dimRow.find("> td").eq(i + 1).text().trim(),
        dotNumber: dotRow.find("> td").eq(i + 1).text().trim(),
        winterMarking: winterRow.find("> td").eq(i + 1).text().trim(),
        treadDepth: depthRow.find("> td").eq(i + 1).text().trim(),
      });
    }
  }

  return {
    reifenpass,
    orderNumber,
    licensePlate,
    vehicleIdNr,
    brand,
    model,
    customerNumber,
    rimType,
    tireType,
    tireCount,
    storedDate,
    deliveryDate,
    status: deliveryDate ? "bestellt" : "eingelagert",
    note,
    detailCm,
    tires,
  };
}

// ---- Set Delivery Date ----

export async function setDeliveryDate(
  detailCm: string,
  date: Date,
  deliveryNote?: string
): Promise<{ success: boolean; error?: string }> {
  const session = await getSession();
  const baseUrl = getBaseUrl();

  let detailUrl: string;
  if (detailCm.includes("|") || detailCm.includes("Autohaus")) {
    detailUrl = `${baseUrl}/Go.aspx?Id=${encodeURIComponent(detailCm)}`;
  } else {
    detailUrl = `${baseUrl}/Main/Ascx.aspx?cm=${detailCm}`;
  }

  const detailResp = await fetch(detailUrl, {
    headers: { Cookie: buildCookieHeader(session.cookies) },
    redirect: "follow",
  });
  session.cookies = extractCookies(detailResp.headers, session.cookies);
  const detailHtml = await detailResp.text();
  const $detail = cheerio.load(detailHtml);

  // Click "Liefertermin festlegen"
  const lieferterminLink = $detail("a").filter((_, el) => {
    return $detail(el).text().includes("Liefertermin festlegen");
  }).first();

  if (!lieferterminLink.length) {
    return { success: false, error: "Liefertermin festlegen Link nicht gefunden" };
  }

  const lieferPb = extractPostBack(lieferterminLink.attr("href") || "");
  if (!lieferPb) {
    return { success: false, error: "PostBack Parameter nicht gefunden" };
  }

  const formAction = $detail("form#aspnetForm").attr("action") || detailUrl;
  const postUrl = new URL(formAction, detailResp.url).href;

  const lieferResult = await doPostBack(postUrl, $detail, lieferPb.target, lieferPb.argument, session.cookies);
  session.cookies = lieferResult.cookies;

  const $liefer = cheerio.load(lieferResult.html);
  const lieferFields = extractAspNetFields($liefer);

  // Find and click the correct date in the calendar
  const targetDay = date.getDate();
  const targetMonth = date.getMonth();
  const targetYear = date.getFullYear();

  const monthNames = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
  ];
  const targetMonthName = monthNames[targetMonth];

  let dateEventTarget = "";
  let dateEventArgument = "";

  $liefer("a").each((_, el) => {
    const elHref = decodeHref($liefer(el).attr("href") || "");
    const elText = $liefer(el).text().trim();

    if (elText === String(targetDay) && elHref.includes("__doPostBack")) {
      const parentTable = $liefer(el).closest("table");
      const tableText = parentTable.text();

      if (tableText.includes(targetMonthName) && tableText.includes(String(targetYear))) {
        const pb = extractPostBack(elHref);
        if (pb) {
          dateEventTarget = pb.target;
          dateEventArgument = pb.argument;
        }
      }
    }
  });

  if (!dateEventTarget) {
    return {
      success: false,
      error: `Datum ${targetDay}.${targetMonth + 1}.${targetYear} nicht im Kalender gefunden`,
    };
  }

  const dateForm = new URLSearchParams();
  dateForm.append("__VIEWSTATE", lieferFields.viewState);
  dateForm.append("__VIEWSTATEGENERATOR", lieferFields.viewStateGenerator);
  dateForm.append("__EVENTVALIDATION", lieferFields.eventValidation);
  dateForm.append("__EVENTTARGET", dateEventTarget);
  dateForm.append("__EVENTARGUMENT", dateEventArgument);

  const noteInput = $liefer("textarea, input[type='text']").filter((_, el) => {
    const id = $liefer(el).attr("id") || "";
    return id.includes("Bemerkung") || id.includes("txtNote") || id.includes("txtRemark");
  }).first();

  if (noteInput.length && deliveryNote) {
    const noteName = noteInput.attr("name") || "";
    if (noteName) dateForm.append(noteName, deliveryNote);
  }

  const dateResp = await fetch(lieferResult.url || postUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(session.cookies),
    },
    body: dateForm.toString(),
    redirect: "follow",
  });
  session.cookies = extractCookies(dateResp.headers, session.cookies);

  const dateHtml = await dateResp.text();

  if (dateHtml.includes("Liefertermin") && dateResp.status < 400) {
    return { success: true };
  }

  const $dateResp = cheerio.load(dateHtml);
  const errorMsg = $dateResp(".error, .alert-danger, [class*='error']").text().trim();
  if (errorMsg) {
    return { success: false, error: errorMsg };
  }

  return { success: true };
}

// ---- Test Connection ----

export async function testConnection(): Promise<{
  success: boolean;
  error?: string;
  customerName?: string;
}> {
  try {
    const session = await loginAndNavigateToList();
    if (session.cookies.length > 0) {
      const $ = cheerio.load(session.listPageHtml);
      const userInfo = $("a").filter((_, el) => {
        return $(el).text().includes("(Autohaus)");
      }).first().text().trim();

      return {
        success: true,
        customerName: userInfo || "Verbunden",
      };
    }
    return { success: false, error: "Keine Session-Cookies erhalten" };
  } catch (e: any) {
    cachedSession = null;
    return { success: false, error: e.message };
  }
}

// ---- Invalidate Session ----

export function invalidateSession(): void {
  cachedSession = null;
}


// ---- Get ALL Stored Wheel Sets (no filter) ----

export async function getAllStoredWheelSets(): Promise<RelaWheelSet[]> {
  // Navigate fresh to the list page
  const session = await loginAndNavigateToList();
  const baseUrl = getBaseUrl();

  // Submit the list page form with max page size (5000) to get all entries at once
  const $list = cheerio.load(session.listPageHtml);
  const listFields = extractAspNetFields($list);
  const formAction = $list("form#aspnetForm").attr("action") || session.listPageUrl;
  const submitUrl = new URL(formAction, session.listPageUrl).href;

  const submitForm = new URLSearchParams();
  submitForm.append("__VIEWSTATE", listFields.viewState);
  submitForm.append("__VIEWSTATEGENERATOR", listFields.viewStateGenerator);
  submitForm.append("__EVENTVALIDATION", listFields.eventValidation);
  const pageSizeField = $list("select[id*='lbxPageSize']").attr("name");
  if (pageSizeField) {
    submitForm.append(pageSizeField, "5000");
  }

  const submitResp = await fetch(submitUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(session.cookies),
    },
    body: submitForm.toString(),
    redirect: "follow",
  });
  session.cookies = extractCookies(submitResp.headers, session.cookies);
  const resultHtml = await submitResp.text();

  console.log(`[RelaClient] getAllStoredWheelSets: response ${submitResp.status}, size ${resultHtml.length}`);

  // Parse all entries (empty search = no filter)
  const items = parseWheelSetList(resultHtml, "");

  // Apply any cached tire types immediately (no blocking)
  for (const item of items) {
    const cached = tireTypeCache.get(item.reifenpass);
    if (cached) {
      item.tireType = cached;
    }
  }

  const uncachedCount = items.filter(i => !i.tireType && i.detailCm).length;
  console.log(`[RelaClient] Returning ${items.length} items (${tireTypeCache.size} cached, ${uncachedCount} uncached tireTypes)`);

  // Trigger background enrichment if there are uncached items
  if (uncachedCount > 0 && !tireTypeEnrichmentRunning) {
    tireTypeEnrichmentRunning = true;
    enrichTireTypesInBackground(items).finally(() => {
      tireTypeEnrichmentRunning = false;
    });
  }

  return items;
}

// Flag to prevent multiple concurrent enrichment runs
let tireTypeEnrichmentRunning = false;

/**
 * Background enrichment: fetch detail pages to get tireType for uncached items.
 * Runs in the background after getAllStoredWheelSets returns.
 */
async function enrichTireTypesInBackground(items: RelaWheelSet[]): Promise<void> {
  const needsDetail = items.filter(item => !tireTypeCache.has(item.reifenpass) && item.detailCm);
  if (needsDetail.length === 0) return;

  console.log(`[RelaClient] Background enrichment: fetching tireType for ${needsDetail.length} items`);

  const baseUrl = getBaseUrl();
  let session: RelaSession;
  try {
    session = await getSession();
  } catch (e) {
    console.warn(`[RelaClient] Background enrichment: session error`, (e as Error).message);
    return;
  }

  const BATCH_SIZE = 5;
  let enriched = 0;

  for (let i = 0; i < needsDetail.length; i += BATCH_SIZE) {
    const batch = needsDetail.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (item) => {
        try {
          const detailUrl = `${baseUrl}/Go.aspx?Id=${encodeURIComponent(item.detailCm)}`;
          const resp = await fetch(detailUrl, {
            headers: { Cookie: buildCookieHeader(session.cookies) },
            redirect: "follow",
          });
          session.cookies = extractCookies(resp.headers, session.cookies);
          const html = await resp.text();
          const $detail = cheerio.load(html);

          let tireType = "";
          $detail("td, th").each((_, el) => {
            const text = $detail(el).text().trim();
            if (text === "Reifenart") {
              const nextTd = $detail(el).next("td");
              tireType = nextTd.text().trim();
            }
          });

          if (tireType) {
            tireTypeCache.set(item.reifenpass, tireType);
            enriched++;
          }
        } catch (e) {
          // Silently skip failed detail fetches
        }
      })
    );

    // Delay between batches
    if (i + BATCH_SIZE < needsDetail.length) {
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }

  console.log(`[RelaClient] Background enrichment complete: ${enriched} tireTypes cached (total: ${tireTypeCache.size})`);
}

/** Get the current tireType cache (for the enrichment status endpoint) */
export function getTireTypeCache(): Map<string, string> {
  return tireTypeCache;
}

/** Check if background enrichment is currently running */
export function isTireTypeEnrichmentRunning(): boolean {
  return tireTypeEnrichmentRunning;
}


// ---- Get ALL Ordered Wheel Sets (Bestellte Radsätze) ----

/**
 * Login to Rela and navigate to the "Bestellte Radsätze" page.
 * Similar to loginAndNavigateToList() but clicks "Bestellte Radsätze" instead of "Eingelagerte Radsätze".
 */
async function loginAndNavigateToOrderedList(): Promise<{ html: string; url: string; cookies: string[] }> {
  const baseUrl = getBaseUrl();
  const loginUrl = `${baseUrl}/Access/Login.aspx`;

  // ===== Step 1: GET login page =====
  const getResp = await fetch(loginUrl, { redirect: "manual" });
  let cookies = extractCookies(getResp.headers, []);
  const getHtml = await getResp.text();
  const $get = cheerio.load(getHtml);
  const fields = extractAspNetFields($get);

  // Dynamically find login form field names
  const userInput = $get('input[type="text"]').filter((_, el) => {
    const name = ($get(el).attr("name") || "").toLowerCase();
    return name.includes("username") || name.includes("user") || name.includes("txtuser");
  }).first();
  const pwdInput = $get('input[type="password"]').first();
  const loginBtn = $get('input[type="submit"], input[type="image"]').filter((_, el) => {
    const name = ($get(el).attr("name") || "").toLowerCase();
    const val = ($get(el).attr("value") || "").toLowerCase();
    return name.includes("login") || val.includes("login") || val.includes("anmelden");
  }).first();

  const userFieldName = userInput.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$UserName";
  const pwdFieldName = pwdInput.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$Password";
  const loginBtnName = loginBtn.attr("name") || "ctl00$ctl00$PageContent$cphMain$logApplication$LoginButton";
  const loginBtnValue = loginBtn.attr("value") || "Login";

  // ===== Step 2: POST login =====
  const formData = new URLSearchParams();
  formData.append("__VIEWSTATE", fields.viewState);
  formData.append("__VIEWSTATEGENERATOR", fields.viewStateGenerator);
  formData.append("__EVENTVALIDATION", fields.eventValidation);
  formData.append(userFieldName, ENV.relaUsername);
  formData.append(pwdFieldName, ENV.relaPassword);
  formData.append(loginBtnName, loginBtnValue);

  const postResp = await fetch(loginUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(cookies),
    },
    body: formData.toString(),
    redirect: "manual",
  });
  cookies = extractCookies(postResp.headers, cookies);

  // Follow all redirects from login
  let loc = postResp.headers.get("location");
  if (!loc) {
    const respHtml = await postResp.text();
    if (respHtml.includes("LoginButton") || respHtml.includes("logApplication")) {
      throw new Error("Rela Login fehlgeschlagen - Zugangsdaten prüfen");
    }
  }
  while (loc) {
    const nextUrl = new URL(loc, baseUrl).href;
    const r = await fetch(nextUrl, {
      headers: { Cookie: buildCookieHeader(cookies) },
      redirect: "manual",
    });
    cookies = extractCookies(r.headers, cookies);
    loc = r.headers.get("location");
  }

  // ===== Step 3: GET main page shell =====
  const mainUrl = `${baseUrl}/Main/Ascx.aspx`;
  const mainResp = await fetch(mainUrl, {
    headers: { Cookie: buildCookieHeader(cookies) },
    redirect: "follow",
  });
  cookies = extractCookies(mainResp.headers, cookies);
  const mainHtml = await mainResp.text();
  const $main = cheerio.load(mainHtml);

  if (mainHtml.includes("logApplication$UserName")) {
    throw new Error("Rela Login fehlgeschlagen - Session nicht gültig");
  }

  // ===== Step 4: PostBack "Startseite" =====
  const startseiteLink = $main("a").filter((_, el) => {
    return $main(el).text().trim() === "Startseite";
  }).first();

  if (!startseiteLink.length) {
    throw new Error("Rela Navigation: Startseite-Link nicht gefunden");
  }

  const startPb = extractPostBack(startseiteLink.attr("href") || "");
  if (!startPb) {
    throw new Error("Rela Navigation: Startseite-PostBack nicht parsbar");
  }

  const startResult = await doPostBack(mainResp.url, $main, startPb.target, startPb.argument, cookies);
  cookies = startResult.cookies;

  // ===== Step 5: PostBack "Bestellte Radsätze" (NOT "Eingelagerte") =====
  const $start = cheerio.load(startResult.html);
  const bestellteLink = $start("a").filter((_, el) => {
    return $start(el).text().includes("Bestellte Rads");
  }).first();

  if (!bestellteLink.length) {
    throw new Error("Rela Navigation: Bestellte Radsätze-Link nicht gefunden");
  }

  const bestelltePb = extractPostBack(bestellteLink.attr("href") || "");
  if (!bestelltePb) {
    throw new Error("Rela Navigation: Bestellte Radsätze-PostBack nicht parsbar");
  }

  const bestellteResult = await doPostBack(startResult.url, $start, bestelltePb.target, bestelltePb.argument, cookies);
  cookies = bestellteResult.cookies;

  console.log("[RelaClient] Successfully navigated to Bestellte Radsätze");
  return { html: bestellteResult.html, url: bestellteResult.url, cookies };
}

/**
 * Parse the "Bestellte Radsätze" page HTML into structured data.
 * 
 * Cell mapping (17 cells per row):
 * 0: Row number
 * 1: Checkbox + span with object="Autohaus.300.Radsatzuebersicht.Form|{id}"
 * 2: Detail link icon → Go.aspx?Id=Autohaus.300.Liefertermin.Form|{id}
 * 3: Reifenpass code (link to #)
 * 4: Abgeholt date
 * 5: Lagerfristende date
 * 6: Status icons (images with title attributes)
 * 7: Kennzeichen + Fahrzeug (3 divs: plate, separator "123", vehicle italic)
 * 8: Automobilist/Customer number
 * 9: Radsatz info
 * 10: Empty
 * 11: Liefertermin date
 * 12: Bestellt by
 * 13-14: Empty
 * 15: Tire type code (TS, KA)
 * 16: Dimension (R20, R16, etc.)
 */
function parseOrderedWheelSetList(html: string): RelaOrderedWheelSet[] {
  const $ = cheerio.load(html);
  const results: RelaOrderedWheelSet[] = [];
  const seen = new Set<string>();

  $("tr").each((_, el) => {
    const $row = $(el);
    const allCells = $row.find("> td");
    if (allCells.length < 10) return;

    // Cell 3: Reifenpass (link text)
    const cell3 = allCells.eq(3);
    const reifenpass = cell3.text().trim();
    // Reifenpass format for ordered: longer codes like ALG270846
    if (!reifenpass || !/^[A-Z]{2,4}\d{0,8}$/.test(reifenpass)) return;

    // Cell 2: Detail link to Liefertermin.Form
    const cell2 = allCells.eq(2);
    const detailLink = cell2.find("a[href*='Go.aspx']").first();
    const detailHref = decodeHref(detailLink.attr("href") || "");
    const lieferterminMatch = detailHref.match(/Id=([^&]+)/);
    const lieferterminDetailId = lieferterminMatch ? lieferterminMatch[1] : "";

    // Cell 1: Checkbox span with Radsatz detail ID
    const cell1 = allCells.eq(1);
    const spanObject = cell1.find("span[object]").attr("object") || "";
    const radsatzDetailId = spanObject;

    // Deduplicate
    const key = `${reifenpass}-${lieferterminDetailId}`;
    if (seen.has(key)) return;
    seen.add(key);

    // Cell 0: Row number
    const rowNumber = parseInt(allCells.eq(0).text().trim()) || 0;

    // Cell 4: Abgeholt date
    const abgeholtDate = allCells.eq(4).text().trim();

    // Cell 5: Lagerfristende
    const lagerfristende = allCells.eq(5).text().trim();

    // Cell 6: Status icons
    const statusIcons: string[] = [];
    allCells.eq(6).find("img[title]").each((_, img) => {
      const title = $(img).attr("title") || "";
      if (title) statusIcons.push(title);
    });

    // Cell 7: Kennzeichen + Fahrzeug (3 divs)
    const cell7 = allCells.eq(7);
    const divs7 = cell7.find("div");
    let licensePlate = "";
    let vehicle = "";
    if (divs7.length >= 3) {
      licensePlate = divs7.eq(0).text().trim();
      // divs7.eq(1) is the separator "123" - skip it
      vehicle = divs7.eq(2).text().trim();
    } else if (divs7.length >= 1) {
      licensePlate = divs7.eq(0).text().trim();
    }

    // Cell 8: Customer number
    const customerNumber = allCells.eq(8).text().trim();

    // Cell 11: Liefertermin
    const liefertermin = allCells.eq(11).text().trim();

    // Cell 12: Bestellt von
    const bestelltVon = allCells.eq(12).text().trim();

    // Cell 15: Tire type code
    const tireTypeCode = allCells.eq(15).text().trim();

    // Cell 16: Dimension
    const dimension = allCells.eq(16).text().trim();

    results.push({
      rowNumber,
      reifenpass,
      licensePlate,
      vehicle,
      customerNumber,
      abgeholtDate,
      lagerfristende,
      liefertermin,
      bestelltVon,
      statusIcons,
      tireTypeCode,
      dimension,
      lieferterminDetailId,
      radsatzDetailId,
    });
  });

  return results;
}

/**
 * Get ALL ordered wheel sets from the Rela "Bestellte Radsätze" page.
 * Navigates to the page, sets page size to 5000, and parses all rows.
 */
export async function getAllOrderedWheelSets(): Promise<RelaOrderedWheelSet[]> {
  const nav = await loginAndNavigateToOrderedList();

  // Submit the form with max page size to get all entries
  const $list = cheerio.load(nav.html);
  const listFields = extractAspNetFields($list);
  const formAction = $list("form#aspnetForm").attr("action") || nav.url;
  const submitUrl = new URL(formAction, nav.url).href;

  const submitForm = new URLSearchParams();
  submitForm.append("__VIEWSTATE", listFields.viewState);
  submitForm.append("__VIEWSTATEGENERATOR", listFields.viewStateGenerator);
  submitForm.append("__EVENTVALIDATION", listFields.eventValidation);
  const pageSizeField = $list("select[id*='lbxPageSize']").attr("name");
  if (pageSizeField) {
    submitForm.append(pageSizeField, "5000");
  }

  const submitResp = await fetch(submitUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: buildCookieHeader(nav.cookies),
    },
    body: submitForm.toString(),
    redirect: "follow",
  });
  const cookies = extractCookies(submitResp.headers, nav.cookies);
  const resultHtml = await submitResp.text();

  console.log(`[RelaClient] getAllOrderedWheelSets: response ${submitResp.status}, size ${resultHtml.length}`);

  return parseOrderedWheelSetList(resultHtml);
}
