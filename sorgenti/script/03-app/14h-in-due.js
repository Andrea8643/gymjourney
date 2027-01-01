/* ===================== in due: il paragone con un amico, su un mese o su un anno =====================
   Come «Paragona» nelle Curiosità, ma dall'altra parte non c'è un altro mese: c'è un amico. Lo stesso mese per tutti e due, un mese a
   testa, oppure l'anno intero.
   - Una giornata è quella condivisa (GJFriendData.makeDay): i due telefoni leggono gli stessi giorni con queste regole e arrivano agli
     stessi numeri. Che cos'è una giornata completa o centrata lo dice 14g-sfida.js.
   - Si confrontano solo i giorni di cui si hanno i dati di tutti e due: chi ha cominciato il 20 si confronta dal 20.
   - Mangiare meno non fa vincere niente: conta stare vicino al proprio obiettivo. Calorie, proteine e peso si leggono, ma non danno punti.
   Qui non c'è grafica e non si legge né si scrive niente: funzioni pure, provate con Node. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./14d-racconto.js'), require('./14g-sfida.js')); else root.GJInDue = factory(root.GJRacconto, root.GJSfida); })(typeof window !== 'undefined' ? window : this, function (R, S) {
'use strict';
var T = R.attrezzi, f = T.f, capo = T.capo, media = T.media, somma = T.somma, piu = S.piu, dist = S.dist, MESI = T.MESI, GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'], KM_PASSO = 0.0007;
/* quanti giorni ogni telefono ripubblica da sé: più indietro di così un giorno cambia solo se qualcuno lo corregge */
var FINESTRA = 14;

/* ---------- i periodi: '2026-12' è un mese, '2026' un anno ---------- */
function sposta(k, n) { if (k.length === 4) return String(+k + n); var m = +k.slice(0, 4) * 12 + +k.slice(5) - 1 + n; return Math.floor(m / 12) + '-' + ('0' + (m % 12 + 1)).slice(-2); }
function inizio(k) { return k.length === 4 ? k + '-01-01' : k + '-01'; }
function fine(k) { return piu(inizio(sposta(k, 1)), -1); }
/* i giorni di un periodo, fino a oggi */
function giorniDi(k, oggi) { var o = [], z = fine(k); if (z > oggi) z = oggi; for (var d = inizio(k); d <= z; d = piu(d, 1)) o.push(d); return o; }
function mesiDi(k, oggi) { if (k.length === 7) return k <= oggi.slice(0, 7) ? [k] : []; var o = []; for (var i = 1; i <= 12; i++) { var m = k + '-' + ('0' + i).slice(-2); if (m <= oggi.slice(0, 7)) o.push(m); } return o; }
function mese(k) { return MESI[+k.slice(5, 7) - 1]; }
function titolo(k) { return k.length === 4 ? k : capo(mese(k)) + ' ' + k.slice(0, 4); }
function quanti(n, uno, tanti) { return f(n) + ' ' + (n === 1 ? uno : tanti); }
/* «a dicembre», «ad aprile», «nel 2026» */
function nel(k) { return k.length === 4 ? 'nel ' + k : (/^a/.test(mese(k)) ? 'ad ' : 'a ') + mese(k); }

/* ---------- una giornata condivisa, stretta per la memoria del telefono e di nuovo intera ---------- */
function completa(s) { return s === 'completo' || s === 'zero_confermato'; }
function no(v) { return v == null ? null : v; }
function stringi(x) { if (!x) return 0; var c = x.calories, m = x.macros, s = x.steps; return [c ? [no(c.value), no(c.target), completa(c.state) ? 1 : 0] : 0, m ? [no(m.protein), no(m.carbs), no(m.fat), completa(m.state) ? 1 : 0] : 0, s ? [no(s.value)] : 0, no(x.workouts), no(x.weight), x.workoutNames && x.workoutNames.length ? x.workoutNames : 0]; }
function allarga(d, y) {
  if (!y) return null; var o = { date: d }, st = function (v) { return v ? 'completo' : 'mancante'; }; if (y[0]) o.calories = { value: y[0][0], target: y[0][1], state: st(y[0][2]) }; if (y[1]) o.macros = { protein: y[1][0], carbs: y[1][1], fat: y[1][2], state: st(y[1][3]) };
  if (y[2]) o.steps = { value: y[2][0] }; if (y[3] != null) o.workouts = y[3]; if (y[4] != null) o.weight = y[4]; if (y[5]) o.workoutNames = y[5]; return o;
}
/* l'impronta di una lista di giorni: se non cambia, non c'è niente da ripubblicare */
function impronta(x) {
  var t = JSON.stringify(x), a = 0xdeadbeef, b = 0x41c6ce57; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/* di un mese già letto il giorno gg: i giorni che da allora possono essere cambiati da soli, e quelli nuovi */
function daRileggere(gg, letti, giorni) { var mobile = piu(gg, 1 - FINESTRA); return giorni.filter(function (d) { return d >= mobile || !(d in letti); }); }

/* ---------- i numeri di una persona ---------- */
function leggi(d, r) {
  var x = S.leggi(r), c = r && r.calories, m = r && r.macros, pieni = m && completa(m.state), peso = r && r.weight > 0 ? +r.weight : null;
  return { d: d, piena: x.piena, centro: x.centro, passi: x.passi, sedute: x.sedute, nomi: r && r.workoutNames || [], kcal: x.piena && c.value > 0 ? +c.value : null, meta: c && c.target > 0 ? +c.target : null, prot: pieni && m.protein > 0 ? +m.protein : null, peso: peso, qualcosa: x.qualcosa || peso != null };
}
/* quanto si è mosso il peso: la media della prima settimana contro quella dell'ultima. Con poche pesate non si dice niente */
function cambio(L) {
  var P = L.filter(function (g) { return g.peso != null; }); if (P.length < 4) return null; var a = P[0].d, z = P[P.length - 1].d, A = P.filter(function (g) { return dist(a, g.d) < 7; }), Z = P.filter(function (g) { return dist(g.d, z) < 7; });
  return dist(a, z) < 13 || A.length < 2 || Z.length < 2 ? null : media(Z.map(function (g) { return g.peso; })) - media(A.map(function (g) { return g.peso; }));
}
/* la seduta fatta più volte, se almeno due */
function preferita(L) { var o = {}, b = null; L.forEach(function (g) { g.nomi.forEach(function (n) { var k = String(n).trim().toLowerCase(); if (!k) return; o[k] = o[k] || { nome: String(n).trim(), n: 0 }; o[k].n++; if (!b || o[k].n > b.n) b = o[k]; }); }); return b && b.n > 1 ? b : null; }
function numeri(L, oggi) {
  var P = L.filter(function (g) { return g.passi > 0 && g.d < oggi; }), K = L.filter(function (g) { return g.piena; }), C = K.filter(function (g) { return g.kcal && g.meta; }), top = null, fila = 0, ora = 0, prec = null;
  L.forEach(function (g) { if (g.passi > 0 && (!top || g.passi > top.v)) top = { v: g.passi, d: g.d }; ora = g.piena ? prec && piu(prec, 1) === g.d ? ora + 1 : 1 : 0; prec = g.piena ? g.d : null; if (ora > fila) fila = ora; });
  return { giorni: L.length, passiG: media(P.map(function (g) { return g.passi; })), passi: somma(L.map(function (g) { return g.passi; })), record: top, sedute: somma(L.map(function (g) { return g.sedute; })), diario: K.length, centro: K.filter(function (g) { return g.centro; }).length, fila: fila,
    pct: C.length ? media(C.map(function (g) { return g.kcal / g.meta * 100; })) : null, kcal: media(K.filter(function (g) { return g.kcal; }).map(function (g) { return g.kcal; })), prot: media(L.filter(function (g) { return g.prot; }).map(function (g) { return g.prot; })), peso: cambio(L), preferita: preferita(L) };
}
/* i punti di una giornata, come nella sfida: 10 per il diario, 10 se le calorie sono centrate, 1 ogni 1000 passi fino a 10, 10 per l'allenamento */
function punti(g, v) { return (v.diario && g.piena ? S.VALE : 0) + (v.centro && g.centro ? S.VALE : 0) + (v.passi ? Math.min(S.VALE, Math.floor(g.passi / 1000)) : 0) + (v.palestra && g.sedute ? S.VALE : 0); }

/* ---------- il paragone ----------
   o = { oggi, a: { k, giorni: { data: giornata } }, b: …, prefs: che cosa mostra l'amico, nome: l'amico }. a sono io. Un giorno che manca da
   «giorni» non si conosce; uno che c'è ma è vuoto vuol dire che quel giorno non si è segnato niente */
function confronta(o) {
  var stesso = o.a.k === o.b.k, pr = o.prefs || {}, oggi = o.oggi, per = [o.a, o.b].map(function (P) { var D = giorniDi(P.k, oggi), L = D.filter(function (d) { return P.giorni[d]; }).map(function (d) { return leggi(d, P.giorni[d]); }), i = 0; while (i < L.length && !L[i].qualcosa) i++; return { tutti: D, L: L.slice(i) }; }), A = per[0].L, B = per[1].L;
  var C = { stesso: stesso, ka: o.a.k, kb: o.b.k, anno: o.a.k.length === 4, oggi: oggi, nome: o.nome, inCorso: fine(o.a.k) >= oggi || fine(o.b.k) >= oggi, vuoto: '' }; C.mancano = C.inCorso ? dist(oggi, fine(fine(o.a.k) >= oggi ? o.a.k : o.b.k)) : 0;
  if (!A.length || !B.length) { C.vuoto = !B.length ? 'lui' : 'io'; return C; }
  if (stesso) { var ci = {}; B.forEach(function (g) { ci[g.d] = 1; }); A = A.filter(function (g) { return ci[g.d]; }); ci = {}; A.forEach(function (g) { ci[g.d] = 1; }); B = B.filter(function (g) { return ci[g.d]; }); if (!A.length) { C.vuoto = 'insieme'; return C; } }
  /* due mesi diversi, e uno è ancora aperto: gli stessi primi giorni di tutti e due */
  else if (C.inCorso) { var n = Math.min(A.length, B.length); A = A.slice(0, n); B = B.slice(0, n); }
  var v = { diario: !!pr.calories, centro: !!pr.calories && [A, B].every(function (L) { return L.some(function (g) { return g.meta; }); }), passi: !!pr.steps, palestra: !!pr.workouts, macro: !!pr.macros, peso: !!pr.weight };
  C.A = numeri(A, oggi); C.B = numeri(B, oggi); C.L = [A, B]; C.v = v; C.da = A[0].d; C.a = A[A.length - 1].d; C.n = A.length; C.pari = Math.abs(A.length - B.length) <= 3; C.ridotto = stesso && A.length < per[0].tutti.length;
  if (stesso) calendario(C); C.voci = voci(C); C.fuori = fuori(C); C.punti = ['a', 'b'].map(function (q) { return C.voci.filter(function (x) { return x.vince === q; }).length; });
  C.insieme = { passi: v.passi ? C.A.passi + C.B.passi : 0, sedute: v.palestra ? C.A.sedute + C.B.sedute : 0 }; C.insieme.km = C.insieme.passi * KM_PASSO; C.nascoste = [!v.diario && 'calorie', !v.passi && 'passi', !v.palestra && 'allenamenti', !v.peso && 'peso'].filter(Boolean); return C;
}
/* chi ha preso ogni giornata, e per l'anno chi ne ha prese di più in ogni mese. Oggi è ancora aperto: non conta */
function calendario(C) {
  var di = {}, pa, pb; C.L[0].forEach(function (g, i) { pa = punti(g, C.v); pb = punti(C.L[1][i], C.v); di[g.d] = { d: g.d, pa: pa, pb: pb, chi: g.d === C.oggi ? 'oggi' : pa > pb ? 'a' : pb > pa ? 'b' : pa ? 'pari' : 'niente' }; });
  var D = [], z = fine(C.ka); for (var d = inizio(C.ka); d <= z; d = piu(d, 1)) D.push(di[d] || { d: d, pa: 0, pb: 0, chi: d > C.oggi ? 'dopo' : 'ignoto' });
  var conta = function (L) { var r = { a: 0, b: 0, pari: 0 }; L.forEach(function (g) { if (g.chi in r) r[g.chi]++; }); r.vince = r.a > r.b ? 'a' : r.b > r.a ? 'b' : r.a || r.pari ? 'pari' : ''; return r; };
  C.cal = D; C.vinti = conta(D); if (C.anno) { C.mesi = []; for (var i = 1; i <= 12; i++) { var k = C.ka + '-' + ('0' + i).slice(-2), L = D.filter(function (g) { return g.d.slice(0, 7) === k; }), r = conta(L); r.k = k; r.n = L.filter(function (g) { return !/^(dopo|ignoto)$/.test(g.chi); }).length; r.dopo = k > C.oggi.slice(0, 7); C.mesi.push(r); } }
}
/* le voci che danno un punto: vince chi ha il numero più alto. Mesi di lunghezza diversa si contano a settimana */
function voci(C) {
  var A = C.A, B = C.B, v = C.v, V = [], nomi = ['Tu', C.nome], sett = function (N, x) { return C.pari ? x : x / Math.max(1, N.giorni / 7); }, q = C.pari ? '' : ' a settimana', n = function (x) { return f(x, C.pari ? 0 : 1); };
  function voce(id, ic, emoji, breve, domanda, a, b, minimo, uno, tanti, x) {
    if (a == null || b == null || !a && !b) return; x = x || {}; var d = a - b, chi = Math.abs(d) < minimo ? 'pari' : d > 0 ? 'a' : 'b', dire = x.dire || n, s = dire(Math.abs(d));
    V.push({ id: 'vs-' + id, ic: ic, emoji: emoji, breve: breve, k: x.k || breve, domanda: domanda, v: [a, b], testi: [dire(a), dire(b)], sotto: x.sotto || ['', ''], vince: chi, sta: chi, t: chi === 'pari' ? a === b ? 'Uguali uguali.' : 'Praticamente pari.' : nomi[d > 0 ? 0 : 1] + ': ' + s + ' ' + (C.pari && s === '1' ? uno : tanti) + '.', s: x.s || '' });
  }
  if (v.passi) {
    voce('passi', 'passi', '👟', 'Passi al giorno', 'Chi ha camminato di più?', A.passiG, B.passiG, 75, '', 'passi in più al giorno', { dire: function (x) { return f(x); } });
    if (A.record && B.record && C.n >= 3) voce('record', 'record', '🚀', 'Giorno record', 'Chi ha fatto più passi in un giorno solo?', A.record.v, B.record.v, 1, '', 'passi in più in un giorno solo', { dire: function (x) { return f(x); }, k: 'Il giorno record', sotto: [breve(A.record.d), breve(B.record.d)], s: 'Tu ' + quando(A.record.d) + ', ' + C.nome + ' ' + quando(B.record.d) + '.' });
  }
  if (v.palestra) voce('palestra', 'seduta', '🏋️', 'Allenamenti' + q, 'Chi ha fatto più allenamenti?', sett(A, A.sedute), sett(B, B.sedute), C.pari ? 1 : 0.15, 'allenamento in più', 'allenamenti in più' + q);
  if (v.diario) voce('diario', 'diario', '📒', 'Giorni completi' + q, 'Chi ha completato più giorni nel diario?', sett(A, A.diario), sett(B, B.diario), C.pari ? 1 : 0.2, 'giorno in più', 'giorni in più' + q);
  if (v.centro) voce('centro', 'obiettivo', '🎯', 'Calorie centrate' + q, 'Chi ha fatto più spesso centro?', sett(A, A.centro), sett(B, B.centro), C.pari ? 1 : 0.2, 'giorno in più', 'giorni in più' + q, { k: 'Calorie vicine all’obiettivo' });
  if (v.diario && Math.max(A.fila, B.fila) >= 2) voce('fila', 'serie', '🔥', 'Diario di fila', 'Chi ha la serie più lunga?', A.fila, B.fila, 1, 'giorno di fila in più', 'giorni di fila in più', { dire: function (x) { return f(x); }, k: 'Giorni di diario, di fila' });
  if (C.vinti) voce('vinti', 'coppa', '🏅', 'Giorni vinti', 'Chi ha vinto più giornate?', C.vinti.a, C.vinti.b, 1, 'giorno vinto in più', 'giorni vinti in più', { dire: function (x) { return f(x); } });
  return V;
}
/* si leggono, ma non fanno vincere: ognuno ha i suoi */
function fuori(C) {
  var A = C.A, B = C.B, o = [], riga = function (ic, breve, x, y, sotto) { if (x == null && y == null) return; o.push({ ic: ic, breve: breve, testi: [x, y].map(function (t) { return t == null ? '—' : t; }), sotto: sotto || ['', ''] }); }, pc = function (x) { return x == null ? null : Math.round(x) + '%'; }, al = function (x) { return x == null ? '' : f(x) + ' kcal'; };
  if (C.v.diario) { if (A.pct != null && B.pct != null) riga('calorie', 'Obiettivo calorie', pc(A.pct), pc(B.pct), [al(A.kcal), al(B.kcal)]); else riga('calorie', 'Calorie al giorno', A.kcal == null ? null : f(A.kcal), B.kcal == null ? null : f(B.kcal)); }
  var g = function (x) { return x == null ? null : f(x) + ' g'; }, kg = function (x) { return x == null ? null : T.segno(x, 1) + ' kg'; }; if (C.v.macro) riga('macro', 'Proteine al giorno', g(A.prot), g(B.prot)); if (C.v.peso) riga('peso', C.anno ? 'Peso nell’anno' : 'Peso nel mese', kg(A.peso), kg(B.peso)); return o;
}
function breve(d) { return GIORNI[T.wd(d)].slice(0, 3) + ' ' + +d.slice(8) + ' ' + MESI[+d.slice(5, 7) - 1].slice(0, 3); }
function quando(d) { return GIORNI[T.wd(d)] + ' ' + T.gm(d); }

/* ---------- le parole ---------- */
function mancano(C) { return !C.inCorso ? '' : !C.mancano ? 'È l’ultimo giorno.' : C.mancano === 1 ? 'Manca un giorno.' : 'Mancano ' + C.mancano + ' giorni.'; }
/* chi è avanti, in una riga; se il periodo è finito, chi ha vinto */
function frase(C) {
  var a = C.punti[0], b = C.punti[1]; if (!C.voci.length) return ['Ancora niente da confrontare.', 'Segnate passi, diario o allenamenti: poi torna qui.'];
  if (a === b) return [(C.inCorso ? 'Siete pari, ' : 'Pari: ') + a + ' a ' + b + '.', C.stesso ? mancano(C) : '']; if (a > b) return [(C.inCorso ? 'Sei avanti ' : 'Hai vinto ') + a + ' a ' + b + '.', C.stesso ? mancano(C) : ''];
  return [C.inCorso ? C.nome + ' è avanti ' + b + ' a ' + a + '.' : 'Ha vinto ' + C.nome + ', ' + b + ' a ' + a + '.', C.stesso && C.inCorso ? mancano(C) + (C.mancano > 2 ? ' Puoi ancora recuperare.' : '') : ''];
}
/* quali giorni si stanno confrontando, quando non sono tutti */
function giorniT(C) { return C.ridotto ? 'Si confrontano i giorni in cui ci sono i dati di tutti e due: ' + T.tratta(C.da, C.a).replace(/^D/, 'd') + (dist(C.da, C.a) + 1 > C.n ? ', ' + quanti(C.n, 'giorno', 'giorni') + ' in tutto' : '') + '.' : !C.stesso && C.inCorso ? 'Un mese è ancora aperto: si confrontano i primi ' + C.n + ' giorni di tutti e due.' : !C.stesso && !C.pari ? 'I due mesi non hanno gli stessi giorni: i totali sono a settimana.' : ''; }

/* ---------- la storia: si guarda come «Paragona», con le facce ----------
   o = { uid: l'amico, io: il mio nome, se la storia la legge qualcun altro } */
function storia(C, o) {
  if (C.vuoto || C.n < 3 || !C.voci.length) return null; var N = [o.io || 'Tu', C.nome], F = ['me', o.uid], a = C.punti[0], b = C.punti[1], tit = C.stesso ? titolo(C.ka) : C.ka.slice(0, 4) === C.kb.slice(0, 4) ? capo(mese(C.ka)) + ' e ' + mese(C.kb) : titolo(C.ka) + ' e ' + titolo(C.kb).toLowerCase(), t = +C.ka.slice(0, 4) * 12 + (+C.ka.slice(5) || 6), q = 0;
  var S0 = [{ id: 'vs-copertina', facce: F, nomi: N, k: 'Faccia a faccia', t: N[0] + ' contro ' + N[1], s: C.stesso ? tit + ', ' + quanti(C.n, 'giorno', 'giorni') + '.' : 'Il tuo ' + mese(C.ka) + ' contro ' + (/^[ao]/.test(mese(C.kb)) ? 'l’' : 'il ') + mese(C.kb) + ' di ' + C.nome + '.' }];
  /* la prima voce si indovina toccando la torre giusta, poi una ogni tre (mai una finita pari) */
  C.voci.forEach(function (x, i) {
    if (x.id === 'vs-vinti') return; var gioco = x.vince !== 'pari' && (!i || (i + t) % 3 === 0) && q < 3; if (gioco) q++; var y = Object.assign({}, x, { nomi: N, facce: F }, gioco ? { quiz: true, gioco: 'torri' } : {}); if (o.io) { y.t = y.t.replace(/^Tu: /, o.io + ': '); y.s = y.s.replace(/^Tu /, o.io + ' '); } S0.push(y);
    if (x.id === 'vs-passi') S0.push(corsa(C, N)); if (x.id === 'vs-palestra' && C.A.preferita && C.B.preferita) S0.push({ id: 'am-sedute', k: 'La seduta più fatta', t: C.A.preferita.nome.toLowerCase() === C.B.preferita.nome.toLowerCase() ? 'La stessa per tutti e due.' : 'A ognuno la sua.', s: '', facce: F, nomi: N, sedute: [C.A.preferita, C.B.preferita].map(function (x) { return [x.nome, x.n + ' volte']; }) });
  });
  if (C.vinti && C.vinti.a + C.vinti.b) { var w = C.vinti, base = { nomi: N, facce: F, vinti: [w.a, w.b], t: w.a === w.b ? 'Giornate vinte: ' + w.a + ' a testa.' : (w.a > w.b ? N[0] : N[1]) + ', ' + Math.max(w.a, w.b) + ' giornate a ' + Math.min(w.a, w.b) + '.', s: 'Vince la giornata chi fa più punti, come nella sfida.' }; S0.push(C.anno && C.mesi.filter(function (m) { return m.n; }).length > 1 ? Object.assign(base, { id: 'am-mesi', k: 'Mese per mese', mm: C.mesi.map(function (m) { return { k: m.k, a: m.a, b: m.b, vince: m.vince, n: m.n }; }) }) : Object.assign(base, { id: 'am-giorni', k: 'Giorno per giorno', cal: C.anno ? C.cal.filter(function (g) { return g.d.slice(0, 7) === C.a.slice(0, 7); }) : C.cal })); }
  var I = C.insieme, via = R.strada(I.km); if (I.passi > 0) S0.push({ id: 'am-insieme', k: 'E insieme?', n: I.passi, u: 'passi in due', via: via && via.da ? [via.da, via.a] : null, t: I.km < 1 ? '' : 'Sono ' + f(I.km) + ' km.' + (via ? ' ' + via.frase : ''), s: I.sedute ? 'Più ' + quanti(I.sedute, 'allenamento', 'allenamenti') + '.' : '' });
  /* chi ha vinto. Se il periodo è ancora aperto, chi è avanti */
  var chi = a === b ? null : a > b ? 'me' : o.uid, alto = Math.max(a, b), basso = Math.min(a, b), conto = alto + ' a ' + basso, resta = C.stesso && C.inCorso && C.mancano ? C.mancano === 1 ? ', e manca un giorno' : ', e mancano ' + C.mancano + ' giorni' : '', suo = C.stesso ? C.anno ? 'Il ' + C.ka : capo(mese(C.ka)) : 'Il paragone';
  S0.push({ id: 'sf-vince', chi: chi, tutti: chi ? [chi] : F, nomi: chi ? [chi === 'me' ? N[0] : C.nome] : N, io: chi === 'me', emoji: '🏆', k: !chi ? C.inCorso ? 'Fin qui siete' : 'Alla fine siete' : C.inCorso ? chi === 'me' ? 'Fin qui' : 'Fin qui è avanti' : chi === 'me' ? suo + ' è tuo' : suo + ' va a', t: !chi ? 'Pari!' : chi !== 'me' ? C.nome + '!' : C.inCorso ? 'Sei avanti!' : 'Hai vinto!', s: conto + resta + '.' });
  S0.push({ id: 'vs-finale', facce: F, nomi: N, k: N[0] + ' e ' + N[1], punti: [a, b], t: a === b ? 'Pareggio.' : C.inCorso ? a > b ? o.io ? 'È avanti ' + N[0] + '.' : 'Sei avanti tu.' : 'È avanti ' + N[1] + '.' : a > b ? o.io ? 'Vince ' + N[0] + '.' : 'Vinci tu.' : 'Vince ' + N[1] + '.', s: C.stesso && C.inCorso && C.mancano ? 'È ancora tutto aperto: torna a vedere come va a finire.' : '', righe: C.voci.map(function (x) { return { nome: x.breve, a: x.testi[0], b: x.testi[1], vince: x.vince }; }) });
  return { P: { tipo: 'amico', nome: tit.toLowerCase(), titolo: tit, da: C.stesso ? inizio(C.ka) : C.da, a: C.a }, scene: S0.filter(Boolean) };
}
/* i passi sommati giorno per giorno: due linee, e il giorno dell'ultimo sorpasso */
function corsa(C, N) {
  var chiusi = C.L[0].filter(function (g, i) { return g.d < C.oggi && C.L[1][i]; }).length, L = C.L.map(function (l) { var s = 0; return l.slice(0, chiusi).map(function (g) { return (s += g.passi); }); }), n = chiusi, A = L[0], B = L[1]; if (n < 3 || !A[n - 1] || !B[n - 1]) return null;
  var d = A[n - 1] - B[n - 1], chi = d > 0 ? 0 : 1, dopo = 0; for (var i = 1; i < n; i++) if ((A[i] - B[i]) * d > 0 && (A[i - 1] - B[i - 1]) * d <= 0) dopo = i; var poco = Math.abs(d) < 500;
  return { id: 'vs-corsa', k: 'La corsa dei passi', nomi: N, linee: L, t: poco ? 'Testa a testa, fino all’ultimo passo.' : N[chi] + (C.inCorso ? ' davanti' : ' al traguardo') + ' con ' + f(Math.abs(d)) + ' passi di vantaggio.', s: poco || !C.stesso ? '' : dopo ? 'L’ultimo sorpasso: ' + quando(C.L[0][dopo].d) + '.' : 'In testa dal primo giorno.' };
}
return { FINESTRA: FINESTRA, sposta: sposta, inizio: inizio, fine: fine, giorniDi: giorniDi, mesiDi: mesiDi, mese: mese, titolo: titolo, nel: nel, quanti: quanti, stringi: stringi, allarga: allarga, impronta: impronta, daRileggere: daRileggere, leggi: leggi, punti: punti, numeri: numeri, confronta: confronta, frase: frase, giorniT: giorniT, mancano: mancano, quando: quando, storia: storia, f: f };
});
