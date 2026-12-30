
(function () {
try { document.documentElement.lang = 'it'; } catch (e) {}
function tkn(k, x) { return '<span class="tk t-' + k + '">' + x + '</span>'; }
function kvr(k, ks, v, vs, cls, dot) { return '<div class="r"><div class="k">' + (dot ? '<i style="--dc:' + dot + '"></i>' : '') + k + (ks ? '<small>' + ks + '</small>' : '') + '</div><div class="v' + (cls ? ' ' + cls : '') + '">' + v + (vs ? '<small>' + vs + '</small>' : '') + '</div></div>'; }
'use strict';

/* ---------- utilità ---------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
var MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
var MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
var DOW = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
function pad(n) { return (n < 10 ? '0' : '') + n; }
function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function parseD(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
function addDays(s, n) { var d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); }
function diffDays(a, b) { return Math.round((Date.UTC.apply(null, ymdParts(b)) - Date.UTC.apply(null, ymdParts(a))) / 864e5); }
function ymdParts(s) { var p = s.split('-'); return [+p[0], +p[1] - 1, +p[2]]; }
function weekStart(s) { var d = parseD(s); var w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return ymd(d); }
function todayStr() { return ymd(new Date()); }
function fmtShort(s) { var p = s.split('-'); return (+p[2]) + ' ' + MESI[+p[1] - 1]; }
function fmtLong(s) { var d = parseD(s); return DOW[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + MESI_L[d.getMonth()] + ' ' + d.getFullYear(); }
/* arrotondamento decimale esatto (67,15 → 67,2, non 67,1 per l'errore dei numeri binari), metà sempre lontano da zero */
function rnd(n, d) {
  d = d == null ? 1 : d; n = Number(n); if (!isFinite(n)) return n;
  var a = Math.abs(n); if (a < 1e-9) return 0;
  var p = a.toPrecision(15).split('e'), r = Number(Math.round(Number(p[0] + 'e' + ((+p[1] || 0) + d))) + 'e-' + d);
  if (!isFinite(r)) r = Math.round(a * Math.pow(10, d)) / Math.pow(10, d);
  return r === 0 ? 0 : n < 0 ? -r : r;
}
function fmt(n, d) { if (n == null || isNaN(n)) return '—'; d = d == null ? 1 : d; return rnd(n, d).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function sgn(n, d) { if (n == null || isNaN(n)) return '—'; var r = rnd(n, d); return (r > 0 ? '+' : r < 0 ? '−' : '') + fmt(Math.abs(r), d); }
function fmtH(h) { if (!(h > 0)) return '—'; var m = Math.round(h * 60); return Math.floor(m / 60) + ':' + pad(m % 60); }
function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
function round1(n) { return Math.round(n * 10) / 10; }
function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x'; }
var SVGNS = 'http://www.w3.org/2000/svg';

/* ---------- stato ---------- */
var DEF = { phase: 'mantenimento', startDate: null, endDate: null, startWeight: null, goalWeight: null, heightCm: null, tdee: null, tdeeAuto: true, age: null, sex: null, jobHours: 0, jobStart: '', creatineStart: '', trainPerWeek: null, events: [], kcalMin: null, kcalMax: null, protein: null, carbs: null, fat: null, stepsMin: null, stepsMax: null, sleepGoal: 8 };
var state = {
  settings: Object.assign({}, DEF),
  days: new Map(), workouts: new Map(), recipes: new Map(),
  tab: 'oggi', sel: todayStr(), calMonth: todayStr().slice(0, 7),
  exSel: '', wShown: 5, rTag: '', importPlan: null, delArm: ''
};
var db = null, dl = null, offline = false;

/* impostazioni viste dall'interfaccia: il piano attivo (settings/piano) sopra il vecchio settings/main, che resta intatto */
function S() { return state.sv || state.settings; }
function phaseLabel() { return ({ cut: 'Dimagrimento', mantenimento: 'Mantenimento', surplus: 'Aumento di peso' })[S().phase] || 'Percorso'; }

/* ---------- persistenza ---------- */
var queues = {};
/* la modifica entra subito nella coda dell'archivio (salvata anche nel browser); la promessa dice com'è andata:
   confermata, rifiutata dal server, oppure «queued» se il server non ha ancora risposto (la coda riprova da sola) */
function profileSourceSaveDoc(path, data) {
  if (!db) return Promise.resolve();
  var p = db.doc(path).set(data); p.catch(showError); return p;
}
function deleteDoc(path) {
  if (!db) return Promise.resolve();
  var p = db.doc(path).delete(); p.catch(showError); return p;
}
function showError(e) {
  var b = $('#banner');
  var code = e && e.code;
  /* in coda o sostituita da un ripristino: lo dice già l'avviso fisso delle modifiche */
  if (code === 'queued' || code === 'restore') return;
  if (/permission-denied|invalid-argument|failed-precondition|out-of-range|already-exists|unimplemented/.test(code || '')) {
    b.textContent = 'Il server ha rifiutato la modifica (' + code + '): l\'app mostra di nuovo il valore salvato. Quello che avevi inserito è in Profilo → «Modifiche non salvate».';
    b.hidden = false; setTimeout(function () { if (db) b.hidden = true; }, 8000); return;
  }
  var msg = code === 'not_owner' ? 'Solo il proprietario può modificare i dati: la modifica non è stata salvata.' : code === 'quota_exceeded' ? 'Spazio esaurito: elimina qualche dato vecchio per continuare a salvare.'
    : code === 'resource_exhausted' ? 'Troppe operazioni ravvicinate. Aspetta un attimo e riprova.'
    : code === 'revoked' ? 'L\'accesso a questa pagina è cambiato e il salvataggio non è più disponibile.'
    : 'Salvataggio non riuscito. Riprova tra un momento.';
  b.textContent = msg; b.hidden = false;
  setTimeout(function () { if (db) b.hidden = true; }, 6000);
}
function setOffline() {
  offline = true;
  var b = $('#banner');
  var why = navigator.onLine === false ? 'sei senza connessione e questo dispositivo non ha ancora una copia dei file di accesso' : 'il collegamento con Google non risponde';
  b.innerHTML = '<b>Anteprima senza salvataggio</b>: ' + why + '. Quello che inserisci qui non viene salvato. <button type="button" class="linkbtn" data-reload>Ricarica</button>';
  b.hidden = false;
  if (!b.dataset.bound) {
    b.dataset.bound = '1';
    b.addEventListener('click', function (e) { if (e.target.closest('[data-reload]')) location.reload(); });
    /* appena torna la rete, ricaricare basta per avere i dati e il salvataggio */
    window.addEventListener('online', function () { if (offline) b.innerHTML = '<b>La connessione è tornata.</b> Ricarica per vedere i tuoi dati e salvare. <button type="button" class="linkbtn" data-reload>Ricarica</button>'; });
  }
}

/* ---------- calcoli ---------- */
function dayList() { return Array.from(state.days.keys()).sort(); }
/* pesate valide: soglia di plausibilità nel motore (GJM.outlierKg: 4,5% della mediana delle vicine, almeno 2 kg) */
/* Le pesate grezze restano intatte. Tendenza e bilancio provengono dal motore GJM; nessuna sottrazione inventata di acqua, glicogeno o creatina. */

/* ---------- salvataggi del diario ---------- */

/* ---------- grafici ---------- */
function niceTicks(min, max, n) {
  var span = (max - min) || 1, step0 = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(step0))), norm = step0 / mag;
  var step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  var lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, t = [];
  for (var v = lo; v <= hi + 1e-9; v += step) t.push(+v.toFixed(6));
  return t;
}
function el(name, attrs, text) {
  var e = document.createElementNS(SVGNS, name);
  Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
  if (text != null) e.textContent = text;
  return e;
}
/* ---------- render: intestazione e KPI ---------- */
/* ---------- riepilogo settimane/mesi ---------- */
/* media di un macro solo sui giorni in cui è scritto: un macro mancante non vale 0 g */
function isFast(v) { return !!(v && v.st && v.st.kcal === 'zero_confermato'); }
function hasKcal(v) { return !!v && (v.kcal > 0 || isFast(v)); }
function dayClosed(d, v) { return !!v && GJM.intakeOf(v, d === todayStr()).usable; }
/* un giorno entra nelle medie se è passato, oppure se è oggi e la giornata è già chiusa */
function countable(d, v) { return d < todayStr() || dayClosed(d, v); }
/* nei digiuni confermati i macro valgono zero, come le calorie */
function fastMacros(x) { return isFast(x) ? Object.assign({}, x, { protein: x.protein != null ? x.protein : 0, carbs: x.carbs != null ? x.carbs : 0, fat: x.fat != null ? x.fat : 0 }) : x; }
function mmean(arr, k) { return mean(arr.filter(function (x) { return x[k] != null && !isNaN(x[k]); }).map(function (x) { return x[k]; })); }
/* a quale settimana appartiene il fabbisogno usato per un giorno (per la scritta tra parentesi nel Giorno) */

/* il calendario del foglio del giorno: la settimana del giorno scelto o, aperto, tutto il mese. Il numero sono le calorie, il puntino una seduta */
function renderCalendar() {
  var mese = !!state.gCal, t = todayStr(), sedute = {}, da, n, vuote = 0; state.workouts.forEach(function (w) { sedute[w.date] = 1; });
  if (mese) { var p = state.gMese.split('-'), y = +p[0], mo = +p[1] - 1; da = state.gMese + '-01'; n = new Date(y, mo + 1, 0).getDate(); vuote = (new Date(y, mo, 1).getDay() + 6) % 7; $('#c-title').textContent = cap(MESI_L[mo]) + ' ' + y; $('#c-next').disabled = state.gMese >= t.slice(0, 7); }
  else { da = weekStart(state.sel); n = 7; }
  var html = DOW.map(function (x) { return '<div class="dow">' + x + '</div>'; }).join('');
  for (var i = 0; i < vuote; i++) html += '<div class="blank cell"></div>';
  for (var d = da, c = 0; c < n; c++, d = addDays(d, 1)) {
    var v = state.days.get(d), k = v && v.kcal > 0 ? v.kcal : 0, fz = isFast(v), st = fz ? 'under' : kcalStatus(k, d);
    html += '<button type="button" class="cell ' + (st === 'none' ? (k ? 'reg' : '') : st) + (d === state.sel ? ' sel' : '') + (d === t ? ' today' : '') + '" data-day="' + d + '"' + (d > t ? ' disabled' : '') + (d === state.sel ? ' aria-current="date"' : '') + ' aria-label="' + fmtLong(d) + (k ? ', ' + fmt(k, 0) + ' kcal' : fz ? ', digiuno confermato' : ', nessun dato') + (sedute[d] ? ', allenamento' : '') + '"><span class="d">' + +d.slice(8) + (sedute[d] ? '<i class="all"></i>' : '') + '</span><span class="k">' + (k ? fmt(k, 0) : fz ? '0' : '') + '</span></button>';
  }
  $('#cal').innerHTML = html; $('#g-mese').hidden = $('#cal-leg').hidden = !mese; $('#d-date').setAttribute('aria-expanded', String(mese));
  $('#cal-leg-reg').hidden = html.indexOf('"cell reg') < 0;
}

/* ---------- allenamenti ---------- */
function fmtSet(s) {
  if (s.min) return fmt(s.min, s.min % 1 ? 1 : 0) + ' min';
  if (s.sec > 0) { var sec = Math.round(s.sec), min = Math.floor(sec / 60), rem = sec % 60; return min > 0 ? min + ' min' + (rem ? ' ' + rem + ' s' : '') : sec + ' s'; }
  if (s.bw || !(s.kg > 0)) return s.reps + ' rep';
  return (s.w ? '(r) ' : '') + fmt(s.kg, s.kg % 1 ? 1 : 0) + '×' + s.reps;
}
function fmtDur(m) { if (!(m > 0)) return ''; return Math.floor(m / 60) + ' h ' + pad(m % 60); }
function isAssisted(name) { return /assist/i.test(String(name || '')); }
function e1rm(kg, reps) { return kg > 0 && reps >= 1 ? (reps === 1 ? kg : kg * (1 + Math.min(reps, 15) / 30)) : null; }
function renderProgress(list) {
  var name = state.exSel, raw = [], nx = $('#x-next'), pc = name ? prossimoCarico(name, list) : null;
  if (nx) { nx.hidden = !pc; nx.innerHTML = pc ? '<span>La prossima volta</span><b>' + pc.testo + '</b><small>' + pc.perche + '</small>' : ''; }
  list.slice().reverse().forEach(function (w) {
    (w.exercises || []).forEach(function (ex) { if (ex.name === name) raw.push({ d: w.date, sets: setsOf(ex, w.date) }); });
  });
  var weighted = raw.some(function (r) { return r.sets.some(function (s) { return s.kg > 0 && s.reps > 0; }); });
  var timed = !weighted && raw.some(function (r) { return r.sets.some(function (s) { return s.min || s.sec; }); });
  var pts = [];
  raw.forEach(function (r) {
    var v = 0, top = 0;
    r.sets.forEach(function (s) {
      if (weighted) { if (s.kg > 0 && s.reps > 0) { v = Math.max(v, e1rm(s.kg, s.reps)); top = Math.max(top, s.kg); } }
      else if (timed) v += (s.min || 0) + (s.sec || 0) / 60;
      else { v = Math.max(v, s.reps || 0); top += s.reps || 0; }
    });
    if (v > 0) pts.push({ d: r.d, v: v, top: top });
  });
  var svg = $('#x-chart');
  if (!pts.length) {
    svg.dataset.sig = ''; svg.setAttribute('viewBox', '0 0 720 60'); while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.appendChild(el('text', { x: 4, y: 30 }, 'Dopo la prima seduta vedrai qui la progressione.'));
    $('#x-readout').textContent = ''; $('#x-note').textContent = ''; return;
  }
  var x0 = pts[0].d, x1 = pts[pts.length - 1].d; if (pts.length === 1) { x0 = addDays(x0, -7); x1 = addDays(x1, 7); } else if (diffDays(x0, x1) < 7) x1 = addDays(x0, 7);
  var vs = pts.map(function (p) { return p.v; }), pad1 = (Math.max.apply(null, vs) - Math.min.apply(null, vs)) * 0.15 + (weighted ? 2 : 1);
  var dec = weighted ? 1 : timed ? 0 : 0;
  lineChart(svg, {
    h: window.innerWidth < 700 ? 190 : 240, hex: '#5FD6AC', x0: x0, x1: x1, ymin: Math.max(0, Math.min.apply(null, vs) - pad1), ymax: Math.max.apply(null, vs) + pad1, dec: 0,
    path: pts.map(function (p) { return { d: p.d, v: Math.round(p.v * 10) / 10 }; }), dots: pts.map(function (p) { return { d: p.d, v: Math.round(p.v * 10) / 10 }; }),
    hoverItems: function (xs, ys) {
      return pts.map(function (p) {
        var t = weighted ? 'massimale stimato ' + fmt(p.v, 1) + ' kg · carico più alto ' + fmt(p.top, p.top % 1 ? 1 : 0) + ' kg'
          : timed ? fmt(p.v, 0) + ' min' : 'serie migliore ' + fmt(p.v, 0) + ' rip · totale ' + fmt(p.top, 0) + ' rip';
        return { x: xs(p.d), y: ys(p.v), text: cap(fmtLong(p.d)) + ' · ' + cap(t) };
      });
    }
  });
  $('#x-readout').textContent = weighted ? 'Massimale stimato di ogni seduta (formula di Epley). Passa sul grafico per i dettagli.'
    : timed ? 'Minuti per seduta. Passa sul grafico per i dettagli.' : 'Ripetizioni della serie migliore in ogni seduta. Passa sul grafico per i dettagli.';
  var f = pts[0], l = pts[pts.length - 1], unit = weighted ? ' kg di massimale stimato' : timed ? ' min' : ' ripetizioni nella serie migliore';
  $('#x-note').textContent = pts.length > 1 ? 'Dalla prima all\'ultima seduta: ' + sgn(l.v - f.v, weighted ? 1 : 0) + unit + '.' : 'Una sola seduta registrata per questo esercizio.';
}

function addExerciseBlock() {
  var box = document.createElement('div'); box.className = 'ex-form';
  box.innerHTML = '<div class="row"><label class="f" style="flex:2 1 180px"><span>Esercizio</span><input type="text" class="wx-name" placeholder="es. Panca piana" required></label><button class="btn danger sm fit wx-del" type="button">Rimuovi</button></div><label class="f"><span>Serie</span><input type="text" class="wx-sets" placeholder="60x8 60x8 57,5x9"></label>';
  $('#w-exs').appendChild(box);
}
function parseSets(txt) {
  var out = [], re = /(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+)/gi, m;
  while ((m = re.exec(txt))) out.push({ kg: parseFloat(m[1].replace(',', '.')), reps: parseInt(m[2], 10) });
  return out;
}

/* ---------- ricette ---------- */
/* Reconcile explicit manual totals with whole recipe entries, without changing the energy model. */
var GJMealReconcile = (function () {
  var FIELDS = ['kcal', 'protein', 'carbs', 'fat'], MEAL_FIELDS = ['kcal', 'p', 'c', 'f'], EPS = [1.000001, 0.100001, 0.100001, 0.100001];
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function known(v) { return typeof v === 'number' && isFinite(v); }
  function totals(d) { var out = {}; FIELDS.forEach(function (k) { out[k] = known(d[k]) ? d[k] : null; }); return out; }
  function vector(d) { return FIELDS.map(function (k) { return known(d[k]) ? d[k] : null; }); }
  function same(a, b) { return a.every(function (v, i) { return Math.abs(v - b[i]) <= EPS[i]; }); }
  function removedVector(before, after) {
    var a = vector(before), b = vector(after);
    if (a.some(function (n) { return n == null; }) || b.some(function (n) { return n == null; })) return null;
    var out = a.map(function (v, i) { return v - b[i]; });
    return out.some(function (v, i) { return v < -EPS[i]; }) || !out.some(function (v, i) { return v > EPS[i]; }) ? null : out;
  }
  function match(day, ids, delta) {
    if (!delta) return { status: 'none', ids: [] };
    var rows = (day.meals || []).filter(function (m) { return ids.indexOf(m.id) >= 0; });
    if (rows.some(function (m) { return MEAL_FIELDS.some(function (k) { return !known(m[k]) || m[k] < 0; }); })) return { status: 'incomplete', ids: [] };
    rows = rows.filter(function (m) { return m.kcal > 0; }).sort(function (a, b) { return b.kcal - a.kcal; });
    if (rows.length > 20) return { status: 'limited', ids: [] };
    var found = [], nodes = 0, limited = false, suffix = [0];
    for (var i = rows.length - 1; i >= 0; i--) suffix.unshift(suffix[0] + rows[i].kcal);
    function visit(index, sum, picked) {
      if (++nodes > 50000) { limited = true; return; }
      if (found.length > 1 || limited || sum.some(function (n, j) { return n > delta[j] + EPS[j]; })) return;
      if (picked.length && same(sum, delta)) { found.push(picked.slice()); return; }
      if (index === rows.length || sum[0] + suffix[index] < delta[0] - EPS[0]) return;
      var row = rows[index];
      visit(index + 1, sum.map(function (n, j) { return n + row[MEAL_FIELDS[j]]; }), picked.concat(row.id));
      visit(index + 1, sum, picked);
    }
    visit(0, [0, 0, 0, 0], []);
    return limited ? { status: 'limited', ids: [] } : found.length === 1 ? { status: 'matched', ids: found[0] } : { status: found.length > 1 ? 'ambiguous' : 'unmatched', ids: [] };
  }
  function excludeKeepingTotals(day, ids, M) {
    var out = copy(day), goal = totals(day), removed = (out.meals || []).filter(function (m) { return ids.indexOf(m.id) >= 0; });
    if (!removed.length) return out;
    out.meals = (out.meals || []).filter(function (m) { return ids.indexOf(m.id) < 0; });
    out.manualMealArchive = (out.manualMealArchive || []).concat(removed.map(function (m) { return { reason: 'manual_total', meal: m }; }));
    return M.meals.setManualTotal(out, goal);
  }
  function reconcile(day, ids, M) {
    var correction = (day.meals || []).some(function (m) { return m.adjTotal && MEAL_FIELDS.some(function (k, i) { return known(m[k]) && m[k] < -EPS[i]; }); });
    if (!correction || !ids.length) return { day: day, status: 'none', ids: [], correction: correction };
    var sum = M.meals.total((day.meals || []).filter(function (m) { return !m.adjTotal; }));
    if (sum.partial && (sum.partial.protein || sum.partial.carbs || sum.partial.fat)) return { day: day, status: 'incomplete', ids: [], correction: true };
    var outcome = match(day, ids, removedVector(sum, day));
    return { day: outcome.status === 'matched' ? excludeKeepingTotals(day, outcome.ids, M) : day, ids: outcome.ids, status: outcome.status, correction: true };
  }
  function applyManual(day, target, ids, M) {
    var prior = reconcile(day, ids, M), current = prior.day;
    var active = ids.filter(function (id) { return (current.meals || []).some(function (m) { return m.id === id; }); });
    var outcome = match(current, active, removedVector(current, target));
    var base = outcome.status === 'matched' ? excludeKeepingTotals(current, outcome.ids, M) : current;
    return { day: M.meals.setManualTotal(base, target), ids: prior.ids.concat(outcome.ids), status: outcome.status };
  }
  return { reconcile: reconcile, applyManual: applyManual, excludeKeepingTotals: excludeKeepingTotals, totals: totals, match: match };
})();

function recipeDurationParts(total) {
  var m = Number(total); if (!isFinite(m) || m <= 0) return { hours: '', minutes: '' };
  return { hours: Math.floor(m / 60), minutes: m % 60 };
}
function recipeDurationLabel(total) {
  var p = recipeDurationParts(total); if (p.hours === '') return '';
  return (p.hours ? p.hours + ' h' : '') + (p.hours && p.minutes ? ' ' : '') + (p.minutes ? recipeNumber(p.minutes) + ' min' : '');
}
function recipeDurationFields(prefix) { return "<fieldset class=\"recipe-duration\"><legend><span aria-hidden=\"true\">◷</span> Tempo della ricetta</legend><div class=\"recipe-duration-inputs\"><label class=\"f\"><span>Ore</span><input id=\"" + prefix + "hours\" name=\"hours\" type=\"number\" min=\"0\" step=\"1\" inputmode=\"numeric\" placeholder=\"0\"></label><span class=\"recipe-duration-colon\" aria-hidden=\"true\">:</span><label class=\"f\"><span>Minuti</span><input id=\"" + prefix + "time\" name=\"time\" type=\"number\" min=\"0\" max=\"59\" step=\"1\" inputmode=\"numeric\" placeholder=\"00\"></label></div></fieldset>"; }
/* Recipe sort popover: native data value, custom accessible presentation. */
function bindRecipeSortMenu() {
  var shell = document.getElementById('recipe-sort-control'), trigger = document.getElementById('r-sort-trigger'), menu = document.getElementById('r-sort-menu'), select = document.getElementById('r-sort');
  if (!shell || !trigger || !menu || !select || shell.dataset.bound) return;
  shell.dataset.bound = 'true';
  var options = Array.from(menu.querySelectorAll('[role="option"]'));
  function sync() { options.forEach(function (b) { var selected = b.dataset.sortValue === select.value; b.setAttribute('aria-selected', String(selected)); if (selected) trigger.querySelector('[data-sort-label]').textContent = b.querySelector('b').textContent; }); }
  function close(focus) { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (focus) trigger.focus({ preventScroll: true }); }
  function open(focus) { sync(); menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); if (focus) (options.find(function (b) { return b.dataset.sortValue === select.value; }) || options[0]).focus({ preventScroll: true }); }
  trigger.addEventListener('click', function () { if (menu.hidden) open(false); else close(false); });
  trigger.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true); } if (e.key === 'Escape') close(true); });
  menu.addEventListener('click', function (e) { var b = e.target.closest('[data-sort-value]'); if (!b) return; select.value = b.dataset.sortValue; sync(); close(true); select.dispatchEvent(new Event('change', { bubbles: true })); });
  menu.addEventListener('keydown', function (e) { var i = options.indexOf(document.activeElement), n; if (e.key === 'Escape') { e.preventDefault(); close(true); return; } if (e.key === 'ArrowDown') n = (i + 1) % options.length; if (e.key === 'ArrowUp') n = (i + options.length - 1) % options.length; if (e.key === 'Home') n = 0; if (e.key === 'End') n = options.length - 1; if (n != null) { e.preventDefault(); options[n].focus(); } });
  document.addEventListener('pointerdown', function (e) { if (!shell.contains(e.target)) close(false); });
  shell.addEventListener('focusout', function (e) { if (e.relatedTarget && !shell.contains(e.relatedTarget)) close(false); });
  select.addEventListener('change', sync); sync();
}

/* Recipe cards and diary entries share an ID; each meal keeps its original nutrition. */
var RecipeUI = { dialog: null, recipeId: '', date: '', mode: '', origin: null, notice: '', undo: null, serial: 0 };
function recipeServings(r) { var n = Number(r.servings); return isFinite(n) && n >= 1 && Math.floor(n) === n ? n : null; }
function recipeNutrition(r, total) {
  var n = total ? recipeServings(r) : 1; if (!n) return null;
  function amount(k) { var v = r[k]; return v == null || v === '' || !isFinite(+v) || +v < 0 ? null : +v * n; }
  return { kcal: amount('kcal'), protein: amount('protein'), carbs: amount('carbs'), fat: amount('fat') };
}
function recipeNumber(n) { return fmt(n, Math.abs(n - Math.round(n)) < 0.000001 ? 0 : 1); }
function recipeNutritionPanels(r, preview) {
  var n = recipeServings(r), total = recipeNutrition(r, true), portion = recipeNutrition(r, false);
  function tile(title, value, caption, kind) {
    return '<section class="recipe-nutrition-tile ' + kind + '"><h4>' + title + '</h4>' + (value ? '<strong>' + fmt(value.kcal, 0) + '<small> kcal</small></strong><div class="recipe-nutrition-macros"><span>P <b>' + recipeNumber(value.protein) + ' g</b></span><span>C <b>' + recipeNumber(value.carbs) + ' g</b></span><span>G <b>' + recipeNumber(value.fat) + ' g</b></span></div>' : '<strong class="recipe-total-missing">Da completare</strong>') + '<p>' + caption + '</p></section>';
  }
  return '<div class="recipe-nutrition-pair' + (preview ? ' is-preview' : '') + '">' + tile('Totale ricetta', total, n ? (n === 1 ? 'La ricetta produce 1 porzione.' : 'La ricetta produce ' + fmt(n, 0) + ' porzioni.') : 'Indica quante porzioni produce la ricetta per calcolare il totale.', 'is-total')
    + tile('Per una porzione', portion, n ? '1/' + fmt(n, 0) + ' della ricetta.' : 'Valori per porzione già registrati.', 'is-portion') + '</div>';
}
function recipePreparationHTML(r) {
  var ing = r.ingredients || [], steps = r.steps || []; if (!ing.length && !steps.length) return '';
  return '<div class="recipe-preparation">' + (ing.length ? '<section class="recipe-prep-block"><h4>Ingredienti</h4><ul class="recipe-ingredients">' + ing.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></section>' : '')
    + (steps.length ? '<section class="recipe-prep-block"><h4>Procedimento</h4><ol class="recipe-steps">' + steps.map(function (s, i) { return '<li><span>' + esc(String(s).replace(new RegExp('^\\s*' + (i + 1) + '\\s*[.)]\\s*'), '')) + '</span></li>'; }).join('') + '</ol></section>' : '') + '</div>';
}
function recipeIdentity(r) {
  return { name: r.name || '', kcal: +r.kcal || 0, protein: +r.protein || 0, carbs: +r.carbs || 0, fat: +r.fat || 0 };
}
function recipeIdentities(r) { return [recipeIdentity(r)].concat(Array.isArray(r.diaryAliases) ? r.diaryAliases : []); }
function mealFromRecipe(r, portions, slot, recipeId) {
  var n = recipeNutrition(r, false);
  var meal = { slot: slot, name: r.name + (portions !== 1 ? ' ×' + fmt(portions, 2).replace(/,?0+$/, '') : ''), kcal: n.kcal == null ? null : Math.round(n.kcal * portions), p: n.protein == null ? null : round1(n.protein * portions), c: n.carbs == null ? null : round1(n.carbs * portions), f: n.fat == null ? null : round1(n.fat * portions) };
  if (recipeId) { meal.recipe = recipeId; meal.portions = portions; }
  return meal;
}
function recipeLegacyPortions(m, r) {
  if (!m || !m.id || m.recipe || m.srcKey || m.adj || m.adjTotal || typeof m.name !== 'string') return null;
  var portions = m.name === r.name ? 1 : null, prefix = r.name + ' ×';
  if (portions == null && m.name.indexOf(prefix) === 0) {
    var tail = m.name.slice(prefix.length);
    if (/^\d+(?:[.,]\d+)?$/.test(tail)) portions = Number(tail.replace(',', '.'));
  }
  if (!(portions > 0) || !isFinite(portions)) return null;
  var expected = mealFromRecipe(r, portions, m.slot);
  return ['kcal', 'p', 'c', 'f'].every(function (k) { return typeof m[k] === 'number' && isFinite(m[k]) && Math.abs(m[k] - expected[k]) < 0.000001; }) ? portions : null;
}
function recipeMealBelongs(m, id) {
  var r = state.recipes.get(id); if (!r) return false;
  if (!m || !m.id) return false;
  if (m.recipe) return m.recipe === id;
  if (!recipeIdentities(r).some(function (v) { return recipeLegacyPortions(m, v) != null; })) return false;
  var owners = 0;
  state.recipes.forEach(function (other) { if (recipeIdentities(other).some(function (v) { return recipeLegacyPortions(m, v) != null; })) owners++; });
  return owners === 1;
}
function recipeCandidateIds(day) {
  return (day.meals || []).filter(function (m) {
    if (!m || !m.id || m.adj || m.adjTotal) return false;
    if (m.recipe) return true;
    return Array.from(state.recipes.keys()).some(function (id) { return recipeMealBelongs(m, id); });
  }).map(function (m) { return m.id; });
}
function recipeReconciledView(day) {
  var cache = RecipeUI.mealView;
  if (cache && cache.raw === day && cache.recipes === state.recipes && cache.size === state.recipes.size && cache.serial === RecipeUI.serial) return cache.view;
  var view = GJMealReconcile.reconcile(day, recipeCandidateIds(day), GJM);
  RecipeUI.mealView = { raw: day, recipes: state.recipes, size: state.recipes.size, serial: RecipeUI.serial, view: view };
  return view;
}
function recipeDayNeedsReview(date) {
  var view = recipeReconciledView(state.days.get(date) || {});
  return view.correction && view.status !== 'matched' && recipeCandidateIds(view.day).length > 0;
}
function recipeDiaryMeals(id, date) {
  var day = recipeReconciledView(state.days.get(date) || {}).day;
  return (day.meals || []).filter(function (m) { return recipeMealBelongs(m, id); });
}
function applyManualMealTotals(day, totals) {
  RecipeUI.mealView = null;
  return GJMealReconcile.applyManual(day, totals, recipeCandidateIds(day), GJM).day;
}
function recipeDateLabel(date) { return date === todayStr() ? 'di oggi' : 'del ' + fmtDay(date); }
function recipeMessage(text) {
  RecipeUI.notice = text || '';
  var el = $('#r-message');
  if (!el) { el = document.createElement('div'); el.id = 'r-message'; el.className = 'recipe-message'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); $('#r-grid').before(el); }
  el.hidden = !RecipeUI.notice;
  el.innerHTML = '<span>' + esc(RecipeUI.notice) + '</span>' + (RecipeUI.undo ? '<button type="button" class="btn ghost sm" data-recipe-undo>Annulla rimozione</button>' : '');
}
/* D · copertina della ricetta: la foto se c'è, altrimenti il disegno scelto dal nome, su un fondo uguale per tutte */
function recipePhotoField(p) { return '<div class="f rf-photo" data-photo-field="' + p + '"><span>Foto della copertina (facoltativa)</span><div class="rf-photo-row"><span class="rf-photo-prev" aria-hidden="true"></span><label class="btn ghost sm rf-photo-pick">Scegli foto<input type="file" accept="image/*" data-recipe-photo="' + p + '" hidden></label><button type="button" class="linkbtn small" data-recipe-photo-del="' + p + '" hidden>Rimuovi</button></div><input type="hidden" id="' + p + 'photo"></div>'; }
function recipePhotoPreview(p) {
  var inp = document.getElementById(p + 'photo'); if (!inp) return; var wrap = inp.closest('.rf-photo'); if (!wrap) return;
  var prev = wrap.querySelector('.rf-photo-prev'), del = wrap.querySelector('[data-recipe-photo-del]'), v = inp.value;
  prev.style.backgroundImage = v ? 'url("' + v + '")' : ''; prev.classList.toggle('on', !!v); if (del) del.hidden = !v;
  var pick = wrap.querySelector('.rf-photo-pick'); if (pick && pick.firstChild && pick.firstChild.nodeType === 3) pick.firstChild.nodeValue = v ? 'Cambia foto' : 'Scegli foto';
}
document.addEventListener('change', function (e) {
  var f = e.target.closest && e.target.closest('input[data-recipe-photo]'); if (!f || !f.files || !f.files[0]) return;
  var p = f.dataset.recipePhoto, file = f.files[0], url = URL.createObjectURL(file), im = new Image();
  im.onload = function () {
    var W = 640, H = 480, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), r = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
    g.fillStyle = '#1C1C1E'; g.fillRect(0, 0, W, H); g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); URL.revokeObjectURL(url);
    var inp = document.getElementById(p + 'photo'); if (inp) { inp.value = c.toDataURL('image/jpeg', .72); recipePhotoPreview(p); }
  };
  im.onerror = function () { URL.revokeObjectURL(url); recipeMessage('Questa foto non si apre: prova con un\'altra immagine.'); };
  im.src = url; f.value = '';
});
document.addEventListener('click', function (e) { var b = e.target.closest('[data-recipe-photo-del]'); if (!b) return; e.preventDefault(); var inp = document.getElementById(b.dataset.recipePhotoDel + 'photo'); if (inp) { inp.value = ''; recipePhotoPreview(b.dataset.recipePhotoDel); } });
var RC_ICONS = [[/muffin|cupcake/, '🧁'], [/torta|cheesecake|crostat|dolce|tiramis/, '🍰'], [/biscott|cookie/, '🍪'], [/pancake|crêpe|crepe/, '🥞'], [/pollo|tacchin/, '🍗'], [/curry|riso|risott/, '🍛'], [/pasta|spaghett|penne|lasagn|gnocch/, '🍝'], [/pizza|focacc/, '🍕'], [/insalat|bowl|poke/, '🥗'], [/oats|avena|porridge|granola|yogurt/, '🥣'], [/uov|frittat|omelet/, '🍳'], [/salmon|tonno|pesce|merluzz|gamber/, '🐟'], [/manzo|carne|bistecc|burger|hamburger/, '🥩'], [/frullat|smoothie|shake|frappè/, '🥤'], [/zuppa|minestr|vellutat/, '🍲'], [/pane|toast|panin|wrap|piadin/, '🥪'], [/cioccolat|cacao|nutella/, '🍫'], [/frutt|banan|mela|fragol|mirtill/, '🍓']];
function recipeCover(r) {
  var n = (r.name || '').toLowerCase() + ' ' + (r.tags || []).join(' ').toLowerCase(), ic = '🍽️';
  for (var i = 0; i < RC_ICONS.length; i++) if (RC_ICONS[i][0].test(n)) { ic = RC_ICONS[i][1]; break; }
  var time = r.time ? '<em class="rc-time"><span aria-hidden="true">◷</span> ' + esc(recipeDurationLabel(r.time)) + '</em>' : '';
  /* solo immagini: una ricetta ripristinata da un backup non può portare altro nella pagina */
  return /^(data:image\/|https:\/\/)[^\s"'()<>\\]+$/.test(r.photo || '') ? '<span class="rc-cover has-photo" style="background-image:url(&quot;' + esc(r.photo) + '&quot;)">' + time + '</span>' : '<span class="rc-cover"><span class="rc-ic" aria-hidden="true">' + ic + '</span>' + time + '</span>';
}
function recipeCardSummary(r) {
  var one = recipeNutrition(r, false), kp = one.protein * 4, kc = one.carbs * 4, kf = one.fat * 9, tot = kp + kc + kf;
  var bar = tot > 0 && [one.protein, one.carbs, one.fat].every(function (v) { return v != null; }) ? '<span class="rc-mbar" aria-hidden="true"><i style="flex:' + kp + ';background:var(--prot)"></i><i style="flex:' + kc + ';background:var(--carb)"></i><i style="flex:' + kf + ';background:var(--fat)"></i></span>' : '';
  var macro = function (k, v, col) { return '<span style="--m:var(--' + col + ')">' + k + ' <b>' + fmt(v, 0) + '</b></span>'; };
  return recipeCover(r) + '<span class="rc-body"><span class="recipe-title" role="heading" aria-level="3">' + esc(r.name) + '</span><span class="rc-kcal"><b>' + fmt(one.kcal, 0) + '</b> kcal</span>' + bar + '<span class="rc-mac">' + macro('P', one.protein, 'prot') + macro('C', one.carbs, 'carb') + macro('G', one.fat, 'fat') + '</span></span>';
}
/* il giorno in cui aggiungere una ricetta: oggi, finché non se ne sceglie un altro in quella ricetta */
function recipeGiorno(id) { var g = (RecipeUI.giorni || {})[id]; return g && g <= todayStr() ? g : todayStr(); }
function recipeInDiaryHTML(id, date) {
  var meals = recipeDiaryMeals(id, date), review = recipeDayNeedsReview(date);
  return meals.length ? '<div class="recipe-in-diary"><span>' + (review ? meals.length + (meals.length === 1 ? ' voce da verificare' : ' voci da verificare') : (meals.length === 1 ? '1 voce nel diario ' : meals.length + ' voci nel diario ') + recipeDateLabel(date)) + '</span><button type="button" class="btn ghost sm" data-removerec="' + esc(id) + '">' + (review ? 'Controlla voci del diario' : 'Rimuovi dal diario ' + recipeDateLabel(date)) + '</button></div>' : '';
}
function renderRecipes() {
  RecipeUI.mealView = null;
  /* se il telefono ci scrive da solo la mail dell'account, non è una ricerca: si toglie */
  var campo = $('#r-search'), mail = window.GJ_backup ? GJ_backup.email() : ''; if (mail && campo.value.trim().toLowerCase() === mail.toLowerCase()) campo.value = '';
  var q = $('#r-search').value.trim().toLowerCase(), sort = $('#r-sort').value;
  var expanded = RecipeUI.expanded || (RecipeUI.expanded = {}), prepOpen = RecipeUI.prepOpen || (RecipeUI.prepOpen = {});
  $('#r-grid').querySelectorAll('[data-recipe-card]').forEach(function (card) { var id = card.dataset.recipeCard, d = card.querySelector('.recipe-expand'), p = card.querySelector('.recipe-prep-details'); if (d) expanded[id] = d.open; if (p) prepOpen[id] = p.open; });
  var all = Array.from(state.recipes.entries()).map(function (e) { return Object.assign({}, e[1], { id: e[0] }); });
  var tags = {}; all.forEach(function (r) { (r.tags || []).forEach(function (t) { tags[t] = 1; }); });
  $('#r-tags').innerHTML = Object.keys(tags).sort().map(function (t) { return '<button class="chip" data-tag="' + esc(t) + '" aria-pressed="' + (state.rTag === t) + '">' + esc(cap(t)) + '</button>'; }).join('');
  var list = all.filter(function (r) {
    if (state.rTag && (r.tags || []).indexOf(state.rTag) < 0) return false;
    return !q || (r.name + ' ' + (r.ingredients || []).join(' ')).toLowerCase().indexOf(q) >= 0;
  });
  list.sort(function (a, b) {
    if (sort === 'prot') return (b.protein || 0) - (a.protein || 0);
    if (sort === 'ratio') return ((b.protein || 0) / (b.kcal || 1)) - ((a.protein || 0) / (a.kcal || 1));
    if (sort === 'kcal') return (a.kcal || 0) - (b.kcal || 0);
    return a.name.localeCompare(b.name, 'it');
  });
  recipeMessage(RecipeUI.notice);
  if (!list.length) {
    $('#r-grid').innerHTML = '<div class="panel empty" style="grid-column:1/-1">' + (all.length ? 'Nessuna ricetta corrisponde ai filtri.' : 'Il ricettario è vuoto. Apri «Nuova ricetta» per inserire ingredienti, procedimento e valori nutrizionali. Poi potrai aggiungerla al diario.') + '</div>';
    return;
  }
  $('#r-grid').innerHTML = list.map(function (r) {
    var date = recipeGiorno(r.id), total = recipeNutrition(r, true), shown = total || recipeNutrition(r, false), preparation = recipePreparationHTML(r);
    return '<article class="panel rcard recipe-compact" data-recipe-card="' + esc(r.id) + '"><details class="recipe-expand"' + (expanded[r.id] ? ' open' : '') + '><summary class="recipe-summary rc2">' + recipeCardSummary(r) + '</summary><div class="recipe-full">'
      + ((r.tags || []).length || r.example ? '<div class="tags">' + (r.tags || []).map(function (t) { return '<span class="chip">' + esc(cap(t)) + '</span>'; }).join('') + (r.example ? '<span class="chip warn">Valori indicativi</span>' : '') + '</div>' : '')
      + recipeNutritionPanels(r, false)
      + (preparation ? '<details class="recipe-prep-details"' + (prepOpen[r.id] ? ' open' : '') + '><summary>Ingredienti e procedimento</summary>' + preparation + '</details>' : '')
      + '<div class="rc-add"><label class="f">Porzioni da aggiungere<input data-por type="number" step="0.25" min="0.25" value="1" inputmode="decimal"></label><label class="f">Pasto<select data-slot>' + ['Colazione', 'Pranzo', 'Cena', 'Spuntino'].map(function (s) { return '<option' + (s === 'Pranzo' ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label><label class="f rc-giorno">Giorno<input type="date" data-rgiorno value="' + date + '" max="' + todayStr() + '"></label>'
      + '<button type="button" class="btn sm" data-addrec="' + esc(r.id) + '">Aggiungi al diario ' + recipeDateLabel(date) + '</button></div>'
      + recipeInDiaryHTML(r.id, date)
      + '<div class="recipe-card-actions"><button type="button" class="btn ghost sm" data-editrec="' + esc(r.id) + '">Modifica ricetta</button><button type="button" class="btn danger sm" data-delrec="' + esc(r.id) + '">' + (state.delArm === r.id ? 'Conferma eliminazione' : 'Elimina ricetta') + '</button></div></div></details></article>';
  }).join('');
}
function recipeEditorFields() {
  function field(label, name, type, extra) { return '<label class="f"><span>' + label + '</span><input id="re-' + name + '" name="' + name + '" type="' + type + '" ' + (extra || '') + '></label>'; }
  return '<div class="recipe-editor-grid">' + field('Nome', 'name', 'text', 'required maxlength="300" class="recipe-name"') + recipePhotoField('re-')
    + field('Etichette, separate da virgola', 'tags', 'text', 'placeholder="colazione, alto proteico"') + recipeDurationFields('re-')
    + '</div><div class="recipe-basis-fields">' + field('Porzioni ottenute dalla ricetta', 'servings', 'number', 'min="1" step="1" inputmode="numeric" placeholder="es. 10 muffin"') + '<label class="f"><span>Valori che stai inserendo</span><select id="re-basis" name="basis"><option value="total">Totale ricetta</option><option value="portion">Per una porzione</option></select></label></div><div class="recipe-form-heading" id="re-nutrition-heading">Valori nutrizionali</div><div class="recipe-nutrients">' + field('Calorie (kcal)', 'kcal', 'number', 'required min="0" step="any" inputmode="decimal"')
    + field('Proteine (g)', 'p', 'number', 'min="0" step="any" inputmode="decimal"') + field('Carboidrati (g)', 'c', 'number', 'min="0" step="any" inputmode="decimal"') + field('Grassi (g)', 'f', 'number', 'min="0" step="any" inputmode="decimal"')
    + '</div><div id="re-nutrition-preview" class="recipe-form-preview"></div><label class="f"><span>Ingredienti, uno per riga</span><textarea id="re-ing" name="ing" rows="5"></textarea></label><label class="f"><span>Procedimento, un passaggio per riga</span><textarea id="re-steps" name="steps" rows="5"></textarea></label>';
}
function recipeDialog() {
  if (RecipeUI.dialog) return RecipeUI.dialog;
  var el = document.createElement('dialog'); el.id = 'recipe-dialog'; el.className = 'recipe-dialog'; el.setAttribute('aria-labelledby', 'recipe-dialog-title');
  $('#tab-ricette').appendChild(el); RecipeUI.dialog = el;
  el.addEventListener('click', function (e) {
    if (e.target === el || e.target.closest('[data-recipe-close]')) { recipeCloseDialog(); return; }
    var b = e.target.closest('[data-recipe-remove-meal]'); if (b) recipeRemoveEntry(RecipeUI.recipeId, RecipeUI.date, b.dataset.recipeRemoveMeal, b.dataset.keepTotals === 'true');
  });
  el.addEventListener('cancel', function (e) { e.preventDefault(); recipeCloseDialog(); });
  el.addEventListener('submit', function (e) { e.preventDefault(); if (RecipeUI.mode === 'edit') recipeSaveEditor(); });
  el.addEventListener('input', function () { if (RecipeUI.mode === 'edit') recipeRefreshNutritionForm('re-'); });
  el.addEventListener('change', function () { if (RecipeUI.mode === 'edit') recipeRefreshNutritionForm('re-'); });
  return el;
}
function recipeCloseDialog() {
  var el = RecipeUI.dialog; if (!el) return;
  if (el.close) el.close(); else el.removeAttribute('open');
  document.documentElement.classList.remove('recipe-dialog-open'); RecipeUI.serial++; RecipeUI.mode = '';
  var focus = RecipeUI.origin;
  if (!focus || !document.contains(focus)) focus = Array.from($('#r-grid').querySelectorAll('[data-editrec],[data-removerec],[data-addrec]')).find(function (b) { return b.dataset.editrec === RecipeUI.recipeId || b.dataset.removerec === RecipeUI.recipeId || b.dataset.addrec === RecipeUI.recipeId; });
  if (focus && focus.focus) focus.focus({ preventScroll: true });
}
function recipeOpenDialog(mode, id, trigger, date) {
  var r = state.recipes.get(id); if (!r) return;
  var el = recipeDialog(); RecipeUI.mode = mode; RecipeUI.recipeId = id; RecipeUI.date = date || recipeGiorno(id); RecipeUI.origin = trigger; RecipeUI.serial++;
  var body = mode === 'edit' ? '<p class="recipe-editor-note">Le modifiche valgono per le prossime aggiunte al diario. I pasti già registrati mantengono i loro valori.</p>' + recipeEditorFields() : recipeRemovalHTML(id, RecipeUI.date);
  el.innerHTML = '<form class="recipe-dialog-layout"><header><div><span class="recipe-dialog-kicker">' + (mode === 'edit' ? 'IL TUO RICETTARIO' : 'DIARIO · ' + esc(fmtDay(RecipeUI.date))) + '</span><h2 id="recipe-dialog-title">' + (mode === 'edit' ? 'Modifica ricetta' : 'Rimuovi dal diario') + '</h2></div><button type="button" class="recipe-dialog-close" data-recipe-close aria-label="Chiudi">×</button></header><div class="recipe-dialog-content">' + (mode === 'remove' ? '<h3>' + esc(r.name) + '</h3>' : '') + body + '</div><footer><p class="recipe-save-status" role="status" aria-live="polite"></p><button type="button" class="btn ghost" data-recipe-close>' + (mode === 'edit' ? 'Annulla' : 'Chiudi') + '</button>' + (mode === 'edit' ? '<button type="submit" class="btn" data-recipe-save>Salva modifiche</button>' : '') + '</footer></form>';
  if (mode === 'edit') {
    var servings = recipeServings(r), basis = servings && r.nutritionBasis === 'total' ? 'total' : 'portion', values = recipeNutrition(r, basis === 'total');
    var duration = recipeDurationParts(r.time);
    var vals = { name: r.name, tags: (r.tags || []).join(', '), hours: duration.hours, time: duration.minutes, servings: servings, basis: basis, kcal: values.kcal, p: values.protein, c: values.carbs, f: values.fat, ing: (r.ingredients || []).join('\n'), steps: (r.steps || []).join('\n') };
    Object.keys(vals).forEach(function (k) { $('#re-' + k, el).value = vals[k] == null ? '' : vals[k]; });
    var phIn = $('#re-photo', el); if (phIn) { phIn.value = r.photo || ''; recipePhotoPreview('re-'); }
    recipeRefreshNutritionForm('re-');
  }
  document.documentElement.classList.add('recipe-dialog-open');
  if (!el.open) { if (el.showModal) el.showModal(); else el.setAttribute('open', ''); }
  var focus = mode === 'edit' ? $('#re-name', el) : $('[data-recipe-remove-meal]', el); if (focus && focus.focus) focus.focus({ preventScroll: true });
}
function recipeRemovalHTML(id, date) {
  var meals = recipeDiaryMeals(id, date), review = recipeDayNeedsReview(date);
  return '<p class="recipe-editor-note">' + (review ? 'Hai corretto il totale a mano. Se avevi già sottratto questa voce dalle calorie e dai macro, scegli «Già tolta dal totale» per non sottrarla di nuovo.' : 'Scegli la voce da rimuovere. Verranno sottratti i valori registrati per quella porzione.') + '</p><div class="recipe-removal-list">' + meals.map(function (m) {
    return '<div class="recipe-removal-row"><div><span class="recipe-meal-slot">' + esc(m.slot || 'Pasto') + '</span><b>' + esc(m.name || '') + '</b><span class="recipe-meal-values">' + fmt(m.kcal, 0) + ' kcal · P ' + fmt(m.p, 1) + ' g · C ' + fmt(m.c, 1) + ' g · G ' + fmt(m.f, 1) + ' g</span></div><div class="recipe-removal-actions"><button type="button" class="btn ghost sm" data-recipe-remove-meal="' + esc(m.id) + '">' + (review ? 'Rimuovi e sottrai' : 'Rimuovi') + '</button>' + (review ? '<button type="button" class="btn ghost sm" data-recipe-remove-meal="' + esc(m.id) + '" data-keep-totals="true">Già tolta dal totale</button>' : '') + '</div></div>';
  }).join('') + '</div>';
}
function recipeReadNutrition(prefix) {
  var value = function (k) { var el = $('#' + prefix + k); return el && el.value != null ? String(el.value).trim() : ''; };
  var number = function (k) { var s = value(k); return s === '' ? null : Number(s.replace(',', '.')); };
  var basis = value('basis') === 'total' ? 'total' : 'portion', rawServings = value('servings'), servings = rawServings ? number('servings') : null;
  if (rawServings && (!isFinite(servings) || servings < 1 || Math.floor(servings) !== servings)) throw Error('Indica un numero intero di porzioni, da 1 in su.');
  if (basis === 'total' && !servings) throw Error('Indica quante porzioni produce la ricetta per ricavare i valori di una porzione.');
  if (!value('kcal') || ['kcal', 'p', 'c', 'f'].some(function (k) { return !isFinite(number(k)) || number(k) < 0; })) throw Error('Controlla calorie e macro: usa valori validi, da zero in su.');
  var divisor = basis === 'total' ? servings : 1;
  var perPortion = function (k) { var n = number(k); return n == null ? null : n / divisor; };
  return { kcal: perPortion('kcal'), protein: perPortion('p'), carbs: perPortion('c'), fat: perPortion('f'), servings: servings, nutritionBasis: basis };
}
function recipeRefreshNutritionForm(prefix) {
  var preview = $('#' + prefix + 'nutrition-preview'), heading = $('#' + prefix + 'nutrition-heading'), basis = $('#' + prefix + 'basis');
  if (heading) heading.textContent = basis && basis.value === 'total' ? 'Valori totali della ricetta' : 'Valori per una porzione';
  if (!preview) return;
  try { preview.innerHTML = recipeNutritionPanels(recipeReadNutrition(prefix), true); }
  catch (err) { preview.innerHTML = '<p class="recipe-portion-hint">' + esc(err.message) + '</p>'; }
}
function recipeReadFields(prefix) {
  var value = function (k) { return $('#' + prefix + k).value.trim(); };
  var name = value('name'); if (!name) throw Error('Inserisci il nome della ricetta.');
  var hours = value('hours') === '' ? 0 : Number(value('hours').replace(',', '.')), minutes = value('time') === '' ? 0 : Number(value('time').replace(',', '.'));
  if (!Number.isSafeInteger(hours) || hours < 0 || !Number.isInteger(minutes) || minutes < 0 || minutes > 59 || !Number.isSafeInteger(hours * 60 + minutes)) throw Error('Controlla la durata: ore intere da zero in su e minuti da 0 a 59.');
  var time = hours * 60 + minutes;
  var lines = function (k) { return value(k).split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
  var phEl = document.getElementById(prefix + 'photo'), photo = phEl ? phEl.value : '';
  return Object.assign({ name: name, tags: value('tags').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean), time: time, ingredients: lines('ing'), steps: lines('steps') }, photo ? { photo: photo } : phEl && prefix === 're-' ? { photo: null } : {}, recipeReadNutrition(prefix));
}
function recipeUpdatedData(old, fields) {
  var next = Object.assign({}, old, fields), previous = recipeIdentity(old), current = recipeIdentity(next);
  var aliases = (old.diaryAliases || []).slice();
  if (JSON.stringify(previous) !== JSON.stringify(current) && !aliases.some(function (x) { return JSON.stringify(x) === JSON.stringify(previous); })) aliases.push(previous);
  if (aliases.length) next.diaryAliases = aliases;
  return next;
}
function recipeSaveEditor() {
  var id = RecipeUI.recipeId, old = state.recipes.get(id), el = RecipeUI.dialog, msg = $('.recipe-save-status', el), button = $('[data-recipe-save]', el), serial = RecipeUI.serial;
  if (!old) { msg.textContent = 'Questa ricetta non è più nel ricettario.'; return; }
  if (button.disabled) return;
  var data; try { data = recipeUpdatedData(old, recipeReadFields('re-')); } catch (err) { msg.textContent = err.message; return; }
  button.disabled = true; msg.textContent = 'Salvataggio…'; state.recipes.set(id, data); renderAll();
  Promise.resolve(saveDoc('recipes/' + id, data)).then(function () {
    if (RecipeUI.serial !== serial) return;
    RecipeUI.undo = null; recipeMessage('Ricetta aggiornata.'); recipeCloseDialog();
  }, function (err) {
    if (RecipeUI.serial !== serial) return;
    button.disabled = false; msg.textContent = err && err.code === 'queued' ? 'Modifica salvata sul dispositivo, in attesa di sincronizzazione.' : 'Salvataggio non riuscito. I campi restano qui: puoi riprovare.';
  });
}
function recipeRemoveEntry(id, date, mealId, keepTotals) {
  var entry = recipeDiaryMeals(id, date).find(function (m) { return m.id === mealId; }); if (!entry) return;
  var before = state.days.get(date) || {}, saved = JSON.parse(JSON.stringify(entry)), kcalState = before.st && before.st.kcal;
  RecipeUI.undo = { date: date, meal: saved, archiveId: saved.id, kcalState: kcalState, keepTotals: !!keepTotals };
  var result = keepTotals ? saveDay(date, function (d) { var n = GJMealReconcile.excludeKeepingTotals(recipeReconciledView(d).day, [mealId], GJM); Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n); }) : removeMeal(date, mealId);
  recipeMessage(keepTotals ? 'Voce scollegata: calorie e macro restano quelli che hai corretto.' : 'Voce rimossa dal diario ' + recipeDateLabel(date) + '.'); renderRecipes();
  if (RecipeUI.mode === 'remove') {
    if (!recipeDiaryMeals(id, date).length) recipeCloseDialog();
    else { var content = $('.recipe-dialog-content', RecipeUI.dialog), r = state.recipes.get(id); content.innerHTML = '<h3>' + esc(r.name) + '</h3>' + recipeRemovalHTML(id, date); var nextButton = $('[data-recipe-remove-meal]', content); if (nextButton) nextButton.focus({ preventScroll: true }); }
  }
  Promise.resolve(result).catch(function (err) { recipeMessage(err && err.code === 'queued' ? 'Rimozione salvata sul dispositivo, in attesa di sincronizzazione.' : 'Rimozione non confermata. Controlla lo stato della sincronizzazione.'); });
}
function recipeUndoRemoval() {
  var undo = RecipeUI.undo; if (!undo) return; RecipeUI.undo = null;
  var sameId = ((state.days.get(undo.date) || {}).meals || []).find(function (m) { return m.id === undo.meal.id; });
  if (sameId) {
    if (['name', 'slot', 'recipe', 'portions', 'kcal', 'p', 'c', 'f'].every(function (k) { return sameId[k] === undo.meal[k]; })) { recipeMessage('La voce è già presente nel diario.'); return; }
    delete undo.meal.id; // Another entry may legitimately reuse a removed meal ID.
  }
  var result = saveDay(undo.date, function (d) {
    var target = GJMealReconcile.totals(d), n = GJM.meals.add(d, undo.meal);
    if (undo.keepTotals) { n = GJM.meals.setManualTotal(n, target); if (n.manualMealArchive) { var last = n.manualMealArchive.map(function (x) { return x.meal && x.meal.id; }).lastIndexOf(undo.archiveId); if (last >= 0) n.manualMealArchive.splice(last, 1); } }
    Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n);
    if (undo.kcalState && (!d.st || !d.st.kcal)) { d.st = Object.assign({}, d.st || {}); d.st.kcal = undo.kcalState; }
  });
  recipeMessage('Rimozione annullata.'); renderRecipes();
  Promise.resolve(result).catch(function () { recipeMessage('Ripristino in attesa di conferma: controlla la sincronizzazione.'); });
}
function bindRecipes() {
  bindRecipeSortMenu();
  $('#r-form').addEventListener('input', function () { recipeRefreshNutritionForm('rf-'); });
  $('#r-form').addEventListener('change', function () { recipeRefreshNutritionForm('rf-'); });
  $('#r-search').addEventListener('input', renderRecipes); $('#r-search').addEventListener('change', renderRecipes); $('#r-sort').addEventListener('change', renderRecipes);
  $('#r-tags').addEventListener('click', function (e) { var b = e.target.closest('[data-tag]'); if (!b) return; state.rTag = state.rTag === b.dataset.tag ? '' : b.dataset.tag; renderRecipes(); });
  /* si aggiorna solo quello che dipende dal giorno: il calendario del telefono è ancora aperto e la casella deve restare quella */
  $('#r-grid').addEventListener('change', function (e) {
    var g = e.target.closest('[data-rgiorno]'); if (!g) return; var card = g.closest('.rcard'), id = card.dataset.recipeCard, vecchio = $('.recipe-in-diary', card);
    (RecipeUI.giorni || (RecipeUI.giorni = {}))[id] = g.value; $('[data-addrec]', card).textContent = 'Aggiungi al diario ' + recipeDateLabel(recipeGiorno(id));
    if (vecchio) vecchio.remove(); $('.rc-add', card).insertAdjacentHTML('afterend', recipeInDiaryHTML(id, recipeGiorno(id)));
  });
  $('#r-grid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-addrec],[data-editrec],[data-removerec],[data-delrec]'); if (!b) return;
    if (b.hasAttribute('data-editrec')) { recipeOpenDialog('edit', b.dataset.editrec, b); return; }
    if (b.hasAttribute('data-removerec')) { if (recipeDiaryMeals(b.dataset.removerec, recipeGiorno(b.dataset.removerec)).length) recipeOpenDialog('remove', b.dataset.removerec, b); return; }
    if (b.hasAttribute('data-addrec')) {
      var r = state.recipes.get(b.dataset.addrec), card = b.closest('.rcard'), raw = $('[data-por]', card).value, portions = Number(raw.replace(',', '.')), date = recipeGiorno(b.dataset.addrec);
      if (!r) return;
      if (!isFinite(portions) || portions < 0.25 || Math.abs(portions * 4 - Math.round(portions * 4)) > 0.000001) { recipeMessage('Inserisci una porzione valida: 0,25, 0,5, 0,75, 1…'); $('[data-por]', card).focus(); return; }
      RecipeUI.undo = null; var result = addMeal(date, mealFromRecipe(r, portions, $('[data-slot]', card).value, b.dataset.addrec)); recipeMessage('Ricetta aggiunta al diario ' + recipeDateLabel(date) + '.'); renderRecipes();
      Promise.resolve(result).catch(function (err) { recipeMessage(err && err.code === 'queued' ? 'Aggiunta salvata sul dispositivo, in attesa di sincronizzazione.' : 'Aggiunta non confermata. Controlla lo stato della sincronizzazione.'); }); return;
    }
    var id = b.dataset.delrec;
    if (state.delArm !== id) { state.delArm = id; renderRecipes(); return; }
    state.delArm = ''; state.recipes.delete(id); renderAll();
    Promise.resolve(deleteDoc('recipes/' + id)).catch(function () { recipeMessage('Eliminazione in attesa di conferma: controlla la sincronizzazione.'); });
  });
  $('#r-form').addEventListener('submit', function (e) {
    e.preventDefault(); var data; try { data = recipeReadFields('rf-'); } catch (err) { recipeMessage(err.message); return; }
    var id = slug(data.name) + '-' + Date.now().toString(36) + '-' + (++RecipeUI.serial).toString(36);
    state.recipes.set(id, data); RecipeUI.undo = null; var result = saveDoc('recipes/' + id, data); renderAll(); e.target.reset(); recipePhotoPreview('rf-'); var cb = e.target.closest('details'); if (cb) cb.open = false; recipeRefreshNutritionForm('rf-'); recipeMessage('Ricetta aggiunta al ricettario.');
    Promise.resolve(result).catch(function () { recipeMessage('Ricetta salvata sul dispositivo: controlla lo stato della sincronizzazione.'); });
  });
  $('#tab-ricette').addEventListener('click', function (e) { if (e.target.closest('[data-recipe-undo]')) recipeUndoRemoval(); });
  window.addEventListener('hashchange', function () { if (RecipeUI.mode && location.hash !== '#ricette') recipeCloseDialog(); });
}

