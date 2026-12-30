/* ===================== Progressi › Curiosità =====================
   Storie ricavate dal diario, qui nel telefono: non scrivono niente e non toccano i conti.
   Ogni storia ha un numero grande (num), che cos'è (un), una frase sola (testo), le righe del dettaglio (righe) e, se serve,
   una nota corta. Parole di tutti i giorni: niente «mediane», «osservazioni», «soglie». */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.GJCuriosity = factory(); })(typeof window !== 'undefined' ? window : this, function () {
'use strict';
var DAY = 86400000, MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
function validDate(d) { if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; var n = Date.parse(d + 'T00:00:00Z'); return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === d; }
function add(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10); }
function diff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY); }
function wd(d) { return (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; }
function week(d) { return add(d, -wd(d)); }
function num(v) { return typeof v === 'number' && Number.isFinite(v); }
function avg(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; }
function med(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; }
/* 1769 · 200.000 · 62,5 */
function f(v, n) { return num(v) ? v.toLocaleString('it-IT', { maximumFractionDigits: n || 0, useGrouping: Math.abs(v) >= 10000 }) : '—'; }
function segno(v, n) { var t = f(Math.abs(v), n); return t === '0' ? t : (v > 0 ? '+' : '−') + t; }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function clean(s) { return String(s || '').trim().replace(/\s+/g, ' '); }
function norm(s) { return clean(s).toLocaleLowerCase('it-IT'); }
function complete(d, k) { return d.states && (d.states[k] === 'completo' || d.states[k] === 'zero_confermato'); }
function values(days, k, max) { return days.filter(function (d) { return complete(d, k) && num(d[k]) && d[k] >= 0 && (max == null || d[k] <= max); }).map(function (d) { return { d: d.date, v: d[k] }; }); }
function soglie(max, min) { var out = []; for (var n = min; n <= max && Number.isFinite(n); n *= 10) [1, 2, 5].forEach(function (m) { if (n * m <= max) out.push(n * m); }); return out; }
function durata(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); return h ? h + ' h' + (m ? ' ' + (m < 10 ? '0' : '') + m : '') : m + ' min'; }
function guide() {
  return [
    ['guida-peso', 'Un chilo in più non è un chilo di grasso', 'Da un giorno all’altro cambiano soprattutto acqua e cibo. Per mettere su un chilo di grasso servono circa 7700 kcal in più.'],
    ['guida-carboidrati', 'Perché dopo una pizza pesi di più', 'Ogni grammo di carboidrati che il corpo mette da parte si porta dietro circa 3 grammi d’acqua. Poi se ne va.'],
    ['guida-mattina', 'Perché conviene pesarsi al mattino', 'Dopo il bagno e prima di colazione acqua e cibo incidono meno, e le pesate si possono confrontare.'],
    ['guida-media', 'Una media può cambiare anche da sola', 'Ogni giorno ne entra uno nuovo e ne esce uno vecchio: basta questo a spostarla, anche se oggi non hai segnato niente.'],
    ['guida-confronti', 'Insieme non vuol dire «per colpa di»', 'Se cammini di più e il peso scende, non è detto che sia per quello: negli stessi giorni cambiano anche cibo, sonno e sale.'],
    ['guida-record', 'Un record può cambiare data', 'Se importi vecchi allenamenti o correggi un giorno, l’app rifà i conti e un record può spostarsi nel passato.']
  ].map(function (x) { return { id: x[0], family: x[0], cat: 'Da sapere', kind: 'guide', num: '', un: x[1], testo: x[2], righe: [], nota: '', date: null, score: 0 }; });
}
function build(input) {
  var ctx = input || {}, today = ctx.today; if (!validDate(today)) throw Error('A valid local calendar date is required');
  var byDay = {}; (ctx.days || []).forEach(function (d) { if (d && validDate(d.date) && d.date <= today) byDay[d.date] = d; });
  var days = Object.keys(byDay).sort().map(function (d) { return byDay[d]; });
  var weights = (ctx.weights || []).filter(function (p) { return p && validDate(p.d) && p.d <= today && num(p.w) && p.w > 0; });
  var weightMap = {}; weights.forEach(function (p) { weightMap[p.d] = p; }); weights = Object.keys(weightMap).sort().map(function (d) { return weightMap[d]; });
  var visti = {}, workouts = (ctx.workouts || []).filter(function (w) { if (!w || !validDate(w.date) || w.date > today) return false; if (w.id) { if (visti[w.id]) return false; visti[w.id] = 1; } return true; }).slice().sort(function (a, b) { return a.date.localeCompare(b.date) || clean(a.id).localeCompare(clean(b.id)); });
  var kcal = values(days, 'kcal', 20000), steps = values(days, 'steps', 200000), protein = values(days, 'protein', 1000), dura = function (w) { return num(w.durMin) && w.durMin > 0 && w.durMin <= 600 ? w.durMin : 0; };
  var stories = [], ids = {};
  /* «21 dicembre», con l'anno solo se non è questo; «21–27 dicembre», «28 dicembre – 3 gennaio» */
  function gm(d) { return +d.slice(8) + ' ' + MESI[+d.slice(5, 7) - 1] + (d.slice(0, 4) === today.slice(0, 4) ? '' : ' ' + d.slice(0, 4)); }
  function periodo(a, b) { return a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8) + '–' + gm(b) : gm(a) + ' – ' + gm(b); }
  function story(o) { if (ids[o.id]) return; ids[o.id] = 1; stories.push(Object.assign({ kind: 'personal', righe: [], nota: '', score: 50 }, o)); }

  var dates = Array.from(new Set(days.filter(function (d) { return ['kcal', 'steps', 'sleepH', 'protein', 'carbs', 'fat', 'weight'].some(function (k) { return num(d[k]) && (d[k] > 0 || complete(d, k)); }); }).map(function (d) { return d.date; }).concat(workouts.map(function (w) { return w.date; }), weights.map(function (w) { return w.d; })))).sort();
  if (dates.length) story({ id: 'inizio-' + dates[0], family: 'inizio', cat: 'Diario', date: dates[0], score: 15, num: f(dates.length), un: dates.length === 1 ? 'giorno di diario' : 'giorni di diario', testo: 'Hai iniziato il ' + gm(dates[0]) + '.', righe: [['Il primo giorno', gm(dates[0])], ['L’ultimo', gm(dates[dates.length - 1])]], nota: 'Contano i giorni in cui hai segnato almeno una cosa.' });

  /* traguardi: la data è quella in cui la somma ha passato la soglia */
  function traguardi(list, valore, scala, prefix, cat, un, testo, righe, nota) {
    var sum = 0, at = 0;
    list.forEach(function (x, i) { sum += valore(x); var c = null; while (at < scala.length && sum >= scala[at]) c = scala[at++]; if (c != null) story({ id: prefix + '-' + x.d, family: prefix, cat: cat, date: x.d, score: 85, num: f(c), un: un, testo: testo(c, i), righe: [['Superati il', gm(x.d)]].concat(righe ? righe(sum, i) : []), nota: nota }); });
  }
  traguardi(steps, function (x) { return x.v; }, soglie(steps.reduce(function (s, x) { return s + x.v; }, 0), 10000), 'traguardo-passi', 'Passi', 'passi in tutto', function (n) { var km = n * 0.0007, m = Math.floor(km / 42.195); return 'Sono circa ' + f(Math.round(km / (km < 50 ? 1 : 10)) * (km < 50 ? 1 : 10)) + ' km a piedi' + (m >= 2 ? ': come ' + f(m) + ' maratone.' : m === 1 ? ': più di una maratona.' : '.'); }, function (sum) { return [['In tutto, quel giorno', f(sum) + ' passi']]; }, 'Contano i giorni con i passi completi, circa 70 cm a passo.');
  traguardi(workouts.map(function (w) { return { d: w.date }; }), function () { return 1; }, [5, 10, 25, 50, 100, 200, 500, 1000, 2000, 5000], 'traguardo-sedute', 'Palestra', 'allenamenti', function (n, i) { var min = workouts.slice(0, i + 1).reduce(function (s, w) { return s + dura(w); }, 0); return min >= 60 ? 'In tutto circa ' + f(Math.round(min / 60)) + ' ore di palestra.' : 'Un altro traguardo in palestra.'; });
  traguardi(kcal, function () { return 1; }, [7, 14, 30, 60, 90, 180, 365, 730, 1000, 2000, 5000], 'traguardo-diario', 'Diario', 'giorni completi', function () { return 'Con tutte le calorie segnate, dal primo all’ultimo pasto.'; });

  /* record: servono almeno 5 giorni prima, e un distacco vero */
  function record(list, key, cat, minimo, relativo) {
    var best = null;
    list.forEach(function (x, i) {
      if (best && i >= 5 && x.v > best.v && x.v - best.v >= Math.max(minimo, best.v * relativo)) story({ id: 'record-' + key + '-' + x.d, family: 'record-' + key, cat: cat, date: x.d, score: 82, num: f(x.v), un: key === 'passi' ? 'passi in un giorno' : 'kcal in un giorno', testo: key === 'passi' ? 'Il tuo record: prima era ' + f(best.v) + '.' : 'Il giorno in cui hai mangiato di più.', righe: [['Quando', gm(x.d)], [key === 'passi' ? 'Il record di prima' : 'Il massimo di prima', f(best.v) + (key === 'passi' ? ' passi' : ' kcal') + ', il ' + gm(best.d)]] });
      if (!best || x.v > best.v) best = x;
    });
  }
  record(steps, 'passi', 'Passi', 500, 0.05); record(kcal, 'calorie', 'Calorie', 100, 0.05);

  /* una storia per ogni settimana chiusa: calorie, peso, palestra */
  var weeks = {}; days.forEach(function (d) { var k = week(d.date); (weeks[k] = weeks[k] || []).push(d); }); workouts.forEach(function (w) { var k = week(w.date); if (!weeks[k]) weeks[k] = []; });
  var primaE = null, primaP = null;
  Object.keys(weeks).sort().forEach(function (ws) {
    var we = add(ws, 6); if (we >= today) return;
    var ks = values(weeks[ws], 'kcal', 20000), ww = weights.filter(function (p) { return p.d >= ws && p.d <= we; }), wl = workouts.filter(function (w) { return w.date >= ws && w.date <= we; });
    if (ks.length >= 5) {
      var a = avg(ks.map(function (x) { return x.v; })), peak = ks.reduce(function (b, x) { return x.v > b.v ? x : b; }), pe = primaE && diff(primaE.ws, ws) === 7 ? primaE : null, d = pe ? a - pe.mean : null, insolito = peak.v >= a * 1.35 && peak.v - a >= 300, mosso = d != null && Math.abs(d) >= Math.max(100, pe.mean * 0.05);
      story({ id: 'settimana-energia-' + ws, family: 'settimana-energia', cat: 'Calorie', date: we, score: mosso ? 78 : insolito ? 73 : 42, num: f(a), un: 'kcal al giorno', testo: mosso ? f(Math.abs(d)) + (d > 0 ? ' in più' : ' in meno') + ' della settimana prima.' : insolito ? 'La media della settimana, con un giorno da ' + f(peak.v) + '.' : 'La media della settimana del ' + gm(ws) + '.', righe: [['Settimana', periodo(ws, we)], ['Giorni completi', ks.length + ' su 7'], ['Il giorno più abbondante', f(peak.v) + ' kcal, il ' + gm(peak.d)]].concat(pe ? [['La settimana prima', f(pe.mean) + ' kcal al giorno']] : []), nota: 'Contano solo i giorni con tutte le calorie segnate.' });
      primaE = { ws: ws, mean: a };
    }
    if (ww.length >= 3) {
      var m = avg(ww.map(function (p) { return p.w; })), pw = primaP && diff(primaP.ws, ws) === 7 ? primaP : null, pesate = function (n) { return n + ' pesate'; };
      if (pw) { var ch = m - pw.mean, uguale = Math.abs(ch) < 0.2; story({ id: 'settimana-peso-' + ws, family: 'settimana-peso', cat: 'Peso', date: we, score: 63, num: uguale ? f(m, 1) + ' kg' : segno(ch, 1) + ' kg', un: uguale ? 'di peso medio' : 'in una settimana', testo: uguale ? 'Quasi uguale alla settimana prima.' : 'Il peso medio è ' + (ch > 0 ? 'salito' : 'sceso') + ' da ' + f(pw.mean, 1) + ' a ' + f(m, 1) + ' kg.', righe: [[periodo(pw.ws, add(pw.ws, 6)), f(pw.mean, 1) + ' kg, ' + pesate(pw.n)], [periodo(ws, we), f(m, 1) + ' kg, ' + pesate(ww.length)]], nota: 'La media di una settimana dice più di una pesata sola.' }); }
      primaP = { ws: ws, mean: m, n: ww.length };
    }
    if (wl.length) { var giorni = new Set(wl.map(function (w) { return w.date; })).size, min = wl.reduce(function (s, w) { return s + dura(w); }, 0); story({ id: 'settimana-palestra-' + ws, family: 'settimana-palestra', cat: 'Palestra', date: we, score: 55, num: f(wl.length), un: wl.length === 1 ? 'allenamento' : 'allenamenti', testo: 'Nella settimana del ' + gm(ws) + (min ? ': ' + durata(min) + ' in tutto.' : '.'), righe: [['Settimana', periodo(ws, we)], ['Giorni in palestra', giorni + ' su 7']].concat(min ? [['Tempo', durata(min)]] : []) }); }
  });

  /* ultimi 14 giorni contro i 14 prima: servono 10 giorni per parte e una differenza vera */
  function cambio(list, key, cat, minimo, relativo) {
    var a = list.filter(function (x) { return x.d >= add(today, -27) && x.d <= add(today, -14); }), b = list.filter(function (x) { return x.d >= add(today, -13) && x.d <= today; }); if (a.length < 10 || b.length < 10) return;
    var ma = avg(a.map(function (x) { return x.v; })), mb = avg(b.map(function (x) { return x.v; })), d = mb - ma; if (Math.abs(d) < Math.max(minimo, ma * relativo)) return;
    var un = { passi: 'passi al giorno', proteine: 'g di proteine al giorno', calorie: 'kcal al giorno' }[key], piu = d > 0 ? 'di più' : 'di meno';
    story({ id: 'cambio-' + key + '-' + week(today), family: 'cambio-' + key, highlightGroup: 'cambio-recente', cat: cat, date: b[b.length - 1].d, score: 91, num: segno(d), un: un, testo: 'Nelle ultime due settimane ' + (key === 'passi' ? 'cammini ' + piu : key === 'proteine' ? 'mangi ' + (d > 0 ? 'più' : 'meno') + ' proteine' : 'mangi ' + piu) + '.', righe: [['Ultime due settimane', f(mb) + ' ' + un], ['Le due prima', f(ma) + ' ' + un]], nota: 'Contano solo i giorni completi.' });
  }
  cambio(steps, 'passi', 'Passi', 1000, 0.15); cambio(protein, 'proteine', 'Calorie', 15, 0.15); cambio(kcal, 'calorie', 'Calorie', 150, 0.08);

  /* il giorno della settimana in cui si cammina di più e quello in cui si cammina di meno */
  var recenti = steps.filter(function (x) { return x.d >= add(today, -55); }), per = [[], [], [], [], [], [], []]; recenti.forEach(function (x) { per[wd(x.d)].push(x.v); });
  if (per.every(function (a) { return a.length >= 3; })) { var wm = per.map(med), hi = wm.indexOf(Math.max.apply(null, wm)), lo = wm.indexOf(Math.min.apply(null, wm)), cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }; if (wm[hi] - wm[lo] >= Math.max(1500, wm[lo] * 0.25)) story({ id: 'ritmo-passi-' + week(today), family: 'ritmo-passi', cat: 'Passi', date: recenti[recenti.length - 1].d, score: 87, num: f(wm[hi] - wm[lo]), un: 'passi di differenza', testo: 'Di ' + GIORNI[hi] + ' cammini più che di ' + GIORNI[lo] + '.', righe: [[cap(GIORNI[hi]), f(wm[hi]) + ' passi'], [cap(GIORNI[lo]), f(wm[lo]) + ' passi']], nota: 'Il giorno tipico degli ultimi due mesi.' }); }

  /* un salto della bilancia da un giorno all'altro; se torna indietro entro 4 giorni lo racconta */
  var mosse = [];
  for (var i = 1; i < weights.length; i++) {
    if (diff(weights[i - 1].d, weights[i].d) !== 1) continue;
    var salto = weights[i].w - weights[i - 1].w, base = mosse.slice(-20), limite = Math.max(0.6, 3 * (med(base) || 0));
    if (base.length >= 5 && Math.abs(salto) >= limite) {
      var pr = weights[i - 1], dopo = weights[i], back = null; for (var j = i + 1; j < weights.length && diff(dopo.d, weights[j].d) <= 4; j++) if (Math.abs(weights[j].w - pr.w) <= 0.2) { back = weights[j]; break; }
      var r = function (p) { return [gm(p.d), f(p.w, 1) + ' kg']; }, gg = back ? diff(dopo.d, back.d) : 0;
      story(back ? { id: 'bilancia-ritorno-' + dopo.d, family: 'bilancia-episodio', cat: 'Peso', date: back.d, score: 105, num: segno(salto, 1) + ' kg', un: 'da un giorno all’altro', testo: (gg === 1 ? 'Il giorno dopo' : 'In ' + gg + ' giorni') + ' è tornato tutto come prima: quasi di sicuro era acqua.', righe: [r(pr), r(dopo), r(back)] }
        : { id: 'bilancia-salto-' + dopo.d, family: 'bilancia-episodio', cat: 'Peso', date: dopo.d, score: 69, num: segno(salto, 1) + ' kg', un: 'da un giorno all’altro', testo: 'Più del solito per te: quasi sempre è acqua, non grasso.', righe: [r(pr), r(dopo)] });
    }
    mosse.push(Math.abs(salto));
  }

  /* stesso esercizio e stesse ripetizioni con più peso; oppure più ripetizioni a corpo libero */
  var esercizi = {};
  workouts.forEach(function (w) { (w.exercises || []).forEach(function (ex) { if (ex.cardio) return; var name = clean(ex.name); if (!name) return; var key = norm(name) + '|' + (ex.assisted ? 'assistito' : 'standard'), e = esercizi[key] || (esercizi[key] = { name: name, assisted: !!ex.assisted, dates: {} }), d = e.dates[w.date] || (e.dates[w.date] = { loads: {}, reps: 0 }); (ex.sets || []).forEach(function (s) { if (s.w || !num(s.reps) || s.reps <= 0 || s.reps > 1000 || s.sec > 0 || s.min > 0 || s.km > 0) return; if (num(s.kg) && s.kg > 0 && s.kg <= 1500) d.loads[s.reps] = Math.max(d.loads[s.reps] || 0, s.kg); else if (!ex.assisted) d.reps = Math.max(d.reps, s.reps); }); }); });
  Object.keys(esercizi).sort().forEach(function (key) {
    var e = esercizi[key], storia = {}, max = 0, volte = 0;
    Object.keys(e.dates).sort().forEach(function (d) {
      var row = e.dates[d], best = null;
      Object.keys(row.loads).forEach(function (rip) { var kg = row.loads[rip], old = storia[rip]; if (old && old.n >= 2 && kg - old.kg >= Math.max(0.5, old.kg * 0.025)) { var piu = kg - old.kg; if (!best || piu / old.kg > best.q) best = { old: old.kg, kg: kg, reps: +rip, q: piu / old.kg }; } storia[rip] = { kg: old ? Math.max(kg, old.kg) : kg, n: old ? old.n + 1 : 1 }; });
      if (best) story({ id: 'esercizio-carico-' + hash(key) + '-' + d, family: 'esercizio-' + hash(key), cat: 'Palestra', date: d, score: 94, num: '+' + f(best.kg - best.old, 1) + ' kg', un: e.name, testo: best.reps + (best.reps === 1 ? ' ripetizione' : ' ripetizioni') + ' con ' + f(best.kg, 1) + ' kg: prima erano ' + f(best.old, 1) + '.', righe: [['Prima', f(best.old, 1) + ' kg × ' + best.reps], ['Il ' + gm(d), f(best.kg, 1) + ' kg × ' + best.reps]], nota: e.assisted ? 'Conta il peso che sollevi tu, senza l’aiuto della macchina.' : '' });
      if (row.reps) { if (volte >= 2 && row.reps >= max + 2) story({ id: 'esercizio-rip-' + hash(key) + '-' + d, family: 'esercizio-' + hash(key), cat: 'Palestra', date: d, score: 92, num: '+' + (row.reps - max), un: 'ripetizioni', testo: e.name + ': ' + row.reps + ' di fila, prima ' + max + '.', righe: [['Prima', max + ' ripetizioni'], ['Il ' + gm(d), row.reps + ' ripetizioni']] }); max = Math.max(max, row.reps); volte++; }
    });
  });

  /* passi nei giorni di palestra e in quelli segnati come riposo: 6 giorni per parte */
  var palestra = new Set(workouts.map(function (w) { return w.date; })), con = [], senza = [];
  recenti.filter(function (x) { return x.d >= add(today, -27); }).forEach(function (x) { if (palestra.has(x.d)) con.push(x.v); else if (byDay[x.d] && byDay[x.d].riposo === true) senza.push(x.v); });
  if (con.length >= 6 && senza.length >= 6) { var gp = med(con), gr = med(senza); if (Math.abs(gp - gr) >= 1500) story({ id: 'passi-e-palestra-' + week(today), family: 'passi-e-palestra', cat: 'Passi', date: recenti[recenti.length - 1].d, score: 83, num: f(Math.abs(gp - gr)), un: 'passi di differenza', testo: 'Nei giorni di palestra cammini ' + (gp > gr ? 'di più' : 'di meno') + ' che in quelli di riposo.', righe: [['Giorni di palestra', f(gp) + ' passi'], ['Giorni di riposo', f(gr) + ' passi']], nota: 'Il giorno tipico dell’ultimo mese.' }); }

  /* quanto è pieno il diario dell'ultimo mese */
  var visto = days.filter(function (d) { return d.date >= add(today, -27) && num(d.kcal) && d.kcal >= 0 && d.kcal <= 20000; });
  if (dates.length && visto.length >= 7) { var pieni = kcal.filter(function (x) { return x.d >= add(today, -27); }).length, da = dates[0] > add(today, -27) ? dates[0] : add(today, -27), span = diff(da, today) + 1, q = pieni / span; story({ id: 'copertura-' + week(today), family: 'copertura', cat: 'Diario', date: visto[visto.length - 1].date, score: 25, num: pieni + ' su ' + span, un: 'giorni completi', testo: q >= 0.9 ? 'Nell’ultimo mese hai segnato quasi tutto.' : q >= 0.6 ? 'Nell’ultimo mese hai segnato quasi sempre tutto.' : 'Più giorni completi, più precisi i conti dell’app.', righe: [['Periodo', periodo(da, today)], ['Da completare', f(span - pieni)]] }); }

  stories.forEach(function (s) { s.recent = diff(s.date, today) <= 14; s.rank = s.score + Math.max(0, 30 - diff(s.date, today)) * 1.5; });
  stories.sort(function (a, b) { return b.date.localeCompare(a.date) || b.score - a.score || a.id.localeCompare(b.id); });
  /* in evidenza: una grande e un numero pari di piccole, ognuna di un tipo diverso, così la griglia non resta con un buco */
  var highlights = [], famiglie = {}, cats = {};
  stories.slice().sort(function (a, b) { return b.rank - a.rank || b.date.localeCompare(a.date) || a.id.localeCompare(b.id); }).forEach(function (s) { if (highlights.length >= 7 || famiglie[s.highlightGroup || s.family] || (cats[s.cat] || 0) >= 2) return; highlights.push(s); famiglie[s.highlightGroup || s.family] = 1; cats[s.cat] = (cats[s.cat] || 0) + 1; });
  if (highlights.length > 2 && highlights.length % 2 === 0) highlights.pop();
  return { version: '2.0', today: today, stories: stories, highlights: highlights, guides: guide(), counts: { personal: stories.length, recent: stories.filter(function (s) { return s.recent; }).length, days: dates.length, complete: kcal.length, weights: weights.length, workouts: workouts.length }, firstDate: dates[0] || null, lastDate: dates[dates.length - 1] || null };
}
return { build: build, validDate: validDate, add: add, diff: diff, week: week };
});

function curiositySnapshot() {
  var t = todayStr(), rows = [], wl = [];
  state.days.forEach(function (raw, d) { if (!GJCuriosity.validDate(d) || d > t) return; var row = { date: d, states: {}, riposo: raw.riposo === true }; ['kcal', 'steps', 'sleepH', 'protein', 'carbs', 'fat', 'weight'].forEach(function (k) { var v = raw[k]; row.states[k] = GJM.fieldState(raw, k, d === t); row[k] = v != null && v !== '' && isFinite(Number(v)) ? Number(v) : null; if (row.states[k] === 'zero_confermato' && k !== 'weight') row[k] = 0; }); rows.push(row); });
  state.workouts.forEach(function (w, id) { if (!GJCuriosity.validDate(w.date) || w.date > t) return; wl.push({ id: id, date: w.date, title: w.title, durMin: w.durMin, exercises: (w.exercises || []).map(function (ex) { return { name: ex.name, cardio: cardioExercise(ex.name), assisted: isAssisted(ex.name), sets: setsOf(ex, w.date) }; }) }); });
  return GJCuriosity.build({ today: t, days: rows, weights: weightsSeries(), workouts: wl });
}
/* un colore e un'icona per argomento, gli stessi del resto dell'app: peso blu, calorie rosse, passi azzurri, palestra viola, diario verde */
var CZ = {
  Peso: ['#2F96FF', '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.5 10.5a3.6 3.6 0 0 1 7 0M12 10.5l1.6-2.2"/>'],
  Calorie: ['#FF2F68', '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z"/>'],
  Passi: ['#14B8DC', '<path d="M8 3c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z"/>'],
  Palestra: ['#9A63FF', '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>'],
  Diario: ['#27B45A', '<path d="M6 4h10.5A1.5 1.5 0 0 1 18 5.5V20H7.5A1.5 1.5 0 0 1 6 18.5z"/><path d="M9 9.5l1.7 1.7 3.8-3.7M9.5 15.5h5"/>'],
  'Da sapere': ['#E79A00', '<path d="M9.5 17.5h5M10.3 20.5h3.4M12 3.5a5.7 5.7 0 0 0-3.4 10.3c.6.5.9 1.1.9 1.8h5c0-.7.3-1.3.9-1.8A5.7 5.7 0 0 0 12 3.5z"/>']
};
function czIcona(cat) { return '<i class="cz-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + CZ[cat][1] + '</svg></i>'; }
/* 200.000 e «kg», «su 28» più piccoli: il numero si legge per primo */
function czNumero(t) { var m = /^([+−]?[\d.,]+)(.*)$/.exec(t); return m ? m[1] + (m[2] ? '<small>' + esc(m[2]) + '</small>' : '') : esc(t); }
function czLungo(t) { var n = (/^[+−]?[\d.,]+/.exec(t) || [''])[0].length; return n + (String(t).length - n) * 0.6 > 8; }
function curiosityCard(x, i, featured) {
  var guida = x.kind === 'guide', aperta = !!(state.curOpen && state.curOpen[x.id]);
  var righe = (x.righe || []).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
  var testa = czIcona(x.cat) + '<span class="cz-tx">' + (guida ? '' : '<b class="cz-n' + (czLungo(x.num) ? ' lungo' : '') + '">' + czNumero(x.num) + '</b>') + '<span class="cz-u">' + esc(x.un) + '</span><span class="cz-p">' + esc(x.testo) + '</span></span>' + (x.date ? '<time class="cz-d" datetime="' + x.date + '">' + esc(fmtShort(x.date)) + '</time>' : '');
  return '<details class="cz' + (featured ? ' cz-prima' : '') + (guida ? ' cz-guida' : '') + '" id="cz-' + esc(x.id) + '" style="--c:' + CZ[x.cat][0] + '"' + (aperta ? ' open' : '') + '><summary aria-label="' + esc(x.cat + ': ' + (guida ? '' : x.num + ' ') + x.un + '. ' + x.testo) + '">' + testa + '</summary><div class="cz-b">' + (guida ? '<p>' + esc(x.testo) + '</p>' : '') + (righe ? '<dl>' + righe + '</dl>' : '') + (x.nota ? '<p>' + esc(x.nota) + '</p>' : '') + '</div></details>';
}
function renderCurio() {
  var box = $('#curio-list'); if (!box) return; var sec = box.closest('.dsec'); if (sec.hidden || state.tab !== 'diario') return;
  var data = curiositySnapshot(); state.curData = data;
  var mode = state.curView || 'highlights', q = norm0(state.curQuery), filter = mode === 'archive' ? state.curFilter || 'Tutte' : 'Tutte', shown = state.curShown || 30;
  $$('[data-curio-view]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.curioView === mode ? 'true' : 'false'); });
  /* ricerca e filtri servono solo in «Tutte»: nelle altre due viste c'è poco da cercare */
  var strumenti = $('#curio-tools'); strumenti.hidden = mode !== 'archive' || !data.counts.personal;
  var matched = (mode === 'learn' ? data.guides : mode === 'archive' ? data.stories : data.highlights).filter(function (x) { return mode !== 'archive' || !q || norm0([x.cat, x.num, x.un, x.testo, x.date ? x.date + ' ' + fmtDay(x.date) : ''].concat(x.righe.map(function (r) { return r.join(' '); })).join(' ')).indexOf(q) >= 0; }), chosen = matched.filter(function (x) { return filter === 'Tutte' || x.cat === filter; });
  $('#curio-filters').innerHTML = ['Tutte', 'Peso', 'Calorie', 'Passi', 'Palestra', 'Diario'].filter(function (c) { return c === 'Tutte' || data.stories.some(function (x) { return x.cat === c; }); }).map(function (c) { return '<button type="button" data-curio-filter="' + c + '" aria-pressed="' + (c === filter) + '"' + (CZ[c] ? ' style="--c:' + CZ[c][0] + '"' : '') + '>' + (CZ[c] ? '<i aria-hidden="true"></i>' : '') + c + '</button>'; }).join('');
  var cerca = $('#curio-search'); if (cerca.value !== (state.curQuery || '')) cerca.value = state.curQuery || '';
  box.className = 'cz-lista ' + (mode === 'highlights' ? 'cz-griglia' : 'cz-elenco');
  if (!chosen.length) box.innerHTML = !data.counts.personal && mode !== 'learn' ? '<div class="cz-vuoto">' + czIcona('Diario') + '<h3>Le tue curiosità arrivano da sole</h3><p>Record, traguardi e cambiamenti: compaiono qui dopo qualche giorno di diario, di pesate o di allenamenti.</p></div>' : '<p class="empty">Nessuna curiosità con questa ricerca.</p>';
  else {
    var mese = '';
    box.innerHTML = chosen.slice(0, shown).map(function (x, i) { var m = mode === 'archive' ? x.date.slice(0, 7) : '', t = m !== mese ? '<h3 class="cz-mese">' + cap(MESI_L[+m.slice(5) - 1]) + ' ' + m.slice(0, 4) + '</h3>' : ''; mese = m; return t + curiosityCard(x, i, i === 0 && mode === 'highlights' && chosen.length > 2); }).join('');
  }
  var more = $('#curio-more'); more.hidden = chosen.length <= shown; more.textContent = 'Mostra altre ' + Math.max(0, Math.min(30, chosen.length - shown));
}
function norm0(t) { return String(t || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('it-IT'); }
function bindCurio() {
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('cz')) { state.curOpen = state.curOpen || {}; state.curOpen[d.id.slice(3)] = d.open; } }, true);
  document.addEventListener('click', function (e) {
    var view = e.target.closest('[data-curio-view]'); if (view) { state.curView = view.dataset.curioView; state.curFilter = 'Tutte'; state.curQuery = ''; state.curShown = 30; renderCurio(); return; }
    var filt = e.target.closest('[data-curio-filter]'); if (filt) { state.curFilter = filt.dataset.curioFilter; state.curShown = 30; renderCurio(); return; }
    if (e.target.closest('#curio-more')) { state.curShown = (state.curShown || 30) + 30; renderCurio(); }
  });
  var search = $('#curio-search'); if (search) search.addEventListener('input', function () { state.curQuery = search.value; state.curShown = 30; renderCurio(); });
  var lastDay = todayStr(); setInterval(function () { var day = todayStr(); if (day !== lastDay) { lastDay = day; renderAll(); } }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (lastDay !== todayStr()) { lastDay = todayStr(); renderAll(); } else renderCurio(); } });
}
