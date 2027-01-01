// L'app vera, con accesso e archivio sugli emulatori ufficiali di Firebase e le regole del repository: due persone si iscrivono,
// diventano amiche, si incoraggiano, si trovano in sfida senza invitarsi, si paragonano un mese e un anno, ricevono il peso dal telefono; poi
// una elimina l'account.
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
  await b.premi('[data-friends-view="list"]'); await b.premi('[data-friend-action="accept"]'); await a.premi('[data-friends-view="list"]'); await a.pg.waitForSelector('#friend-comparison .fz-hero', { state: 'attached' }); await a.pg.waitForSelector('.friends-cheer-send summary', { state: 'attached' }); passo('diventano amiche');

  await a.premi('.friends-cheer-send summary'); await a.premi('[data-friend-action="cheer"][data-key="forza"]'); await b.pg.waitForSelector('#friends-list-panel .friends-cheers'); assert.match(await b.testo('#friends-list-panel .friends-cheers'), /Forza, ci sei quasi! \/ anna/);
  await b.premi('[data-friend-action="cheer-ok"]'); await b.pg.waitForSelector('#friends-list-panel .friends-cheers', { state: 'detached' }); await a.pg.waitForFunction(() => /inviato/.test(document.querySelector('#friends-status').textContent)); passo('l’incoraggiamento arriva e si toglie');

  /* la mail dell'account non deve finire nella ricerca delle ricette: nessun campo password in pagina, e se arriva lo stesso si toglie */
  await a.premi('.tab[data-tab="ricette"]'); assert.deepEqual(await a.pg.evaluate(() => { const c = document.querySelector('#r-search'); c.value = window.GJ_user.email; c.dispatchEvent(new Event('change', { bubbles: true })); return [document.querySelectorAll('input[type="password"]').length, c.value]; }), [0, '']); await a.premi('.tab[data-tab="amici"]'); passo('la mail non resta nella ricerca delle ricette');

  /* che cosa vedono gli amici: gli interruttori si salvano da soli */
  await b.premi('[data-friends-view="settings"]'); await b.premi('#friend-sharing-form [name=enabled]'); await b.pg.waitForFunction(() => /Salvato/.test((document.querySelector('.ax-ok') || {}).textContent || ''));
  await b.premi('#friend-sharing-form [name=weight]'); await attesa(2600); const condivisi = (await archivio()).find((d) => d.p === '/friendShares/' + b.uid).testo; for (const k of ['calories', 'macros', 'steps', 'workouts', 'weight']) assert.match(condivisi, new RegExp('"' + k + '":\\{"booleanValue":true'));
  await b.pg.fill('#friend-name-form [name=nickname]', 'Bruno B'); await b.premi('#friend-name-form button'); await attesa(1200); assert((await archivio()).find((d) => d.p === '/socialProfiles/' + b.uid).testo.includes('Bruno B')); passo('gli interruttori e il nome si salvano da soli');
  /* in ogni confronto si vede chi è chi: due foto per scheda, mai le iniziali */
  await a.premi('[data-friends-view="list"]'); await a.pg.waitForFunction(() => { const c = [...document.querySelectorAll('#friend-comparison .fz-card')]; return c.length >= 5 && c.every((x) => x.querySelectorAll('.fz-h .fz-f img').length === 2) && document.querySelectorAll('.fz-hero .fz-av img').length === 2; }); passo('nel confronto ci sono le due foto');

  /* la sfida: nessuno invita nessuno. Anna vede che manca solo lei, mostra i suoi dati con un tocco, e tutti e due si trovano in gara con gli stessi
     numeri, calcolati da ciascun telefono per conto suo con le regole vere dell'archivio */
  const sfide = async (P) => { await P.premi('.tab[data-tab="amici"]'); await P.premi('[data-friends-view="games"]'); }, quadro = (P) => P.pg.evaluate(() => { const p = [...document.querySelectorAll('#friend-game-content .wrs:not(.wrs-fine) .wrs-p')].map((x) => [x.querySelector('b').textContent, +x.querySelector('strong').textContent, !!x.querySelector('.gg-avatar img')]); return { io: p[0], lui: p[1], testo: document.querySelector('#friend-game-content').innerText }; });
  await sfide(a); await a.pg.waitForFunction(() => /Manchi solo tu/.test(document.querySelector('#friend-game-content').innerText)); assert.equal(await a.pg.evaluate(() => document.querySelectorAll('[data-game-action="invite"],[data-game-action="accept"]').length), 0);
  await a.premi('[data-sfida="mostra"]'); await a.pg.waitForFunction(() => /bruno/i.test((document.querySelector('#friend-game-content .wrs-due') || {}).innerText || '')); await sfide(b); await b.pg.waitForFunction(() => /anna/.test((document.querySelector('#friend-game-content .wrs-due') || {}).innerText || ''), null, { timeout: 45000 }); passo('la sfida parte da sola, appena tutti e due mostrano i dati');
  await attesa(1500); const qa = await quadro(a), qb = await quadro(b); if (new Date(oggi + 'T12:00:00Z').getUTCDay() !== 1) assert(qa.io[1] > 0 && qa.lui[1] > 0, 'punti a zero: ' + JSON.stringify([qa.io, qa.lui])); /* di lunedì Anna non ha ancora segnato niente */ assert.deepEqual([qa.io[1], qa.lui[1]], [qb.lui[1], qb.io[1]], 'i due telefoni danno punti diversi'); assert(qa.io[2] && qa.lui[2] && qb.io[2] && qb.lui[2], 'manca una foto'); passo(`i due telefoni danno gli stessi punti (${qa.io[1]} e ${qa.lui[1]}), con le due foto`);
  /* la settimana prima è finita: nell'albo di tutti e due c'è lo stesso risultato, senza nomi, e si guarda chi ha vinto */
  const lun = (d) => new Date(Date.parse(d + 'T00:00:00Z') - ((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10), scorsa = lun(new Date(Date.parse(lun(oggi) + 'T00:00:00Z') - 3 * 86400000).toISOString().slice(0, 10)), albo = async (P) => { const d = (await archivio('/users/' + P.uid)).find((x) => x.p.endsWith('/settings/sfide')); const f = d && JSON.parse(d.testo).f; const v = f && f.mapValue.fields[scorsa]; return v ? JSON.parse(v.stringValue) : null; };
  let A = null, B = null; for (let k = 0; k < 40 && !(A && B); k++) { await attesa(500); A = await albo(a); B = await albo(b); } assert(A && B, 'la settimana finita non va nell’albo'); const somma = (x) => x.g.reduce((m, n) => m + n, 0); assert.deepEqual([somma(A.me), somma(A.u[b.uid])], [somma(B.u[a.uid]), somma(B.me)]); assert.equal(A.u[b.uid].i, B.u[a.uid].i); assert(!/anna|bruno/i.test(JSON.stringify([A, B])));
  for (const P of [a, b]) { await P.pg.waitForSelector('.wrs-fine [data-month-open]'); await P.premi('.wrs-fine [data-month-open]'); await P.pg.waitForSelector('.wr-scene>.viva'); await P.premi('.wr-x'); await P.pg.waitForSelector('.wrs-fine', { state: 'detached' }); } passo(`la settimana finita è uguale nei due albi (${somma(A.me)} a ${somma(A.u[b.uid])}) e si guarda chi ha vinto`);
  /* le missioni riuscite insieme danno gli XP: le regole le accettano, e sono sue */
  const personale = (await archivio()).find((d) => d.p === '/sparkGamePersonal/' + a.uid); assert(personale, 'serie e XP non si salvano'); if (A.u[b.uid].m) assert(personale.testo.includes(scorsa + '~' + b.uid));
  /* chi spegne la sfida esce dalla gara dell'altro */
  await b.premi('[data-friends-view="settings"]'); await b.premi('#tab-amici [data-game-switch]'); await b.premi('#gj-game-dialog [data-game-action="disable-confirm"]'); await b.pg.waitForFunction(() => { const c = document.querySelector('#tab-amici [data-game-switch]'); return c && !c.checked && !c.disabled; }); await b.premi('[data-friends-view="games"]'); await b.pg.waitForFunction(() => /Hai spento la sfida/.test(document.querySelector('#friend-game-content').innerText));
  await a.daCapo(); await sfide(a); await a.pg.waitForFunction(() => /Ha spento la sfida/.test(document.querySelector('#friend-game-content').innerText)); await b.premi('[data-sfida="accendi"]'); await b.pg.waitForFunction(() => /anna/.test((document.querySelector('#friend-game-content .wrs-due') || {}).innerText || '')); passo('chi la spegne esce, e con un tocco rientra');
  /* i mesi passati: due mesi di diario in più per tutti e due. Bruno dice sì al pop-up, Anna tocca il pulsante della pagina: dai due telefoni si vede lo
     stesso mese, e lo stesso anno, con i numeri allo specchio. Le regole sono quelle vere: nessuna nuova */
  const piu = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10), mese = (n) => { const d = new Date(oggi + 'T12:00:00Z'); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); }, primo = mese(-1) + '-03', caso = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (const [n, P] of [a, b].entries()) { const D = {}; for (let d = primo, i = 1; d < piu(oggi, -15); d = piu(d, 1), i++) { D['days/' + d] = { date: d, kcal: 1700 + Math.round(400 * caso(i, n + 1)), protein: 120, carbs: 180, fat: 55, steps: 4000 + Math.round(9000 * caso(i, n + 5)), weight: 78 + n + Math.round(10 * caso(i, n + 9)) / 10, st: { kcal: 'completo', steps: 'completo' } }; } const K = Object.keys(D); await Promise.all([0, 1, 2, 3].map((q) => semina(P.uid, Object.fromEntries(K.filter((_, j) => j % 4 === q).map((k) => [k, D[k]]))))); }
  for (const P of [a, b]) { await P.daCapo(); await P.pg.evaluate(() => { const s = document.querySelector('#sf-pop.on [data-sfida^="dopo"]'); if (s) s.click(); }); }
  await b.premi('.tab[data-tab="oggi"]'); await b.pg.waitForSelector('#am-pop.on [data-mesi="pop:si"]', { timeout: 20000 }); assert.match(await b.testo('#am-pop'), /vedranno anche i tuoi mesi passati.*peso/); await b.premi('#am-pop [data-mesi="pop:si"]'); await b.pg.waitForSelector('#friend-comparison .tat');
  const suoi = async (P) => (await archivio('/friendShares/' + P.uid)).filter((d) => d.p.includes('/days/')).map((d) => d.p.slice(-10)).sort(), attesi = Math.round((Date.parse(oggi) - Date.parse(primo)) / 86400000) + 1; let S = []; for (let k = 0; k < 80; k++) { S = await suoi(b); if (S[0] === primo && S.length >= attesi) break; await attesa(500); } assert.deepEqual([S[0], S.length], [primo, attesi], 'i mesi di Bruno non arrivano');
  const apri = async (P, per, k) => { await P.premi('.tab[data-tab="amici"]'); await P.premi('[data-friends-view="list"]'); await P.premi('[data-friend-action="period"][data-key="' + per + '"]'); await P.pg.waitForFunction(() => document.querySelector('#friend-comparison .fz-score,#friend-comparison .fz-avviso h4')); if (k) for (let i = 0; i < 4 && !(await P.testo('.fz-nav .fz-quando')).toLowerCase().includes(new Date(k + '-15T12:00:00Z').toLocaleDateString('it-IT', { month: 'long' })); i++) await P.premi('#friend-comparison [data-mesi="sposta:-1"]'); await attesa(300); await P.pg.waitForFunction(() => { const e = document.querySelector('#friend-comparison .fz-hero .fz-score'); return e && !/Aggiorno/.test(e.textContent); }, null, { timeout: 30000 }); return P.pg.evaluate(() => { const C = document.querySelector('#friend-comparison'), T = C.querySelector('.tat-voci'); return { punti: [...C.querySelectorAll('.fz-hero .fz-w')].map((x) => +x.textContent), voci: [...T.querySelectorAll('li')].map((r) => [r.querySelector('span').textContent, [...r.querySelectorAll(':scope>b')].map((x) => x.textContent)]), vinte: [...C.querySelectorAll('.tat-conta b')].map((x) => +x.textContent), facce: C.querySelectorAll('.fz-hero .fz-av img').length, testo: C.innerText }; }); };
  let M = await apri(a, 'month', mese(-1)); assert.match(M.testo, /vede solo i tuoi ultimi giorni/); assert.equal(M.facce, 2); await a.premi('[data-mesi="accendi"]'); for (let k = 0; k < 80; k++) { S = await suoi(a); if (S[0] === primo && S.length >= attesi) break; await attesa(500); } assert.equal(S[0], primo, 'i mesi di Anna non arrivano'); await attesa(1500);
  for (const P of [a, b]) await P.daCapo(); const gira = (v) => v.map(([n, x]) => [n, x.slice().reverse()]), t0 = Date.now(); M = await apri(a, 'month', mese(-1)); const N = await apri(b, 'month', mese(-1)), t1 = Date.now(); assert(M.voci.length >= 6, 'poche voci: ' + JSON.stringify(M.voci)); assert.deepEqual([M.punti, M.voci, M.vinte], [N.punti.slice().reverse(), gira(N.voci), N.vinte.slice().reverse()]); assert.doesNotMatch(M.testo, /vede solo i tuoi ultimi/); passo(`un mese intero è uguale sui due telefoni (${M.punti.join(' a ')}, giornate ${M.vinte.join(' a ')})`);
  const Y = await apri(a, 'year'), Z = await apri(b, 'year'); assert.deepEqual([Y.punti, Y.voci, Y.vinte], [Z.punti.slice().reverse(), gira(Z.voci), Z.vinte.slice().reverse()]); await a.premi('#friend-comparison [data-month-open^="amico:"]'); await a.pg.waitForSelector('.wr-scene>.viva'); await a.premi('.wr-x'); passo('anche l’anno, e si guarda come una storia');
  /* Bruno ci ripensa: i giorni vecchi non si leggono più, e nell'archivio ne restano quattordici */
  await b.premi('[data-friends-view="settings"]'); await b.premi('#friend-sharing-form [name="mesi"]'); for (let k = 0; k < 60; k++) { S = await suoi(b); if (S[0] >= piu(oggi, -13)) break; await attesa(500); } assert.deepEqual([S[0], S.length], [piu(oggi, -13), 14]); await a.daCapo(); await a.premi('.tab[data-tab="amici"]'); await a.premi('[data-friends-view="list"]'); await a.premi('[data-friend-action="period"][data-key="month"]'); await a.pg.waitForFunction(() => document.querySelector('#friend-comparison .fz-score,#friend-comparison .fz-avviso h4')); await a.pg.evaluate(async (k) => { for (let i = 0; i < 4; i++) { const n = document.querySelector('.fz-nav .fz-quando').innerText.toLowerCase(); if (n.includes(k)) break; document.querySelector('#friend-comparison [data-mesi="sposta:-1"]').click(); await new Promise((r) => setTimeout(r, 300)); } }, new Date(mese(-1) + '-15T12:00:00Z').toLocaleDateString('it-IT', { month: 'long' })); const quanti = () => a.pg.evaluate(() => { const C = document.querySelector('#friend-comparison'); return C.querySelector('.tat-cal') ? C.querySelectorAll('.tat-cal button:not(:disabled)').length : 0; }), aperti = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].filter((i) => piu(oggi, -i).slice(0, 7) === mese(-1)).length; let restano = -1; for (let k = 0; k < 80 && restano !== aperti; k++) { await attesa(500); restano = await quanti(); } assert.equal(restano, aperti, 'Anna vede ancora ' + restano + ' giorni di Bruno'); passo('chi ci ripensa mostra di nuovo solo gli ultimi quattordici giorni');

  /* una vecchia sfida a invito, rimasta aperta: non si vede più, e non deve impedire di eliminare l'account */
  await env.withSecurityRulesDisabled(async (x) => {
    const db = x.firestore(), F = (await import('node:module')).createRequire(join(deps, 'package.json'))('firebase/compat/app').firestore, T = (ms) => F.Timestamp.fromMillis(ms), ora = Date.now(), G = 86400000, due = [b.uid, a.uid], id = 'vecchia-sfida';
    for (const u of due) { await db.doc('sparkGameMembers/' + u).set({ enabled: true, timezone: 'Europe/Rome', frame: 'base', title: '', updatedAt: T(ora) }); await db.doc('sparkGameLocks/' + u).set({ gameId: id, until: T(ora + 5 * G) }); await db.doc('sparkGamePersonal/' + u + '/inbox/' + id).set({ gameId: id, from: b.uid, to: a.uid, peerUid: due.find((y) => y !== u), status: 'active', pending: false, open: true, until: T(ora + 5 * G), updatedAt: T(ora) }); }
    await db.doc('sparkGameRounds/' + id).set({ id, from: b.uid, to: a.uid, participants: due, names: { [a.uid]: 'anna', [b.uid]: 'Bruno' }, status: 'active', timezone: 'Europe/Rome', rulesVersion: 'diario-spark-1', createdAt: T(ora - 3 * G), expiresMs: ora + 4 * G, updatedAt: T(ora), startMs: ora - 2 * G, endMs: ora + 3 * G, settleMs: ora + 5 * G });
    await db.doc('sparkGameRounds/' + id + '/days/' + a.uid + '~' + oggi).set({ uid: a.uid, date: oggi, index: 2, ok: true, updatedAt: T(ora) });
  });
  await a.daCapo(); await sfide(a); await attesa(900); assert(!/sfidato|rivincita|accetta/i.test((await quadro(a)).testo)); passo('di una vecchia sfida a invito non resta traccia nella pagina');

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
