import { createHash } from 'node:crypto';
import bundledContent from '../data/content.js';
import { validateContactInput } from './validate.js';
import * as store from './store.js';

export const RATE_LIMIT = Object.freeze({ maxMessages: 3, windowMs: 60 * 60 * 1000 });

export function hashIp(ip, salt) {
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

export function clientIp(headers) {
  const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || String(headers['x-real-ip'] || '') || 'unknown';
}

// Cada handler recibe { getDb, now, salt } y la petición ya parseada; devuelve { status, headers, body }.

export async function handleContent({ getDb }) {
  try {
    const data = await store.getContent(await getDb());
    if (data) return json(200, { source: 'database', content: data }, { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' });
  } catch {
    // Si la base no responde, el sitio sigue funcionando con el contenido incluido en el código.
  }
  return json(200, { source: 'fallback', content: bundledContent }, { 'Cache-Control': 'public, s-maxage=30' });
}

export async function handleContact({ getDb, now = () => new Date(), salt }, { body, headers }) {
  const checked = validateContactInput(body);
  if (!checked.ok) return json(400, { ok: false, errors: checked.errors });
  if (checked.honeypot) return json(200, { ok: true }); // un bot rellenó el campo oculto: se ignora sin avisar

  const ipHash = hashIp(clientIp(headers), salt);
  const createdAt = now();
  try {
    const db = await getDb();
    const recent = await store.countRecentMessages(db, ipHash, new Date(createdAt.getTime() - RATE_LIMIT.windowMs));
    if (recent >= RATE_LIMIT.maxMessages) return json(429, { ok: false, error: 'rate_limited' });
    await store.saveMessage(db, { ...checked.value, ipHash, createdAt, read: false });
    return json(201, { ok: true });
  } catch {
    return json(503, { ok: false, error: 'unavailable' });
  }
}

export async function handleVisits({ getDb }, { method }) {
  try {
    const db = await getDb();
    const visits = method === 'POST' ? await store.incrementVisits(db) : await store.getVisits(db);
    return json(200, { visits }, { 'Cache-Control': 'no-store' });
  } catch {
    return json(200, { visits: null }, { 'Cache-Control': 'no-store' });
  }
}

function json(status, body, headers = {}) {
  return { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers }, body };
}
