// Prueba de humo contra tu MongoDB Atlas REAL (y opcionalmente contra el sitio ya desplegado).
//   npm run smoke                       -> prueba la capa de datos directamente en Atlas
//   npm run smoke -- https://tu-sitio.vercel.app   -> además prueba la API desplegada
import { MongoClient } from 'mongodb';
import { loadEnv } from './_env.js';
import * as store from '../lib/store.js';
import content from '../data/content.js';

loadEnv();
const checks = [];
const check = (name, ok, detail = '') => { checks.push(ok); console.log(`${ok ? 'OK   ' : 'FALLÓ'} ${name}${detail ? ' — ' + detail : ''}`); };

const client = await new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 }).connect();
const db = client.db(process.env.MONGODB_DB || 'portafolio');
const probeIp = `smoke-${Date.now()}`;

try {
  await store.ensureIndexes(db);
  check('conexión e índices', true);

  await store.saveContent(db, content);
  const saved = await store.getContent(db);
  check('guardar y leer contenido', saved?.projects?.length === content.projects.length);

  const before = await store.getVisits(db);
  const after = await store.incrementVisits(db);
  check('contador de visitas (upsert + $inc)', after === before + 1, `${before} -> ${after}`);

  const since = new Date(Date.now() - 60_000);
  const id = await store.saveMessage(db, { name: 'Prueba de humo', email: 'smoke@example.com', message: 'Mensaje de prueba automática', lang: 'es', ipHash: probeIp, createdAt: new Date(), read: true });
  const count = await store.countRecentMessages(db, probeIp, since);
  check('guardar mensaje y contar por ventana de tiempo', count === 1);
  await db.collection('contact_messages').deleteOne({ _id: id });
  check('limpieza del mensaje de prueba', (await store.countRecentMessages(db, probeIp, since)) === 0);

  const site = process.argv[2];
  if (site) {
    const base = site.replace(/\/$/, '');
    const content_ = await (await fetch(`${base}/api/content`)).json();
    check('API desplegada: /api/content', content_.source === 'database', `source=${content_.source}`);
    const visits = await (await fetch(`${base}/api/visits`)).json();
    check('API desplegada: /api/visits', typeof visits.visits === 'number');
    const bad = await fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    check('API desplegada: /api/contact rechaza datos vacíos', bad.status === 400, `status=${bad.status}`);
  }
} finally {
  await client.close();
}
const failed = checks.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} comprobación(es) fallaron.` : '\nTodo correcto.');
process.exit(failed ? 1 : 0);
