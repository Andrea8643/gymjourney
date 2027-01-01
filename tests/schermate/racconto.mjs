// Il racconto del mese, dell'anno, di tutto il percorso e il paragone fra due mesi: apre ogni scena di ogni conto di prova, fa ogni
// gioco, su uno schermo basso, su un telefono
// e al computer, con i movimenti fermi. Ogni scritta deve stare nel palco, sotto i comandi, senza toccarne un'altra, ed essere leggibile.
// Lo lancia prova.mjs; da solo: node tests/schermate/prova.mjs racconto. Con CARATTERE="DejaVu Sans" si prova un altro carattere:
// quello di sistema cambia da una macchina all'altra, e da un telefono all'altro.
/* l'ultimo giro ha lettere più larghe del 10%: ogni telefono ha il suo carattere, e niente deve uscire lo stesso */
export const FORMATI = [[360, 640], [390, 844], [1366, 768], [844, 390], [360, 640, 'lettere larghe']];
/* conto, che cosa si racconta, si fanno anche i giochi e le immagini. '' = il mese di adesso, 'passato' = quello prima (con la freccia),
   'tutto' = il percorso, 'paragona' = due mesi interi, 'stessi' = gli stessi giorni, 'anno', un numero = quanti mesi fa.
   I giochi e le curiosità girano ogni mese: quattro mesi di fila li fanno vedere quasi tutti */
export const RACCONTI = [['ricco', '', true], ['ricco', 'passato', true], ['ricco', 'tutto', true], ['ricco', 'paragona', true], ['ricco', 'stessi'], ['anno', 'anno', true], ['anno', 1], ['anno', 2, true], ['anno', 3, true], ['anno', 4], ['anno', 6], ['vario', '', true], ['vario', 1, true], ['vario', 2, true], ['vario', 3], ['ostile', ''], ['ostile', 'tutto'], ['ostile', 'paragona', true], ['vuoto', ''], ['vuoto', 'tutto'], ['pocheSettimane', ''], ['massa', '', true], ['raggiunto', ''], ['senzaPiano', ''], ['conData', '']];

/* gira dentro la pagina */
async function percorri({ che, tutto }) {
  const errori = [], dorme = (m) => new Promise((r) => setTimeout(r, m)), piu = (m) => { if (!errori.includes(m)) errori.push(m); };
  document.querySelector('.tab[data-tab="diario"]').click(); await dorme(120); document.querySelector('[data-dview="curiosita"]').click(); await dorme(160);
  const S0 = () => document.querySelector('#month-banner-cu'), tocca = (q) => { const x = S0().querySelector(q); if (!x || x.disabled) { piu('scheda: manca ' + q); return; } x.click(); }; if (!S0().querySelector('.wrx')) return { errori: ['manca la scheda del racconto'], n: 0 };
  if (che === 'passato') tocca('[data-wrx-vai="-1"]'); if (che === 'tutto') tocca('[data-wrx="tutto"]'); if (che === 'paragona' || che === 'stessi') tocca('[data-wrx="paragona"]'); if (che === 'paragona' && S0().querySelector('[data-wrx-modo="interi"]')) tocca('[data-wrx-modo="interi"]');
  /* un mese qualunque, o l'anno: lo stesso comando della scheda, con un'altra chiave */
  const oggi = new Date(), chiave = che === 'anno' ? String(oggi.getFullYear()) : typeof che === 'number' ? new Date(oggi.getFullYear(), oggi.getMonth() - che, 15).toLocaleDateString('sv-SE').slice(0, 7) : /^sfida/.test(che) ? 'sfida:' + Object.keys(window.__archivio.get('settings/sfide') || {}).filter((k) => /^\d/.test(k)).sort().pop() : null, b = chiave ? document.body.appendChild(Object.assign(document.createElement('button'), { hidden: true })) : S0().querySelector('[data-month-open]'); if (chiave) b.dataset.monthOpen = chiave; if (!b) return { errori: ['non c\'è niente da guardare'], n: 0 };
  const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), rgba = (t) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = t; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sopra = (a, z) => [0, 1, 2].map((i) => a[i] * a[3] + z[i] * (1 - a[3])), lum = (c) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }, contrasto = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
  /* la scheda: ogni scritta sta dentro, non ne tocca un'altra, e la scritta bianca si legge sul colore del mese */
  { const X = S0().querySelector('.wrx'), R = X.getBoundingClientRect(), z = getComputedStyle(X); ['--c1', '--a1', '--b1'].forEach((v) => { const c = z.getPropertyValue(v).trim(); if (c && contrasto([255, 255, 255], rgba(c)) < 4.5) piu('scheda ' + v + ' ' + c + ': la scritta si legge poco'); });
    const T = Array.from(X.querySelectorAll('small,b,p,button,.wrx-due>i')).filter((e) => e.textContent.trim() || e.tagName === 'BUTTON').map((e) => ({ e, r: e.getBoundingClientRect(), n: (e.textContent || e.getAttribute('aria-label')).trim().slice(0, 20) })); T.forEach((a, i) => { if (a.r.left < R.left + 5 || a.r.right > R.right - 5 || a.e.scrollWidth > a.e.clientWidth + 1 && a.e.clientWidth) piu('scheda: «' + a.n + '» esce'); if (a.e.tagName === 'BUTTON' && a.r.height < 43.5) piu('scheda: «' + a.n + '» è alto ' + Math.round(a.r.height)); T.slice(i + 1).forEach((d) => { if (a.e.contains(d.e) || d.e.contains(a.e)) return; if (Math.min(a.r.right, d.r.right) - Math.max(a.r.left, d.r.left) > 1.5 && Math.min(a.r.bottom, d.r.bottom) - Math.max(a.r.top, d.r.top) > 4) piu('scheda: «' + a.n + '» tocca «' + d.n + '»'); }); }); }
  b.click(); await dorme(60);
  const scena = () => document.querySelector('.wr-scene>.viva'); let n = 0, ids = [], attesa = false;
  /* tutto quello che si legge in una scena, com'è adesso */
  const esamina = (s, dopo) => {
    const id = s.dataset.id + (dopo ? ' (risposta)' : ''), P = document.querySelector('.wr-palco').getBoundingClientRect(), Z = P.width / document.querySelector('.wr-palco').offsetWidth, alto = document.querySelector('.wr-alto').getBoundingClientRect(), S = getComputedStyle(s), dice = (m) => piu(id + ': ' + m);
    const rotto = (s.innerText + document.querySelector('.wr-voce').textContent).match(/.{0,24}(undefined|NaN|Infinity|\[object|null).{0,20}/); if (rotto) dice('valore rotto «' + rotto[0] + '»'); if (window.__xss || document.querySelector('[data-bad]')) { dice('testo non protetto'); window.__xss = 0; return false; }
    /* le scritte vere, misurate riga per riga */
    const F = []; s.querySelectorAll('*').forEach((e) => {
      if (e.closest('.wr-nastri,.wr-pioggia,.wr-emoji,.wr-cielo')) return; if (e.closest('.wr-carta') ? e.closest('.ret') : getComputedStyle(e).visibility === 'hidden') return; const t = Array.from(e.childNodes).filter((c) => c.nodeType === 3 && /[\p{L}\p{N}]/u.test(c.data)); if (!t.length) return;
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
    if (s.classList.contains('t-notte') && !S.getPropertyValue('--tx')) dice('mancano i colori'); return true;
  };
  for (; n < 45 && scena(); n++) {
    const s = scena(), id = s.dataset.id, dice = (m) => piu(id + ': ' + m), P = document.querySelector('.wr-palco').getBoundingClientRect(); ids.push(id); if (!esamina(s)) break;
    const Q = Array.from(s.querySelectorAll('[data-wr-scelta]')); if (Q.length && (Q.length > 4 || new Set(Q.map((x) => x.textContent)).size !== Q.length)) dice('le risposte sono ' + Q.map((x) => x.textContent).join(', '));
    /* ogni gioco si fa davvero: la risposta si legge, sta nello schermo, e la prima volta si aspetta che vada avanti da sé */
    if (tutto) {
      const uno = (q) => s.querySelector(q), O = Array.from(s.querySelectorAll('[data-wr-ord]')), gioco = Q[0] || uno('[data-wr-torre]') || uno('[data-wr-carta]') || O[0] || uno('[data-wr-miss]') || uno('[data-wr-scopri]');
      if (gioco) {
        const corsa = uno('.wr-corsia input'); if (corsa) { corsa.value = +corsa.min + (corsa.max - corsa.min) / 2; corsa.dispatchEvent(new Event('input')); if (uno('.wr-cur b').textContent.replace(/\D/g, '') !== String(Math.round(corsa.value))) dice('il numero non segue il dito'); }
        if (uno('[data-wr-miss="altra"]')) { const prima = uno('.wr-tt').textContent; uno('[data-wr-miss="altra"]').click(); if (uno('.wr-tt').textContent === prima) dice('«Un\'altra» non cambia'); }
        if (O.length) O.forEach((x) => x.click()); else if (uno('[data-wr-miss]')) uno('[data-wr-miss="si"]').click(); else gioco.click();
        if (!s.classList.contains('risposto')) dice('non registra la risposta'); if (Q.length && s.querySelectorAll('.giusta').length !== 1) dice('non dice qual era quella giusta'); const e = uno('.wr-esito'); if (e && !e.textContent.trim()) dice('non dice com\'è andata'); if (e && e.getBoundingClientRect().bottom > P.bottom + 1) dice('l\'esito esce dallo schermo'); await dorme(20); esamina(s, true);
        if (!attesa && innerWidth === 390 && Q.length) { attesa = true; await dorme(2900); if (scena() === s) dice('dopo la risposta non va avanti'); continue; }
      }
    }
    const cond = document.querySelector('.wr-condividi'); if (tutto && innerWidth === 390 && !cond.hidden) { cond.click(); let im = null; for (let i = 0; i < 60 && !im; i++) { await dorme(25); im = document.querySelector('.gj-share img'); } if (!im) dice('non prepara l\'immagine'); else { await im.decode().catch(() => {}); if (im.naturalWidth !== 1080 || im.naturalHeight !== 1920) dice('immagine di ' + im.naturalWidth + ' × ' + im.naturalHeight); document.querySelector('.gj-share-x').click(); } }
    const av = document.querySelector('.wr-succ'); if (av.hidden) { n++; break; } av.click(); await dorme(4);
  }
  if (!/finale$/.test(ids[ids.length - 1])) piu('non arriva in fondo: ' + ids.join(', ')); if (new Set(ids).size !== ids.length) piu('scene ripetute');
  if (che === 'paragona' || che === 'stessi' || /^sfida/.test(che) ? ids[0] !== 'vs-copertina' : ids[0] !== 'copertina') piu('comincia da ' + ids[0]); document.querySelector('.wr-x').click(); if (document.querySelector('.wr') || document.documentElement.classList.contains('ms-open')) piu('non si chiude');
  return { errori, n, ids };
}

/* un racconto su tutti i formati: restituisce gli errori trovati */
export async function provaRacconto({ browser, base, archivio, docs, prima, che, tutto }) {
  const errori = [], viste = new Set(); let scene = 0, minimo = 99;
  /* computer e telefono girato hanno lo stesso palco, solo più grande o più piccolo: li provano i racconti completi */
  for (const [W, H, largo] of FORMATI.filter((f) => tutto || f[0] < 600)) {
    const cx = await browser.newContext({ viewport: { width: W, height: H }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), pg = await cx.newPage(); pg.on('pageerror', (e) => errori.push(W + ' px · errore della pagina: ' + e.message.slice(0, 200)));
    await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); if (prima) await cx.addInitScript(...prima); await cx.addInitScript(archivio, docs);
    await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(600); if (prima) await pg.waitForFunction(() => Object.keys(window.__archivio.get('settings/sfide') || {}).some((k) => /^\d/.test(k)), null, { timeout: 8000 }).catch(() => errori.push(W + ' px · l’albo della sfida resta vuoto')); await pg.evaluate(([largo, carattere]) => { const i = document.querySelector('#intro'); if (i) i.remove(); if (largo) { const s = document.createElement('style'); s.textContent = '.wr *{letter-spacing:.07em!important}'; document.head.appendChild(s); } if (carattere) { const s = document.createElement('style'); s.textContent = '*{--f-body:"' + carattere + '"!important}'; document.head.appendChild(s); } }, [largo, process.env.CARATTERE || '']);
    const r = await pg.evaluate(percorri, { che, tutto }).catch((e) => ({ errori: [e.message.slice(0, 300)], n: 0 })); r.errori.forEach((e) => errori.push(W + ' px' + (largo ? ', ' + largo : '') + ' · ' + e)); scene += r.n; minimo = Math.min(minimo, r.n); (r.ids || []).forEach((x) => viste.add(x)); await cx.close();
  }
  return { errori, scene, minimo, viste };
}

/* nei primi giorni di gennaio la copertina dell'anno sta in cima a Oggi, si apre con un tocco e racconta un anno finito */
export async function provaCapodanno({ browser, base, archivio, docs }) {
  const errori = [], anno = new Date().getUTCMonth() === 0 && new Date().getUTCDate() < 7 ? new Date().getUTCFullYear() - 1 : new Date().getUTCFullYear(), cx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), pg = await cx.newPage(); pg.on('pageerror', (e) => errori.push('errore della pagina: ' + e.message.slice(0, 200)));
  await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); await cx.addInitScript(archivio, docs); await pg.clock.setFixedTime(new Date(anno + 1 + '-01-03T10:00:00+01:00'));
  await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(700);
  const r = await pg.evaluate(() => { const i = document.querySelector('#intro'); if (i) i.remove(); document.querySelector('.tab[data-tab="oggi"]').click(); const b = document.querySelector('#month-banner-oggi button'), h = document.querySelector('#hero-today'); if (!b || !b.getClientRects().length) return { no: 'in Oggi non c\'è la copertina' }; const sopra = b.getBoundingClientRect().top < h.getBoundingClientRect().top; b.click(); const t = document.querySelector('.wr').getAttribute('aria-label'); let n = 0; while (!document.querySelector('.wr-succ').hidden && n++ < 40) document.querySelector('.wr-succ').click(); return { sopra, t, fine: document.querySelector('.wr-scene>.viva').innerText.replace(/\s+/g, ' ') }; });
  await pg.evaluate(() => { document.querySelector('.wr-x').click(); document.querySelector('#month-banner-oggi button').click(); }); await pg.waitForTimeout(100);
  const T = await pg.locator('.wr-tocca').boundingBox(); await pg.mouse.click(T.x + 12, T.y + T.height / 2); await pg.waitForTimeout(100); const dopo = await pg.evaluate(() => document.querySelector('.wr-scene>.viva').dataset.id); if (dopo === 'copertina') errori.push('«Tocca per iniziare» non fa iniziare');
  if (r.no) errori.push(r.no); else { if (!r.sopra) errori.push('la copertina non è in cima'); if (!r.t.includes(String(anno))) errori.push('non apre l\'anno: ' + r.t); if (/non è finito/.test(r.fine) || !r.fine.includes(String(anno + 1))) errori.push('il finale non è quello di un anno finito: ' + r.fine.slice(-90)); }
  await cx.close(); return { errori, scene: 1, minimo: 99 };
}

/* il passaggio da una scena all'altra, con i movimenti accesi. Un telefono anima senza scatti solo posizione, grandezza e trasparenza: il resto
   lo ridisegna a ogni fotogramma. Si controlla come sono fatte le animazioni, non quanto corre la macchina che prova: così vale ovunque */
async function passa({ che }) {
  const errori = [], dorme = (m) => new Promise((r) => setTimeout(r, m)), piu = (m) => { if (!errori.includes(m)) errori.push(m); }, $ = (q) => document.querySelector(q), viva = () => $('.wr-scene>.viva'), pronta = () => $('.wr-scene>.pronta'), giri = (e) => e.getAnimations({ subtree: true }), dura = (a) => a.effect.getComputedTiming().endTime, aspetta = async (f, ms) => { for (let t = 0; t < ms; t += 40) { if (f()) return true; await dorme(40); } return !!f(); };
  $('.tab[data-tab="diario"]').click(); await dorme(120); $('[data-dview="curiosita"]').click(); await dorme(200); if (che === 'sfida') { $('.tab[data-tab="amici"]').click(); await dorme(200); } const S = che === 'sfida' ? '#friends-games-panel ' : '#month-banner-cu '; if (che === 'paragona') { $(S + '[data-wrx="paragona"]').click(); const i = $(S + '[data-wrx-modo="interi"]'); if (i) i.click(); } await dorme(60); scrollTo({ top: 90, behavior: 'instant' }); await dorme(30); const dove = scrollY; $(S + '[data-month-open]').click(); await dorme(80);
  const spenta = () => { const z = getComputedStyle($('body>.wrap')); return z.contentVisibility === 'hidden' || z.visibility === 'hidden'; }; if (!spenta()) piu('l\'app resta accesa dietro al racconto');
  let n = 0; const ids = [], tempi = []; for (; n < 45; n++) {
    const s = viva(), id = s.dataset.id, dice = (m) => piu(id + ': ' + m), P = $('.wr-palco'), tutto = P.offsetWidth * P.offsetHeight; ids.push(id);
    const A = giri(s).map((a) => ({ a, e: a.effect.target, nome: a.animationName || 'transizione', k: a.effect.getKeyframes(), t: a.effect.getComputedTiming() })), finite = A.filter((x) => x.t.endTime < 1e5);
    A.forEach((x) => { const mosse = new Set(x.k.flatMap((k) => Object.keys(k).filter((p) => !/^(offset|computedOffset|easing|composite)$/.test(p)))), strane = [...mosse].filter((p) => !/^(transform|opacity|offsetDistance|strokeDashoffset|strokeDasharray|visibility)$/.test(p)); if (strane.length) dice('«' + x.nome + '» muove ' + strane.join(', ') + ', che va ridisegnato'); if ((x.e.offsetWidth || 0) * (x.e.offsetHeight || 0) > tutto * 0.45 && [...mosse].some((p) => !/^(transform|opacity|visibility)$/.test(p))) dice('«' + x.nome + '» ridisegna quasi tutto lo schermo'); });
    /* figura e parole partono insieme, e presto è tutto al suo posto */
    const primo = (q) => Math.min(...finite.filter((x) => x.e.closest(q)).map((x) => x.t.delay)), f = primo('.wr-arte'), p = primo('.wr-giu,.wr-lato'); if (Number.isFinite(f) && Number.isFinite(p) && Math.abs(f - p) > 120) dice('figura e parole partono a ' + Math.round(Math.abs(f - p)) + ' ms di distanza');
    const ultimo = Math.max(0, ...finite.map((x) => x.t.endTime)); if (ultimo > (id === 'tipo' ? 4200 : 3100)) dice('è tutto al suo posto solo dopo ' + Math.round(ultimo) + ' ms'); tempi.push(ultimo);
    /* ogni pezzo della scena ha un'entrata: chi non ce l'ha si vedrebbe sopra la scena di prima */
    if (n) Array.from(s.children).filter((e) => !e.matches('.wr-velo,.wr-arte,.wr-giu,.wr-lato')).concat(Array.from(s.querySelectorAll('.wr-arte>*,.wr-giu>*,.wr-lato>*'))).forEach((e) => { if (e.textContent.trim() && !A.some((x) => x.e === e || e.contains(x.e))) dice('«' + e.textContent.trim().slice(0, 24) + '» compare prima delle altre'); });
    if (id === 'presenza') { await dorme(1900); const b = s.querySelector('[data-conta]'); if (b.textContent.replace(/\D/g, '') !== b.dataset.conta) dice('il numero si ferma a ' + b.textContent); }
    finite.forEach((x) => x.a.finish()); if ($('.wr-succ').hidden) { n++; break; }
    if (!await aspetta(pronta, 2600)) { dice('la scena dopo non è pronta'); $('.wr-succ').click(); await dorme(20); continue; }
    const q = pronta(); if (+getComputedStyle(q).opacity > 0.01) dice('la scena dopo si vede già'); if (giri(q).some((a) => a.playState === 'running')) dice('la scena dopo si muove già'); const B = q.querySelector('button,input'); if (B && getComputedStyle(B).pointerEvents !== 'none') dice('si può toccare un pulsante della scena dopo');
    $('.wr-succ').click(); if (viva() !== q) dice('la scena pronta non viene usata'); if (giri(q).some((a) => a.playState === 'paused')) dice('la scena nuova non parte'); if (document.querySelectorAll('.wr-s').length > 2) dice('restano ' + document.querySelectorAll('.wr-s').length + ' scene sul palco'); await dorme(12);
  }
  if (!/finale$/.test(ids[ids.length - 1])) piu('non arriva in fondo: ' + ids.join(', '));
  /* il ritmo l'ha scelto il proprietario: più svelto gli è sembrato troppo. In media una scena è al suo posto in un paio di secondi */
  { const m = tempi.reduce((a, b) => a + b, 0) / tempi.length; if (m < 1550 || m > 2250) piu('il ritmo è cambiato: in media una scena è al suo posto dopo ' + Math.round(m) + ' ms'); }
  /* ferma e riprendi; da sola va avanti; e chi tocca in fretta arriva in fondo lo stesso */
  const daCapo = $('[data-wr="daccapo"]'); if (daCapo) { daCapo.click(); await dorme(60); const s = viva(); $('.wr-pausa').click(); if (giri($('.wr-palco')).some((a) => a.playState === 'running')) piu('in pausa qualcosa si muove ancora'); $('.wr-pausa').click(); if (giri(s).some((a) => a.playState === 'paused')) piu('dopo la pausa non riparte'); const barra = giri($('.wr-prog')).find((a) => a.animationName === 'wr-tempo'); if (!barra) piu('manca la barra del tempo'); else { barra.finish(); if (!await aspetta(() => viva() !== s, 600)) piu('non va avanti da sola'); } for (let i = 0; i < 60 && !$('.wr-succ').hidden; i++) { $('.wr-succ').click(); if (i % 3 === 0) await dorme(15); } if (!/finale$/.test(viva().dataset.id)) piu('toccando in fretta si ferma a ' + viva().dataset.id); await dorme(700); if (document.querySelectorAll('.wr-s').length !== 1) piu('toccando in fretta restano ' + document.querySelectorAll('.wr-s').length + ' scene'); }
  $('.wr-x').click(); if ($('.wr') || spenta()) piu('chiudendo, l\'app non torna'); if (Math.abs(scrollY - dove) > 1 || $('body>.wrap').style.height) piu('chiudendo, la pagina non è dov\'era: ' + dove + ', ' + scrollY); return { errori, n, ids };
}
export async function provaPassaggi({ browser, base, archivio, docs, prima, che }) {
  const errori = [], cx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'no-preference' }), pg = await cx.newPage(); pg.on('pageerror', (e) => errori.push('errore della pagina: ' + e.message.slice(0, 200)));
  await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); if (prima) await cx.addInitScript(...prima); await cx.addInitScript(archivio, docs); await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(prima ? 1600 : 900); await pg.evaluate(() => { const i = document.querySelector('#intro'); if (i) i.remove(); });
  const r = await pg.evaluate(passa, { che }).catch((e) => ({ errori: [e.message.slice(0, 300)], n: 0, ids: [] })); await cx.close(); return { errori: errori.concat(r.errori), scene: r.n, minimo: 99, viste: new Set(r.ids) };
}
