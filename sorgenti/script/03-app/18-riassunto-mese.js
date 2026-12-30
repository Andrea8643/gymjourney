/* ===== P3 · Il tuo mese: un riassunto a schede da scorrere ===== */
function monthStats(ym) {
  var t = todayStr(), first = ym + '-01', p = parseD(first), last = addDays(ymd(new Date(p.getFullYear(), p.getMonth() + 1, 1)), -1), end = last < t ? last : t;
  var days = [], d = first; while (d <= end) { days.push(d); d = addDays(d, 1); }
  var rows = days.map(function (x) { return [x, state.days.get(x) || {}]; });
  var comp = rows.filter(function (r) { return GJM.intakeOf(r[1], r[0] === t).usable; });
  var mean0 = function (a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; };
  var w0 = null, w1 = null; try { w0 = weightNow(first); w1 = weightNow(end); } catch (e) {}
  var ws = Array.from(state.workouts.entries()).map(function (e) { return Object.assign({ id: e[0] }, e[1]); }).filter(function (w) { return w.date >= first && w.date <= end; });
  var vol = 0, mus = {}, fav = {}, rec = 0;
  ws.forEach(function (w) { fav[w.title] = (fav[w.title] || 0) + 1; rec += GJShare.prs(w); (w.exercises || []).forEach(function (ex) { var ss = setsOf(ex, w.date), mm = exMuscles(ex.name); ss.forEach(function (s) { vol += (s.kg || 0) * (s.reps || 0); }); if (mm) Object.keys(mm).forEach(function (k) { mus[k] = (mus[k] || 0) + ss.length * mm[k]; }); }); });
  var top = Object.keys(mus).sort(function (a, b) { return mus[b] - mus[a]; })[0], favT = Object.keys(fav).sort(function (a, b) { return fav[b] - fav[a]; })[0];
  var steps = rows.filter(function (r) { return r[1].steps > 0 && r[0] < t; }), best = steps.reduce(function (a, r) { return !a || r[1].steps > a[1].steps ? r : a; }, null);
  return { ym: ym, label: cap(MESI_L[p.getMonth()]) + ' ' + p.getFullYear(), partial: end < last, first: first, end: end, days: days.length, complete: comp.length,
    kcal: mean0(comp.map(function (r) { return GJM.intakeOf(r[1], r[0] === t).kcal; })), prot: mean0(comp.map(function (r) { return +r[1].protein; }).filter(function (v) { return v > 0; })),
    w0: w0 && w0.w, w1: w1 && w1.w, dw: w0 && w1 ? w1.w - w0.w : null, sessions: ws.length, vol: vol, records: rec, muscle: top ? MUSC[top] : null, fav: favT || null,
    steps: mean0(steps.map(function (r) { return r[1].steps; })), bestSteps: best ? { d: best[0], v: best[1].steps } : null, sleep: mean0(rows.map(function (r) { return r[1].sleepH; }).filter(function (v) { return v > 0; })) };
}
function monthToShow() { var t = todayStr(), day = +t.slice(8); if (day <= 6) { var p = parseD(t.slice(0, 7) + '-01'); var q = new Date(p.getFullYear(), p.getMonth() - 1, 1); return q.getFullYear() + '-' + pad(q.getMonth() + 1); } return t.slice(0, 7); }
function renderMonthBanner() {
  var ym = monthToShow(), p = parseD(ym + '-01'), name = cap(MESI_L[p.getMonth()]), cur = ym === todayStr().slice(0, 7);
  var html = '<button type="button" class="month-banner" data-month-open="' + ym + '"><span class="mb-seg" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="mb-t"><b>Il tuo mese: ' + name + '</b><small>' + (cur ? 'Fin qui, in sei schede da scorrere' : 'Il riassunto del mese appena chiuso') + '</small></span><span class="mb-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z"/></svg></span></button>';
  var box = $('#month-banner-cu'); if (box && box.innerHTML !== html) box.innerHTML = html;
  /* in Oggi solo nei primi giorni del mese nuovo, quando il riassunto è completo */
  var hero = $('#hero-today'), o = $('#month-banner-oggi'), show = !cur && hero;
  if (show && !o) { o = document.createElement('div'); o.id = 'month-banner-oggi'; hero.parentNode.insertBefore(o, hero.nextSibling); }
  if (o) { o.hidden = !show; if (show && o.innerHTML !== html) o.innerHTML = html; }
}
var MonthStory = (function () {
  var box = null, i = 0, m = null, slides = [];
  function slide(kicker, big, unit, sub, color, extra) { return '<section class="ms-slide" style="--c:' + color + '"><span class="ms-k">' + kicker + '</span><b class="ms-big">' + big + (unit ? '<em>' + unit + '</em>' : '') + '</b>' + (sub ? '<p>' + sub + '</p>' : '') + (extra || '') + '</section>'; }
  function build() {
    var s = [];
    s.push('<section class="ms-slide ms-cover" style="--c:#FA114F"><span class="ms-k">IL TUO MESE</span><b class="ms-title">' + esc(m.label) + '</b><p>' + (m.partial ? 'Fin qui, dal 1 al ' + (+m.end.slice(8)) + '.' : 'Tutto il mese, giorno per giorno.') + ' Tocca a destra per andare avanti.</p></section>');
    s.push(slide('PESO', m.dw != null ? (m.dw > 0 ? '+' : m.dw < 0 ? '−' : '') + fmt(Math.abs(m.dw), 1) : '—', m.dw != null ? ' kg' : '', m.w0 != null && m.w1 != null ? 'Tendenza da ' + fmt(m.w0, 1) + ' a ' + fmt(m.w1, 1) + ' kg.' : 'Servono pesate all’inizio e alla fine del mese.', '#0A84FF'));
    s.push(slide('DIARIO', m.complete, ' / ' + m.days, 'giornate complete' + (m.kcal != null ? ', in media ' + fmt(m.kcal, 0) + ' kcal' + (m.prot != null ? ' e ' + fmt(m.prot, 0) + ' g di proteine' : '') : '') + '.', '#FA114F', '<div class="ms-bar"><i style="width:' + Math.round(m.complete / Math.max(1, m.days) * 100) + '%"></i></div>'));
    s.push(slide('PALESTRA', m.sessions, m.sessions === 1 ? ' seduta' : ' sedute', (m.vol > 0 ? fmt(m.vol, 0) + ' kg sollevati' : 'Nessun volume registrato') + (m.records ? ' e ' + m.records + (m.records === 1 ? ' record personale' : ' record personali') : '') + '.' + (m.muscle ? ' Il muscolo più allenato: ' + esc(m.muscle) + '.' : ''), '#BF5AF2'));
    s.push(slide('MOVIMENTO', m.steps != null ? fmt(m.steps, 0) : '—', ' passi', (m.bestSteps ? 'Il giorno record: ' + fmtDay(m.bestSteps.d) + ' con ' + fmt(m.bestSteps.v, 0) + ' passi.' : 'Media dei giorni con i passi registrati.'), '#00E0FF'));
    s.push('<section class="ms-slide ms-end" style="--c:#FFD60A"><span class="ms-k">' + esc(m.label.toUpperCase()) + '</span><b class="ms-title">Bel lavoro.</b><p>Salva il riassunto come immagine e mandalo a chi vuoi.</p><button type="button" class="ms-share">Crea l’immagine</button></section>');
    return s;
  }
  function go(n) { i = Math.max(0, Math.min(slides.length - 1, n)); box.querySelectorAll('.ms-slide').forEach(function (el, k) { el.hidden = k !== i; }); box.querySelectorAll('.ms-prog i').forEach(function (el, k) { el.className = k < i ? 'done' : k === i ? 'on' : ''; }); }
  function close() { if (box) { box.remove(); box = null; document.documentElement.classList.remove('ms-open'); } }
  function open(ym) {
    m = monthStats(ym); slides = build(); close();
    box = document.createElement('div'); box.className = 'ms-story'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Il tuo mese: ' + m.label);
    box.innerHTML = '<div class="ms-prog">' + slides.map(function () { return '<i></i>'; }).join('') + '</div><button type="button" class="ms-x" aria-label="Chiudi">×</button>' + slides.join('') + '<button type="button" class="ms-nav ms-prev" aria-label="Scheda precedente"></button><button type="button" class="ms-nav ms-next" aria-label="Scheda successiva"></button>';
    box.tabIndex = -1; document.body.appendChild(box); document.documentElement.classList.add('ms-open'); go(0); box.focus({ preventScroll: true });
    box.addEventListener('click', function (e) {
      if (e.target.closest('.ms-x')) { close(); return; }
      if (e.target.closest('.ms-share')) { GJShare.month(m); return; }
      if (e.target.closest('.ms-prev')) go(i - 1); else if (e.target.closest('.ms-next')) { if (i === slides.length - 1) close(); else go(i + 1); }
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-month-open]'); if (b) { e.preventDefault(); open(b.dataset.monthOpen); } });
  return { open: open };
})();

/* G6 · piccole feste: giornata completa, nuovo traguardo, serie di settimane in palestra.
   La prima volta salva solo il punto di partenza; poi festeggia ciò che è nuovo, una cosa alla volta. */
(function () {
  if (typeof renderAll !== 'function') return;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = Date.now(), busy = false, timer = 0;
  var COLORS = ['#FA114F', '#A6FF00', '#FF9F0A', '#BF5AF2', '#00E0FF', '#0A84FF', '#FFD60A'];
  function key() { return 'gj-feste-' + (window.GJ_user && GJ_user.uid || 'local'); }
  function readBase() { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch (e) { return null; } }
  function writeBase(b) { try { localStorage.setItem(key(), JSON.stringify(b)); } catch (e) {} }
  function confetti() {
    if (RM) return;
    var c = document.createElement('canvas'), x = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.className = 'gj-confetti'; c.width = W * dpr; c.height = H * dpr; x.scale(dpr, dpr); document.body.appendChild(c);
    var P = [], n = W < 500 ? 90 : 140;
    for (var i = 0; i < n; i++) P.push({ x: W / 2 + (Math.random() - .5) * 60, y: H * .62, vx: (Math.random() - .5) * 11, vy: -7 - Math.random() * 9, r: 3 + Math.random() * 4, a: Math.random() * 6.28, va: (Math.random() - .5) * .35, c: COLORS[i % COLORS.length], sq: Math.random() < .5 });
    var start = performance.now();
    (function frame(now) {
      var t = (now - start) / 1000; x.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.globalAlpha = Math.max(0, 1 - t / 1.9); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; if (p.sq) x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { x.beginPath(); x.arc(0, 0, p.r * .7, 0, 6.28); x.fill(); } x.restore(); });
      if (t < 1.9) requestAnimationFrame(frame); else c.remove();
    })(start);
  }
  function show(o) {
    busy = true;
    var el = document.createElement('div'); el.className = 'gj-cheer'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span class="gj-cheer-sym" style="--c:' + (o.color || '#FFD60A') + '" aria-hidden="true">' + o.symbol + '</span><span class="gj-cheer-t"><b></b><small></small></span>';
    el.querySelector('b').textContent = o.title; el.querySelector('small').textContent = o.sub || '';
    document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add('on'); });
    confetti(); try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
    var done = function () { el.classList.remove('on'); setTimeout(function () { el.remove(); busy = false; }, 260); };
    var tm = setTimeout(done, 3600); el.addEventListener('click', function () { clearTimeout(tm); done(); });
  }
  function streakNow() {
    try { var t = todayStr(), ws = weekStart(t), n = 0, k = splitWeek(ws).n ? 0 : 1; while (splitWeek(addDays(ws, -7 * k)).n) { n++; k++; } return n; } catch (e) { return 0; }
  }
  function doneMilestones() {
    try {
      if (!window.GJMilestones) return null;
      var input = { days: Object.fromEntries(Array.from(state.days.entries()).map(function (x) { return [x[0], typeof recipeReconciledView === 'function' ? recipeReconciledView(x[1]).day : x[1]]; })), workouts: Array.from((state.workouts || new Map()).values()), targets: function (d) { return typeof dayTarget === 'function' ? dayTarget(d) : {}; } };
      var rows = {}; state.days.forEach(function (v, k) { rows[k] = v; }); var C = window.GJGame, personal = C && C.personal && C.reconcile ? C.personal(C.reconcile({}, rows, todayStr(), true), todayStr()) : { record: 0 };
      return GJMilestones.evaluate(input, todayStr(), personal).items.filter(function (m) { return m.done; });
    } catch (e) { return null; }
  }
  function todayComplete() {
    try { var d = state.days.get(todayStr()); return !!d && GJM.intakeOf(d, true).usable; } catch (e) { return false; }
  }
  function check() {
    if (busy || !loaded2.days || !loaded2.workouts || Date.now() - t0 < 3500 || document.documentElement.classList.contains('intro-on')) return;
    var ms = doneMilestones(); if (!ms) return;
    var t = todayStr(), now = { ms: ms.map(function (m) { return m.id; }), streak: streakNow(), day: todayComplete() ? t : null };
    var b = readBase();
    if (!b) { writeBase({ ms: now.ms, streak: now.streak, day: now.day }); return; }
    var fresh = ms.filter(function (m) { return b.ms.indexOf(m.id) < 0; }), cheer = null;
    if (fresh.length) cheer = { symbol: fresh[0].symbol || '★', title: 'Nuovo traguardo: ' + fresh[0].name, sub: fresh.length > 1 ? 'e altri ' + (fresh.length - 1) + ' sbloccati' : 'Lo trovi in Amici › Il mio percorso', color: '#FFD60A' };
    else if (now.streak > (b.streak || 0) && now.streak >= 2) cheer = { symbol: '🔥', title: now.streak + ' settimane di fila in palestra', sub: 'La serie continua', color: '#FF9F0A' };
    else if (now.day && b.day !== now.day) cheer = { symbol: '✓', title: 'Giornata completa', sub: 'Il diario di oggi è chiuso', color: '#30D158' };
    writeBase({ ms: Array.from(new Set(b.ms.concat(now.ms))), streak: Math.max(now.streak, b.streak || 0), day: now.day || b.day });
    if (cheer) show(cheer);
  }
  var prev = renderAll;
  renderAll = function () { var r = prev.apply(this, arguments); clearTimeout(timer); timer = setTimeout(check, 600); return r; };
  setTimeout(check, 4000);
  window.GJCheer = show;
})();
})();
