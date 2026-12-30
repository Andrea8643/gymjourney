/* ===================== Il tuo mese (e il tuo anno): il racconto =====================
   Dai dati del periodo scrive le scene, una dopo l'altra: numeri, paragoni, due indovinelli, il giorno d'oro, che tipo sei.
   Qui non c'è grafica: ogni scena è un oggetto con numeri e frasi, e la mette in scena 17e-il-tuo-mese.js.
   Regole: solo dati veri; una scena c'è solo se i dati la sostengono; una o due frasi corte; mai un giudizio; parole che vanno bene
   per chiunque (niente «sei stato / sei stata»). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.GJRacconto = factory(); })(typeof window !== 'undefined' ? window : this, function () {
'use strict';
var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
var KM_PASSO = 0.0007, UOVO = 6.3, PIZZA = 850, PANETTO = 0.25;
/* il punto delle migliaia lo decide il telefono («1800» su Chrome, «1.800» su Safari), come nel resto dell'app */
function f(v, n) { return Number(v).toLocaleString('it-IT', { maximumFractionDigits: n || 0 }); }
function segno(v, n) { var t = f(Math.abs(v), n); return t === '0' ? t : (v > 0 ? '+' : '−') + t; }
function somma(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
function media(a) { return a.length ? somma(a) / a.length : null; }
function wd(d) { return (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; }
function piu(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
function gm(d) { return +d.slice(8) + ' ' + MESI[+d.slice(5, 7) - 1]; }
function gsett(d) { return GIORNI[wd(d)] + ' ' + gm(d); }
function durata(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return h ? h + ' h' + (m ? ' ' + (m < 10 ? '0' : '') + m : '') : m + ' min'; }
/* «più di 14 ore», «quasi 15 ore» */
function oreT(min) { if (min < 90) return f(min) + ' minuti'; var h = min / 60, r = Math.round(h); return Math.abs(h - r) < 0.06 ? r + ' ore' : (r > h ? 'Quasi ' : 'Più di ') + f(r) + ' ore'; }
function forza1(kg, rip) { return kg > 0 && rip >= 1 ? (rip === 1 ? kg : kg * (1 + Math.min(rip, 15) / 30)) : rip || 0; }
function serieT(s) { return s.kg > 0 ? f(s.kg, 1) + ' kg × ' + s.rip : s.rip + ' ripetizioni'; }
function capo(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
/* un seme fisso per periodo: le risposte dei quiz non cambiano posto se si riguarda lo stesso mese */
function seme(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
function mescola(a, s) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

/* strade vere, arrotondate: la distanza più vicina a quella fatta */
var STRADE = [[21, 'Mezza maratona'], [42, 'Maratona'], [52, 'Milano', 'Bergamo'], [85, 'Firenze', 'Pisa'], [105, 'Bologna', 'Firenze'], [143, 'Milano', 'Torino'], [155, 'Bologna', 'Venezia'], [170, 'Torino', 'Genova'], [215, 'Milano', 'Bologna'], [225, 'Roma', 'Napoli'], [275, 'Firenze', 'Roma'], [305, 'Milano', 'Firenze'], [435, 'Roma', 'Bari'], [575, 'Milano', 'Roma'], [690, 'Torino', 'Roma'], [775, 'Milano', 'Napoli'], [885, 'Torino', 'Napoli'], [1480, 'Milano', 'Palermo'], [2150, 'Milano', 'Lisbona'], [2750, 'Milano', 'Mosca']];
function strada(km) {
  if (km < 20) return null; var b = null; STRADE.forEach(function (s) { var q = Math.abs(Math.log(km / s[0])); if (!b || q < b.q) b = { q: q, s: s }; });
  var s = b.s, vicino = b.q < 0.13; if (!vicino) { s = STRADE.filter(function (x) { return x[0] <= km; }).pop() || STRADE[0]; }
  return s[2] ? { da: s[1], a: s[2], frase: (vicino ? 'Più o meno come da ' : 'Più che da ') + s[1] + ' a ' + s[2] + '.' } : { frase: (vicino ? 'Più o meno una ' : 'Più di una ') + s[1].toLowerCase() + '.' };
}
/* quanti elefanti: si sceglie l'oggetto che ne fa stare da 2 a 9, così si riesce a immaginarli */
var PESI = [[1300, '🚗', 'automobili'], [5000, '🐘', 'elefanti'], [12000, '🚌', 'autobus'], [41000, '✈️', 'aerei di linea'], [140000, '🐋', 'balene azzurre']];
function paragonePeso(kg) {
  if (kg < 1000) return null; if (kg < 2000) return { n: 1, emoji: '🚗', frase: 'Quanto un’automobile.' };
  for (var i = 0; ; i++) { var n = Math.max(2, Math.round(kg / PESI[i][0])); if (n <= 9 || i === PESI.length - 1) return { n: n, emoji: PESI[i][1], frase: 'Come ' + f(n) + ' ' + PESI[i][2] + '.' }; }
}

/* sedute con serie contate, volume e muscoli; i record guardano anche tutto quello che c'è prima del periodo. Chi ha appena iniziato
   un «prima» non ce l'ha: per lui si guarda quanto è salito ogni esercizio dalla prima volta */
function palestra(sedute, da, a) {
  var dentro = sedute.filter(function (s) { return s.d >= da && s.d <= a; }), r = { n: dentro.length, giorni: {}, min: 0, volume: 0, serie: 0, muscoli: {}, esercizi: {}, massimo: null, record: [], tipi: {}, ore: [0, 0, 0] };
  dentro.forEach(function (s) {
    r.giorni[s.d] = (r.giorni[s.d] || []).concat(s); r.min += s.min > 0 && s.min <= 600 ? s.min : 0; r.tipi[s.titolo] = (r.tipi[s.titolo] || 0) + 1;
    var h = /^(\d{1,2}):/.exec(s.ora || ''); if (h) r.ore[+h[1] < 12 ? 0 : +h[1] < 18 ? 1 : 2]++;
    s.esercizi.forEach(function (e) {
      if (e.cardio || !e.serie.length) return; var x = r.esercizi[e.nome] || (r.esercizi[e.nome] = { nome: e.nome, serie: 0, kg: 0 }); x.serie += e.serie.length; r.serie += e.serie.length;
      e.serie.forEach(function (t) { r.volume += (t.kg || 0) * (t.rip || 0); if (t.kg > x.kg) x.kg = t.kg; if (t.kg > 0 && (!r.massimo || t.kg > r.massimo.kg)) r.massimo = { nome: e.nome, kg: t.kg }; });
      Object.keys(e.muscoli || {}).forEach(function (m) { r.muscoli[m] = (r.muscoli[m] || 0) + e.serie.length * e.muscoli[m]; });
    });
  });
  var prima = {}, meglio = function (o, e, d) { e.serie.forEach(function (t) { var v = forza1(t.kg, t.rip); if (v > 0 && (!o[e.nome] || v > o[e.nome].v)) o[e.nome] = { v: v, s: t, d: d }; }); }, ora = {}, visti = {}, storia = sedute.filter(function (s) { return s.d < da; }).length;
  sedute.forEach(function (s) { if (s.d > a) return; s.esercizi.forEach(function (e) { if (e.cardio || !e.serie.length) return; if (s.d < da) visti[e.nome] = 1; if (!e.assistito) meglio(s.d < da ? prima : ora, e, s.d); }); });
  Object.keys(ora).forEach(function (n) { var p = prima[n], o = ora[n]; if (p && o.v > p.v * 1.004) r.record.push({ nome: n, ora: serieT(o.s), prima: serieT(p.s), d: o.d, q: o.v / p.v - 1 }); });
  r.nuovi = storia >= 3 ? Object.keys(r.esercizi).filter(function (n) { return !visti[n]; }) : []; r.crescita = [];
  if (storia < 3) Object.keys(r.esercizi).forEach(function (n) {
    var volte = []; dentro.forEach(function (s) { var m = {}; s.esercizi.forEach(function (e) { if (e.nome === n && !e.assistito) meglio(m, e, s.d); }); if (m[n]) volte.push(m[n]); }); if (volte.length < 3) return;
    var p = volte[0], o = volte.reduce(function (x, y) { return y.v > x.v ? y : x; }); if (o.v > p.v * 1.01) r.crescita.push({ nome: n, ora: serieT(o.s), prima: serieT(p.s), d: o.d, q: o.v / p.v - 1 });
  });
  [r.record, r.crescita].forEach(function (l) { l.sort(function (x, y) { return y.q - x.q; }); });
  r.top = Object.keys(r.esercizi).map(function (n) { return r.esercizi[n]; }).sort(function (x, y) { return y.serie - x.serie || y.kg - x.kg; });
  r.mus = Object.keys(r.muscoli).sort(function (x, y) { return r.muscoli[y] - r.muscoli[x]; });
  return r;
}
/* quello che si può confrontare fra due periodi di lunghezza diversa: medie al giorno e a settimana */
function numeri(giorni, sedute, da, a, oggi) {
  var chiusi = giorni.filter(function (g) { return g.d < oggi || g.piena; }), passi = giorni.filter(function (g) { return g.passi > 0 && g.d < oggi; }), pieni = giorni.filter(function (g) { return g.piena; }), P = palestra(sedute, da, a), sett = Math.max(1, giorni.length / 7);
  return { giorni: giorni.length, chiusi: chiusi.length, segnati: giorni.filter(function (g) { return g.qualcosa; }).length, pieni: pieni.length, passi: passi, passiG: media(passi.map(function (g) { return g.passi; })), protG: media(pieni.filter(function (g) { return g.prot > 0; }).map(function (g) { return g.prot; })), P: P, sedSett: P.n / sett, minSett: P.min / sett, sonno: media(giorni.filter(function (g) { return g.sonno > 0; }).map(function (g) { return g.sonno; })), pieniQ: chiusi.length ? pieni.length / chiusi.length : 0 };
}

/* che tipo sei: fino a cinque qualità da 0 a 100 (una che non si può misurare non c'è). Vince quella che spicca di più sulla sua soglia;
   segnare tutto pesa meno delle altre, o chi lo fa sempre sarebbe lo stesso tipo ogni mese. Quattro insieme sono una Supernova */
function carattere(N, ok, conMeta, migliorati, tipo) {
  var q = { costanza: 100 * N.pieniQ, movimento: N.passi.length >= 3 ? 100 * Math.min(1, N.passiG / 10000) : null, forza: N.P.n ? Math.min(100, 100 * N.sedSett / 4) : null, precisione: conMeta >= 5 ? 100 * ok / conMeta : null, grinta: Math.min(100, 28 * Math.min(3, N.P.record.length || N.P.crescita.length) + 14 * migliorati) };
  Object.keys(q).forEach(function (k) { if (q[k] == null) delete q[k]; else q[k] = Math.round(Math.max(0, Math.min(100, q[k]))); });
  var T = [
    ['costanza', 85, 'Orologio svizzero', 'un', '⌚', f(N.pieni) + ' giorni completi su ' + f(N.chiusi) + ': la tua forza è esserci, sempre.'],
    ['movimento', 85, 'Razzo', 'un', '🚀', f(N.passiG || 0) + ' passi al giorno: restare fermi non fa per te.'],
    ['forza', 80, 'Montagna', 'una', '⛰️', f(N.P.n) + ' allenamenti: niente ti sposta.'],
    ['precisione', 75, 'Freccia', 'una', '🏹', f(ok) + ' giorni su ' + f(conMeta) + ' dritti nel tuo obiettivo.'],
    ['grinta', 70, 'Fulmine', 'un', '⚡', N.P.record.length ? (N.P.record.length === 1 ? 'Un record' : f(N.P.record.length) + ' record') + ' in un ' + tipo + ' solo: quando decidi, si vede.' : 'Più forte ogni settimana: quando decidi, si vede.']
  ].filter(function (t) { return q[t[0]] != null; }), quanto = function (t) { var v = (q[t[0]] - t[1]) / (100 - t[1]); return v > 0 && t[0] === 'costanza' ? v * 0.55 : v; };
  T.sort(function (x, y) { return quanto(y) - quanto(x); }); var P2 = T[1], sopra = T.filter(function (t) { return q[t[0]] >= t[1]; }); T = sopra.length ? T[0] : null;
  if (sopra.length >= 4) { T = ['', 0, 'Supernova', 'una', '🌟', capo(sopra.slice(0, 2).map(function (t) { return t[0]; }).join(', ')) + ' e ' + sopra[2][0] + ': qui brilla tutto insieme.']; P2 = null; }
  var o = T ? { nome: T[2], art: T[3], emoji: T[4], perche: T[5] } : N.segnati < 10 || N.segnati < N.giorni * 0.4 ? { nome: 'Germoglio', art: 'un', emoji: '🌱', perche: 'Hai piantato il primo pezzo: adesso si cresce.' } : { nome: 'Onda', art: 'un’', emoji: '🌊', perche: 'Vai, rallenti, riparti. E intanto arrivi più lontano.' };
  o.q = q; o.poi = T && P2 && q[P2[0]] >= 60 ? { nome: P2[2], emoji: P2[4] } : null; return o;
}

function scrivi(I) {
  var G = I.giorni, oggi = I.oggi, mese = I.tipo !== 'anno', m = +I.da.slice(5, 7) - 1, anno = I.da.slice(0, 4), parziale = I.a > oggi || (I.a === oggi && !(G.length && G[G.length - 1].piena));
  var P = { tipo: mese ? 'mese' : 'anno', nome: mese ? MESI[m] : anno, Nome: mese ? capo(MESI[m]) : anno, nel: mese ? (m === 3 || m === 7 ? 'ad ' : 'a ') + MESI[m] : 'nel ' + anno, del: mese ? 'di ' + MESI[m] : 'del ' + anno, titolo: mese ? capo(MESI[m]) + ' ' + anno : 'Il tuo ' + anno, prima: mese ? MESI[(m + 11) % 12] : String(+anno - 1), poi: mese ? MESI[(m + 1) % 12] : String(+anno + 1), parziale: parziale, giorni: G.length, da: I.da, a: G.length ? G[G.length - 1].d : I.da };
  var fine = P.a, N = numeri(G, I.sedute, I.da, fine, oggi), A = N.P, V = I.prima && I.prima.giorni.length >= 7 && I.prima.giorni.filter(function (g) { return g.qualcosa; }).length >= 7 ? numeri(I.prima.giorni, I.sedute, I.prima.da, I.prima.a, oggi) : null;
  var S = [], add = function (o) { S.push(o); return o; }, primoNome = String(I.nome || '').trim().split(/\s+/)[0] || '';
  var s0 = seme(I.da + P.tipo);

  add({ id: 'copertina', nome: primoNome, parola: P.nome, k: primoNome ? 'Ciao ' + primoNome + ',' : 'Ciao,', t: 'ecco il tuo ' + P.nome, s: parziale ? 'Fin qui: ' + G.length + (G.length === 1 ? ' giorno.' : ' giorni.') : G.length + ' giorni, una storia sola: la tua.' });
  var fila = 0, corsa = 0; G.forEach(function (g) { corsa = g.qualcosa ? corsa + 1 : 0; fila = Math.max(fila, corsa); });
  if (N.segnati) add({ id: 'presenza', n: N.segnati, su: G.length, k: 'Prima di tutto', u: 'giorni su ' + G.length, t: 'con qualcosa di tuo nel diario.', s: N.segnati === G.length ? 'Tutti. Nemmeno uno saltato.' : fila >= 4 ? 'La fila più lunga: ' + fila + ' giorni di seguito.' : 'Ogni giorno segnato conta.', griglia: G.map(function (g) { return { d: g.d, si: !!g.qualcosa }; }) });

  /* passi */
  var tot = somma(N.passi.map(function (g) { return g.passi; }));
  if (N.passi.length >= 3 && tot >= 5000) {
    var km = tot * KM_PASSO, giro = tot >= 1e6 ? 50000 : tot >= 200000 ? 10000 : tot >= 60000 ? 5000 : 1000, vero = Math.round(tot / giro) * giro;
    if (tot >= 30000) { var sc = mescola([vero, Math.max(giro, Math.round(tot * 0.55 / giro) * giro), Math.round(tot * 1.6 / giro) * giro], s0); add({ id: 'quiz-passi', quiz: true, k: 'Indovina', t: 'Quanti passi hai fatto ' + P.nel + '?', scelte: sc.map(function (v) { return 'Circa ' + f(v); }), giusta: sc.indexOf(vero) }); }
    var st = strada(km); add({ id: 'passi', k: tot >= 30000 ? 'Eccoli, uno per uno' : 'Un passo alla volta', n: tot, u: 'passi', t: 'Circa ' + f(km) + ' km a piedi.', s: st ? st.frase : '', via: st && st.da ? [st.da, st.a] : null });
    var bestP = N.passi.reduce(function (b, g) { return g.passi > b.passi ? g : b; }), per = [[], [], [], [], [], [], []]; N.passi.forEach(function (g) { per[wd(g.d)].push(g.passi); });
    var mesi = mese ? [] : perMese(G, function (g) { return g.passi > 0 ? g.passi : null; }), mp = per.map(media), hi = -1; mp.forEach(function (v, i) { if (v != null && per[i].length >= 2 && (hi < 0 || v > mp[hi])) hi = i; });
    add({ id: 'passi-giorni', k: 'Il giorno record', n: bestP.passi, u: 'passi', t: capo(gsett(bestP.d)) + '.', s: !mese && mesi.length > 2 ? 'Il mese in cui hai camminato di più: ' + mesi.reduce(function (x, y) { return y.v > x.v ? y : x; }).nome + '.' : hi >= 0 && N.passiG && mp[hi] > N.passiG * 1.08 ? 'Di solito cammini di più di ' + GIORNI[hi] + '.' : 'In media ' + f(N.passiG) + ' al giorno.', barre: mese ? G.map(function (g) { return { v: g.passi > 0 ? g.passi : 0, on: g.d === bestP.d, e: +g.d.slice(8) }; }) : mesi });
  }

  /* palestra */
  if (A.n) {
    var film = Math.round(A.min / 120), gg = [0, 0, 0, 0, 0, 0, 0]; Object.keys(A.giorni).forEach(function (d) { gg[wd(d)]++; }); var pref = gg.indexOf(Math.max.apply(null, gg)), solo = gg.filter(function (v) { return v === gg[pref]; }).length === 1 && gg[pref] >= 2, fascia = A.ore.indexOf(Math.max.apply(null, A.ore)), conOra = somma(A.ore) >= 3 && A.ore[fascia] / somma(A.ore) > 0.6;
    add({ id: 'palestra', k: 'Poi c’è la palestra', n: A.n, u: A.n === 1 ? 'allenamento' : 'allenamenti', t: A.min >= 30 ? oreT(A.min) + ' in palestra' + (film >= 2 ? ': come ' + f(film) + ' film di fila.' : '.') : 'Uno dopo l’altro.', s: solo ? 'Il tuo momento preferito: ' + (pref === 6 ? 'la ' : 'il ') + GIORNI[pref] + (conOra ? ' ' + ['mattina', 'pomeriggio', 'sera'][fascia] : '') + '.' : conOra ? 'Quasi sempre di ' + ['mattina', 'pomeriggio', 'sera'][fascia] + '.' : '', dischi: Math.min(A.n, 14) });
    var E = A.top;
    if (E.length >= 4 && E[0].serie > E[1].serie) { var op = mescola([E[0].nome, E[1].nome, E[2].nome], s0 + 3); add({ id: 'quiz-esercizio', quiz: true, k: 'Indovina ancora', t: 'Quale esercizio hai fatto più di tutti?', scelte: op, giusta: op.indexOf(E[0].nome) }); }
    if (E.length >= 2) add({ id: 'top', k: 'I tuoi esercizi ' + P.del, lista: E.slice(0, 5).map(function (e) { return { nome: e.nome, v: e.serie, x: e.serie + ' serie' + (e.kg ? ' · fino a ' + f(e.kg, 1) + ' kg' : '') }; }) });
    if (A.volume >= 500) { var pz = paragonePeso(A.volume); add({ id: 'sollevati', k: 'Una serie dopo l’altra', n: Math.round(A.volume), u: 'kg sollevati', t: pz ? pz.frase : 'Un chilo alla volta.', s: A.massimo ? 'Il più pesante: ' + f(A.massimo.kg, 1) + ' kg, ' + A.massimo.nome + '.' : '', emoji: pz ? pz.emoji : '', quanti: pz ? Math.min(12, pz.n) : 0 }); }
    if (A.mus.length) add({ id: 'muscoli', k: 'Il muscolo ' + P.del, t: I.muscoli[A.mus[0]] || A.mus[0], s: f(A.muscoli[A.mus[0]]) + ' serie: più di tutti gli altri.', carico: A.muscoli, podio: A.mus.slice(0, 3).map(function (k) { return I.muscoli[k] || k; }) });
    var rec = A.record.length ? A.record : A.crescita, un = rec.length === 1; if (rec.length) add({ id: 'record', k: A.record.length ? 'Più forte di prima' : 'Più forte della prima volta', n: rec.length, u: A.record.length ? un ? 'record battuto' : 'record battuti' : un ? 'esercizio migliorato' : 'esercizi migliorati', lista: rec.slice(0, 3), s: rec.length > 3 ? 'E altri ' + (rec.length - 3) + '.' : '' });
    var mai = ' prima ' + (mese ? 'di ' : 'del ') + P.nome + '.'; if (A.nuovi.length === 1) add({ id: 'nuovi', k: 'Voglia di novità', uno: A.nuovi[0], t: 'Mai fatto' + mai, s: '' });
    else if (A.nuovi.length) add({ id: 'nuovi', k: 'Voglia di novità', n: A.nuovi.length, u: 'esercizi nuovi', t: 'Mai fatti' + mai, s: '', nomi: A.nuovi.slice(0, 4) });
  }

  /* a tavola */
  var pieni = G.filter(function (g) { return g.piena && g.kcal > 0; }), kcal = somma(pieni.map(function (g) { return g.kcal; }));
  if (pieni.length >= 3) {
    add({ id: 'tavola', k: 'E a tavola?', n: Math.round(kcal), u: 'kcal mangiate', t: 'Come ' + f(kcal / PIZZA) + ' pizze margherita.', s: 'In media ' + f(kcal / pieni.length) + ' al giorno.' });
    var pr = pieni.filter(function (g) { return g.prot > 0; }), gp = somma(pr.map(function (g) { return g.prot; }));
    if (pr.length >= 3) add({ id: 'proteine', k: 'E lì dentro c’erano', n: gp >= 1000 ? Math.round(gp / 100) / 10 : Math.round(gp), dec: gp >= 1000 ? 1 : 0, u: gp >= 1000 ? 'kg di proteine' : 'g di proteine', t: 'Come ' + f(Math.round(gp / UOVO / (gp > 2000 ? 10 : 1)) * (gp > 2000 ? 10 : 1)) + ' uova.', s: 'In media ' + f(gp / pr.length) + ' g al giorno.' });
  }
  var piatti = {}; G.forEach(function (g) { (g.pasti || []).forEach(function (n) { var k = n.trim().toLowerCase(); if (k) (piatti[k] = piatti[k] || { nome: n.trim(), v: 0 }).v++; }); });
  var pt = Object.keys(piatti).map(function (k) { return piatti[k]; }).filter(function (p) { return p.v >= 2; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 4);
  if (pt.length) add({ id: 'piatti', k: pt.length === 1 ? 'Il piatto ' + P.del : 'I piatti che tornano sempre', lista: pt.map(function (p) { return { nome: p.nome, v: p.v, x: p.v + ' volte' }; }) });
  var conMeta = pieni.filter(function (g) { return g.stato !== 'none'; }), ok = conMeta.filter(function (g) { return g.stato === 'ok'; }).length;
  if (conMeta.length >= 5 && ok >= 2 && ok / conMeta.length >= 0.3) {
    var sett = {}; conMeta.forEach(function (g) { var k = piu(g.d, -wd(g.d)); sett[k] = (sett[k] || 0) + (g.stato === 'ok' ? 1 : 0); }); var bw = Object.keys(sett).sort(function (a, b) { return sett[b] - sett[a] || (a < b ? 1 : -1); })[0];
    add({ id: 'centro', k: 'Quante volte hai fatto centro?', n: ok, su: conMeta.length, u: 'giorni su ' + conMeta.length, t: 'nel tuo obiettivo di calorie.', s: sett[bw] >= 3 ? 'La settimana migliore: quella del ' + gm(bw) + ', ' + sett[bw] + ' giorni.' : '' });
  }

  /* energia e peso, solo quando vanno dalla parte dell'obiettivo: qui non si danno voti */
  var bil = G.filter(function (g) { return g.bil != null && g.d < oggi; }), net = somma(bil.map(function (g) { return g.bil; })), O = I.obiettivo, verso = O ? O.verso : 0;
  if (bil.length >= 5 && Math.abs(net) >= 1500 && (verso < 0 && net < 0 || verso > 0 && net > 0)) {
    var kgE = Math.abs(net) / I.kcalKg, pan = Math.round(kgE / PANETTO);
    add({ id: 'energia', k: 'Un giorno dopo l’altro', n: Math.round(Math.abs(net)), u: net < 0 ? 'kcal di deficit' : 'kcal in più', t: net < 0 ? 'Circa ' + f(kgE, 1) + ' kg di grasso in meno.' : 'Materiale per circa ' + f(kgE, 1) + ' kg in più.', s: net < 0 && pan >= 2 ? 'Come ' + pan + ' panetti di burro.' : '', emoji: net > 0 ? '🧱' : pan >= 2 ? '🧈' : '', quanti: net > 0 ? Math.min(12, Math.max(3, Math.round(kgE / 0.1))) : Math.min(12, pan) });
  }
  if (I.pesoDa > 0 && I.pesoA > 0 && I.linea && I.linea.length >= 5) {
    var dp = I.pesoA - I.pesoDa, fermo = Math.abs(dp) < 0.25, pes = (I.pesate || []).slice().sort(function (a, b) { return a.w - b.w || (a.d < b.d ? 1 : -1); }), est = pes.length >= 3 ? dp > 0 ? pes[pes.length - 1] : pes[0] : null;
    add({ id: 'peso', k: 'E la bilancia?', n: fermo ? Math.round(I.pesoA * 10) / 10 : Math.round(Math.abs(dp) * 10) / 10, dec: 1, pre: fermo ? '' : dp > 0 ? '+' : '−', u: 'kg di peso vero', t: fermo ? 'Stabile per tutto ' + (mese ? 'il mese' : 'l’anno') + '.' : 'Da ' + f(I.pesoDa, 1) + ' a ' + f(I.pesoA, 1) + ' kg.', s: !est ? 'Senza gli sbalzi dell’acqua.' : fermo ? 'Le pesate: sempre fra ' + f(pes[0].w, 1) + ' e ' + f(pes[pes.length - 1].w, 1) + ' kg.' : 'La pesata più ' + (dp > 0 ? 'alta' : 'bassa') + ': ' + f(est.w, 1) + ' kg, ' + gsett(est.d) + '.', linea: I.linea, bene: fermo || !verso || dp * verso > 0 });
  }

  var notti = G.filter(function (g) { return g.sonno > 0; }), ore = somma(notti.map(function (g) { return g.sonno; }));
  if (notti.length >= 5) add({ id: 'sonno', k: 'Nel frattempo, a letto', n: Math.round(ore), u: 'ore di sonno', t: ore >= 48 ? 'Come ' + f(ore / 24) + ' giorni interi a dormire.' : 'Una notte dopo l’altra.', s: 'In media ' + durata(ore / notti.length * 60) + ' a notte.', notti: notti.length });

  /* ricordi: una nota scritta in quei giorni, e il giorno in cui è andato tutto bene */
  var note = G.filter(function (g) { return g.nota && g.nota.trim().length >= 6; }).sort(function (a, b) { return Math.min(90, b.nota.length) - Math.min(90, a.nota.length) || (a.d < b.d ? 1 : -1); })[0];
  if (note) { var testo = note.nota.trim().replace(/\s+/g, ' '); add({ id: 'ricordo', k: 'Ti ricordi?', t: testo.length > 120 ? testo.slice(0, 117).replace(/\s\S*$/, '') + '…' : testo, s: capo(gsett(note.d)) }); }
  var oro = null; G.forEach(function (g) {
    var x = [], v = 0, sd = A.giorni[g.d]; if (g.d === oggi && !g.piena) return;
    if (sd) { x.push(['💪', sd.map(function (s) { return s.titolo; }).join(' e ') + (sd[0].min > 0 ? ', ' + durata(sd[0].min) : '')]); v += 3; }
    var rc = A.record.filter(function (r) { return r.d === g.d; }); if (rc.length) { x.push(['🏆', 'Record: ' + rc[0].nome]); v += 3; }
    if (g.passi > 0 && N.passiG && g.passi >= N.passiG * 1.15) { x.push(['👟', f(g.passi) + ' passi']); v += 2; }
    if (g.piena && g.stato === 'ok') { x.push(['🎯', 'Calorie nel tuo obiettivo']); v += 2; } else if (g.piena) { x.push(['📒', 'Diario completo']); v += 1; }
    if (x.length >= 2 && (!oro || v >= oro.v)) oro = { d: g.d, v: v, motivi: x };
  });
  if (oro) add({ id: 'oro', k: 'Il tuo giorno d’oro', t: capo(gsett(oro.d)), motivi: oro.motivi.slice(0, 4) });

  /* rispetto a prima: quello che è cresciuto viene per primo */
  var righe = [], conf = function (nome, a, b, dec, un, minimo) { if (a == null || b == null || !(b > 0) || Math.abs(a - b) < minimo) return; righe.push({ nome: nome, ora: P.nel + ': ' + f(a, dec) + un, diff: segno(a - b, dec) + un, su: a > b, q: a / b - 1 }); };
  if (V) {
    if (V.passi.length >= 7 && N.passi.length >= 5) conf('Passi al giorno', N.passiG, V.passiG, 0, '', 100);
    if (V.P.n && A.n) { conf('Allenamenti a settimana', N.sedSett, V.sedSett, 1, '', 0.1); conf('Palestra a settimana', N.minSett, V.minSett, 0, ' min', 5); }
    if (V.pieni >= 5 && N.pieni >= 5) { conf('Giorni completi a settimana', N.pieniQ * 7, V.pieniQ * 7, 1, '', 0.2); conf('Proteine al giorno', N.protG, V.protG, 0, ' g', 3); }
    if (N.sonno && V.sonno) { conf('Sonno a notte', N.sonno * 60, V.sonno * 60, 0, ' min', 10); righe.forEach(function (r) { if (r.nome === 'Sonno a notte') r.ora = P.nel + ': ' + durata(N.sonno * 60); }); }
    righe.sort(function (a, b) { return b.q - a.q; });
    if (righe.length >= 2) add({ id: 'confronto', k: 'Rispetto ' + (mese ? 'a ' + P.prima : 'al ' + P.prima), t: righe[0].su ? 'Guarda che strada.' : 'I numeri, uno accanto all’altro.', righe: righe.slice(0, 5) });
  }

  if (N.segnati >= 3) { var C = carattere(N, ok, conMeta.length, righe.filter(function (r) { return r.su; }).length, P.tipo); add({ id: 'tipo', k: 'E quindi, che tipo sei?', nome: C.nome, art: C.art, emoji: C.emoji, s: C.perche, poi: C.poi, q: C.q }); }
  /* la strada è quella di oggi: in un mese di tanto tempo fa non c'entra */
  if (O && I.a >= piu(oggi, -7) && O.meta > 0 && O.inizio > 0 && O.ora > 0 && Math.abs(O.meta - O.inizio) >= 0.5 && verso) {
    var fr = Math.max(0, Math.min(1, (O.ora - O.inizio) / (O.meta - O.inizio))), manca = Math.abs(O.meta - O.ora), fatto = fr >= 1;
    if (fatto || fr >= 0.02) add({ id: 'strada', n: Math.round(fr * 100), u: '%', k: 'La tua strada', t: fatto ? 'Obiettivo raggiunto.' : 'della strada è già dietro di te.', s: fatto ? 'Questa te la sei guadagnata.' : 'Mancano ' + f(manca, 1) + ' kg' + (O.arrivo && O.arrivo > oggi ? ': arrivo previsto il ' + gm(O.arrivo) + (O.arrivo.slice(0, 4) !== oggi.slice(0, 4) ? ' ' + O.arrivo.slice(0, 4) : '') + '.' : '.'), fr: fr });
  }

  var resto = Math.max(0, Math.round((Date.parse(I.a + 'T00:00:00Z') - Date.parse(oggi + 'T00:00:00Z')) / 864e5)), tp = S.filter(function (x) { return x.id === 'tipo'; })[0], R = [];
  if (tot >= 5000 && N.passi.length >= 3) R.push(['Passi', f(tot)]); if (A.n) R.push(['Allenamenti', f(A.n)]); if (A.volume >= 500) R.push(['Kg sollevati', f(Math.round(A.volume))]); if (N.pieni) R.push(['Giorni completi', N.pieni + ' su ' + N.chiusi]); if (A.record.length) R.push(['Record', f(A.record.length)]); if (A.mus.length) R.push(['Muscolo', (I.muscoli[A.mus[0]] || A.mus[0]).split(' e ')[0]]); if (R.length < 6 && ok) R.push(['Nell’obiettivo', ok + ' giorni']); if (R.length < 6 && N.passiG) R.push(['Passi al giorno', f(N.passiG)]);
  add({ id: 'finale', k: mese ? P.titolo : 'Il tuo ' + P.nome, t: !N.segnati ? 'Qui c’è ancora tutto da scrivere.' : parziale ? (mese ? P.Nome : 'Il ' + P.nome) + ' non è finito.' : (primoNome ? 'Grazie, ' + primoNome + '.' : 'E questo è tutto.'), s: !N.segnati ? 'Segna il primo giorno, poi torna: questa storia parla di te.' : parziale ? (resto === 0 ? 'È l’ultimo giorno: ' : resto === 1 ? 'Manca un giorno: ' : 'Mancano ' + resto + ' giorni: ') + 'torna a vedere come va a finire.' : 'Il prossimo capitolo si chiama ' + P.poi + '.', dati: R.slice(0, 6), tipo: tp ? { nome: tp.nome, emoji: tp.emoji } : null, primo: A.top && A.top[0] ? A.top[0].nome : null });
  return { P: P, scene: S, N: N };
}
/* per l'anno: una barra per mese, con la media dei suoi giorni */
function perMese(G, val) { var M = {}; G.forEach(function (g) { var v = val(g), k = g.d.slice(0, 7); (M[k] = M[k] || []); if (v != null) M[k].push(v); }); var o = Object.keys(M).sort().map(function (k) { return { v: Math.round(media(M[k]) || 0), e: MESI[+k.slice(5) - 1].slice(0, 1).toUpperCase(), nome: MESI[+k.slice(5) - 1], on: false }; }), b = o.reduce(function (x, y) { return y.v > x.v ? y : x; }, o[0]); if (b) b.on = true; return o; }
/* chi condivide parla di sé: le stesse frasi passano dal «tu» all'«io» */
var IO = { hai: 'ho', tuo: 'mio', tua: 'mia', tuoi: 'miei', tue: 'mie', te: 'me', ti: 'mi', cammini: 'cammino', decidi: 'decido', vai: 'vado', rallenti: 'rallento', riparti: 'riparto', arrivi: 'arrivo' };
function mio(t) { return String(t || '').replace(/te la sei guadagnata/g, 'me la sono guadagnata').replace(/[a-zàèéìòù]+/gi, function (p) { var v = IO[p.toLowerCase()]; return !v ? p : p.charAt(0) === p.charAt(0).toUpperCase() ? capo(v) : v; }); }
return { scrivi: scrivi, strada: strada, paragonePeso: paragonePeso, mio: mio };
});
