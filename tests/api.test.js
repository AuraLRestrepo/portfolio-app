import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { FakeDb } from './fakeDb.js';
import { handleContent, handleContact, handleVisits, hashIp, RATE_LIMIT } from '../lib/handlers.js';
import { validateContactInput } from '../lib/validate.js';
import * as store from '../lib/store.js';
import bundledContent from '../data/content.js';
import { createApp } from '../server/app.js';

const SALT = 'test-salt';
const valid = { name: 'Ana Pérez', email: 'Ana@Example.com', message: 'Hola, me gustaría hablar de una vacante.', lang: 'en' };
const headersFor = (ip) => ({ 'x-forwarded-for': ip });

let db;
let context;
beforeEach(() => {
  db = new FakeDb();
  context = { getDb: async () => db, salt: SALT, now: () => new Date('2026-12-16T15:00:00Z') };
});

// ───── contenido ─────
test('content: sin datos en la base devuelve el contenido incluido (fallback)', async () => {
  const result = await handleContent(context);
  assert.equal(result.status, 200);
  assert.equal(result.body.source, 'fallback');
  assert.equal(result.body.content.projects.length, 3);
});

test('content: con datos en la base devuelve la base', async () => {
  await store.saveContent(db, { ...bundledContent, marker: 'desde-db' });
  const result = await handleContent(context);
  assert.equal(result.body.source, 'database');
  assert.equal(result.body.content.marker, 'desde-db');
});

test('content: si la base está caída sigue respondiendo 200 con el fallback', async () => {
  db.failing = true;
  const result = await handleContent(context);
  assert.equal(result.status, 200);
  assert.equal(result.body.source, 'fallback');
});

test('content: el contenido incluido tiene ES y EN completos, sin textos vacíos', () => {
  const missing = [];
  (function walk(node, path) {
    if (node && typeof node === 'object') {
      if ('es' in node && 'en' in node && Object.keys(node).length === 2) {
        if (!node.es || !node.en) missing.push(path);
      } else for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  })(bundledContent, 'content');
  assert.deepEqual(missing, []);
});

// ───── validación ─────
test('validate: acepta datos correctos, normaliza el correo y el idioma', () => {
  const r = validateContactInput(valid);
  assert.equal(r.ok, true);
  assert.equal(r.value.email, 'ana@example.com');
  assert.equal(r.value.lang, 'en');
  assert.equal(r.honeypot, false);
});

for (const [label, input] of [
  ['body null', null], ['body array', []], ['body string', 'hola'],
  ['sin nombre', { ...valid, name: undefined }],
  ['nombre muy corto', { ...valid, name: 'A' }],
  ['nombre muy largo', { ...valid, name: 'x'.repeat(81) }],
  ['correo inválido', { ...valid, email: 'no-es-correo' }],
  ['correo muy largo', { ...valid, email: `${'a'.repeat(120)}@x.co` }],
  ['mensaje muy corto', { ...valid, message: 'corto' }],
  ['mensaje muy largo', { ...valid, message: 'x'.repeat(2001) }],
  ['inyección en nombre', { ...valid, name: { $ne: null } }],
  ['inyección en correo', { ...valid, email: { $gt: '' } }],
  ['mensaje numérico', { ...valid, message: 12345678901 }],
  ['honeypot no string', { ...valid, website: { x: 1 } }],
]) {
  test(`validate: rechaza ${label}`, () => {
    assert.equal(validateContactInput(input).ok, false);
  });
}

test('validate: elimina caracteres de control y espacios', () => {
  const r = validateContactInput({ ...valid, name: '  Ana\u0000 Pérez \u0007 ' });
  assert.equal(r.value.name, 'Ana Pérez');
});

test('validate: idioma desconocido cae a es', () => {
  assert.equal(validateContactInput({ ...valid, lang: 'fr' }).value.lang, 'es');
});

// ───── contacto ─────
test('contact: guarda el mensaje con hash de IP y NUNCA la IP en claro', async () => {
  const result = await handleContact(context, { body: valid, headers: headersFor('203.0.113.9') });
  assert.equal(result.status, 201);
  const [doc] = db.documents('contact_messages');
  assert.equal(doc.email, 'ana@example.com');
  assert.equal(doc.ipHash, hashIp('203.0.113.9', SALT));
  assert.equal(JSON.stringify(doc).includes('203.0.113.9'), false);
  assert.equal(doc.read, false);
});

test('contact: datos inválidos -> 400 y no se guarda nada', async () => {
  const result = await handleContact(context, { body: { ...valid, email: 'mal' }, headers: headersFor('1.1.1.1') });
  assert.equal(result.status, 400);
  assert.equal(result.body.errors.email, 'invalid');
  assert.equal(db.documents('contact_messages').length, 0);
});

test('contact: honeypot lleno responde ok pero no guarda', async () => {
  const result = await handleContact(context, { body: { ...valid, website: 'http://spam.example' }, headers: headersFor('1.1.1.1') });
  assert.equal(result.status, 200);
  assert.equal(db.documents('contact_messages').length, 0);
});

test('contact: límite de envíos por IP y por hora (el 4.º recibe 429)', async () => {
  for (let i = 0; i < RATE_LIMIT.maxMessages; i++) {
    assert.equal((await handleContact(context, { body: valid, headers: headersFor('9.9.9.9') })).status, 201);
  }
  assert.equal((await handleContact(context, { body: valid, headers: headersFor('9.9.9.9') })).status, 429);
  assert.equal(db.documents('contact_messages').length, 3);
  // otra IP sigue pudiendo escribir
  assert.equal((await handleContact(context, { body: valid, headers: headersFor('8.8.8.8') })).status, 201);
});

test('contact: pasada la ventana de una hora el límite se libera', async () => {
  for (let i = 0; i < RATE_LIMIT.maxMessages; i++) await handleContact(context, { body: valid, headers: headersFor('9.9.9.9') });
  const later = { ...context, now: () => new Date('2026-12-16T16:00:01Z') };
  assert.equal((await handleContact(later, { body: valid, headers: headersFor('9.9.9.9') })).status, 201);
});

test('contact: base caída -> 503 controlado', async () => {
  db.failing = true;
  const result = await handleContact(context, { body: valid, headers: headersFor('1.1.1.1') });
  assert.equal(result.status, 503);
  assert.equal(result.body.error, 'unavailable');
});

test('contact: sin cabecera de IP no se rompe', async () => {
  assert.equal((await handleContact(context, { body: valid, headers: {} })).status, 201);
});

// ───── visitas ─────
test('visits: GET empieza en 0 y POST incrementa de 1 en 1', async () => {
  assert.equal((await handleVisits(context, { method: 'GET' })).body.visits, 0);
  assert.equal((await handleVisits(context, { method: 'POST' })).body.visits, 1);
  assert.equal((await handleVisits(context, { method: 'POST' })).body.visits, 2);
  assert.equal((await handleVisits(context, { method: 'GET' })).body.visits, 2);
});

test('visits: base caída -> visits null (la interfaz oculta el contador)', async () => {
  db.failing = true;
  const result = await handleVisits(context, { method: 'POST' });
  assert.equal(result.status, 200);
  assert.equal(result.body.visits, null);
});

test('visits: 20 visitas concurrentes se cuentan todas', async () => {
  await Promise.all(Array.from({ length: 20 }, () => handleVisits(context, { method: 'POST' })));
  assert.equal((await handleVisits(context, { method: 'GET' })).body.visits, 20);
});

// ───── servidor HTTP (mismas rutas que Vercel) ─────
let server; let base;
async function startServer() {
  const http = createApp({ getDb: async () => db, salt: SALT });
  await new Promise((resolve) => http.listen(0, resolve));
  server = http; base = `http://127.0.0.1:${http.address().port}`;
}
after(() => server?.close());

test('http: /api/content, /api/visits y /api/contact de punta a punta', async () => {
  await startServer();
  const content = await (await fetch(`${base}/api/content`)).json();
  assert.equal(content.source, 'fallback');

  const visits = await (await fetch(`${base}/api/visits`, { method: 'POST' })).json();
  assert.equal(visits.visits, 1);

  const ok = await fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '5.5.5.5' }, body: JSON.stringify(valid) });
  assert.equal(ok.status, 201);
  const bad = await fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"name":' });
  assert.equal(bad.status, 400);
  const wrongMethod = await fetch(`${base}/api/contact`);
  assert.equal(wrongMethod.status, 405);
  const huge = await fetch(`${base}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...valid, message: 'x'.repeat(20000) }) });
  assert.equal(huge.status, 400);
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
});
