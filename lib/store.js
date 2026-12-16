// Capa de acceso a datos. Recibe `db` (un Db del driver oficial de MongoDB) y solo usa
// operaciones básicas: findOne, insertOne, countDocuments, updateOne/replaceOne con upsert, createIndex.

const CONTENT_ID = 'portfolio';
const VISITS_ID = 'visits';

export async function ensureIndexes(db) {
  await db.collection('contact_messages').createIndex({ ipHash: 1, createdAt: -1 });
}

export async function getContent(db) {
  const doc = await db.collection('content').findOne({ _id: CONTENT_ID });
  return doc ? doc.data : null;
}

export async function saveContent(db, data) {
  await db.collection('content').replaceOne(
    { _id: CONTENT_ID },
    { _id: CONTENT_ID, data, updatedAt: new Date() },
    { upsert: true },
  );
}

export async function countRecentMessages(db, ipHash, since) {
  return db.collection('contact_messages').countDocuments({ ipHash, createdAt: { $gt: since } });
}

export async function saveMessage(db, message) {
  const result = await db.collection('contact_messages').insertOne(message);
  return result.insertedId;
}

export async function incrementVisits(db) {
  await db.collection('counters').updateOne({ _id: VISITS_ID }, { $inc: { count: 1 } }, { upsert: true });
  return getVisits(db);
}

export async function getVisits(db) {
  const doc = await db.collection('counters').findOne({ _id: VISITS_ID });
  return doc ? doc.count : 0;
}
