/* ---------- impostazioni ---------- */

/* ---------- grafica: utilità ---------- */
var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
var HEX = { accent: '#0A84FF', kcal: '#FA114F', prot: '#A6FF00', carb: '#FF9F0A', fat: '#BF5AF2', steps: '#00E0FF', sleep: '#5E5CE6', good: '#30D158', warn: '#FFD60A', under: '#40C4FF', reg: '#A99BFF' };
var DOWL = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function countTo(node, value, dec, fmtFn) {
  fmtFn = fmtFn || function (v) { return fmt(v, dec); };
  if (value == null || isNaN(value)) { node.textContent = '—'; node.dataset.v = ''; node._cid = (node._cid || 0) + 1; return; }
  var prev = node.dataset.v ? +node.dataset.v : null;
  if (prev === value) { node.textContent = fmtFn(value); return; }
  node.dataset.v = value;
  if (RM) { node.textContent = fmtFn(value); return; }
  var from = prev == null ? value * 0.82 : prev, t0 = performance.now(), dur = prev == null ? 1400 : 700, id = (node._cid = (node._cid || 0) + 1);
  (function step(now) {
    if (node._cid !== id) return;
    var t = Math.min(1, (now - t0) / dur);
    node.textContent = fmtFn(from + (value - from) * easeOut(t));
    if (t < 1) requestAnimationFrame(step);
  })(t0);
}
function smoothPath(p) {
  if (!p.length) return '';
  var f = function (v) { return v.toFixed(1); };
  if (p.length < 3) return 'M' + p.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join(' L');
  var d = 'M' + f(p[0][0]) + ' ' + f(p[0][1]);
  for (var i = 0; i < p.length - 1; i++) {
    var p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    d += ' C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(f).join(' ');
  }
  return d;
}
/* una finestra prende il colore della sezione da cui nasce */
function tingi(el, da) {
  if (!el) return;
  if (!da || !da.closest || da === document.body) da = $$('main > section').filter(function (x) { return !x.hidden; })[0]; if (!da) return;
  var s = getComputedStyle(da); el.classList.add('tinta');
  ['--tinta', '--su-tinta', '--btn', '--g-a', '--g-b', '--g-c', '--g-2', '--g-3', '--g-4'].forEach(function (k) { var v = s.getPropertyValue(k).trim(); if (v) el.style.setProperty(k, v); });
}
function chartW(svg) {
  var w = svg.clientWidth || (svg.parentNode && svg.parentNode.clientWidth) || 0;
  return w ? Math.round(Math.max(280, Math.min(1500, w))) : 720;
}
function gradDef(svg, id, hex, top) {
  var defs = el('defs'), lg = el('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
  lg.appendChild(el('stop', { offset: '0%', 'stop-color': hex, 'stop-opacity': top }));
  lg.appendChild(el('stop', { offset: '100%', 'stop-color': hex, 'stop-opacity': 0 }));
  defs.appendChild(lg); svg.appendChild(defs);
}
function moveInd() {
  var b = $('.tab[aria-selected="true"]'), ind = $('.ind');
  if (!b || !ind) return;
  ind.style.width = b.offsetWidth + 'px';
  ind.style.transform = 'translateX(' + b.offsetLeft + 'px)';
}
function show(tab) {
  var changed = state.tab !== tab, prevTab = state.tab;
  state.tab = tab;
  $$('.tab').forEach(function (b) { b.setAttribute('aria-selected', (' ' + (b.dataset.group || b.dataset.tab) + ' ').indexOf(' ' + tab + ' ') >= 0 ? 'true' : 'false'); });
  $$('.segbar button[data-sub]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.sub === tab ? 'true' : 'false'); });
  var PT = { amici: 'Amici', diario: 'Progressi', allenamenti: 'Allenamenti', corpo: 'Allenamenti', correzioni: 'Allenamenti', ricette: 'Ricette', regole: 'Profilo', dati: 'Profilo' };
  $('#h-greet').hidden = tab !== 'oggi'; if ($('#h-fresh')) $('#h-fresh').hidden = tab !== 'oggi'; $('#h-page').hidden = tab === 'oggi'; $('#h-page').textContent = PT[tab] || '';
  $$('main > section').forEach(function (s) { s.hidden = s.id !== 'tab-' + tab; });
  var sec = $('#tab-' + tab), order = ['oggi', 'diario', 'allenamenti', 'corpo', 'correzioni', 'ricette', 'amici', 'dati', 'regole'];
  if (changed && sec) { sec.style.setProperty('--dir', order.indexOf(tab) > order.indexOf(prevTab) ? 1 : -1); sec.classList.remove('enter'); void sec.offsetWidth; sec.classList.add('enter'); }
  moveInd();
  if (changed && prevTab) noticeToastHide();
  if (changed) renderAll();
  if (changed) { try { FX.key = ''; fxTheme(tab); setTimeout(fxPick, 700); } catch (e) {} }
  try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  try { window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
}
function setSync(cls, short, detail) {
  var p = $('#sync-pill'), t = String(short).replace(/^Drive · /, '');
  var busy = /…$/.test(t);
  if (/^\d\d:\d\d$/.test(t)) t = 'Aggiornato alle ' + t; else t = cap(t);
  p.className = 'sync' + (busy ? ' busy' : cls ? ' ' + cls : '');
  p.textContent = t;
  $('#sync-detail').textContent = detail || t;
}

/* ---------- grafici ---------- */
function hover(svg, vb, items, guide, yTop, yBot) {
  var box = svg.parentNode, tip = box && box.querySelector ? box.querySelector('.tip') : null;
  function at(ev) {
    if (!items.length) return;
    var r = svg.getBoundingClientRect();
    var x = (ev.clientX - r.left) / r.width * vb.w;
    var best = items[0], bd = 1e9;
    items.forEach(function (it) { var dd = Math.abs(it.x - x); if (dd < bd) { bd = dd; best = it; } });
    guide.setAttribute('x1', best.x); guide.setAttribute('x2', best.x);
    guide.setAttribute('y1', yTop); guide.setAttribute('y2', yBot);
    guide.style.opacity = '.45';
    if (tip) {
      var parts = String(best.text).split(' · ');
      tip.innerHTML = '<b>' + esc(parts[0]) + '</b>' + parts.slice(1).map(esc).join('<br>');
      var bw = box.clientWidth, tw = tip.offsetWidth, px = best.x / vb.w * bw;
      px = Math.max(tw / 2 + 4, Math.min(bw - tw / 2 - 4, px));
      var py = (best.y != null ? best.y : yTop + 30) / vb.h * r.height;
      tip.style.left = px + 'px'; tip.style.top = Math.max(py, 40) + 'px';
      tip.classList.add('on');
    }
  }
  function out() { guide.style.opacity = '0'; if (tip) tip.classList.remove('on'); }
  svg.onpointermove = at; svg.onpointerdown = at; svg.onpointerleave = out;
}


/* ---------- intestazione ed eroe ---------- */

var RINGS = [{ k: 'kcal', c: HEX.kcal, r: 92 }, { k: 'protein', c: HEX.prot, r: 78 }, { k: 'carbs', c: HEX.carb, r: 64 }, { k: 'fat', c: HEX.fat, r: 50 }, { k: 'steps', c: HEX.steps, r: 36 }];
function ringDay() { var t = todayStr(); if (state.ringBase !== t) { state.ringBase = t; state.ringSel = t; } if (!state.ringSel || state.ringSel > t) state.ringSel = t; return state.ringSel; }
function ringFirst() { var l = dayList(), f = S().startDate || todayStr(); if (l.length && l[0] < f) f = l[0]; return f; }
function ringGo(n) { var t = todayStr(), d = addDays(ringDay(), n); if (d > t) d = t; if (d < ringFirst()) d = ringFirst(); state.ringSel = d; state.ringAnim = n; renderRings(); tmRefresh(true); }
/* ---------- domani sulla bilancia ---------- */
/* il riquadro segue il giorno scelto con le freccette in «La tua giornata» (state.ringSel): oggi mostra il mattino dopo l'ultimo giorno
   con le calorie, un giorno passato mostra la previsione per quella mattina, rifatta come la sera prima, e il confronto con la sua pesata */
/* «Dove ci aspettavamo la bilancia» è stato tolto: niente da aggiornare */
function tmRefresh() {}
function renderRings() {
  var svg = $('#rings');
  if (!svg.dataset.init) {
    svg.dataset.init = '1';
    RINGS.forEach(function (R) {
      var C = 2 * Math.PI * R.r;
      var tk = el('circle', { class: 'trk', cx: 100, cy: 100, r: R.r, 'stroke-width': 11 }); tk.style.stroke = R.c; svg.appendChild(tk);
      var p = el('circle', { class: 'prg', id: 'ring-' + R.k, cx: 100, cy: 100, r: R.r, 'stroke-width': 11, stroke: R.c, 'stroke-dasharray': C.toFixed(2), transform: 'rotate(-90 100 100)' });
      p.style.strokeDashoffset = C.toFixed(2); p.style.setProperty('--C', C.toFixed(2)); p.style.setProperty('--rc', R.c);
      p.style.filter = 'drop-shadow(0 0 5px ' + R.c + '77)';
      svg.appendChild(p);
    });
    $('#rg-prev').addEventListener('click', function () { ringGo(-1); });
    $('#rg-next').addEventListener('click', function () { ringGo(1); });
    var card = $('.rings-card'), x0 = null, y0 = null;
    card.addEventListener('touchstart', function (e) { var p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; }, { passive: true });
    card.addEventListener('touchend', function (e) {
      if (x0 == null) return; var p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) ringGo(dx < 0 ? 1 : -1);
    }, { passive: true });
    $('#r-note').addEventListener('click', function (e) { var b = e.target.closest('[data-ringday]'); if (!b) return; state.ringSel = b.dataset.ringday; renderRings(); tmRefresh(true); });
    var lg = $('#ring-legend');
    lg.addEventListener('click', function (e) {
      var m = e.target.closest('[data-rm]'); if (m) { rchMode(m.dataset.rm); return; }
      if (e.target.closest('.rch-x')) { rchClose(); return; }
      if (e.target.closest('.rch')) return;
      var r = e.target.closest('.rl[data-rk]'); if (r) rchToggle(r.dataset.rk);
    });
    lg.addEventListener('keydown', function (e) {
      var r = e.target.closest ? e.target.closest('.rl[data-rk]') : null;
      if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rchToggle(r.dataset.rk); }
    });
  }
  var day = ringDay(), s = dayS(day), d = state.days.get(day) || {}, t = todayStr();
  var k = d.kcal || 0, p = d.protein || 0, cb = d.carbs || 0, ft = d.fat || 0, st = d.steps || 0;
  var sl = d.sleepH || 0, slG = s.sleepGoal || 8;
  var vals = { kcal: [k, s.kcalMax], protein: [p, s.protein], carbs: [cb, s.carbs], fat: [ft, s.fat], steps: [st, s.stepsMin], sleep: [sl, slG] };
  requestAnimationFrame(function () {
    RINGS.forEach(function (R) {
      var C = 2 * Math.PI * R.r, v = vals[R.k], f = v[1] > 0 ? clamp01(v[0] / v[1]) : 0;
      $('#ring-' + R.k).style.strokeDashoffset = (C * (1 - f)).toFixed(2);
      $('#ring-' + R.k).classList.toggle('full', f >= 1);
    });
  });
  var isT = day === t, ago = diffDays(day, t);
  $('#r-day').innerHTML = '<b>' + (isT ? 'Oggi' : ago === 1 ? 'Ieri' : cap(DOWL[(parseD(day).getDay() + 6) % 7])) + '</b><span>' + (isT || ago === 1 ? cap(DOWL[(parseD(day).getDay() + 6) % 7]) + ' ' : '') + fmtDay(day) + (!isT && ago > 1 ? ', ' + ago + ' giorni fa' : '') + '</span>';
  $('#rg-next').disabled = isT;
  $('#rg-prev').disabled = day <= ringFirst();
  var has = d.kcal > 0 || d.steps > 0 || d.protein > 0;
  var prev = dayList().filter(function (x) { var v = state.days.get(x); return x < day && (v.kcal > 0 || v.steps > 0); }).pop();
  var w0 = Array.from(state.workouts.values()).filter(function (w) { return w.date === day; }), note = '';
  if (!has) note = '<div class="rday-empty">' + (isT ? 'Non hai ancora inserito i dati di oggi: tocca «Inserisci i dati di oggi».' : 'Nessun dato per questo giorno.') + (isT && prev ? ' <button type="button" class="linkbtn small" data-ringday="' + prev + '">Vedi il ' + fmtShort(prev) + '</button>' : '') + '</div>';
  else note = '<div class="rday-chips">' + (d.weight > 0 ? '<span class="chip day-chip day-weight">' + tkn('peso', 'Peso ' + fmt(d.weight, 1) + ' kg') + '</span>' : '') + '<span class="chip day-chip ' + (w0.length ? 'day-training' : 'day-rest') + '">' + (w0.length ? tkn('allen', w0.map(function (w) { return GROUP[wGroup(w)].s + ' · ' + esc(w.title); }).join(', ')) : 'Riposo') + '</span>' + '</div>';
  if (!isT) note += '<button type="button" class="linkbtn small rday-back" data-ringday="' + t + '">Torna a oggi</button>';
  $('#r-note').innerHTML = note;
  var none = 'Nessun dato';
  var ks = kcalStatus(k, day), kr = kRange(day);
  var kTxt = ks === 'ok' ? (kr.fixed ? 'Nell’obiettivo' : 'Nel range') : ks === 'over' ? 'Sopra di ' + fmt(k - s.kcalMax, 0) + ' kcal' : k > 0 ? 'Sotto di ' + fmt(s.kcalMin - k, 0) + ' kcal' : none;
  var gTxt = function (v, tg, over) { return !(v > 0) ? none : v >= tg ? (over && v > tg * over ? 'Sopra di ' + fmt(v - tg, 0) + ' g' : 'Obiettivo raggiunto') : v >= tg * 0.95 ? 'Ci sei quasi, mancano ' + fmt(tg - v, 0) + ' g' : 'Mancano ' + fmt(tg - v, 0) + ' g'; };
  var sTxt = st >= s.stepsMin ? 'Obiettivo raggiunto' : st > 0 ? 'Mancano ' + fmt(s.stepsMin - st, 0) + ' passi' : none;
  var pc = function (a, b) { return b > 0 ? Math.min(100, a / b * 100).toFixed(1) + '%' : '0%'; }, PCT = { Calorie: pc(k, s.kcalMax), Proteine: pc(p, s.protein), Carboidrati: pc(cb, s.carbs), Grassi: pc(ft, s.fat), Passi: pc(st, s.stepsMin), Sonno: pc(sl, slG) };
  var KEYS = { Calorie: 'kcal', Proteine: 'protein', Carboidrati: 'carbs', Grassi: 'fat', Passi: 'steps', Sonno: 'sleep' }, rows = [];
  /* ogni voce apre il suo grafico dell'andamento, dentro la scheda, subito sotto la sua riga */
  var row = function (c, name, v, tgt, txt, cls) { var kk = KEYS[name], on = state.rch === kk; rows.push('<div class="rl clk' + (on ? ' on' : '') + '" data-rk="' + kk + '" role="button" tabindex="0" aria-expanded="' + (on ? 'true' : 'false') + '" aria-label="' + name + ': apri il grafico dell\'andamento" style="--c:' + c + ';--p:' + PCT[name] + '"><i></i><div><div class="rl-top"><span class="t">' + name + '</span><span class="v"><b>' + v + '</b> / ' + tgt + '</span></div><div class="s ' + (cls || '') + '">' + txt + '</div></div><span class="rl-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 19V12M10 19V6M15 19v-9M20 19V9"/></svg></span></div>'); return ''; };
  var legHTML =
    row(HEX.kcal, 'Calorie', k > 0 ? fmt(k, 0) : '—', kr.label, kTxt, ks === 'ok' ? 'ok' : ks === 'over' ? 'hi' : '')
    + row(HEX.prot, 'Proteine', p > 0 ? fmt(p, 0) : '—', fmt(s.protein, 0) + ' g', gTxt(p, s.protein), p >= s.protein * 0.95 ? 'ok' : '')
    + row(HEX.carb, 'Carboidrati', cb > 0 ? fmt(cb, 0) : '—', fmt(s.carbs, 0) + ' g', gTxt(cb, s.carbs, 1.15), cb > s.carbs * 1.15 ? 'hi' : cb >= s.carbs * 0.95 ? 'ok' : '')
    + row(HEX.fat, 'Grassi', ft > 0 ? fmt(ft, 0) : '—', fmt(s.fat, 0) + ' g', gTxt(ft, s.fat, 1.25), ft > s.fat * 1.25 ? 'hi' : ft > 0 && ft < s.fat * 0.6 ? 'lo' : ft >= s.fat * 0.95 ? 'ok' : '')
    + row(HEX.steps, 'Passi', st > 0 ? fmt(st, 0) : '—', fmt(s.stepsMin, 0), sTxt, st >= s.stepsMin ? 'ok' : '');
  /* il grafico aperto va dopo la coppia di voci che contiene quella toccata (due per riga) */
  var ki = ['kcal', 'protein', 'carbs', 'fat', 'steps'].indexOf(state.rch);
  if (ki >= 0) rows.splice(Math.min(rows.length, (Math.floor(ki / 2) + 1) * 2), 0, rchShell(state.rch));
  $('#ring-legend').innerHTML = legHTML + rows.join('');
  if (ki >= 0) rchFill(state.rchOpening);
  if (state.ringFresh || state.ringAnim) { state.ringFresh = false; countUpIn($('#ring-legend')); }
  if (state.ringAnim) { var w = $('.rings-wrap'); w.classList.remove('swap'); void w.offsetWidth; w.classList.add('swap'); state.ringAnim = 0; }
}

/* ---------- grafico dell'andamento di ogni voce della giornata ---------- */
var RCH_META = {
  kcal: { n: 'Calorie', hex: HEX.kcal, u: 'kcal' }, protein: { n: 'Proteine', hex: HEX.prot, u: 'g' }, carbs: { n: 'Carboidrati', hex: HEX.carb, u: 'g' },
  fat: { n: 'Grassi', hex: HEX.fat, u: 'g' }, steps: { n: 'Passi', hex: HEX.steps, u: 'passi' }, sleep: { n: 'Sonno', hex: HEX.sleep, u: 'h' }
};
var DOWS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
function dowS(d) { return DOWS[(parseD(d).getDay() + 6) % 7]; }
function rchVal(k, d) { var v = state.days.get(d); if (!v) return null; var x = k === 'sleep' ? v.sleepH : v[k]; return x > 0 ? x : null; }
/* stato di un giorno: le stesse regole dei colori nella legenda (ok = nell’obiettivo, hi = troppo, lo = troppo poco, un = sotto) */
function rchStatus(k, v, d) {
  var s = d ? dayS(d) : S(); if (!(v > 0)) return 'none';
  if (k === 'kcal') { var st = kcalStatus(v, d); return st === 'ok' ? 'ok' : st === 'over' ? 'hi' : 'un'; }
  if (k === 'protein') return v >= s.protein * 0.95 ? 'ok' : 'un';
  if (k === 'carbs') return v > s.carbs * 1.15 ? 'hi' : v >= s.carbs * 0.95 ? 'ok' : 'un';
  if (k === 'fat') return v > s.fat * 1.25 ? 'hi' : v < s.fat * 0.6 ? 'lo' : v >= s.fat * 0.95 ? 'ok' : 'un';
  if (k === 'steps') return v >= s.stepsMin ? 'ok' : 'un';
  var g = s.sleepGoal || 8; return v >= g * 0.95 ? 'ok' : v < 6 ? 'lo' : 'un';
}
function rchFmt(k, v) { return k === 'sleep' ? fmtH(v) : fmt(v, 0); }
function rchUnit(k, v) { return k === 'sleep' ? fmtH(v) + ' h' : k === 'steps' ? fmt(v, 0) + ' passi' : fmt(v, 0) + ' ' + RCH_META[k].u; }
/* il periodo segue il giorno scelto con le freccette: la sua settimana (lunedì–domenica), il suo mese, o tutto il percorso */
function rchRange(mode) {
  var R = ringDay(), t = todayStr(), from, to;
  if (mode === 'm') { var p = parseD(R); from = ymd(new Date(p.getFullYear(), p.getMonth(), 1)); to = ymd(new Date(p.getFullYear(), p.getMonth() + 1, 0)); }
  else if (mode === 'a') { from = ringFirst(); to = t; }
  else { from = addDays(R, -((parseD(R).getDay() + 6) % 7)); to = addDays(from, 6); }
  var dates = []; for (var d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  return { from: from, to: to, dates: dates, R: R, t: t, cur: t >= from && t <= to };
}
function rchShell(k) {
  var M = RCH_META[k], mode = state.rchMode || 'w', open = !state.rchOpening;
  var segB = function (v, l) { return '<button type="button" data-rm="' + v + '" aria-pressed="' + (mode === v ? 'true' : 'false') + '">' + l + '</button>'; };
  return '<section class="rch" data-rk="' + k + '" style="--c:' + M.hex + '" aria-label="Andamento: ' + M.n + '"><div class="rc-box' + (open ? ' open' : '') + '"><div class="rc-in"><div class="rch-in">'
    + '<div class="rch-h"><span class="rch-dot"></span><div class="rch-t"><b>' + M.n + '</b><span class="rch-p"></span></div><button type="button" class="rch-x" aria-label="Chiudi il grafico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
    + '<div class="seg rch-seg" role="group" aria-label="Periodo del grafico">' + segB('w', 'Settimana') + segB('m', 'Mese') + segB('a', 'Dall\'inizio') + '</div>'
    + '<div class="chart-box"><svg id="rch-chart" class="chart" role="img" aria-label="' + M.n + ' giorno per giorno"></svg><div class="tip"></div></div>'
    + '<div class="rch-st"></div><div class="legend rch-leg"></div><p class="rch-note"></p></div></div></div></section>';
}
function rchToggle(k) {
  if (state.rch === k) { rchClose(); return; }
  state.rch = k; state.rchOpening = true; state.rchGrow = true;
  if (!state.rchMode) { try { state.rchMode = localStorage.getItem('ml-rchmode') || 'w'; } catch (e) { state.rchMode = 'w'; } }
  renderRings(); state.rchOpening = false;
}
function rchClose() {
  var sec = $('.rch'); state.rch = null;
  $$('#ring-legend .rl.on').forEach(function (r) { r.classList.remove('on'); r.setAttribute('aria-expanded', 'false'); });
  if (!sec) return;
  var box = sec.querySelector('.rc-box'); if (box) box.classList.remove('open');
  setTimeout(function () { if (!state.rch && sec.parentNode) sec.parentNode.removeChild(sec); }, RM ? 0 : 620);
}
function rchMode(m) {
  state.rchMode = m; state.rchGrow = true; try { localStorage.setItem('ml-rchmode', m); } catch (e) {}
  rchFill(false);
}
/* riempie il grafico aperto: titolo del periodo, barre, numeri sotto, legenda */
function rchFill(opening) {
  var sec = $('.rch'), k = state.rch; if (!sec || !k) return;
  var s = S(), M = RCH_META[k], mode = state.rchMode || 'w', P = rchRange(mode), t = P.t;
  $$('[data-rm]', sec).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.rm === mode ? 'true' : 'false'); });
  var p0 = parseD(P.from), p1 = parseD(P.to), sameM = p0.getMonth() === p1.getMonth();
  var wkN = Math.floor(diffDays(s.startDate, P.from) / 7) + 1;
  var per = mode === 'w' ? (P.cur ? 'Settimana in corso' : wkN >= 1 ? 'Settimana ' + wkN : 'Settimana') + ', ' + (sameM ? p0.getDate() + '–' + p1.getDate() + ' ' + MESI_L[p1.getMonth()] : fmtDay(P.from) + ' – ' + fmtDay(P.to))
    : mode === 'm' ? cap(MESI_L[p0.getMonth()]) + (P.cur ? ', mese in corso' : ' ' + p0.getFullYear())
    : '' + alD('Dal', P.from) + ' a oggi, ' + P.dates.length + ' giorni';
  $('.rch-p', sec).textContent = per;
  /* numeri del periodo: solo i giorni fino a oggi */
  var past = P.dates.filter(function (d) { return d <= t; }), withV = past.filter(function (d) { return rchVal(k, d) != null; });
  var vals = withV.map(function (d) { return rchVal(k, d); }), n = vals.length, avg = n ? mean(vals) : null;
  var okN = withV.filter(function (d) { return rchStatus(k, rchVal(k, d), d) === 'ok'; }).length;
  var cell = function (l, v, sub) { return '<div><small>' + l + '</small><b>' + v + '</b><span>' + sub + '</span></div>'; };
  var third = '';
  if (n) {
    if (k === 'kcal') { var bls = withV.map(balOf).filter(Boolean), bal = bls.reduce(function (a, b) { return a + b.v; }, 0); third = bls.length ? cell('Bilancio', sgn(Math.round(bal), 0), 'kcal su ' + bls.length + (bls.length === 1 ? ' giornata completa' : ' giornate complete') + ', circa ' + sgn(rnd(bal / KCAL_KG, 2), 2) + ' kg') : cell('Bilancio', '—', 'nessuna giornata completa nel periodo'); }
    else if (k === 'protein') {
      var wsP = past.map(function (d) { var v = state.days.get(d); return v && v.weight > 0 ? v.weight : null; }).filter(function (x) { return x != null; }), NWp = weightNow();
      var wRef = wsP.length ? mean(wsP) : NWp ? NWp.w : null;
      third = wRef ? cell('Per kg di peso', fmt(avg / wRef, 2) + ' g', 'media ÷ ' + fmt(wRef, 1) + ' kg' + (wsP.length ? ', le pesate del periodo' : ', il peso adesso')) : '';
    }
    else if (k === 'steps') { var tot = vals.reduce(function (a, b) { return a + b; }, 0), km = tot * 0.415 * (s.heightCm || 167) / 100 / 1000; third = cell('Totale', fmt(tot, 0), 'passi, circa ' + fmt(km, 0) + ' km'); }
    else {
      var lowB = k === 'sleep', bi = 0; vals.forEach(function (v, i) { if (lowB ? v < vals[bi] : v > vals[bi]) bi = i; });
      third = cell(lowB ? 'Notte più corta' : 'Giorno più alto', rchFmt(k, vals[bi]) + (k === 'sleep' ? '' : ' g'), dowS(withV[bi]) + ' ' + fmtShort(withV[bi]));
    }
  }
  var avgTxt = avg == null ? '—' : k === 'sleep' ? fmtH(avg) : fmt(avg, 0) + (k === 'protein' || k === 'carbs' || k === 'fat' ? ' g' : '');
  $('.rch-st', sec).innerHTML = cell('Media', avgTxt, n ? 'su ' + n + (n === 1 ? ' giorno' : ' giorni') + ' con dati' : 'nessun dato nel periodo')
    + cell('Nell’obiettivo', n ? okN + ' su ' + n : '—', n ? 'giorni' : '') + third;
  /* legenda: solo i colori che questa voce può avere */
  var sg = s.sleepGoal || 8, KR = kRange();
  var LG = {
    kcal: [['ok', 'Nell’obiettivo (' + KR.label + ')'], ['un', 'Sotto'], ['hi', 'Sopra']],
    protein: [['ok', 'Obiettivo raggiunto (almeno ' + fmt(s.protein * 0.95, 0) + ' g)'], ['un', 'Sotto']],
    carbs: [['ok', 'Nell’obiettivo (' + fmt(s.carbs * 0.95, 0) + '–' + fmt(s.carbs * 1.15, 0) + ' g)'], ['un', 'Sotto'], ['hi', 'Sopra']],
    fat: [['ok', 'Nell’obiettivo (' + fmt(s.fat * 0.95, 0) + '–' + fmt(s.fat * 1.25, 0) + ' g)'], ['un', 'Sotto'], ['hi', 'Sopra'], ['lo', 'Troppo pochi (sotto ' + fmt(s.fat * 0.6, 0) + ' g)']],
    steps: [['ok', 'Obiettivo raggiunto (' + fmt(s.stepsMin, 0) + ')'], ['un', 'Sotto']],
    sleep: [['ok', 'Obiettivo (almeno ' + fmtH(sg * 0.95) + ')'], ['un', 'Sotto'], ['lo', 'Meno di 6 ore']]
  }[k];
  var swc = function (st) { return st === 'hi' ? HEX.warn : M.hex; };
  $('.rch-leg', sec).innerHTML = LG.map(function (x) { return '<span><i class="lg-' + x[0] + '" style="--sw:' + swc(x[0]) + '"></i>' + x[1] + '</span>'; }).join('')
    + '<span><i style="background:var(--good);height:3px;border-radius:2px;vertical-align:3px"></i>Obiettivo</span>'
    + (k === 'kcal' ? '<span><i style="background:none;border-top:2px dashed var(--ink-3);height:0;border-radius:0;vertical-align:3px"></i>Quanto consumi al giorno</span>' : '');
  var notes = [];
  var firstV = null; for (var i = 0; i < P.dates.length; i++) if (rchVal(k, P.dates[i]) != null) { firstV = P.dates[i]; break; }
  if (k === 'sleep' && mode === 'a' && firstV && firstV > P.from) notes.push('Il sonno è nel diario ' + alD('dal', firstV) + ': i giorni prima sono vuoti.');
  if (past.length > n) notes.push('Le lineette grigie sono giorni senza dati nel diario.');
  notes.push(mode === 'a' ? 'Tocca o passa sulle barre per leggere ogni giorno; la barra evidenziata è il giorno scelto in alto.' : 'Tocca o passa sulle barre per leggere ogni giorno; il periodo segue il giorno scelto con le freccette in alto.');
  $('.rch-note', sec).textContent = notes.join(' ');
  var grow = !!state.rchGrow; state.rchGrow = false;
  var draw = function () { rchChart($('#rch-chart'), k, P, grow); };
  if (opening) {
    /* apertura: la tendina scende, poi crescono le barre */
    requestAnimationFrame(function () { var b = $('.rc-box', sec); if (b) b.classList.add('open'); draw(); });
  } else draw();
}
function rchChart(svg, k, P, grow) {
  if (!svg) return;
  var s = S(), M = RCH_META[k], t = P.t, dates = P.dates, n = dates.length, W = chartW(svg), narrow = W < 520;
  var vb = { w: W, h: narrow ? 220 : 250 }, m = { l: 44, r: 12, t: 22, b: 30 };
  svg.setAttribute('viewBox', '0 0 ' + vb.w + ' ' + vb.h);
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  var vals = dates.map(function (d) { return d <= t ? rchVal(k, d) : null; }), have = vals.filter(function (v) { return v != null; });
  var KR = kRange(), sg = s.sleepGoal || 8;
  /* obiettivo: linea verde (e fascia verde dove il target è un intervallo), con il numero sull'asse */
  var tg = { kcal: s.kcalMin, protein: s.protein, carbs: s.carbs, fat: s.fat, steps: s.stepsMin, sleep: sg }[k];
  var band = k === 'kcal' ? [KR.lo, KR.hi] : k === 'carbs' ? [s.carbs * 0.95, s.carbs * 1.15] : k === 'fat' ? [s.fat * 0.95, s.fat * 1.25] : null;
  var tgLines = k === 'kcal' && !KR.fixed ? [s.kcalMin, s.kcalMax] : [tg];
  /* fabbisogno della settimana (solo calorie): un tratto per ogni settimana, alla sua altezza */
  var segs = [];
  if (k === 'kcal') dates.forEach(function (d, i) { if (d > t) return; var v = Math.round(tdeeForDate(d)), L = segs[segs.length - 1]; if (L && L.v === v && L.i1 === i - 1) L.i1 = i; else segs.push({ v: v, i0: i, i1: i }); });
  /* scala: i giorni molto fuori misura (gli sgarri) vengono tagliati in alto con il valore scritto sopra, così gli altri restano leggibili */
  var sorted = have.slice().sort(function (a, b) { return a - b; }), q75 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75))] : tg;
  var top = Math.max(tg * 1.15, band ? band[1] * 1.1 : 0, sorted.length ? sorted[sorted.length - 1] : 0);
  var cap = Math.max(tg * 1.35, band ? band[1] * 1.1 : 0, q75 * 1.6); segs.forEach(function (g) { cap = Math.max(cap, g.v * 1.1); });
  var ymax = Math.min(top, cap); segs.forEach(function (g) { ymax = Math.max(ymax, g.v * 1.06); });
  var ticks = niceTicks(0, ymax, 4), hi = ticks[ticks.length - 1];
  var ys = function (v) { return m.t + (1 - Math.min(v, hi) / hi) * (vb.h - m.t - m.b); };
  var ax = function (v) { return k === 'sleep' ? fmt(v, 0) + 'h' : k === 'steps' && v >= 1000 ? fmt(v / 1000, v % 1000 ? 1 : 0) + 'k' : fmt(v, 0); };
  var tgy = tgLines.map(ys);
  var rRuns = targetRuns(dates, function (d) { var sd = dayS(d), kd = kRange(d), tv = { kcal: sd.kcalMin, protein: sd.protein, carbs: sd.carbs, fat: sd.fat, steps: sd.stepsMin, sleep: sg }[k]; if (!(tv > 0)) return null; return { lines: k === 'kcal' && !kd.fixed ? [sd.kcalMin, sd.kcalMax] : [tv], band: k === 'kcal' ? [kd.lo, kd.hi] : k === 'carbs' ? [sd.carbs * 0.95, sd.carbs * 1.15] : k === 'fat' ? [sd.fat * 0.95, sd.fat * 1.25] : null }; });
  if (rRuns.length < 2) rRuns = null;
  ticks.forEach(function (tk) {
    svg.appendChild(el('line', { class: 'grid', x1: m.l, x2: vb.w - m.r, y1: ys(tk), y2: ys(tk) }));
    if (!tgy.some(function (y) { return Math.abs(y - ys(tk)) < 16; })) svg.appendChild(el('text', { x: m.l - 8, y: ys(tk) + 4, 'text-anchor': 'end' }, ax(tk)));
  });
  var slot = (vb.w - m.l - m.r) / n, bw = Math.max(2, Math.min(slot * 0.62, 30));
  /* il giorno scelto in alto: colonna evidenziata */
  var si = dates.indexOf(P.R);
  if (si >= 0) svg.appendChild(el('rect', { class: 'rch-sel', x: m.l + slot * si + 1, y: m.t - 4, width: Math.max(2, slot - 2), height: vb.h - m.t - m.b + 4, rx: Math.min(8, slot / 2) }));
  if (band && !rRuns) svg.appendChild(el('rect', { class: 'band', x: m.l, width: vb.w - m.l - m.r, y: ys(band[1]), height: Math.max(1, ys(band[0]) - ys(band[1])), rx: 3 }));
  var defs = el('defs');
  [['ok', M.hex, 1, .5], ['un', M.hex, .42, .12], ['hi', HEX.warn, 1, .45], ['lo', '#FF7A85', 1, .45]].forEach(function (g) {
    var lg = el('linearGradient', { id: 'rchg-' + g[0], x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(el('stop', { offset: '0%', 'stop-color': g[1], 'stop-opacity': g[2] }));
    lg.appendChild(el('stop', { offset: '100%', 'stop-color': g[1], 'stop-opacity': g[3] }));
    defs.appendChild(lg);
  });
  svg.appendChild(defs);
  var clip = [], items = [], lblEvery = n <= 7 ? 1 : n <= 31 ? 7 : Math.max(7, Math.ceil(n / (narrow ? 5 : 8) / 7) * 7), y0 = ys(0);
  var sk = function (v) { return k === 'kcal' || k === 'steps' ? (v >= 10000 ? fmt(v / 1000, 0) : fmt(v / 1000, 1)) + 'k' : fmt(v, 0); };
  dates.forEach(function (d, i) {
    var v = vals[i], cx = m.l + slot * i + slot / 2, st = rchStatus(k, v, d);
    if (v != null) {
      var r = el('rect', { class: 'bar' + (grow && !RM ? ' grow' : ''), x: cx - bw / 2, y: ys(v), width: bw, height: Math.max(2, y0 - ys(v)), rx: Math.min(bw / 2, 6), fill: 'url(#rchg-' + (st === 'lo' ? 'un' : st) + ')' });
      if (grow && !RM) r.style.animationDelay = Math.min(i * (n > 14 ? 14 : 45), 700) + 'ms';
      svg.appendChild(r);
      if (st === 'lo') { var cp = el('rect', { class: 'rch-lo' + (grow && !RM ? ' fadein2' : ''), x: cx - bw / 2, y: ys(v) - 1, width: bw, height: 3.5, rx: 1.75 }); if (grow && !RM) cp.style.animationDelay = (Math.min(i * (n > 14 ? 14 : 45), 700) + 600) + 'ms'; svg.appendChild(cp); }
      if (v > hi) clip.push({ x: cx, v: v, c: st === 'hi' ? HEX.warn : M.hex });
    } else if (d <= t) svg.appendChild(el('rect', { class: 'rch-nd', x: cx - Math.max(1.5, bw / 2), y: y0 - 3, width: Math.max(3, bw), height: 3, rx: 1.5 }));
    /* testo del giorno, come nella legenda */
    var txt = !(v != null) ? (d > t ? 'Giorno che deve ancora arrivare' : 'Nessun dato nel diario') : rchUnit(k, v) + ' · ' + rchTipTxt(k, v, d);
    items.push({ x: cx, y: v != null ? ys(v) : y0, text: dowS(d) + ' ' + fmtShort(d) + (d === t ? ', oggi' : '') + ' · ' + txt });
    if (i % lblEvery === 0) svg.appendChild(el('text', { x: cx, y: vb.h - 8, 'text-anchor': n <= 7 ? 'middle' : i === 0 ? 'start' : 'middle', class: i === si ? 'rch-xs' : '' }, n <= 7 ? (d === t ? 'Oggi' : dowS(d) + ' ' + parseD(d).getDate()) : fmtShort(d)));
  });
  /* valori dei giorni tagliati in alto: prima i più grandi, saltando quelli che si sovrapporrebbero (restano nel tocco sulla barra) */
  var placed = [];
  clip.sort(function (a, b) { return b.v - a.v; }).forEach(function (c) {
    if (placed.some(function (x) { return Math.abs(x - c.x) < 27; })) return; placed.push(c.x);
    svg.appendChild(el('text', { x: Math.max(m.l + 10, Math.min(vb.w - m.r - 10, c.x)), y: m.t - 8, 'text-anchor': 'middle', style: 'fill:' + c.c + ';font-weight:600;font-size:12px' }, sk(c.v)));
  });
  segs.forEach(function (g) {
    var xa = m.l + slot * g.i0 + 2, xb = m.l + slot * (g.i1 + 1) - 2, y = ys(g.v);
    svg.appendChild(el('line', { class: 'l-target', x1: xa, x2: xb, y1: y, y2: y }));
    if (xb - xa >= 34) svg.appendChild(el('text', { class: 't-week', x: (xa + xb) / 2, y: y - 7, 'text-anchor': 'middle', style: 'fill:var(--ink-2)' }, fmt(g.v, 0)));
  });
  if (rRuns) drawTargetRuns(svg, rRuns, m, slot, ys);
  tgLines.forEach(function (v, j) {
    if (!rRuns) svg.appendChild(el('line', { class: 'l-goal', x1: m.l, x2: vb.w - m.r, y1: ys(v), y2: ys(v) }));
    svg.appendChild(el('text', { class: 't-goal', x: m.l - 8, y: tgy[j] + 4, 'text-anchor': 'end' }, ax(v)));
  });
  var guide = el('line', { class: 'guide' }); svg.appendChild(guide);
  hover(svg, vb, items, guide, m.t, vb.h - m.b);
}
function rchTipTxt(k, v, d) {
  var s = dayS(d), sg = s.sleepGoal || 8, st = rchStatus(k, v, d);
  if (k === 'kcal') { var bl = balOf(d); return (st === 'ok' ? 'Nell’obiettivo' : st === 'hi' ? 'Sopra di ' + fmt(v - s.kcalMax, 0) : 'Sotto di ' + fmt(s.kcalMin - v, 0)) + (bl ? ' · Consumo stimato ' + fmt(bl.C, 0) + ' · Bilancio ' + sgn(Math.round(bl.v), 0) : ' · Giornata non completa: niente bilancio'); }
  if (k === 'steps') return v >= s.stepsMin ? 'Obiettivo raggiunto' : 'Mancano ' + fmt(s.stepsMin - v, 0);
  if (k === 'sleep') return v >= sg ? 'Obiettivo raggiunto' : (st === 'ok' ? 'Ci sei quasi, mancano ' : 'Mancano ') + fmtH(sg - v) + (st === 'lo' ? ' · Meno di 6 ore' : '');
  var tg = s[k];
  return st === 'hi' ? 'Sopra di ' + fmt(v - tg, 0) + ' g' : v >= tg ? 'Obiettivo raggiunto' : (st === 'ok' ? 'Ci sei quasi, mancano ' : 'Mancano ') + fmt(tg - v, 0) + ' g' + (st === 'lo' ? ' · Troppo pochi' : '');
}

