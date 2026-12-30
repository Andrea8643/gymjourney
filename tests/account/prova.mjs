// L'app vera, con accesso e archivio sugli emulatori ufficiali di Firebase e le regole del repository: due persone si iscrivono,
// diventano amiche, si incoraggiano, si sfidano, ricevono il peso dal telefono; poi una elimina l'account.
//   node tests/account/prova.mjs
// Servono gli emulatori accesi (Firestore su 8787, accesso su 9099: comandi in .github/workflows/prove.yml) e, se le librerie stanno
// altrove, GJ_FIREBASE_TEST_DEPS=cartella con firebase@10.12.2 e @firebase/rules-unit-testing@3.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conti } from '../schermate/conti.mjs';
import { componi } from '../../strumenti/costruisci.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), deps = process.env.GJ_FIREBASE_TEST_DEPS ? resolve(process.env.GJ_FIREBASE_TEST_DEPS) : root;
const load = createRequire(join(deps, 'package.json')), { initializeTestEnvironment } = load('@firebase/rules-unit-testing');
const PROGETTO = 'gymjourney-2df4b', FS = 'http://127.0.0.1:8787', ACCESSO = 'http://127.0.0.1:9099', DOC = `${FS}/v1/projects/${PROGETTO}/databases/(default)/documents`, CAPO = { Authorization: 'Bearer owner' };
/* due quadratini colorati: la foto di Bruno e quella di Anna */
const FOTO = ['iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='];
const attesa = (ms) => new Promise((r) => setTimeout(r, ms)), passo = (t) => console.log('ok  ' + t);

const env = await initializeTestEnvironment({ projectId: PROGETTO, firestore: { host: '127.0.0.1', port: 8787, rules: await readFile(join(root, 'firestore.rules'), 'utf8') } });
await env.clearFirestore(); await fetch(`${ACCESSO}/emulator/v1/projects/${PROGETTO}/accounts`, { method: 'DELETE', headers: CAPO });

/* la pagina com'è, protezione compresa: in più può parlare con gli emulatori */
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json', '.ics': 'text/calendar' };
const DI_PROVA = componi({ prova: true });
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { let b = DI_PROVA[p.slice(1)] || await readFile(join(root, p)); if (p.endsWith('.html')) b = String(b).replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:*"); r.writeHead(200, { 'Content-Type': TIPI[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const AGGANCIO = `;(function(){var o=firebase.initializeApp;firebase.initializeApp=function(){var a=o.apply(firebase,arguments);firebase.auth().useEmulator('${ACCESSO}',{disableWarnings:true});firebase.firestore().useEmulator('127.0.0.1',8787);return a;};var f=window.fetch;window.fetch=function(u,x){return f.call(window,typeof u==='string'?u.replace('https://firestore.googleapis.com','${FS}'):u,x);};})();`;

async function persona(nome) {
  const cx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block' }), pg = await cx.newPage(), P = { nome, pg, errori: [], email: nome + '@esempio.test', pw: 'prova-' + nome + '-123' };
  pg.setDefaultTimeout(12000); pg.on('dialog', (d) => d.accept().catch(() => {}));
  pg.on('pageerror', (e) => P.errori.push(e.message.slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|insufficient permissions/i.test(m.text())) P.errori.push(m.text().slice(0, 300)); });
  await cx.route('**/*', async (r) => {
    const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue();
    const m = /firebasejs\/[\d.]+\/(firebase-[\w-]+\.js)$/.exec(u); if (!m) return r.abort();
    return r.fulfill({ contentType: 'text/javascript', body: String(await readFile(join(deps, 'node_modules/firebase', m[1]))) + (m[1] === 'firebase-app-compat.js' ? AGGANCIO : '') });
  });
  P.testo = (s) => pg.$eval(s, (e) => e.innerText.replace(/\s*\n\s*/g, ' / ')).catch(() => '');
  P.premi = async (s, pronto) => { await pg.waitForFunction((s) => Array.from(document.querySelectorAll(s)).some((x) => x.getClientRects().length && !x.disabled), s); await pg.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((x) => x.getClientRects().length && !x.disabled)[0].click(), s); if (pronto) await pg.waitForSelector(pronto, { state: 'attached' }); else await attesa(250); };
  P.apri = async () => { await pg.goto(base); await pg.waitForSelector('#gj-login form'); };
  P.iscrivi = async () => { await P.apri(); await pg.click('#gj-login [data-sw]'); await pg.fill('#gj-login [name=email]', P.email); await pg.fill('#gj-login [name=pw]', P.pw); await pg.click('#gj-login [data-go]'); await pg.waitForSelector('#gj-login', { state: 'detached' }); await pg.waitForFunction(() => window.GJ_user && GJ_user.uid); P.uid = await pg.evaluate(() => GJ_user.uid); };
  P.daCapo = async () => { await pg.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('gj-cache')).forEach((k) => localStorage.removeItem(k))); await pg.reload(); await pg.waitForFunction(() => window.GJ_sync && GJ_sync.serverOk()); await attesa(1200); };
  return P;
}
async function semina(uid, docs) {
  for (const [p, v] of Object.entries(docs)) {
    const f = {}; for (const [k, x] of Object.entries(v)) f[k] = { stringValue: JSON.stringify(x) };
    const r = await fetch(`${DOC}/users/${uid}/${p}`, { method: 'PATCH', headers: { ...CAPO, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { f: { mapValue: { fields: f } }, _u: { timestampValue: new Date().toISOString() } } }) }); assert.equal(r.status, 200, p);
  }
}
/* tutti i documenti dell'archivio, con il contenuto */
async function archivio(p = '') {
  const out = [], r = await fetch(`${DOC}${p}:listCollectionIds`, { method: 'POST', headers: { ...CAPO, 'Content-Type': 'application/json' }, body: '{"pageSize":300}' });
  for (const c of (await r.json()).collectionIds || []) for (const d of (await (await fetch(`${DOC}${p}/${c}?pageSize=300&showMissing=true`, { headers: CAPO })).json()).documents || []) { const q = d.name.split('/documents')[1]; if (d.createTime) out.push({ p: q, testo: JSON.stringify(d.fields || {}) }); out.push(...await archivio(q)); }
  return out;
}

try {
  const a = await persona('anna'), b = await persona('bruno'); await Promise.all([a.iscrivi(), b.iscrivi()]); passo('due persone si iscrivono');
  const docs = conti.pocheSettimane(), foto = (c) => ({ img: 'data:image/png;base64,' + c }), oggi = await a.pg.evaluate(() => new Date().toLocaleDateString('sv-SE')); docs['settings/avatar'] = foto(FOTO[0]); await semina(b.uid, docs); delete docs['days/' + oggi]; docs['settings/avatar'] = foto(FOTO[1]); await semina(a.uid, docs);
  for (const P of [a, b]) { await P.daCapo(); await P.premi('.tab[data-tab="amici"]'); await P.premi('[data-friends-view="settings"]'); await P.pg.fill('#friend-nickname', P.nome); await P.premi('[data-friend-action="activate"]', '.friends-code-card .ax-cod>b'); }
  const codice = (await b.testo('.friends-code-card .ax-cod>b')).replace(/[^A-Z2-7]/g, ''); await a.premi('[data-friends-view="settings"]'); await a.pg.fill('#friend-request-form [name=code]', codice); await a.premi('#friend-request-form button');
  await b.premi('[data-friends-view="list"]'); await b.premi('[data-friend-action="accept"]'); await a.premi('[data-friends-view="list"]'); await a.premi('.friends-pill', '.friends-cheer-send summary'); passo('diventano amiche');

  await a.premi('.friends-cheer-send summary'); await a.premi('[data-friend-action="cheer"][data-key="forza"]'); await b.pg.waitForSelector('.friends-cheers'); assert.match(await b.testo('.friends-cheers'), /Forza, ci sei quasi! \/ anna/);
  await b.premi('[data-friend-action="cheer-ok"]'); await b.pg.waitForSelector('.friends-cheers', { state: 'detached' }); await a.pg.waitForFunction(() => /inviato/.test(document.querySelector('#friends-status').textContent)); passo('l’incoraggiamento arriva e si toglie');

  /* la mail dell'account non deve finire nella ricerca delle ricette: nessun campo password in pagina, e se arriva lo stesso si toglie */
  await a.premi('.tab[data-tab="ricette"]'); assert.deepEqual(await a.pg.evaluate(() => { const c = document.querySelector('#r-search'); c.value = window.GJ_user.email; c.dispatchEvent(new Event('change', { bubbles: true })); return [document.querySelectorAll('input[type="password"]').length, c.value]; }), [0, '']); await a.premi('.tab[data-tab="amici"]'); passo('la mail non resta nella ricerca delle ricette');

  /* che cosa vedono gli amici: gli interruttori si salvano da soli */
  await b.premi('[data-friends-view="settings"]'); await b.premi('#friend-sharing-form [name=enabled]'); await b.pg.waitForFunction(() => /Salvato/.test((document.querySelector('.ax-ok') || {}).textContent || ''));
  await b.premi('#friend-sharing-form [name=weight]'); await attesa(2600); const condivisi = (await archivio()).find((d) => d.p === '/friendShares/' + b.uid).testo; for (const k of ['calories', 'macros', 'steps', 'workouts', 'weight']) assert.match(condivisi, new RegExp('"' + k + '":\\{"booleanValue":true'));
  await b.pg.fill('#friend-name-form [name=nickname]', 'Bruno B'); await b.premi('#friend-name-form button'); await attesa(1200); assert((await archivio()).find((d) => d.p === '/socialProfiles/' + b.uid).testo.includes('Bruno B')); passo('gli interruttori e il nome si salvano da soli');
  /* in ogni confronto si vede chi è chi: due foto per scheda, mai le iniziali */
  await a.premi('[data-friends-view="list"]'); await a.pg.waitForFunction(() => { const c = [...document.querySelectorAll('#friend-comparison .fz-card')]; return c.length >= 5 && c.every((x) => x.querySelectorAll('.fz-h .fz-f img').length === 2) && document.querySelectorAll('.fz-hero .fz-av img').length === 2; }); passo('nel confronto ci sono le due foto');

  for (const P of [a, b]) { await P.premi('[data-friends-view="settings"]'); await P.premi('#tab-amici [data-game-switch]'); await P.pg.waitForFunction(() => { const c = document.querySelector('#tab-amici [data-game-switch]'); return c && c.checked && !c.disabled; }); }
  await a.premi('[data-friends-view="games"]'); await a.premi('[data-game-action="invite"]'); await a.pg.waitForFunction(() => /Hai sfidato/.test(document.querySelector('#friend-game-content').innerText) && document.querySelectorAll('.sf-due .gg-avatar img').length === 2);
  const sfida = (await archivio()).find((d) => /^\/sparkGameRounds\/[^/]+$/.test(d.p)); assert(sfida); await b.premi('[data-friends-view="games"]'); await b.premi('[data-game-action="accept"]'); await a.pg.waitForFunction(() => /Si parte il/.test(document.querySelector('#friend-game-content').innerText)); passo('parte una sfida');
  /* la si porta al terzo giorno: «giorno per giorno» deve far vedere le facce, con la spunta di chi ha completato il diario */
  const G = 86400000, piu = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * G).toISOString().slice(0, 10), via = piu(oggi, -2), mezza = (d) => Date.parse(d + 'T00:00:00+01:00'), confini = Array.from({ length: 8 }, (_, i) => mezza(piu(via, i)));
  await env.withSecurityRulesDisabled((x) => x.firestore().doc(sfida.p.slice(1)).update({ startDate: via, endDate: piu(via, 6), boundaries: confini, startMs: confini[0], endMs: confini[7], settleMs: confini[7] + 2 * G }));
  await a.pg.waitForFunction(() => { const r = [...document.querySelectorAll('.gz-day')]; return r.length === 3 && r.every((x) => x.querySelectorAll('.sf-g img').length === 2); }); assert.equal(await a.pg.evaluate(() => [...document.querySelectorAll('#friend-game-content .gg-avatar')].filter((x) => !x.querySelector('img')).length), 0);
  await a.premi('.gz-day', '#gj-game-dialog .sf-p'); assert.equal(await a.pg.evaluate(() => document.querySelectorAll('#gj-game-dialog .sf-p img').length), 2); await a.premi('#gj-game-dialog [data-game-action="close"]'); passo('giorno per giorno ci sono le facce, non le lettere');

  await a.pg.evaluate(() => GJ_peso.attiva()); const casella = await a.pg.evaluate(() => GJ_peso.url()); assert.equal((await fetch(casella.replace('https://firestore.googleapis.com', FS) + '74%2C3', { method: 'POST' })).status, 200);
  assert.deepEqual(await a.pg.evaluate(() => GJ_peso.controlla()), { n: 1, ultimo: { d: oggi, w: 74.3 } }); await a.premi('.tab[data-tab="oggi"]'); await a.pg.waitForFunction(() => /74,3 kg/.test(document.querySelector('#hero-today').innerText)); passo('il peso del telefono arriva nel diario');

  /* versione di prova: vede i dati, lascia provare, non scrive */
  const intatto = JSON.stringify(await archivio()), q = await a.pg.context().newPage(); q.on('pageerror', (e) => a.errori.push('prova: ' + e.message)); await q.goto(base + 'prova.html'); await q.waitForFunction(() => window.GJ_sync && GJ_sync.serverOk()); await q.waitForFunction(() => /74,3 kg/.test(document.querySelector('#hero-today').innerText));
  assert.match(await q.$eval('main', (e) => e.innerText), /Versione di prova/); const copie = () => q.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^gj-(cache|coda|nonsalvate)/.test(k)).sort())), copia = await copie();
  await q.evaluate(() => { document.querySelector('.tab[data-tab="dati"]').click(); document.querySelector('[data-vista="semplice"]').click(); }); await q.waitForFunction(() => document.documentElement.classList.contains('semplice')); await attesa(2500);
  assert.equal(JSON.stringify(await archivio()), intatto); assert.equal(await copie(), copia); assert.equal(await q.evaluate(() => window.GJ_account), undefined); await q.close(); await a.pg.evaluate(() => localStorage.setItem('gj-vista', 'completa')); passo('la versione di prova legge e non scrive');

  const prima = await archivio(), sue = (L) => L.filter((d) => d.p.includes(a.uid) || d.p.startsWith('/pesoInbox') || d.p.startsWith('/sparkGameRounds')), diBruno = (L) => L.filter((d) => d.p.startsWith('/users/' + b.uid)).map((d) => d.p).sort();
  await a.premi('.tab[data-tab="dati"]'); await a.premi('#profile-tab-settings'); await a.premi('#profile-tool-account summary'); await a.premi('#elimina-box summary'); await a.pg.fill('#elimina-pw', 'sbagliata'); await a.premi('[data-elimina="ok"]');
  await a.pg.waitForFunction(() => /password non è giusta/.test(document.querySelector('#elimina-msg').textContent)); assert.equal((await archivio()).length, prima.length); passo('con la password sbagliata non si cancella niente');
  await a.pg.fill('#elimina-pw', a.pw); await a.premi('[data-elimina="ok"]'); await a.pg.waitForSelector('#gj-login', { timeout: 40000 }); assert.match(await a.testo('#gj-login'), /sono stati eliminati/);
  const dopo = await archivio(); assert(sue(prima).length > 50); assert.deepEqual(sue(dopo).map((d) => d.p), []); assert.deepEqual(diBruno(dopo), diBruno(prima)); assert(!dopo.some((d) => d.testo.includes('"anna"') && !d.p.includes('/inbox/')), 'il nome resta da qualche parte');
  await a.pg.fill('#gj-login [name=email]', a.email); await a.pg.fill('#gj-login [name=pw]', a.pw); await a.pg.click('#gj-login [data-go]'); await a.pg.waitForFunction(() => /sbagliate/.test(document.querySelector('#gj-login [data-err]').textContent)); passo(`l’account eliminato sparisce del tutto (${sue(prima).length} documenti), quello dell’amico resta`);
  assert.deepEqual([...a.errori, ...b.errori], []); passo('nessun errore nelle due pagine');
} catch (e) { console.log('NO  ' + e.message.slice(0, 700)); process.exitCode = 1; } finally { await browser.close(); server.close(); await env.cleanup(); process.exit(); }
