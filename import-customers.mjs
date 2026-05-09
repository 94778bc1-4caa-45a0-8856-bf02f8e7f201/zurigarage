import fs from 'fs';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const CSV_PATH = '/home/ubuntu/upload/customer_export_1776371710.csv';

function parseCSV(content) {
  // Remove BOM
  if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);
  
  const lines = content.split('\n');
  const headers = lines[0].split(';').map(h => h.trim());
  const rows = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const values = line.split(';');
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] || '').trim();
    });
    rows.push(row);
  }
  
  return rows;
}

function extractLicensePlate(notes) {
  if (!notes) return '';
  // Match Swiss license plates: ZH 123 456, AG 12 345, etc.
  const match = notes.match(/([A-Z]{2}\s+\d{1,3}\s+\d{3})/);
  return match ? match[1] : '';
}

function extractVehicleInfo(notes) {
  if (!notes) return '';
  // Match vehicle info after license plate: "ZH 123 456 / BMW X3 3.0i / ..."
  const match = notes.match(/[A-Z]{2}\s+\d{1,3}\s+\d{3}\s*\/\s*([^/]+)/);
  return match ? match[1].trim() : '';
}

function formatDate(dateStr) {
  if (!dateStr || dateStr === '19700101' || dateStr.length !== 8) return '';
  const y = dateStr.substring(0, 4);
  const m = dateStr.substring(4, 6);
  const d = dateStr.substring(6, 8);
  return `${y}${m}${d}`;
}

function cleanPhone(phone) {
  if (!phone) return '';
  return phone.trim();
}

function formatBirthday(bday) {
  if (!bday) return '';
  return bday.trim();
}

async function main() {
  console.log('Reading CSV file...');
  const content = fs.readFileSync(CSV_PATH, 'utf-8');
  const rows = parseCSV(content);
  console.log(`Parsed ${rows.length} rows from CSV`);
  
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  console.log('Connected to database');
  
  // Prepare insert statement
  const insertSQL = `INSERT INTO customers 
    (firstName, lastName, gender, address, addressExtra, zip, city, country,
     telHome, telOffice, mobile, email, birthday, customerNumber,
     licensePlate, vehicleInfo, notes, isActive, smsConsent, emailConsent, legacyCreatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  const batchSize = 100;
  
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    
    for (const row of batch) {
      try {
        const firstName = (row.firstname || '').trim();
        const lastName = (row.lastname || '').trim();
        
        // Skip rows with no name at all
        if (firstName === '.' && lastName === '.') {
          // Still import if they have phone or email
          if (!row.mobile && !row.email && !row.tel_home) {
            skipped++;
            continue;
          }
        }
        
        const gender = parseInt(row.gender) || 0;
        const address = (row.address || '').trim();
        const addressExtra = (row.address_extra || '').trim();
        const zip = (row.zip || '').trim();
        const city = (row.city || '').trim();
        const country = (row.country || 'CH').trim();
        const telHome = cleanPhone(row.tel_home);
        const telOffice = cleanPhone(row.tel_office);
        const mobile = cleanPhone(row.mobile);
        const email = (row.email || '').trim();
        const birthday = formatBirthday(row.birthday);
        const customerNumber = (row.customer_number || '').trim();
        const notes = (row.notes || '').trim();
        const licensePlate = extractLicensePlate(notes);
        const vehicleInfo = extractVehicleInfo(notes);
        const isActive = row.active === '1';
        const smsConsent = row.sms_custom === '1' || row.sms_confirm === '1';
        const emailConsent = row.email_custom === '1' || row.email_confirm === '1';
        const legacyCreatedAt = formatDate(row.creation_date);
        
        // Clean up names - replace "." with empty
        const cleanFirstName = firstName === '.' ? '' : firstName;
        const cleanLastName = lastName === '.' ? '' : lastName;
        
        await conn.execute(insertSQL, [
          cleanFirstName, cleanLastName, gender, address, addressExtra, zip, city, country,
          telHome, telOffice, mobile, email, birthday, customerNumber,
          licensePlate, vehicleInfo, notes || null, isActive, smsConsent, emailConsent, legacyCreatedAt
        ]);
        
        imported++;
      } catch (err) {
        errors++;
        if (errors <= 5) {
          console.error(`Error importing row ${i}: ${err.message}`);
        }
      }
    }
    
    if ((i + batchSize) % 500 === 0 || i + batchSize >= rows.length) {
      console.log(`Progress: ${Math.min(i + batchSize, rows.length)}/${rows.length} processed (${imported} imported, ${skipped} skipped, ${errors} errors)`);
    }
  }
  
  // Verify
  const [countResult] = await conn.execute('SELECT COUNT(*) as cnt FROM customers');
  console.log(`\n=== Import Summary ===`);
  console.log(`Total rows in CSV: ${rows.length}`);
  console.log(`Successfully imported: ${imported}`);
  console.log(`Skipped (no data): ${skipped}`);
  console.log(`Errors: ${errors}`);
  console.log(`Total customers in DB: ${countResult[0].cnt}`);
  
  await conn.end();
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
