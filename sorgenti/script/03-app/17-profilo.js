/* ---------- stile "Cerchi e vetro": profilo a gruppi e serie di settimane ---------- */
var PF_IC = {
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  fire: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 0-3 0-5 0-7z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4"/>',
  up: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2 2 0 0 0 4 0"/>',
  look: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>'
};
function pfIcon(k, c) { return '<span class="pf-ic" style="background:' + c + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + PF_IC[k] + '</svg></span>'; }
function lastWeight() { var best = null; state.days.forEach(function (v, k) { if (v && v.weight > 0 && (!best || k > best.d)) best = { d: k, w: v.weight }; }); return best; }
function renderExtras() {
  var s = S(), t = todayStr();
  /* serie: settimane consecutive con almeno una seduta (la settimana in corso conta solo se ha già una seduta) */
  var st = $('#h-streak');
  if (st) {
    var ws = weekStart(t), n = 0, k = splitWeek(ws).n ? 0 : 1;
    while (splitWeek(addDays(ws, -7 * k)).n) { n++; k++; }
    st.hidden = state.tab !== 'oggi' || n < 1;
    st.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + PF_IC.fire + '</svg>' + n + (n === 1 ? ' settimana' : ' settimane') + ' di fila in palestra';
  }
  buildProfile();
  renderProfileIdentity();
}
/* ---------- Oggi come l'anteprima "Cerchi e vetro" ---------- */
function avatarHTML(name) {
  var a = state.avatar;
  if (a && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(a)) return '<img src="' + a + '" alt="">';
  return esc((String(name || '').trim().charAt(0) || '?').toUpperCase());
}
var HT_R = [92, 77, 62, 47, 32, 17];
function htMetrics(d, day) {
  var s = dayS(day), n0 = function (x) { return fmt(x, 0); };
  return [
    { k: 'kcal', n: 'Calorie', c: HEX.kcal, v: d.kcal, g: s.kcalMax, f: n0, u: '' },
    { k: 'protein', n: 'Proteine', c: HEX.prot, v: d.protein, g: s.protein, f: n0, u: ' g' },
    { k: 'carbs', n: 'Carboidrati', c: HEX.carb, v: d.carbs, g: s.carbs, f: n0, u: ' g' },
    { k: 'fat', n: 'Grassi', c: HEX.fat, v: d.fat, g: s.fat, f: n0, u: ' g' },
    { k: 'steps', n: 'Passi', c: HEX.steps, v: d.steps, g: s.stepsMin, f: n0, u: '' },
    { k: 'sleep', n: 'Sonno', c: HEX.sleep, v: d.sleepH, g: s.sleepGoal || 8, f: fmtH, u: ' h' }
  ];
}
/* stessa regola dei cerchi originali: calorie nell’obiettivo del profilo, carboidrati fino a +15%, grassi fino a +25% */
function htState(m) {
  if (!(m.v > 0) || !(m.g > 0)) return '';
  var st = rchStatus(m.k, m.v, m.day); return st === 'ok' ? 'ok' : st === 'hi' ? 'over' : '';
}
/* A · cruscotto del giorno: tre anelli (calorie, proteine, passi), «rimangono», macro in barre, registrazione in un tocco */
var HT3_R = [86, 62, 38];
function renderTodayRings() {
  var box = $('#hero-today'), svg = $('#ht-rings'); if (!box || !svg) return;
  var t = todayStr(), day = ringDay(), d = state.days.get(day) || {}, isT = day === t, ago = diffDays(day, t), M = htMetrics(d, day); M.forEach(function (m) { m.day = day; });
  renderHeaderDate(day);
  var R3 = [M[0], M[1], M[4]];
  if (svg.dataset.init !== '3') {
    svg.dataset.init = '3'; while (svg.firstChild) svg.removeChild(svg.firstChild);
    R3.forEach(function (m, i) {
      var r = HT3_R[i], C = 2 * Math.PI * r;
      var tk = el('circle', { class: 'ht-trk', cx: 100, cy: 100, r: r, 'stroke-width': 20, fill: 'none' }); tk.style.stroke = m.c; svg.appendChild(tk);
      var p = el('circle', { class: 'ht-ring', id: 'htr-' + m.k, cx: 100, cy: 100, r: r, 'stroke-width': 20, fill: 'none', stroke: m.c, 'stroke-linecap': 'round', 'stroke-dasharray': C.toFixed(2), transform: 'rotate(-90 100 100)' });
      p.style.strokeDashoffset = C.toFixed(2); svg.appendChild(p);
    });
  }
  requestAnimationFrame(function () {
    R3.forEach(function (m, i) {
      var C = 2 * Math.PI * HT3_R[i], f = m.g > 0 && m.v > 0 ? Math.min(1, m.v / m.g) : 0, c = $('#htr-' + m.k);
      if (c) { c.style.strokeDashoffset = (C * (1 - f)).toFixed(2); c.style.opacity = f > 0 ? 1 : 0; }
    });
  });
  var pd = parseD(day), dn = isT ? 'oggi' : ago === 1 ? 'ieri' : DOWL[(pd.getDay() + 6) % 7].slice(0, 3) + ' ' + pd.getDate() + ' ' + MESI[pd.getMonth()];
  $('#ht-lbl').textContent = isT ? 'Oggi' : cap(dn);
  /* quanto del diario è già scritto: peso, calorie, passi */
  var filled = [d.weight > 0, d.kcal > 0 || (d.st && d.st.kcal === 'zero_confermato'), d.steps > 0 || (d.st && d.st.steps === 'zero_confermato')].filter(Boolean).length;
  var pct = $('#ht-pct'); pct.textContent = 'Diario ' + filled + '/3'; pct.classList.toggle('over', false); pct.classList.toggle('full', filled === 3);
  /* il numero protagonista */
  var T = dayTarget(day), goal = T && T.kcal > 0 ? T.kcal : M[0].g, kc = d.kcal > 0 ? d.kcal : 0, left = goal > 0 ? goal - kc : null, rg = !kRange(day).fixed, fast = isFast(d);
  var lh;
  if (fast) lh = '<small>Digiuno confermato</small><b>0</b><span>kcal ' + (isT ? 'oggi' : 'quel giorno') + (goal > 0 ? ' · obiettivo ' + (rg ? kRange(day).label : fmt(goal, 0)) : '') + '</span>';
  else if (!(goal > 0)) lh = '<small>Calorie</small><b>' + (kc ? fmt(kc, 0) : '—') + '</b><span>nessun obiettivo nel piano</span>';
  else if (left >= 0) lh = '<small>' + (kc ? 'Rimangono' : 'Obiettivo') + '</small><b>' + fmt(left, 0) + '</b><span>' + (kc ? 'kcal per arrivare a ' + (rg ? kRange(day).label : fmt(goal, 0)) : 'kcal ' + (isT ? 'da mangiare oggi' : 'previste quel giorno')) + '</span>';
  else lh = '<small>Oltre l’obiettivo</small><b class="over">+' + fmt(-left, 0) + '</b><span>kcal sopra ' + (rg ? kRange(day).label : fmt(goal, 0)) + '</span>';
  $('#ht-left').innerHTML = lh;
  $('#ht-legend').innerHTML = R3.map(function (m) {
    var has = m.v > 0 || (fast && m.k !== 'steps'), st = htState(m), rg2 = m.k === 'kcal' && rg;
    /* prima il testo che si vede, poi il resto: chi usa la voce può dire quello che legge */
    var lab = (has ? m.f(m.v || 0) : '–') + ' / ' + (rg2 ? kRange(day).label : m.g > 0 ? m.f(m.g) : '—') + (m.k === 'kcal' ? ' kcal' : m.k === 'protein' ? ' g proteine' : ' passi') + (has ? '' : ', nessun dato') + (st === 'ok' ? ', nell’obiettivo' : st === 'over' ? ', sopra l’obiettivo' : '') + '. Apri il giorno in Progressi';
    return '<button type="button" class="ht-row" data-htk="' + m.k + '" aria-label="' + esc(lab) + '"><i style="background:' + m.c + '"></i><span class="v">' + (has ? m.f(m.v || 0) : '–') + '</span><span class="n">/ ' + (rg2 ? kRange(day).label : m.g > 0 ? m.f(m.g) : '—') + (m.k === 'kcal' ? ' kcal' : m.k === 'protein' ? ' g proteine' : ' passi') + '</span>' + (st === 'ok' ? '<em aria-hidden="true">✓</em>' : st === 'over' ? '<em class="over" aria-hidden="true">▲</em>' : '') + '</button>';
  }).join('') + (d.weight > 0
    ? '<button type="button" class="ht-row" data-htk="weight" aria-label="' + fmt(d.weight, 1)
      + ' kg peso registrato. Apri il giorno in Progressi"><i style="background:' + HEX.accent + '"></i><span class="v">'
      + fmt(d.weight, 1) + ' kg</span> <span class="n">peso</span></button>'
    : '');
  $('#ht-macros').innerHTML = [M[1], M[2], M[3]].map(function (m) {
    var f = m.g > 0 && m.v > 0 ? Math.min(1, m.v / m.g) : 0, st = htState(m);
    return '<div class="htm' + (st === 'over' ? ' is-over' : '') + '"><small>' + m.n + '</small><b>' + (m.v > 0 ? m.f(m.v) : fast ? '0' : '–') + '<em> / ' + (m.g > 0 ? m.f(m.g) : '—') + ' g</em></b><span class="htm-bar"><i style="width:' + (f * 100).toFixed(1) + '%;background:' + m.c + '"></i></span></div>';
  }).join('');
  var Q = [['weight', 'Peso', HEX.accent || '#0A84FF', '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 10a3 3 0 0 1 6 0M12 10l1.5-2"/>'], ['kcal', 'Calorie', HEX.kcal, '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z"/>'], ['steps', 'Passi', HEX.steps, '<path d="M8 3c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z"/>']];
  var have = { weight: d.weight > 0, kcal: d.kcal > 0, steps: d.steps > 0 };
  $('#ht-quick').innerHTML = Q.map(function (q) { return '<button type="button" class="htq' + (have[q[0]] ? ' is-done' : '') + '" data-addfield="' + q[0] + '" data-adddate="' + day + '" style="--c:' + q[2] + '"><span><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (have[q[0]] ? '<path d="m5 12 4 4 10-10"/>' : '<path d="M12 5v14M5 12h14"/>') + '</svg></span>' + q[1] + '</button>'; }).join('');
  var hasFood = M.some(function (m) { return m.k !== 'sleep' && m.v > 0; }), hasAny = hasFood || !!(d.weight > 0);
  $('#ht-foot').innerHTML = !isT ? '<button type="button" class="linkbtn small" data-htback>Torna a oggi</button>' : '';
  $('#ht-add').textContent = (isT ? 'Tutti i dati di oggi' : (hasAny ? 'Tutti i dati di ' : 'Inserisci i dati di ') + dn) + ' ›';
  state.renderedDay = t;
  box.querySelector('[data-htgo="1"]').disabled = isT;
  box.querySelector('[data-htgo="-1"]').disabled = day <= ringFirst();
  renderStreakCard();
}
/* A · la serie e la missione del giorno, subito sotto il cruscotto */
function renderStreakCard() {
  var hero = $('#hero-today'); if (!hero) return;
  var card = $('#streak-card');
  if (!card) { card = document.createElement('div'); card.className = 'panel streak-card'; card.id = 'streak-card'; var need = $('#need-card'); if (need && need.parentNode) need.parentNode.insertBefore(card, need); else hero.parentNode.insertBefore(card, hero.nextSibling); }
  var t = todayStr(), ws = weekStart(t), n = 0, k = splitWeek(ws).n ? 0 : 1;
  try { while (splitWeek(addDays(ws, -7 * k)).n) { n++; k++; } } catch (e) {}
  var names = ['L', 'M', 'M', 'G', 'V', 'S', 'D'], done = 0;
  var dots = names.map(function (lab, i) {
    var dd = addDays(ws, i), v = state.days.get(dd) || {}, ok = v.kcal > 0 && GJM.fieldState(v, 'kcal', dd === t) === 'completo' || (v.st && v.st.kcal === 'zero_confermato');
    if (ok) done++;
    var cls = ok ? 'ok' : dd === t ? 'now' : dd > t ? 'next' : 'miss';
    return '<div class="sk-d ' + cls + '"><span>' + lab + '</span><i aria-hidden="true">' + (ok ? '✓' : dd === t ? '•' : '') + '</i></div>';
  }).join('');
  var d = state.days.get(t) || {}, todayOk = GJM.intakeOf(d, true).usable;
  var miss = [!(d.weight > 0) && 'peso', !(d.kcal > 0 || (d.st && d.st.kcal === 'zero_confermato')) && 'calorie', !(d.steps > 0) && 'passi'].filter(Boolean);
  var mission = todayOk ? '<div class="sk-m is-done"><div><b>Diario di oggi completo</b><small>Ottimo, la giornata conta per serie e sfide.</small></div><span class="sk-ok" aria-hidden="true">✓</span></div>'
    : '<button type="button" class="sk-m" data-adddata="today"><div><b>Completa il diario di oggi</b><small>' + (miss.length ? 'Mancano ' + miss.join(', ') : 'Segna la giornata come completa') + '</small></div><span class="sk-go" aria-hidden="true">›</span></button>';
  var html = '<div class="sk-head"><h2><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PF_IC.fire + '</svg>' + (n > 0 ? n + (n === 1 ? ' settimana' : ' settimane') + ' di fila in palestra' : 'La tua settimana') + '</h2><span class="sk-chip">' + done + '/7 giorni completi</span></div><div class="sk-week" aria-label="Giorni completi di questa settimana">' + dots + '</div>' + mission;
  if (card.innerHTML !== html) card.innerHTML = html;
}
/* perché manca ancora l'ultimo fabbisogno verificato: stessi requisiti della verifica con la bilancia */
function avatarKey() { var a = state.avatar || ''; return a.length + ':' + a.slice(-24) + '|' + (S().name || ''); }
function renderLayoutB() {
  var av = $('#h-avatar'); if (av && av.dataset.k !== avatarKey()) { av.dataset.k = avatarKey(); av.innerHTML = avatarHTML(S().name); }
  if (onScreen('hero-today')) renderTodayRings(); if (onScreen('need-card')) renderNeed(); if (onScreen($('.dsec[data-dsec="settimana"]'))) renderWeekCard(); if (!state.framing) decorateHelpControls();
}
function setPhotoMsg(m) {
  state.photoMsg = m; renderAll();
  clearTimeout(state.photoT); if (m) state.photoT = setTimeout(function () { state.photoMsg = ''; renderAll(); }, 8000);
}
function pickAvatar(file) {
  if (!file) return;
  if (!/^image\//.test(file.type || '')) { setPhotoMsg('Scegli una foto (JPG o PNG).'); return; }
  var url = URL.createObjectURL(file), im = new Image();
  im.onload = function () {
    var N = 320, c = document.createElement('canvas'), side = Math.min(im.naturalWidth, im.naturalHeight);
    c.width = c.height = N;
    var g = c.getContext('2d'); g.fillStyle = '#3A2029'; g.fillRect(0, 0, N, N);
    g.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, N, N);
    URL.revokeObjectURL(url);
    var data = c.toDataURL('image/jpeg', 0.85);
    state.avatar = data;
    saveDoc('settings/avatar', { img: data }).catch(function () { setPhotoMsg('Foto non salvata: riprova con internet.'); });
    setPhotoMsg('');
  };
  im.onerror = function () { URL.revokeObjectURL(url); setPhotoMsg('Questa foto non si apre: prova con un\'altra.'); };
  im.src = url;
}
(function layoutB() {
  /* medie dei 7 giorni: in Progressi > Storico, in cima */
  var st = document.querySelector('#tab-diario .dsec[data-dsec="storico"]'), tiles = document.getElementById('tiles');
  if (st && tiles) {
    var p = document.createElement('div'); p.className = 'panel week-tiles'; p.id = 'week-tiles'; p.setAttribute('data-cat', 'storico');
    p.innerHTML = '<div class="panel-head"><div class="ph-t"><h2>Ultimi 7 giorni</h2></div><span class="hint">medie e sedute</span></div>';
    p.appendChild(tiles);
    var lead = st.querySelector(':scope > .area-lead'); if (lead) lead.after(p); else st.prepend(p);
  }
  var hero = document.getElementById('hero-today'), x0 = null, y0 = null;
  hero.addEventListener('click', function (e) {
    var g = e.target.closest('[data-htgo]'); if (g) { if (!g.disabled) { ringGo(+g.dataset.htgo); renderLayoutB(); } return; }
    if (e.target.closest('[data-htback]')) { state.ringSel = todayStr(); renderRings(); renderLayoutB(); return; }
    if (e.target.closest('#ht-add')) { if (state.renderedDay !== todayStr()) { renderAll(); } window.openDayForm(ringDay()); return; }
    if (e.target.closest('.ht-row')) { state.sel = ringDay(); state.calMonth = state.sel.slice(0, 7); setDview('giorno', true); }
  });
  hero.addEventListener('touchstart', function (e) { var q = e.touches[0]; x0 = q.clientX; y0 = q.clientY; }, { passive: true });
  hero.addEventListener('touchend', function (e) {
    if (x0 == null) return; var q = e.changedTouches[0], dx = q.clientX - x0, dy = q.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { ringGo(dx < 0 ? 1 : -1); renderLayoutB(); }
  }, { passive: true });
  document.getElementById('h-avatar').addEventListener('click', function () { show('dati'); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-why]'); if (!b) return;
    var w = document.getElementById(b.dataset.why), open = w.hidden; w.hidden = !open; b.setAttribute('aria-expanded', String(open));
  });
  /* riaprendo l'app (o tornando al computer) il giorno dopo, Oggi riparte dal giorno nuovo */
  function dayCheck() { if (document.visibilityState === 'visible' && state.renderedDay && state.renderedDay !== todayStr()) renderAll(); }
  document.addEventListener('visibilitychange', dayCheck);
  window.addEventListener('focus', dayCheck);
  window.addEventListener('pageshow', dayCheck);
  setInterval(dayCheck, 60000);
  /* foto profilo: un solo campo file, fuori dalla scheda che si ridisegna */
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'pf-photo'; inp.hidden = true; document.body.appendChild(inp);
  inp.addEventListener('change', function () { pickAvatar(inp.files && inp.files[0]); inp.value = ''; });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-photo]')) { inp.click(); return; }
    if (e.target.closest('[data-photo-del]')) { state.avatar = null; deleteDoc('settings/avatar').catch(function () {}); setPhotoMsg(''); }
  });
})();
/* ---------- rifiniture ---------- */
/* tabelle larghe: una sfumatura a destra dice che si possono scorrere */
function markWideTables() {
  $$('.tw').forEach(function (tw) { if (tw.closest('main > section[hidden], .dsec[hidden], [hidden]')) return; tw.classList.toggle('tw-more', tw.scrollLeft + tw.clientWidth < tw.scrollWidth - 2); });
}
(function rifiniture() {
  document.addEventListener('scroll', function (e) { var tw = e.target && e.target.closest ? e.target.closest('.tw') : null; if (tw) tw.classList.toggle('tw-more', tw.scrollLeft + tw.clientWidth < tw.scrollWidth - 2); }, true);
  window.addEventListener('resize', markWideTables);
  /* Esc chiude la scheda dei dati del giorno e l'ordine della split, e il cursore torna al pulsante che le ha aperte */
  var opener = null;
  document.addEventListener('click', function (e) { var t = e.target.closest('#ht-add,[data-adddata],[data-split-edit]'); if (t) opener = t; }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var closed = false;
    ['dayform', 'split-edit'].forEach(function (id) { var b = document.getElementById(id); if (b && !b.hidden) { b.hidden = true; closed = true; } });
    if (closed && opener && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (er) {} }
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-split-edit]')) return;
    setTimeout(function () { var b = document.getElementById('split-edit'); if (b && !b.hidden) { var f = b.querySelector('select,button'); if (f) f.focus(); } }, 60);
  });
  document.addEventListener('toggle', function (e) { if (e.target.open) markWideTables(); }, true);
})();
/* ---------- coerenza ---------- */
/* titolo di un giorno come in Progressi > Giorno: "Mer 14 ottobre" (l'anno solo se non è quello in corso) */
function dayTitle(date) {
  var p = parseD(date);
  return cap(DOWL[(p.getDay() + 6) % 7]) + ' ' + p.getDate() + ' ' + MESI_L[p.getMonth()] + (p.getFullYear() !== new Date().getFullYear() ? ' ' + p.getFullYear() : '');
}
(function coerenza() {
  var f = document.getElementById('imp-file'), nm = document.getElementById('imp-name');
  if (f && nm) f.addEventListener('change', function () { nm.textContent = f.files && f.files[0] ? f.files[0].name : ''; });
})();
init();
try {
  var introDay = null; try { introDay = localStorage.getItem('gj-intro-day'); } catch (e) {}
  var showIntro = !RM && !(location.hash && location.hash !== '#oggi') && introDay !== todayStr();
  if (showIntro) { try { localStorage.setItem('gj-intro-day', todayStr()); } catch (e) {} }
  if (showIntro) { document.documentElement.classList.add('intro-on'); $('#intro').classList.add('intro-active'); introStart(); }
  else { intro.gone = true; $('#intro').remove(); }
} catch (e) { intro.gone = true; document.documentElement.classList.remove('intro-on'); if ($('#intro')) $('#intro').remove(); }
requestAnimationFrame(moveInd);
var rzT = 0;
window.addEventListener('resize', function () { moveInd(); clearTimeout(rzT); rzT = setTimeout(renderAll, 180); });
try { document.fonts.ready.then(moveInd); } catch (e) {}

/* ===== Ogni dato in un posto solo ===== */
(function () {
  var hideOf = function (sel) { var el = document.querySelector(sel), p = el && (el.classList.contains('panel') ? el : el.closest('.panel')); if (p) p.classList.add('gj-dup'); };
  /* Settimane: «Ultimi 7 giorni» = prima riga del Riepilogo; «Il percorso in breve» = Oggi e Peso. Giorno: la tabella degli ultimi 30 giorni = calendario. Calorie: il mantenimento è già in cima. */
  ['#week-tiles', '#sum-head', '#d-recent', '#td-h'].forEach(hideOf);
  /* Settimane: il resoconto diventa un pulsante dentro il Riepilogo */
  var sum = document.getElementById('summary'), rp = document.getElementById('rep-text'), rpPanel = rp && rp.closest('.panel');
  if (sum && rpPanel) {
    var host = sum.closest('.panel'), box = document.createElement('div'); box.className = 'rep-inline';
    box.innerHTML = '<div class="rep-inline-top"><div><b>Resoconto settimanale</b></div></div>';
    var nav = rpPanel.querySelector('.weeknav'), copy = document.getElementById('rep-copy'), msg = document.getElementById('rep-msg');
    var act = document.createElement('div'); act.className = 'rep-inline-act'; if (copy) { copy.textContent = 'Copia'; copy.setAttribute('aria-label', 'Copia il resoconto della settimana'); act.appendChild(copy); } box.firstChild.appendChild(act);
    if (nav) box.appendChild(nav); if (msg) box.appendChild(msg);
    var see = document.createElement('details'); see.className = 'g3-more rep-see'; see.innerHTML = '<summary>Vedi il testo</summary><div class="g3-more-body"></div>'; see.lastChild.appendChild(rp); box.appendChild(see);
    var explanation = host.querySelector('#summary-legend').closest('details'); explanation.after(box); rpPanel.classList.add('gj-dup');
  }
  var fv = document.getElementById('fc-v'), g2 = fv && fv.closest('.grid2'); if (g2) g2.classList.add('fc-first');
  /* Peso: il prospetto settimana per settimana dentro il riquadro dell'arrivo */
  var fc = document.getElementById('fc-rows'), pp = document.getElementById('proj-panel');
  if (fc && pp) {
    var fp = fc.closest('.panel'), d = document.createElement('details'); d.className = 'g3-more fc-proj';
    d.innerHTML = '<summary>Il peso settimana per settimana</summary><div class="g3-more-body"></div>';
    ['proj-text', 'proj-cards', 'proj-note'].forEach(function (id) { var x = document.getElementById(id); if (x) d.lastChild.appendChild(x); });
    var how = pp.querySelector('details'); if (how) d.lastChild.appendChild(how);
    var cap0 = fp.querySelector(':scope > .caption'); if (cap0) fp.insertBefore(d, cap0); else fp.appendChild(d);
    pp.classList.add('gj-dup');
  }
  /* Corpo: la lista di tutti i muscoli si apre a richiesta (la mappa e «Muscoli della settimana» la riassumono) */
  var rank = document.getElementById('body-rank');
  if (rank) { var hd = rank.previousElementSibling, dd = document.createElement('details'); dd.className = 'g3-more body-rank-more'; dd.innerHTML = '<summary>Tutti i muscoli, uno per uno</summary><div class="g3-more-body"></div>'; rank.parentNode.insertBefore(dd, rank); if (hd && hd.classList.contains('body-rank-heading')) { var hint = hd.querySelector('span'); if (hint) dd.lastChild.appendChild(hint); hd.remove(); } dd.lastChild.appendChild(rank); }
  /* Oggi: il peso in una riga; i dettagli sono in Progressi › Peso */
  var hm = document.querySelector('#tab-oggi .hero-main');
  if (hm) { var row = document.createElement('button'); row.type = 'button'; row.id = 'oggi-peso'; row.className = 'panel oggi-peso'; row.dataset.goview = 'peso'; hm.parentNode.insertBefore(row, hm); hm.classList.add('gj-dup'); }
})();
function renderOggiPeso() {
  var row = document.getElementById('oggi-peso'); if (!row) return;
  var NW = null; try { NW = weightNow(); } catch (e) {}
  var s = S(), dir = goalDir(), slope = NW && NW.slope != null ? NW.slope * 7 : null, rem = NW && s.goalWeight > 0 && dir ? Math.round((s.goalWeight - NW.w) * dir * 10) / 10 : null;
  var meta = [];
  if (slope != null) meta.push((slope > 0.05 ? '+' : slope < -0.05 ? '−' : '') + fmt(Math.abs(slope), 1) + ' kg/sett');
  if (rem != null) meta.push(rem > 0.05 ? 'mancano ' + fmt(rem, 1) + ' kg' : 'obiettivo raggiunto');
  row.setAttribute('aria-label', 'Il tuo peso: apri Progressi, Peso');
  row.innerHTML = '<span class="op-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8.5 9.5a5 5 0 0 1 7 0M12 9.5l1.4-1.6"/></svg></span>'
    + '<span class="op-main"><small>Il tuo peso</small><b>' + (NW ? fmt(NW.w, 1) + ' <i>kg</i>' : 'Nessuna pesata') + '</b></span>'
    + '<span class="op-meta">' + meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</span><span class="op-chev" aria-hidden="true">›</span>';
}

/* Oggi: l'allenamento del giorno a colpo d'occhio */
function renderHtWork() {
  var box = document.getElementById('ht-work'), mac = document.getElementById('ht-macros');
  if (!box && mac) { box = document.createElement('button'); box.type = 'button'; box.id = 'ht-work'; box.className = 'ht-work'; box.dataset.goview = 'giorno'; mac.parentNode.insertBefore(box, mac.nextSibling); }
  if (!box) return;
  var d = ringDay(), t = todayStr(), day = state.days.get(d) || {}, ws = Array.from((state.workouts || new Map()).values()).filter(function (w) { return w.date === d; }).sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : 1; });
  var who = d === t ? 'Oggi' : cap(fmtShort(d)), cls = 'is-none', val = 'nessun allenamento', sub = '';
  if (ws.length) { cls = 'is-done'; val = ws.map(function (w) { return w.title || 'Seduta'; }).join(' + '); var mins = ws.reduce(function (a, w) { return a + (w.durMin || 0); }, 0); sub = mins ? fmtDur(mins) : ''; }
  else if (day.riposo === true) { cls = 'is-rest'; val = 'riposo'; }
  box.className = 'ht-work ' + cls;
  box.setAttribute('aria-label', who + ': ' + val + '. Apri il giorno nei Progressi');
  box.innerHTML = '<span class="ht-wi" aria-hidden="true">' + (cls === 'is-rest' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/></svg>') + '</span><span class="ht-wt"><b>' + esc(who) + ':</b> ' + esc(val) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<span class="ht-wc" aria-hidden="true">›</span>';
}
var renderTodayRingsBase = renderTodayRings;
renderTodayRings = function () { renderTodayRingsBase.apply(this, arguments); try { renderHtWork(); } catch (e) {} };
try { renderHtWork(); } catch (e) {}
var renderHeroBase = renderHero;
renderHero = function () { renderHeroBase.apply(this, arguments); safeR(renderOggiPeso); safeR(renderDomani); };
try { renderOggiPeso(); renderDomani(); } catch (e) {}
/* ===== F2 · immagini da condividere (formato storia 1080×1920) ===== */
var GJShare = (function () {
  var W = 1080, H = 1920, FONT = 'system-ui,-apple-system,"SF Pro Display","Segoe UI",Roboto,sans-serif';
  var C = { me: '#FF9A72', pe: '#72B8FF', kcal: '#FA114F', prot: '#A6FF00', carb: '#FF9F0A', fat: '#BF5AF2', steps: '#00E0FF', sleep: '#7D7AFF', wt: '#0A84FF', gold: '#FFD60A', mute: '#9C9CA3' };
  function make() {
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
    x.fillStyle = '#0D080B'; x.fillRect(0, 0, W, H);
    var g = x.createRadialGradient(W * .85, 0, 40, W * .85, 0, 1100); g.addColorStop(0, 'rgba(250,17,79,.22)'); g.addColorStop(1, 'rgba(250,17,79,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    return { c: c, x: x };
  }
  function font(x, px, w) { x.font = (w || 700) + ' ' + px + 'px ' + FONT; }
  function text(x, s, X, Y, o) {
    o = o || {}; var px = o.px || 40; font(x, px, o.w); x.fillStyle = o.color || '#fff'; x.textAlign = o.align || 'left'; x.textBaseline = 'alphabetic';
    if (o.max) while (x.measureText(s).width > o.max && px > 18) { px -= 2; font(x, px, o.w); }
    x.fillText(s, X, Y); return x.measureText(s).width;
  }
  function rr(x, X, Y, w, h, r, fill, stroke) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } }
  function brand(x) {
    rr(x, 80, 96, 72, 72, 20, '#26161E');
    x.strokeStyle = '#FA114F'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(100, 150); x.lineTo(100, 128); x.quadraticCurveTo(100, 116, 112, 116); x.lineTo(134, 116); x.moveTo(124, 106); x.lineTo(134, 116); x.lineTo(124, 126); x.stroke();
    text(x, 'GymJourney', 172, 146, { px: 44, w: 800 });
  }
  function footer(x, line) {
    x.fillStyle = '#FFFFFF14'; x.fillRect(80, H - 210, W - 160, 2);
    text(x, line || 'Il mio percorso su GymJourney', 80, H - 130, { px: 38, w: 650, color: '#E5E5EA', max: W - 160 });
    text(x, location.host + location.pathname.replace(/index\.html$/, ''), 80, H - 80, { px: 30, w: 500, color: C.mute, max: W - 160 });
  }
  function img(src) { return new Promise(function (res) { if (!src) { res(null); return; } var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function avatar(x, im, initial, X, Y, size, color) {
    x.save(); rr(x, X, Y, size, size, size * .3); x.clip();
    if (im) { var n = Math.min(im.naturalWidth, im.naturalHeight); x.drawImage(im, (im.naturalWidth - n) / 2, (im.naturalHeight - n) / 2, n, n, X, Y, size, size); }
    else { x.fillStyle = color; x.fillRect(X, Y, size, size); text(x, initial, X + size / 2, Y + size * .66, { px: size * .44, w: 850, color: '#141216', align: 'center' }); }
    x.restore();
  }
  function bar(x, X, Y, w, h, f, color) { rr(x, X, Y, w, h, h / 2, '#FFFFFF14'); if (f > 0) rr(x, X, Y, Math.max(h, w * Math.min(1, f)), h, h / 2, color); }
  function stat(x, X, Y, label, value, unit, color) {
    text(x, label, X, Y, { px: 32, w: 600, color: C.mute });
    var w = text(x, value, X, Y + 92, { px: 88, w: 800, color: color || '#fff' });
    if (unit) text(x, unit, X + w + 12, Y + 92, { px: 36, w: 600, color: C.mute });
  }
  /* anteprima con «Condividi» e «Salva»: la condivisione parte dal tocco, così funziona anche su iPhone */
  function deliver(c, name, msg) {
    c.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob), file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      var canFiles = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      var box = document.createElement('div'); box.className = 'gj-share'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Immagine da condividere');
      box.innerHTML = '<div class="gj-share-panel"><img alt="Anteprima dell\'immagine da condividere"><div class="gj-share-actions">' + (canFiles ? '<button type="button" class="gj-share-go">Condividi</button>' : '') + '<a class="gj-share-save" download="' + name + '">Salva immagine</a><button type="button" class="gj-share-x">Chiudi</button></div>' + (canFiles ? '' : '<p>Salvala e pubblicala dove vuoi, per esempio nelle storie.</p>') + '</div>';
      box.querySelector('img').src = url; box.querySelector('.gj-share-save').href = url;
      var close = function () { box.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); document.removeEventListener('keydown', esc1); };
      var esc1 = function (e) { if (e.key === 'Escape') close(); };
      box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('.gj-share-x')) close(); if (e.target.closest('.gj-share-go')) navigator.share({ files: [file], text: msg }).then(close, function () {}); });
      document.addEventListener('keydown', esc1); document.body.appendChild(box); (box.querySelector('.gj-share-go') || box.querySelector('.gj-share-save')).focus();
    }, 'image/png');
  }
  function myName() { return (S().name || 'Io'); }
  function duel(d) {
    var k = make(), x = k.x; brand(x);
    text(x, 'SFIDA · 7 GIORNI', 80, 330, { px: 34, w: 800, color: C.mute });
    text(x, d.title || '7 giorni, un passo alla volta', 80, 420, { px: 72, w: 850, max: W - 160 });
    text(x, d.period || '', 80, 486, { px: 36, w: 500, color: C.mute });
    var own = (state.avatarUid ? state.avatar : null) || state.avatar, peerSrc = d.peerSrc || null;
    return Promise.all([img(own), img(peerSrc)]).then(function (im) {
      [[80, im[0], myName(), d.own, d.ownDays, C.me], [W / 2 + 20, im[1], d.peer, d.peerPts, d.peerDays, C.pe]].forEach(function (p) {
        var X = p[0], cw = W / 2 - 100; rr(x, X, 580, cw, 640, 44, '#26161E');
        avatar(x, p[1], String(p[2] || '?').charAt(0).toUpperCase(), X + cw / 2 - 90, 630, 180, p[5]);
        text(x, p[2], X + cw / 2, 880, { px: 44, w: 750, align: 'center', max: cw - 40 });
        text(x, String(p[3]), X + cw / 2, 1050, { px: 170, w: 850, align: 'center', color: p[5] });
        text(x, '/ 100 punti', X + cw / 2, 1108, { px: 32, w: 600, align: 'center', color: C.mute });
        bar(x, X + 50, 1150, cw - 100, 16, (+p[3] || 0) / 100, p[5]);
        text(x, p[4] + '/7 giorni completi', X + cw / 2, 1200, { px: 30, w: 600, align: 'center', color: '#C7C7CC' });
      });
      text(x, d.result || '', W / 2, 1330, { px: 46, w: 750, align: 'center', max: W - 160 });
      if (d.team != null) { text(x, 'Missione di squadra', 80, 1460, { px: 36, w: 700, color: '#E5E5EA' }); text(x, d.team + ' / 10 giornate', W - 80, 1460, { px: 36, w: 700, align: 'right', color: C.gold }); bar(x, 80, 1490, W - 160, 22, d.team / 10, C.gold); }
      footer(x, 'Sfidami su GymJourney'); deliver(k.c, 'gymjourney-sfida.png', 'La nostra sfida su GymJourney');
    });
  }
  function prsOf(w) {
    var n = 0; (w.exercises || []).forEach(function (ex) {
      var best = Math.max.apply(null, setsOf(ex, w.date).map(setScore).concat([0])); if (!(best > 0)) return;
      var prev = 0, seen = false; state.workouts.forEach(function (o) { if (o.date >= w.date) return; (o.exercises || []).forEach(function (e) { if (e.name !== ex.name) return; seen = true; setsOf(e, o.date).forEach(function (st) { prev = Math.max(prev, setScore(st)); }); }); });
      if (seen && best > prev) n++;
    }); return n;
  }
  function session(w) {
    var k = make(), x = k.x; brand(x);
    var vol = 0, sets = 0; (w.exercises || []).forEach(function (ex) { setsOf(ex, w.date).forEach(function (s) { vol += (s.kg || 0) * (s.reps || 0); sets++; }); });
    var pr = prsOf(w), col = (GROUP[wGroup(w)] || {}).c || C.fat;
    text(x, 'SEDUTA · ' + cap(fmtLong(w.date)).toUpperCase(), 80, 330, { px: 32, w: 800, color: C.mute, max: W - 160 });
    text(x, w.title || 'Allenamento', 80, 440, { px: 96, w: 850, color: col, max: W - 160 });
    if (pr) { rr(x, 80, 490, 380, 76, 38, 'rgba(255,214,10,.16)'); text(x, '🏅 ' + pr + (pr === 1 ? ' record personale' : ' record personali'), 108, 542, { px: 34, w: 800, color: C.gold }); }
    var y0 = pr ? 660 : 590; rr(x, 80, y0, W - 160, 230, 40, '#26161E');
    [['Durata', w.durMin ? fmtDur(w.durMin) : '—', ''], ['Volume', vol > 0 ? fmt(vol, 0) : '—', vol > 0 ? 'kg' : ''], ['Serie', String(sets), '']].forEach(function (s, i) { stat(x, 130 + i * 300, y0 + 70, s[0], s[1], s[2]); });
    var y = y0 + 330; text(x, 'Esercizi', 80, y, { px: 40, w: 800 }); y += 30;
    (w.exercises || []).slice(0, 7).forEach(function (ex) {
      var ss = setsOf(ex, w.date), top = ss.reduce(function (a, s) { return setScore(s) > setScore(a) ? s : a; }, ss[0] || {});
      y += 92; rr(x, 80, y - 66, W - 160, 84, 24, '#FFFFFF0A');
      text(x, ex.name, 112, y - 12, { px: 36, w: 650, max: 600 });
      text(x, ss.length + ' × ' + (top && top.kg > 0 ? fmt(top.kg, top.kg % 1 ? 1 : 0) + ' kg' : (top && top.reps ? top.reps + ' rip' : '')), W - 112, y - 12, { px: 34, w: 700, color: '#C7C7CC', align: 'right' });
    });
    footer(x, 'Allenati con me su GymJourney'); deliver(k.c, 'gymjourney-seduta.png', w.title + ' su GymJourney');
  }
  /* ---------- il racconto del mese: la scena così com'è, in formato storia ---------- */
  function aCapo(x, s, px, w, max) { font(x, px, w); var out = [], r = ''; String(s || '').split(/\s+/).filter(Boolean).forEach(function (p) { var t = r ? r + ' ' + p : p; if (r && x.measureText(t).width > max) { out.push(r); r = p; } else r = t; }); if (r) out.push(r); return out; }
  function fondo(o) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'); x.fillStyle = o.a; x.fillRect(0, 0, W, H); x.strokeStyle = o.b; x.lineWidth = 78; for (var r = 120; r < 1900; r += 156) { x.beginPath(); x.arc(W * 0.72, H * 0.27, r, 0, 6.3); x.stroke(); }
    text(x, 'GymJourney', 80, 158, { px: 46, w: 850, color: o.i }); text(x, o.periodo, W - 80, 158, { px: 40, w: 650, color: o.i, align: 'right' });
    x.globalAlpha = 0.75; text(x, location.host + location.pathname.replace(/index\.html$/, ''), 80, H - 92, { px: 32, w: 600, color: o.i, max: W - 160 }); x.globalAlpha = 1; return { c: c, x: x };
  }
  /* le stesse righe, ma di lunghezza simile: niente parole sole in fondo */
  function pari(x, s, px, w, max) { var r = aCapo(x, s, px, w, max), m = max, t; while (r.length > 1 && m > max * 0.5) { m -= 24; t = aCapo(x, s, px, w, m); if (t.length > r.length) break; r = t; } return r; }
  function scena(o) {
    var k = fondo(o), x = k.x, M = W - 160, pezzi = [], riga = function (h, d) { pezzi.push([h, d]); }, blocco = function (t, px, w, h) { pari(x, t, px, w, M).forEach(function (r) { riga(h, function (y) { text(x, r, 80, y + px * 0.95, { px: px, w: w, color: o.i }); }); }); };
    if (o.k) { blocco(o.k, 58, 750, 74); riga(20, function () {}); }
    if (o.n) { var px = 420; font(x, px, 900); while (x.measureText(o.n).width > M && px > 60) { px -= 8; font(x, px, 900); } riga(px * (/,/.test(o.n) ? 0.99 : 0.84), function (y) { text(x, o.n, 74, y + px * 0.75, { px: px, w: 900, color: o.i }); }); }
    if (o.u) blocco(o.u, 100, 850, 110);
    if (o.t) { riga(22, function () {}); blocco(o.t, o.righe && o.righe.length || !o.n && !o.u ? 92 : 70, 800, o.righe && o.righe.length || !o.n && !o.u ? 104 : 86); }
    if (o.s) { riga(12, function () {}); blocco(o.s, 50, 650, 66); }
    (o.righe || []).slice(0, 5).forEach(function (r, i) { riga(i ? 126 : 150, function (y) { var Y = y + (i ? 0 : 24); x.globalAlpha = 0.13; rr(x, 80, Y, M, 108, 34, o.i); x.globalAlpha = 1; var dx = r[1] ? text(x, r[1], W - 116, Y + 71, { px: 46, w: 850, color: o.i, align: 'right', max: 430 }) : 0; text(x, r[0], 116, Y + 71, { px: 46, w: 750, color: o.i, max: M - 110 - dx }); }); });
    var h = pezzi.reduce(function (s, p) { return s + p[0]; }, 0), y = H - 200 - h, B = { X: 80, Y: 236, W: M, H: y - 300 };
    if (B.H > 130) { if (o.arte) { x.save(); o.arte(x, B, { rr: rr, text: text, font: font }); x.restore(); } else if (o.emoji) {
      if (o.luce) { var L = x.createRadialGradient(W / 2, B.Y + B.H / 2, 60, W / 2, B.Y + B.H / 2, Math.min(400, B.H * 0.56)); L.addColorStop(0.35, '#fff'); L.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = L; x.fillRect(0, 0, W, y); }
      figure(x, B, o.emoji, Math.min(15, o.quanti || 1), o.i);
    } }
    pezzi.forEach(function (p) { p[1](y); y += p[0]; });
    deliver(k.c, o.file, 'Il mio percorso su GymJourney');
  }
  /* n figure uguali, più grandi che si può, ognuna larga quanto la disegna quel telefono */
  function figure(x, B, e, n, col) {
    font(x, 100, 400); var l = Math.max(1, x.measureText(e).width / 100) * 1.06, z = 0, c = 1; for (var k = 1; k <= n; k++) { var q = Math.min(B.W / k / l, B.H / Math.ceil(n / k) / 1.14, 470); if (q > z) { z = q; c = k; } }
    var r = Math.ceil(n / c); font(x, z, 400); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col;
    for (var i = 0; i < n; i++) { var g = Math.floor(i / c), m = Math.min(c, n - g * c); x.fillText(e, W / 2 + (i % c - (m - 1) / 2) * z * l, B.Y + B.H / 2 + (g - (r - 1) / 2) * z * 1.14 + z * 0.05); } x.textBaseline = 'alphabetic';
  }
  function racconto(o) {
    var k = fondo(o), x = k.x, y = 330; aCapo(x, o.titolo, 150, 900, W - 160).forEach(function (t) { text(x, t, 76, y + 90, { px: 150, w: 900, color: o.i, max: W - 160 }); y += 150; });
    y += 40; o.dati.forEach(function (d, i) { var X = 80 + (i % 2) * 470, Y = y + Math.floor(i / 2) * 270; x.globalAlpha = 0.15; rr(x, X, Y, 450, 246, 46, o.i); x.globalAlpha = 1; text(x, d[0], X + 40, Y + 72, { px: 38, w: 650, color: o.i, max: 370 }); text(x, d[1], X + 38, Y + 176, { px: 88, w: 900, color: o.i, max: 374 }); });
    y += Math.ceil(o.dati.length / 2) * 270 + 20;
    [o.tipo ? o.tipo.emoji + '  ' + o.tipo.nome : '', o.primo ? 'Esercizio n. 1: ' + o.primo : ''].filter(Boolean).forEach(function (t, i, l) { font(x, 54, 800); var w = Math.min(W - 160, x.measureText(t).width + 90); rr(x, 80, y, w, 116, 58, l.length > 1 && !i ? '#fff' : o.acc); text(x, t, 125, y + 77, { px: 54, w: 800, color: '#2A1000', max: w - 90 }); y += 140; });
    deliver(k.c, o.file, o.titolo + ' su GymJourney');
  }
  return { duel: duel, session: session, scena: scena, racconto: racconto, prs: prsOf };
})();
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-share-duel]');
  if (b) { e.preventDefault(); var peerImg = document.querySelector('.gg-player-peer img'); GJShare.duel({ own: +b.dataset.own || 0, peerPts: +b.dataset.peerPts || 0, ownDays: b.dataset.ownDays, peerDays: b.dataset.peerDays, peer: b.dataset.peer, period: b.dataset.period, result: b.dataset.result, team: b.dataset.team !== '' ? +b.dataset.team : null, peerSrc: peerImg ? peerImg.src : null }); return; }
  var s = e.target.closest('[data-share-sess]');
  if (s) { e.preventDefault(); var w = state.workouts.get(s.dataset.shareSess); if (w) GJShare.session(Object.assign({ id: s.dataset.shareSess }, w)); }
});

