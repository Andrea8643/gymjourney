/* ===================== prossimo carico =====================
   Doppia progressione: quando con un carico arrivi alle ripetizioni a cui di solito sali, la volta dopo si alza il carico; altrimenti
   stesso carico e una ripetizione in più. Ripetizioni di arrivo e scatti di peso si ricavano dallo storico dell'esercizio.
   È un suggerimento: non salva e non cambia niente. */
function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[a.length >> 1] : null; }
function kgTxt(v) { return fmt(v, v % 1 ? (v * 10 % 1 ? 2 : 1) : 0) + ' kg'; }
function prossimoCarico(name, list, oggi) {
  var ass = isAssisted(name), S = [];
  list.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || '') < (b.start || '') ? -1 : 1; }).forEach(function (w) {
    (w.exercises || []).forEach(function (ex) {
      if (ex.name !== name) return;
      var q = setsOf(ex, w.date).filter(function (s) { return !s.w && s.reps > 0; }); if (!q.length) return;
      var kg = q.map(function (s) { return s.bw ? 0 : +s.kg || 0; }), top = ass ? Math.min.apply(null, kg) : Math.max.apply(null, kg);
      S.push({ d: w.date, top: top, reps: q.filter(function (s, i) { return kg[i] === top; }).map(function (s) { return s.reps; }) });
    });
  });
  if (!S.length) return null;
  var u = S[S.length - 1], giorni = diffDays(u.d, oggi || todayStr()), somma = function (x) { return x.reps.reduce(function (a, b) { return a + b; }, 0); }, elenco = u.reps.join(', '), peggio = Math.min.apply(null, u.reps);
  if (!(u.top > 0)) { var m = Math.max.apply(null, u.reps); return { kg: 0, reps: m + 1, testo: m + 1 + ' ripetizioni', perche: 'L’ultima volta la serie migliore è stata di ' + m + '.' }; }
  var su = [], passi = [];
  for (var i = 1; i < S.length; i++) { var g = (S[i].top - S[i - 1].top) * (ass ? -1 : 1); if (g > 0 && diffDays(S[i - 1].d, S[i].d) <= 45) { su.push(Math.min.apply(null, S[i - 1].reps)); passi.push(g); } }
  /* senza uno storico di salite: il numero tondo a cui arriva la tua serie migliore */
  var tip = Math.max.apply(null, [].concat.apply([], S.slice(-8).map(function (x) { return x.reps; })));
  var arrivo = su.length >= 2 ? mediana(su.slice(-6)) : [5, 6, 8, 10, 12, 15, 20].filter(function (n) { return n >= tip; })[0] || 20; arrivo = Math.max(3, Math.min(20, arrivo));
  var p = mediana(passi.slice(-6)), scatto = p ? [0.5, 1, 1.25, 2, 2.5, 5].reduce(function (a, b) { return Math.abs(b - p) < Math.abs(a - p) ? b : a; }) : u.top >= 20 ? 2.5 : 1;
  var tondo = function (v) { return Math.max(scatto, Math.round(v / scatto) * scatto); };
  if (giorni > 42) return { kg: tondo(u.top * (ass ? 1.1 : 0.9)), reps: arrivo, testo: kgTxt(tondo(u.top * (ass ? 1.1 : 0.9))) + ' × ' + arrivo, perche: 'È passato più di un mese dall’ultima volta (' + kgTxt(u.top) + '): meglio ripartire un po’ più leggeri.' };
  if (peggio >= arrivo) { var n = ass ? Math.max(0, u.top - scatto) : u.top + scatto, r = Math.max(3, arrivo - 2); return { kg: n, reps: r, su: true, testo: kgTxt(n) + ' × ' + r, perche: 'Con ' + kgTxt(u.top) + ' hai fatto ' + elenco + ': puoi ' + (ass ? 'togliere un po’ di aiuto.' : 'salire.') }; }
  var tre = S.slice(-3), fermo = tre.length === 3 && tre.every(function (x) { return x.top === u.top; }) && somma(tre[2]) <= somma(tre[1]) && somma(tre[1]) <= somma(tre[0]);
  if (fermo) { var l = tondo(u.top * (ass ? 1.1 : 0.9)); return { kg: l, reps: arrivo, testo: kgTxt(l) + ' × ' + arrivo, perche: 'Da tre volte con ' + kgTxt(u.top) + ' non aumenti: una seduta più leggera, poi riprova.' }; }
  return { kg: u.top, reps: Math.min(arrivo, peggio + 1), testo: kgTxt(u.top) + ' × ' + Math.min(arrivo, peggio + 1), perche: 'L’ultima volta hai fatto ' + elenco + ' con ' + kgTxt(u.top) + '. Quando arrivi a ' + arrivo + ' in tutte le serie, sali.' };
}
/* carichi per la prossima seduta: gli esercizi dell'ultima seduta dello stesso tipo */
function carichiSedutaHTML(titolo) {
  var W = Array.from(state.workouts.values()).filter(function (w) { return w && w.date; }), ult = W.filter(function (w) { return wGroup(w) === titolo; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0]; if (!ult) return '';
  var visti = {}, righe = (ult.exercises || []).map(function (ex) { if (!ex.name || visti[ex.name]) return ''; visti[ex.name] = 1; var c = prossimoCarico(ex.name, W); return c ? '<li><span>' + esc(ex.name) + '<br><small>' + c.perche + '</small></span><b class="' + (c.su ? 'prima' : '') + '">' + c.testo + '</b></li>' : ''; }).join('');
  return righe ? '<details class="more" data-ib-keep><summary>Carichi per la prossima: ' + esc(titolo) + '</summary><div class="in"><ul class="sd-lista">' + righe + '</ul><p class="sd-nota">Sono suggerimenti dai tuoi ultimi allenamenti: ascolta come ti senti.</p></div></details>' : '';
}
