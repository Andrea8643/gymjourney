// Conti di prova: documenti come quelli salvati dall'app, con dati inventati e sempre uguali (le date seguono oggi).
/* stessa data che vede la pagina (il browser di prova sta a Roma): altrimenti dopo le 23 i conti sarebbero indietro di un giorno */
const giorno = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

const mesiFa = (n) => { const d = new Date(giorno(0).slice(0, 7) + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };

/* testo ostile: se una schermata lo inserisce senza protezione, compare un elemento data-bad e la prova fallisce */
const OSTILE = '<img src=x onerror="window.__xss=1"><b data-bad>x</b>';

function caso(seme) { let r = seme >>> 0; return () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296 - 0.5; }; }

/* per il racconto del mese: tanti esercizi, pasti con il loro nome, passi che cambiano, una nota */
const PIATTI = [['Yogurt e avena', 'Uova e pane tostato'], ['Riso e pollo', 'Pasta al pomodoro', 'Insalata di tonno'], ['Salmone e patate', 'Pizza margherita', 'Riso e pollo', 'Zuppa di legumi']];
const ESERCIZI = [[['Panca piana (bilanciere)', 60, 4], ['Shoulder press (manubri)', 18, 3], ['Croci ai cavi', 15, 3], ['Pushdown ai cavi', 25, 3]], [['Lat machine', 55, 4], ['Rematore con bilanciere', 50, 4], ['Curl con manubri', 12, 3]], [['Squat (bilanciere)', 80, 4], ['Leg press', 160, 3], ['Leg curl', 40, 3], ['Calf raise', 60, 3]]];
function conto({ giorni = 70, kcal = 1800, consumo = 2300, manuale = true, obiettivo = null, data = null, testo = '', piano = true, buchi = false, ciclo = false, abbuffata = false, aggiunto = false, ricco = false, vario = false } = {}) {
  const x = caso(7), docs = {}, w0 = 80, dir = kcal < consumo ? -1 : 1;
  for (let i = giorni; i >= 0; i--) {
    const d = giorno(-i), passati = giorni - i, peso = w0 - passati * (consumo - kcal) * 0.9 / 7700 + 0.9 * x();
    const g = { steps: Math.round(7000 + 3000 * x()), stepsV: 1, st: {}, weight: Math.round(peso * 10) / 10 };
    if (i > 0) { g.kcal = Math.round(kcal + 200 * x()); g.protein = 130; g.carbs = 190; g.fat = 55; g.st.kcal = 'completo'; }
    if (buchi && passati % 3 === 1) delete g.weight;
    if (buchi && passati % 5 === 2) { delete g.kcal; g.st = {}; }
    if (i < 12) { g.note = 'nota ' + testo; g.meals = [{ id: 'm' + i, slot: 'Pranzo ' + testo, name: 'Riso e pollo ' + testo, kcal: 700, p: 45, c: 90, f: 15, recipeId: 'r1' }]; }
    /* ieri molto più del solito, e stamattina la bilancia lo sente: il peso di domani chiede che cosa si è mangiato */
    if (abbuffata && i === 1) { Object.assign(g, { kcal: 3900, protein: 140, carbs: 470, fat: 160 }); delete g.meals; }
    /* aveva già risposto con 3.000 kcal, poi ne sono arrivate altre 900 */
    if (aggiunto && i === 1) g.cibo = { k: ['pizza', 'snack'], s: 'molto', h: 'medio', i: 3000 };
    if (abbuffata && i === 0) g.weight = Math.round((g.weight + 1.2) * 10) / 10;
    if (ricco) { const w = new Date(d + 'T12:00:00Z').getUTCDay(), P = PIATTI; g.steps = Math.round(5600 + (i < 30 ? 900 : 0) + 2900 * (0.5 + x()) + (w === 6 ? 4200 : 0)); g.sleepH = Math.round((i < 30 ? 7.4 : 6.8) * 10 + 9 * x()) / 10; g.protein = i < 30 ? 141 : 128; g.meals = [0, 1, 2].map((k) => ({ id: 'p' + i + k, slot: ['Colazione', 'Pranzo', 'Cena'][k], name: P[k][(passati * (k + 1)) % P[k].length], kcal: 500, p: 35, c: 60, f: 15 })); if (i === 12) g.note = 'Prima corsa sotto la pioggia, e mi è pure piaciuta'; else delete g.note; }
    /* il sabato si mangia di più, e ci si allena anche due giorni di fila: servono ad altre scene del racconto */
    if (vario && g.kcal && new Date(d + 'T12:00:00Z').getUTCDay() === 6) g.kcal += 620;
    docs['days/' + d] = g;
    if (ricco && (vario ? [1, 2, 4, 5] : i < 30 ? [1, 3, 5] : [1, 4]).includes(new Date(d + 'T12:00:00Z').getUTCDay())) { const k = Math.floor(passati / 2.34) % 3, su = Math.floor(passati / 12) * 2.5; docs['workouts/w' + i] = { id: 'w' + i, date: d, start: '18:3' + k, title: ['Spinta', 'Tirata', 'Gambe'][k], durMin: 58 + (passati % 5) * 6, source: 'hevy', notes: '', exercises: ESERCIZI[k].concat(i < 20 && k === 2 ? [['Hip thrust', 70, 3], ['Affondi con manubri', 14, 2]] : i < 20 ? [['Face pull', 20, 3]] : []).map(([name, kg, serie]) => ({ name, sets: Array.from({ length: serie }, (_, q) => ({ kg: kg ? kg + su : null, reps: 10 - q, type: 'normal' })) })) }; }
    else if (!ricco && passati % 3 === 0) docs['workouts/w' + i] = { id: 'w' + i, date: d, title: ['Spinta', 'Tirata', 'Gambe'][passati % 9 / 3 | 0] + (testo ? ' ' + testo : ''), durMin: 65, source: 'hevy', notes: testo, exercises: [{ name: 'Panca piana ' + testo, sets: [{ kg: 60 + (passati / 10 | 0), reps: 8, type: 'normal' }, { kg: 60 + (passati / 10 | 0), reps: 7, type: 'normal' }] }, { name: 'Lat machine', sets: [{ kg: 50, reps: 10, type: 'normal' }] }] };
  }
  const ultimo = w0 - giorni * (consumo - kcal) * 0.9 / 7700, meta = obiettivo != null ? obiettivo : Math.round((ultimo + dir * 4) * 10) / 10, da = giorno(-giorni);
  /* fotografie delle previsioni: la data oscilla di qualche giorno e a metà cambia la versione del calcolo */
  if (piano) for (let i = Math.min(giorni - 5, 40); i > 0; i--) { const c = 58 + Math.round(4 * Math.sin(i / 3)) + (i > 9 ? 9 : 0); docs['previsioni/' + giorno(-i)] = { d: giorno(-i), V: i > 9 ? '2.7' : '2.8', arrival: { central: giorno(c), from: giorno(c - 12), to: giorno(c + 25) } }; }
  if (piano) docs['settings/misure'] = { v: { [giorno(-60)]: { vita: 88, fianchi: 101 }, [giorno(-30)]: { vita: 86.5, fianchi: 100 }, [giorno(-1)]: { vita: 84.5, fianchi: 98.5 } } };
  docs['recipes/r1'] = { name: 'Riso e pollo ' + testo, tags: ['pranzo'], ingredients: ['200 g riso', '300 g pollo ' + testo, '1 cucchiaio olio'], steps: ['Cuoci tutto'], kcal: 700, protein: 45, carbs: 90, fat: 15, servings: 2, basis: 'porzione', time: 25 };
  docs['recipes/r2'] = { name: 'Yogurt e avena', tags: ['colazione'], ingredients: ['150 g yogurt', '40 g avena'], steps: ['Mescola'], kcal: 300, protein: 20, carbs: 40, fat: 6, servings: 1, basis: 'porzione', time: 5 };
  docs['settings/main'] = { name: 'Prova ' + testo, goalWeight: meta, phase: dir < 0 ? 'cut' : 'surplus' };
  /* missioni accettate: una in corso, una riuscita, una no */
  if (vario) docs['settings/main'].missioni = { [giorno(0).slice(0, 7)]: { t: 'sonno', v: 8 }, [mesiFa(1)]: { t: 'passi', v: 6000 }, [mesiFa(2)]: { t: 'palestra', v: 40 } };
  docs['settings/migrazioni'] = { hold: true };
  docs['settings/piano'] = {
    profile: { sex: ciclo ? 'F' : 'M', age: 30, heightCm: 178, weight: w0, scope: {} }, jobs: [], hevy: {}, stepsRanges: [],
    events: [{ id: 'e1', kind: 'malattia', from: giorno(-20), to: giorno(-18), label: 'Influenza ' + testo }].concat(ciclo ? [{ id: 'e2', kind: 'ciclo', from: giorno(-2) }] : []),
    supplements: [{ id: 's1', name: 'Creatina ' + testo, dose: '5 g', from: giorno(-40) }],
    versions: piano ? [{
      id: 'v1', from: da, created: da + 'T08:00:00Z', status: 'attiva', origin: 'utente', reason: 'primo piano ' + testo,
      goal: { phase: dir < 0 ? 'cut' : 'surplus', band: 1, paceMode: data ? 'data' : 'standard', goalWeight: meta, startDate: da, startWeight: w0, endDate: data ? giorno(data) : null },
      tdee: { mode: 'profilo_adattivo' }, kcal: manuale ? { mode: 'manuale', manual: { v: kcal, origin: 'utente' }, update: 'mai' } : { mode: 'da_stima_adattiva', update: 'proposta' },
      macros: { mode: 'automatico', policy: 'allenamento_v1', pref: 'bilanciata', weightRef: { mode: 'tendenza' } }, days: { mode: 'uguale' },
      habits: { steps: 7000, trainPerWeek: 3, trainMin: 65, trainDays: [0, 2, 4] }
    }] : []
  };
  return docs;
}

export const conti = {
  pieno: () => conto(),
  vuoto: () => ({}),
  pocheSettimane: () => conto({ giorni: 16, kcal: 1300, ciclo: true }),
  conData: () => conto({ manuale: false, data: 90, buchi: true }),
  massa: () => conto({ kcal: 2600, consumo: 2350 }),
  raggiunto: () => conto({ obiettivo: 79 }),
  senzaPiano: () => conto({ giorni: 30, piano: false }),
  ostile: () => conto({ testo: OSTILE }),
  abbuffata: () => conto({ abbuffata: true }),
  aggiunto: () => conto({ abbuffata: true, aggiunto: true }),
  ricco: () => conto({ ricco: true, obiettivo: 73 }),
  anno: () => conto({ ricco: true, giorni: 300, kcal: 2230, obiettivo: 72 }),
  vario: () => conto({ ricco: true, vario: true, giorni: 200, kcal: 2000, obiettivo: 72 })
};
