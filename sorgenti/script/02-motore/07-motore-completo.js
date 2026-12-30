/* ---------- motore completo ---------- */
function engine(D, asOf, opts) {
  opts = opts || {};
  if (!dValid(asOf)) throw new Error('data non valida: ' + asOf);
  var ctx = prepare(D, asOf, opts), out = { asOf: asOf, V: M.V, knownBy: !!opts.knownBy };
  var v = versionAt(ctx.versions, asOf);
  out.version = v ? { id: v.id, from: v.from, origin: v.origin, path: v.path } : null;
  if (!v) { out.status = 'nessun_piano'; out.messages = ['Nessun piano attivo a questa data.']; return out; }
  var cfg = tdeeCfg(ctx, v);
  var kh = cfg.ok && cfg.adaptive ? kHistory(ctx, asOf, cfg) : { k: cfg.k0, list: [], next: null };
  /* incertezza dell'ultimo aggiornamento applicato */
  /* incertezza del consumo operativo: quella dell'ultima calibrazione utilizzabile (aggiornata o confermata), altrimenti quella iniziale */
  if (kh.method !== 'filtro' && kh.list.length) { var la = null; kh.list.forEach(function (x) { if (x.status === 'calibrato' && x.evidence !== false) la = x; }); if (la) { kh.kSDlast = calibrate(ctx, la.d, cfg).kSD; kh.lastCal = la; } }
  var base = baseAt(ctx, cfg, asOf, cfg.adaptive ? kh : null);
  var cal = cfg.ok && cfg.adaptive ? calibrate(ctx, asOf, cfg) : null;
  /* v2.3: lo stato di qualità viene dal filtro; il bilancio a finestra (cal) resta visibile come controllo incrociato */
  var qcal = cal;
  if (cal && kh.method === 'filtro') {
    /* l'interfaccia riceve solo la descrizione del filtro: il calcolo a finestra resta interno (legacyCalibration) */
    qcal = filterSummary(ctx, kh, asOf, base);
    cal = qcal;
  }
  var cmp = null;
  if (cfg.mode === 'manuale_fisso' && v.tdee && v.tdee.compare && cfg.useProfile) { var pc = tdeeCfg(ctx, { from: v.from, tdee: { mode: 'profilo_adattivo' } }); pc.anchor = v.from; pc.key += '|cmp'; cmp = calibrate(ctx, asOf, pc); }
  out.cfg = { mode: cfg.mode, manual: cfg.manual, anchor: cfg.anchor, ok: cfg.ok, why: cfg.why, k0: cfg.k0, useProfile: cfg.useProfile, origin: cfg.origin };
  Object.defineProperty(out, 'legacyCalibration', { enumerable: false, value: cfg.ok && cfg.adaptive ? function () { return calibrate(ctx, asOf, cfg); } : null });
  out.calibration = cal; out.filterQuality = qcal; out.compare = cmp; out.kHistory = kh;
  /* stima iniziale dal profilo, sempre distinguibile */
  var hmP = cfg.useProfile ? habitMean(ctx, asOf, { useProfile: true }) : null;
  out.rmr = { v: rmrAt(ctx.profile, ctx.weightAt(asOf)), W: ctx.weightAt(asOf), measured: !!(ctx.profile.rmrMeasured && ctx.profile.rmrMeasured.v > 0) };
  out.initial = hmP ? { R: hmP.A / (1 - K.TEF), lo: hmP.lo / (1 - K.TEF), hi: hmP.hi / (1 - K.TEF), parts: avgParts(hmP.days) } : null;
  out.base = base;
  /* consumo manuale fisso: il valore resta quello che hai scelto, ma lo confronto con quello che dicono pesate e diario
     (stesso filtro, partendo dal tuo valore). Se lo smentiscono oltre l'incertezza lo dico, e la fascia delle previsioni
     include anche quello che dicono i dati */
  if (cfg.mode === 'manuale_fisso' && cfg.ok && cfg.manual > 0) {
    var cc = tdeeCfg(ctx, { from: cfg.anchor, tdee: { mode: 'manuale_da_calibrare', manual: { v: cfg.manual } } }); cc.anchor = cfg.anchor; cc.key += '|controllo';
    var khc = cc.ok ? kHistory(ctx, asOf, cc) : null, bc = khc && khc.ready ? baseAt(ctx, cc, asOf, khc) : null;
    if (bc && bc.ok && bc.k > 0) { var sdc = khc.kSDlast / bc.k * bc.R; out.tdeeCheck = { R: bc.R, sd: sdc, delta: bc.R - cfg.manual, off: Math.abs(bc.R - cfg.manual) > Math.max(150, 2 * sdc) }; }
  }
  /* piano attivo: valori congelati; se mancano (piano migrato), risolti alla data di inizio e dichiarati ricostruiti */
  var res = resolveVersion(ctx, v, asOf, base), z = frozenOf(v), reconstructed = false;
  if (!z) { var bf = baseAt(ctx, cfg, v.from > asOf ? asOf : v.from, cfg.adaptive ? kHistory(ctx, v.from, cfg) : null); var r0 = resolveVersion(ctx, v, v.from, bf); if (r0.T != null) { z = freeze(r0); reconstructed = true; } }
  out.plan = { version: v, active: z, reconstructed: reconstructed, fresh: res, status: z ? (res.status === 'conflitto_vincoli' && v.kcal && v.kcal.mode === 'manuale' ? res.status : (z.status || res.status)) : res.status };
  if (z && v.kcal && v.kcal.mode === 'manuale') z.kcal = +v.kcal.manual.v;
  /* obiettivi per giorno con le versioni di ciascun giorno */
  var tCache = {};
  var targetOf = function (d) {
    var vd = versionAt(ctx.versions, d) || (d > asOf ? v : null); if (!vd) return null;
    var zd = vd === v ? z : frozenOf(vd); if (!zd) { var b2 = baseAt(ctx, cfg, vd.from <= asOf ? vd.from : asOf, null), rr = resolveVersion(ctx, vd, vd.from <= asOf ? vd.from : asOf, b2); zd = rr.T != null ? freeze(rr) : null; }
    if (!zd) return null;
    var ws = dWeekStart(d), key = vd.id + ':' + ws;
    if (!tCache[key]) tCache[key] = dayTargets(ctx, vd, ws, zd);
    var wb = tCache[key];
    return wb.days[dWd(d)].v != null ? wb.days[dWd(d)].v : zd.kcal;
  };
  /* fattore di un giorno: per i giorni passati la stima a posteriori (tutti i dati di oggi), per oggi e il futuro quella attuale */
  var kAt = function (d) {
    if (!cfg.adaptive) return 1;
    if (kh.method === 'filtro') return d < asOf && kh.smooth ? kh.smooth(d) : kh.k;
    var k = cfg.k0; kh.list.forEach(function (x) { if (x.d <= d) k = x.kAfter; }); return k;
  };
  var cfgMemo = {}, cfgAt = function (d) {
    if (d >= asOf) return cfg;
    var vd = versionAt(ctx.versions, d); if (!vd || vd === v) return cfg;
    if (cfgMemo[vd.id] === undefined) { var c = tdeeCfg(ctx, vd); cfgMemo[vd.id] = c.ok && c.key !== cfg.key ? c : cfg; }
    return cfgMemo[vd.id];
  };
  /* settimana corrente */
  var ws = dWeekStart(asOf), week = [];
  for (var i = 0; i < 7; i++) week.push(dayInfo(ctx, cfg, dAdd(ws, i), kAt, targetOf, cfgAt));
  var sum = function (f) { var s = 0, n = 0; week.forEach(function (x) { var y = f(x); if (y != null) { s += y; n++; } }); return { s: s, n: n }; };
  var rec = week.filter(function (x) { return x.kind === 'trascorso' && x.usable && x.C != null; });
  var tWeek = sum(function (x) { return x.target; }), logged = sum(function (x) { return x.kind !== 'futuro' && x.intake != null ? x.intake : null; }), cWeek = sum(function (x) { return x.C; });
  out.week = {
    from: ws, to: dAdd(ws, 6), days: week,
    target: tWeek.n === 7 ? tWeek.s : null, logged: logged.s, residual: tWeek.n === 7 ? tWeek.s - logged.s : null,
    consumption: cWeek.n === 7 ? cWeek.s : null, consumptionLo: week.every(function (x) { return x.lo != null; }) ? week.reduce(function (s, x) { return s + x.lo; }, 0) : null, consumptionHi: week.every(function (x) { return x.hi != null; }) ? week.reduce(function (s, x) { return s + x.hi; }, 0) : null, mean7: cWeek.n === 7 ? cWeek.s / 7 : null, maintenanceMean: base.ok ? base.R : null, maintenanceTotal: base.ok ? 7 * base.R : null,
    meanReconstructed: rec.length ? avg(rec.map(function (x) { return x.C; })) : null, nReconstructed: rec.length,
    budget: z ? (function () { var b = dayTargets(ctx, v, ws, z); return { status: b.status, msg: b.msg || null, text: b.text || null, alternatives: b.alternatives || null, sum: b.sum, gap: b.gap != null ? b.gap : 0, total: 7 * z.kcal, days: b.days.map(function (x) { return { d: x.d, v: x.v, locked: x.locked }; }) }; })() : null,
    counts: { completi: week.filter(function (x) { return x.kind === 'trascorso' && x.usable; }).length, parziali: week.filter(function (x) { return x.kind === 'trascorso' && !x.usable && x.intake != null; }).length, vuoti: week.filter(function (x) { return x.kind === 'trascorso' && x.intake == null; }).length, futuri: week.filter(function (x) { return x.kind === 'futuro'; }).length }
  };
  /* Bilancio settimanale: target allo stesso introito del piano; accumulo solo su diari completi.
     Oggi confermato è incluso, ma il suo consumo resta una previsione di giornata intera.
     La somma è algebrica: i surplus riducono il deficit, senza tagliarli a zero. */
  var energyDays = week.filter(function (x) { return x.kind !== 'futuro' && x.usable && x.intake != null && x.B != null; });
  var targetKnown = week.every(function (x) { return x.B != null && x.target != null; });
  var closedToday = energyDays.some(function (x) { return x.kind === 'oggi'; });
  out.week.energyBalance = {
    target: targetKnown ? week.reduce(function (s, x) { return s + x.B - (1 - K.TEF) * x.target; }, 0) : null,
    accumulated: energyDays.length ? energyDays.reduce(function (s, x) { return s + x.B - (1 - K.TEF) * x.intake; }, 0) : null,
    n: energyDays.length, includesToday: closedToday,
    dates: energyDays.map(function (x) { return x.d; })
  };
  /* oggi */
  var tdy = week[dWd(asOf)];
  var trLine = trendAt(ctx, asOf), tr = refWeight(ctx, asOf), wi = weighIns(ctx, asOf), todayMacros = dailyMacroTarget(v, z, tdy.target) || {};
  /* peso di domani mattina: grasso vero, acqua e cibo di passaggio, giorno in cui la bilancia torna affidabile */
  var tm = scaleTomorrow(ctx, function (d) { return dayInfo(ctx, cfg, d, kAt, targetOf, cfgAt); }, z ? { kcal: tdy.target != null ? tdy.target : z.kcal, p: todayMacros.p, c: todayMacros.c, f: todayMacros.f } : null);
  out.weight = { trend: stripRef(tr), trendLine: trLine, tomorrow: tm, flagged: wi.flagged, confirmed: wi.conf, other: wi.other, n: wi.all.length };
  var kSD = base.ok ? base.kSD : null;
  var daySD = kSD && tdy.B != null ? Math.sqrt(Math.pow(kSD / (base.k || 1) * tdy.B, 2) + Math.pow(tdy.A && tdy.A.ok ? kAt(asOf) * (tdy.A.hi - tdy.A.lo) / 4 : 0, 2)) : null;
  out.today = {
    target: z ? { v: tdy.target != null ? tdy.target : z.kcal, origin: res.Torigin || (v.kcal && v.kcal.mode === 'manuale' ? 'manuale' : 'automatico'), mode: v.kcal && v.kcal.mode, update: v.kcal && v.kcal.update, from: v.from } : null,
    macros: z ? { p: todayMacros.p, c: todayMacros.c, f: todayMacros.f, locked: lockedOf(v), pref: v.macros && v.macros.pref, policy: v.macros && policyOf(v.macros).nome, mode: v.macros && v.macros.mode, weightRef: z.weightRef } : null,
    consumption: tdy.C != null ? { v: tdy.C, lo: daySD != null ? Math.max(0, tdy.C - 2 * daySD) : (tdy.A && tdy.A.ok ? kAt(asOf) * tdy.A.lo + K.TEF * (tdy.target || 0) : null), hi: daySD != null ? tdy.C + 2 * daySD : (tdy.A && tdy.A.ok ? kAt(asOf) * tdy.A.hi + K.TEF * (tdy.target || 0) : null), A: tdy.A, k: kAt(asOf), assumeIntake: tdy.usable ? tdy.intake : tdy.target, closed: tdy.usable } : null,
    balance: z && base.ok ? { R: base.R, provider: base.provider, label: base.label, T: tdy.target != null ? tdy.target : z.kcal, expected: tdy.B != null ? tdy.B - (1 - K.TEF) * (tdy.target != null ? tdy.target : z.kcal) : null } : null,
    residual: tdy.target != null ? { v: tdy.target - (tdy.intake || 0), intake: tdy.intake, state: tdy.state } : null
  };
  /* stati e messaggi (sezione 21) */
  var origine = cfg.mode === 'manuale_fisso' ? 'consumo_manuale' : kh.lastCal ? 'calibrato_sul_diario' : cfg.mode === 'manuale_da_calibrare' ? 'consumo_manuale' : 'iniziale_da_profilo';
  out.verifiedOn = kh.lastCal ? { d: kh.lastCal.d, applied: kh.list.some(function (x) { return x.applied; }) } : null;
  var qual = qcal ? qcal.status : 'non_applicabile';
  out.states = { controllo: out.plan.status === 'conflitto_vincoli' || out.plan.status === 'fuori_ambito_automatico' ? out.plan.status : (z && z.status) || out.plan.status, origine: origine, qualita: qual, transizione: qcal && qcal.status === 'in_transizione', piano: res.status };
  out.confidence = confidenceOf(qcal, base, tr, origine, cfg, out.verifiedOn);
  /* revisione del piano (6.3): candidata, conflitto o nessuna */
  out.revision = planRevision(ctx, v, z, res, asOf, kh, base);
  out.review = reviewOutcome(out, ctx, v, res, qcal, trLine);
  /* una pesata isolata non deve far partire subito una revisione: la rinvio alla rivalutazione successiva */
  if (out.review.n === 3 && out.revision && (out.revision.kind === 'proposta' || out.revision.kind === 'da_applicare')) out.revision = { kind: 'rinviata', next: dAdd(asOf, 1), why: 'revisione rinviata: l\'ultima pesata si discosta dalla tendenza, aspetto altre pesate confrontabili', deferred: out.revision.kind };
  out.alerts = alertsOf(out, ctx, asOf);
  out.performance = performanceOf(ctx, asOf);
  /* previsioni */
  out.trajectory = energyTrajectory(ctx, asOf, function(d){return dayInfo(ctx,cfg,d,kAt,targetOf,cfgAt);}, base);
  out.forecast = forecastOf(ctx, v, z, base, tr, asOf, out);
  /* accesso ai singoli giorni (passati: consumo ricostruito; futuri: previsto) con lo stesso motore; non enumerabile,
     così non finisce nei salvataggi */
  var dMemo = {};
  Object.defineProperty(out, 'dayOf', { enumerable: false, value: function (d) { if (!dValid(d)) return null; return dMemo[d] || (dMemo[d] = dayInfo(ctx, cfg, d, kAt, targetOf, cfgAt)); } });
  var impactCache;
  Object.defineProperty(out, 'planImpact', { enumerable: false, get: function () { if (!impactCache) impactCache = planImpact(ctx, out, v, z, base, asOf); return impactCache; } });
  Object.defineProperty(out, 'ctx', { enumerable: false, value: ctx });
  Object.defineProperty(out, 'kAt', { enumerable: false, value: kAt });
  out.snapshot = {
    d: asOf, V: M.V, planId: v.id, planFrom: v.from, k: base.ok ? base.k : null, R: base.ok ? base.R : null, T: z ? z.kcal : null,
    trajectory: out.trajectory&&!out.trajectory.none ? {version:TRAJECTORY.version,start:out.trajectory.start,v:out.trajectory.v,se:out.trajectory.se,temporary:out.trajectory.temporary,missing:out.trajectory.missing,observations:out.trajectory.observations,sim:out.forecast&&out.forecast.sim||null} : null,
    trend: tr.none ? null : { v: tr.v, slope: tr.slope, n: tr.n, last: tr.last, method: tr.method }, tomorrow: tm.none ? null : { lo: tm.lo, c: tm.c, hi: tm.hi },
    arrival: out.forecast && out.forecast.plan ? { central: out.forecast.plan.central, from: out.forecast.plan.from, to: out.forecast.plan.to } : null,
    filter: kh.method === 'filtro' ? { k: kh.k, kSD: kh.kSDlast, start: kh.start, status: qcal && qcal.status } : null,
    cal: cal ? { status: cal.status, method: cal.method, kRaw: cal.kRaw, kPost: cal.kPost, dataWeight: cal.wData, window: cal.window, meanConsumption: cal.C, maintenance: cal.maintenance } : null,
    inputs: { days: Object.keys(ctx.days).length, weighIns: wi.all.length, workouts: ctx.workouts.length }
  };
  /* sezioni 13 e 20: consumo di oggi stimato a inizio giornata (abitudini e calendario, non i passi parziali né i pasti
     già scritti) e obiettivo attivo oggi; la ricostruzione con i dati completi del giorno resta separata */
  var t0 = out.dayOf(asOf);
  if (t0 && t0.C != null) {
    var kk = t0.B != null && t0.A && t0.A.ok && t0.A.A > 0 ? t0.B / t0.A.A : null, te = K.TEF * (t0.target || 0);
    out.snapshot.day = { C: t0.C, target: t0.target, lo: t0.lo, hi: t0.hi, method: cfg.mode };
  } else out.snapshot.day = { C: null, target: t0 ? t0.target : null, why: cfg.ok ? 'consumo non stimabile oggi' : cfg.why };
  return out;
}
M.engine = engine; M.dayInfo = dayInfo;

function stripRef(t) { if (!t || !t.ref) return t; var o = Object.assign({}, t); delete o.run; delete o.cfg; return o; }
function avgParts(days) {
  var o = { rmr: 0, base: 0, steps: 0, gym: 0, job: 0, other: 0 };
  days.forEach(function (a) { for (var k in o) o[k] += a.parts[k] || 0; });
  for (var k in o) o[k] /= days.length;
  return o;
}
function lockedOf(v) { var m = (v && v.macros) || {}, o = []; if (m.mode === 'manuale') return ['p', 'c', 'f']; MK.forEach(function (k) { if (m.mode === 'ibrido' && m[k] && m[k].locked) o.push(k); }); return o; }

function confidenceOf(cal, base, tr, origine, cfg, vo) {
  if (!cfg.ok) return { level: 'non_disponibile', why: cfg.why };
  if (cfg.mode === 'manuale_fisso') return { level: 'dichiarato', why: 'consumo inserito da te e tenuto fisso: l\'app non lo verifica' };
  var why = [], sdk = base && base.ok ? base.kSD : cfg.sd0;
  var factorRelativeSD = sdk != null ? sdk / Math.max(0.01, Math.abs(base && base.k || 1)) : null;
  /* con il filtro calibrato l'errore sistematico delle attività (MET, costo del lavoro e dei passi) è già nel fattore:
     contarlo di nuovo gonfierebbe l'incertezza. Resta solo prima della calibrazione. */
  var activitySD = base && base.ok && base.hm && !base.calibrated ? Math.abs(base.k) * (base.hm.hi - base.hm.lo) / 4 / (1 - K.TEF) : 0;
  var activityRelativeSD = base && base.R > 0 ? activitySD / base.R : 0;
  var relativeSD = factorRelativeSD != null ? Math.sqrt(factorRelativeSD * factorRelativeSD + activityRelativeSD * activityRelativeSD) : null;
  var level = relativeSD != null && relativeSD <= 0.05 ? 'più alta' : relativeSD != null && relativeSD <= 0.08 ? 'media' : 'bassa';
  if (origine === 'calibrato_sul_diario') why.push((vo && vo.applied ? 'consumo aggiornato con diario e pesate' : 'stima confrontata con diario e pesate') + ' (ultimo controllo utilizzabile: ' + dIt(vo.d) + ')');
  else why.push(cfg.mode === 'manuale_da_calibrare' ? 'consumo manuale non ancora confrontato con il diario' : 'stima iniziale dal profilo: per molte persone l\'errore della sola formula del riposo supera il 10%');
  if (cal && cal.status !== 'calibrato') { why.push('oggi: ' + (cal.reasons[0] || cal.status)); if (level === 'più alta') level = 'media'; }
  if (base && base.transfer) why.push(base.transfer.why);
  if (tr && tr.datato) { level = 'bassa'; why.push('ultima pesata di ' + tr.age + ' giorni fa'); }
  /* la stima è verificata solo dove il diario c'è: con poche calorie complete il filtro lavora su valori stimati */
  var cp = cal && cal.completeness, rc = cal && cal.recent;
  if (cp && cp.nDays >= 7 && origine === 'calibrato_sul_diario') {
    var noRecent = rc && rc.nDays >= 10 && rc.nComplete === 0, fewRecent = rc && rc.nDays >= 10 && rc.nComplete / rc.nDays < 0.5;
    if (cp.frac < 0.5 || noRecent) {
      level = 'bassa'; why[0] = 'stima confrontata con le pesate, ma con poche calorie registrate';
      why.push(noRecent ? 'nessuna giornata con calorie complete nelle ultime due settimane' + (rc.lastComplete ? ' (l\'ultima è del ' + dIt(rc.lastComplete) + ')' : '') : 'calorie complete in ' + cp.nComplete + ' giornate su ' + cp.nDays);
    } else if (cp.frac < 0.8 || fewRecent) {
      if (level === 'più alta') level = 'media';
      why.push(fewRecent ? 'calorie complete in ' + rc.nComplete + ' delle ultime ' + rc.nDays + ' giornate' : 'calorie complete in ' + cp.nComplete + ' giornate su ' + cp.nDays);
    }
  }
  return { level: level, kSD: sdk, factorRelativeSD: factorRelativeSD, activityRelativeSD: activityRelativeSD, relativeSD: relativeSD, maintenanceSD: base && base.ok && relativeSD != null ? base.R * relativeSD : null, why: why.join('; ') };
}

function revMin(R, T) { var gap = R != null && T != null ? Math.abs(R - T) : 0; return Math.min(K.REV_MIN, Math.max(K.REV_MIN_FLOOR, K.REV_MIN_FRAC * gap)); }
M.revMin = revMin;
/* revisione atomica: calorie e macro insieme, validati prima; se non fattibile resta la versione attiva */
function planRevision(ctx, v, z, res, asOf, kh, base) {
  var kc = v.kcal || {}, mc = v.macros || {};
  if (kc.mode === 'manuale' && mc.mode === 'manuale') return { kind: 'nessuna', why: 'piano interamente manuale: il motore non lo riscrive' };
  if (!z) return { kind: res.errors.length ? 'conflitto' : 'nessuna', why: res.errors.map(function (e) { return e.msg; }).join('; ') };
  var due = dDiff(v.from, asOf) >= K.REV_EVERY, next = dAdd(v.from, K.REV_EVERY * Math.max(1, Math.ceil(dDiff(v.from, asOf) / K.REV_EVERY)));
  var ph = v.goal && v.goal.phase;
  /* obiettivo raggiunto in cut o surplus (sezione 12.5): la fase salvata non impone ancora il deficit o il surplus.
     Proposta di una versione «mantenimento» con le calorie al consumo di riferimento, nel rispetto dei blocchi;
     con gli aggiornamenti automatici si applica da sola, altrimenti la confermi tu. Viene prima dei conflitti del piano
     in corso (una data passata, un ritmo impossibile): quelli riguardano il deficit, che a obiettivo raggiunto non serve */
  if (res.reached && (ph === 'cut' || ph === 'surplus') && kc.mode !== 'manuale') {
    var gc = M.clone(v); gc.from = asOf; gc.origin = 'obiettivo_raggiunto'; gc.previous = v.id; gc.goal = Object.assign({}, v.goal, { phase: 'mantenimento' }); delete gc.goal.endDate; delete gc.goal.paceMode;
    var gr = resolveVersion(ctx, gc, asOf, base);
    if (!gr.errors.length && gr.T != null) {
      gc.resolved = freeze(gr); gc.reason = 'obiettivo raggiunto: passaggio al mantenimento, calorie ' + nf(gr.T) + ' kcal (' + (gr.T - z.kcal > 0 ? '+' : '') + nf(gr.T - z.kcal) + ' kcal rispetto al piano del ' + dIt(v.from) + ')';
      delete gc.id; delete gc.created;
      return { kind: kc.update === 'automatico' ? 'da_applicare' : 'proposta', date: asOf, candidate: gc, dk: gr.T - z.kcal, why: gc.reason, locked: lockedOf(v), goalReached: true };
    }
  }
  /* le revisioni del deficit o surplus aspettano 7 giorni dalla versione in vigore; l'obiettivo raggiunto (sopra) no */
  if (!due) return { kind: 'nessuna', next: dAdd(v.from, K.REV_EVERY), why: 'prossima rivalutazione del piano dal ' + dIt(dAdd(v.from, K.REV_EVERY)) };
  if (res.errors.length) return { kind: 'conflitto', date: asOf, errors: res.errors, why: 'la revisione non è fattibile con i vincoli attivi: ' + res.errors.map(function (e) { return e.msg; }).join('; ') + '. Resta attivo il piano ' + delIt(v.from) + '.' };
  var dk = res.T - z.kcal;
  /* soglia proporzionata al deficit o surplus in corso (15% del suo valore, fra 20 e 50 kcal; in mantenimento 20) e
     almeno metà dell'incertezza attuale del mantenimento: le oscillazioni di qualche pesata non spostano il piano */
  var sdR = base && base.ok && base.kSD != null && base.k > 0 ? base.kSD / base.k * base.R : 0;
  var thr = Math.max(revMin(res.R, z.kcal), K.REV_SD * sdR);
  var wrongDir = (ph === 'cut' && res.R != null && z.kcal >= res.R) || (ph === 'surplus' && res.R != null && z.kcal <= res.R);
  if (!wrongDir && v.goal && v.goal.paceMode === 'data' && dValid(v.goal.endDate) && v.goal.endDate <= asOf) return { kind: 'nessuna', next: next, why: 'la data che avevi scelto è passata: le calorie restano quelle di adesso fino all\'arrivo' };
  if (!wrongDir && res.hold && res.hold.left0 < K.HOLD_END && !(res.hold.was && res.hold.was <= asOf)) return { kind: 'nessuna', next: next, why: 'mancano pochi giorni all\'obiettivo: le calorie restano ferme fino all\'arrivo' };
  /* sotto la soglia le calorie restano ferme. I macro si confrontano a parità di calorie: cambiano solo se il peso di
     riferimento li ha spostati di almeno 5 g (20 kcal in più sono già 5 g di carboidrati, e da soli non sono un motivo) */
  var dm = 0;
  if (Math.abs(dk) < thr) {
    var same = resolveVersion(ctx, v, asOf, base, { forceT: z.kcal });
    if (!same.errors.length && same.T === z.kcal && same.macros && same.macros.shown) MK.forEach(function (k) { if (isNum(same.macros.shown[k]) && isNum(z[k])) dm = Math.max(dm, Math.abs(same.macros.shown[k] - z[k])); });
    if (dm >= 5) { res = same; dk = 0; }
  }
  if (Math.abs(dk) < thr && dm < 5) return { kind: 'nessuna', next: next, why: 'differenza sotto ' + nf(thr) + ' kcal' + (K.REV_SD * sdR > revMin(res.R, z.kcal) ? ' (metà dell\'incertezza attuale del mantenimento)' : '') + ': piano invariato' };
  /* al massimo REV_MAX kcal per revisione: il piano si avvicina al nuovo valore un passo alla volta. Si corregge invece
     tutto subito quando il piano in vigore va nella direzione sbagliata (un cut che non è più un deficit, un surplus che
     non è più un surplus) */
  if (!wrongDir && Math.abs(dk) > K.REV_MAX) {
    var capped = resolveVersion(ctx, v, asOf, base, { forceT: z.kcal + (dk > 0 ? K.REV_MAX : -K.REV_MAX) });
    if (!capped.errors.length && capped.T != null) { res = capped; dk = res.T - z.kcal; }
  }
  var cand = M.clone(v); cand.from = asOf; cand.origin = 'revisione_automatica'; cand.previous = v.id; cand.resolved = freeze(res); cand.reason = (dk ? 'calorie ' + (dk > 0 ? '+' : '') + Math.round(dk) + ' kcal' : 'macro aggiornati al peso di riferimento') + ' (consumo di riferimento ' + nf(res.R) + ' kcal' + (res.Tfull != null ? '; obiettivo calcolato ' + nf(res.Tfull) + ' kcal, raggiunto un passo alla volta' : '') + (res.hold ? res.hold.was && res.hold.was !== res.hold.date ? '; la data prevista passa ' + artIt('dal', res.hold.was) + ' ' + artIt('al', res.hold.date) : '; tiene la data ' + delIt(res.hold.date) : '') + ')';
  delete cand.id; delete cand.created;
  return { kind: kc.update === 'automatico' ? 'da_applicare' : 'proposta', date: asOf, candidate: cand, dk: dk, why: cand.reason, locked: lockedOf(v) };
}

/* esiti 1–8 (sezione 18): che cosa cambia, da quando, perché, su quali dati, cosa resta bloccato, quando si rivaluta */
function reviewOutcome(out, ctx, v, res, cal, tr) {
  var o = { locked: lockedOf(v), next: out.revision && out.revision.next || (out.kHistory && out.kHistory.next) || null };
  var data = cal ? { period: cal.window, completeness: cal.completeness, slope: cal.slope } : null;
  o.data = data;
  var auto = v.kcal && v.kcal.mode !== 'manuale';
  var codes = res.errors.map(function (e) { return e.code; });
  var nonDir = (res.warnings || []).filter(function (w) { return w.code === 'piano_non_deficit' || w.code === 'piano_non_surplus'; });
  var lastW = tr && !tr.none ? tr.last : null;
  var isolated = false;
  if (lastW && tr.method === 'retta' && tr.n >= 5) {
    var acc = weighIns(ctx, ctx.asOf).acc, prev = acc.slice(0, -1).filter(function (p) { return dDiff(p.d, lastW.d) < K.TREND_DAYS; });
    if (prev.length >= 4) { var x0 = prev[0].d, ts = theilSen(prev.map(function (p) { return { x: dDiff(x0, p.d), y: p.w }; })); var pred = ts.a + ts.b * dDiff(x0, lastW.d); if (Math.abs(lastW.w - pred) > 1) { isolated = true; o.jump = lastW.w - pred; } }
  }
  if (out.weight.flagged.some(function (f) { return dDiff(f.d, ctx.asOf) <= 3; })) isolated = true;
  if (codes.indexOf('fuori_ambito') >= 0) { o.n = 8; o.title = 'Fuori dall\'ambito del piano automatico'; o.text = 'Le raccomandazioni automatiche sono limitate: restano diario, registrazioni e piano manuale o professionale.'; o.why = res.errors[0].msg; }
  else if (codes.indexOf('macro_conflitto') >= 0 || codes.indexOf('settimana_conflitto') >= 0 || (v.kcal && v.kcal.mode === 'manuale' && res.errors.length)) { o.n = 7; o.title = 'Configurazione in conflitto'; o.text = 'I valori che hai fissato non sono compatibili fra loro: li conservo e ti mostro il conflitto.'; o.why = res.errors.map(function (e) { return e.msg; }).join('; '); o.alternatives = res.errors[0].alternatives; }
  else if (out.week && out.week.budget && out.week.budget.status === 'conflitto') { o.n = 7; o.title = 'Settimana in conflitto'; o.text = 'I giorni a calorie fissate non stanno nel budget della settimana: li conservo e ti mostro il conflitto.'; o.why = out.week.budget.msg; o.alternatives = out.week.budget.alternatives; }
  else if (nonDir.length) { o.n = 7; o.title = 'Configurazione manuale in conflitto'; o.text = 'Le calorie che hai fissato non vanno nella direzione della fase: le conservo e ti mostro il conflitto.'; o.why = nonDir[0].msg + '. Con questa stima il peso non ' + (nonDir[0].code === 'piano_non_deficit' ? 'scenderebbe' : 'salirebbe') + ': puoi cambiare le calorie, la fase o il consumo di riferimento'; o.alternatives = [{ tipo: 'kcal', msg: 'calorie ' + (nonDir[0].code === 'piano_non_deficit' ? 'sotto' : 'sopra') + ' il consumo di riferimento' }, { tipo: 'fase', msg: 'oppure fase di mantenimento' }]; }
  else if (res.errors.length) { o.n = 6; o.title = 'Obiettivo o data da rivedere'; o.text = 'Con questi dati non riesco a calcolare le calorie del piano.'; o.why = res.errors.map(function (e) { return e.msg; }).join('; '); o.alternatives = res.errors[0].alternatives; }
  else if (cal && (cal.status === 'dati_insufficienti' || cal.status === 'diario_incompleto' || cal.status === 'modello_al_limite')) { o.n = 2; o.title = cal.status === 'modello_al_limite' ? 'Dati incompatibili con il modello' : 'Dati insufficienti per aggiornare'; o.text = cal.status === 'modello_al_limite' ? 'Non aggiorno la stima: il risultato grezzo è fuori dai valori plausibili ed è visibile nei dettagli.' : 'Completa il diario: non deduco un nuovo consumo da dati mancanti.'; o.why = cal.reasons.join('; '); }
  else if (cal && cal.status === 'in_transizione') { o.n = 4; o.title = 'Periodo di transizione'; o.text = 'Il peso è meno interpretabile: rivaluto con prudenza, senza sottrarre quantità d\'acqua.'; o.why = cal.reasons.join('; '); }
  else if (isolated) { o.n = 3; o.title = 'Cambiamento isolato del peso'; o.text = 'Una pesata diversa dalla tendenza non cambia il piano: aspetta altre pesate confrontabili.'; o.why = o.jump ? 'ultima pesata ' + (o.jump > 0 ? '+' : '') + r(o.jump, 1) + ' kg rispetto alla tendenza delle due settimane' : 'pesata da controllare negli ultimi giorni'; }
  else if (res.reached && v.goal && (v.goal.phase === 'cut' || v.goal.phase === 'surplus')) {
    o.n = 6; o.title = 'Obiettivo raggiunto'; o.goalReached = true;
    o.text = !auto ? 'Il piano è manuale: non lo cambio. La fase salvata è ancora «' + v.goal.phase + '»: valuta tu se passare al mantenimento o darti un nuovo obiettivo.'
      : out.revision && out.revision.goalReached ? (out.revision.kind === 'da_applicare' ? 'Passo al mantenimento con gli aggiornamenti automatici che hai scelto: ' : 'Ti propongo il mantenimento: ') + out.revision.why + '.'
      : 'La tendenza del peso ha raggiunto l\'obiettivo: non serve più ' + (v.goal.phase === 'cut' ? 'un deficit' : 'un surplus') + '. Puoi passare al mantenimento o darti un nuovo obiettivo.';
    o.why = ((res.warnings || []).filter(function (w) { return w.code === 'obiettivo_raggiunto'; })[0] || {}).msg || 'tendenza del peso arrivata all\'obiettivo';
    o.alternatives = [{ tipo: 'mantenimento', msg: 'passa al mantenimento (nuova versione del piano, la vecchia resta nello storico)' }, { tipo: 'obiettivo', msg: 'oppure scegli un nuovo obiettivo dal Profilo' }];
  }
  else if (out.revision && (out.revision.kind === 'proposta' || out.revision.kind === 'da_applicare')) { o.n = 5; o.title = 'Cambiamento persistente con dati utilizzabili'; o.text = out.revision.kind === 'da_applicare' ? 'Revisione automatica entro la politica scelta.' : 'Proposta di revisione da confermare.'; o.why = out.revision.why; o.what = out.revision.candidate && out.revision.candidate.resolved; o.from = out.revision.date; }
  else if (out.revision && out.revision.kind === 'conflitto') { o.n = 7; o.title = 'Revisione in conflitto con i blocchi'; o.text = 'La revisione non è attivata: resta il piano attuale.'; o.why = out.revision.why; }
  else { o.n = 1; o.title = 'Percorso compatibile con il piano'; o.text = auto ? 'Mantieni il piano: nessuna revisione necessaria.' : 'Piano manuale invariato.'; o.why = out.revision && out.revision.why || (cal && cal.status === 'calibrato' ? 'stima calibrata vicina a quella in uso' : 'nessun segnale che richieda un cambiamento'); }
  return o;
}

/* prestazioni registrate (sezione 12.5): massimale stimato (Epley, fino a 15 ripetizioni, senza riscaldamento) di ogni
   esercizio con i pesi, ultime 4 settimane contro le 4 precedenti. Dice se i carichi salgono; non misura muscolo, grasso
   né energia (registro: prestazioni). Solo sedute fino alla data di calcolo. */
function performanceOf(ctx, asOf) {
  var a = dAdd(asOf, -27), b = dAdd(asOf, -55), cur = {}, prev = {};
  (ctx.workouts || []).forEach(function (w) {
    if (!w || !dValid(w.date) || w.date > asOf || w.date < b) return;
    var tg = w.date >= a ? cur : prev;
    (w.exercises || []).forEach(function (ex) {
      if (exClass(ex.name)) return;
      (ex.sets || []).forEach(function (s) { if (s.w || !(+s.kg > 0) || !(+s.reps >= 1)) return; var v = +s.reps === 1 ? +s.kg : +s.kg * (1 + Math.min(+s.reps, 15) / 30); if (!(tg[ex.name] >= v)) tg[ex.name] = v; });
    });
  });
  var o = { n: 0, up: 0, same: 0, down: 0, from: b, to: asOf };
  Object.keys(cur).forEach(function (k) { if (!(prev[k] > 0)) return; o.n++; var r = cur[k] / prev[k] - 1; if (r > K.PERF_TOL) o.up++; else if (r < -K.PERF_TOL) o.down++; else o.same++; });
  o.text = o.n ? 'massimale stimato di ' + o.n + (o.n === 1 ? ' esercizio' : ' esercizi') + ', ultime 4 settimane contro le 4 precedenti: ' + o.up + ' in aumento, ' + o.same + ' stabili, ' + o.down + ' in calo (oltre ±' + nf(K.PERF_TOL * 100, 1) + '%). Dice come vanno i carichi, non quanto muscolo hai guadagnato.' : 'nessun esercizio con i pesi registrato in entrambi i periodi di 4 settimane: prestazioni non confrontabili';
  return o;
}
M.performanceOf = performanceOf;

/* avvisi prudenti: corrispondono a controlli implementati, non sono diagnosi */
function alertsOf(out, ctx, asOf) {
  var a = [], tr = out.weight.trend, W = tr && !tr.none ? tr.v : null;
  /* nelle prime settimane del percorso o di una fase nuova la pendenza comprende glicogeno e acqua (vedi l'avviso
     «glicogeno»): il limite dell'1% a settimana riguarda il ritmo di fondo e si controlla dopo */
  var fresh = weightTransitions(ctx).some(function (t) { return (t.kind === 'inizio' || t.kind === 'fase') && t.d <= asOf && dDiff(t.d, asOf) < K.TRANS_DAYS; });
  if (tr && tr.method === 'retta' && W > 0 && !fresh) {
    var pw = tr.slope * 7 / W * 100;
    if (pw < -K.FAST_PCT) a.push({ id: 'calo_rapido', livello: 'attenzione', titolo: 'Il peso scende in fretta', testo: 'Nelle ultime due settimane la tendenza scende di ' + nf(-tr.slope * 7, 1) + ' kg a settimana (' + nf(-pw, 1) + '% del peso). Acqua e contenuto intestinale possono pesare molto su periodi brevi; se il calo continua, considera di parlarne con un professionista. Non è una diagnosi.' });
    if (pw > 1) a.push({ id: 'aumento_rapido', livello: 'attenzione', titolo: 'Aumento più rapido del previsto', testo: 'La tendenza sale di ' + nf(tr.slope * 7, 1) + ' kg a settimana (' + nf(pw, 1) + '% del peso). Non dice quanto sia grasso, muscolo o acqua.' });
  }
  var vg = versionAt(ctx.versions, asOf), gs = vg && out.base && out.base.ok ? glycogenShift(ctx, vg, out.base, asOf, W || ctx.weightAt(asOf), out.plan && out.plan.active && out.plan.active.kcal) : null;
  if (gs) a.push({ id: 'glicogeno', livello: 'info', titolo: gs.dir > 0 ? 'La bilancia può salire nei primi giorni' : 'La bilancia può scendere più in fretta nei primi giorni', testo: (gs.start ? 'All\'inizio del percorso' : 'Dopo il cambio di fase') + ' le calorie sono ' + (gs.dir > 0 ? 'salite' : 'scese') + ' di circa ' + nf(Math.abs(gs.dk)) + ' kcal rispetto alla media delle ultime 3 settimane: glicogeno e acqua ' + (gs.dir > 0 ? 'si ricaricano' : 'si svuotano') + ' e fino ' + delIt(gs.to).replace(/^del /, 'al ').replace(/^dell'/, 'all\'') + ' la bilancia può ' + (gs.dir > 0 ? 'salire' : 'scendere') + ' di circa ' + nf(gs.lo, 1) + '–' + nf(gs.hi, 1) + ' kg in più rispetto al grasso. Non è ' + (gs.dir > 0 ? 'grasso preso' : 'grasso perso') + ': il mantenimento non lo conta come tale e le previsioni mostrano il peso senza questo effetto.' });
  var pf = out.plan && out.plan.fresh, rest = pf && pf.floor != null ? pf.floor : out.rmr && out.rmr.v, last7 = [];
  for (var i = 1; i <= 7; i++) { var d = dAdd(asOf, -i), it = intakeOf(ctx.days[d], false); if (it.usable) last7.push(it.kcal); }
  if (rest && last7.length >= 4 && avg(last7) < rest) a.push({ id: 'introito_basso', livello: 'attenzione', titolo: 'Calorie registrate sotto il dispendio a riposo stimato', testo: 'Media delle giornate complete degli ultimi 7 giorni: ' + nf(avg(last7)) + ' kcal, sotto il dispendio a riposo stimato (' + nf(rest) + ' kcal). Superare il riposo non garantisce l\'adeguatezza; scendere sotto per settimane è una situazione da valutare con un professionista.' });
  var pw0 = pf && pf.warnings || [], wOf = function (c) { return pw0.filter(function (x) { return x.code === c; })[0]; };
  if (wOf('al_minimo')) a.push({ id: 'al_minimo', livello: 'info', titolo: 'Calorie ferme a ' + nf(K.AUTO_MIN) + ' kcal', testo: wOf('al_minimo').msg.charAt(0).toUpperCase() + wOf('al_minimo').msg.slice(1) + '. La data di arrivo prevista tiene già conto del ritmo più lento.' });

  if (wOf('fuori_fascia')) a.push({ id: 'fuori_fascia', livello: 'info', titolo: 'Fuori dalla fascia del mantenimento', testo: wOf('fuori_fascia').msg.charAt(0).toUpperCase() + wOf('fuori_fascia').msg.slice(1) + '.' });
  /* consumo manuale fisso smentito dai dati */
  var tc = out.tdeeCheck;
  if (tc && tc.off) a.push({ id: 'mantenimento_smentito', livello: 'attenzione', titolo: 'Il mantenimento che hai inserito non torna con le pesate', testo: 'Hai fissato ' + nf(tc.R - tc.delta) + ' kcal, ma pesate e diario indicano circa ' + nf(tc.R) + ' kcal (±' + nf(2 * tc.sd) + '). Il valore resta il tuo; le previsioni ne tengono conto allargando la fascia. Se vuoi che si adatti, scegli «parti dal mio valore e calibralo sul diario» nel piano.' });
  /* consumo calibrato molto sotto la stima dal profilo: spesso il diario non registra tutto */
  if (out.base && out.base.ok && out.base.calibrated && out.cfg && out.cfg.useProfile && out.cfg.mode === 'profilo_adattivo' && out.base.k < 0.75) a.push({ id: 'diario_sottostimato', livello: 'info', titolo: 'Il mantenimento calcolato è molto sotto la stima dal profilo', testo: 'Pesate e diario indicano un mantenimento di circa ' + nf(out.base.R) + ' kcal, il ' + nf((1 - out.base.k) * 100) + '% in meno della stima dal profilo. Succede quando il diario non registra tutto (condimenti, bevande, assaggi) o quando si consuma davvero meno della media. Le previsioni restano valide se registri sempre allo stesso modo.' });
  if (tr && !tr.none && tr.datato) a.push({ id: 'pesata_datata', livello: 'info', titolo: 'Ultima pesata di ' + tr.age + ' giorni fa', testo: 'Tendenza e previsioni usano un dato vecchio: la fiducia è bassa finché non arrivano nuove pesate.' });
  var mism = 0, expl = 0, anyX = false;
  for (i = 0; i < 7; i++) { var me = macroEnergy(ctx.days[dAdd(asOf, -i)], ctx.profile.labelConv); if (me && me.kcal) { if (me.has) anyX = true; if (me.mismatch) mism++; else if (me.explained) expl++; } }
  if (mism) a.push({ id: 'scarto_macro', livello: 'info', titolo: 'Calorie e macro non coincidono in ' + mism + ' giorn' + (mism === 1 ? 'o' : 'i'), testo: 'Con 4/4/9' + (anyX ? ', più alcol, fibre e polioli che hai scritto,' : '') + ' la differenza resta oltre il 15%. Etichette arrotondate, alimenti senza etichetta, alcol, fibre o polioli non scritti possono spiegarla: non la correggo da sola e da sola non dimostra un errore di registrazione.' + (anyX ? '' : ' Alcol, fibre e polioli si possono scrivere nel modulo del giorno.') });
  if (expl) a.push({ id: 'scarto_spiegato', livello: 'info', titolo: 'Differenza fra calorie e 4/4/9 spiegata in ' + expl + ' giorn' + (expl === 1 ? 'o' : 'i'), testo: 'Contando alcol, fibre e polioli scritti (etichette ' + (ctx.profile.labelConv === 'usa' ? 'USA' : 'UE') + ') calorie e nutrienti coincidono entro il 15%.' });
  return a;
}

/* previsioni: arrivo all'obiettivo con le calorie del piano e con quelle registrate, data richiesta, bilancia di domani */
/* Sequential energy/weight estimator. Engineering model, not a body-composition measurement.
   x = slowly changing, energy-linked reference weight; u = temporary scale deviation.
   Morning observation y=x+u+e is assimilated BEFORE that day's intake.
   x(t+1)=x(t)+[(1-TEF)I(t)-B(t)]/rho; u(t+1)=phi*u(t).
   Existing causal expenditure calibration supplies B; this filter does not invent a second TDEE.
   Covariance and a robust observation likelihood limit the effect of isolated readings.
   Noise constants are documented engineering priors, not clinically validated parameters.
   Every replay starts from raw records, so no stored correction can be counted twice. */
var TRAJECTORY = { version: '1.0.0', phi: 0.70, scaleSD: 0.45, levelSD: 0.30,
  measurementSD: 0.15, processKcal: 100, intakeRelSD: 0.10, missingRelSD: 0.50,
  robustZ: 2.5, maxHistoryDays: 365 };
function energyTrajectory(ctx, asOf, getDay, base, options) {
  options = options || {};
  var limit = dAdd(asOf, -TRAJECTORY.maxHistoryDays), all = ctx.wList.filter(function(p){return p.d >= limit && p.d <= asOf;});
  var first = null;
  for(var n=0;n<all.length&&!first;n++) {
    var accepted = weighIns(ctx,all[n].d).acc;
    first = accepted.filter(function(p){return p.d === all[n].d;})[0] || null;
  }
  var from = first && first.d, initial = first && first.w, initialOrigin = 'pesata';
  if(!first && ctx.profile && +ctx.profile.weight > 0) {
    var firstActive = ctx.versions.find(function(v){return v.status==='attiva'&&v.from<=asOf;});
    from = firstActive ? firstActive.from : asOf;
    if(from < limit) return {none:true,why:'servono pesate recenti per inizializzare la traiettoria'};
    initial = +ctx.profile.weight; initialOrigin = 'peso iniziale del profilo';
  }
  if(!(initial > 0)||!from||from>asOf) return {none:true,why:'manca un peso iniziale utilizzabile'};
  var x=initial,u=0,a=Math.pow(first?TRAJECTORY.levelSD:0.8,2),b=0,c=Math.pow(TRAJECTORY.scaleSD,2);
  var recent=[], rows=[], count=0,missing=0,observations=0,lastWeight=null,lastComplete=null,provisionalToday=false,todayAssumed=null;
  var sigma=TRAJECTORY.scaleSD, normalized=[], phi=TRAJECTORY.phi, totalCorrection=0;
  var transitions=transitionWindows(ctx);
  var measuredDays=new Set(all.map(function(p){return p.d;}));
  function snapshot(d){return {d:d,v:x,temporary:u,scale:x+u,se:Math.sqrt(Math.max(0,a)),scaleSE:Math.sqrt(Math.max(0,a+2*b+c)+Math.pow(TRAJECTORY.measurementSD,2))};}
  function input(d,info) {
    var day=ctx.days[d]||{},it=intakeOf(day,d===asOf),known=it.usable;
    var I=known?it.kcal:null,origin=known?'diario completo':null;
    if(options.replace && options.replace.d===d){I=options.replace.intake;known=true;origin='confronto con il piano';}
    if(I==null) {
      var history=recent.slice(-14);
      /* Il piano è uno scenario futuro, non una misura delle calorie dei giorni mancanti. */
      I=history.length>=4?median(history):info&&isNum(info.B)?info.B/(1-K.TEF):base&&base.ok?base.R:null;
      // An unfinished log is a lower bound, never a completed low-calorie day.
      if(it.kcal!=null&&it.kcal>I)I=it.kcal;
      origin=history.length>=4?'ipotesi dalla mediana recente':'ipotesi dal mantenimento';
    }
    return {I:I,known:known,origin:origin};
  }
  function predict(d,info,inpt) {
    if(!info||!isNum(info.B)||!isNum(inpt.I)||inpt.I<0)return false;
    var I=inpt.I,B=info.B,energy=(1-K.TEF)*I-B;
    var rhoD=rhoAt(ctx,d);x+=energy/rhoD;u*=phi;
    var eSD=Math.sqrt(Math.pow(TRAJECTORY.processKcal,2)+Math.pow((1-K.TEF)*I*(inpt.known?TRAJECTORY.intakeRelSD:TRAJECTORY.missingRelSD),2));
    var relativeB=base&&base.kSD!=null&&base.k>0?Math.max(.04,Math.abs(base.kSD/base.k)):.15;
    // Persistent expenditure uncertainty is also propagated by forecast scenarios.
    var q=Math.pow(eSD/rhoD,2)+Math.pow(B*Math.min(.25,relativeB)/rhoD,2);
    var transition=!!transitions[d];
    var burst=inpt.known&&info.target>0?Math.min(1,Math.abs(I-info.target)/Math.max(1000,info.target)):0;
    a+=q;b*=phi;c=phi*phi*c+(1-phi*phi)*sigma*sigma*(transition?2:1)+.16*burst;
    return {d:d,intake:I,known:inpt.known,origin:inpt.origin,B:B,consumption:B+K.TEF*I,energy:energy,
      target:info.target,delta:inpt.known&&info.target!=null?I-info.target:null,next:snapshot(dAdd(d,1))};
  }
  for(var d=from;d<=asOf;d=dAdd(d,1)) {
    var measurement=measuredDays.has(d)?weighIns(ctx,d).acc.find(function(p){return p.d===d;}):null, correction=0;
    if(measurement) {
      observations++;lastWeight=d;
      if(d!==from||initialOrigin!=='pesata') {
        var r=Math.pow(TRAJECTORY.measurementSD*(measurement.cond?1:1.5),2),residual=measurement.w-x-u;
        var S=a+2*b+c+r,z=Math.abs(residual)/Math.sqrt(Math.max(1e-9,S));
        if(z>TRAJECTORY.robustZ){r+=(S*(Math.pow(z/TRAJECTORY.robustZ,2)-1));S=a+2*b+c+r;}
        var kt=(a+b)/S,ku=(b+c)/S,aa=a,bb=b,cc=c;
        correction=kt*residual;x+=correction;u+=ku*residual;totalCorrection+=correction;
        a=Math.max(1e-8,aa-(aa+bb)*(aa+bb)/S);b=bb-(aa+bb)*(bb+cc)/S;c=Math.max(1e-8,cc-(bb+cc)*(bb+cc)/S);
        normalized.push(Math.min(2,Math.abs(residual)));if(normalized.length>28)normalized.shift();
        if(normalized.length>=7)sigma=Math.max(.25,Math.min(1.25,1.2533*median(normalized)));
      }
    }
    var morning=snapshot(d);morning.measured=measurement?measurement.w:null;morning.correction=correction;
    var info=getDay(d),inpt=input(d,info);
    // Partial current intake is a lower bound, not a finished low-calorie day.
    if(d===asOf&&!inpt.known){
      var current=ctx.days[d]||{};
      var partial=positiveCalories(current.kcal);
      if(partial!=null&&info&&info.target>0){
        inpt.I=Math.max(partial,info.target);inpt.origin='oggi parziale: almeno il piano o le calorie già registrate';provisionalToday=true;todayAssumed=inpt.I;
      }else{rows.push({morning:morning,d:d,pending:true});break;}
    }
    var step=predict(d,info,inpt);
    if(!step)return {none:true,why:'consumo o calorie non stimabili per il '+d};
    count++;if(inpt.known){recent.push(inpt.I);lastComplete=step;}else missing++;
    rows.push({d:d,morning:morning,step:step});
  }
  var advanced=rows.length&&!!rows[rows.length-1].step, date=advanced?dAdd(asOf,1):asOf, final=snapshot(date);
  var morningNow=rows[rows.length-1].morning,age=lastWeight?dDiff(lastWeight,asOf):null;
  return {version:TRAJECTORY.version,from:from,asOf:asOf,start:date,v:final.v,se:final.se,temporary:final.temporary,
    scale:final.scale,scaleSE:final.scaleSE,morning:morningNow,includesToday:advanced,provisionalToday:provisionalToday,todayAssumed:todayAssumed,initialOrigin:initialOrigin,
    lastWeight:lastWeight,age:age,stale:age==null||age>7,observations:observations,days:count,missing:missing,
    coverage:count?(count-missing)/count:0,noise:sigma,lastComplete:lastComplete,totalCorrection:totalCorrection,rows:rows};
}
M.energyTrajectory=energyTrajectory;M.TRAJECTORY=TRAJECTORY;

/* Retrospective reconstruction from current records, strictly truncated by event date.
   Import/edit timestamps cannot establish what was actually known then; never label this prospective validation. */
function trajectoryValidation(D,asOf) {
  var dates=Object.keys(D.days||{}).filter(function(d){return d<=asOf;}).sort(),rows=[];
  for(var i=14;i+7<dates.length;i+=7) {
    var from=dates[i],to=dAdd(from,7),past=M.clone(D);past.days={};
    Object.keys(D.days).forEach(function(d){if(d<=from)past.days[d]=M.clone(D.days[d]);});
    if(past.days[from]){past.days[from].kcal=null;past.days[from].st=Object.assign({},past.days[from].st||{},{kcal:'parziale'});}
    past.workouts=(past.workouts||[]).filter(function(w){return w.date<=from;});
    var e=engine(past,from),t=trendAt(e.ctx,from);
    if(!e.forecast||!e.forecast.sim||t.none||t.datato||e.trajectory.stale)continue;
    var I=[],valid=true;
    for(var j=0;j<7;j++){var it=intakeOf((D.days||{})[dAdd(from,j)],false);if(!it.usable){valid=false;break;}I.push(it.kcal);}
    if(!valid)continue;
    var acceptable=weighIns(prepare(D,to),to).acc,seen=[5,6,7].filter(function(n){return acceptable.some(function(w){return w.d===dAdd(from,n);});});
    if(seen.length<2)continue;
    var actual=avg(seen.map(function(n){return acceptable.filter(function(w){return w.d===dAdd(from,n);})[0].w;}));
    var s=e.forecast.sim,p=simulate({w0:t.v,B0:e.base.Bh,perKg:e.base.perKg,I:function(n){return I[n];},days:7}),q=simulate({w0:s.w0,B0:s.B0,perKg:s.perKg,I:function(n){return I[n];},days:7});
    var old=avg(seen.map(function(n){return p[n];})),next=avg(seen.map(function(n){return q[n];}));
    rows.push({from:from,to:to,actual:actual,predictionPrevious:old,predictionNew:next,errorPrevious:old-actual,errorNew:next-actual});
  }
  rows=rows.slice(-4);
  return {n:rows.length,rows:rows,previousMAE:rows.length?avg(rows.map(function(r){return Math.abs(r.errorPrevious);})):null,newMAE:rows.length?avg(rows.map(function(r){return Math.abs(r.errorNew);})):null,
    mode:'ricostruzione_storica',horizon:7};
}
M.trajectoryValidation=trajectoryValidation;

/* Spostamento atteso della bilancia nelle prime due settimane di una fase nuova (o del percorso): glicogeno e acqua
   si riempiono quando le calorie salgono rispetto a prima, si svuotano quando scendono. Ampiezza tipica 1–2% del peso,
   proporzionata alla variazione delle calorie (piena da circa 1.000 kcal di differenza). Non è grasso; il filtro del
   peso di riferimento ne conta il centro (1,5%, KF.GLY_FRAC) nei primi giorni, la fascia resta l'incertezza attorno. */
function glycogenShift(ctx, v, base, asOf, W, Tz) {
  if (!v || !dValid(v.from) || !(W > 0)) return null;
  var prev = null; ctx.versions.forEach(function (x) { if (x.from < v.from && x.status !== 'annullata') prev = x; });
  var phase = v.goal && v.goal.phase, isStart = !prev, changed = isStart || (prev.goal && prev.goal.phase) !== phase;
  if (!changed) return null;
  var end = dAdd(v.from, TRANS.fase.days - 1); if (asOf > end) return null;
  var T = Tz > 0 ? +Tz : v.resolved && v.resolved.kcal > 0 ? +v.resolved.kcal : v.kcal && v.kcal.manual && +v.kcal.manual.v > 0 ? +v.kcal.manual.v : null;
  var before = []; for (var i = 1; i <= 21; i++) { var it = intakeOf(ctx.days[dAdd(v.from, -i)], false); if (it.usable) before.push(it.kcal); }
  var Ib = before.length >= 7 ? avg(before) : base && base.ok ? base.R : null;
  if (T == null || Ib == null) return null;
  var dk = T - Ib, frac = clamp(Math.abs(dk) / 1000, 0, 1);
  if (frac < 0.15) return null;
  return { from: v.from, to: end, dir: dk > 0 ? 1 : -1, lo: 0.01 * W * frac, hi: 0.02 * W * frac, start: isStart, dk: dk };
}
M.glycogenShift = glycogenShift;
function forecastOf(ctx, v, z, base, tr, asOf, out) {
  var g = v.goal || {}, f = {};
  if (!base.ok) { f.none = base.why; return f; }
  var trajectory=out.trajectory;
  if(!trajectory||trajectory.none){f.none=trajectory&&trajectory.why||'traiettoria non disponibile';return f;}
  if(trajectory.stale&&(trajectory.initialOrigin!=='peso iniziale del profilo'||dDiff(trajectory.from,asOf)>7)){f.none='servono pesate recenti: peso iniziale o ultima pesata di più di 7 giorni fa';return f;}
  f.trajectory=trajectory;var start=trajectory.start,W0=trajectory.v,W0se=trajectory.se;
  /* partenza: lo stesso peso mostrato come «Tendenza del peso» (livello del filtro appena ci sono pesate, altrimenti la
     retta delle pesate), spostato del bilancio di oggi come fa la traiettoria e del glicogeno atteso nei giorni che
     restano dopo un cambio di calorie. L'incertezza del consumo resta quella iniziale finché il filtro non è calibrato. */
  var lvlF = !!(base.level && trajectory.morning), calF = !!(base.calibrated && lvlF), shiftT = trajectory.morning ? trajectory.v - trajectory.morning.v : 0;
  if (lvlF) { W0 = base.level.v + shiftT + (base.glyRest || 0); W0se = base.level.se; }
  else if (tr && !tr.none && trajectory.morning) { W0 = tr.v + shiftT; W0se = tr.se > 0 ? tr.se : W0se; }
  f.lastImpact=z&&trajectory.lastComplete&&trajectory.lastComplete.delta!=null?{
    d:trajectory.lastComplete.d,delta:trajectory.lastComplete.delta,
    energy:(1-K.TEF)*trajectory.lastComplete.delta,
    days:g.phase==='cut'&&(base.Bh-(1-K.TEF)*z.kcal)>0?(1-K.TEF)*trajectory.lastComplete.delta/(base.Bh-(1-K.TEF)*z.kcal):g.phase==='surplus'&&((1-K.TEF)*z.kcal-base.Bh)>0?-(1-K.TEF)*trajectory.lastComplete.delta/((1-K.TEF)*z.kcal-base.Bh):null
  }:null;
  var dir = g.phase === 'cut' ? -1 : g.phase === 'surplus' ? 1 : 0, gw = +g.goalWeight;
  /* incertezza del consumo a una deviazione: dopo la calibrazione quella del filtro (l'energia per kg è un'altra voce,
     accoppiata); prima, quella iniziale (la stima dal profilo, PRIOR_SD) e mai meno della metà di ARR_ERR */
  var rk = calF && base.rhoK ? (function () { var o = {}; o[K.RHO_LO] = base.rhoK[K.RHO_LO] / base.k; o[K.RHO_HI] = base.rhoK[K.RHO_HI] / base.k; return o; })() : null;
  /* con 5.000 o 9.400 kcal/kg il filtro trova anche un livello diverso (le giornate abbondanti diventano più o meno kg):
     lo scenario parte da quel livello, non solo da un fattore diverso */
  var rw = calF && base.rhoL && base.level ? (function () { var o = {}; o[K.RHO_LO] = base.rhoL[K.RHO_LO] - base.level.v; o[K.RHO_HI] = base.rhoL[K.RHO_HI] - base.level.v; return o; })() : null;
  var sim = { w0: W0, B0: base.Bh+(base.perKg||0)*(W0-base.W), perKg: base.perKg, kSDrel: calF ? base.kSDf / base.k : Math.max(K.ARR_ERR / 2, base.kSD&&base.k>0?base.kSD/base.k:0), se: W0se, corr: calF ? base.corrLk || 0 : 0, rhoK: rk, rhoW: rw, rhoScale: rhoScale(g.phase === 'surplus' ? 1 : g.phase === 'cut' ? -1 : 0), rho: K.RHO * rhoScale(g.phase === 'surplus' ? 1 : -1) };
  if (out.tdeeCheck && base.R > 0) sim.kSDrel = Math.sqrt(sim.kSDrel * sim.kSDrel + Math.pow(out.tdeeCheck.delta / base.R, 2));
  /* adattamento già avvenuto: il fattore calibrato lo contiene, quello iniziale dal profilo no */
  sim.ad = base.state && base.state.ad || 0;
  if (!calF && sim.ad) { sim.B0 *= 1 - sim.ad; sim.perKg = (sim.perKg || 0) * (1 - sim.ad); }
  /* lavoro che comincia, cambia o finisce: la previsione lo conta da quel giorno. Con un consumo fisso scritto a mano decide chi l'ha scritto */
  var J = v.tdee && v.tdee.mode === 'manuale_fisso' ? null : jobSteps(ctx, asOf, W0);
  if (J) { var jk = base.k * (!calF && sim.ad ? 1 - sim.ad : 1); sim.step = function (t) { var d = dAdd(start, t), x = 0; J.forEach(function (j) { if (j.d <= d) x = j.delta; }); return x * jk; }; f.work = J.map(function (j) { return Object.assign({}, j, { kcal: j.kcal * jk / (1 - K.TEF), delta: j.delta * jk / (1 - K.TEF) }); }); }
  f.glyRest = lvlF ? base.glyRest || 0 : 0;
  f.from = start; f.w0 = W0; f.w0Se = W0se; f.sim = sim; f.startOrigin = lvlF ? 'filtro' : tr && !tr.none ? 'tendenza' : 'traiettoria';
  /* seguire il piano vuol dire anche seguire le sue revisioni, automatiche o proposte: la previsione ne tiene conto.
     Con calorie manuali, o con un consumo manuale fisso (le revisioni non imparano dalle pesate), le calorie restano ferme */
  var updating = !!(v.kcal && v.kcal.mode !== 'manuale' && !(v.tdee && v.tdee.mode === 'manuale_fisso')), simPlan = Object.assign({}, sim, { closed: updating });
  f.planUpdates = updating; f.update = updating ? v.kcal.update || 'proposta' : null; f.simPlan = simPlan;
  f.glycogen = glycogenShift(ctx, v, base, asOf, W0, z && z.kcal);
  if (!dir || !(gw > 0)) { f.maint = true; if (z) { var s = weightBand(simPlan, z.kcal, 28); f.in28 = { c: s.c, lo: s.lo, hi: s.hi, d: dAdd(start, 28) }; } return f; }
  /* stessa regola dell'esito del piano: raggiunto quando la tendenza tocca l'obiettivo */
  if ((out.plan && out.plan.fresh && out.plan.fresh.reached) || (gw - W0) * dir < K.REACH) { f.done = true; return f; }
  /* stato del filtro da cui proseguono i percorsi simulati: incertezze di oggi, oscillazione e frequenza delle pesate */
  var wi28 = weighIns(ctx, asOf).acc, w1 = wi28.length ? wi28[0].d : asOf, spanW = Math.min(28, Math.max(7, dDiff(w1, asOf) + 1)), nW28 = wi28.filter(function (p) { return dDiff(p.d, asOf) < spanW; }).length;
  var fl = { P: base.state ? base.state.P : null, water: base.water, weigh: nW28 / spanW, next: base.state ? function (i) { return base.state.next(dAdd(start, i)); } : null }, marks = [14, 28, 56, 84];
  /* quanto pesa davvero quel lavoro lo diranno le pesate: da quel giorno il margine si allarga come per ogni cambiamento */
  if (J) { var nx0 = fl.next, at = {}; J.forEach(function (j) { at[dDiff(start, j.d)] = 1; }); fl.next = function (i) { var q = nx0 ? nx0(i) : { k: 0, L: 0 }; return at[i] ? { k: q.k + KF.STRUCT_K * KF.STRUCT_K, L: q.L } : q; }; }
  var hold0 = updating && out.plan && out.plan.fresh && !out.plan.fresh.errors.length ? out.plan.fresh.hold : null;
  var pol = updating ? { phase: g.phase, mode: g.paceMode || 'standard', kcalDelta: +g.kcalDelta || 0, endIn: dValid(g.endDate) ? dDiff(start, g.endDate) : 0, hold: hold0 ? dDiff(start, hold0.date) : null, since: Math.max(0, dDiff(v.from, start)) } : null;
  f.filter = fl; f.policy = pol; f.histDays = dDiff(w1, asOf);
  if (z) { f.plan = planArrival(simPlan, z.kcal, pol, fl, gw, dir, start, marks); if (pol && hold0) f.plan.hold = { date: hold0.date, was: hold0.was }; }
  var lg = [];
  for (var i = 1; i <= 14; i++) { var it = intakeOf(ctx.days[dAdd(asOf, -i)], false); if (it.usable) lg.push(it.kcal); }
  if (lg.length >= 7) { f.logged = planArrival(sim, avg(lg), null, fl, gw, dir, start, marks); f.logged.n = lg.length; }
  else f.loggedWhy = 'servono almeno 7 giornate complete nelle ultime 2 settimane (ora ' + lg.length + ')';
  if (dValid(g.endDate) && g.endDate > start) {
    var days = dDiff(start, g.endDate), req = requiredIntake(sim, gw, days);
    if (req == null) return f;
    f.required = { kcal: req, days: days, date: g.endDate, beyondHorizon: days > K.HORIZON, alternatives: [] };
    /* nessun limite di ritmo: mostro le calorie che servono davvero. Solo sotto K.AUTO_MIN la data è troppo vicina: propongo
       quella che si raggiunge con K.AUTO_MIN, o il peso a cui si arriva */
    if (dir < 0 && req < K.AUTO_MIN) {
      var low = { w0: W0, B0: sim.B0, perKg: sim.perKg, I: K.AUTO_MIN, rho: sim.rho, ad: sim.ad, step: sim.step }, n0 = arrival(low, gw, dir, K.ARR_MAX), w1e = simulate(Object.assign({ days: days }, low))[days], alt = [];
      if (n0 != null) alt.push({ tipo: 'data', date: dAdd(start, n0), msg: 'spostare la data al ' + dIt(dAdd(start, n0)) + ' o dopo' });
      if (W0 - w1e > 0.2) alt.push({ tipo: 'obiettivo', w: r(w1e, 1), msg: 'per quella data puntare a circa ' + nf(w1e, 1) + ' kg' });
      f.required = { conflict: true, days: days, date: g.endDate, beyondHorizon: days > K.HORIZON, why: req >= 100 ? 'servirebbero circa ' + nf(Math.round(req / 10) * 10) + ' kcal al giorno, meno delle ' + nf(K.AUTO_MIN) + ' a cui si ferma il calcolo dell\'app' : 'mancano troppo pochi giorni', alternatives: alt };
    }
  }
  return f;
}

/* Counterfactual comparison, independent of the current weight-trend forecast.
   Missing intake contributes no deviation: both paths use target on those dates.
   This is explicitly a partial comparison when the diary is incomplete. */
function planImpact(ctx, out, v, z, base, asOf) {
  var g = v.goal || {}, phase = g.phase, from = v.from;
  var versions = ctx.versions.filter(function (x) { return x.from <= asOf; });
  // Include target revisions within the current continuous goal phase, never an earlier cut/bulk cycle.
  for (var i = versions.length - 1; i >= 0; i--) {
    if ((versions[i].goal || {}).phase !== phase) break;
    from = versions[i].from;
  }
  function usableIntake(d) {
    var day = ctx.days[d], it = intakeOf(day, d === asOf);
    it.usable = it.usable && (it.state === 'zero_confermato' || (day && day.kcal != null && day.kcal !== '' && isNum(it.kcal) && it.kcal >= 0));
    return it;
  }
  var today = usableIntake(asOf), end = today.usable ? asOf : dAdd(asOf, -1);
  var p = { from: from, to: end, phase: phase, desiredDate: g.endDate || null, goalWeight: +g.goalWeight || null,
    complete: 0, above: 0, below: 0, excess: 0, under: 0, net: 0, missing: 0, unknownTarget: 0, includesToday: today.usable,
    rho: K.RHO * rhoScale(phase === 'surplus' ? 1 : -1), tef: K.TEF, futureTarget: z ? z.kcal : null, rows: [] };
  if (!dValid(from) || dDiff(from, end) > 3650) { p.why = 'Periodo del piano non disponibile o superiore a dieci anni.'; return p; }
  for (var d = from; d <= end; d = dAdd(d, 1)) {
    var it = usableIntake(d), info = out.dayOf(d), T = info && info.target;
    if (T == null) { p.unknownTarget++; continue; }
    var delta = it.usable ? it.kcal - T : 0;
    p.rows.push({ d: d, target: T, intake: it.usable ? it.kcal : T, known: it.usable, B: info.B, W: ctx.weightAt(d) });
    if (!it.usable) { p.missing++; continue; }
    p.complete++;
    if (delta > 1e-6) { p.above++; p.excess += delta; }
    if (delta < -1e-6) { p.below++; p.under -= delta; }
  }
  p.net = p.excess - p.under;
  p.effectiveEnergy = (1 - K.TEF) * p.net;
  p.energyKg = p.effectiveEnergy / p.rho;
  p.partial = p.missing > 0 || p.unknownTarget > 0;
  var dir = phase === 'cut' ? -1 : phase === 'surplus' ? 1 : 0;
  var pace = base.ok && z ? -dir * (base.Bh - (1 - K.TEF) * z.kcal) : null;
  p.equivalentDays = dir && pace > 0 ? -dir * p.effectiveEnergy / pace : null;
  if (!p.complete) { p.why = 'Servono giornate complete con un obiettivo calorico attivo.'; return p; }
  if (!dir || !(p.goalWeight > 0)) { p.why = 'Scostamenti disponibili; per confrontare le date serve un obiettivo di peso in deficit o surplus.'; return p; }
  if (!base.ok || !z || !(z.kcal > 0)) { p.why = 'Per confrontare le date servono un piano e un consumo stimato disponibili.'; return p; }
  if (p.unknownTarget) { p.why = p.unknownTarget + (p.unknownTarget === 1 ? ' giorno' : ' giorni') + ' del periodo non hanno un obiettivo di calorie: non posso rifare il percorso in modo coerente.'; return p; }
  var itDay = function (d) { var q = d.split('-'); return (+q[2]) + ' ' + ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'][+q[1] - 1]; };
  var acc = weighIns(ctx, asOf).acc, startWeights = acc.filter(function (x) { return x.d === from; });
  var near = startWeights.length ? [] : acc.filter(function (x) { return x.d > from && dDiff(from, x.d) <= 7; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  var profW = versions.length && from === versions[0].from && ctx.profile && +ctx.profile.weight;
  /* lo stesso peso di partenza del piano, della linea «Piano» nel grafico e di «kg dal …» nella tendenza */
  var planStart = +g.startWeight > 0 && g.startDate === from ? +g.startWeight : null;
  var initial = planStart || (startWeights.length ? startWeights[0].w : near.length ? near[0].w : profW);
  if (!(initial > 0) || !isFinite(initial)) { p.why = 'Manca una pesata vicino all’inizio del piano (il ' + itDay(from) + ' o nei 7 giorni dopo): senza un peso di partenza non posso rifare il percorso.'; return p; }
  // Profile weight is the declared starting weight, not a later measurement silently moved to the start.
  p.initialWeight = initial; p.initialOrigin = planStart ? 'peso di partenza del piano' : startWeights.length ? 'pesata di inizio percorso' : near.length ? 'prima pesata dopo l’inizio, il ' + itDay(near[0].d) : 'peso iniziale dichiarato nel profilo';
  if ((p.goalWeight - initial) * dir <= 0) { p.why = 'Il peso iniziale è già oltre il traguardo nella direzione del piano.'; return p; }
  if (p.rows.some(function (x) { return x.B == null; })) { p.why = 'Per alcuni giorni del periodo manca la stima del consumo: non posso rifare il percorso giorno per giorno.'; return p; }
  var slope = base.perKg || 0, Jp = v.tdee && v.tdee.mode === 'manuale_fisso' ? null : jobSteps(ctx, asOf, base.W);
  function run(rho) {
    var wp = initial, wr = initial, cp = null, cr = null, rr = rho !== K.RHO && base.rhoK && base.rhoK[rho] ? base.rhoK[rho] / base.k : 1;
    p.rows.forEach(function (x) {
      var bp = rr * (x.B + slope * (wp - x.W)), br = rr * (x.B + slope * (wr - x.W));
      wp -= (bp - (1 - K.TEF) * x.target) / (rho * rs);
      wr -= (br - (1 - K.TEF) * x.intake) / (rho * rs);
      if (cp == null && (wp - p.goalWeight) * dir >= 0) cp = x.d;
      if (cr == null && (wr - p.goalWeight) * dir >= 0) cr = x.d;
    });
    var futureFrom = dAdd(end, 1), futureB = base.Bh, refW = base.W;
    function arrive(w) {
      var n = arrival({ w0: w, B0: rr * (futureB + slope * (w - refW)), perKg: rr * slope, I: z.kcal, rho: rho * rs, step: Jp ? function (t) { var d = dAdd(futureFrom, t), x = 0; Jp.forEach(function (j) { if (j.d <= d) x = j.delta; }); return rr * base.k * x; } : null }, p.goalWeight, dir, K.ARR_MAX);
      return n == null ? null : dAdd(futureFrom, n);
    }
    var planned = cp || arrive(wp), recorded = cr || arrive(wr);
    return { planned: planned, recorded: recorded, shift: planned && recorded ? dDiff(planned, recorded) : null,
      weightPlanned: wp, weightRecorded: wr, futureFrom: futureFrom, plannedPast: !!cp, recordedPast: !!cr };
  }
  var rs = rhoScale(dir);
  p.comparison = run(K.RHO);
  if (p.comparison.shift == null) p.why = p.comparison.why || 'Con l’obiettivo di calorie attuale la simulazione non arriva a ' + nf(p.goalWeight, 1) + ' kg entro tre anni, quindi non c’è una data da confrontare.';
  p.sensitivity = [K.RHO_LO, K.RHO_HI].map(function (rho) { var r = run(rho); return { rho: rho, shift: r.shift == null ? null : r.shift }; });
  return p;
}
M.planImpact = planImpact;

