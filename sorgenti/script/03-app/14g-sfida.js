/* ===================== la sfida della settimana: le regole =====================
   Parte da sola ogni lunedì con tutti gli amici che mostrano i loro dati: niente inviti, niente da accettare, nessuna rivincita.
   Ogni telefono la calcola dai giorni che gli amici si scambiano già, con queste stesse regole, e arriva quindi agli stessi numeri:
   non serve un server. Ogni settimana ha un tema, uguale per tutti, che fa valere qualcosa di più.
   Una giornata è quella condivisa da GJFriendData.makeDay: { date, calories: { value, target, state }, steps: { value }, workouts }.
   Qui non c'è grafica e non si legge né si scrive niente: funzioni pure, provate con Node. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.GJSfida = factory(); })(typeof window !== 'undefined' ? window : this, function () {
'use strict';
var G = 86400000, VOCI = ['diario', 'centro', 'passi', 'palestra'], TUTTE = { diario: true, centro: true, passi: true, palestra: true };
/* ogni cosa vale fino a 10 punti al giorno; gli allenamenti contano fino a cinque a settimana, così riposare non costa niente.
   «Centro» vuol dire calorie entro il 10% dal proprio obiettivo, sopra o sotto: mangiare meno non fa mai guadagnare punti */
var VALE = 10, PASSO = 1000, SEDUTE = 5, VICINO = 0.1, PERFETTI = 8000, PREMIO = 10, SCATTO = 2;
/* m è la missione da fare in due quella settimana, sempre diversa da ciò che il tema fa valere di più */
var TEMI = [
  { id: 'weekend', e: '☀️', nome: 'Weekend d’oro', dice: 'Sabato e domenica vale tutto doppio.', c: ['#C2400D', '#FFB224'], m: 'passi' },
  { id: 'passi', e: '👟', nome: 'Gambe in spalla', dice: 'I passi valgono doppio.', c: ['#077A97', '#3CC4DF'], m: 'diario' },
  { id: 'centro', e: '🎯', nome: 'Occhio al bersaglio', dice: 'Le calorie vicine all’obiettivo valgono doppio.', c: ['#CB2929', '#FF8A7A'], m: 'palestra' },
  { id: 'palestra', e: '🏋️', nome: 'Ghisa e gloria', dice: 'Ogni allenamento vale doppio.', c: ['#7C3AED', '#B794F6'], m: 'passi' },
  { id: 'diario', e: '📒', nome: 'Nero su bianco', dice: 'Il diario completo vale doppio.', c: ['#0A7F57', '#43CB95'], m: 'centro' },
  { id: 'stella', e: '💥', nome: 'Il colpo grosso', dice: 'La tua giornata migliore vale doppio.', c: ['#7A2FE0', '#FF5FA2'], m: 'passi' },
  { id: 'tutto', e: '💎', nome: 'Giornata perfetta', dice: 'Diario, calorie e 8000 passi lo stesso giorno: 10 punti in più.', c: ['#1B62F5', '#4FA3FF'], m: 'palestra' },
  { id: 'fila', e: '🔥', nome: 'Filotto', dice: 'Ogni giorno di diario di fila vale 2 punti in più di quello prima.', c: ['#D1246B', '#FF7DB0'], m: 'centro' }
];
var PRIMA = '2026-12-28'; /* il lunedì del primo tema */

function piu(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * G).toISOString().slice(0, 10); }
function dist(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / G); }
function lunedi(d) { return piu(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)); }
function settimana(l) { return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return piu(l, i); }); }
function tema(l) { var n = Math.round(dist(PRIMA, l) / 7) % TEMI.length; return TEMI[(n + TEMI.length) % TEMI.length]; }
function temaDi(id) { return TEMI.filter(function (t) { return t.id === id; })[0] || TEMI[0]; }
function f(n) { return Math.round(n).toLocaleString('it-IT'); }
function quanti(n, uno, tanti) { return f(n) + ' ' + (n === 1 ? uno : tanti); }
function punti(n) { return quanti(n, 'punto', 'punti'); }

/* ---------- una giornata, una settimana ---------- */
function completa(s) { return s === 'completo' || s === 'zero_confermato'; }
function leggi(r) {
  var c = r && r.calories, p = r && r.steps && r.steps.value > 0 ? +r.steps.value : 0, piena = !!c && completa(c.state);
  return { piena: piena, centro: piena && c.target > 0 && Math.abs(c.value - c.target) <= c.target * VICINO, passi: p, seduta: !!(r && r.workouts > 0), sedute: r && r.workouts > 0 ? +r.workouts : 0, qualcosa: !!(c && c.value > 0) || piena || p > 0 || !!(r && r.workouts > 0) };
}
/* che cosa conta per una persona: solo quello che mostra agli amici, e il centro solo se ha un obiettivo di calorie */
function vociDi(prefs, righe) {
  var c = !!(prefs && prefs.calories), senza = (righe || []).some(function (r) { return r && r.calories && r.calories.value > 0; }) && !(righe || []).some(function (r) { return r && r.calories && r.calories.target > 0; });
  return { diario: c, centro: c && !senza, passi: !!(prefs && prefs.steps), palestra: !!(prefs && prefs.workouts) };
}
function giochi(v) { return VOCI.some(function (k) { return v && v[k]; }); }
function volte(T, k, i) { return T.id === k || T.id === 'weekend' && i >= 5 ? 2 : 1; }
/* i punti di una settimana perfetta: chi non mostra una voce gioca con le altre, e i suoi punti si riportano alla stessa scala */
function massimo(T, v) {
  var m = 0, al = 0; VOCI.forEach(function (k) { if (!v[k]) return; var b = k === 'palestra' ? SEDUTE * VALE : 7 * VALE; m += T.id === k ? 2 * b : b; if (T.id === 'weekend') m += 2 * VALE; al += VALE; });
  if (T.id === 'fila' && v.diario) m += SCATTO * 21; if (T.id === 'tutto' && (v.diario || v.passi)) m += 7 * PREMIO; if (T.id === 'stella') m += al; return m;
}
function perfetta(v, x) { return (v.diario || v.passi) && (!v.diario || x.piena) && (!v.centro || x.centro) && (!v.passi || x.passi >= PERFETTI); }
/* righe: le sette giornate (null dove non c'è niente); fino: l'ultimo giorno da contare, 0 è lunedì */
function persona(righe, v, T, fino) {
  if (fino == null) fino = 6; var k = giochi(v) ? massimo(T, TUTTE) / massimo(T, v) : 0, sedute = 0, fila = 0, o = { voci: v, tema: T.id, fino: fino, k: k, giorni: [], punti: 0, passi: 0, allenamenti: 0, diario: 0, centro: 0, attivo: false };
  for (var i = 0; i < 7; i++) {
    if (i > fino) { o.giorni.push(null); continue; }
    var x = leggi(righe[i]), g = { ha: {}, puo: {}, extra: 0, passi: x.passi, sedute: x.sedute, piena: x.piena, centro: x.centro, qualcosa: x.qualcosa, p: 0 }, vale = function (voce, n) { return Math.round(n * volte(T, voce, i) * k); };
    if (x.qualcosa) o.attivo = true;
    if (v.diario) { var scatto = T.id === 'fila' ? Math.round(SCATTO * fila * k) : 0; g.puo.diario = vale('diario', VALE) + scatto; g.ha.diario = x.piena ? g.puo.diario : 0; fila = x.piena ? fila + 1 : 0; if (x.piena) o.diario++; }
    if (v.centro) { g.ha.centro = x.centro ? vale('centro', VALE) : 0; g.puo.centro = x.piena ? g.ha.centro : vale('centro', VALE); if (x.centro) o.centro++; }
    if (v.passi) { g.ha.passi = vale('passi', Math.min(VALE, Math.floor(x.passi / PASSO))); g.puo.passi = vale('passi', VALE); o.passi += x.passi; }
    if (v.palestra) { var conta = sedute < SEDUTE; g.ha.palestra = x.seduta && conta ? vale('palestra', VALE) : 0; g.puo.palestra = conta ? vale('palestra', VALE) : 0; if (x.seduta) { sedute++; o.allenamenti += x.sedute; } }
    if (T.id === 'tutto' && perfetta(v, x)) g.extra = Math.round(PREMIO * k);
    VOCI.forEach(function (q) { g.p += g.ha[q] || 0; }); g.p += g.extra; o.giorni.push(g);
  }
  if (T.id === 'stella') { var best = null; o.giorni.forEach(function (g) { if (g && g.p > 0 && (!best || g.p > best.p)) best = g; }); if (best) { best.stella = true; best.extra += best.p; best.p *= 2; } }
  o.giorni.forEach(function (g) { if (g) o.punti += g.p; }); return o;
}
/* quello che oggi si può ancora prendere */
function resta(P) {
  var g = P.giorni[P.fino], n = 0; if (!g) return 0; VOCI.forEach(function (k) { n += Math.max(0, (g.puo[k] || 0) - (g.ha[k] || 0)); });
  if (P.tema === 'tutto' && !g.extra && !(g.piena && P.voci.centro && !g.centro)) n += Math.round(PREMIO * P.k); return n;
}

/* ---------- chi è avanti, e che cosa fare adesso ---------- */
/* L: [{ uid, nome, io, P }]. A pari punti si sta allo stesso posto */
function classifica(L) { var o = L.slice().sort(function (a, b) { return b.P.punti - a.P.punti || (a.io ? -1 : b.io ? 1 : a.nome < b.nome ? -1 : 1); }); o.forEach(function (x, i) { x.posto = i && o[i - 1].P.punti === x.P.punti ? o[i - 1].posto : i + 1; }); return o; }
/* chi ha preso ogni giornata: uno, più d'uno se sono pari, nessuno se non ci sono punti */
function giornate(L) {
  return [0, 1, 2, 3, 4, 5, 6].map(function (i) { var mx = 0, chi = []; L.forEach(function (x) { var g = x.P.giorni[i]; if (!g || !(g.p > 0)) return; if (g.p > mx) { mx = g.p; chi = [x.uid]; } else if (g.p === mx) chi.push(x.uid); }); return { chi: chi, p: mx, c: L.every(function (x) { return !x.P.giorni[i]; }) ? 'dopo' : chi.length ? '' : 'vuota' }; });
}
/* la cosa più semplice da fare oggi per passare davanti; serve = punti che mancano per essere in testa */
function consiglio(P, serve) {
  var g = P.giorni[P.fino], r = resta(P); if (!g || r <= 0) return P.fino === 6 ? 'Hai già preso tutto quello che si poteva.' : 'Oggi hai già preso tutto: domani si continua.';
  var uno = P.voci.passi ? volte(temaDi(P.tema), 'passi', P.fino) * P.k : 0, gia = Math.floor(g.passi / PASSO), ha = function (k) { return Math.max(0, (g.puo[k] || 0) - (g.ha[k] || 0)); }, D = ha('diario'), C = ha('centro'), W = ha('palestra');
  /* quanti passi servono per n punti, arrotondati ai cento; 0 se oggi non bastano */
  var passi = function (n) { var m = uno ? Math.ceil(n / uno - 1e-9) : 99; return m > 0 && gia + m <= VALE ? Math.ceil(((gia + m) * PASSO - g.passi) / 100) * 100 : 0; }, soli = passi(serve), vai = ' e vai in testa.', con = function (t) { return 'Con ' + t + ' vai in testa.'; }, x;
  if (soli && soli <= 4000) return con(f(soli) + ' passi');
  if (D >= serve) return 'Completa il diario di oggi' + vai;
  if (W >= serve) return con('un allenamento');
  if (D && C && D + C >= serve) return 'Chiudi il diario vicino all’obiettivo' + vai;
  if (soli) return con(f(soli) + ' passi');
  if (D && W && D + W >= serve) return con('il diario completo e un allenamento');
  if (D && (x = passi(serve - D))) return con('il diario completo e ' + f(x) + ' passi');
  if (W && (x = passi(serve - W))) return con('un allenamento e ' + f(x) + ' passi');
  return r >= serve ? 'Oggi puoi ancora andare in testa.' : 'Oggi puoi recuperare fino a ' + punti(r) + '.';
}
/* la frase sotto il punteggio: com'è messa e che cosa fare. C: la classifica; [titolo, consiglio] */
function frase(C) {
  var io = C.filter(function (x) { return x.io; })[0], altri = C.filter(function (x) { return !x.io; }), ultimo = io.P.fino === 6; if (!altri.length) return ['', ''];
  var primo = altri[0], d = io.P.punti - primo.P.punti; if (!io.P.punti && !primo.P.punti) return ['Si parte da zero a zero.', 'Il primo punto è di chi si muove per primo.'];
  if (d > 0) { var puo = resta(primo.P); return ['Sei avanti di ' + punti(d) + '.', puo > d ? primo.nome + ' oggi può ancora prenderne ' + f(puo) + '.' : ultimo ? 'È l’ultimo giorno: ci siamo quasi.' : '']; }
  if (!d) return [altri.length > 1 && altri[1].P.punti === primo.P.punti ? 'Siete pari in testa.' : 'Tu e ' + primo.nome + ' siete pari.', consiglio(io.P, 1)];
  return [primo.nome + ' è avanti di ' + punti(-d) + '.', consiglio(io.P, -d + 1)];
}
/* quando finisce, detto con il giorno */
function finisce(oggi, l) { var n = dist(oggi, piu(l, 6)); return n <= 0 ? 'Ultimo giorno' : n === 1 ? 'Finisce domani' : 'Finisce domenica'; }

/* ---------- insieme: una missione in due, e la serie ---------- */
var MISSIONI = {
  passi: { e: '🗺️', di: function (p) { return p.passi; }, min: 60000, max: 200000, passo: 10000, base: 100000, titolo: function (n) { return f(n) + ' passi in due'; } },
  diario: { e: '📒', di: function (p) { return p.diario; }, min: 8, max: 13, passo: 1, base: 10, titolo: function (n) { return n + ' giorni di diario in due'; } },
  palestra: { e: '💪', di: function (p) { return p.allenamenti; }, min: 4, max: 10, passo: 1, base: 6, titolo: function (n) { return n + ' allenamenti in due'; } },
  centro: { e: '🎯', di: function (p) { return p.centro; }, min: 5, max: 12, passo: 1, base: 7, titolo: function (n) { return n + ' giorni vicini all’obiettivo in due'; } }
};
/* A e B questa settimana; pa e pb i totali di quella prima ({ passi, allenamenti, diario, centro }, null se non ci sono): si chiede un
   po' più di allora, così è difficile ma si può fare */
function missione(T, A, B, pa, pb) {
  var id = [T.m, 'passi', 'diario', 'palestra', 'centro'].filter(function (k) { return A.voci[k] && B.voci[k]; })[0]; if (!id) return null;
  var M = MISSIONI[id], prima = pa && pb ? (M.di(pa) || 0) + (M.di(pb) || 0) : 0, meta = prima ? Math.max(M.min, Math.min(M.max, M.passo > 1 ? Math.ceil(prima * 1.05 / M.passo) * M.passo : prima + 1)) : M.base, io = M.di(A), lui = M.di(B), tot = io + lui;
  return { id: id, e: M.e, meta: meta, io: io, lui: lui, tot: tot, q: Math.min(1, tot / meta), fatta: tot >= meta, titolo: M.titolo(meta) };
}
/* giorni di fila in cui tutti e due hanno completato il diario; oggi non interrompe, perché è ancora aperto. tutti(d) → vero, falso o null se non si sa */
function serie(oggi, tutti) { var d = tutti(oggi) ? oggi : piu(oggi, -1), n = 0; while (n < 400 && tutti(d)) { n++; d = piu(d, -1); } return n; }

/* ---------- le settimane finite ---------- */
/* quello che resta di una settimana: i punti giorno per giorno e i totali, niente altro. altri: [{ uid, P, insieme, missione }] */
function corto(P) { var o = { g: P.giorni.map(function (g) { return g ? g.p : 0; }) }; if (P.voci.passi) o.p = P.passi; if (P.voci.palestra) o.a = P.allenamenti; if (P.voci.diario) o.d = P.diario; if (P.voci.centro) o.c = P.centro; return o; }
function chiudi(T, io, altri) {
  var o = { t: T.id, me: corto(io), u: {} }; altri.forEach(function (x) { if (!x.P.attivo) return; var y = corto(x.P); y.i = x.insieme || 0; if (x.missione) y.m = 1; o.u[x.uid] = y; }); return io.attivo && Object.keys(o.u).length ? o : null;
}
/* i totali di una settimana già messa nell'albo, con gli stessi nomi di una settimana viva */
function totali(y) { return y ? { passi: y.p || 0, allenamenti: y.a || 0, diario: y.d || 0, centro: y.c || 0 } : null; }
function somma(x) { return (x && x.g || []).reduce(function (a, b) { return a + b; }, 0); }
/* chi ha vinto una settimana fra le persone che ci sono ancora: [uid…], 'me' sono io */
function vincitori(W, uids) { var mx = -1, chi = []; ['me'].concat(uids.filter(function (u) { return W.u && W.u[u]; })).forEach(function (u) { var n = somma(u === 'me' ? W.me : W.u[u]); if (n > mx) { mx = n; chi = [u]; } else if (n === mx) chi.push(u); }); return chi; }
/* l'albo: le settimane dalla più recente, quante ne ha vinte ognuno, le coppe (un tema vinto almeno una volta), le vittorie di fila */
function albo(s, uids) {
  var o = { righe: [], vinte: { me: 0 }, pari: 0, coppe: {}, fila: 0 }, aperta = true; uids.forEach(function (u) { o.vinte[u] = 0; });
  Object.keys(s || {}).filter(function (l) { return s[l] && s[l].me; }).sort().reverse().forEach(function (l) {
    var W = s[l], c = uids.filter(function (u) { return W.u && W.u[u]; }); if (!c.length) return; var v = vincitori(W, c);
    if (v.length > 1) o.pari++; else o.vinte[v[0]]++; if (v.length === 1 && v[0] === 'me') { o.coppe[W.t] = (o.coppe[W.t] || 0) + 1; if (aperta) o.fila++; } else aperta = false;
    o.righe.push({ l: l, t: temaDi(W.t), vince: v, me: somma(W.me), altri: c.map(function (u) { return { uid: u, p: somma(W.u[u]) }; }).sort(function (a, b) { return b.p - a.p; }) });
  }); return o;
}

/* ---------- la storia di una settimana finita: si guarda come «Paragona» ---------- */
var GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'], MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function dal(d) { return (+d.slice(8) === 8 || +d.slice(8) === 11 ? 'dall’' : 'dal ') + +d.slice(8); }
function al(d) { return (+d.slice(8) === 8 || +d.slice(8) === 11 ? 'all’' : 'al ') + +d.slice(8); }
function tratta(l) { var a = piu(l, 6); return dal(l) + (l.slice(5, 7) === a.slice(5, 7) ? '' : ' ' + MESI[+l.slice(5, 7) - 1]) + ' ' + al(a) + ' ' + MESI[+a.slice(5, 7) - 1]; }
/* due linee di punti sommati, e il giorno in cui chi vince è passato davanti per sempre */
function corsa(a, b, nomi) {
  var som = function (g) { var s = 0; return g.map(function (x) { return (s += x); }); }, A = som(a), B = som(b), d = A[6] - B[6], chi = d > 0 ? 0 : 1, dopo = 0; if (!A[6] && !B[6]) return null;
  for (var i = 0; i < 7; i++) if (d && (A[i] - B[i]) * d <= 0) dopo = i + 1;
  return { id: 'vs-corsa', k: 'La corsa dei punti', nomi: nomi, linee: [A, B], t: !d ? 'Testa a testa fino alla fine.' : !dopo ? nomi[chi] + ' in testa dal primo giorno.' : nomi[chi] + ' in testa da ' + GIORNI[dopo] + '.', s: '' };
}
/* W: la settimana; rivale: l'amico con cui confrontarsi; nomi: { me: 'Tu', uid: 'Bruno' }; ordine: tutti, dal primo all'ultimo */
function storia(W, l, rivale, nomi, uids) {
  var T = temaDi(W.t), N = [nomi.me, nomi[rivale]], a = W.me, b = W.u[rivale], pa = somma(a), pb = somma(b), vince = vincitori(W, uids), io = vince.indexOf('me') >= 0, soli = vince.length === 1, V = [], S = [];
  function voce(id, breve, k, domanda, emoji, x, y, dire, scarto) {
    if (x == null || y == null || !x && !y) return; var d = x - y, chi = !d ? 'pari' : d > 0 ? 'a' : 'b';
    V.push({ id: 'vs-' + id, breve: breve, k: k, domanda: domanda, emoji: emoji, nomi: N, v: [x, y], testi: [dire(x), dire(y)], vince: chi, sta: chi, t: !d ? 'Uguali uguali.' : N[d > 0 ? 0 : 1] + ': ' + scarto(Math.abs(d)) + ' in più.', s: '' });
  }
  voce('passi', 'Passi', 'I passi della settimana', 'Chi ha camminato di più?', '👟', a.p, b.p, f, function (d) { return quanti(d, 'passo', 'passi'); });
  voce('palestra', 'Allenamenti', 'In palestra', 'Chi ha fatto più allenamenti?', '🏋️', a.a, b.a, f, function (d) { return quanti(d, 'allenamento', 'allenamenti'); });
  voce('diario', 'Diario completo', 'Giorni di diario completo', 'Chi ha segnato più giorni?', '📒', a.d, b.d, f, function (d) { return quanti(d, 'giorno', 'giorni'); });
  voce('centro', 'Calorie centrate', 'Giorni vicini all’obiettivo', 'Chi ha fatto più spesso centro?', '🎯', a.c, b.c, f, function (d) { return quanti(d, 'giorno', 'giorni'); });
  S.push({ id: 'vs-copertina', nomi: N, k: 'La sfida è finita', t: N[0] + ' contro ' + N[1], s: T.e + ' ' + T.nome + ', ' + tratta(l) + '.' });
  /* una sì e una no si indovina toccando la torre giusta */
  var g = 0; V.forEach(function (x) { S.push(Object.assign({}, x, x.vince !== 'pari' && g++ % 2 === 0 ? { quiz: true, gioco: 'torri' } : {})); });
  if (pa !== pb) S.push({ id: 'vs-punti', quiz: true, gioco: 'torri', k: 'I punti di tutta la settimana', domanda: 'Chi ha vinto?', emoji: '🏆', nomi: N, v: [pa, pb], testi: [f(pa), f(pb)], vince: pa > pb ? 'a' : 'b', sta: pa > pb ? 'a' : 'b', t: N[pa > pb ? 0 : 1] + ', ' + f(Math.max(pa, pb)) + ' a ' + f(Math.min(pa, pb)) + '.', s: '' });
  S.push(corsa(a.g, b.g, N));
  if (uids.length > 1) S.push({ id: 'sf-classifica', k: 'La classifica', t: '', lista: ['me'].concat(uids.filter(function (u) { return W.u[u]; })).map(function (u) { var n = somma(u === 'me' ? a : W.u[u]); return { nome: nomi[u], v: n, x: punti(n) }; }).sort(function (x, y) { return y.v - x.v; }).slice(0, 5) });
  var dopo = tema(piu(l, 7)), chi = soli ? vince[0] : null;
  S.push({ id: 'sf-vince', chi: chi, tutti: vince, nomi: vince.map(function (u) { return nomi[u]; }), io: io && soli, emoji: '🏆', k: !soli ? 'Stessi punti, stesso impegno' : io ? 'La settimana è tua' : 'Stavolta vince', t: !soli ? 'Pari!' : io ? 'Hai vinto!' : nomi[chi] + '!', s: io && soli ? 'La coppa «' + T.nome + '» va nel tuo albo d’oro.' : 'Lunedì si è ripartiti da zero a zero.' });
  S.push({ id: 'vs-finale', nomi: N, k: N[0] + ' e ' + N[1], punti: [pa, pb], t: pa === pb ? 'Pari.' : pa > pb && nomi.me === 'Tu' ? 'Vinci tu.' : 'Vince ' + N[pa > pb ? 0 : 1] + '.', s: 'Adesso tocca a ' + dopo.e + ' ' + dopo.nome + '.', righe: V.map(function (x) { return { nome: x.breve, a: x.testi[0], b: x.testi[1], vince: x.vince }; }) });
  return { P: { tipo: 'sfida', nome: T.nome, titolo: T.nome, da: l, a: piu(l, 6) }, scene: S.filter(Boolean) };
}

return { TEMI: TEMI, VOCI: VOCI, VALE: VALE, SEDUTE: SEDUTE, piu: piu, dist: dist, lunedi: lunedi, settimana: settimana, tema: tema, temaDi: temaDi, leggi: leggi, vociDi: vociDi, giochi: giochi, volte: volte, massimo: massimo, persona: persona, resta: resta, classifica: classifica, giornate: giornate, consiglio: consiglio, frase: frase, finisce: finisce, missione: missione, serie: serie, chiudi: chiudi, totali: totali, somma: somma, vincitori: vincitori, albo: albo, tratta: tratta, storia: storia, punti: punti, f: f };
});
