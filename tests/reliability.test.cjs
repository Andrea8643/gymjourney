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
    for (const value of ['64.0', '1276', '<dt>Deficit</dt>', '932', '129', '135', '17', '6987', '1/1', 'Deficit calcolato su 1 giorno completo', range === 'sett' ? 'Sulla settimana prima' : 'Sul mese prima']) {
      assert(card.includes(value));
    }
    assert.doesNotMatch(card, /<table/);
  }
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


/* sei settimane uguali, poi un giorno diverso: quello che cambia viene solo dal cibo di oggi. next: la mattina dopo */
function steady(today, before = {}, next = null) {
  const data = input(), usual = { kcal: 1900, protein: 120, carbs: 220, fat: 60 }, n = 42;
  for (let i = 0; i <= n; i++) {
    const over = before[n - i] || {};
    data.days[day(i)] = { ...usual, steps: 7200, weight: Math.round((72 - i * 0.05 + (i % 2 ? 0.1 : -0.1)) * 10) / 10, st: { kcal: 'completo' }, ...over };
  }
  Object.assign(data.days[day(n)], today);
  if (next) { if (Object.keys(next).length) data.days[day(n + 1)] = next; return M.engine(data, day(n + 1)); }
  return M.engine(data, day(n));
}
const scale = (today, before) => steady(today, before).weight.tomorrow;

test('tomorrow on the scale is true weight plus today’s fat plus water, and the parts add up', () => {
  const t = scale({ kcal: 2900, protein: 130, carbs: 400, fat: 86 });
  assert.equal(t.d, day(43));
  assert(Math.abs(t.c - (t.vero + t.acqua)) < 1e-9 && t.lo < t.c && t.c < t.hi);
  assert(Math.abs(t.vero - (t.veroOggi + t.grasso + t.piano)) < 1e-9);
  assert(Math.abs(t.acqua - (t.daOggi.carboidrati + t.daOggi.sale + t.daOggi.proteine + t.daOggi.pancia + t.daPrima)) < 1e-9);
  /* one big day: water by the kilo, fat by the gram, back to the true weight in a few days */
  assert(t.acqua > 0.4 && t.acqua < 1.6, `water ${t.acqua}`);
  assert(t.grasso > 0 && t.grasso < 0.2, `fat ${t.grasso}`);
  assert(t.ritorno.giorni >= 2 && t.ritorno.giorni <= 5, `back in ${t.ritorno.giorni}`);
  for (let i = 1; i < 5; i++) assert(t.giorni[i].acqua < t.giorni[i - 1].acqua);
});

test('with the same calories carbohydrates hold water, fats do not, and body fat is the same', () => {
  const plain = scale({}), carbs = scale({ kcal: 2700, carbs: 420 }), fats = scale({ kcal: 2700, fat: 60 + 800 / 9 }), protein = scale({ kcal: 2700, protein: 320 });
  assert(Math.abs(carbs.grasso - fats.grasso) < 1e-9 && carbs.grasso > plain.grasso);
  assert(carbs.acqua - plain.acqua > 0.35);
  assert(carbs.acqua - plain.acqua > 2.5 * (fats.acqua - plain.acqua));
  assert.equal(fats.daOggi.carboidrati, plain.daOggi.carboidrati);
  assert(protein.daOggi.proteine > 0.02 && protein.daOggi.proteine < 0.15);
  /* few carbohydrates: lighter than the true weight, and the water comes back */
  const low = scale({ kcal: 1300, carbs: 60, fat: 64 });
  assert(low.acqua < -0.2 && low.c < low.vero && low.ritorno.giorni >= 2);
});

test('the size of the swing matches what was measured on real people', () => {
  /* Sagayama 2014: from 2452 to 3906 kcal a day for three days, +0.7 ± 0.5 kg */
  const usual = { kcal: 2452, p: 74, c: 355, f: 77 }, more = { kcal: 3906, p: 112.5, c: 501, f: 153 };
  let state = M.water.CALMA;
  for (let i = 0; i < 3; i++) state = M.water.step(state, more, usual);
  const three = M.water.parts(state), total = M.AQ.GAIN * three.m + three.i;
  assert(total > 0.5 && total < 1.1, `${total} kg`);
  /* Foo 2022: from about 30 to less than 10 g of fibre a day for four days, −0.40 kg, then −0.58 on day five */
  state = M.water.CALMA;
  for (let i = 0; i < 4; i++) state = M.water.step(state, usual, usual, { fib: -21, kg: -0.5, na: 0, tardi: 0 });
  assert(M.water.parts(state).i < -0.3 && M.water.parts(state).i > -0.6);
  /* and usual food keeps everything still */
  const calm = M.water.parts(M.water.step(M.water.CALMA, usual, usual));
  assert(Math.abs(calm.m) < 1e-9 && Math.abs(calm.i) < 1e-9);
});

test('the same calories weigh more in the gut as vegetables than as sweets, and salt and a late dinner count', () => {
  const big = { kcal: 4000, protein: 140, carbs: 480, fat: 169 }, eat = (cibo, more) => scale({ ...big, cibo, ...more });
  const unknown = eat(undefined), sweets = eat({ k: ['dolci'] }), greens = eat({ k: ['verdura'] });
  assert(greens.daOggi.pancia > sweets.daOggi.pancia + 0.6, `${greens.daOggi.pancia} against ${sweets.daOggi.pancia}`);
  assert(sweets.daOggi.pancia > 0 && sweets.daOggi.pancia < 0.35);
  assert(Math.abs(greens.grasso - sweets.grasso) < 1e-9);
  assert(sweets.daOggi.sale < eat({ k: ['dolci'], s: 'molto' }).daOggi.sale);
  assert(eat({ k: ['pizza'], h: 'tardi' }).c > eat({ k: ['pizza'], h: 'medio' }).c);
  /* knowing what it was makes the range narrower */
  assert(sweets.hi - sweets.lo < unknown.hi - unknown.lo);
  /* meal names say the same thing without asking */
  const named = eat(undefined, { meals: [{ name: 'Pane e Nutella', kcal: 3000 }, { name: 'Insalata', kcal: 1000 }] });
  assert.equal(named.carico.come, 'pasti');
  assert.deepEqual([...named.domanda.pasti].sort(), ['dolci', 'verdura']);
  /* unknown answers are ignored */
  assert.equal(eat({ k: ['constructor', 7, null], s: 'x', h: {} }).c, unknown.c);
});

test('it asks what was eaten only after a much bigger day, today or yesterday, and never twice', () => {
  const ask = (t) => [t.domanda.d, t.domanda.insolito];
  assert.deepEqual(ask(scale({})), [day(42), false]);
  assert.deepEqual(ask(scale({ kcal: 2300 })), [day(42), false]);
  assert.deepEqual(ask(scale({ kcal: 3400, carbs: 430 })), [day(42), true]);
  assert.deepEqual(ask(scale({}, { 1: { kcal: 3400, carbs: 430 } })), [day(41), true]);
  assert.deepEqual({ ...scale({ kcal: 3400, carbs: 430, cibo: { k: ['pizza'] } }).domanda.risposte }, { k: ['pizza'] });
});

test('the food of one day moves tomorrow on the scale, never the plan, the maintenance or the date for the same calories', () => {
  const a = steady({ kcal: 2700, carbs: 420 }), b = steady({ kcal: 2700, fat: 60 + 800 / 9 });
  assert.notEqual(a.weight.tomorrow.c, b.weight.tomorrow.c);
  assert.deepEqual([a.forecast.plan.central, a.forecast.plan.from, a.forecast.plan.to, a.base.R, a.today.target.v, a.weight.trend.v], [b.forecast.plan.central, b.forecast.plan.from, b.forecast.plan.to, b.base.R, b.today.target.v, b.weight.trend.v]);
});

test('an unfinished day counts up to the target, missing grams come from the calories, and no weigh-in means no number', () => {
  const none = scale({ kcal: undefined, protein: undefined, carbs: undefined, fat: undefined, st: {} });
  assert.deepEqual([none.cibo.stato, none.cibo.kcal, none.cibo.registrate], ['previsto', 1900, 0]);
  const half = scale({ kcal: 700, protein: 40, carbs: 90, fat: 20, st: {} });
  assert.deepEqual([half.cibo.stato, half.cibo.kcal, half.cibo.registrate], ['previsto', 1900, 700]);
  assert(Math.abs(4 * half.cibo.p + 4 * half.cibo.c + 9 * half.cibo.f - 1900) < 5);
  const over = scale({ kcal: 2600, protein: 120, carbs: 330, fat: 88, st: {} });
  assert.deepEqual([over.cibo.stato, over.cibo.kcal], ['finora', 2600]);
  const guess = scale({ kcal: 2700, protein: undefined, carbs: undefined, fat: undefined });
  assert(guess.cibo.stimati && guess.cibo.c > 290 && guess.cibo.c < 330);
  const { data, today } = followed({});
  for (const d of Object.values(data.days)) delete d.weight;
  assert.equal(M.engine(data, today).weight.tomorrow.none, true);
});

test('on simulated people it beats calories alone, stays inside its range 8 times out of 10, learns who holds little water, and the answers help', () => {
  const { prova, esito, imparando } = require('./persone-simulate.cjs');
  const all = esito(prova(M, 14, { passo: 4 }));
  assert(all.n > 180 && all.errore < 0.32, `error ${all.errore}`);
  assert(all.errore < 0.85 * all.soloCalorie, `${all.errore} against ${all.soloCalorie}`);
  assert(all.dentro > 0.78 && all.dentro < 0.96, `inside ${all.dentro}`);
  const big = { soloAbbondanti: true }, blind = esito(prova(M, 14, big)), told = esito(prova(M, 14, { ...big, risponde: true }));
  assert(blind.n > 50 && told.errore < blind.errore && told.errore < 0.5 * told.soloCalorie, `${told.errore} with answers, ${blind.errore} without`);
  assert(all.grasso < 0.035, `fat ${all.grasso}`);
  const dry = esito(prova(M, 6, { da: 300, passo: 6, risposta: 0.15 }));
  assert(dry.risposta < 0.42 && dry.errore < 1.08 * dry.soloCalorie, JSON.stringify(dry));
  /* the first weeks of a diet: weight falls much faster than calories say, and the forecast must follow instead of staying high */
  const start = esito(prova(M, 14, { avvio: true, passo: 2 })); assert(start.n > 120 && start.errore < 0.36 && Math.abs(start.scarto) < 0.12, JSON.stringify(start));
  /* after big meals learning from each person beats the averages, and what it says of each food is closer to the truth */
  const learn = imparando(M, 16); assert(learn.persone >= 14 && learn.errore < 0.9 * learn.senza, JSON.stringify(learn)); assert(learn.cibi > 25 && learn.detto < 0.7 * learn.medio, JSON.stringify(learn));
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
function periodo({ da = '2026-11-01', a = '2026-11-30', oggi = '2026-12-30', tipo = 'mese', verso = -1, bil = -500, passi = 8000, prot = 140, stato = 'ok', aSettimana = 3, segnaOgni = 1, prima = true, sonno = 7.5, nota = '', cresce = 1, nome = 'Ada Prova', assistito = false } = {}) {
  const tratto = (x, y, k) => { const o = []; for (let d = x, i = 0; d <= y && d <= oggi; d = piuGiorni(d, 1), i++) { const si = i % segnaOgni === 0; o.push({ d, kcal: si ? 1800 + i : null, piena: si, stato: si ? stato : 'none', passi: si ? passi + (i % 7) * 100 * k : 0, prot: si ? prot : 0, sonno: si ? sonno : 0, nota: i === 4 ? nota : '', pasti: si ? ['Riso e pollo', i % 2 ? 'Yogurt' : 'Uova'] : [], bil: si ? bil : null, qualcosa: si }); } return o; };
  const sedute = [], inizio = prima ? piuGiorni(da, -30) : da; let n = 0; for (let d = inizio; d <= a && d <= oggi; d = piuGiorni(d, 1)) if (aSettimana && ((Date.parse(d) / 864e5) % 7) < aSettimana) { const kg = 60 + cresce * Math.floor(n++ / 4) * 2.5; sedute.push({ d, titolo: 'Spinta', min: 60, ora: '19:05', esercizi: [{ nome: 'Panca piana', serie: [{ kg, rip: 8 }, { kg, rip: 8 }], muscoli: { petto: 1, tric: 0.5 } }, { nome: 'Dip', assistito, serie: [{ kg: 0, rip: 8 + (d >= da ? 2 : 0) }], muscoli: { tric: 1 } }, ...(d >= da && prima ? [{ nome: 'Croci', serie: [{ kg: 12, rip: 12 }], muscoli: { petto: 1 } }] : []), { nome: 'Corsa', cardio: true, serie: [{ kg: 0, rip: 1 }], muscoli: {} }] }); }
  const G = tratto(da, a, 1), linea = G.map((g, i) => ({ d: g.d, w: 80 + verso * i * 0.06 }));
  return { oggi, nome, tipo, da, a, giorni: G, prima: prima ? { da: piuGiorni(da, -30), a: piuGiorni(da, -1), giorni: tratto(piuGiorni(da, -30), piuGiorni(da, -1), 0.5) } : null, sedute, muscoli: { petto: 'Pettorali', tric: 'Tricipiti' }, kcalKg: 7700, linea, pesate: linea.map((p, i) => ({ d: p.d, w: p.w + (i % 3 - 1) * 0.3 })), pesoDa: linea.length ? linea[0].w : null, pesoA: linea.length ? linea.at(-1).w : null, obiettivo: verso ? { inizio: 82, meta: 82 + verso * 8, ora: 82 + verso * 4, verso, arrivo: '2027-03-08' } : null };
}
const scenaDi = (r, id) => r.scene.find((s) => s.id === id), CASI = [{}, { verso: 1, bil: 300 }, { verso: 0, bil: 0 }, { bil: 400 }, { aSettimana: 0 }, { prima: false }, { segnaOgni: 9 }, { passi: 0, sonno: 0, prot: 0 }, { a: '2026-12-31', da: '2026-12-01' }, { tipo: 'anno', da: '2026-01-01', a: '2026-12-31', passi: 12000 }, { tipo: 'anno', da: '2025-03-10', a: '2025-12-31', prima: false }, { passi: 60, aSettimana: 1 }, { nome: '', nota: 'Prima corsa sotto la pioggia, e mi è pure piaciuta. '.repeat(5) }, { stato: 'none', verso: 0 }, { aSettimana: 6, passi: 15000, cresce: 3 }, { da: '2026-10-01', a: '2026-10-31' }, { da: '2026-09-01', a: '2026-09-30' }, { da: '2026-08-01', a: '2026-08-31' }, { tipo: 'percorso', da: '2026-08-10', a: '2026-12-30', prima: false }, { tipo: 'percorso', da: '2026-12-22', a: '2026-12-30', prima: false }];

test('the month story speaks in short, whole sentences and never judges or guesses a gender', () => {
  for (const caso of CASI) {
    const r = racconto.scrivi(periodo(caso)), ids = r.scene.map((s) => s.id), di = (s) => JSON.stringify(caso) + ' ' + s.id + ': ' + JSON.stringify(s).slice(0, 300);
    assert.equal(ids[0], 'copertina'); assert.equal(ids.at(-1), 'finale'); assert.equal(new Set(ids).size, ids.length, ids.join()); assert(r.scene.length <= 34, 'troppe scene');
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
    assert.match(scenaDi(r, 'passi').t, new RegExp(String(Math.round(passi * 0.0007)))); assert.match(scenaDi(r, 'energia').t, /kg di grasso in meno/);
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
const ultimo = (m) => piuGiorni(piuGiorni(m + '-28', 5).slice(0, 7) + '-01', -1), MESI26 = Array.from({ length: 12 }, (_, i) => '2026-' + String(i + 1).padStart(2, '0')), SEMPRE = /^(copertina|presenza|passi|palestra|top|sollevati|muscoli|record|nuovi|tavola|centro|energia|peso|oro|confronto|tipo|strada|missione|missione-esito|finale)$/;

test('two months in a row never tell the same story', () => {
  let prima = null; const tutte = new Set();
  for (const m of MESI26) {
    const r = racconto.scrivi(anno('mese', m + '-01', ultimo(m))), ids = r.scene.map((s) => s.id), girano = ids.filter((x) => !SEMPRE.test(x)), giochi = r.scene.filter((s) => s.quiz && s.gioco !== 'missione').map((s) => s.id); ids.forEach((x) => tutte.add(x));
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
  /* la strada è quella di adesso: in un mese passato non c'entra */
  assert(!scenaDi(racconto.scrivi(periodo()), 'strada')); assert(scenaDi(racconto.scrivi(periodo({ da: '2026-12-01', a: '2026-12-31' })), 'strada')); assert.match(scenaDi(racconto.scrivi(periodo({ da: '2026-12-01', a: '2026-12-31' })), 'finale').s, /Manca un giorno/);
  /* il tipo cambia con quello che si è fatto, non solo con quanto si è segnato */
  const tipo = (o) => scenaDi(racconto.scrivi(periodo(Object.assign({ stato: 'none', verso: 0, bil: 0, cresce: 0, passi: 5000, aSettimana: 1, prima: false }, o))), 'tipo'), base = tipo({});
  assert.equal(base.nome, 'Orologio svizzero'); assert.equal(tipo({ passi: 12000 }).nome, 'Razzo'); assert.equal(tipo({ aSettimana: 5 }).nome, 'Montagna'); assert.equal(tipo({ stato: 'ok' }).nome, 'Freccia'); assert.equal(tipo({ passi: 12000, aSettimana: 5, stato: 'ok' }).nome, 'Supernova'); assert.equal(tipo({ segnaOgni: 6 }).nome, 'Germoglio'); assert(!('precisione' in base.q), 'senza obiettivi la precisione non si misura');
  /* paragoni che si riescono a immaginare */
  for (const kg of [1500, 4000, 14000, 60000, 130000, 900000]) assert(racconto.paragonePeso(kg).n >= 1 && racconto.paragonePeso(kg).n <= 9, kg); assert.equal(racconto.strada(143).frase, 'Più o meno come da Milano a Torino.'); assert.equal(racconto.strada(5), null);
});

test('a job already in the diary moves the arrival date from its first day, and stops at its end', () => {
  const { data, today } = followed({ manual: true, kg: 5 }), con = (jobs) => M.engine(Object.assign({}, data, { jobs }), today).forecast.plan.central, lavoro = { type: 'in_piedi_moderato', hoursWeek: 40 }, da = M.date.add(today, 5);
  const senza = con([]), sempre = con([{ from: da, ...lavoro }]), finito = con([{ from: da, to: M.date.add(da, 13), ...lavoro }]), lontano = con([{ from: M.date.add(today, 700), ...lavoro }]);
  assert(sempre < finito && finito < senza, [sempre, finito, senza].join(' ')); assert.equal(lontano, senza, 'un lavoro che comincia dopo l\'arrivo non conta');
  assert.equal(con([{ from: da, type: 'seduto', hoursWeek: 40 }]), senza, 'stare seduti non aggiunge niente');
  /* finché non comincia, il consumo di oggi è quello di prima */
  const E0 = M.engine(Object.assign({}, data, { jobs: [] }), today), E1 = M.engine(Object.assign({}, data, { jobs: [{ from: da, ...lavoro }] }), today); assert.equal(E1.weight.tomorrow.consumo, E0.weight.tomorrow.consumo);
  /* un lavoro finito non vale più */
  const L = [{ from: day(0), to: day(10), ...lavoro }]; assert.equal(M.jobAt(L, day(10)).type, 'in_piedi_moderato'); assert.equal(M.jobAt(L, day(11)), null); assert.equal(M.jobAt(L, M.date.add(day(0), -1)), null);
});

test('until today’s weigh-in the scale shows this morning with last night’s number, then it moves to tomorrow', () => {
  const big = { kcal: 3400, protein: 130, carbs: 430, fat: 120, cibo: { k: ['pizza'], s: 'molto' } };
  for (const food of [big, {}, { kcal: 700, protein: 40, carbs: 90, fat: 20, st: {} }]) {
    const night = scale(food), wake = steady(food, {}, {}).weight, tea = steady(food, {}, { kcal: 500, protein: 20, carbs: 60, fat: 20, st: {} }).weight.morning;
    assert.equal(night.d, day(43)); assert.equal(wake.morning.d, day(43)); assert.equal(wake.morning.base, day(42)); assert.equal(wake.morning.cibo.stato, night.cibo.stato);
    assert(Math.abs(wake.morning.c - night.c) < 0.03, `${night.c} last night, ${wake.morning.c} this morning`);
    assert.equal(tea.c, wake.morning.c, 'what is eaten today does not change this morning');
    const w = Math.round((night.c + 0.6) * 10) / 10, after = steady(food, {}, { weight: w }).weight;
    assert.equal(after.morning, null); assert.equal(after.tomorrow.d, day(44)); assert.equal(after.tomorrow.oggi.w, w);
    assert.equal(after.tomorrow.prova.ultima.d, day(43)); assert.equal(after.tomorrow.prova.ultima.pesata, w);
    /* rifatta con la pesata nuova cambia di pochissimo: il consumo di quei giorni si conosce un po' meglio */
    assert(Math.abs(after.tomorrow.prova.ultima.prevista - night.c) < 0.08);
    /* tomorrow starts from this morning: a heavier weigh-in moves it up, but not by all of the surprise */
    const light = steady(food, {}, { weight: Math.round(night.c * 10) / 10 }).weight.tomorrow.c; assert(after.tomorrow.c > light + 0.1 && after.tomorrow.c < light + 0.6);
  }
  /* no weigh-in ever: nothing to say, and the reason is the weigh-in */
  const { data, today } = followed({}); for (const d of Object.values(data.days)) delete d.weight; assert.match(M.engine(data, today).weight.morning.why, /pesata/);
});

test('it learns from its mistakes: a food that always weighs more on you raises its own forecast, not the others', () => {
  /* ogni cinque giorni una mangiata di 1.300 kcal in più, una volta pizza e una volta dolci; dopo la pizza la bilancia segna 0,6 kg più del normale */
  const make = (extra) => { const data = input(), n = 82; for (let i = 0; i <= n; i++) { const big = i % 5 === 0 && i > 0, k = i % 10 === 0 ? 'pizza' : 'dolci', dopo = (i - 1) % 10 === 0 && i > 1 ? extra + 0.5 : (i - 1) % 5 === 0 && i > 1 ? 0.5 : (i - 2) % 5 === 0 && i > 2 ? 0.2 : 0;
    data.days[day(i)] = { kcal: big ? 3200 : 1900, protein: 120, carbs: big ? 390 : 220, fat: big ? 129 : 60, steps: 7200, weight: Math.round((72 - i * 0.05 + (i % 2 ? 0.05 : -0.05) + dopo) * 10) / 10, st: { kcal: 'completo' }, ...(big ? { cibo: { k: [k] } } : {}) }; } return data; };
  const last = (extra, k) => { const data = make(extra); Object.assign(data.days[day(82)], { kcal: 3200, carbs: 390, fat: 129, cibo: { k: [k] } }); return M.engine(data, day(82)).weight.tomorrow; };
  const same = last(0, 'pizza'), more = last(0.6, 'pizza'), sweet0 = last(0, 'dolci'), sweet = last(0.6, 'dolci'), of = (t, k) => t.mille.tipi.find((x) => x.k === k);
  assert(more.c - same.c > 0.2, `pizza ${same.c} then ${more.c}`); assert(more.c - same.c > 1.8 * (sweet.c - sweet0.c), `sweets ${sweet0.c} then ${sweet.c}`);
  assert(of(more, 'pizza').kg > of(more, 'pizza').media + 0.1); assert(of(more, 'pizza').kg - of(more, 'pizza').media > of(more, 'dolci').kg - of(more, 'dolci').media + 0.1); assert.equal(of(more, 'pizza').volte, 8); assert.equal(of(more, 'verdura').volte, 0);
  assert(more.prova.grandi.n >= 10 && more.prova.grandi.e < 0.8 * more.prova.grandi.senza, JSON.stringify(more.prova.grandi));
  assert(more.prova.tappe.length >= 2 && more.prova.tappe.every((x) => x.n >= 5 && x.e > 0) && more.prova.errore === more.prova.tappe.at(-1).e);
  /* il peso vero, il piano e la data non c'entrano */
  const E = M.engine(make(0.6), day(82)); assert.equal(E.weight.tomorrow.veroOggi, E.weight.trend.v);
});

test('a jump after a feast teaches, a mistyped weight does not', () => {
  const feast = { 1: { kcal: 5200, protein: 160, carbs: 640, fat: 220, cibo: { k: ['pizza'], s: 'molto' } } }, usual = steady({}, feast).weight.tomorrow;
  const jump = steady({ weight: 73.5 }, feast).weight; assert(jump.flagged.some((x) => x.d === day(42)), 'the app asks to check it'); assert.equal(jump.tomorrow.oggi.w, 73.5); assert.equal(jump.tomorrow.prova.ultima.pesata, 73.5); assert(jump.tomorrow.c > usual.c + 0.2);
  const typo = steady({ weight: 96 }, feast).weight.tomorrow; assert.equal(typo.oggi, null); assert.equal(typo.ultima.d, day(41)); assert(typo.prova.ultima === null); const none = steady({ weight: undefined }, feast).weight.tomorrow; assert(Math.abs(typo.c - none.c) < 0.02, `a mistyped weight counts as no weigh-in: ${typo.c}, ${none.c}`);
  /* what a feast leaves goes away over a few days, not in one night */
  const g = jump.tomorrow.giorni, su = (i) => g[i].c - g[i].vero; assert(su(0) > 1 && su(0) < 2.6 && su(1) > 0.4 * su(0) && su(3) < 0.4 * su(0), g.slice(0, 5).map((x, i) => su(i).toFixed(2)).join(' '));
});

test('answers about the food come back when the calories change after them', () => {
  const cibo = (i) => ({ k: ['pizza'], s: 'molto', i }), q = (today) => scale({ kcal: 3200, carbs: 420, ...today }).domanda;
  assert.equal(q({}).nuove, 0); assert.equal(q({ cibo: cibo(3200) }).nuove, 0); assert.equal(q({ cibo: cibo(3150) }).nuove, 0, 'cinquanta calorie non cambiano niente'); assert.equal(q({ cibo: cibo(2500) }).nuove, 700); assert.equal(q({ cibo: cibo(3900) }).nuove, -700); assert.equal(q({ cibo: { k: ['pizza'] } }).nuove, 0, 'risposte di una versione prima');
  /* il numero usa sempre le calorie di adesso, risposte o no */
  assert(scale({ kcal: 3600, carbs: 480, cibo: cibo(3000) }).c > scale({ kcal: 3000, carbs: 390, cibo: cibo(3000) }).c + 0.1);
  /* ieri corretto dopo le risposte: la domanda è su ieri */
  const ieri = scale({ kcal: 1900 }, { 1: { kcal: 3000, carbs: 400, cibo: cibo(2300) } }).domanda; assert.equal(ieri.d, day(41)); assert.equal(ieri.nuove, 700);
});

// Android companion manifest regression checks.
require("./android-sync.test.cjs");
