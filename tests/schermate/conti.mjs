// Conti di prova: documenti come quelli salvati dall'app, con dati inventati e sempre uguali (le date seguono oggi).
/* stessa data che vede la pagina (il browser di prova sta a Roma): altrimenti dopo le 23 i conti sarebbero indietro di un giorno */
const giorno = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

/* testo ostile: se una schermata lo inserisce senza protezione, compare un elemento data-bad e la prova fallisce */
const OSTILE = '<img src=x onerror="window.__xss=1"><b data-bad>x</b>';

function caso(seme) { let r = seme >>> 0; return () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296 - 0.5; }; }

function conto({ giorni = 70, kcal = 1800, consumo = 2300, manuale = true, obiettivo = null, data = null, testo = '', piano = true, buchi = false, ciclo = false, abbuffata = false } = {}) {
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
    if (abbuffata && i === 0) g.weight = Math.round((g.weight + 1.2) * 10) / 10;
    docs['days/' + d] = g;
    if (passati % 3 === 0) docs['workouts/w' + i] = { id: 'w' + i, date: d, title: ['Spinta', 'Tirata', 'Gambe'][passati % 9 / 3 | 0] + (testo ? ' ' + testo : ''), durMin: 65, source: 'hevy', notes: testo, exercises: [{ name: 'Panca piana ' + testo, sets: [{ kg: 60 + (passati / 10 | 0), reps: 8, type: 'normal' }, { kg: 60 + (passati / 10 | 0), reps: 7, type: 'normal' }] }, { name: 'Lat machine', sets: [{ kg: 50, reps: 10, type: 'normal' }] }] };
  }
  const ultimo = w0 - giorni * (consumo - kcal) * 0.9 / 7700, meta = obiettivo != null ? obiettivo : Math.round((ultimo + dir * 4) * 10) / 10, da = giorno(-giorni);
  /* fotografie delle previsioni: la data oscilla di qualche giorno e a metà cambia la versione del calcolo */
  if (piano) for (let i = Math.min(giorni - 5, 40); i > 0; i--) { const c = 58 + Math.round(4 * Math.sin(i / 3)) + (i > 9 ? 9 : 0); docs['previsioni/' + giorno(-i)] = { d: giorno(-i), V: i > 9 ? '2.7' : '2.8', arrival: { central: giorno(c), from: giorno(c - 12), to: giorno(c + 25) } }; }
  if (piano) docs['settings/misure'] = { v: { [giorno(-60)]: { vita: 88, fianchi: 101 }, [giorno(-30)]: { vita: 86.5, fianchi: 100 }, [giorno(-1)]: { vita: 84.5, fianchi: 98.5 } } };
  docs['recipes/r1'] = { name: 'Riso e pollo ' + testo, tags: ['pranzo'], ingredients: ['200 g riso', '300 g pollo ' + testo, '1 cucchiaio olio'], steps: ['Cuoci tutto'], kcal: 700, protein: 45, carbs: 90, fat: 15, servings: 2, basis: 'porzione', time: 25 };
  docs['recipes/r2'] = { name: 'Yogurt e avena', tags: ['colazione'], ingredients: ['150 g yogurt', '40 g avena'], steps: ['Mescola'], kcal: 300, protein: 20, carbs: 40, fat: 6, servings: 1, basis: 'porzione', time: 5 };
  docs['settings/main'] = { name: 'Prova ' + testo, goalWeight: meta, phase: dir < 0 ? 'cut' : 'surplus' };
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
  abbuffata: () => conto({ abbuffata: true })
};
