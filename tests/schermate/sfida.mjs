// La sfida della settimana in ogni situazione: un amico, tanti, nessuno, chi non mostra i dati, chi è sparito, chi l'ha spenta. Si controlla
// che parta da sola, che i conti tornino, che tutto stia nello schermo e si legga, e che cosa succede fra domenica, lunedì e mercoledì.
// Lo lancia prova.mjs; da solo: node tests/schermate/prova.mjs sfida
import { SITUAZIONI, firebaseFinto, lunedi, mondo, miei, situazione } from './amici-finti.mjs';
import { misure } from './misura.mjs';

const FORMATI = [[390, 844], [360, 640], [1366, 768], [360, 640, 'lettere larghe']];
/* che cosa deve esserci (e non esserci) in ogni situazione */
const ATTESO = {
  uno: { si: [/Giorno per giorno/, /Insieme a Bruno/, /Albo d’oro/, /Le tue coppe/, /di fila/], no: [/Scrivi/, /Aggiungi un amico/], gara: 2, riga: true, chiusa: true },
  tanti: { si: [/Tu e Bruno/, /Tu e Carla Maria/, /Fabio\s+Non mostra ancora i suoi dati/, /Gaia\s+Ha spento la sfida/, /Scrivi/], no: [/Insieme a/], gara: 6, riga: true, chiusa: true },
  soli: { si: [/Con un amico è meglio/, /Le tue settimane/, /Tu, prima/], no: [/Albo/, /Insieme/], gara: 1, riga: false },
  nascosto: { si: [/Bruno\s+Non mostra ancora i suoi dati/, /Le tue settimane/], no: [/Albo/], gara: 1, riga: false },
  fermo: { si: [/Bruno\s+Non segna niente dal/, /di nuovo in gara/], no: [], gara: 1, riga: false },
  fuori: { si: [/Bruno\s+Ha spento la sfida/], no: [/Scrivi/], gara: 1, riga: false },
  'io nascosto': { si: [/Manchi solo tu/, /vedono calorie, macro, passi e allenamenti/], no: [/Albo/], gara: 1, riga: false, premi: 'mostra' },
  'io nascosto, peso compreso': { si: [/Manchi solo tu/, /vedono passi e peso\./], no: [/calorie, macro/], gara: 1, riga: false },
  'io fuori': { si: [/Hai spento la sfida/], no: [/Albo/], gara: 1, riga: false, premi: 'accendi' },
  nuovo: { si: [/Lunedì ci finisce la prima settimana/, /Insieme a Bruno/], no: [/Chi ha vinto/], gara: 2, riga: true },
  'solo passi': { si: [/Insieme a Bruno/], no: [/di fila/], gara: 2, riga: true, voci: 1, chiusa: true },
  richiesta: { si: [/Vuole aggiungerti agli amici/, /Con un amico è meglio/], no: [], gara: 1, riga: false }
};
export const PROVE_SFIDA = Object.keys(SITUAZIONI).map((nome) => ({ nome })).concat([{ nome: 'uno', tema: 'chiaro' }, { nome: 'tanti', tema: 'chiaro' }, { nome: 'lunedì' }, { nome: 'letture' }]);

/* gira dentro la pagina: apre Sfide, misura ogni scritta e rifà i conti dai singoli giorni */
async function guarda({ nome, A, primo }) {
  const errori = [], piu = (m) => { if (!errori.includes(m)) errori.push(m); }, dorme = (m) => new Promise((r) => setTimeout(r, m)), $ = (q, e) => (e || document).querySelector(q), $$ = (q, e) => Array.from((e || document).querySelectorAll(q)), vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', num = (t) => +String(t).replace(/[^\d−-]/g, '').replace('−', '-'), aspetta = async (f, ms = 3000) => { for (let t = 0; t < ms; t += 50) { if (f()) return true; await dorme(50); } return !!f(); };
  /* in Oggi: una riga con le due facce, solo se c'è qualcuno in gara; finita una settimana, un pop-up solo */
  if (A.riga && !await aspetta(() => vis($('#sfida-oggi')))) piu('in Oggi manca la riga della sfida'); if (!A.riga && vis($('#sfida-oggi'))) piu('in Oggi c\'è la sfida senza nessuno in gara');
  if (A.riga) { const h = $('#hero-today').getBoundingClientRect(), r = $('#sfida-oggi').getBoundingClientRect(); if (r.top < h.top) piu('la riga della sfida sta sopra alla giornata'); }
  if (primo && A.chiusa) { const pop = () => $('#sf-pop.on'); if (!await aspetta(pop, 6000)) piu('finita la settimana, il pop-up non arriva'); else { if (!/La sfida è finita/.test(pop().innerText)) piu('il pop-up dice «' + pop().innerText.slice(0, 60) + '»'); $('#sf-pop [data-sfida^="dopo"]').click(); await dorme(400); if (pop()) piu('la × non chiude il pop-up'); } }
  if (primo && !A.chiusa) { await dorme(300); if ($('#sf-pop.on')) piu('pop-up senza una sfida finita'); }
  $('.tab[data-tab="amici"]').click(); await dorme(350); const vista = $('#tab-amici [data-friends-view][aria-selected="true"]').dataset.friendsView; if (vista !== (A.chiusa ? 'games' : 'list')) piu('Amici si apre su «' + vista + '»');
  $('[data-friends-view="games"]').click(); await dorme(250); const P = $('#friend-game-content'); if (!P) return { errori: ['manca la pagina delle sfide'], n: 0 };
  const testo = P.innerText;
  /* niente da chiedere e niente da accettare: è il motivo per cui la sfida è stata rifatta */
  if (/rivincit|accetta la sfida|ti sfida|hai sfidato|comincia la sfida/i.test(testo) || $('[data-game-action="invite"],[data-game-action="accept"]')) piu('è tornato un invito');
  A.si.forEach((r) => { if (!r.test($('#friends-games-panel').innerText)) piu('manca ' + r); }); A.no.forEach((r) => { if (r.test(testo)) piu('non doveva esserci ' + r); });
  const facce = $$('.wrs:not(.wrs-fine) .gg-avatar', P).length; if (facce !== (A.gara === 1 ? 2 : A.gara)) piu('nel manifesto ci sono ' + facce + ' facce'); if (A.voci && $$('.sfd-v', P).length !== A.voci) piu('le voci di oggi sono ' + $$('.sfd-v', P).length); if (!/Finisce|Ultimo giorno/.test($('.wrs-capo', P).innerText)) piu('non dice quando finisce');
  /* ogni scritta: dentro lo schermo, intera, e mai sopra un'altra; ogni pulsante si prende con il dito (misura.mjs) */
  window.__misura(P, '.wrs,.gg-card').forEach(piu);
  /* una faccia non copre un numero */
  $$('.wrs-p', P).forEach((p) => { const f = $('.wrs-f', p).getBoundingClientRect(); $$('.wrs-p strong', P).forEach((s) => { const r = s.getBoundingClientRect(); if (Math.min(f.right, r.right) - Math.max(f.left, r.left) > 1 && Math.min(f.bottom, r.bottom) - Math.max(f.top, r.top) > 1) piu('una faccia copre un punteggio'); }); });
  /* i conti: la somma dei giorni è il punteggio, e in ogni giorno la somma delle voci è il totale */
  const finestra = () => $('#gj-game-dialog'), chiudi = async () => { const b = $('#gj-game-dialog [data-game-action="close"]'); if (b) b.click(); await dorme(60); }; let n = 1;
  if (A.gara > 1) {
    const mio = num(($('.wrs-due .is-me strong', P) || $('.wrs-cl .is-me strong', P)).textContent), G = $$('.sfd-sette button', P); let somma = 0; if (G.length !== 7) piu('i giorni sono ' + G.length);
    for (let i = 0; i < 7; i++) { const b = $$('.sfd-sette button', $('#friend-game-content'))[i]; if (!b || b.disabled) continue; b.click(); await dorme(40); const D = finestra(); if (!D) { piu('il giorno ' + i + ' non si apre'); continue; } n++; const righe = $$('.sfd-tab>div', D), tot = $$('.capo b', righe[0]).map((x) => num(x.textContent)), s = tot.map(() => 0); righe.slice(1).forEach((r) => $$(':scope>b', r).forEach((x, k) => { s[k] += num(x.firstChild.data.replace('—', '0')); })); if (String(s) !== String(tot)) piu('giorno ' + i + ': ' + s + ' non fa ' + tot); somma += tot[0]; await chiudi(); }
    if (somma !== mio) piu('i giorni fanno ' + somma + ', il manifesto dice ' + mio);
    /* le finestre dei punti: le voci fanno il totale */
    for (const b of $$('[data-sfida^="punti:"]', P).map((x) => x.dataset.sfida).slice(0, 6)) { $('[data-sfida="' + CSS.escape(b) + '"]', $('#friend-game-content')).click(); await dorme(40); const D = finestra(); n++; const t = num($('.sfd-chi b', D).textContent), v = $$('.sfd-conto strong', D).reduce((a, x) => a + (/—/.test(x.textContent) ? 0 : num(x.textContent)), 0); if (t !== v) piu(b + ': le voci fanno ' + v + ', non ' + t); if (D.scrollWidth > D.clientWidth + 1) piu('la finestra dei punti è più larga del telefono'); await chiudi(); }
  }
  $('[data-sfida="regole"]', $('#friend-game-content')).click(); await dorme(60); if (!/Ne parte una da sola ogni lunedì/.test((finestra() || {}).innerText || '')) piu('le regole non si aprono'); n++; await chiudi();
  /* il comando che mette in gara ci mette davvero, con un tocco */
  if (primo && A.premi) {
    /* la pagina può essersi ridisegnata nel frattempo: si tocca il pulsante che si vede adesso */
    $('#friend-game-content [data-sfida="' + A.premi + '"]').click(); const due = () => $$('#friend-game-content .wrs-due .wrs-p').length === 2 && /Bruno/.test($('#friend-game-content .wrs-due').innerText); if (!await aspetta(due, 5000)) piu('dopo «' + A.premi + '» la sfida non parte'); n++;
    const D = window.__amici, c = D.get('friendShares/io'); if (A.premi === 'mostra' && !(c.enabled && c.prefs.calories && c.prefs.steps && c.prefs.workouts && !c.prefs.weight)) piu('ha condiviso ' + JSON.stringify(c.prefs)); if (A.premi === 'accendi' && D.get('sparkGameMembers/io').enabled !== true) piu('la partecipazione non resta scritta');
  }
  return { errori, n };
}

/* apre l'app con gli amici finti; cx: lo stesso telefono di prima, con quello che si ricorda */
export async function pagina({ browser, base, archivio, docs, M, W, H, tema, largo, ora, cx }) {
  const mio = !cx; if (mio) cx = await browser.newContext({ viewport: { width: W, height: H }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }); const pg = await cx.newPage(), errori = []; pg.on('pageerror', (e) => errori.push('errore della pagina: ' + e.message.slice(0, 200)));
  await pg.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); await pg.addInitScript(firebaseFinto, M); await pg.addInitScript(misure); await pg.addInitScript(archivio, docs); await pg.addInitScript((t) => { try { localStorage.setItem('gj-tema', t); localStorage.setItem('gj-intro-day', new Date().toLocaleDateString('sv-SE')); } catch {} }, tema || 'scuro'); if (ora) await pg.clock.setFixedTime(new Date(ora));
  await pg.goto(base); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 }); await pg.waitForTimeout(700);
  await pg.evaluate(([largo, c]) => { const i = document.querySelector('#intro'); if (i) i.remove(); if (largo || c) { const s = document.createElement('style'); s.textContent = (largo ? '#tab-amici *,#gj-game-dialog *{letter-spacing:.045em!important}' : '') + (c ? '*{--f-body:"' + c + '"!important;--f-display:"' + c + '"!important}' : ''); document.head.appendChild(s); } }, [largo, process.env.CARATTERE || '']);
  return { pg, cx, errori, chiudi: () => (mio ? cx.close() : pg.close()) };
}

export async function provaSfida(o) {
  const { conti, q } = o, errori = []; let n = 0; if (q.nome === 'lunedì') return provaLunedi(o); if (q.nome === 'letture') return provaLetture(o);
  for (const [W, H, largo] of q.tema ? [[390, 844]] : FORMATI) {
    const docs = conti.pieno(), X = await pagina({ ...o, docs, M: situazione(q.nome, docs), W, H, largo, tema: q.tema }), r = await X.pg.evaluate(guarda, { nome: q.nome, A: Object.assign({}, ATTESO[q.nome], { si: [], no: [] }), primo: W === 390 }).catch((e) => ({ errori: [e.message.slice(0, 300)], n: 0 }));
    /* le frasi si confrontano qui: un'espressione regolare non passa nella pagina */
    const t = await X.pg.evaluate(() => document.querySelector('#friends-games-panel').innerText), A = ATTESO[q.nome]; if (!(W === 390 && A.premi)) { A.si.forEach((x) => { if (!x.test(t)) r.errori.push('manca ' + x); }); A.no.forEach((x) => { if (x.test(t)) r.errori.push('non doveva esserci ' + x); }); }
    r.errori.concat(X.errori).forEach((e) => errori.push(W + ' px' + (largo ? ', ' + largo : '') + ' · ' + e)); n += r.n; await X.chiudi();
  } return { errori, n };
}

const G = 86400000, piu = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * G).toISOString().slice(0, 10), mezzanotte = (d) => { const z = new Date(d + 'T12:00:00Z'), ore = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(z) - 12; return Date.parse(d + 'T00:00:00Z') - ore * 3600000; };
/* lunedì: la settimana è finita. Se un amico non ha ancora riaperto l'app si aspettano i suoi ultimi dati, al massimo fino a mercoledì */
async function provaLunedi(o) {
  const errori = [], oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }), L = piu(lunedi(oggi), 7), casi = [['aspetta', L, -3], ['pronta', L, 7], ['mercoledì', piu(L, 2), -3]]; let n = 0;
  for (const [nome, d, ore] of casi) {
    const docs = o.conti.pieno(), persone = SITUAZIONI.uno.persone.map((x) => Object.assign({}, x, { agg: mezzanotte(L) + ore * 3600000 })), X = await pagina({ ...o, docs, M: miei(mondo({ oggi: d, persone }), docs, d), W: 390, H: 844, ora: mezzanotte(d) + 9.5 * 3600000 });
    const r = await X.pg.evaluate(async (finita) => { const dorme = (m) => new Promise((r) => setTimeout(r, m)); await dorme(900); document.querySelector('.tab[data-tab="amici"]').click(); await dorme(300); document.querySelector('[data-friends-view="games"]').click(); await dorme(300); const P = document.querySelector('#friend-game-content'), S = window.__archivio.get('settings/sfide') || {}, esito = P.querySelector('.wrs-fine'), prima = P.innerText; let dopo = ''; if (esito) { esito.querySelector('button').click(); await dorme(250); dopo = document.querySelector('.wr-scene>.viva') ? 'storia' : 'niente'; document.querySelector('.wr-x').click(); await dorme(700); dopo += document.querySelector('.wrs-fine') ? ' resta' : ' via'; } return { albo: !!S[finita], esito: !!esito, prima, dopo, visto: (window.__archivio.get('settings/sfide') || {}).visto, titoli: [...P.querySelectorAll('.wrs:not(.wrs-fine) strong')].map((x) => x.textContent) }; }, piu(L, -7)).catch((e) => ({ no: e.message.slice(0, 300) }));
    const dice = (m) => errori.push(nome + ': ' + m); n++; if (r.no) { dice(r.no); await X.chiudi(); continue; }
    if (nome === 'aspetta') { if (r.esito || r.albo) dice('ha chiuso la settimana senza aspettare Bruno'); if (!/aspetto gli ultimi dati di Bruno/.test(r.prima)) dice('non dice che sta aspettando'); }
    else { if (!r.esito || !r.albo) dice('la settimana non si chiude'); if (r.dopo !== 'storia via') dice('chi ha vinto: ' + r.dopo); if (r.visto !== piu(L, -7)) dice('non ricorda che l\'hai visto: ' + r.visto); }
    if (!/Finisce domenica/.test(r.prima)) dice('la settimana nuova non è partita'); if (nome !== 'mercoledì' && r.titoli[0] !== '0') dice('lunedì non si riparte da zero: ' + r.titoli); X.errori.forEach(dice); await X.chiudi();
  } return { errori, n };
}

/* i limiti gratuiti: la prima volta si legge quello che serve, poi, se nessuno ha aggiunto niente, riaprendo l'app non si rilegge un giorno */
async function provaLetture(o) {
  const errori = [], docs = o.conti.pieno(), M = situazione('uno', docs), cx = await o.browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), giorni = (pg) => pg.evaluate(() => window.__letture.filter((p) => /friendShares\/[^/]+\/days\//.test(p)).length);
  const A = await pagina({ ...o, docs, M, cx }); await A.pg.waitForFunction(() => (window.__archivio.get('settings/sfide') || {}).indietro, null, { timeout: 8000 }).catch(() => errori.push('le settimane passate non si ricostruiscono')); await A.pg.waitForTimeout(400); const prima = await giorni(A.pg), albo = await A.pg.evaluate(() => window.__archivio.get('settings/sfide')); await A.pg.close();
  const S = Object.keys(albo || {}).filter((k) => /^\d/.test(k)); if (S.length < 4) errori.push('settimane ricostruite: ' + S.length); if (prima > 84) errori.push('la prima volta legge ' + prima + ' giorni'); if (/Bruno|Prova/.test(JSON.stringify(albo))) errori.push('nell\'albo c\'è un nome');
  const B = await pagina({ ...o, docs: Object.assign({}, docs, { 'settings/sfide': albo }), M, cx }); await B.pg.waitForTimeout(900); const dopo = await giorni(B.pg), si = await B.pg.evaluate(() => { const r = document.querySelector('#sfida-oggi'); return !!r && !r.hidden; }); if (dopo) errori.push('riaprendo senza novità rilegge ' + dopo + ' giorni'); if (!si) errori.push('riaprendo, in Oggi la sfida non c\'è subito');
  A.errori.concat(B.errori).forEach((e) => errori.push(e)); await cx.close(); return { errori, n: 2 };
}
