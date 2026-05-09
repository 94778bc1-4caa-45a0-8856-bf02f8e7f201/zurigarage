import crypto from 'crypto';
import { getDb } from './server/db';
import { suppliers } from './drizzle/schema';
import { eq } from 'drizzle-orm';

const ENCRYPTION_KEY = (process.env.JWT_SECRET || '').slice(0, 32).padEnd(32, '0');

function decrypt(encrypted: string): Record<string, string> {
  try {
    const [ivHex, tagHex, data] = encrypted.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    let decrypted = decipher.update(data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return JSON.parse(decrypted);
  } catch(e: any) { return { error: e.message }; }
}

async function main() {
  const db = await getDb();
  if (!db) { console.log('No DB'); process.exit(1); }
  
  const rows = await db.select().from(suppliers).where(eq(suppliers.name, 'ESA'));
  
  console.log('ESA supplier count:', rows.length);
  if (rows.length > 0) {
    const r = rows[0];
    console.log('ESA id:', r.id);
    console.log('ESA isActive:', r.isActive);
    console.log('ESA connectionStatus:', r.connectionStatus);
    console.log('ESA has credentials:', !!r.credentials);
    
    if (r.credentials) {
      const creds = decrypt(r.credentials);
      console.log('Decrypted keys:', Object.keys(creds));
      for (const [k, v] of Object.entries(creds)) {
        if (typeof v === 'string') {
          console.log(`  ${k}: "${v.substring(0, 4)}***"`);
        }
      }
    }
  }
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
