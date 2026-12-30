/* ---------- ambito del piano automatico (sezione 7) ---------- */
function scopeCheck(profile, W) {
  var p = profile || {}, sc = p.scope || {}, why = [];
  if (p.age != null && p.age < 18) why.push('età sotto i 18 anni');
  if (sc.gravidanza) why.push('gravidanza');
  if (sc.allattamento) why.push('allattamento');
  if (sc.disturbi) why.push('disturbi alimentari dichiarati');
  if (sc.condizioni) why.push('condizioni o terapie che cambiano liquidi, appetito o metabolismo');
  if (p.heightCm > 0 && W > 0) { var bmi = W / Math.pow(p.heightCm / 100, 2); if (bmi < 18.5) why.push('BMI ' + nf(bmi, 1) + ' sotto 18,5'); }
  return { ok: !why.length, why: why };
}
M.scopeCheck = scopeCheck;

/* ritmi predefiniti: % del peso a settimana. Scelte del prodotto: con una data o un deficit scritto da te contano quelli. */
var PACE = { cut: { graduale: 0.25, standard: 0.5, rapido: 0.75 }, surplus: { graduale: 0.1, standard: 0.25, rapido: 0.5 } };
M.PACE = PACE;

/* ---------- data tenuta dal piano ----------
   Il ritmo scelto fissa una data di arrivo. Da lì in poi ogni revisione chiede: quanti kg mancano, quanti giorni
   mancano, quanto serve al giorno? Così, se il corpo risponde più o meno del previsto, si spostano di poco le calorie e
   non la data. Il ritmo può allontanarsi da quello scelto al massimo di K.HOLD (30%) o di K.HOLD_KCAL (100 kcal), quello
   che è di più: se non basta, la data si sposta del minimo che serve e il piano lo dice.
   Quando al ritmo scelto mancano meno di K.HOLD_END giorni le calorie restano ferme fino alla data (se passa senza
   arrivo, le revisioni ripartono, altrimenti il piano resterebbe bloccato a un passo dall'obiettivo): qualche etto di oscillazione della
   bilancia sposterebbe molto il conto e di niente l'arrivo. */
/* nessun limite di ritmo: conta quello che scegli e come risponde il peso. L'unico fermo è K.AUTO_MIN: sotto, l'app da sola
   non scende (un valore più basso si scrive a mano e viene usato così com'è) */
function gapLimit(R, dir) {
  return dir < 0 ? Math.max(0, R - K.AUTO_MIN) : 10000 - R;
}
/* gap0: kcal fra consumo e calorie al ritmo scelto (già dentro i limiti); left: giorni alla data tenuta (null = nessuna) */
function holdGap(q) {
  var perKg = K.RHO * rhoScale(q.dir) / (1 - K.TEF), rem = Math.abs(q.goal - q.W), g0 = q.gap0, left0 = rem * perKg / g0, room = Math.max(K.HOLD * g0, K.HOLD_KCAL);
  var most = Math.max(g0, Math.min(g0 + room, gapLimit(q.R, q.dir))), least = Math.max(0.4 * g0, g0 - room);
  if (q.left > 0) {
    var need = rem * perKg / q.left;
    if (need >= least && need <= most) return { gap: need, left: q.left, left0: left0, moved: false };
    /* poco oltre il margine: il ritmo si ferma al limite e la data si sposta solo dei giorni che servono */
    var g = need > most ? (need <= g0 + 2 * room && most > g0 ? most : null) : need >= g0 - 2 * room ? least : null;
    if (g) return { gap: g, left: Math.max(1, Math.ceil(rem * perKg / g)), left0: left0, moved: true };
  }
  return { gap: g0, left: Math.max(1, Math.ceil(left0)), left0: left0, moved: q.left != null };
}
M.holdGap = holdGap;
/* la data tenuta vale solo per lo stesso obiettivo e lo stesso ritmo: se li cambi, si riparte da una data nuova */
function holdKey(goal) { return [goal.phase, +goal.goalWeight, goal.paceMode || 'standard', goal.paceMode === 'kcal' ? +goal.kcalDelta : ''].join('|'); }
function holdDateOf(ctx, v, at, gapNow, dir) {
  var g = v.goal || {}, z = v.resolved, h = z && z.hold, key = holdKey(g);
  /* versione nuova con stesso obiettivo e stesso ritmo (per esempio cambi solo i macro): eredita la data della precedente */
  if (!h) for (var vs = ctx.versions || [], i = vs.indexOf(v) - 1; i >= 0 && holdKey(vs[i].goal || {}) === key; i--) if (vs[i].resolved && vs[i].resolved.hold) { h = vs[i].resolved.hold; break; }
  if (h && h.key === key && dValid(h.date)) return h.date;
  /* piani nati prima della data tenuta: la data che il loro ritmo dava il giorno in cui sono partiti */
  if (!(v.from < at)) return null;
  var W0 = ctx.weightAt(v.from), gap = z && z.R > 0 && z.kcal > 0 && (z.R - z.kcal) * -dir > 20 ? Math.abs(z.R - z.kcal) : gapNow;
  if (!(W0 > 0) || (+g.goalWeight - W0) * dir <= 0) return null;
  return dAdd(v.from, Math.min(K.ARR_MAX, Math.ceil(Math.abs(+g.goalWeight - W0) * K.RHO * rhoScale(dir) / (1 - K.TEF) / gap)));
}

/* ---------- versione attiva a una data ---------- */
function versionAt(versions, d, knownBy) {
  var v = null;
  (versions || []).forEach(function (x) {
    if (x.status !== 'attiva' || !x.from || x.from > d) return;
    if (knownBy && x.created && x.created.slice(0, 10) > knownBy) return;
    if (!v || x.from > v.from || (x.from === v.from && (x.created || '') >= (v.created || ''))) v = x;
  });
  return v;
}
M.versionAt = versionAt;

/* ---------- budget settimanale: una sola autorità per la somma, giorni bloccati, resto a maggiori resti ---------- */
/* budget settimanale: i giorni bloccati restano come sono, gli altri si dividono il resto in proporzione ai pesi.
   Limiti per giorno: bounds {lo, hi} uguali per tutti, oppure lo/hi su ogni giorno. Se il resto non sta nei limiti:
   «conflitto», e i giorni liberi restano al loro valore senza blocchi (nessun taglio oltre il limite, nessun debito). */
function weekBudget(total, days, bounds) {
  var lockS = 0, free = [], out = days.map(function (x) {
    var lo = x.lo != null ? x.lo : bounds && bounds.lo != null ? bounds.lo : 0, hi = x.hi != null ? x.hi : bounds && bounds.hi != null ? bounds.hi : Infinity;
    return { d: x.d, v: x.locked != null ? x.locked : null, locked: x.locked != null, w: x.w > 0 ? x.w : 1, lo: Math.ceil(lo), hi: Math.floor(hi) };
  });
  out.forEach(function (x, i) { if (x.locked) lockS += x.v; else free.push(i); });
  var resid = total - lockS, target = Math.round(resid);
  var sLo = free.reduce(function (a, i) { return a + out[i].lo; }, 0), sHi = free.reduce(function (a, i) { return a + out[i].hi; }, 0);
  var sw0 = days.reduce(function (a, x) { return a + (x.w > 0 ? x.w : 1); }, 0);
  /* in conflitto: i giorni liberi tengono la loro parte del budget senza blocchi */
  var plain = function () { free.forEach(function (i) { out[i].v = Math.round(total * out[i].w / sw0); }); return out.reduce(function (a, x) { return a + x.v; }, 0); };
  var lohi = function () { var a = nf(sLo), b = sHi === Infinity ? '∞' : nf(sHi); return a + '–' + b; };
  if (!free.length) return Math.abs(resid) <= 1 ? { status: 'ok', days: out, resid: 0, sum: lockS } : { status: 'conflitto', days: out, resid: resid, lockS: lockS, sum: lockS, gap: lockS - total, msg: 'tutti i giorni sono bloccati e la somma (' + nf(lockS) + ' kcal) differisce di ' + nf(-resid) + ' kcal dal budget settimanale (' + nf(total) + ')' };
  if (target < sLo || target > sHi || free.some(function (i) { return out[i].lo > out[i].hi; })) {
    var sum = plain();
    return { status: 'conflitto', days: out, resid: resid, lockS: lockS, nFree: free.length, sum: sum, gap: sum - total, lockRange: [total - sHi, total - sLo],
      msg: resid <= 0 ? 'i giorni bloccati sommano ' + nf(lockS) + ' kcal, già più del budget della settimana (' + nf(total) + ' kcal): per gli altri ' + free.length + ' giorni non resta niente'
        : 'i giorni bloccati sommano ' + nf(lockS) + ' kcal: per gli altri ' + free.length + ' giorni restano ' + nf(resid) + ' kcal (' + nf(resid / free.length) + ' al giorno), fuori dai limiti per giorno (insieme ' + lohi() + ' kcal)' };
  }
  /* La somma delle quote limitate è monotona. Una scala comune evita di bloccare troppo presto minimi e massimi. */
  var loScale = target / free.reduce(function (a, i) { return a + out[i].w; }, 0);
  function share(i, scale) { var x = out[i]; return clamp(x.w * scale, x.lo, x.hi); }
  if (free.some(function (i) { return share(i, loScale) !== loScale * out[i].w; })) {
    var hiScale = target / Math.min.apply(null, free.map(function (i) { return out[i].w; }));
    loScale = 0;
    for (var it = 0; it < 52; it++) {
      var scale = (loScale + hiScale) / 2;
      var allocated = free.reduce(function (a, i) { return a + share(i, scale); }, 0);
      if (allocated <= target) loScale = scale; else hiScale = scale;
    }
  }
  var s = 0, fractions = {};
  free.forEach(function (i) { var v = share(i, loScale); out[i].v = Math.floor(v); fractions[i] = v - out[i].v; s += out[i].v; });
  free.filter(function (i) { return out[i].v < out[i].hi; })
    .sort(function (a, b) { return fractions[b] - fractions[a] || a - b; })
    .slice(0, target - s).forEach(function (i) { out[i].v++; });
  return { status: 'ok', days: out, resid: resid, sum: out.reduce(function (a, x) { return a + x.v; }, 0) };
}
M.weekBudget = weekBudget;

/* ===================== scenari e previsioni =====================
   Simulazione giorno per giorno, coerente con il resto del motore:
     consumo(giorno) = B0 + perKg × (peso − peso iniziale) + 10% × calorie dello scenario
     peso(domani)    = peso(oggi) − (consumo − calorie) ÷ ρ
   B0 = consumo senza digestione con le abitudini attuali; perKg = quanto cambiano riposo e attività per kg.
   Nessuna probabilità: gli intervalli vengono dall'incertezza del consumo (k ± 1 deviazione) e del livello di partenza
   della tendenza (± il suo errore, registro: livello); separatamente, la sensibilità a ρ (5.000 e 9.400 kcal/kg).
   Non quantificati: giorni diversi dallo scenario, errori del diario, acqua. Oltre 84 giorni la previsione non è disponibile. */
/* o.step(t): quanto cambia il consumo al giorno t per un lavoro già in programma (jobSteps); assente nella maggior parte dei casi */
/* con o.ad (quota di adattamento già avvenuta) il consumo segue anche l'adattamento atteso; senza, resta quello di o.B0 */
function simulate(o) {
  var w = o.w0, out = [w], rho = o.rho || K.RHO, a = o.ad, m = 1;
  for (var t = 0; t < o.days; t++) {
    var I = typeof o.I === 'function' ? o.I(t, w) : o.I;
    var B = (o.B0 + (o.step ? o.step(t) : 0) + (o.perKg || 0) * (w - o.w0)) * m, C = B + K.TEF * I;
    w = w - (C - I) / rho; out.push(w);
    if (a != null) { a = adaptStep(a, I, B); m = (1 - a) / (1 - o.ad); }
  }
  return out;
}
function arrival(o, goal, dir, maxDays) {
  var s = simulate({ w0: o.w0, B0: o.B0, perKg: o.perKg, I: o.I, rho: o.rho, ad: o.ad, step: o.step, days: maxDays });
  for (var k = 1; k < s.length; k++) if ((s[k] - goal) * dir >= 0) return k;
  return null;
}
/* Inversa della ricorrenza di simulate per un introito costante, senza simulare l'intera serie a ogni tentativo. */
function requiredIntake(o, goal, days) {
  if (!(days > 0) || !isNum(days) || !isNum(goal)) return null;
  if (o.step) { var es = 0, en = Math.ceil(days); for (var et = 0; et < en; et++) es += o.step(et); return requiredIntake(Object.assign({}, o, { B0: o.B0 + es / en, step: null }), goal, days); }
  /* con l'adattamento atteso: consumo medio del periodo, che dipende dalle calorie stesse (pochi passi bastano) */
  if (o.ad != null && o.B0 > 0) {
    var base = { w0: o.w0, B0: o.B0, perKg: o.perKg, rho: o.rho }, I = requiredIntake(base, goal, days), q = days / KF.ADAPT_DAYS, part = 1 - (1 - Math.exp(-q)) / q;
    for (var i = 0; i < 4; i++) {
      var a1 = KF.ADAPT * clamp(1 - (1 - K.TEF) * I * (1 - o.ad) / o.B0, -0.6, 0.7), m = 1 - (a1 - o.ad) / (1 - o.ad) * part;
      I = requiredIntake({ w0: o.w0, B0: o.B0 * m, perKg: (o.perKg || 0) * m, rho: o.rho }, goal, days);
    }
    return I;
  }
  var rho = o.rho || K.RHO, slope = (o.perKg || 0) / rho;
  var time = !slope ? Math.ceil(days) : slope < 1 ? -Math.expm1(Math.ceil(days) * Math.log1p(-slope)) / slope : (1 - Math.pow(1 - slope, Math.ceil(days))) / slope;
  return time > 0 ? clamp((o.B0 + (goal - o.w0) * rho / time) / (1 - K.TEF), 0, 10000) : null;
}
M.simulate = simulate; M.arrival = arrival; M.requiredIntake = requiredIntake; M.weightBand = weightBand;

/* scenario di arrivo con intervallo dal consumo, dal livello di partenza e dall'energia per kg */
/* Ogni fonte d'incertezza è provata a una deviazione: consumo (fattore personale), livello del peso di partenza ed
   energia per kg (5.000 e 9.400 kcal/kg sono circa due deviazioni: conta metà dello spostamento). Con il filtro
   calibrato l'energia per kg è accoppiata al consumo: con 5.000 kcal/kg anche il mantenimento ricavato dalle pesate
   è diverso (base.rhoK), quindi i due effetti in parte si compensano. Gli spostamenti si combinano in quadratura e
   la fascia è il valore centrale ± due deviazioni (circa 95%, se le ipotesi del modello reggono). */
/* piano che si aggiorna: quando il peso cambia, cambia anche il mantenimento (perKg kcal per kg) e la revisione
   settimanale sposta le calorie della stessa quantità, così deficit o surplus restano quelli del ritmo scelto. Con un
   piano manuale le calorie restano fisse e il ritmo si attenua da solo. */
function scenarioOf(base, I, m, e, rho) {
  var r = base.rhoK && rho !== K.RHO && base.rhoK[rho] ? base.rhoK[rho] : 1, sc = base.rhoScale || 1, w0 = base.w0, pk = base.perKg || 0;
  var dw = base.rhoW && rho !== K.RHO && isFinite(base.rhoW[rho]) ? base.rhoW[rho] : 0;
  var In = base.closed && typeof I === 'number' ? function (t, w) { return I + pk * (w - w0) / (1 - K.TEF); } : I;
  return { w0: base.w0 + e + dw, B0: base.B0 * m * r, perKg: base.perKg * m * r, I: In, rho: rho * sc, step: base.step ? function (t) { return base.step(t) * m * r; } : null };
}
/* fonti d'incertezza a una deviazione, indipendenti fra loro: (1) consumo, con lo spostamento del livello che il filtro
   gli associa (correlazione c); (2) la parte del livello non spiegata dal consumo, se·√(1−c²); (3) energia per kg.
   Con c = 0 sono le tre voci separate di prima. */
function shiftsOf(base) {
  var f = base.kSDrel || 0, se = base.se || 0, c = Math.max(-1, Math.min(1, base.corr || 0));
  return { f: f, eK: c * se, eL: se * Math.sqrt(Math.max(0, 1 - c * c)) };
}
function spreadOf(central, pairs) {
  var early = 0, late = 0, open = false;
  pairs.forEach(function (p) { [p[0], p[1]].forEach(function (x) { if (x == null) { open = true; return; } var d = (x - central) * p[2]; if (d < 0) early += d * d; else late += d * d; }); });
  return { early: 2 * Math.sqrt(early), late: 2 * Math.sqrt(late), open: open };
}
/* Con il piano che si aggiorna (revisioni automatiche) un errore del consumo non dura: le pesate lo rivelano e le
   calorie vengono corrette, al massimo REV_MAX kcal per revisione. In questo caso l'incertezza del consumo e dell'energia
   per kg conta solo per i primi K.LEARN_DAYS giorni (tempo tipico perché il calcolo se ne accorga e il piano lo
   corregga a passi); dopo, lo
   scostamento accumulato resta ma non cresce. Con un piano manuale (calorie fisse) l'errore cresce per tutta la durata. */
function weightBand(base, I, days) {
  var sh = shiftsOf(base), f = sh.f, cl = base.closed ? Math.min(days, K.LEARN_DAYS) : days;
  var at = function (m, e, rho, n) { return simulate(Object.assign(scenarioOf(base, I, m, e, rho), { days: n }))[n]; };
  var c = at(1, 0, K.RHO, days), cc = at(1, 0, K.RHO, cl);
  var s = spreadOf(cc, [[at(1 + f, sh.eK, K.RHO, cl), at(Math.max(.1, 1 - f), -sh.eK, K.RHO, cl), 1], [cc + sh.eL, cc - sh.eL, 1], [at(1, 0, K.RHO_LO, cl), at(1, 0, K.RHO_HI, cl), 0.5]]);
  return { c: c, lo: c - s.early, hi: c + s.late, closed: !!base.closed };
}
M.scenarioOf = scenarioOf;

/* ---------- arrivo con il piano seguito ogni giorno ----------
   La data centrale è il calcolo pulito: ogni giorno mangi le calorie del piano, il peso si muove del bilancio e, quando
   una revisione è dovuta, le calorie cambiano con le stesse regole dell'app (ritmo o data scelti, soglia, passo massimo,
   limiti). Il margine risponde a una sola domanda: seguendo il piano, quanto può spostarsi quel giorno? Il percorso è
   rifatto PATHS.n volte; ogni volta il corpo è un po' diverso dalla stima (consumo, peso di partenza, energia per kg,
   entro le incertezze di oggi), la bilancia oscilla come la tua, il consumo stimato si corregge con le pesate con gli
   stessi pesi del filtro e le calorie seguono. Un errore del mantenimento quindi non dura per tutto il percorso: dura
   finché le pesate non lo rivelano. Con calorie fisse (piano manuale, «se mantieni la media») le revisioni non ci sono e
   il margine resta più largo. from–to contiene 8 percorsi su 10; wide 19 su 20.
   I numeri casuali hanno un seme fisso: stessi dati, stessa data. */
var PATHS = { n: 240, loose: 0.25, rough: 42, sharp: 28, slack: 1.5, few: 60, lo: 0.10, hi: 0.90, wideLo: 0.025, wideHi: 0.975, eat: 150 };
M.PATHS = PATHS;
/* calorie che una revisione sceglierebbe: stesse formule e stessi limiti di resolveVersion, senza messaggi.
   left = giorni alla data tenuta (o alla data scelta con mode 'data'); torna anche la data tenuta aggiornata */
function targetIntake(q) {
  var tef = 1 - K.TEF, rho = K.RHO * rhoScale(q.dir), R = q.B / tef, pace = PACE[q.phase] || {}, T, left = null, left0 = null;
  var limit = function (t) { return q.dir < 0 ? Math.max(t, K.AUTO_MIN) : Math.min(t, 10000); };
  if (q.mode === 'data' && q.left > 0) T = limit(requiredIntake({ w0: q.W, B0: q.B, perKg: q.perKg, rho: rho, ad: q.ad }, q.goal, q.left));
  else {
    T = limit(q.mode === 'kcal' ? R + q.dir * q.kcalDelta / tef : R + q.dir * ((pace[q.mode] || pace.standard) / 100 * q.W / 7) * rho / tef);
    if (q.mode !== 'data' && Math.abs(T - R) > 1) { var h = holdGap({ R: R, W: q.W, goal: q.goal, dir: q.dir, gap0: Math.abs(T - R), left: q.left }); T = R + q.dir * h.gap; left = h.left; left0 = h.left0; }
  }
  return { T: Math.round(T / 10) * 10, left: left, left0: left0 };
}
M.targetIntake = targetIntake;
/* numeri normali con seme fisso, preparati una volta sola */
var NORM = null, NMASK = 65535;
function normals() {
  if (NORM) return NORM;
  var u = rng(20260907), i; NORM = new Float64Array(NMASK + 1);
  for (i = 0; i < 50; i++) u();
  for (i = 0; i <= NMASK; i += 2) { var a = Math.sqrt(-2 * Math.log(Math.max(1e-12, u()))), b = 2 * Math.PI * u(); NORM[i] = a * Math.cos(b); NORM[i + 1] = a * Math.sin(b); }
  return NORM;
}
/* inversa della normale (Acklam): distribuisce in modo regolare le condizioni di partenza dei percorsi */
function invNorm(q) {
  var A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  var C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], t, r;
  if (q > 0.97575) return -invNorm(1 - q);
  if (q < 0.02425) { t = Math.sqrt(-2 * Math.log(q)); return (((((C[0] * t + C[1]) * t + C[2]) * t + C[3]) * t + C[4]) * t + C[5]) / ((((D[0] * t + D[1]) * t + D[2]) * t + D[3]) * t + 1); }
  t = q - 0.5; r = t * t; return (((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * t / (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1);
}
function quantile(a, q) { var i = (a.length - 1) * q, l = Math.floor(i), h = Math.ceil(i); return a[l] === a[h] ? a[l] : a[l] + (a[h] - a[l]) * (i - l); }
/* sim: partenza e consumo (forecastOf); I: calorie di oggi; pol: regole delle revisioni (null = calorie fisse);
   fl: stato del filtro { P, water, weigh, next(i) }; goal può mancare (mantenimento): allora contano solo i pesi ai marks */
function planPaths(sim, I, pol, fl, goal, dir, from, marks, few) {
  var tef = 1 - K.TEF, sc = sim.rhoScale || 1, rho0 = K.RHO * sc, B0 = sim.B0, pk = sim.perKg || 0, w0 = sim.w0, seek = dir !== 0 && goal > 0, maxM = marks && marks.length ? Math.max.apply(null, marks) : 0;
  var closed = !!pol, f = sim.kSDrel || 0, water = fl && fl.water > 0 ? fl.water : KF.WATER, u0 = water * water / (1 - KF.PHI * KF.PHI);
  /* X[t]: consumo in più (o in meno) quel giorno per un lavoro che comincia o finisce; sempre zero se non ce n'è */
  var X = sim.step ? (function () { var a = [0], n = Math.max(seek ? K.ARR_MAX : 0, maxM); for (var q = 1; q <= n; q++) a.push(sim.step(q - 1)); return a; })() : null, xt = function (t) { return X ? X[t < X.length ? t : X.length - 1] : 0; };
  var Bof = function (w, t) { return B0 + xt(t) + pk * (w - w0); };
  /* una revisione è possibile da 7 giorni dopo l'ultima; stesse soglie, stesso passo e stessa data tenuta di planRevision.
     st = { T: calorie, last: giorno dell'ultima revisione, hold: giorno della data tenuta } */
  var revise = function (st, k, w, t, sdk, a) {
    var R = k * Bof(w, t) / tef, end = pol.mode === 'data' ? pol.endIn : st.hold;
    var q = targetIntake({ B: k * Bof(w, t), ad: a, perKg: k * pk, W: w, goal: goal, dir: dir, phase: pol.phase, mode: pol.mode, kcalDelta: pol.kcalDelta, left: end != null ? end - t : null });
    var dk = q.T - st.T, wrong = dir < 0 ? st.T >= R : st.T <= R;
    if (!wrong && q.left0 != null && q.left0 < K.HOLD_END && !(end != null && end <= t)) return;
    if (!wrong && pol.mode === 'data' && end <= t) return;
    if (!dk || Math.abs(dk) < Math.max(revMin(R, st.T), K.REV_SD * sdk * R / k)) return;
    st.T = wrong || Math.abs(dk) <= K.REV_MAX ? q.T : st.T + (dk > 0 ? K.REV_MAX : -K.REV_MAX); st.last = t; if (q.left != null) st.hold = t + q.left;
  };
  var reached = function (w) { return seek && (goal - w) * dir < K.REACH; };
  /* percorso centrale, senza sorprese */
  var start = function () { return { T: I, last: closed ? -pol.since : 0, hold: closed && pol.hold > 0 ? pol.hold : null }; }, st = start(), L = w0, path = [w0], kcal = [I], c = null, H = Math.max(seek ? K.ARR_MAX : 0, maxM), t;
  var P = fl && fl.P ? fl.P.map(function (r) { return r.slice(); }) : [[Math.pow(sim.se || 0, 2), (sim.corr || 0) * f * (sim.se || 0), 0], [(sim.corr || 0) * f * (sim.se || 0), f * f, 0], [0, 0, u0]];
  var P0 = P.map(function (r) { return r.slice(); }), rhoSD = sim.rhoK ? Math.abs(sim.rhoK[K.RHO_HI] - sim.rhoK[K.RHO_LO]) / 4 : 0, pend = 0, nx = [], i;
  for (t = 1; t <= 90; t++) { nx[t] = fl && fl.next ? fl.next(t) : { k: 0, L: 0 }; pend += nx[t].k; }
  var snap = {}, G = [], sdk = [Math.sqrt(P[1][1] + rhoSD * rhoSD + pend)], due = 0, wp = fl && fl.weigh > 0 ? clamp(fl.weigh, 1 / 7, 1) : 1;
  /* guadagni e incertezza del filtro nei giorni che verranno: dipendono da quanto spesso ti pesi, non dai valori */
  var gain = function (t) {
    var a = Bof(path[t - 1] != null ? path[t - 1] : L, t) / rho0, n = nx[t] || { k: 0, L: 0 };
    var p00 = P[0][0] - 2 * a * P[0][1] + a * a * P[1][1] + Math.pow(tef * KF.SD_I / rho0, 2) + n.L, p01 = P[0][1] - a * P[1][1], p02 = KF.PHI * (P[0][2] - a * P[1][2]), p11 = P[1][1] + KF.DRIFT * KF.DRIFT + n.k, p12 = KF.PHI * P[1][2], p22 = KF.PHI * KF.PHI * P[2][2] + water * water;
    pend = Math.max(0, pend - n.k); due += wp; G[t] = null;
    if (due >= 1 - 1e-9) {
      due -= 1; var S = p00 + p22 + 2 * p02 + 0.01, h0 = p00 + p02, h1 = p01 + p12, h2 = p02 + p22; G[t] = [h0 / S, h1 / S, h2 / S];
      p00 -= h0 * h0 / S; p01 -= h0 * h1 / S; p02 -= h0 * h2 / S; p11 -= h1 * h1 / S; p12 -= h1 * h2 / S; p22 -= h2 * h2 / S;
    }
    P = [[p00, p01, p02], [p01, p11, p12], [p02, p12, p22]]; sdk[t] = Math.sqrt(Math.max(0, p11) + rhoSD * rhoSD + pend);
  };
  /* adattamento già avvenuto (ad0) e quello che manca. Chi consuma meno della stima ha anche uno squilibrio più piccolo, quindi si
     è adattato di meno: ogni percorso parte dalla sua quota (slopeA), non da quella media */
  var ad0 = sim.ad || 0, adj = 1 / (1 - ad0), ac = ad0, mc = 1, gapA = B0 > 0 ? clamp(1 - tef * I * (1 - ad0) / B0, -0.6, 0.7) : 0;
  var slopeA = gapA * ad0 > 0 ? clamp(ad0 / (KF.ADAPT * gapA), 0, 1) * KF.ADAPT * (1 - gapA) : 0;
  for (t = 1; t <= H; t++) {
    gain(t); var bc = Bof(L, t) * mc; L += (tef * st.T - bc) / rho0; path.push(L); ac = adaptStep(ac, st.T, bc); mc = (1 - ac) * adj;
    if (c == null && reached(L)) { c = t; H = Math.min(H, Math.max(maxM, Math.ceil(3.5 * t) + 90)); }
    if (c != null && t >= maxM) break;
    if (closed && c == null && t - st.last >= K.REV_EVERY) revise(st, mc, L, t, sdk[t], ac);
    kcal.push(st.T); if (c == null && t % 7 === 0) snap[t] = { w: L, T: st.T, last: st.last, hold: st.hold, P: P, ad: ac };
  }
  for (t = path.length; t <= H; t++) { path[t] = path[t - 1]; gain(t); path.length = t; }
  var out = { days: c, path: c != null ? path.slice(0, Math.max(c, maxM) + 1) : path.slice(0, maxM + 1), kcal: kcal, closed: closed, arr: [], marks: {} };
  /* percorsi: condizioni di partenza distribuite in modo regolare (successione R4), rumore giornaliero dal seme fisso */
  var Z = normals(), N = few || (H > 400 ? Math.round(PATHS.n / 2) : PATHS.n), wM = {}, k0s = [], rs = [], l00 = Math.sqrt(Math.max(0, P0[0][0])), l10 = l00 > 0 ? P0[0][1] / l00 : 0, l20 = l00 > 0 ? P0[0][2] / l00 : 0, l11 = Math.sqrt(Math.max(0, P0[1][1] - l10 * l10)), l21 = l11 > 0 ? (P0[1][2] - l10 * l20) / l11 : 0, l22 = Math.sqrt(Math.max(0, P0[2][2] - l20 * l20 - l21 * l21));
  (marks || []).forEach(function (m) { wM[m] = []; });
  /* per giorno: movimento lento del consumo e del livello, guadagni del filtro */
  var dK = new Float64Array(H + 1), dL = new Float64Array(H + 1), g0 = new Float64Array(H + 1), g1 = new Float64Array(H + 1), g2 = new Float64Array(H + 1), cB = B0 - pk * w0, phi = KF.PHI, eat = PATHS.eat;
  for (t = 1; t <= H; t++) { dK[t] = Math.sqrt(KF.DRIFT * KF.DRIFT + (nx[t] ? nx[t].k : 0)); dL[t] = nx[t] && nx[t].L ? Math.sqrt(nx[t].L) : 0; if (G[t]) { g0[t] = G[t][0]; g1[t] = G[t][1]; g2[t] = G[t][2]; } }
  for (i = 0; i < N; i++) {
    var z = [0.8566748838545029, 0.733891856627126, 0.6287067210378087, 0.5385972572236101].map(function (g) { return invNorm(clamp((0.5 + (i + 1) * g) % 1, 0.0005, 0.9995)); });
    var zr = clamp(z[3], -2.4, 2.4), side = zr < 0 ? K.RHO_LO : K.RHO_HI, fr = Math.abs(zr) / 2, rho = (K.RHO + fr * (side - K.RHO)) * sc;
    var l = w0 + l00 * z[0] + (sim.rhoW ? fr * sim.rhoW[side] : 0), k = Math.max(0.3, 1 + l10 * z[0] + l11 * z[1] + (sim.rhoK ? fr * (sim.rhoK[side] - 1) : 0)), u = l20 * z[0] + l21 * z[1] + l22 * z[2];
    var x0 = w0, x1 = 1, x2 = 0, hit = null, j = i * 271, ai = ad0 + slopeA * (1 - 1 / k), aj = 1 / (1 - ai), mi = 1; st = start(); k0s.push(k); rs.push(rho);
    for (t = 1; t <= H; t++) {
      if (hit == null) {
        var ct = X ? cB + xt(t) : cB, bi = k * mi * (ct + pk * l); l += (tef * (st.T + eat * Z[j & NMASK]) - bi) / rho + dL[t] * Z[(j + 3) & NMASK];
        x0 += (tef * st.T - x1 * mi * (ct + pk * x0)) / rho0; k += dK[t] * Z[(j + 1) & NMASK]; ai = adaptStep(ai, st.T, bi); mi = (1 - ai) * aj;
        u = phi * u + water * Z[(j + 2) & NMASK]; x2 *= phi;
        if (G[t]) { var y = l + u - x0 - x2; x0 += g0[t] * y; x1 += g1[t] * y; if (x1 < 0.3) x1 = 0.3; x2 += g2[t] * y; }
      }
      j += 4;
      if (hit == null && reached(x0)) hit = t;
      if (wM[t]) wM[t].push(l);
      if (hit != null && t >= maxM) break;
      if (closed && hit == null && t - st.last >= K.REV_EVERY) revise(st, x1 * mi, x0, t, sdk[t], ai);
    }
    out.arr.push(hit == null ? Infinity : hit);
  }
  var up = function (a, b) { return a - b; };
  for (var m in wM) if (wM[m].length) { var ws = wM[m].sort(up); out.marks[m] = { c: path[m], lo: Math.min(path[m], quantile(ws, PATHS.lo)), hi: Math.max(path[m], quantile(ws, PATHS.hi)) }; }
  /* quanto della dispersione viene da ogni causa (quadrato della correlazione fra percorsi) */
  var fin = out.arr.map(function (v) { return Math.min(v, H); }), r2 = function (b) { var ma = avg(fin), mb = avg(b), sab = 0, sa = 0, sb = 0; fin.forEach(function (v, q) { sab += (v - ma) * (b[q] - mb); sa += (v - ma) * (v - ma); sb += (b[q] - mb) * (b[q] - mb); }); return sa > 0 && sb > 0 ? sab * sab / sa / sb : 0; };
  out.share = seek ? { consumo: r2(k0s), energia: r2(rs) } : null; out.sorted = out.arr.slice().sort(up); out.snap = snap;
  return out;
}
/* data precisa e margine in date */
/* da quando il margine scende sotto PATHS.sharp giorni, se segui il piano e continui a pesarti come adesso: la stessa simulazione
   rifatta dal punto in cui sarai fra 2, 4, 6… settimane, con l'incertezza che il filtro avrà allora (dipende da quante pesate
   arrivano, non dai loro valori). PATHS.slack rende la promessa prudente, tarato sulle prove. Serve solo se oggi il margine è
   largo; null se non si stringe prima dell'arrivo */
function sharpDay(q, sim, pol, fl, goal, dir, from, width) {
  if (width != null && width <= PATHS.rough) return null;
  var tight = function (t) {
    var a = q.snap[t]; if (!a) return false;
    var f = Math.sqrt(Math.max(0, a.P[1][1])), se = Math.sqrt(Math.max(0, a.P[0][0]));
    var qa = (1 - a.ad) / (1 - (sim.ad || 0)), r = planPaths(Object.assign({}, sim, { step: sim.step ? function (i) { return sim.step(t + i) * qa; } : null, w0: a.w, B0: (sim.B0 + (sim.perKg || 0) * (a.w - sim.w0)) * (1 - a.ad) / (1 - (sim.ad || 0)), perKg: (sim.perKg || 0) * (1 - a.ad) / (1 - (sim.ad || 0)), ad: a.ad, kSDrel: f, se: se, corr: f * se > 0 ? a.P[0][1] / (f * se) : 0 }), a.T,
      pol ? Object.assign({}, pol, { endIn: pol.endIn - t, hold: a.hold != null ? a.hold - t : null, since: t - a.last }) : null,
      { P: a.P, water: fl && fl.water, weigh: fl && fl.weigh, next: fl && fl.next ? function (i) { return fl.next(t + i); } : null }, goal, dir, from, null, PATHS.few);
    var w = quantile(r.sorted, PATHS.hi) - quantile(r.sorted, PATHS.lo);
    return isFinite(w) && w * PATHS.slack <= PATHS.sharp;
  };
  for (var t = 14; t < q.days - 7; t += 14) if (tight(t)) { if (t > 14 && tight(t - 7)) t -= 7; return { days: t, date: dAdd(from, t) }; }
  return null;
}
function planArrival(sim, I, pol, fl, goal, dir, from, marks) {
  var q = planPaths(sim, I, pol, fl, goal, dir, from, marks), a = q.sorted, at = function (p) { var v = quantile(a, p); return isFinite(v) ? v : null; }, c = q.days;
  var o = { I: I, days: c, central: c != null ? dAdd(from, c) : null, far: c != null && c > K.HORIZON && !q.closed, closed: q.closed, path: q.path, kcal: q.kcal, marks: q.marks, share: q.share, kSDrel: sim.kSDrel || 0, se: sim.se || 0, corr: sim.corr || 0, rhoScale: sim.rhoScale || 1, intervalKind: '8_su_10' };
  var lo = at(PATHS.lo), hi = at(PATHS.hi), wl = at(PATHS.wideLo), wh = at(PATHS.wideHi), dn = function (v) { return dAdd(from, Math.max(1, v)); };
  if (c != null) {
    /* nelle prime settimane le correzioni tengono la data un po' meno bene che nei percorsi (acqua e adattamento dopo ogni
       cambio di calorie): il margine dei piani che si correggono è allargato fino a PATHS.loose, tarato sulle prove */
    var lz = q.closed ? 1 + PATHS.loose * clamp(((sim.kSDrel || 0) - 0.06) / 0.05, 0, 1) : 1, ls = function (v) { return v == null ? v : c + (v - c) * lz; };
    lo = ls(lo); hi = ls(hi); wl = ls(wl); wh = ls(wh);
    o.from = dn(Math.min(c, Math.floor(lo != null ? lo : c))); o.to = hi != null ? dn(Math.max(c, Math.ceil(hi))) : null;
    o.wide = { from: dn(Math.min(c, Math.floor(wl != null ? wl : c))), to: wh != null ? dn(Math.max(c, Math.ceil(wh))) : null };
    o.before = dDiff(o.from, o.central); o.after = o.to ? dDiff(o.central, o.to) : null; o.partial = o.to == null; o.sharp = sharpDay(q, sim, pol, fl, goal, dir, from, o.to ? dDiff(o.from, o.to) : null);
  } else { o.from = lo != null ? dn(Math.floor(lo)) : null; o.to = null; o.partial = lo != null; o.why = 'con queste calorie il peso non arriva all\'obiettivo (il consumo scende fino a pareggiare le calorie, oppure servono più di 3 anni)'; }
  o.sens = { from: o.from, to: o.to };
  return o;
}
M.planPaths = planPaths; M.planArrival = planArrival;

