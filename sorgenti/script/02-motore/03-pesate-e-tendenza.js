/* ---------- pesate e tendenza del peso, sempre causali ----------
   Le pesate osservate restano com'erano. Il controllo di plausibilità guarda solo le pesate disponibili fino alla data
   di calcolo; una pesata segnalata resta nel diario, non entra nella tendenza finché l'utente non la conferma. */
var COND_OK = { '': 1, mattino: 1, mattino_digiuno: 1 };
function outlierKg(med) { return Math.max(K.OUTLIER_KG, K.OUTLIER_FRAC * med); }
M.outlierKg = outlierKg;
/* indice delle pesate ordinate per data: i vicini entro ±7 giorni si trovano con una ricerca binaria invece di
   confrontare ogni pesata con tutte le altre (stesso insieme di vicini, stessi risultati, tempo quasi lineare) */
function wiIndex(ctx) {
  if (ctx.memo.wiIndex) return ctx.memo.wiIndex;
  var L = ctx.wList, dn = L.map(function (p) { return Math.round(dParse(p.d) / 864e5); }), pos = new Map();
  L.forEach(function (p, i) { pos.set(p, i); });
  var order = L.map(function (_, i) { return i; }).sort(function (a, b) { return dn[a] - dn[b] || a - b; });
  return (ctx.memo.wiIndex = { dn: dn, pos: pos, order: order });
}
function wiNeighbours(ctx, p, asOf) {
  var X = wiIndex(ctx), L = ctx.wList, i = X.pos.get(p), d = X.dn[i], o = X.order, lo = 0, hi = o.length, nb = [];
  while (lo < hi) { var m = (lo + hi) >> 1; if (X.dn[o[m]] < d - 7) lo = m + 1; else hi = m; }
  for (var k = lo; k < o.length && X.dn[o[k]] <= d + 7; k++) { var j = o[k]; if (j !== i && L[j].d <= asOf) nb.push(j); }
  /* stesso ordine della lista originale delle pesate */
  nb.sort(function (a, b) { return a - b; });
  return nb.map(function (j) { return L[j].w; });
}
function weighIns(ctx, asOf) {
  var key = 'wi:' + asOf; if (ctx.memo[key]) return ctx.memo[key];
  var pts = ctx.wList.filter(function (p) { return p.d <= asOf; }), acc = [], flagged = [], conf = [], other = [];
  /* primi giorni del piano: con meno di 3 pesate vicine il confronto è con il peso di partenza del profilo (solo nei primi
     START_DAYS giorni dalla prima versione: chi si pesa poco non viene confrontato per sempre con il peso iniziale) */
  var p0 = ctx.profile && ctx.profile.weight > 0 ? +ctx.profile.weight : null, s0 = ctx.versions && ctx.versions.length ? ctx.versions[0].from : null;
  var X = wiIndex(ctx), aDn = Math.round(dParse(asOf) / 864e5), stable = X.stable || (X.stable = {});
  pts.forEach(function (p) {
    /* una pesata con tutti i vicini già nel passato ha sempre la stessa mediana: la calcolo una volta sola */
    var i = X.pos.get(p), fixed = X.dn[i] + 7 <= aDn, sm = fixed ? stable[i] : null, nb, med;
    if (sm) { nb = sm.nb; med = sm.med; }
    else { nb = wiNeighbours(ctx, p, asOf); med = nb.length >= 3 ? median(nb) : null; if (fixed) stable[i] = { nb: nb, med: med }; }
    var start = false, prevRef = false, gapD = 0;
    if (med == null && p0 != null && s0 && p.d >= s0 && dDiff(s0, p.d) < K.START_DAYS) { med = p0; start = true; }
    /* senza 3 pesate vicine (chi si pesa una volta a settimana, il rientro da una pausa): confronto con le ultime pesate
       accettate degli ultimi 60 giorni; la soglia cresce con i giorni passati (al massimo circa 1 kg a settimana in più) */
    if (med == null && acc.length) {
      var lastA = acc[acc.length - 1]; gapD = dDiff(lastA.d, p.d);
      if (gapD > 0 && gapD <= 60) { med = median(acc.slice(-3).map(function (q) { return q.w; })); prevRef = true; }
    }
    /* soglia proporzionata al peso: le oscillazioni normali (acqua, glicogeno, intestino) crescono con la massa */
    var thr = med != null ? outlierKg(med) + (prevRef ? 0.15 * gapD : 0) : null, off = med != null && Math.abs(p.w - med) > thr;
    var x = { d: p.d, w: p.w, time: p.time || null, cond: p.cond || '', med: med, thr: thr, n: start || prevRef ? 0 : nb.length, start: start, prev: prevRef };
    if (off && p.ok === p.w) { conf.push(x); x.confirmed = true; }
    if (off && p.ok !== p.w) { flagged.push(x); return; }
    if (!COND_OK[x.cond || '']) { other.push(x); return; }
    acc.push(x);
  });
  return (ctx.memo[key] = { acc: acc, flagged: flagged, conf: conf, other: other, all: pts });
}
/* tendenza: retta robusta sulle pesate degli ultimi 14 giorni; con meno di 4 pesate mediana degli ultimi 7;
   senza pesate recenti resta l'ultima osservata, con la sua data, senza estrapolare all'infinito */
function trendAt(ctx, asOf) {
  var key = 'tr:' + asOf; if (ctx.memo[key]) return ctx.memo[key];
  var acc = weighIns(ctx, asOf).acc, out;
  if (!acc.length) return (ctx.memo[key] = { none: true });
  var last = acc[acc.length - 1], age = dDiff(last.d, asOf);
  var win = acc.filter(function (p) { return dDiff(p.d, asOf) < K.TREND_DAYS; });
  if (win.length >= K.TREND_MIN && age <= 7) {
    var x0 = win[0].d, ts = theilSen(win.map(function (p) { return { x: dDiff(x0, p.d), y: p.w }; }));
    var res = win.map(function (p) { return p.w - (ts.a + ts.b * dDiff(x0, p.d)); });
    var mad = median(res.map(function (e) { return Math.abs(e - median(res)); }));
    out = { v: ts.a + ts.b * dDiff(x0, asOf), slope: ts.b, seB: ts.seB, n: win.length, from: x0, to: last.d, method: 'retta', s: 1.4826 * mad };
    /* errore del livello di oggi (registro: livello): dispersione attorno alla retta, più grande lontano dal centro delle pesate */
    var xs = win.map(function (p) { return dDiff(x0, p.d); }), xb = avg(xs), sxx = sum(xs.map(function (x) { return (x - xb) * (x - xb); })), xa = dDiff(x0, asOf);
    out.se = Math.max(K.LEVEL_MIN, out.s * Math.sqrt(1 / win.length + (sxx > 0 ? (xa - xb) * (xa - xb) / sxx : 0)));
  } else {
    var w7 = acc.filter(function (p) { return dDiff(p.d, asOf) < 7; });
    if (w7.length) {
      var v7 = w7.map(function (p) { return p.w; }), m7 = median(v7);
      out = { v: m7, slope: null, n: w7.length, from: w7[0].d, to: last.d, method: 'mediana7' };
      out.se = w7.length >= 3 ? Math.max(K.LEVEL_MIN, 1.2533 * 1.4826 * median(v7.map(function (x) { return Math.abs(x - m7); })) / Math.sqrt(w7.length)) : K.LEVEL_ONE;
    } else out = { v: last.w, slope: null, n: 1, from: last.d, to: last.d, method: 'ultima', se: K.LEVEL_ONE };
  }
  out.last = { d: last.d, w: last.w, time: last.time };
  out.age = age;
  out.estrapolato = out.method === 'retta' && age > 3;
  out.datato = age > 7;
  return (ctx.memo[key] = out);
}
/* Peso usato nei calcoli di un giorno (attività, metabolismo a riposo, ritmo in % del peso, grammi per kg, fasi): lo
   stesso «Tendenza del peso» mostrato nell'app. Con il mantenimento calibrato è il livello del filtro di quel giorno
   (stimato con i dati fino a quel giorno), che dopo una giornata molto abbondante non sale con il cibo e l'acqua di
   passaggio; altrimenti la retta delle pesate fino a quel giorno, e senza pesate il peso del profilo.
   Il livello viene dal filtro, che a sua volta usa il peso per l'attività: la prima volta che serve un peso il filtro
   gira con la retta, poi tutti i calcoli ripartono con i livelli ottenuti. Il peso pesa poco sull'attività (qualche
   decina di kcal per un paio di kg), quindi una passata basta: la differenza col livello finale resta sotto 0,05 kg. */
function makeWeightAt(ctx) {
  var line = function (d) {
    var t = trendAt(ctx, d < ctx.asOf ? d : ctx.asOf);
    if (!t.none) return t.v;
    return ctx.profile && ctx.profile.weight > 0 ? ctx.profile.weight : null;
  };
  var lv = null, busy = false;
  var at = function (d) {
    if (lv === null && !busy) {
      busy = true;
      try { lv = M.LEGACY ? false : levelHistory(ctx) || false; } catch (e) { lv = false; } finally { busy = false; }
      if (lv) ctx.memo = {};
    }
    if (lv) { var q = d < ctx.asOf ? d : ctx.asOf; if (lv[q] != null) return lv[q]; }
    return line(d);
  };
  at.line = line;
  return at;
}
/* livelli del filtro giorno per giorno (null se il filtro non è calibrato alla data: allora vale la retta) */
function levelHistory(ctx) {
  var v = versionAt(ctx.versions, ctx.asOf), cfg = v ? tdeeCfg(ctx, v) : null;
  if (!cfg || !cfg.ok || !cfg.adaptive || !cfg.anchor) return null;
  var run = kalmanRun(ctx, cfg), now = run.days[ctx.asOf];
  if (!now) return null;
  var out = {};
  Object.keys(run.days).forEach(function (d) { if (d <= ctx.asOf && isFinite(run.days[d].L)) out[d] = run.days[d].L; });
  return out;
}
/* Peso di riferimento unico dell'app: con la stima adattiva calibrata è il livello del filtro del mantenimento (peso
   senza le oscillazioni di acqua e cibo, che riconosce le giornate abbondanti); altrimenti la retta delle pesate.
   Stessa forma di trendAt (data, numero di pesate, ultima pesata, età), con v, se e pendenza dal filtro e ref='filtro'. */
function refWeight(ctx, asOf) {
  var key = 'rw:' + asOf; if (ctx.memo[key]) return ctx.memo[key];
  var tr = trendAt(ctx, asOf);
  if (tr.none) return (ctx.memo[key] = tr);
  var v = versionAt(ctx.versions, asOf), cfg = v ? tdeeCfg(ctx, v) : null;
  if (!cfg || !cfg.ok || !cfg.adaptive) return (ctx.memo[key] = tr);
  var kh = kHistory(ctx, asOf, cfg);
  if (!kh.level) return (ctx.memo[key] = tr);
  var run = kalmanRun(ctx, cfg), p14 = run.days[dAdd(asOf, -14)], p7 = run.days[dAdd(asOf, -7)], back = p14 || p7;
  var slope = back ? (kh.level.v - back.L) / dDiff(back.d, asOf) : tr.slope;
  return (ctx.memo[key] = Object.assign({}, tr, { v: kh.level.v, se: kh.level.se, slope: slope, ref: 'filtro', line: { v: tr.v, slope: tr.slope }, k: kh.k, run: run, cfg: cfg }));
}
M.refWeight = refWeight; M.weighIns = weighIns; M.trendAt = trendAt; M.levelHistory = levelHistory;

/* ---------- calibrazione sul diario ----------
   Relazione locale (su una finestra di settimane, non su tutta la vita dell'account):
     consumo operativo medio ≈ introito registrato medio − ρ × pendenza del peso   (ρ in kcal/kg, pendenza in kg/giorno)
   La parte non dovuta alla digestione (consumo − 10% dell'introito) viene confrontata con l'attività stimata dei
   stessi giorni: il rapporto k è l'unico coefficiente personale. Non provo a separare metabolismo, passi, pesi,
   lavoro o integratori: con questi dati non sono distinguibili.
   Limite di identificazione: se il diario omette sempre X kcal, il consumo ricostruito risulta più basso di circa X. */
var STRUCT = { lavoro: 'nuovo lavoro o mansione', turni: 'turni diversi', attivita: 'attività diversa', infortunio: 'infortunio', ripresa: 'ripresa dopo uno stop', dieta: 'cambio della dieta', metodo_diario: 'cambio del modo di registrare' };
var EXCEPT = { ferie: 'ferie', viaggio: 'viaggio', malattia: 'malattia' };
/* Ciclo mestruale: nei giorni prima e all'inizio il corpo trattiene acqua (in media quasi mezzo chilo in più nei primi giorni).
   Le pesate di quei giorni contano meno; non viene sottratta nessuna quantità. L'evento segna il primo giorno; il prossimo si
   prevede dalla distanza fra gli ultimi (28 giorni se ce n'è uno solo).
   Il rialzo dura più giorni di fila, quindi serve uno sconto forte (KG): con utenti simulate l'errore sul consumo cala di un quarto. */
var CORPO = { ciclo: 'ciclo mestruale, primo giorno' }, CICLO = { PRIMA: 5, DOPO: 4, KG: 1.2, DURATA: 28 };
M.EVENT_KINDS = { STRUCT: STRUCT, EXCEPT: EXCEPT, CORPO: CORPO };
function cicloDays(ctx) {
  if (ctx.memo.cy) return ctx.memo.cy;
  var map = {}, st = (ctx.events || []).filter(function (e) { return e.kind === 'ciclo' && dValid(e.from); }).map(function (e) { return e.from; }).sort(), gaps = [];
  var add = function (s) { dRange(dAdd(s, -CICLO.PRIMA), dAdd(s, CICLO.DOPO)).forEach(function (d) { map[d] = true; }); };
  st.forEach(function (s, i) { add(s); var g = i ? dDiff(st[i - 1], s) : 0; if (g >= 18 && g <= 50) gaps.push(g); });
  if (st.length) { gaps = gaps.slice(-6).sort(function (a, b) { return a - b; }); add(dAdd(st[st.length - 1], gaps.length ? gaps[gaps.length >> 1] : CICLO.DURATA)); }
  return (ctx.memo.cy = map);
}
M.cicloDays = cicloDays;

/* ---------- integratori (sezione 16): per ogni prodotto quattro cose distinte ----------
   dati registrati da te (eventi), energia e nutrienti del prodotto (dall'etichetta, per la porzione reale), effetti
   plausibili documentati che contano per leggere i dati, effetti quantitativi per te: non conosciuti. Nessun prodotto
   cambia il consumo stimato; le calorie contano solo se lo registri nel diario (una volta). */
var SUPP_CAT = [
  { id: 'creatina', re: /creatin/, nome: 'Creatina', effetto: 'all\'avvio, nel carico, alla sospensione e alla ripresa il peso è meno leggibile per alcune settimane (acqua nei muscoli)', calcolo: 'periodo di transizione nella calibrazione; nessuna quantità d\'acqua sottratta' },
  { id: 'stimolante', re: /caffein|termogen|carnitin|brucia ?grassi|fat ?burn|guaran|pre.?workout|sinefrin/, nome: 'Stimolanti o «termogenici»', effetto: 'nessun aumento del consumo stimato: un effetto per te non è identificabile dai dati', calcolo: 'nessuno' },
  { id: 'calorico', re: /whey|protein|gainer|caseina|bevand|drink|olio|mct|barrett|maltodestrin|carboidrat|isotonic/, nome: 'Prodotto con calorie', effetto: 'contiene energia e nutrienti: contano solo quando lo registri nel diario, una volta', calcolo: 'calorie e macro nel diario, dall\'etichetta per la porzione' },
  { id: 'micronutrienti', re: /vitamin|multivit|minerale|magnesio|zinco|ferro|calcio|omega|d3|b12|potassio|elettrolit/, nome: 'Vitamine, minerali, omega-3', effetto: 'nessun cambiamento del metabolismo attribuito senza dati appropriati', calcolo: 'nessuno' }
];
function suppNutrients(s, dose) {
  var L = s && s.label;
  if (!L || !(+L.qty > 0)) return s && +s.kcalDose > 0 ? { kcal: +s.kcalDose, p: null, c: null, f: null, factor: 1, orig: 'kcal per dose scritte da te (macro non indicati)' } : null;
  var same = !L.unit || !s.unit || L.unit === s.unit, q = +dose > 0 && same ? +dose / +L.qty : 1;
  var m = function (x) { return x != null && x !== '' && isNum(+x) ? Math.round(+x * q * 10) / 10 : null; };
  return { kcal: m(L.kcal), p: m(L.p), c: m(L.c), f: m(L.f), factor: q, orig: 'etichetta: ' + nf(+L.qty, 1) + ' ' + (L.unit || s.unit || 'g') + ' per porzione' + (q !== 1 ? ', dose ' + nf(+dose, 1) + ' ' + (s.unit || '') + ' (× ' + nf(q, 2) + ')' : '') + (!same ? '; unità della dose diversa da quella dell\'etichetta: uso una porzione' : '') };
}
function suppInfo(s) {
  var t = String(((s && s.ingredient) || '') + ' ' + ((s && s.name) || '')).toLowerCase(), c = null;
  for (var i = 0; i < SUPP_CAT.length; i++) if (SUPP_CAT[i].re.test(t)) { c = SUPP_CAT[i]; break; }
  var evs = ((s && s.events) || []).filter(function (e) { return dValid(e.date); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var dose = null; evs.forEach(function (e) { if (e.dose > 0 && e.type !== 'sospensione') dose = e.dose; });
  var nut = suppNutrients(s, dose);
  if (!c && nut && nut.kcal > 0) c = SUPP_CAT[2];
  c = c || { id: 'altro', nome: 'Altro', effetto: 'effetto non determinabile dai dati disponibili', calcolo: 'nessuno' };
  var last = evs[evs.length - 1];
  return { cat: c.id, catNome: c.nome, attivo: !!last && last.type !== 'sospensione', dose: dose, registrato: evs.length + (evs.length === 1 ? ' evento' : ' eventi') + (last ? ', ultimo: ' + last.type + ' ' + delIt(last.date) : ''),
    energia: nut && nut.kcal != null ? nf(nut.kcal) + ' kcal per dose' + (nut.p != null || nut.c != null || nut.f != null ? ' (P ' + (nut.p != null ? nf(nut.p, 1) : '?') + ' · C ' + (nut.c != null ? nf(nut.c, 1) : '?') + ' · G ' + (nut.f != null ? nf(nut.f, 1) : '?') + ' g)' : '') + ', ' + nut.orig : c.id === 'calorico' ? 'calorie non indicate: aggiungi i valori dell\'etichetta' : 'nessuna energia indicata', nutrients: nut,
    effetto: c.effetto, nonNoto: 'quanto agisce su di te non è conosciuto: non lo stimo', calcolo: c.calcolo };
}
M.supp = { info: suppInfo, nutrients: suppNutrients, CAT: SUPP_CAT };

/* transizioni che rendono meno leggibile il peso: creatina (avvio, carico, sospensione, ripresa), cambio di fase, malattia */
function weightTransitions(ctx) {
  if (ctx.memo.wt) return ctx.memo.wt;
  var out = [];
  (ctx.supplements || []).forEach(function (s) {
    if (!/creatin/i.test((s.ingredient || '') + ' ' + (s.name || ''))) return;
    (s.events || []).forEach(function (e) { if (/^(avvio|carico|sospensione|ripresa)$/.test(e.type) && dValid(e.date)) out.push({ d: e.date, kind: 'creatina_' + e.type, label: 'creatina: ' + e.type }); });
  });
  var prev = null;
  /* inizio del percorso: chi comincia un piano di solito cambia dieta, e glicogeno e acqua si riequilibrano */
  var v0 = (ctx.versions || []).filter(function (v) { return v.status !== 'annullata'; })[0];
  if (v0 && dValid(v0.from)) out.push({ d: v0.from, kind: 'inizio', label: 'inizio del percorso' });
  (ctx.versions || []).forEach(function (v) {
    var ph = v.goal && v.goal.phase;
    if (prev != null && ph && ph !== prev) out.push({ d: v.from, kind: 'fase', label: 'cambio di fase (' + prev + ' → ' + ph + ')' });
    if (ph) prev = ph;
  });
  (ctx.events || []).forEach(function (e) { if (e.kind === 'malattia' && dValid(e.from)) out.push({ d: e.from, to: e.to, kind: 'malattia', label: 'malattia' }); });
  out.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  return (ctx.memo.wt = out);
}
function jobWeekHours(j) { return j.days && j.days.length ? j.days.length * (+j.hours || 0) : +j.hoursWeek || 0; }
/* Lavoro che comincia, cambia o finisce dopo oggi: di quanto cambia da quel giorno il consumo medio rispetto ad adesso, in kcal al
   giorno e senza digestione. Una data di inizio già scritta è un fatto, non un'ipotesi: la previsione la conta subito, invece di
   fare un salto quel giorno. null se non c'è niente in programma: allora i conti sono quelli di sempre */
function jobSteps(ctx, asOf, W) {
  var all = (ctx.jobs || []).concat(ctx.jobsNext || []), ds = {}, out = [];
  var net = function (d) { var j = M.jobAt(all, d), t = j && M.JOB[j.type]; return t && t.net > 0 ? t.net * W * jobWeekHours(j) / 7 : 0; }, now = net(asOf), last = now;
  all.forEach(function (j) { if (j.from > asOf) ds[j.from] = 1; if (dValid(j.to) && j.to >= asOf && j.to >= j.from) ds[dAdd(j.to, 1)] = 1; });
  Object.keys(ds).sort().forEach(function (d) { var v = net(d), j = M.jobAt(all, d); if (Math.abs(v - last) > 1) { out.push({ d: d, delta: v - now, kcal: v, to: j && j.to || null, start: !!j && j.from === d }); last = v; } });
  return out.length ? out : null;
}
M.jobSteps = jobSteps; M.jobWeekHours = jobWeekHours;
function structuralChanges(ctx) {
  if (ctx.memo.sc) return ctx.memo.sc;
  /* un solo cambio per giorno: l'evento «nuovo lavoro» e il lavoro dichiarato nel Profilo con la stessa data sono lo
     stesso cambio, e contarli due volte raddoppierebbe l'incertezza sul consumo */
  var out = [], seen = {};
  function add(c) { if (!seen[c.d]) { seen[c.d] = 1; out.push(c); } }
  (ctx.events || []).forEach(function (e) { if (STRUCT[e.kind] && dValid(e.from)) add({ d: e.from, kind: e.kind, label: e.label || STRUCT[e.kind] }); });
  /* il lavoro è un cambio solo se cambia il carico: tipo di lavoro diverso o almeno 2 ore a settimana in più o in meno.
     Le stesse ore scritte in un altro modo (giorni fissi oppure giorni variabili) danno lo stesso consumo nella settimana */
  var pj = null, fine = function (prima) {
    if (!pj || !dValid(pj.to)) return; var e = dAdd(pj.to, 1); if (e > ctx.asOf || (prima && e >= prima)) return;
    if (jobWeekHours(pj) >= 2) add({ d: e, kind: 'lavoro', label: 'fine del lavoro dichiarato' }); pj = null;
  };
  (ctx.jobs || []).forEach(function (j) { fine(j.from); if (!pj || j.type !== pj.type || Math.abs(jobWeekHours(j) - jobWeekHours(pj)) >= 2) add({ d: j.from, kind: 'lavoro', label: pj ? 'lavoro dichiarato diverso' : 'inizio del lavoro dichiarato' }); pj = j; });
  fine();
  out.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  return (ctx.memo.sc = out);
}

/* forma del consumo senza digestione per un giorno: attività stimata (profilo) o valore manuale costante */
function shapeAt(ctx, d, cfg, mode) {
  if (cfg.useProfile) {
    /* in memoria: le varianti del filtro usano la stessa attività (la memoria si azzera quando i livelli sono pronti) */
    var md = mode || (d < ctx.today ? 'osservato' : 'previsto'), key = 'sh:' + md + ':' + d; if (ctx.memo[key] !== undefined) return ctx.memo[key];
    var a = dayActivity(ctx, d, { mode: md });
    return (ctx.memo[key] = a.ok ? a.A : null);
  }
  return cfg.manual > 0 ? (1 - K.TEF) * cfg.manual : null;
}
/* attività abituale media su una settimana tipo (lun–dom) con il peso della data: base del piano, non oscilla con i dati parziali di oggi */
function habitMean(ctx, d, cfg) {
  if (!cfg.useProfile) return cfg.manual > 0 ? { A: (1 - K.TEF) * cfg.manual, lo: (1 - K.TEF) * cfg.manual, hi: (1 - K.TEF) * cfg.manual } : null;
  var key = 'hm:' + d + ':' + (cfg.useProfile ? 1 : 0); if (ctx.memo[key] !== undefined) return ctx.memo[key];
  var W = ctx.weightAt(d), s = 0, lo = 0, hi = 0, perKg = 0, ws = dWeekStart(d), days = [];
  for (var i = 0; i < 7; i++) {
    var a = dayActivity(ctx, dAdd(ws, i), { mode: 'previsto', W: W, habit: true, ref: d });
    if (!a.ok) return (ctx.memo[key] = null);
    s += a.A; lo += a.lo; hi += a.hi; perKg += a.perKg; days.push(a);
  }
  return (ctx.memo[key] = { A: s / 7, lo: lo / 7, hi: hi / 7, perKg: perKg / 7, W: W, days: days });
}
M.habitMean = habitMean;

/* v2.1: identificazione del bilancio energetico integrato.
   w(t) = a + [somma(0.9 I) - k somma(A)] / rho + residuo.
   Ogni intervallo usa le calorie PRIMA della pesata finale, non quelle dopo.
   Theil-Sen limita l'influenza delle oscillazioni della bilancia; non elimina pasti. */
function integratedFit(points, items, rho) {
  var ci = 0, ca = 0, byDate = {}, q = 0;
  points.forEach(function (p) { byDate[p.d] = p; });
  var pts = [], cis = [], cas = [];
  if (!points.length) return null;
  var all = dRange(points[0].d, points[points.length - 1].d);
  all.forEach(function (d) {
    var p = byDate[d];
    if (p) { pts.push({ x: ca / rho, y: p.w - ci / rho }); cis.push(ci); cas.push(ca); }
    if (q < items.length && items[q].d === d) { ci += (1 - K.TEF) * items[q].I; ca += items[q].A; q++; }
  });
  var fit = theilSen(pts); if (!fit) return null;
  var k = -fit.b, residuals = pts.map(function (p) { return p.y - (fit.a - k * p.x); });
  var center = median(residuals), noise = Math.max(0.10, 1.4826 * median(residuals.map(function (v) { return Math.abs(v - center); })));
  /* Le pesate vicine condividono acqua/glicogeno: non considero n giorni indipendenti.
     Fattore prudenziale AR(1), massimo sette osservazioni equivalenti per blocco. */
  var num = 0, den = 0;
  for (var j = 1; j < residuals.length; j++) { num += residuals[j] * residuals[j - 1]; den += residuals[j - 1] * residuals[j - 1]; }
  var ac = den > 0 ? clamp(num / den, 0, 0.75) : 0;
  var inflation = Math.sqrt((1 + ac) / (1 - ac));
  var se = Math.max(noise, fit.s) / Math.sqrt(Math.max(1e-12, fit.sxx)) * inflation;
  return { k: k, intercept: fit.a, n: pts.length, noiseKg: noise, autocorrelation: ac, se: se, residuals: residuals };
}
M.integratedFit = integratedFit;

function calibrate(ctx, asOf, cfg) {
  var key = 'cal:' + asOf + ':' + cfg.key; if (ctx.memo[key]) return ctx.memo[key];
  var res = { asOf: asOf, reasons: [], status: null, method: 'bilancio_integrato_robusto_v1' };
  var available = weighIns(ctx, asOf).acc;
  /* La finestra avanza con l'ultima pesata, non col solo passare del calendario. */
  var evidenceTo = available.length ? available[available.length - 1].d : asOf;
  var start = dAdd(evidenceTo, -K.WIN);
  structuralChanges(ctx).forEach(function (c) { if (c.d > start && c.d <= asOf) { start = c.d; res.since = c; } });
  if (cfg.anchor && cfg.anchorRestart && cfg.anchor > start) start = cfg.anchor;
  weightTransitions(ctx).forEach(function (t) {
    var e = t.to && t.to > dAdd(t.d, K.TRANS_DAYS) ? t.to : dAdd(t.d, K.TRANS_DAYS - 1);
    if (t.d <= asOf && e >= start) { start = dAdd(e, 1); res.since = { d: e, label: t.label + ', fine della finestra prudenziale' }; if (e >= asOf) res.ongoing = { t: t, e: e }; }
  });
  function done(status, reason) { res.status = status; if (reason) res.reasons.push(reason); return (ctx.memo[key] = res); }
  if (res.ongoing) return done('in_transizione', 'Finestra prudenziale in corso fino al ' + dIt(res.ongoing.e) + ': nessuna quantità di acqua viene sottratta.');
  var acc = available.filter(function (p) { return p.d >= start; });
  var span = acc.length ? dDiff(acc[0].d, acc[acc.length - 1].d) : 0;
  res.window = { from: start, to: asOf, nW: acc.length, nDays: span };
  if (acc.length < K.MIN_W || span < K.MIN_SPAN) return done('dati_insufficienti', 'Servono almeno ' + K.MIN_W + ' pesate su ' + K.MIN_SPAN + ' giorni confrontabili; ora ' + acc.length + ' pesate su ' + span + ' giorni.');
  var d0 = acc[0].d, d1 = acc[acc.length - 1].d, days = dRange(d0, dAdd(d1, -1));
  res.window = { from: d0, to: d1, nW: acc.length, nDays: days.length };
  var groups = [{ n: 0, c: 0, vals: [] }, { n: 0, c: 0, vals: [] }], gap = 0, maxGap = 0, nC = 0, raw = [];
  days.forEach(function (d) {
    var it = intakeOf(ctx.days[d], false), we = dWd(d) >= 5 ? 1 : 0, g = groups[we]; g.n++;
    if (it.usable && isNum(it.kcal) && it.kcal >= 0) { g.c++; g.vals.push(it.kcal); nC++; gap = 0; } else { gap++; maxGap = Math.max(maxGap, gap); it = { usable: false }; }
    raw.push({ d: d, it: it, we: we });
  });
  var frac = nC / days.length, fWd = groups[0].n ? groups[0].c / groups[0].n : 1, fWe = groups[1].n ? groups[1].c / groups[1].n : 1;
  res.completeness = { frac: frac, weekend: fWe, weekday: fWd, maxGap: maxGap, nComplete: nC, nDays: days.length };
  if (!nC) return done('diario_incompleto', 'Nessuna giornata alimentare dichiarata completa.');
  var mAll = avg(groups[0].vals.concat(groups[1].vals)), IA = 0, nImp = 0, items = [], shapeMissing = false;
  raw.forEach(function (x) {
    var v = x.it.usable ? x.it.kcal : groups[x.we].c ? avg(groups[x.we].vals) : mAll;
    var A = shapeAt(ctx, x.d, cfg, 'osservato'); if (!(A > 0)) shapeMissing = true;
    if (!x.it.usable) nImp++;
    IA += v; items.push({ d: x.d, I: v, A: A, imputed: !x.it.usable });
  });
  IA /= days.length;
  var impact = sum(items.filter(function (x) { return x.imputed; }).map(function (x) { return x.I * K.IMPUTE_UP; })) / days.length;
  res.intake = { mean: IA, meanB: IA + impact, imputed: nImp, impact: impact, meanLogged: mAll };
  if (frac < K.COMPLETE_MIN) res.reasons.push('Giornate complete sotto ' + nf(K.COMPLETE_MIN * 100) + '%.');
  if (fWe < K.TYPE_MIN || fWd < K.TYPE_MIN) res.reasons.push('Feriali o fine settimana poco rappresentati.');
  if (maxGap > K.GAP_MAX) res.reasons.push('Buco alimentare di ' + maxGap + ' giorni.');
  if (impact > K.IMPUTE_MAX) res.reasons.push('Risultato troppo dipendente dalle calorie mancanti.');
  if (res.reasons.length) return done('diario_incompleto');
  if (shapeMissing) return done('non_disponibile', 'Mancano i dati necessari alla stima di partenza.');
  var exc = days.filter(function (d) { return (ctx.events || []).some(function (e) { return EXCEPT[e.kind] && d >= e.from && d <= (e.to || e.from); }); }).length;
  if (exc > 0.2 * days.length) return done('in_transizione', 'Troppi giorni fuori routine nella finestra corrente.');
  var fit = integratedFit(acc, items, K.RHO); if (!fit) return done('dati_insufficienti', 'Bilancio non identificabile.');
  var Sm = avg(items.map(function (x) { return x.A; })), Bobs = fit.k * Sm;
  res.S = Sm; res.kRaw = fit.k; res.C = Bobs + K.TEF * IA; res.CB = res.C + impact;
  res.maintenance = Bobs / (1 - K.TEF);
  var ts = theilSen(acc.map(function (p) { return { x: dDiff(d0, p.d), y: p.w }; }));
  res.slope = ts.b; res.seB = ts.seB;
  res.fit = { noiseKg: fit.noiseKg, autocorrelation: fit.autocorrelation, n: fit.n };
  var flo = integratedFit(acc, items, K.RHO_LO), fhi = integratedFit(acc, items, K.RHO_HI);
  res.sens = { rho5000: flo.k * Sm + K.TEF * IA, rho9400: fhi.k * Sm + K.TEF * IA };
  /* Le finestre si sovrappongono: confronto di stabilità, mai dati indipendenti sommati. */
  res.windows = [];
  [14, 21, 28, K.WIN].forEach(function (n) {
    var first = dAdd(d1, -n), ps = acc.filter(function (p) { return p.d >= first; });
    if (ps.length < K.MIN_W || dDiff(ps[0].d, d1) < K.MIN_SPAN || ps[0].d === d0) return;
    if (res.windows.some(function (x) { return x.from === ps[0].d; })) return;
    var sub = items.filter(function (x) { return x.d >= ps[0].d; }), sf = integratedFit(ps, sub, K.RHO);
    if (sf) res.windows.push({ from: ps[0].d, to: d1, k: sf.k, nW: ps.length, meanC: sf.k * avg(sub.map(function (x) { return x.A; })) + K.TEF * avg(sub.map(function (x) { return x.I; })) });
  });
  var windowSD = res.windows.length ? Math.max.apply(null, res.windows.map(function (w) { return Math.abs(w.k - fit.k); })) / 2 : 0;
  var densitySD = Math.abs(fhi.k - flo.k) / 4;
  var statSD = fit.se, diarySD = K.SIG_DAY / Math.sqrt(nC) / Sm;
  /* Pavimento esplicito: il diario non identifica perfettamente liquidi, tessuti e porzioni. */
  var floorSD = Math.max(K.CAL_FLOOR_KCAL / Sm, Math.abs(fit.k) * K.CAL_FLOOR_FRAC);
  res.kSDdata = Math.sqrt(statSD * statSD + diarySD * diarySD + densitySD * densitySD + windowSD * windowSD + Math.pow(impact / Sm, 2) + floorSD * floorSD);
  res.sdC = res.kSDdata * Sm;
  res.uncertainty = { statistical: statSD * Sm, diary: diarySD * Sm, density: densitySD * Sm, windows: windowSD * Sm, floor: floorSD * Sm };
  /* Ogni valutazione riparte dalla stessa prior: le finestre giornaliere sovrapposte
     NON vengono ricontate come nuove prove indipendenti. */
  var p0 = 1 / (cfg.sd0 * cfg.sd0), p1 = 1 / (res.kSDdata * res.kSDdata);
  res.wData = p1 / (p0 + p1); res.kPost = (cfg.k0 * p0 + fit.k * p1) / (p0 + p1); res.kSD = Math.sqrt(1 / (p0 + p1));
  if (!(res.C > 0) || fit.k < K.K_LO || fit.k > K.K_HI) return done('modello_al_limite', 'Diario e modello iniziale fortemente incompatibili; verifica calorie, pesate e attività. Il valore grezzo resta visibile.');
  if (windowSD * Sm > 150) res.reasons.push('Finestre recenti discordanti: intervallo ampliato, nessuna precisione garantita.');
  return done('calibrato');
}
M.calibrate = calibrate;

/* Metodo precedente (finestra di 42 giorni ricalcolata a ogni pesata): resta come controllo incrociato. */
function kHistoryWindow(ctx, asOf, cfg) {
  var key = 'khw:' + asOf + ':' + cfg.key; if (ctx.memo[key]) return ctx.memo[key];
  var k = cfg.k0, out = [], lastCal = null, lastSD = cfg.sd0;
  if (!cfg.adaptive || !cfg.anchor) return (ctx.memo[key] = { k: k, list: out, next: null });
  var start = cfg.anchor;
  if (ctx.wList.length && ctx.wList[0].d > start) start = ctx.wList[0].d;
  var dates = {};
  ctx.wList.forEach(function (w) { if (w.d >= start && w.d <= asOf) dates[w.d] = true; }); dates[asOf] = true;
  Object.keys(dates).sort().forEach(function (rv) {
    var cal = calibrate(ctx, rv, cfg), rec = { d: rv, status: cal.status, kBefore: k, applied: false, evidence: false };
    if (cal.status === 'calibrato' && cal.window.to === rv) {
      rec.evidence = true;
      var hm = habitMean(ctx, rv, cfg); rec.delta = hm ? (cal.kPost - k) * hm.A : 0;
      k = cal.kPost; rec.applied = Math.abs(k - rec.kBefore) > 1e-9;
      rec.step = rec.delta; rec.why = 'Bilancio integrato aggiornato; diario ' + nf(cal.wData * 100) + '% del peso statistico, senza ricontare lo storico.';
      rec.kSD = cal.kSD;
      lastCal = rec; lastSD = cal.kSD;
    } else rec.why = cal.status === 'calibrato' ? 'Nessuna nuova pesata finale: mantengo il controllo precedente senza aumentare la precisione.' : cal.reasons[0] || cal.status;
    rec.kAfter = k; out.push(rec);
  });
  return (ctx.memo[key] = { k: k, list: out, last: out.length ? out[out.length - 1] : null, lastCal: lastCal, kSDlast: lastSD, next: dAdd(asOf, 1), method: 'finestra_42' });
}
M.kHistoryWindow = kHistoryWindow;

/* Finestre di transizione per tipo di evento: per quanti giorni il peso si può spostare per acqua e glicogeno, e di
   quanto in tutto (kg, una deviazione). La varianza si distribuisce sui giorni: kg² / giorni al giorno.
   Cambio di fase: glicogeno e acqua si riequilibrano in circa una settimana. Creatina con carico: circa una settimana;
   senza carico (avvio, ripresa) o alla sospensione: circa quattro settimane. Malattia: la sua durata più una settimana. */
var TRANS = { inizio: { days: 14, kg: 0.7 }, fase: { days: 14, kg: 1.2 }, creatina_carico: { days: 7, kg: 1.5 }, creatina_avvio: { days: 28, kg: 1.5 }, creatina_ripresa: { days: 28, kg: 1.5 }, creatina_sospensione: { days: 28, kg: 1.5 }, malattia: { days: 7, kg: 1.0 } };
M.TRANS = TRANS;
function transitionWindows(ctx) {
  if (ctx.memo.tw) return ctx.memo.tw;
  var map = {};
  weightTransitions(ctx).forEach(function (t) {
    var c = TRANS[t.kind] || TRANS.fase, end = t.kind === 'malattia' && t.to && t.to >= t.d ? dAdd(t.to, c.days) : dAdd(t.d, c.days - 1);
    var ds = dRange(t.d, end), v = c.kg * c.kg / ds.length;
    ds.forEach(function (d) { var x = map[d] || (map[d] = { v: 0, labels: [] }); x.v += v; if (x.labels.indexOf(t.label) < 0) x.labels.push(t.label); });
  });
  return (ctx.memo.tw = map);
}
M.transitionWindows = transitionWindows;

