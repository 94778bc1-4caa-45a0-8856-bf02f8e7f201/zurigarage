import { searchByLicensePlate } from "./server/relaClient.ts";
import * as cheerio from "cheerio";
import * as fs from "fs";

// Monkey-patch to save HTML
const origSearch = searchByLicensePlate;

// Let's test directly by fetching the page
import { testConnection } from "./server/relaClient.ts";

async function main() {
  // First ensure we're connected
  await testConnection();
  
  // Now search for ZH 957963 and save the HTML
  const results = await searchByLicensePlate("ZH 957963");
  console.log("Results for ZH 957963:", results.length);
  
  // If empty, let's search for ZH 5231 to compare
  const results2 = await searchByLicensePlate("ZH 5231");
  console.log("Results for ZH 5231:", results2.length);
}

main().catch(console.error);
