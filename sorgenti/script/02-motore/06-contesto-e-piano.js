/* ===================== motore: un solo punto che produce tutti i risultati =====================
   engine(D, asOf, opts) usa solo dati con data ≤ asOf (pesate, calorie, sedute, versioni del piano).
   Con opts.knownBy usa anche solo ciò che era già stato inserito a quella data (campo _k = giorno di inserimento). */
function prepare(D, asOf, opts) {
  opts = opts || {};
  /* data di inserimento: _k (giorno), altrimenti created/at (istante); senza nessuna delle due il dato conta come già noto */
  var kb = opts.knownBy ? asOf : null, kOf = function (x) { return x._k || (typeof x.created === 'string' && x.created.slice(0, 10)) || (typeof x.at === 'string' && x.at.slice(0, 10)) || null; };
  var known = function (x) { if (!kb || !x || typeof x !== 'object') return true; var k = kOf(x); return !k || k <= kb; };
  /* profilo a quella data: il primo profilo dello storico sostituito dopo asOf (until = momento della sostituzione) */
  var prof = D.profile || {};
  if (kb) (D.profileHistory || []).slice().sort(function (a, b) { return (a.until || '') < (b.until || '') ? -1 : 1; }).some(function (h) {
    if (h && h.profile && typeof h.until === 'string' && h.until.slice(0, 10) > kb) { prof = h.profile; return true; } return false;
  });
  var ctx = { asOf: asOf, today: asOf, memo: {}, profile: M.clone(prof), days: {}, workouts: [], byDate: {}, wList: [] };
  Object.keys(D.days || {}).forEach(function (d) { if (dValid(d) && d <= asOf && known(D.days[d])) ctx.days[d] = D.days[d]; });
  (D.workouts || []).forEach(function (w) {
    if (!w || !dValid(w.date) || w.date > asOf || !known(w)) return;
    ctx.workouts.push(w); (ctx.byDate[w.date] = ctx.byDate[w.date] || []).push(w);
  });
  Object.keys(ctx.byDate).forEach(function (d) { ctx.byDate[d].sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : 1; }); });
  Object.keys(ctx.days).sort().forEach(function (d) {
    var v = ctx.days[d], w = v && +v.weight;
    if (w > 0 && isFinite(w)) ctx.wList.push({ d: d, w: w, ok: v.wOk, time: v.weightTime, cond: v.weightCond });
  });
  var plan = M.clone(D.plan || {});
  ctx.versions = (plan.versions || []).filter(function (v) { return v && v.from && (!kb || !v.created || v.created.slice(0, 10) <= kb); }).sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : (a.created || '') < (b.created || '') ? -1 : 1; });
  ctx.allVersions = plan.versions || [];
  ctx.events = (D.events || []).filter(function (e) { return e && dValid(e.from) && e.from <= asOf && known(e); });
  ctx.jobs = (D.jobs || []).filter(function (j) { return j && dValid(j.from) && j.from <= asOf && known(j); }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  /* già scritti ma non ancora cominciati: servono solo alle previsioni */
  ctx.jobsNext = (D.jobs || []).filter(function (j) { return j && dValid(j.from) && j.from > asOf && known(j); }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  ctx.supplements = (D.supplements || []).filter(known).map(function (s) { var c = M.clone(s); c.events = (c.events || []).filter(function (e) { return e && dValid(e.date) && e.date <= asOf && known(e); }); return c; });
  /* copertura di Hevy: un periodo inserito dopo asOf lascia il posto ai periodi più vecchi che aveva assorbito */
  ctx.hevy = M.clone(D.hevy || {});
  if (kb && ctx.hevy.ranges) ctx.hevy.ranges = ctx.hevy.ranges.reduce(function (acc, r) {
    if (known(r)) acc.push(r); else (r.prev || []).forEach(function (q) { if (q && q._k && q._k <= kb) acc.push({ from: q.from, to: q.to, complete: true, _k: q._k }); });
    return acc;
  }, []);
  ctx.stepsRanges = (D.stepsRanges || []).filter(known);
  ctx.habitsAt = function (d) { var v = versionAt(ctx.versions, d) || ctx.versions[0]; return (v && v.habits) || ctx.profile.habits || {}; };
  ctx.weightAt = makeWeightAt(ctx);
  ctx.stepsMedian = function (d) {
    var key = 'sm:' + d; if (ctx.memo[key] !== undefined) return ctx.memo[key];
    var a = [];
    for (var i = 1; i <= 28; i++) { var dd = dAdd(d, -i), v = ctx.days[dd]; var fs = v && fieldState(v, 'steps', false); if ((fs === 'completo' || fs === 'da_confermare') && +v.steps > 0) a.push(+v.steps); }
    return (ctx.memo[key] = a.length >= 5 ? median(a) : null);
  };
  /* dispersione dei passi registrati (quartili degli stessi giorni della mediana): intervallo della settimana tipo */
  ctx.stepsSpread = function (d) {
    var key = 'ss:' + d; if (ctx.memo[key] !== undefined) return ctx.memo[key];
    var a = [];
    for (var i = 1; i <= 28; i++) { var dd = dAdd(d, -i), v = ctx.days[dd]; var fs = v && fieldState(v, 'steps', false); if ((fs === 'completo' || fs === 'da_confermare') && +v.steps > 0) a.push(+v.steps); }
    if (a.length < 5) return (ctx.memo[key] = null);
    a.sort(function (x, y) { return x - y; });
    var q = function (p) { var i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
    return (ctx.memo[key] = [q(0.25), q(0.75)]);
  };
  if (!(ctx.profile.weight > 0)) { var v0 = ctx.versions[0]; if (v0 && v0.goal && v0.goal.startWeight > 0) ctx.profile.weight = v0.goal.startWeight; }
  return ctx;
}
M.prepare = prepare;

/* primo giorno utile prima del piano: si torna indietro finché ci sono giornate complete o pesate, al massimo K.BEFORE_MAX
   giorni e senza superare un buco di K.BEFORE_GAP giorni (oltre, le abitudini possono essere altre) */
function loggedBefore(ctx, from) {
  var key = 'lb:' + from; if (ctx.memo[key]) return ctx.memo[key];
  var first = from, empty = 0;
  for (var i = 1; i <= K.BEFORE_MAX && empty < K.BEFORE_GAP; i++) {
    var d = dAdd(from, -i), q = ctx.days[d];
    if (q && (+q.weight > 0 || intakeOf(q, false).usable)) { empty = 0; if (+q.weight > 0) first = d; } else empty++;
  }
  return (ctx.memo[key] = first);
}

/* ---------- configurazione del consumo per una versione ---------- */
function tdeeCfg(ctx, v) {
  var t = (v && v.tdee) || { mode: 'profilo_adattivo' }, mode = t.mode || 'profilo_adattivo', Mv = t.manual && +t.manual.v > 0 ? +t.manual.v : null;
  var W0 = ctx.weightAt(ctx.asOf), useProfile = rmrAt(ctx.profile, W0) != null;
  /* inizio della modalità: prima versione di una catena continua con la stessa modalità e lo stesso valore manuale */
  var anchor = v ? v.from : ctx.asOf;
  for (var i = ctx.versions.length - 1; i >= 0; i--) {
    var x = ctx.versions[i]; if (x.status !== 'attiva' || x.from > (v ? v.from : ctx.asOf)) continue;
    var xt = x.tdee || {}, xm = xt.manual && +xt.manual.v > 0 ? +xt.manual.v : null;
    if ((xt.mode || 'profilo_adattivo') === mode && (mode === 'profilo_adattivo' || xm === Mv)) anchor = x.from; else break;
  }
  /* stima dal profilo in uso dal primo piano: quello che hai registrato prima del piano insegna già quanto consumi */
  if (mode === 'profilo_adattivo' && i < 0) anchor = loggedBefore(ctx, anchor);
  var cfg = { mode: mode, manual: Mv, anchor: anchor, useProfile: useProfile, sd0: K.PRIOR_SD, k0: 1, adaptive: mode !== 'manuale_fisso', dayAdjust: !!t.dayAdjust, origin: t.manual && t.manual.origin };
  if (mode === 'profilo_adattivo' && !useProfile) { cfg.ok = false; cfg.why = 'servono sesso, età, altezza e peso per la stima dal profilo'; }
  else if (mode !== 'profilo_adattivo' && !Mv) { cfg.ok = false; cfg.why = 'manca il valore del consumo manuale'; }
  else cfg.ok = true;
  if (cfg.ok && mode === 'manuale_da_calibrare' && useProfile) {
    var hm = habitMean(ctx, anchor, { useProfile: true });
    cfg.k0 = hm ? (1 - K.TEF) * Mv / hm.A : 1;
  }
  cfg.key = mode + '|' + anchor + '|' + (Mv || '') + '|' + (useProfile ? 1 : 0);
  return cfg;
}
M.tdeeCfg = tdeeCfg;

/* base energetica a una data: consumo di riferimento (mantenimento, abitudini) e consumo senza digestione */
function baseAt(ctx, cfg, d, kh) {
  if (!cfg.ok) return { ok: false, why: cfg.why };
  var hm = habitMean(ctx, d, cfg), W = ctx.weightAt(d);
  if (!hm) return { ok: false, why: 'attività abituale non stimabile' };
  if (cfg.mode === 'manuale_fisso') {
    var perKg = 0;
    if (cfg.useProfile) { var hp = habitMean(ctx, d, { useProfile: true }); if (hp) perKg = hp.perKg * ((1 - K.TEF) * cfg.manual) / hp.A; }
    return { ok: true, R: cfg.manual, Bh: (1 - K.TEF) * cfg.manual, k: 1, kSD: null, perKg: perKg, W: W, provider: 'consumo_manuale', label: 'Consumo manuale (fisso)' };
  }
  var filt = kh && kh.method === 'filtro';
  var k = kh ? kh.k : cfg.k0, kSD = filt ? kh.kSDlast : kh && kh.lastCal && kh.kSDlast ? Math.max(kh.kSDlast, Math.abs(k - calibrate(ctx, kh.lastCal.d, cfg).kPost)) : cfg.sd0;
  /* cambiamento strutturale dopo l'ultima calibrazione: quella calibrazione si trasferisce meno (sezione 17). Il fattore
     resta (niente salti nel piano), ma l'incertezza torna almeno quella iniziale finché non ci sono dati nuovi. */
  var tr = null;
  if (kh && kh.lastCal) structuralChanges(ctx).forEach(function (c) { if (c.d > kh.lastCal.d && c.d <= d) tr = c; });
  /* il filtro allarga già da solo l'incertezza dopo un cambiamento strutturale e quando mancano pesate recenti */
  if (tr && !filt) kSD = Math.max(kSD, cfg.sd0, Math.abs(k - cfg.k0));
  var staleDays = kh && kh.lastCal ? Math.max(0, dDiff(kh.lastCal.d, d) - 7) : 0;
  if (!filt) kSD = Math.sqrt(kSD * kSD + Math.pow(Math.min(0.25, staleDays * 0.005), 2));
  return { ok: true, transfer: tr ? { d: tr.d, label: tr.label, why: 'il fattore personale è stato calcolato prima di «' + tr.label + '» ' + delIt(tr.d) + ': conta meno, con l\'incertezza dell\'inizio, finché non ci sono abbastanza dati nuovi' } : null, R: k * hm.A / (1 - K.TEF), Bh: k * hm.A, k: k, kSD: kSD, kSDf: filt ? kh.kSDf : kSD, kSDrho: filt ? kh.kSDrho : 0, rhoK: filt ? kh.rhoK : null, rhoL: filt ? kh.rhoL : null, corrLk: filt ? kh.corrLk || 0 : 0, calibrated: !!(filt && kh.ready), level: filt ? kh.level : null, state: filt ? kh.state : null, water: filt ? kh.water : null, glyRest: filt ? kh.glyRest || 0 : 0, perKg: cfg.useProfile ? k * hm.perKg : 0, W: W, hm: hm, provider: 'stima_operativa', label: cfg.mode === 'manuale_da_calibrare' ? 'Consumo manuale calibrato sul diario' : 'Consumo stimato' };
}

/* ---------- risoluzione di una versione del piano a una data (validazione condivisa, sezione 14) ---------- */
function resolveVersion(ctx, v, at, base, opts) {
  opts = opts || {};
  var goal = v.goal || {}, kc = v.kcal || { mode: 'manuale' }, mc = v.macros || { mode: 'ibrido' }, td = v.tdee || {};
  var W = ctx.weightAt(at), out = { errors: [], warnings: [], info: [], at: at, versionId: v.id };
  var err = function (code, msg, extra) { var e = { code: code, msg: msg }; if (extra) for (var x in extra) e[x] = extra[x]; out.errors.push(e); };
  var sc = scopeCheck(ctx.profile, W); out.scope = sc;
  var R = base && base.ok ? base.R : null;
  out.provider = kc.provider || (td.mode === 'manuale_fisso' ? 'consumo_manuale' : 'stima_operativa');
  out.R = R; out.W = W;
  var rest = rmrAt(ctx.profile, W); out.rmr = rest;
  /* consumo a riposo, solo per le note: non cambia le calorie. Con il consumo calibrato sulle pesate lo
     scalo con lo stesso fattore personale (fra FLOOR_K_MIN e 1): se il diario registra meno di quanto mangi, o se
     consumi meno della formula, anche il riposo espresso nelle calorie che registri è più basso. */
  var kf = base && base.ok && base.calibrated && base.k > 0 ? clamp(base.k, K.FLOOR_K_MIN, 1) : 1;
  var floor = rest != null ? rest * kf : null; out.floor = floor; out.floorK = kf;
  /* ritmo effettivo di un obiettivo calorico (stessa relazione usata sopra: bilancio × 7 ÷ energia per kg) */
  var paceOf = function (T, mode, days, extra) { var kcal = (1 - K.TEF) * Math.abs(R - T), kgW = kcal * 7 / (K.RHO * rhoScale(dir)); return Object.assign({ pct: kgW / W * 100, kgWeek: kgW, mode: mode, days: days, kcal: kcal }, extra || {}); };
  var phase = goal.phase || 'mantenimento', band = goal.band > 0 ? goal.band : K.BAND, dir = phase === 'cut' ? -1 : phase === 'surplus' ? 1 : 0;
  var T = null;
  if (kc.mode === 'da_consumo_manuale' && td.mode !== 'manuale_fisso') err('modalita_incompatibile', 'le calorie «dal mio consumo manuale» richiedono un consumo manuale fisso');
  if (kc.mode === 'da_stima_adattiva' && td.mode === 'manuale_fisso') err('modalita_incompatibile', 'il consumo è manuale fisso: per derivare le calorie dalla stima adattiva cambia prima la modalità del consumo');
  /* direzione e date: valgono anche per un piano manuale, come informazione */
  var gw = +goal.goalWeight;
  if (dir && gw > 0 && W > 0) {
    /* obiettivo raggiunto quando la tendenza lo tocca (a 0,1 kg, come viene mostrata): fino ad allora il piano tiene il
       deficit o il surplus, così la data di arrivo prevista è quella in cui il piano porta davvero all'obiettivo.
       La fascia (± band) vale dopo, in mantenimento. Un obiettivo già superato di più della fascia: in un piano nuovo è
       un errore di fase, in un piano già in corso (iniziato prima di questa data) vuol dire che l'obiettivo è stato
       superato, e conta come raggiunto */
    var running = v.from < at;
    if ((gw - W) * dir < -band && running) { out.reached = true; out.overshoot = true; out.warnings.push({ code: 'obiettivo_raggiunto', msg: 'la tendenza del peso (' + nf(W, 1) + ' kg) ha superato l\'obiettivo di ' + nf(gw, 1) + ' kg di ' + nf(Math.abs(gw - W), 1) + ' kg: nessun deficit o surplus automatico; valuta il mantenimento' }); }
    else if ((gw - W) * dir < -band) err('fase_direzione', phase === 'cut' ? 'in cut l\'obiettivo (' + nf(gw, 1) + ' kg) è sopra il peso attuale (' + nf(W, 1) + ' kg)' : 'in surplus l\'obiettivo (' + nf(gw, 1) + ' kg) è sotto il peso attuale (' + nf(W, 1) + ' kg)');
    else if ((gw - W) * dir < K.REACH) { out.reached = true; out.warnings.push({ code: 'obiettivo_raggiunto', msg: 'la tendenza del peso (' + nf(W, 1) + ' kg) ha raggiunto l\'obiettivo di ' + nf(gw, 1) + ' kg: nessun deficit o surplus automatico; valuta il mantenimento' }); }
  }
  if (!dir && gw > 0 && W > 0 && Math.abs(W - gw) > band) out.warnings.push({ code: 'fuori_fascia', msg: 'Pesi ' + nf(W, 1) + ' kg, ' + nf(Math.abs(W - gw), 1) + ' kg ' + (W > gw ? 'sopra' : 'sotto') + ' il peso che vuoi mantenere: se vuoi arrivarci, scegli ' + (W > gw ? '«Dimagrimento»' : '«Aumento di peso»') + ' come obiettivo' });
  if (goal.endDate) {
    if (!dValid(goal.endDate)) err('data_non_valida', 'data obiettivo non valida');
    else if (goal.startDate && goal.endDate <= goal.startDate) err('data_non_valida', 'la data obiettivo è prima dell\'inizio');
    /* data passata: in un piano nuovo è un errore; in un piano in corso il piano continua (vedi sotto) */
    else if (goal.paceMode === 'data' && goal.endDate <= at && !(v.from < at)) err('data_non_valida', 'la data obiettivo è già passata');
  }
  if (kc.mode === 'manuale') {
    T = kc.manual && +kc.manual.v;
    if (!(T >= 500 && T <= 10000)) { err('kcal_non_valide', 'calorie del piano mancanti o fuori scala (500–10.000)'); T = null; }
    out.Torigin = (kc.manual && kc.manual.origin === 'professionista') ? 'manuale (indicato da un professionista, dichiarato)' : 'manuale';
    if (T != null && R != null && dir && !out.reached) {
      if (dir < 0 && T >= R) out.warnings.push({ code: 'piano_non_deficit', msg: 'rispetto al consumo di riferimento (' + nf(R) + ' kcal) queste calorie non sono un deficit' });
      if (dir > 0 && T <= R) out.warnings.push({ code: 'piano_non_surplus', msg: 'rispetto al consumo di riferimento (' + nf(R) + ' kcal) queste calorie non sono un surplus' });
    }
  } else if (!out.errors.length) {
    if (!sc.ok) err('fuori_ambito', 'piano automatico non disponibile: ' + sc.why.join(', ') + '. Restano diario, registrazioni e piano manuale o professionale.');
    else if (R == null) err('consumo_non_disponibile', (base && base.why) || 'consumo di riferimento non disponibile');
    else if (!dir || out.reached) { T = R; out.Torigin = !dir ? 'mantenimento: uguale al consumo di riferimento' : 'obiettivo raggiunto: mantenimento'; }
    else {
      var pct, days = null, datePassed = goal.paceMode === 'data' && goal.endDate && goal.endDate <= at;
      if (datePassed) {
        /* piano in corso con la data obiettivo passata e obiettivo non ancora raggiunto: restano le calorie in vigore finché
           sono un deficit o un surplus (altrimenti il ritmo standard), così l'arrivo non rallenta proprio alla fine */
        var now0 = v.resolved && +v.resolved.kcal > 0 ? +v.resolved.kcal : null;
        pct = PACE[phase].standard;
        T = now0 != null && (R - now0) * -dir > 20 ? now0 : R + dir * (pct / 100 * W / 7) * K.RHO * rhoScale(dir) / (1 - K.TEF);
        pct = (1 - K.TEF) * Math.abs(R - T) * 7 / (K.RHO * rhoScale(dir)) / W * 100;
        out.warnings.push({ code: 'data_passata', msg: 'la data obiettivo (' + dIt(goal.endDate) + ') è passata senza arrivare all\'obiettivo: il piano continua con le calorie di adesso; puoi impostare una nuova data' });
      } else if (goal.paceMode === 'data') {
        if (!goal.endDate || !(gw > 0)) err('dati_obiettivo', 'per un piano con data servono peso obiettivo e data');
        else {
          days = dDiff(at, goal.endDate);
          var sim = { w0: W, B0: base.Bh, perKg: base.perKg, rho: K.RHO * rhoScale(dir), ad: base.state && base.state.ad || 0 };
          T = requiredIntake(sim, gw, days);
          pct = Math.abs(gw - W) / (days / 7) / W * 100;
        }
      } else if (goal.paceMode === 'kcal') {
        /* Bilancio energetico richiesto: I = R ± deficit/(1-TEF), coerente con simulate(). */
        var dl = +goal.kcalDelta;
        if (!(dl >= 1 && dl <= 3000)) err('dati_obiettivo', 'per un ritmo in kcal serve ' + (dir < 0 ? 'un deficit' : 'un surplus') + ' fra 1 e 3.000 kcal al giorno');
        else { T = R + dir * dl / (1 - K.TEF); pct = dl * 7 / (K.RHO * rhoScale(dir)) / W * 100; }
      } else {
        pct = (PACE[phase] || {})[goal.paceMode || 'standard'] || PACE[phase].standard;
        T = R + dir * (pct / 100 * W / 7) * K.RHO * rhoScale(dir) / (1 - K.TEF);
      }
      if (T != null) {
        out.pace = { pct: pct, kgWeek: pct / 100 * W, mode: goal.paceMode || 'standard', days: days, kcal: (1 - K.TEF) * Math.abs(R - T) };
        /* nessun limite di ritmo né di consumo a riposo: il conto usa la data, il ritmo o il deficit che hai scelto. Solo
           sotto K.AUTO_MIN l'app da sola si ferma, e la data si sposta */
        if (dir < 0 && T < K.AUTO_MIN) {
          T = K.AUTO_MIN; out.pace = paceOf(T, goal.paceMode || 'standard', days, { limited: 'minimo' });
          out.warnings.push({ code: 'al_minimo', msg: 'servirebbero meno di ' + nf(K.AUTO_MIN) + ' kcal al giorno: le calorie calcolate dall\'app si fermano lì e arrivi più tardi, a circa ' + nf(out.pace.kgWeek, 2) + ' kg a settimana' });
        }
      }
      if (T != null && goal.paceMode !== 'data' && gw > 0 && Math.abs(T - R) > 1) {
        var hd0 = holdDateOf(ctx, v, at, Math.abs(T - R), dir), hg = holdGap({ R: R, W: W, goal: gw, dir: dir, gap0: Math.abs(T - R), left: hd0 ? dDiff(at, hd0) : null });
        out.hold = { date: dAdd(at, hg.left), key: holdKey(goal), left0: hg.left0, was: hg.moved ? hd0 : null };
        if (Math.abs(hg.gap - Math.abs(T - R)) > 0.5) { T = R + dir * hg.gap; out.pace = paceOf(T, goal.paceMode || 'standard', null, out.pace.limited ? { limited: out.pace.limited } : null); }
      }
      if (T != null && dir < 0 && T >= R) { err('non_e_deficit', 'con queste impostazioni il risultato non sarebbe un deficit'); T = null; }
      if (T != null) out.Torigin = 'automatico: consumo di riferimento ' + (dir < 0 ? '−' : '+') + ' ' + nf(Math.abs(R - T)) + ' kcal';
    }
    if (T != null && opts.forceT != null) {
      out.Tfull = Math.round(T / 10) * 10; T = opts.forceT;
      if (dir) out.pace = paceOf(T, goal.paceMode || 'standard', out.pace && out.pace.days, { limited: 'revisione' });
      out.Torigin = 'automatico, revisione graduale: ' + nf(T) + ' kcal verso ' + nf(out.Tfull) + ' (al massimo ' + nf(K.REV_MAX) + ' kcal per revisione)';
    }
    if (T != null) T = Math.round(T / 10) * 10;
  }
  /* giorni a calorie fissate: devono stare nel budget della settimana (sezioni 13, 15, 25.7) */
  var weekly = null;
  if (T != null && v.days) {
    if ((v.days.locked || []).some(function (x) { return x != null && x !== '' && !(+x >= 500 && +x <= 10000) && +x !== 0; })) err('kcal_non_valide', 'calorie di un giorno fissato fuori scala (500–10.000)');
    else { weekly = dayTargets(ctx, v, dWeekStart(at), { kcal: T }); if (weekly.status !== 'ok') err('settimana_conflitto', weekly.msg, { alternatives: weekly.alternatives }); }
  }
  out.T = T;
  out.deficit = T != null && R != null ? (1 - K.TEF) * (R - T) : null;
  /* deficit o surplus più piccolo dell'incertezza del mantenimento: la direzione non è ancora sicura */
  if (T != null && R != null && dir && !out.reached && base && base.ok && base.kSD != null && base.k > 0) {
    var sdR = base.kSD / base.k * R, gapK = Math.abs(T - R);
    if (gapK < 1.5 * sdR) out.warnings.push({ code: 'ritmo_sotto_margine', msg: 'Il ' + (dir < 0 ? 'deficit' : 'surplus') + ' del piano (' + nf(gapK) + ' kcal) è più piccolo dell\'incertezza attuale del mantenimento (±' + nf(sdR) + ' kcal): nelle prime settimane il peso potrebbe ' + (dir < 0 ? 'scendere' : 'salire') + ' meno del previsto o restare fermo. Con pesate e diario completi il calcolo se ne accorge e le revisioni settimanali correggono le calorie.' });
  }
  /* macro */
  var wr = mc.weightRef || { mode: 'tendenza' }, wrv = wr.mode === 'manuale' && +wr.v > 0 ? +wr.v : wr.mode === 'obiettivo' && gw > 0 ? gw : W;
  out.weightRef = { mode: wr.mode || 'tendenza', v: wrv };
  var mm = mc.mode || 'ibrido';
  if (T != null || mm === 'manuale') {
    if (!sc.ok && mm !== 'manuale') err('fuori_ambito', 'macro automatici non disponibili fuori ambito: inserisci i grammi a mano');
    else {
      var sol = macrosForBudget(v, T, wrv);
      out.macros = sol;
      if (sol.status === 'conflitto_vincoli') err('macro_conflitto', sol.conflicts.map(function (c) { return c.msg; }).join('; '), { alternatives: sol.alternatives });
      else if (sol.status === 'non_valido' || sol.status === 'incompleto' || sol.status === 'errore_interno') err('macro_non_validi', sol.why.join('; '));
      else if (sol.diff != null && Math.abs(sol.diff) > K.TOL_KCAL) out.warnings.push({ code: 'scarto_4_4_9', msg: sol.why[0] });
      if (mm !== 'manuale' && weekly && weekly.status === 'ok' && !out.errors.length) {
        var incompatible = Array.from(new Set(weekly.days.map(function (d) { return d.v; }))).filter(function (kcal) {
          return kcal !== T && !dailyMacroTarget(v, { kcal: T, weightRef: out.weightRef }, kcal);
        });
        if (incompatible.length) err('macro_conflitto', 'i macro fissati non sono compatibili con questi obiettivi giornalieri: ' + incompatible.join(', ') + ' kcal');
      }
    }
  }
  var hasScope = out.errors.some(function (e) { return e.code === 'fuori_ambito'; });
  out.status = out.errors.length ? (hasScope ? 'fuori_ambito_automatico' : 'conflitto_vincoli')
    : kc.mode === 'manuale' && mm === 'manuale' ? 'valido_manuale' : kc.mode !== 'manuale' && mm === 'automatico' ? 'valido_automatico' : 'valido_ibrido';
  return out;
}
M.resolveVersion = resolveVersion;

function macrosForBudget(v, kcal, weight) {
  var mc = v.macros || {};
  return solveMacros({ E: kcal, mode: mc.mode || 'ibrido', fields: { p: mc.p, c: mc.c, f: mc.f }, policy: policyOf(mc), pref: mc.pref || 'bilanciata', W: weight, prefG: mc.prefG, phase: (v.goal || {}).phase || 'mantenimento' });
}
function dailyMacroTarget(v, frozen, kcal) {
  if (!frozen) return null;
  if (!v.macros || v.macros.mode === 'manuale' || kcal == null || kcal === frozen.kcal) return { p: frozen.p, c: frozen.c, f: frozen.f };
  var sol = macrosForBudget(v, kcal, frozen.weightRef && frozen.weightRef.v);
  return sol.status === 'valido_automatico' || sol.status === 'valido_ibrido' ? sol.shown : null;
}
M.dailyMacroTarget = dailyMacroTarget;

/* valori del piano congelati al momento dell'attivazione: i giorni passati restano valutati col piano di allora */
function frozenOf(v) {
  var z = v && v.resolved;
  if (!z || !(z.kcal > 0)) return null;
  return z;
}
function freeze(res) {
  /* valori congelati della versione con unità, origine e versione del metodo che li ha calcolati (sezione 5) */
  var z = { kcal: res.T, R: res.R, provider: res.provider, p: res.macros && res.macros.shown.p, c: res.macros && res.macros.shown.c, f: res.macros && res.macros.shown.f, weightRef: res.weightRef, at: res.at, status: res.status,
    origin: res.Torigin || null, units: { kcal: 'kcal/giorno', R: 'kcal/giorno', p: 'g/giorno', c: 'g/giorno', f: 'g/giorno' }, method: 'motore ' + M.V };
  /* la data che il piano tiene: la revisione successiva riparte da qui */
  if (res.hold) z.hold = { date: res.hold.date, key: res.hold.key };
  return z;
}
M.freeze = freeze;

/* obiettivo di un giorno: modalità «uguale» o «allenamento/riposo», una sola autorità per la somma settimanale.
   I giorni non bloccati possono spostarsi al massimo di K.DAY_SHIFT dal loro obiettivo normale (registro: giorni_margine). */
function dayTargets(ctx, v, ws, z) {
  var T = z.kcal, dm = (v && v.days) || { mode: 'uguale' }, hb = v && v.habits || ctx.habitsAt(ws), td = hb.trainDays || [];
  var days = [];
  for (var i = 0; i < 7; i++) {
    var d = dAdd(ws, i), lockV = dm.locked && dm.locked[i] > 0 ? +dm.locked[i] : null, w = T;
    if (dm.mode === 'allenamento_riposo' && td.length && td.length < 7 && dm.delta > 0) w = td.indexOf(i) >= 0 ? T + dm.delta : T - dm.delta * td.length / (7 - td.length);
    days.push({ d: d, locked: lockV, w: w, lo: w * (1 - K.DAY_SHIFT), hi: w * (1 + K.DAY_SHIFT) });
  }
  var wb = weekBudget(7 * T, days, null);
  if (wb.status !== 'ok') {
    var alt = [];
    if (wb.lockRange) alt.push({ tipo: 'giorni', msg: 'con questo budget i giorni bloccati possono sommare fra ' + nf(Math.max(0, wb.lockRange[0])) + ' e ' + nf(wb.lockRange[1]) + ' kcal: abbassa o sblocca qualche giorno' });
    alt.push({ tipo: 'budget', msg: 'oppure cambia le calorie del piano' });
    wb.alternatives = alt;
    wb.text = 'Settimana in conflitto: ' + wb.msg + '. I giorni bloccati restano come li hai scritti, gli altri tengono il loro obiettivo normale: la settimana arriva a ' + nf(wb.sum) + ' kcal invece di ' + nf(7 * T) + ' (' + (wb.gap > 0 ? '+' : '') + Math.round(wb.gap) + ').';
  }
  return wb;
}
M.dayTargets = dayTargets;

/* ---------- giorno: introito, obiettivo, consumo ricostruito o previsto ---------- */
function dayInfo(ctx, cfg0, d, kAt, targetOf, cfgAt) {
  var day = ctx.days[d] || {}, kind = d < ctx.asOf ? 'trascorso' : d === ctx.asOf ? 'oggi' : 'futuro';
  /* sezione 20: un giorno passato usa il consumo della versione del piano attiva quel giorno, così cambiare oggi il
     consumo (per esempio un nuovo valore manuale) non riscrive il bilancio dei giorni passati */
  var cfg = cfgAt ? cfgAt(d) : cfg0, kOf = cfg === cfg0 ? kAt : function (x) { return cfg.adaptive ? kHistory(ctx, x, cfg).k : 1; };
  var it = intakeOf(day, kind === 'oggi'), tg = targetOf(d);
  var A = cfg.useProfile ? dayActivity(ctx, d, { mode: kind === 'trascorso' || (kind === 'oggi' && it.usable) ? 'osservato' : 'previsto' }) : null;
  var k = kOf(d), B;
  var hmD = cfg.dayAdjust && A && A.ok ? habitMean(ctx, d, { useProfile: true }) : null;
  if (cfg.mode === 'manuale_fisso') B = (1 - K.TEF) * cfg.manual + (hmD ? A.A - hmD.A : 0);
  else B = A && A.ok ? k * A.A : cfg.manual ? k * (1 - K.TEF) * cfg.manual : null;
  var Iused = it.usable && kind !== 'futuro' ? it.kcal : tg;
  if (kind === 'trascorso' && !it.usable && B != null) Iused = Math.max(it.kcal || 0, B / (1 - K.TEF));
  var C = B != null && Iused != null ? B + K.TEF * Iused : null;
  var o = { d: d, kind: kind, intake: it.kcal, state: it.state, usable: it.usable, target: tg, C: C, B: B, A: A,
    Corig: kind === 'trascorso' ? (it.usable ? 'ricostruito con i dati del giorno' : 'ricostruito, calorie del giorno incomplete') : kind === 'oggi' ? (it.usable ? 'ricostruito con i dati confermati di oggi' : 'previsto: giornata in corso') : 'previsto da abitudini e calendario' };
  var hd = d < ctx.asOf ? d : ctx.asOf;
  var hist = cfg.adaptive ? (ctx.memo['kh:' + ctx.asOf + ':' + cfg.key] || kHistory(ctx, hd, cfg)) : null, accepted = null;
  if (hist) hist.list.forEach(function (x) { if (x.d <= hd && x.evidence && x.kSD != null) accepted = x; });
  var sk = cfg.adaptive ? (accepted ? accepted.kSD : cfg.sd0) : 0;
  var fr = hist && hist.method === 'filtro' ? kalmanRun(ctx, cfg).days[hd] : null;
  if (fr && accepted) sk = Math.sqrt(fr.kSD * fr.kSD + Math.pow(hist.kSDrho || 0, 2) + Math.pow(hist.kSDpend || 0, 2));
  else if (accepted) { var age = Math.max(0, dDiff(accepted.d, hd) - 7); sk = Math.sqrt(sk * sk + Math.pow(Math.min(0.25, age * 0.005), 2)); structuralChanges(ctx).forEach(function (x) { if (x.d > accepted.d && x.d <= hd) sk = Math.max(sk, cfg.sd0); }); }
  var activitySD = A && A.ok ? Math.abs(k) * (A.hi - A.lo) / 4 : 0;
  var daySD = B != null ? Math.sqrt(Math.pow(sk / Math.max(0.01, Math.abs(k)) * B, 2) + activitySD * activitySD) : null;
  o.lo = C != null && daySD != null ? Math.max(0, C - 2 * daySD) : null; o.hi = C != null && daySD != null ? C + 2 * daySD : null;
  if (it.usable && tg != null) {
    o.vsTarget = it.kcal - tg;
    o.labels = [];
    if (it.kcal > tg + 50) o.labels.push('sopra l\'obiettivo');
    if (C != null && it.kcal > C) o.labels.push('sopra il consumo stimato');
  } else if (it.state === 'parziale' || it.state === 'da_confermare') o.labels = ['diario parziale o da confermare'];
  return o;
}

/* descrizione del filtro per l'interfaccia: periodo usato, pesate, completezza del diario, stato e motivo */
function filterSummary(ctx, kh, asOf, base) {
  var fl = kh.last, res = { asOf: asOf, method: 'filtro_bilancio_v1', status: !fl ? 'dati_insufficienti' : fl.status, reasons: [fl ? fl.why : 'Il calcolo parte dalla prima pesata.'], kPost: kh.k, kSD: kh.kSDlast };
  if (kh.diaryPaused) {
    res.status = 'diario_incompleto';
    res.reasons = [calibrationDiaryNote(kh.ready)];
  }
  /* componenti dell'incertezza in kcal/giorno di mantenimento: dati (pesate e calorie) ed energia per kg */
  if (kh.ready && base && base.ok && base.k > 0) res.uncertainty = { statistical: kh.kSDf / base.k * base.R, density: kh.kSDrho / base.k * base.R };
  if (!kh.start) return res;
  var used = kh.list.filter(function (x) { return x.d <= asOf; }), lastW = used.length ? used[used.length - 1].d : kh.start;
  res.window = { from: kh.start, to: lastW, nW: used.length, nDays: dDiff(kh.start, lastW) };
  var days = dRange(kh.start, dAdd(asOf, -1)), g = [{ n: 0, c: 0 }, { n: 0, c: 0 }], gap = 0, maxGap = 0, nC = 0;
  days.forEach(function (d) { var it = intakeOf(ctx.days[d], false), x = g[dWd(d) >= 5 ? 1 : 0]; x.n++; if (it.usable) { x.c++; nC++; gap = 0; } else { gap++; maxGap = Math.max(maxGap, gap); } });
  if (days.length) res.completeness = { frac: nC / days.length, weekday: g[0].n ? g[0].c / g[0].n : 1, weekend: g[1].n ? g[1].c / g[1].n : 1, maxGap: maxGap, nComplete: nC, nDays: days.length };
  var tr = trendAt(ctx, asOf); res.slope = tr && !tr.none ? tr.slope : null;
  /* le ultime due settimane: una pausa recente del diario pesa più di una lontana */
  var rc = dRange(dAdd(asOf, -14), dAdd(asOf, -1)).filter(function (d) { return d >= kh.start; }), rn = 0, lastC = null;
  rc.forEach(function (d) { if (intakeOf(ctx.days[d], false).usable) rn++; });
  dRange(kh.start, dAdd(asOf, -1)).forEach(function (d) { if (intakeOf(ctx.days[d], false).usable) lastC = d; });
  res.recent = { nDays: rc.length, nComplete: rn, lastComplete: lastC };
  return res;
}
M.filterSummary = filterSummary;

