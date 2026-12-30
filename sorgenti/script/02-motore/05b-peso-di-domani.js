
/* ---------- peso di domani: quanto è grasso, quanto è acqua e cibo, fra quanti giorni passa ----------
   La bilancia segna il peso vero (il livello del filtro) più quello che è di passaggio. Tutto è scritto rispetto a quello
   che si mangia di solito.
   Acqua, dal modello di Hall (2011):
     zuccheri di scorta  dG/dt = 4 · [C − Cs · (G/G0)²] / 4.206            ogni grammo trattiene 2,7 g d'acqua
     liquidi             dE/dt = [sale in più + 4.000 · (C − Cs)/Cs − 3.000 · E] / 3.220
     proteine            una parte di quelle in più resta per qualche giorno, con 1,6 g d'acqua per grammo
   C, Cs = grammi di carboidrati di quel giorno e del solito. I grassi non trattengono acqua: contano nelle calorie.
   Cibo ancora in pancia la mattina dopo: 9,5 g per ogni grammo di fibre in più e 70 g per ogni kg di cibo in più; ogni
   giorno ne resta il 45%. Così passare da 30 a 9 g di fibre al giorno toglie 0,4–0,5 kg in quattro giorni, come misurato
   (Foo 2022). Se l'ultimo pasto è tardi, la mattina dopo c'è ancora una parte in più di quello che si è mangiato.
   Sale, fibre e peso del cibo non sono nel diario: vengono dalle calorie con una media misurata, oppure dal tipo di cibo,
   quando la persona lo dice (campo «cibo» del giorno) o lo dicono i nomi dei pasti.
   Nella vita di tutti i giorni l'acqua è circa metà di quella del modello (tre giorni a +1.450 kcal hanno dato 0,7 kg in
   tutto): si parte da lì (GAIN), poi la risposta di ognuno si impara dalle sue pesate. È una previsione della bilancia:
   non entra nel consumo, nel piano né nella data di arrivo. */
var AQ = { G0: 0.5, G_H2O: 2.7, G_KCAL: 4206.5, C_MIN: 40, C_REF: 200, NA_L: 3220, NA_OUT: 3000, NA_C: 4000, P_KEEP: 0.2, P_OUT: 0.35, P_H2O: 1.6, FIB: 0.0095, CIBO: 0.07, RESTA: 0.45,
  GAIN: 0.45, GAIN_SD: 0.25, PHI: [0.2, 0.35, 0.5, 0.65, 0.8], PHI0: 0.5, PHI_SD: 0.15, NU: 8, BACK: 200, FIT: 120, SPAN: 28, HALF: 8, PRIOR: 2, CALM: 0.2, AHEAD: 14, RECENT: 28, INSOLITO: [500, 0.3] };
M.AQ = AQ;
var FOOD = { p: 'protein', c: 'carbs', f: 'fat' }, SPLIT = { p: 0.05, c: 0.1125, f: 0.0389 };
/* che cosa c'è in 1.000 kcal: fibre (g), peso del cibo (g), sodio (mg). us = una giornata solita (2.560 g di cibo e 4.130 mg
   di sodio per 2.450 kcal, misurati), ex = le calorie in più quando non si sa di che cosa (misura dello stesso studio);
   gli altri sono medie delle tabelle degli alimenti. w = quanto conta quel tipo quando se ne scelgono più di uno: di
   verdura si mangia tanto peso ma poche calorie */
var CIBI = {
  us: { fib: 9, g: 1040, na: 1680 }, ex: { fib: 7, g: 550, na: 1340 },
  dolci: { fib: 7, g: 240, na: 500, w: 1, re: /nutella|cioccolat|dolc[ei]|tort[ae]|gelat|biscott|crema|merendin|brioche|cornett|panetton|pandor|caramell|tiramis|crostat|budin|marmellat|miele|torron|croissant/ },
  snack: { fib: 7, g: 210, na: 2200, w: 1, re: /patatin|fritt|salum|salam[ei]|prosciutt|mortadell|formagg|parmigian|noci\b|mandorl|arachid|frutta secca|anacard|pistacch|popcorn/ },
  pizza: { fib: 9, g: 400, na: 2300, w: 1, re: /pizz|panin|piadin|burger|kebab|focacci|toast|tramezzin|hot dog|sushi|\bpane\b/ },
  verdura: { fib: 42, g: 2100, na: 900, w: 0.3, re: /insalat|verdur|zucchin|pomodor|carot|broccol|spinac|finocch|cetriol|frutta|\bmel[ae]\b|banan|aranc|anguri|melon|fragol|minestr|zupp|vellutat|legum|fagiol|lenticch|\bceci\b|pisell/ },
  piatti: { fib: 8, g: 650, na: 1600, w: 1, re: /past[ae]\b|\bris[oi]\b|risott|pollo|carne|manzo|tacchin|pesce|salmon|tonno|uov[ao]|bistecc|gnocch|lasagn|patat[ae]\b|cous/ },
  bere: { fib: 0, g: 0, na: 100, w: 0.5, re: /birr|\bvin[oi]\b|cocktail|spritz|cola\b|bibit|succ[oh]|aranciat/ }
};
var SALATO = { poco: 0.7, normale: 1, molto: 1.45 }, FINITO = { presto: -0.02, medio: 0, tardi: 0.06 };

/* grammi di un giorno. Quelli che mancano si ricavano dalle calorie rimaste, divise come al solito; lo stesso vale per un
   valore impossibile (più calorie di quelle del giorno: un numero scritto male) */
function foodOf(day, I, us) {
  var o = { kcal: I, est: false }, left = I, miss = [];
  MK.forEach(function (k) { var x = day && day[FOOD[k]]; if (x != null && x !== '' && typeof x !== 'object' && isNum(+x) && +x >= 0 && EG[k] * +x <= 1.25 * I + 100) { o[k] = +x; left -= EG[k] * o[k]; } else { o[k] = 0; miss.push(k); } });
  if (day && day.fiber != null && day.fiber !== '' && isNum(+day.fiber) && +day.fiber >= 0) o.fib = +day.fiber;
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
  /* fibre scritte nel diario: contano rispetto a quelle che scrivi di solito */
  var fb = L.filter(function (x) { return x.food.fib != null; }); if (fb.length >= 4) o.fib = avg(fb.map(function (x) { return x.food.fib; }));
  return o.kcal > 0 ? o : null;
}
/* tipi di cibo di un giorno: quelli scelti rispondendo, oppure (calorie per tipo) quelli riconosciuti nei nomi dei pasti */
function tipiDetti(day) { var k = day && day.cibo && day.cibo.k; return Array.isArray(k) ? k.filter(function (x) { return Object.prototype.hasOwnProperty.call(CIBI, x) && CIBI[x].w > 0; }) : []; }
function tipiDaiPasti(day, I) {
  var by = {}, tot = 0;
  (day && Array.isArray(day.meals) ? day.meals : []).forEach(function (m) {
    if (!m || m.adj || !(m.kcal > 0)) return;
    var n = String(m.name || '').toLowerCase(), k = Object.keys(CIBI).filter(function (x) { return CIBI[x].re && CIBI[x].re.test(n); })[0];
    if (k) { by[k] = (by[k] || 0) + m.kcal; tot += m.kcal; }
  });
  return I > 0 && tot >= 0.4 * I ? by : null;
}
/* calorie arrivate (o tolte) dopo che la persona ha detto che cosa aveva mangiato: cibo.i sono quelle scritte in quel
   momento. Il conto usa sempre quelle di adesso; qui si capisce solo se le risposte vanno riguardate */
function ciboNuovo(day, I) {
  var c = day && day.cibo, i = c ? +c.i : 0;
  return i > 0 && I > 0 && (tipiDetti(day).length || c.s || c.h) && Math.abs(I - i) >= Math.max(100, 0.04 * i) ? I - i : 0;
}
/* fibre (g), peso del cibo (kg) e sodio (mg) di un giorno in più o in meno del solito */
function foodLoad(day, food, us) {
  var I = food.kcal, U = us.kcal, q = day && day.cibo || {}, tipi = tipiDetti(day), by = tipi.length ? null : tipiDaiPasti(day, I), o = { fib: 0, g: 0, na: 0 };
  var metti = function (c, kcal) { for (var k in o) o[k] += kcal / 1000 * c[k]; };
  if (tipi.length) {
    /* di quel tipo sono le calorie in più; se la giornata è normale, un terzo */
    var E = Math.min(I, Math.max(I - U, I / 3)), w = sum(tipi.map(function (k) { return CIBI[k].w; }));
    metti(CIBI.us, I - E); tipi.forEach(function (k) { metti(CIBI[k], E * CIBI[k].w / w); });
  } else if (by) { var noti = Object.keys(by); metti(CIBI.us, Math.max(0, I - sum(noti.map(function (k) { return by[k]; })))); noti.forEach(function (k) { metti(CIBI[k], by[k]); }); }
  else { metti(CIBI.us, U); metti(CIBI.ex, I - U); }
  if (food.fib != null && us.fib != null) o.fib = food.fib; var f0 = food.fib != null && us.fib != null ? us.fib : U / 1000 * CIBI.us.fib;
  var kg = Math.max(0, o.g) / 1000;
  return { fib: clamp(o.fib - f0, -30, 90), kg: clamp(kg - U / 1000 * CIBI.us.g / 1000, -2.5, 6), na: clamp(o.na * (SALATO[q.s] || 1) - U / 1000 * CIBI.us.na, -4000, 9000), tardi: (FINITO[q.h] || 0) * kg, peso: kg, come: tipi.length || q.s || q.h ? 'risposte' : by ? 'pasti' : null };
}
/* un giorno di cibo: y = zuccheri di scorta rispetto al solito, ec ed es = litri in più per carboidrati e sale, p = kg di
   proteine trattenute (soluzioni esatte delle equazioni su un giorno intero), i = kg di cibo in più ancora in pancia,
   t = quello che resta solo la mattina dopo un pasto tardi */
function waterStep(s, food, us, L) {
  L = L || foodLoad(null, food, us);
  var low = Math.max(0, AQ.C_MIN - us.c), cs = us.c + low, q = Math.sqrt((food.c + low) / cs), kap = 4 * cs / (AQ.G_KCAL * AQ.G0), th = Math.tanh(kap * q);
  var out = Math.exp(-AQ.NA_OUT / AQ.NA_L), inn = (1 - out) / AQ.NA_OUT, keep = Math.exp(-AQ.P_OUT);
  return {
    y: q > 1e-6 ? (s.y + q * th) / (1 + s.y * th / q) : s.y / (1 + kap * s.y),
    ec: s.ec * out + inn * AQ.NA_C * clamp((food.c - us.c) / Math.max(us.c, AQ.C_REF), -1, 2),
    es: s.es * out + inn * L.na,
    p: s.p * keep + AQ.P_KEEP * (food.p - us.p) / 1000 * (1 - keep) / AQ.P_OUT,
    i: (s.i || 0) * AQ.RESTA + AQ.FIB * L.fib + AQ.CIBO * L.kg, t: L.tardi
  };
}
/* kg sulla bilancia divisi per causa: m = acqua con la risposta media del modello, i = cibo ancora in pancia */
function waterParts(s) { var o = { c: AQ.G0 * (1 + AQ.G_H2O) * (s.y - 1) + s.ec, s: s.es, p: s.p * (1 + AQ.P_H2O), i: (s.i || 0) + (s.t || 0) }; o.m = o.c + o.s + o.p; return o; }
var CALMA = { y: 1, ec: 0, es: 0, p: 0, i: 0, t: 0 };
/* acqua attesa ogni mattina dal cibo dei giorni prima. Un giorno senza calorie complete conta come uno solito, a meno che
   quello già scritto non sia di più */
function waterTrack(ctx) {
  if (ctx.memo.aq) return ctx.memo.aq;
  var asOf = ctx.asOf, past = [], at = {}, us = {}, s = CALMA, from = dAdd(asOf, -AQ.BACK);
  var ds = Object.keys(ctx.days).filter(function (d) { return d < asOf && d >= from && intakeOf(ctx.days[d], false).usable; }).sort();
  dRange(ds.length ? ds[0] : asOf, asOf).forEach(function (d) {
    var u = usualFood(ctx, past, d), it = intakeOf(ctx.days[d], false), ref = u || planFood(versionAt(ctx.versions, d)) || { p: SPLIT.p, c: SPLIT.c, f: SPLIT.f }, f = null;
    at[d] = s; us[d] = u; if (d === asOf) return;
    if (it.usable || (u && it.kcal > u.kcal)) f = foodOf(ctx.days[d], it.kcal, ref);
    if (it.usable) past.push({ d: d, food: f });
    if (u) s = waterStep(s, f || u, u, f ? foodLoad(ctx.days[d], f, u) : null);
  });
  return (ctx.memo.aq = { at: at, us: us, now: s });
}
/* livello del peso vero giorno per giorno: quello del filtro, o la retta delle pesate quando il consumo è fissato a mano */
function levelSeries(ctx, t) {
  if (t.ref === 'filtro') return { L: function (d) { var x = t.run.days[d]; return x ? x.L : null; }, next: function (d) { var x = t.run.days[d]; return x ? x.Lp : null; }, se: function (d) { var x = t.run.days[d]; return x ? x.LSD : K.LEVEL_ONE; }, sd: t.run.water || KF.WATER, from: dAdd(t.run.start, 3) };
  var at = function (d) { var q = trendAt(ctx, d); return q.none ? null : q; };
  return { L: function (d) { var q = at(d); return q ? q.v : null; }, next: function (d) { var q = at(dAdd(d, -1)); return q ? q.v + (q.slope || 0) : null; }, se: function (d) { var q = at(d); return q ? q.se : K.LEVEL_ONE; }, sd: KF.WATER, from: '' };
}
/* quanto pesa davvero, per questa persona, l'acqua prevista dal modello (g; il cibo in pancia conta così com'è) e quanto dura quello che il cibo non spiega
   (phi): dalle differenze fra ogni pesata e quella che ci si aspettava la sera prima. Con poche pesate resta il punto di
   partenza. Le prove (err) usano per ogni mattina solo i dati dei giorni prima */
function waterFit(ctx, S, W) {
  var acc = weighIns(ctx, ctx.asOf).acc.filter(function (p) { return p.d >= S.from && dDiff(p.d, ctx.asOf) <= AQ.FIT; }), tw = transitionWindows(ctx), obs = [];
  for (var i = 1; i < acc.length; i++) {
    var a = acc[i - 1], b = acc[i], k = dDiff(a.d, b.d), l = S.next(b.d), l0 = S.L(a.d);
    if (k < 1 || k > 7 || l == null || l0 == null) continue;
    var se = S.se(a.d), pb = waterParts(W.at[b.d] || CALMA), pa = waterParts(W.at[a.d] || CALMA);
    obs.push({ d: b.d, w: b.w, k: k, y: b.w - l - pb.i, y0: a.w - l0 - pa.i, m: pb.m, m0: pa.m, se2: se * se, v: 0.0013 + (tw[b.d] ? tw[b.d].v : 0) });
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
  var tot = function (q) { var x = waterParts(q); return fit.g * x.m + x.i; }, L0 = S.L(last.d), rest = last.w - (L0 == null ? t.v : L0) - tot(W.at[last.d] || CALMA);
  var fat = ((1 - K.TEF) * td.food.kcal - x.B) / rho, day = ctx.days[asOf] || {}, load = foodLoad(day, td.food, us), s = waterStep(W.now, td.food, us, load), p1 = waterParts(s), vero = t.v + fat + gly(dAdd(asOf, 1)), days = [], back = null;
  for (var h = 1; h <= AQ.AHEAD; h++) {
    var d = dAdd(asOf, h), w = tot(s) + Math.pow(fit.phi, k + h) * rest;
    days.push({ d: d, vero: vero, acqua: w, c: vero + w });
    if (Math.abs(w) > AQ.CALM) back = null; else if (!back) back = { d: d, giorni: h, vero: vero };
    var y = info(d); vero += (y && y.B != null && y.target != null ? ((1 - K.TEF) * y.target - y.B) / rho : 0) + gly(dAdd(d, 1)); s = waterStep(s, us, us);
  }
  /* quanto porta il cibo di oggi da solo, e quanto porterebbero 100 g di carboidrati in più del solito */
  var sola = waterParts(waterStep(CALMA, td.food, us, load)), cento = tot(waterStep(CALMA, { kcal: us.kcal + 400, p: us.p, c: us.c + 100, f: us.f }, us));
  /* una giornata molto più abbondante del solito, oggi o ieri: vale la pena chiedere che cosa si è mangiato */
  var ieri = dAdd(asOf, -1), dy = ctx.days[ieri] || {}, iy = intakeOf(dy, false), uy = W.us[ieri], chi = function (d, q, I, u) { var by = tipiDaiPasti(q, I); return { d: d, kcal: I, inPiu: I - u.kcal, insolito: I - u.kcal >= Math.max(AQ.INSOLITO[0], AQ.INSOLITO[1] * u.kcal), nuove: ciboNuovo(q, I), risposte: q.cibo || null, pasti: by ? Object.keys(by) : [] }; };
  var qo = chi(asOf, day, td.rec, us), qi = iy.kcal > 0 && uy ? chi(ieri, dy, iy.kcal, uy) : null, domanda = qo.insolito || qo.nuove || !qi || !(qi.insolito || qi.nuove) ? qo : qi;
  /* senza sapere che cosa si è mangiato in più, il peso del cibo e il sale restano più incerti */
  var ignoto = (load.come ? 0.08 : 0.18) * Math.abs(td.food.kcal - us.kcal) / 1000;
  var f1 = Math.pow(fit.phi, k + 1), se = S.se(asOf), var1 = fit.s2 * (1 - f1 * f1) / (1 - fit.phi * fit.phi) + 0.0013 + (1 - f1) * (1 - f1) * se * se + Math.pow(fit.sg * p1.m, 2)
    + (td.state === 'completo' ? 0 : 0.01) + (td.food.est ? 0.01 : 0) + ignoto * ignoto, half = 1.2816 * (1 + 0.75 / (AQ.NU + fit.n)) * Math.sqrt(var1), rc = fit.err.filter(function (e) { return dDiff(e.d, asOf) < AQ.RECENT; }), now = last.d === asOf;
  return {
    d: days[0].d, c: days[0].c, lo: days[0].c - half, hi: days[0].c + half,
    vero: days[0].vero, veroOggi: t.v, acqua: days[0].acqua, grasso: fat, piano: gly(dAdd(asOf, 1)), consumo: x.B + K.TEF * td.food.kcal,
    /* di quello che c'è domani: portato dal cibo di oggi (per causa) e rimasto dai giorni prima */
    daOggi: { carboidrati: fit.g * sola.c, sale: fit.g * sola.s, proteine: fit.g * sola.p, pancia: sola.i }, daPrima: days[0].acqua - fit.g * sola.m - sola.i, carico: load, domanda: domanda,
    cibo: { kcal: td.food.kcal, p: td.food.p, c: td.food.c, f: td.food.f, registrate: td.rec, stato: td.state, stimati: !!td.food.est }, solito: us,
    oggi: now ? { w: last.w, vero: L0 == null ? t.v : L0, acqua: last.w - (L0 == null ? t.v : L0) } : null, ultima: { d: last.d, w: last.w },
    giorni: days, ritorno: back,
    prova: { n: rc.length, errore: rc.length >= 5 ? avg(rc.map(function (e) { return Math.abs(e.w - e.c); })) : null, ultima: rc.length && rc[rc.length - 1].d === asOf ? { d: asOf, prevista: rc[rc.length - 1].c, pesata: rc[rc.length - 1].w } : null },
    risposta: { g: fit.g, sd: fit.sg, phi: fit.phi, n: fit.n, sdBilancia: Math.sqrt(fit.s2), cento: cento }
  };
}
M.scaleTomorrow = scaleTomorrow; M.water = { CIBI: CIBI, CALMA: CALMA, foodOf: foodOf, usual: usualFood, load: foodLoad, step: waterStep, parts: waterParts, track: waterTrack, fit: waterFit };
