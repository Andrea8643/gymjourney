// Apre l'app in un browser vero con conti di prova e preme ogni comando di ogni sezione.
// Fallisce se una schermata dà un errore, resta vuota, mostra valori rotti, testo che non si legge o testo non protetto,
// se è più larga del telefono, se due comandi si accavallano o se un campo si comporterebbe male su iPhone.
//   node tests/schermate/prova.mjs            tutte le prove (poco più di un minuto)
//   node tests/schermate/prova.mjs pieno:oggi solo un conto e una sezione
//   node tests/schermate/prova.mjs racconto   solo le scene del mese, dell'anno, del percorso e del paragone (racconto.mjs)
//   node tests/schermate/prova.mjs lavoro     solo il lavoro proposto da un collegamento (lavoro.mjs)
//   TEMA=chiaro VISTA=semplice                cambia tema e vista; SECONDI=20 cerca più a lungo in ogni sezione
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
const PROVE = [['pieno', SEZIONI], ['ostile', SEZIONI], ['vuoto', ['oggi', 'diario', 'dati']], ['pocheSettimane', ['diario', 'dati']], ['conData', ['diario', 'dati']], ['massa', ['diario']], ['raggiunto', ['diario', 'oggi']], ['senzaPiano', ['oggi', 'diario', 'dati']], ['abbuffata', ['oggi', 'diario']], ['aggiunto', ['oggi'], { largo: 360 }]];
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
  let ora = 'apertura', n = 0;
  const pulito = (s) => String(s).split('\n').slice(0, 3).join(' | ').replace(/http:\/\/[^/]+\//g, ''), segna = (m) => { const k = ora + ' ⇒ ' + m; if (!errori.includes(k)) errori.push(k); };
  const suErrore = (e) => segna(pulito(e.error && e.error.stack || e.message)), suPromessa = (e) => segna('promessa: ' + pulito(e.reason && e.reason.stack || e.reason));
  document.addEventListener('securitypolicyviolation', (e) => { if (e.violatedDirective.startsWith('script') || !/^https?:/.test(e.blockedURI)) segna('bloccato dalla protezione: ' + e.violatedDirective + ' ' + e.blockedURI + ' ' + (e.sample || '')); });
  window.addEventListener('error', suErrore); window.addEventListener('unhandledrejection', suPromessa); window.open = () => null; window.print = () => {};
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
  await attesa(500); leggibile(document.body); await comodo(document.body); visti.lette = visti.lette || {};
  /* dopo una giornata molto sopra il solito il pop-up compare da solo: da Oggi porta alle domande, altrove si chiude e non torna */
  const giorniScritti = Array.from(window.__archivio.keys()).filter((k) => k.startsWith('days/')).sort(), diIeri = window.__archivio.get(giorniScritti.slice(-2)[0]), abbuffata = !!(diIeri && diIeri.kcal > 3500);
  if (!visti.popup) {
    visti.popup = 1; ora = 'pop-up delle domande'; const pop = () => { const e = document.querySelector('#dm-pop.on'); return e && vis(e) ? e : null; };
    for (let i = 0; i < 70 && abbuffata && !pop(); i++) await attesa(100); if (abbuffata) await attesa(500);
    if (!!pop() !== abbuffata) segna(abbuffata ? 'non compare' : 'compare senza motivo');
    else if (abbuffata) {
      const giaDetto = !!(diIeri.cibo && diIeri.cibo.i); if (/altro cibo/.test(txt(pop())) !== giaDetto) segna('dice ' + txt(pop()).slice(0, 60));
      const p = pop().getBoundingClientRect(), barra = document.querySelector('.tabs').getBoundingClientRect(); if (p.left < 0 || p.right > innerWidth || p.bottom > barra.top || p.top < innerHeight * 0.4) segna('fuori posto'); leggibile(pop()); await comodo(document.body);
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
    }
  }
  /* il peso di domani c'è, e i conti tornano: le righe di «Come lo calcolo» fanno il numero dell'acqua; acqua e grasso fanno la differenza scritta sotto il peso */
  /* Profilo: chi ha deciso ogni numero e, se il piano manca, che lo si dica; ogni riga apre il suo passo e le finestre salvano quello che mostrano */
  const inUso = ((window.__archivio.get('settings/piano') || {}).versions || []).filter((v) => v.status === 'attiva' && v.from <= new Date().toLocaleDateString('sv-SE')).sort((x, y) => (x.from < y.from ? -1 : 1)).pop(), fino = async (c, m = 5000) => { const t = performance.now(); while (performance.now() - t < m) { if (c()) return true; await attesa(50); } return false; };
  if (tab === 'oggi' && !inUso && !visti.manca) {
    visti.manca = 1; ora = 'manca il piano'; const pop = () => { const e = document.querySelector('#pn-pop.on'); return e && vis(e) ? e : null; };
    if (!await fino(pop, 7000)) segna('senza un piano il pop-up non arriva'); else { await attesa(450); leggibile(pop()); await comodo(pop()); pop().querySelector('[data-pn-x]').click(); await attesa(450); if (pop()) segna('la × non chiude il pop-up del piano'); }
  }
  if (tab === 'dati' && !visti.profilo) {
    visti.profilo = 1; ora = 'profilo'; const q = (x) => document.querySelector(x), D = q('#profile-dialog'), db = await window.claude.use('db'), P0 = window.__archivio.get('settings/piano'), vai = async (k) => { q('#profile-tab-' + k).click(); await attesa(300); }, leggi = () => window.__archivio.get('settings/piano') || {};
    const lascia = async () => { if (D.open) { q('[data-profile-discard]').click(); await fino(() => !D.open); await attesa(120); } }, apri = async (x) => { q(x).click(); await fino(() => D.open && !D.classList.contains('is-closing')); await attesa(200); }, scrivi = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, salva = async () => { q('[data-profile-commit]').click(); await attesa(400); };
    q('.tab[data-tab="dati"]').click(); await fino(() => vis(q('#pr-chi'))); await vai('plan');
    if (!inUso) {
      if (!/Imposta il piano|parte il/.test(txt(q('#profile-plan-panel')))) segna('senza piano il Profilo non lo dice'); await vai('notices'); if (!(P0 && (P0.versions || []).length) && (!/imposta un piano/i.test(txt(q('#notices-body'))) || q('#profile-tab-notices .notice-count').hidden)) segna('manca l’avviso «imposta un piano»');
    } else {
      const tu = txt(q('.pr-g.is-tu')), app = txt(q('.pr-g.is-app')), mie = inUso.kcal.mode === 'manuale'; if (!/Attivo dal/.test(txt(q('.pr-stato')))) segna('non dice che il piano è attivo');
      if (!/Calorie/.test(mie ? tu : app) || /Calorie/.test(mie ? app : tu)) segna('le calorie stanno dalla parte sbagliata'); if (inUso.macros.mode !== 'ibrido' && !/carboidrati/i.test(inUso.macros.mode === 'manuale' ? tu : app)) segna('i macro stanno dalla parte sbagliata');
      for (const n of Array.from(document.querySelectorAll('.pr-piano .pr-r[data-profile-edit]')).map((e, i) => [i, e.dataset.profileEdit])) { document.querySelectorAll('.pr-piano .pr-r[data-profile-edit]')[n[0]].click(); await fino(() => D.open); await attesa(220); const c = q('.profile-steps [aria-current]'); if (!c || c.dataset.profileStep !== n[1]) segna('la riga ' + n[0] + ' del piano non apre il passo ' + n[1]); if (!n[0]) { for (const g of [1, 2, 3]) { await attesa(150); leggibile(D); await comodo(D); await salva(); } } await lascia(); }
      /* un obiettivo di passi: si scrive, si salva, si rilegge */
      await apri('.pr-piano .pr-r[data-profile-edit="2"]'); scrivi(q('[data-pk="v.steps.min"]'), '8250'); await attesa(500); await salva(); if (q('[data-profile-commit]').disabled) segna('il piano non si può salvare: ' + txt(q('#profile-save-status'))); else { await salva(); if (!await fino(() => (leggi().versions || []).some((v) => v.steps && v.steps.min === 8250))) segna('i passi scritti nel piano non restano'); }
      if (D.open) { q('[data-profile-close]').click(); await fino(() => !D.open); } await vai('plan'); if (!await fino(() => /8\.?250/.test(txt(q('.pr-g.is-tu'))))) segna('il piano salvato non si vede: ' + txt(q('.pr-g.is-tu')).slice(0, 80)); await db.doc('settings/piano').set(P0); await attesa(500);
    }
    /* il percorso: la strada, i sette giorni, e una medaglia disegnata per ogni traguardo (niente faccine) */
    await vai('journey'); if (document.querySelectorAll('.pr-7 button').length !== 7) segna('nella costanza non ci sono sette giorni'); q('[data-game-action="rewards"]').click(); await fino(() => q('#gj-game-dialog')); await attesa(350); const g = q('#gj-game-dialog'), n = g ? g.querySelectorAll('.mz svg').length : 0; if (n < 60) segna('traguardi disegnati: ' + n);
    if (/\p{Extended_Pictographic}/u.test((txt(q('#tab-dati')) + (g ? txt(g) : '')).replace(/[©®™↗]/g, ''))) segna('faccine fra i traguardi'); if (g) { leggibile(g); g.querySelector('[data-game-action="close"]').click(); await attesa(300); }
    /* eventi, lavoro, integratori: un tocco sulla tessera, un valore, e resta scritto */
    await vai('settings'); if (document.querySelectorAll('.pr-m').length < 12) segna('voci nelle impostazioni: ' + document.querySelectorAll('.pr-m').length);
    await apri('[data-profile-editor="eventi"]>summary'); q('[data-ev-k="lavoro"]').click(); if (vis(q('[data-ev-fine]'))) segna('un cambio che resta chiede la fine'); q('[data-ev-k="viaggio"]').click(); if (!vis(q('[data-ev-fine]'))) segna('un viaggio non chiede la fine'); await attesa(120); leggibile(D); await comodo(D); await salva(); if (!await fino(() => (leggi().events || []).some((e) => e.kind === 'viaggio'))) segna('l’evento non resta'); if (!/Viaggio/.test(txt(q('.im-lista')))) segna('l’evento salvato non si vede'); await lascia();
    await apri('[data-profile-editor="lavoro"]>summary'); const L = q('#job-new'), chiuso = L.closest('details'); if (chiuso) chiuso.open = true; await attesa(200); q('[data-lv-t="pesante"]').click(); scrivi(q('#job-new [name=hw]'), '38'); await attesa(150); leggibile(D); await comodo(D); await salva(); if (!await fino(() => (leggi().jobs || []).some((j) => j.type === 'pesante' && j.hoursWeek === 38))) segna('il lavoro non resta'); await lascia();
    await apri('[data-profile-editor="integratori"]>summary'); const piu = q('.profile-add-supp'); if (piu) piu.open = true; await attesa(200); q('[data-sup-p="1"]').click(); await attesa(150); leggibile(D); await comodo(D); await salva(); if (!await fino(() => (leggi().supplements || []).some((x) => x.name === 'Proteine in polvere'))) segna('l’integratore non resta'); await lascia();
    for (const t of ['aspetto', 'peso', 'import', 'backup', 'account']) { await apri('[data-profile-tool="' + t + '"]>summary'); leggibile(D); await comodo(D); q('[data-profile-close]').click(); await fino(() => !D.open); await attesa(120); }
    if (P0) await db.doc('settings/piano').set(P0); await attesa(500); await vai('plan');
  }
  /* fine Profilo */
  if (tab === 'oggi' && !visti.domani) {
    visti.domani = 1; ora = 'peso di domani'; const c = document.getElementById('domani-card'), giorni = giorniScritti.length;
    const g = (e) => { const t = txt(e).replace('−', '-').replace(',', '.'); return /come/.test(t) ? 0 : parseFloat(t) * (/kg/.test(t) ? 1000 : 1); };
    if (!c || c.hidden) { if (giorni > 40) segna('non si vede'); } else if (c.querySelector('.dm-num')) {
      const righe = Array.from(c.querySelectorAll('.dm-righe em')).reduce((s, e) => s + g(e), 0), acqua = g(c.querySelector('.dm-a b')), grasso = g(c.querySelector('.dm-g b')), tutto = g(c.querySelector('.dm-num span'));
      if (c.querySelectorAll('.dm-righe li').length < 4) segna('mancano righe'); if (Math.abs(righe - acqua) > 60) segna('le righe fanno ' + righe + ' g, il riquadro dice ' + acqua); if (Math.abs(acqua + grasso - tutto) > 60) segna('acqua e grasso fanno ' + (acqua + grasso) + ' g, sotto il peso c\'è ' + tutto);
      const chiede = c.querySelector('[data-dmq="k:verdura"]'), dentro = () => { const q = c.querySelector('.dm-chiedi'); if (!q) return; const R = q.getBoundingClientRect(); q.querySelectorAll('button,p,b').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > R.right - 6) segna('sporge dal riquadro delle domande: ' + txt(e).slice(0, 24)); }); }; dentro();
      if (!!chiede !== abbuffata) segna(chiede ? 'chiede senza motivo' : 'non chiede che cosa si è mangiato'); else if (chiede) {
        const T = (x) => { const e = c.querySelector(x); return e ? txt(e) : ''; }, legge = () => T('.dm-num') + T('.dm-a b') + T('.dm-fine b'), prima = legge(); chiede.click(); await attesa(400);
        if (!c.querySelector('[data-dmq="k:verdura"][aria-pressed="true"]')) segna('la risposta non resta accesa'); /* se la bilancia ha già visto quel giorno le risposte servono a imparare, e lo dice; se no cambiano il numero */
        if (!T('.dm-fine b')) { if (!/Imparo quanto ti pesa/.test(T('.dm-fine p'))) segna('non dice a che cosa servono le risposte: ' + T('.dm-fine p')); } else if (legge() === prima) segna('la risposta non cambia il numero'); c.querySelector('[data-dmq="k:verdura"]').click(); await attesa(300);
        /* finite le risposte arriva altro cibo da fuori (Yazio, un altro dispositivo): il numero si rifà e lo dice, e le risposte tornano già accese */
        const G = giorniScritti.slice(-2)[0], db = await window.claude.use('db'), cambia = async (x) => { await db.doc(G).set(Object.assign({}, window.__archivio.get(G), x)); await attesa(700); }, fatto = async () => { c.querySelector('[data-dm-fatto]').click(); await attesa(450); }, kcal = window.__archivio.get(G).kcal;
        if (!c.querySelector('[data-dmq="k:pizza"][aria-pressed="true"]')) { c.querySelector('[data-dmq="k:pizza"]').click(); await attesa(300); } await fatto();
        if (c.querySelector('.dm-chiedi') || !c.querySelector('[data-dm-apri]')) segna('dopo «Fatto» le domande restano aperte, o non si possono più cambiare'); if ((window.__archivio.get(G).cibo || {}).i !== kcal) segna('non ricorda con quante calorie si è risposto'); const allora = txt(c.querySelector('.dm-num b'));
        await cambia({ kcal: kcal + 900, carbs: 560, fat: 190 }); if (txt(c.querySelector('.dm-num b')) === allora) segna('altro cibo non cambia il peso di domani'); if (!/Ricalcolato/.test(txt(c.querySelector('.dm-agg')))) segna('non dice che ha ricalcolato'); if (!c.querySelector('.dm-chiedi') || !c.querySelector('[data-dmq="k:pizza"][aria-pressed="true"]')) segna('le risposte non tornano già accese'); else { dentro(); await fatto(); if (c.querySelector('.dm-chiedi')) segna('«Vanno bene» non chiude le domande'); }
        await cambia({ kcal }); await attesa(200);
      }
    }
  }
  /* la bilancia guarda una mattina alla volta e scrive sempre quale: senza il peso di oggi è oggi, e il numero di domani non si vede; scritto il peso
     dice com'è andata e passa a domani */
  if (tab === 'oggi' && !visti.bilancia) {
    visti.bilancia = 1; ora = 'bilancia'; const c = document.getElementById('domani-card'), G = giorniScritti.slice(-1)[0], D0 = window.__archivio.get(G), q = (x) => c.querySelector(x), testa = () => txt(q('.dm-testa')).toLowerCase(), quando = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    if (c && !c.hidden && q('.dm-num') && D0 && D0.weight > 0) {
      const db = await window.claude.use('db'), metti = async (x) => { await db.doc(G).set(x); await attesa(700); }, dice = (parola, n) => { if (!testa().includes(parola + ' sulla bilancia') || !testa().includes(quando(n))) segna('invece di «' + parola + ', ' + quando(n) + '» dice ' + testa()); }, senza = Object.assign({}, D0); delete senza.weight; dice('domani', 1); if (q('.dm-esito') && !/Avrei detto/.test(txt(q('.dm-esito')))) segna('dice di aver detto un numero che nessuno ha letto');
      await metti(senza); dice('oggi', 0); if (q('.dm-giorni,.dm-esito') || /domani peserai/i.test(txt(c))) segna('prima della pesata si vede già domani'); if (!q('.dm-pesati [data-addfield="weight"]')) segna('manca il comando per scrivere il peso'); leggibile(c); await comodo(document.body);
      /* prima della pesata le risposte su ieri cambiano il numero di oggi */
      if (abbuffata && !q('.dm-chiedi') && q('[data-dm-apri]')) { q('[data-dm-apri]').click(); await attesa(350); } if (abbuffata) { const legge = () => txt(q('.dm-num b')) + txt(q('.dm-a b')), v0 = legge(); if (!q('.dm-fine b')) segna('le risposte non mostrano il numero'); q('[data-dmq="k:verdura"]').click(); await attesa(400); if (legge() === v0) segna('la risposta su ieri non cambia il numero di oggi'); q('[data-dmq="k:verdura"]').click(); await attesa(400); }
      const detto = parseFloat(txt(q('.dm-num b')).replace(',', '.')), v = (x) => x.toFixed(1).replace('.', ',') + ' kg';
      await metti(Object.assign({}, D0, { weight: Math.round(detto * 10 + 1) / 10 })); dice('domani', 1); if (!/quasi giusto/.test(txt(q('.dm-esito'))) || !txt(q('.dm-esito')).includes('Avevo detto ' + v(detto))) segna('dopo la pesata non dice com\'è andata: ' + txt(q('.dm-esito')));
      await metti(Object.assign({}, D0, { weight: Math.round(detto * 10 + 12) / 10 })); if (!/sbagliato di 1,2 kg/.test(txt(q('.dm-esito')).replace(/\u00a0/g, ' '))) segna('non dice di quanto ha sbagliato: ' + txt(q('.dm-esito'))); leggibile(c);
      if (q('.dm-impara')) { q('.dm-impara').open = true; await attesa(200); if (c.querySelectorAll('.dm-mille li').length !== 6) segna('mancano i sei tipi di cibo'); leggibile(c); await comodo(document.body); q('.dm-impara').open = false; } else segna('manca che cosa ha imparato');
      await metti(D0);
    }
  }
  let finita = false, calma = 0;
  while (performance.now() < fine) {
    const f = finestra();
    if (f) {
      if ((f.innerText || '').trim().length < 12) segna('finestra vuota');
      const nome = (f.id || '') + txt(f).replace(/[\d.,]+/g, '#').slice(0, 60); if (!visti.lette[nome]) { visti.lette[nome] = 1; await attesa(300); leggibile(f); await comodo(f); }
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
