/* ---------- Progressi: peso, calorie, settimane, curiosità. Il giorno è un foglio (06-giorno.js) ---------- */
function dviewVero(v) { return v === 'settimana' ? 'storico' : /^(peso|calorie|storico|curiosita)$/.test(v || '') ? v : 'peso'; }
function applyDview(anim) {
  if (!state.dview) { var ultima = ''; try { ultima = localStorage.getItem('ml-dview'); } catch (e) {} state.dview = dviewVero(ultima); }
  $$('.dviews [data-dview]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.dview === state.dview ? 'true' : 'false'); });
  (function () { var on = document.querySelector('.dviews [data-dview][aria-selected="true"]'), bar = on && on.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) { var l = on.offsetLeft - bar.offsetLeft, r = l + on.offsetWidth; if (l < bar.scrollLeft || r > bar.scrollLeft + bar.clientWidth) bar.scrollTo({ left: Math.max(0, l - (bar.clientWidth - on.offsetWidth) / 2), behavior: 'smooth' }); } })();
  $$('.dsec').forEach(function (sec) {
    var on = sec.dataset.dsec === state.dview, was = !sec.hidden;
    sec.hidden = !on;
    if (on && !was && anim) { sec.classList.remove('enter'); void sec.offsetWidth; sec.classList.add('enter'); }
  });
}
function setDview(v, go) {
  v = dviewVero(v); state.dview = v; try { localStorage.setItem('ml-dview', v); } catch (e) {}
  if (go && state.tab !== 'diario') { applyDview(false); show('diario'); }
  else { applyDview(true); renderAll(); if (go) try { window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); } catch (e) {} }
}
function bindDiary() {
  $$('.dviews [data-dview]').forEach(function (b) { b.addEventListener('click', function () { setDview(b.dataset.dview); }); });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-goview]'); if (!b) return; setDview(b.dataset.goview, true); });
  applyDview(false);
}
function bindRules() {
  document.addEventListener('click', function (e) { var g = e.target.closest('[data-gorule]'); if (g) openRule(g.dataset.gorule); });
  $('#rules-q').addEventListener('input', renderRules);
  $('#rules-list').addEventListener('toggle', function (e) { var d = e.target; if (d.classList && d.classList.contains('rule')) { state.ruleOpen = state.ruleOpen || {}; state.ruleOpen[d.id.slice(5)] = d.open; } }, true);
  $('#rules-index').addEventListener('click', function (e) { var b = e.target.closest('[data-rg]'); if (!b) return; var g = $('#rg-' + b.dataset.rg); if (g) try { g.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (er) { g.scrollIntoView(); } });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-rule]'); if (!b) return; e.preventDefault(); openLocalExplanation(b); });
}

function renderInsights() {
  [function () { if (onScreen('energy-now')) renderCurrentEnergy(); }, renderAlerts, function () { if (onScreen('split-oggi')) renderSplitBox('split-oggi'); }, function () { if (onScreen('split-all')) renderSplitBox('split-all'); },
    renderFresh, function () { if (onScreen('tot-v')) renderTotal(); }, function () { if (onScreen('proj-cards')) renderProjection(); }].forEach(safeR);
}

/* ---------- render globale ---------- */
var pending = false;
function renderAll() {
  if (pending) return; pending = true;
  requestAnimationFrame(function () {
    pending = false; state.framing = true;
    safeR(computeModel); safeR(renderAspetto); if (onScreen('tab-dati')) { safeR(renderPeso); safeR(renderAccount); } safeR(renderHeader); safeR(function () { var np = $('#nav-phase'); if (np) np.textContent = phaseDayText() ? cap(phaseWord()) + ' · ' + phaseDayText() : cap(phaseWord()) + (S().goalWeight > 0 ? '\nobiettivo ' + fmt(S().goalWeight, 1) + '\u00a0kg' : ''); });
    [renderDash, function () { if (onScreen('d-stats')) renderDiary(); }, function () { if (onScreen('w-list')) renderWorkouts(); }, function () { if (onScreen('wk-muscles-list')) renderWeekMuscles(); },
      function () { if (onScreen('tab-corpo')) renderBody(); }, function () { if (onScreen('r-grid')) { renderRecipes(); renderSpesa(); } }, function () { if (onScreen('tab-dati')) renderSettings(); else { var pd = $('#tab-dati'); if (pd && !pd.dataset.pf) buildProfile(); } }].forEach(safeR);
    if (typeof renderMonthBanner === 'function') safeR(renderMonthBanner);
    if (state.tab === 'regole') safeR(renderRules);
    try { renderCurio(); } catch (e) {}
    try { renderExtras(); } catch (e) { console.error(e); }
    try { renderLayoutB(); } catch (e) { console.error(e); }
    try { dmPopupPresto(); } catch (e) { console.error(e); }
    try { lavoroPresto(); } catch (e) { console.error(e); }
    state.framing = false; state.renderedDay = todayStr();
    decorateHelpControls();
    /* le spiegazioni appena ridisegnate tornano subito dietro la «i», prima che la pagina si veda (niente lampo di testo) */
    try { ibScan(); } catch (e) {}
    clearTimeout(state.wideT); state.wideT = setTimeout(function () { try { markWideTables(); } catch (e) {} }, 60);
    if (intro && !intro.gone) { safeR(introText); if (loaded2.main && loaded2.piano && loaded2.migr && loaded2.days && loaded2.workouts) safeR(introData); }
    if (!document.documentElement.classList.contains('intro-on')) setTimeout(revealScan, 30);
  });
}

/* ---------- import ---------- */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  var first = text.split(/\r?\n/)[0] || '';
  var delim = [';', '\t', ','].map(function (d) { return [d, first.split(d).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
  var rows = [], row = [], cell = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); });
}
/* ---------- un solo lettore di numeri, per il modulo del giorno e per tutti gli import ----------
   «.» e «,» possono essere separatori delle migliaia o dei decimali. La regola:
   - con tutti e due («1.850,5», «1,850.5») l'ultimo è il decimale;
   - spazi, spazi stretti e apostrofi fra gruppi di 3 cifre sono migliaia («1 850», «1'850»);
   - lo stesso segno ripetuto («1.234.567») è migliaia;
   - un solo segno seguito da 1, 2 o più di 3 cifre è decimale («70,5», «1.85»);
   - un solo segno seguito da esattamente 3 cifre («1.850») è ambiguo: decide la colonna intera (se altre righe
     usano lo stesso segno come decimale, o l'altro), poi il tipo di dato (calorie, passi, ripetizioni e secondi
     sono interi: niente 3 decimali), poi l'intervallo plausibile. Se restano possibili tutte e due le letture,
     il risultato è «ambiguo» e l'import chiede quale sia giusta.
   Le unità scritte nella cella («1850 kcal», «120 g») si ignorano; due numeri nella stessa cella non si leggono. */
var NUM_KIND = {
  kcal: { int: 1, min: 0, max: 20000, u: 'kcal' }, steps: { int: 1, min: 0, max: 100000, u: 'passi' }, reps: { int: 1, min: 0, max: 1000, u: 'ripetizioni' }, sec: { int: 1, min: 0, max: 86400, u: 's' },
  weight: { min: 30, max: 300, u: 'kg' }, protein: { min: 0, max: 500, u: 'g' }, carbs: { min: 0, max: 1500, u: 'g' }, fat: { min: 0, max: 500, u: 'g' },
  sleepH: { min: 0, max: 20, u: 'h' }, kj: { int: 1, min: 0, max: 84000, u: 'kJ' }, energyAny: { int: 1, min: 0, max: 84000, u: '' }, weightLb: { min: 66, max: 660, u: 'lb' }, massAny: { min: 30, max: 660, u: '' }, kg: { min: 0, max: 1000, u: 'kg' }, lbs: { min: 0, max: 2200, u: 'lb' }, km: { min: 0, max: 500, u: 'km' }, any: { min: -1e12, max: 1e12, u: '' }
};
function numTokens(s) {
  s = String(s == null ? '' : s).trim(); if (!s) return [];
  s = s.replace(/(\d)[\s  '’](?=\d{3}(?!\d))/g, '$1');
  return (s.match(/-?\d[\d.,]*/g) || []).map(function (t) { return t.replace(/[.,]+$/, ''); });
}
function numSepInfo(t) {
  var d = (t.match(/\./g) || []).length, c = (t.match(/,/g) || []).length;
  if (d && c) return { dec: t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.' };
  if (!d && !c) return {};
  var sep = d ? '.' : ',', parts = t.replace(/^-/, '').split(sep);
  if (parts.length > 2) return { dec: sep === '.' ? ',' : '.' };
  if (parts[1].length !== 3 || /^0+$/.test(parts[0]) || parts[0].length > 3) return { dec: sep };
  return { amb: sep };
}
function numParse(t, dec) {
  var neg = t.charAt(0) === '-', s = neg ? t.slice(1) : t, th = dec === '.' ? ',' : '.';
  var ip = s.split(dec)[0], fp = s.split(dec).length > 2 ? null : s.split(dec)[1];
  if (fp === null || (fp !== undefined && !/^\d+$/.test(fp))) return null;
  var g = ip.split(th);
  if (g.length > 1 && (!/^\d{1,3}$/.test(g[0]) || g.slice(1).some(function (x) { return !/^\d{3}$/.test(x); }))) return null;
  var n = parseFloat(g.join('') + (fp !== undefined ? '.' + fp : ''));
  return isNaN(n) ? null : neg ? -n : n;
}
/* { v } valore letto (null se la cella è vuota) · { bad } non leggibile o fuori scala · { amb: [lettura decimale, lettura migliaia], sep } */
function readNum(s, kind, dec, first) {
  var K = NUM_KIND[kind] || NUM_KIND.any, toks = numTokens(s);
  if (!toks.length) return String(s == null ? '' : s).trim() ? { bad: true } : { v: null };
  if (toks.length > 1 && !first) return { bad: true };
  var t = toks[0], inf = numSepInfo(t), v;
  function ok(n) { return n != null && n >= K.min && n <= K.max; }
  if (inf.amb) {
    var a = numParse(t, inf.amb), b = numParse(t, inf.amb === '.' ? ',' : '.');
    if (dec) v = dec === inf.amb ? a : b;
    else if (K.int) v = b;                                     /* interi: «1.850» = milleottocentocinquanta */
    else { var oa = ok(a), ob = ok(b); if (oa && ob) return { amb: [a, b], sep: inf.amb }; v = oa ? a : ob ? b : null; }
  } else v = numParse(t, inf.dec || dec || '.');
  if (v == null || !ok(v)) return { bad: true };
  if (K.int) v = Math.round(v);
  return { v: v };
}
/* separatore decimale di una colonna intera: dai valori che non lasciano dubbi; null se nessuno lo dice o se si contraddicono */
function colDec(values) {
  var seen = {};
  values.forEach(function (x) { numTokens(x).slice(0, 1).forEach(function (t) { var i = numSepInfo(t); if (i.dec) seen[i.dec] = 1; }); });
  var k = Object.keys(seen); return k.length === 1 ? k[0] : null;
}
/* lettore di una colonna: decide il separatore una volta per tutte le righe e tiene i casi ambigui e quelli scartati */
function numCol(rows, c, kind, name, over) {
  if (c < 0) return null;
  var auto = colDec(rows.map(function (r) { return r[c]; })), dec = over || auto;
  var col = { c: c, kind: kind, name: name, dec: dec, by: over ? 'scelta' : auto ? 'dati' : 'tipo', amb: null, bad: 0, badEx: '', ex: null };
  col.get = function (r) {
    var x = readNum(r[c], kind, dec);
    if (x.amb) { if (!col.amb) col.amb = { raw: String(r[c]).trim(), a: x.amb[0], b: x.amb[1], sep: x.sep }; return null; }
    if (x.bad) { col.bad++; if (!col.badEx) col.badEx = String(r[c]).trim(); return null; }
    if (x.v != null && !col.ex && /[.,\s]/.test(String(r[c]).trim())) col.ex = { raw: String(r[c]).trim(), v: x.v };
    return x.v;
  };
  return col;
}
function numShow(v, kind) { var K = NUM_KIND[kind] || NUM_KIND.any; return (K.int ? fmt(v, 0) : String(Math.round(v * 1000) / 1000).replace('.', ',')) + (K.u && K.u !== 'passi' && K.u !== 'ripetizioni' ? ' ' + K.u : ''); }
/* righe dell'anteprima su come è stata letta ogni colonna di numeri, e domande sui casi ambigui */
function numColsInfo(cols) {
  var lines = [], amb = [];
  cols.forEach(function (col) {
    if (!col) return;
    if (col.amb) amb.push({ key: col.key, name: col.name, raw: col.amb.raw, opts: [{ dec: col.amb.sep, label: numShow(col.amb.a, col.kind) }, { dec: col.amb.sep === '.' ? ',' : '.', label: numShow(col.amb.b, col.kind) }] });
    if (col.ex) lines.push('«' + col.name + '»: «' + col.ex.raw + '» letto come ' + numShow(col.ex.v, col.kind) + (col.by === 'scelta' ? ' (come hai scelto)' : col.by === 'dati' ? ' (decimali con «' + col.dec + '», come nelle altre righe)' : NUM_KIND[col.kind].int ? ' (numero intero: il segno separa le migliaia)' : ''));
    if (col.bad) lines.push('«' + col.name + '»: ' + col.bad + (col.bad === 1 ? ' valore non letto perché fuori scala o illeggibile (' : ' valori non letti perché fuori scala o illeggibili (es. ') + '«' + col.badEx + '»): ' + (col.bad === 1 ? 'il giorno tiene' : 'quei giorni tengono') + ' il valore che aveva.');
  });
  return { lines: lines, amb: amb };
}
var MONTHMAP = { gen: 1, jan: 1, feb: 2, mar: 3, apr: 4, mag: 5, may: 5, giu: 6, jun: 6, lug: 7, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, ott: 10, oct: 10, nov: 11, dic: 12, dec: 12 };
function validYMD(y, m, d) { var dt = new Date(Date.UTC(+y, +m - 1, +d)); return dt.getUTCFullYear() === +y && dt.getUTCMonth() === +m - 1 && dt.getUTCDate() === +d; }
function parseAnyDate(s) {
  s = String(s || '').trim(); var m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/))) return validYMD(m[1],m[2],m[3]) && (!m[4] || (+m[4] < 24 && +m[5] < 60)) ? { d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? m[4] + m[5] : '0000', hasTime: !!m[4] } : null;
  if ((m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?:[, ]+(\d{1,2}):(\d{2}))?/))) return validYMD(m[3],m[2],m[1]) && (!m[4] || (+m[4] < 24 && +m[5] < 60)) ? { d: m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]), t: m[4] ? pad(+m[4]) + m[5] : '0000', hasTime: !!m[4] } : null;
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-zÀ-ú]{3})[A-Za-zÀ-ú]*\.?,?\s+(\d{4})(?:[, ]+(\d{1,2}):(\d{2}))?/))) {
    var mo = MONTHMAP[m[2].toLowerCase()]; if (mo && validYMD(m[3],mo,m[1]) && (!m[4] || (+m[4] < 24 && +m[5] < 60))) return { d: m[3] + '-' + pad(mo) + '-' + pad(+m[1]), t: m[4] ? pad(+m[4]) + m[5] : '0000', hasTime: !!m[4] };
  }
  return null;
}
function findCol(headers, pats) {
  for (var i = 0; i < headers.length; i++) for (var j = 0; j < pats.length; j++) if (headers[i].indexOf(pats[j]) >= 0) return i;
  return -1;
}
function parseHevyImportDate(value) {
  var text = value.trim();
  if (!text) return '';
  var parts = text.match(/^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})$/) || text.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!parts || !validYMD(parts[3], parts[2], parts[1])) return null;
  return parts[3] + '-' + pad(+parts[2]) + '-' + pad(+parts[1]);
}
function formatHevyImportDate(iso) { return iso ? iso.split('-').reverse().join('/') : ''; }
/* mostra quale filtro di data è attivo per i prossimi file di Hevy (quello salvato nel profilo) */
function renderHevyFilter() {
  var el = $('#hevy-filter'); if (!el) return;
  var from = state.hevyImportFrom;
  if (from === undefined) { el.hidden = false; el.className = 'hevy-filter off'; el.textContent = db ? 'Carico la data salvata nel profilo…' : 'Accedi al tuo account per impostare la data: viene salvata nel profilo e resta fissa finché non la cambi.'; return; }
  el.hidden = false;
  if (!from) { el.className = 'hevy-filter off'; el.innerHTML = '<b>Nessun filtro</b> · importa tutte le sedute del file'; return; }
  var mesi = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], d = from.split('-');
  el.className = 'hevy-filter on';
  el.innerHTML = '<b>Filtro attivo</b> · importa le sedute dal ' + (+d[2] === 1 ? '1°' : +d[2]) + ' ' + mesi[+d[1] - 1] + ' ' + d[0];
}
function planImport(text, ov, hevyFrom) {
  ov = ov || {};
  var rows = parseCSV(text);
  if (!rows.length) return { error: 'Il file è vuoto.' };
  if (parseAnyDate(rows[0][0])) return planHealth(rows, { d: 0, s: 1, sl: 2, b: 3 }, ov, ['passi', 'sonno', 'a letto']);
  if (rows.length < 2) return { error: 'Il file ha una sola riga.' };
  var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
  if (head.indexOf('exercise_title') >= 0) return planHevy(head, rows.slice(1), ov, hevyFrom);
  var cSl = findCol(head, ['sonno', 'sleep']);
  if (cSl >= 0 && findCol(head, ['calor', 'kcal', 'energ']) < 0) { var hc = { d: findCol(head, ['data', 'date', 'giorno']), s: findCol(head, ['passi', 'steps']), sl: cSl, b: findCol(head, ['letto', 'bed']) }; return planHealth(rows.slice(1), hc, ov, [rows[0][hc.s], rows[0][hc.sl], rows[0][hc.b]]); }
  return planYazio(head, rows.slice(1), ov, rows[0]);
}
/* ore: «7:30» oppure un numero di ore («7,5»), con il lettore comune */
function hoursCol(rows, c, name, over) {
  var col = numCol(rows, c, 'sleepH', name, over); if (!col) return null;
  var get = col.get;
  col.get = function (r) { var m = String(r[c] == null ? '' : r[c]).replace(/\s/g, '').match(/^(\d{1,2}):(\d{2})/); if (m) return +m[2] < 60 && +m[1] + (+m[2]) / 60 <= 20 ? +m[1] + (+m[2]) / 60 : null; return get(r); };
  return col;
}
function planHealth(rows, c, ov, names) {
  ov = ov || {};
  var map = new Map(), bad = 0;
  var cS = numCol(rows, c.s, 'steps', (names && names[0]) || 'passi', ov.s), cSl = hoursCol(rows, c.sl, (names && names[1]) || 'sonno', ov.sl), cB = hoursCol(rows, c.b, (names && names[2]) || 'a letto', ov.b);
  [cS, cSl, cB].forEach(function (x, i) { if (x) x.key = ['s', 'sl', 'b'][i]; });
  rows.forEach(function (r) {
    var dt = parseAnyDate(r[c.d]); if (!dt) { bad++; return; }
    var s = cS ? cS.get(r) : null, sl = cSl ? cSl.get(r) : null, b = cB ? cB.get(r) : null;
    map.set(dt.d, { steps: s > 0 ? s : null, sleep: sl > 0 ? sl : null, bed: b > 0 ? b : null });
  });
  var items = []; map.forEach(function (h, d) { items.push({ health: true, date: d, h: h }); });
  if (!items.length) return { error: 'Non riesco a leggere le date nel file.' };
  items.sort(function (x, y) { return x.date < y.date ? -1 : 1; });
  var nS = items.filter(function (i) { return i.h.steps; }).length, nSl = items.filter(function (i) { return i.h.sleep; }).length;
  var onlyBed = items.filter(function (i) { return !i.h.sleep && i.h.bed; }).length, info = numColsInfo([cS, cSl, cB]);
  var plan = { kind: 'Salute', items: items, amb: info.amb, text: 'Riconosciuto: file di Apple Salute.\n' + items.length + ' giorni dal ' + fmtShort(items[0].date) + ' al ' + fmtShort(items[items.length - 1].date) + '.\n' + nS + ' con i passi, ' + nSl + ' con il sonno.' + (onlyBed ? '\n' + onlyBed + ' notti hanno solo il tempo «a letto»: lo salvo come ore a letto, il sonno resta vuoto.' : '') + (bad ? '\n' + bad + ' righe ignorate (data non leggibile).' : '') };
  return importPreview(plan, info.lines);
}
function planHevy(head, rows, ov, from) {
  ov = ov || {};
  var ix = function (n) { return head.indexOf(n); };
  var cT = ix('title'), cS = ix('start_time'), cE = ix('exercise_title'), cK = ix('weight_kg'), cL = ix('weight_lbs'), cR = ix('reps'), cY = ix('set_type'), cEnd = ix('end_time'), cSec = ix('duration_seconds'), cKm = ix('distance_km'), cMi = ix('distance_miles');
  var dated = rows.map(function (row) { return { row: row, start: parseAnyDate(row[cS]) }; });
  var bad = dated.filter(function (entry) { return !entry.start; }).length;
  var included = dated.filter(function (entry) { return !entry.start || !from || entry.start.d >= from; });
  rows = included.map(function (entry) { return entry.row; });
  var nK = numCol(rows, cK, 'kg', 'weight_kg', ov.kg), nL = numCol(rows, cL, 'lbs', 'weight_lbs', ov.lbs), nR = numCol(rows, cR, 'reps', 'reps', ov.reps), nSec = numCol(rows, cSec, 'sec', 'duration_seconds', ov.sec), nKm = numCol(rows, cKm, 'km', 'distance_km', ov.km), nMi = numCol(rows, cMi, 'km', 'distance_miles', ov.mi);
  [[nK, 'kg'], [nL, 'lbs'], [nR, 'reps'], [nSec, 'sec'], [nKm, 'km'], [nMi, 'mi']].forEach(function (x) { if (x[0]) x[0].key = x[1]; });
  var map = new Map();
  included.forEach(function (entry) {
    var r = entry.row, dt = entry.start; if (!dt) return;
    var title = (r[cT] || '').trim() || 'Allenamento', id = dt.d + '_' + dt.t + '\u0001' + title;
    if (!map.has(id)) {
      /* durata vera della seduta: fine − inizio (se l'orario c'è ed è fra 5 minuti e 5 ore) */
      var en = cEnd >= 0 ? parseAnyDate(r[cEnd]) : null, dur = null;
      if (en && en.hasTime && dt.hasTime) { var mins = Math.round((new Date(+en.d.slice(0, 4), +en.d.slice(5, 7) - 1, +en.d.slice(8), +en.t.slice(0, 2), +en.t.slice(2)) - new Date(+dt.d.slice(0, 4), +dt.d.slice(5, 7) - 1, +dt.d.slice(8), +dt.t.slice(0, 2), +dt.t.slice(2))) / 60000); if (mins >= 5 && mins <= 300) dur = mins; }
      map.set(id, { date: dt.d, title: title, exercises: [], source: 'hevy', start: dt.hasTime ? dt.t.slice(0, 2) + ':' + dt.t.slice(2) : '', durMin: dur, _idx: Object.create(null) });
    }
    var w = map.get(id), name = (r[cE] || '').trim(); if (!name) return;
    if (w._idx[name] == null) { w._idx[name] = w.exercises.length; w.exercises.push({ name: name, sets: [] }); }
    var kg = nK ? nK.get(r) : null, lb = nL && kg == null ? nL.get(r) : null;
    if (kg == null) kg = lb == null ? 0 : Math.round(lb * GJM.units.KG_PER_LB * 100) / 100;
    var reps = nR ? nR.get(r) || 0 : 0;
    var type = cY >= 0 ? String(r[cY] || '').toLowerCase() : '';
    var set = { kg: kg, reps: reps }; if (type.indexOf('warm') >= 0) set.w = 1;
    var sec = nSec ? nSec.get(r) : null, km = nKm ? nKm.get(r) : null, miles = nMi && km == null ? nMi.get(r) : null;
    if (miles != null) km = miles * 1.609344;
    if (sec > 0) set.sec = Math.round(sec); if (km > 0) set.km = Math.round(km * 100) / 100;
    w.exercises[w._idx[name]].sets.push(set);
  });
  var byMin = {}, split = 0;
  map.forEach(function (v, k) { var m = k.split('\u0001')[0]; (byMin[m] = byMin[m] || []).push(k); });
  var slug = function (t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'seduta'; };
  var items = [];
  Object.keys(byMin).forEach(function (m) {
    var ks = byMin[m].sort(), used = new Set(); if (ks.length > 1) split += ks.length - 1;
    ks.forEach(function (k, i) {
      var v = map.get(k), prefix = 'workouts/' + m + (i ? '_' + slug(v.title) : ''), path = prefix, suffix = 2;
      while (used.has(path)) path = prefix + '_' + suffix++;
      used.add(path); delete v._idx; items.push({ path: path, data: v });
    });
  });
  if (!items.length) return { error: dated.length > included.length
    ? 'Nessuna seduta da importare a partire dal ' + fmtDay(from) + '.'
    : 'Non riesco a leggere le date delle sedute (colonna start_time).' };
  var dates = items.map(function (i) { return i.data.date; }).sort(); items.sort(function (a, b) { return a.path < b.path ? -1 : 1; });
  var info = numColsInfo([nK, nL, nR, nSec, nKm, nMi]);
  var plan = { kind: 'Hevy', items: items, amb: info.amb, text: 'Riconosciuto: export di Hevy.\n' + items.length + ' sedute dal ' + fmtShort(dates[0]) + ' al ' + fmtShort(dates[dates.length - 1]) + '.' + (split ? '\n' + split + (split === 1 ? ' seduta iniziata' : ' sedute iniziate') + ' nello stesso minuto di un\'altra con titolo diverso: salvate separatamente.' : '') + (bad ? '\n' + bad + ' righe ignorate (data non leggibile).' : '') + (cK < 0 && cL >= 0 ? '\nI carichi sono in libbre: li converto in kg.' : cK < 0 ? '\nAttenzione: il file non ha la colonna dei carichi, i pesi resteranno a 0.' : '') + '\nUltima seduta: ' + items[items.length - 1].data.title + '.' };
  plan.from = from || '';
  if (from) plan.text += '\nLimite del profilo: ' + fmtDay(from) + ' (incluso).';
  return importPreview(plan, info.lines);
}
var NUTR = ['kcal', 'protein', 'carbs', 'fat'];
function planYazio(head, rows, ov, rawHead) {
  ov = ov || {};
  var cD = findCol(head, ['date', 'data', 'giorno', 'datum', 'day']);
  var cK = findCol(head, ['calor', 'kcal', 'energ']), cP = findCol(head, ['protein', 'proteine', 'eiwei']), cC = findCol(head, ['carb', 'carbo', 'kohlen']), cF = findCol(head, ['fat', 'grass', 'fett']);
  var cW = findCol(head, ['weight', 'peso', 'gewicht']), cS = findCol(head, ['steps', 'passi', 'schritte']);
  if (cD < 0 || (cK < 0 && cP < 0 && cC < 0 && cF < 0 && cW < 0)) return { error: 'Formato non riconosciuto. Colonne trovate: ' + head.join(', ') + '. Mi servono almeno una colonna con la data e una con calorie, macro o peso.' };
  var nm = function (c) { return String((rawHead || head)[c] || '').trim(); };
  /* R02: l'unità viene dall'intestazione; se non c'è, dai valori e dal tuo peso. Nel dubbio chiedo prima di salvare. */
  var U = GJM.units, uK = ov.u_kcal || U.energyUnit(nm(cK)), uW = ov.u_weight || U.massUnit(nm(cW)), uAmb = [], uLines = [];
  var med = function (c, kind) { if (c < 0) return null; var l = []; rows.forEach(function (r) { var x = readNum(r[c], kind); if (x.v > 0) l.push(x.v); }); l.sort(function (a, b) { return a - b; }); return l.length ? l[Math.floor(l.length / 2)] : null; };
  if (cK >= 0 && !uK) {
    var mk = med(cK, 'energyAny');
    if (mk != null && mk > 6000) uAmb.push({ key: 'u_kcal', name: nm(cK), raw: fmt(mk, 0), unit: true, opts: [{ dec: 'kcal', label: fmt(mk, 0) + ' kcal' }, { dec: 'kJ', label: fmt(mk, 0) + ' kJ = ' + fmt(mk / U.KJ_PER_KCAL, 0) + ' kcal' }] });
    else { uK = 'kcal'; if (mk != null) uLines.push('«' + nm(cK) + '»: unità non scritta nell\'intestazione, letta come kcal (valore tipico ' + fmt(mk, 0) + ', plausibile come kcal). Se fossero kJ, rinomina la colonna con «kJ».'); }
  }
  if (cW >= 0 && !uW) {
    var mw = med(cW, 'massAny'), ref = (function () { var l = []; state.days.forEach(function (v) { if (v.weight > 0) l.push(+v.weight); }); if (!l.length && profileDoc().weight > 0) l.push(profileDoc().weight); l.sort(function (a, b) { return a - b; }); return l.length ? l[Math.floor(l.length / 2)] : null; })();
    var ratio = mw != null && ref ? mw / ref : null;
    if (mw != null && ((ratio != null && ratio > 1.8 && ratio < 2.7) || (ratio == null && mw > 140))) uAmb.push({ key: 'u_weight', name: nm(cW), raw: fmt(mw, 1), unit: true, opts: [{ dec: 'kg', label: fmt(mw, 1) + ' kg' }, { dec: 'lb', label: fmt(mw, 1) + ' lb = ' + fmt(mw * U.KG_PER_LB, 2) + ' kg' }], hint: ref ? 'il tuo peso nel diario è intorno a ' + fmt(ref, 1) + ' kg' : '' });
    else { uW = 'kg'; if (mw != null) uLines.push('«' + nm(cW) + '»: unità non scritta, letta come kg (valore tipico ' + fmt(mw, 1) + (ref ? ', vicino al tuo peso di ' + fmt(ref, 1) + ' kg' : '') + ').'); }
  }
  if (uK === 'kJ') uLines.push('«' + nm(cK) + '»: in kJ, convertite in kcal (÷ ' + String(U.KJ_PER_KCAL).replace('.', ',') + '). Il valore originale resta salvato nel giorno.');
  if (uW === 'lb') uLines.push('«' + nm(cW) + '»: in libbre, convertite in kg (× ' + String(U.KG_PER_LB).replace('.', ',') + '). Il valore originale resta salvato nel giorno.');
  var col = { kcal: numCol(rows, cK, uK === 'kJ' ? 'kj' : uK ? 'kcal' : 'energyAny', nm(cK), ov.kcal), protein: numCol(rows, cP, 'protein', nm(cP), ov.protein), carbs: numCol(rows, cC, 'carbs', nm(cC), ov.carbs), fat: numCol(rows, cF, 'fat', nm(cF), ov.fat), weight: numCol(rows, cW, uW === 'lb' ? 'weightLb' : uW ? 'weight' : 'massAny', nm(cW), ov.weight), steps: numCol(rows, cS, 'steps', nm(cS), ov.steps) };
  Object.keys(col).forEach(function (k) { if (col[k]) col[k].key = k; });
  var map = new Map(), bad = 0;
  rows.forEach(function (r) {
    var dt = parseAnyDate(r[cD]); if (!dt) { bad++; return; }
    /* ogni valore è presente o assente per conto suo: una colonna che manca, o una cella vuota, non scrive niente */
    var a = map.get(dt.d) || { kcal: null, protein: null, carbs: null, fat: null, weight: null, steps: null };
    NUTR.forEach(function (k) { var v = col[k] ? col[k].get(r) : null; if (v != null) { if (k === 'kcal' && uK === 'kJ') { a.kcalOrig = { v: (a.kcalOrig ? a.kcalOrig.v : 0) + v, unit: 'kJ', file: 'import' }; v = U.toKcal(v, 'kJ'); } a[k] = (a[k] || 0) + v; } });
    var w = col.weight ? col.weight.get(r) : null; if (w > 0) { if (uW === 'lb') { a.weightOrig = { v: w, unit: 'lb', file: 'import' }; w = Math.round(U.toKg(w, 'lb') * 100) / 100; } a.weight = w; }
    var s = col.steps ? col.steps.get(r) : null; if (s > 0) a.steps = s;
    map.set(dt.d, a);
  });
  var skipped = 0, items = [];
  map.forEach(function (a, d) {
    var cur = state.days.get(d) || {}, hasMeals = cur.meals && cur.meals.length, hasN = NUTR.some(function (k) { return a[k] != null; });
    items.push({ merge: true, path: 'days/' + d, date: d, a: a, keepNutrition: !!hasMeals });
    if (hasMeals && hasN) skipped++;
  });
  if (!items.length) return { error: 'Non riesco a leggere le date (colonna "' + head[cD] + '").' };
  items.sort(function (x, y) { return x.date < y.date ? -1 : 1; });
  var withK = items.filter(function (i) { return i.a.kcal != null; }).length, withW = items.filter(function (i) { return i.a.weight; }).length;
  var missing = NUTR.filter(function (k) { return !col[k]; }).map(function (k) { return { kcal: 'calorie', protein: 'proteine', carbs: 'carboidrati', fat: 'grassi' }[k]; });
  var info = numColsInfo([col.kcal, col.protein, col.carbs, col.fat, col.weight, col.steps]);
  if (uAmb.length) { info.amb = uAmb.concat(info.amb); }
  info.lines = uLines.concat(info.lines);
  var plan = { kind: 'Yazio', items: items, amb: info.amb, text: 'Letto come export di Yazio (formato interpretato dalle intestazioni: controlla i numeri qui sotto).\n' + items.length + ' giorni dal ' + fmtShort(items[0].date) + ' al ' + fmtShort(items[items.length - 1].date) + '.\n' + withK + ' con le calorie, ' + withW + ' con il peso.' + (missing.length ? '\nIl file non ha ' + missing.join(', ') + ': quei valori non li tocco.' : '') + (skipped ? '\n' + skipped + ' giorni hanno già i pasti inseriti a mano: le loro calorie e macro non vengono toccate.' : '') + (bad ? '\n' + bad + ' righe ignorate (data non leggibile).' : '') };
  return importPreview(plan, info.lines);
}
/* come verrà salvato un giorno: i valori nuovi e quelli che sostituiscono qualcosa di già presente */
var IMP_L = { kcal: ['calorie', 'kcal'], protein: ['proteine', 'protein'], carbs: ['carboidrati', 'carbs'], fat: ['grassi', 'fat'], weight: ['peso', 'weight'], steps: ['passi', 'steps'], sleepH: ['sonno', 'sleepH'], bedH: ['a letto', 'sleepH'] };
/* significato dei passi importati: quello scelto nell'anteprima, con la versione del contratto e l'origine */
function impStepsMeaning(next) { next.stepsSem = state.importStepsSem || 'totali_giornata'; next.stepsV = GJM.steps.CONTRACT; next.stepsSrc = 'import ' + ((state.importPlan && state.importPlan.kind) || 'file') + ' del ' + todayStr(); }
function importNext(it) {
  var cur = state.days.get(it.date) || {}, next = Object.assign({}, cur, { date: it.date });
  if (it.health) {
    if (it.h.steps) { next.steps = it.h.steps; impStepsMeaning(next); }
    if (it.h.sleep) next.sleepH = Math.round(it.h.sleep * 100) / 100;
    if (it.h.bed) next.bedH = Math.round(it.h.bed * 100) / 100;
  } else {
    if (!it.keepNutrition) NUTR.forEach(function (k) { if (it.a[k] != null) next[k] = k === 'kcal' ? Math.round(it.a[k]) : round1(it.a[k]); });
    if (!it.keepNutrition && it.a.kcal != null) { next.st = Object.assign({}, cur.st || {}, { kcal: it.complete ? (it.a.kcal > 0 ? 'completo' : 'zero_confermato') : 'da_confermare' }); }
    if (!it.keepNutrition && it.a.kcalOrig) next.orig = Object.assign({}, cur.orig || {}, { kcal: it.a.kcalOrig });
    if (it.a.weight) { next.weight = it.a.weight; if (next.wOk != null && next.wOk !== next.weight) delete next.wOk; }
    if (it.a.weightOrig) next.orig = Object.assign({}, next.orig || cur.orig || {}, { weight: it.a.weightOrig });
    if (it.a.steps) { next.steps = Math.round(it.a.steps); impStepsMeaning(next); }
  }
  return { cur: cur, next: next };
}
function impVal(k, v) { return k === 'sleepH' || k === 'bedH' ? fmtH(v) + ' h' : numShow(v, IMP_L[k][1]); }
function importPreview(plan, colLines) {
  var lines = [];
  if (colLines.length) lines.push('', 'Numeri letti:'), colLines.forEach(function (l) { lines.push('· ' + l); });
  if (plan.kind !== 'Hevy') {
    var changed = 0, chEx = '';
    plan.items.forEach(function (it) {
      var x = importNext(it);
      Object.keys(IMP_L).forEach(function (k) { if (x.cur[k] != null && x.next[k] != null && x.cur[k] !== x.next[k]) { changed++; if (!chEx) chEx = fmtShort(it.date) + ': ' + IMP_L[k][0] + ' ' + impVal(k, x.cur[k]) + ' → ' + impVal(k, x.next[k]); } });
    });
    lines.push('', 'Prime 3 righe come verranno salvate:');
    plan.items.slice(0, 3).forEach(function (it) {
      var x = importNext(it), parts = [];
      Object.keys(IMP_L).forEach(function (k) { if (x.next[k] != null && x.next[k] !== x.cur[k]) parts.push(IMP_L[k][0] + ' ' + impVal(k, x.next[k]) + (x.cur[k] != null ? ' (prima ' + impVal(k, x.cur[k]) + ')' : '')); });
      lines.push('· ' + fmtShort(it.date) + ': ' + (parts.length ? parts.join(', ') : 'niente da cambiare'));
    });
    lines.push(changed ? 'Valori già presenti che verrebbero sostituiti: ' + changed + ' (es. ' + chEx + ').' : 'Nessun valore già presente viene sostituito.');
  }
  if (plan.amb.length) lines.push('', 'Prima di importare scegli qui sotto come leggere ' + (plan.amb.length === 1 ? 'una colonna' : plan.amb.length + ' colonne') + '.');
  plan.text += lines.join('\n');
  return plan;
}
/* anteprima dell'import; con i casi ambigui il pulsante resta spento finché non si sceglie come leggerli */
function showImportPlan() {
  var prev = $('#imp-prev'), go = $('#imp-go'), amb = $('#imp-amb');
  var plan; try { plan = planImport(state.importText, state.importOv, state.hevyImportFrom); } catch (err) { plan = { error: 'Non riesco a leggere questo file.' }; }
  prev.hidden = false; amb.hidden = true; amb.innerHTML = '';
  if (plan.kind === 'Hevy' && db && state.hevyImportFrom === undefined) plan = { error: 'Attendi il caricamento delle impostazioni del profilo, poi seleziona di nuovo il file.' };
  if (plan.error) { prev.textContent = plan.error; go.hidden = true; state.importPlan = null; return; }
  prev.textContent = plan.text; state.importPlan = plan; go.hidden = false;
  go.textContent = 'Importa ' + (plan.kind === 'Hevy' ? plan.items.length + ' sedute' : plan.items.length + ' giorni');
  var stl = $('#imp-st-l'); if (stl) { stl.hidden = plan.kind !== 'Yazio'; $('#imp-st').checked = false; }
  var spl = $('#imp-steps-l'), hasSteps = plan.kind !== 'Hevy' && plan.items.some(function (it) { return (it.h && it.h.steps) || (it.a && it.a.steps); });
  if (spl) { spl.hidden = !hasSteps; $('#imp-steps').value = 'totali_giornata'; state.importStepsSem = 'totali_giornata'; }
  go.disabled = !!plan.amb.length;
  if (plan.amb.length) {
    amb.innerHTML = plan.amb.map(function (a) {
      return '<label class="f"><span>' + (a.unit ? 'Nella colonna «' + bkEsc(a.name) + '» manca l\'unità e un valore tipico è «' + bkEsc(a.raw) + '»' + (a.hint ? ' (' + bkEsc(a.hint) + ')' : '') + '. In che unità è?' : 'Nella colonna «' + bkEsc(a.name) + '» il valore «' + bkEsc(a.raw) + '» può voler dire due cose. Quale è giusta?') + '</span><select data-amb="' + bkEsc(a.key) + '"><option value="">Scegli…</option>'
        + a.opts.map(function (o) { return '<option value="' + bkEsc(o.dec) + '">' + bkEsc(o.label) + '</option>'; }).join('') + '</select></label>';
    }).join('');
    amb.hidden = false;
  }
}
document.addEventListener('change', function (e) { if (e.target && e.target.id === 'imp-steps') state.importStepsSem = e.target.value; });
/* il file di Hevy contiene tutte le sedute fino all'esportazione: dal primo all'ultimo giorno del file nessuna seduta manca */
function hevyCoverage(plan) {
  if (!state.piano || !planVersions().length) return;
  var ds = plan.items.map(function (i) { return i.data.date; }).sort(); if (!ds.length) return;
  var hv = JSON.parse(JSON.stringify(state.piano.hevy || {})), rs = hv.ranges || [], from = ds[0], to = ds[ds.length - 1];
  var keep = [], lo = from, hi = to;
  var prev = [];
  rs.forEach(function (r) { if (r.complete && r.from <= addDays(hi, 1) && (r.to || hi) >= addDays(lo, -1)) { if (r.from < lo) lo = r.from; if ((r.to || hi) > hi) hi = r.to || hi; prev = prev.concat(r.prev || [], [{ from: r.from, to: r.to, _k: r._k || null }]); } else keep.push(r); });
  var nr = { from: lo, to: hi, complete: true, origin: 'import di Hevy del ' + todayStr(), _k: todayStr() }; if (prev.length) nr.prev = prev;
  keep.push(nr);
  hv.ranges = keep.sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  var p = JSON.parse(JSON.stringify(state.piano)); p.hevy = hv; savePlan(p, 'copertura di Hevy: ' + lo + ' – ' + hi);
}
async function runImport(plan) {
  var msg = $('#imp-msg'), n = 0, compl = plan.kind === 'Yazio' && $('#imp-st') && $('#imp-st').checked;
  if (compl) plan.items.forEach(function (it) { if (it.merge && it.date < todayStr()) it.complete = true; });
  if (plan.amb && plan.amb.length) { msg.textContent = 'Scegli prima come leggere i numeri ambigui.'; return; }
  $('#imp-go').disabled = true;
  try {
    for (var i = 0; i < plan.items.length; i++) {
      var it = plan.items[i];
      if (it.health || it.merge) {
        var nx = importNext(it).next; nx._k = todayStr();
        state.days.set(it.date, nx);
        await saveDoc('days/' + it.date, nx);
      } else {
        var wOld = state.workouts.get(it.path.split('/')[1]);
        if (!wOld) { plan.nNew = (plan.nNew || 0) + 1; it.data._k = todayStr(); } else if (wOld._k) it.data._k = wOld._k;
        state.workouts.set(it.path.split('/')[1], it.data);
        await saveDoc(it.path, it.data);
      }
      n++; if (i % 5 === 0) msg.textContent = 'Salvataggio… ' + n + ' di ' + plan.items.length;
    }
    if (plan.kind === 'Hevy') hevyCoverage(plan);
    msg.textContent = 'Fatto: ' + (plan.kind === 'Hevy' ? (plan.nNew || 0) + ' sedute nuove' + (n - (plan.nNew || 0) ? ', ' + (n - (plan.nNew || 0)) + ' già presenti (aggiornate)' : '') + '.' : n + ' giorni importati.');
    $('#imp-prev').hidden = true; $('#imp-go').hidden = true; state.importPlan = null; $('#imp-file').value = ''; if ($('#imp-name')) $('#imp-name').textContent = '';
  } catch (e) {
    msg.textContent = e && e.code === 'queued'
      ? 'Il server non risponde: ' + n + ' elementi salvati e confermati. Quello in corso è in coda in questo dispositivo e lo salvo appena torna la connessione. Per gli altri ripeti l\'importazione più tardi: non si duplicano.'
      : 'Import interrotto dopo ' + n + ' elementi' + (e && e.code ? ' (' + e.code + ')' : '') + '. Puoi ripetere: i dati già salvati non si duplicano.';
  }
  $('#imp-go').disabled = false;
  renderAll();
}

