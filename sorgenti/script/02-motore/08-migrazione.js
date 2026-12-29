/* ===================== migrazione dalle impostazioni della versione precedente =====================
   Versionata e idempotente: l'esito è registrato in settings/migrazioni con l'identificativo qui sotto.
   Recuperabile: il vecchio settings/main non viene toccato e una sua copia è salvata nel registro.
   Trasforma solo lo schema delle impostazioni: non cambia pesate, calorie, pasti o sedute. */
var MIG_ID = 'motore2-v1';
function migrationNeeded(reg) { return !(reg && reg.done && reg.done[MIG_ID]); }
function migrate(legacy, days, nowISO, todayYMD) {
  var L = legacy || {}, notes = [], from = dValid(L.startDate) ? L.startDate : null;
  var dl = Object.keys(days || {}).filter(dValid).sort();
  if (!from) from = dl[0] || todayYMD;
  var num = function (x) { var n = +x; return isFinite(n) && x !== '' && x != null ? n : null; };
  var kMin = num(L.kcalMin), kMax = num(L.kcalMax), kc = kMin != null && kMax != null ? Math.round((kMin + kMax) / 2) : kMin != null ? kMin : kMax;
  var hasMacros = num(L.protein) != null && num(L.carbs) != null && num(L.fat) != null;
  var v = {
    id: 'v1-migrazione', from: from, created: nowISO, origin: 'migrazione', path: 'piano_mio', status: 'attiva', schema: 2,
    goal: { phase: L.phase || 'mantenimento', goalWeight: num(L.goalWeight), band: K.BAND, endDate: dValid(L.endDate) ? L.endDate : null, startDate: from, startWeight: num(L.startWeight), paceMode: dValid(L.endDate) ? 'data' : 'standard' },
    tdee: L.tdeeAuto === false ? { mode: 'manuale_fisso', manual: { v: num(L.tdee), unit: 'kcal/giorno', origin: 'utente', date: from } } : { mode: 'profilo_adattivo', manual: num(L.tdee) ? { v: num(L.tdee), unit: 'kcal/giorno', origin: 'versione precedente (non usato come base)', date: from } : null },
    kcal: kc != null ? { mode: 'manuale', manual: { v: kc, unit: 'kcal/giorno', origin: 'utente', range: kMin !== kMax ? [kMin, kMax] : null }, update: 'proposta' } : { mode: 'da_stima_adattiva', update: 'proposta' },
    macros: hasMacros ? { mode: 'manuale', policy: 'allenamento_v1', pref: 'bilanciata', p: { v: num(L.protein), unit: 'g', locked: true }, c: { v: num(L.carbs), unit: 'g', locked: true }, f: { v: num(L.fat), unit: 'g', locked: true }, weightRef: { mode: 'tendenza' } } : { mode: 'automatico', policy: 'allenamento_v1', pref: 'bilanciata', weightRef: { mode: 'tendenza' } },
    days: { mode: 'uguale' },
    habits: { steps: num(L.stepsTypical), trainPerWeek: num(L.trainPerWeek), trainMin: null, trainDays: [] },
    steps: { min: num(L.stepsMin), max: num(L.stepsMax) }, sleepGoal: num(L.sleepGoal),
    reason: 'impostazioni della versione precedente, conservate come piano manuale'
  };
  if (v.kcal.mode === 'manuale') v.resolved = { kcal: kc, p: v.macros.mode === 'manuale' ? v.macros.p.v : null, c: v.macros.mode === 'manuale' ? v.macros.c.v : null, f: v.macros.mode === 'manuale' ? v.macros.f.v : null, at: from, status: v.macros.mode === 'manuale' ? 'valido_manuale' : 'valido_ibrido', provider: L.tdeeAuto === false ? 'consumo_manuale' : 'stima_operativa', origin: 'valori del piano precedente, conservati', units: { kcal: 'kcal/giorno', p: 'g/giorno', c: 'g/giorno', f: 'g/giorno' }, method: 'migrazione ' + MIG_ID + ' (motore ' + M.V + ')' };
  notes.push('Calorie e macro della versione precedente conservati come valori manuali: il motore non li riscrive. Puoi passare a un piano automatico dal Profilo.');
  if (kMin !== kMax && kMin != null && kMax != null) notes.push('Le calorie erano un intervallo ' + kMin + '–' + kMax + ': uso il centro (' + kc + ') e conservo l\'intervallo.');
  notes.push(L.tdeeAuto === false ? 'Consumo manuale fisso: ' + L.tdee + ' kcal.' : 'Consumo: stima dal profilo poi calibrata sul diario. Il vecchio numero non diventa una seconda base.');
  var profile = { sex: L.sex === 'F' || L.sex === 'M' ? L.sex : null, age: num(L.age), heightCm: num(L.heightCm), weight: num(L.startWeight), scope: {}, units: 'metrico' };
  var jobs = [], events = [], supplements = [];
  if (num(L.jobHours) > 0 && dValid(L.jobStart)) { jobs.push({ from: L.jobStart, type: 'non_so', hoursWeek: num(L.jobHours), origin: 'versione precedente: tipo di lavoro non indicato, nessuna energia aggiunta' }); notes.push('Lavoro dal ' + L.jobStart + ' (' + L.jobHours + ' h a settimana): tipo non indicato, quindi nessuna energia aggiunta finché non lo specifichi nel profilo.'); }
  (L.events || []).forEach(function (e, i) { if (e && dValid(e.date)) events.push({ id: 'ev-mig-' + i, kind: /lavor/i.test(e.label || '') ? 'lavoro' : 'nota', from: e.date, label: e.label || 'evento' }); });
  if (dValid(L.creatineStart)) { supplements.push({ id: 'creatina', name: 'Creatina', ingredient: 'creatina', unit: 'g', events: [{ date: L.creatineStart, type: 'avvio' }] }); notes.push('Creatina dal ' + L.creatineStart + ': registrata come evento di avvio. Nessuna massa d\'acqua sottratta.'); }
  if (L.glyStart != null || L.phase === 'cut') notes.push('La vecchia sottrazione automatica di acqua e glicogeno non esiste più.');
  /* diario: nessuna trasformazione, solo l'elenco delle cose da verificare */
  var reconcile = [], legacyStates = 0, stepsUnknown = [];
  dl.forEach(function (d) {
    var x = days[d] || {}, rc = reconcileCheck(x); if (rc) { rc.d = d; reconcile.push(rc); }
    if (x.kcal > 0 && !(x.st && x.st.kcal)) legacyStates++;
    if (x.steps != null && x.steps !== '' && !x.stepsSem && !x.stepsV) stepsUnknown.push(d);
  });
  if (reconcile.length) notes.push(reconcile.length + ' giorni hanno pasti e totale diversi: li conservo entrambi e li segnalo da riconciliare.');
  if (legacyStates) notes.push(legacyStates + ' giorni con calorie non dichiarate complete: entrano nella calibrazione solo dopo che li confermi.');
  if (stepsUnknown.length) notes.push(stepsUnknown.length + ' giorni con passi di significato non noto (dal ' + dIt(stepsUnknown[0]) + ' al ' + dIt(stepsUnknown[stepsUnknown.length - 1]) + '): puoi dichiarare un intervallo, oppure lasciarli non noti.');
  return {
    plan: { schema: 2, versions: [v] }, profile: profile, jobs: jobs, events: events, supplements: supplements,
    record: { id: MIG_ID, at: nowISO, legacy: clone(L), notes: notes, reconcile: reconcile, legacyStates: legacyStates, stepsUnknown: stepsUnknown.length ? { n: stepsUnknown.length, from: stepsUnknown[0], to: stepsUnknown[stepsUnknown.length - 1] } : null }
  };
}
M.MIG_ID = MIG_ID; M.migrationNeeded = migrationNeeded; M.migrate = migrate;

if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.GJM = M;
})(typeof window !== 'undefined' ? window : this);

