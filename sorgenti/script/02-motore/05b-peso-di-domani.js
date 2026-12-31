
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
   tutto): si parte da lì (GAIN), poi la risposta di ognuno si impara dalle sue pesate, causa per causa («impara»). È una
   previsione della bilancia: non entra nel consumo, nel piano né nella data di arrivo. */
var AQ = { G0: 0.5, G_H2O: 2.7, G_KCAL: 4206.5, C_MIN: 40, C_REF: 200, NA_L: 3220, NA_OUT: 3000, NA_C: 4000, P_KEEP: 0.2, P_OUT: 0.35, P_H2O: 1.6, FIB: 0.0095, CIBO: 0.07, RESTA: 0.45,
  GAIN: 0.45, GAIN_SD: 0.28, BACK: 240, SPAN: 28, HALF: 8, PRIOR: 2, CALM: 0.2, AHEAD: 14, RECENT: 28, INSOLITO: [500, 0.3],
  /* come impara: vedi «impara» */
  PHI: [0.2, 0.5], RHO: [0.4, 0.55, 0.7], SD: [0.13, 0.2, 0.31, 0.47], R0: 0.006, QL: 0.0009, VUOTO: [0.0012, 0.02], HUB: 12.25, IGNOTO: 0.25, DETTO: 0.12, OBLIO: 500, P0: 0.5, DERIVA: [0.05, 0.007, 0.97], VIA: 0.2, TANTO: 500, GYM: 0.5, PRIME: 5, TROPPO: 3 };
M.AQ = AQ;
var FOOD = { p: 'protein', c: 'carbs', f: 'fat' }, SPLIT = { p: 0.05, c: 0.1125, f: 0.0389 };
/* che cosa c'è in 1.000 kcal: fibre (g), peso del cibo (g), sodio (mg). us = una giornata solita (2.560 g di cibo e 4.130 mg
   di sodio per 2.450 kcal, misurati), ex = le calorie in più quando non si sa di che cosa (misura dello stesso studio);
   gli altri sono medie delle tabelle degli alimenti, mac = proteine, carboidrati e grassi (g). w = quanto conta quel tipo quando se ne scelgono più di uno: di
   verdura si mangia tanto peso ma poche calorie */
var CIBI = {
  us: { fib: 9, g: 1040, na: 1680 }, ex: { fib: 7, g: 550, na: 1340 },
  dolci: { fib: 7, g: 240, na: 500, w: 1, mac: [13, 121, 48], re: /nutella|cioccolat|dolc[ei]|tort[ae]|gelat|biscott|crema|merendin|brioche|cornett|panetton|pandor|caramell|tiramis|crostat|budin|marmellat|miele|torron|croissant/ },
  snack: { fib: 7, g: 210, na: 2200, w: 1, mac: [35, 75, 62], re: /patatin|fritt|salum|salam[ei]|prosciutt|mortadell|formagg|parmigian|noci\b|mandorl|arachid|frutta secca|anacard|pistacch|popcorn/ },
  pizza: { fib: 9, g: 400, na: 2300, w: 1, mac: [43, 128, 35], re: /pizz|panin|piadin|burger|kebab|focacci|toast|tramezzin|hot dog|sushi|\bpane\b/ },
  verdura: { fib: 42, g: 2100, na: 900, w: 0.3, mac: [30, 195, 11], re: /insalat|verdur|zucchin|pomodor|carot|broccol|spinac|finocch|cetriol|frutta|\bmel[ae]\b|banan|aranc|anguri|melon|fragol|minestr|zupp|vellutat|legum|fagiol|lenticch|\bceci\b|pisell/ },
  piatti: { fib: 8, g: 650, na: 1600, w: 1, mac: [65, 105, 35], re: /past[ae]\b|\bris[oi]\b|risott|pollo|carne|manzo|tacchin|pesce|salmon|tonno|uov[ao]|bistecc|gnocch|lasagn|patat[ae]\b|cous/ },
  bere: { fib: 0, g: 0, na: 100, w: 0.5, mac: [5, 110, 0], re: /birr|\bvin[oi]\b|cocktail|spritz|cola\b|bibit|succ[oh]|aranciat/ }
};
var TIPI = Object.keys(CIBI).filter(function (k) { return CIBI[k].w > 0; });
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
  var I = food.kcal, U = us.kcal, q = day && day.cibo || {}, tipi = tipiDetti(day), by = tipi.length ? null : tipiDaiPasti(day, I), o = { fib: 0, g: 0, na: 0 }, di = {};
  var metti = function (c, kcal) { for (var k in o) o[k] += kcal / 1000 * c[k]; };
  if (tipi.length) {
    /* di quel tipo sono le calorie in più; se la giornata è normale, un terzo */
    var E = Math.min(I, Math.max(I - U, I / 3)), w = sum(tipi.map(function (k) { return CIBI[k].w; }));
    metti(CIBI.us, I - E); tipi.forEach(function (k) { metti(CIBI[k], E * CIBI[k].w / w); di[k] = E * CIBI[k].w / w / 1000; });
  } else if (by) { var noti = Object.keys(by); metti(CIBI.us, Math.max(0, I - sum(noti.map(function (k) { return by[k]; })))); noti.forEach(function (k) { metti(CIBI[k], by[k]); di[k] = Math.max(0, I - U) * by[k] / sum(noti.map(function (q) { return by[q]; })) / 1000; }); }
  else { metti(CIBI.us, U); metti(CIBI.ex, I - U); }
  if (food.fib != null && us.fib != null) o.fib = food.fib; var f0 = food.fib != null && us.fib != null ? us.fib : U / 1000 * CIBI.us.fib;
  var kg = Math.max(0, o.g) / 1000;
  return { fib: clamp(o.fib - f0, -30, 90), kg: clamp(kg - U / 1000 * CIBI.us.g / 1000, -2.5, 6), na: clamp(o.na * (SALATO[q.s] || 1) - U / 1000 * CIBI.us.na, -4000, 9000), tardi: (FINITO[q.h] || 0) * kg, peso: kg, tipi: di, come: tipi.length || q.s || q.h ? 'risposte' : by ? 'pasti' : null };
}
/* un giorno di cibo: y = zuccheri di scorta rispetto al solito, ec ed es = litri in più per carboidrati e sale, p = kg di
   proteine trattenute (soluzioni esatte delle equazioni su un giorno intero), i = kg di cibo in più ancora in pancia,
   t = quello che resta solo la mattina dopo un pasto tardi. Poi le cause che nessuna tabella dice, e che pesano solo per
   come risponde questa persona: b = grande mangiata, g = palestra, k = tipi di cibo (in migliaia di kcal) */
function waterStep(s, food, us, L) {
  L = L || foodLoad(null, food, us);
  var low = Math.max(0, AQ.C_MIN - us.c), cs = us.c + low, q = Math.sqrt((food.c + low) / cs), kap = 4 * cs / (AQ.G_KCAL * AQ.G0), th = Math.tanh(kap * q);
  var out = Math.exp(-AQ.NA_OUT / AQ.NA_L), inn = (1 - out) / AQ.NA_OUT, keep = Math.exp(-AQ.P_OUT);
  return {
    y: q > 1e-6 ? (s.y + q * th) / (1 + s.y * th / q) : s.y / (1 + kap * s.y),
    ec: s.ec * out + inn * AQ.NA_C * clamp((food.c - us.c) / Math.max(us.c, AQ.C_REF), -1, 2),
    es: s.es * out + inn * L.na,
    p: s.p * keep + AQ.P_KEEP * (food.p - us.p) / 1000 * (1 - keep) / AQ.P_OUT,
    i: (s.i || 0) * AQ.RESTA + AQ.FIB * L.fib + AQ.CIBO * L.kg, t: L.tardi,
    b: (s.b || 0) * AQ.RESTA + Math.max(0, food.kcal - us.kcal - AQ.TANTO) / 1000, g: (s.g || 0) * AQ.GYM + (L.gym || 0),
    k: TIPI.reduce(function (o, x) { var v = (s.k && s.k[x] || 0) * AQ.RESTA + (L.tipi && L.tipi[x] || 0); if (v > 1e-4) o[x] = v; return o; }, {})
  };
}
/* kg sulla bilancia divisi per causa: m = acqua con la risposta media del modello, i = cibo ancora in pancia */
function waterParts(s) { var o = { c: AQ.G0 * (1 + AQ.G_H2O) * (s.y - 1) + s.ec, s: s.es, p: s.p * (1 + AQ.P_H2O), i: (s.i || 0) + (s.t || 0) }; o.m = o.c + o.s + o.p; return o; }
var CALMA = { y: 1, ec: 0, es: 0, p: 0, i: 0, t: 0, b: 0, g: 0, k: {} };
/* il cibo di oggi, o di ieri quando non è stato confermato: quello registrato; se la giornata non è finita (o ieri è rimasto a
   metà), quello che manca per arrivare all'obiettivo */
function foodOn(ctx, d, us, goal) {
  var day = ctx.days[d] || {}, it = intakeOf(day, d === ctx.asOf), rec = foodOf(day, it.kcal || 0, us), g = goal && goal.kcal > 0 ? goal : us, left = g.kcal - rec.kcal;
  if (it.usable) return { food: rec, rec: rec.kcal, state: 'completo' };
  if (!(left > 0)) return { food: rec, rec: rec.kcal, state: 'finora' };
  var need = {}, tot = 0, f = { kcal: g.kcal, est: rec.est };
  MK.forEach(function (k) { need[k] = Math.max(0, (g[k] > 0 ? g[k] : us[k] * g.kcal / us.kcal) - rec[k]); tot += EG[k] * need[k]; });
  MK.forEach(function (k) { f[k] = rec[k] + (tot > 0 ? need[k] * left / tot : left * us[k] / us.kcal); });
  return { food: f, rec: rec.kcal, state: 'previsto' };
}
function loadOn(ctx, d, food, us) { var L = foodLoad(ctx.days[d] || {}, food, us); L.gym = (ctx.byDate && ctx.byDate[d] || []).length ? 1 : 0; return L; }
/* che cosa porta ogni mattina quello che si è mangiato il giorno prima. Un giorno senza calorie complete conta come uno
   solito, a meno che quello già scritto non sia di più; ieri, se è rimasto a metà, conta come lo contava ieri sera.
   porta = kg di ogni causa portati da quel giorno, prima di sapere come risponde questa persona; I = calorie di ogni giorno, solo quando si sanno; x = quanto è incerto quello che si è mangiato in più; chi = cause in gioco */
function waterTrack(ctx, goalOf) {
  if (ctx.memo.aq) return ctx.memo.aq;
  var asOf = ctx.asOf, ieri = dAdd(asOf, -1), past = [], porta = {}, us = {}, I = {}, x = {}, chi = {}, from = dAdd(asOf, -AQ.BACK);
  var ds = Object.keys(ctx.days).filter(function (d) { return d < asOf && d >= from && intakeOf(ctx.days[d], false).usable; }).sort();
  dRange(ds.length ? ds[0] : asOf, asOf).forEach(function (d) {
    var u = usualFood(ctx, past, d), it = intakeOf(ctx.days[d], false), ref = u || planFood(versionAt(ctx.versions, d)) || { p: SPLIT.p, c: SPLIT.c, f: SPLIT.f }, f = null, L = null;
    us[d] = u; if (d === asOf) return;
    if (it.usable || (u && it.kcal > u.kcal)) f = foodOf(ctx.days[d], it.kcal, ref); else if (d === ieri && u && goalOf) f = foodOn(ctx, d, u, goalOf(d)).food;
    if (it.usable) past.push({ d: d, food: f }); if (f) I[d] = f.kcal;
    if (u) { L = loadOn(ctx, d, f || u, u); porta[d] = causeDi(waterStep(CALMA, f || u, u, L)); x[d] = ignoto(L, f || u, u); chi[d] = inGioco(L, f || u, u); }
  });
  return (ctx.memo.aq = { da: ds.length ? ds[0] : asOf, us: us, I: I, porta: porta, x: x, chi: chi });
}
/* senza sapere che cosa si è mangiato in più, il peso del cibo e il sale restano più incerti */
function ignoto(L, food, us) { return (L.come ? AQ.DETTO : AQ.IGNOTO) * Math.abs(food.kcal - us.kcal) / 1000; }

/* le cause che quel giorno si facevano sentire davvero: solo quelle insegnano qualcosa */
function inGioco(L, f, u) {
  var o = TIPI.filter(function (k) { return L.tipi[k] >= 0.15; }), se = function (k, si) { if (si) o.push(k); };
  se('carbo', Math.abs(f.c - u.c) > 60); se('sale', Math.abs(L.na) > 800); se('pancia', Math.abs(L.kg) > 0.3); se('tardi', !!L.tardi); se('tanto', f.kcal - u.kcal > AQ.TANTO); se('palestra', L.gym > 0);
  return o;
}

/* ---------- impara: ogni pesata corregge il calcolo ----------
   Un filtro solo segue insieme tre cose, e ogni mattina si aspetta
       bilancia = livello + saltelli + avanzo + somma(risposta · causa)
     livello    cambia con le calorie del giorno (mangiate meno consumate) e con la deriva: il ritmo che le calorie non spiegano
     saltelli   le differenze di tutti i giorni, che spariscono quasi subito (phi)
     avanzo     quello che una giornata diversa dal solito ha lasciato in corpo e che le cause non spiegano
     risposta   quanto pesa ogni causa su questa persona: acqua dei carboidrati, sale, cibo in pancia, cena tardi, grandi
                mangiate, palestra, e ogni tipo di cibo detto nelle risposte (fritti, pizza, dolci…)
   Si parte dalle medie misurate. Quando la bilancia dice un'altra cosa l'errore si divide fra le cause in gioco quella mattina,
   di più fra quelle ancora incerte: dopo qualche pizza si sa quanto pesa la pizza a te. Il passato lontano conta un po' meno.
   Cause e avanzo vanno via piano, una parte al giorno (rho): è il tempo che questa persona ci mette a smaltire. Tenerli separati dai
   saltelli conta: insieme, l'acqua di una grande mangiata sembrava sparire in una notte. Quei tempi, e quanto balla la bilancia,
   cambiano da uno all'altro: girano più filtri insieme e pesa di più chi ha sbagliato meno. Una pesata molto strana (oltre 3,5 volte l'atteso) insegna poco. Contano anche quelle «da controllare»: dopo una grande
   mangiata la bilancia salta davvero, ed è la mattina che insegna di più. Provato su persone inventate (tests/persone-simulate):
   sbaglia sempre meno di prima, e dopo le grandi mangiate l'errore scende con il tempo.
   Ogni previsione passata (prova) usa solo i dati dei giorni prima. Accanto girano gli stessi filtri con le medie di tutti, senza
   imparare (c0): dicono quanto serve aver imparato. */
var CAUSE = ['carbo', 'sale', 'pancia', 'tardi', 'tanto', 'palestra'].concat(TIPI);
/* media, quanto cambia da persona a persona, e i limiti oltre i quali non ha senso (il sale non fa pesare meno) */
var MEDIA = { carbo: [AQ.GAIN, AQ.GAIN_SD, 0, 1.6], sale: [AQ.GAIN, AQ.GAIN_SD, 0, 1.6], pancia: [1, 0.35, 0.1, 2.5], tardi: [1, 0.5, 0, 3], tanto: [0, 0.15, -0.6, 0.8], palestra: [0, 0.08, -0.4, 0.6] };
TIPI.forEach(function (k) { MEDIA[k] = [0, 0.15, -0.5, 0.8]; });
function causeDi(s) { var p = waterParts(s); return [p.c + p.p, p.s, s.i || 0, s.t || 0, s.b || 0, s.g || 0].concat(TIPI.map(function (k) { return s.k && s.k[k] || 0; })); }
/* un filtro: z = livello, saltelli, deriva, avanzo, risposte; P = quanto sono incerti, uno rispetto all'altro; X = cause ancora in corpo */
function fNuovo(phi, rho, sd, w, fermo) {
  var n = fermo ? 4 : 4 + CAUSE.length, z = new Float64Array(n), P = new Float64Array(n * n), a = (phi - 0.4) / 0.2, b = Math.log(sd / 0.2) / 0.5, c = (rho - 0.55) / 0.12;
  z[0] = w; P[0] = AQ.P0; P[n + 1] = sd * sd / (1 - phi * phi); P[2 * (n + 1)] = AQ.DERIVA[0] * AQ.DERIVA[0]; if (!fermo) CAUSE.forEach(function (k, j) { z[4 + j] = MEDIA[k][0]; P[(4 + j) * (n + 1)] = MEDIA[k][1] * MEDIA[k][1]; });
  return { phi: phi, rho: rho, sd: sd, z: z, P: P, n: n, X: CAUSE.map(function () { return 0; }), L: -0.5 * (a * a + b * b + c * c) };
}
function fCopia(f) { return { phi: f.phi, rho: f.rho, sd: f.sd, z: f.z.slice(), P: f.P.slice(), n: f.n, X: f.X, L: f.L }; }
/* acqua e cibo ancora in corpo: avanzo più cause (con le medie di tutti quando il filtro non impara) */
function fCibo(f) { var w = f.z[3], X = f.X; for (var j = 0; j < X.length; j++) if (X[j]) w += X[j] * (f.n > 4 ? f.z[4 + j] : MEDIA[CAUSE[j]][0]); return w; }
/* che cosa si aspetta: m, con quanta incertezza (v), e come ogni parte c'entra (h) */
function fVede(f, R) {
  var n = f.n, P = f.P, X = f.X, m = f.z[0] + f.z[1] + fCibo(f), h = new Float64Array(n), v = R, a, b, su = []; if (n > 4) for (b = 0; b < X.length; b++) if (X[b]) su.push(b);
  for (a = 0; a < n; a++) { var q = P[a * n] + P[a * n + 1] + P[a * n + 3]; for (b = 0; b < su.length; b++) q += P[a * n + 4 + su[b]] * X[su[b]]; h[a] = q; }
  v += h[0] + h[1] + h[3]; for (b = 0; b < su.length; b++) v += X[su[b]] * h[4 + su[b]];
  return { m: m, v: v, h: h };
}
function fPesata(f, o, w) {
  var n = f.n, e = w - o.m, u = e * e / o.v, v = u > AQ.HUB ? e * e / AQ.HUB : o.v, a, b;
  for (a = 0; a < n; a++) { f.z[a] += o.h[a] / v * e; if (o.h[a]) for (b = 0; b < n; b++) f.P[a * n + b] -= o.h[a] * o.h[b] / v; }
  for (a = 4; a < n; a++) { var q = MEDIA[CAUSE[a - 4]]; f.z[a] = clamp(f.z[a], q[2], q[3]); }
  f.L -= 0.5 * (Math.log(o.v) + Math.min(u, AQ.HUB));
}
/* passa un giorno: dL = kg veri presi o persi, q = quanto può essersi spostato il livello per altro (l'acqua persa all'inizio di una
   dieta, una malattia), porta = quello che arriva dal cibo, x = quanto è incerto. La deriva è il ritmo che le calorie non spiegano: se
   ogni mattina sei un etto sotto l'atteso, si impara. Più c'è da smaltire, meno si sa quanto ne va via in un giorno (VIA) */
function fGiorno(f, dL, vuoto, q, porta, x) {
  var n = f.n, P = f.P, dr = AQ.DERIVA, via = AQ.VIA * fCibo(f), rho = f.rho, b, j, k = [1, f.phi, dr[2], rho];
  f.z[0] += dL + f.z[2]; for (j = 1; j < 4; j++) f.z[j] *= k[j];
  for (b = 0; b < n; b++) { P[b] += P[2 * n + b]; for (j = 1; j < 4; j++) P[j * n + b] *= k[j]; }
  for (b = 0; b < n; b++) { P[b * n] += P[b * n + 2]; for (j = 1; j < 4; j++) P[b * n + j] *= k[j]; }
  P[0] += AQ.QL + (vuoto ? AQ.VUOTO[0] : 0) + (q || 0); P[n + 1] += f.sd * f.sd + (vuoto ? AQ.VUOTO[1] : 0); P[2 * (n + 1)] += dr[1] * dr[1]; P[3 * (n + 1)] += (x || 0) * (x || 0) + via * via;
  for (j = 4; j < n; j++) P[j * (n + 1)] += MEDIA[CAUSE[j - 4]][1] * MEDIA[CAUSE[j - 4]][1] / AQ.OBLIO;
  f.X = f.X.map(function (y, i) { return rho * y + (porta ? porta[i] : 0); });
}
/* i filtri insieme: ognuno pesa per quanto ci ha preso finora */
function fPesi(F) { var top = Math.max.apply(null, F.map(function (f) { return f.L; })), q = F.map(function (f) { return Math.exp(f.L - top); }), t = sum(q); return q.map(function (x) { return x / t; }); }
function fMedia(F, q, val) { var s = 0; F.forEach(function (f, i) { s += q[i] * val(f, i); }); return s; }
function fRisposte(F) { var q = fPesi(F); return CAUSE.map(function (k, j) { var m = fMedia(F, q, function (f) { return f.z[4 + j]; }); return { k: k, v: m, sd: Math.sqrt(fMedia(F, q, function (f) { return f.P[(4 + j) * (f.n + 1)] + Math.pow(f.z[4 + j] - m, 2); })) }; }); }
function impara(ctx, W, info, gly) {
  if (ctx.memo.impara) return ctx.memo.impara;
  var asOf = ctx.asOf, ieri = dAdd(asOf, -1), wi = weighIns(ctx, asOf), acc = wi.acc.concat(wi.flagged).sort(function (a, b) { return a.d < b.d ? -1 : 1; }), tw = transitionWindows(ctx), pesata = {}, inizio = null, F = [], F0 = [], o = { n: 0, prova: [], stato: {}, volte: {}, pesate: [], ultima: null, incerto: 1 }, strana = {}, grandi = { n: 3, u: 3 };
  wi.flagged.forEach(function (p) { strana[p.d] = 1; });
  acc.forEach(function (p) { pesata[p.d] = p.w; if (!inizio && p.d >= dAdd(W.da, -14)) inizio = p.d; });
  if (!inizio && acc.length) inizio = acc[acc.length - 1].d;
  if (!inizio) return (ctx.memo.impara = o);
  AQ.PHI.forEach(function (phi) { AQ.RHO.forEach(function (rho) { AQ.SD.forEach(function (sd) { F.push(fNuovo(phi, rho, sd, pesata[inizio])); F0.push(fNuovo(phi, rho, sd, pesata[inizio], true)); }); }); });
  o.pesate.push({ d: inizio, w: pesata[inizio] });
  dRange(inizio, asOf).forEach(function (d) {
    var w = pesata[d], prima = dAdd(d, -1);
    if (w != null && d > inizio) {
      var R = AQ.R0, q = fPesi(F), V = F.map(function (f) { return fVede(f, R); }), X = CAUSE.map(function (k, j) { return fMedia(F, q, function (f) { return f.X[j]; }); });
      var c = fMedia(F, q, function (f, i) { return V[i].m; }), v = fMedia(F, q, function (f, i) { return V[i].v + Math.pow(V[i].m - c, 2); }), R0 = d === asOf ? fRisposte(F) : null;
      /* oltre tre chili da quello che ci si aspetta non è acqua: è un numero scritto male */
      if (!(strana[d] && Math.abs(w - c) > AQ.TROPPO)) { o.n++; o.pesate.push({ d: d, w: w }); var q0 = fPesi(F0), V0 = F0.map(function (f) { return fVede(f, R); });
      if (o.n > AQ.PRIME) o.prova.push({ d: d, w: w, c: c, sd: Math.sqrt(v), c0: fMedia(F0, q0, function (f, i) { return V0[i].m; }), grande: (W.chi[prima] || []).indexOf('tanto') >= 0 });
      /* se dopo le grandi mangiate sbaglia più di quanto dica la fascia, la prossima volta la fascia è più larga (e viceversa) */
      if ((W.chi[prima] || []).indexOf('tanto') >= 0) { grandi.n++; grandi.u += Math.min(9, (w - c) * (w - c) / v); o.incerto = clamp(Math.sqrt(grandi.u / grandi.n), 0.8, 2.5); }
      F.forEach(function (f, i) { fPesata(f, V[i], w); }); F0.forEach(function (f, i) { fPesata(f, V0[i], w); });
      (W.chi[prima] || []).forEach(function (k) { o.volte[k] = (o.volte[k] || 0) + 1; });
      if (R0) { var R1 = fRisposte(F); o.ultima = { d: d, w: w, c: c, sd: Math.sqrt(v), corretto: CAUSE.map(function (k, j) { return { k: k, kg: (R1[j].v - R0[j].v) * X[j], x: X[j] }; }).filter(function (z) { return Math.abs(z.kg) >= 0.01; }).sort(function (a, b) { return Math.abs(b.kg) - Math.abs(a.kg); }) }; }
      }
    }
    if (d === ieri || d === asOf) o.stato[d] = F.map(fCopia);
    if (d === asOf) return;
    var y = info(d), I = W.I[d], dL = I != null && y && y.B != null ? ((1 - K.TEF) * I - y.B) / rhoAt(ctx, d) : 0; var dopo = tw[dAdd(d, 1)]; F.concat(F0).forEach(function (f) { fGiorno(f, dL + gly(dAdd(d, 1)), I == null, dopo ? dopo.v : 0, W.porta[d], (W.x[d] || 0) * o.incerto); });
  });
  return (ctx.memo.impara = o);
}
/* quanto sbaglia nei giorni normali: quattro settimane alla volta, le ultime sei volte. L'ultima è «adesso», la prima dice da dove si è
   partiti. Le mattine dopo una grande mangiata stanno a parte: sono poche, sbagliano molto di più e coprirebbero tutto il resto */
function quantoSbaglia(tutte, asOf) {
  var P = tutte.filter(function (x) { return !x.grande; });
  var o = { n: 0, tutte: tutte.length, errore: null, prima: null, tappe: [], grandi: null }, B = tutte.filter(function (x) { return x.grande; });
  /* quanto sbaglia lì, e quanto sbaglierebbe con le medie di tutti */
  if (B.length >= 2) o.grandi = { n: B.length, e: avg(B.map(function (x) { return Math.abs(x.w - x.c); })), senza: avg(B.map(function (x) { return Math.abs(x.w - x.c0); })) };
  for (var i = 0; i < 6; i++) {
    var a = dAdd(asOf, 1 - AQ.RECENT * (i + 1)), b = dAdd(asOf, -AQ.RECENT * i), L = P.filter(function (x) { return x.d >= a && x.d <= b; }); if (!i) o.n = L.length;
    if (L.length < 5) { if (!i) continue; break; }
    o.tappe.unshift({ da: L[0].d > a ? L[0].d : a, a: b, n: L.length, e: avg(L.map(function (x) { return Math.abs(x.w - x.c); })) });
  }
  var T = o.tappe; if (T.length && o.n >= 5) { o.errore = T[T.length - 1].e; if (T.length > 1) o.prima = T[0].e; } else o.tappe = [];
  return o;
}
/* la bilancia della mattina dopo «base». base = oggi: il peso di domani. base = ieri: quello di stamattina, finché non ci si pesa.
   info(d) = consumo e obiettivo di un giorno; goalOf(d) = calorie e macro previsti dal piano */
function scaleMorning(ctx, info, goalOf, base) {
  var asOf = ctx.asOf, no = function (why) { return { none: true, why: why }; }, t = refWeight(ctx, asOf), piano = typeof goalOf === 'function' ? goalOf : function () { return goalOf; };
  if (t.none) return no('nessuna_pesata');
  if (t.datato) return no('pesata_vecchia');
  var W = waterTrack(ctx, piano), goal = piano(base), us = W.us[base] || (goal && goal.kcal > 0 ? foodOf({ protein: goal.p, carbs: goal.c, fat: goal.f }, goal.kcal, SPLIT) : null), x = info(base);
  if (!us) return no('calorie');
  if (!x || x.B == null) return no('consumo');
  var gly = function (d) { return t.ref === 'filtro' && t.run.glyRest ? t.run.glyRest(dAdd(d, -1)) - t.run.glyRest(d) : 0; };
  var T = dAdd(base, 1), I = impara(ctx, W, info, gly), F = I.stato[base], last = I.pesate.filter(function (p) { return p.d <= base; }).pop();
  if (!F || !last) return no('nessuna_pesata');
  var rho = rhoAt(ctx, base), td = foodOn(ctx, base, us, goal), day = ctx.days[base] || {}, load = loadOn(ctx, base, td.food, us), solo = waterStep(CALMA, td.food, us, load), porta = causeDi(solo);
  var fat = ((1 - K.TEF) * td.food.kcal - x.B) / rho, glyT = gly(T), vero = base === asOf ? t.v + fat + glyT : t.v, veroBase = vero - fat - glyT;
  var q = fPesi(F), R = fRisposte(F), g = {}, dopo = F.map(fCopia); R.forEach(function (r) { g[r.k] = r.v; });
  var tot = function (st) { var v = causeDi(st), w = 0; CAUSE.forEach(function (k, j) { w += g[k] * v[j]; }); return w; };
  /* incertezza: quella del filtro, più quello che non si sa del cibo di quel giorno */
  var ign = ignoto(load, td.food, us) * I.incerto; var twT = transitionWindows(ctx)[T]; dopo.forEach(function (f) { fGiorno(f, fat + glyT, false, twT ? twT.v : 0, porta, ign); });
  var V = dopo.map(function (f) { return fVede(f, AQ.R0 + (td.state === 'completo' ? 0 : 0.01) + (td.food.est ? 0.01 : 0)); }), c = fMedia(dopo, q, function (f, i) { return V[i].m; });
  var half = 1.2816 * (1 + 0.6 / (6 + I.n)) * Math.sqrt(fMedia(dopo, q, function (f, i) { return V[i].v + Math.pow(V[i].m - c, 2); }));
  /* le mattine dopo: acqua e cibo che se ne vanno, e la differenza dal peso vero dell'app che si chiude in pochi giorni */
  var scarto = fMedia(F, q, function (f) { return f.z[0]; }) - veroBase, days = [], back = null, v = vero;
  for (var h = 1; h <= AQ.AHEAD; h++) {
    var d = dAdd(base, h), w = h === 1 ? c - vero : fMedia(dopo, q, function (f) { return f.z[1] * Math.pow(f.phi, h - 1) + fCibo(f) * Math.pow(f.rho, h - 1); }) + scarto * Math.pow(0.6, h - 1);
    days.push({ d: d, vero: v, acqua: w, c: v + w });
    if (Math.abs(w) > AQ.CALM) back = null; else if (!back) back = { d: d, giorni: h, vero: v };
    var y = info(d); v += (y && y.B != null && y.target != null ? ((1 - K.TEF) * y.target - y.B) / rho : 0) + gly(dAdd(d, 1));
  }
  /* quanto porta il cibo di quel giorno da solo, causa per causa; quanto porterebbero 100 g di carboidrati in più del solito, e
     1.000 kcal in più di ogni tipo di cibo: su questa persona e in media */
  var sola = waterParts(solo), cento = tot(waterStep(CALMA, { kcal: us.kcal + 400, p: us.p, c: us.c + 100, f: us.f }, us));
  var oggi = { carboidrati: g.carbo * sola.c, sale: g.sale * sola.s, proteine: g.carbo * sola.p, pancia: g.pancia * solo.i + g.tardi * solo.t };
  oggi.tuo = tot(solo) - oggi.carboidrati - oggi.sale - oggi.proteine - oggi.pancia;
  var mille = function (k) {
    var m = CIBI[k].mac, f = { kcal: us.kcal + 1000, p: us.p + m[0], c: us.c + m[1], f: us.f + m[2] }, st = waterStep(CALMA, f, us, foodLoad({ cibo: { k: [k] } }, f, us)), v = causeDi(st), a = 0, b = 0;
    CAUSE.forEach(function (n, j) { a += g[n] * v[j]; b += MEDIA[n][0] * v[j]; }); return { k: k, kg: a, media: b, volte: I.volte[k] || 0 };
  };
  /* una giornata molto più abbondante del solito, quella o la precedente: vale la pena chiedere che cosa si è mangiato */
  var ieri = dAdd(base, -1), dy = ctx.days[ieri] || {}, iy = intakeOf(dy, false), uy = W.us[ieri], chi = function (d, q, I, u) { var by = tipiDaiPasti(q, I); return { d: d, kcal: I, inPiu: I - u.kcal, insolito: I - u.kcal >= Math.max(AQ.INSOLITO[0], AQ.INSOLITO[1] * u.kcal), nuove: ciboNuovo(q, I), risposte: q.cibo || null, pasti: by ? Object.keys(by) : [] }; };
  var qo = chi(base, day, td.rec, us), qi = iy.kcal > 0 && uy ? chi(ieri, dy, iy.kcal, uy) : null, domanda = qo.insolito || qo.nuove || !qi || !(qi.insolito || qi.nuove) ? qo : qi;
  var prova = quantoSbaglia(I.prova, asOf), ora = last.d === base, L0 = ora ? veroBase : null, phi = fMedia(F, q, function (f) { return f.phi; });
  prova.ultima = I.ultima && I.n > AQ.PRIME ? { d: I.ultima.d, prevista: I.ultima.c, lo: I.ultima.c - 1.2816 * I.ultima.sd, hi: I.ultima.c + 1.2816 * I.ultima.sd, pesata: I.ultima.w, corretto: I.ultima.corretto } : null;
  return {
    d: T, base: base, c: c, lo: c - half, hi: c + half,
    vero: vero, veroOggi: veroBase, acqua: c - vero, grasso: fat, piano: glyT, consumo: x.B + K.TEF * td.food.kcal,
    /* di quello che c'è quella mattina: portato dal cibo del giorno prima (per causa) e rimasto da prima */
    daOggi: oggi, daPrima: c - vero - tot(solo), carico: load, domanda: domanda,
    cibo: { kcal: td.food.kcal, p: td.food.p, c: td.food.c, f: td.food.f, registrate: td.rec, stato: td.state, stimati: !!td.food.est }, solito: us,
    oggi: ora ? { w: last.w, vero: L0, acqua: last.w - L0 } : null, ultima: { d: last.d, w: last.w },
    giorni: days, ritorno: back, prova: prova,
    risposta: { g: g.carbo, sd: R[0].sd, phi: phi, resta: fMedia(F, q, function (f) { return f.rho; }), n: I.n, sdBilancia: Math.sqrt(fMedia(F, q, function (f) { return f.sd * f.sd; })), cento: cento },
    imparato: R.map(function (r) { return { k: r.k, v: r.v, sd: r.sd, media: MEDIA[r.k][0], sd0: MEDIA[r.k][1], volte: I.volte[r.k] || 0 }; }), mille: { grasso: (1 - K.TEF) * 1000 / rho, tipi: TIPI.map(mille) }
  };
}
function scaleTomorrow(ctx, info, goalOf) { return scaleMorning(ctx, info, goalOf, ctx.asOf); }
/* stamattina: solo finché il peso di oggi non c'è */
function scaleToday(ctx, info, goalOf) { return ctx.days[ctx.asOf] && +ctx.days[ctx.asOf].weight > 0 ? null : scaleMorning(ctx, info, goalOf, dAdd(ctx.asOf, -1)); }
M.scaleTomorrow = scaleTomorrow; M.scaleToday = scaleToday;
M.water = { CIBI: CIBI, TIPI: TIPI, CALMA: CALMA, CAUSE: CAUSE, MEDIA: MEDIA, foodOf: foodOf, usual: usualFood, load: foodLoad, step: waterStep, parts: waterParts, track: waterTrack, learn: impara };
