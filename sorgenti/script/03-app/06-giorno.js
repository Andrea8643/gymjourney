/* ---------- il giorno ----------
   Un foglio sopra la pagina in cui sei: lo apre ogni data che si tocca (Oggi, i grafici, le settimane, gli avvisi). Chiuso, la pagina
   è ancora dov'era e il giorno scelto torna oggi. */
function giornoAperto() { return Fogli.aperto($('#giorno')); }
/* che: 'mese' apre il calendario intero, 'allenamento' mette la seduta per prima */
function apriGiorno(d, che) {
  var f = $('#giorno'), t = todayStr(), gia = giornoAperto(); d = !d || d > t ? t : d;
  if (gia) { vaiGiorno(d); return; }
  state.sel = d; state.gMese = d.slice(0, 7); state.gCal = che === 'mese'; f.hidden = false; giornoDisegna();
  /* dalla Palestra interessa la seduta: sta per prima, con le serie già aperte */
  $('#g-pagina').classList.toggle('prima-seduta', che === 'allenamento'); if (che === 'allenamento') $$('#d-work details').forEach(function (x) { x.open = true; });
  $('#g-corpo').scrollTop = 0; Fogli.apri(f);
}
function giornoDisegna() { safeR(renderDiary); decorateHelpControls(); try { ibScan(); } catch (e) {} }
/* un altro giorno nello stesso foglio: la pagina scorre dalla parte giusta */
function vaiGiorno(d) {
  var t = todayStr(), verso = d > state.sel ? 1 : -1; if (d > t) d = t; if (d === state.sel) return;
  state.sel = d; if (!state.gCal || state.gMese !== d.slice(0, 7)) state.gMese = d.slice(0, 7); giornoDisegna();
  if (!RM) $('#g-pagina').animate([{ opacity: 0, transform: 'translateX(' + 22 * verso + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
/* apre e chiude il mese, con l'altezza che cresce sotto il dito */
function giornoMese(su) {
  var c = $('#g-cal'), a = c.offsetHeight; state.gCal = su; state.gMese = state.sel.slice(0, 7); renderCalendar(); var b = c.offsetHeight;
  if (!RM && a !== b) c.animate([{ height: a + 'px', overflow: 'hidden' }, { height: b + 'px', overflow: 'hidden' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
function bindGiorno() {
  var f = $('#giorno'), c = $('#g-corpo'), x0 = null, y0 = 0;
  var mese = function (n) { var p = state.gMese.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); state.gMese = d.getFullYear() + '-' + pad(d.getMonth() + 1); renderCalendar(); if (!RM) $('#cal').animate([{ opacity: 0, transform: 'translateX(' + 26 * n + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); };
  $('#d-date').addEventListener('click', function () { giornoMese(!state.gCal); });
  $('#d-prev').addEventListener('click', function () { vaiGiorno(addDays(state.sel, -1)); });
  $('#d-next').addEventListener('click', function () { vaiGiorno(addDays(state.sel, 1)); });
  $('#c-prev').addEventListener('click', function () { mese(-1); });
  $('#c-next').addEventListener('click', function () { mese(1); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]'); if (b) { apriGiorno(b.dataset.day, b.dataset.che); return; }
    b = e.target.closest('[data-apri-giorno]'); if (b) apriGiorno(b.dataset.apriGiorno || ringDay(), b.dataset.che);
  });
  /* scorrendo di lato: sul calendario cambia settimana o mese, sotto cambia giorno. Le tabelle che scorrono da sole restano libere */
  c.addEventListener('touchstart', function (e) { x0 = null; if (e.touches.length > 1) return; for (var q = e.target; q && q !== c; q = q.parentElement) if (q.scrollWidth > q.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(q).overflowX)) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  c.addEventListener('touchend', function (e) {
    if (x0 == null) return; var p = e.changedTouches[0], dx = p.clientX - x0, n = dx < 0 ? 1 : -1; x0 = null; if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(p.clientY - y0) * 1.6) return;
    if (!e.target.closest('#g-cal')) vaiGiorno(addDays(state.sel, n)); else if (!state.gCal) vaiGiorno(addDays(state.sel, 7 * n)); else if (!(n > 0 && $('#c-next').disabled)) mese(n);
  }, { passive: true });
  f.addEventListener('foglio-chiuso', function () { state.sel = todayStr(); });
}
function gymDayText(date) {
  var x = dayInfoOf(date), g = x && x.A && x.A.gym, v = state.days.get(date) || {};
  if (date > todayStr()) return 'Giorno futuro';
  if (v.riposo === true) return 'Riposo confermato';
  if (g && g.orig && /coperto/.test(g.orig)) return 'Nessuna seduta';
  return 'Nessuna seduta';
}
function dayStatsHTML(date, senzaSeduta) {
  var d = state.days.get(date) || {}, has = d.kcal > 0 || d.weight > 0 || d.steps > 0, x = dayInfoOf(date);
  var st = function (l, v, u, c, sub) { var txt = /[a-z]{3}/i.test(String(v).replace(/<[^>]+>/g, '')); return '<div class="ds' + (txt ? ' ds-txt' : '') + '" style="--c:' + c + '"><div class="l"><i></i>' + l + '</div><div class="v">' + v + (u && v !== '—' && String(v).indexOf('ds-add') < 0 ? '<small>' + u + '</small>' : '') + '</div>' + '<div class="s">' + (sub || '&nbsp;') + '</div></div>'; };
  /* G7 · un dato mancante si aggiunge da qui, con il campo giusto già selezionato */
  var add = function (k) { return date <= todayStr() ? '<button type="button" class="ds-add" data-addfield="' + k + '" data-adddate="' + date + '"><span aria-hidden="true">+</span> Aggiungi</button>' : '—'; };
  var w0 = Array.from(state.workouts.values()).filter(function (w) { return w.date === date; }), g0 = w0.length ? wGroup(w0[0]) : null;
  var wTile = senzaSeduta ? '' : st('Allenamento', w0.length ? (w0.length > 1 ? w0.length + ' sedute' : esc(g0)) : gymDayText(date), '', g0 ? GROUP[g0].c : '#B07CFF');
  if (!has && date > todayStr()) return wTile + '<div class="empty" style="grid-column:1/-1;padding:12px 6px">Giorno futuro: i dati si aggiungono quando arriva.</div>';
  var ks = GJM.fieldState(d, 'kcal', date === todayStr()), b = balOf(date), T = dayTarget(date);
  var kSub = lb('fstate', ks) + (T.kcal ? ' · obiettivo ' + fmt(T.kcal, 0) : '');
  var pari = b && Math.abs(b.v) < 25, bSub = b ? 'mangiate ' + fmt(b.intake, 0) + ', consumate ' + fmt(b.C, 0) : x && x.C != null ? (ks === 'completo' ? '' : 'giornata non completa') : 'consumo non stimabile';
  var sSem = d.steps > 0 ? lb('stepsSem', GJM.steps.sem(d, date, planDoc() || {})) : '';
  return st('Peso', d.weight > 0 ? fmt(d.weight, 1) : add('weight'), 'kg', HEX.accent, d.weight > 0 ? wInfo(d) : '')
    + st('Calorie', d.kcal > 0 ? fmt(d.kcal, 0) : add('kcal'), 'kcal', HEX.kcal, d.kcal > 0 ? kSub : '')
    + st(!b ? 'Deficit o surplus' : pari ? 'In pari' : b.v < 0 ? 'Deficit' : 'Surplus', b ? fmt(Math.abs(b.v), 0) : '—', 'kcal', b && b.v > 0 ? HEX.warn : HEX.good, bSub)
    + st('Passi', d.steps > 0 ? fmt(d.steps, 0) : add('steps'), '', HEX.steps, sSem)
    + wTile;
}
function dayWorkHTML(date, compact) {
  var ws = Array.from(state.workouts.values()).filter(function (w) { return w.date === date; }).sort(function (x, y) { return (x.start || '') < (y.start || '') ? -1 : 1; });
  var x = dayInfoOf(date), se = x && x.A && x.A.gym ? x.A.gym.sessions : [];
  if (!ws.length) {
    var fut = date > todayStr(), rest = (state.days.get(date) || {}).riposo === true, cov = x && x.A && x.A.gym && /coperto/.test(x.A.gym.orig || '');
    var head = fut ? 'Giorno futuro' : rest ? 'Riposo confermato' : 'Nessuna seduta registrata';
    var why = fut || rest ? '' : cov ? 'Il file di Hevy copre questo giorno e non contiene sedute.' : 'Nessuna seduta importata da Hevy: non vuol dire riposo. Per stimare il consumo uso ' + esc((x && x.A && x.A.gym && x.A.gym.orig) || 'le abitudini dichiarate') + '.';
    return '<div class="empty wd-empty">' + head + '</div>' + (why ? '<p class="muted small">' + why + '</p>' : '');
  }
  var restOn = (state.days.get(date) || {}).riposo === true;
  return (restOn ? '<p class="muted small">Questo giorno era segnato come riposo, ma c’è una seduta importata da Hevy: conta la seduta.</p>' : '') + ws.map(function (w, i) {
    var G = GROUP[wGroup(w)], vol = 0, nS = 0, e = se.filter(function (s) { return s.title === w.title; })[0] || se[i];
    (w.exercises || []).forEach(function (ex) { setsOf(ex, w.date).forEach(function (s) { vol += (s.kg || 0) * (s.reps || 0); nS++; }); });
    var meta = [w.start ? 'ore ' + esc(w.start) : '', w.durMin ? fmtDur(w.durMin) : 'durata non registrata', (w.exercises || []).length + ((w.exercises || []).length === 1 ? ' esercizio' : ' esercizi'), nS + ' serie', vol > 0 ? fmt(vol, 0) + ' kg sollevati' : ''].filter(Boolean).join(', ');
    var en = e ? '<div class="p2-sess">Hai consumato <b>circa ' + fmt(e.k, 0) + ' kcal</b>' + (e.strengthMin > 0 ? ' · ' + fmt(e.strengthMin, 0) + ' min di pesi, pause comprese' : '') + (e.cardio && e.cardio.length ? ' · cardio: ' + e.cardio.map(function (c) { return esc(c.nome) + (c.min > 0 ? ' ' + fmt(c.min, c.min % 1 ? 1 : 0) + ' min' : '') + (c.unknown ? ' (consumo non stimabile: dati insufficienti)' : ', circa ' + fmt(c.k, 0) + ' kcal'); }).join('; ') : '') + (e.note && e.note.length ? ' · ' + esc(e.note.join('; ')) : '') + '</div>' : '';
    var exercises = '<div class="body">' + (w.exercises || []).map(function (ex) { return '<div class="ex"><b>' + esc(ex.name) + '</b><div class="sets">' + (ex.sets || []).map(function (s) { return '<span>' + esc(fmtSet(s)) + '</span>'; }).join('') + '</div></div>'; }).join('') + '</div>';
    if (compact && (w.exercises || []).length) exercises = '<details class="day-exercises"><summary>Esercizi e serie<span class="disclosure-cue" aria-hidden="true"><span class="cue-open">Apri</span><span class="cue-close">Chiudi</span><svg class="disclosure-arrow" viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span></summary>' + exercises + '</details>';
    return '<div class="wday" style="--c:' + G.c + '"><div class="wh"><span class="ico">' + esc(G.s) + '</span><div><div class="tt">' + esc(w.title) + '</div><div class="dt">' + meta + '</div></div></div>' + en + exercises + '</div>';
  }).join('');
}
/* sezione 6.1: calorie scritte e energia dei nutrienti, con alcol, fibre e polioli se ci sono; nessun valore viene cambiato */
function macroGapHTML(date) {
  var d = state.days.get(date) || {}, me = GJM.meals.energy(d, profileDoc().labelConv);
  if (!me || !me.kcal) return '';
  var x = me.extra, parts = [x.alcohol ? 'alcol ' + fmt(x.alcohol, 0) : '', x.fiber ? 'fibre ' + fmt(x.fiber, 0) : '', x.polyols ? 'polioli ' + fmt(x.polyols, 0) : ''].filter(Boolean);
  var t = 'Proteine × 4 + carboidrati × 4 + grassi × 9 = <b>' + fmt(me.atwater, 0) + ' kcal</b>';
  if (me.has) t += '; con ' + parts.join(', ') + ' kcal' + (x.carbsLess ? ' (e ' + fmt(x.carbsLess, 0) + ' kcal tolte dai carboidrati, etichette ' + (me.conv === 'usa' ? 'USA' : 'UE') + ')' : '') + ' = <b>' + fmt(me.expected, 0) + ' kcal</b>';
  t += '. Calorie scritte: ' + fmt(me.kcal, 0) + ' kcal (differenza ' + sgn(me.gap, 0) + ').';
  var w = me.explained ? ' La differenza con il solo 4/4/9 è spiegata da questi nutrienti.' : me.mismatch ? ' Oltre il 15%: etichette arrotondate, alimenti senza etichetta, alcol, fibre o polioli non scritti possono spiegarla. Non la correggo e da sola non dimostra un errore.' : ' Dentro il 15%: normale con etichette e porzioni reali.';
  return '<p class="muted small p2-mg">' + t + w + '</p>';
}
function mealsHTML(date) {
  var d = recipeReconciledView(state.days.get(date) || {}).day, ms = d.meals || [], rc = GJM.meals.reconcile(d);
  if (!ms.length) return '';
  return '<details class="more"><summary>Pasti del giorno (' + ms.length + ')</summary><div class="in"><div class="tw"><table class="p2-parts"><thead><tr><th>Voce</th><th>kcal</th><th>P</th><th>C</th><th>G</th><th></th></tr></thead><tbody>'
    + ms.map(function (m) { return '<tr' + (m.adj ? ' class="p2-adj"' : '') + '><td>' + esc((m.slot && !m.adj ? m.slot + ' · ' : '') + (m.name || '')) + '</td><td>' + fmt(m.kcal, 0) + '</td><td>' + (m.p != null ? fmt(m.p, 0) : '—') + '</td><td>' + (m.c != null ? fmt(m.c, 0) : '—') + '</td><td>' + (m.f != null ? fmt(m.f, 0) : '—') + '</td><td>' + (m.id ? '<button type="button" class="linkbtn small" data-meal-del="' + esc(m.id) + '" data-date="' + date + '">Togli</button>' : '') + '</td></tr>'; }).join('')
    + '</tbody></table></div>' + (rc ? '<p class="p2-warn">Totale del giorno (' + fmt(rc.kcal, 0) + ' kcal) e somma dei pasti (' + fmt(rc.pasti, 0) + ' kcal) non coincidono: dati di una versione precedente. <button type="button" class="linkbtn small" data-meal-fix="' + date + '">Tieni il totale e aggiungi la correzione</button></p>' : '<p class="muted small">Il totale del giorno è la somma delle voci. Se correggi il totale a mano, la differenza diventa la voce «Correzione del totale».</p>') + '</div></details>';
}
function renderDiary() {
  var date = state.sel, d = state.days.get(date) || {}, t = todayStr(), p = parseD(date), ago = diffDays(date, t), nome = DOWL[(p.getDay() + 6) % 7], guida = macroGapHTML(date) + mealsHTML(date) + '<details class="more day-energy-help"><summary>Quale consumo uso per questo giorno?</summary><div class="in">' + energyMethodHTML(date) + '</div></details>';
  $('#d-title').textContent = p.getDate() + ' ' + MESI_L[p.getMonth()] + (p.getFullYear() !== new Date().getFullYear() ? ' ' + p.getFullYear() : '');
  $('#d-quando').textContent = ago === 0 ? 'Oggi, ' + nome : ago === 1 ? 'Ieri, ' + nome : cap(nome);
  $('#d-next').disabled = date >= t;
  $('#d-modifica').textContent = d.kcal > 0 || d.weight > 0 || d.steps > 0 ? 'Modifica i dati' : 'Inserisci i dati';
  $('#d-src').hidden = d.source !== 'doc';
  $('#d-note').hidden = !d.note; $('#d-note').textContent = d.note || '';
  $('#d-stats').innerHTML = dayStatsHTML(date, true);
  $('#d-energy-guide').innerHTML = guida;
  $('#d-bars').hidden = !(d.kcal > 0);
  $('#d-bars').innerHTML = d.kcal > 0 ? barsFor(date, false) : '';
  $('#d-work').innerHTML = dayWorkHTML(date, true);
  renderCalendar();
}
function bar(label, val, target, unit, mode, lo, hi, color, date) {
  var pct = target > 0 ? Math.min(100, val / target * 100) : 0, note = '';
  if (mode === 'kcal') { var st = kcalStatus(val, date), R = kRange(date); note = st === 'ok' ? 'vicino all\'obiettivo' : st === 'over' ? 'sopra l\'obiettivo di ' + fmt(val - R.T, 0) : val > 0 && R.T ? 'sotto l\'obiettivo di ' + fmt(R.T - val, 0) : ''; }
  return '<div class="pb" style="--c:' + color + '"><div class="top-l"><span>' + esc(label) + '</span><span class="n"><b>' + fmt(val, 0) + '</b> / ' + (mode === 'kcal' ? kRange(date).label : target > 0 ? fmt(target, 0) : '—') + ' ' + esc(unit) + (note ? ', ' + note : '') + '</span></div><div class="track"><div class="fill" style="width:' + pct.toFixed(1) + '%"></div></div></div>';
}
function barsFor(date, stepsToo) {
  var s = dayS(date), d = state.days.get(date) || {};
  var html = bar('Calorie', d.kcal || 0, s.kcalMax, 'kcal', 'kcal', s.kcalMin, s.kcalMax, HEX.kcal, date)
    + bar('Proteine', d.protein || 0, s.protein, 'g', '', 0, 0, HEX.prot) + bar('Carboidrati', d.carbs || 0, s.carbs, 'g', '', 0, 0, HEX.carb) + bar('Grassi', d.fat || 0, s.fat, 'g', '', 0, 0, HEX.fat);
  if (stepsToo) html += bar('Passi quotidiani', d.steps || 0, s.stepsMin, 'passi', '', 0, 0, HEX.steps);
  return html;
}
/* ---------- peso ---------- */
/* B · in cima: la tendenza, quanto è cambiata e tre numeri chiave */
function renderWeightHero() {
  var svg = $('#w-chart'); if (!svg) return; var panel = svg.closest('.panel'); if (!panel) return;
  var box = $('#w-hero'); if (!box) { box = document.createElement('div'); box.id = 'w-hero'; box.className = 'w-hero'; var head = panel.querySelector('.panel-head'); panel.insertBefore(box, head ? head.nextSibling : panel.firstChild); }
  var s = S(), t = todayStr(), now = null; try { now = weightNow(); } catch (e) {}
  if (!now || now.w == null) { box.innerHTML = '<p class="muted small">Con le prime pesate qui compare la tendenza del tuo peso.</p>'; return; }
  var v = activeVersion(), g = v && v.goal || {}, w0 = g.startWeight > 0 ? g.startWeight : s.startWeight, d0 = g.startDate || s.startDate, gw = g.goalWeight > 0 ? g.goalWeight : s.goalWeight, dir = goalDir();
  var dlt = w0 > 0 ? now.w - w0 : null, rate = null; try { rate = trendRate(); } catch (e) {}
  var good = dlt != null && dir ? dlt * dir >= 0 : null;
  var chip = dlt != null ? '<span class="w-delta' + (good === false ? ' is-off' : '') + '">' + (dlt > 0 ? '+' : dlt < 0 ? '−' : '') + fmt(Math.abs(dlt), 1) + ' kg' + (d0 ? ' dal ' + fmtShort(d0) : '') + '</span>' : '';
  var sl = rate && rate.perWeek != null ? rate.perWeek : null, tr0 = null; try { tr0 = targetRate(); } catch (e) {}
  var td = state.days.get(t) || {}, left = gw > 0 ? (gw - now.w) * (dir || -1) : null, F = state.E && state.E.forecast, arr = F && !F.none && !F.done && !F.maint && F.plan && F.plan.central ? F.plan.central : null;
  var tile = function (l, v2, sub) { return '<div class="w-tile"><small>' + l + '</small><b>' + v2 + '</b><span>' + sub + '</span></div>'; };
  box.innerHTML = '<div class="w-big"><b>' + fmt(now.w, 1) + '</b><span>kg</span></div>' + chip
    + '<div class="w-tiles">' + tile('Pesata di oggi', td.weight > 0 ? fmt(td.weight, 1) + ' kg' : '<button type="button" class="w-add" data-addfield="weight" data-adddate="' + t + '">+ Aggiungi</button>', td.weight > 0 ? 'sulla bilancia' : 'non ancora')
    + tile('Ti mancano', left != null ? (left > 0.05 ? fmt(left, 1) + ' kg' : 'Arrivato') : '—', gw > 0 ? 'a ' + fmt(gw, 1) + ' kg' : 'nessun obiettivo')
    + tile('Ritmo', sl != null ? (sl > 0.05 ? '+' : sl < -0.05 ? '−' : '') + fmt(Math.abs(sl), 1) + ' kg' : '—', sl != null ? 'a settimana' + (tr0 != null ? ' · piano ' + (tr0 > 0 ? '+' : tr0 < 0 ? '−' : '') + fmt(Math.abs(tr0), 1) : '') : 'servono più pesate') + '</div>';
}
function renderWeightChart() {
  var s = S(), ws = weightsSeries(), avg = movAvg(ws), E = state.E, tr = E && E.weight ? E.weight.trend : null, f = E && E.forecast, t = todayStr();
  var svg = $('#w-chart'); if (!svg) return;
  /* periodo: 4 settimane, fase in corso (predefinito), tutto */
  if (!state.wRange) { try { state.wRange = localStorage.getItem('ml-wrange') || 'fase'; } catch (e) { state.wRange = 'fase'; } }
  var panel = svg.closest('.panel'), seg = $('#w-rng');
  if (!seg && panel) {
    seg = document.createElement('div'); seg.id = 'w-rng'; seg.className = 'seg w-rng'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Periodo del grafico');
    seg.innerHTML = '<button type="button" data-wr="4w">1 mese</button><button type="button" data-wr="fase">Fase</button><button type="button" data-wr="prev">Previsione</button><button type="button" data-wr="tutto">Tutto</button>';
    svg.parentNode.parentNode.insertBefore(seg, svg.parentNode);
    seg.addEventListener('click', function (e) { var b = e.target.closest('[data-wr]'); if (!b) return; state.wRange = b.dataset.wr; try { localStorage.setItem('ml-wrange', state.wRange); } catch (er) {} svg.dataset.sig = ''; renderWeightChart(); });
  }
  if (seg) $$('[data-wr]', seg).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.wr === state.wRange ? 'true' : 'false'); });
  var v = activeVersion(), g = v && v.goal || {}, phase0 = g.startDate || s.startDate || (v && v.from) || (ws[0] && ws[0].d) || t;
  renderWeightHero();
  /* B · la scala segue i tuoi dati: la previsione fino all'obiettivo ha il suo periodo; in «1 mese» e «Fase» solo le prossime due settimane */
  var gw = s.goalWeight > 0 ? s.goalWeight : null, showFc = state.wRange === 'prev' || state.wRange === 'tutto', shortFc = !showFc;
  var x0 = state.wRange === '4w' ? addDays(t, -27) : state.wRange === 'fase' || state.wRange === 'prev' ? phase0 : ((ws[0] && ws[0].d) || phase0), x1 = t;
  if (x0 > t) x0 = addDays(t, -27);
  var arr = null, proj = null, fcPath = null;
  /* la previsione giorno per giorno: lo stesso simulatore della data di arrivo, con le calorie del piano */
  var fcPathOf = function (n) {
    if (f.plan.path && f.plan.path.length > n) return f.plan.path.slice(0, n + 1).map(function (w, i) { return { d: addDays(f.from, i), v: w }; });
    try { var sc = GJM.scenarioOf(f.simPlan || f.sim, f.plan.I, 1, 0, GJM.K.RHO), sm = GJM.simulate(Object.assign({}, sc, { days: n }));
      return sm.map(function (w, i) { return { d: addDays(f.from, i), v: w }; }); } catch (e) { return null; }
  };
  if (showFc && f && f.plan && f.plan.central && gw) {
    var pEnd = f.plan.to || addDays(f.from, GJM.K.HORIZON);
    fcPath = fcPathOf(diffDays(f.from, f.plan.central));
    proj = { a: { d: f.from, v: Math.round(f.w0 * 10) / 10 }, b: { d: f.plan.central, v: gw } };
    if (f.plan.from) arr = { a: f.plan.from, b: pEnd };
    if (pEnd > x1) x1 = addDays(pEnd, 4);
  } else if (shortFc && f && f.plan && f.plan.central && gw && f.w0 != null) {
    /* «1 mese» e «Fase»: le prossime due settimane, oppure fino all'arrivo se arriva prima */
    var stot = Math.max(1, diffDays(f.from, f.plan.central)), sh = Math.min(14, stot), sb = addDays(f.from, sh), sv = f.w0 + (gw - f.w0) * Math.min(1, sh / stot);
    fcPath = fcPathOf(sh); if (fcPath && fcPath.length) sv = fcPath[fcPath.length - 1].v;
    proj = { a: { d: f.from, v: Math.round(f.w0 * 10) / 10 }, b: { d: sb, v: Math.round(sv * 10) / 10 } };
    if (sb > x1) x1 = addDays(sb, 1);
  }
  if (showFc && s.endDate && s.endDate > x1 && diffDays(t, s.endDate) < 200) x1 = addDays(s.endDate, 3);
  if (diffDays(x0, x1) < 10) x0 = addDays(x1, -10);
  var inR = function (d) { return d >= x0 && d <= x1; };
  var wv = ws.filter(function (p) { return inR(p.d); }), av = avg.filter(function (p) { return inR(p.d); });
  var avgMap = {}; avg.forEach(function (p) { avgMap[p.d] = p.v; });
  var vals = wv.map(function (p) { return p.w; }).concat(av.map(function (p) { return p.v; }));
  if (proj) { vals.push(proj.a.v, proj.b.v); if (showFc) vals.push(gw); }
  var plan = s.startWeight > 0 && gw && s.endDate && s.startDate ? { a: { d: s.startDate, v: s.startWeight }, b: { d: s.endDate, v: gw } } : null;
  var planAt = function (d) { return plan ? plan.a.v + (plan.b.v - plan.a.v) * diffDays(plan.a.d, d) / Math.max(1, diffDays(plan.a.d, plan.b.d)) : null; };
  if (plan && showFc) [x0 > plan.a.d ? x0 : plan.a.d, x1 < plan.b.d ? x1 : plan.b.d].forEach(function (d) { if (d >= plan.a.d && d <= plan.b.d) vals.push(planAt(d)); });
  if (!vals.length) vals = [s.startWeight || 70];
  var ymin = Math.min.apply(null, vals), ymax = Math.max.apply(null, vals);
  var W = chartW(svg), narrow = W < 520;
  var sig = JSON.stringify([W, state.wRange, x0, x1, ymin, ymax, wv.length, av.length && av[av.length - 1], proj, arr, gw, plan, fcPath && fcPath.length]);
  var evs = planEvents(x0, x1);
  /* gli eventi del percorso: nel grafico solo una tacca sull'asse; cosa sono è scritto dietro la «i» */
  var wl = $('#w-evl'); if (!wl) { wl = document.createElement('p'); wl.id = 'w-evl'; wl.className = 'caption w-evl2'; var rd = $('#w-readout'); if (rd) rd.parentNode.insertBefore(wl, rd); }
  wl.innerHTML = evs.length ? '<b>Eventi nel periodo</b>, i segni sotto le date: ' + evs.map(function (e) { return esc(e.label) + ' il ' + fmtShort(e.d); }).join(', ') + '. Per qualche settimana il peso è meno leggibile.' : '';
  $('#w-readout').textContent = ws.length ? 'Tocca o passa sul grafico per leggere ogni giorno: pesata e media di 7 giorni. La linea piena è la media di 7 giorni, i puntini sono le pesate; la linea tratteggiata è il piano verso l\'obiettivo e quella a puntini la previsione con le calorie del piano, fino all\'intervallo d\'arrivo.' : 'Ancora nessuna pesata.';
  if (svg.dataset.sig === sig) return;
  svg.dataset.sig = sig;
  var vb = { w: W, h: narrow ? 290 : W > 900 ? 380 : 320 }, m = { l: narrow ? 36 : 42, r: narrow ? 12 : 16, t: 22, b: evs.length ? 34 : 26 };
  var hex = HEX.accent;
  svg.setAttribute('viewBox', '0 0 ' + vb.w + ' ' + vb.h);
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.classList.add('wchart');
  var gid = 'w-chart-g'; gradDef(svg, gid, hex, .28);
  var span = Math.max(1, diffDays(x0, x1)), pw = vb.w - m.l - m.r, ph = vb.h - m.t - m.b;
  var xs = function (d) { return m.l + diffDays(x0, d) / span * pw; };
  var pad = Math.max(0.3, (ymax - ymin) * 0.08), ticks = niceTicks(ymin - pad, ymax + pad, narrow ? 4 : 5), lo = ticks[0], hi = ticks[ticks.length - 1];
  var ys = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * ph; };
  var dec = ticks.length > 1 && Math.abs(ticks[1] - ticks[0]) < 1 ? 1 : 0;
  var clip = el('clipPath', { id: 'w-clip' }); clip.appendChild(el('rect', { x: m.l, y: m.t - 8, width: pw, height: ph + 8 })); svg.appendChild(clip);
  ticks.forEach(function (k) {
    svg.appendChild(el('line', { class: 'grid', x1: m.l, x2: vb.w - m.r, y1: ys(k), y2: ys(k) }));
    svg.appendChild(el('text', { class: 'w-yt', x: m.l - 7, y: ys(k) + 4, 'text-anchor': 'end' }, fmt(k, dec)));
  });
  /* date: al massimo 4 sul telefono, 6 sul computer */
  var nT = narrow ? 3 : 5, stepD = Math.max(1, Math.round(span / nT));
  for (var i = 0; i <= nT; i++) {
    var dd = addDays(x0, Math.min(span, i * stepD)); if (i && diffDays(addDays(x0, (i - 1) * stepD), dd) < stepD * 0.6) continue;
    svg.appendChild(el('text', { class: 'w-xt', x: Math.min(vb.w - m.r, Math.max(m.l, xs(dd))), y: vb.h - 6, 'text-anchor': i === 0 ? 'start' : i === nT ? 'end' : 'middle' }, fmtShort(dd)));
  }
  var G = el('g', { 'clip-path': 'url(#w-clip)' }); svg.appendChild(G);
  /* oggi: una linea leggera che separa i dati dalla previsione */
  if (t > x0 && t < x1 && proj) { G.appendChild(el('rect', { class: 'w-future', x: xs(t), y: m.t, width: Math.max(0, xs(x1) - xs(t)), height: ph })); G.appendChild(el('line', { class: 'w-today', x1: xs(t), x2: xs(t), y1: m.t, y2: m.t + ph })); }
  /* obiettivo */
  if (gw && gw >= lo && gw <= hi) {
    G.appendChild(el('line', { class: 'w-goal', x1: m.l, x2: vb.w - m.r, y1: ys(gw), y2: ys(gw) }));
    if (arr) G.appendChild(el('line', { class: 'w-arr', x1: xs(arr.a), x2: xs(arr.b), y1: ys(gw), y2: ys(gw) }));
  }
  if (plan) G.appendChild(el('line', { class: 'w-plan', x1: xs(plan.a.d), y1: ys(plan.a.v), x2: xs(plan.b.d), y2: ys(plan.b.v) }));
  /* pesate: puntini piccoli e tenui; sopra la media di 7 giorni, la linea da leggere */
  wv.forEach(function (p, k) { if (k === wv.length - 1 && p.d === t) return; G.appendChild(el('circle', { class: 'w-dot', cx: xs(p.d), cy: ys(p.w), r: narrow ? 2.1 : 2.6 })); });
  if (av.length > 1) {
    var pts = av.map(function (p) { return [xs(p.d), ys(p.v)]; }), d = smoothPath(pts), lp = pts[pts.length - 1];
    G.appendChild(el('path', { d: d + ' L' + lp[0].toFixed(1) + ' ' + (m.t + ph) + ' L' + pts[0][0].toFixed(1) + ' ' + (m.t + ph) + ' Z', fill: 'url(#' + gid + ')' }));
    G.appendChild(el('path', { d: d, class: 'w-avg', stroke: hex }));
  }
  if (!narrow && tr && !tr.none && tr.method === 'retta') G.appendChild(el('line', { class: 'w-trend', x1: xs(tr.from), y1: ys(tr.v - tr.slope * diffDays(tr.from, t)), x2: xs(t), y2: ys(tr.v) }));
  if (proj) {
    var fcD = fcPath && fcPath.length > 1 ? fcPath.map(function (p, i) { return (i ? ' L' : 'M') + xs(p.d).toFixed(1) + ' ' + ys(p.v).toFixed(1); }).join('') : 'M' + xs(proj.a.d).toFixed(1) + ' ' + ys(proj.a.v).toFixed(1) + ' L' + xs(proj.b.d).toFixed(1) + ' ' + ys(proj.b.v).toFixed(1);
    G.appendChild(el('path', { class: 'w-proj', d: fcD, stroke: hex }));
    var atGoal = gw && Math.abs(proj.b.v - gw) < 0.05; G.appendChild(el('circle', { class: 'w-pend' + (atGoal ? '' : ' is-mid'), cx: xs(proj.b.d), cy: ys(proj.b.v), r: 4.5 }));
  }
  /* etichette fuori dal ritaglio: obiettivo a destra, peso di adesso sul punto */
  var tag = function (x, y, txt, cls, anchor) {
    var w = txt.length * 6.3 + 14, xx = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    xx = Math.max(m.l + 2, Math.min(vb.w - m.r - w, xx));
    var g2 = el('g', { class: 'w-tag ' + cls }); g2.appendChild(el('rect', { x: xx, y: y - 10, width: w, height: 19, rx: 9.5 })); g2.appendChild(el('text', { x: xx + w / 2, y: y + 3.6, 'text-anchor': 'middle' }, txt)); svg.appendChild(g2); return { x: xx, w: w, y: y };
  };
  var now = tr && !tr.none ? { d: t, v: tr.v } : av.length ? { d: av[av.length - 1].d, v: av[av.length - 1].v } : null;
  if (now && inR(now.d)) {
    var nx = xs(now.d), ny = ys(now.v);
    svg.appendChild(el('circle', { class: 'w-now', cx: nx, cy: ny, r: 6, fill: hex }));
    var up = ny - m.t > 30, tg = tag(nx - 8, up ? ny - 18 : ny + 20, fmt(now.v, 1) + ' kg', 'w-tag-now', 'end');
  }
  if (gw && gw >= lo && gw <= hi) tag(vb.w - m.r - 2, ys(gw) + (ys(gw) > m.t + ph - 14 ? -13 : 13), 'obiettivo ' + fmt(gw, 1), 'w-tag-goal', 'end');
  else if (gw) svg.appendChild(el('text', { class: 'w-goal-off', x: vb.w - m.r - 2, y: gw < lo ? m.t + ph - 6 : m.t + 10, 'text-anchor': 'end' }, 'obiettivo ' + fmt(gw, 1) + (gw < lo ? ' ↓' : ' ↑')));
  /* eventi: tacche numerate sotto l'asse, senza linee verticali che coprono il peso */
  evs.forEach(function (ev) { var ex = xs(ev.d); if (ex < m.l || ex > vb.w - m.r) return; svg.appendChild(el('path', { class: 'w-ev', d: 'M' + ex.toFixed(1) + ' ' + (m.t + ph + 3) + ' l4 7 h-8 z' })); });
  var guide = el('line', { class: 'guide' }); svg.appendChild(guide);
  var hv = wv.map(function (p) { return { x: xs(p.d), y: ys(p.w), text: cap(fmtLong(p.d)) + ' · Pesata ' + fmt(p.w) + ' kg · Media di 7 giorni ' + fmt(avgMap[p.d], 1) + ' kg' }; });
  /* la previsione si legge giorno per giorno come le pesate */
  if (fcPath) fcPath.forEach(function (p, i) { if (!inR(p.d) || wv.some(function (q) { return q.d === p.d; })) return; var last = i === fcPath.length - 1 && showFc; hv.push({ x: xs(p.d), y: ys(p.v), text: cap(fmtLong(p.d)) + ' · Previsione: circa ' + fmt(p.v, 1) + ' kg · ' + (last ? 'arrivo previsto all’obiettivo' : 'con ' + fmt(f.plan.I, 0) + ' kcal al giorno') }); });
  hover(svg, vb, hv, guide, m.t, m.t + ph);
}
function planEvents(x0, x1) {
  var out = [], p = planDoc() || {};
  (p.events || []).forEach(function (e) { if (e.from >= x0 && e.from <= x1) out.push({ d: e.from, label: (e.label || e.kind).slice(0, 18) }); });
  (p.supplements || []).forEach(function (sp) { (sp.events || []).forEach(function (e) { if (e.date >= x0 && e.date <= x1) out.push({ d: e.date, label: (sp.name || 'integratore') + ': ' + e.type }); }); });
  return out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).slice(-6);
}
function renderPlanImpact() {
  var box = $('#impact-body'); if (!box) return;
  var E = state.E, p = E && E.planImpact;
  if (!p) { box.innerHTML = '<p class="muted">Crea un piano e registra le tue giornate per confrontarle con i rispettivi obiettivi.</p>'; return; }
  if (!p.complete) { box.innerHTML = '<p class="muted">' + esc(p.why || 'Registra e conferma completa almeno una giornata con un obiettivo attivo.') + '</p><p class="muted small">Le giornate mancanti o parziali non vengono contate come digiuni.</p>'; return; }
  var c = p.comparison, shift = c && c.shift, hasShift = shift != null;
  var gg = function (n) { n = Math.abs(n); return n + (n === 1 ? ' giorno' : ' giorni'); };
  var F = E.forecast, arrival = F && !F.none && !F.done && F.plan && F.plan.central ? F.plan.central : null;
  /* due date vere, una accanto all'altra: quella prevista e quella che avresti mangiando sempre le calorie del piano */
  var senza = hasShift && arrival ? addDays(arrival, -shift) : null, big = !hasShift ? 'Non ancora calcolabile' : !shift ? 'La stessa data' : gg(shift) + (shift > 0 ? ' dopo' : ' prima');
  var small = !hasShift ? 'Effetto sulla data di arrivo' : !shift ? 'Rispetto al piano, arrivi' : 'Mangiando ' + (shift > 0 ? 'più' : 'meno') + ' del piano, arrivi';
  var heroText = !hasShift ? esc(p.why || 'Mancano dati per rifare il percorso.') : !shift ? 'I giorni sopra e quelli sotto il piano si compensano.'
    : senza ? '<b>' + cap(ilD(arrival)) + '</b> invece ' + alD('del', senza) + ', la data che avresti mangiando sempre le calorie del piano.' : 'Rispetto a mangiare sempre le calorie del piano.';
  var tile = function (name, value, sub, tone) { return '<div class="impact-tile impact-' + (tone || 'blue') + '"><small>' + name + '</small><b>' + value + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; };
  var h = '<p class="impact-period">Dal ' + fmtDay(p.from) + ' ' + alD('al', p.to) + ' · ' + p.complete + ' giornate complete' + (p.includesToday ? ' · oggi incluso' : '') + '</p>'
    + '<div class="impact-hero impact-hero2 ' + (!hasShift || !shift ? 'pari' : shift < 0 ? 'bene' : 'tardi') + '"><small>' + small + '</small><b>' + big + '</b><span>' + heroText + (p.partial ? ' Alcune giornate non sono complete: è un calcolo parziale.' : '') + '</span></div>'
    + '<div class="impact-grid">'
    + tile('Giorni sopra il piano', p.above + ' su ' + p.complete, 'hai mangiato più calorie di quelle previste', 'over')
    + tile(p.net < 0 ? 'In meno del piano' : 'In più del piano', kc(Math.abs(p.net)), 'in tutto, contando anche i giorni ' + (p.net < 0 ? 'sopra' : 'sotto') + ': circa ' + fmt(Math.abs(p.energyKg), 1) + ' kg', p.net < 0 ? 'under' : 'over')
    + '</div>';
  if (hasShift) h += '<details class="impact-details impact-reconstruction"><summary>Come nasce questo numero</summary><div class="impact-reconstruction-body" data-ib-keep>'
    + '<p class="impact-how">Rifaccio il tuo percorso sulla carta due volte. Partono tutte e due da <b>' + fmt(p.initialWeight, 1) + ' kg ' + ilD(p.from) + '</b> e da oggi in poi seguono le stesse <b>' + kc(p.futureTarget) + ' al giorno</b>:</p>'
    + '<ol class="impact-sim"><li><span>Mangiando ogni giorno esattamente quanto previsto</span><b>' + fmt(p.goalWeight, 1) + ' kg ' + ilD(c.planned) + '</b></li><li><span>Mangiando quello che hai registrato nel diario</span><b>' + fmt(p.goalWeight, 1) + ' kg ' + ilD(c.recorded) + '</b></li></ol>'
    + '<p class="impact-how">' + (shift === 0 ? 'Le due date coincidono: le giornate sopra e quelle sotto si compensano.' : 'La differenza fra le due date, <b>' + gg(shift) + '</b>, è quanto hanno contato le giornate sopra o sotto l’obiettivo.') + ' Servono solo a questo confronto' + (arrival ? ': la data da guardare è il <b>' + fmtDay(arrival) + '</b>, in alto' : '') + '.</p>'
    + '<p class="impact-how">Nel conto ci sono ' + kc(p.excess) + ' sopra l’obiettivo e ' + kc(p.under) + ' sotto: ' + (Math.round(p.net) === 0 ? 'alla pari' : kc(Math.abs(p.net)) + (p.net < 0 ? ' in meno' : ' in più') + ' in tutto, circa ' + fmt(Math.abs(p.energyKg), 1) + ' kg di peso') + '. Passi, allenamenti e consumo sono uguali nei due casi.' + (p.partial ? ' ' + p.missing + ' giornate sono senza calorie complete: lì i due casi usano la stessa ipotesi.' : '') + '</p></div></details>';
  box.innerHTML = h;
}

/* One production forecast. Development comparisons remain in audit tools only. */
function trajectoryExplanationHTML(f) {
  var t=f.trajectory;if(!t)return '';
  var notes=[];
  if(!t.observations)notes.push('Stima iniziale dal peso del profilo: si affina con le tue pesate e le calorie registrate.');
  if(t.missing)notes.push(t.missing+' giornate senza calorie complete: il calcolo usa ipotesi con incertezza maggiore.');
  return notes.length?'<p class="caption">'+notes.join(' ')+'</p>':'';
}

function renderForecast() {
  renderPlanImpact();
  var E = state.E, s = S(), f = E && E.forecast, big = $('#fc-v');
  renderSe(f && !f.none && !f.done ? f : null); renderStoria(f && !f.none && !f.done ? f : null);
  var fcOrigin = f && f.w0 != null ? 'Peso di riferimento stimato: '+fmt(f.w0,1)+' kg '+alD('al',f.from)+(f.trajectory&&f.trajectory.observations?'. Aggiornato con calorie, attività e pesate.':'. Stima iniziale dal peso del profilo, ancora da verificare con le pesate.')+(f.trajectory&&f.trajectory.provisionalToday?' Oggi è parziale: per ora sono ipotizzate '+kc(f.trajectory.todayAssumed)+', almeno quanto già registrato.':f.trajectory&&f.trajectory.includesToday?' La giornata completa di oggi è già inclusa.':' La giornata di oggi è ancora aperta: lo scenario futuro usa il piano.')+(Math.abs(f.glyRest||0)>=0.05?' Comprende circa '+fmt(Math.abs(f.glyRest),1)+' kg di glicogeno e acqua che devono ancora '+(f.glyRest<0?'scendere':'salire')+' per il cambio di calorie.':'') : 'La previsione sarà disponibile con un piano attivo e un peso iniziale.';
  (function () { var o = $('#fc-origin'); if (!o) return; if (f && f.w0 != null) o.innerHTML = 'Parte da <b>' + fmt(f.w0, 1) + ' kg</b> al ' + esc(fmtDay(f.from)) + '.' + arrivalWhyHTML(f) + moreHTML('Da dove parte', '<p>' + esc(fcOrigin) + '</p>'); else o.textContent = fcOrigin; })();
  $('#fc-title').textContent = s.goalWeight > 0 ? 'Quando potresti arrivare a ' + fmt(s.goalWeight, 1) + ' kg' : 'Peso nelle prossime settimane';
  if (!f || f.none) { big.textContent = '—'; $('#fc-chips').innerHTML = ''; $('#fc-rows').innerHTML = '<p class="muted small">' + esc(f && f.none ? 'Previsione non disponibile: ' + f.none : 'Serve un piano attivo con pesate recenti.') + '</p>'; return; }
  var line = function (l, sub, v, win) { return '<div class="fc-line"><div><strong>' + l + '</strong><small>' + sub + '</small>' + (win ? '<small class="fc-win">' + win + '</small>' : '') + '</div><b>' + v + '</b></div>'; };
  var rng = function (a) { return !a ? '—' : arrText(a, true); };
  if (f.maint) { big.textContent = f.in28 ? fmt(f.in28.c, 1) + ' kg' : '—'; $('#fc-chips').innerHTML = '<span class="chip context-chip context-note">Scenario a 4 settimane con le calorie del piano</span>'; $('#fc-rows').innerHTML = '<p class="muted small">Mantenimento: con le calorie del piano la simulazione dà circa ' + (f.in28 ? fmt(f.in28.c, 1) + ' kg ' + ilD(f.in28.d) + (f.in28.lo != null ? ' (fascia probabile ' + fmt(f.in28.lo, 1) + '–' + fmt(f.in28.hi, 1) + ' kg' + (f.planUpdates ? ', con le revisioni settimanali delle calorie' : '') + ')' : '') : '—') + '.' + (f.glycogen ? ' Fino ' + alD('al', f.glycogen.to) + ' la bilancia può ' + (f.glycogen.dir > 0 ? 'salire' : 'scendere') + ' di circa ' + fmt(f.glycogen.lo, 1) + '–' + fmt(f.glycogen.hi, 1) + ' kg per glicogeno e acqua: non è grasso.' : '') + ' È una simulazione, non una misura.</p>'; return; }
  if (f.done) { big.textContent = 'Obiettivo raggiunto'; $('#fc-chips').innerHTML = ''; if ($('#fc-sub')) $('#fc-sub').textContent = 'Il tuo peso è arrivato a ' + fmt(s.goalWeight, 1) + ' kg.'; $('#fc-rows').innerHTML = dopoObiettivoHTML(); return; }
  big.textContent = rng(f.plan);
  if ($('#fc-sub')) $('#fc-sub').innerHTML = planSubHTML(f) + cicloNota();
  { var lr = $('#fc-lavoro'); if (!lr && $('#fc-sub')) { lr = document.createElement('div'); lr.id = 'fc-lavoro'; $('#fc-sub').after(lr); } if (lr) lr.innerHTML = lavoroRigaData(f); }
  $('#fc-chips').innerHTML = (f.plan && f.plan.far ? '<span class="chip context-chip context-neutral">Oltre 12 settimane: data indicativa</span>' : '');
  var rows = '<h3 class="fc-alt-h">E se invece…</h3><div class="fc-grid">'
    + line('Se continui a mangiare come ora', f.logged ? fmt(f.logged.I, 0) + ' kcal al giorno: la media delle giornate complete nelle ultime 2 settimane' : 'non disponibile', f.logged ? rng(f.logged) : '—', '')
    + (f.required ? (f.required.conflict
      ? line('Per arrivare entro ' + ilD(f.required.date), 'la data è troppo vicina', '—')
      : line('Per arrivare entro ' + ilD(f.required.date), 'calorie al giorno da oggi' + (f.required.beyondHorizon ? ', solo indicativo' : ''), kc(Math.round(f.required.kcal / 10) * 10))) : '')
    + '</div>'+trajectoryExplanationHTML(f)
    + (f.glycogen ? '<p class="caption">Fino ' + alD('al', f.glycogen.to) + ' la bilancia può ' + (f.glycogen.dir > 0 ? 'salire' : 'scendere') + ' di circa ' + fmt(f.glycogen.lo, 1) + '–' + fmt(f.glycogen.hi, 1) + ' kg per glicogeno e acqua (il centro di questa fascia è già nella previsione): non è grasso.</p>' : '');

  if (f.required && f.required.conflict) rows += '<p class="p2-warn" id="fc-conflict">Per arrivare entro ' + ilD(f.required.date) + ' ' + esc(f.required.why) + '.'
    + (function () {
      /* con calorie scelte da te: «spostare la data» a dopo l'arrivo del tuo piano, o «passare a un piano manuale», non avrebbero senso */
      var av = activeVersion(), manual = av && av.kcal && av.kcal.mode === 'manuale', arr = f.plan && f.plan.central;
      var alts = manual ? [] : f.required.alternatives.filter(function (a) { return !(a.tipo === 'data' && arr && arr <= a.date); });
      return (manual && arr ? ' Con le tue calorie arrivi ' + ilD(arr) + '.' : '') + (alts.length ? ' Meglio ' + alts.map(function (a) { return esc(altText(a, f.required.date)); }).join(', oppure ') + '.' : '');
    })() + '</p>';
  $('#fc-rows').innerHTML = rows;
}
function renderProjection() {
  var E = state.E, f = E && E.forecast, s = S(), box = $('#proj-cards');
  if (!f || f.none || f.done || !E.base || !E.base.ok) {
    $('#proj-text').textContent = f && f.none ? 'Prospetto non disponibile: ' + f.none + '.' : 'Serve un piano attivo con pesate recenti.';
    box.innerHTML = '<div class="projection-empty">' + esc(f && f.none ? 'Servono dati sufficienti per costruire il prospetto: ' + f.none + '.' : f && f.done ? 'Il traguardo è già raggiunto secondo le pesate disponibili.' : 'Aggiungi un piano e le tue pesate: qui compariranno le proiezioni delle prossime settimane.') + '</div>';
    $('#proj-context').innerHTML = ''; $('#proj-more').innerHTML = ''; $('#proj-note').textContent = ''; return;
  }
  var T = E.today.target ? E.today.target.v : null, Il = f.logged ? f.logged.I : null, B = E.base, dir = goalDir(), gw = s.goalWeight;
  var kd = f.sim.kSDrel || 0, marks = [14, 28, 56, 84];

  var dateText = function(d) { return d.split('-').reverse().join('/'); };
  var startText = dateText(f.from);
  $('#proj-context').innerHTML = '<div class="projection-scenarios"><span class="projection-plan"><i></i><span class="projection-scenario-copy"><span>Seguendo il piano dal '+startText+'</span><b>'+(T!=null?kc(T)+'/giorno':'non disponibile')+'</b></span></span><span class="projection-diary"><i></i><span class="projection-scenario-copy"><span>Mantenendo la media recente delle ultime due settimane</span><b>'+(Il!=null?kc(Il)+'/giorno':'non disponibile')+'</b></span></span></div>';
  /* P1 · le quattro date in una tabella: stessa informazione, un quarto dello spazio */
  function cell(I, k, sim) {
    if (I == null) return '<td class="pt-na">—</td>';
    var a = sim ? f.plan : f.logged, b = a && a.marks && a.marks[k] || GJM.weightBand(sim || f.sim, I, k), done = dir && gw > 0 && (b.c - gw) * dir >= 0;
    return done ? '<td><b class="pt-done">Traguardo</b><small>raggiunto</small></td>' : '<td><b>' + fmt(b.c, 1) + '</b><small>' + fmt(b.lo, 1) + '–' + fmt(b.hi, 1) + '</small></td>';
  }
  box.innerHTML = '<div class="proj-table-wrap"><table class="proj-table"><thead><tr><th scope="col">Tra</th><th scope="col" class="pt-plan"><i></i>Col piano</th><th scope="col" class="pt-diary"><i></i>Con la media</th></tr></thead><tbody>'
    + marks.map(function (k) { return '<tr><th scope="row">' + k / 7 + ' settimane<small><time datetime="' + addDays(f.from, k) + '">' + fmtShort(addDays(f.from, k)) + '</time></small></th>' + cell(T, k, f.simPlan) + cell(Il, k) + '</tr>'; }).join('')
    + '</tbody></table></div><p class="proj-legend">Peso in kg; sotto, dove cade 8 volte su 10.' + (Il == null ? ' Media recente: servono giornate complete sufficienti.' : '') + '</p>';
  $('#proj-text').textContent = 'Le date si spostano se cambia quello che mangi o come si muove il peso.';
  $('#proj-note').textContent = (f.planUpdates ? 'Il piano corregge le calorie ogni settimana con le tue pesate: la data resta più stabile. ' : 'Più la data è lontana, più può spostarsi. ') + (f.glycogen ? 'Fino ' + alD('al', f.glycogen.to) + ' la bilancia può ' + (f.glycogen.dir > 0 ? 'stare sopra' : 'stare sotto') + ' questi valori di circa ' + fmt(f.glycogen.lo, 1) + '–' + fmt(f.glycogen.hi, 1) + ' kg, per l\'acqua. ' : '') + 'Ogni pesata e ogni giornata registrata la rendono più precisa.';
  $('#proj-more').innerHTML = '<p>'+(f.startOrigin==='tendenza'?'Parto dalla linea delle tue pesate, la stessa che vedi in Oggi.':'Parto dal tuo peso senza gli sbalzi di acqua e cibo.')+' Ogni giorno confronto quello che mangi con quello che consumi: '+fmt(f.sim.rho||7700,0)+' kcal di differenza valgono un chilo'+((f.sim.rho||7700)<7700?', perché quando si sale una parte è muscolo':'')+'. Ogni chilo in più o in meno cambia il consumo di circa '+fmt(B.perKg,0)+' kcal, e il 10% di quello che mangi se ne va per digerire.</p>'
    +'<p>Per il margine rifaccio il percorso tante volte, cambiando di poco quanto consumi (±'+fmt(kd*100,1)+'%), il peso di partenza (±'+fmt(f.w0Se,1)+' kg) e quanto vale un chilo (da 5.000 a 9.400 kcal): 8 volte su 10 l\'arrivo cade fra le due date.</p>';

}

