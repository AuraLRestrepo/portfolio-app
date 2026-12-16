// Muestra los mensajes recibidos por el formulario de contacto (los más recientes primero).
import { MongoClient } from 'mongodb';
import { loadEnv } from './_env.js';

loadEnv();
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || 'portafolio');
const messages = await db.collection('contact_messages').find({}).sort({ createdAt: -1 }).limit(50).toArray();
if (!messages.length) console.log('Todavía no hay mensajes.');
for (const m of messages) {
  console.log(`\n[${m.createdAt.toISOString()}] ${m.name} <${m.email}> (${m.lang})\n${m.message}`);
}
await client.close();
