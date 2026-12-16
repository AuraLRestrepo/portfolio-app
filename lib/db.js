import { MongoClient } from 'mongodb';
import { ensureIndexes } from './store.js';

// Se reutiliza la conexión entre invocaciones de la función (Vercel mantiene el módulo en memoria).
const globalCache = globalThis.__portfolioMongo ?? (globalThis.__portfolioMongo = {});

export async function getDb() {
  if (globalCache.db) return globalCache.db;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');

  if (!globalCache.clientPromise) {
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 });
    globalCache.clientPromise = client.connect().catch((error) => {
      globalCache.clientPromise = null; // permite reintentar en la siguiente petición
      throw error;
    });
  }
  const client = await globalCache.clientPromise;
  const db = client.db(process.env.MONGODB_DB || 'portafolio');
  ensureIndexes(db).catch(() => {});
  globalCache.db = db;
  return db;
}
