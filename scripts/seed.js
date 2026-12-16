// Carga (o actualiza) el contenido del portafolio en MongoDB. Se puede ejecutar las veces que quieras.
import { loadEnv } from './_env.js';
import content from '../data/content.js';
import { getDb } from '../lib/db.js';
import { saveContent, getContent, ensureIndexes } from '../lib/store.js';

loadEnv();
const db = await getDb();
await ensureIndexes(db);
await saveContent(db, content);
const saved = await getContent(db);
console.log(`Contenido guardado: ${saved.projects.length} proyectos, ${saved.courses.categories.length} categorías de formación.`);
process.exit(0);
