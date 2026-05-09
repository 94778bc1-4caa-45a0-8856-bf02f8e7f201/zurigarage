import { searchByLicensePlate } from "./server/relaClient.ts";
import * as cheerio from "cheerio";

// Monkey-patch to capture HTML
const origFn = globalThis.fetch;
let lastHtml = "";

async function main() {
  // Search for ZH 481465 (ALQ5)
  const results = await searchByLicensePlate("ZH 481465");
  console.log("Results:", results.length);
  if (results.length > 0) {
    console.log("First:", JSON.stringify(results[0], null, 2));
  } else {
    console.log("No results - checking why...");
    // The issue is we can't access the internal HTML. Let me search and parse manually.
  }
}

main().catch(console.error);
