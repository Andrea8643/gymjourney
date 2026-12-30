// Apre l'app in un browser vero con conti di prova e preme ogni comando di ogni sezione.
// Fallisce se una schermata dà un errore, resta vuota, mostra valori rotti, testo che non si legge o testo non protetto,
// se è più larga del telefono, se due comandi si accavallano o se un campo si comporterebbe male su iPhone.
//   node tests/schermate/prova.mjs            tutte le prove (poco più di un minuto)
//   node tests/schermate/prova.mjs pieno:oggi solo un conto e una sezione
//   node tests/schermate/prova.mjs racconto   solo le scene del mese, dell'anno, del percorso e del paragone (racconto.mjs)
//   node tests/schermate/prova.mjs lavoro     solo il lavoro proposto da un collegamento (lavoro.mjs)
//   TEMA=chiaro VISTA=semplice                cambia tema e vista; SECONDI=20 cerca più a lungo in ogni sezione
//   LENTO=4                                   processore quattro volte più lento, come sui computer di GitHub
// Non usa la rete: Firebase non c'è, l'archivio è finto e vive nella pagina.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conti } from './conti.mjs';
import { provaLavoro } from './lavoro.mjs';
import { RACCONTI, provaCapodanno, provaRacconto } from './racconto.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.env.RADICE || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SEZIONI = ['oggi', 'diario', 'allenamenti', 'ricette', 'amici', 'dati'];
const PROVE = [['pieno', SEZIONI], ['ostile', SEZIONI], ['vuoto', ['oggi', 'diario', 'dati']], ['pocheSettimane', ['diario', 'dati']], ['conData', ['diario', 'dati']], ['massa', ['diario']], ['raggiunto', ['diario', 'oggi']], ['senzaPiano', ['oggi', 'diario']], ['abbuffata', ['oggi', 'diario']], ['aggiunto', ['oggi'], { largo: 360 }]];
/* un giro in più con il tema chiaro e la vista semplice */
if (!process.argv[2]) PROVE.push(['pieno', SEZIONI, { tema: 'chiaro' }], ['pieno', ['oggi', 'diario', 'allenamenti', 'dati'], { tema: 'chiaro', vista: 'semplice' }]);
const SECONDI = +(process.env.SECONDI || 9), INSIEME = +(process.env.INSIEME || 4);

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''))); r.writeHead(200, { 'Content-Type': TIPI[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});

/* archivio finto: stessa forma di quello usato dall'app (doc, collection, onSnapshot) */
function archivio(docs) {
  const S = new Map(Object.entries(docs)), dl = {}, cl = {}, copia = (v) => v == null ? v : JSON.parse(JSON.stringify(v));
  const sd = (p) => ({ exists: S.has(p), id: p.split('/')[1], data: () => copia(S.get(p)) });
  const sc = (k) => { const out = []; S.forEach((v, p) => { const s = p.split('/'); if (s[0] === k && s.length === 2) out.push({ id: s[1], data: () => copia(v) }); }); return { docs: out, size: out.length, metadata: { fromCache: false } }; };
  const avvisa = (p) => { (dl[p] || []).forEach((l) => l(sd(p))); const k = p.split('/')[0]; (cl[k] || []).forEach((l) => l(sc(k))); };
  const db = {
    doc: (p) => ({ set: async (v) => { S.set(p, copia(v)); avvisa(p); }, delete: async () => { S.delete(p); avvisa(p); }, get: async () => sd(p), onSnapshot: (cb) => { (dl[p] = dl[p] || []).push(cb); setTimeout(() => cb(sd(p)), 0); return () => {}; } }),
    collection: (k) => ({ get: async () => sc(k), onSnapshot: (cb) => { (cl[k] = cl[k] || []).push(cb); setTimeout(() => cb(sc(k)), 0); return () => {}; } })
  };
  window.__archivio = S;
  /* casella del peso dal telefono, che nella pagina vera vive con l'account */
  let chiave = null; window.GJ_peso = { stato: () => ({ chiave, ultimo: chiave && S.has('settings/main') ? { d: '2026-12-01', w: 75.7 } : null }), url: () => 'https://esempio/', attiva: async () => { chiave = 'x'; }, disattiva: async () => { chiave = null; }, controlla: async () => ({ n: 0, ultimo: null }) };
  window.claude = { use: async (n) => n === 'db' ? db : n === 'downloads' ? { save: async () => ({ status: 'saved' }) } : null };
}

/* gira dentro la pagina: preme i comandi visibili non ancora provati, entra nelle finestre e le chiude */
async function esplora({ tab, visti, ms }) {
  const attesa = (m) => new Promise((r) => setTimeout(r, m)), errori = [], fine = performance.now() + ms;
  /* un movimento finisce quando finisce: su un computer lento ci mette di più, quindi si aspetta che succeda e non un tempo fisso */
  const finche = async (c, m = 3000) => { const t = performance.now(); while (!c() && performance.now() - t < m) await attesa(40); return c(); };
  let ora = 'apertura', n = 0;
  const pulito = (s) => String(s).split('\n').slice(0, 3).join(' | ').replace(/http:\/\/[^/]+\//g, ''), segna = (m) => { const k = ora + ' ⇒ ' + m; if (!errori.includes(k)) errori.push(k); };
  const suErrore = (e) => segna(pulito(e.error && e.error.stack || e.message)), suPromessa = (e) => segna('promessa: ' + pulito(e.reason && e.reason.stack || e.reason));
  document.addEventListener('securitypolicyviolation', (e) => { if (e.violatedDirective.startsWith('script') || !/^https?:/.test(e.blockedURI)) segna('bloccato dalla protezione: ' + e.violatedDirective + ' ' + e.blockedURI + ' ' + (e.sample || '')); });
  window.addEventListener('error', suErrore); window.addEventListener('unhandledrejection', suPromessa); window.open = () => null; window.print = () => {};
  /* prima di leggere un colore: niente deve essere ancora in movimento (le animazioni senza fine non contano) */
  const ferma = () => finche(() => !document.getAnimations().some((x) => { const t = x.effect && x.effect.getComputedTiming(); return x.playState === 'running' && t && t.iterations !== Infinity; }), 2500);
  const txt = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const firma = (e) => e.tagName + '#' + (e.id || '').replace(/\d+/g, '#') + '[' + Array.from(e.attributes).filter((a) => /^data-/.test(a.name)).map((a) => a.name + '=' + a.value.replace(/\d+/g, '#').slice(0, 24)).join(',') + ']' + txt(e).replace(/[\d.,]+/g, '#').slice(0, 22);
  const vis = (e) => { const b = e.getBoundingClientRect(); if (!b.width || !b.height) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && !e.disabled; };
  const finestra = () => Array.from(document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')).filter(vis).pop() || null;
  const COMANDI = 'button, summary, [role="tab"], [role="button"], a[href^="#"], input, select, textarea', CHIUDI = /^(×|✕|chiudi|annulla|esci|scarta|non salvare|continua senza|ho capito|va bene|ok|più tardi|non ora)/i;
  const prossimo = (r) => { const inF = r.matches && r.matches('dialog,[role="dialog"],[aria-modal="true"]'); for (const e of r.querySelectorAll(COMANDI)) { if (e.matches('.tab[data-tab]') || !vis(e) || (inF && CHIUDI.test(txt(e)))) continue; if ((visti[firma(e)] || 0) < 2) return e; } return null; };
  const sezione = () => document.getElementById('tab-' + tab);
  const pagina = () => sezione() && vis(sezione()) ? sezione() : Array.from(document.querySelectorAll('[id^="tab-"]')).filter((e) => e.matches('section,div,main') && vis(e))[0] || document.body;
  const controlla = () => {
    const t = pagina().innerText || '', rotto = t.match(/.{0,30}(\bundefined\b|\bNaN\b|\[object Object\]|\bInfinity\b).{0,30}/);
    if (rotto) segna('valore rotto: ' + rotto[0]);
    if (/Non riesco a preparare/.test(t)) segna('pagina non preparata');
    if (window.__xss || document.querySelector('[data-bad]')) { segna('testo non protetto'); window.__xss = 0; document.querySelectorAll('[data-bad]').forEach((e) => e.remove()); }
  };
  /* testo che non si legge: contrasto sotto 2,2 fra la scritta e quello che ha dietro (immagini escluse) */
  const col = (t) => (t.match(/rgba?\([^)]*\)|color\(srgb[^)]*\)|oklab\([^)]*\)/g) || []).map((x) => { const c = col.c || (col.c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })); c.clearRect(0, 0, 1, 1); c.fillStyle = x; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; });
  const sopra = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])), lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const leggibile = (r) => {
    for (const e of r.querySelectorAll('*')) {
      if (e.ownerSVGElement || !Array.from(e.childNodes).some((c) => c.nodeType === 3 && c.data.trim().length > 1) || !vis(e) || e.closest('[disabled],[aria-disabled="true"],[aria-hidden="true"]')) continue;
      const s = getComputedStyle(e); if (/text/.test(s.webkitBackgroundClip)) continue;
      const tx = col(s.webkitTextFillColor)[0]; if (!tx || tx[3] < 0.2) continue;
      const strati = []; let q = e, noto = true, op = 1;
      for (; q; q = q.parentElement) {
        const z = getComputedStyle(q); op *= +z.opacity; if (/url\(/.test(z.backgroundImage)) { noto = false; break; }
        const g = z.backgroundImage === 'none' ? [] : col(z.backgroundImage); if (g.length) strati.push([0, 1, 2, 3].map((i) => g.reduce((a, x) => a + x[i], 0) / g.length));
        const b = col(z.backgroundColor)[0]; if (b && b[3] > 0) { strati.push(b); if (b[3] > 0.98) break; }
      }
      if (!noto || op < 0.6) continue;
      let fondo = document.documentElement.classList.contains('chiaro') ? [255, 255, 255] : [0, 0, 0]; strati.reverse().forEach((x) => { fondo = sopra(x, fondo); });
      const t = sopra(tx, fondo), a = lum(t), b = lum(fondo), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (k < 2.2) segna('testo che non si legge (' + k.toFixed(1) + '): «' + txt(e).slice(0, 40) + '» ' + e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 2).join('.'));
    }
  };
  /* telefono: niente più largo dello schermo, comandi mai uno sull'altro, campi che l'iPhone non ingrandisce e non deforma.
     Si conta solo quello che resta: una scheda che sta ancora entrando non è un difetto */
  const comodo = async (r) => {
    const guarda = () => {
      const D = new Set(), V = document.documentElement.clientWidth; if (document.scrollingElement.scrollWidth > V + 1) D.add('pagina larga ' + document.scrollingElement.scrollWidth + ' su uno schermo di ' + V);
      const fisso = (e) => { for (let q = e; q && q !== r; q = q.parentElement) if (/fixed|sticky/.test(getComputedStyle(q).position)) return true; return false; };
      const visto = (e) => { let b = e.getBoundingClientRect(); b = { l: b.left, r: b.right, t: b.top, b: b.bottom }; for (let q = e.parentElement; q && q !== document.body; q = q.parentElement) { const z = getComputedStyle(q); if (/auto|scroll|hidden|clip/.test(z.overflowX + z.overflowY)) { const a = q.getBoundingClientRect(); b = { l: Math.max(b.l, a.left), r: Math.min(b.r, a.right), t: Math.max(b.t, a.top), b: Math.min(b.b, a.bottom) }; } if (z.position === 'fixed') break; } return b; };
      const C = Array.from(r.querySelectorAll('button,input:not([type=hidden]):not([type=file]),select,textarea,summary,a[href]')).filter((e) => vis(e) && e.checkVisibility({ opacityProperty: true }) && getComputedStyle(e).pointerEvents !== 'none' && !e.closest('#intro,.wr,.sr-solo')), B = C.map(visto), F = C.map(fisso);
      C.forEach((e, i) => {
        const z = getComputedStyle(e);
        if (/^(SELECT|TEXTAREA)$/.test(e.tagName) || (e.tagName === 'INPUT' && !/checkbox|radio|range/.test(e.type))) { if (parseFloat(z.fontSize) < 16) D.add('campo sotto i 16 punti: ' + firma(e)); if ((e.tagName === 'SELECT' || /date|time|month/.test(e.type)) && z.appearance !== 'none') D.add('campo con l\'aspetto di sistema: ' + firma(e)); }
        for (let j = i + 1; j < C.length; j++) if (F[i] === F[j] && !e.contains(C[j]) && !C[j].contains(e) && Math.min(B[i].r, B[j].r) - Math.max(B[i].l, B[j].l) > 3 && Math.min(B[i].b, B[j].b) - Math.max(B[i].t, B[j].t) > 3) D.add('comandi uno sull\'altro: ' + firma(e) + ' e ' + firma(C[j]));
      });
      return D;
    };
    const prima = guarda(); if (!prima.size) return; await attesa(1100); const dopo = guarda(); prima.forEach((x) => { if (dopo.has(x)) segna(x); });
  };
  const premi = async (e) => {
    const s = firma(e); visti[s] = (visti[s] || 0) + 1; ora = s; n++;
    try {
      const avvisa = () => { e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
      if (e.tagName === 'SELECT') { const q = e.options[(e.selectedIndex + 1) % e.options.length]; if (q) e.value = q.value; avvisa(); }
      else if (/^(INPUT|TEXTAREA)$/.test(e.tagName) && !/checkbox|radio/.test(e.type)) { if (e.type !== 'file') for (const v of e.type === 'number' || e.type === 'range' || e.inputMode === 'decimal' ? ['', '70'] : e.type === 'date' ? ['', '2027-03-08'] : e.type === 'time' ? ['07:30'] : ['', 'prova']) { e.value = v; avvisa(); await attesa(3); } }
      else e.click();
    } catch (x) { segna('eccezione: ' + x.message); }
    await attesa(25); if (n % 8 === 0) controlla(); else if (window.__xss || document.querySelector('[data-bad]')) controlla();
  };
  const torna = async () => { const b = document.querySelector('.tab[data-tab="' + tab + '"]'); if (b) b.click(); await attesa(110); if (sezione() && !vis(sezione())) { location.hash = '#' + tab; await attesa(140); } };
  /* prima di tutto apre ogni pagina una volta: nessuna deve dipendere dal tempo che resta */
  if (tab === 'dati' && !visti.pagine) { visti.pagine = 1; for (const p of ['oggi', 'diario', 'allenamenti', 'corpo', 'correzioni', 'ricette', 'amici', 'dati', 'regole']) { ora = 'pagina ' + p; const b = document.querySelector('.tab[data-tab="' + p + '"]') || document.querySelector('.segbar button[data-sub="' + p + '"]') || (p === 'regole' ? document.querySelector('[data-profile-help]') : null); if (b) b.click(); await attesa(260); const s = document.getElementById('tab-' + p); if (!s || !vis(s)) segna('non si apre'); controlla(); } }
  await torna(); controlla(); if ((pagina().innerText || '').trim().length < 40) segna('sezione vuota');
  await attesa(500); await ferma(); leggibile(document.body); await comodo(document.body); visti.lette = visti.lette || {};
  /* dopo una giornata molto sopra il solito il pop-up compare da solo: da Oggi porta alle domande, altrove si chiude e non torna */
  const giorniScritti = Array.from(window.__archivio.keys()).filter((k) => k.startsWith('days/')).sort(), diIeri = window.__archivio.get(giorniScritti.slice(-2)[0]), abbuffata = !!(diIeri && diIeri.kcal > 3500);
  if (!visti.popup) {
    visti.popup = 1; ora = 'pop-up delle domande'; const pop = () => { const e = document.querySelector('#dm-pop.on'); return e && vis(e) ? e : null; };
    for (let i = 0; i < 70 && abbuffata && !pop(); i++) await attesa(100); if (abbuffata) await attesa(500);
    if (!!pop() !== abbuffata) segna(abbuffata ? 'non compare' : 'compare senza motivo');
    else if (abbuffata) {
      const giaDetto = !!(diIeri.cibo && diIeri.cibo.i); if (/altro cibo/.test(txt(pop())) !== giaDetto) segna('dice ' + txt(pop()).slice(0, 60));
      const p = pop().getBoundingClientRect(), barra = document.querySelector('.tabs').getBoundingClientRect(); if (p.left < 0 || p.right > innerWidth || p.bottom > barra.top || p.top < innerHeight * 0.4) segna('fuori posto'); await ferma(); leggibile(pop()); await comodo(document.body);
      if (tab === 'oggi') {
        pop().querySelector('button[data-dm-vai]').click(); await attesa(1700); const d = document.querySelector('.dm-chiedi'), q = d && d.getBoundingClientRect(); if (pop()) segna('resta sopra le domande');
        if (!q || q.top < 0 || q.bottom > document.querySelector('.tabs').getBoundingClientRect().top) segna('non porta le domande in vista' + (q ? ': da ' + Math.round(q.top) + ' a ' + Math.round(q.bottom) : ''));
      } else { pop().querySelector('[data-dm-popx]').click(); await attesa(400); if (pop()) segna('la × non lo chiude'); await torna(); await attesa(1300); if (pop()) segna('torna dopo la ×'); }
    }
  }
  /* il calendario delle sedute è una griglia: ogni giorno ha la sua casella con il bordo, staccata dalle altre, e nessuna è grigia */
  if (tab === 'allenamenti' && !visti.griglia) {
    visti.griglia = 1; ora = 'calendario delle sedute'; const C = Array.from(document.querySelectorAll('#heat .c:not(.out)')).filter(vis), G = document.querySelector('#heat');
    if (C.length) {
      const nudi = C.filter((e) => { const z = getComputedStyle(e), b = col(z.borderTopColor)[0]; return parseFloat(z.borderTopWidth) < 1 || !b || b[3] < 0.2; }); if (nudi.length) segna(nudi.length + ' caselle senza bordo'); if (parseFloat(getComputedStyle(G).columnGap) < 4) segna('caselle attaccate');
      const grigie = C.filter((e) => { const b = col(getComputedStyle(e).borderTopColor)[0]; return b && Math.max(b[0], b[1], b[2]) - Math.min(b[0], b[1], b[2]) < 24; }); if (grigie.length) segna(grigie.length + ' caselle grigie');
      /* un giorno di palestra toccato apre il suo foglio, con la seduta per prima e le serie già aperte */
      const on = C.filter((e) => e.matches('.on')).pop(), f = document.getElementById('giorno'); if (on) { on.click(); await finche(() => f.classList.contains('on') && vis(f)); await attesa(420); const s = f.querySelector('.g-sedute'), d = f.querySelector('.g-dati'); if (!vis(f) || s.getBoundingClientRect().top > d.getBoundingClientRect().top || !f.querySelector('.sets')) segna('il giorno toccato non mostra per prima la seduta'); f.querySelector('.fog-x').click(); await finche(() => !vis(f)); }
    }
  }
  /* il peso di domani c'è, e i conti tornano: le righe di «Come lo calcolo» fanno il numero dell'acqua; acqua e grasso fanno la differenza scritta sotto il peso */
  if (tab === 'oggi' && !visti.domani) {
    visti.domani = 1; ora = 'peso di domani'; const c = document.getElementById('domani-card'), giorni = giorniScritti.length;
    const g = (e) => { const t = txt(e).replace('−', '-').replace(',', '.'); return /come/.test(t) ? 0 : parseFloat(t) * (/kg/.test(t) ? 1000 : 1); };
    if (!c || c.hidden) { if (giorni > 40) segna('non si vede'); } else if (c.querySelector('.dm-num')) {
      const righe = Array.from(c.querySelectorAll('.dm-righe em')).reduce((s, e) => s + g(e), 0), acqua = g(c.querySelector('.dm-a b')), grasso = g(c.querySelector('.dm-g b')), tutto = g(c.querySelector('.dm-num span'));
      if (c.querySelectorAll('.dm-righe li').length < 4) segna('mancano righe'); if (Math.abs(righe - acqua) > 60) segna('le righe fanno ' + righe + ' g, il riquadro dice ' + acqua); if (Math.abs(acqua + grasso - tutto) > 60) segna('acqua e grasso fanno ' + (acqua + grasso) + ' g, sotto il peso c\'è ' + tutto);
      const chiede = c.querySelector('[data-dmq="k:verdura"]'), dentro = () => { const q = c.querySelector('.dm-chiedi'); if (!q) return; const R = q.getBoundingClientRect(); q.querySelectorAll('button,p,b').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > R.right - 6) segna('sporge dal riquadro delle domande: ' + txt(e).slice(0, 24)); }); }; dentro();
      if (!!chiede !== abbuffata) segna(chiede ? 'chiede senza motivo' : 'non chiede che cosa si è mangiato'); else if (chiede) {
        const legge = () => txt(c.querySelector('.dm-num')) + txt(c.querySelector('.dm-a b')) + txt(c.querySelector('.dm-fine b')), prima = legge(); chiede.click(); await attesa(400);
        if (!c.querySelector('[data-dmq="k:verdura"][aria-pressed="true"]')) segna('la risposta non resta accesa'); if (legge() === prima) segna('la risposta non cambia il numero'); c.querySelector('[data-dmq="k:verdura"]').click(); await attesa(300);
        /* finite le risposte arriva altro cibo da fuori (Yazio, un altro dispositivo): il numero si rifà e lo dice, e le risposte tornano già accese */
        const G = giorniScritti.slice(-2)[0], db = await window.claude.use('db'), cambia = async (x) => { await db.doc(G).set(Object.assign({}, window.__archivio.get(G), x)); await attesa(700); }, fatto = async () => { c.querySelector('[data-dm-fatto]').click(); await attesa(450); }, kcal = window.__archivio.get(G).kcal;
        if (!c.querySelector('[data-dmq="k:pizza"][aria-pressed="true"]')) { c.querySelector('[data-dmq="k:pizza"]').click(); await attesa(300); } await fatto();
        if (c.querySelector('.dm-chiedi') || !c.querySelector('[data-dm-apri]')) segna('dopo «Fatto» le domande restano aperte, o non si possono più cambiare'); if ((window.__archivio.get(G).cibo || {}).i !== kcal) segna('non ricorda con quante calorie si è risposto'); const allora = txt(c.querySelector('.dm-num b'));
        await cambia({ kcal: kcal + 900, carbs: 560, fat: 190 }); if (txt(c.querySelector('.dm-num b')) === allora) segna('altro cibo non cambia il peso di domani'); if (!/Ricalcolato/.test(txt(c.querySelector('.dm-agg')))) segna('non dice che ha ricalcolato'); if (!c.querySelector('.dm-chiedi') || !c.querySelector('[data-dmq="k:pizza"][aria-pressed="true"]')) segna('le risposte non tornano già accese'); else { dentro(); await fatto(); if (c.querySelector('.dm-chiedi')) segna('«Vanno bene» non chiude le domande'); }
        await cambia({ kcal }); await attesa(200);
      }
    }
  }
  /* il giorno è un foglio sopra la pagina: si apre dalla data di Oggi, mostra il giorno che si tocca, si trascina via, e sotto la pagina non si è mossa */
  const foglio = document.getElementById('giorno'), tocca = (e, tipo, x, y) => { const t = new Touch({ identifier: 1, target: e, clientX: x, clientY: y }); e.dispatchEvent(new TouchEvent(tipo, { bubbles: true, cancelable: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] })); };
  if (tab === 'oggi' && !visti.giorno) {
    visti.giorno = 1; ora = 'foglio del giorno'; window.scrollTo({ top: 240, behavior: 'instant' }); await attesa(80); const y = window.scrollY, giorni = () => Array.from(foglio.querySelectorAll('#cal [data-day]')), scelto = () => (foglio.querySelector('#cal .sel') || { dataset: {} }).dataset.day;
    document.getElementById('ht-data').click(); await finche(() => foglio.classList.contains('on') && vis(foglio)); await attesa(420);
    if (!foglio.classList.contains('on') || !vis(foglio)) segna('non si apre dalla data di Oggi');
    else {
      if (giorni().length < 28) segna('il mese ha ' + giorni().length + ' giorni'); const liberi = giorni().filter((e) => !e.disabled), g = liberi[Math.max(0, liberi.length - 3)], quale = g.dataset.day; g.click(); await finche(() => scelto() === quale); await attesa(250);
      if (scelto() !== quale || !txt(foglio.querySelector('#d-title')).startsWith(String(+quale.slice(8)))) segna('ho toccato ' + quale + ', mostra ' + scelto() + ' e scrive ' + txt(foglio.querySelector('#d-title')));
      foglio.querySelector('#d-date').click(); await finche(() => giorni().length === 7); await attesa(300); if (giorni().length !== 7) segna('chiuso il mese restano ' + giorni().length + ' giorni');
      const c = foglio.querySelector('.fog-c'), r = c.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) segna('fuori dallo schermo'); await ferma(); leggibile(foglio); await comodo(foglio);
      /* un dito che scorre di lato cambia giorno; uno che trascina giù la testata chiude */
      const corpo = foglio.querySelector('#d-stats'), prima = scelto(); tocca(corpo, 'touchstart', 100, 500); tocca(corpo, 'touchmove', 220, 505); tocca(corpo, 'touchend', 240, 505); await finche(() => scelto() < prima); await attesa(260); if (!(scelto() < prima)) segna('scorrendo di lato il giorno non cambia');
      const testa = foglio.querySelector('.fog-testa'); for (const [t, d] of [['touchstart', 0], ['touchmove', 40], ['touchmove', 160], ['touchmove', 260], ['touchend', 260]]) { tocca(testa, t, 120, 90 + d); await attesa(30); }
      if (!(await finche(() => !vis(foglio)))) { segna('trascinandolo giù non si chiude'); foglio.querySelector('.fog-x').click(); if (!(await finche(() => !vis(foglio)))) segna('la × non lo chiude'); }
      if (Math.abs(window.scrollY - y) > 2) segna('la pagina sotto si è mossa da ' + Math.round(y) + ' a ' + Math.round(window.scrollY));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  /* registrare in un attimo: il «+» apre il foglietto sul dato che manca, − e + spostano il numero, Salva scrive solo quello e lascia stare il resto del giorno */
  if (tab === 'oggi' && !visti.registra) {
    visti.registra = 1; ora = 'registra'; const F = document.getElementById('registra'), db = await window.claude.use('db'), oggi = new Date().toLocaleDateString('sv-SE'), K = 'days/' + oggi, vecchio = window.__archivio.get(K), leggi = () => window.__archivio.get(K) || {}, V = F.querySelector('#reg-v'), num = () => parseFloat(V.value.replace(',', '.')), via = async () => { F.querySelector('.fog-x').click(); await finche(() => !vis(F)); };
    const apre = async (q) => { document.querySelector(q).click(); await finche(() => F.classList.contains('on') && vis(F)); await attesa(420); if (!vis(F)) segna('non si apre: ' + q); }, voce = () => F.dataset.voce;
    await db.doc(K).set(Object.assign({}, vecchio, { note: 'resta', weight: undefined })); await attesa(500); await apre('#qa-fab');
    if (vis(F)) {
      if (voce() !== 'weight') segna('manca il peso ma apre ' + voce()); if (parseFloat(getComputedStyle(V).fontSize) < 40) segna('il numero è piccolo: ' + getComputedStyle(V).fontSize); const c = F.querySelector('.fog-c').getBoundingClientRect(); if (c.left < -1 || c.right > innerWidth + 1 || c.top < 0 || c.bottom > innerHeight + 1) segna('fuori dallo schermo');
      const a = num(); F.querySelector('[data-reg-passo="1"]').click(); if (Math.abs(num() - a - 0.1) > 0.001) segna('+ porta il peso da ' + a + ' a ' + num()); if (!txt(F.querySelector('#reg-nota'))) segna('non dice niente del peso');
      const p = num(); F.querySelector('#reg-salva').click(); if (!(await finche(() => !vis(F)))) segna('dopo Salva resta aperto: ' + txt(F.querySelector('#reg-msg'))); if (leggi().weight !== p) segna('ho salvato ' + p + ', nel giorno c\'è ' + leggi().weight); if (leggi().note !== 'resta' || leggi().steps !== (vecchio || {}).steps) segna('salvando il peso è cambiato altro');
      for (const k of ['kcal', 'steps', 'hevy']) { await apre('#qa-fab'); F.querySelector('[data-reg="' + k + '"]').click(); await attesa(250); await ferma(); leggibile(F); await comodo(F);
        if (k === 'kcal') { V.value = '19000'; V.dispatchEvent(new Event('input', { bubbles: true })); F.querySelector('[data-reg-stato="completo"]').click(); F.querySelector('#reg-salva').click(); await attesa(200); if (!/molto alte/.test(txt(F.querySelector('#reg-msg')))) segna('19.000 kcal passano senza chiedere'); V.value = '1850'; V.dispatchEvent(new Event('input', { bubbles: true })); F.querySelector('#reg-salva').click(); await finche(() => !vis(F)); if (leggi().kcal !== 1850 || (leggi().st || {}).kcal !== 'completo') segna('calorie non salvate: ' + leggi().kcal); }
        else { if (k === 'steps') { V.value = '23456'; V.dispatchEvent(new Event('input', { bubbles: true })); if (V.scrollWidth > V.clientWidth + 1) segna('un numero di cinque cifre non ci sta'); } await via(); } }
      if (document.querySelector('#registra #hevy-panel')) { await attesa(400); if (document.querySelector('#registra #hevy-panel')) segna('il pannello di Hevy non torna nel Profilo'); }
    }
    await db.doc(K).set(Object.assign({}, vecchio, { steps: undefined })); await attesa(500); document.getElementById('ht-add').click(); await finche(() => vis(foglio)); await attesa(420); const piu = foglio.querySelector('.ds-add[data-addfield="steps"]');
    if (!piu) segna('nel foglio del giorno non si possono aggiungere i passi'); else {
      piu.click(); await finche(() => F.classList.contains('on') && vis(F)); await attesa(420); const r = F.querySelector('.fog-c').getBoundingClientRect(), sopra = document.elementFromPoint(r.left + r.width / 2, r.top + 40); if (voce() !== 'steps' || !F.contains(sopra)) segna('«Aggiungi» dal giorno non apre il foglietto sopra');
      V.value = '7300'; V.dispatchEvent(new Event('input', { bubbles: true })); F.querySelector('#reg-salva').click(); await finche(() => !vis(F)); await attesa(300); if (!/7\.?300/.test(txt(foglio.querySelector('#d-stats')))) segna('salvati i passi, il foglio del giorno non si aggiorna');
    }
    foglio.querySelector('.fog-x').click(); await finche(() => !vis(foglio));
    if (vecchio) await db.doc(K).set(vecchio); else await db.doc(K).delete(); await attesa(400);
  }
  /* Progressi: le voci stanno su una riga; le settimane sono righe che si aprono, restano aperte quando la pagina si ridisegna, e un giorno toccato apre il foglio */
  if (tab === 'diario' && !visti.settimane) {
    visti.settimane = 1; ora = 'settimane'; const voci = Array.from(document.querySelectorAll('#tab-diario .dviews [data-dview]')).filter(vis), cima = voci.map((e) => Math.round(e.getBoundingClientRect().top));
    if (new Set(cima).size !== 1) segna('le voci di Progressi vanno a capo'); voci.forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) segna('la voce non ci sta: ' + txt(e)); });
    document.querySelector('[data-dview="storico"]').click(); await attesa(350); const righe = () => Array.from(document.querySelectorAll('#summary .stt-riga')), dentro = () => document.querySelector('#summary .stt-dentro');
    if (giorniScritti.length > 20 && !righe().length) segna('non ci sono settimane');
    if (righe().length) {
      const alta = document.documentElement.scrollHeight / innerHeight; if (alta > 4) segna('la pagina è lunga ' + alta.toFixed(1) + ' schermate'); righe()[0].click(); await finche(dentro); await attesa(300);
      if (!dentro() || dentro().querySelectorAll('.stt-g').length !== 7) segna('la settimana non si apre con i suoi sette giorni');
      else {
        window.dispatchEvent(new Event('resize')); await attesa(450); if (!dentro()) segna('quando la pagina si ridisegna la settimana si chiude'); await ferma(); leggibile(document.getElementById('tab-diario')); await comodo(document.body);
        const g = dentro().querySelector('.stt-g:not(:disabled)'); g.click(); await finche(() => vis(foglio)); await attesa(420); if (!vis(foglio) || foglio.querySelector('#cal .sel').dataset.day !== g.dataset.day) segna('un giorno toccato non apre il suo foglio'); else { foglio.querySelector('.fog-x').click(); if (!(await finche(() => !vis(foglio)))) segna('la × non chiude il foglio'); }
        righe()[0].click(); if (!(await finche(() => !dentro()))) segna('la settimana non si chiude');
      }
    }
    ora = 'calorie'; document.querySelector('[data-dview="calorie"]').click(); await attesa(350); const alta = document.documentElement.scrollHeight / innerHeight; if (alta > 3) segna('la pagina è lunga ' + alta.toFixed(1) + ' schermate');
    for (const d of Array.from(document.querySelectorAll('#energy-now [data-qc]')).filter(vis)) { if (d.querySelector('.ex-in').childNodes.length) segna('la riga «' + d.dataset.qc + '» è già pronta prima di aprirla'); d.open = true; await finche(() => d.querySelector('.ex-in').childNodes.length); if (txt(d.querySelector('.ex-in')).length < 30) segna('la riga «' + d.dataset.qc + '» si apre vuota'); }
    await ferma(); leggibile(document.getElementById('tab-diario')); await comodo(document.body); document.querySelector('[data-dview="peso"]').click(); await attesa(200);
  }
  let finita = false, calma = 0;
  while (performance.now() < fine) {
    const f = finestra();
    if (f) {
      if ((f.innerText || '').trim().length < 12) segna('finestra vuota');
      const nome = (f.id || '') + txt(f).replace(/[\d.,]+/g, '#').slice(0, 60); if (!visti.lette[nome]) { visti.lette[nome] = 1; await attesa(300); await ferma(); leggibile(f); await comodo(f); }
      const e = prossimo(f); if (e) { await premi(e); continue; }
      let chiusa = false;
      for (let i = 0; i < 4 && !chiusa; i++) { const c = finestra(); if (!c) { chiusa = true; break; } const b = Array.from(c.querySelectorAll('button')).filter((x) => vis(x) && (CHIUDI.test(txt(x)) || /chiudi/i.test(x.getAttribute('aria-label') || ''))).pop(); if (b) b.click(); else (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await attesa(80); chiusa = finestra() !== f; }
      if (!chiusa) break; /* finestra che chiede conferma: si riparte da una pagina nuova, ricordando i comandi già provati */
      continue;
    }
    if (sezione() && !vis(sezione()) && !prossimo(pagina())) await torna();
    const e = prossimo(pagina()) || prossimo(document.body);
    if (!e) { if (calma++ > 1) { finita = true; break; } await torna(); continue; }
    calma = 0; await premi(e);
  }
  controlla(); window.removeEventListener('error', suErrore); window.removeEventListener('unhandledrejection', suPromessa);
  return { n, visti, errori, finita };
}

const solo = process.argv[2], lavori = [];
for (const [c, sez, asp] of PROVE) for (const s of sez) if (!solo || solo === c || solo === c + ':' + s) lavori.push([c, s, Object.assign({ tema: process.env.TEMA || 'scuro', vista: process.env.VISTA || 'completa' }, asp)]);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let guasti = 0, comandi = 0; const t0 = Date.now();

async function lavoro([nome, tab, asp]) {
  const cx = await browser.newContext({ viewport: { width: asp.largo || 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block' }), pg = await cx.newPage(), errori = new Set();
  pg.on('dialog', (d) => (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {})); pg.on('filechooser', () => {});
  pg.on('pageerror', (e) => errori.add('errore della pagina: ' + e.message.slice(0, 200)));
  await cx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const docs = conti[nome](); if (docs['settings/main']) docs['settings/main'].vista = asp.vista;
  await cx.addInitScript(archivio, docs); await cx.addInitScript((a) => { try { localStorage.setItem('gj-tema', a.tema); localStorage.setItem('gj-vista', a.vista); } catch {} }, asp);
  if (process.env.LENTO) await (await cx.newCDPSession(pg)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.LENTO });
  let visti = {}, finita = false, giri = 0, n = 0; const inizio = Date.now();
  while (!finita && Date.now() - inizio < SECONDI * 1000 && giri < 25) {
    await pg.goto(base + '?giro=' + giri++); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(700);
    /* CARATTERE="DejaVu Sans": il carattere di sistema cambia da un telefono all'altro, e su GitHub è più largo */
    if (process.env.CARATTERE) { await pg.evaluate((c) => { const s = document.createElement('style'); s.textContent = '*{--f-body:"' + c + '"!important;--f-display:"' + c + '"!important}'; document.head.appendChild(s); }, process.env.CARATTERE); await pg.waitForTimeout(150); }
    const r = await pg.evaluate(esplora, { tab, visti, ms: Math.max(1000, SECONDI * 1000 - (Date.now() - inizio)) }).catch((e) => ({ n: 0, visti, errori: /navigation|context was destroyed/i.test(e.message) ? [] : ['pagina: ' + e.message.slice(0, 200)], finita: false }));
    visti = r.visti; n += r.n; finita = r.finita; r.errori.forEach((e) => errori.add(e));
  }
  await cx.close(); comandi += n; if (errori.size) guasti++;
  console.log((errori.size ? 'NO  ' : 'ok  ') + (nome + ' › ' + tab + (asp.tema === 'chiaro' ? ' · chiaro' : '') + (asp.vista === 'semplice' ? ' · semplice' : '')).padEnd(42) + String(n).padStart(4) + ' comandi' + (finita ? '' : ' (tempo finito)')); Array.from(errori).slice(0, 6).forEach((e) => console.log('      ' + e.slice(0, 380)));
}
/* il racconto: tutte le scene, a movimenti fermi. Quali carte escono dipende dal mese: alla fine si dice quali non si sono viste */
const viste = new Set();
async function lavoroRacconto([nome, che, tutto]) {
  const r = await (che === 'Capodanno' ? provaCapodanno : provaRacconto)({ browser, base, archivio, docs: conti[nome](), che, tutto }); if (nome === 'ricco' && !che && r.minimo < 20) r.errori.push('solo ' + r.minimo + ' scene con tanti dati'); if (r.errori.length) guasti++; comandi += r.scene; (r.viste || []).forEach((x) => viste.add(x));
  console.log((r.errori.length ? 'NO  ' : 'ok  ') + ('racconto › ' + nome + (che ? ' · ' + che : '')).padEnd(42) + String(r.scene).padStart(4) + ' scene'); r.errori.slice(0, 14).forEach((e) => console.log('      ' + e.slice(0, 300)));
}
async function lavoroNuovo(W) { const r = await provaLavoro({ browser, base, archivio, docs: conti.pieno(), W }); if (r.errori.length) guasti++; comandi++; console.log((r.errori.length ? 'NO  ' : 'ok  ') + ('lavoro da un collegamento · ' + W + ' px').padEnd(42)); r.errori.forEach((e) => console.log('      ' + e.slice(0, 300))); }
const racconti = !solo || solo === 'racconto' ? RACCONTI.concat([['ricco', 'Capodanno']]) : [], nuovi = !solo || solo === 'lavoro' ? [390, 1366] : [];
await Promise.all(Array.from({ length: INSIEME }, async () => { while (lavori.length) await lavoro(lavori.shift()); while (nuovi.length) await lavoroNuovo(nuovi.shift()); while (racconti.length) await lavoroRacconto(racconti.shift()); }));
if (viste.size) { const codice = ['17e-il-tuo-mese.js', '17f-giochi-e-paragone.js'].map((f) => readFileSync(new URL('../../sorgenti/script/03-app/' + f, import.meta.url), 'utf8')).join('\n'), tutte = Array.from(codice.matchAll(/WR_SCENE(?: = |, )\{([\s\S]*?)\}/g)).flatMap((m) => Array.from(m[1].matchAll(/'?([a-z-]+)'?: '/g), (x) => x[1])), mai = tutte.filter((x) => !viste.has(x)); console.log('scene viste: ' + viste.size + ' su ' + tutte.length + (mai.length ? ' (questa volta no: ' + mai.join(', ') + ')' : '')); }
await browser.close(); server.close();
console.log((guasti ? guasti + ' sezioni con errori' : 'Tutte le schermate a posto') + ': ' + comandi + ' comandi e scene in ' + Math.round((Date.now() - t0) / 1000) + ' secondi');
process.exit(guasti ? 1 : 0);
