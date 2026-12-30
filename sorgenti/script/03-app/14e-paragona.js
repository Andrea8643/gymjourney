/* ===================== Paragona: due mesi faccia a faccia =====================
   Prende per due mesi gli stessi dati del racconto, interi oppure negli stessi giorni (dal 1 al 7 contro dal 1 al 7), e scrive una
   sfida a scene: ogni scena è una voce con le sue due torri, e alcune si indovinano prima di vederle. Alla fine, il punteggio.
   Vince chi ha il numero più alto; per il peso, chi si è avvicinato di più all'obiettivo; le calorie non danno punti.
   Come in 14d-racconto.js: solo dati veri, frasi corte, nessun giudizio, nessuna grafica. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./14d-racconto.js')); else root.GJParagona = factory(root.GJRacconto); })(typeof window !== 'undefined' ? window : this, function (R) {
'use strict';
var T = R.attrezzi, f = T.f, capo = T.capo, durata = T.durata, media = T.media, somma = T.somma;

/* o = { nomi: due nomi di mese, giorni: quanti se si confrontano gli stessi giorni, 0 se sono mesi interi } */
function scrivi(A, B, o) {
  var X = [A, B].map(function (I) { return T.numeri(I.giorni, I.sedute, I.da, I.giorni.length ? I.giorni[I.giorni.length - 1].d : I.da, I.oggi); }), a = X[0], b = X[1], nomi = o.nomi, Nomi = nomi.map(capo), t = T.turno(A) + T.turno(B);
  /* durate quasi uguali: si contano i totali. Un mese appena iniziato contro uno intero: si va a settimana */
  var pari = Math.abs(A.giorni.length - B.giorni.length) <= 3 && A.giorni.length >= Math.min(3, B.giorni.length), sett = function (N, v) { return pari ? v : v / Math.max(1, N.giorni / 7); }, V = [], quando = pari ? '' : ' a settimana';
  function voce(id, breve, k, domanda, emoji, va, vb, minimo, dire, scarto, x) {
    if (va == null || vb == null || !isFinite(va) || !isFinite(vb) || va === 0 && vb === 0) return; x = x || {}; var d = va - vb, uguale = Math.abs(d) < minimo, chi = uguale ? 'pari' : d * (x.verso || 1) > 0 ? 'a' : 'b';
    V.push({ id: 'vs-' + id, breve: breve, k: k, domanda: domanda, emoji: emoji, nomi: Nomi, v: [Math.abs(va), Math.abs(vb)], testi: [dire(va), dire(vb)], vince: x.neutra ? null : chi, sta: chi, t: uguale ? va === vb ? 'Uguali uguali.' : 'Praticamente pari.' : Nomi[chi === 'a' ? 0 : 1] + ': ' + scarto(Math.abs(d)) + '.', s: x.s || '' });
  }
  if (a.passi.length >= 3 && b.passi.length >= 3) voce('passi', 'Passi al giorno', 'Passi al giorno', 'Quando hai camminato di più?', '👟', a.passiG, b.passiG, 75, function (v) { return f(v); }, function (d) { return f(d) + ' passi in più al giorno'; });
  if (a.P.n || b.P.n) {
    voce('palestra', 'Allenamenti', 'Allenamenti' + quando, 'Quando hai fatto più allenamenti?', '💪', sett(a, a.P.n), sett(b, b.P.n), pari ? 1 : 0.15, function (v) { return f(v, pari ? 0 : 1); }, function (d) { return f(d, pari ? 0 : 1) + (pari && d === 1 ? ' allenamento' : ' allenamenti') + ' in più' + quando; });
    if (a.P.volume >= 300 && b.P.volume >= 300) voce('volume', 'Kg sollevati', 'Chili sollevati' + quando, 'Quando hai sollevato di più?', '🏋️', sett(a, a.P.volume), sett(b, b.P.volume), 50, function (v) { return f(v); }, function (d) { return f(d) + ' kg in più' + quando; }, { s: pari && R.paragonePeso(Math.abs(a.P.volume - b.P.volume)) ? R.paragonePeso(Math.abs(a.P.volume - b.P.volume)).frase : '' });
    if (a.P.min >= 30 && b.P.min >= 30) voce('tempo', 'Tempo in palestra', 'Tempo in palestra' + quando, 'Quando ci hai passato più tempo?', '⏱️', sett(a, a.P.min), sett(b, b.P.min), 5, function (v) { return durata(v); }, function (d) { return durata(d) + ' in più' + quando; });
  }
  if (a.pieni >= 2 && b.pieni >= 2) {
    var su = function (N, n) { return pari ? n : 7 * n / Math.max(1, N.chiusi); }, okA = A.giorni.filter(function (g) { return g.piena && g.stato === 'ok'; }).length, okB = B.giorni.filter(function (g) { return g.piena && g.stato === 'ok'; }).length, kA = A.giorni.filter(function (g) { return g.piena && g.kcal > 0; }), kB = B.giorni.filter(function (g) { return g.piena && g.kcal > 0; }), val = function (l) { return media(l.map(function (g) { return g.kcal; })); };
    voce('diario', 'Giorni completi', 'Giorni completi' + quando, 'Quando hai segnato di più?', '📒', su(a, a.pieni), su(b, b.pieni), pari ? 1 : 0.2, function (v) { return f(v, pari ? 0 : 1); }, function (d) { return f(d, pari ? 0 : 1) + (pari && d === 1 ? ' giorno completo' : ' giorni completi') + ' in più' + quando; });
    if (okA || okB) voce('centro', 'Nel tuo obiettivo', 'Giorni nel tuo obiettivo' + quando, 'Quando hai fatto più spesso centro?', '🎯', su(a, okA), su(b, okB), pari ? 1 : 0.2, function (v) { return f(v, pari ? 0 : 1); }, function (d) { return f(d, pari ? 0 : 1) + (pari && d === 1 ? ' giorno' : ' giorni') + ' in più' + quando; });
    voce('kcal', 'Calorie al giorno', 'Calorie al giorno', 'Quando hai mangiato di più?', '🍽️', val(kA), val(kB), 25, function (v) { return f(v); }, function (d) { return f(d) + ' kcal in più al giorno'; }, { neutra: true });
    voce('proteine', 'Proteine', 'Proteine al giorno', 'Quando hai mangiato più proteine?', '🥚', a.protG, b.protG, 2, function (v) { return f(v) + ' g'; }, function (d) { return f(d) + ' g in più al giorno'; });
  }
  if (a.sonno && b.sonno) voce('sonno', 'Sonno a notte', 'Sonno a notte', 'Quando hai dormito di più?', '🌙', a.sonno * 60, b.sonno * 60, 5, function (v) { return durata(v); }, function (d) { return durata(d) + ' in più a notte'; });
  /* il peso vero: quanto si è mosso, mai quanto è. Con un obiettivo vince chi ci è andato incontro di più */
  var dp = [A, B].map(function (I) { return I.linea && I.linea.length >= 4 && I.pesoDa > 0 && I.pesoA > 0 ? I.pesoA - I.pesoDa : null; }), verso = A.obiettivo ? A.obiettivo.verso : 0, segno = function (v) { return T.segno(v, 1) + ' kg'; };
  if (dp[0] != null && dp[1] != null && (Math.abs(dp[0]) >= 0.1 || Math.abs(dp[1]) >= 0.1)) voce('peso', 'Peso vero', 'Il tuo peso vero' + quando, 'Quando la bilancia si è mossa di più?', '⚖️', sett(a, dp[0]), sett(b, dp[1]), pari ? 0.1 : 0.05, segno, function (d) { return f(d, 1) + ' kg di differenza' + quando; }, verso ? { verso: verso } : { neutra: true });

  var S = [], N = V.filter(function (x) { return x.vince; }).length; S.push({ id: 'vs-copertina', nomi: Nomi, k: 'Faccia a faccia', t: Nomi[0] + ' contro ' + nomi[1], s: o.giorni ? 'Stessi giorni: ' + T.tratta(A.da, A.giorni[A.giorni.length - 1].d).toLowerCase().replace(/ [a-z]+$/, '') + '.' : pari ? 'Mese contro mese.' : 'In media, a settimana.' });
  /* ogni tre voci, una si indovina toccando la torre giusta (mai una finita pari) */
  V.forEach(function (x, i) {
    var gioco = x.vince && x.vince !== 'pari' && (i === 0 || (i + t) % 3 === 0); S.push(Object.assign({}, x, gioco ? { quiz: true, gioco: 'torri' } : {}));
    if (x.id === 'vs-passi') S.push(corsa(A, B, Nomi, nomi)); if (x.id === 'vs-volume' || x.id === 'vs-palestra' && !V.some(function (y) { return y.id === 'vs-volume'; })) { S.push(forza(a.P, b.P, A, B, Nomi, nomi)); S.push(muscoli(a.P, b.P, A.muscoli, Nomi, nomi)); }
  });
  var pa = V.filter(function (x) { return x.vince === 'a'; }).length, pb = V.filter(function (x) { return x.vince === 'b'; }).length;
  S.push({ id: 'vs-finale', nomi: Nomi, k: Nomi[0] + ' e ' + nomi[1], punti: [pa, pb], t: !N ? 'Servono ancora un po’ di dati.' : pa === pb ? 'Pareggio.' : 'Vince ' + nomi[pa > pb ? 0 : 1] + '.', s: !N ? 'Segna passi, pasti e allenamenti: poi torna qui.' : o.giorni ? 'Il mese è ancora aperto: torna a vedere come va a finire.' : '', righe: corte(V).map(function (x) { return { nome: x.breve, a: x.testi[0], b: x.testi[1], vince: x.vince }; }) });
  return { P: { tipo: 'paragone', nome: nomi[0] + ' e ' + nomi[1], titolo: Nomi[0] + ' contro ' + nomi[1], da: A.da, a: A.a }, scene: S.filter(Boolean), N: X };
}

/* nel riepilogo ci stanno otto righe: se sono di più, cade prima quello che è finito pari */
function corte(V) { V = V.slice(); for (var i = V.length - 1; i >= 0 && V.length > 8; i--) if (V[i].vince === 'pari') V.splice(i, 1); return V.slice(0, 8); }
/* i passi sommati giorno per giorno: due linee, e il giorno dell'ultimo sorpasso */
function corsa(A, B, Nomi, nomi) {
  var L = [A, B].map(function (I) { var s = 0, o = []; I.giorni.forEach(function (g) { if (g.d >= I.oggi) return; s += g.passi || 0; o.push(s); }); return o; }), n = Math.min(L[0].length, L[1].length); if (n < 5 || !L[0][n - 1] || !L[1][n - 1]) return null;
  var d = L[0][n - 1] - L[1][n - 1], chi = d > 0 ? 0 : 1, sorpasso = 0; for (var i = 1; i < n; i++) if ((L[0][i] - L[1][i]) * d > 0 && (L[0][i - 1] - L[1][i - 1]) * d <= 0) sorpasso = i + 1;
  return { id: 'vs-corsa', k: 'La corsa dei passi', nomi: Nomi, linee: L, t: Math.abs(d) < 500 ? 'Al giorno ' + n + ' sono testa a testa.' : 'Al giorno ' + n + ' è avanti ' + nomi[chi] + ', di ' + f(Math.abs(d)) + ' passi.', s: sorpasso > 1 && Math.abs(d) >= 500 ? 'Il sorpasso: il giorno ' + sorpasso + '.' : '' };
}
/* il meglio di ogni esercizio fatto in tutti e due i mesi */
function forza(a, b, A, B, Nomi, nomi) {
  var top = function (I) { var o = {}, fine = I.giorni.length ? I.giorni[I.giorni.length - 1].d : I.da; I.sedute.forEach(function (s) { if (s.d < I.da || s.d > fine) return; s.esercizi.forEach(function (e) { if (e.cardio || e.assistito) return; e.serie.forEach(function (x) { var v = T.forza1(x.kg, x.rip); if (v > 0 && (!o[e.nome] || v > o[e.nome].v)) o[e.nome] = { v: v, s: x }; }); }); }); return o; }, x = top(A), y = top(B);
  var r = Object.keys(x).filter(function (n) { return y[n] && (x[n].s.kg > 0) === (y[n].s.kg > 0); }).map(function (n) { return { nome: n, a: T.serieT(x[n].s), b: T.serieT(y[n].s), q: x[n].v / y[n].v - 1 }; }); if (r.length < 2) return null;
  var su = r.filter(function (e) { return e.q > 0.004; }).length, giu = r.filter(function (e) { return e.q < -0.004; }).length; r.sort(function (m, n) { return Math.abs(n.q) - Math.abs(m.q); });
  return { id: 'vs-forza', k: 'Gli stessi esercizi, il tuo meglio', nomi: Nomi, t: su === giu ? 'Forza uguale, o quasi.' : su > giu ? 'Più forte ' + nel(nomi[0]) + ' in ' + su + ' su ' + r.length + '.' : 'Più forte ' + nel(nomi[1]) + ' in ' + giu + ' su ' + r.length + '.', s: '', prove: r.slice(0, 4).map(function (e) { return { nome: e.nome, a: e.a, b: e.b, vince: e.q > 0.004 ? 'a' : e.q < -0.004 ? 'b' : null }; }) };
}
function nel(m) { return (/^a/i.test(m) ? 'ad ' : 'a ') + m; }
function muscoli(a, b, M, Nomi, nomi) {
  if (!a.mus.length || !b.mus.length) return null; var x = M[a.mus[0]] || a.mus[0], y = M[b.mus[0]] || b.mus[0];
  return { id: 'vs-muscoli', k: 'Il muscolo più allenato', nomi: Nomi, muscoli: [x, y], chiavi: [a.mus[0], b.mus[0]], carichi: [a.muscoli, b.muscoli], t: x === y ? 'Lo stesso tutte e due le volte.' : 'Due mesi, due facce.', s: '' };
}
return { scrivi: scrivi };
});
