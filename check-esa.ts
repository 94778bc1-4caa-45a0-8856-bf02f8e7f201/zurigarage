import crypto from 'crypto';
import { getDb } from './server/db';
import { suppliers } from './drizzle/schema';
import { eq } from 'drizzle-orm';

const ENCRYPTION_KEY = (process.env.JWT_SECRET || '').slice(0, 32).padEnd(32, '0');
function decrypt(encrypted: string) {
  const [ivHex, tagHex, data] = encrypted.split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let decrypted = decipher.update(data, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

async function main() {
  const db = await getDb();
  const rows = await db.select().from(suppliers).where(eq(suppliers.name, 'ESA'));
  for (const r of rows) {
    console.log('ID:', r.id, 'Name:', r.name, 'Active:', r.isActive, 'Status:', r.connectionStatus);
    if (r.credentials) {
      const creds = decrypt(r.credentials);
      console.log('Full credentials:', JSON.stringify(creds));
    }
  }
  process.exit(0);
}
main();
