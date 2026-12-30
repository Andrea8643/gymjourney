// Il racconto del mese e dell'anno (17e-il-tuo-mese.js): apre ogni scena di ogni conto di prova su uno schermo basso, su un telefono
// e al computer, con i movimenti fermi. Ogni scritta deve stare nel palco, sotto i comandi, senza toccarne un'altra, ed essere leggibile.
// Lo lancia prova.mjs; da solo: node tests/schermate/prova.mjs racconto. Con CARATTERE="DejaVu Sans" si prova un altro carattere:
// quello di sistema cambia da una macchina all'altra, e da un telefono all'altro.
/* l'ultimo giro ha lettere più larghe del 10%: ogni telefono ha il suo carattere, e niente deve uscire lo stesso */
export const FORMATI = [[360, 640], [390, 844], [1366, 768], [844, 390], [360, 640, 'lettere larghe']];
/* conto, che cosa si racconta ('' = il mese di adesso, 'anno', 'passato' = un mese già chiuso), si provano anche quiz e immagini */
export const RACCONTI = [['ricco', '', true], ['ricco', 'passato'], ['anno', 'anno', true], ['ostile', ''], ['vuoto', ''], ['pocheSettimane', ''], ['massa', '', true], ['raggiunto', '', true], ['senzaPiano', ''], ['conData', '']];

/* gira dentro la pagina */
async function percorri({ che, tutto }) {
  const errori = [], dorme = (m) => new Promise((r) => setTimeout(r, m)), piu = (m) => { if (!errori.includes(m)) errori.push(m); };
  document.querySelector('.tab[data-tab="diario"]').click(); await dorme(120); document.querySelector('[data-dview="curiosita"]').click(); await dorme(160);
  const B = Array.from(document.querySelectorAll('#month-banner-cu [data-month-open]')), b = che === 'anno' ? B.find((x) => x.dataset.monthOpen.length === 4) : che === 'passato' ? B.slice(1).find((x) => x.dataset.monthOpen.length === 7) : B[0]; if (!b) return { errori: ['manca la copertina ' + (che || 'del mese')], n: 0 };
  b.click(); await dorme(60);
  const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), rgba = (t) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = t; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sopra = (a, z) => [0, 1, 2].map((i) => a[i] * a[3] + z[i] * (1 - a[3])), lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }, contrasto = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
  /* copertine: la scritta bianca si legge sul colore del mese, e non finisce sotto il pulsante */
  B.forEach((x) => { const c = getComputedStyle(x).getPropertyValue('--c1'); if (c && contrasto([255, 255, 255], rgba(c)) < 4.5) piu('copertina ' + x.dataset.monthOpen + ': la scritta si legge poco'); });
  { const g = document.querySelector('#month-banner-cu .wrb-go').getBoundingClientRect(), r = document.createRange(); document.querySelectorAll('#month-banner-cu .wrb-t>:not(.wrb-go)').forEach((e) => { r.selectNodeContents(e); Array.from(r.getClientRects()).forEach((k) => { if (k.right > g.left - 4 && k.left < g.right && k.bottom > g.top && k.top < g.bottom) piu('copertina: «' + e.textContent.slice(0, 20) + '» finisce sotto il pulsante'); }); }); }
  const scena = () => document.querySelector('.wr-scene>:last-child'); let n = 0, ids = [];
  for (; n < 40 && scena(); n++) {
    const s = scena(), id = s.dataset.id, P = document.querySelector('.wr-palco').getBoundingClientRect(), Z = P.width / document.querySelector('.wr-palco').offsetWidth, alto = document.querySelector('.wr-alto').getBoundingClientRect(), S = getComputedStyle(s), dice = (m) => piu(id + ': ' + m); ids.push(id);
    const rotto = (s.innerText + document.querySelector('.wr-voce').textContent).match(/.{0,24}(undefined|NaN|Infinity|\[object|null).{0,20}/); if (rotto) dice('valore rotto «' + rotto[0] + '»'); if (window.__xss || document.querySelector('[data-bad]')) { dice('testo non protetto'); window.__xss = 0; break; }
    /* le scritte vere, misurate riga per riga */
    const F = []; s.querySelectorAll('*').forEach((e) => {
      if (e.closest('.wr-nastri,.wr-pioggia,.ret,.wr-emoji,.wr-cielo')) return; const t = Array.from(e.childNodes).filter((c) => c.nodeType === 3 && /[\p{L}\p{N}]/u.test(c.data)); if (!t.length) return;
      const r = document.createRange(); let q = null; t.forEach((c) => { r.selectNodeContents(c); Array.from(r.getClientRects()).forEach((k) => { if (k.width) q = q ? { l: Math.min(q.l, k.left), r: Math.max(q.r, k.right), t: Math.min(q.t, k.top), b: Math.max(q.b, k.bottom) } : { l: k.left, r: k.right, t: k.top, b: k.bottom }; }); }); if (!q) return;
      const z = getComputedStyle(e), px = parseFloat(z.fontSize) * Z, nome = '«' + e.textContent.trim().slice(0, 26) + '»', m = Math.max(0, ((q.b - q.t) - Math.round((q.b - q.t) / (px * 1.2)) * px * 0.74) / 2); F.push({ e, q, nome, m: Math.min(m, px * 0.24) });
      if (q.l < P.left - 1 || q.r > P.right + 1) dice(nome + ' esce di lato (' + Math.round(q.l - P.left) + ', ' + Math.round(P.right - q.r) + ')'); if (q.b - px * 0.2 > P.bottom || q.t + px * 0.2 < alto.bottom - 4) dice(nome + ' esce in alto o in basso (' + Math.round(q.t - alto.bottom) + ', ' + Math.round(P.bottom - q.b) + ')');
      if (px < 10 * Z) dice(nome + ' è a ' + px.toFixed(1) + ' punti');
      const riga = e.closest('.wr-r'); if (riga && q.r > riga.getBoundingClientRect().right + 1.5) dice(nome + ' è tagliato');
      const strati = [rgba(z.color)]; let g = e, fondo = null; for (; g && g !== s; g = g.parentElement) { const y = getComputedStyle(g), w = g.getBoundingClientRect(), cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2; if (cx < w.left || cx > w.right || cy < w.top || cy > w.bottom) continue; if (/gradient/.test(y.backgroundImage) && !/repeating/.test(y.backgroundImage)) { fondo = [[43, 20, 112], [16, 10, 43]]; break; } const c = rgba(y.backgroundColor); if (c[3] > 0) { strati.push(c); if (c[3] > 0.98) { fondo = [c]; break; } } const pr = getComputedStyle(g, '::before'); if (g.matches('.wr-top li')) { const d = rgba(pr.backgroundColor); strati.push(d); if (d[3] > 0.98) { fondo = [d]; break; } } }
      (fondo || [rgba(S.getPropertyValue('--a')), rgba(S.getPropertyValue('--b'))]).forEach((f0) => { let f = f0; strati.slice(1).reverse().forEach((c) => { f = sopra(c, f); }); const k = contrasto(sopra(strati[0], f), f); if (k < (px >= 24 * Z ? 3 : 4.5)) dice(nome + ' si legge poco (' + k.toFixed(1) + ')'); });
    });
    F.forEach((a, i) => F.slice(i + 1).forEach((c) => { if (a.e.contains(c.e) || c.e.contains(a.e)) return; const x = Math.min(a.q.r, c.q.r) - Math.max(a.q.l, c.q.l), y = Math.min(a.q.b - a.m, c.q.b - c.m) - Math.max(a.q.t + a.m, c.q.t + c.m); if (x > 2 && y > 2) dice(a.nome + ' tocca ' + c.nome); }));
    /* la figura resta nel suo spazio, sopra le parole */
    const arte = s.querySelector('.wr-arte>*'), giu = s.querySelector('.wr-giu'); if (arte && giu && arte.getBoundingClientRect().bottom > giu.getBoundingClientRect().top + 3) dice('la figura finisce sulle parole');
    if (s.classList.contains('t-notte') && !S.getPropertyValue('--tx')) dice('mancano i colori');
    const Q = Array.from(s.querySelectorAll('[data-wr-scelta]')); if (Q.length && (Q.length !== 3 || new Set(Q.map((x) => x.textContent)).size !== 3)) dice('le risposte sono ' + Q.map((x) => x.textContent).join(', '));
    if (Q.length && tutto) { Q[0].click(); if (s.querySelectorAll('.giusta').length !== 1 || !s.querySelector('.wr-esito').textContent) dice('non dice se la risposta è giusta'); const e = s.querySelector('.wr-esito').getBoundingClientRect(); if (e.bottom > P.bottom || e.right > P.right) dice('l\'esito esce dallo schermo'); if (innerWidth === 390) { await dorme(2050); if (scena() === s) dice('dopo la risposta non va avanti'); continue; } }
    const cond = document.querySelector('.wr-condividi'); if (tutto && innerWidth === 390 && !cond.hidden) { cond.click(); let im = null; for (let i = 0; i < 60 && !im; i++) { await dorme(25); im = document.querySelector('.gj-share img'); } if (!im) dice('non prepara l\'immagine'); else { await im.decode().catch(() => {}); if (im.naturalWidth !== 1080 || im.naturalHeight !== 1920) dice('immagine di ' + im.naturalWidth + ' × ' + im.naturalHeight); document.querySelector('.gj-share-x').click(); } }
    const av = document.querySelector('.wr-succ'); if (av.hidden) { n++; break; } av.click(); await dorme(4);
  }
  if (ids[ids.length - 1] !== 'finale') piu('non arriva in fondo: ' + ids.join(', ')); if (new Set(ids).size !== ids.length) piu('scene ripetute');
  document.querySelector('.wr-x').click(); if (document.querySelector('.wr') || document.documentElement.classList.contains('ms-open')) piu('non si chiude');
  return { errori, n, ids };
}

/* un racconto su tutti i formati: restituisce gli errori trovati */
export async function provaRacconto({ browser, base, archivio, docs, che, tutto }) {
  const errori = []; let scene = 0, minimo = 99;
  for (const [W, H, largo] of FORMATI) {
    const cx = await browser.newContext({ viewport: { width: W, height: H }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), pg = await cx.newPage(); pg.on('pageerror', (e) => errori.push(W + ' px · errore della pagina: ' + e.message.slice(0, 200)));
    await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); await cx.addInitScript(archivio, docs);
    await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(600); await pg.evaluate(([largo, carattere]) => { const i = document.querySelector('#intro'); if (i) i.remove(); if (largo) { const s = document.createElement('style'); s.textContent = '.wr *{letter-spacing:.07em!important}'; document.head.appendChild(s); } if (carattere) { const s = document.createElement('style'); s.textContent = '*{--f-body:"' + carattere + '"!important}'; document.head.appendChild(s); } }, [largo, process.env.CARATTERE || '']);
    const r = await pg.evaluate(percorri, { che, tutto }).catch((e) => ({ errori: [e.message.slice(0, 300)], n: 0 })); r.errori.forEach((e) => errori.push(W + ' px' + (largo ? ', ' + largo : '') + ' · ' + e)); scene += r.n; minimo = Math.min(minimo, r.n); await cx.close();
  }
  return { errori, scene, minimo };
}

/* nei primi giorni di gennaio la copertina dell'anno sta in cima a Oggi, si apre con un tocco e racconta un anno finito */
export async function provaCapodanno({ browser, base, archivio, docs }) {
  const errori = [], anno = new Date().getUTCMonth() === 0 && new Date().getUTCDate() < 7 ? new Date().getUTCFullYear() - 1 : new Date().getUTCFullYear(), cx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), pg = await cx.newPage(); pg.on('pageerror', (e) => errori.push('errore della pagina: ' + e.message.slice(0, 200)));
  await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); await cx.addInitScript(archivio, docs); await pg.clock.setFixedTime(new Date(anno + 1 + '-01-03T10:00:00+01:00'));
  await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(700);
  const r = await pg.evaluate(() => { const i = document.querySelector('#intro'); if (i) i.remove(); document.querySelector('.tab[data-tab="oggi"]').click(); const b = document.querySelector('#month-banner-oggi button'), h = document.querySelector('#hero-today'); if (!b || !b.getClientRects().length) return { no: 'in Oggi non c\'è la copertina' }; const sopra = b.getBoundingClientRect().top < h.getBoundingClientRect().top; b.click(); const t = document.querySelector('.wr').getAttribute('aria-label'); let n = 0; while (!document.querySelector('.wr-succ').hidden && n++ < 40) document.querySelector('.wr-succ').click(); return { sopra, t, fine: document.querySelector('.wr-scene>:last-child').innerText.replace(/\s+/g, ' ') }; });
  await pg.evaluate(() => { document.querySelector('.wr-x').click(); document.querySelector('#month-banner-oggi button').click(); }); await pg.waitForTimeout(100);
  const T = await pg.locator('.wr-tocca').boundingBox(); await pg.mouse.click(T.x + 12, T.y + T.height / 2); await pg.waitForTimeout(100); const dopo = await pg.evaluate(() => document.querySelector('.wr-scene>:last-child').dataset.id); if (dopo === 'copertina') errori.push('«Tocca per iniziare» non fa iniziare');
  if (r.no) errori.push(r.no); else { if (!r.sopra) errori.push('la copertina non è in cima'); if (!r.t.includes(String(anno))) errori.push('non apre l\'anno: ' + r.t); if (/non è finito/.test(r.fine) || !r.fine.includes(String(anno + 1))) errori.push('il finale non è quello di un anno finito: ' + r.fine.slice(-90)); }
  await cx.close(); return { errori, scene: 1, minimo: 99 };
}
