import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';

try { process.loadEnvFile(); } catch { /* sin .env: se usan las variables del sistema */ }

const port = Number(process.env.PORT) || 3000;
const dist = resolve('dist');

let getDb;
if (process.env.USE_FAKE_DB === '1') {
  const { FakeDb } = await import('../tests/fakeDb.js');
  const db = new FakeDb();
  getDb = async () => db;
  console.log('Usando base de datos simulada en memoria (USE_FAKE_DB=1).');
} else {
  ({ getDb } = await import('../lib/db.js'));
}

createApp({ getDb, salt: process.env.IP_HASH_SALT || 'dev-salt', staticDir: existsSync(dist) ? dist : undefined })
  .listen(port, () => console.log(`API (y sitio, si existe dist/) en http://localhost:${port}`));
