const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { webcrypto } = require('node:crypto');
const { test } = require('node:test');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const worker = readFileSync(join(__dirname, '..', 'sw.js'), 'utf8');
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
const engineModule = { exports: {} };
vm.runInNewContext(scripts.find(([, , body]) => body.includes('root.GJM = M'))[2], { module: engineModule });
const M = engineModule.exports;
const energySummaryModule = { exports: {} };
const summaryExport = html.indexOf('root.GJEnergySummary=V');
const summaryStart = html.lastIndexOf('(function(root){', summaryExport);
const summaryEnd = html.indexOf('/* Account e database:', summaryExport);
vm.runInNewContext(html.slice(summaryStart, summaryEnd), { module: energySummaryModule });
const energySummary = energySummaryModule.exports;
const start = '2026-01-05';
const day = (offset) => M.date.add(start, offset);

function input() {
  return {
    profile: { sex: 'M', age: 30, heightCm: 175, weight: 72 },
    jobs: [{ from: start, type: 'in_piedi_moderato', hoursWeek: 40 }],
    plan: { versions: [{
      id: 'manual', status: 'attiva', from: start,
      goal: { phase: 'cut', startDate: start, startWeight: 72, goalWeight: 66 },
      habits: { steps: 7200, trainType: 'pesi', trainPerWeek: 3, trainMin: 70 },
      tdee: { mode: 'profilo_adattivo' },
      kcal: { mode: 'manuale', manual: { v: 1900 } },
      macros: { mode: 'manuale', p: { v: 120, unit: 'g' }, c: { v: 220, unit: 'g' }, f: { v: 60, unit: 'g' } }
    }] },
    days: {}
  };
}

test('inline scripts and service worker parse, and manifest assets exist', () => {
  for (const [, attributes, body] of scripts) {
    if (!/src=|application\//.test(attributes)) new vm.Script(body);
  }
  new vm.Script(worker);
  const manifest = JSON.parse(readFileSync(join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) assert(readFileSync(join(__dirname, '..', icon.src.split('?')[0])).length > 0);
});

test('only a recorded intake or an explicit fast can close the calorie day', () => {
  for (const kcal of [undefined, null, '', '   ', 0, -40, true, [], 'abc']) {
    const row = { kcal, st: { kcal: 'completo' } };
    assert.equal(M.fieldState(row, 'kcal', false), 'mancante');
    assert.equal(M.intakeOf(row, false).usable, false);
  }
  assert.equal(M.intakeOf({ kcal: '1850', st: { kcal: 'completo' } }, false).kcal, 1850);
  assert.equal(M.intakeOf({ kcal: 1850 }, false).usable, false);
  assert.deepEqual({ ...M.intakeOf({ st: { kcal: 'zero_confermato' } }, false) }, { kcal: 0, state: 'zero_confermato', usable: true });
});

test('meal totals retain recorded grams, including explicit zero in manual adjustments', () => {
  const result = M.meals.total([{ kcal: 380, p: 20, c: 35, f: 15 }, { kcal: 220, p: 10 }]);
  assert.equal(result.kcal, 600);
  assert.equal(result.protein, 30);
  assert.equal(result.partial.carbs, true);
  assert.equal(M.meals.energy({ kcal: 1900, protein: 120, carbs: 220, fat: 60 }, 'ue').expected, 1900);
  const adjusted = M.meals.setManualTotal({ meals: [{ id: 'meal', kcal: 500 }] }, { kcal: 500, fat: 0 });
  assert.equal(adjusted.fat, 0);
  assert.equal(adjusted.protein, undefined);
});

test('recipe scaling preserves missing macros while keeping explicitly recorded zero', () => {
  const section = (first, last) => html.slice(html.indexOf(`function ${first}(`), html.indexOf(`function ${last}(`));
  const values = { 're-basis': 'total', 're-servings': '4', 're-kcal': '1200', 're-p': '80', 're-c': '', 're-f': '0' };
  const context = { $: (id) => ({ value: values[id.slice(1)] }), fmt: (v) => v.toFixed(2).replace('.', ','), round1: (v) => Math.round(v * 10) / 10 };
  vm.runInNewContext([
    section('recipeServings', 'recipeNumber'), section('mealFromRecipe', 'recipeLegacyPortions'), section('recipeReadNutrition', 'recipeRefreshNutritionForm')
  ].join('\n'), context);
  const recipe = context.recipeReadNutrition('re-');
  assert.deepEqual({ ...recipe, name: 'Test' }, { name: 'Test', kcal: 300, protein: 20, carbs: null, fat: 0, servings: 4, nutritionBasis: 'total' });
  const meal = context.mealFromRecipe({ ...recipe, name: 'Test' }, 1.5, 'Pranzo', 'example');
  assert.equal(meal.kcal, 450);
  assert.equal(meal.p, 30);
  assert.equal(meal.c, null);
  assert.equal(meal.f, 0);
});

test('friends view uses the same workout count and intake as the diary', () => {
  const section = scripts.find(([, , body]) => body.includes('root.GJFriendData=api'))[2];
  const end = section.indexOf('(function(root){', section.indexOf('root.GJFriendData=api'));
  const context = {};
  vm.runInNewContext(section.slice(0, end), context);
  const workout = { date: start, title: 'Pesi', start: '09:00', durMin: 55, exercises: [{ name: 'Squat', sets: [{}] }] };
  const data = { days: { [start]: { kcal: '  ', st: { kcal: 'completo' } } }, workouts: [workout, { ...workout, id: 'duplicate' }] };
  const shared = context.GJFriendData.makeDay(data, null, { calories: true, workouts: true }, start, start, M);
  assert.equal(shared.calories.value, null);
  assert.equal(shared.calories.state, 'mancante');
  assert.equal(shared.workouts, 1);
  assert.deepEqual([...shared.workoutNames], ['Pesi']);
});

test('weekly budget respects opposing bounds and exact totals with fixed days', () => {
  const result = M.weekBudget(170, [{ w: 1, lo: 60 }, { w: 9, hi: 35 }, { locked: 70 }]);
  assert.equal(result.status, 'ok');
  assert.equal(result.sum, 170);
  assert.deepEqual(Array.from(result.days, (d) => d.v), [65, 35, 70]);
  assert.equal(M.weekBudget(70, [{ lo: 60 }, { lo: 20 }]).status, 'conflitto');
  assert.equal(M.weekBudget(70, [{ lo: 35.2, hi: 35.8 }, { lo: 0 }]).status, 'conflitto');
});

test('feasible weekly allocations stay inside every bound across varied schedules', () => {
  let random = 0x751493ab;
  function next(n) { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random % n; }
  for (let trial = 0; trial < 1000; trial++) {
    const days = Array.from({ length: 7 }, () => {
      const lo = 400 + next(1500);
      return { w: (next(90) + 10) / 30, lo, hi: lo + next(2000) };
    });
    const min = days.reduce((sum, d) => sum + d.lo, 0);
    const max = days.reduce((sum, d) => sum + d.hi, 0);
    const total = min + next(max - min + 1);
    const result = M.weekBudget(total, days);
    assert.equal(result.status, 'ok');
    assert.equal(result.sum, total);
    result.days.forEach((d) => assert(Number.isInteger(d.v) && d.v >= d.lo && d.v <= d.hi));
  }
});

test('a midweek plan applies its own training schedule and daily automatic macros', () => {
  const data = input();
  const plan = data.plan.versions[0];
  plan.from = day(2);
  plan.habits.trainDays = [2, 4];
  plan.days = { mode: 'allenamento_riposo', delta: 200 };
  const old = structuredClone(plan);
  old.id = 'previous';
  old.from = start;
  old.habits.trainDays = [0];
  data.plan.versions.unshift(old);
  const manual = M.engine(data, day(2));
  assert.equal(manual.today.target.v, 2100);
  assert.equal(manual.today.macros.p, 120);
  plan.macros = { mode: 'automatico', policy: 'allenamento_v1' };
  const automatic = M.engine(data, day(2));
  const { p, c, f } = automatic.today.macros;
  assert.equal(automatic.today.target.v, 2100);
  assert(Math.abs(4 * p + 4 * c + 9 * f - 2100) <= M.K.TOL_KCAL);
  plan.macros = { mode: 'ibrido', policy: 'allenamento_v1', p: { v: 120, unit: 'g', locked: true }, c: { v: 220, unit: 'g', locked: true }, f: { v: 60, unit: 'g', locked: true } };
  assert(M.engine(data, day(2)).plan.fresh.errors.some((error) => error.code === 'macro_conflitto'));
});

test('the weight forecast does not treat an empty diary as following the plan', () => {
  const data = input();
  const firstResult = M.engine(data, start);
  const result = M.engine(data, day(5));
  assert.equal(result.trajectory.missing, 5);
  assert.equal(result.trajectory.observations, 0);
  assert.equal(result.trajectory.v, 72);
  assert(result.forecast.plan.central > firstResult.forecast.plan.central);
  for (const row of result.trajectory.rows.filter((r) => r.step)) {
    assert.equal(row.step.known, false);
    assert.equal(row.step.origin, 'ipotesi dal mantenimento');
    assert(Math.abs(row.step.energy) < 1e-8);
  }
  assert.equal(result.dayOf(day(4)).intake, null);
  assert(Math.abs(result.dayOf(day(4)).C - result.trajectory.rows[4].step.consumption) < 1e-8);
  data.days[day(4)] = { kcal: 3800, st: { kcal: 'parziale' } };
  assert.equal(M.engine(data, day(5)).trajectory.rows[4].step.intake, 3800);
});

test('the Today summary renders before the first weigh-in', () => {
  const result = M.engine(input(), start);
  assert.equal(result.review.data.period, undefined);
  const box = { innerHTML: '' };
  const heading = { textContent: '' };
  const context = {
    $: (selector) => selector === '#need-body' ? box : selector === '#need-card h2' ? heading : null,
    state: { E: result }, ringDay: () => start, todayStr: () => start, activeVersion: () => result.plan.version,
    esc: String, cap: String, lb: (_group, key) => String(key), alD: (prefix, date) => `${prefix} ${date}`,
    kc: (value) => `${Math.round(value)} kcal`, fmt: String, fmtDay: String, macroHTML: () => '',
    lastWeekNeed: () => null, GJM: M, confidenceDetail: () => ({ summary: '' }),
    p2tile: (title, value, note) => `<section>${title} ${value} ${note}</section>`,
    energyView: () => ({ reference: { R: result.base.R } }),
    needSummaryWrap: (view, _day, _date, inner) => `${Math.round(view.reference.R)} kcal ${inner}`
  };
  const begin = html.indexOf('function renderNeed()');
  const end = html.indexOf('/* ---------- la settimana in corso', begin);
  vm.runInNewContext(`${html.slice(begin, end)}\nrenderNeed();`, context);
  assert.match(box.innerHTML, /Obiettivo calorico di oggi.+1900 kcal/);
  assert.match(box.innerHTML, /Revisione del piano 2 /); // esito 2: servono altri dati
});

test('the Today rings and header follow the selected date and preserve the recorded weight', () => {
  const elements = new Map();
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, { dataset: { init: '3' }, classList: { toggle() {} }, querySelector: element });
    return elements.get(selector);
  };
  const days = new Map([['2026-12-23', { weight: 69.2 }]]);
  const today = '2026-12-27';
  let selected = today;
  const context = {
    $: element, state: { days, tab: 'oggi' }, ringDay: () => selected, todayStr: () => today,
    diffDays: (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000),
    parseD: (day) => new Date(day + 'T12:00:00'),
    DOWL: ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'],
    MESI_L: ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
    MESI: ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'],
    cap: (s) => s.charAt(0).toUpperCase() + s.slice(1),
    S: () => ({ name: 'Andrea' }), phaseLabel: () => 'Mantenimento',
    htMetrics: () =>
      ['kcal', 'protein', 'carbs', 'fat', 'steps'].map((k) => ({ k, n: k, c: '#000', v: 0, g: 100, f: String, u: '' })),
    dayTarget: () => null, kRange: () => ({ fixed: true }), isFast: () => false,
    htState: () => '', HEX: {}, fmt: (n, d) => n.toFixed(d).replace('.', ','), esc: String,
    requestAnimationFrame() {}, ringFirst: () => '2026-12-01', renderStreakCard() {}
  };
  const begin = html.indexOf('function renderTodayRings()');
  const end = html.indexOf('function renderStreakCard()', begin);
  const headerBegin = html.indexOf('function renderHeaderDate(day)');
  const headerEnd = html.indexOf('function phaseDayText()', headerBegin);
  vm.runInNewContext(html.slice(headerBegin, headerEnd) + '\n' + html.slice(begin, end), context);
  context.renderHeader();
  context.renderTodayRings();
  assert.equal(element('#h-date').textContent, 'Domenica 27 dicembre');
  assert.equal(element('#h-greet').textContent, 'Ciao, Andrea');
  assert.doesNotMatch(element('#ht-legend').innerHTML, /data-htk="weight"/);
  selected = '2026-12-23';
  context.renderTodayRings();
  assert.equal(element('#h-date').textContent, 'Mercoledì 23 dicembre');
  assert.match(element('#ht-legend').innerHTML, /69,2 kg/);
  context.renderHeader();
  assert.equal(element('#h-date').textContent, 'Mercoledì 23 dicembre');
  context.state.tab = 'diario';
  context.renderHeader();
  assert.equal(element('#h-date').textContent, 'Domenica 27 dicembre');
  context.state.tab = 'oggi';
  context.renderHeader();
  assert.equal(element('#h-date').textContent, 'Mercoledì 23 dicembre');
  selected = today;
  days.set(today, { weight: 68.9 });
  context.renderTodayRings();
  assert.equal(element('#h-date').textContent, 'Domenica 27 dicembre');
  assert.match(element('#ht-legend').innerHTML, /68,9 kg/);
  assert.doesNotMatch(element('#ht-legend').innerHTML, /69,2 kg/);
});

test('workout energy uses the full session once and keeps cardio separate from strength', () => {
  const data = input();
  const session = { id: 'w1', date: start, title: 'Mixed workout', durMin: 75,
    exercises: [{ name: 'Squat', sets: [{}] }, { name: 'Cyclette', sets: [{ sec: 900 }] }] };
  const result = M.sessionEnergy(session, 72, M.prepare(data, start), start);
  assert.equal(result.cardio.length, 1);
  assert.equal(result.countedMin, 75);
  assert.equal(result.strengthMin + result.cardio[0].min, 75);
  assert(result.lo <= result.k && result.k <= result.hi);
});

test('five-minute rests change the maintenance range and the strength portion of imported sessions', () => {
  const data = input();
  data.profile = { sex: 'M', age: 20, heightCm: 167, weight: 70.5 };
  const habits = data.plan.versions[0].habits;
  Object.assign(habits, { steps: 7500, trainType: 'pesi', trainMin: 110, trainPerWeek: 4 });
  const before = M.engine(data, start);
  habits.trainRestMin = 5;
  const after = M.engine(data, start);
  const ref = energySummary.reference(data, M, start, after);
  assert.equal(ref.routine.trainRestMin, 5);
  assert.deepEqual(['lo', 'R', 'hi'].map(k => Math.round(before.initial[k])), [2449, 2925, 3565]);
  assert(ref.lo < ref.R && ref.R < ref.hi);
  assert(ref.R < before.base.R && ref.hi < before.initial.hi);
  const session = { id: 'with-rest', date: start, durMin: 75,
    exercises: [{ name: 'Squat', sets: Array.from({ length: 10 }, () => ({})) }, { name: 'Cyclette', sets: [{ sec: 900 }] }] };
  const mixed = M.sessionEnergy(session, 70.5, M.prepare(data, start), start);
  const expected = (7.5 * 5 + (60 - 7.5) * 0.8) * 70.5 / 60;
  assert.equal(mixed.strengthK, expected);
  assert.equal(mixed.countedMin, 75);
  assert(mixed.lo < mixed.k && mixed.k < mixed.hi);
  habits.trainType = 'cardio';
  const cardio = M.engine(data, start).base.R;
  delete habits.trainRestMin;
  assert.equal(M.engine(data, start).base.R, cardio);
});

test('Hevy imports midnight, mixed units, and colliding session names without losing data', () => {
  const begin = html.indexOf('function parseCSV(');
  const end = html.indexOf('/* anteprima dell\'import;', begin);
  const context = { GJM: M, pad: (n) => String(n).padStart(2, '0'), fmt: String, fmtShort: String };
  vm.runInNewContext(html.slice(begin, end), context);
  const csv = [
    'title,start_time,end_time,exercise_title,weight_kg,weight_lbs,reps,distance_km,distance_miles',
    'Another session,2026-01-05 00:00,2026-01-05 01:10,constructor,,100,8,,',
    'Upper!,2026-01-05 00:00,2026-01-05 01:10,Run,,,0,,2',
    'Upper?,2026-01-05 00:00,2026-01-05 01:10,Squat,0,100,10,,'
  ].join('\n');
  const result = context.planImport(csv, {});
  assert.equal(result.items.length, 3);
  assert.equal(new Set(result.items.map((item) => item.path)).size, 3);
  assert(result.items.every((item) => item.data.start === '00:00' && item.data.durMin === 70));
  const set = (title) => result.items.find((item) => item.data.title === title).data.exercises[0].sets[0];
  assert.equal(set('Another session').kg, 45.36);
  assert.equal(set('Upper!').km, 3.22);
  assert.equal(set('Upper?').kg, 0);
});

test('progress summary cards retain metrics in weekly and monthly views', () => {
  const elements = { '#summary': {}, '#summary-legend': {} };
  const average = (values) => values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
  const day = '2026-12-07';
  const state = {
    range: 'sett', workouts: [{ date: day }],
    days: new Map([[day, { weight: 64, kcal: 1276, protein: 129, carbs: 135, fat: 17, steps: 6987 }]])
  };
  const context = {
    state, $: (selector) => elements[selector], S: () => ({ startDate: day }),
    todayStr: () => day, weekStart: () => day, addDays: (_, n) => '2026-12-' + String(7 + n).padStart(2, '0'),
    diffDays: (a, b) => Number(b.slice(-2)) - Number(a.slice(-2)), fmtShort: String,
    isOutlier: () => ({}), dayClosed: () => true, hasKcal: () => true, countable: () => true,
    fastMacros: (x) => x, balOf: () => ({ v: -932 }), mean: average,
    mmean: (rows, key) => average(rows.map((row) => row[key])), fmt: (n, d) => n.toFixed(d),
    goalDir: () => -1, esc: String, sgn: String, cap: String, pad: String, MESI_L: Array(12).fill('Dicembre')
  };
  const begin = html.indexOf('function renderSummary()');
  const end = html.indexOf('\n}', begin) + 2;
  vm.runInNewContext(html.slice(begin, end), context);
  for (const [range, title] of [['sett', 'Settimana 1'], ['mese', 'Dicembre 2026']]) {
    state.range = range;
    context.renderSummary();
    const card = elements['#summary'].innerHTML;
    assert(card.includes('<h3>' + title + '</h3>'));
    assert.match(card, /progress-period is-current/);
    for (const value of ['64.0', '1276', '<dt>Deficit</dt>', '932', '<dt>Deficit totale</dt>', '129', '135', '17', '6987', '1/1', 'Deficit calcolato su 1 giorno completo', range === 'sett' ? 'Sulla settimana prima' : 'Sul mese prima']) {
      assert(card.includes(value));
    }
    assert.doesNotMatch(card, /<table/);
  }
});

/* il Riepilogo con giorni a scelta. Senza E ogni giorno porta il suo bilancio (bil); con E lo dà il motore vero, passando per balOf */
function riepilogo(giorni, { range = 'sett', oggi = '2026-12-31', inizio = '2026-11-02', dir = -1, E = null } = {}) {
  const elementi = { '#summary': {}, '#summary-legend': {} }, piu = M.date.add, media = (v) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, lunedi = (d) => piu(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const state = { range, workouts: [], E, days: new Map(Object.entries(giorni).map(([d, g]) => [d, { kcal: 1800, ...g }])) }, chiuso = (d, v) => E ? M.intakeOf(v, d === oggi).usable : !!v && v.completo !== false;
  const context = {
    state, $: (q) => elementi[q], S: () => ({ startDate: inizio }), todayStr: () => oggi, weekStart: lunedi, addDays: piu, diffDays: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), fmtShort: String, isOutlier: () => ({}), dayClosed: chiuso, hasKcal: (v) => v.kcal > 0, countable: (d, v) => d < oggi || chiuso(d, v), fastMacros: (x) => x,
    mean: media, mmean: (r, k) => media(r.filter((x) => x[k] != null).map((x) => x[k])), fmt: (n, d) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }), goalDir: () => dir, esc: String, sgn: String, cap: String, pad: (n) => String(n).padStart(2, '0'), MESI_L: Array(12).fill('mese')
  };
  const pezzo = (inizia) => { const i = html.indexOf(inizia); return html.slice(i, html.indexOf('\n}', i) + 2); }, riga = (inizia) => { const i = html.indexOf(inizia); return html.slice(i, html.indexOf('\n', i)); };
  if (E) vm.runInNewContext(riga('function dayInfoOf(d)') + '\n' + riga('function balOf(d)'), context); else context.balOf = (d) => { const g = giorni[d]; return g && g.completo !== false && g.bil != null ? { v: g.bil } : null; };
  vm.runInNewContext(pezzo('function renderSummary()'), context); context.renderSummary();
  const schede = {}; for (const m of elementi['#summary'].innerHTML.matchAll(/<article[^>]*data-periodo="([^"]+)"[\s\S]*?<\/article>/g)) schede[m[1]] = Object.fromEntries([...m[0].matchAll(/<dt>([^<]*)<\/dt><dd class="([^"]*)">([^<]*)(?:<small>([^<]*)<\/small>)?/g)].map((x) => [x[1], [x[3], x[4] || '', x[2]].join('|')]));
  return { schede, di: (k) => { const v = Object.entries(schede[k]).filter(([n]) => /totale$/.test(n)); assert.equal(v.length, 1, 'una voce sola per il totale'); return v[0].join(' '); }, legenda: elementi['#summary-legend'].innerHTML };
}

test('the period total is the signed sum of its complete days: surplus and deficit cancel out, zero is zero, no data is N/D', () => {
  const giorni = {
    '2026-11-30': { bil: -900 }, '2026-12-01': { bil: -700 }, '2026-12-02': { bil: 1500 }, '2026-12-03': { bil: -400 }, '2026-12-04': { bil: -9999, completo: false }, '2026-12-05': { kcal: null, bil: null },
    '2026-12-07': { bil: 2000 }, '2026-12-08': { bil: -300 },
    '2026-12-14': { bil: 400.3 }, '2026-12-15': { bil: -400 },
    '2026-12-21': { completo: false, bil: -500 },
    '2026-12-28': { bil: -1200 }, '2026-12-31': { bil: -800, completo: false }, '2027-01-01': { bil: -5000 }
  }, sett = riepilogo(giorni), mese = riepilogo(giorni, { range: 'mese' });
  assert.equal(sett.di('2026-11-30'), 'Deficit totale 500|kcal|verso', 'i valori assoluti farebbero 3500');
  assert.equal(sett.di('2026-12-07'), 'Surplus totale 1700|kcal|contro'); assert.equal(sett.di('2026-12-14'), 'Bilancio totale 0|kcal|', 'tre decimi non sono un surplus'); assert.equal(sett.di('2026-12-21'), 'Bilancio totale N/D||');
  /* oggi è ancora aperto e domani non c'è: non contano. Oggi chiuso invece sì, come nella media */
  assert.equal(sett.di('2026-12-28'), 'Deficit totale 1200|kcal|verso'); giorni['2026-12-31'].completo = true; assert.equal(riepilogo(giorni).di('2026-12-28'), 'Deficit totale 2000|kcal|verso'); giorni['2026-12-31'].completo = false;
  /* stesso criterio per i mesi, e ogni giorno sta nel suo: la settimana del 30 novembre è a cavallo */
  assert.deepEqual(Object.keys(mese.schede), ['2026-12', '2026-11']); assert.equal(mese.di('2026-11'), 'Deficit totale 900|kcal|verso'); assert.equal(mese.di('2026-12'), 'Surplus totale 900|kcal|contro');
  /* la media al giorno resta com'era: -500 su quattro giorni completi */
  assert.equal(sett.schede['2026-11-30'].Deficit, '125|kcal/giorno|verso'); assert.equal(sett.schede['2026-12-21'].Deficit, '—||'); assert.equal(Object.keys(sett.schede['2026-12-07']).length, 10, 'le nove voci di prima, più il totale');
  /* per chi vuole crescere il colore si inverte, le parole no */
  assert.equal(riepilogo(giorni, { dir: 1 }).di('2026-12-07'), 'Surplus totale 1700|kcal|verso'); assert.equal(riepilogo(giorni, { dir: 0 }).di('2026-12-07'), 'Surplus totale 1700|kcal|'); assert.match(sett.legenda, /deficit e surplus si compensano/);
  /* i colori: verde verso l'obiettivo, rosato lontano. Media e totale hanno sempre lo stesso, e uno zero non ne ha */
  const colore = (c) => html.match(new RegExp('\\.progress-metric \\.' + c + '\\{color:#(..)(..)(..)\\}')).slice(1).map((x) => parseInt(x, 16)), [r1, g1] = colore('verso'), [r2, g2] = colore('contro'); assert(g1 > r1 && r2 > g2, 'verso l\'obiettivo è verde, lontano no');
  assert.equal(sett.schede['2026-12-07'].Surplus, '850|kcal/giorno|contro'); assert.equal(sett.schede['2026-12-14'].Surplus, '0|kcal/giorno|'); const pesi = (a, b) => riepilogo({ '2026-12-07': { bil: -100, weight: 70 }, '2026-12-14': { bil: -100, weight: a } }, b).schede['2026-12-14']['Sulla settimana prima'].split('|')[2]; assert.deepEqual([pesi(69.5), pesi(70.5), pesi(70.02), pesi(70.5, { dir: 1 }), pesi(69.5, { dir: 0 })], ['verso', 'contro', '', 'verso', '']);
});

test('with the real engine every weekly and monthly total matches the balances of its days', () => {
  const data = input(), n = 75, primo = day(0), oggi = day(n); for (let i = 0; i <= n; i++) data.days[day(i)] = { kcal: i % 9 === 4 ? 3600 : 1500 + (i * 37) % 400, protein: 120, carbs: 180, fat: 50, steps: 6000 + (i % 5) * 900, weight: Math.round((72 - i * 0.05) * 10) / 10, st: { kcal: i % 11 === 6 || i === n ? 'parziale' : 'completo' } };
  const E = M.engine(data, oggi), lunedi = (d) => M.date.add(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)); let confronti = 0;
  for (const [range, di] of [['sett', lunedi], ['mese', (d) => d.slice(0, 7)]]) {
    const R = riepilogo(data.days, { range, oggi, inizio: primo, E }), somme = {}; for (let i = 0; i <= n; i++) { const x = E.dayOf(day(i)), k = di(day(i)); somme[k] = somme[k] || { t: 0, n: 0 }; if (x && x.usable && x.C != null) { somme[k].t += x.intake - x.C; somme[k].n++; } }
    assert.deepEqual(Object.keys(R.schede).sort(), Object.keys(somme).sort());
    for (const k of Object.keys(somme)) { const t = Math.round(somme[k].t); assert.equal(R.di(k).replace(/\|[a-z]*$/, ''), !somme[k].n ? 'Bilancio totale N/D|' : (t < 0 ? 'Deficit totale ' : t > 0 ? 'Surplus totale ' : 'Bilancio totale ') + Math.abs(t).toLocaleString('it-IT') + '|kcal', range + ' ' + k); confronti++; }
  }
  assert(confronti >= 14, 'periodi confrontati: ' + confronti);
});

test('the weekly workout card counts repeated sessions as separate workouts', () => {
  const box = {};
  const week = '2026-11-30';
  const list = [
    { date: '2026-12-01', title: 'Petto e Spalle' },
    { date: '2026-12-02', title: 'Braccia' },
    { date: '2026-12-04', title: 'Petto e Spalle' }
  ];
  const initials = (title) => title === 'Braccia' ? 'B' : 'PS';
  const context = {
    $: () => box, todayStr: () => '2026-12-05', weekStart: () => week,
    splitPlan: () => ({
      sw: { ws: week, we: '2026-12-06', list, n: list.length },
      slots: list.slice(0, 2).map((w, i) => ({ g: w.title, k: initials(w.title), i, w })),
      extra: [list[2]], custom: false
    }),
    splitWeek: () => ({ n: 0 }), addDays: () => '2026-11-23', lastWorkoutDate: () => list[2].date,
    allTitles: () => [], diffDays: () => 1, groupInfo: () => ({ c: '#000' }),
    parseD: (date) => new Date(date + 'T12:00:00'), DOW: ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'],
    esc: String, pad: String, fmtShort: String, wGroup: (w) => w.title, initials
  };
  const begin = html.indexOf('function renderSplitBox(');
  const end = html.indexOf('/* finestra per scegliere', begin);
  vm.runInNewContext(html.slice(begin, end), context);
  context.renderSplitBox('split-all');
  assert.match(box.innerHTML, /3 di 3 sedute/);
  assert.match(box.innerHTML, /mar 1.*mer 2.*ven 4/);
  assert.doesNotMatch(box.innerHTML, /In più:/);
});

test('Hevy uses the profile cutoff inclusively and keeps full history without it', () => {
  const begin = html.indexOf('function parseCSV(');
  const end = html.indexOf('function showImportPlan()', begin);
  const context = { GJM: M, pad: (n) => String(n).padStart(2, '0'), fmt: String, fmtShort: String, fmtDay: String };
  vm.runInNewContext(html.slice(begin, end), context);
  const csv = [
    'title,start_time,end_time,exercise_title,weight_kg,reps',
    'Old,2024-12-01 09:00,2024-12-01 10:00,Squat,50,5',
    'Overnight,2026-11-30 23:30,2026-12-01 00:30,Squat,50,5',
    'First,2026-12-01 00:00,2026-12-01 01:00,Squat,50,5',
    'Next,02 Dec 2026 10:00,02 Dec 2026 11:00,Squat,50,5'
  ].join('\n');

  assert.equal(context.formatHevyImportDate('2026-12-01'), '01/12/2026');
  assert.equal(context.parseHevyImportDate('01/12/2026'), '2026-12-01');
  assert.equal(context.parseHevyImportDate('12/31/2026'), null);
  assert.equal(context.parseHevyImportDate('29/02/2026'), null);
  assert.equal(context.parseHevyImportDate(''), '');
  assert.equal(context.planImport(csv, {}).items.length, 4);
  const filtered = context.planImport(csv, {}, '2026-12-01');
  assert.deepEqual(Array.from(filtered.items, (item) => item.data.date), ['2026-12-01', '2026-12-02']);
  assert.match(context.planImport(csv, {}, '2026-12-03').error, /Nessuna seduta da importare/);
});

test('a cancelled earlier plan cannot make a new profile forecast stale', () => {
  const data = input();
  data.plan.versions.unshift({ id: 'cancelled', status: 'annullata', from: day(-28) });
  const result = M.engine(data, day(3));
  assert.equal(result.trajectory.from, start);
  assert(result.forecast.plan.central);
});

test('date-goal calorie calculation inverts the daily simulation without promising invalid budgets', () => {
  for (const perKg of [0, 18, 33]) {
    const settings = { w0: 72, B0: 2430, perKg, rho: 7200 };
    for (const days of [7, 28, 90, 365]) {
      const goal = M.simulate({ ...settings, I: 2000, days })[days];
      assert(Math.abs(M.requiredIntake(settings, goal, days) - 2000) < 1e-6);
    }
  }
  assert.equal(M.requiredIntake({ w0: 72, B0: 2430, perKg: 18 }, 66, 1000000) > 0, true);
  const data = input();
  data.plan.versions[0].goal.endDate = day(2);
  const result = M.engine(data, start);
  assert.equal(result.forecast.required.conflict, true);
  assert.equal(result.forecast.required.kcal, undefined);
  assert(result.forecast.required.alternatives.length > 0);
});

test('maintenance reports separate ranges for total energy and the work contribution', () => {
  const data = input();
  const reference = () => energySummary.reference(data, M, start, M.engine(data, start));
  const initial = reference();
  assert(initial.lo < initial.R && initial.R < initial.hi);
  const model = M.engine(data, start);
  assert.equal(initial.rangeKind, 'routine');
  assert(initial.lo >= model.rmr.v);
  assert(Math.abs(initial.lo - model.initial.lo) < 1e-8);
  assert(Math.abs(initial.hi - model.initial.hi) < 1e-8);
  const work = initial.routine.work;
  const scale = 72 * 40 / 7 / (1 - M.K.TEF);
  for (const [key, factor] of Object.entries({ daily: 0.9, lo: 0.4, hi: 1.4 })) {
    assert(Math.abs(work[key] - factor * scale) < 1e-8);
  }
  data.jobs[0] = { from: start, type: 'in_piedi_moderato', hours: 8, days: [0, 1, 2, 3, 4] };
  assert(Math.abs(reference().routine.work.daily - work.daily) < 1e-8);
  data.jobs = [];
  assert.equal(reference().routine.work, null);
  assert(Math.abs(initial.R - reference().R - work.daily) < 1e-8);
  data.plan.versions[0].tdee = { mode: 'manuale_fisso', manual: { v: 2600 } };
  assert.equal(reference().lo, null);
  assert.equal(reference().routine.work, null);
  data.plan.versions[0].tdee = { mode: 'manuale_da_calibrare', manual: { v: 1000 } };
  const belowRest = reference();
  assert.equal(belowRest.belowRest, true);
  assert(belowRest.lo < belowRest.hi && belowRest.lo <= belowRest.R && belowRest.R <= belowRest.hi, JSON.stringify(belowRest));
});

test('calibration updates with diary and weight, freezes across gaps, and preserves manual targets', () => {
  const data = input();
  const initial = M.engine(data, start);
  assert(initial.initial.lo < initial.base.R && initial.base.R < initial.initial.hi);
  assert(Math.abs(initial.initial.parts.job - 0.9 * 72 * 40 / 7) < 1e-8);
  for (let i = 0; i <= 28; i++) data.days[day(i)] = { weight: 72, wOk: true, st: { kcal: 'completo' } };
  const missing = M.engine(data, day(28));
  assert.equal(missing.base.k, 1);
  assert.equal(missing.calibration.status, 'diario_incompleto');
  for (let i = 0; i <= 28; i++) data.days[day(i)].kcal = 2350;
  const calibrated = M.engine(data, day(28));
  assert(calibrated.base.calibrated);
  assert(calibrated.base.R < initial.base.R - 100);
  const updated = energySummary.reference(data, M, day(28), calibrated);
  assert(updated.calibrated && updated.lo < updated.R && updated.R < updated.hi);
  assert.equal(updated.rangeKind, 'diario');
  assert.equal(updated.R, calibrated.base.R);
  const withBroadUncertainty = { ctx: calibrated.ctx, base: { ...calibrated.base, kSD: calibrated.base.k } };
  const bounded = energySummary.reference(data, M, day(28), withBroadUncertainty);
  assert.equal(bounded.lo, calibrated.rmr.v);
  const adjustedWork = calibrated.base.k * 0.9 * calibrated.base.W * 40 / 7 / (1 - M.K.TEF);
  assert(Math.abs(updated.routine.work.daily - adjustedWork) < 1e-8);
  for (let i = 29; i <= 43; i++) data.days[day(i)] = { weight: 72, wOk: true };
  const paused = M.engine(data, day(43));
  assert.equal(paused.calibration.status, 'diario_incompleto');
  assert.equal(paused.base.k, M.engine(data, day(31)).base.k);
  for (let i = 44; i <= 68; i++) data.days[day(i)] = { weight: 72, wOk: true, kcal: 3100, st: { kcal: 'completo' } };
  const resumed = M.engine(data, day(68));
  assert(resumed.base.R > paused.base.R + 100);
  assert.equal(resumed.today.target.v, 1900);
  for (const [key, value] of Object.entries({ p: 120, c: 220, f: 60 })) assert.equal(resumed.today.macros[key], value);
  data.plan.versions[0].tdee = { mode: 'manuale_fisso', manual: { v: 2600 } };
  assert.equal(M.engine(data, day(68)).base.R, 2600);
});

function backupContext(globals = {}) {
  const begin = html.indexOf('/* ---------- backup completo (JSON)');
  const end = html.indexOf('/* ---------- stato dei salvataggi', begin);
  const context = vm.createContext({ window: { crypto: webcrypto }, crypto: webcrypto, TextEncoder, GJM: M, ...globals });
  vm.runInContext(html.slice(begin, end), context);
  return context;
}

test('backup preview derives counts from verified data, rejects invalid dates and altered content', async () => {
  const { window: { GJ_bk: backup } } = backupContext();
  const docs = { 'settings/main': {}, 'days/2026-01-05': { kcal: 1900 } };
  const valid = await backup.build(docs, true);
  delete valid.counts;
  const result = await backup.read(JSON.stringify(valid));
  assert.equal(result.bk.counts.days, 1);
  assert.equal(result.bk.counts.settings, 1);
  valid.docs['days/2026-01-05'].kcal = 2200;
  assert.match((await backup.read(JSON.stringify(valid))).error, /danneggiato/);
  const invalid = await backup.build({ ...docs, 'days/2026-02-31': {} }, true);
  assert.match((await backup.read(JSON.stringify(invalid))).error, /non valide/);
});

test('restore never deletes the remaining data after a failed write', async () => {
  const elements = new Map([['#bk-prev', { querySelectorAll: () => [], hidden: false }], ['#bk-msg', {}], ['#bk-file', {}]]);
  const docs = { 'settings/main': { name: 'Example' }, 'recipes/old': {} };
  const before = { docs, bad: [], max: 1 };
  const removed = [];
  const ctx = backupContext({
    $: (id) => elements.get(id), confirm: () => true, todayStr: () => start, renderAll: () => {},
    dl: { save: async () => {} },
    GJ_backup: { remote: async () => before, current: () => docs, email: () => '', setPending: () => true,
      write: async () => { throw Error('write failed'); }, remove: async (p) => { removed.push(p); }, adopt() {}, pending: async () => null }
  });
  ctx.bkPending = { bk: { docs: { 'settings/main': {} } } };
  await ctx.bkApply('replace');
  assert.deepEqual(removed, []);
  assert.match(elements.get('#bk-msg').textContent, /Ripristino incompleto/);
});

test('the installed app uses its cached page during a server failure', async () => {
  const cached = new Response('cached app');
  const url = 'https://example.test/gymjourney/';
  const pending = [];
  const event = { waitUntil: (promise) => pending.push(promise) };
  const context = {
    self: { registration: { scope: url }, addEventListener() {} },
    caches: { open: async () => ({ match: async () => cached }) },
    fetch: async () => new Response('temporary error', { status: 503 }),
    URL, Response, setTimeout, clearTimeout
  };
  vm.runInNewContext(worker, context);
  assert.equal(await (await context.networkFirst(event, new Request(url), true)).text(), 'cached app');
  context.fetch = async () => new Response('missing', { status: 404 });
  assert.equal((await context.networkFirst(event, new Request(url), true)).status, 404);
  await Promise.all(pending);
});

/* a user who follows the plan every day: fixed calories, weights from the same energy balance plus small scale noise */
function followed({ phase = 'cut', days = 84, manual = false, noise = 0.35, real = 2450, kg = 3, gap = phase === 'cut' ? 450 : 250 } = {}) {
  const dir = phase === 'cut' ? -1 : 1;
  const eat = real + dir * gap;
  const rho = phase === 'cut' ? 7700 : 6300;
  const data = input();
  const plan = data.plan.versions[0];
  const last = Math.round((72 + dir * days * gap * 0.9 / rho) * 10) / 10;
  data.jobs = [];
  plan.goal = { phase, startDate: start, startWeight: 72, goalWeight: Math.round((last + dir * kg) * 10) / 10, paceMode: 'standard' };
  plan.kcal = manual ? { mode: 'manuale', manual: { v: eat }, update: 'mai' } : { mode: 'da_stima_adattiva', update: 'automatico' };
  plan.macros = { mode: 'automatico', policy: 'allenamento_v1' };
  plan.resolved = { kcal: eat, R: real, p: 130, c: 250, f: 65 };
  let random = 99;
  const next = () => { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random / 4294967296 - 0.5; };
  for (let i = 0; i <= days; i++) {
    const weight = 72 + dir * i * Math.abs(real - eat) * 0.9 / rho + 2 * noise * next();
    data.days[day(i)] = { weight: Math.round(weight * 10) / 10, wOk: true, kcal: eat, steps: 7200, st: { kcal: 'completo' } };
  }
  delete data.days[day(days)].kcal;
  data.days[day(days)].st = {};
  return { data, today: day(days) };
}

test('the arrival date has a narrow margin when the user follows the plan every day', () => {
  for (const phase of ['cut', 'surplus']) {
    const { data, today } = followed({ phase });
    const plan = M.engine(data, today).forecast.plan;
    assert(plan.closed && plan.central);
    assert(plan.from <= plan.central && plan.central <= plan.to);
    assert(plan.wide.from <= plan.from && plan.to <= plan.wide.to);
    const width = M.date.diff(plan.from, plan.to);
    assert(width <= (phase === 'cut' ? 28 : 56), `${phase}: ${width} days`);
    const again = M.engine(data, today).forecast.plan;
    assert.deepEqual([again.central, again.from, again.to], [plan.central, plan.from, plan.to]);
  }
});

test('the calories chosen by the user are never replaced: the date comes from them, the diary and the weight', () => {
  const { data, today } = followed({ phase: 'surplus', manual: true });
  const out = M.engine(data, today);
  assert.equal(out.forecast.plan.closed, false);
  assert.equal(out.forecast.plan.I, data.plan.versions[0].kcal.manual.v);
  assert.equal(out.today.target.v, data.plan.versions[0].kcal.manual.v);
  const change = out.revision.candidate;
  assert(!change || change.resolved.kcal === data.plan.versions[0].kcal.manual.v, JSON.stringify(out.revision.why));
  /* same calories, slower weight change: later date */
  const slow = structuredClone(data);
  const first = slow.days[day(0)].weight;
  for (const d of Object.values(slow.days)) if (d.weight) d.weight = Math.round((first + (d.weight - first) * 0.6) * 10) / 10;
  assert(M.engine(slow, today).forecast.plan.central > out.forecast.plan.central);
});

test('weekly revisions adjust calories and keep the arrival date', () => {
  const { data, today } = followed({ real: 2300 });
  const before = M.engine(data, today);
  const hold = before.plan.fresh.hold;
  assert(hold && hold.date > today);
  const version = structuredClone(data.plan.versions[0]);
  version.id = 'revision';
  version.from = version.created = today;
  version.resolved = M.freeze(before.plan.fresh);
  assert.deepEqual({ ...version.resolved.hold }, { date: hold.date, key: hold.key });
  data.plan.versions.push(version);
  const after = M.engine(data, today);
  assert.equal(after.plan.fresh.hold.date, hold.date);
  assert(Math.abs(M.date.diff(after.forecast.plan.central, hold.date)) <= 3);
  /* same goal and pace, different macros: the date is inherited; a new pace starts a new date */
  const macros = structuredClone(version);
  delete macros.resolved;
  macros.id = 'macros';
  macros.created = today + 'T12:00:00Z';
  macros.macros.pref = 'proteica';
  data.plan.versions.push(macros);
  assert.equal(M.engine(data, today).plan.fresh.hold.date, hold.date);
  macros.goal.paceMode = 'rapido';
  assert(M.engine(data, today).plan.fresh.hold.date < hold.date);
});

test('the date moves only when keeping it would leave the allowed pace', () => {
  const q = { R: 2500, W: 80, goal: 76, dir: -1, gap0: 440, floor: 1700 };
  const own = M.holdGap({ ...q, left: null });
  assert.equal(own.gap, 440);
  const near = M.holdGap({ ...q, left: own.left - 10 });
  assert.equal(near.left, own.left - 10);
  assert(near.gap > 440 && !near.moved);
  const far = M.holdGap({ ...q, left: Math.round(own.left / 4) });
  assert(far.moved && far.left > own.left / 4);
  assert(far.gap <= 440 * (1 + M.K.HOLD) + 1e-9);
});

test('each user has a personal scale noise, and a steadier scale gives a sharper estimate', () => {
  const steady = followed({ noise: 0.1 });
  const jumpy = followed({ noise: 1.4 });
  const a = M.engine(steady.data, steady.today).base;
  const b = M.engine(jumpy.data, jumpy.today).base;
  assert(a.water < M.KF.WATER && M.KF.WATER < b.water, `${a.water} ${b.water}`);
  assert(a.kSD / a.k < b.kSD / b.k);
});

test('a surplus date gets the calories it takes, with the energy density of a surplus', () => {
  const { data, today } = followed({ phase: 'surplus', kg: 4 });
  data.plan.versions[0].goal.endDate = M.date.add(today, 40);
  const { required, sim } = M.engine(data, today).forecast;
  assert(!required.conflict && required.kcal > 0);
  const path = M.simulate({ w0: sim.w0, B0: sim.B0, perKg: sim.perKg, ad: sim.ad, rho: M.K.RHO_GAIN, I: required.kcal, days: required.days });
  assert(Math.abs(path[required.days] - data.plan.versions[0].goal.goalWeight) < 0.05, String(path[required.days]));
});

test('the page takes the engine constants it shows from GJM', () => {
  const begin = html.indexOf('/* GymJourney · motore di calcolo v2');
  const engine = html.slice(begin, html.indexOf('</script>', begin));
  const page = scripts.map((s) => s[2]).find((body) => body.includes('function rulesData()'));
  const names = new Set([...engine.matchAll(/^var ([A-Z][A-Z0-9_]*) = /gm)].map((m) => m[1]));
  assert(names.has('TRANS'));
  for (const name of names) {
    if (new RegExp(`(?<![.\\w$'"-])${name}[.\\[]`).test(page)) assert.match(page, new RegExp(`\\b${name}\\s*=`), name);
  }
});

test('days synced as rest without Hevy sessions do not count the gym twice in maintenance', () => {
  const { data, today } = followed({ real: 2600 });
  const plain = M.engine(data, today).base.R;
  for (const d of Object.values(data.days)) { d.riposo = true; d.stepsSem = 'totali_giornata'; }
  const synced = M.engine(data, today).base.R;
  assert(Math.abs(synced - plain) < 40, `${plain} ${synced}`);
});

test('a reachable end date carries an empty list of alternatives for the plan editor', () => {
  const { data, today } = followed({ real: 2600 });
  data.plan.versions[data.plan.versions.length - 1].goal.endDate = M.date.add(today, 300);
  const required = M.engine(data, today).forecast.required;
  assert(!required.conflict, JSON.stringify(required));
  assert(Array.isArray(required.alternatives) && required.alternatives.length === 0, JSON.stringify(required));
});

test('calories above or below target in a surplus convert to weight with the surplus energy density', () => {
  for (const [phase, goalWeight, density] of [['surplus', 90, M.K.RHO_GAIN], ['cut', 60, M.K.RHO]]) {
    const { data, today } = followed({ real: 2600 });
    const version = data.plan.versions[data.plan.versions.length - 1];
    Object.assign(version.goal, { phase, goalWeight });
    const impact = M.engine(data, today).planImpact;
    assert(impact.complete > 0 && impact.rho === density, `${phase} ${impact.rho} ${density}`);
    assert(Math.abs(impact.energyKg * density - impact.effectiveEnergy) < 1e-6, phase);
  }
});

test('low calories are used exactly as chosen: target and date', () => {
  for (const eat of [800, 1300]) {
    const { data, today } = followed({ days: 18, manual: true, gap: 2450 - eat, kg: 6 });
    const out = M.engine(data, today);
    const { plan } = out.forecast;
    assert.equal(out.today.target.v, eat);
    assert.deepEqual([...out.plan.fresh.errors], []);
    assert(plan.from < plan.central && plan.central < plan.to, JSON.stringify([plan.from, plan.central, plan.to]));
    assert.equal(plan.I, eat);
  }
});

test('a chosen date sets the calories it takes, below resting energy too, and stops only at the automatic minimum', () => {
  const { data, today } = followed({ days: 60, kg: 5 });
  const goal = data.plan.versions[0].goal;
  goal.paceMode = 'data';
  goal.endDate = M.date.add(today, 45);
  const near = M.engine(data, today);
  assert.deepEqual([...near.plan.fresh.errors], []);
  assert(near.plan.fresh.T < near.plan.fresh.floor, `${near.plan.fresh.T} ${near.plan.fresh.floor}`);
  assert(Math.abs(near.plan.fresh.T - near.forecast.required.kcal) <= 40, `${near.plan.fresh.T} ${near.forecast.required.kcal}`);
  goal.endDate = M.date.add(today, 15);
  const tight = M.engine(data, today);
  assert.equal(tight.plan.fresh.T, M.K.AUTO_MIN);
  assert.equal(tight.forecast.required.conflict, true);
  goal.endDate = M.date.add(tight.forecast.required.alternatives.find((a) => a.tipo === 'data').date, 1);
  assert(!M.engine(data, today).forecast.required.conflict);
});

test('a wide early margin says when it will tighten, a narrow one does not', () => {
  const early = followed({ days: 14, manual: true, gap: 700, kg: 6 });
  const { plan } = M.engine(early.data, early.today).forecast;
  assert(M.date.diff(plan.from, plan.to) > M.PATHS.rough);
  assert(plan.sharp && plan.sharp.date > early.today && plan.sharp.date < plan.central, JSON.stringify(plan.sharp));
  const known = followed();
  assert.equal(M.engine(known.data, known.today).forecast.plan.sharp, null);
});

test('calories stay still in the last days only until the held date has passed', () => {
  const why = (offset) => {
    const { data, today } = followed({ kg: 0.3, noise: 0.05 });
    const { key } = M.engine(data, today).plan.fresh.hold;
    data.plan.versions[0].resolved.hold = { date: M.date.add(today, offset), key };
    return M.engine(data, today).revision.why;
  };
  assert.match(why(4), /mancano pochi giorni/);
  assert.doesNotMatch(why(-4), /mancano pochi giorni/);
});

test('days logged before the first plan already teach the consumption', () => {
  const { data, today } = followed();
  const plan = data.plan.versions[0];
  plan.from = plan.goal.startDate = day(70);
  const all = M.engine(data, today).base;
  const late = structuredClone(data);
  for (const d of Object.keys(late.days)) if (d < day(70)) delete late.days[d];
  const only = M.engine(late, today).base;
  assert(all.kSD / all.k < 0.5 * only.kSD / only.k, `${all.kSD / all.k} ${only.kSD / only.k}`);
  /* a long empty stretch means another life: older days stay out */
  const broken = structuredClone(data);
  for (let i = 50; i < 70; i++) delete broken.days[day(i)];
  const cut = M.engine(broken, today).base;
  assert(Math.abs(cut.kSD / cut.k - only.kSD / only.k) < 0.01, `${cut.kSD / cut.k} ${only.kSD / only.k}`);
});

test('consumption slows when eating less than it takes, and the date accounts for it', () => {
  const body = { w0: 70, B0: 2000, perKg: 20, rho: 7700, ad: 0 };
  const level = 2000 / (1 - M.K.TEF);
  /* at maintenance nothing changes */
  assert(Math.abs(M.simulate({ ...body, I: level, days: 60 })[60] - 70) < 1e-6);
  /* well below it, the loss is smaller than a fixed consumption would give, and larger intake does the opposite */
  const plain = { ...body, ad: undefined };
  const drop = (o, I) => 70 - M.simulate({ ...o, I, days: 60 })[60];
  assert(drop(body, 1300) < drop(plain, 1300) * 0.95 && drop(body, 1300) > drop(plain, 1300) * 0.75);
  assert(-drop(body, 2700) < -drop(plain, 2700));
  /* what has already happened is not counted twice */
  const done = { ...body, ad: M.KF.ADAPT * (1 - (1 - M.K.TEF) * 1300 / 2000) };
  assert(drop(done, 1300) > drop(body, 1300));
  /* calories for a date invert the same simulation */
  const need = M.requiredIntake(body, 64, 60);
  assert(Math.abs(M.simulate({ ...body, I: need, days: 60 })[60] - 64) < 0.1);
});

test('with fixed calories the date matches a body that slows down as expected', () => {
  const data = input();
  const eat = 1700;
  const plan = data.plan.versions[0];
  data.jobs = [];
  plan.goal = { phase: 'cut', startDate: start, startWeight: 72, goalWeight: 64 };
  plan.kcal = { mode: 'manuale', manual: { v: eat }, update: 'mai' };
  plan.macros = { mode: 'automatico', policy: 'allenamento_v1' };
  const base = M.engine(data, start).base;
  const path = M.simulate({ w0: 72, B0: base.Bh, perKg: base.perKg, rho: M.K.RHO, I: eat, ad: 0, days: 400 });
  const arrival = path.findIndex((w) => w <= 64 + M.K.REACH);
  for (const days of [21, 42]) {
    /* water leaving in the first days, as the engine expects it */
    const shift = M.KF.GLY_FRAC * 72 * Math.min(1, (base.R - eat) / 1000);
    const seen = structuredClone(data);
    for (let i = 0; i <= days; i++) {
      seen.days[day(i)] = { weight: Math.round((path[i] - shift * Math.min(1, i / M.KF.GLY_DAYS)) * 100) / 100, wOk: true, kcal: eat, steps: 7200, st: { kcal: 'completo' } };
    }
    delete seen.days[day(days)].kcal;
    seen.days[day(days)].st = {};
    const { plan: forecast } = M.engine(seen, day(days)).forecast;
    const late = path.findIndex((w) => w - shift <= 64 + M.K.REACH);
    assert(Math.abs(days + forecast.days - late) <= 4, `${days}: ${days + forecast.days} ${late} ${arrival}`);
  }
});

test('weigh-ins around a marked cycle count less and nothing else changes', () => {
  const data = input();
  data.profile.sex = 'F';
  data.jobs = [];
  data.plan.versions[0].goal = { phase: 'cut', startDate: start, startWeight: 72, goalWeight: 60 };
  data.plan.versions[0].kcal = { mode: 'manuale', manual: { v: 1600 }, update: 'mai' };
  const base = M.engine(data, start).base;
  const path = M.simulate({ w0: 72, B0: base.Bh, perKg: base.perKg, rho: M.K.RHO, I: 1600, ad: 0, days: 80 });
  const first = [20, 48, 76];
  const withCycle = (bump) => {
    const seen = structuredClone(data);
    for (let i = 0; i <= 73; i++) {
      const near = Math.min(...first.map((c) => (i <= c ? (c - i) / 5 : (i - c) / 4)));
      seen.days[day(i)] = { weight: Math.round((path[i] + bump * Math.max(0, 1 - near)) * 100) / 100, wOk: true, kcal: 1600, steps: 7200, st: { kcal: 'completo' } };
    }
    return seen;
  };
  const events = [20, 48].map((c) => ({ id: 'c' + c, kind: 'ciclo', from: day(c) }));
  const at = day(73);
  const truth = M.engine(withCycle(0), at).base.R;
  const without = M.engine(withCycle(1.2), at).base.R;
  const marked = M.engine({ ...withCycle(1.2), events }, at).base.R;
  assert(Math.abs(marked - truth) < Math.abs(without - truth) * 0.8, `${truth} ${without} ${marked}`);
  /* the next cycle is expected from the distance between the last two */
  const days = M.cicloDays({ memo: {}, events });
  assert(days[day(48)] && days[day(43)] && days[day(71)] && days[day(80)] && !days[day(60)] && !days[day(81)]);
  assert.equal(Object.keys(M.cicloDays({ memo: {}, events: [] })).length, 0);
});

const slice = (first, last) => { const a = html.indexOf(first), b = html.indexOf(last, a); assert(a >= 0 && b > a, first); return html.slice(a, b); };

test('the next load follows what was actually lifted', () => {
  const page = vm.createContext({ diffDays: M.date.diff, todayStr: () => day(60), isAssisted: (n) => /assist/i.test(n), setsOf: (ex) => ex.sets, fmt: (v, d) => v.toFixed(d || 0).replace('.', ',') });
  vm.runInContext(slice('function mediana(a)', '/* carichi per la prossima seduta'), page);
  const log = (...s) => s.map(([at, kg, ...reps]) => ({ date: day(at), exercises: [{ name: 'Panca', sets: [{ kg: 20, reps: 12, w: true }, ...reps.map((r) => ({ kg, reps: r }))] }] }));
  const next = (name, list) => page.prossimoCarico(name, list);
  assert.equal(next('Panca', []), null);
  /* all sets at the usual number of repetitions: go up by one step */
  let r = next('Panca', log([46, 60, 8, 8, 7], [50, 60, 8, 8, 8]));
  assert.deepEqual([r.kg, r.su, r.testo], [62.5, true, '62,5 kg × 6']);
  /* not there yet: same load, one more repetition */
  r = next('Panca', log([46, 60, 8, 6, 6], [50, 60, 8, 7, 7]));
  assert.deepEqual([r.kg, r.reps, !!r.su], [60, 8, false]);
  /* own habits win over defaults: goes up after 10 repetitions, two kilos at a time */
  r = next('Panca', log([20, 30, 10, 10], [25, 32, 10, 10], [30, 34, 10, 10], [50, 36, 9, 8]));
  assert.deepEqual([r.kg, r.reps], [36, 9]);
  r = next('Panca', log([20, 30, 10, 10], [25, 32, 10, 10], [30, 34, 10, 10], [50, 36, 10, 10]));
  assert.deepEqual([r.kg, r.su], [38, true]);
  /* three sessions without improving: a lighter one; a long break: start lighter */
  r = next('Panca', log([44, 60, 7, 6, 6], [48, 60, 7, 6, 6], [52, 60, 6, 6, 6]));
  assert(r.kg < 60 && /più leggera/.test(r.perche));
  assert.equal(next('Panca', log([5, 60, 8, 8, 8])).kg, 55);
  /* assisted machine: progress means less help; bodyweight: one more repetition */
  const assisted = [{ date: day(55), exercises: [{ name: 'Trazioni (assistite)', sets: [{ kg: 20, reps: 8 }, { kg: 20, reps: 8 }] }] }];
  assert.equal(next('Trazioni (assistite)', assisted).kg, 17.5);
  assert.equal(next('Piegamenti', [{ date: day(55), exercises: [{ name: 'Piegamenti', sets: [{ bw: true, kg: 0, reps: 14 }] }] }]).reps, 15);
});

test('the shopping list adds up equal ingredients and scales the portions', () => {
  const recipes = new Map([
    ['a', { name: 'Riso', servings: 2, ingredients: ['200 g di riso', 'Pollo: 300 g', '1/2 cipolla', 'sale q.b.', '1 cucchiaio olio'] }],
    ['b', { name: 'Insalata', servings: 1, ingredients: ['0,1 kg riso', '2 cucchiai di olio', '2 uova'] }]
  ]);
  const page = vm.createContext({ state: { recipes }, recipeServings: (r) => r.servings, fmt: (v, d) => v.toFixed(d || 0).replace('.', ',') });
  vm.runInContext(slice('var SP_UNITA', 'function subscribeSpesa') + slice('function spLeggi(t)', 'function spSalva'), page);
  page.state.spesa = { ric: { a: 4, b: 1, gone: 3 }, fatte: {}, extra: ['Caffè'] };
  const list = Object.fromEntries(Array.from(page.spLista(), (o) => [o.nome, page.spQuanto(o)]));
  assert.equal(page.spQuanto({ n: 1, u: 'cucchiai' }), '1 cucchiaio');
  assert.deepEqual(list, { riso: '500 g', Pollo: '600 g', cipolla: '1', 'sale q.b.': '', olio: '4 cucchiai', uova: '2', 'Caffè': '' });
});


/* sei settimane uguali, poi un giorno diverso: quello che cambia viene solo da oggi */
function steady(today) {
  const data = input(), usual = { kcal: 1900, protein: 120, carbs: 220, fat: 60 }, n = 42;
  for (let i = 0; i <= n; i++) data.days[day(i)] = { ...usual, steps: 7200, weight: Math.round((72 - i * 0.05 + (i % 2 ? 0.1 : -0.1)) * 10) / 10, st: { kcal: 'completo' } };
  Object.assign(data.days[day(n)], today);
  return M.engine(data, day(n));
}

test('the same calories count the same whatever they are made of: plan, maintenance and date do not move', () => {
  const a = steady({ kcal: 2700, carbs: 420 }), b = steady({ kcal: 2700, fat: 60 + 800 / 9 });
  assert.deepEqual([a.forecast.plan.central, a.forecast.plan.from, a.forecast.plan.to, a.base.R, a.today.target.v, a.weight.trend.v], [b.forecast.plan.central, b.forecast.plan.from, b.forecast.plan.to, b.base.R, b.today.target.v, b.weight.trend.v]);
  /* il peso di domani non si prevede più: provato, sbagliava quasi quanto dire «come oggi» */
  assert.equal(a.weight.tomorrow, undefined); assert.equal(a.weight.morning, undefined); assert.equal('tomorrow' in a.snapshot, false);
});

test('the balance numbers say what they are: eaten against burned, the plan and where it leads', () => {
  const elements = {}, $ = (k) => (elements[k] = elements[k] || {});
  const fmt = (v, d) => v.toFixed(d || 0).replace('.', ','), kc = (v) => fmt(v, 0) + ' kcal', alD = (pre, d) => pre + ' ' + d;
  const days = new Map([['2026-12-01', { kcal: 1300 }], ['2026-12-02', { kcal: 1400 }]]);
  let sign = -1;
  const page = vm.createContext({ $, fmt, kc, alD, GJM: M, KCAL_KG: M.K.RHO, state: { E: {}, days }, S: () => ({ startDate: '2026-12-01' }), todayStr: () => '2026-12-03', addDays: (d, n) => M.date.add(d, n), balOf: () => ({ v: sign * 1540, intake: 1300, C: 2840 }), countTo: (e, v) => { e.v = v; }, goalDir: () => -1, fmtShort: String, sgn: String });
  vm.runInContext(slice('function renderTotal()', '/* ---------- settimane ---------- */'), page);
  page.renderTotal();
  assert.equal(elements['#tot-title'].textContent, 'Il tuo deficit dal 2026-12-01');
  assert.match(elements['#tot-spiega'].innerHTML, /Hai mangiato <b>3080 kcal in meno<\/b> di quelle che hai consumato: valgono circa <b>0,4 kg<\/b> di grasso perso\..*Conta 2 giornate complete, fino a ieri: in media 1540 kcal in meno al giorno/);
  sign = 1; page.renderTotal();
  assert.equal(elements['#tot-title'].textContent, 'Il tuo surplus dal 2026-12-01');
  vm.runInContext(slice('function weeklyDeficitBanner(W, historical)', 'function renderWeekCard()'), page);
  const text = (e, h) => page.weeklyDeficitBanner({ energyBalance: e }, h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.equal(text({ accumulated: -447, target: 4828, n: 3 }), 'Finora hai mangiato 447 kcal in più di quelle che hai consumato Per seguire il piano, domenica dovresti essere a 4828 kcal in meno . Conta i 3 giorni completi su 7.');
  assert.match(text({ accumulated: 1207, target: 4828, n: 1 }), /1207 kcal in meno di quelle che hai consumato .* 4828 kcal in meno : sei al 25%\. Conta il solo giorno completo su 7/);
  assert.match(text({ accumulated: 900, target: -1500, n: 7 }, true), /In questa settimana hai mangiato 900 kcal in meno .* Il piano prevedeva 1500 kcal in più/);
});

test('what was eaten stays in the day when Yazio updates it', () => {
  const { merge } = require('../yazio-sync.js'), cibo = { k: ['pizza', 'dolci'], s: 'molto', h: 'tardi' };
  const next = merge({ kcal: 3100, cibo, note: 'festa' }, { date: day(3), kcal: 3400, protein: 140, carbs: 420, fat: 125, steps: 5000, pending: true, capturedAt: { toMillis: () => 1 } }, M);
  assert.deepEqual([next.kcal, next.cibo, next.note], [3400, cibo, 'festa']);
});

test('curiosities are short, plain and never broken', () => {
  const G = require('../sorgenti/script/03-app/14c-curiosita.js'), D = (n) => G.add('2026-12-30', -n), caso = ((r) => () => (r = (r * 16807) % 2147483647) / 2147483647)(11), days = [], weights = [], workouts = [];
  for (let i = 90; i >= 0; i--) {
    const date = D(i), festa = i % 17 === 3;
    days.push({ date, states: { kcal: 'completo', steps: 'completo', protein: 'completo' }, riposo: i % 3 === 1, kcal: Math.round((festa ? 3300 : 1800) + 200 * caso()), steps: Math.round((i < 14 ? 9500 : 6500) + (G.week(date) === date ? 4000 : 0) + 800 * caso()), protein: i < 14 ? 170 : 120, sleepH: null, carbs: 180, fat: 60, weight: null });
    weights.push({ d: date, w: 80 - (90 - i) * 0.05 + (i % 17 === 2 ? 1.6 : 0) + 0.2 * caso() });
    if (i % 3 === 0) workouts.push({ id: 'w' + i, date, title: 'Spinta', durMin: 65, exercises: [{ name: 'Panca piana', sets: [{ kg: 50 + Math.floor((90 - i) / 15) * 2.5, reps: 8 }] }, { name: 'Trazioni', sets: [{ reps: 5 + Math.floor((90 - i) / 20) * 2 }] }] });
  }
  const r = G.build({ today: '2026-12-30', days, weights, workouts }), famiglie = new Set(r.stories.map((s) => s.family.replace(/-[a-z0-9]{6,}$/, '')));
  assert(r.stories.length > 30 && famiglie.size >= 10, [...famiglie].join(' '));
  for (const s of r.stories.concat(r.guides)) {
    const tutto = [s.num, s.un, s.testo, s.nota, ...s.righe.flat()].join(' ');
    assert(s.un && s.testo.length > 8 && s.testo.length <= 130, s.id + ': ' + s.testo); assert.doesNotMatch(tutto, /undefined|NaN|Infinity|\[object|mediana|osservazion|soglia|registrazion|archivio/i, tutto);
    assert(s.kind === 'guide' || /\d/.test(s.num), s.id); assert(s.righe.length <= 4, s.id);
  }
  /* una grande e un numero pari di piccole, mai due dello stesso tipo */
  assert(r.highlights.length % 2 === 1 && r.highlights.length <= 7); assert.equal(new Set(r.highlights.map((s) => s.highlightGroup || s.family)).size, r.highlights.length);
  assert(r.stories.some((s) => s.family === 'bilancia-episodio' && /acqua/.test(s.testo))); assert(r.stories.some((s) => s.id.startsWith('traguardo-passi') && /km a piedi/.test(s.testo)));
  const vuoto = G.build({ today: '2026-12-30' }); assert.deepEqual([vuoto.stories.length, vuoto.highlights.length], [0, 0]);
});

test('a password manager cannot mistake the page for a sign-in form', () => {
  const pagina = readFileSync(join(__dirname, '..', 'sorgenti', 'pagina.html'), 'utf8');
  assert.doesNotMatch(pagina, /type="password"/); assert.match(pagina.match(/<input id="r-search"[^>]*>/)[0], /autocomplete="off"/);
});

/* il racconto del mese e dell'anno, con periodi inventati */
const racconto = require('../sorgenti/script/03-app/14d-racconto.js'), piuGiorni = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function periodo({ da = '2026-11-01', a = '2026-11-30', oggi = '2026-12-30', tipo = 'mese', verso = -1, bil = -500, passi = 8000, prot = 140, stato = 'ok', aSettimana = 3, segnaOgni = 1, prima = true, sonno = 7.5, nota = '', cresce = 1, nome = 'Ada Prova', assistito = false, sgarri = [] } = {}) {
  const tratto = (x, y, k) => { const o = []; for (let d = x, i = 0; d <= y && d <= oggi; d = piuGiorni(d, 1), i++) { const si = i % segnaOgni === 0; o.push({ d, kcal: si ? 1800 + i : null, piena: si, stato: si ? stato : 'none', passi: si ? passi + (i % 7) * 100 * k : 0, prot: si ? prot : 0, sonno: si ? sonno : 0, nota: i === 4 ? nota : '', pasti: si ? ['Riso e pollo', i % 2 ? 'Yogurt' : 'Uova'] : [], bil: si ? bil : null, meta: si ? 1850 : null, piano: si ? 500 : null, qualcosa: si }); if (k === 1 && si && sgarri.includes(i)) Object.assign(o[i], { kcal: 4850, bil: -500 + 0.9 * 3000, stato: 'over' }); } return o; };
  const sedute = [], inizio = prima ? piuGiorni(da, -30) : da; let n = 0; for (let d = inizio; d <= a && d <= oggi; d = piuGiorni(d, 1)) if (aSettimana && ((Date.parse(d) / 864e5) % 7) < aSettimana) { const kg = 60 + cresce * Math.floor(n++ / 4) * 2.5; sedute.push({ d, titolo: 'Spinta', min: 60, ora: '19:05', esercizi: [{ nome: 'Panca piana', serie: [{ kg, rip: 8 }, { kg, rip: 8 }], muscoli: { petto: 1, tric: 0.5 } }, { nome: 'Dip', assistito, serie: [{ kg: 0, rip: 8 + (d >= da ? 2 : 0) }], muscoli: { tric: 1 } }, ...(d >= da && prima ? [{ nome: 'Croci', serie: [{ kg: 12, rip: 12 }], muscoli: { petto: 1 } }] : []), { nome: 'Corsa', cardio: true, serie: [{ kg: 0, rip: 1 }], muscoli: {} }] }); }
  const G = tratto(da, a, 1), linea = G.map((g, i) => ({ d: g.d, w: 80 + verso * i * 0.06 }));
  return { oggi, nome, tipo, da, a, giorni: G, prima: prima ? { da: piuGiorni(da, -30), a: piuGiorni(da, -1), giorni: tratto(piuGiorni(da, -30), piuGiorni(da, -1), 0.5) } : null, sedute, muscoli: { petto: 'Pettorali', tric: 'Tricipiti' }, kcalKg: 7700, linea, pesate: linea.map((p, i) => ({ d: p.d, w: p.w + (i % 3 - 1) * 0.3 })), pesoDa: linea.length ? linea[0].w : null, pesoA: linea.length ? linea.at(-1).w : null, obiettivo: verso ? { inizio: 82, meta: 82 + verso * 8, ora: 82 + verso * 4, verso, arrivo: '2027-03-08' } : null };
}
const scenaDi = (r, id) => r.scene.find((s) => s.id === id), CASI = [{}, { verso: 1, bil: 300 }, { verso: 0, bil: 0 }, { bil: 400 }, { aSettimana: 0 }, { prima: false }, { segnaOgni: 9 }, { passi: 0, sonno: 0, prot: 0 }, { a: '2026-12-31', da: '2026-12-01' }, { tipo: 'anno', da: '2026-01-01', a: '2026-12-31', passi: 12000 }, { tipo: 'anno', da: '2025-03-10', a: '2025-12-31', prima: false }, { passi: 60, aSettimana: 1 }, { nome: '', nota: 'Prima corsa sotto la pioggia, e mi è pure piaciuta. '.repeat(5) }, { stato: 'none', verso: 0 }, { aSettimana: 6, passi: 15000, cresce: 3 }, { da: '2026-10-01', a: '2026-10-31' }, { da: '2026-09-01', a: '2026-09-30' }, { da: '2026-08-01', a: '2026-08-31' }, { tipo: 'percorso', da: '2026-08-10', a: '2026-12-30', prima: false }, { tipo: 'percorso', da: '2026-12-22', a: '2026-12-30', prima: false }];

test('the month story speaks in short, whole sentences and never judges or guesses a gender', () => {
  for (const caso of CASI) {
    const r = racconto.scrivi(periodo(caso)), ids = r.scene.map((s) => s.id), di = (s) => JSON.stringify(caso) + ' ' + s.id + ': ' + JSON.stringify(s).slice(0, 300);
    assert.equal(ids[0], 'copertina'); assert.equal(ids.at(-1), 'finale'); assert.equal(new Set(ids).size, ids.length, ids.join()); assert(r.scene.length <= 36, 'troppe scene');
    for (const s of r.scene) {
      const testi = [s.k, s.t, s.s, s.u, s.nome, s.uno].concat((s.scelte || []), (s.lista || []).map((x) => x.nome + ' ' + (x.x || x.ora + ' ' + x.prima)), (s.righe || []).map((x) => x.nome + ' ' + x.ora + ' ' + x.diff), (s.motivi || []).map((x) => x.slice(0, 2)).flat(), (s.dati || []).flat(), s.dopo, s.era, s.indizi || [], (s.voci || []).map((x) => x.nome + ' ' + x.x), (s.parti || []).map((x) => x.nome + ' ' + x.q), (s.mesi || []).map((x) => x.nome + ' ' + x.x), (s.carte || []).flat(), (s.proposte || []).map((x) => x.testo + ' ' + x.da)).filter((x) => x != null);
      for (const t of testi) { assert.equal(typeof t, 'string', di(s)); assert.doesNotMatch(t, /undefined|NaN|Infinity|null|\[object/, di(s)); if (s.id !== 'ricordo') assert.doesNotMatch(t, /\b(stat[oa]|brav[oai]|pront[oa]|troppo|purtroppo|peggio|male|scars[oa]|poc[oh]i?)\b/i, di(s)); }
      if (s.quiz) assert(s.t == null || s.t.length <= 90, di(s)); if (s.parti) assert.equal(s.parti.reduce((x, y) => x + y.q, 0), 100, di(s));
      for (const t of [s.t, s.s]) if (t && !s.quiz && s.id !== 'ricordo') { assert(t.length <= 82, di(s)); assert(t.replace(/\. E intanto/, ' e intanto').split(/[.!?] /).length <= 1 || s.id === 'presenza' || s.id === 'tipo', di(s)); }
      if (s.n != null) assert(Number.isFinite(s.n) && s.n >= 0, di(s)); if (s.id === 'ricordo') assert(s.t.length <= 120, di(s));
      /* chi condivide parla di sé */
      if (!s.quiz && s.id !== 'ricordo') for (const t of [s.k, s.t, s.s].concat((s.motivi || []).map((m) => m[1]))) assert.doesNotMatch(racconto.mio(t), /\b(tu|tuo|tua|tuoi|tue|te|ti|hai|cammini|decidi)\b/i, racconto.mio(t));
    }
    for (const q of r.scene.filter((s) => s.quiz)) {
      if (!q.gioco) { assert(q.scelte.length >= 2 && q.scelte.length <= 4 && new Set(q.scelte).size === q.scelte.length, di(q)); assert(q.giusta >= 0 && q.giusta < q.scelte.length, di(q)); }
      /* col cursore la risposta sta dentro, non a metà e non dove si parte */
      if (q.gioco === 'cursore') { const w = q.max - q.min; assert(q.min < q.vero && q.vero < q.max && q.parte >= q.min && q.parte <= q.max && Math.abs(q.parte - q.vero) >= 0.12 * w, di(q)); }
      if (q.gioco === 'ordina') assert.equal(new Set(q.voci.map((v) => v.v)).size, 3, di(q)); if (q.gioco === 'carte') assert.equal(q.carte.length, 3, di(q)); if (q.gioco === 'missione') assert(q.proposte.length && q.proposte.every((x) => x.v > 0), di(q));
    }
    assert.deepEqual(racconto.scrivi(periodo(caso)).scene, r.scene, 'le risposte non devono cambiare posto riguardando lo stesso mese');
  }
  assert.equal(racconto.mio('Di solito cammini di più di sabato. La tua strada, i tuoi esercizi: hai vinto.'), 'Di solito cammino di più di sabato. La mia strada, i miei esercizi: ho vinto.');
});

test('the month story counts what is really there', () => {
  const viste = new Set();
  /* le carte girano ogni mese: guardandone quattro di fila si vedono tutte */
  for (const [da, a, n] of [['2026-08-01', '2026-08-31', 31], ['2026-09-01', '2026-09-30', 30], ['2026-10-01', '2026-10-31', 31], ['2026-11-01', '2026-11-30', 30]]) {
    const I = periodo({ da, a }), r = racconto.scrivi(I), passi = I.giorni.reduce((x, g) => x + g.passi, 0), dentro = I.sedute.filter((x) => x.d >= I.da), serie = dentro.flatMap((x) => x.esercizi.filter((e) => !e.cardio).flatMap((e) => e.serie)), volume = serie.reduce((u, q) => u + q.kg * q.rip, 0), kcal = I.giorni.reduce((x, g) => x + (g.kcal || 0), 0), conta = (id, v) => { const q = scenaDi(r, id); if (!q) return; viste.add(id); assert.equal(q.n, v, id + ' ' + da); };
    r.scene.forEach((x) => { if (x.quiz) viste.add(x.id); });
    conta('passi', passi); conta('palestra', dentro.length); conta('sollevati', Math.round(volume)); conta('energia', 500 * n); conta('presenza', n); conta('centro', n); conta('sonno', Math.round(7.5 * n)); conta('ripetizioni', serie.reduce((u, q) => u + q.rip, 0)); conta('camminata', Math.round(passi / 6000)); conta('pista', Math.round(passi * 0.0007 / 0.4)); conta('tavola', kcal); conta('volata', n); conta('passi-giorni', Math.max(...I.giorni.map((g) => g.passi)));
    assert.match(scenaDi(r, 'passi').t, new RegExp(String(Math.round(passi * 0.0007)))); { const e = scenaDi(r, 'energia'), kg = +e.t.match(/^Pari a circa ([\d,]+)\u00a0kg di grasso\.$/)[1].replace(',', '.'); assert(Math.abs(kg - 500 * n / 7700) <= 0.05, e.t); assert.equal(e.k, 'Il tuo deficit calorico totale'); assert.equal(e.u, 'kcal'); const posto = (id) => r.scene.findIndex((x) => x.id === id); assert.deepEqual([posto('quiz-deficit') - posto('sgarri'), posto('energia') - posto('sgarri'), posto('peso') - posto('sgarri')], [1, 2, 3], 'sgarri, indovinello, deficit, bilancia: un capitolo solo'); const q = scenaDi(r, 'quiz-deficit'), detto = q.scelte.map((x) => +x.replace(/\D/g, '')); assert(Math.abs(detto[q.giusta] / e.n - 1) < 0.05, q.scelte.join()); detto.forEach((x, k) => { if (k !== q.giusta) assert(Math.abs(x / e.n - 1) > 0.28, q.scelte.join()); }); assert.deepEqual(detto, detto.slice().sort((x, y) => x - y)); assert.equal(q.mazzo.length, 3); assert.deepEqual(scenaDi(r, 'finale').dati.find((d) => d[0] === 'Deficit'), ['Deficit', (500 * n).toLocaleString('it-IT') + ' kcal']); }
    const quiz = scenaDi(r, 'quiz-passi'); if (quiz) { const detto = +quiz.scelte[quiz.giusta].replace(/\D/g, ''); assert(Math.abs(detto / passi - 1) < 0.05, quiz.scelte.join()); quiz.scelte.forEach((x, k) => { if (k !== quiz.giusta) assert(Math.abs(+x.replace(/\D/g, '') / passi - 1) > 0.3, x); }); }
    const cur = scenaDi(r, 'cursore-passi'); if (cur) assert.equal(cur.vero, Math.round(passi / n)); const curK = scenaDi(r, 'cursore-kcal'); if (curK) assert.equal(curK.vero, Math.round(kcal / n));
  }
  for (const id of ['quiz-passi', 'cursore-passi', 'cursore-kcal', 'ripetizioni', 'camminata', 'pista', 'volata', 'sonno', 'carte']) assert(viste.has(id), 'in quattro mesi non si vede mai ' + id);
  const I = periodo(), r = racconto.scrivi(I);
  /* un record batte quello che c'era prima del mese; un esercizio nuovo non c'era; la corsa non è un esercizio con i pesi */
  assert.deepEqual(scenaDi(r, 'record').lista.map((x) => x.nome).sort(), ['Dip', 'Panca piana']); assert.equal(scenaDi(r, 'nuovi').uno, 'Croci'); assert(!scenaDi(r, 'top').lista.some((x) => x.nome === 'Corsa'));
  assert(!racconto.scrivi(periodo({ assistito: true })).scene.find((s) => s.id === 'record').lista.some((x) => x.nome === 'Dip'), 'con l\'aiuto della macchina non si contano record');
  /* chi ha appena iniziato si confronta con la sua prima volta, e non ha un mese prima */
  const nuovo = racconto.scrivi(periodo({ prima: false })); assert.equal(scenaDi(nuovo, 'record').u, 'esercizio migliorato'); assert(!scenaDi(nuovo, 'nuovi') && !scenaDi(nuovo, 'confronto'));
});

/* un anno pieno, con tutto quello che si può segnare */
function anno(tipo, da, a, oggi = '2026-12-30', o = {}) {
  let r = 5; const caso = () => (r = (r * 16807) % 2147483647) / 2147483647, giorni = [], sedute = [], ES = { Spinta: [['Panca piana', 'petto', 60, 4], ['Alzate laterali', 'spalle', 10, 3], ['Pushdown', 'tric', 25, 2]], Tirata: [['Trazioni', 'dorso', 0, 4], ['Rematore', 'dorso', 50, 3], ['Curl', 'bic', 14, 2]], Gambe: [['Squat', 'quad', 80, 5], ['Stacco rumeno', 'fem', 70, 3], ['Calf', 'polp', 60, 2]] }, wd = (d) => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
  for (let d = '2025-10-06', i = 0; d <= oggi; d = piuGiorni(d, 1), i++) {
    const w = wd(d); giorni.push({ d, kcal: Math.round(1900 + 500 * caso() + (w === 5 ? 500 : 0)), piena: i % 9 !== 4, stato: i % 4 ? 'ok' : 'over', passi: Math.round(5000 + 7000 * caso() + (w === 6 ? 3000 : 0)), prot: Math.round(110 + 40 * caso()), carb: Math.round(200 + 40 * caso()), gras: Math.round(55 + 20 * caso()), sonno: 6.5 + 1.8 * caso(), nota: i % 37 === 5 ? 'Corsa al parco con il sole' : '', pasti: ['Uova', i % 3 ? 'Riso e pollo' : 'Pasta', i % 5 ? 'Pesce' : 'Pizza'], bil: -480, qualcosa: true });
    if ([0, 2, 3, 4].includes(w) && caso() > 0.12) { const t = ['Spinta', 'Tirata', 'Gambe'][sedute.length % 3]; sedute.push({ d, titolo: t, min: Math.round(50 + 45 * caso()), ora: '18:' + (10 + Math.floor(40 * caso())), esercizi: ES[t].concat(i % 60 < 20 && t === 'Gambe' ? [['Hip thrust', 'glut', 90, 3]] : []).map(([nome, m, kg, n]) => ({ nome, serie: Array.from({ length: n }, () => ({ kg: kg ? kg + Math.floor(i / 25) * 2.5 : 0, rip: 8 })), muscoli: { [m]: 1 } })) }); }
  }
  const tratto = (x, y) => giorni.filter((g) => g.d >= x && g.d <= y), G = tratto(da, a), linea = G.map((g, i) => ({ d: g.d, w: 82 - i * 0.05 })), fine = piuGiorni(da, -1), inizio = fine.slice(0, 8) + '01';
  return { oggi, nome: 'Ada', tipo, da, a, giorni: G, prima: tipo === 'mese' && tratto(inizio, fine).length ? { da: inizio, a: fine, giorni: tratto(inizio, fine) } : null, sedute, muscoli: { petto: 'Pettorali', spalle: 'Spalle laterali', tric: 'Tricipiti', dorso: 'Dorsali', bic: 'Bicipiti', quad: 'Quadricipiti', fem: 'Femorali', polp: 'Polpacci', glut: 'Glutei' }, gruppi: { Spinta: ['petto', 'spalle', 'tric'], Tirata: ['dorso', 'bic'], Gambe: ['quad', 'fem', 'polp', 'glut'] }, kcalKg: 7700, linea, pesate: linea, pesoDa: 82, pesoA: linea.at(-1).w, obiettivo: { inizio: 84, meta: 74, ora: 79, verso: -1, arrivo: '2027-03-08' }, missioni: o.missioni || null };
}
const ultimo = (m) => piuGiorni(piuGiorni(m + '-28', 5).slice(0, 7) + '-01', -1), MESI26 = Array.from({ length: 12 }, (_, i) => '2026-' + String(i + 1).padStart(2, '0')), SEMPRE = /^(copertina|presenza|passi|palestra|top|sollevati|muscoli|record|nuovi|tavola|centro|sgarri|quiz-deficit|energia|peso|oro|confronto|tipo|strada|missione|missione-esito|finale)$/;

test('two months in a row never tell the same story', () => {
  let prima = null; const tutte = new Set();
  for (const m of MESI26) {
    const r = racconto.scrivi(anno('mese', m + '-01', ultimo(m))), ids = r.scene.map((s) => s.id), girano = ids.filter((x) => !SEMPRE.test(x)), giochi = r.scene.filter((s) => s.quiz && !SEMPRE.test(s.id)).map((s) => s.id); ids.forEach((x) => tutte.add(x));
    assert(ids.length >= 24, m + ': ' + ids.length + ' scene'); assert(girano.length >= 9, m + ': ' + girano.join()); assert(giochi.length >= 4, m + ': ' + giochi.join());
    /* due giochi di fila, mai */
    r.scene.forEach((s, i) => { if (i && s.quiz && r.scene[i - 1].quiz) assert(/missione/.test(s.id), m + ': ' + r.scene[i - 1].id + ' e ' + s.id); });
    if (prima) { const uguali = girano.filter((x) => prima.girano.includes(x)); assert(uguali.length <= 3, m + ' ripete ' + uguali.join()); assert(giochi.filter((x) => prima.giochi.includes(x)).length <= 1, m + ' rifà ' + giochi.join()); const t = r.scene.find((s) => s.id === 'tavola').t.replace(/\d+/, ''); assert.notEqual(t, prima.t); prima.t = t; }
    prima = { girano, giochi, t: r.scene.find((s) => s.id === 'tavola').t.replace(/\d+/, '') };
  }
  assert(tutte.size >= 45, 'in un anno solo ' + tutte.size + ' scene diverse');
});

test('the whole journey starts from the first day and ends today, and compares then with now', () => {
  const r = racconto.scrivi(anno('percorso', '2025-10-06', '2026-12-30')), di = (id) => scenaDi(r, id); assert.equal(r.P.titolo, 'Tutto il percorso'); assert.match(di('copertina').s, /^Dal 6 ottobre 2025 a oggi/);
  assert.match(di('giorno-uno').t, /^Lunedì 6 ottobre 2025$/); assert.equal(di('giorno-uno').motivi.find((x) => /pesata/.test(x[1]))[2], 1, 'il peso non deve finire nell\'immagine da condividere'); assert(di('allora').righe.every((x) => /^Prima .*, adesso /.test(x.ora)));
  assert(di('mesi').mesi.length === 5 && di('mesi').mesi.at(-1).nome === 'Dicembre'); assert(new Set(di('presenza').griglia.map((g) => g.d.slice(0, 7))).size <= 12); assert.match(di('finale').t, /continua/); assert(!di('confronto') && !di('missione') && !di('nuovi'));
  /* pochi giorni: niente confronti che non reggono */
  assert(!scenaDi(racconto.scrivi(anno('percorso', '2026-12-20', '2026-12-30')), 'allora'));
});

test('a mission asks for a little more than last month, and next month says how it went', () => {
  const m = scenaDi(racconto.scrivi(anno('mese', '2026-12-01', '2026-12-31')), 'missione'); assert.equal(m.per, '2027-01'); assert(m.proposte.length >= 2 && !m.presa);
  const N = racconto.scrivi(anno('mese', '2026-12-01', '2026-12-31')).N; for (const p of m.proposte) { const ora = racconto.missioni[p.t].ora(N); assert(p.v > ora && p.v <= ora * 1.35, JSON.stringify(p) + ' da ' + ora); }
  /* all'inizio del mese la missione è per quel mese, con i numeri di quello prima */
  assert.equal(scenaDi(racconto.scrivi(anno('mese', '2026-12-01', '2026-12-31', '2026-12-09')), 'missione').per, '2026-12'); assert(!scenaDi(racconto.scrivi(anno('mese', '2026-06-01', '2026-06-30')), 'missione'), 'un mese di tanto tempo fa non dà missioni');
  const esito = (v, a = '2026-11') => scenaDi(racconto.scrivi(anno('mese', a + '-01', ultimo(a), '2026-12-30', { missioni: { [a]: { t: 'passi', v } } })), 'missione-esito');
  assert.equal(esito(5000).k, 'Missione compiuta'); assert.equal(esito(5000).q, 1); assert.match(esito(20000).s, /% della strada/); assert.match(esito(20000, '2026-12').s, /ancora aperto/); assert(scenaDi(racconto.scrivi(anno('mese', '2026-12-01', '2026-12-31', '2026-12-30', { missioni: { '2027-01': { t: 'palestra', v: 14 } } })), 'missione').presa);
});

test('two months face to face: same days, whole months, and a fair score', () => {
  const G = require('../sorgenti/script/03-app/14e-paragona.js'), M1 = anno('mese', '2026-10-01', '2026-10-31'), M2 = anno('mese', '2026-11-01', '2026-11-30'), r = G.scrivi(M1, M2, { nomi: ['ottobre', 'novembre'], giorni: 0 }), di = (x, id) => scenaDi(x, id);
  assert.equal(r.scene[0].id, 'vs-copertina'); assert.equal(r.scene.at(-1).id, 'vs-finale'); assert.equal(new Set(r.scene.map((s) => s.id)).size, r.scene.length);
  for (const id of ['vs-passi', 'vs-corsa', 'vs-palestra', 'vs-volume', 'vs-forza', 'vs-muscoli', 'vs-tempo', 'vs-diario', 'vs-centro', 'vs-kcal', 'vs-proteine', 'vs-sonno', 'vs-peso']) assert(di(r, id), 'manca ' + id);
  const media = (I) => I.giorni.reduce((x, g) => x + g.passi, 0) / I.giorni.length, p = di(r, 'vs-passi'); assert.equal(p.vince, media(M1) > media(M2) ? 'a' : 'b'); assert(p.quiz && p.gioco === 'torri'); assert.equal(di(r, 'vs-palestra').testi[0], String(M1.sedute.filter((x) => x.d >= M1.da && x.d <= M1.a).length));
  /* le calorie non danno punti; il punteggio conta le voci vinte, e nessun gioco su un pareggio */
  assert.equal(di(r, 'vs-kcal').vince, null); const voci = r.scene.filter((s) => s.testi); assert.deepEqual(di(r, 'vs-finale').punti, ['a', 'b'].map((k) => voci.filter((s) => s.vince === k).length)); assert(voci.filter((s) => s.quiz).every((s) => s.vince === 'a' || s.vince === 'b')); assert(di(r, 'vs-finale').righe.length <= 8);
  /* stessi giorni: 1–7 contro 1–7 */
  const taglia = (I, n) => Object.assign({}, I, { a: I.giorni[n - 1].d, giorni: I.giorni.slice(0, n), linea: I.linea.slice(0, n), pesoA: I.linea[n - 1].w }), sette = G.scrivi(taglia(M1, 7), taglia(M2, 7), { nomi: ['ottobre', 'novembre'], giorni: 7 }); assert.match(di(sette, 'vs-copertina').s, /^Stessi giorni: dal 1 al 7\.$/); assert.equal(di(sette, 'vs-corsa').linee[0].length, 7); assert(!/a settimana/.test(di(sette, 'vs-palestra').k));
  /* sette giorni contro un mese intero: si va a settimana, o il mese intero vincerebbe sempre */
  const misto = G.scrivi(M1, taglia(M2, 7), { nomi: ['ottobre', 'novembre'], giorni: 0 }); assert.match(di(misto, 'vs-palestra').k, /a settimana/); assert.match(di(misto, 'vs-peso').k, /a settimana/); assert(di(misto, 'vs-volume').v[0] < di(r, 'vs-volume').v[0] / 3);
  /* il peso: vince chi va verso l'obiettivo, e i chili assoluti non compaiono mai */
  const su = G.scrivi(Object.assign({}, M1, { pesoA: 80 }), Object.assign({}, M2, { pesoA: 81.5 }), { nomi: ['ottobre', 'novembre'], giorni: 0 }), giu = G.scrivi(Object.assign({}, M1, { pesoA: 83, obiettivo: { inizio: 70, meta: 90, ora: 82, verso: 1 } }), Object.assign({}, M2, { pesoA: 82.4, obiettivo: { inizio: 70, meta: 90, ora: 82, verso: 1 } }), { nomi: ['ottobre', 'novembre'], giorni: 0 }); assert.equal(di(su, 'vs-peso').vince, 'a'); assert.equal(di(giu, 'vs-peso').vince, 'a'); assert.deepEqual(di(su, 'vs-peso').testi, ['−2 kg', '−0,5 kg']);
  for (const x of [r, sette, misto, su]) for (const s of x.scene) for (const t of [s.k, s.t, s.s, s.domanda].concat(s.testi || [], (s.righe || []).flatMap((q) => [q.nome, q.a, q.b])).filter((v) => v != null)) { assert.doesNotMatch(String(t), /undefined|NaN|Infinity|null|\[object/, s.id + ': ' + t); assert.doesNotMatch(String(t), /\b(stat[oa]|vist[oa]|brav[oai]|peggio|male)\b/i, s.id + ': ' + t); }
  /* niente dati: si dice, senza inventare */
  const v = (I) => Object.assign({}, I, { giorni: I.giorni.map((g) => ({ d: g.d, kcal: null, piena: false, stato: 'none', passi: 0, prot: 0, sonno: 0, nota: '', pasti: [], bil: null, qualcosa: false })), sedute: [], linea: [], pesate: [], pesoDa: null, pesoA: null }); assert.deepEqual(G.scrivi(v(M1), v(M2), { nomi: ['ottobre', 'novembre'], giorni: 0 }).scene.map((s) => s.id), ['vs-copertina', 'vs-finale']);
});

test('the month story only tells what the data supports', () => {
  const vuoto = periodo(); vuoto.giorni.forEach((g) => Object.assign(g, { kcal: null, piena: false, stato: 'none', passi: 0, prot: 0, sonno: 0, pasti: [], bil: null, qualcosa: false })); vuoto.sedute = []; vuoto.linea = []; vuoto.pesate = []; vuoto.pesoDa = vuoto.pesoA = null; vuoto.obiettivo = null;
  assert.deepEqual(racconto.scrivi(vuoto).scene.map((s) => s.id), ['copertina', 'finale']);
  /* contro l'obiettivo non si fanno scene sull'energia; il peso si racconta comunque, senza giudizi */
  assert(!scenaDi(racconto.scrivi(periodo({ bil: 400 })), 'energia')); assert.match(scenaDi(racconto.scrivi(periodo({ verso: 1, bil: 300 })), 'energia').t, /in più/);
  /* il deficit: se mancano dei giorni si dice quanti ne conta; sotto il chilo si parla in grammi; un conto di poche calorie non fa una scena */
  const conto = (o) => scenaDi(racconto.scrivi(periodo(o)), 'energia'); assert.match(conto({ segnaOgni: 2 }).u, /^kcal in 15 giorni completi$/); assert.match(conto({ bil: -100 }).t, /^Pari a circa 390\u00a0g di grasso\.$/); assert.match(conto({ bil: -30 }).s, /mezzo panetto/); assert(!conto({ bil: -20 })); assert(!conto({ verso: 0, bil: -500 }));
  /* all'inizio la bilancia scende più del grasso: se ne va anche acqua, e si dice. Dal secondo mese no */
  const inizio = (o) => scenaDi(racconto.scrivi(periodo(Object.assign({ bil: -60 }, o))), 'peso').s; assert.match(inizio({ prima: false }), /di grasso circa 230\u00a0g.*acqua/i); assert.doesNotMatch(inizio({}), /acqua/);
  /* la strada è quella di adesso: in un mese passato non c'entra */
  assert(!scenaDi(racconto.scrivi(periodo()), 'strada')); assert(scenaDi(racconto.scrivi(periodo({ da: '2026-12-01', a: '2026-12-31' })), 'strada')); assert.match(scenaDi(racconto.scrivi(periodo({ da: '2026-12-01', a: '2026-12-31' })), 'finale').s, /Manca un giorno/);
  /* il tipo cambia con quello che si è fatto, non solo con quanto si è segnato */
  const tipo = (o) => scenaDi(racconto.scrivi(periodo(Object.assign({ stato: 'none', verso: 0, bil: 0, cresce: 0, passi: 5000, aSettimana: 1, prima: false }, o))), 'tipo'), base = tipo({});
  assert.equal(base.nome, 'Orologio svizzero'); assert.equal(tipo({ passi: 12000 }).nome, 'Razzo'); assert.equal(tipo({ aSettimana: 5 }).nome, 'Montagna'); assert.equal(tipo({ stato: 'ok' }).nome, 'Freccia'); assert.equal(tipo({ passi: 12000, aSettimana: 5, stato: 'ok' }).nome, 'Supernova'); assert.equal(tipo({ segnaOgni: 6 }).nome, 'Germoglio'); assert(!('precisione' in base.q), 'senza obiettivi la precisione non si misura');
  /* paragoni che si riescono a immaginare */
  for (const kg of [1500, 4000, 14000, 60000, 130000, 900000]) assert(racconto.paragonePeso(kg).n >= 1 && racconto.paragonePeso(kg).n <= 9, kg); assert.equal(racconto.strada(143).frase, 'Più o meno come da Milano a Torino.'); assert.equal(racconto.strada(5), null);
});

test('the cheat-day page counts only real ones, says what they cost in days of deficit, and never scolds', () => {
  const S = (o) => scenaDi(racconto.scrivi(periodo(o)), 'sgarri'), T = racconto.attrezzi.tempo, tre = S({ sgarri: [5, 12, 20] }), una = S({ sgarri: [7] }), zero = S({}), tanti = S({ sgarri: [1, 3, 5, 7, 9, 11, 13, 15] });
  /* ogni sgarro: 3000 kcal sopra l'obiettivo, 2700 di deficit perse, a 500 al giorno: 5,4 giorni */
  assert.equal(tre.k, 'A novembre hai sgarrato'); assert.equal(tre.n, 3); assert.equal(tre.u, 'volte'); assert.equal(tre.t, 'Ti sono costati più di 2 settimane di deficit in più.'); assert.deepEqual(tre.giorni.map((g) => [g.g, g.kcal]), [['6 nov', 4850], ['13 nov', 4850], ['21 nov', 4850]]); assert.match(tre.s, /valsa la pena e che te li sia goduti!$/);
  assert.equal(una.u, 'volta'); assert.equal(una.t, 'Ti è costato circa 5 giorni di deficit in più.'); assert.match(una.s, /te lo sia goduto!$/); assert.equal(zero.n, 0); assert.equal(zero.t, 'Nemmeno uno sgarro in 30 giorni completi.'); assert.equal(zero.costo, null); assert.equal(zero.s, '');
  assert.equal(tanti.n, 8); assert.equal(tanti.giorni.length, 5); assert.equal(tanti.altri, 3); assert.match(S({ tipo: 'anno', da: '2026-01-01', a: '2026-12-31', sgarri: [3] }).k, /^Nel 2026 hai sgarrato$/);
  /* duecento calorie in più non sono uno sgarro; chi vuole crescere non ha sgarri; con pochi giorni completi non si dice zero */
  const poco = periodo(); poco.giorni[4].kcal = 2240; assert.equal(scenaDi(racconto.scrivi(poco), 'sgarri').n, 0); poco.giorni[4].kcal = 2320; assert.equal(scenaDi(racconto.scrivi(poco), 'sgarri').n, 1); assert(!S({ verso: 1, bil: 300, sgarri: [5] })); assert(!S({ verso: 0, bil: 0 })); assert(!S({ segnaOgni: 9 }));
  /* nel riepilogo finale ci sono tutti e due, accanto; e chi condivide parla di sé */
  const D = scenaDi(racconto.scrivi(periodo({ sgarri: [5, 12, 20] })), 'finale').dati, i = D.findIndex((d) => d[0] === 'Deficit'); assert.deepEqual(D[i + 1], ['Sgarri', '3']); assert.equal(D.length % 2, 0); assert(D.length <= 8);
  assert.equal(racconto.mio(tre.s), 'Ne è valsa la pena, e me li sono goduti!'); assert.equal(racconto.mio(una.s), 'Ne è valsa la pena, e me lo sono goduto!'); assert.equal(racconto.mio(tre.t), 'Mi sono costati più di 2 settimane di deficit in più.');
  assert.match(scenaDi(racconto.scrivi(periodo({ sgarri: [5] })), 'quiz-deficit').invito, /^Sgarri compresi/); assert.match(scenaDi(racconto.scrivi(periodo({ verso: 1, bil: 300 })), 'quiz-deficit').t, /surplus/);
  for (const [g, d] of [[0.4, 'meno di un giorno'], [1.1, 'circa un giorno'], [3.4, 'circa 3 giorni'], [7.2, 'circa una settimana'], [9, 'circa 9 giorni'], [12.4, 'quasi 2 settimane'], [14.3, 'circa 2 settimane'], [17, 'più di 2 settimane'], [19.6, 'quasi 3 settimane'], [21, 'circa 3 settimane'], [70, 'circa 10 settimane'], [92, 'circa 3 mesi'], [100, 'più di 3 mesi']]) assert.equal(T(g), d, String(g));
});

test('a job already in the diary moves the arrival date from its first day, and stops at its end', () => {
  const { data, today } = followed({ manual: true, kg: 5 }), con = (jobs) => M.engine(Object.assign({}, data, { jobs }), today).forecast.plan.central, lavoro = { type: 'in_piedi_moderato', hoursWeek: 40 }, da = M.date.add(today, 5);
  const senza = con([]), sempre = con([{ from: da, ...lavoro }]), finito = con([{ from: da, to: M.date.add(da, 13), ...lavoro }]), lontano = con([{ from: M.date.add(today, 700), ...lavoro }]);
  assert(sempre < finito && finito < senza, [sempre, finito, senza].join(' ')); assert.equal(lontano, senza, 'un lavoro che comincia dopo l\'arrivo non conta');
  assert.equal(con([{ from: da, type: 'seduto', hoursWeek: 40 }]), senza, 'stare seduti non aggiunge niente');
  /* finché non comincia, il consumo di oggi è quello di prima */
  const E0 = M.engine(Object.assign({}, data, { jobs: [] }), today), E1 = M.engine(Object.assign({}, data, { jobs: [{ from: da, ...lavoro }] }), today); assert.equal(E1.today.consumption.v, E0.today.consumption.v);
  /* un lavoro finito non vale più */
  const L = [{ from: day(0), to: day(10), ...lavoro }]; assert.equal(M.jobAt(L, day(10)).type, 'in_piedi_moderato'); assert.equal(M.jobAt(L, day(11)), null); assert.equal(M.jobAt(L, M.date.add(day(0), -1)), null);
});

/* ---------- la sfida della settimana ---------- */
const sfida = require('../sorgenti/script/03-app/14g-sfida.js'), TUTTO = { calories: true, steps: true, workouts: true }, casuale = (seme) => () => (seme = (seme * 16807) % 2147483647) / 2147483647;
/* una giornata come la pubblica il telefono: kcal null = non segnata */
const giornata = (kcal, passi, sedute, target = 2000, state) => ({ calories: { value: kcal, target, state: state || (kcal == null ? 'mancante' : 'completo') }, steps: { value: passi }, workouts: sedute });
const aCaso = (c, n = 7, target = 2000) => Array.from({ length: 7 }, (_, i) => (i < n ? giornata(c() < 0.8 ? Math.round(target * (0.8 + 0.5 * c())) : null, Math.round(13000 * c()), c() < 0.5 ? 1 : 0, target) : null));
const conta = (righe, T, fino, prefs = TUTTO) => sfida.persona(righe, sfida.vociDi(prefs, righe), T, fino);

test('a weekly challenge is always there: a theme for every Monday, the same for everyone, never the same twice in a row', () => {
  const L = Array.from({ length: 120 }, (_, k) => sfida.piu('2026-10-26', 7 * k)), T = L.map(sfida.tema); assert(T.every(Boolean));
  for (let k = 0; k + 8 <= T.length; k++) assert.equal(new Set(T.slice(k, k + 8).map((t) => t.id)).size, 8); for (let k = 1; k < T.length; k++) { assert.notEqual(T[k].c[0], T[k - 1].c[0]); assert.notEqual(T[k].m, T[k - 1].m, 'la stessa missione due settimane di fila'); }
  /* la missione da fare in due non è mai quello che il tema fa già valere di più */
  for (const t of sfida.TEMI) { assert.notEqual(t.m, t.id); assert(t.nome && t.dice && t.e); assert(t.dice.length < 70, t.dice); }
  for (const d of ['2026-12-28', '2026-12-30', '2027-01-03']) assert.equal(sfida.lunedi(d), '2026-12-28'); assert.equal(sfida.lunedi('2027-01-04'), '2027-01-04'); assert.equal(sfida.tema('2026-12-28').id, 'weekend');
  assert.equal(sfida.finisce('2026-12-31', '2026-12-28'), 'Finisce domenica'); assert.equal(sfida.finisce('2027-01-02', '2026-12-28'), 'Finisce domani'); assert.equal(sfida.finisce('2027-01-03', '2026-12-28'), 'Ultimo giorno');
});

test('challenge points reward writing things down and staying near the target, never eating less', () => {
  const T = sfida.temaDi('passi'), un = (r, t = T) => conta([r, null, null, null, null, null, null], t, 0).giorni[0].ha;
  assert.deepEqual(un(giornata(2000, 7400, 1)), { diario: 10, centro: 10, passi: 14, palestra: 10 });
  /* dieci per cento sopra o sotto è centro; più giù no, e il diario vale lo stesso: anche una giornata storta conviene scriverla */
  for (const [k, c] of [[1800, 10], [2200, 10], [1799, 0], [2201, 0], [900, 0], [3900, 0]]) assert.deepEqual([un(giornata(k, 0, 0)).centro, un(giornata(k, 0, 0)).diario], [c, 10], String(k));
  for (let k = 1750; k > 400; k -= 50) { const P = (x) => conta([giornata(x, 5000, 0), null, null, null, null, null, null], T, 0).punti; assert(P(k) <= P(2000), 'mangiare ' + k + ' conviene'); assert.equal(P(k), P(k - 50)); }
  /* una giornata non ancora chiusa non dà punti del diario; il digiuno confermato è una giornata completa ma non è centro */
  assert.deepEqual(un(giornata(2000, 0, 0, 2000, 'parziale')), { diario: 0, centro: 0, passi: 0, palestra: 0 }); assert.deepEqual(un(giornata(0, 0, 0, 2000, 'zero_confermato')), { diario: 10, centro: 0, passi: 0, palestra: 0 });
  /* i passi si fermano a dieci punti, gli allenamenti a cinque a settimana: riposare non costa */
  assert.equal(un(giornata(null, 48000, 0), sfida.temaDi('diario')).passi, 10); const sempre = conta(Array.from({ length: 7 }, () => giornata(null, 0, 2)), sfida.temaDi('diario')); assert.equal(sempre.punti, 50); assert.equal(sempre.allenamenti, 14);
  const serie = conta([2000, 2000, null, 2000, 2000, 2000, null].map((k) => giornata(k, 0, 0)), sfida.temaDi('fila')); assert.deepEqual(serie.giorni.map((g) => g.ha.diario), [10, 12, 0, 10, 12, 14, 0]); const we = conta(Array.from({ length: 7 }, () => giornata(2000, 3000, 0)), sfida.temaDi('weekend')); assert.deepEqual(we.giorni.map((g) => g.p), [23, 23, 23, 23, 23, 46, 46]);
  const colpo = conta([5000, 9000, 2000].map((p) => giornata(null, p, 0)).concat([null, null, null, null]), sfida.temaDi('stella'), 2); assert.deepEqual(colpo.giorni.slice(0, 3).map((g) => g.p), [5, 18, 2]); assert(colpo.giorni[1].stella);
});

test('hiding something from friends gives no advantage in the challenge: points stay on the same scale', () => {
  const perfetta = Array.from({ length: 7 }, (_, i) => giornata(2000, 12000, i > 1 ? 1 : 0)), modi = [TUTTO, { calories: true }, { steps: true }, { workouts: true }, { calories: true, steps: true }, { steps: true, workouts: true }];
  for (const T of sfida.TEMI) { const pieno = sfida.massimo(T, { diario: true, centro: true, passi: true, palestra: true }); for (const p of modi) { const v = conta(perfetta, T, 6, p).punti; assert(Math.abs(v - pieno) <= pieno * 0.06 + 7, T.nome + ' ' + JSON.stringify(p) + ': ' + v + ' su ' + pieno); } assert.equal(conta(perfetta, T, 6).punti, pieno, T.nome); }
  /* senza un obiettivo di calorie il centro non conta, né a favore né contro; e quello che non si mostra non compare nei totali */
  const senza = perfetta.map((r) => Object.assign({}, r, { calories: { value: 2000, target: null, state: 'completo' } })); assert.deepEqual(sfida.vociDi(TUTTO, senza), { diario: true, centro: false, passi: true, palestra: true }); assert(!sfida.giochi(sfida.vociDi({}, perfetta)));
  const W = sfida.chiudi(sfida.TEMI[0], conta(perfetta, sfida.TEMI[0]), [{ uid: 'b', P: conta(perfetta, sfida.TEMI[0], 6, { calories: true }) }]); assert.equal(W.u.b.p, undefined); assert.equal(W.u.b.d, 7); assert.equal(W.me.p, 84000);
});

test('every hint on how to take the lead is true: doing exactly that puts you ahead', () => {
  const c = casuale(77), visti = {}; let n = 0;
  for (let k = 0; k < 4000; k++) {
    const T = sfida.TEMI[k % 8], i = k % 7, mie = aCaso(c, i + 1), prefs = k % 5 ? TUTTO : { calories: true, steps: true }; mie[i] = giornata(c() < 0.75 ? null : 2000, Math.round(9000 * c()), 0); const P = conta(mie, T, i, prefs), serve = 1 + Math.floor(70 * c()), t = sfida.consiglio(P, serve), r = mie.slice(), o = Object.assign({}, mie[i], { calories: Object.assign({}, mie[i].calories), steps: Object.assign({}, mie[i].steps) }); let m;
    if (/recuperare fino/.test(t)) { assert(sfida.resta(P) < serve); m = 'recuperare'; } else if (/già preso tutto/.test(t)) { assert.equal(sfida.resta(P), 0); m = 'tutto'; } else {
      assert(/vai in testa|andare in testa/.test(t), t); const tutte = /ancora andare in testa/.test(t); m = tutte ? 'tutte' : t.replace(/[\d.]+/g, 'N'); const passi = t.match(/([\d.]+) passi/); if (passi) o.steps.value += +passi[1].replace(/\./g, ''); if (/un allenamento/.test(t) || tutte) o.workouts = 1; if (/diario/.test(t) || tutte) Object.assign(o.calories, { state: 'completo', value: /vicino/.test(t) || tutte ? 2000 : 3100 }); if (tutte) o.steps.value = Math.max(o.steps.value, 10000);
      r[i] = o; const dopo = sfida.persona(r, P.voci, T, i).punti; assert(dopo - P.punti >= serve, `${T.nome}, servivano ${serve}: «${t}» ne dà ${dopo - P.punti}`);
    } visti[m] = (visti[m] || 0) + 1; n++;
  }
  assert(Object.keys(visti).length >= 9, Object.keys(visti).join(' | ')); assert(n === 4000);
  /* la frase: chi è avanti, e di quanto */
  const F = (a, b) => sfida.frase(sfida.classifica([{ uid: 'me', io: true, nome: 'Tu', P: a }, { uid: 'b', nome: 'Bruno', P: b }])), q = (p, i = 2) => conta([0, 1, 2, 3, 4, 5, 6].map((k) => (k > i ? null : k ? giornata(null, 0, 0) : giornata(null, p * 1000, 0))), sfida.temaDi('diario'), i);
  assert.deepEqual(F(q(0), q(0)), ['Si parte da zero a zero.', 'Il primo punto è di chi si muove per primo.']); assert.equal(F(q(5), q(4))[0], 'Sei avanti di 1 punto.'); assert.equal(F(q(3), q(7))[0], 'Bruno è avanti di 4 punti.'); assert.equal(F(q(3), q(3))[0], 'Tu e Bruno siete pari.');
});

test('a finished week is the same on both phones, and the roll of honour adds up', () => {
  const c = casuale(5), s = {}, s2 = {}; for (let k = 0; k < 30; k++) { const l = sfida.piu('2026-06-01', 7 * k), T = sfida.tema(l), A = aCaso(c), B = aCaso(c), a = conta(A, T), b = conta(B, T), m = sfida.missione(T, a, b, null, null); s[l] = sfida.chiudi(T, a, [{ uid: 'b', P: b, insieme: 5, missione: m.fatta }]); s2[l] = sfida.chiudi(T, b, [{ uid: 'a', P: a, insieme: 5, missione: m.fatta }]); assert.equal(sfida.missione(T, b, a, null, null).fatta, m.fatta); assert.deepEqual(s[l].me.g, a.giorni.map((g) => g.p)); assert.equal(sfida.somma(s[l].me), a.punti); }
  const A = sfida.albo(s, ['b']), B = sfida.albo(s2, ['a']); assert.equal(A.righe.length, 30); assert.deepEqual([A.vinte.me, A.vinte.b, A.pari], [B.vinte.a, B.vinte.me, B.pari]); assert.equal(A.vinte.me + A.vinte.b + A.pari, 30); assert.equal(Object.values(A.coppe).reduce((x, y) => x + y, 0), A.vinte.me); assert(A.righe[0].l > A.righe[1].l);
  /* niente nomi nell'archivio; chi non è più fra gli amici non si conta; una settimana in cui l'altro non c'era non si vince */
  assert.doesNotMatch(JSON.stringify(s), /Bruno|nome/); assert.equal(sfida.albo(s, []).righe.length, 0); assert.equal(sfida.chiudi(sfida.TEMI[0], conta(aCaso(c), sfida.TEMI[0]), [{ uid: 'b', P: conta([null, null, null, null, null, null, null], sfida.TEMI[0], 6, TUTTO) }]), null); assert.equal(sfida.albo({ visto: '2026-12-21', indietro: '2027-01-01' }, ['b']).righe.length, 0);
  const pari = sfida.classifica(['x', 'y', 'z'].map((u, k) => ({ uid: u, nome: u, P: { punti: [9, 9, 4][k] } }))); assert.deepEqual(pari.map((x) => x.posto), [1, 1, 3]);
  /* la missione in due chiede un po' più della settimana prima, senza diventare impossibile; i giorni di fila non si rompono per oggi */
  const M = (x, y) => sfida.missione(sfida.temaDi('weekend'), conta(aCaso(c), sfida.TEMI[0]), conta(aCaso(c), sfida.TEMI[0]), x && { passi: x }, y && { passi: y }).meta; assert.equal(M(), 100000); assert.equal(M(61000, 44000), 120000); assert.equal(M(5000, 4000), 60000); assert.equal(M(300000, 200000), 200000);
  const fatti = new Set(['2026-12-28', '2026-12-29', '2026-12-30']); assert.equal(sfida.serie('2026-12-31', (d) => fatti.has(d)), 3); assert.equal(sfida.serie('2027-01-01', (d) => fatti.has(d)), 0); fatti.add('2026-12-31'); assert.equal(sfida.serie('2026-12-31', (d) => fatti.has(d)), 4);
});

test('the story of a finished week tells who won with the real numbers, in words that fit anyone', () => {
  const c = casuale(21), nomi = { me: 'Tu', b: 'Bruno', d: 'Dario' }; let io = 0, lui = 0;
  for (let k = 0; k < 60; k++) {
    const l = sfida.piu('2026-06-01', 7 * k), T = sfida.tema(l), altri = k % 3 ? ['b'] : ['b', 'd'], W = sfida.chiudi(T, conta(aCaso(c), T), altri.map((u) => ({ uid: u, P: conta(aCaso(c), T) }))), R = sfida.storia(W, l, 'b', nomi, altri), di = (id) => scenaDi(R, id), ids = R.scene.map((s) => s.id), v = sfida.vincitori(W, altri);
    assert.equal(ids[0], 'vs-copertina'); assert.equal(ids[ids.length - 1], 'vs-finale'); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(di('vs-finale').punti, [sfida.somma(W.me), sfida.somma(W.u.b)]); assert.deepEqual(di('sf-vince').tutti, v); assert.equal(!!di('sf-classifica'), altri.length > 1); assert.match(di('vs-finale').s, new RegExp(sfida.tema(sfida.piu(l, 7)).nome));
    assert.equal(di('sf-vince').t, v.length > 1 ? 'Pari!' : v[0] === 'me' ? 'Hai vinto!' : nomi[v[0]] + '!'); if (v[0] === 'me') io++; else lui++; const g = di('vs-corsa'); assert.deepEqual([g.linee[0][6], g.linee[1][6]], di('vs-finale').punti);
    for (const x of R.scene) { if (x.quiz) assert(x.vince === 'a' || x.vince === 'b', x.id); for (const t of [x.k, x.t, x.s, x.domanda].concat(x.testi || [], (x.righe || []).flatMap((q) => [q.nome, q.a, q.b])).filter((y) => y != null)) { assert.doesNotMatch(String(t), /undefined|NaN|Infinity|null|\[object/, x.id + ': ' + t); assert.doesNotMatch(String(t), /\b(stat[oa]|vist[oa]|brav[oai]|peggio|male|pers[oa]|sconfitt[oa])\b/i, x.id + ': ' + t); } }
    /* da condividere: al posto di «Tu» c'è il nome */
    assert(!/\bTu\b|\btua\b/.test(JSON.stringify(sfida.storia(W, l, 'b', { me: 'Ada', b: 'Bruno', d: 'Dario' }, altri).scene.filter((s) => s.id !== 'sf-vince'))));
  } assert(io > 8 && lui > 8);
});

/* ---------- il paragone con un amico, su un mese o un anno ---------- */
const due = require('../sorgenti/script/03-app/14h-in-due.js'), VEDE = { calories: true, macros: true, steps: true, workouts: true, weight: true };
/* i giorni che una persona mostra: dal suo primo, tutti; r è quanto è costante */
const mostra = (c, k, oggi, { da, r = 0.6, pr = VEDE, vede = () => true } = {}) => { const o = {}; due.giorniDi(k, oggi).forEach((d) => { if (da && d < da || !vede(d)) return; const piena = c() < 0.35 + r * 0.6, x = { date: d }; if (pr.calories) x.calories = { value: piena ? Math.round(2000 * (c() < r ? 0.92 + 0.16 * c() : 0.6 + c())) : c() < 0.3 ? 700 : null, target: 2000, state: piena ? 'completo' : 'parziale' }; if (pr.macros) x.macros = { protein: piena ? 90 + Math.round(70 * c()) : null, carbs: 180, fat: 60, state: piena ? 'completo' : 'parziale' }; if (pr.steps) x.steps = { value: c() < 0.9 ? Math.round(16000 * c()) : null }; if (pr.workouts) { x.workouts = c() < 0.15 + r * 0.4 ? 1 + (c() < 0.1 ? 1 : 0) : 0; if (x.workouts) x.workoutNames = Array.from({ length: x.workouts }, () => ['Push', 'Pull', 'Gambe'][Math.floor(c() * 3)]); } if (pr.weight && c() < 0.7) x.weight = 80 - 2 * c(); o[d] = x; }); return o; };
const vicini = (A, B, o) => due.confronta({ oggi: o.oggi, nome: 'Bruno', prefs: o.pr || VEDE, a: { k: o.k, giorni: A }, b: { k: o.kb || o.k, giorni: B } });

test('two friends get the same month from both phones, and every number matches the single days', () => {
  const c = casuale(77), OGGI = ['2027-04-15', '2027-01-31', '2027-02-28', '2027-07-01'], giro = { a: 'b', b: 'a', pari: 'pari', oggi: 'oggi', niente: 'niente', ignoto: 'ignoto', dopo: 'dopo' }; let vinte = 0, anni = 0;
  for (let i = 0; i < 260; i++) {
    const oggi = OGGI[i % 4], k = i % 9 === 0 ? oggi.slice(0, 4) : due.sposta(oggi.slice(0, 7), -Math.floor(c() * 3)), pr = i % 5 ? VEDE : { calories: c() < 0.5, macros: true, steps: true, workouts: c() < 0.5, weight: false }, da = c() < 0.3 ? due.inizio(k).slice(0, 8) + '12' : null;
    const A = mostra(c, k, oggi, { r: c(), pr }), B = mostra(c, k, oggi, { r: c(), pr, da }), x = vicini(A, B, { oggi, k, pr }), y = vicini(B, A, { oggi, k, pr }); if (x.vuoto) { assert(y.vuoto); continue; }
    assert.deepEqual(x.punti, y.punti.slice().reverse()); assert.deepEqual(x.voci.map((v) => [v.id, v.testi, v.vince]), y.voci.map((v) => [v.id, v.testi.slice().reverse(), giro[v.vince]])); assert.deepEqual(x.cal.map((g) => [g.d, g.pa, g.pb, g.chi]), y.cal.map((g) => [g.d, g.pb, g.pa, giro[g.chi]])); assert.equal(x.n, y.n);
    /* i conti rifatti a mano: solo i giorni di tutti e due, dal primo in cui hanno cominciato entrambi */
    const qual = (g) => g && ((g.calories && g.calories.value > 0) || (g.steps && g.steps.value > 0) || g.workouts > 0 || g.weight > 0 || (g.calories && g.calories.state === 'completo')), primo = (P) => Object.keys(P).sort().find((d) => qual(P[d])), dal = [primo(A), primo(B)].sort()[1], G = due.giorniDi(k, oggi).filter((d) => d >= dal && A[d] && B[d]); assert.equal(x.n, G.length); assert.equal(x.da, G[0]);
    const voce = (id) => x.voci.find((v) => v.id === 'vs-' + id), tot = (P, f) => G.reduce((s, d) => s + f(P[d]), 0), chiusi = G.filter((d) => d < oggi), passi = (P) => { const L = chiusi.map((d) => P[d].steps && P[d].steps.value).filter((v) => v > 0); return L.length ? L.reduce((s, v) => s + v, 0) / L.length : null; };
    if (voce('passi')) { assert(Math.abs(voce('passi').v[0] - passi(A)) < 1e-9); assert(Math.abs(voce('passi').v[1] - passi(B)) < 1e-9); } if (voce('palestra')) assert.deepEqual(voce('palestra').v, [tot(A, (g) => g.workouts || 0), tot(B, (g) => g.workouts || 0)]);
    if (voce('diario')) assert.deepEqual(voce('diario').v, [A, B].map((P) => tot(P, (g) => (g.calories && g.calories.state === 'completo' ? 1 : 0)))); if (voce('centro')) assert.deepEqual(voce('centro').v, [A, B].map((P) => tot(P, (g) => (g.calories && g.calories.state === 'completo' && Math.abs(g.calories.value - 2000) <= 200 ? 1 : 0))));
    /* una giornata: 10 il diario completo, 10 le calorie centrate, 1 ogni 1000 passi fino a 10, 10 l'allenamento, e solo per quello che l'amico mostra */
    const pt = (g) => (g.calories && g.calories.state === 'completo' ? 10 + (Math.abs(g.calories.value - 2000) <= 200 ? 10 : 0) : 0) + Math.min(10, Math.floor((g.steps && g.steps.value || 0) / 1000)) + (g.workouts > 0 ? 10 : 0); x.cal.forEach((g) => { if (G.includes(g.d)) assert.deepEqual([g.pa, g.pb], [pt(A[g.d]), pt(B[g.d])]); else assert.match(g.chi, /^(ignoto|dopo)$/); });
    /* oggi non si è ancora vinto; l'anno è la somma dei suoi mesi; il punteggio è il numero di voci accese */
    assert.equal(x.vinti.a + x.vinti.b + x.vinti.pari + x.cal.filter((g) => g.chi === 'niente').length, chiusi.length); if (x.mesi) { anni++; assert.equal(x.mesi.reduce((s, m) => s + m.a, 0), x.vinti.a); assert.equal(x.mesi.reduce((s, m) => s + m.b, 0), x.vinti.b); assert.equal(x.mesi.length, 12); }
    assert.deepEqual(x.punti, ['a', 'b'].map((q) => x.voci.filter((v) => v.vince === q).length)); x.voci.forEach((v) => { if (v.vince === 'a') assert(v.v[0] > v.v[1]); if (v.vince === 'b') assert(v.v[1] > v.v[0]); }); if (!pr.calories) assert(!voce('diario') && !voce('centro') && !voce('fila')); if (x.punti[0] !== x.punti[1]) vinte++;
  } assert(vinte > 150 && anni > 15);
});

test('comparing with a friend: eating less never wins anything, and only shared days count', () => {
  const c = casuale(3); for (let i = 0; i < 60; i++) { const k = '2027-03', oggi = '2027-04-10', A = mostra(c, k, oggi, { r: 0.8 }), B = mostra(c, k, oggi, { r: 0.6 }), x = vicini(A, B, { oggi, k }), M = {}; Object.keys(A).forEach((d) => { M[d] = JSON.parse(JSON.stringify(A[d])); if (M[d].calories.value) M[d].calories.value = Math.round(M[d].calories.value * 0.6); }); const y = vicini(M, B, { oggi, k }), di = (q, id) => (q.voci.find((v) => v.id === 'vs-' + id) || { v: [0, 0] }).v[0];
    /* con le stesse giornate ma il 40% di calorie in meno non si guadagna niente: al massimo ci si avvicina se prima si era molto sopra */
    const sopra = Object.values(A).filter((g) => g.calories.state === 'completo' && g.calories.value * 0.6 >= 1800).length; assert(di(y, 'centro') <= sopra); assert(di(y, 'diario') === di(x, 'diario') && di(y, 'passi') === di(x, 'passi')); assert(!y.voci.some((v) => /kcal|peso/.test(v.id))); }
  /* chi ha cominciato il 20 si confronta dal 20; chi mostra solo gli ultimi quattordici giorni, su quelli; un buco non si conta a nessuno dei due */
  const k = '2027-03', oggi = '2027-04-02', A = mostra(c, k, oggi), dal20 = vicini(A, mostra(c, k, oggi, { da: '2027-03-20' }), { oggi, k }); assert.equal(dal20.da, '2027-03-20'); assert.equal(dal20.n, 12); assert.equal(dal20.ridotto, true); assert.match(due.giorniT(dal20), /^Si confrontano i giorni in cui ci sono i dati di tutti e due: dal 20 al 31 marzo\.$/);
  const ultimi = vicini(A, mostra(c, k, oggi, { vede: (d) => d >= '2027-03-20' }), { oggi, k }); assert.equal(ultimi.n, 12); assert(ultimi.cal.filter((g) => g.chi === 'ignoto').length === 19); const buco = vicini(A, mostra(c, k, oggi, { vede: (d) => d < '2027-03-10' || d > '2027-03-15' }), { oggi, k }); assert.equal(buco.n, 25); assert.match(due.giorniT(buco), /25 giorni in tutto/);
  assert.equal(vicini(A, {}, { oggi, k }).vuoto, 'lui'); assert.equal(vicini({}, A, { oggi, k }).vuoto, 'io'); const intero = vicini(A, mostra(c, k, oggi), { oggi, k }); assert.equal(due.giorniT(intero), ''); assert.equal(intero.inCorso, false); assert.match(due.esito(intero).t, /^(Hai vinto|Ha vinto Bruno|Pari)$/); assert.equal(due.esito(intero).n, '31 giorni'); assert.equal(due.esito(intero).chi, intero.punti[0] === intero.punti[1] ? 'tie' : intero.punti[0] > intero.punti[1] ? 'me' : 'pe');
  const ora = vicini(mostra(c, '2027-04', '2027-04-12'), mostra(c, '2027-04', '2027-04-12'), { oggi: '2027-04-12', k: '2027-04' }); assert.equal(ora.inCorso, true); assert.equal(ora.mancano, 18); assert.match(due.esito(ora).t, /^(Sei avanti|Bruno è avanti|Siete pari)$/); assert.equal(due.esito(ora).n, 'Mancano 18 giorni');
  /* un mese a testa: se uno è ancora aperto gli stessi primi giorni, se sono finiti e di lunghezza diversa si va a settimana */
  const aperto = vicini(mostra(c, '2027-02', '2027-04-12'), mostra(c, '2027-04', '2027-04-12'), { oggi: '2027-04-12', k: '2027-02', kb: '2027-04' }); assert.equal(aperto.n, 12); assert.equal(aperto.L[1].length, 12); assert(!aperto.vinti); assert.match(due.giorniT(aperto), /primi 12 giorni/);
  const storto = vicini(mostra(c, '2027-02', oggi, { da: '2027-02-15' }), mostra(c, '2027-03', oggi), { oggi, k: '2027-02', kb: '2027-03' }); assert.equal(storto.pari, false); assert(storto.voci.some((v) => / a settimana$/.test(v.breve))); assert.match(due.giorniT(storto), /a settimana/);
});

test('a friend’s days survive the phone’s memory, and only what changed is read or written again', () => {
  const c = casuale(9), G = mostra(c, '2027-03', '2027-04-10', { vede: (d) => d !== '2027-03-07' }); Object.keys(G).forEach((d) => { const y = due.allarga(d, JSON.parse(JSON.stringify(due.stringi(G[d])))); assert.deepEqual(due.leggi(d, y), due.leggi(d, G[d])); }); assert.equal(due.stringi(null), 0); assert.equal(due.allarga('2027-03-07', 0), null);
  const L = Object.values(G), h = due.impronta(L); assert.equal(due.impronta(JSON.parse(JSON.stringify(L))), h); L.forEach((g, i) => { const x = JSON.parse(JSON.stringify(L)); x[i].steps.value = (x[i].steps.value || 0) + 1; assert.notEqual(due.impronta(x), h); });
  const giorni = due.giorniDi('2027-03', '2027-03-28'), letti = Object.fromEntries(giorni.slice(0, 20).map((d) => [d, 1])); assert.deepEqual(due.daRileggere('2027-03-20', letti, giorni), giorni.filter((d) => d >= '2027-03-07')); assert.deepEqual(due.daRileggere('2027-05-20', Object.fromEntries(giorni.map((d) => [d, 0])), giorni), []);
  assert.equal(due.sposta('2026-12', 1), '2027-01'); assert.equal(due.sposta('2027-01', -13), '2025-12'); assert.equal(due.sposta('2026', -1), '2025'); assert.equal(due.fine('2028-02'), '2028-02-29'); assert.equal(due.fine('2027'), '2027-12-31'); assert.equal(due.giorniDi('2027-02', '2027-02-10').length, 10); assert.equal(due.giorniDi('2027-05', '2027-02-10').length, 0); assert.deepEqual(due.mesiDi('2027', '2027-03-02'), ['2027-01', '2027-02', '2027-03']); assert.deepEqual(due.mesiDi('2027-04', '2027-03-02'), []);
});

test('the story with a friend says who won with the real numbers, never the kilos, in words that fit anyone', () => {
  const c = casuale(31); let io = 0, lui = 0, pari = 0; const visti = new Set();
  for (let i = 0; i < 160; i++) {
    const oggi = i % 3 ? '2027-04-10' : '2027-03-' + (12 + i % 18), k = i % 7 === 0 ? '2027' : '2027-03', kb = i % 11 === 1 && k.length > 4 ? '2027-02' : k, A = mostra(c, k, oggi, { r: c() }), B = mostra(c, kb, oggi, { r: c() }), C = vicini(A, B, { oggi, k, kb }), R = due.storia(C, { uid: 'b' }); if (!R) { assert(C.n < 3); continue; } const di = (id) => R.scene.find((x) => x.id === id), ids = R.scene.map((x) => x.id); ids.forEach((x) => visti.add(x));
    assert.equal(ids[0], 'vs-copertina'); assert.equal(ids[ids.length - 1], 'vs-finale'); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(di('vs-finale').punti, C.punti); const [a, b] = C.punti, v = di('sf-vince'); assert.deepEqual(v.tutti, a === b ? ['me', 'b'] : a > b ? ['me'] : ['b']); assert.equal(v.t, a === b ? 'Pari!' : a < b ? 'Bruno!' : C.inCorso ? 'Sei avanti!' : 'Hai vinto!'); if (a > b) io++; else if (b > a) lui++; else pari++;
    if (di('am-giorni')) assert.deepEqual(di('am-giorni').vinti, [C.vinti.a, C.vinti.b]); if (di('am-insieme')) assert.equal(di('am-insieme').n, C.insieme.passi); const g = di('vs-corsa'); if (g) assert.equal(g.linee[0].length, g.linee[1].length);
    for (const x of R.scene) { if (x.quiz) assert(x.vince === 'a' || x.vince === 'b', x.id); if (x.testi) assert.equal(x.testi.length, 2); for (const t of [x.k, x.t, x.s, x.domanda].concat(x.testi || [], (x.righe || []).flatMap((q) => [q.nome, q.a, q.b])).filter((y) => y != null)) { assert.equal(typeof t, 'string'); assert.doesNotMatch(t, /undefined|NaN|null|Infinity|\bkg\b|[Pp]eso|  |\.\.|sei stat|è stat|più brav/); } }
    /* da condividere: al posto di «Tu» c'è il nome */
    const foto = due.storia(C, { uid: 'b', io: 'Ada' }); assert.deepEqual(foto.scene.map((x) => x.id), ids); assert(!/\bTu\b/.test(JSON.stringify(foto.scene))); assert(/Ada/.test(JSON.stringify(foto.scene)));
  } assert(io > 30 && lui > 30 && pari > 0); ['vs-record', 'am-sedute', 'am-giorni', 'am-mesi', 'am-insieme', 'vs-fila'].forEach((x) => assert(visti.has(x), x));
});

// Android companion manifest regression checks.
require("./android-sync.test.cjs");
