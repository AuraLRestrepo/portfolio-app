import { getDb } from './db.js';

// Convierte un handler puro en una función de Vercel (req, res).
export function toVercelHandler(handler, { methods }) {
  return async function vercelHandler(req, res) {
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '));
      return res.status(405).json({ error: 'method_not_allowed' });
    }
    const context = { getDb, salt: process.env.IP_HASH_SALT || 'dev-salt' };
    const result = await handler(context, { method: req.method, body: req.body, headers: req.headers });
    for (const [key, value] of Object.entries(result.headers)) res.setHeader(key, value);
    return res.status(result.status).json(result.body);
  };
}
