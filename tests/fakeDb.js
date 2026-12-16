// Base de datos simulada en memoria con la misma forma que usa lib/store.js del driver de MongoDB.
// Sirve SOLO para pruebas locales: la verificación contra MongoDB real se hace con `npm run smoke`.

let idCounter = 0;
const clone = (value) => structuredClone(value);

function matches(doc, filter) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = doc[key];
    if (condition !== null && typeof condition === 'object' && !(condition instanceof Date)) {
      return Object.entries(condition).every(([operator, operand]) => {
        if (operator === '$gt') return value > operand;
        if (operator === '$gte') return value >= operand;
        if (operator === '$lt') return value < operand;
        if (operator === '$lte') return value <= operand;
        throw new Error(`Operador no soportado por FakeDb: ${operator}`);
      });
    }
    return value instanceof Date && condition instanceof Date ? value.getTime() === condition.getTime() : value === condition;
  });
}

class FakeCollection {
  constructor(db, name) { this.db = db; this.name = name; this.docs = db.data.get(name) ?? db.data.set(name, []).get(name); }
  guard() { if (this.db.failing) throw new Error('FakeDb: conexión caída'); }
  async findOne(filter) { this.guard(); const doc = this.docs.find((d) => matches(d, filter)); return doc ? clone(doc) : null; }
  async insertOne(doc) {
    this.guard();
    const stored = clone(doc);
    stored._id ??= `fake-${++idCounter}`;
    if (this.docs.some((d) => d._id === stored._id)) throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    this.docs.push(stored);
    return { insertedId: stored._id };
  }
  async countDocuments(filter) { this.guard(); return this.docs.filter((d) => matches(d, filter)).length; }
  async replaceOne(filter, replacement, { upsert = false } = {}) {
    this.guard();
    const index = this.docs.findIndex((d) => matches(d, filter));
    if (index >= 0) { this.docs[index] = clone(replacement); return { matchedCount: 1 }; }
    if (upsert) { this.docs.push(clone(replacement)); return { matchedCount: 0, upsertedCount: 1 }; }
    return { matchedCount: 0 };
  }
  async updateOne(filter, update, { upsert = false } = {}) {
    this.guard();
    let doc = this.docs.find((d) => matches(d, filter));
    if (!doc) {
      if (!upsert) return { matchedCount: 0 };
      doc = Object.fromEntries(Object.entries(filter).filter(([, v]) => typeof v !== 'object'));
      this.docs.push(doc);
    }
    for (const [field, amount] of Object.entries(update.$inc ?? {})) doc[field] = (doc[field] ?? 0) + amount;
    for (const [field, value] of Object.entries(update.$set ?? {})) doc[field] = clone(value);
    return { matchedCount: 1 };
  }
  async createIndex() { this.guard(); return 'fake_index'; }
}

export class FakeDb {
  constructor() { this.data = new Map(); this.failing = false; }
  collection(name) { return new FakeCollection(this, name); }
  documents(name) { return (this.data.get(name) ?? []).map(clone); }
}
