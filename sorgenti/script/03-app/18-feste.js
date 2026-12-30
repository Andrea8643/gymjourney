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
    el.innerHTML = (o.medaglia ? GJBadge.coin(o.medaglia, { size: 'sm' }) : '<span class="gj-cheer-sym" style="--c:' + (o.color || '#FFD60A') + '" aria-hidden="true">' + o.symbol + '</span>') + '<span class="gj-cheer-t"><b></b><small></small></span>';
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
    /* mentre si guarda il racconto non si copre niente: la notizia aspetta che lo si chiuda */
    if (document.documentElement.classList.contains('ms-open')) { clearTimeout(timer); timer = setTimeout(check, 1500); return; }
    var ms = doneMilestones(); if (!ms) return;
    var t = todayStr(), now = { ms: ms.map(function (m) { return m.id; }), streak: streakNow(), day: todayComplete() ? t : null };
    var b = readBase();
    if (!b) { writeBase({ ms: now.ms, streak: now.streak, day: now.day }); return; }
    var fresh = ms.filter(function (m) { return b.ms.indexOf(m.id) < 0; }), cheer = null;
    if (fresh.length) cheer = { medaglia: fresh[0], title: 'Nuovo traguardo: ' + fresh[0].name, sub: fresh.length > 1 ? 'e altri ' + (fresh.length - 1) + ' sbloccati' : 'Lo trovi in Profilo, alla voce Percorso' };
    else if (now.streak > (b.streak || 0) && now.streak >= 2) cheer = { symbol: prSvg('seduta'), title: now.streak + ' settimane di fila in palestra', sub: 'La serie continua', color: '#FF9F0A' };
    else if (now.day && b.day !== now.day) cheer = { symbol: prSvg('spunta'), title: 'Giornata completa', sub: 'Il diario di oggi è chiuso', color: '#30D158' };
    writeBase({ ms: Array.from(new Set(b.ms.concat(now.ms))), streak: Math.max(now.streak, b.streak || 0), day: now.day || b.day });
    if (cheer) show(cheer);
  }
  var prev = renderAll;
  renderAll = function () { var r = prev.apply(this, arguments); clearTimeout(timer); timer = setTimeout(check, 600); return r; };
  setTimeout(check, 4000);
  window.GJCheer = show; window.GJFesta = confetti;
})();
})();
