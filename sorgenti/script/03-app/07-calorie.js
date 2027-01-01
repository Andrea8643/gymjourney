/* ---------- calorie ---------- */
function renderTdee() {
  var E = state.E, h = $('#td-h');
  if (h) h.textContent = 'Dettagli del mantenimento attuale';
  var legacyPanel = h && h.closest('.panel'), legacyGrid = legacyPanel && legacyPanel.parentElement;
  /* i numeri di questa scheda sono già in «Quanto consumi»: resta nella pagina solo per il codice che la aggiorna */
  if (legacyGrid) legacyGrid.style.display = 'none';
  countTo($('#td-v'), E && E.base && E.base.ok ? Math.round(E.base.R) : null, 0);
  $('#td-arr').hidden = true;
  var chips = '';
  if (E && E.base && E.base.ok) {
    chips += kvr('Origine', esc(lb('tdee', E.cfg.mode)), lb('origine', E.states.origine), '', '', HEX.kcal);
    chips += kvr('Fiducia', esc(E.confidence && E.confidence.why || ''), confLabel(E));
    if (E.initial) chips += kvr('Stima iniziale dal profilo', 'riposo, attività di base, passi, palestra, lavoro e altre attività abituali', kc(E.initial.R) + ' (' + fmt(E.initial.lo, 0) + '–' + fmt(E.initial.hi, 0) + ')');
    if (E.calibration && E.calibration.C != null) chips += kvr('Mantenimento ricostruito dal diario', lb('qualita', E.calibration.status) + ', attività media del periodo ' + fmtShort(E.calibration.window.from) + '–' + fmtShort(E.calibration.window.to), kc(E.calibration.maintenance));
    if (E.kHistory && E.kHistory.next) chips += kvr('Prossimo controllo', E.kHistory.method === 'filtro' ? 'ogni giorno, con tutte le calorie e le pesate registrate' : 'con diario e pesate confrontabili, fino a 42 giorni', fmtDay(E.kHistory.next));
  }
  $('#td-chips').innerHTML = chips ? '<div class="kvl">' + chips + '</div>' : '';
  $('#td-text').textContent = !E ? 'Serve un piano attivo.' : 'È la media della settimana tipo (abitudini dichiarate e calendario), usata per il deficit o il surplus del piano. I giorni singoli hanno il loro consumo, ricostruito o previsto.';
  $('#td-how').innerHTML = E ? calibrationHTML(E) : '';
  var tc = $('#td-chart'); if (tc) tc.parentNode.hidden = true;
}
function renderKcalChart() {
  var t = todayStr(), n = 28, dates = [];
  for (var i = n - 1; i >= 0; i--) dates.push(addDays(t, -i));
  if (state.kAllWk == null) { try { state.kAllWk = localStorage.getItem('ml-kallwk') === '1'; } catch (er) { state.kAllWk = false; } }
  var row = $('#k-allwk-row');
  if (row && !row.dataset.bound) { row.dataset.bound = '1'; row.addEventListener('click', function () { state.kAllWk = !state.kAllWk; try { localStorage.setItem('ml-kallwk', state.kAllWk ? '1' : '0'); } catch (er) {} renderKcalChart(); }); }
  var on = !!state.kAllWk, segs = [];
  var rl = row && row.querySelector('span'); if (rl && !rl.dataset.v2) { rl.dataset.v2 = '1'; rl.firstChild.textContent = 'Mostra quanto consumi ogni giorno'; }
  $('#k-allwk').setAttribute('aria-checked', on ? 'true' : 'false');
  $('#k-allwk-s').textContent = on ? 'Acceso: un tratto per ogni giorno' : 'Spento: vedi solo la media';
  if (on) dates.forEach(function (d, i) { var c = tdeeForDate(d); if (c != null && d < t) segs.push({ n: i, i0: i, i1: i, v: Math.round(c), prov: false }); });
  var R = TD(), KR = kRange(), max = Math.max(R || 0, KR.hi || 0) * 1.1 || 2500;
  dates.forEach(function (d) { var v = state.days.get(d); if (v && v.kcal > max) max = v.kcal; });
  max = Math.min(max, Math.max((R || 2000) * 1.35, (KR.hi || 2000) * 1.3));
  segs.forEach(function (w) { if (w.v * 1.1 > max) max = w.v * 1.1; });
  $('#cal-range').textContent = 'Ultime 4 settimane';
  $('#k-leg-goal').textContent = 'Obiettivo ' + KR.label;
  $('#k-leg-goal').parentNode.hidden = !!KR.none; $('#k-leg-reg').hidden = !KR.none;
  var kAt = function (d) { var r = kRange(d); return r.none ? null : { lines: r.fixed ? [r.T] : [r.lo, r.hi], band: [r.lo, r.hi] }; }, kRuns = targetRuns(dates, kAt).filter(function (u) { return u.r; });
  barChart($('#k-chart'), { dates: dates, ymax: max, min: KR.lo || 0, max: KR.hi || 0, weeks: segs, targets: KR.none ? [] : KR.fixed ? [KR.T] : [KR.lo, KR.hi], targetAt: kAt, val: function (d) { var v = state.days.get(d); return v ? v.kcal || 0 : 0; } });
  if (kRuns.length > 1) $('#k-leg-goal').textContent = 'Obiettivo di ogni giorno (oggi ' + KR.label + ')';
  $('#k-leg-wk').hidden = !on;
  $('#k-leg-td').textContent = 'Consumo medio (' + (R ? fmt(R, 0) : '—') + ')'; $('#k-leg-td').parentNode.hidden = !R;
  $('#k-readout').textContent = (KR.none ? 'Nessun obiettivo attivo.' : kRuns.length > 1 ? 'La linea verde segue l\'obiettivo di ogni giorno: ' + kRuns.map(function (u, j) { var lab = u.r.lines.length > 1 ? fmt(u.r.lines[0], 0) + '–' + fmt(u.r.lines[1], 0) : fmt(u.r.lines[0], 0); return lab + ' kcal ' + (j === kRuns.length - 1 ? 'dal ' + fmtShort(dates[u.i0]) : 'fino al ' + fmtShort(dates[u.i1])); }).join(', ') + '. Un giorno è verde se ci sei andato vicino, entro 50 kcal.' : KR.fixed ? 'La linea verde è l\'obiettivo di oggi (' + KR.label + ' kcal). Un giorno è verde se ci sei andato vicino, entro 50 kcal.' : 'La fascia verde è l\'intervallo del piano: ' + KR.label + ' kcal.') + ' La linea tratteggiata è quanto consumi in media: sopra quella, e non sopra l\'obiettivo, il peso sale.';
}
/* bilancio stimato cumulativo: solo giornate complete, consumo ricostruito di ciascun giorno */
function renderTotal() {
  var s = S(), t = todayStr(), box = $('#tot-body'), rows = [], total = 0, skipped = 0, from = s.startDate || firstVersion().from;
  if (!from || !state.E) { $('#tot-v').textContent = '—'; $('#tot-chips').innerHTML = ''; $('#tot-text').textContent = 'Serve un piano attivo.'; box.innerHTML = ''; return; }
  for (var d = from; d < t; d = addDays(d, 1)) {
    var v = state.days.get(d); if (!v || !(v.kcal > 0 || (v.st && v.st.kcal === 'zero_confermato'))) continue;
    var b = balOf(d); if (!b) { skipped++; continue; }
    total += b.v; rows.push({ d: d, kcal: b.intake, td: b.C, delta: b.v });
  }
  /* una frase che dice da sola che cos'è il numero: mangiate meno consumate, in chili e al giorno */
  var amount = Math.abs(Math.round(total)), meno = total <= 0, n = rows.length, verso = meno ? ' in meno' : ' in più';
  $('#tot-title').textContent = (!n ? 'Il tuo deficit ' : meno ? 'Il tuo deficit ' : 'Il tuo surplus ') + alD('dal', from);
  countTo($('#tot-v'), n ? amount : null, 0); $('#tot-u').textContent = 'kcal';
  $('#tot-chips').innerHTML = '';
  $('#tot-spiega').innerHTML = !n ? '<p>Comparirà con la prima giornata completa.</p>'
    : '<p>Hai mangiato <b>' + kc(amount) + verso + '</b> di quelle che hai consumato: valgono circa <b>' + fmt(amount / (KCAL_KG * GJM.rhoScale(meno ? -1 : goalDir())), 1) + ' kg</b> ' + (meno ? 'di grasso perso.' : 'presi.') + '</p><small>' + (n === 1 ? 'Conta una giornata completa' : 'Conta ' + n + ' giornate complete') + ', fino a ieri: in media ' + kc(amount / n) + verso + ' al giorno.</small>';
  $('#tot-text').textContent = 'È quello che hai mangiato meno quello che hai consumato, sommato per tutte le giornate complete.' + (skipped ? ' ' + skipped + (skipped === 1 ? ' giornata non completa non è contata.' : ' giornate non complete non sono contate.') : '') + ' Se nel diario manca sempre qualcosa, il numero vero può essere un po\' diverso.';
  box.innerHTML = rows.length ? '<details class="more" data-ibfold><summary>Controlla il calcolo giorno per giorno</summary><div class="in"><div class="tw"><table><thead><tr><th>Data</th><th>Mangiate</th><th>Consumate</th><th>Differenza</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + fmtShort(r.d) + '</td><td>' + fmt(r.kcal, 0) + '</td><td>' + fmt(r.td, 0) + '</td><td>' + sgn(r.delta, 0) + '</td></tr>'; }).join('') + '</tbody></table></div></div></details>' : '';
}
/* ---------- settimane ---------- */
function renderSummary() {
  var s = S(), isWeek = state.range === 'sett', start = s.startDate || firstVersion().from || (dayList()[0]);
  var keyFn = isWeek ? function (d) { return weekStart(d); } : function (d) { return d.slice(0, 7); };
  var groups = new Map(), g = function (k) { if (!groups.has(k)) groups.set(k, { days: [], work: 0 }); return groups.get(k); }, t0 = todayStr();
  if (!start) { $('#summary').innerHTML = '<div class="empty">Qui compariranno settimane e mesi.</div>'; return; }
  state.days.forEach(function (v, d) { if (d >= start && d <= t0) g(keyFn(d)).days.push(Object.assign({ d: d }, v)); });
  state.workouts.forEach(function (w) { if (w.date >= start && w.date <= t0) g(keyFn(w.date)).work++; });
  var keys = Array.from(groups.keys()).sort();
  if (!keys.length) { $('#summary').innerHTML = '<div class="empty">Qui compariranno le settimane e i mesi del tuo percorso ' + alD('dal', start) + '.</div>'; return; }
  var rows = [], prevW = null, bad = isOutlier(), t = dayClosed(t0, state.days.get(t0)) ? t0 : addDays(t0, -1);
  keys.forEach(function (k) {
    var gr0 = groups.get(k), ds = gr0.days;
    var w = mean(ds.filter(function (x) { return x.weight > 0 && !bad[x.d]; }).map(function (x) { return x.weight; }));
    var kd = ds.filter(function (x) { return hasKcal(x) && countable(x.d, x); }).map(fastMacros), kc0 = kd.filter(function (x) { return balOf(x.d); });
    var label, sub, span;
    if (isWeek) { var n = Math.floor(diffDays(weekStart(start), k) / 7) + 1, sun = addDays(k, 6); label = 'Settimana ' + n + (sun >= t0 ? ' (in corso)' : ''); sub = fmtShort(k < start ? start : k) + '–' + fmtShort(sun); span = Math.max(0, diffDays(k < start ? start : k, sun < t ? sun : t) + 1); }
    else { var p = k.split('-'), first = k + '-01', last = k + '-' + pad(new Date(+p[0], +p[1], 0).getDate()); label = cap(MESI_L[+p[1] - 1]) + ' ' + p[0] + (k === t0.slice(0, 7) ? ' (in corso)' : ''); sub = ''; span = Math.max(0, diffDays(first < start ? start : first, last < t ? last : t) + 1); }
    rows.push({ k0: k, label: label, sub: sub, w: w, dw: w != null && prevW != null ? w - prevW : null, k: mean(kd.map(function (x) { return x.kcal; })), bal: kc0.length ? mean(kc0.map(function (x) { return balOf(x.d).v; })) : null, tot: kc0.length ? kc0.reduce(function (s, x) { return s + balOf(x.d).v; }, 0) : null, nb: kc0.length,
      p: mmean(kd, 'protein'), c: mmean(kd, 'carbs'), f: mmean(kd, 'fat'), st: mean(ds.filter(function (x) { return x.steps > 0 && countable(x.d, x); }).map(function (x) { return x.steps; })), sl: mean(ds.filter(function (x) { return x.sleepH > 0; }).map(function (x) { return x.sleepH; })), work: gr0.work, nd: kd.length, span: span });
    prevW = w;
  });
  rows.reverse();
  var dir = goalDir();
  var value = function (v, precision) { return v == null ? '—' : fmt(v, precision); };
  function metric(label, number, unit, tone, cls) {
    return '<div class="progress-metric' + (cls ? ' ' + cls : '') + '"><dt>' + label + '</dt><dd class="' + (tone || '') + '">' + number
      + (unit ? '<small>' + unit + '</small>' : '') + '</dd></div>';
  }
  $('#summary').innerHTML = rows.map(function (r) {
    var live = r.label.endsWith(' (in corso)'), title = esc(r.label.replace(' (in corso)', ''));
    var coverage = r.span > 0 ? Math.min(100, 100 * r.nd / r.span) : 0;
    /* un colore solo per tutti e tre: verde se si va verso l'obiettivo, rosato se ce ne si allontana. Uno zero, così come si legge, non ne ha */
    var tono = function (v) { return !v || !dir ? '' : v * dir > 0 ? 'verso' : 'contro'; }, changeTone = tono(Math.round(r.dw * 10)), balanceTone = tono(Math.round(r.bal));
    /* il segno si guarda dopo l'arrotondamento: un saldo di zero non è né deficit né surplus. Senza giornate complete non si dice zero */
    var tot = r.tot == null ? null : Math.round(r.tot);
    return '<article class="progress-period' + (live ? ' is-current' : '') + '" data-periodo="' + r.k0 + '">'
      + '<div class="progress-period-top"><header><h3>' + title + '</h3>'
      + (r.sub ? '<p>' + esc(r.sub) + '</p>' : '') + (live ? '<span class="progress-live">In corso</span>' : '') + '</header>'
      + '<dl class="progress-primary">'
      + metric('Peso medio', value(r.w, 1), r.w != null ? 'kg' : '', 'weight')
      + metric(isWeek ? 'Sulla settimana prima' : 'Sul mese prima', r.dw == null ? '—' : sgn(r.dw, 1), r.dw != null ? 'kg' : '', changeTone)
      + metric('Calorie', value(r.k, 0), r.k != null ? 'kcal/giorno' : '', 'calories')
      + metric(r.bal > 0 ? 'Surplus' : 'Deficit', r.bal == null ? '—' : fmt(Math.abs(r.bal), 0), r.bal != null ? 'kcal/giorno' : '', balanceTone)
      + metric(!tot ? 'Bilancio totale' : tot > 0 ? 'Surplus totale' : 'Deficit totale', tot == null ? 'N/D' : fmt(Math.abs(tot), 0), tot == null ? '' : 'kcal', tono(tot), 'progress-total')
      + '</dl></div><div class="progress-period-details"><dl class="progress-secondary">'
      + metric('Proteine', value(r.p, 0), r.p != null ? 'g/giorno' : '', 'protein')
      + metric('Carboidrati', value(r.c, 0), r.c != null ? 'g/giorno' : '', 'carbs')
      + metric('Grassi', value(r.f, 0), r.f != null ? 'g/giorno' : '', 'fat')
      + metric('Passi', value(r.st, 0), r.st != null ? 'al giorno' : '', 'steps')
      + metric('Allenamenti', fmt(r.work, 0), r.work === 1 ? 'seduta' : 'sedute')
      + '</dl><div class="progress-coverage"><span>Giorni con calorie <b>' + r.nd + '/' + r.span + '</b></span>'
      + '<div class="progress-coverage-track" aria-hidden="true"><i style="width:' + coverage.toFixed(1) + '%"></i></div>'
      + (r.nb ? '<small>' + (r.bal > 0 ? 'Surplus' : 'Deficit') + ' calcolato su ' + r.nb + (r.nb === 1 ? ' giorno completo' : ' giorni completi') + '</small>' : '')
      + '</div></div></article>';
  }).join('');
  $('#summary-legend').innerHTML = '<p><b>Deficit</b>: quanto hai mangiato in meno di quello che hai consumato, in media al giorno. Se hai mangiato di più si chiama <b>surplus</b>. Conta solo le giornate complete ed è una stima.</p><p><b>Deficit totale</b> o <b>surplus totale</b>: la somma di quelle stesse giornate, dove deficit e surplus si compensano. <b>N/D</b>: non c’è ancora nessuna giornata completa.</p><p><b>Colori</b>: verde se vai verso il tuo obiettivo, rosso se te ne allontani.</p><p><b>Passi</b>: passi quotidiani, palestra esclusa. <b>Allenamenti</b>: sedute importate da Hevy. <b>Giorni con calorie</b>: giorni con calorie scritte, su quelli del periodo.</p>';
}
/* ora e condizione della pesata, quando le hai scritte (sezione 11): restano accanto al valore osservato */
var WCOND = { mattino_digiuno: 'mattino, a digiuno', mattino: 'mattino', sera: 'sera', dopo_pasto: 'dopo mangiato', altro: 'altro momento' };
function wInfo(d) { return [d.weightCond && WCOND[d.weightCond] ? WCOND[d.weightCond] : ''].filter(Boolean).join(' · '); }
function renderRecent() {
  var t = todayStr(), from = addDays(t, -29), days = dayList().filter(function (d) { return d >= from && d <= t; }).reverse();
  $('#d-recent-n').textContent = days.length ? days.length + (days.length === 1 ? ' giorno registrato' : ' giorni registrati') + ' negli ultimi 30' : '';
  if (!days.length) { $('#d-recent').innerHTML = '<div class="empty">Appena registri un giorno, lo ritrovi qui.</div>'; return; }
  $('#d-recent').innerHTML = '<table aria-label="Dati degli ultimi 30 giorni"><thead><tr><th>Giorno<small>apri il diario</small></th><th>Peso<small>kg</small></th><th>Calorie<small>kcal</small></th><th style="text-align:left">Stato<small>calorie del giorno</small></th><th>Bilancio<small>kcal</small></th><th>Proteine<small>g</small></th><th>Carboidrati<small>g</small></th><th>Grassi<small>g</small></th><th>Passi<small>registrati</small></th><th style="text-align:left">Note</th></tr></thead><tbody>' + days.map(function (ds) {
    var v = state.days.get(ds), b = balOf(ds);
    return '<tr'+(ds===t?' class="recent-today"':'')+' data-day="' + ds + '"><td><button type="button" class="linkbtn recent-date" data-day="' + ds + '" aria-label="Apri il diario del '+esc(fmtDay(ds))+'">' + fmtShort(ds) + '<span aria-hidden="true">›</span></button></td><td>' + (v.weight > 0 ? fmt(v.weight) + (wInfo(v) ? '<small class="recent-weight-note">' + wInfo(v) + '</small>' : '') : '—') + '</td><td>' + (v.kcal > 0 ? fmt(v.kcal, 0) : '—') + '</td><td>' + (v.kcal > 0 ? '<span class="recent-state" data-state="'+esc(GJM.fieldState(v, 'kcal', ds === t))+'">'+lb('fstate', GJM.fieldState(v, 'kcal', ds === t)).toLowerCase()+'</span>' : '—') + '</td><td>' + (b ? sgn(b.v, 0) : '—') + '</td><td>' + (v.protein != null ? fmt(v.protein, 0) : '—') + '</td><td>' + (v.carbs != null ? fmt(v.carbs, 0) : '—') + '</td><td>' + (v.fat != null ? fmt(v.fat, 0) : '—') + '</td><td>' + (v.steps > 0 ? fmt(v.steps, 0) : '—') + '</td><td class="note" title="' + esc(v.note || '') + '">' + esc(v.note || '') + '</td></tr>';
  }).join('') + '</tbody></table>';
}
/* ---------- resoconto della settimana ---------- */
function plainSgn(n, d) { if (n == null || isNaN(n)) return 'N/D'; var r = rnd(n, d); return (r > 0 ? '+' : r < 0 ? '-' : '') + fmt(Math.abs(r), d); }
function judge(v, t) { if (v == null || !(t > 0)) return ''; var x = v / t; return x < 0.95 ? 'sotto l\'obiettivo' : x > 1.05 ? 'sopra l\'obiettivo' : 'vicino all\'obiettivo'; }
function buildReport(wsDate) {
  var s = S(), days = [], t = todayStr();
  for (var i = 0; i < 7; i++) days.push(addDays(wsDate, i));
  var recs = days.map(function (d) { return { d: d, v: state.days.get(d) || {}, b: balOf(d), T: dayTarget(d) }; });
  var bad = isOutlier(), ww = recs.filter(function (r) { return r.v.weight > 0 && !bad[r.d]; }).map(function (r) { return r.v.weight; });
  var kk = recs.filter(function (r) { return hasKcal(r.v) && r.d <= t && countable(r.d, r.v); }), kb = kk.filter(function (r) { return r.b; });
  var n = Math.floor(diffDays(weekStart(s.startDate || wsDate), wsDate) / 7) + 1, we = days[6];
  var a = parseD(wsDate), b = parseD(we), Y = b.getFullYear();
  var range = a.getMonth() === b.getMonth() ? a.getDate() + ' - ' + b.getDate() + ' ' + MESI_L[b.getMonth()].toUpperCase() + ' ' + Y : a.getDate() + ' ' + MESI_L[a.getMonth()].toUpperCase() + ' - ' + b.getDate() + ' ' + MESI_L[b.getMonth()].toUpperCase() + ' ' + Y;
  var L = [], bar0 = '==================================================';
  L.push(bar0, 'SETTIMANA ' + n + ': ' + range, bar0, '');
  L.push(ww.length ? '• Media Ponderale (' + ww.length + 'gg): ' + fmt(mean(ww), 1) + ' kg (Min: ' + fmt(Math.min.apply(null, ww), 1) + ' kg | Max: ' + fmt(Math.max.apply(null, ww), 1) + ' kg)' : '• Media Ponderale: N/D');
  if (kk.length) {
    var kAvg = mean(kk.map(function (r) { return r.v.kcal; }));
    if (kb.length) { var bal = kb.reduce(function (x, r) { return x + r.b.v; }, 0); L.push('• Bilancio (' + kb.length + ' giornate complete): ' + plainSgn(Math.round(bal), 0) + ' kcal (Media: ' + plainSgn(bal / kb.length, 0) + ' kcal/die sul consumo stimato di ciascun giorno)'); }
    else L.push('• Bilancio: N/D (nessuna giornata dichiarata completa)');
    var tAvg = mean(kk.filter(function (r) { return r.T.kcal > 0; }).map(function (r) { return r.T.kcal; }));
    L.push('• Introito Calorico Medio: ' + fmt(kAvg, 0) + ' kcal/die' + (tAvg ? ' (obiettivo medio ' + fmt(tAvg, 0) + ') — ' + judge(kAvg, tAvg) : ''));
    var kv = kk.map(function (r) { return fastMacros(r.v); }), pAvg = mmean(kv, 'protein'), cAvg = mmean(kv, 'carbs'), fAvg = mmean(kv, 'fat'), T0 = dayTarget(wsDate > t ? t : wsDate);
    var nm = function (k) { var c = kv.filter(function (x) { return x[k] != null; }).length; return c < kv.length ? ' (' + c + 'gg)' : ''; };
    L.push('• Media Proteine' + nm('protein') + ': ' + (pAvg != null ? fmt(pAvg, 1) + ' g/die' + (ww.length ? ' (' + fmt(pAvg / mean(ww), 1) + ' g/kg)' : '') + (T0.p ? ' — ' + judge(pAvg, T0.p) : '') : 'N/D'));
    L.push('• Media Carboidrati' + nm('carbs') + ': ' + (cAvg != null ? fmt(cAvg, 1) + ' g/die' + (T0.c ? ' — ' + judge(cAvg, T0.c) : '') : 'N/D'));
    L.push('• Media Grassi' + nm('fat') + ': ' + (fAvg != null ? fmt(fAvg, 1) + ' g/die' + (T0.f ? ' — ' + judge(fAvg, T0.f) : '') : 'N/D'));
  } else L.push('• Calorie e macro: N/D');
  var st = recs.filter(function (r) { return r.v.steps > 0 && r.d <= t && countable(r.d, r.v); }).map(function (r) { return r.v.steps; });
  if (st.length) L.push('• Media Passi quotidiani (palestra esclusa): ' + fmt(mean(st), 0) + ' passi/die');
  var sl = recs.filter(function (r) { return r.v.sleepH > 0; }).map(function (r) { return r.v.sleepH; });
  var wk = Array.from(state.workouts.values()).filter(function (w) { return w.date >= wsDate && w.date <= we; }).sort(function (x, y) { return x.date < y.date ? -1 : 1; });
  L.push('• Sedute in palestra: ' + wk.length + (wk.length ? ' (' + wk.map(function (w) { return w.title; }).join(', ') + ')' : ''));
  L.push('', 'DETTAGLIO GIORNALIERO:', '');
  recs.forEach(function (r) {
    var v = r.v, p = parseD(r.d);
    if (!(hasKcal(v) || v.weight > 0 || v.steps > 0)) return;
    var parts = ['Peso ' + (v.weight > 0 ? fmt(v.weight, 1) + ' kg' : 'N/D')];
    if (isFast(v)) parts.push('In: 0 kcal (digiuno confermato)', 'Bilancio: ' + (r.b ? plainSgn(Math.round(r.b.v), 0) + ' kcal' : 'N/D'));
    else if (v.kcal > 0) parts.push('In: ' + fmt(v.kcal, 0) + ' kcal' + (r.b ? '' : ' (' + lb('fstate', GJM.fieldState(v, 'kcal', r.d === t)).toLowerCase() + ')'), 'Bilancio: ' + (r.b ? plainSgn(Math.round(r.b.v), 0) + ' kcal' : 'N/D'), 'P: ' + (v.protein != null ? fmt(v.protein, 0) + 'g' : 'N/D'), 'C: ' + (v.carbs != null ? fmt(v.carbs, 0) + 'g' : 'N/D'), 'F: ' + (v.fat != null ? fmt(v.fat, 0) + 'g' : 'N/D'));
    if (v.steps > 0) parts.push('Passi: ' + fmt(v.steps, 0));
    if (v.note) parts.push('Note: ' + v.note);
    L.push('- ' + cap(DOW[(p.getDay() + 6) % 7]) + ' ' + pad(p.getDate()) + '/' + pad(p.getMonth() + 1) + ': ' + parts.join(' | '));
  });
  L.push('', 'Bilancio = calorie registrate − consumo stimato del giorno (stima, non misura).');
  return { text: L.join('\n'), n: n, from: wsDate, to: we, has: !!(kk.length || ww.length) };
}
function renderReport() {
  if (!state.repWeek || !state.repManual) state.repWeek = weekStart(lastDataDate() || todayStr());
  var r = buildReport(state.repWeek);
  $('#rep-title').textContent = 'Settimana ' + r.n + ', ' + fmtShort(r.from) + '–' + fmtShort(r.to);
  $('#rep-text').textContent = r.has ? r.text : 'Nessun dato registrato in questa settimana.';
  $('#rep-copy').disabled = !r.has;
  $('#rep-next').disabled = r.from >= weekStart(todayStr());
}
function bindModel() {
  $('#rep-prev').addEventListener('click', function () { state.repManual = true; state.repWeek = addDays(state.repWeek, -7); $('#rep-msg').textContent = ''; renderReport(); });
  $('#rep-next').addEventListener('click', function () { state.repManual = true; state.repWeek = addDays(state.repWeek, 7); $('#rep-msg').textContent = ''; renderReport(); });
  $('#rep-copy').addEventListener('click', function () {
    var txt = $('#rep-text').textContent, msg = $('#rep-msg');
    function selectIt() { try { var rg = document.createRange(); rg.selectNodeContents($('#rep-text')); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rg); } catch (e) {} msg.textContent = 'Ho selezionato il testo: copialo con Copia del tuo dispositivo.'; }
    try { navigator.clipboard.writeText(txt).then(function () { msg.textContent = 'Copiato.'; }, selectIt); } catch (e) { selectIt(); }
  });
  /* azioni del motore 2: revisioni, pasti, piano */
  document.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-goto-confirm]'))) { show('dati'); setTimeout(function () { var id = migrRowShown() ? 'migrazione' : 'conferma', d = $('#pf-' + id), r = PF_ROWS.filter(function (x) { return x.id === id; })[0]; if (!d || d.hidden) return; d.open = true; if (r) pfBody(r); d.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); }, 200); return; }
    if ((b = e.target.closest('[data-rev-apply]'))) { var r = state.E && state.E.revision; if (r && r.candidate) applyRevision(r.candidate, 'proposta_accettata'); return; }
    if ((b = e.target.closest('[data-rev-skip]'))) { dismissProposal(state.E); return; }
    if ((b = e.target.closest('[data-meal-del]'))) { removeMeal(b.dataset.date, b.dataset.mealDel); return; }
    if ((b = e.target.closest('[data-meal-fix]'))) { var dd = b.dataset.mealFix, v = state.days.get(dd) || {}; setManualTotal(dd, { kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat }); return; }
    if ((b = e.target.closest('[data-goplan]'))) { e.preventDefault(); show('dati'); setTimeout(function () { var p = $('#plan-panel'); if (p) p.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); }, 300); }
  });
}
/* obiettivo giorno per giorno: tratti consecutivi con lo stesso obiettivo. Quando il piano cambia dentro il periodo
   del grafico, la linea verde fa un gradino il giorno del cambio, così ogni barra si confronta con il suo obiettivo. */
function targetRuns(dates, fn) {
  var runs = [];
  dates.forEach(function (d, i) { var r = fn(d), key = r ? JSON.stringify(r) : ''; var L = runs[runs.length - 1]; if (L && L.key === key) L.i1 = i; else runs.push({ key: key, i0: i, i1: i, r: r }); });
  return runs;
}
function drawTargetRuns(svg, runs, m, slot, ys) {
  var prev = null;
  runs.forEach(function (u) {
    if (!u.r) { prev = null; return; }
    var xa = m.l + slot * u.i0, xb = m.l + slot * (u.i1 + 1);
    if (u.r.band && u.r.band[1] > u.r.band[0]) svg.appendChild(el('rect', { class: 'band', x: xa, width: xb - xa, y: ys(u.r.band[1]), height: Math.max(1, ys(u.r.band[0]) - ys(u.r.band[1])), rx: 3 }));
    u.r.lines.forEach(function (v) { svg.appendChild(el('line', { class: 'l-goal', x1: xa, x2: xb, y1: ys(v), y2: ys(v) })); });
    if (prev && prev.lines[0] !== u.r.lines[0]) svg.appendChild(el('line', { class: 'l-goal', x1: xa, x2: xa, y1: ys(prev.lines[0]), y2: ys(u.r.lines[0]) }));
    prev = u.r;
  });
}
function barChart(svg, cfg) {
  var vals = cfg.dates.map(cfg.val), R = TD();
  var W = chartW(svg), narrow = W < 520;
  var wks = cfg.weeks || [];
  var runs = cfg.targetAt ? targetRuns(cfg.dates, cfg.targetAt) : null; if (runs && runs.length < 2) runs = null;
  var sig = JSON.stringify([W, cfg.dates[0], vals, cfg.min, cfg.max, cfg.ymax, R, wks, cfg.targets, runs && runs.map(function (u) { return u.key + u.i0; }), state.E && state.E.version]);
  if (svg.dataset.sig === sig) return;
  svg.dataset.sig = sig;
  var vb = { w: W, h: narrow ? 210 : W > 900 ? 300 : 250 }, m = { l: 44, r: 14, t: 20, b: 30 };
  svg.setAttribute('viewBox', '0 0 ' + vb.w + ' ' + vb.h);
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  var any = vals.some(function (v) { return v > 0; }), first = any && !svg.dataset.drawn && !RM;
  if (any) svg.dataset.drawn = '1';
  var defs = el('defs');
  [['ok', HEX.good], ['over', HEX.warn], ['under', HEX.under], ['none', HEX.reg]].forEach(function (g) {
    var lg = el('linearGradient', { id: svg.id + '-' + g[0], x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(el('stop', { offset: '0%', 'stop-color': g[1], 'stop-opacity': 1 }));
    lg.appendChild(el('stop', { offset: '100%', 'stop-color': g[1], 'stop-opacity': .35 }));
    defs.appendChild(lg);
  });
  svg.appendChild(defs);
  var ticks = niceTicks(0, cfg.ymax, 4), hi = ticks[ticks.length - 1];
  var ys = function (v) { return m.t + (1 - v / hi) * (vb.h - m.t - m.b); };
  var tgs = (cfg.targets || []).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; }), tgy = tgs.map(function (v) { return ys(v); });
  if (tgy.length === 2 && tgy[0] - tgy[1] < 13) { var mid = (tgy[0] + tgy[1]) / 2; tgy = [mid + 6.5, mid - 6.5]; }
  ticks.forEach(function (t) {
    svg.appendChild(el('line', { class: 'grid', x1: m.l, x2: vb.w - m.r, y1: ys(t), y2: ys(t) }));
    if (!tgy.some(function (y) { return Math.abs(y - ys(t)) < 13; })) svg.appendChild(el('text', { x: m.l - 8, y: ys(t) + 4, 'text-anchor': 'end' }, fmt(t, 0)));
  });
  if (cfg.max > 0 && !runs) svg.appendChild(el('rect', { class: 'band', x: m.l, width: vb.w - m.l - m.r, y: ys(cfg.max), height: Math.max(1, ys(cfg.min) - ys(cfg.max)), rx: 3 }));
  var n = cfg.dates.length, slot = (vb.w - m.l - m.r) / n, bw = Math.max(3, slot * 0.62), items = [];
  cfg.dates.forEach(function (d, i) {
    var v = vals[i], cx = m.l + slot * i + slot / 2;
    if (v > 0) {
      var vv = Math.min(v, hi), st = kcalStatus(v, d) || 'none', r = el('rect', { class: 'bar' + (first ? ' grow' : ''), x: cx - bw / 2, y: ys(vv), width: bw, height: Math.max(2, ys(0) - ys(vv)), rx: Math.min(bw / 2, 6), fill: 'url(#' + svg.id + '-' + st + ')' });
      if (v > hi) svg.appendChild(el('text', { x: cx, y: m.t - 6, 'text-anchor': 'middle', style: 'fill:' + HEX.warn + ';font-weight:600' }, fmt(v / 1000, 1) + 'k'));
      if (first) r.style.animationDelay = (i * 22) + 'ms';
      svg.appendChild(r);
    }
    var C = tdeeForDate(d), b = balOf(d), T = dayTarget(d).kcal;
    items.push({ x: cx, y: v > 0 ? ys(Math.min(v, hi)) : ys(0), text: fmtShort(d) + ' · ' + (v > 0 ? fmt(v, 0) + ' kcal' + (T ? ' · obiettivo ' + fmt(T, 0) : '') + (C != null ? ' · consumo stimato ' + fmt(C, 0) : '') + (b ? ' · bilancio stimato ' + sgn(b.v, 0) : ' · giornata non completa: niente bilancio') : 'Nessun dato') });
    if (i % (narrow ? 7 : n > 21 ? 7 : n > 10 ? 3 : 1) === 0) svg.appendChild(el('text', { x: cx, y: vb.h - 8, 'text-anchor': 'middle' }, fmtShort(d)));
  });
  if (runs) drawTargetRuns(svg, runs, m, slot, ys);
  tgs.forEach(function (v, k) {
    if (!runs) svg.appendChild(el('line', { class: 'l-goal', x1: m.l, x2: vb.w - m.r, y1: ys(v), y2: ys(v) }));
    svg.appendChild(el('text', { class: 't-goal', x: m.l - 8, y: tgy[k] + 4, 'text-anchor': 'end' }, fmt(v, 0)));
  });
  if (R > 0) {
    svg.appendChild(el('line', { class: 'l-target', x1: m.l, x2: vb.w - m.r, y1: ys(R), y2: ys(R) }));
    if (!wks.length) svg.appendChild(el('text', { x: vb.w - m.r, y: ys(R) - 7, 'text-anchor': 'end' }, 'consumo medio ' + fmt(R, 0)));
  }
  /* interruttore acceso: un tratto per ogni giorno passato, all'altezza del suo consumo ricostruito */
  wks.forEach(function (w) {
    var xa = m.l + slot * w.i0 + 1, xb = m.l + slot * (w.i1 + 1) - 1, y = ys(Math.min(w.v, hi));
    svg.appendChild(el('line', { class: 'l-week wk-in', x1: xa, x2: xb, y1: y, y2: y }));
  });
  var guide = el('line', { class: 'guide' });
  svg.appendChild(guide);
  hover(svg, vb, items, guide, m.t, vb.h - m.b);
}

/* ===================== Profilo: piano a versioni, profilo, lavoro, eventi, integratori, migrazione ===================== */
/* I quattro percorsi sono solo scorciatoie dell'interfaccia: impostano le tre modalità indipendenti
   (consumo, calorie, macro), che restano modificabili una per una. Calcolo e controlli sono quelli del motore
   (GJM.resolveVersion dentro GJM.engine): l'anteprima esegue il motore con la versione in bozza. */
var PATHS = {
  piano_mio: { t: 'Ho già il mio piano', s: 'Inserisci calorie, proteine, carboidrati e grassi: restano i tuoi valori. L\'app registra il percorso senza sostituirli.' },
  so_calorie: { t: 'So quante calorie mangiare', s: 'Le calorie restano bloccate; l\'app ripartisce i macro secondo fase, profilo, preferenze e campi che fissi.' },
  so_mantenimento: { t: 'Conosco il mio mantenimento', s: 'Inserisci il consumo di riferimento, scegli se tenerlo fisso o calibrarlo sul diario e come ottenere calorie e macro.' },
  aiutami: { t: 'Aiutami a costruire il piano', s: 'L\'app stima la base dal profilo, propone calorie e macro, segue il diario e aggiorna come scegli tu.' }
};
var MODE_TXT = {
  manuale_fisso: 'Usa sempre il valore che inserisci. Una stima adattiva può comparire solo come confronto, se la chiedi.',
  manuale_da_calibrare: 'Il tuo valore è il punto di partenza; poi viene calibrato sul diario. Il valore originario resta come provenienza.',
  profilo_adattivo: 'Stima iniziale da sesso, età, altezza, peso e abitudini; poi calibrata sul diario.',
  manuale: 'Le calorie sono le tue e il motore non le riscrive.',
  da_consumo_manuale: 'Calorie = consumo manuale fisso ± il ritmo scelto.',
  da_stima_adattiva: 'Calorie = consumo stimato ± il ritmo scelto; cambiano solo con una revisione (proposta o automatica, come scegli).'
};
var MACRO_TXT = { manuale: 'Tre valori tuoi, conservati come li scrivi.', automatico: 'Ripartiti entro le calorie con gli intervalli della politica e la tua preferenza.', ibrido: 'Fissi quelli che vuoi (anche in g/kg); gli altri vengono ripartiti entro le calorie.' };
var EV_KIND = Object.assign({}, GJM.EVENT_KINDS.STRUCT, GJM.EVENT_KINDS.EXCEPT, GJM.EVENT_KINDS.CORPO, { nota: 'altro evento (nota)' });
var SUP_EV = { avvio: 'Avvio', carico: 'Fase di carico', variazione: 'Cambio di dose', sospensione: 'Sospensione', ripresa: 'Ripresa' };
/* valori dell'etichetta per porzione (sezione 16.2): niente zeri al posto dei campi vuoti */
function supLabel(f) { var q = n2(f.lq); if (!(q > 0)) return n2(f.kcal) > 0 ? { qty: n2(f.dose) > 0 ? n2(f.dose) : 1, unit: f.unit || 'g', kcal: n2(f.kcal), p: null, c: null, f: null } : null; return { qty: q, unit: f.lu || 'g', kcal: n2(f.lk), p: n2(f.lp), c: n2(f.lc), f: n2(f.lf) }; }
var MK3 = [['p', 'Proteine'], ['c', 'Carboidrati'], ['f', 'Grassi']];
var WD = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
function n2(x) { if (x == null || x === '') return null; var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) ? v : null; }
function setP(o, path, v) { var ks = path.split('.'), a = o; for (var i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }
function opts(map, cur) { return Object.keys(map).map(function (k) { return '<option value="' + esc(k) + '"' + (String(cur) === k ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); }
function pinp(pk, val, t, attrs) { return '<input data-pk="' + pk + '" data-t="' + (t || 'num') + '"' + (attrs || '') + ' value="' + esc(val == null ? '' : val) + '">'; }
function psel(pk, map, cur, re) { return '<select data-pk="' + pk + '" data-t="str"' + (re ? ' data-re="1"' : '') + '>' + opts(map, cur) + '</select>'; }
function lastFrom() { var l = planVersions().filter(function (v) { return v.status === 'attiva'; }).map(function (v) { return v.from; }).sort(); return l.length ? l[l.length - 1] : null; }

/* ---------- bozza di una nuova versione ---------- */
function defaultVersion() {
  return { goal: { phase: 'mantenimento', band: GJM.K.BAND, paceMode: 'standard', goalWeight: null, endDate: null }, tdee: { mode: 'profilo_adattivo' }, kcal: { mode: 'da_stima_adattiva', update: 'proposta' },
    macros: { mode: 'automatico', policy: 'allenamento_v1', pref: 'bilanciata', weightRef: { mode: 'tendenza' } }, days: { mode: 'uguale' },
    habits: { steps: null, trainPerWeek: null, trainMin: null, trainDays: [], acts: [] }, steps: { min: null, max: null }, sleepGoal: 8, path: 'aiutami' };
}
function applyPath(v, path) {
  v.path = path; v.macros = v.macros || {}; v.tdee = v.tdee || { mode: 'profilo_adattivo' };
  var man = v.kcal && v.kcal.manual ? v.kcal.manual : { v: null, origin: 'utente' };
  if (path === 'piano_mio' || path === 'so_calorie') v.kcal = { mode: 'manuale', manual: man, update: 'mai' };
  if (path === 'piano_mio') { v.macros.mode = 'manuale'; MK3.forEach(function (m) { var f = v.macros[m[0]] || {}; v.macros[m[0]] = { v: f.v != null ? f.v : null, unit: f.unit || 'g', locked: true }; }); }
  if (path === 'so_calorie') v.macros.mode = MK3.some(function (m) { return v.macros[m[0]] && v.macros[m[0]].locked; }) && v.macros.mode !== 'manuale' ? 'ibrido' : 'automatico';
  if (path === 'so_mantenimento') {
    if (v.tdee.mode === 'profilo_adattivo') v.tdee = { mode: 'manuale_fisso', manual: v.tdee.manual || { v: null, unit: 'kcal/giorno', origin: 'utente', date: todayStr() } };
    v.kcal = { mode: v.tdee.mode === 'manuale_fisso' ? 'da_consumo_manuale' : 'da_stima_adattiva', update: 'proposta' };
    if (v.macros.mode === 'manuale') v.macros.mode = 'automatico';
  }
  if (path === 'aiutami') { v.tdee = { mode: 'profilo_adattivo' }; v.kcal = { mode: 'da_stima_adattiva', update: (v.kcal && v.kcal.update && v.kcal.update !== 'mai') ? v.kcal.update : 'proposta' }; if (v.macros.mode === 'manuale') v.macros.mode = 'automatico'; }
  v.macros.policy = v.macros.policy || 'allenamento_v1'; v.macros.pref = v.macros.pref || 'bilanciata'; v.macros.weightRef = v.macros.weightRef || { mode: 'tendenza' };
}
/* compatibilità (4.5): con consumo manuale fisso le calorie automatiche vengono da quel consumo, altrimenti dalla stima */
function fixCompat(v, msgs) {
  var tm = v.tdee.mode, km = v.kcal.mode;
  if (tm === 'manuale_fisso' && km === 'da_stima_adattiva') { v.kcal.mode = 'da_consumo_manuale'; msgs.push('Con il consumo manuale fisso le calorie automatiche vengono da quel consumo: ho cambiato «Calorie» in «' + lb('kcal', 'da_consumo_manuale') + '».'); }
  if (tm !== 'manuale_fisso' && km === 'da_consumo_manuale') { v.kcal.mode = 'da_stima_adattiva'; msgs.push('Il consumo non è più fisso: le calorie automatiche ora vengono dalla stima che si calibra sul diario («' + lb('kcal', 'da_stima_adattiva') + '»). È un cambio della base del piano.'); }
  if (v.kcal.mode !== 'manuale' && v.kcal.update === 'mai') v.kcal.update = 'proposta';
  if (v.kcal.mode === 'manuale') v.kcal.update = 'mai';
  if (v.kcal.mode === 'manuale') v.kcal.manual = v.kcal.manual || { v: null, origin: 'utente' };
  if (tm !== 'profilo_adattivo') v.tdee.manual = v.tdee.manual || { v: null, unit: 'kcal/giorno', origin: 'utente', date: todayStr() };
  if (v.macros.mode !== 'automatico') MK3.forEach(function (m) { v.macros[m[0]] = v.macros[m[0]] || { v: null, unit: 'g', locked: v.macros.mode === 'manuale' }; if (v.macros.mode === 'manuale') v.macros[m[0]].locked = true; });
}
function pedOpen(base, why) {
  var src = base ? clone(base) : activeVersion() ? clone(activeVersion()) : defaultVersion();
  ['id', 'created', 'resolved', 'previous', 'reason', 'status', 'origin'].forEach(function (k) { delete src[k]; });
  src.goal = src.goal || {}; src.tdee = src.tdee || { mode: 'profilo_adattivo' }; src.kcal = src.kcal || { mode: 'manuale' }; src.macros = src.macros || { mode: 'automatico' };
  src.habits = src.habits || {}; src.habits.acts = src.habits.acts || []; src.habits.trainDays = src.habits.trainDays || []; src.steps = src.steps || {}; src.days = src.days || { mode: 'uguale' };
  src.path = src.path || 'aiutami';
  var t = todayStr(), lf = lastFrom();
  src.from = lf && lf > t ? lf : t;
  state.ped = { v: src, msgs: why ? [why] : [], base: base ? base.id : null };
  fixCompat(src, state.ped.msgs);
}
function pedVersion() { var v = clone(state.ped.v); v.status = 'attiva'; v.id = 'bozza'; v.created = nowISO(); return v; }
function pedPreview() {
  var P = state.ped; if (!P) return null;
  var v = pedVersion(), D = engineD(), t = todayStr();
  var rest = v.habits.trainRestMin;
  if (rest != null && !(rest >= 0.5 && rest <= 30)) return { err: 'indica una pausa minima da 0,5 a 30 minuti tra le serie' };
  if (!dValidApp(v.from)) return { err: 'data di entrata in vigore non valida' };
  var lf = lastFrom(); if (lf && v.from < lf) return { err: 'la data di entrata in vigore non può essere prima dell\'ultima versione (' + fmtDay(lf) + '): le versioni successive resterebbero attive sopra questa' };
  D.plan.versions = D.plan.versions.concat([v]);
  var at = v.from > t ? v.from : t, E2;
  try { E2 = GJM.engine(D, at); } catch (e) { return { err: 'errore interno del motore: ' + e.message }; }
  return { E: E2, res: E2.plan && E2.plan.fresh, at: at, v: v };
}
function dValidApp(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !isNaN(parseD(d).getTime()); }
/* configurazioni da risolvere (6.1, 6.3, 13): non diventano mai il piano attivo, né dal Profilo né dal primo accesso */
var BLOCK = ['modalita_incompatibile', 'data_non_valida', 'macro_non_validi', 'kcal_non_valide', 'dati_obiettivo', 'macro_conflitto', 'settimana_conflitto'];
function pedBlocked(pv) {
  if (!pv || pv.err) return pv && pv.err || 'anteprima non disponibile';
  var r = pv.res; if (!r) return 'nessun risultato';
  var codes = r.errors.map(function (e) { return e.code; }), bad = codes.filter(function (c) { return BLOCK.indexOf(c) >= 0; });
  if (bad.length) return r.errors.filter(function (e) { return BLOCK.indexOf(e.code) >= 0; }).map(function (e) { return pedMsg(e.msg, e.code); }).join('; ');
  if (r.T == null) return r.errors.map(function (e) { return pedMsg(e.msg, e.code); }).join('; ') || 'mancano le calorie';
  return null;
}
function pedSave() {
  var pv = pedPreview(), why = pedBlocked(pv);
  if (why) { state.pedMsg = 'Non salvato: ' + why + '.'; pedRender(); return; }
  var v = pedVersion(), cur = activeVersion(v.from), res = pv.res;
  v.id = newId('v'); v.created = nowISO(); v.origin = state.ped.base ? 'ripristino' : 'profilo'; v.previous = cur ? cur.id : null;
  if (state.ped.base) v.restoredFrom = state.ped.base;
  v.resolved = GJM.freeze(res);
  /* inizio della fase: se cambia la fase, la nuova fase parte dalla data della versione e dal peso di tendenza di quel giorno */
  var pPh = cur && cur.goal ? cur.goal.phase : null;
  if (!cur || pPh !== v.goal.phase || !v.goal.startDate) { v.goal.startDate = v.from; v.goal.startWeight = res.W > 0 ? Math.round(res.W * 10) / 10 : (profileDoc().weight || null); }
  v.reason = (state.ped.v.note || '').trim() || 'modifica dal Profilo';
  delete v.note;
  var p = clone(state.piano || { schema: 2, profile: {}, versions: [] }); p.versions = (p.versions || []).concat([v]);
  state.ped = null; state.pedMsg = 'Nuova versione salvata: vale ' + alD('dal', v.from) + '. Le versioni precedenti restano nella cronologia.';
  savePlan(p, 'nuova versione dal ' + v.from);
  pfRefresh(['piano', 'modifica', 'storia']);
}
function cancelVersion(id) {
  var p = clone(state.piano || {}), v = (p.versions || []).filter(function (x) { return x.id === id; })[0];
  if (!v || v.from <= todayStr()) return;
  v.status = 'annullata'; v.cancelled = nowISO();
  savePlan(p, 'versione del ' + v.from + ' annullata prima di entrare in vigore');
  pfRefresh(['piano', 'storia']);
}

