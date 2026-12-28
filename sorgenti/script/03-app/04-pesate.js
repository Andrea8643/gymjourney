/* ---------- pesate: controllo di plausibilità del motore (causale), stessa lista ovunque ---------- */
function weightsSeries() {
  var E = state.E, all = dayList().filter(function (d) { return state.days.get(d).weight > 0; }).map(function (d) { return { d: d, w: +state.days.get(d).weight }; });
  var flagged = [], conf = [], other = [], bad = {};
  if (E && E.weight) { flagged = E.weight.flagged || []; conf = E.weight.confirmed || []; other = E.weight.other || []; }
  else if (all.length) {
    var ctx = GJM.prepare(engineD(), todayStr()), wi = GJM.weighIns(ctx, todayStr());
    flagged = wi.flagged; conf = wi.conf; other = wi.other;
  }
  state.wOutliers = flagged.map(function (x) { return { d: x.d, w: x.w, med: x.med, thr: x.thr, n: x.n, start: !!x.start }; });
  state.wConfirmed = conf.map(function (x) { return { d: x.d, w: x.w, med: x.med }; });
  flagged.forEach(function (x) { bad[x.d] = 1; });
  var ok = all.filter(function (p) { return !bad[p.d]; }), oth = {};
  other.forEach(function (x) { if (!bad[x.d]) oth[x.d] = 1; });
  state.wCount = { all: all.length, ok: ok.length - Object.keys(oth).length, bad: flagged.length, conf: conf.length, other: Object.keys(oth).length };
  return ok;
}
function movAvg(series) {
  return series.map(function (p) {
    var from = addDays(p.d, -6);
    var win = series.filter(function (q) { return q.d >= from && q.d <= p.d; }).map(function (q) { return q.w; });
    return { d: p.d, v: mean(win) };
  });
}
/* tendenza del peso del motore, nella forma usata dall'interfaccia */
function weightNow(asOf) {
  var E = state.E, tr = null;
  if (asOf && asOf !== todayStr()) { try { tr = GJM.refWeight(GJM.prepare(engineD(), asOf), asOf); } catch (e) { tr = null; } }
  else tr = E && E.weight ? E.weight.trend : null;
  if (!tr) { var ws = weightsSeries(); if (!ws.length) return null; var l = ws[ws.length - 1]; return { w: l.w, method: 'ultima', last: { d: l.d, w: l.w }, n: 1, at: l.d, from: l.d, to: l.d, age: diffDays(l.d, todayStr()) }; }
  if (tr.none) return null;
  return { w: tr.v, method: tr.method, ref: tr.ref, line: tr.line, slope: tr.slope, n: tr.n, from: tr.from, to: tr.to, last: tr.last, at: asOf || todayStr(), age: tr.age, estrapolato: tr.estrapolato, datato: tr.datato, s: tr.s };
}
function trendRate() { var n = weightNow(); return n && n.slope != null ? { perWeek: n.slope * 7, n: n.n, from: n.from, to: n.to } : null; }
/* ritmo previsto dal piano attivo (kg a settimana, con il segno); null se il piano non lo definisce */
function targetRate() {
  var E = state.E, f = E && E.plan && E.plan.fresh, dir = goalDir();
  if (f && f.pace && f.pace.kgWeek) return dir * f.pace.kgWeek;
  return null;
}

/* ---------- salvataggi del diario: _k = giorno in cui il dato è stato inserito (serve alle ricostruzioni causali) ---------- */
function saveDay(date, mutate) {
  var cur = state.days.get(date) || {};
  var next = JSON.parse(JSON.stringify(cur));
  next.date = date;
  mutate(next);
  next._k = todayStr();
  Object.keys(next).forEach(function (k) { if (next[k] === null || next[k] === undefined) delete next[k]; });
  state.days.set(date, next);
  renderAll();
  return saveDoc('days/' + date, next);
}
/* pasti (R01): una sola autorità per il totale. Un totale scritto prima dei pasti diventa la prima voce,
   una correzione manuale del totale diventa la voce visibile «Correzione del totale». */
/* un pasto aggiunto a una giornata già segnata «completa»: lo stato resta com'è, ma chiedo se lo è ancora
   (una «completa» data a pranzo e mai corretta farebbe entrare nei calcoli solo metà delle calorie) */
function askStillComplete(date) {
  var el = document.getElementById('still-complete');
  if (!el) {
    el = document.createElement('div'); el.id = 'still-complete'; el.className = 'still-complete'; el.setAttribute('role', 'alertdialog');
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sc]'); if (!b) return;
      var dd = el.dataset.date; el.hidden = true;
      if (b.dataset.sc === 'parziale' && dd) saveDay(dd, function (d) { d.st = Object.assign({}, d.st || {}); d.st.kcal = 'parziale'; });
    });
  }
  el.dataset.date = date;
  el.innerHTML = '<p>Avevi segnato ' + (date === todayStr() ? 'la giornata di oggi' : 'questa giornata') + ' come completa: è ancora così, o devi aggiungere altro?</p>'
    + '<div class="row"><button type="button" class="btn fit small" data-sc="completo">Sì, è completa</button><button type="button" class="btn ghost fit small" data-sc="parziale">No, parziale</button></div>';
  el.hidden = false;
}
function addMeal(date, meal) {
  var was = state.days.get(date), wasComplete = !!(was && was.st && was.st.kcal === 'completo');
  if (wasComplete) setTimeout(function () { askStillComplete(date); }, 0);
  return saveDay(date, function (d) {
    var n = GJM.meals.add(recipeReconciledView(d).day, { slot: meal.slot, name: meal.name, kcal: meal.kcal, p: meal.p, c: meal.c, f: meal.f, srcKey: meal.srcKey, recipe: meal.recipe, portions: meal.portions });
    Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n);
    d.st = Object.assign({}, d.st || {}); if (!d.st.kcal || d.st.kcal === 'mancante') d.st.kcal = date === todayStr() ? 'parziale' : 'da_confermare';
  });
}
function removeMeal(date, id) {
  return saveDay(date, function (d) { var n = GJM.meals.remove(recipeReconciledView(d).day, id); Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n); });
}
function setManualTotal(date, tot) {
  return saveDay(date, function (d) { var n = applyManualMealTotals(d, tot); Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n); });
}

/* ---------- caricamento, migrazione e salvataggio del piano ---------- */
function savePlan(next, why) {
  next = JSON.parse(JSON.stringify(next));
  next.schema = 2; next.updated = nowISO(); if (why) next.lastChange = why;
  state.piano = next; renderAll();
  return saveDoc('settings/piano', next);
}
function maybeMigrate() {
  if (!db || state.migrating) return;
  if (window.GJ_backup && GJ_backup.restoring()) return;
  if (!(loaded2.main && loaded2.piano && loaded2.migr && loaded2.days && loaded2.workouts)) return;
  /* solo con i dati appena letti dal server: una copia locale vecchia potrebbe non avere il piano già migrato su un altro dispositivo */
  if (window.GJ_sync && window.GJ_sync.serverOk && !window.GJ_sync.serverOk()) return;
  if (state.piano && planVersions().length) return;
  if (state.migr && !GJM.migrationNeeded(state.migr)) return;
  if (state.migr && state.migr.hold) return; /* migrazione annullata dall'utente: non la rifaccio da sola */
  /* Un profilo vuoto o con il solo nome non contiene un percorso precedente da ricostruire. */
  if (!state.mainRaw || !Object.keys(state.mainRaw).some(function (k) {
    return Object.prototype.hasOwnProperty.call(DEF, k) && state.mainRaw[k] != null && state.mainRaw[k] !== '';
  })) return;
  state.migrating = true;
  var days = {}; state.days.forEach(function (v, d) { days[d] = v; });
  var m = GJM.migrate(state.mainRaw, days, nowISO(), todayStr());
  var piano = { schema: 2, profile: Object.assign(m.profile, { name: state.mainRaw.name || '' }), versions: m.plan.versions, jobs: m.jobs, events: m.events, supplements: m.supplements, hevy: {}, stepsRanges: [] };
  /* la copertura di Hevy delle sedute già importate: il file di Hevy contiene tutte le sedute fino all'esportazione */
  var wd = []; state.workouts.forEach(function (w) { if (w.source === 'hevy' && w.date) wd.push(w.date); }); wd.sort();
  if (wd.length) { piano.hevy = { ranges: [{ from: wd[0], to: wd[wd.length - 1], complete: true, origin: 'migrazione: sedute già importate' }] }; m.record.notes.push('Hevy: considero coperti i giorni dal ' + wd[0] + ' al ' + wd[wd.length - 1] + ' (le sedute già importate). Nei giorni dopo, fino al prossimo import, uso le abitudini dichiarate.'); }
  var reg = Object.assign({}, state.migr || {}); reg.done = Object.assign({}, reg.done || {}); reg.done[GJM.MIG_ID] = m.record;
  state.piano = piano; state.migr = reg; state.migrNew = true;
  Promise.all([saveDoc('settings/piano', piano), saveDoc('settings/migrazioni', reg)]).then(function () { state.migrating = false; }, function () { state.migrating = false; });
  renderAll();
}
/* annulla la migrazione: settings/main non è mai stato toccato; il piano migrato resta nel registro e si può rifare */
function undoMigration() {
  var reg = Object.assign({}, state.migr || {}), rec = reg.done && reg.done[GJM.MIG_ID];
  if (!rec) return Promise.resolve();
  reg.undone = (reg.undone || []).concat([{ id: GJM.MIG_ID, at: nowISO(), piano: state.piano }]);
  reg.done = Object.assign({}, reg.done); delete reg.done[GJM.MIG_ID]; reg.hold = true;
  state.migr = reg;
  return saveDoc('settings/migrazioni', reg).then(function () { state.piano = null; return deleteDoc('settings/piano'); }).then(function () { renderAll(); });
}

function redoMigration() {
  var reg = Object.assign({}, state.migr || {}); delete reg.hold; state.migr = reg;
  return saveDoc('settings/migrazioni', reg).then(function () { maybeMigrate(); });
}
/* ---------- fotografia delle previsioni: salvata una volta al giorno, poi mai riscritta ---------- */
function saveSnapshot(E) {
  if (!db || !E || !E.snapshot || !loaded2.prev) return;
  var d = E.snapshot.d, p = 'previsioni/' + d;
  if (state.prev.has(d) || state.snapSaving === d) return;
  if (d !== todayStr()) return;
  state.snapSaving = d;
  var snap = JSON.parse(JSON.stringify(E.snapshot)); snap.at = nowISO();
  state.prev.set(d, snap);
  saveDoc(p, snap);
}
/* ---------- revisioni del piano (6.3): automatiche solo se il piano lo prevede; una sola scrittura atomica ---------- */
function applyRevision(cand, how) {
  var p = JSON.parse(JSON.stringify(state.piano || {})), v = JSON.parse(JSON.stringify(cand));
  v.id = newId('v'); v.created = nowISO(); v.status = 'attiva'; v.origin = how || v.origin || 'revisione';
  p.versions = (p.versions || []).concat([v]);
  return savePlan(p, 'revisione del ' + v.from + ': ' + (v.reason || ''));
}
function autoRevision(E) {
  if (!db || !E || !E.revision || E.revision.kind !== 'da_applicare' || !E.revision.candidate) return;
  var c = E.revision.candidate, key = c.previous + '@' + c.from;
  if (state.revDone === key) return;
  if (planVersions().some(function (v) { return v.previous === c.previous && v.from === c.from; })) return;
  state.revDone = key;
  applyRevision(c, 'revisione_automatica');
}
function dismissProposal(E) {
  var r = E && E.revision; if (!r || !r.candidate) return;
  var p = JSON.parse(JSON.stringify(state.piano || {}));
  p.dismissed = (p.dismissed || []).concat([{ previous: r.candidate.previous, date: r.date, at: nowISO(), why: r.why }]);
  return savePlan(p, 'proposta del ' + r.date + ' non applicata');
}
function proposalDismissed(E) {
  var r = E && E.revision; if (!r || !r.candidate) return false;
  /* una proposta non applicata resta in silenzio fino alla rivalutazione successiva (7 giorni), poi può tornare */
  return ((state.piano || {}).dismissed || []).some(function (x) { return x.previous === r.candidate.previous && x.date <= r.date && diffDays(x.date, r.date) < GJM.K.REV_EVERY; });
}

/* ---------- etichette in italiano dei termini del motore ---------- */
var LBL = {
  tdee: { manuale_fisso: 'Manuale fisso', manuale_da_calibrare: 'Manuale da calibrare sul diario', profilo_adattivo: 'Stima dal profilo, poi adattiva' },
  kcal: { manuale: 'Manuale', da_consumo_manuale: 'Dal mio consumo manuale', da_stima_adattiva: 'Dalla stima adattiva' },
  macros: { manuale: 'Tutti manuali', automatico: 'Automatici', ibrido: 'Ibridi (alcuni fissati)' },
  pref: { bilanciata: 'Bilanciata', proteine: 'Più proteine', carboidrati: 'Più carboidrati', grassi: 'Più grassi' },
  update: { proposta: 'Proposta da confermare', automatico: 'Aggiornamento automatico', mai: 'Mai: resta fisso' },
  stato: { valido_manuale: 'Manuale', valido_automatico: 'Automatico', valido_ibrido: 'Ibrido', conflitto_vincoli: 'In conflitto', fuori_ambito_automatico: 'Fuori ambito', non_valido: 'Non valido', incompleto: 'Incompleto', errore_interno: 'Errore interno', nessun_piano: 'Nessun piano' },
  qualita: { calibrato: 'Calibrato sul diario', dati_insufficienti: 'Dati insufficienti', diario_incompleto: 'Diario incompleto', in_transizione: 'In transizione', modello_al_limite: 'Modello al limite', non_disponibile: 'Non disponibile', non_applicabile: 'Non applicabile (consumo fisso)' },
  origine: { consumo_manuale: 'Consumo manuale', calibrato_sul_diario: 'Calibrato sul diario', iniziale_da_profilo: 'Stima iniziale dal profilo' },
  conf: { 'più alta': 'Più alta', media: 'Media', bassa: 'Bassa', dichiarato: 'Dichiarato da te', non_disponibile: 'Non disponibile' },
  fase: { cut: 'Cut', mantenimento: 'Mantenimento', surplus: 'Surplus' },
  pace: { graduale: 'Graduale', standard: 'Standard', rapido: 'Più rapido', data: 'Con una data', kcal: 'Deficit o surplus in kcal' },
  stepsVar: { '': 'Non lo so', poco: 'Poco (circa ± 1.000)', medio: 'Abbastanza (circa ± 3.000)', molto: 'Molto (circa ± 5.000)' },
  trainType: { '': 'Non lo so', pesi: 'Pesi', misto: 'Pesi e cardio', cardio: 'Soprattutto cardio' },
  wref: { tendenza: 'Tendenza del peso', manuale: 'Peso inserito', obiettivo: 'Peso obiettivo' },
  stepsSem: GJM.steps.SEM,
  fstate: { mancante: 'Mancante', parziale: 'Parziale', completo: 'Completo', zero_confermato: 'Zero confermato', da_confermare: 'Da confermare' }
};
function lb(group, k) { return (LBL[group] && LBL[group][k]) || k || '—'; }
/* Explanations read the engine result; they never change its estimate or confidence. */
function confidenceDetail(E) {
  var cf = E && E.confidence || {}, cal = E && E.calibration, base = E && E.base || {}, level = cf.level || 'non_disponibile';
  var labels = { bassa: 'Bassa', media: 'Media', 'più alta': 'Più alta', dichiarato: 'Dichiarato da te', non_disponibile: 'Non disponibile' };
  var o = { level: level, label: labels[level] || level, summary: '', reasons: [], data: [], technical: [] };
  var num = function (v, n) { return Number(v).toLocaleString('it-IT', { minimumFractionDigits: n || 0, maximumFractionDigits: n || 0 }); };
  var date = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s || 'non disponibile'; };
  var add = function (s) { if (s && o.reasons.indexOf(s) < 0) o.reasons.push(s); };
  if (!E || level === 'non_disponibile') {
    o.summary = 'La fiducia nel fabbisogno non è ancora valutabile.';
    add(cf.why || 'Completa il profilo e imposta un piano per ottenere una prima stima.'); return o;
  }
  if (level === 'dichiarato') {
    o.summary = 'Il fabbisogno è un valore manuale: questa modalità non lo verifica con pesate e calorie.';
    add('Il numero resta quello scelto da te; non è una valutazione positiva o negativa del diario.'); return o;
  }
  var calibrated = cal && cal.status === 'calibrato', u = cal && cal.uncertainty;
  o.summary = level === 'bassa' ? (calibrated ? 'Il diario è utilizzabile, ma il consumo ricostruito conserva abbastanza incertezza da restare nel livello Bassa.' : 'La stima del fabbisogno ha ancora pochi riscontri utilizzabili oppure riscontri non abbastanza stabili.') : level === 'media' ? 'Lo storico restringe l’incertezza del fabbisogno, ma rimangono differenze fra le ricostruzioni e limiti dei dati.' : 'Secondo i controlli interni, lo storico sostiene una stima del fabbisogno più stabile. Non è una misura esatta delle calorie bruciate.';
  var w = cal && cal.window, c = cal && cal.completeness;
  if (w) o.data.push((calibrated ? 'Dati usati' : 'Periodo esaminato') + ': ' + date(w.from) + '–' + date(w.to) + (w.nW != null ? ', ' + w.nW + ' pesate accettate' : '') + (w.nDays != null ? ', ' + w.nDays + ' giorni fra le pesate' : '') + '.');
  if (c && c.nDays > 0) o.data.push('Alimentazione: ' + c.nComplete + ' giornate complete su ' + c.nDays + ' (' + num(c.frac * 100) + '%)' + (c.nComplete === c.nDays ? '. Nel periodo usato non mancano giornate alimentari complete.' : '; le giornate mancanti rendono la ricostruzione meno certa.'));
  var rcn = cal && cal.recent;
  if (rcn && rcn.nDays >= 10 && rcn.nComplete / rcn.nDays < 0.5) { add('Nelle ultime ' + rcn.nDays + ' giornate ' + (rcn.nComplete ? 'solo ' + rcn.nComplete + ' hanno' : 'nessuna ha') + ' le calorie complete' + (rcn.lastComplete ? ' (l’ultima è del ' + date(rcn.lastComplete) + ')' : '') + '. Durante una pausa del diario le pesate aggiornano il peso di tendenza ma non il consumo: riprendi a registrare per tornare a una stima verificata.'); if (level === 'bassa') o.summary = 'Il diario delle calorie è fermo o quasi: il fabbisogno resta quello stimato prima della pausa e non può dirsi verificato.'; }
  else if (c && c.nDays >= 7 && c.frac < 0.5) add('Solo il ' + num(c.frac * 100) + '% delle giornate ha le calorie complete: con così pochi dati la stima non può dirsi verificata dal diario.');
  var vo = E.verifiedOn;
  if (vo && vo.d) o.data.push('Ultimo controllo utilizzabile del fabbisogno: ' + date(vo.d) + '.');
  if (cal && cal.since) add('Non viene usato automaticamente tutto il diario: la finestra riparte dopo «' + cal.since.label + '» (' + date(cal.since.d) + '). I dati precedenti restano salvati.');
  if (cal && !calibrated) {
    (cal.reasons || []).forEach(add);
    if (!(cal.reasons || []).length) add('La calibrazione attuale non è utilizzabile: ' + (cal.status || 'dati insufficienti') + '.');
    add(vo && vo.d ? 'Il fabbisogno conserva l’ultimo controllo utilizzabile; il tentativo attuale non dimostra maggiore precisione.' : 'Il fabbisogno dipende ancora dalla stima iniziale, che non è una misura personale.');
  }
  if (calibrated && u) {
    var estimates = [cal.C].concat((cal.windows || []).map(function (x) { return x.meanC; })).filter(function (v) { return typeof v === 'number' && isFinite(v); });
    if (estimates.length > 1 && u.windows > 0) add('Periodi diversi danno consumi medi ricostruiti diversi: da circa ' + num(Math.min.apply(null, estimates)) + ' a ' + num(Math.max.apply(null, estimates)) + ' kcal al giorno. Sono ricostruzioni su periodi differenti, non i limiti del consumo di oggi. Il modello tiene conto di questa discordanza.');
    var names = {
      statistical: 'Le pesate oscillano rispetto al percorso spiegato da calorie e attività: più giorni con pesata e diario completo restringono questa parte.',
      density: 'Mentre il peso cambia non si sa con certezza quanta energia vale un chilo perso o preso (dipende da quanto è grasso, muscolo o acqua): il calcolo è rifatto con 5.000 e 9.400 kcal/kg. Quando il peso si stabilizza questa parte si annulla.',
      diary: 'Anche le giornate complete conservano possibili errori nelle calorie. Il modello include un margine convenzionale, senza affermare che tu abbia registrato male.',
      floor: 'Rimane un margine minimo previsto dal modello: una serie di pesate regolare non dimostra da sola un consumo esatto.'
    };
    Object.keys(names).filter(function (k) { return u[k] > 0; }).sort(function (a, b) { return u[b] - u[a]; }).slice(0, 2).forEach(function (k) { add(names[k]); });
    Object.keys(u).forEach(function (k) { if (u[k] > 0) o.technical.push(({ statistical: 'Variabilità delle pesate', diary: 'Margine alimentare convenzionale', density: 'Sensibilità kcal/kg', windows: 'Differenze fra periodi', floor: 'Margine minimo del modello' }[k] || k) + ': ' + num(u[k]) + ' kcal/giorno di contributo all’incertezza del consumo medio ricostruito.'); });
  }
  if (base.transfer) add(base.transfer.why);
  var tr = E.weight && E.weight.trend || E.trend;
  if (tr && tr.datato) add('L’ultima pesata risale a ' + tr.age + ' giorni fa: la fiducia viene mantenuta Bassa finché non arrivano pesate recenti.');
  if (vo && vo.d && E.asOf && /^\d{4}-\d{2}-\d{2}$/.test(vo.d)) {
    var age = Math.round((Date.parse(E.asOf + 'T00:00:00Z') - Date.parse(vo.d + 'T00:00:00Z')) / 86400000);
    if (age > 7) add('Sono passati ' + age + ' giorni dall’ultimo controllo utilizzabile: il modello aumenta l’incertezza invece di considerare il solo tempo trascorso una nuova prova.');
  }
  if (!o.reasons.length) add(cf.why || 'Il livello dipende dall’incertezza interna del fattore personale ricavato da profilo, attività, calorie e pesate.');
  if (cf.activityRelativeSD > 0) { add('Anche l’attività abituale conserva incertezza: il calendario di lavoro è quello inserito, ma il suo costo energetico e l’intensità degli allenamenti non sono misurati individualmente. Questo margine contribuisce al livello di fiducia.'); o.technical.push('Componente attività abituale: circa ' + num(cf.activityRelativeSD * base.R) + ' kcal/giorno di incertezza sul mantenimento medio.'); }
  if (typeof cf.relativeSD === 'number' && isFinite(cf.relativeSD)) o.technical.push('Indice relativo d’incertezza sul mantenimento: ' + num(cf.relativeSD, 3) + '. Combina l\'incertezza del fattore personale (pesate e calorie), quella dell\'energia per kg e, prima della calibrazione, quella delle attività, in rapporto al mantenimento stimato. Soglie convenzionali: Bassa sopra 0,080; Media fino a 0,080; Più alta fino a 0,050. Questi numeri non sono percentuali di accuratezza dimostrata.');
  else if (typeof cf.kSD === 'number' && isFinite(cf.kSD)) o.technical.push('Indice interno conservato: ' + num(cf.kSD, 3) + '. Non è una percentuale di accuratezza.');
  o.technical.push('I contributi sono combinati nel modello, non sommati direttamente. I livelli sono criteri del programma, non una validazione del tuo consumo reale.');
  return o;
}
function confidenceExplanationHTML(E) {
  var d = confidenceDetail(E);
  return '<section class="confidence-explanation"><h4>Perché la tua fiducia è ' + esc(d.label.toLowerCase()) + '</h4><p>' + esc(d.summary) + '</p>'
    + '<p>La fiducia riguarda la <b>stima del fabbisogno</b>: non significa che mangi poco o che tutto il diario sia sbagliato. È un’indicazione di quanto il modello riesce a restringere l’incertezza del consumo.</p>'
    + (d.data.length ? '<h4>Quali dati sta usando</h4><ul>' + d.data.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '')
    + '<h4>Che cosa determina il livello</h4><ul>' + d.reasons.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>'
    + (d.technical.length ? '<details><summary>I numeri del controllo</summary><ul>' + d.technical.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></details>' : '')
    + '<p>Non esiste un numero di giorni che garantisca il passaggio al livello successivo. Il livello può salire o scendere con nuovi dati; “Più alta” non significa 100% affidabile.</p></section>';
}

function confLabel(E) { var c = E && E.confidence; return c ? lb('conf', c.level) : '—'; }

/* ===================== Oggi: piano del giorno (7 voci), settimana in corso, peso, bilancia di domani ===================== */
function kc(v) { return v == null || isNaN(v) ? '—' : fmt(v, 0) + ' kcal'; }
function gr(v) { return v == null || isNaN(v) ? '—' : fmt(v, 0) + ' g'; }
/* un riquadro con un solo numero in vista; la spiegazione è dietro la «i» (ib-note resta nella pagina, nascosta) */
function p2tile(title, value, note, o) {
  o = o || {};
  /* una spiegazione fatta di pezzi separati da « · » si legge meglio come elenco */
  if (note && note.indexOf(' · ') > 0 && !/<(div|p|ul)\b/.test(note)) note = '<ul class="ib-list">' + note.split(' · ').map(function (x) { return '<li>' + x.charAt(0).toUpperCase() + x.slice(1) + '</li>'; }).join('') + '</ul>';
  var ib = note ? ibBtn(o.t || title) : o.rule ? ibBtn(o.t || title) : '';
  if (ib && o.rule) ib = ib.replace('<button ', '<button data-rule="' + esc(o.rule) + '" ');
  return '<div class="p2-tile' + (o.cls ? ' ' + o.cls : '') + '" data-ibs data-ibt="' + esc(o.t || title) + '"><div class="p2-tt"><span>' + title + '</span>' + ib + '</div><b class="p2-tv">' + value + '</b>' + (o.vis || '') + (note ? '<div class="ib-note">' + note + '</div>' : '') + '</div>';
}
function noPlanHTML() {
  if (state.Eerr) return '<div class="p2-empty"><b>Il calcolo non è riuscito.</b><p>' + esc(String(state.Eerr && state.Eerr.message || state.Eerr)) + '. I tuoi dati non sono cambiati: apri il Profilo per controllare il piano.</p></div>';
  return '<div class="p2-empty"><b>Nessun piano attivo.</b><p>Il diario funziona anche senza: per avere obiettivi e stime crea il piano nel Profilo, con il percorso che preferisci.</p><button type="button" class="btn fit" data-goplan>Crea il piano</button></div>';
}
function macroLine(m, locked) {
  var one = function (k, n) { return n + ' ' + (m && m[k] != null ? fmt(m[k], m[k] % 1 ? 1 : 0) : '—') + ' g'; };
  return one('p', 'P') + ' · ' + one('c', 'C') + ' · ' + one('f', 'G');
}
function macroHTML(m) {
  var one = function (k, n, c) { return '<span class="p2-mac" style="--mc:' + c + '"><i>' + n + '</i><span>' + (m && m[k] != null ? fmt(m[k], m[k] % 1 ? 1 : 0) : '—') + '<small>g</small></span></span>'; };
  return '<span class="p2-macs">' + one('p', 'Proteine', HEX.prot) + one('c', 'Carboidrati', HEX.carb) + one('f', 'Grassi', HEX.fat) + '</span>';
}
/* consumo stimato medio della settimana (lunedì–domenica) appena finita, con i dati di quei giorni */
function lastWeekNeed() {
  var E = state.E; if (!E || !E.week || !E.dayOf) return null;
  var from = addDays(E.week.from, -7), xs = [], lo = 0, hi = 0, nr = 0, full = 0;
  for (var i = 0; i < 7; i++) {
    var x = E.dayOf(addDays(from, i)); if (!x || x.C == null) continue;
    xs.push(x.C); if (x.usable) full++;
    if (x.lo != null && x.hi != null) { lo += x.lo; hi += x.hi; nr++; }
    else if (x.A && x.A.ok && x.A.A > 0 && x.A.lo != null && x.A.hi != null) { var f = x.B / x.A.A; lo += x.C - x.B + f * x.A.lo; hi += x.C - x.B + f * x.A.hi; nr++; }
  }
  if (!xs.length) return null;
  var n = xs.length;
  return { from: from, to: addDays(from, 6), v: xs.reduce(function (a, b) { return a + b; }, 0) / n, n: n, full: full, lo: nr === n ? lo / n : null, hi: nr === n ? hi / n : null };
}
/* A · in Oggi il mantenimento è una riga di tre numeri; il resto si apre al tocco */
function needSummaryWrap(view, dayView, date, inner) {
  var R = view && view.available && view.reference ? view.reference.R : null, x = dayView && dayView.today, C = x && x.C != null ? x.C : null, T = dayTarget(date), K = T && T.kcal > 0 ? T.kcal : null;
  var cell = function (l, v, c) { return '<div><small>' + l + '</small><b' + (c ? ' style="color:' + c + '"' : '') + '>' + (v != null ? fmt(v, 0) : '—') + '</b></div>'; };
  return '<div class="need-sum">' + cell('Mantenimento', R) + cell(date === todayStr() ? 'Consumo oggi' : 'Consumo', C) + cell('Obiettivo', K, HEX.kcal) + '</div>'
    + '<details class="need-more"' + (state.needOpen ? ' open' : '') + '><summary>Dettagli del piano e del consumo<span class="disclosure-cue" aria-hidden="true"><span class="cue-open">Apri</span><span class="cue-close">Chiudi</span><svg class="disclosure-arrow" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"></path></svg></span></summary><div class="need-more-body">' + inner + '<button type="button" class="linkbtn small need-go" data-goview="calorie">Apri Progressi › Calorie ›</button></div></details>';
}
document.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('need-more')) state.needOpen = e.target.open; }, true);
function renderNeed() {
  var box = $('#need-body'); if (!box) return;
  var selectedDay=ringDay();if(selectedDay!==todayStr()){renderHistoricalNeed(selectedDay,box);return;}
  var h = $('#need-card h2'); if (h) h.textContent = 'Mantenimento e piano di oggi';
  var E = state.E, t = todayStr();
  if (!E || E.status === 'nessun_piano') { box.innerHTML = noPlanHTML(); return; }
  var v = activeVersion(), td = E.today || {}, T = td.target, M = td.macros, C = td.consumption, B = td.balance, Rs = td.residual, fr = E.plan.fresh || {}, rows = [];
  var conflict = E.states.controllo === 'conflitto_vincoli' || E.states.controllo === 'fuori_ambito_automatico';
  /* 1. obiettivo calorico */
  var oL = T ? cap(T.origin) : '', mL = T ? lb('kcal', T.mode) : '';
  var tSub = T ? (String(oL).toLowerCase() === String(mL).toLowerCase() ? esc(mL) : esc(oL) + ' · ' + mL) + (T.mode !== 'manuale' ? ' · aggiornamenti: ' + lb('update', T.update).toLowerCase() : '') + ' · in vigore ' + alD('dal', T.from) + (E.plan.reconstructed ? ' · valori ricostruiti alla data di inizio del piano' : '') : '';
  if (!T) tSub = conflict ? 'Nessun obiettivo generato: ' + esc((fr.errors || []).map(function (e) { return e.msg; }).join('; ')) : 'Obiettivo non disponibile';
  var dayMode = v && v.days && v.days.mode === 'allenamento_riposo' ? ' · obiettivo diverso fra giorni di allenamento e di riposo' : '';
  var wbud = E.week && E.week.budget, wkConf = wbud && wbud.status === 'conflitto' ? '<div class="p2-warn" id="need-week-conflict">' + esc(wbud.text || wbud.msg) + '</div>' : '';
  var frOther = (fr.errors || []).filter(function (e) { return !(wkConf && e.code === 'settimana_conflitto'); });
  var tWarn = wkConf + (frOther.length && T ? '<div class="p2-warn">La versione attiva resta valida, ma oggi la stessa configurazione non sarebbe fattibile: ' + esc(frOther.map(function (e) { return e.msg; }).join('; ')) + '</div>' : '');
  var tNote = T ? '<p>È quanto mangiare oggi secondo il tuo piano. Non è il consumo: quello è una stima di quanto spendi.</p>' + (dayMode ? '<p>' + cap(dayMode.replace(' · ', '')) + '.</p>' : '') + '<p>Come è impostato il piano e da quando vale lo trovi nel Profilo.</p><button type="button" class="linkbtn small" data-pfopen="piano">Apri il piano attivo ›</button>' : '';
  rows.push(p2tile('Obiettivo calorico di oggi', T ? kc(T.v) : '—', tNote, { rule: 'obiettivo-kcal', vis: (!T ? '<div class="p2-warn">' + tSub + '</div>' : '') + tWarn, cls: (conflict && !T) || wkConf ? 'bad' : '' }));
  /* 2. macro */
  rows.push(p2tile('Macro', M ? macroHTML(M) : '—', M ? (M.mode !== 'manuale' ? lb('macros', M.mode) : 'Grammi del giorno secondo il piano') + (M.locked.length && M.mode !== 'manuale' ? ' · fissati: ' + M.locked.map(function (k) { return { p: 'proteine', c: 'carboidrati', f: 'grassi' }[k]; }).join(', ') : '') + (M.mode !== 'manuale' ? ' · preferenza ' + lb('pref', M.pref).toLowerCase() + ' · ' + esc(M.policy || '') : '') + (M.weightRef ? ' · peso di riferimento ' + fmt(M.weightRef.v, 1) + ' kg (' + lb('wref', M.weightRef.mode).toLowerCase() + ')' : '') : 'Non disponibili senza un obiettivo calorico', { cls: 'wide', rule: 'macro' }));
  /* 3. consumo stimato */
  var A = C && C.A, parts = A && A.ok ? A.orig : null;
  var cSub = C ? (C.lo != null && C.hi != null ? 'intervallo ' + fmt(C.lo, 0) + '–' + fmt(C.hi, 0) + ' · ' : '') + (C.closed ? 'giornata chiusa, ricostruita con ' : 'giornata in corso, prevista con ') + (parts ? 'passi: ' + esc(parts.steps || '—') + '; palestra: ' + esc((A.gym && A.gym.orig) || '—') : 'il consumo manuale') + (C.closed ? ' · digestione sulle calorie confermate' : ' · digestione calcolata sull\'obiettivo di oggi') : (E.base && !E.base.ok ? esc(E.base.why) : 'Non stimabile');
  rows.push(p2tile('Consumo stimato di oggi', C ? kc(C.v) : '—', cSub + (E.verifiedOn ? ' · ultimo confronto col diario: ' + fmtDay(E.verifiedOn.d) : ''), { rule: 'consumo', t: 'Perché oggi consumi circa ' + (C ? kc(C.v) : '—') }));
  /* il consumo medio della settimana appena finita, ricostruito giorno per giorno con i dati di quei giorni */
  var LW = lastWeekNeed();
  rows.push(p2tile('Consumo medio della settimana scorsa', LW ? kc(LW.v) + '<small class="p2-per">al giorno, dal ' + fmtShort(LW.from) + ' al ' + fmtShort(LW.to) + '</small>' : '—', LW ? 'Media del consumo stimato ' + alD('dal', LW.from) + ' ' + alD('al', LW.to) + ', ricostruito giorno per giorno con passi, sedute e lavoro di quei giorni' + (LW.lo != null ? ' (intervallo ' + fmt(LW.lo, 0) + '–' + fmt(LW.hi, 0) + ' kcal)' : '') + '. ' + (LW.n < 7 ? 'Giorni stimabili: ' + LW.n + ' su 7. ' : '') + (LW.full ? LW.full + (LW.full === 1 ? ' giornata ha' : ' giornate hanno') + ' le calorie complete. ' : 'Nessuna giornata con le calorie complete. ') + 'Nei giorni incompleti, anche le calorie usate per stimare la digestione sono ipotetiche. Il piano usa il consumo di riferimento (' + (B ? kc(B.R) : '—') + ').' : 'Servono i dati della settimana scorsa e un profilo completo.', { rule: 'consumo' }));
  /* 4. deficit / equilibrio / surplus atteso rispetto al piano */
  var bTxt = '—', bSub = '';
  if (B && C && C.closed && C.assumeIntake != null) {
    var real = C.v - C.assumeIntake, rw = Math.abs(real) < 50 ? 'Equilibrio' : real > 0 ? 'Deficit di oggi' : 'Surplus di oggi';
    bTxt = Math.abs(real) < 50 ? rw : '<em>' + rw + '</em>' + kc(Math.abs(real));
    bSub = 'Giornata chiusa: consumo stimato ' + fmt(C.v, 0) + ' − calorie confermate ' + fmt(C.assumeIntake, 0) + ' kcal. È lo stesso bilancio del Giorno e della Settimana in corso. Il mantenimento medio della routine è ' + fmt(B.R, 0) + ' kcal al giorno.';
  } else if (B) {
    var ex = B.expected, word = Math.abs(ex) < 50 ? 'Equilibrio' : ex > 0 ? 'Deficit atteso' : 'Surplus atteso';
    bTxt = Math.abs(ex) < 50 ? word : '<em>' + word + '</em>' + kc(Math.abs(ex));
    bSub = 'Consumo stimato con le calorie del piano ' + fmt(B.expected + B.T, 0) + ' − obiettivo ' + fmt(B.T, 0) + ' kcal. Il bilancio reale del diario usa invece le calorie effettivamente confermate. Il mantenimento medio della routine è ' + fmt(B.R, 0) + ' kcal al giorno.';
  }
  var resid = Rs ? '<div class="p2-res"><span>Residuo dopo quanto hai registrato oggi</span><b>' + (Rs.v >= 0 ? kc(Rs.v) : 'oltre di ' + kc(-Rs.v)) + '</b><small>' + (Rs.intake != null ? fmt(Rs.intake, 0) + ' kcal registrate (' + lb('fstate', Rs.state).toLowerCase() + ')' : 'nessuna caloria registrata oggi') + ' · calcolato sull\'obiettivo alimentare, non sul consumo</small></div>' : '';
  rows.push(p2tile('Rispetto al piano', bTxt, bSub + resid, { rule: 'deficit-sett' }));
  /* 5. stato dei dati e fiducia */
  var q = E.states.qualita, cf = E.confidence || {};
  rows.push(p2tile('Fiducia nella stima del fabbisogno', lb('conf', cf.level), esc(confidenceDetail(E).summary), { rule: 'margine' }));
  /* 6. peso */
  var tr = E.weight && E.weight.trend;
  rows.push(p2tile('Peso, tendenza', tr && !tr.none ? fmt(tr.v, 1) + ' kg' : '—', tr && !tr.none ? 'Tendenza ' + fmt(tr.v, 1) + ' kg · ultima pesata ' + fmt(tr.last.w, 1) + ' kg ' + ilD(tr.last.d) + ' · ' + (tr.method === 'retta' ? 'retta robusta su ' + tr.n + ' pesate ' + alD('dal', tr.from) + (tr.slope != null ? ', ' + sgn(tr.slope * 7, 1) + ' kg a settimana' : '') : tr.method === 'mediana7' ? (tr.n === 1 ? 'una sola pesata negli ultimi 7 giorni' : 'mediana di ' + tr.n + ' pesate degli ultimi 7 giorni') : 'una sola pesata recente') + (tr.datato ? ' · dato vecchio: fiducia bassa' : '') + (v && v.goal && v.goal.phase === 'surplus' ? ' · Prestazioni registrate: ' + esc(E.performance ? E.performance.text : '—') : '') : 'Nessuna pesata nel diario', { t: 'Peso, tendenza', rule: 'tendenza' }));
  /* 7. revisione: esito, cosa cambia, da quando, perché, dati, bloccati, prossima rivalutazione */
  var rv = E.review || {}, rev = E.revision || {}, rx = '', rvis = '';
  var period = rv.data && rv.data.period;
  var dataTxt = period && period.from && period.to ? 'Dati: ' + alD('dal', period.from) + ' ' + alD('al', period.to) + (rv.data.completeness ? ', giornate complete ' + Math.round(rv.data.completeness.frac * 100) + '%' : '') + (rv.data.slope != null ? ', tendenza ' + sgn(rv.data.slope * 7, 1) + ' kg a settimana' : '') + '.' : '';
  if ((rv.n === 5 || (rv.n === 6 && rv.goalReached)) && rev.candidate) {
    var z = rev.candidate.resolved || {};
    rx = '<div class="p2-prop"><b>' + (rev.kind === 'da_applicare' ? 'Aggiornamento applicato' : 'Proposta') + (rev.goalReached ? ' di mantenimento' : '') + ' ' + alD('dal', rev.date) + '</b><p>Calorie ' + kc(z.kcal) + ', macro ' + macroLine(z, rv.locked) + '. Motivo: ' + esc(rev.why) + '. ' + dataTxt + (rv.locked && rv.locked.length ? ' Restano bloccati: ' + rv.locked.join(', ').replace('p', 'proteine').replace('c', 'carboidrati').replace('f', 'grassi') + '.' : '') + '</p></div>';
    rvis = '<div class="p2-act"><span>' + (rev.kind === 'da_applicare' ? 'Applicato' : 'Proposta') + ' dal ' + fmtShort(rev.date) + ': ' + kc(z.kcal) + '</span>'
      + (rev.kind === 'proposta' && !proposalDismissed(E) ? '<div class="row"><button type="button" class="btn fit small" data-rev-apply>Applica dal ' + fmtShort(rev.date) + '</button><button type="button" class="btn ghost fit small" data-rev-skip>Non ora</button></div>' : proposalDismissed(E) ? '<small>Non applicata: resta il piano attuale.</small>' : '') + '</div>';
  } else if (rv.alternatives && rv.alternatives.length) rx = '<ul class="p2-alt">' + rv.alternatives.map(function (a) { return '<li>' + esc(a.msg) + '</li>'; }).join('') + '</ul>';
  /* giornate migrate o importate «da confermare» nel periodo: sono il motivo più comune del diario incompleto, e si sistemano in un tocco */
  var tcN = typeof toConfirm === 'function' ? toConfirm().filter(function (d) { return d >= addDays(todayStr(), -GJM.K.WIN); }).length : 0;
  if (tcN && E.calibration && (E.calibration.status === 'diario_incompleto' || E.kHistory && E.kHistory.method === 'filtro')) {
    rx += '<p>' + tcN + (tcN === 1 ? ' giornata degli ultimi ' : ' giornate degli ultimi ') + GJM.K.WIN + ' giorni ' + (tcN === 1 ? 'ha' : 'hanno') + ' le calorie «da confermare» (dati della versione precedente o importati). Se le hai segnate per intero, confermale: entreranno nel calcolo.</p>';
    rvis += '<div class="p2-note p2-act"><span>' + tcN + (tcN === 1 ? ' giornata' : ' giornate') + ' da confermare</span><button type="button" class="linkbtn small" data-goto-confirm>Conferma le giornate</button></div>';
  }
  var next = rv.next || (rev && rev.next);
  rows.push(p2tile('Revisione del piano', esc(rv.title || '—'), '<p>' + esc(rv.text || '') + (rv.why ? ' Perché: ' + esc(rv.why) + '.' : '') + (rv.n !== 5 && dataTxt ? ' ' + dataTxt : '') + (next ? ' Prossima rivalutazione: ' + fmtDay(next) + '.' : '') + '</p>' + rx, { vis: rvis, rule: 'esiti', cls: 'wide' + (rv.n === 6 || rv.n === 7 ? ' warn' : rv.n === 8 ? ' bad' : '') }));
  /* ordine sullo schermo: due riquadri per riga, macro e revisione a tutta larghezza */
  /* ordine voluto: consumo di oggi, consumo medio della settimana scorsa, obiettivo; poi deficit, macro, fiducia, peso, revisione */
  /* qui solo ciò che non c'è altrove: obiettivo, scostamento dal piano, revisione. Mantenimento e consumo sono in Progressi › Calorie, macro nel riquadro in alto, peso in Progressi › Peso */
  rows = [rows[0], rows[4], rows[7]];
  var view = energyView();
  box.innerHTML = needSummaryWrap(view, view, t, '<div class="p2-tiles">' + rows.join('') + '</div>') + (E.plan.status === 'fuori_ambito_automatico' ? '<p class="p2-warn">' + esc((fr.errors || [])[0] ? fr.errors[0].msg : '') + '</p>' : '');
  var why = $('#nc-why');
  if (why) why.innerHTML = '<p>Il <b>mantenimento medio della settimana</b> è il riferimento giornaliero della routine, uguale mentre scorri i giorni della stessa settimana. Per quella in corso è aggiornato con i dati fino a oggi; per quelle concluse fino alla domenica. Nuovi dati e correzioni possono aggiornarlo.</p><p>Il <b>consumo stimato del giorno</b> segue invece lavoro, palestra, passi e calorie di quel giorno. Il dettaglio indica se le calorie sono complete o se è ancora una previsione.</p><p><b>Mantenimento × 7 giorni</b> significa il riferimento medio moltiplicato per sette; la somma dei consumi giornalieri è distinta e si trova in «Totali della settimana e metodo di calcolo».</p><p>L’obiettivo alimentare è quanto mangiare secondo il piano; non è il consumo stimato. Il residuo si calcola sull’obiettivo.</p><button type="button" class="linkbtn small" data-gorule="consumo">Come si calcola, passo per passo ›</button>';
}
