import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { handleContent, handleContact, handleVisits } from '../lib/handlers.js';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const MAX_BODY_BYTES = 10 * 1024;

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('body_too_large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : undefined;
}

function send(res, { status, headers, body }) {
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

async function serveStatic(staticDir, pathname, res) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(staticDir, safe);
  if (!filePath.startsWith(staticDir + sep) && filePath !== staticDir) filePath = join(staticDir, 'index.html');
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
  } catch {
    filePath = join(staticDir, 'index.html'); // SPA: cualquier ruta desconocida devuelve la app
  }
  const data = await readFile(filePath);
  res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
  res.end(data);
}

// Servidor local equivalente a las funciones de Vercel: mismas rutas, mismos handlers.
export function createApp({ getDb, salt, staticDir }) {
  const context = { getDb, salt };
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/api/content' && req.method === 'GET') return send(res, await handleContent(context));
      if (url.pathname === '/api/visits' && ['GET', 'POST'].includes(req.method)) {
        return send(res, await handleVisits(context, { method: req.method }));
      }
      if (url.pathname === '/api/contact') {
        if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
        let body;
        try { body = await readJsonBody(req); } catch { return send(res, { status: 400, headers: { 'Content-Type': 'application/json' }, body: { ok: false, errors: { body: 'invalid_body' } } }); }
        return send(res, await handleContact(context, { body, headers: req.headers }));
      }
      if (url.pathname.startsWith('/api/')) { res.writeHead(404); return res.end(); }
      if (staticDir) return await serveStatic(staticDir, url.pathname, res);
      res.writeHead(404); res.end();
    } catch {
      res.writeHead(500); res.end();
    }
  });
}
