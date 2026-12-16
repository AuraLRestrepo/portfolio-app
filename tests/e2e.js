// Pruebas de navegador (Playwright) contra el sitio ya compilado (dist/) y la API con base simulada.
// Requiere: npm run build   y Playwright instalado (o PLAYWRIGHT_MODULE=/ruta/a/playwright).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../server/app.js';
import { FakeDb } from './fakeDb.js';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const REFERENCE = process.env.REFERENCE_HTML; // portafolio actual (opcional): comprueba que el texto sea idéntico
const SHOTS = resolve('tests/screenshots');
mkdirSync(SHOTS, { recursive: true });

const db = new FakeDb();
const server = createApp({ getDb: async () => db, salt: 'e2e', staticDir: resolve('dist') });
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

const results = [];
async function test(name, fn) {
  try { await fn(); results.push([name, true]); console.log(`  ok    ${name}`); }
  catch (error) { results.push([name, false]); console.log(`  FALLÓ ${name}\n        ${String(error.message).split('\n')[0]}`); }
}

async function newPage(options = {}) {
  const context = await browser.newContext({ locale: 'es-CO', viewport: { width: 1280, height: 900 }, ...options });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) problems.push(`console: ${m.text()}`); });
  return { context, page, problems };
}

const bodyText = (page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
const count = (page, selector) => page.locator(selector).count();

await test('ES por defecto: estructura completa', async () => {
  const { context, page, problems } = await newPage();
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  assert.equal(await page.title(), 'Portafolio · Aura Restrepo');
  assert.equal(await page.getAttribute('html', 'lang'), 'es');
  assert.equal(await count(page, '.proj-card'), 3);
  assert.equal(await count(page, '.design-proj'), 2);
  assert.equal(await count(page, '.course-grid .card'), 39);
  assert.equal(await count(page, '.sub-cert'), 5);
  assert.equal(await count(page, '.cat-block'), 10);
  assert.match(await page.locator('.hdr-name').innerText(), /Aura Lucía Restrepo Álvarez/);
  await page.screenshot({ path: `${SHOTS}/es-desktop.png`, fullPage: true });
  assert.deepEqual(problems, []);
  await context.close();
});

await test('EN por idioma del navegador y el interruptor ES/EN', async () => {
  const { context, page, problems } = await newPage({ locale: 'en-US' });
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.equal(await page.title(), 'Portfolio · Aura Restrepo');
  assert.match(await page.locator('#github .sec-title').innerText(), /GitHub Projects/);
  await page.screenshot({ path: `${SHOTS}/en-desktop.png`, fullPage: true });
  await page.click('.lang-switch--nav .lang-btn[data-lang="es"]');
  assert.match(await page.locator('#github .sec-title').innerText(), /Proyectos en GitHub/);
  assert.equal(await page.getAttribute('.lang-switch--nav .lang-btn[data-lang="es"]', 'aria-pressed'), 'true');
  await page.reload();
  await page.waitForSelector('.proj-card');
  assert.equal(await page.getAttribute('html', 'lang'), 'es', 'la elección debe persistir al recargar');
  assert.deepEqual(problems, []);
  await context.close();
});

await test('EN: no queda texto en español en los textos traducibles', async () => {
  const { context, page } = await newPage({ locale: 'en-US' });
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  const text = await bodyText(page);
  for (const spanish of ['Completado', 'En curso', 'Proyectos en GitHub', 'Cursos &', 'Ver todos los repositorios', 'Enviar mensaje', 'Hablemos', 'Clase ']) {
    assert.equal(text.includes(spanish), false, `texto sin traducir: ${spanish}`);
  }
  await context.close();
});

if (REFERENCE && existsSync(REFERENCE)) {
  for (const lang of ['es', 'en']) {
    await test(`paridad de contenido con el portafolio actual (${lang.toUpperCase()})`, async () => {
      const ref = await browser.newContext({ locale: lang === 'es' ? 'es-CO' : 'en-US' });
      const refPage = await ref.newPage();
      await refPage.setContent(readFileSync(REFERENCE, 'utf8'));
      const sections = ['#github', '#diseno', '#formacion'];
      const { context, page } = await newPage({ locale: lang === 'es' ? 'es-CO' : 'en-US' });
      await page.goto(base);
      await page.waitForSelector('.proj-card');
      for (const selector of sections) {
        const expected = await refPage.locator(selector).innerText();
        const actual = await page.locator(selector).innerText();
        const norm = (t) => t.replace(/\s+/g, ' ').trim();
        assert.equal(norm(actual), norm(expected), `sección ${selector} distinta`);
      }
      await context.close(); await ref.close();
    });
  }
}

await test('contador de visitas: +1 por sesión, no por recarga', async () => {
  const start = (await (await fetch(`${base}/api/visits`)).json()).visits;
  const { context, page } = await newPage();
  await page.goto(base);
  await page.waitForSelector('[data-testid="visits"]');
  const first = Number((await page.locator('[data-testid="visits"]').innerText()).replace(/\D/g, ''));
  assert.equal(first, start + 1);
  await page.reload();
  await page.waitForSelector('[data-testid="visits"]');
  const second = Number((await page.locator('[data-testid="visits"]').innerText()).replace(/\D/g, ''));
  assert.equal(second, first, 'recargar no debe sumar');
  await context.close();
});

await test('formulario: validación en el navegador (sin llamar a la API)', async () => {
  const { context, page } = await newPage();
  let apiCalls = 0;
  await page.route('**/api/contact', (route) => { apiCalls++; route.continue(); });
  await page.goto(base);
  await page.click('.btn-send');
  assert.match(await page.locator('#err-name').innerText(), /nombre/i);
  assert.match(await page.locator('#err-email').innerText(), /correo/i);
  assert.match(await page.locator('#err-message').innerText(), /mensaje/i);
  await page.fill('#contact-name', 'Ana');
  await page.fill('#contact-email', 'no-es-correo');
  await page.fill('#contact-message', 'corto');
  await page.click('.btn-send');
  assert.match(await page.locator('#err-email').innerText(), /correo/i);
  assert.equal(apiCalls, 0);
  await context.close();
});

await test('formulario: envío correcto se guarda en la base y limpia el formulario', async () => {
  const { context, page, problems } = await newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.1' } });
  await page.goto(base);
  await page.fill('#contact-name', 'Ana Pérez');
  await page.fill('#contact-email', 'ana@example.com');
  await page.fill('#contact-message', 'Hola Aura, me gustaría hablar de una vacante de frontend.');
  await page.click('.btn-send');
  await page.waitForSelector('.form-status.ok');
  assert.match(await page.locator('.form-status').innerText(), /Gracias/);
  assert.equal(await page.inputValue('#contact-name'), '');
  const saved = db.documents('contact_messages').find((m) => m.email === 'ana@example.com');
  assert.ok(saved, 'el mensaje debe estar en la base');
  assert.equal(saved.lang, 'es');
  assert.equal(saved.ipHash.length, 32);
  assert.deepEqual(problems, []);
  await page.screenshot({ path: `${SHOTS}/contact-ok.png`, fullPage: false });
  await context.close();
});

await test('formulario en EN guarda lang=en y responde en inglés', async () => {
  const { context, page } = await newPage({ locale: 'en-US', extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.2' } });
  await page.goto(base);
  await page.fill('#contact-name', 'John Smith');
  await page.fill('#contact-email', 'john@example.com');
  await page.fill('#contact-message', 'Hi Aura, we would like to talk about an opening.');
  await page.click('.btn-send');
  await page.waitForSelector('.form-status.ok');
  assert.match(await page.locator('.form-status').innerText(), /Thank you/);
  assert.equal(db.documents('contact_messages').find((m) => m.email === 'john@example.com').lang, 'en');
  await context.close();
});

await test('honeypot: un bot que llena el campo oculto no deja mensaje', async () => {
  const { context, page } = await newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.3' } });
  await page.goto(base);
  await page.fill('#contact-name', 'Bot Spam');
  await page.fill('#contact-email', 'bot@example.com');
  await page.fill('#contact-message', 'Compra barato en mi sitio web ahora mismo.');
  await page.evaluate(() => { const el = document.getElementById('contact-website'); el.value = 'http://spam'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.fill('#contact-website', 'http://spam.example', { force: true });
  await page.click('.btn-send');
  await page.waitForSelector('.form-status.ok');
  assert.equal(db.documents('contact_messages').some((m) => m.email === 'bot@example.com'), false);
  await context.close();
});

await test('límite de envíos: el 4.º mensaje de la misma IP muestra el aviso', async () => {
  const { context, page } = await newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.4' } });
  await page.goto(base);
  for (let i = 1; i <= 4; i++) {
    await page.fill('#contact-name', `Persona ${i}`);
    await page.fill('#contact-email', `p${i}@example.com`);
    await page.fill('#contact-message', `Mensaje número ${i} para probar el límite.`);
    await page.click('.btn-send');
    await page.waitForFunction(() => document.querySelector('.form-status')?.textContent.trim().length > 0 && !document.querySelector('.btn-send').disabled);
    if (i < 4) await page.waitForSelector('.form-status.ok');
  }
  assert.match(await page.locator('.form-status').innerText(), /una hora/);
  await context.close();
});

await test('si la API/base se cae: el sitio se ve completo, el contador se oculta y el formulario avisa', async () => {
  db.failing = true;
  const { context, page, problems } = await newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.5' } });
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  assert.equal(await count(page, '.course-grid .card'), 39);
  assert.equal(await count(page, '[data-testid="visits"]'), 0);
  await page.fill('#contact-name', 'Ana Pérez');
  await page.fill('#contact-email', 'ana@example.com');
  await page.fill('#contact-message', 'Mensaje cuando la base de datos está caída.');
  await page.click('.btn-send');
  await page.waitForSelector('.form-status.err:not(:empty)');
  assert.match(await page.locator('.form-status').innerText(), /No pude enviar/);
  assert.deepEqual(problems, []);
  db.failing = false;
  await context.close();
});

await test('sin API en absoluto (red bloqueada): el sitio sigue completo', async () => {
  const { context, page } = await newPage();
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  assert.equal(await count(page, '.course-grid .card'), 39);
  await context.close();
});

await test('contenido desde la base reemplaza al incluido', async () => {
  const { default: bundled } = await import('../data/content.js');
  const changed = structuredClone(bundled);
  changed.projects[0].name.es = 'GanttPro — editado en MongoDB';
  await db.collection('content').replaceOne({ _id: 'portfolio' }, { _id: 'portfolio', data: changed }, { upsert: true });
  const { context, page } = await newPage();
  await page.goto(base);
  await page.waitForFunction(() => document.body.innerText.includes('editado en MongoDB'));
  await context.close();
  db.data.delete('content');
});

await test('móvil 390px: sin scroll horizontal, nav y formulario usables', async () => {
  const { context, page } = await newPage({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 0, `desborde horizontal de ${overflow}px`);
  await page.click('.nav-item[href="#contacto"]');
  await page.waitForSelector('#contacto .btn-send', { state: 'visible' });
  const navOverflow = await page.evaluate(() => { const n = document.querySelector('.nav-inner'); return n.scrollWidth - n.clientWidth; });
  assert.ok(navOverflow <= 1, `el menú se desborda ${navOverflow}px`);
  await page.screenshot({ path: `${SHOTS}/mobile-contact.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/mobile-top.png` });
  assert.equal(await page.locator('.lang-switch--nav').isVisible(), false);
  assert.equal(await page.locator('.lang-switch--header').isVisible(), true);
  await page.click('.lang-switch--header .lang-btn[data-lang="en"]');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.match(await page.locator('#github .sec-title').innerText(), /GitHub Projects/);
  const overflowEn = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflowEn <= 0, `desborde en EN: ${overflowEn}px`);
  await page.screenshot({ path: `${SHOTS}/mobile-top-en.png` });
  await context.close();
});

await test('navegación por anclas: marca la sección activa', async () => {
  const { context, page } = await newPage();
  await page.goto(base);
  await page.click('.nav-item[href="#formacion"]');
  await page.waitForFunction(() => document.querySelector('.nav-item[href="#formacion"]').classList.contains('active'));
  await page.click('.nav-item[href="#contacto"]');
  await page.waitForFunction(() => document.querySelector('.nav-item[href="#contacto"]').classList.contains('active'));
  await context.close();
});

await test('modo oscuro: fondo oscuro y texto legible', async () => {
  const { context, page } = await newPage({ colorScheme: 'dark' });
  await page.goto(base);
  await page.waitForSelector('.proj-card');
  const [bg, fg] = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color]);
  assert.equal(bg, 'rgb(13, 21, 32)');
  assert.equal(fg, 'rgb(236, 242, 248)');
  await page.screenshot({ path: `${SHOTS}/dark.png` });
  await context.close();
});

await test('teclado: el campo trampa no recibe foco y el formulario se envía con Enter en un campo', async () => {
  const { context, page } = await newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.6' } });
  await page.goto(base);
  await page.focus('#contact-message');
  await page.keyboard.press('Tab');
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'contact-website');
  await page.fill('#contact-name', 'Teclado Test');
  await page.fill('#contact-email', 'teclado@example.com');
  await page.fill('#contact-message', 'Probando el envío con el teclado del equipo.');
  await page.focus('#contact-email');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.form-status.ok');
  await context.close();
});

await browser.close();
server.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(failed ? `\n${failed} de ${results.length} pruebas de navegador fallaron.` : `\n${results.length} de ${results.length} pruebas de navegador correctas.`);
process.exit(failed ? 1 : 0);
