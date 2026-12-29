/* ---------- v2.3: filtro del bilancio energetico ----------
   Stato giornaliero x = [L, k, u]:
     L = peso «di tessuto» (kg); k = fattore personale sul consumo stimato; u = acqua e contenuto intestinale (kg).
     L(t) = L(t−1) + [0,9 · I(t−1) − k · A(t−1)] / rho      (calorie e attività del giorno prima della pesata)
     k(t) = k(t−1) + deriva lenta                            (il consumo può cambiare: adattamento, routine)
     u(t) = phi · u(t−1) + rumore                            (l'acqua di oggi somiglia a quella di ieri)
     pesata = L + u
   Usa tutto lo storico dall'inizio della modalità adattiva, pesando di più i dati recenti (deriva di k).
   Nelle finestre di transizione (TRANS) il livello può spostarsi di più: lo sbalzo di acqua e glicogeno non passa
   per grasso. Dopo una giornata molto sopra il solito le pesate dei giorni seguenti contano meno (cibo e acqua di
   passaggio). Le giornate non complete entrano con la mediana recente e più incertezza. Una pesata molto lontana dalla
   previsione ha peso ridotto, mai scartata in silenzio.
   Oltre alla stima del giorno (filtro, che usa solo i dati fino a quel giorno) calcola la stima «a posteriori» (kS, LS)
   con tutti i dati disponibili oggi: è quella giusta per ricostruire i giorni passati. */
var KF = { ADAPT: 0.155, ADAPT_DAYS: 14, PHASE_K: 0.08, PHASE_DAYS: 42, PHASE_DELAY: 10, DRIFT: 0.0035, PHI: 0.65, WATER: 0.40, WATER_SD: 0.35, WATER_GRID: [0.16, 0.22, 0.30, 0.40, 0.53, 0.70, 0.95], SD_I: 300, SD_IMP: 700, SD_GAP: 4000, GAP_RUN: 3, DIARY_WINDOW: 14, SD_EXC: 500, STRUCT_K: 0.08, GATE: 4, BINGE_KG: 0.6, BINGE_DECAY: 0.5, BINGE_X: 1.3, L0: 0.3, GLY_FRAC: 0.015, GLY_DAYS: 5 };
/* adattamento atteso: chi mangia meno del proprio consumo spende un po' meno anche a parità di peso (un po' di più chi mangia
   di più). a = quota del consumo già persa; va verso KF.ADAPT × squilibrio relativo in circa KF.ADAPT_DAYS giorni (modello di
   Hall: 14% della differenza di calorie, 14 giorni; qui sulle calorie senza digestione). I = calorie del giorno,
   B = consumo senza digestione che contiene già a (registro: adattamento) */
function adaptStep(a, I, B) {
  if (!(B > 0)) return a;
  return a + (KF.ADAPT * clamp(1 - (1 - K.TEF) * I * (1 - a) / B, -0.6, 0.7) - a) / KF.ADAPT_DAYS;
}
M.KF = KF;
function inv3(m) {
  var a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], i = m[2][2];
  var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  if (!(Math.abs(det) > 1e-300)) return null;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
function mm3(A, B) { return [0, 1, 2].map(function (i) { return [0, 1, 2].map(function (j) { return A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; }); }); }
/* Oscillazione personale della bilancia (acqua, sale, intestino): non è uguale per tutti. Per ogni valore di prova il
   filtro dice quanto sono sorprendenti le tue pesate (verosimiglianza delle differenze fra pesata e previsione, con le
   pesate storte limitate a GATE deviazioni); un'ipotesi iniziale attorno a KF.WATER tiene ferma la stima finché le pesate
   sono poche. Chi oscilla poco ottiene prima un consumo preciso; chi oscilla molto ha un margine più onesto. */
function waterOf(ctx, cfg) {
  var key = 'wn:' + cfg.key; if (ctx.memo[key] !== undefined) return ctx.memo[key];
  var best, tot = 0, acc = 0, ll = [], n = 0;
  KF.WATER_GRID.forEach(function (w) {
    var q = kalmanRun(ctx, cfg, K.RHO, w), dev = Math.log(w / KF.WATER) / KF.WATER_SD; n = q.nInn || 0;
    ll.push({ w: w, v: -0.5 * (q.dev || 0) - 0.5 * dev * dev });
  });
  if (n < K.MIN_W) return (ctx.memo[key] = KF.WATER);
  best = Math.max.apply(null, ll.map(function (x) { return x.v; }));
  ll.forEach(function (x) { var q = Math.exp(x.v - best); tot += q; acc += q * Math.log(x.w); });
  return (ctx.memo[key] = Math.exp(acc / tot));
}
M.waterOf = waterOf;
/* ingressi giorno per giorno del filtro (calorie, attività, mediane, giornate abbondanti, copertura del diario): non
   dipendono dalle ipotesi provate (energia per kg, oscillazione della bilancia), quindi si preparano una volta sola */
function kalmanInputs(ctx, cfg, first, to) {
  var key = 'ki:' + cfg.key; if (ctx.memo[key]) return ctx.memo[key];
  var days = dRange(first, to), rows = [], logged = [], hist = [], excess = 0;
  var exc = function (d) { return (ctx.events || []).some(function (e) { return EXCEPT[e.kind] && d >= e.from && d <= (e.to || e.from); }); };
  /* giorni dentro una pausa del diario: sequenze di almeno GAP_RUN giorni consecutivi senza calorie complete,
     riconosciute con i dati disponibili alla data del calcolo (anche il primo giorno della pausa ne fa parte) */
  var its = days.map(function (d) { return intakeOf(ctx.days[d], false); }), gap = {}, run = [];
  var close = function () { if (run.length >= KF.GAP_RUN) run.forEach(function (q) { gap[q] = true; }); run = []; };
  its.forEach(function (it, i) { if (it.usable) close(); else run.push(i); }); close();
  var mid = function (n) { if (!logged.length) return null; var a = logged.slice(-n).sort(function (p, q) { return p - q; }); return a[a.length >> 1]; };
  days.forEach(function (d, i) {
    var it = its[i], diary = hist.slice(-KF.DIARY_WINDOW), m4 = mid(28);
    /* riferimento per riconoscere una giornata abbondante: la più alta fra la mediana di 4 settimane e quella dell'ultima
       settimana, così dopo un cambio di fase le giornate del nuovo piano non vengono scambiate per abbuffate */
    var ref = m4 == null ? null : Math.max(m4, logged.length >= 3 ? mid(7) : m4);
    var row = { d: d, excess0: excess, diaryReady: diary.length >= K.MIN_SPAN && diary.filter(function (v) { return v != null; }).length >= K.COMPLETE_MIN * diary.length };
    /* in una pausa del diario le pesate non dicono quanto oscilla la bilancia: il fattore personale resta fermo */
    row.noise = diary.length < K.MIN_SPAN || row.diaryReady;
    excess = excess * KF.BINGE_DECAY + (it.usable && ref != null ? Math.max(0, it.kcal - KF.BINGE_X * ref) : 0);
    if (it.usable) logged.push(it.kcal);
    row.I = it.usable ? it.kcal : null; hist.push(row.I);
    row.excess = excess; row.med = mid(28); row.gap = !!gap[i]; row.ex = exc(d); row.A = shapeAt(ctx, d, cfg, 'osservato'); row.rhoF = rhoAt(ctx, d) / K.RHO;
    rows.push(row);
  });
  return (ctx.memo[key] = rows);
}
/* water indicato = prova della verosimiglianza (senza stima a posteriori); altrimenti vale l'oscillazione personale */
function kalmanRun(ctx, cfg, rho, water) {
  rho = rho || K.RHO;
  var probe = water > 0, key = 'kf:' + cfg.key + ':' + rho + (probe ? ':' + water : ''); if (ctx.memo[key]) return ctx.memo[key];
  var WN = probe ? water : waterOf(ctx, cfg);
  var to = ctx.asOf, acc = weighIns(ctx, to).acc, byD = {}, first = null;
  acc.forEach(function (p) { if (p.d >= cfg.anchor) { byD[p.d] = p.w; if (!first) first = p.d; } });
  var res = { days: {}, list: [], start: first, rho: rho, phases: {}, glycogen: [], water: WN, dev: 0, nInn: 0 };
  if (!first) return (ctx.memo[key] = res);
  var lvl = transitionWindows(ctx), ciclo = cicloDays(ctx), kn = {}, kv = {};
  structuralChanges(ctx).forEach(function (c) { if (c.d > first) { kn[c.d] = c.label; kv[c.d] = (kv[c.d] || 0) + KF.STRUCT_K * KF.STRUCT_K; } });
  /* cambio di fase: anche il consumo può cambiare (adattamento che rientra dopo un cut, movimento spontaneo che cresce
     in surplus o cala in deficit). Il fattore può muoversi di più per sei settimane: varianza distribuita sui giorni. */
  /* la finestra parte dopo quella del glicogeno: i due effetti avvengono in tempi diversi e così non si confondono */
  /* Quanto può cambiare dipende dal percorso: un deficit grande adatta di più il consumo (e lo fa rientrare di più
     quando finisce), un surplus grande aumenta di più il movimento spontaneo. Ampiezza = la maggiore fra il bilancio
     delle 4 settimane prima (deficit rispetto al 25%, surplus rispetto al 10% del mantenimento) e quello del nuovo
     piano, fra 0,25 e 1,5 volte PHASE_K. Calcolata quando il filtro arriva alla data, con le stime di quel momento. */
  var phaseAt = {};
  /* glicogeno e acqua: all'inizio del percorso e a ogni cambio di fase le calorie cambiano e la bilancia si sposta
     (stessa stima di glycogenShift: 1,5% del peso per 1.000 kcal di differenza, al massimo 1,5%). Lo spostamento atteso
     entra nel livello nei primi GLY_DAYS giorni come variazione nota, così non viene letto come grasso né come un
     consumo diverso; l'incertezza attorno resta quella della finestra di transizione (TRANS). */
  var glyFrom = {}, glyDay = {};
  weightTransitions(ctx).forEach(function (t) { if ((t.kind === 'inizio' || t.kind === 'fase') && t.d >= first && t.d < to) glyFrom[t.d] = true; });
  weightTransitions(ctx).forEach(function (t) { if (t.kind === 'fase' && t.d > first) { var v = versionAt(ctx.versions, t.d), z0 = v && v.resolved, T = z0 && z0.kcal > 0 ? +z0.kcal : v && v.kcal && v.kcal.manual && +v.kcal.manual.v > 0 ? +v.kcal.manual.v : null; phaseAt[t.d] = { T: T }; } });
  var gapMag = function (g) { return g < 0 ? -g / 0.25 : g / 0.10; }, histI = [], histB = [], kvPh = {};
  var x = null, P = null, prevI = null, prevA = null, prevF = 1, excess = 0, nW = 0, firstW = null, seq = [], ad = 0;
  kalmanInputs(ctx, cfg, first, to).forEach(function (inp) {
    var d = inp.d; excess = inp.excess0;
    var F = null, xp = null, Pp = null;
    if (glyFrom[d]) {
      var vg = versionAt(ctx.versions, d), zg = vg && vg.resolved, Tg = zg && zg.kcal > 0 ? +zg.kcal : vg && vg.kcal && vg.kcal.manual && +vg.kcal.manual.v > 0 ? +vg.kcal.manual.v : null;
      var ib = []; for (var j = 1; j <= 21; j++) { var itb = intakeOf(ctx.days[dAdd(d, -j)], false); if (itb.usable) ib.push(itb.kcal); }
      var bsg = histB.slice(-28), A0 = shapeAt(ctx, d, cfg, 'osservato');
      /* calorie di prima: media registrata delle 3 settimane precedenti, altrimenti il consumo stimato */
      var Ib = ib.length >= 7 ? avg(ib) : bsg.length >= 7 ? avg(bsg) / (1 - K.TEF) : A0 > 0 ? (x ? x[1] : cfg.k0) * A0 / (1 - K.TEF) : null;
      var Wg = x ? x[0] : byD[d];
      if (Tg != null && Ib > 0 && Wg > 0) {
        var dkg = Tg - Ib, fr = clamp(Math.abs(dkg) / 1000, 0, 1);
        if (fr >= 0.15) {
          var amt = KF.GLY_FRAC * Wg * fr * (dkg > 0 ? 1 : -1);
          for (var gi = 1; gi <= KF.GLY_DAYS; gi++) { var gq = dAdd(d, gi); glyDay[gq] = (glyDay[gq] || 0) + amt / KF.GLY_DAYS; }
          res.glycogen.push({ d: d, kg: amt });
        }
      }
    }
    if (x && phaseAt[d]) {
      var bs = histB.slice(-28), is = histI.slice(-28).filter(function (v) { return v != null; });
      var Rm = bs.length ? avg(bs) / (1 - K.TEF) : null, Im = is.length >= 7 ? avg(is) : null;
      var mag = Rm > 0 ? Math.max(Im != null ? gapMag((Im - Rm) / Rm) : 0, phaseAt[d].T ? gapMag((phaseAt[d].T - Rm) / Rm) : 0) : 1;
      mag = clamp(mag, 0.25, 1.5); phaseAt[d].mag = mag;
      dRange(dAdd(d, KF.PHASE_DELAY), dAdd(d, KF.PHASE_DELAY + KF.PHASE_DAYS - 1)).forEach(function (q) { var add1 = Math.pow(KF.PHASE_K * mag, 2) / KF.PHASE_DAYS; kv[q] = (kv[q] || 0) + add1; kvPh[q] = (kvPh[q] || 0) + add1; });
    }
    if (x) {
      var rd = rho * prevF, a = prevA / rd, ad1 = prevI.gap ? ad : adaptStep(ad, prevI.v, x[1] * prevA), ra = (1 - ad1) / (1 - ad); ad = ad1;
      F = [[1, -a, 0], [0, ra, 0], [0, 0, KF.PHI]];
      x = [x[0] + (0.9 * prevI.v - x[1] * prevA) / rd + (glyDay[d] || 0), x[1] * ra, KF.PHI * x[2]];
      var p00 = P[0][0] - 2 * a * P[0][1] + a * a * P[1][1], p01 = ra * (P[0][1] - a * P[1][1]), p02 = KF.PHI * (P[0][2] - a * P[1][2]);
      var p11 = ra * ra * P[1][1], p12 = ra * KF.PHI * P[1][2], p22 = KF.PHI * KF.PHI * P[2][2];
      var qL = Math.pow(0.9 * prevI.sd / rd, 2) + (lvl[d] ? lvl[d].v : 0), qK = KF.DRIFT * KF.DRIFT + (kv[d] || 0);
      P = [[p00 + qL, p01, p02], [p01, p11 + qK, p12], [p02, p12, p22 + WN * WN]];
      xp = x.slice(); Pp = P.map(function (r) { return r.slice(); });
    }
    /* L'introito di oggi non può spiegare la pesata di oggi. Senza copertura recente il peso aggiorna
       il livello e l'acqua, ma non il fattore personale di consumo. */
    var diaryReady = inp.diaryReady;
    var z = byD[d], used = null;
    if (z != null) {
      nW++; if (!firstW) firstW = d;
      if (!x) { x = [z, cfg.k0, 0]; P = [[KF.L0, 0, 0], [0, cfg.sd0 * cfg.sd0, 0], [0, 0, WN * WN / (1 - KF.PHI * KF.PHI)]]; used = 1; }
      else {
        var S = P[0][0] + P[2][2] + 2 * P[0][2] + 0.01 + Math.pow(KF.BINGE_KG * excess / 1000, 2) + (ciclo[d] ? CICLO.KG * CICLO.KG : 0), y = z - (x[0] + x[2]);
        var w = Math.abs(y) / Math.sqrt(S) > KF.GATE ? KF.GATE * Math.sqrt(S) / Math.abs(y) : 1, Sr = S / w;
        var G = [0, 1, 2].map(function (i) { return (P[i][0] + P[i][2]) / Sr; }), h = [P[0][0] + P[2][0], P[0][1] + P[2][1], P[0][2] + P[2][2]];
        if (!diaryReady) G[1] = 0;
        /* devianza della pesata (−2 log verosimiglianza), con le pesate storte limitate */
        if (inp.noise) { res.dev += Math.log(S) + Math.min(y * y / S, KF.GATE * KF.GATE); res.nInn++; }
        x = x.map(function (v, i) { return v + G[i] * y; });
        P = P.map(function (row, i) { return row.map(function (v, j) { return v - G[i] * h[j] - h[i] * G[j] + G[i] * G[j] * Sr; }); });
        used = w;
      }
    }
    /* calorie e attività di oggi, usate dalla previsione di domani */
    excess = inp.excess; histI.push(inp.I); prevF = inp.rhoF;
    var m1 = inp.med;
    /* in una pausa del diario non si sa quanto si è mangiato: l'introito resta stimato ma con un'incertezza così ampia
       che il peso di quei giorni sposta il livello, non il consumo (vacanze, feste, settimane difficili). Uno o due
       giorni mancanti restano stimati come prima. */
    if (inp.A > 0) prevA = inp.A; else if (prevA == null) prevA = 0;
    var assumedIntake = m1 != null ? m1 : (x ? x[1] : cfg.k0) * prevA / (1 - K.TEF);
    prevI = inp.I != null ? { v: inp.I, sd: inp.ex ? KF.SD_EXC : KF.SD_I } : { v: assumedIntake, sd: inp.gap ? KF.SD_GAP : KF.SD_IMP, gap: !!inp.gap };
    if (x) histB.push(x[1] * prevA);
    if (x) {
      var weightReady = nW >= K.MIN_W && dDiff(firstW, d) >= K.MIN_SPAN;
      var r = { d: d, k: x[1], LkCov: P[0][1], kSD: Math.sqrt(Math.max(0, P[1][1])), L: x[0], LSD: Math.sqrt(Math.max(0, P[0][0])), u: x[2], z: z, weight: used, imputed: inp.I == null, transition: lvl[d] ? lvl[d].labels.join(', ') : null, excessKcal: excess, weightReady: weightReady, diaryReady: diaryReady, ready: weightReady && diaryReady };
      res.days[d] = r; if (z != null) res.list.push(r);
      if (!probe) seq.push({ r: r, x: x.slice(), P: P.map(function (q) { return q.slice(); }), F: F, xp: xp, Pp: Pp });
    }
  });
  Object.keys(phaseAt).forEach(function (d) { if (phaseAt[d].mag != null) res.phases[d] = phaseAt[d].mag; });
  /* varianza del cambio di fase ancora da venire dopo una data: il margine di oggi la include già, così la fiducia non
     sale per poi scendere quando il consumo comincia davvero a riassestarsi */
  /* spostamento di glicogeno atteso ancora da venire dopo una data (le previsioni partono dal livello di oggi) */
  res.glyRest = function (d) { var v = 0; Object.keys(glyDay).forEach(function (q) { if (q > d) v += glyDay[q]; }); return v; };
  res.pending = function (d) { var v = 0; Object.keys(kvPh).forEach(function (q) { if (q > d) v += kvPh[q]; }); return v; };
  if (probe) return (ctx.memo[key] = res);
  /* stato di oggi e varianze già note dei prossimi giorni: servono a proseguire il filtro nelle previsioni */
  if (x) res.now = { k: x[1], ad: ad, P: P.map(function (q) { return q.slice(); }), next: function (d) { return { k: kvPh[d] || 0, L: lvl[d] ? lvl[d].v : 0 }; } };
  /* stima a posteriori (Rauch–Tung–Striebel): ogni giorno passato rivisto con i dati successivi */
  var xs = seq.length ? seq[seq.length - 1].x : null;
  if (seq.length) { var lastR = seq[seq.length - 1].r; lastR.kS = xs[1]; lastR.LS = xs[0]; }
  for (var t = seq.length - 2; t >= 0; t--) {
    var nx = seq[t + 1], cur = seq[t], ip = nx.Pp ? inv3(nx.Pp) : null;
    if (!ip || !nx.F) { xs = cur.x; }
    else {
      var Ft = [[nx.F[0][0], nx.F[1][0], nx.F[2][0]], [nx.F[0][1], nx.F[1][1], nx.F[2][1]], [nx.F[0][2], nx.F[1][2], nx.F[2][2]]];
      var C = mm3(mm3(cur.P, Ft), ip), dx = [xs[0] - nx.xp[0], xs[1] - nx.xp[1], xs[2] - nx.xp[2]];
      xs = [0, 1, 2].map(function (i) { return cur.x[i] + C[i][0] * dx[0] + C[i][1] * dx[1] + C[i][2] * dx[2]; });
    }
    cur.r.kS = xs[1]; cur.r.LS = xs[0];
  }
  return (ctx.memo[key] = res);
}
M.kalmanRun = kalmanRun;

/* Aggiornamento del consumo ad ogni nuova data, separato dalla revisione del piano.
   v2.3: il fattore personale viene dal filtro (kalmanRun); il metodo a finestra resta in kHistoryWindow.
   Incertezza del fattore = filtro (dati) combinato con l'energia per kg: il filtro è rifatto con 5.000 e 9.400 kcal/kg
   (circa ±2 deviazioni) e la differenza dei fattori ottenuti entra nell'incertezza. Quando il peso è stabile la
   differenza tende a zero: l'energia per kg conta solo mentre il peso cambia. */
function kHistory(ctx, asOf, cfg) {
  if (M.LEGACY) return kHistoryWindow(ctx, asOf, cfg);
  var key = 'kh:' + asOf + ':' + cfg.key; if (ctx.memo[key]) return ctx.memo[key];
  if (!cfg.adaptive || !cfg.anchor) return (ctx.memo[key] = { k: cfg.k0, list: [], next: null });
  var run = kalmanRun(ctx, cfg), out = [], lastCal = null, kPrev = cfg.k0;
  run.list.forEach(function (r) {
    if (r.d > asOf) return;
    var status = !r.weightReady ? 'dati_insufficienti' : !r.diaryReady ? 'diario_incompleto' : r.transition ? 'in_transizione' : 'calibrato';
    var rec = { d: r.d, kBefore: kPrev, kAfter: r.ready ? r.k : kPrev, kSD: r.ready || lastCal ? r.kSD : cfg.sd0, evidence: r.ready, status: status, filter: true };
    var hm = habitMean(ctx, r.d, cfg);
    rec.step = rec.delta = hm ? (rec.kAfter - rec.kBefore) * hm.A : 0;
    rec.applied = r.ready && Math.abs(rec.kAfter - rec.kBefore) > 1e-9;
    rec.why = !r.weightReady ? 'Servono almeno ' + K.MIN_W + ' pesate su ' + K.MIN_SPAN + ' giorni: fino ad allora vale la stima dal profilo.'
      : !r.diaryReady ? calibrationDiaryNote(!!lastCal)
      : r.weight != null && r.weight < 1 ? 'Pesata lontana dalla previsione: contata con peso ridotto.'
      : r.excessKcal > 300 ? 'Dopo una giornata molto sopra il solito: la pesata conta meno (cibo e acqua di passaggio).'
      : r.transition ? 'Periodo di transizione («' + r.transition + '»): lo sbalzo di acqua e glicogeno non viene contato come grasso.'
      : 'Aggiornato con la pesata e le calorie dei giorni precedenti.';
    if (r.ready) lastCal = rec;
    kPrev = rec.kAfter; out.push(rec);
  });
  var now = run.days[asOf], ok = !!(lastCal && now);
  var k = ok ? now.k : cfg.k0, sdF = ok ? now.kSD : cfg.sd0, rhoK = null, rhoL = null, sdR = 0;
  /* correlazione fra livello del peso e fattore: le stesse pesate li stimano insieme (un livello più alto del previsto
     vuol dire che hai consumato meno), quindi la previsione li sposta insieme invece di trattarli come indipendenti */
  var corr = ok && now.kSD > 0 && now.LSD > 0 && isFinite(now.LkCov) ? Math.max(-1, Math.min(1, now.LkCov / (now.kSD * now.LSD))) : 0;
  if (ok) {
    var lo = kalmanRun(ctx, cfg, K.RHO_LO).days[asOf], hi = kalmanRun(ctx, cfg, K.RHO_HI).days[asOf];
    if (lo && hi) { rhoK = {}; rhoK[K.RHO_LO] = lo.k; rhoK[K.RHO_HI] = hi.k; sdR = Math.abs(hi.k - lo.k) / 4; rhoL = {}; rhoL[K.RHO_LO] = lo.L; rhoL[K.RHO_HI] = hi.L; }
  }
  var pend = ok && run.pending ? run.pending(asOf) : 0;
  var st = now && run.now && asOf === ctx.asOf ? (function (n) { var q = n.k, P = n.P; return { ad: n.ad, P: [[P[0][0], P[0][1] / q, P[0][2]], [P[1][0] / q, P[1][1] / q / q, P[1][2] / q], [P[2][0], P[2][1] / q, P[2][2]]], next: function (d) { var x = n.next(d); return { k: x.k / q / q, L: x.L }; } }; })(run.now) : null;
  return (ctx.memo[key] = { k: k, list: out, last: out.length ? out[out.length - 1] : null, lastCal: lastCal, kSDlast: Math.sqrt(sdF * sdF + sdR * sdR + pend), kSDf: Math.sqrt(sdF * sdF + pend), kSDpend: Math.sqrt(pend), kSDrho: sdR, rhoK: rhoK, rhoL: rhoL, corrLk: corr, next: dAdd(asOf, 1), method: 'filtro', start: run.start, ready: ok,
    /* fattore a posteriori di un giorno passato (stima migliore con tutti i dati di oggi) */
    smooth: function (d) { if (!ok) return cfg.k0; var x = run.days[d]; return x && x.kS != null ? x.kS : d < run.start ? (run.days[run.start] ? run.days[run.start].kS : k) : k; },
    /* livello del peso: dal filtro appena ci sono pesate, anche prima che il consumo sia calibrato (ready) */
    level: now ? { v: now.L, se: now.LSD, ready: ok } : null, state: st, water: run.water, diaryPaused: !!(now && now.weightReady && !now.diaryReady), glyRest: run.glyRest ? run.glyRest(asOf) : 0 });
}
M.kHistory = kHistory;

function calibrationDiaryNote(calibrated) {
  return 'Servono calorie complete per almeno l’' + Math.round(K.COMPLETE_MIN * 100) + '% dei giorni recenti. '
    + (calibrated ? 'Per ora resta il fattore ricavato dall’ultima calibrazione.' : 'Per ora vale la stima di partenza.');
}

/* ===================== piano: macro, validazione, versioni, settimana ===================== */
var EG = { p: 4, c: 4, f: 9 }, MK = ['p', 'c', 'f'], MNAME = { p: 'proteine', c: 'carboidrati', f: 'grassi' };

/* politiche nutrizionali: intervalli con fonte e popolazione. Non sono minimi universali. */
var POL = {
  allenamento_v1: { id: 'allenamento_v1', nome: 'Chi si allena (proteine ISSN, grassi AMDR)', reg: 'macro_pol_allenamento', p: { lo: 1.4, hi: 2.0, unit: 'g/kg' }, f: { lo: 20, hi: 35, unit: '%' }, c: { lo: 0, hi: null, unit: 'g', rest: true } },
  generale_amdr_v1: { id: 'generale_amdr_v1', nome: 'Adulti, intervalli generali (AMDR)', reg: 'macro_pol_generale', p: { lo: 10, hi: 35, unit: '%' }, f: { lo: 20, hi: 35, unit: '%' }, c: { lo: 45, hi: 65, unit: '%' } },
  prova_6_4: { id: 'prova_6_4', nome: 'Politica di prova (solo per le verifiche)', test: true, p: { lo: 130, hi: 170, unit: 'g' }, f: { lo: 60, hi: 60, unit: 'g' }, c: { lo: 0, hi: null, unit: 'g', rest: true } }
};
M.POL = POL;
function policyOf(m) {
  if (!m) return POL.allenamento_v1;
  if (m.policy === 'personalizzata' && m.custom) return { id: 'personalizzata', nome: 'Personalizzata', p: m.custom.p, c: m.custom.c, f: m.custom.f };
  return POL[m.policy] || POL.allenamento_v1;
}
M.policyOf = policyOf;

function toGrams(spec, E, W, k) {
  if (!spec || spec.v == null || spec.v === '') return { g: null };
  var v = +spec.v; if (!isNum(v) || v < 0) return { g: null, err: 'valore non valido' };
  if (spec.unit === 'g/kg') { if (!(W > 0)) return { g: null, err: 'serve il peso di riferimento' }; return { g: v * W }; }
  if (spec.unit === '%') { if (!isNum(E) || !EG[k]) return { g: null, err: 'serve il budget per una percentuale' }; return { g: v / 100 * E / EG[k] }; }
  return { g: v };
}
function boundG(b, k, E, W) {
  if (!b) return { lo: 0, hi: null };
  var f = b.unit === 'g/kg' ? W : b.unit === '%' ? E / 100 / EG[k] : 1;
  return { lo: b.lo != null ? b.lo * f : 0, hi: b.hi != null ? b.hi * f : null, rest: !!b.rest };
}

/* ---------- risolutore dei macro (sezione 6) ----------
   Vincoli obbligatori: budget, campi bloccati, intervalli della politica. Preferenze: distanza minima (in kcal) dai valori
   preferiti, risolta con il moltiplicatore di Lagrange per bisezione: y_i = clamp(pref_i + λ / w_i, lo_i, hi_i), Σ y_i = budget.
   Il macro «resto» della politica (i carboidrati in «chi si allena») ha peso quasi nullo: prende ciò che avanza. */
function solveMacros(o) {
  var E = +o.E, W = o.W, mode = o.mode || 'ibrido', pol = o.policy || POL.allenamento_v1, fields = o.fields || {}, pref = o.pref || 'bilanciata';
  var res = { mode: mode, E: E, policy: pol.id, pref: pref, phase: o.phase || null, g: {}, shown: {}, origin: {}, why: [], limitedBy: [], outside: [], conflicts: [] };
  if (mode === 'manuale') {
    var ok = true;
    MK.forEach(function (k) { var t = toGrams(fields[k], E, W, k); if (t.g == null) ok = false; res.g[k] = t.g; res.shown[k] = t.g; res.origin[k] = 'manuale'; });
    if (!ok) { res.status = 'incompleto'; res.why.push('piano manuale: servono proteine, carboidrati e grassi'); return res; }
    res.energy = 4 * res.g.p + 4 * res.g.c + 9 * res.g.f; res.energyShown = res.energy;
    res.diff = isNum(E) ? E - res.energy : null;
    res.status = 'valido_manuale';
    if (res.diff != null && Math.abs(res.diff) > K.TOL_KCAL) res.why.push('i grammi corrispondono a ' + nf(res.energy) + ' kcal secondo 4/4/9, ' + nf(Math.abs(res.diff)) + ' kcal ' + (res.diff > 0 ? 'in meno' : 'in più') + ' rispetto alle calorie del piano: valori conservati come li hai scritti');
    return res;
  }
  if (!isNum(E) || E <= 0) { res.status = 'non_valido'; res.why.push('budget calorico non valido'); return res; }
  var lockE = 0, free = [], b = {}, y = {}, err = null;
  MK.forEach(function (k) {
    var f = fields[k] || {}, bd = boundG(pol[k], k, E, W);
    b[k] = bd;
    if (mode === 'ibrido' && f.locked) {
      var t = toGrams(f, E, W, k); if (t.g == null) { err = MNAME[k] + ': ' + (t.err || 'valore mancante'); return; }
      res.g[k] = t.g; res.origin[k] = f.unit === 'g/kg' ? 'bloccato (g/kg × peso di riferimento)' : 'bloccato'; lockE += EG[k] * t.g;
      if (t.g < bd.lo - 1e-9 || (bd.hi != null && t.g > bd.hi + 1e-9)) res.outside.push(k);
    } else free.push(k);
  });
  if (err) { res.status = 'non_valido'; res.why.push(err); return res; }
  if (pol.p && pol.p.unit === 'g/kg' && !(W > 0) && free.indexOf('p') >= 0) { res.status = 'non_valido'; res.why.push('serve il peso di riferimento per la politica in g/kg'); return res; }
  var Emin = lockE, Emax = lockE;
  free.forEach(function (k) { Emin += EG[k] * b[k].lo; Emax = Emax == null || b[k].hi == null ? null : Emax + EG[k] * b[k].hi; });
  res.Emin = Emin; res.Emax = Emax; res.lockE = lockE;
  if (E < Emin - K.TOL_KCAL || (Emax != null && E > Emax + K.TOL_KCAL)) {
    res.status = 'conflitto_vincoli';
    var lk = MK.filter(function (k) { return free.indexOf(k) < 0; });
    if (E < Emin) {
      res.conflicts.push({ tipo: 'budget_insufficiente', need: Emin, msg: (lk.length ? 'i valori bloccati (' + lk.map(function (k) { return MNAME[k] + ' ' + nf(res.g[k], 1) + ' g'; }).join(', ') + ')' : '') + (lk.length && free.length ? ' più i minimi della politica' : free.length ? 'i minimi della politica' : '') + ' richiedono ' + nf(Emin) + ' kcal, il budget è ' + nf(E) + ' kcal' });
      res.alternatives = [{ tipo: 'calorie', kcal: Math.ceil(Emin), msg: 'portare il budget ad almeno ' + nf(Math.ceil(Emin)) + ' kcal' }];
      lk.forEach(function (k) {
        var other = Emin - EG[k] * res.g[k], fit = (E - other) / EG[k];
        if (fit >= 0) res.alternatives.push({ tipo: 'riduci', k: k, g: Math.floor(fit * 10) / 10, msg: 'ridurre ' + MNAME[k] + ' a ' + nf(Math.floor(fit)) + ' g' });
        var minFree = other - 0 + EG[k] * b[k].lo; if (minFree <= E) res.alternatives.push({ tipo: 'sblocca', k: k, msg: 'sbloccare ' + MNAME[k] });
      });
    } else {
      res.conflicts.push({ tipo: 'budget_eccessivo', max: Emax, msg: 'con i blocchi e i massimi della politica si arriva al massimo a ' + nf(Emax) + ' kcal, il budget è ' + nf(E) + ' kcal' });
      res.alternatives = [{ tipo: 'calorie', kcal: Math.floor(Emax), msg: 'portare il budget a ' + nf(Math.floor(Emax)) + ' kcal' }];
      lk.forEach(function (k) { res.alternatives.push({ tipo: 'sblocca', k: k, msg: 'sbloccare ' + MNAME[k] }); });
    }
    MK.forEach(function (k) { if (free.indexOf(k) >= 0) { res.g[k] = null; res.origin[k] = 'non calcolato'; } res.shown[k] = res.g[k]; });
    return res;
  }
  /* preferenze in kcal */
  var rest = null; free.forEach(function (k) { if (b[k].rest || b[k].hi == null) rest = rest || k; });
  var P = {}, Wt = {}, lo = {}, hi = {};
  free.forEach(function (k) {
    lo[k] = EG[k] * b[k].lo; hi[k] = b[k].hi == null ? Infinity : EG[k] * b[k].hi;
    var mid = hi[k] === Infinity ? lo[k] : (lo[k] + hi[k]) / 2;
    if (pref === 'bilanciata') P[k] = mid;
    else if ({ carboidrati: 'c', proteine: 'p', grassi: 'f' }[pref] === k) P[k] = hi[k] === Infinity ? lo[k] : hi[k];
    else P[k] = lo[k];
    /* fase (sezione 4.4, registro: macro_fase): in cut le proteine puntano al massimo della politica, per conservare la massa magra */
    if (o.phase === 'cut' && k === 'p' && hi[k] !== Infinity) P[k] = hi[k];
    if (o.prefG && isNum(o.prefG[k])) P[k] = clamp(EG[k] * o.prefG[k], lo[k], hi[k]);
    Wt[k] = k === rest ? 1e-6 : 1;
  });
  var target = E - lockE;
  if (free.length) {
    var f = function (l) { var s = 0; free.forEach(function (k) { s += clamp(P[k] + l / Wt[k], lo[k], hi[k]); }); return s - target; };
    var a = -1e5, z = 1e5;
    for (var it = 0; it < 300; it++) { var m = (a + z) / 2; if (f(m) > 0) z = m; else a = m; }
    var lam = (a + z) / 2;
    free.forEach(function (k) {
      y[k] = clamp(P[k] + lam / Wt[k], lo[k], hi[k]); res.g[k] = y[k] / EG[k]; res.origin[k] = k === rest ? 'calcolato (resto del budget)' : 'calcolato';
      if (Math.abs(y[k] - P[k]) > 0.5 && (Math.abs(y[k] - lo[k]) < 1e-6 || Math.abs(y[k] - hi[k]) < 1e-6)) res.limitedBy.push({ k: k, bound: Math.abs(y[k] - lo[k]) < 1e-6 ? 'minimo' : 'massimo', msg: MNAME[k] + ' fermati al ' + (Math.abs(y[k] - lo[k]) < 1e-6 ? 'minimo' : 'massimo') + ' della politica' });
    });
  } else if (Math.abs(target) > K.TOL_KCAL) { res.status = 'conflitto_vincoli'; res.conflicts.push({ tipo: 'tutti_bloccati', msg: 'tutti e tre i macro sono bloccati e valgono ' + nf(lockE) + ' kcal, il budget è ' + nf(E) + ' kcal' }); MK.forEach(function (k) { res.shown[k] = res.g[k]; }); return res; }
  /* arrotondamento: grammi interi per i campi liberi, il resto su una variabile libera (0,5 g; 0,1 g per i grassi) */
  MK.forEach(function (k) { res.shown[k] = res.g[k]; });
  if (free.length) {
    var rv = rest || free.slice().sort(function (x, z2) { return (hi[z2] - lo[z2]) - (hi[x] - lo[x]); })[0];
    var used = lockE;
    free.forEach(function (k) {
      if (k === rv) return;
      var g = Math.round(res.g[k]);
      if (g < b[k].lo - 1e-9) g = Math.ceil(b[k].lo); if (b[k].hi != null && g > b[k].hi + 1e-9) g = Math.floor(b[k].hi);
      res.shown[k] = g; used += EG[k] * g;
    });
    var step = EG[rv] === 9 ? 0.1 : 0.5, need = (E - used) / EG[rv], gr = Math.round(need / step) * step;
    gr = Math.round(gr * 10) / 10;
    if (gr < b[rv].lo - 1e-9 || (b[rv].hi != null && gr > b[rv].hi + 1e-9)) { MK.forEach(function (k) { if (free.indexOf(k) >= 0) res.shown[k] = Math.round(res.g[k] * 10) / 10; }); }
    else res.shown[rv] = gr;
  }
  res.energy = 4 * res.g.p + 4 * res.g.c + 9 * res.g.f;
  res.energyShown = 4 * res.shown.p + 4 * res.shown.c + 9 * res.shown.f;
  res.tol = K.TOL_KCAL;
  /* verifica finale: energia, limiti e blocchi */
  var bad = Math.abs(res.energy - E) > K.TOL_KCAL || Math.abs(res.energyShown - E) > K.TOL_KCAL;
  if (Math.abs(res.energy - E) > 0.01) res.why.push('differenza di ' + nf(res.energy - E, 1) + ' kcal dal budget, entro la tolleranza di rappresentazione (' + K.TOL_KCAL + ' kcal)');
  free.forEach(function (k) { if (res.shown[k] < b[k].lo - 0.051 || (b[k].hi != null && res.shown[k] > b[k].hi + 0.051) || res.shown[k] < 0) bad = true; });
  if (bad) { res.status = 'errore_interno'; res.why.push('verifica finale non superata'); return res; }
  res.status = free.length === 3 ? 'valido_automatico' : 'valido_ibrido';
  if (res.outside.length) res.why.push(res.outside.map(function (k) { return MNAME[k]; }).join(' e ') + ' bloccati fuori dall\'intervallo della politica: valori conservati');
  return res;
}
M.solveMacros = solveMacros;

