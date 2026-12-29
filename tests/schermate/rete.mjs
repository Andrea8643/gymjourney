// L'app deve aprirsi sempre: rete che non risponde, rete assente, aggiornamento appena arrivato, tema chiaro che tarda.
// Usa il vero servizio di copie (sw.js) su localhost.   node tests/schermate/rete.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json', '.ico': 'image/x-icon' };
let muto = () => false, sospese = [];
const rispondi = async (p, r) => { try { const b = await readFile(join(root, p)); r.writeHead(200, { 'Content-Type': TIPI[extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); r.end(b); } catch { r.writeHead(404); r.end(); } };
const server = createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; if (muto(p)) sospese.push(() => rispondi(p, r)); else rispondi(p, r); });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`, browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), cx = await browser.newContext({ viewport: { width: 390, height: 844 } });
/* la libreria di Firebase non serve qui: niente accessi veri */
await cx.route(/gstatic|googleapis|google\.com/, (r) => r.abort());
const pg = await cx.newPage(), errori = []; pg.on('pageerror', (e) => errori.push(e.message.slice(0, 200)));
/* aperta vuol dire: visibile e che risponde ai tocchi, entro il tempo dato */
const apri = async (entro) => {
  const t = Date.now(); await pg.goto(base, { waitUntil: 'commit', timeout: entro });
  await pg.waitForFunction(() => { const b = document.querySelector('.tab[data-tab="ricette"]'); if (!b || getComputedStyle(b).visibility !== 'visible' || !window.GJ) return false; b.click(); return !document.querySelector('#tab-ricette').hidden; }, null, { timeout: Math.max(1, entro - (Date.now() - t)) });
  return Date.now() - t;
};
const e = (f, ...x) => pg.evaluate(f, ...x), chiara = () => e(() => document.documentElement.classList.contains('chiaro')), passo = (t) => console.log('ok  ' + t);

try {
  await apri(8000); await e(async () => { const r = await navigator.serviceWorker.ready; while (r.active.state !== 'activated') await new Promise((x) => setTimeout(x, 50)); }); await apri(8000);
  await e(() => GJ_aspetto.tema('chiaro')); await pg.waitForFunction(() => document.documentElement.classList.contains('chiaro')); assert(await e(() => getComputedStyle(document.body).color !== getComputedStyle(document.body).backgroundColor));
  await apri(4000); await pg.waitForFunction(() => document.documentElement.classList.contains('chiaro'), null, { timeout: 2000 }); passo('il tema chiaro resta alla riapertura');

  /* il foglio non è in copia e la rete non risponde: l'app si apre scura, e diventa chiara quando arriva */
  const togli = () => e(async () => { for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) if (q.url.includes('tema-chiaro')) await c.delete(q); } });
  await togli(); muto = (p) => p.includes('tema-chiaro'); const t1 = await apri(5000); assert.equal(await chiara(), false); passo(`senza il foglio chiaro si apre lo stesso, scura (${t1} ms)`);
  muto = () => false; sospese.splice(0).forEach((f) => f()); await pg.waitForFunction(() => document.documentElement.classList.contains('chiaro'), null, { timeout: 5000 }); passo('appena il foglio arriva diventa chiara da sola');

  /* cambio di pagina mentre il foglio si scarica */
  await togli(); await e(() => { GJ_aspetto.tema('scuro'); }); await apri(5000); await e(() => { GJ_aspetto.tema('chiaro'); }); await apri(5000); await pg.waitForFunction(() => document.documentElement.classList.contains('chiaro'), null, { timeout: 5000 }); passo('regge una riapertura mentre il tema si scarica');

  muto = () => true; const t2 = await apri(12000); passo(`rete che non risponde: si apre dalla copia (${t2} ms)`); muto = () => false; sospese.splice(0).forEach((f) => f());
  await cx.setOffline(true); server.close(); server.closeAllConnections(); const t3 = await apri(8000); await pg.waitForFunction(() => document.documentElement.classList.contains('chiaro'), null, { timeout: 3000 }); passo(`senza rete: si apre dalla copia, chiara (${t3} ms)`);
  assert.deepEqual(errori, []); passo('nessun errore');
} catch (x) { console.log('NO  ' + x.message.slice(0, 500), errori.join('; ')); process.exitCode = 1; } finally { await browser.close(); server.close(); server.closeAllConnections(); process.exit(); }
