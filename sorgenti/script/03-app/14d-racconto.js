/* ===================== Il racconto: il tuo mese, il tuo anno, tutto il percorso =====================
   Dai dati del periodo scrive le scene, una dopo l'altra: numeri, paragoni, giochi, il giorno d'oro, che tipo sei.
   Qui non c'è grafica: ogni scena è un oggetto con numeri e frasi, e la mette in scena 17e-il-tuo-mese.js.
   Alcune scene ci sono sempre. Le altre stanno in piccoli mazzi (pesca): ogni mese se ne prendono alcune, partendo da dove era
   arrivato il mese prima, e girano anche i paragoni (uno). Così due mesi di fila non si assomigliano mai.
   Regole: solo dati veri; una scena c'è solo se i dati la sostengono; una o due frasi corte; mai un giudizio; parole che vanno bene
   per chiunque (niente «sei stato / sei stata»). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.GJRacconto = factory(); })(typeof window !== 'undefined' ? window : this, function () {
'use strict';
var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
var KM_PASSO = 0.0007, PANETTO = 0.25, KWH = 0.0011628;
/* il punto delle migliaia lo decide il telefono («1800» su Chrome, «1.800» su Safari), come nel resto dell'app */
function f(v, n) { return Number(v).toLocaleString('it-IT', { maximumFractionDigits: n || 0 }); }
function segno(v, n) { var t = f(Math.abs(v), n); return t === '0' ? t : (v > 0 ? '+' : '−') + t; }
function somma(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
function media(a) { return a.length ? somma(a) / a.length : null; }
function wd(d) { return (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; }
function piu(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
function gm(d) { return +d.slice(8) + ' ' + MESI[+d.slice(5, 7) - 1]; }
/* «dal 7», «dall’8»; «il 10», «l’11» */
function con(p, d) { var n = +d.slice(8); return n === 8 || n === 11 ? { dal: 'dall’', al: 'all’', il: 'l’', del: 'dell’' }[p] : p + ' '; }
/* «Dal 3 al 9 gennaio», «Dal 29 gennaio al 4 febbraio» */
function tratta(a, b) { return capo(con('dal', a)) + (a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) : gm(a)) + ' ' + con('al', b) + gm(b); }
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

/* il numero del mese: fa girare i mazzi e i paragoni */
function turno(I) { var d = I.tipo === 'mese' ? I.da : I.tipo === 'anno' ? I.da.slice(0, 4) + '-06' : I.oggi; return +d.slice(0, 4) * 12 + +d.slice(5, 7) + (I.tipo === 'percorso' ? 7 : 0); }
/* n carte da un mazzo; quelle senza dati (null) non contano */
function pesca(carte, n, t) { var v = carte.filter(Boolean), o = []; for (var i = 0; i < v.length && i < n; i++) o.push(v[(t * n + i) % v.length]); return o; }
function uno(l, t) { return l[t % l.length]; }

/* ---------- i giochi: ognuno aspetta la risposta. gioco = 'scelta' (se manca), 'cursore', 'ordina', 'carte', 'missione' ---------- */
function scelta(id, k, t, giusta, altre, s, o) { var L = mescola([giusta].concat(altre), s); return Object.assign({ id: id, quiz: true, k: k, t: t, scelte: L, giusta: L.indexOf(giusta) }, o); }
function veroFalso(id, t, vero, dopo) { return { id: id, quiz: true, vf: true, k: 'Vero o falso?', t: t, scelte: ['Vero', 'Falso'], giusta: vero ? 0 : 1, dopo: dopo }; }
/* si trascina e si prova a indovinare: la risposta non sta mai a metà, e si parte lontano da lì */
function cursore(id, k, t, vero, u, passo, s, dopo) {
  var lo = Math.floor(vero * (0.3 + s % 4 * 0.1) / passo) * passo, hi = Math.ceil(vero * (1.45 + s % 3 * 0.25) / passo) * passo, da = s % 2 ? 0.12 : 0.88; if (Math.abs(lo + (hi - lo) * da - vero) < 0.2 * (hi - lo)) da = 1 - da;
  return { id: id, quiz: true, gioco: 'cursore', k: k, t: t, u: u, min: lo, max: hi, passo: passo, parte: lo + Math.round((hi - lo) * da / passo) * passo, vero: vero, dopo: dopo };
}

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
  var dentro = sedute.filter(function (s) { return s.d >= da && s.d <= a; }), r = { n: dentro.length, giorni: {}, min: 0, volume: 0, serie: 0, rip: 0, lunga: null, inizio: [], perSeduta: [], muscoli: {}, esercizi: {}, massimo: null, record: [], tipi: {}, ore: [0, 0, 0] };
  dentro.forEach(function (s) {
    r.giorni[s.d] = (r.giorni[s.d] || []).concat(s); r.min += s.min > 0 && s.min <= 600 ? s.min : 0; r.tipi[s.titolo] = (r.tipi[s.titolo] || 0) + 1;
    var h = /^(\d{1,2}):(\d{2})/.exec(s.ora || ''), rip0 = r.rip; if (h) { r.ore[+h[1] < 12 ? 0 : +h[1] < 18 ? 1 : 2]++; r.inizio.push(+h[1] * 60 + +h[2]); }
    if (s.min > 0 && s.min <= 600 && (!r.lunga || s.min > r.lunga.min)) r.lunga = s;
    s.esercizi.forEach(function (e) {
      if (e.cardio || !e.serie.length) return; var x = r.esercizi[e.nome] || (r.esercizi[e.nome] = { nome: e.nome, serie: 0, kg: 0, volte: 0, mus: Object.keys(e.muscoli || {}).sort(function (a, b) { return e.muscoli[b] - e.muscoli[a]; })[0] || null }); x.serie += e.serie.length; if (x.ult !== s) { x.ult = s; x.volte++; } r.serie += e.serie.length;
      e.serie.forEach(function (t) { r.rip += t.rip || 0; r.volume += (t.kg || 0) * (t.rip || 0); if (t.kg > x.kg) x.kg = t.kg; if (t.kg > 0 && (!r.massimo || t.kg > r.massimo.kg)) r.massimo = { nome: e.nome, kg: t.kg }; });
      Object.keys(e.muscoli || {}).forEach(function (m) { r.muscoli[m] = (r.muscoli[m] || 0) + e.serie.length * e.muscoli[m]; });
    });
    if (r.rip > rip0) r.perSeduta.push({ d: s.d, v: r.rip - rip0 });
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
    ['grinta', 70, 'Fulmine', 'un', '⚡', N.P.record.length ? (N.P.record.length === 1 ? 'Un record' : f(N.P.record.length) + ' record') + ' ' + (tipo === 'percorso' ? 'lungo il percorso' : 'in un ' + tipo + ' solo') + ': quando decidi, si vede.' : 'Più forte ogni settimana: quando decidi, si vede.']
  ].filter(function (t) { return q[t[0]] != null; }), quanto = function (t) { var v = (q[t[0]] - t[1]) / (100 - t[1]); return v > 0 && t[0] === 'costanza' ? v * 0.55 : v; };
  T.sort(function (x, y) { return quanto(y) - quanto(x); }); var P2 = T[1], sopra = T.filter(function (t) { return q[t[0]] >= t[1]; }); T = sopra.length ? T[0] : null;
  if (sopra.length >= 4) { T = ['', 0, 'Supernova', 'una', '🌟', capo(sopra.slice(0, 2).map(function (t) { return t[0]; }).join(', ')) + ' e ' + sopra[2][0] + ': qui brilla tutto insieme.']; P2 = null; }
  var o = T ? { nome: T[2], art: T[3], emoji: T[4], perche: T[5] } : N.segnati < 10 || N.segnati < N.giorni * 0.4 ? { nome: 'Germoglio', art: 'un', emoji: '🌱', perche: 'Hai piantato il primo pezzo: adesso si cresce.' } : { nome: 'Onda', art: 'un’', emoji: '🌊', perche: 'Vai, rallenti, riparti. E intanto arrivi più lontano.' };
  o.q = q; o.poi = T && P2 && q[P2[0]] >= 60 ? { nome: P2[2], emoji: P2[4] } : null; return o;
}

/* le missioni: un traguardo piccolo per il mese che viene, preso dai numeri di prima. nuova = quanto chiedere, ora = a che punto si è */
var MISSIONI = {
  passi: { e: '👟', u: 'passi al giorno', di: function (v) { return f(v) + ' passi al giorno'; }, ora: function (N) { return N.passi.length ? N.passiG : null; }, nuova: function (N) { return N.passi.length >= 7 ? Math.ceil(N.passiG * 1.05 / 250) * 250 : null; } },
  palestra: { e: '💪', u: 'allenamenti', di: function (v) { return f(v) + ' allenamenti'; }, ora: function (N) { return N.P.n; }, nuova: function (N) { return N.P.n >= 2 ? Math.round(N.sedSett * 30 / 7) + 1 : null; } },
  diario: { e: '📒', u: 'giorni completi', di: function (v) { return f(v) + ' giorni completi nel diario'; }, ora: function (N) { return N.pieni; }, nuova: function (N) { return N.pieni >= 3 && N.pieniQ < 0.9 ? Math.min(28, Math.round(N.pieniQ * 30) + 4) : null; } },
  proteine: { e: '🥚', u: 'g di proteine al giorno', di: function (v) { return f(v) + ' g di proteine al giorno'; }, ora: function (N) { return N.protG; }, nuova: function (N) { return N.protG ? Math.ceil(N.protG * 1.04 / 5) * 5 : null; } },
  sonno: { e: '🌙', u: 'di sonno a notte', ore: true, di: function (v) { return durata(v * 60) + ' di sonno a notte'; }, ora: function (N) { return N.sonno; }, nuova: function (N) { return N.sonno && N.sonno < 7.9 ? Math.ceil((N.sonno + 0.2) * 4) / 4 : null; } }
};
function chiave(d) { return d.slice(0, 7); }
function giorniOre(min) { var g = Math.floor(min / 1440), h = Math.round(min % 1440 / 60); if (h === 24) { g++; h = 0; } return (g === 1 ? 'un giorno' : g + ' giorni') + (h ? h === 1 ? ' e un’ora' : ' e ' + h + ' ore' : ''); }

/* quello che c'è sul cartellino di uno sgarro: le feste hanno il loro, gli altri giorni a turno */
var FESTE = { '12-24': '🎄', '12-25': '🎁', '12-26': '🎄', '12-31': '🥂', '01-01': '🥂', '01-06': '🧦', '02-14': '💝', '08-15': '🍉', '10-31': '🎃' }, GOLOSI = ['🍕', '🍰', '🍔', '🍝', '🍩', '🍟', '🍦', '🍫'];
/* un numero di giorni come lo si direbbe a voce: «circa 9 giorni», «quasi 3 settimane», «più di 2 mesi» */
function tempo(g) {
  var r = Math.round(g), di = function (n, uno, molti, unita, largo) { return (g < n * unita - largo ? 'quasi ' : g > n * unita + largo ? 'più di ' : 'circa ') + (n === 1 ? uno : n + ' ' + molti); };
  return g < 0.75 ? 'meno di un giorno' : g < 12 ? 'circa ' + (r === 1 ? 'un giorno' : r === 7 ? 'una settimana' : r + ' giorni') : g < 75 ? di(Math.round(g / 7), 'una settimana', 'settimane', 7, 0.75) : di(Math.round(g / 30.4), 'un mese', 'mesi', 30.4, 4);
}

function scrivi(I) {
  var G = I.giorni, oggi = I.oggi, tutto = I.tipo === 'percorso', mese = !tutto && I.tipo !== 'anno', m = +I.da.slice(5, 7) - 1, anno = I.da.slice(0, 4), t = turno(I), parziale = tutto || I.a > oggi || (I.a === oggi && !(G.length && G[G.length - 1].piena));
  var P = { tipo: mese ? 'mese' : I.tipo, nome: mese ? MESI[m] : tutto ? 'percorso' : anno, nel: mese ? (m === 3 || m === 7 ? 'ad ' : 'a ') + MESI[m] : tutto ? 'in tutto il percorso' : 'nel ' + anno, del: mese ? 'di ' + MESI[m] : tutto ? 'del percorso' : 'del ' + anno, titolo: mese ? capo(MESI[m]) + ' ' + anno : tutto ? 'Tutto il percorso' : 'Il tuo ' + anno, prima: mese ? MESI[(m + 11) % 12] : String(+anno - 1), poi: mese ? MESI[(m + 1) % 12] : String(+anno + 1), parziale: parziale, giorni: G.length, da: I.da, a: G.length ? G[G.length - 1].d : I.da };
  var fine = P.a, N = numeri(G, I.sedute, I.da, fine, oggi), A = N.P, V = I.prima && I.prima.giorni.length >= 7 && I.prima.giorni.filter(function (g) { return g.qualcosa; }).length >= 7 ? numeri(I.prima.giorni, I.sedute, I.prima.da, I.prima.a, oggi) : null;
  var S = [], add = function (o) { if (o) S.push(o); return o; }, primoNome = String(I.nome || '').trim().split(/\s+/)[0] || '', s0 = seme(I.da + (mese ? 'mese' : I.tipo)), giorno = function (d) { return capo(mese ? GIORNI[wd(d)] + ' ' + +d.slice(8) : gm(d)); }, conAnno = function (d) { return gm(d) + (d.slice(0, 4) !== oggi.slice(0, 4) ? ' ' + d.slice(0, 4) : ''); };

  var sopra = tutto ? 'ecco tutto il tuo' : 'ecco il tuo';
  add({ id: 'copertina', nome: primoNome, parola: P.nome, sopra: sopra, k: primoNome ? 'Ciao ' + primoNome + ',' : 'Ciao,', t: sopra + ' ' + P.nome, s: tutto ? capo(con('dal', I.da)) + conAnno(I.da) + ' a oggi.' : parziale ? 'Fin qui: ' + G.length + (G.length === 1 ? ' giorno.' : ' giorni.') : G.length + ' giorni, una storia sola: la tua.' });
  if (tutto && G.length) {
    var g1 = G[0], sd1 = A.giorni[g1.d], p1 = (I.pesate || [])[0], x1 = []; if (p1 && p1.d <= piu(g1.d, 6)) x1.push(['⚖️', 'Prima pesata: ' + f(p1.w, 1) + ' kg', 1]); if (sd1) x1.push(['💪', sd1[0].titolo]); if (g1.passi > 0) x1.push(['👟', f(g1.passi) + ' passi']); if (g1.kcal > 0) x1.push(['🍽️', f(g1.kcal) + ' kcal']);
    if (x1.length && G.length >= 14) add({ id: 'giorno-uno', k: 'Tutto è cominciato qui', t: capo(GIORNI[wd(g1.d)] + ' ' + conAnno(g1.d)), motivi: x1.slice(0, 4), emoji: '🌱' });
  }
  var fila = 0, corsa = 0; G.forEach(function (g) { corsa = g.qualcosa ? corsa + 1 : 0; fila = Math.max(fila, corsa); });
  /* al massimo dodici piccoli calendari: di un percorso più lungo si vedono gli ultimi */
  var K0 = Object.keys(G.reduce(function (o, g) { o[chiave(g.d)] = 1; return o; }, {})).sort(), daK = K0[Math.max(0, K0.length - 12)];
  if (N.segnati) add({ id: 'presenza', n: N.segnati, su: G.length, k: 'Prima di tutto', u: 'giorni su ' + G.length, t: 'con qualcosa di tuo nel diario.', s: N.segnati === G.length ? 'Tutti. Nemmeno uno saltato.' : fila >= 4 ? 'La fila più lunga: ' + fila + ' giorni di seguito.' : 'Ogni giorno segnato conta.', griglia: G.filter(function (g) { return chiave(g.d) >= daK; }).map(function (g) { return { d: g.d, si: !!g.qualcosa }; }) });

  /* il conto di tutto il periodo: consumate meno mangiate, nei giorni con le calorie complete. Solo se va dalla parte dell'obiettivo: qui non
     si danno voti. Si racconta più avanti, nel capitolo del deficit */
  var bil = G.filter(function (g) { return g.bil != null && g.d < oggi; }), net = somma(bil.map(function (g) { return g.bil; })), O = I.obiettivo, verso = O ? O.verso : I.verso || 0, conto = null, kgE = Math.abs(net) / I.kcalKg;
  if (bil.length >= 2 && Math.abs(net) >= 800 && (verso < 0 && net < 0 || verso > 0 && net > 0)) {
    var pan = Math.round(kgE / PANETTO), chiusi = G.filter(function (g) { return g.d < oggi; }).length, pari = kgE >= 0.95 ? f(kgE, 1) + '\u00a0kg' : f(Math.round(kgE * 100) * 10) + '\u00a0g', unita = 'kcal' + (bil.length < chiusi ? ' in ' + bil.length + ' giorni completi' : '');
    conto = net < 0 ? { id: 'energia', k: 'Il tuo deficit calorico totale', n: Math.round(-net), u: unita, t: 'Pari a circa ' + pari + ' di grasso.', pari: [pari, 'di grasso'], s: 'Come ' + (kgE < 0.19 ? 'mezzo panetto' : pan < 2 ? 'un panetto' : f(pan) + ' panetti') + ' di burro.', emoji: '🧈', quanti: Math.max(1, Math.min(12, pan)) }
      : { id: 'energia', k: 'Il tuo surplus calorico totale', n: Math.round(net), u: unita, t: 'Materiale per circa ' + pari + ' in più.', pari: [pari, 'in più'], s: 'Un mattone alla volta.', emoji: '🧱', quanti: Math.max(3, Math.min(12, Math.round(kgE / 0.1))) };
  }

  /* la missione accettata il mese prima: a che punto è */
  var mia = mese && I.missioni ? I.missioni[chiave(I.da)] : null, MI = mia && MISSIONI[mia.t], ora = MI ? MI.ora(N) : null;
  if (MI && ora != null && mia.v > 0) { var fatta = ora >= mia.v * 0.995; add({ id: 'missione-esito', k: fatta ? 'Missione compiuta' : 'La tua missione ' + P.del, n: MI.ore ? null : Math.round(ora), uno: MI.ore ? durata(ora * 60) : null, u: MI.u, t: (fatta || !parziale ? 'L’obiettivo era ' : 'L’obiettivo: ') + MI.di(mia.v) + '.', s: fatta ? '' : parziale ? 'Il mese è ancora aperto.' : 'Hai fatto il ' + Math.floor(100 * ora / mia.v) + '% della strada.', q: Math.min(1, ora / mia.v), emoji: fatta ? '🏅' : MI.e }); }

  /* ---------- passi ---------- */
  var tot = somma(N.passi.map(function (g) { return g.passi; })), bestP = null;
  if (N.passi.length >= 3 && tot >= 5000) {
    var km = tot * KM_PASSO, giro = tot >= 1e6 ? 50000 : tot >= 200000 ? 10000 : tot >= 60000 ? 5000 : 1000, vero = Math.round(tot / giro) * giro, circa = function (v) { return 'Circa ' + f(v); };
    bestP = N.passi.reduce(function (b, g) { return g.passi > b.passi ? g : b; }); var per = [[], [], [], [], [], [], []]; N.passi.forEach(function (g) { per[wd(g.d)].push(g.passi); });
    var we = media(per[5].concat(per[6])), fe = media([].concat(per[0], per[1], per[2], per[3], per[4])), lontani = mescola(N.passi.filter(function (g) { return g.passi < bestP.passi * 0.92; }), s0 + 5).slice(0, 2);
    pesca([
      tot >= 30000 ? scelta('quiz-passi', 'Indovina', 'Quanti passi hai fatto ' + P.nel + '?', circa(vero), [circa(Math.max(giro, Math.round(tot * 0.55 / giro) * giro)), circa(Math.round(tot * 1.6 / giro) * giro)], s0) : null,
      N.passi.length >= 5 && N.passiG >= 1500 ? cursore('cursore-passi', 'Vai a occhio', 'In media, quanti passi al giorno?', Math.round(N.passiG), 'passi', N.passiG > 9000 ? 500 : 250, s0, 'Sono ' + f(N.passiG) + '.') : null,
      N.passi.length >= 7 && lontani.length === 2 ? scelta('quiz-giorno', 'Memoria', 'In quale giorno hai camminato di più?', giorno(bestP.d), lontani.map(function (g) { return giorno(g.d); }), s0 + 1, { era: 'Era ' + giorno(bestP.d).toLowerCase() + '.', dopo: f(bestP.passi) + ' passi.' }) : null,
      per[5].length + per[6].length >= 2 && fe && N.passi.length >= 6 && Math.abs(we / fe - 1) >= 0.06 ? veroFalso('vero-passi', 'Nel weekend hai camminato di più che negli altri giorni.', we > fe, 'Weekend ' + f(we) + ' passi, altri giorni ' + f(fe) + '.') : null
    ], 1, t).forEach(add);
    var st = strada(km), indovinati = S[S.length - 1].id === 'quiz-passi'; add({ id: 'passi', k: indovinati ? 'Eccoli, uno per uno' : 'Un passo alla volta', n: tot, u: 'passi', t: 'Circa ' + f(km) + ' km a piedi.', s: st ? st.frase : '', via: st && st.da ? [st.da, st.a] : null });
    var mesi = mese ? [] : perMese(G, function (g) { return g.passi > 0 ? g.passi : null; }), mp = per.map(media), hi = -1; mp.forEach(function (v, i) { if (v != null && per[i].length >= 2 && (hi < 0 || v > mp[hi])) hi = i; });
    var volata = [15000, 12000, 10000, 8000, 6000, 5000, 4000].map(function (v) { var c = 0, o = { v: v, n: 0, a: '' }; G.forEach(function (g) { c = g.passi >= v ? c + 1 : 0; if (c > o.n) { o.n = c; o.a = g.d; } }); return o; }).filter(function (x) { return x.n >= 3; })[0], minuti = tot / 100;
    pesca([
      { id: 'passi-giorni', k: 'Il giorno record', n: bestP.passi, u: 'passi', t: capo(gsett(bestP.d)) + '.', s: !mese && mesi.length > 2 ? 'Il mese in cui hai camminato di più: ' + mesi.reduce(function (x, y) { return y.v > x.v ? y : x; }).nome + '.' : hi >= 0 && N.passiG && mp[hi] > N.passiG * 1.08 ? 'Di solito cammini di più di ' + GIORNI[hi] + '.' : 'In media ' + f(N.passiG) + ' al giorno.', barre: mese ? G.map(function (g) { return { v: g.passi > 0 ? g.passi : 0, on: g.d === bestP.d, e: +g.d.slice(8) }; }) : mesi },
      minuti >= 300 ? { id: 'camminata', k: 'Tutti insieme fanno', n: Math.round(minuti / 60), u: 'ore a camminare', t: minuti >= 1440 ? 'Come ' + giorniOre(minuti) + ' senza mai fermarsi.' : 'Come ' + f(Math.max(2, minuti / 120)) + ' film, ma in movimento.', s: 'A passo tranquillo, 100 al minuto.' } : null,
      volata ? { id: 'volata', k: 'Senza perdere il ritmo', n: volata.n, u: 'giorni di fila', t: 'sopra ' + f(volata.v) + ' passi.', s: tratta(piu(volata.a, 1 - volata.n), volata.a) + '.', quanti: Math.min(12, volata.n), emoji: '🔥' } : null,
      km >= 8 ? { id: 'pista', k: 'Se fosse una pista', n: Math.round(km / 0.4), u: 'giri', t: 'di quella da atletica, 400 metri l’uno.', s: 'In media ' + f(km / 0.4 / N.passi.length, km / 0.4 / N.passi.length < 10 ? 1 : 0) + ' al giorno.' } : null
    ], 2, t).forEach(add);
  }

  /* ---------- palestra ---------- */
  if (A.n) {
    var come = uno([['film', 120, ' di fila'], ['partite di calcio', 90, ''], ['viaggi in treno da Milano a Roma', 190, '']], t), quante = Math.round(A.min / come[1]), gg = [0, 0, 0, 0, 0, 0, 0]; Object.keys(A.giorni).forEach(function (d) { gg[wd(d)]++; }); var pref = gg.indexOf(Math.max.apply(null, gg)), solo = gg.filter(function (v) { return v === gg[pref]; }).length === 1 && gg[pref] >= 2, fascia = A.ore.indexOf(Math.max.apply(null, A.ore)), conOra = somma(A.ore) >= 3 && A.ore[fascia] / somma(A.ore) > 0.6;
    add({ id: 'palestra', k: 'Poi c’è la palestra', n: A.n, u: A.n === 1 ? 'allenamento' : 'allenamenti', t: A.min >= 30 ? oreT(A.min) + ' in palestra' + (quante >= 2 ? ': come ' + f(quante) + ' ' + come[0] + come[2] + '.' : '.') : 'Uno dopo l’altro.', s: solo ? 'Il tuo momento preferito: ' + (pref === 6 ? 'la ' : 'il ') + GIORNI[pref] + (conOra ? ' ' + ['mattina', 'pomeriggio', 'sera'][fascia] : '') + '.' : conOra ? 'Quasi sempre di ' + ['mattina', 'pomeriggio', 'sera'][fascia] + '.' : '', dischi: Math.min(A.n, 14) });
    var E = A.top, nomeE = function (e) { return e.nome; }, mus = function (k) { return I.muscoli[k] || k; }, tre = [], corti = E.filter(function (e) { return e.nome.length <= 44; }); E.slice(0, 8).forEach(function (e) { if (tre.length < 3 && e.nome.length <= 44 && (!tre.length || tre[tre.length - 1].serie - e.serie >= Math.max(1, E[0].serie * 0.06))) tre.push(e); });
    /* «Chi sono?»: un esercizio si racconta da solo; gli altri due allenano possibilmente altro */
    var chi = corti.slice(0, 6).filter(function (e) { return e.volte >= 2 && e.mus; }), io = chi.length ? uno(chi, t) : null, altri = io ? mescola(corti.filter(function (e) { return e !== io && e.mus !== io.mus; }), s0).concat(mescola(corti.filter(function (e) { return e !== io && e.mus === io.mus; }), s0)).slice(0, 2) : [];
    /* l'intruso: un esercizio fatto in altri mesi, non in questo */
    var fuori = {}; if (mese) I.sedute.forEach(function (s) { if (s.d >= I.da && s.d <= fine) return; s.esercizi.forEach(function (e) { if (e.cardio || !e.serie.length || A.esercizi[e.nome] || e.nome.length > 44) return; var x = fuori[e.nome] || (fuori[e.nome] = { nome: e.nome, n: 0, ult: '' }); x.n++; if (s.d < I.da && s.d > x.ult) x.ult = s.d; }); }); var intruso = Object.keys(fuori).map(function (k) { return fuori[k]; }).sort(function (a, b) { return b.n - a.n || (a.nome < b.nome ? -1 : 1); })[0];
    pesca([
      corti.length >= 4 && corti[0] === E[0] && E[0].serie > E[1].serie ? scelta('quiz-esercizio', 'Indovina', 'Quale esercizio hai fatto più di tutti?', E[0].nome, [corti[1].nome, corti[2].nome], s0 + 3, { dopo: E[0].serie + ' serie.' }) : null,
      io && altri.length === 2 ? scelta('chi-sono', 'Indovinello', 'Chi sono?', io.nome, altri.map(nomeE), s0 + 4, { indizi: ['Mi hai fatto in ' + io.volte + ' allenamenti.', 'Alleno: ' + mus(io.mus).toLowerCase() + '.', io.kg ? 'Il massimo insieme: ' + f(io.kg, 1) + ' kg.' : 'In tutto ' + io.serie + ' serie.'] }) : null,
      tre.length === 3 ? { id: 'ordina', quiz: true, gioco: 'ordina', k: 'Metti in ordine', t: 'Dal più fatto al meno fatto.', voci: mescola(tre, s0 + 2).map(function (e) { return { nome: e.nome, v: e.serie, x: e.serie + ' serie' }; }) } : null,
      intruso && corti.length >= 3 ? scelta('intruso', 'Trova l’intruso', 'Quale non hai fatto ' + P.nel + '?', intruso.nome, mescola(corti.slice(0, 6), s0).slice(0, 3).map(nomeE), s0 + 6, { dopo: intruso.ult ? 'L’ultima volta: ' + gm(intruso.ult) + '.' : '' }) : null
    ], 1, t).forEach(add);
    if (E.length >= 2) add({ id: 'top', k: 'I tuoi esercizi ' + P.del, lista: E.slice(0, 5).map(function (e) { return { nome: e.nome, v: e.serie, x: e.serie + ' serie' + (e.kg ? ' · fino a ' + f(e.kg, 1) + ' kg' : '') }; }) });
    var L0 = A.inizio, mi = media(L0), sdI = L0.length >= 3 ? Math.sqrt(media(L0.map(function (v) { return (v - mi) * (v - mi); }))) : 999, orario = function (v) { v = Math.round(v / 5) * 5; return Math.floor(v / 60) + ':' + ('0' + v % 60).slice(-2); }, conMin = A.min && dentroConMin(I.sedute, I.da, fine), gr = I.gruppi || {}, parti = Object.keys(gr).map(function (k) { return { nome: k, v: somma(gr[k].map(function (x) { return A.muscoli[x] || 0; })) }; }).filter(function (x) { return x.v > 0; }), totP = somma(parti.map(function (x) { return x.v; }));
    var gA = Object.keys(A.giorni).sort(), filaA = 0, cA = 0, pausa = 0; gA.forEach(function (d, i) { cA = i && piu(gA[i - 1], 1) === d ? cA + 1 : 1; filaA = Math.max(filaA, cA); if (i) pausa = Math.max(pausa, Math.round((Date.parse(d) - Date.parse(gA[i - 1])) / 864e5) - 1); });
    var curioP = pesca([
      sdI <= 150 ? { id: 'orologio', k: 'L’ora della palestra', uno: orario(mi), t: 'È quando inizi, in media.', s: sdI <= 45 ? 'Quasi sempre alla stessa ora.' : 'Un giorno prima, un giorno dopo.', ore: L0 } : null,
      A.rip >= 100 ? { id: 'ripetizioni', k: 'Contale tutte', n: A.rip, u: 'ripetizioni', t: 'Una ogni ' + durata(Math.max(1, G.length * 1440 / A.rip)) + ', giorno e notte.', s: 'In media ' + f(A.rip / A.n) + ' per allenamento.', barre: A.perSeduta.slice(-14).map(function (x, i, l) { return { v: x.v, e: +x.d.slice(8), on: !l.some(function (y, j) { return y.v > x.v || y.v === x.v && j > i; }) }; }) } : null,
      totP >= 12 && parti.filter(function (x) { return x.v / totP >= 0.05; }).length >= 2 ? { id: 'equilibrio', k: 'Come hai diviso le serie', t: 'Su 100 serie: ' + cento(parti, totP).map(function (x) { return x.q + ' di ' + x.nome.toLowerCase(); }).join(', ') + '.', parti: cento(parti, totP) } : null,
      A.lunga && conMin >= 3 ? { id: 'lunga', k: 'L’allenamento più lungo', uno: durata(A.lunga.min), t: capo(gsett(A.lunga.d)) + (A.lunga.titolo ? ', ' + A.lunga.titolo : '') + '.', s: 'In media ' + durata(A.min / conMin) + '.', q: Math.min(1, A.lunga.min / 120), emoji: '⏱️' } : null,
      mese && gA.length >= 3 && filaA >= 2 ? { id: 'ritmo', k: 'Il tuo ritmo', n: filaA, u: 'giorni di fila in palestra', t: pausa >= 2 ? 'E la pausa più lunga: ' + pausa + ' giorni.' : 'Quasi senza pause.', s: '', griglia: G.map(function (g) { return { d: g.d, si: !!A.giorni[g.d] }; }) } : null
    ], 2, t);
    add(curioP[0]);
    var pz = paragonePeso(A.volume), vicino = function (l) { for (var i = 0; i < l.length; i++) { var x = paragonePeso(A.volume * l[i]); if (x && x.frase !== pz.frase) return x.frase.replace(/\.$/, ''); } return null; }, meno = pz && vicino([0.2, 0.3, 0.45]), piuP = pz && vicino([6, 4, 3]), ma = A.mus[0], mb = A.mus[Math.min(2, A.mus.length - 1)];
    pesca([
      meno && piuP ? scelta('quiz-volume', 'Prova a pesarlo', 'Quanto hai sollevato in tutto?', pz.frase.replace(/\.$/, ''), [meno, piuP], s0 + 7, { dopo: f(A.volume) + ' kg.' }) : null,
      A.mus.length >= 3 && A.muscoli[ma] >= 1.06 * A.muscoli[A.mus[1]] ? scelta('quiz-muscolo', 'Indovina', 'Quale muscolo hai allenato di più?', mus(ma), [mus(A.mus[1]), mus(A.mus[2 + t % Math.max(1, Math.min(3, A.mus.length - 2))])], s0 + 8, { era: eranoI(mus(ma)), dopo: f(A.muscoli[ma]) + ' serie.' }) : null,
      A.mus.length >= 3 && A.muscoli[ma] >= 1.15 * A.muscoli[mb] ? veroFalso('vero-muscoli', 'Hai fatto più serie di ' + mus(s0 % 2 ? ma : mb).toLowerCase() + ' che di ' + mus(s0 % 2 ? mb : ma).toLowerCase() + '.', s0 % 2 === 1, mus(ma) + ' ' + f(A.muscoli[ma]) + ', ' + mus(mb).toLowerCase() + ' ' + f(A.muscoli[mb]) + '.') : null
    ], 1, t).forEach(add);
    if (A.volume >= 500) add({ id: 'sollevati', k: 'Una serie dopo l’altra', n: Math.round(A.volume), u: 'kg sollevati', t: pz ? pz.frase : 'Un chilo alla volta.', s: A.massimo ? 'Il più pesante: ' + f(A.massimo.kg, 1) + ' kg, ' + A.massimo.nome + '.' : '', emoji: pz ? pz.emoji : '', quanti: pz ? Math.min(12, pz.n) : 0 });
    if (A.mus.length) add({ id: 'muscoli', k: 'Il muscolo ' + P.del, t: mus(ma), s: f(A.muscoli[ma]) + ' serie: più di tutti gli altri.', carico: A.muscoli, podio: A.mus.slice(0, 3).map(mus) });
    add(curioP[1]);
    var rec = A.record.length ? A.record : A.crescita, un = rec.length === 1; if (rec.length) add({ id: 'record', k: A.record.length ? 'Più forte di prima' : 'Più forte della prima volta', n: rec.length, u: A.record.length ? un ? 'record battuto' : 'record battuti' : un ? 'esercizio migliorato' : 'esercizi migliorati', lista: rec.slice(0, 3), s: rec.length > 3 ? 'E altri ' + (rec.length - 3) + '.' : '' });
    var mai = ' prima ' + (mese ? 'di ' : 'del ') + P.nome + '.'; if (A.nuovi.length === 1) add({ id: 'nuovi', k: 'Voglia di novità', uno: A.nuovi[0], t: 'Mai fatto' + mai, s: '' });
    else if (A.nuovi.length) add({ id: 'nuovi', k: 'Voglia di novità', n: A.nuovi.length, u: 'esercizi nuovi', t: 'Mai fatti' + mai, s: '', nomi: A.nuovi.slice(0, 4) });
  }

  /* ---------- a tavola ---------- */
  var pieni = G.filter(function (g) { return g.piena && g.kcal > 0; }), kcal = somma(pieni.map(function (g) { return g.kcal; })), pr = pieni.filter(function (g) { return g.prot > 0; }), gp = somma(pr.map(function (g) { return g.prot; }));
  var piatti = {}; G.forEach(function (g) { (g.pasti || []).forEach(function (n) { var k = n.trim().toLowerCase(); if (k) (piatti[k] = piatti[k] || { nome: n.trim(), v: 0 }).v++; }); });
  var pt = Object.keys(piatti).map(function (k) { return piatti[k]; }).filter(function (p) { return p.v >= 2; }).sort(function (a, b) { return b.v - a.v; }), ptc = pt.filter(function (p) { return p.nome.length <= 40; }), conMeta = pieni.filter(function (g) { return g.stato !== 'none'; }), ok = conMeta.filter(function (g) { return g.stato === 'ok'; }).length, curioT = [];
  if (pieni.length >= 3) {
    var perG = [[], [], [], [], [], [], []]; pieni.forEach(function (g) { perG[wd(g.d)].push(g.kcal); }); var gi = [0, 1, 2, 3, 4, 5, 6].filter(function (i) { return perG[i].length >= 2; }).sort(function (a, b) { return media(perG[b]) - media(perG[a]); }), mk = kcal / pieni.length, kgP = gp / 1000, limite = Math.max(0.5, Math.round(kgP * (s0 % 2 ? 0.72 : 1.32) * 2) / 2);
    var macro = pieni.filter(function (g) { return g.prot > 0 && g.carb > 0 && g.gras > 0; }), pm = [{ nome: 'Carboidrati', v: 4 * somma(macro.map(function (g) { return g.carb; })) }, { nome: 'Grassi', v: 9 * somma(macro.map(function (g) { return g.gras; })) }, { nome: 'Proteine', v: 4 * somma(macro.map(function (g) { return g.prot; })) }], totM = somma(pm.map(function (x) { return x.v; }));
    var ordK = pieni.slice().sort(function (a, b) { return b.kcal - a.kcal || (a.d < b.d ? -1 : 1); }), piuK = ordK[0], menoK = ordK[ordK.length - 1];
    pesca([
      pieni.length >= 5 ? cursore('cursore-kcal', 'Vai a occhio', 'In media, quante calorie al giorno?', Math.round(mk), 'kcal', 50, s0 + 1, 'Sono ' + f(mk) + '.') : null,
      ptc.length >= 3 && ptc[0].v > ptc[1].v ? scelta('quiz-piatto', 'Memoria', 'Quale piatto è tornato più spesso?', ptc[0].nome, [ptc[1].nome, ptc[2].nome], s0 + 8, { dopo: ptc[0].v + ' volte.' }) : null,
      gi.length >= 5 && media(perG[gi[0]]) >= 1.04 * media(perG[gi[2]]) ? scelta('quiz-settimana', 'Indovina', 'In quale giorno della settimana mangi di più?', capo(GIORNI[gi[0]]), [capo(GIORNI[gi[2]]), capo(GIORNI[gi[gi.length - 1]])], s0 + 9, { era: 'Era ' + (gi[0] === 6 ? 'la ' : 'il ') + GIORNI[gi[0]] + '.', dopo: 'In media ' + f(media(perG[gi[0]])) + ' kcal.' }) : null,
      pr.length >= 5 && gp >= 800 && Math.abs(limite - kgP) >= 0.1 ? veroFalso('vero-proteine', 'Hai mangiato più di ' + (limite === 1 ? 'un chilo' : f(limite, 1) + ' kg') + ' di proteine.', kgP > limite, 'In tutto ' + f(kgP, 1) + ' kg.') : null
    ], 1, t).forEach(add);
    var cibo = uno([['pizze margherita', 850, '🍕'], ['piatti di spaghetti al pomodoro', 450, '🍝'], ['cornetti', 250, '🥐'], ['coni gelato', 300, '🍦']], t), pro = uno([['uova', 6.3, '🥚'], ['petti di pollo', 35, '🍗'], ['scatolette di tonno', 14, '🐟']], t), cp = gp / pro[1], corrente = uno([[100, '💡', 'giorni di luce', 'di una lampadina a LED, sempre accesa.', 0.24], [0, '🚗', 'km in auto elettrica', 'Più lontano di quanto sembri.', 0.17], [0, '🔋', 'ricariche del telefono', 'Da zero al cento per cento.', 0.015]], t), nc = kcal * KWH / corrente[4];
    add({ id: 'tavola', k: 'E a tavola?', n: Math.round(kcal), u: 'kcal mangiate', t: 'Come ' + f(kcal / cibo[1]) + ' ' + cibo[0] + '.', s: 'In media ' + f(mk) + ' al giorno.', emoji: cibo[2] });
    curioT = pesca([
      pr.length >= 3 ? { id: 'proteine', k: 'E lì dentro c’erano', n: gp >= 1000 ? Math.round(gp / 100) / 10 : Math.round(gp), dec: gp >= 1000 ? 1 : 0, u: gp >= 1000 ? 'kg di proteine' : 'g di proteine', t: 'Come ' + f(cp > 300 ? Math.round(cp / 10) * 10 : cp) + ' ' + pro[0] + '.', s: 'In media ' + f(gp / pr.length) + ' g al giorno.', emoji: pro[2] } : null,
      pt.length ? { id: 'piatti', k: pt.length === 1 ? 'Il piatto ' + P.del : 'I piatti che tornano sempre', lista: pt.slice(0, 4).map(function (p) { return { nome: p.nome, v: p.v, x: p.v + ' volte' }; }) } : null,
      macro.length >= 5 ? { id: 'macro', k: 'Da dove arriva l’energia', t: 'Su 100 calorie, ' + cento(pm, totM).slice().sort(function (a, b) { return b.q - a.q; }).slice(0, 1).map(function (x) { return x.q + ' vengono ' + (x.nome === 'Proteine' ? 'dalle ' : 'dai ') + x.nome.toLowerCase(); })[0] + '.', parti: cento(pm, totM) } : null,
      nc >= 10 ? { id: 'corrente', k: 'E se fosse corrente?', n: Math.round(nc), u: corrente[2], t: corrente[3], s: 'Con la stessa energia che hai mangiato.', emoji: corrente[1] } : null,
      mese && pieni.length >= 7 && piuK.kcal > menoK.kcal * 1.1 ? { id: 'estremi', k: 'Il giorno più abbondante', n: Math.round(piuK.kcal), u: 'kcal', t: capo(gsett(piuK.d)) + '.', s: 'Il più leggero: ' + f(menoK.kcal) + ' kcal, ' + gsett(menoK.d) + '.', barre: G.map(function (g) { return { v: g.piena && g.kcal > 0 ? g.kcal : 0, on: g.d === piuK.d, e: +g.d.slice(8) }; }) } : null
    ], 2, t);
    add(curioT[0]);
  }
  if (conMeta.length >= 5 && ok >= 2 && ok / conMeta.length >= 0.3) {
    var sett = {}; conMeta.forEach(function (g) { var k = piu(g.d, -wd(g.d)); sett[k] = (sett[k] || 0) + (g.stato === 'ok' ? 1 : 0); }); var bw = Object.keys(sett).sort(function (a, b) { return sett[b] - sett[a] || (a < b ? 1 : -1); })[0];
    add({ id: 'centro', k: 'Quante volte hai fatto centro?', n: ok, su: conMeta.length, u: 'giorni su ' + conMeta.length, t: 'nel tuo obiettivo di calorie.', s: sett[bw] >= 3 ? 'La settimana migliore: quella ' + con('del', bw) + gm(bw) + ', ' + sett[bw] + ' giorni.' : '' });
  }
  add(curioT[1]);

  /* ---------- il capitolo del deficit: gli sgarri, «a questo punto quanto deficit credi di aver accumulato?», la risposta ----------
     Sgarro = giornata completa finita almeno 400 kcal, e almeno un quarto, sopra l'obiettivo. Quanto è costato: il deficit che quel giorno
     si è perso, diviso per quello che il piano prevede in un giorno (meta e piano li dà la regia, dal bilancio di ogni giorno) */
  var seguiti = verso < 0 ? G.filter(function (g) { return g.bil != null && g.meta > 0 && g.piano != null && g.d < oggi; }) : [], SG = seguiti.filter(function (g) { return g.kcal - g.meta >= Math.max(400, g.meta * 0.25); }), ritmoD = media(seguiti.map(function (g) { return g.piano; }));
  if (SG.length || seguiti.length >= 10) {
    var solo = SG.length === 1, costo = ritmoD >= 100 ? somma(SG.map(function (g) { return g.bil + g.piano; })) / ritmoD : 0, quanto = costo > 0.2 ? tempo(costo) : '', grandi = SG.slice().sort(function (a, b) { return b.kcal - b.meta - a.kcal + a.meta || (a.d < b.d ? -1 : 1); }).slice(0, SG.length > 6 ? 5 : 6).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    add({ id: 'sgarri', k: capo(P.nel) + ' hai sgarrato', n: SG.length, u: solo ? 'volta' : 'volte', t: quanto ? (solo ? 'Ti è costato ' : 'Ti sono costati ') + quanto + ' di deficit in più.' : SG.length ? '' : 'Nemmeno uno sgarro in ' + seguiti.length + ' giorni completi.', costo: quanto ? [solo ? 'Ti è costato' : 'Ti sono costati', quanto, 'di deficit in più'] : null,
      s: SG.length ? 'Beh, spero almeno che ne sia valsa la pena e che te l' + (solo ? 'o sia goduto' : 'i sia goduti') + '!' : '', giorni: grandi.map(function (g, i) { return { g: +g.d.slice(8) + ' ' + MESI[+g.d.slice(5, 7) - 1].slice(0, 3), kcal: Math.round(g.kcal), e: FESTE[g.d.slice(5)] || GOLOSI[(s0 + i) % GOLOSI.length] }; }), altri: SG.length - grandi.length, emoji: SG.length ? '🍕' : '🎯', quanti: Math.max(1, Math.min(12, SG.length)) });
  }
  if (conto) {
    /* la risposta a volte è la più piccola, a volte quella in mezzo, a volte la più grande: non si indovina dal posto */
    var scatto = conto.n >= 20000 ? 1000 : conto.n >= 5000 ? 500 : conto.n >= 2000 ? 200 : 100, tondo = function (v) { return Math.max(scatto, Math.round(v / scatto) * scatto); }, giuste = tondo(conto.n), tre3 = [giuste].concat([[0.5, 1.6], [0.35, 0.65], [1.5, 2.2]][s0 % 3].map(function (q) { return tondo(conto.n * q); })).sort(function (a, b) { return a - b; });
    add({ id: 'quiz-deficit', quiz: true, k: 'A questo punto', t: 'Quanto ' + (net < 0 ? 'deficit' : 'surplus') + ' credi di aver accumulato?', scelte: tre3.map(function (v) { return f(v) + ' kcal'; }), giusta: tre3.indexOf(giuste), mazzo: tre3.map(function (v) { return Math.max(1, Math.round(v / tre3[2] * 9)); }), emoji: conto.emoji, invito: SG.length ? 'Sgarri compresi: tocca una carta.' : 'Tocca una carta.', era: 'Erano circa ' + f(giuste) + '\u00a0kcal.', dopo: SG.length ? 'E gli sgarri sono già contati.' : 'Adesso il numero preciso.' });
    add(conto);
  }

  /* ---------- la bilancia ---------- */
  if (I.pesoDa > 0 && I.pesoA > 0 && I.linea && I.linea.length >= 5) {
    var dp = I.pesoA - I.pesoDa, fermo = Math.abs(dp) < 0.25, pes = (I.pesate || []).slice().sort(function (a, b) { return a.w - b.w || (a.d < b.d ? 1 : -1); }), est = pes.length >= 3 ? dp > 0 ? pes[pes.length - 1] : pes[0] : null;
    add({ id: 'peso', k: 'E la bilancia?', n: fermo ? Math.round(I.pesoA * 10) / 10 : Math.round(Math.abs(dp) * 10) / 10, dec: 1, pre: fermo ? '' : dp > 0 ? '+' : '−', u: 'kg di peso vero', t: fermo ? 'Stabile per tutto ' + (mese ? 'il mese' : tutto ? 'il percorso' : 'l’anno') + '.' : 'Da ' + f(I.pesoDa, 1) + ' a ' + f(I.pesoA, 1) + ' kg.', s: conto && dp < 0 && net < 0 && -dp > kgE * 1.6 + 0.8 && !I.prima && G.length <= 45 ? 'Di grasso circa ' + conto.pari[0] + ': all’inizio se ne va anche tanta acqua.' : !est ? 'Senza gli sbalzi dell’acqua.' : fermo ? 'Le pesate: sempre fra ' + f(pes[0].w, 1) + ' e ' + f(pes[pes.length - 1].w, 1) + ' kg.' : 'La pesata più ' + (dp > 0 ? 'alta' : 'bassa') + ': ' + f(est.w, 1) + ' kg, ' + gsett(est.d) + '.', linea: I.linea, bene: fermo || !verso || dp * verso > 0 });
  }

  /* ---------- un po' di tutto: sonno, una nota, la settimana più bella, le carte da girare ---------- */
  var notti = G.filter(function (g) { return g.sonno > 0; }), ore = somma(notti.map(function (g) { return g.sonno; })), note = G.filter(function (g) { return g.nota && g.nota.trim().length >= 6; }).sort(function (a, b) { return Math.min(90, b.nota.length) - Math.min(90, a.nota.length) || (a.d < b.d ? 1 : -1); })[0], testo = note ? note.nota.trim().replace(/\s+/g, ' ') : '';
  var W = {}; G.forEach(function (g) { if (g.d >= oggi) return; var k = piu(g.d, -wd(g.d)), x = W[k] || (W[k] = { d: k, n: 0, passi: 0, ok: 0, pieni: 0, sed: 0 }); x.n++; x.passi += g.passi || 0; x.ok += g.stato === 'ok' ? 1 : 0; x.pieni += g.piena ? 1 : 0; x.sed += (A.giorni[g.d] || []).length; });
  var sett7 = Object.keys(W).map(function (k) { return W[k]; }).filter(function (x) { return x.n >= 6; }), voto = function (x) { return (N.passiG ? x.passi / 7 / N.passiG : 0) + 0.35 * x.sed + 0.16 * x.ok + 0.08 * x.pieni; }, bella = sett7.sort(function (a, b) { return voto(b) - voto(a) || (a.d < b.d ? 1 : -1); })[0], mb7 = bella ? [bella.sed ? ['💪', bella.sed + (bella.sed === 1 ? ' allenamento' : ' allenamenti')] : null, bella.passi ? ['👟', f(bella.passi) + ' passi'] : null, bella.ok >= 2 ? ['🎯', bella.ok + ' giorni nel tuo obiettivo'] : bella.pieni >= 3 ? ['📒', bella.pieni + ' giorni completi'] : null].filter(Boolean) : [], domB = bella ? piu(bella.d, 6) : '';
  var gia = {}; S.forEach(function (x) { gia[x.id] = 1; }); var piuN = notti.slice().sort(function (a, b) { return b.sonno - a.sonno; })[0], piuPr = pr.slice().sort(function (a, b) { return b.prot - a.prot; })[0];
  var fatti = [A.lunga && !gia.lunga ? ['⏱️', durata(A.lunga.min), 'l’allenamento più lungo'] : null, bestP && !gia['passi-giorni'] && !gia['quiz-giorno'] ? ['👟', f(bestP.passi), 'passi nel giorno migliore'] : null, piuN && notti.length >= 5 ? ['🌙', durata(piuN.sonno * 60), 'la notte più lunga'] : null, piuPr && pr.length >= 5 ? ['🥚', f(piuPr.prot) + ' g', 'di proteine nel giorno record'] : null, A.rip >= 100 && !gia.ripetizioni ? ['🔁', f(A.rip), 'ripetizioni in tutto'] : null, A.serie >= 20 ? ['🏋️', f(A.serie), 'serie, una dopo l’altra'] : null, fila >= 5 ? ['🔥', fila + ' giorni', 'di fila nel diario'] : null];
  pesca([
    notti.length >= 5 ? { id: 'sonno', k: 'Nel frattempo, a letto', n: Math.round(ore), u: 'ore di sonno', t: ore >= 48 ? 'Come ' + f(ore / 24) + ' giorni interi a dormire.' : 'Una notte dopo l’altra.', s: 'In media ' + durata(ore / notti.length * 60) + ' a notte.', notti: notti.length } : null,
    fatti.filter(Boolean).length >= 3 ? { id: 'carte', quiz: true, gioco: 'carte', k: 'Scegli una carta', t: 'Ognuna nasconde qualcosa di tuo.', carte: pesca(fatti, 3, t) } : null,
    note ? { id: 'ricordo', k: 'Ti ricordi?', t: testo.length > 120 ? testo.slice(0, 117).replace(/\s\S*$/, '') + '…' : testo, s: capo(gsett(note.d)) } : null,
    sett7.length >= 2 && mb7.length >= 2 ? { id: 'settimana', k: 'La settimana più piena', t: tratta(bella.d, domB), motivi: mb7, emoji: '🏆' } : null
  ], 2, t).forEach(add);
  var oro = null; G.forEach(function (g) {
    var x = [], v = 0, sd = A.giorni[g.d]; if (g.d === oggi && !g.piena) return;
    if (sd) { x.push(['💪', sd.map(function (s) { return s.titolo; }).join(' e ') + (sd[0].min > 0 ? ', ' + durata(sd[0].min) : '')]); v += 3; }
    var rc = A.record.filter(function (r) { return r.d === g.d; }); if (rc.length) { x.push(['🏆', 'Record: ' + rc[0].nome]); v += 3; }
    if (g.passi > 0 && N.passiG && g.passi >= N.passiG * 1.15) { x.push(['👟', f(g.passi) + ' passi']); v += 2; }
    if (g.piena && g.stato === 'ok') { x.push(['🎯', 'Calorie nel tuo obiettivo']); v += 2; } else if (g.piena) { x.push(['📒', 'Diario completo']); v += 1; }
    if (x.length >= 2 && (!oro || v >= oro.v)) oro = { d: g.d, v: v, motivi: x };
  });
  /* un mese sì e uno no il giorno d'oro va grattato con il dito */
  if (oro) add({ id: 'oro', k: 'Il tuo giorno d’oro', t: capo(gsett(oro.d)), motivi: oro.motivi.slice(0, 4), gratta: t % 2 === 1 });

  /* ---------- rispetto a prima: quello che è cresciuto viene per primo. Per tutto il percorso: le prime settimane e le ultime ---------- */
  var righe = [], conf = function (nome, a, b, dec, un, minimo, dire) { if (a == null || b == null || !(b > 0) || Math.abs(a - b) < minimo) return; var di = dire || function (v) { return f(v, dec) + un; }; righe.push({ nome: nome, ora: tutto ? 'Prima ' + di(b) + ', adesso ' + di(a) : P.nel + ': ' + di(a), diff: segno(a - b, dec) + un, su: a > b, q: a / b - 1 }); }, tratto = function (l) { return numeri(l, I.sedute, l[0].d, l[l.length - 1].d, oggi); };
  if (tutto && G.length >= 21) { var qn = G.length >= 56 ? 28 : G.length >= 28 ? 14 : 7; N.ult = tratto(G.slice(-qn)); V = tratto(G.slice(0, qn)); }
  var X = N.ult || N;
  if (V) {
    if (V.passi.length >= (tutto ? 4 : 7) && X.passi.length >= (tutto ? 4 : 5)) conf('Passi al giorno', X.passiG, V.passiG, 0, '', 100);
    if (V.P.n && X.P.n) { conf('Allenamenti a settimana', X.sedSett, V.sedSett, 1, '', 0.1); conf('Palestra a settimana', X.minSett, V.minSett, 0, '\u00a0min', 5); }
    if (V.pieni >= 5 && X.pieni >= 5) { conf('Giorni completi a settimana', X.pieniQ * 7, V.pieniQ * 7, 1, '', 0.2); conf('Proteine al giorno', X.protG, V.protG, 0, '\u00a0g', 3); }
    if (X.sonno && V.sonno) conf('Sonno a notte', X.sonno * 60, V.sonno * 60, 0, '\u00a0min', 10, function (v) { return durata(v).replace(/ /g, '\u00a0'); });
    righe.sort(function (a, b) { return b.q - a.q; });
    if (righe.length >= 2) add({ id: tutto ? 'allora' : 'confronto', k: tutto ? 'Le prime settimane e le ultime' : 'Rispetto ' + (mese ? 'a ' + P.prima : 'al ' + P.prima), t: tutto ? 'Allora e adesso.' : righe[0].su ? 'Guarda che strada.' : 'I numeri, uno accanto all’altro.', righe: righe.slice(0, 5) });
  }
  if (!mese) {
    var Q = {}; G.forEach(function (g) { var k = chiave(g.d), x = Q[k] || (Q[k] = { k: k, p: [], s: 0, q: 0 }); if (g.passi > 0 && g.d < oggi) x.p.push(g.passi); x.s += (A.giorni[g.d] || []).length; x.q += g.qualcosa ? 1 : 0; });
    var qm = Object.keys(Q).sort().map(function (k) { return Q[k]; }).filter(function (x) { return x.q >= 3; }).slice(-5); if (qm.length >= 2) add({ id: 'mesi', k: 'Mese per mese', mesi: qm.map(function (x) { return { k: x.k, nome: capo(MESI[+x.k.slice(5) - 1]), x: [x.p.length >= 3 ? f(media(x.p)) + ' passi al giorno' : '', x.s ? x.s + (x.s === 1 ? ' allenamento' : ' allenamenti') : ''].filter(Boolean).join(' · ') || x.q + ' giorni nel diario' }; }) });
  }

  if (N.segnati >= 3) { var C = carattere(N, ok, conMeta.length, righe.filter(function (r) { return r.su; }).length, P.tipo); add({ id: 'tipo', k: 'E quindi, che tipo sei?', nome: C.nome, art: C.art, emoji: C.emoji, s: C.perche, poi: C.poi, q: C.q }); }
  /* la strada è quella di oggi: in un mese di tanto tempo fa non c'entra */
  if (O && I.a >= piu(oggi, -7) && O.meta > 0 && O.inizio > 0 && O.ora > 0 && Math.abs(O.meta - O.inizio) >= 0.5 && verso) {
    var fr = Math.max(0, Math.min(1, (O.ora - O.inizio) / (O.meta - O.inizio))), manca = Math.abs(O.meta - O.ora), fatto = fr >= 1;
    if (fatto || fr >= 0.02) add({ id: 'strada', n: Math.round(fr * 100), u: '%', k: 'La tua strada', t: fatto ? 'Obiettivo raggiunto.' : 'della strada è già dietro di te.', s: fatto ? 'Questa te la sei guadagnata.' : 'Mancano ' + f(manca, 1) + ' kg' + (O.arrivo && O.arrivo > oggi ? ': arrivo previsto ' + con('il', O.arrivo) + conAnno(O.arrivo) + '.' : '.'), fr: fr });
  }

  /* la missione: dal 22 in poi, o a mese finito, è per il mese dopo; prima è per questo, con i numeri di quello passato */
  if (mese && I.a >= piu(oggi, -10)) {
    var subito = I.a >= oggi && +oggi.slice(8) < 22, base = subito ? V : N, perM = subito ? chiave(I.da) : chiave(piu(I.a, 1)), nomeM = MESI[+perM.slice(5) - 1], diM = subito ? P.prima : P.nome, presa = (I.missioni || {})[perM];
    var prop = base ? pesca(Object.keys(MISSIONI).map(function (k) { var x = MISSIONI[k], v = x.nuova(base), o = x.ora(base); return v && o != null && v > o ? { t: k, v: v, e: x.e, testo: x.di(v), da: capo(diM) + ': ' + (x.ore ? durata(o * 60) : f(o)) + '.' } : null; }), 3, t) : [];
    if (presa && MISSIONI[presa.t]) prop = [{ t: presa.t, v: presa.v, e: MISSIONI[presa.t].e, testo: MISSIONI[presa.t].di(presa.v), da: '' }].concat(prop.filter(function (x) { return x.t !== presa.t; })).slice(0, 3);
    if (prop.length) add({ id: 'missione', quiz: true, gioco: 'missione', k: 'La tua missione per ' + nomeM, per: perM, mese: nomeM, presa: !!(presa && MISSIONI[presa.t]), proposte: prop });
  }

  var resto = Math.max(0, Math.round((Date.parse(I.a + 'T00:00:00Z') - Date.parse(oggi + 'T00:00:00Z')) / 864e5)), tp = S.filter(function (x) { return x.id === 'tipo'; })[0], R = [];
  if (tot >= 5000 && N.passi.length >= 3) R.push(['Passi', f(tot)]); if (A.n) R.push(['Allenamenti', f(A.n)]); if (A.volume >= 500) R.push(['Kg sollevati', f(Math.round(A.volume))]); if (N.pieni) R.push(['Giorni completi', N.pieni + ' su ' + N.chiusi]); if (conto) R.push([net < 0 ? 'Deficit' : 'Surplus', f(conto.n) + ' kcal']); if (SG.length || seguiti.length >= 10) R.push(['Sgarri', f(SG.length)]); if (A.record.length) R.push(['Record', f(A.record.length)]); if (A.mus.length) R.push(['Muscolo', (I.muscoli[A.mus[0]] || A.mus[0]).split(' e ')[0]]); if (R.length < 8 && ok) R.push(['Nell’obiettivo', ok + ' giorni']); if (R.length < 8 && N.passiG) R.push(['Passi al giorno', f(N.passiG)]); if (R.length > 4 && R.length < 8 && R.length % 2) R.pop();
  add({ id: 'finale', k: P.titolo, t: !N.segnati ? 'Qui c’è ancora tutto da scrivere.' : tutto ? 'E la strada continua.' : parziale ? (mese ? capo(P.nome) : 'Il ' + P.nome) + ' non è finito.' : (primoNome ? 'Grazie, ' + primoNome + '.' : 'E questo è tutto.'), s: !N.segnati ? 'Segna il primo giorno, poi torna: questa storia parla di te.' : tutto ? 'Torna quando vuoi: ogni giorno questa storia si allunga.' : parziale ? (resto === 0 ? 'È l’ultimo giorno: ' : resto === 1 ? 'Manca un giorno: ' : 'Mancano ' + resto + ' giorni: ') + 'torna a vedere come va a finire.' : 'Il prossimo capitolo si chiama ' + P.poi + '.', dati: R.slice(0, 8), tipo: tp ? { nome: tp.nome, emoji: tp.emoji } : null, primo: A.top && A.top[0] ? A.top[0].nome : null });
  return { P: P, scene: S, N: N };
}
/* «Erano i pettorali.», «Erano gli addominali.», «Era il trapezio.» */
function eranoI(m) { m = m.toLowerCase(); return m === 'trapezio' ? 'Era il trapezio.' : 'Erano ' + (/^spalle/.test(m) ? 'le ' : /^[aeiou]/.test(m) ? 'gli ' : 'i ') + m + '.'; }
function dentroConMin(sedute, da, a) { return sedute.filter(function (s) { return s.d >= da && s.d <= a && s.min > 0 && s.min <= 600; }).length; }
/* quote su cento che fanno davvero cento: il resto va a chi ha perso di più nell'arrotondamento */
function cento(parti, tot) { var o = parti.map(function (x) { var e = 100 * x.v / tot; return { nome: x.nome, q: Math.floor(e), r: e - Math.floor(e) }; }), manca = 100 - somma(o.map(function (x) { return x.q; })); o.slice().sort(function (a, b) { return b.r - a.r; }).slice(0, manca).forEach(function (x) { x.q++; }); return o.map(function (x) { return { nome: x.nome, q: x.q }; }); }
/* per l'anno: una barra per mese, con la media dei suoi giorni */
function perMese(G, val) { var M = {}; G.forEach(function (g) { var v = val(g), k = g.d.slice(0, 7); (M[k] = M[k] || []); if (v != null) M[k].push(v); }); var o = Object.keys(M).sort().map(function (k) { return { v: Math.round(media(M[k]) || 0), e: MESI[+k.slice(5) - 1].slice(0, 1).toUpperCase(), nome: MESI[+k.slice(5) - 1], on: false }; }), b = o.reduce(function (x, y) { return y.v > x.v ? y : x; }, o[0]); if (b) b.on = true; return o; }
/* chi condivide parla di sé: le stesse frasi passano dal «tu» all'«io» */
var IO = { hai: 'ho', inizi: 'inizio', alleni: 'alleno', mangi: 'mangio', tuo: 'mio', tua: 'mia', tuoi: 'miei', tue: 'mie', te: 'me', ti: 'mi', cammini: 'cammino', decidi: 'decido', vai: 'vado', rallenti: 'rallento', riparti: 'riparto', arrivi: 'arrivo' };
function mio(t) { return String(t || '').replace(/te la sei guadagnata/g, 'me la sono guadagnata').replace(/Beh, spero almeno che ne sia valsa la pena e che te l([io]) sia godut([io])!/, 'Ne è valsa la pena, e me l$1 sono godut$2!').replace(/[a-zàèéìòù]+/gi, function (p) { var v = IO[p.toLowerCase()]; return !v ? p : p.charAt(0) === p.charAt(0).toUpperCase() ? capo(v) : v; }); }
return { scrivi: scrivi, strada: strada, paragonePeso: paragonePeso, mio: mio, missioni: MISSIONI, attrezzi: { tempo: tempo, con: con, tratta: tratta, scelta: scelta, turno: turno, seme: seme, f: f, segno: segno, somma: somma, media: media, wd: wd, piu: piu, gm: gm, gsett: gsett, durata: durata, capo: capo, forza1: forza1, serieT: serieT, palestra: palestra, numeri: numeri, MESI: MESI } };
});
