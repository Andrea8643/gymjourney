
/* ---------- peso di domani: quanto è grasso, quanto è acqua, fra quanti giorni passa ----------
   La bilancia segna il peso vero (il livello del filtro) più acqua e cibo di passaggio. Quanta acqua porta quello che si
   mangia in un giorno viene dal modello di Hall (2011), scritto rispetto a quello che si mangia di solito:
     zuccheri di scorta  dG/dt = 4 · [C − Cs · (G/G0)²] / 4.206            ogni grammo trattiene 2,7 g d'acqua
     liquidi             dE/dt = [sale in più + 4.000 · (C − Cs)/Cs − 3.000 · E] / 3.220
     proteine            una parte di quelle in più resta per qualche giorno, con 1,6 g d'acqua per grammo
   C, Cs = grammi di carboidrati di quel giorno e del solito. Il sale non è nel diario: 1,35 mg di sodio per ogni kcal in
   più, la media misurata in chi ha mangiato di più per tre giorni. I grassi non trattengono acqua: contano nelle calorie.
   Nella vita di tutti i giorni l'effetto è circa metà di quello del modello (tre giorni a +1.450 kcal hanno dato 0,7 kg,
   non 1,5): si parte da lì (GAIN), poi la risposta di ognuno si impara dalle sue pesate. È una previsione della
   bilancia: non entra nel consumo, nel piano né nella data di arrivo. */
var AQ = { G0: 0.5, G_H2O: 2.7, G_KCAL: 4206.5, C_MIN: 40, C_REF: 200, NA_L: 3220, NA_OUT: 3000, NA_C: 4000, NA_KCAL: 1.35, P_KEEP: 0.2, P_OUT: 0.35, P_H2O: 1.6,
  GAIN: 0.55, GAIN_SD: 0.25, PHI: [0.2, 0.35, 0.5, 0.65, 0.8], PHI0: 0.5, PHI_SD: 0.15, NU: 8, BACK: 200, FIT: 120, SPAN: 28, HALF: 8, PRIOR: 2, CALM: 0.2, AHEAD: 14, RECENT: 28 };
M.AQ = AQ;
var FOOD = { p: 'protein', c: 'carbs', f: 'fat' }, SPLIT = { p: 0.05, c: 0.1125, f: 0.0389 };

/* grammi di un giorno. Quelli che mancano si ricavano dalle calorie rimaste, divise come al solito; lo stesso vale per un
   valore impossibile (più calorie di quelle del giorno: un numero scritto male) */
function foodOf(day, I, us) {
  var o = { kcal: I, est: false }, left = I, miss = [];
  MK.forEach(function (k) { var x = day && day[FOOD[k]]; if (x != null && x !== '' && typeof x !== 'object' && isNum(+x) && +x >= 0 && EG[k] * +x <= 1.25 * I + 100) { o[k] = +x; left -= EG[k] * o[k]; } else { o[k] = 0; miss.push(k); } });
  if (!miss.length && day && day.mealsPartial && left > 0.1 * I) miss = MK;
  if (!miss.length || !(left > 0)) return o;
  var tot = sum(miss.map(function (k) { return EG[k] * us[k]; }));
  if (tot > 0) { miss.forEach(function (k) { o[k] += left * us[k] / tot; }); o.est = true; }
  return o;
}
/* calorie e macro del piano; se i grammi mancano, una divisione comune (20% proteine, 45% carboidrati, 35% grassi) */
function planFood(v) {
  if (!v) return null;
  var z = frozenOf(v) || {}, kc = v.kcal || {}, m = v.macros || {}, man = kc.manual && +kc.manual.v > 0 ? +kc.manual.v : null, I = kc.mode === 'manuale' && man ? man : z.kcal > 0 ? +z.kcal : man;
  if (!I) return null;
  var o = { kcal: I };
  MK.forEach(function (k) { o[k] = z[k] > 0 ? +z[k] : m[k] && +m[k].v > 0 && (!m[k].unit || m[k].unit === 'g') ? +m[k].v : I * SPLIT[k]; });
  return o;
}
/* giorno da cui vale il «solito» di adesso: l'inizio del percorso o l'ultimo cambio vero di calorie o carboidrati nel piano */
function foodChange(ctx, d) {
  var prev = null, from = '';
  ctx.versions.forEach(function (v) {
    if (v.status !== 'attiva' || v.from > d) return; var f = planFood(v); if (!f) return;
    if (!prev || Math.abs(f.kcal - prev.kcal) > 0.12 * prev.kcal || Math.abs(f.c - prev.c) > 0.2 * prev.c + 10) from = v.from;
    prev = f;
  });
  return from;
}
/* quello che mangi di solito: media delle ultime quattro settimane, i giorni recenti contano di più; una giornata molto
   diversa dalle altre pesa come una un po' diversa. Con pochi giorni conta anche il piano */
function usualFood(ctx, past, d) {
  var pl = planFood(versionAt(ctx.versions, d)), from = foodChange(ctx, d), L = past.filter(function (x) { return x.d >= from && dDiff(x.d, d) <= AQ.SPAN; }), o = {};
  if (!L.length && !pl) return null;
  ['kcal'].concat(MK).forEach(function (k) {
    var v = L.map(function (x) { return x.food[k]; }), m = median(pl ? v.concat([pl[k]]) : v), w = pl ? AQ.PRIOR : 0, s = pl ? w * pl[k] : 0;
    L.forEach(function (x, i) { var q = Math.pow(0.5, dDiff(x.d, d) / AQ.HALF); s += q * clamp(v[i], 0.45 * m, 1.75 * m); w += q; });
    o[k] = s / w;
  });
  return o.kcal > 0 ? o : null;
}
/* un giorno di cibo: y = zuccheri di scorta rispetto al solito, ec ed es = litri in più per carboidrati e sale, p = kg di
   proteine trattenute. Soluzioni esatte delle equazioni su un giorno intero */
function waterStep(s, food, us) {
  var low = Math.max(0, AQ.C_MIN - us.c), cs = us.c + low, q = Math.sqrt((food.c + low) / cs), kap = 4 * cs / (AQ.G_KCAL * AQ.G0), th = Math.tanh(kap * q);
  var out = Math.exp(-AQ.NA_OUT / AQ.NA_L), inn = (1 - out) / AQ.NA_OUT, keep = Math.exp(-AQ.P_OUT);
  return {
    y: q > 1e-6 ? (s.y + q * th) / (1 + s.y * th / q) : s.y / (1 + kap * s.y),
    ec: s.ec * out + inn * AQ.NA_C * clamp((food.c - us.c) / Math.max(us.c, AQ.C_REF), -1, 2),
    es: s.es * out + inn * AQ.NA_KCAL * clamp(food.kcal - us.kcal, -3000, 3000),
    p: s.p * keep + AQ.P_KEEP * (food.p - us.p) / 1000 * (1 - keep) / AQ.P_OUT
  };
}
/* kg sulla bilancia con la risposta media del modello, divisi per causa */
function waterParts(s) { var o = { c: AQ.G0 * (1 + AQ.G_H2O) * (s.y - 1) + s.ec, s: s.es, p: s.p * (1 + AQ.P_H2O) }; o.m = o.c + o.s + o.p; return o; }
/* acqua attesa ogni mattina dal cibo dei giorni prima. Un giorno senza calorie complete conta come uno solito, a meno che
   quello già scritto non sia di più */
function waterTrack(ctx) {
  if (ctx.memo.aq) return ctx.memo.aq;
  var asOf = ctx.asOf, past = [], at = {}, us = {}, s = { y: 1, ec: 0, es: 0, p: 0 }, from = dAdd(asOf, -AQ.BACK);
  var ds = Object.keys(ctx.days).filter(function (d) { return d < asOf && d >= from && intakeOf(ctx.days[d], false).usable; }).sort();
  dRange(ds.length ? ds[0] : asOf, asOf).forEach(function (d) {
    var u = usualFood(ctx, past, d), it = intakeOf(ctx.days[d], false), ref = u || planFood(versionAt(ctx.versions, d)) || { p: SPLIT.p, c: SPLIT.c, f: SPLIT.f }, f = null;
    at[d] = s; us[d] = u; if (d === asOf) return;
    if (it.usable || (u && it.kcal > u.kcal)) f = foodOf(ctx.days[d], it.kcal, ref);
    if (it.usable) past.push({ d: d, food: f });
    if (u) s = waterStep(s, f || u, u);
  });
  return (ctx.memo.aq = { at: at, us: us, now: s });
}
/* livello del peso vero giorno per giorno: quello del filtro, o la retta delle pesate quando il consumo è fissato a mano */
function levelSeries(ctx, t) {
  if (t.ref === 'filtro') return { L: function (d) { var x = t.run.days[d]; return x ? x.L : null; }, next: function (d) { var x = t.run.days[d]; return x ? x.Lp : null; }, se: function (d) { var x = t.run.days[d]; return x ? x.LSD : K.LEVEL_ONE; }, sd: t.run.water || KF.WATER, from: dAdd(t.run.start, 3) };
  var at = function (d) { var q = trendAt(ctx, d); return q.none ? null : q; };
  return { L: function (d) { var q = at(d); return q ? q.v : null; }, next: function (d) { var q = at(dAdd(d, -1)); return q ? q.v + (q.slope || 0) : null; }, se: function (d) { var q = at(d); return q ? q.se : K.LEVEL_ONE; }, sd: KF.WATER, from: '' };
}
/* quanto pesa davvero, per questa persona, l'acqua prevista dal modello (g) e quanto dura quello che il cibo non spiega
   (phi): dalle differenze fra ogni pesata e quella che ci si aspettava la sera prima. Con poche pesate resta il punto di
   partenza. Le prove (err) usano per ogni mattina solo i dati dei giorni prima */
function waterFit(ctx, S, W) {
  var acc = weighIns(ctx, ctx.asOf).acc.filter(function (p) { return p.d >= S.from && dDiff(p.d, ctx.asOf) <= AQ.FIT; }), tw = transitionWindows(ctx), obs = [];
  for (var i = 1; i < acc.length; i++) {
    var a = acc[i - 1], b = acc[i], k = dDiff(a.d, b.d), l = S.next(b.d), l0 = S.L(a.d);
    if (k < 1 || k > 7 || l == null || l0 == null) continue;
    var se = S.se(a.d);
    obs.push({ d: b.d, w: b.w, k: k, y: b.w - l, y0: a.w - l0, m: W.at[b.d] ? waterParts(W.at[b.d]).m : 0, m0: W.at[a.d] ? waterParts(W.at[a.d]).m : 0, se2: se * se, v: 0.0013 + (tw[b.d] ? tw[b.d].v : 0) });
  }
  var pg = 1 / (AQ.GAIN_SD * AQ.GAIN_SD), s0 = S.sd * S.sd, fits = AQ.PHI.map(function (phi) {
    var rows = obs.map(function (o) { var f = Math.pow(phi, o.k); return { d: o.d, w: o.w, y: o.y - f * o.y0, x: o.m - f * o.m0, q: (1 - f * f) / (1 - phi * phi), v: o.v + (1 - f) * (1 - f) * o.se2 }; });
    var g = AQ.GAIN, s2 = s0, A = pg, L = 0;
    for (var it = 0; it < 5; it++) {
      var B = pg * AQ.GAIN, n = AQ.NU, rs = AQ.NU * s0; A = pg; L = 0;
      rows.forEach(function (o) {
        var v = s2 * o.q + o.v, e = o.y - g * o.x, u = e * e / v, h = u > 6.25 ? 2.5 / Math.sqrt(u) : 1;
        A += h * o.x * o.x / v; B += h * o.x * o.y / v; rs += h * u * s2; n += h; L -= 0.5 * (Math.log(v) + Math.min(u, 6.25));
      });
      g = clamp(B / A, 0.1, 1.6); s2 = rs / n;
    }
    var dp = (phi - AQ.PHI0) / AQ.PHI_SD, dg = (g - AQ.GAIN) / AQ.GAIN_SD;
    return { phi: phi, g: g, s2: s2, sg: Math.sqrt(1 / A), rows: rows, L: L - 0.5 * dp * dp - 0.5 * dg * dg - 0.5 * Math.log(A) };
  });
  var top = Math.max.apply(null, fits.map(function (f) { return f.L; })), wt = 0, o = { n: obs.length, phi: 0, g: 0, s2: 0, sg: 0, err: [] }, best = fits[0];
  fits.forEach(function (f) { var q = Math.exp(f.L - top); wt += q; o.phi += q * f.phi; o.g += q * f.g; o.s2 += q * f.s2; o.sg += q * f.sg; if (f.L > best.L) best = f; });
  ['phi', 'g', 's2', 'sg'].forEach(function (k) { o[k] /= wt; });
  /* prova onesta: la previsione di ogni mattina con la risposta imparata fino al giorno prima */
  var A1 = pg, B1 = pg * AQ.GAIN;
  best.rows.forEach(function (q) { var v = best.s2 * q.q + q.v, g1 = clamp(B1 / A1, 0.1, 1.6), e = q.y - g1 * q.x; o.err.push({ d: q.d, w: q.w, c: q.w - e }); A1 += q.x * q.x / v; B1 += q.x * q.y / v; });
  return o;
}
/* il cibo di oggi: quello registrato; se la giornata non è finita, quello che manca per arrivare all'obiettivo */
function foodToday(ctx, us, goal) {
  var day = ctx.days[ctx.asOf] || {}, it = intakeOf(day, true), rec = foodOf(day, it.kcal || 0, us), g = goal && goal.kcal > 0 ? goal : us, left = g.kcal - rec.kcal;
  if (it.usable) return { food: rec, rec: rec.kcal, state: 'completo' };
  if (!(left > 0)) return { food: rec, rec: rec.kcal, state: 'finora' };
  var need = {}, tot = 0, f = { kcal: g.kcal, est: rec.est };
  MK.forEach(function (k) { need[k] = Math.max(0, (g[k] > 0 ? g[k] : us[k] * g.kcal / us.kcal) - rec[k]); tot += EG[k] * need[k]; });
  MK.forEach(function (k) { f[k] = rec[k] + (tot > 0 ? need[k] * left / tot : left * us[k] / us.kcal); });
  return { food: f, rec: rec.kcal, state: 'previsto' };
}
/* info(d) = consumo e obiettivo di un giorno; goal = calorie e macro previsti oggi dal piano */
function scaleTomorrow(ctx, info, goal) {
  var asOf = ctx.asOf, no = function (why) { return { none: true, why: why }; }, t = refWeight(ctx, asOf);
  if (t.none) return no('nessuna_pesata');
  if (t.datato) return no('pesata_vecchia');
  var W = waterTrack(ctx), us = W.us[asOf] || (goal && goal.kcal > 0 ? foodOf({ protein: goal.p, carbs: goal.c, fat: goal.f }, goal.kcal, SPLIT) : null), x = info(asOf);
  if (!us) return no('calorie');
  if (!x || x.B == null) return no('consumo');
  var S = levelSeries(ctx, t), fit = waterFit(ctx, S, W), td = foodToday(ctx, us, goal), acc = weighIns(ctx, asOf).acc, last = acc[acc.length - 1], k = dDiff(last.d, asOf);
  var rho = rhoAt(ctx, asOf), gly = function (d) { return t.ref === 'filtro' && t.run.glyRest ? t.run.glyRest(dAdd(d, -1)) - t.run.glyRest(d) : 0; };
  /* quello che stamattina la bilancia segnava in più (o in meno) e che il cibo non spiega: passa un po' ogni giorno */
  var L0 = S.L(last.d), rest = last.w - (L0 == null ? t.v : L0) - fit.g * (W.at[last.d] ? waterParts(W.at[last.d]).m : 0);
  var fat = ((1 - K.TEF) * td.food.kcal - x.B) / rho, s = waterStep(W.now, td.food, us), p1 = waterParts(s), vero = t.v + fat + gly(dAdd(asOf, 1)), days = [], back = null;
  for (var h = 1; h <= AQ.AHEAD; h++) {
    var d = dAdd(asOf, h), w = fit.g * waterParts(s).m + Math.pow(fit.phi, k + h) * rest;
    days.push({ d: d, vero: vero, acqua: w, c: vero + w });
    if (Math.abs(w) > AQ.CALM) back = null; else if (!back) back = { d: d, giorni: h, vero: vero };
    var y = info(d); vero += (y && y.B != null && y.target != null ? ((1 - K.TEF) * y.target - y.B) / rho : 0) + gly(dAdd(d, 1)); s = waterStep(s, us, us);
  }
  /* quanto porta il cibo di oggi da solo, e quanto porterebbero 100 g di carboidrati in più del solito */
  var calm = { y: 1, ec: 0, es: 0, p: 0 }, sola = waterParts(waterStep(calm, td.food, us)), cento = fit.g * waterParts(waterStep(calm, { kcal: us.kcal + 400, p: us.p, c: us.c + 100, f: us.f }, us)).m;
  var f1 = Math.pow(fit.phi, k + 1), se = S.se(asOf), var1 = fit.s2 * (1 - f1 * f1) / (1 - fit.phi * fit.phi) + 0.0013 + (1 - f1) * (1 - f1) * se * se + Math.pow(fit.sg * p1.m, 2)
    + (td.state === 'completo' ? 0 : 0.01) + (td.food.est ? 0.01 : 0), half = 1.2816 * (1 + 0.75 / (AQ.NU + fit.n)) * Math.sqrt(var1), rc = fit.err.filter(function (e) { return dDiff(e.d, asOf) < AQ.RECENT; }), now = last.d === asOf;
  return {
    d: days[0].d, c: days[0].c, lo: days[0].c - half, hi: days[0].c + half,
    vero: days[0].vero, veroOggi: t.v, acqua: days[0].acqua, grasso: fat, piano: gly(dAdd(asOf, 1)), consumo: x.B + K.TEF * td.food.kcal,
    /* di quello che c'è domani: portato dal cibo di oggi (per causa) e rimasto dai giorni prima */
    daOggi: { carboidrati: fit.g * sola.c, sale: fit.g * sola.s, proteine: fit.g * sola.p }, daPrima: days[0].acqua - fit.g * sola.m,
    cibo: { kcal: td.food.kcal, p: td.food.p, c: td.food.c, f: td.food.f, registrate: td.rec, stato: td.state, stimati: !!td.food.est }, solito: us,
    oggi: now ? { w: last.w, vero: L0 == null ? t.v : L0, acqua: last.w - (L0 == null ? t.v : L0) } : null, ultima: { d: last.d, w: last.w },
    giorni: days, ritorno: back,
    prova: { n: rc.length, errore: rc.length >= 5 ? avg(rc.map(function (e) { return Math.abs(e.w - e.c); })) : null, ultima: rc.length && rc[rc.length - 1].d === asOf ? { d: asOf, prevista: rc[rc.length - 1].c, pesata: rc[rc.length - 1].w } : null },
    risposta: { g: fit.g, sd: fit.sg, phi: fit.phi, n: fit.n, sdBilancia: Math.sqrt(fit.s2), cento: cento }
  };
}
M.scaleTomorrow = scaleTomorrow; M.water = { foodOf: foodOf, usual: usualFood, step: waterStep, parts: waterParts, track: waterTrack, fit: waterFit };
