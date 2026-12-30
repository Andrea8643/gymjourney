/* ---------- passi: contratto dei dati (sezione 2) ----------
   versione 1 del contratto: il campo manuale contiene solo i passi della vita quotidiana, palestra esclusa. */
var STEPS_CONTRACT = 1;
var STEPS_SEM = { quotidiani_esclusa_palestra: 'Passi quotidiani, palestra esclusa', totali_giornata: 'Tutti i passi della giornata, palestra compresa', semantica_sconosciuta: 'Significato non noto' };
function stepsSem(day, d, D) {
  if (day && day.stepsSem && STEPS_SEM[day.stepsSem]) return day.stepsSem;
  var rs = (D && D.stepsRanges) || [];
  for (var i = rs.length - 1; i >= 0; i--) if (d >= rs[i].from && (!rs[i].to || d <= rs[i].to) && STEPS_SEM[rs[i].sem]) return rs[i].sem;
  if (day && day.stepsV >= 1) return 'quotidiani_esclusa_palestra';
  return 'semantica_sconosciuta';
}
M.steps = { CONTRACT: STEPS_CONTRACT, SEM: STEPS_SEM, sem: stepsSem };

/* ---------- dispendio a riposo (Mifflin–St Jeor) ----------
   Senza sesso, età, altezza o peso non indovino: la stima non è disponibile e il motore lo dice. */
function rmr(p, w) {
  if (!p || (p.sex !== 'M' && p.sex !== 'F') || !(p.age >= 1) || !(p.heightCm > 0) || !(w > 0)) return null;
  return 10 * w + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'F' ? -161 : 5);
}
/* un esame del dispendio a riposo inserito dall'utente sostituisce la formula solo per il riposo (non è il consumo totale);
   al variare del peso lo sposto con la stessa pendenza della formula (10 kcal per kg) */
function rmrAt(p, w) {
  var m = p && p.rmrMeasured;
  if (m && m.v > 0 && w > 0) return m.v + 10 * (w - (m.w > 0 ? m.w : w));
  return rmr(p, w);
}
M.rmr = rmr; M.rmrAt = rmrAt;

/* ---------- classi di esercizio ----------
   met = valore usato, lo/hi = intervallo d'incertezza. perKm = costo netto per kg e km quando c'è la distanza.
   Valori del Compendium 2024 o delle equazioni ACSM; quando l'intensità non è nota uso un valore centrale dichiarato. */
var EXC = [
  { cls: 'cammino', re: /walk|camminat|passeggiat|hiking|escursion|trekking/, met: 3.5, lo: 3.0, hi: 5.0, perKm: 0.5, perKmLo: 0.5, perKmHi: 0.5, nome: 'Camminata', fonte: 'ACSM (cammino in piano) e Compendium, cammino da lento a svelto' },
  { cls: 'tapis', re: /treadmill|tapis/, met: 5.0, lo: 3.0, hi: 9.3, perKm: 0.5, perKmLo: 0.5, perKmHi: 1.0, nome: 'Tapis roulant', fonte: 'ACSM: cammino fino a 8 km/h, corsa oltre; senza velocità, intervallo fra i due' },
  { cls: 'corsa', re: /running|\brun\b|jogging|\bcorsa\b|sprint/, met: 9.3, lo: 8.5, hi: 11.0, perKm: 1.0, perKmLo: 1.0, perKmHi: 1.0, nome: 'Corsa', fonte: 'ACSM (corsa) e Compendium, corsa da 8 a 11 km/h circa' },
  { cls: 'cyclette', re: /cyclette|stationary|exercise bike|spinning|spin bike|air bike|assault bike|bike erg/, met: 6.8, lo: 4.0, hi: 9.0, nome: 'Cyclette', fonte: 'Compendium: cyclette generica 6,8 MET, spinning 9,0' },
  { cls: 'bici', re: /cycling|bicicl|bike ride|\bbici\b|ciclismo|mtb|mountain bike|\bbike\b/, met: 7.0, lo: 4.0, hi: 12.0, perKm: 0.33, perKmLo: 0.21, perKmHi: 0.39, nome: 'Bicicletta', fonte: 'Compendium: bici generica 7,0 MET, da 4,0 (sotto 16 km/h) a 12,0 (26–30 km/h); costo per km ricavato dalle stesse classi' },
  { cls: 'ellittica', re: /ellipt|ellittic|cross trainer/, met: 7.0, lo: 5.0, hi: 9.0, nome: 'Ellittica', fonte: 'Compendium: ellittica 5,0 (leggera) – 9,0 (vigorosa)' },
  { cls: 'vogatore', re: /rowing machine|rower|vogator|ergometer|row erg|concept ?2/, met: 6.2, lo: 5.0, hi: 7.3, nome: 'Vogatore', fonte: 'Compendium: vogatore 5,0 (leggero) – 7,3 (moderato)' },
  { cls: 'scale', re: /stair|stepper|scale|step machine|stairmaster/, met: 9.3, lo: 7.4, hi: 11.2, nome: 'Scale', fonte: 'Compendium: macchina per le scale 9,3 MET; intervallo ±20% scelto dal prodotto' },
  { cls: 'hiit', re: /hiit|circuit|tabata|crossfit|metcon|interval/, met: 9.0, lo: 7.0, hi: 11.0, nome: 'Allenamento a intervalli', fonte: 'Compendium: circuito/HIIT 7,0 – 11,0' },
  { cls: 'corda', re: /\bjump(?:ing)? rope\b|\brope jump(?:ing)?\b|\bsalt(?:o|i|are)\s+(?:(?:con|della|alla|la)\s+)*(?:la\s+)?corda\b|\bskipping\b/, met: 11.0, lo: 8.8, hi: 13.2, nome: 'Salto della corda', fonte: 'Compendium: corda 11,0 MET; intervallo ±20% scelto dal prodotto' },
  { cls: 'nuoto', re: /swim|nuoto/, met: 6.0, lo: 5.8, hi: 9.8, nome: 'Nuoto', fonte: 'Compendium: nuoto generico 6,0, da 5,8 a 9,8' },
  { cls: 'sport', re: /calcio|soccer|football|tennis|padel|basket|pallavolo|volley|boxe|boxing|martial|arti marziali|squash/, met: 7.0, lo: 4.0, hi: 10.0, nome: 'Sport', fonte: 'Compendium: sport ricreativi da 4 a 10 MET; valore centrale scelto dal prodotto' },
  { cls: 'cardio', re: /cardio/, met: 6.0, lo: 4.0, hi: 9.0, nome: 'Cardio non specificato', fonte: 'tipo non riconosciuto: intervallo ampio scelto dal prodotto' }
];
var NOT_CARDIO = /farmer|bicycle crunch|lunge|affond|row(?!ing machine|er\b)|rematore|pulley|cable|dumbbell|barbell|manubri|bilanciere/;
function exClass(name) {
  var n = String(name || '').toLowerCase();
  if (!NOT_CARDIO.test(n) || /rowing machine|rower|vogator/.test(n)) for (var i = 0; i < EXC.length; i++) if (EXC[i].re.test(n)) return EXC[i];
  return null;
}
/* attività fuori palestra dichiarate o importate (bici, nuoto, sport, lavoro fisico...) */
var ACT_T = {
  bici: EXC[4], nuoto: EXC[10], sport: EXC[11], cammino: EXC[0], corsa: EXC[2],
  carichi: { cls: 'carichi', met: 4.5, lo: 3.3, hi: 6.0, nome: 'Spostare carichi', fonte: 'Compendium: lavoro con sollevamenti 4,5 MET (da 3,3 a 6,0)' },
  lavoro_fisico: { cls: 'lavoro_fisico', met: 4.5, lo: 3.3, hi: 6.0, nome: 'Lavoro fisico', fonte: 'Compendium: lavoro manuale moderato-pesante 3,3 – 6,0' },
  altro: { cls: 'altro', met: 4.0, lo: 2.5, hi: 7.0, nome: 'Altra attività', fonte: 'tipo generico: intervallo ampio scelto dal prodotto' }
};
M.exClass = exClass; M.ACT_T = ACT_T; M.EXC = EXC;

/* Il Compendium descrive singole attività (es. 11600, 11610, 11615), non turni interi.
   Queste sono stime del contributo medio aggiuntivo del turno per postura e sforzi non già conteggiati nei passi.
   L'intervallo rappresenta turni con proporzioni diverse di pause, stazione eretta e movimentazione. */
var JOB = {
  seduto: { net: 0, nome: 'Seduto quasi sempre' },
  in_piedi_leggero: { net: 0.3, lo: 0.1, hi: 0.6, nome: 'In piedi, sforzo leggero' },
  in_piedi_moderato: { net: 0.9, lo: 0.4, hi: 1.4, nome: 'In piedi, sforzo moderato' },
  pesante: { net: 1.6, lo: 0.9, hi: 2.4, nome: 'Sollevamenti o lavoro pesante' },
  non_so: { net: 0, nome: 'Non specificato' }
};
M.JOB = JOB;

/* ---------- pesate fino a una data ---------- */

/* ---------- seduta di palestra: scomposizione verificabile della durata ----------
   Il tempo totale della seduta (fine − inizio, pause comprese) è l'autorità: cardio dentro la seduta + resto = totale.
   Durata, distanza e passi dello stesso esercizio descrivono UNA sola attività: un solo contributo. */
function similarSpeed(ctx, cls, before) {
  var a = [];
  (ctx.workouts || []).forEach(function (w) {
    if (w.date >= before) return;
    (w.exercises || []).forEach(function (ex) {
      var c = exClass(ex.name); if (!c || c.cls !== cls) return;
      var sec = 0, km = 0; (ex.sets || []).forEach(function (s) { sec += +s.sec || 0; km += +s.km || 0; });
      if (sec > 60 && km > 0) a.push(km / (sec / 3600));
    });
  });
  return a.length >= 2 ? median(a) : null;
}
function cardioEnergy(ex, c, W, ctx, before) {
  var sec = 0, km = 0, steps = 0;
  (ex.sets || []).forEach(function (s) { sec += +s.sec || 0; km += +s.km || 0; steps += +s.steps || 0; });
  var H = ctx.profile && ctx.profile.heightCm, out = { nome: ex.name, cls: c.cls, k: 0, lo: 0, hi: 0, min: null, minOrig: null, orig: null, note: [] };
  var perKmCost = function (pk, lo, hi, kmv) { out.k = pk * W * kmv; out.lo = lo * W * kmv; out.hi = hi * W * kmv; };
  if (steps > 0 && (sec > 0 || km > 0)) out.note.push('passi dell\'esercizio ignorati: descrivono la stessa attività di durata e distanza');
  if (sec > 0) {
    out.min = sec / 60; out.minOrig = 'registrata';
    var v = km > 0 ? km / (sec / 3600) : null;
    if (km > 0 && (c.cls === 'cammino' || c.cls === 'tapis' || c.cls === 'corsa')) {
      var run = c.cls === 'corsa' || v > 8;
      perKmCost(run ? K.RUN * 1000 : K.WALK * 1000, run ? K.RUN * 1000 : K.WALK * 1000, run ? K.RUN * 1000 : K.WALK * 1000, km);
      out.orig = 'distanza e durata (' + (run ? 'corsa' : 'cammino') + ', ' + nf(v, 1) + ' km/h)';
    } else if (km > 0 && c.cls === 'bici') {
      var mt = v < 16 ? 4.0 : v < 19.2 ? 6.8 : v < 22.4 ? 8.0 : v < 25.7 ? 10.0 : 12.0;
      out.k = (mt - 1) * W * out.min / 60; out.lo = out.k * 0.85; out.hi = out.k * 1.15; out.orig = 'durata e velocità (' + nf(v, 1) + ' km/h, ' + mt + ' MET)';
    } else {
      out.k = (c.met - 1) * W * out.min / 60; out.lo = (c.lo - 1) * W * out.min / 60; out.hi = (c.hi - 1) * W * out.min / 60; out.orig = 'durata, ' + c.met + ' MET (' + c.nome + ')';
    }
  } else if (km > 0 && c.perKm) {
    perKmCost(c.perKm, c.perKmLo, c.perKmHi, km);
    out.orig = 'solo distanza: costo per km, durata non nota';
    /* minuti impliciti solo per non ricontare lo stesso tempo come pesi */
    out.min = out.k / ((c.met - 1) * W / 60); out.minOrig = 'dedotta dall\'energia a intensità centrale';
  } else if (km > 0) {
    var sp = similarSpeed(ctx, c.cls, before);
    if (sp) { out.min = km / sp * 60; out.minOrig = 'stimata da sedute simili (' + nf(sp, 1) + ' km/h)'; out.k = (c.met - 1) * W * out.min / 60; out.lo = (c.lo - 1) * W * out.min * (1 - K.DUR_EST) / 60; out.hi = (c.hi - 1) * W * out.min * (1 + K.DUR_EST) / 60; out.orig = 'distanza e velocità di sedute simili (durata stimata: intervallo ±' + nf(K.DUR_EST * 100) + '%)'; }
    else { out.orig = 'durata sconosciuta: energia non stimata'; out.note.push('durata sconosciuta'); out.unknown = true; }
  } else if (steps > 0 && H > 0) {
    var dist = steps * K.STRIDE * H / 100;
    out.k = K.WALK * W * dist; out.lo = out.k; out.hi = out.k * 2; out.orig = 'solo passi: cammino in piano'; out.min = null;
  } else { out.orig = 'nessuna durata né distanza'; out.unknown = true; }
  return out;
}
function normTitle(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9àèéìòù]+/g, ' ').trim(); }
function typicalStrengthMin(ctx, w, before) {
  var a = [], t = normTitle(w.title);
  (ctx.workouts || []).forEach(function (x) { if (x !== w && x.date < before && x.durMin > 0 && normTitle(x.title) === t) a.push(x.durMin); });
  if (a.length >= 2) return { min: median(a), orig: 'stimata da ' + a.length + ' sedute simili precedenti' };
  var hb = habitsOf(ctx, before);
  if (hb.trainMin > 0) return { min: hb.trainMin, orig: 'durata abituale dichiarata' };
  return null;
}
function strengthEnergy(min, W, restMin, sets) {
  if (!(restMin > 0 && restMin <= 30)) return { k: (K.STRENGTH_MET - 1) * W * min / 60, lo: (K.STRENGTH_LO - 1) * W * min / 60, hi: (K.STRENGTH_HI - 1) * W * min / 60 };
  /* Scenari indicativi, in MET netti. Il recupero include lo sforzo residuo e i cambi di esercizio. */
  var usableSets = sets > 0 && sets * 0.5 + (sets - 1) * restMin <= min;
  function scenario(setMin, activeMET, recoveryMET) {
    var active = usableSets ? Math.min(sets * setMin, min - (sets - 1) * restMin) : Math.min(min, (min + restMin) * setMin / (restMin + setMin));
    return (active * activeMET + (min - active) * recoveryMET) * W / 60;
  }
  return { k: scenario(0.75, 5, 0.8), lo: scenario(0.5, 3, 0.3), hi: scenario(1, 7, 1.5) };
}
/* before = data della seduta: le stime da «sedute simili» usano solo sedute precedenti (causalità) */
function sessionEnergy(w, W, ctx, before) {
  var out = { id: w.id, title: w.title, total: w.durMin > 0 ? w.durMin : null, cardio: [], k: 0, lo: 0, hi: 0, strengthMin: 0, note: [] };
  var hasStrength = false, sets = 0, rest = ctx ? habitsOf(ctx, w.date || before).trainRestMin : null;
  (w.exercises || []).forEach(function (ex) {
    var c = exClass(ex.name);
    if (c) out.cardio.push(cardioEnergy(ex, c, W, ctx, before)); else { hasStrength = true; sets += (ex.sets || []).length; }
  });
  var cmin = 0; out.cardio.forEach(function (c) { out.k += c.k; out.lo += c.lo; out.hi += c.hi; if (c.min) cmin += c.min; });
  var total = out.total;
  if (total == null && hasStrength) { var ty = typicalStrengthMin(ctx, w, before); if (ty) { total = ty.min + cmin; out.totalOrig = ty.orig; } else { out.totalOrig = 'sconosciuta'; out.note.push('durata della seduta sconosciuta: pesi non stimati, intervallo fino a ' + K.GYM_UNK.min + ' minuti'); out.unknown = true; out.hi += strengthEnergy(K.GYM_UNK.min, W, rest, sets).k; } }
  else if (total != null) out.totalOrig = 'registrata (fine − inizio)';
  else out.totalOrig = 'solo cardio';
  if (total != null) {
    if (cmin > total + 1) { out.note.push('il cardio registrato (' + nf(cmin) + ' min) supera la durata della seduta (' + nf(total) + ' min): dati incompatibili, conto il solo cardio'); out.incompat = true; }
    out.strengthMin = hasStrength ? Math.max(0, total - cmin) : 0;
  }
  var sk = strengthEnergy(out.strengthMin, W, rest, sets), est = out.total == null && out.strengthMin > 0 ? K.DUR_EST : 0;
  if (out.strengthMin > 0 && rest > 0 && rest <= 30) out.note.push('Serie e recupero stimati separatamente (almeno ' + nf(rest, 1) + ' min tra le serie).');
  if (est) out.note.push('durata stimata (' + out.totalOrig + '): intervallo allargato di ±' + nf(K.DUR_EST * 100) + '%');
  out.strengthK = sk.k; out.k += sk.k; out.lo += sk.lo * (1 - est); out.hi += sk.hi * (1 + est);
  out.countedMin = out.strengthMin + cmin;
  return out;
}
/* sedute dello stesso giorno sovrapposte nell'orario e con gli stessi esercizi: possibile doppione (conto una volta, lo dico) */
function workoutSig(w) { return (w.exercises || []).map(function (e) { return e.name + ':' + (e.sets || []).length; }).join('|'); }
function minOfDay(hm) { if (!hm || !/^\d\d:\d\d$/.test(hm)) return null; return +hm.slice(0, 2) * 60 + +hm.slice(3); }
function dayWorkouts(ctx, d) {
  var list = (ctx.byDate && ctx.byDate[d]) || [], out = [], dup = [];
  list.forEach(function (w) {
    var s = minOfDay(w.start), e = s != null && w.durMin > 0 ? s + w.durMin : null, sig = workoutSig(w);
    var twin = out.filter(function (o) { var os = minOfDay(o.start), oe = os != null && o.durMin > 0 ? os + o.durMin : null; return workoutSig(o) === sig && (s == null || os == null || (s < oe && os < e)); })[0];
    if (twin) dup.push({ id: w.id, twin: twin.id }); else out.push(w);
  });
  return { list: out, dup: dup };
}

/* ---------- copertura di Hevy e riposo ----------
   Un giorno senza sedute è «riposo» solo se l'utente l'ha confermato, oppure se il giorno è dentro un intervallo che
   l'utente dichiara coperto da Hevy (registro tutte le sedute lì). Altrimenti l'allenamento è sconosciuto e uso le abitudini. */
function hevyCovered(ctx, d) {
  var cov = (ctx.hevy && ctx.hevy.ranges) || [];
  for (var i = 0; i < cov.length; i++) if (cov[i].complete && d >= cov[i].from && d <= cov[i].to) return true;
  return false;
}
function habitsOf(ctx, d) { return (ctx.habitsAt ? ctx.habitsAt(d) : ctx.habits) || {}; }
/* seduta tipica dalle sedute registrate prima di d (ultime 8 settimane, almeno 3): mediana di durata ed energia */
function recentSessions(ctx, W, d) {
  var key = 'rs:' + d + ':' + Math.round(W * 10); if (ctx.memo[key] !== undefined) return ctx.memo[key];
  var from = dAdd(d, -56), ks = [], los = [], his = [], mins = [];
  (ctx.workouts || []).forEach(function (w) { if (w.date < d && w.date >= from) { var se = sessionEnergy(w, W, ctx, w.date); if (se.k > 0) { ks.push(se.k); los.push(se.lo); his.push(se.hi); if (se.countedMin > 0) mins.push(se.countedMin); } } });
  if (ks.length < 3) return (ctx.memo[key] = null);
  /* frequenza osservata se Hevy copre almeno 3 settimane del periodo: è più fedele dell'abitudine dichiarata */
  var cov = 0, nCov = 0; dRange(from, dAdd(d, -1)).forEach(function (x) { if (hevyCovered(ctx, x)) { cov++; nCov += dayWorkouts(ctx, x).list.length; } });
  return (ctx.memo[key] = { n: ks.length, k: median(ks), lo: median(los), hi: median(his), min: mins.length ? median(mins) : null, perWeek: cov >= 21 ? nCov * 7 / cov : null });
}
function habitSession(ctx, W, d) {
  var hb = habitsOf(ctx, d), min = hb.trainMin > 0 ? hb.trainMin : null;
  if (!(hb.trainPerWeek >= 0) || hb.trainPerWeek == null) return null;
  /* durata abituale non indicata: se ci sono sedute registrate di recente uso la seduta tipica, non zero */
  if (!min && hb.trainPerWeek > 0) { var rs = recentSessions(ctx, W, d); if (rs) return { perWeek: rs.perWeek != null ? rs.perWeek : hb.trainPerWeek, perWeekObserved: rs.perWeek != null, min: rs.min, type: 'registrate', k: rs.k, lo: rs.lo, hi: rs.hi, typical: rs.n }; }
  if (!min) { if (hb.trainPerWeek === 0) min = 0; else return { perWeek: hb.trainPerWeek, k: null, note: 'durata abituale non indicata' }; }
  /* tipo dichiarato (registro: allenamento_tipo): pesi, cardio generico del Compendium, o metà e metà */
  var cg = EXC[EXC.length - 1], ty = hb.trainType, fc = ty === 'cardio' ? 1 : ty === 'misto' ? 0.5 : 0;
  var strength = strengthEnergy(min * (1 - fc), W, hb.trainRestMin), cardio = W * min * fc / 60;
  return { perWeek: hb.trainPerWeek, min: min, type: ty || 'pesi', k: strength.k + (cg.met - 1) * cardio, lo: strength.lo + (cg.lo - 1) * cardio, hi: strength.hi + (cg.hi - 1) * cardio };
}
/* allenamenti osservati: se Hevy copre almeno 21 degli ultimi 28 giorni fino a ref, frequenza ed energia media delle sedute
   vengono da lì e non dall'abitudine dichiarata (cambiamento osservabile di routine, sezione 12.4) */
function observedTraining(ctx, W, ref) {
  if (!ref) return null;
  var key = 'ot:' + ref + ':' + Math.round(W * 10); if (ctx.memo[key] !== undefined) return ctx.memo[key];
  var cov = 0, hv = 0, n = 0, k = 0, lo = 0, hi = 0;
  for (var i = 0; i < 28; i++) {
    /* contano i giorni di cui il calcolo sa se c'è stata palestra: coperti da Hevy, con una seduta, o segnati come riposo
       (anche dalla sincronizzazione). In quei giorni il consumo è stato letto così: se il riferimento aggiungesse le sedute
       dichiarate, la stessa palestra finirebbe due volte nel mantenimento, una nel fattore personale e una qui */
    var dd = dAdd(ref, -i), dl = dayWorkouts(ctx, dd).list, cv = hevyCovered(ctx, dd); if (!cv && !dl.length && !((ctx.days && ctx.days[dd]) || {}).riposo) continue; cov++; if (cv) hv++;
    dl.forEach(function (w) { if (w.date > ref) return; var se = sessionEnergy(w, W, ctx, dd); n++; k += se.k; lo += se.lo; hi += se.hi; });
  }
  if (cov < 21) return (ctx.memo[key] = null);
  var pw = n * 7 / cov;
  return (ctx.memo[key] = { observed: true, perWeek: pw, k: n ? k / n : 0, lo: n ? lo / n : 0, hi: n ? hi / n : 0, orig: (hv >= 21 ? 'Hevy' : 'diario') + ', ultime 4 settimane: ' + nf(pw, 1) + ' sedute a settimana, energia media delle sedute registrate' });
}
function versionAtDate(list, d) { var v = null; (list || []).forEach(function (x) { if (x.from <= d && (!v || x.from >= v.from)) v = x; }); return v; }
/* il lavoro in vigore un giorno: l'ultimo iniziato, se non è già finito (to = ultimo giorno di lavoro, facoltativo) */
function jobAt(list, d) { var j = versionAtDate(list, d); return j && j.to && j.to < d ? null : j; }
M.jobAt = jobAt;
function inRanges(list, d, kind) { return (list || []).some(function (e) { return (!kind || e.kind === kind) && e.from <= d && d <= (e.to || e.from); }); }

/* ---------- attività di un giorno: componenti separate, con origine e intervallo ----------
   mode: 'osservato' (giorno passato: dati del diario), 'previsto' (oggi o futuro: abitudini e calendario). */
function dayActivity(ctx, d, opts) {
  opts = opts || {};
  var p = ctx.profile || {}, day = opts.habit ? {} : (ctx.days && ctx.days[d]) || {}, hb = habitsOf(ctx, d), mode = opts.mode || 'osservato';
  var W = opts.W || ctx.weightAt(d), out = { d: d, W: W, mode: mode, parts: {}, orig: {}, note: [] };
  var R = rmrAt(p, W);
  if (R == null || !(W > 0)) { out.ok = false; out.why = !(W > 0) ? 'peso mancante' : 'profilo incompleto (sesso, età o altezza)'; return out; }
  out.ok = true;
  out.parts.rmr = R; out.parts.base = K.BASE * R;
  /* passi quotidiani, palestra esclusa */
  var H = p.heightCm, stepCost = function (n) { return n * K.STRIDE * H / 100 * K.WALK * W; };
  var st = fieldState(day, 'steps', d === ctx.today), steps = null, so = null, sLo = null, sHi = null;
  var sem = M.steps.sem(day, d, ctx);
  /* abitudine dei passi: la mediana dei giorni registrati prima (almeno 5 negli ultimi 28) è un dato osservato e vale più
     dell'abitudine dichiarata, così un cambiamento evidente di routine entra subito nella previsione (sezioni 12.4 e 17).
     ref = data fino a cui si guarda: il giorno stesso, oppure la data della settimana tipo (mai dati successivi). */
  var ref = opts.ref || d, med = ctx.stepsMedian ? ctx.stepsMedian(ref) : null;
  var we = dWd(d) >= 5 && hb.stepsWeekend > 0, habitSteps = med != null ? med : we ? hb.stepsWeekend : hb.steps > 0 ? hb.steps : null;
  if (mode === 'osservato' && (st === 'completo' || st === 'da_confermare') && isNum(+day.steps)) { steps = +day.steps; so = 'diario'; }
  else if (st === 'zero_confermato') { steps = 0; so = 'zero confermato'; }
  /* oggi, giornata ancora aperta: i passi già scritti sono un minimo sicuro; se superano l'abitudine valgono loro */
  else if (st === 'parziale' && isNum(+day.steps) && +day.steps > 0 && (habitSteps == null || +day.steps >= habitSteps)) { steps = +day.steps; so = 'diario, giornata in corso'; }
  else if (habitSteps != null) { steps = habitSteps; so = med != null ? 'mediana dei tuoi giorni registrati prima' + (hb.steps > 0 && Math.abs(med - hb.steps) > 0.2 * hb.steps ? ' (avevi dichiarato ' + nf(hb.steps) + ': uso quello che registri)' : '') : we ? 'abitudine dichiarata (fine settimana)' : 'abitudine dichiarata'; }
  else { steps = K.STEPS_UNK[1]; so = 'non noti: valore tipico, intervallo ' + nf(K.STEPS_UNK[0]) + '–' + nf(K.STEPS_UNK[2]) + ' passi'; out.stepsUnknown = true; out.note.push('passi non noti e nessuna abitudine indicata: valore tipico con intervallo (registro: passi_ignoti), non zero'); }
  out.steps = steps; out.orig.steps = so; out.stepsSem = sem; out.stepsState = so === 'diario' || so === 'diario, giornata in corso' ? st : so === 'zero confermato' ? 'zero_confermato' : 'mancante';
  var gymSteps = 0;
  out.parts.steps = stepCost(steps); sLo = sHi = out.parts.steps;
  if (out.stepsUnknown) { sLo = stepCost(K.STEPS_UNK[0]); sHi = stepCost(K.STEPS_UNK[2]); }
  /* passi da abitudine o mediana: intervallo dalla dispersione registrata (quartili) o dalla variabilità dichiarata (registro: passi_variabilita) */
  else if (so !== 'diario' && so !== 'zero confermato' && so !== 'diario, giornata in corso') {
    var spr = med != null && ctx.stepsSpread ? ctx.stepsSpread(ref) : null, dv = K.STEPS_VAR[hb.stepsVar];
    if (spr) { sLo = stepCost(Math.min(steps, spr[0])); sHi = stepCost(Math.max(steps, spr[1])); }
    else if (dv) { sLo = stepCost(Math.max(0, steps - dv)); sHi = stepCost(steps + dv); }
  }
  /* passi scritti ma giornata non segnata completa: forse scritti prima di sera (registro: passi_da_confermare) */
  else if (so === 'diario' && st === 'da_confermare' && habitSteps != null && habitSteps > steps) { sHi = stepCost(habitSteps); out.orig.steps = 'diario, da confermare: intervallo fino a ' + nf(habitSteps) + ' passi'; }
  /* attività di palestra */
  var g = { k: 0, lo: 0, hi: 0, sessions: [], orig: null };
  var dw = opts.habit ? { list: [], dup: [] } : dayWorkouts(ctx, d);
  if (dw.dup.length) out.note.push(dw.dup.length + ' seduta/e con orario e esercizi uguali a un\'altra: contata una volta');
  if (day.riposo === true && !dw.list.length) g.orig = 'riposo confermato';
  else if (dw.list.length) {
    dw.list.forEach(function (w) { var se = sessionEnergy(w, W, ctx, d); g.sessions.push(se); g.k += se.k; g.lo += se.lo; g.hi += se.hi; se.cardio.forEach(function (c) { if (c.cls === 'cammino' || c.cls === 'tapis' || c.cls === 'corsa') gymSteps += c.k / (K.WALK * W) / (K.STRIDE * H / 100); }); });
    g.orig = 'Hevy';
  } else if (!opts.habit && mode === 'osservato' && hevyCovered(ctx, d)) g.orig = 'nessuna seduta in Hevy (periodo dichiarato coperto)';
  else {
    var plannedDay = mode === 'previsto' && hb.trainDays && hb.trainDays.length ? hb.trainDays.indexOf(dWd(d)) >= 0 : null;
    var hs = (mode === 'previsto' && observedTraining(ctx, W, ref)) || habitSession(ctx, W, d);
    if (hs && hs.k != null) {
      var f = plannedDay === true ? 1 : plannedDay === false ? 0 : hs.perWeek / 7;
      g.k = hs.k * f; g.lo = hs.lo * f; g.hi = hs.hi * f;
      g.orig = plannedDay != null ? (plannedDay ? 'giorno di allenamento previsto' : 'giorno senza allenamento previsto') + (hs.observed ? ' (seduta media registrata)' : hs.typical ? ' (seduta tipica registrata)' : '') : hs.observed ? hs.orig : hs.typical ? nf(hs.perWeek, 1) + ' sedute a settimana ' + (hs.perWeekObserved ? 'registrate' : 'dichiarate') + ', seduta tipica dalle ' + hs.typical + ' registrate nelle ultime 8 settimane' : 'abitudine dichiarata (' + hs.perWeek + ' a settimana)';
    } else {
      /* nessun dato (o abitudine senza durata): non è zero e non è riposo; valore centrale 0, intervallo fino a
         «perWeek» sedute di pesi da 60 minuti a settimana (registro: allenamenti_ignoti) */
      var pw = hs ? hs.perWeek : K.GYM_UNK.perWeek, mx = strengthEnergy(K.GYM_UNK.min, W, hb.trainRestMin).k * pw / 7;
      g.hi = mx; g.unknown = true;
      g.orig = hs ? 'allenamenti abituali senza durata: non stimati, intervallo 0–' + nf(mx) + ' kcal' : 'allenamenti non noti (né Hevy né abitudine): intervallo 0–' + nf(mx) + ' kcal';
    }
  }
  out.parts.gym = g.k; out.gym = g;
  /* passi totali della giornata: la parte della palestra non va contata due volte; senza una separazione attendibile, intervallo */
  if ((sem === 'totali_giornata' || sem === 'semantica_sconosciuta') && gymSteps > 0) {
    var lo = stepCost(Math.max(0, steps - gymSteps)), hi = out.parts.steps;
    out.parts.steps = (lo + hi) / 2; sLo = lo; sHi = hi;
    out.note.push(sem === 'totali_giornata' ? 'passi della giornata intera: la parte fatta in palestra potrebbe essere già nel cardio, mostro un intervallo' : 'significato dei passi non noto: mostro un intervallo');
  }
  /* lavoro: solo la parte senza passi. La settimana tipo ha tutta il lavoro di quel momento, anche se è cominciato a metà settimana */
  var job = jobAt(ctx.jobs, opts.habit && opts.ref ? opts.ref : d), jobType = job && JOB[job.type], jk = 0, jLo = 0, jHi = 0;
  if (jobType && jobType.net > 0 && !inRanges(ctx.events, d, 'ferie')) {
    var hrs = job.days && job.days.length ? (job.days.indexOf(dWd(d)) >= 0 ? job.hours || 0 : 0) : (job.hoursWeek || 0) / 7;
    jk = jobType.net * W * hrs;
    jLo = jobType.lo * W * hrs;
    jHi = jobType.hi * W * hrs;
    out.orig.job = jobType.nome + ', ' + nf(hrs, 1) + ' h (dichiarato)';
  }
  out.parts.job = jk;
  out.job = { lo: jLo, hi: jHi };
  /* attività fuori palestra: registrate nel giorno (una sola volta per chiave di origine) o abituali dichiarate */
  var ok = 0, olo = 0, ohi = 0, seen = {}, hc = {};
  g.sessions.forEach(function (se) { se.cardio.forEach(function (c) { var x = hc[c.cls] || (hc[c.cls] = { k: 0, lo: 0, hi: 0 }); x.k += c.k; x.lo += c.lo; x.hi += c.hi; }); });
  if (Array.isArray(day.acts) && day.acts.length) {
    var dupT = [];
    day.acts.forEach(function (a) {
      var key = a.srcKey || a.id; if (key && seen[key]) return; if (key) seen[key] = 1;
      var t = ACT_T[a.type] || ACT_T.altro, min = +a.min || 0, ak = 0, alo = 0, ahi = 0;
      if (min > 0) { ak = (t.met - 1) * W * min / 60; alo = (t.lo - 1) * W * min / 60; ahi = (t.hi - 1) * W * min / 60; }
      else if (+a.km > 0 && t.perKm) { ak = t.perKm * W * a.km; alo = t.perKmLo * W * a.km; ahi = t.perKmHi * W * a.km; }
      /* la stessa attività anche in Hevy quel giorno: forse è la stessa uscita. Conto la più grande delle due e
         l'intervallo arriva fino alla somma (sezione 7: niente doppio conteggio, niente scomparsa) */
      var h = hc[t.cls];
      if (h && h.k > 0) { dupT.push(t.nome.toLowerCase()); var r = Math.min(h.k, ak), rl = Math.min(h.lo, alo); ak -= r; h.k -= r; alo -= rl; h.lo -= rl; }
      ok += ak; olo += alo; ohi += ahi;
    });
    out.orig.other = 'registrate nel giorno' + (dupT.length ? '; ' + dupT.join(', ') + ' anche in Hevy: forse la stessa, conto la più grande (intervallo fino alla somma)' : '');
    if (dupT.length) { out.possibleDup = dupT; out.note.push('possibile doppione fra diario e Hevy: ' + dupT.join(', ')); }
  } else if (day.actsNone !== true && Array.isArray(hb.acts) && hb.acts.length) {
    hb.acts.forEach(function (a) { var t = ACT_T[a.type] || ACT_T.altro, min = (+a.min || 0) * (+a.perWeek || 0) / 7; ok += (t.met - 1) * W * min / 60; olo += (t.lo - 1) * W * min / 60; ohi += (t.hi - 1) * W * min / 60; });
    out.orig.other = 'abitudine dichiarata';
  }
  out.parts.other = ok;
  var P = out.parts;
  out.A = P.rmr + P.base + P.steps + P.gym + P.job + P.other;
  /* Intervallo dei componenti: include anche l'incertezza sulle attività svolte durante il turno. */
  out.lo = P.rmr * (1 - 0.10) * (1 + K.BASE) + sLo + g.lo + jLo + olo;
  out.hi = P.rmr * (1 + 0.10) * (1 + K.BASE) + sHi + g.hi + jHi + ohi;
  /* derivata rispetto al peso: tutto ciò che è in MET × kg o kcal/kg cresce col peso */
  out.perKg = 10 * (1 + K.BASE) + (P.steps + P.gym + P.job + P.other) / W;
  out.workMin = g.sessions.reduce(function (a, s) { return a + (s.countedMin || 0); }, 0);
  out.workN = g.sessions.length;
  return out;
}
M.dayActivity = dayActivity; M.sessionEnergy = sessionEnergy; M.dayWorkouts = dayWorkouts; M.observedTraining = observedTraining;

