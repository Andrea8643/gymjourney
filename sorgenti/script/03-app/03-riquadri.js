/* ---------- riquadri ---------- */
function lastNDays(n) { var out = [], t = todayStr(); for (var i = n - 1; i >= 0; i--) out.push(addDays(t, -i)); return out; }
function sparkSvg(vals, hex, kind) {
  var nums = vals.filter(function (v) { return v != null && v > 0; });
  if (!nums.length) return '<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="36" x2="200" y2="36" stroke="rgba(255,255,255,.08)" stroke-dasharray="3 5"/></svg>';
  var mn = Math.min.apply(null, nums), mx = Math.max.apply(null, nums);
  if (kind === 'bars') {
    var bw = 200 / vals.length;
    return '<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">' + vals.map(function (v, i) {
      var hh = v > 0 ? Math.max(4, v / mx * 36) : 3;
      return '<rect x="' + (i * bw + bw * .2).toFixed(1) + '" y="' + (40 - hh).toFixed(1) + '" width="' + (bw * .6).toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="2" fill="' + hex + '" opacity="' + (v > 0 ? .9 : .15) + '"/>';
    }).join('') + '</svg>';
  }
  var fl = Math.abs(mx) * 0.15 || 1; if (mx - mn < fl) { var mid = (mx + mn) / 2; mx = mid + fl / 2; mn = mid - fl / 2; }
  var pts = [];
  vals.forEach(function (v, i) { if (v != null && v > 0) pts.push([i / (vals.length - 1) * 200, 36 - (v - mn) / (mx - mn) * 30]); });
  var gid = 'sp' + hex.slice(1), d = smoothPath(pts), lp = pts[pts.length - 1];
  return '<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + hex + '" stop-opacity=".35"/><stop offset="1" stop-color="' + hex + '" stop-opacity="0"/></linearGradient></defs>'
    + (pts.length > 1 ? '<path d="' + d + ' L' + lp[0].toFixed(1) + ' 40 L' + pts[0][0].toFixed(1) + ' 40 Z" fill="url(#' + gid + ')"/><path d="' + d + '" fill="none" stroke="' + hex + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/>' : '<line x1="0" y1="' + lp[1].toFixed(1) + '" x2="200" y2="' + lp[1].toFixed(1) + '" stroke="' + hex + '" stroke-width="2" vector-effect="non-scaling-stroke"/>')
    + '</svg>';
}
var TILES = [
  { id: 'kcal', c: HEX.kcal, l: 'Calorie medie', u: 'kcal' },
  { id: 'steps', c: HEX.steps, l: 'Passi medi', u: '' },
  { id: 'sleep', c: HEX.sleep, l: 'Sonno medio', u: 'h' },
  { id: 'work', c: HEX.accent, l: 'Sedute', u: '' }
];
function renderTiles() {
  var box = $('#tiles');
  if (!box.dataset.init) {
    box.dataset.init = '1';
    box.innerHTML = TILES.map(function (T) {
      return '<div class="panel tile" style="--c:' + T.c + '"><div class="l"><i></i>' + T.l + '</div><div class="v"><span id="tv-' + T.id + '">—</span>' + (T.u ? '<small>' + T.u + '</small>' : '') + '</div><div class="s" id="ts-' + T.id + '"></div><div id="tg-' + T.id + '"></div></div>';
    }).join('');
  }
  var s = S(), d7 = lastNDays(7), d14 = lastNDays(14), dc7 = lastNDays(8).slice(0, 7), dc14 = lastNDays(15).slice(0, 14), get = function (d, k) { var v = state.days.get(d); return v && v[k] > 0 ? v[k] : null; };
  var k7 = dc7.map(function (d) { return get(d, 'kcal'); }).filter(Boolean), avgK = mean(k7);
  countTo($('#tv-kcal'), avgK != null ? Math.round(avgK) : null, 0);
  var tc = function (id, c) { $('#tv-' + id).parentNode.style.color = c || ''; };
  tc('kcal', avgK == null ? '' : kcalStatus(avgK) === 'ok' ? 'var(--good)' : kcalStatus(avgK) === 'over' ? 'var(--warn)' : 'var(--accent-2)');
  var bl7 = dc7.map(balOf).filter(Boolean), balK = bl7.length ? mean(bl7.map(function (b) { return b.v; })) : null;
  $('#ts-kcal').textContent = avgK == null ? 'Nessun dato negli ultimi 7 giorni' : balK != null ? 'Bilancio ' + sgn(balK, 0) + ' al giorno, su ' + bl7.length + (bl7.length === 1 ? ' giornata completa' : ' giornate complete') : 'Bilancio: nessuna giornata completa';
  $('#tg-kcal').innerHTML = sparkSvg(dc14.map(function (d) { return get(d, 'kcal'); }), HEX.kcal);
  var st7 = dc7.map(function (d) { return get(d, 'steps'); }).filter(Boolean), avgS = mean(st7);
  countTo($('#tv-steps'), avgS != null ? Math.round(avgS) : null, 0);
  tc('steps', avgS == null ? '' : avgS >= s.stepsMin ? 'var(--good)' : 'var(--warn)');
  $('#ts-steps').textContent = 'Obiettivo ' + fmt(s.stepsMin, 0) + ' al giorno';
  $('#tg-steps').innerHTML = sparkSvg(dc14.map(function (d) { return get(d, 'steps'); }), HEX.steps);
  var sl = d7.map(function (d) { return get(d, 'sleepH'); }).filter(Boolean), avgSl = mean(sl);
  countTo($('#tv-sleep'), avgSl, 2, fmtH);
  tc('sleep', avgSl == null ? '' : avgSl >= (s.sleepGoal || 8) * 0.95 ? 'var(--good)' : 'var(--warn)');
  $('#ts-sleep').textContent = avgSl != null ? 'Ultime ' + sl.length + (sl.length === 1 ? ' notte' : ' notti') : 'Inseriscilo dal pulsante sotto i cerchi, in Oggi';
  $('#tg-sleep').innerHTML = sparkSvg(d14.map(function (d) { return get(d, 'sleepH'); }), HEX.sleep);
  var t = todayStr(), wl = Array.from(state.workouts.values());
  var w7 = wl.filter(function (w) { return w.date >= addDays(t, -6) && w.date <= t; }).length;
  var w28 = wl.filter(function (w) { return w.date >= addDays(t, -27) && w.date <= t; }).length;
  countTo($('#tv-work'), w7, 0);
  var wT = weeklyTarget(); tc('work', w7 >= wT ? 'var(--good)' : w7 === wT - 1 ? 'var(--accent-2)' : 'var(--warn)');
  $('#ts-work').textContent = 'Nelle ultime 4 settimane: ' + w28;
  var wk = []; for (var i = 7; i >= 0; i--) { var ws0 = addDays(weekStart(t), -7 * i), we = addDays(ws0, 6); wk.push(wl.filter(function (w) { return w.date >= ws0 && w.date <= we; }).length); }
  $('#tg-work').innerHTML = sparkSvg(wk, HEX.accent, 'bars');
}

/* un riquadro che non riesce a disegnarsi non deve fermare gli altri: l'errore resta nella console */
function safeR(f) { try { f(); } catch (e) { console.error(e); } }
/* si ridisegna solo ciò che si vede. Una parte nascosta (un'altra scheda o un'altra vista di Progressi) resta com'è
   finché non si apre: show() e setDview() chiamano renderAll dopo averla resa visibile, e lì si ridisegna con i dati
   di quel momento. Così nessuna parte mostra numeri vecchi, e un cambio di scheda non rifà il lavoro di tutte le altre. */
function onScreen(id) { var el = typeof id === 'string' ? document.getElementById(id) : id; return !!el && !el.closest('main > section[hidden], .dsec[hidden]'); }
function renderDash() {
  [renderInsights, function () { if (onScreen('h-weight')) renderHero(); }, function () { if (onScreen('r-day')) renderRings(); }, function () { if (onScreen('tiles')) renderTiles(); },
    function () { if (onScreen('td-v')) renderTdee(); }, function () { if (onScreen('fc-v') || onScreen('impact-body')) renderForecast(); }, function () { if (onScreen('mis-body') && !$('#mis-body').firstChild) renderMisure(); },
    function () { if (onScreen('w-chart')) renderWeightChart(); }, function () { if (onScreen('k-chart')) renderKcalChart(); },
    function () { if (onScreen('summary')) renderSummary(); }, function () { if (onScreen('rep-text')) renderReport(); }].forEach(safeR);
}

/* ---------- allenamenti ---------- */
/* Tipi di seduta: sono i titoli delle sedute che arrivano da Hevy. Ogni titolo ha il suo colore,
   assegnato nell'ordine in cui il titolo compare la prima volta, così due tipi diversi non si confondono. */
var GPAL = ['#FF9F0A', '#0A84FF', '#30D158', '#BF5AF2', '#FF375F', '#64D2FF', '#FFD60A', '#AC8E68', '#5E5CE6', '#FF6482'];
var gCache = { n: -1, map: {} };
function normTitle(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Seduta'; }
function groupInfo(g) {
  if (gCache.n !== state.workouts.size) {
    var first = {};
    state.workouts.forEach(function (w) { var k = normTitle(w.title); if (!first[k] || w.date < first[k]) first[k] = w.date; });
    gCache = { n: state.workouts.size, map: {} };
    Object.keys(first).sort(function (a, b) { return first[a] < first[b] ? -1 : first[a] > first[b] ? 1 : a < b ? -1 : 1; })
      .forEach(function (k, i) { gCache.map[k] = i; });
  }
  var i = gCache.map[g], c;
  if (i == null) { var h = 0; for (var x = 0; x < g.length; x++) h = (h * 31 + g.charCodeAt(x)) % 360; c = 'hsl(' + h + ',70%,70%)'; }
  else c = i < GPAL.length ? GPAL[i] : 'hsl(' + ((i * 137) % 360) + ',70%,70%)';
  return { c: c, s: initials(g) };
}
var GROUP = new Proxy({}, { get: function (o, k) { return groupInfo(String(k)); } });
function wGroup(w) { return normTitle(w.title); }
function renderCalDetail() {
  var box = $('#cal-detail'), d = state.calSel; if (!box || !d) return;
  var v = state.days.get(d) || {};
  box.innerHTML = '<div class="cd-head"><h3>' + esc(dayTitle(d)) + '</h3><button type="button" class="linkbtn small" data-day="' + d + '">Apri nel diario</button></div>'
    + '<div class="daystats">' + dayStatsHTML(d) + '</div>'
    + (v.note ? '<div class="daynote">' + esc(v.note) + '</div>' : '')
    + (v.kcal > 0 ? '<div class="bars">' + barsFor(d, false) + '</div>' : '')
    + '<h3 class="cd-sub">Allenamento</h3>' + dayWorkHTML(d);
  if (state.calPop) { state.calPop = false; box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
}
function initials(t) {
  var w = String(t || '').split(/\s+/).filter(function (x) { return x && !/^(e|di|con|su|a|al)$/i.test(x); });
  if (!w.length) return '·';
  return (w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase();
}
var openSess = new Set();
/* C · record personali di una seduta: esercizi in cui il miglior set supera tutte le sedute precedenti */
function sessPRs(w) {
  var n = 0; (w.exercises || []).forEach(function (ex) {
    var best = Math.max.apply(null, setsOf(ex, w.date).map(setScore).concat([0])); if (!(best > 0)) return;
    var prev = 0, seen = false; state.workouts.forEach(function (o) { if (o.date >= w.date) return; (o.exercises || []).forEach(function (e) { if (e.name !== ex.name) return; seen = true; setsOf(e, o.date).forEach(function (st) { prev = Math.max(prev, setScore(st)); }); }); });
    if (seen && best > prev) n++;
  }); return n;
}
function renderWorkouts() {
  var listEl = $('#w-list');
  if (!listEl.dataset.bound) {
    listEl.dataset.bound = '1';
    listEl.addEventListener('toggle', function (e) {
      var d = e.target; if (!d.classList || !d.classList.contains('sess')) return;
      if (d.open) openSess.add(d.dataset.id); else openSess.delete(d.dataset.id);
    }, true);
  }
  var list = Array.from(state.workouts.entries()).map(function (e) { return Object.assign({ id: e[0] }, e[1]); }).sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) || String(b.start || '').localeCompare(String(a.start || '')) || (a.id < b.id ? 1 : -1); });
  $('#w-count').textContent = list.length ? list.length + (list.length === 1 ? ' seduta registrata' : ' sedute registrate') : '';
  if (!list.length) {
    listEl.innerHTML = '<div class="empty">Ancora nessuna seduta. Arrivano da sole dal tuo file Hevy appena la pagina lo legge.</div>';
  } else {
    listEl.innerHTML = list.slice(0, state.wShown).map(function (w) {
      var vol = 0, c = GROUP[wGroup(w)].c;
      (w.exercises || []).forEach(function (ex) { setsOf(ex, w.date).forEach(function (s) { vol += (s.kg || 0) * (s.reps || 0); }); });
      var meta = [w.durMin ? fmtDur(w.durMin) : '', (w.exercises || []).length + ((w.exercises || []).length === 1 ? ' esercizio' : ' esercizi'), vol > 0 ? fmt(vol, 0) + ' kg sollevati' : ''].filter(Boolean);
      var nSets = 0; (w.exercises || []).forEach(function (ex) { nSets += setsOf(ex, w.date).length; });
      var pd0 = parseD(w.date), pr = sessPRs(w), ex0 = (w.exercises || [])[0], ss0 = ex0 ? setsOf(ex0, w.date) : [], top0 = ss0.reduce(function (a, st) { return setScore(st) > setScore(a) ? st : a; }, ss0[0] || {});
      var exLine = ex0 ? esc(ex0.name) + ' ' + ss0.length + '×' + (top0.reps || '') + (top0.kg > 0 ? ' · ' + fmt(top0.kg, top0.kg % 1 ? 1 : 0) + ' kg' : '') + ((w.exercises || []).length > 1 ? ' · +' + ((w.exercises || []).length - 1) + ((w.exercises || []).length === 2 ? ' esercizio' : ' esercizi') : '') : 'Nessun esercizio';
      return '<details class="sess sx" data-id="' + esc(w.id) + '" style="--c:' + c + '"' + (openSess.has(w.id) ? ' open' : '') + '><summary><span class="ico">' + esc(initials(w.title)) + '</span><span class="sx-t"><span class="tt">' + esc(w.title) + (pr ? '<em class="sx-pr"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="15" r="5"/><path d="M8 3h8l-2 7h-4z"/></svg>' + pr + (pr === 1 ? ' record' : ' record') + '</em>' : '') + '</span><span class="dt">' + cap(DOW[(pd0.getDay() + 6) % 7]) + ' ' + pd0.getDate() + ' ' + MESI[pd0.getMonth()] + (pd0.getFullYear() !== new Date().getFullYear() ? ' ' + pd0.getFullYear() : '') + (w.start ? ' · ' + esc(w.start) : '') + '</span></span><span class="sx-chev" aria-hidden="true">›</span>'
        + '<span class="sx-stats"><span><small>Durata</small><b>' + (w.durMin ? fmtDur(w.durMin) : '—') + '</b></span><span><small>Volume</small><b>' + (vol > 0 ? fmt(vol, 0) + ' kg' : '—') + '</b></span><span><small>Serie</small><b>' + nSets + '</b></span></span><span class="sx-ex">' + exLine + '</span></summary>'
        + '<div class="body">' + (w.exercises || []).map(function (ex) {
          return '<div class="ex"><b>' + esc(ex.name) + '</b><div class="sets">' + (ex.sets || []).map(function (s) { return '<span>' + esc(fmtSet(s)) + '</span>'; }).join('') + '</div></div>';
        }).join('')
        + '<div class="sess-share"><button type="button" class="btn ghost sm" data-share-sess="' + esc(w.id) + '">Condividi la seduta</button></div>'
        + (w.source !== 'doc' ? '<div><button class="btn danger sm" data-delwork="' + esc(w.id) + '">' + (state.delArm === w.id ? 'Conferma eliminazione' : 'Elimina seduta') + '</button></div>' : '')
        + '</div></details>';
    }).join('');
  }
  $('#w-more').hidden = list.length <= state.wShown;

  var t = todayStr(), byDate = {}, counts = {}, inWin = [];
  if (!state.calMode) { try { state.calMode = localStorage.getItem('ml-calmode') || '30'; } catch (er) { state.calMode = '30'; } }
  var curM = t.slice(0, 7);
  if (!state.calMonth || state.calMonth > curM) state.calMonth = curM;
  var isMonth = state.calMode === 'mese', from, to, monthEnd;
  if (isMonth) {
    from = state.calMonth + '-01';
    var pm = parseD(from); monthEnd = addDays(ymd(new Date(pm.getFullYear(), pm.getMonth() + 1, 1)), -1);
    to = monthEnd < t ? monthEnd : t;
  } else { from = addDays(t, -29); to = t; monthEnd = t; }
  var mName = function (ym) { var p = parseD(ym + '-01'); return MESI_L[p.getMonth()] + ' ' + p.getFullYear(); };
  var shiftM = function (ym, k) { var p = parseD(ym + '-01'); var q = new Date(p.getFullYear(), p.getMonth() + k, 1); return q.getFullYear() + '-' + pad(q.getMonth() + 1); };
  var firstM = (list.length ? list.map(function (w) { return w.date; }).sort()[0] : t).slice(0, 7);
  $$('[data-calmode]').forEach(function (b) {
    b.setAttribute('aria-pressed', b.dataset.calmode === state.calMode ? 'true' : 'false');
    if (!b.dataset.bound) { b.dataset.bound = '1'; b.addEventListener('click', function () { state.calMode = b.dataset.calmode; state.calMonth = todayStr().slice(0, 7); state.calSel = null; try { localStorage.setItem('ml-calmode', state.calMode); } catch (er) {} renderWorkouts(); }); }
  });
  var nav = $('#cal-nav');
  if (isMonth) {
    nav.innerHTML = '<button type="button" data-calm="-1" aria-label="Mese precedente"' + (state.calMonth <= firstM ? ' disabled' : '') + '>‹</button><b>' + mName(state.calMonth) + '</b><button type="button" data-calm="1" aria-label="Mese successivo"' + (state.calMonth >= curM ? ' disabled' : '') + '>›</button>';
    if (!nav.dataset.bound) { nav.dataset.bound = '1'; nav.addEventListener('click', function (e) { var b = e.target.closest('[data-calm]'); if (!b || b.disabled) return; state.calMonth = shiftM(state.calMonth, +b.dataset.calm); state.calSel = null; renderWorkouts(); }); }
  } else nav.innerHTML = '';
  var heatEl = $('#heat');
  if (!heatEl.dataset.bound) {
    heatEl.dataset.bound = '1';
    heatEl.addEventListener('click', function (e) {
      var c = e.target.closest('[data-cal]'); if (!c) return;
      state.calSel = c.dataset.cal; state.calAuto = false; state.calPop = true; renderWorkouts();
      if (window.innerWidth < 860) { try { $('#cal-detail').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (er) {} }
    });
  }
  if (!state.calSel || state.calAuto !== false || state.calSel < from || state.calSel > to) { state.calAuto = true;
    var lw = list.filter(function (w) { return w.date >= from && w.date <= to; }).map(function (w) { return w.date; }).sort();
    state.calSel = lw.length ? lw[lw.length - 1] : to;
  }
  list.forEach(function (w) { (byDate[w.date] = byDate[w.date] || []).push(w); if (w.date >= from && w.date <= to) inWin.push(w); });
  var cells = DOW.map(function (x) { return '<div class="dow">' + x + '</div>'; }).join('');
  for (var d = weekStart(from), gEnd = addDays(weekStart(monthEnd), 6); d <= gEnd; d = addDays(d, 1)) {
    if (d > to && d <= monthEnd) { var pf = parseD(d); cells += '<div class="c fut" aria-hidden="true"><span class="n"><span class="cal-number">' + pf.getDate() + '</span><span class="cal-month">' + MESI[pf.getMonth()] + '</span></span></div>'; continue; }
    if (d < from || d > to) { cells += '<div class="c out" aria-hidden="true"></div>'; continue; }
    var dw = (byDate[d] || []).slice().sort(function (x, y) { return (x.start || '') < (y.start || '') ? -1 : 1; });
    var pd = parseD(d), num = pd.getDate(), ml = ' ' + MESI[pd.getMonth()], nome = num + ' ' + MESI_L[pd.getMonth()] + ' ' + pd.getFullYear() + ', ' + DOWL[(pd.getDay() + 6) % 7], sel = d === state.calSel ? ' sel' : '';
    if (dw.length) {
      var G = GROUP[wGroup(dw[0])];
      dw.forEach(function (w) { var gg = wGroup(w); counts[gg] = (counts[gg] || 0) + 1; });
      cells += '<button type="button" class="c on' + (d === t ? ' today' : '') + sel + '" data-cal="' + d + '" style="--c:' + G.c + '" aria-label="' + esc(nome + ': ' + dw.map(function (x) { return x.title; }).join(' e ')) + '"><span class="n"><span class="cal-number">' + num + '</span> <span class="cal-month">' + ml.trim() + '</span></span><span class="t" data-t="' + esc(dw.map(function (x) { return GROUP[wGroup(x)].s; }).join('+')) + '"></span></button>';
    } else {
      cells += '<button type="button" class="c' + (d === t ? ' today' : '') + sel + '" data-cal="' + d + '" aria-label="' + nome + ': riposo"><span class="n"><span class="cal-number">' + num + '</span> <span class="cal-month">' + ml.trim() + '</span></span></button>';
    }
  }
  $('#heat').innerHTML = cells;
  var nDays = diffDays(from, to) + 1;
  $('#heat-hint').textContent = (isMonth
    ? (to === t ? 'Solo le sedute di ' + mName(state.calMonth) + ', dal 1° a oggi (' + nDays + (nDays === 1 ? ' giorno' : ' giorni') + '). Con le frecce vedi i mesi precedenti.' : 'Le sedute di tutto ' + mName(state.calMonth) + '.')
    : 'Gli ultimi 30 giorni fino a oggi, ' + alD('dal', from) + ' ' + alD('al', t) + ', anche a cavallo di due mesi.') + ' Tocca un giorno per i dettagli.';
  renderCalDetail();
  $('#heat-legend').innerHTML = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).map(function (g) {
    return '<span><i style="background:' + GROUP[g].c + ';border-radius:50%"></i>' + esc(g) + ' (' + esc(GROUP[g].s) + '): <b style="color:var(--ink)">' + counts[g] + '</b></span>';
  }).join('') || '<span>Nessuna seduta ' + (isMonth ? 'a ' + MESI_L[parseD(from).getMonth()] : 'negli ultimi 30 giorni') + '.</span>';
  var durs = inWin.map(function (w) { return w.durMin; }).filter(function (x) { return x > 0; }), avgD = mean(durs), firstW = lastWorkoutDate() ? Array.from(state.workouts.values()).map(function (w) { return w.date; }).sort()[0] : from, nAct = Math.max(1, diffDays(firstW > from ? firstW : from, to) + 1);
  $('#heat-stats').innerHTML = '<div class="ms"><div class="l">Sedute</div><div class="v">' + inWin.length + '</div></div>'
    + '<div class="ms"><div class="l">Media a settimana</div><div class="v">' + fmt(inWin.length / nAct * 7, 1) + '</div></div>'
    + '<div class="ms"><div class="l">Durata media</div><div class="v">' + (avgD ? fmtDur(Math.round(avgD)) : '—') + '</div></div>';

  var counts = {};
  list.forEach(function (w) { (w.exercises || []).forEach(function (ex) { if (setsOf(ex, w.date).length) counts[ex.name] = (counts[ex.name] || 0) + 1; }); });
  var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b, 'it'); });
  var sel = $('#x-select');
  sel.innerHTML = names.length ? names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('') : '<option value="">Nessun esercizio</option>';
  if (!state.exSel || names.indexOf(state.exSel) < 0) state.exSel = names[0] || '';
  sel.value = state.exSel;
  renderProgress(list);
}

/* ---------- ricette ---------- */
function fmtDay(d) { var p = parseD(d); return p.getDate() + ' ' + MESI_L[p.getMonth()] + (p.getFullYear() !== new Date().getFullYear() ? ' ' + p.getFullYear() : ''); }
/* ===================== motore 2: collegamento fra l'app e il motore di calcolo =====================
   Tutti i numeri energetici (consumo, obiettivi, macro, tendenza, previsioni, avvisi) vengono da un solo punto:
   window.GJM (sorgenti/motore.js, provato con Node in prove/giro2/motore.mjs). Qui non ci sono formule:
   solo la lettura dei dati dell'app, la migrazione delle vecchie impostazioni e la consegna dei risultati all'interfaccia.
   Documenti usati:
   - settings/piano: profilo, versioni datate del piano, lavoro, eventi, integratori, copertura di Hevy, significato dei passi;
   - settings/migrazioni: registro delle migrazioni, con la copia del vecchio settings/main (che resta intatto);
   - previsioni/{data}: la fotografia di ciò che il motore diceva quel giorno, salvata una volta sola. */
var GJM = window.GJM, KCAL_KG = GJM.K.RHO;
var model = { tdee: null };
state.piano = null; state.migr = null; state.mainRaw = null; state.E = null; state.prev = new Map(); state.sv = null;
var loaded2 = { main: false, piano: false, migr: false, days: false, workouts: false, prev: false };
var TOL_VIEW = 50; /* tolleranza dei colori del calendario attorno all'obiettivo: scelta di visualizzazione, non una soglia fisiologica */

function planDoc() { return state.piano; }
function planVersions() { return state.piano && Array.isArray(state.piano.versions) ? state.piano.versions : []; }
function activeVersion(d) { return GJM.versionAt(planVersions(), d || todayStr()); }
function profileDoc() { return (state.piano && state.piano.profile) || {}; }
function nowISO() { return new Date().toISOString(); }
function newId(pre) { return pre + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

/* ---------- dati dell'app → ingresso del motore ---------- */
function engineD() {
  var p = state.piano || {}, days = {}, wl = [];
  state.days.forEach(function (v, d) { days[d] = v; });
  state.workouts.forEach(function (w, id) { wl.push(w.id ? w : Object.assign({ id: id }, w)); });
  return {
    profile: p.profile || {}, profileHistory: p.profileHistory || [], plan: { schema: 2, versions: p.versions || [] }, days: days, workouts: wl,
    events: p.events || [], jobs: p.jobs || [], supplements: p.supplements || [], hevy: p.hevy || {}, stepsRanges: p.stepsRanges || []
  };
}
/* ---------- calcolo ---------- */
function computeModel() {
  var t = todayStr();
  try { maybeMigrate(); } catch (e) { console.error(e); }
  /* il calcolo dipende solo dai dati e dalla data di oggi: se non sono cambiati, il risultato è lo stesso e lo riuso
     (così le viste che si appoggiano a state.E tengono anche le loro ricostruzioni, invece di rifarle a ogni tocco) */
  var D = planVersions().length ? engineD() : null, sig = D ? t + '|' + JSON.stringify(D) : 'nessun piano';
  if (sig !== state.Esig) {
    state.E = null; state.Eerr = null; state.Esig = sig;
    if (D) { try { state.E = GJM.engine(D, t); } catch (e) { state.Eerr = e; state.Esig = null; console.error(e); } }
  }
  var E = state.E;
  model = { E: E, tdee: E && E.base && E.base.ok ? E.base.R : null };
  state.sv = Object.assign({}, state.settings, planView(E));
  weightsSeries();
  engineWrites();
}
/* scritture che nascono dal calcolo (fotografia del giorno, revisione automatica): partono solo a dati fermi.
   I documenti non arrivano tutti insieme (un documento subito, le raccolte 40 ms dopo; durante un ripristino a gruppi di 8):
   un calcolo fatto a metà userebbe il piano nuovo con il diario vecchio. Ogni nuovo calcolo sposta l'attesa. */
function engineWrites() {
  clearTimeout(state.ewT);
  state.ewT = setTimeout(function () {
    var E = state.E;
    if (!db || !E) return;
    if (window.GJ_PREVIEW) return; /* pagina di prova: non salva fotografie né revisioni */
    if (!loaded2.main || !loaded2.piano || !loaded2.migr || !loaded2.days || !loaded2.workouts || !loaded2.prev) return;
    if (window.GJ_sync && GJ_sync.serverOk && !GJ_sync.serverOk()) return;
    if (window.GJ_backup && GJ_backup.restoring && GJ_backup.restoring()) return;
    try { saveSnapshot(E); } catch (e) { console.error(e); }
    try { autoRevision(E); } catch (e) { console.error(e); }
  }, 600);
}
/* vista delle impostazioni per il codice dell'interfaccia: i campi del vecchio settings/main che riguardano il piano
   vengono dal piano attivo. settings/main resta com'era e qui non viene mai scritto. */
function planView(E) {
  var v = activeVersion(), o = {}, pr = profileDoc();
  ['sex', 'age', 'heightCm'].forEach(function (k) { if (pr[k] != null && pr[k] !== '') o[k] = pr[k]; });
  if (pr.name) o.name = pr.name;
  if (!v) return o;
  var g = v.goal || {}, z = E && E.plan ? E.plan.active : v.resolved, T = E && E.today && E.today.target ? E.today.target.v : z ? z.kcal : null;
  o.phase = g.phase || 'mantenimento';
  o.startDate = g.startDate || firstVersion().from;
  o.endDate = g.endDate || null;
  o.startWeight = g.startWeight > 0 ? g.startWeight : pr.weight > 0 ? pr.weight : null;
  o.goalWeight = g.goalWeight > 0 ? g.goalWeight : null;
  o.kcalMin = o.kcalMax = T;
  o.protein = z ? z.p : null; o.carbs = z ? z.c : null; o.fat = z ? z.f : null;
  var hb = v.habits || {};
  o.stepsMin = v.steps && v.steps.min > 0 ? v.steps.min : hb.steps > 0 ? hb.steps : null;
  o.stepsMax = v.steps && v.steps.max > 0 ? v.steps.max : null;
  o.sleepGoal = v.sleepGoal > 0 ? v.sleepGoal : state.settings.sleepGoal || 8;
  o.tdee = E && E.base && E.base.ok ? Math.round(E.base.R) : null;
  o.tdeeAuto = !(v.tdee && v.tdee.mode === 'manuale_fisso');
  o.trainPerWeek = hb.trainPerWeek;
  return o;
}
function firstVersion() { var l = planVersions().filter(function (v) { return v.status === 'attiva'; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; }); return l[0] || {}; }
/* obiettivi di un giorno: quelli del piano attivo quel giorno (i giorni passati restano col piano di allora) */
function dayTarget(d) {
  var E = state.E, x = E && E.dayOf ? E.dayOf(d) : null, v = activeVersion(d), cur = activeVersion();
  var z = v ? (v === cur && E && E.plan ? E.plan.active : v.resolved) : null;
  var kcal = x && x.target != null ? x.target : z ? z.kcal : null, macros = v && GJM.dailyMacroTarget(v, z, kcal) || {};
  return { kcal: kcal, p: macros.p == null ? null : macros.p, c: macros.c == null ? null : macros.c, f: macros.f == null ? null : macros.f, range: v && v.kcal && v.kcal.mode === 'manuale' && v.kcal.manual ? v.kcal.manual.range : null, v: v };
}
function dayS(d) { var T = dayTarget(d || todayStr()); return Object.assign({}, S(), { kcalMin: T.range ? T.range[0] : T.kcal, kcalMax: T.range ? T.range[1] : T.kcal, protein: T.p, carbs: T.c, fat: T.f }); }
function kRange(d) {
  var T = dayTarget(d || todayStr()), k = T.kcal;
  if (!(k > 0)) return { lo: null, hi: null, fixed: true, label: '—', none: true };
  if (T.range && T.range[0] > 0 && T.range[1] > T.range[0]) return { lo: T.range[0], hi: T.range[1], fixed: false, label: fmt(T.range[0], 0) + '–' + fmt(T.range[1], 0), T: k };
  return { lo: k - TOL_VIEW, hi: k + TOL_VIEW, fixed: true, label: fmt(k, 0), T: k, tol: TOL_VIEW };
}
function kcalStatus(k, d) {
  var r = kRange(d);
  if (!(k > 0) || r.none) return 'none';
  if (k < r.lo) return 'under';
  if (k > r.hi) return 'over';
  return 'ok';
}
/* consumo stimato di un giorno (ricostruito per i giorni passati, previsto per oggi e per i futuri); null se non stimabile */
function tdeeForDate(d) { var x = state.E && state.E.dayOf ? state.E.dayOf(d) : null; return x && x.C != null ? x.C : null; }
function dayInfoOf(d) { return state.E && state.E.dayOf ? state.E.dayOf(d) : null; }
/* bilancio stimato di un giorno: solo con la giornata dichiarata completa e un consumo stimabile */
function balOf(d) { var x = dayInfoOf(d); if (!x || !x.usable || x.C == null || x.intake == null) return null; return { v: x.intake - x.C, C: x.C, intake: x.intake }; }
function TD() { var E = state.E; return E && E.base && E.base.ok ? E.base.R : (tdeeForDate(todayStr()) || 0); }
function lastDataDate() {
  var t = todayStr(), l = dayList().filter(function (d) { var v = state.days.get(d); return d <= t && (v.kcal > 0 || v.weight > 0); });
  return l.length ? l[l.length - 1] : null;
}
function isOutlier() { weightsSeries(); var o = {}; (state.wOutliers || []).forEach(function (x) { o[x.d] = 1; }); return o; }
function goalDir() { var v = activeVersion(), ph = v && v.goal ? v.goal.phase : S().phase; return ph === 'cut' ? -1 : ph === 'surplus' ? 1 : 0; }

