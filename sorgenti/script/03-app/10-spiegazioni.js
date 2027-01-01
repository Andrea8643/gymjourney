/* ===================== spiegazioni dietro la «i»: in vista restano i numeri, i testi si aprono a richiesta ===================== */
/* Un testo che spiega (nota, didascalia, «come lo calcolo») diventa .ib-note: resta nella pagina, nascosto, e la «i»
   rotonda del suo riquadro lo sposta in un foglio che sale dal basso. Alla chiusura torna al suo posto, con i suoi
   pulsanti e i suoi id: nessun testo viene tolto o riscritto. Il riquadro di una nota è il più vicino [data-ibs]. */
var IB = { busy: false, moved: [], btn: null, timer: 0 };
var IB_NOTE = ['p.muted.small', 'p.caption', 'div.caption', '.estimate-note', '.weigh-explain', '.hero-sub', '.p2-note:not(.p2-act)',
  '.context-chip.context-note', '.context-chip.context-neutral', '.split-intro > span', '#fc-conflict', 'details[data-ibfold]',
  'details.model-note', 'details.day-energy-help', '#sum-more', '.panel > p.muted', '.in > p.muted', '.ds .s', '.k > small', '.p2-three'].join(',');
var IB_SKIP = '#ib-sheet, #tab-dati, #tab-regole, #pf-modifica, #pf-tu, #unsaved-panel, #dati-count, #body-period, .dsec[data-dsec="curiosita"], form, dialog, .modal, .dp-pop, #intro, [data-ib-keep], .pf-who, .pf-fresh, .empty, .p2-empty, .cu';
var IB_SCOPE = '[data-ibs], .panel, .hero-main, .tile';
/* nelle righe del Profilo la «i» sta nella riga stessa, accanto al valore */
function ibPfPlace() { $$('.pf-row[data-ibs] > .pf-body .ib[data-ib-auto], .pf-row[data-ibs] > .ib[data-ib-auto]').forEach(function (b) { var s = b.closest('.pf-row'), v = s && s.querySelector(':scope > summary .pf-v'); if (v) { b.classList.remove('ib-abs'); v.parentNode.insertBefore(b, v); } }); }
function ibBtn(label) { return '<button type="button" class="ib" aria-label="Spiegazione: ' + esc(label) + '" title="Spiegazione">i</button>'; }
function ibScope(el) { return el && el.closest(IB_SCOPE); }
function ibTitle(scope) {
  if (scope.dataset.ibt) return scope.dataset.ibt;
  var h = scope.querySelector('h2, h3, .hl-t, .p2-tt span'); return h ? h.textContent.trim() : 'Spiegazione';
}
/* etichetta di una nota che sta dentro un riquadrino (per esempio «Fiducia»), così nel foglio si sa a cosa si riferisce */
function ibLabel(n) {
  var box = n.parentElement && n.parentElement.closest('.k, .fc-line, .summary-metric, .hs, .weigh-value, .ds');
  if (!box) return '';
  var l = box.querySelector('strong, b, .l, h3, span'); if (!l || l.contains(n) || n.contains(l)) return '';
  return l.textContent.trim().slice(0, 60);
}
function ibHead(scope) {
  return scope.querySelector(':scope > .panel-head .ph-t, :scope > .panel-head, :scope > .ph-t, :scope > div > .ph-t, :scope > .dayhead, :scope > h2, :scope > h3, :scope > .p2-tt')
    || scope.querySelector('.panel-head .ph-t, .panel-head, .ph-t, .dayhead');
}
function ibNotes(scope) {
  return $$('.ib-note', scope).filter(function (n) { return ibScope(n) === scope && !n.closest('#ib-sheet') && !(n.parentElement && n.parentElement.closest('.ib-note')) && (n.tagName === 'DETAILS' || n.textContent.trim()); });
}
function ibScan() {
  if (IB.busy) return;
  /* «Spiega» delle schede (.rq) e «Spiega» dei riquadrini del riepilogo diventano la stessa «i» */
  $$('.rq').forEach(function (b) {
    if (b.closest('#tab-regole')) return;
    if (b.textContent !== 'i') { b.textContent = 'i'; b.classList.add('ib'); b.setAttribute('aria-label', 'Spiegazione'); b.setAttribute('title', 'Spiegazione'); }
    var lk = b.getAttribute('aria-controls'), el = lk ? document.getElementById(lk) : null;
    if (el && /-why$/.test(lk) && !el.classList.contains('ib-note')) { el.classList.add('ib-note'); el.hidden = false; }
  });
  $$('.metric-explain').forEach(function (b) { if (b.textContent !== 'i') { b.textContent = 'i'; b.classList.add('ib'); } });
  /* solo le parti che si vedono: una scheda nascosta si sistema quando si apre (il cambio di scheda ridisegna e ripassa di qui) */
  var roots = $$('main > section:not([hidden])'); if (!roots.length) roots = [document];
  roots.forEach(function (root) { $$(IB_NOTE, root).forEach(function (n) {
    if (n.closest('.dsec[hidden]')) return;
    if (n.classList.contains('ib-note') || n.closest(IB_SKIP) || !n.closest('main') || (n.parentElement && n.parentElement.closest('.ib-note'))) return;
    if (!ibScope(n)) return; /* fuori da un riquadro non avrebbe una «i» dove aprirsi: resta com'è */
    var tx = n.textContent.trim();
    if (n.tagName !== 'DETAILS' && !tx) return;
    if ((n.matches('.k > small') || n.matches('.ds .s')) && tx.length < 60) return;
    n.classList.add('ib-note'); var l = ibLabel(n); if (l) n.dataset.ibl = l;
  }); });
  /* ogni riquadro con note ha la sua «i» accanto al titolo */
  var scopes = [];
  $$('.ib-note').forEach(function (n) { var s = ibScope(n); if (s && scopes.indexOf(s) < 0 && !n.closest('#ib-sheet')) scopes.push(s); });
  scopes.forEach(function (s) {
    var has = ibNotes(s).length > 0, own = $$('.ib', s).filter(function (b) { return ibScope(b) === s; });
    if (!own.length && has) {
      var h = ibHead(s), w = document.createElement('span'); w.innerHTML = ibBtn(ibTitle(s)); var b = w.firstChild; b.dataset.ibAuto = '1';
      var t2 = h && !h.classList.contains('ph-t') ? h.querySelector('h2, h3') : null;
      /* accanto al titolo: nelle intestazioni a riga (flex) la «i» si attacca al titolo e spinge il resto a destra */
      if (t2 && ibScope(t2) === s) { var fl = /flex|grid/.test(getComputedStyle(t2.parentNode).display); t2.insertAdjacentElement('afterend', b); if (fl) b.classList.add('ib-push'); else t2.classList.add('ib-h2'); }
      else if (h && ibScope(h) === s) h.appendChild(b); else { b.classList.add('ib-abs'); s.classList.add('ib-host'); s.appendChild(b); }
    }
  });
  $$('.ib[data-ib-auto]').forEach(function (b) { var s = ibScope(b), on = !!s && ibNotes(s).length > 0; if (b.hidden === on) b.hidden = !on; });
  ibPfPlace();
}
function ibSheet() {
  var sh = $('#ib-sheet'); if (sh) return sh;
  sh = document.createElement('div'); sh.id = 'ib-sheet'; sh.className = 'ib-sheet'; sh.hidden = true;
  sh.innerHTML = '<div class="ib-back" data-ib-close></div><div class="ib-card" role="dialog" aria-modal="true" aria-labelledby="ib-title"><div class="ib-grab" aria-hidden="true"></div><div class="ib-head"><span class="ib-dot" aria-hidden="true">i</span><h3 id="ib-title"></h3><button type="button" class="ib-x" data-ib-close aria-label="Chiudi la spiegazione">×</button></div><div class="ib-body"></div></div>';
  document.body.appendChild(sh); return sh;
}
function ibOpen(scope, btn) {
  if (!scope) return;
  ibClose(true);
  var sh = ibSheet(), body = $('.ib-body', sh); IB.busy = true; body.innerHTML = ''; tingi(sh, scope);
  var solo = !!btn && btn.matches('.context-link');
  var prima = null; /* i testi brevi che si seguono stanno nello stesso riquadro */
  if (!solo) ibNotes(scope).forEach(function (n) {
    var ph = document.createComment('ib'), breve = n.tagName !== 'DETAILS' && !n.dataset.ibl && !n.querySelector('h3,h4,table,dl,.p2-prop,.p2-res'), sec = breve && prima || document.createElement('div'); n.parentNode.insertBefore(ph, n);
    prima = breve ? sec : null;
    sec.className = 'ib-sec'; if (n.dataset.ibl) sec.innerHTML = '<h4>' + esc(n.dataset.ibl) + '</h4>';
    var o = n.tagName === 'DETAILS' ? n.open : null; if (o === false) n.open = true;
    sec.appendChild(n); body.appendChild(sec); IB.moved.push([n, ph, o]);
  });
  /* la regola completa del riquadro, come prima sotto «Spiega» */
  var rule = btn && btn.dataset && btn.dataset.rule;
  if (rule && rule !== 'semaforo' && !(btn.getAttribute('aria-controls') || '').match(/-why$/) && typeof inlineExplanationHTML === 'function') {
    var x = document.createElement('div'); x.className = 'ib-sec ib-rule'; try { x.innerHTML = inlineExplanationHTML(rule); } catch (e) { x.innerHTML = ''; }
    if (x.textContent.trim()) body.appendChild(x);
  }
  if (rule && !body.querySelector('[data-gorule]')) body.insertAdjacentHTML('beforeend', '<button type="button" class="linkbtn small ib-more" data-gorule="' + esc(rule) + '">Tutti i dettagli in Come funziona ›</button>');
  if (!body.children.length) body.innerHTML = '<p class="muted">Per questo riquadro non c\'è altro da spiegare.</p>';
  apriChiudi();
  $('#ib-title', sh).textContent = solo ? btn.textContent.trim() : ibTitle(scope);
  IB.btn = btn || null; if (btn) btn.setAttribute('aria-expanded', 'true');
  sh.hidden = false; document.documentElement.classList.add('ib-on');
  void sh.offsetWidth; sh.classList.add('on'); body.scrollTop = 0;
  try { $('.ib-x', sh).focus({ preventScroll: true }); } catch (e) {}
  IB.busy = false;
  return body;
}
function ibClose(now) {
  var sh = $('#ib-sheet'); if (!sh || sh.hidden) return;
  IB.busy = true;
  IB.moved.forEach(function (m) { if (m[2] === false) m[0].open = false; if (m[1].parentNode) { m[1].parentNode.insertBefore(m[0], m[1]); m[1].remove(); } else m[0].remove(); });
  IB.moved = []; IB.busy = false;
  sh.classList.remove('on'); document.documentElement.classList.remove('ib-on');
  var b = IB.btn; IB.btn = null; if (b) { b.setAttribute('aria-expanded', 'false'); if (!now && document.contains(b)) try { b.focus({ preventScroll: true }); } catch (e) {} }
  if (now || RM) sh.hidden = true; else setTimeout(function () { if (!sh.classList.contains('on')) sh.hidden = true; }, 260);
}
/* prima dei gestori di prima: la «i» apre il foglio invece della spiegazione dentro la scheda */
document.addEventListener('click', function (e) {
  var b = e.target.closest('.ib, .rq, .metric-explain, .context-link[data-rule]');
  if (b && !b.closest('#tab-regole') && !b.closest('#ib-sheet')) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (b.getAttribute('aria-expanded') === 'true' && IB.btn === b) { ibClose(); return; }
    ibScan(); var body = ibOpen(ibScope(b), b);
    var sh = b.dataset.summaryHelp; if (sh && body) { var t = body.querySelector('#explain-' + sh); if (t) setTimeout(function () { t.scrollIntoView({ block: 'start' }); }, 30); }
    return;
  }
  if (e.target.closest('[data-ib-close]')) { ibClose(); return; }
  if (e.target.closest('#ib-sheet [data-gorule], #ib-sheet [data-goview], #ib-sheet [data-goplan], #ib-sheet [data-goto-confirm], #ib-sheet a[href], .tabbar button, nav button')) setTimeout(function () { ibClose(true); }, 0);
}, true);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('#ib-sheet') && !$('#ib-sheet').hidden) { e.stopPropagation(); ibClose(); } }, true);
(function () {
  var go = function () { IB.timer = 0; ibScan(); apriChiudi(); };
  /* contano solo gli elementi che arrivano o se ne vanno. Un numero che sale cambia il testo a ogni fotogramma, e ripassare ogni volta
     tutta la pagina la faceva andare a scatti; il racconto non ha né «i» né riquadri da aprire */
  var conta = function (l) { for (var i = 0; i < l.length; i++) if (l[i].nodeType === 1 && !l[i].classList.contains('wr')) return true; return false; };
  var mo = new MutationObserver(function (M) { if (!IB.busy && !IB.timer && M.some(function (m) { return (conta(m.addedNodes) || conta(m.removedNodes)) && !m.target.closest('.wr'); })) IB.timer = requestAnimationFrame(go); });
  var start = function () { mo.observe(document.body, { childList: true, subtree: true }); ibScan(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
/* ---------- grafici a linee: sul telefono niente scritte sovrapposte ---------- */
function lineChart(svg, cfg) {
  var W = chartW(svg), narrow = W < 520;
  var sig = JSON.stringify([W, cfg.x0, cfg.x1, cfg.ymin, cfg.ymax, cfg.path, cfg.dots, (cfg.lines || []).map(function (l) { return [l.a, l.b]; }), cfg.hex, cfg.proj, cfg.events]);
  if (svg.dataset.sig === sig) return;
  svg.dataset.sig = sig;
  var vb = { w: W, h: cfg.h ? (narrow ? Math.min(cfg.h, 230) : cfg.h) : (narrow ? 250 : 280) }, m = { l: 40, r: 14, t: narrow && cfg.events && cfg.events.length ? 26 : 18, b: 30 }, hex = cfg.hex || HEX.accent;
  svg.setAttribute('viewBox', '0 0 ' + vb.w + ' ' + vb.h);
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  var hasLine = cfg.path && cfg.path.length > 1, first = hasLine && !svg.dataset.drawn && !RM;
  if (hasLine) svg.dataset.drawn = '1';
  var gid = svg.id + '-g'; gradDef(svg, gid, hex, .32);
  var x0 = cfg.x0, x1 = cfg.x1, span = Math.max(1, diffDays(x0, x1));
  var xs = function (d) { return m.l + diffDays(x0, d) / span * (vb.w - m.l - m.r); };
  var ticks = niceTicks(cfg.ymin, cfg.ymax, 4), lo = ticks[0], hi = ticks[ticks.length - 1];
  var ys = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (vb.h - m.t - m.b); };
  ticks.forEach(function (t) {
    svg.appendChild(el('line', { class: 'grid', x1: m.l, x2: vb.w - m.r, y1: ys(t), y2: ys(t) }));
    svg.appendChild(el('text', { x: m.l - 8, y: ys(t) + 4, 'text-anchor': 'end' }, fmt(t, cfg.dec || 0)));
  });
  var step = (span > 150 ? 30 : span > 60 ? 14 : span > 24 ? 7 : 3) * (narrow ? 2 : 1);
  /* le date non si toccano: la prima comincia sul bordo e occupa il doppio dello spazio a destra */
  while (step < span && xs(addDays(x0, step)) - xs(x0) < 54) step = Math.ceil(step * 1.5);
  for (var i = 0; i <= span - step / 2; i += step) {
    var dd = addDays(x0, i); if (i && xs(dd) - xs(x0) < 72) continue;
    svg.appendChild(el('text', { x: xs(dd), y: vb.h - 8, 'text-anchor': i === 0 ? 'start' : 'middle' }, fmtShort(dd)));
  }
  (cfg.lines || []).forEach(function (l) {
    svg.appendChild(el('line', { class: l.cls, x1: xs(l.a.d), y1: ys(l.a.v), x2: xs(l.b.d), y2: ys(l.b.v) }));
    if (l.label && !narrow) svg.appendChild(el('text', { x: xs(l.b.d) - 2, y: ys(l.b.v) + (l.above ? -8 : 18), 'text-anchor': 'end' }, l.label));
  });
  (cfg.events || []).forEach(function (ev, i) {
    var ex = xs(ev.d); if (ex < m.l || ex > vb.w - m.r) return;
    svg.appendChild(el('line', { class: 'l-event', x1: ex, x2: ex, y1: m.t, y2: vb.h - m.b }));
    /* sul telefono le scritte degli eventi si sovrappongono: un numero in cima, la legenda sotto il grafico */
    if (narrow) { svg.appendChild(el('circle', { class: 'ev-dot', cx: ex, cy: m.t - 7, r: 6.5, style: 'fill:' + HEX.prot })); svg.appendChild(el('text', { class: 'ev-n', x: ex, y: m.t - 3.5, 'text-anchor': 'middle' }, String(i + 1))); }
    else svg.appendChild(el('text', { x: ex + 6, y: m.t + 10 + (i % 3) * 13, style: 'fill:' + HEX.prot }, ev.label));
  });
  if (cfg.proj) {
    var pa = [xs(cfg.proj.a.d), ys(cfg.proj.a.v)], pb = [xs(cfg.proj.b.d), ys(cfg.proj.b.v)];
    svg.appendChild(el('path', { d: 'M' + pa[0].toFixed(1) + ' ' + pa[1].toFixed(1) + ' L' + pb[0].toFixed(1) + ' ' + pb[1].toFixed(1), class: 'l-proj' + (first ? ' fade' : ''), stroke: hex }));
    svg.appendChild(el('circle', { class: 'proj-end', cx: pb[0], cy: pb[1], r: 5, stroke: hex }));
    if (cfg.proj.label && !narrow) svg.appendChild(el('text', { x: pb[0] - 10, y: pb[1] + 20, 'text-anchor': 'end', style: 'fill:' + hex }, cfg.proj.label));
  }
  if (hasLine) {
    var pts = cfg.path.map(function (p) { return [xs(p.d), ys(p.v)]; }), d = smoothPath(pts), lp = pts[pts.length - 1];
    svg.appendChild(el('path', { d: d + ' L' + lp[0].toFixed(1) + ' ' + (vb.h - m.b) + ' L' + pts[0][0].toFixed(1) + ' ' + (vb.h - m.b) + ' Z', fill: 'url(#' + gid + ')', class: first ? 'fade' : '' }));
    svg.appendChild(el('path', { d: d, class: 'l-main' + (first ? ' draw' : ''), stroke: hex, pathLength: 1 }));
  }
  var dots = cfg.dots || [];
  dots.forEach(function (p, k) {
    if (k === dots.length - 1) return;
    if (dots.length > (narrow ? 45 : 70) && k % 2) return;
    /* sul telefono le pesate sono puntini pieni e piccoli: anelli fitti sembrano uno scarabocchio */
    if (narrow) svg.appendChild(el('circle', { class: 'dot dot-s' + (first ? ' fade' : ''), cx: xs(p.d), cy: ys(p.v), r: 2, fill: hex }));
    else svg.appendChild(el('circle', { class: 'dot' + (first ? ' fade' : ''), cx: xs(p.d), cy: ys(p.v), r: 2.8, stroke: hex }));
  });
  if (dots.length) {
    var L = dots[dots.length - 1];
    if (!RM) svg.appendChild(el('circle', { class: 'halo', cx: xs(L.d), cy: ys(L.v), r: 6, fill: hex }));
    svg.appendChild(el('circle', { class: 'dot-last', cx: xs(L.d), cy: ys(L.v), r: 6, fill: hex }));
  }
  var guide = el('line', { class: 'guide' });
  svg.appendChild(guide);
  hover(svg, vb, cfg.hoverItems(xs, ys), guide, m.t, vb.h - m.b);
}

/* ===== analisi corporea ===== */
/* Contorni dei muscoli: react-body-highlighter di GV79, licenza MIT (github.com/GV79/react-body-highlighter) */
var BODY = {"anteriorData":[["CHEST",["51.8367347 41.6326531 51.0204082 55.1020408 57.9591837 57.9591837 67.755102 55.5102041 70.6122449 47.3469388 62.0408163 41.6326531","29.7959184 46.5306122 31.4285714 55.5102041 40.8163265 57.9591837 48.1632653 55.1020408 47.755102 42.0408163 37.5510204 42.0408163"]],["OBLIQUES",["68.5714286 63.2653061 67.3469388 57.1428571 58.7755102 59.5918367 60 64.0816327 60.4081633 83.2653061 65.7142857 78.7755102 66.5306122 69.7959184","33.877551 78.3673469 33.0612245 71.8367347 31.0204082 63.2653061 32.244898 57.1428571 40.8163265 59.1836735 39.1836735 63.2653061 39.1836735 83.6734694"]],["ABS",["56.3265306 59.1836735 57.9591837 64.0816327 58.3673469 77.9591837 58.3673469 92.6530612 56.3265306 98.3673469 55.1020408 104.081633 51.4285714 107.755102 51.0204082 84.4897959 50.6122449 67.3469388 51.0204082 57.1428571","43.6734694 58.7755102 48.5714286 57.1428571 48.9795918 67.3469388 48.5714286 84.4897959 48.1632653 107.346939 44.4897959 103.673469 40.8163265 91.4285714 40.8163265 78.3673469 41.2244898 64.4897959"]],["BICEPS",["16.7346939 68.1632653 17.9591837 71.4285714 22.8571429 66.122449 28.9795918 53.877551 27.755102 49.3877551 20.4081633 55.9183673","71.4285714 49.3877551 70.2040816 54.6938776 76.3265306 66.122449 81.6326531 71.8367347 82.8571429 68.9795918 78.7755102 55.5102041"]],["TRICEPS",["69.3877551 55.5102041 69.3877551 61.6326531 75.9183673 72.6530612 77.5510204 70.2040816 75.5102041 67.3469388","22.4489796 69.3877551 29.7959184 55.5102041 29.7959184 60.8163265 22.8571429 73.0612245"]],["NECK",["55.5102041 23.6734694 50.6122449 33.4693878 50.6122449 39.1836735 61.6326531 40 70.6122449 44.8979592 69.3877551 36.7346939 63.2653061 35.1020408 58.3673469 30.6122449","28.9795918 44.8979592 30.2040816 37.1428571 36.3265306 35.1020408 41.2244898 30.2040816 44.4897959 24.4897959 48.9795918 33.877551 48.5714286 39.1836735 37.9591837 39.5918367"]],["FRONT_DELTOIDS",["78.3673469 53.0612245 79.5918367 47.755102 79.1836735 41.2244898 75.9183673 37.9591837 71.0204082 36.3265306 72.244898 42.8571429 71.4285714 47.3469388","28.1632653 47.3469388 21.2244898 53.0612245 20 47.755102 20.4081633 40.8163265 24.4897959 37.1428571 28.5714286 37.1428571 26.9387755 43.2653061"]],["HEAD",["42.4489796 2.85714286 40 11.8367347 42.0408163 19.5918367 46.122449 23.2653061 49.7959184 25.3061224 54.6938776 22.4489796 57.5510204 19.1836735 59.1836735 10.2040816 57.1428571 2.44897959 49.7959184 0"]],["ABDUCTORS",["52.6530612 110.204082 54.2857143 124.897959 60 110.204082 62.0408163 100 64.8979592 94.2857143 60 92.6530612 56.7346939 104.489796","47.755102 110.612245 44.8979592 125.306122 42.0408163 115.918367 40.4081633 113.061224 39.5918367 107.346939 37.9591837 102.44898 34.6938776 93.877551 39.5918367 92.244898 41.6326531 99.1836735 43.6734694 105.306122"]],["QUADRICEPS",["34.6938776 98.7755102 37.1428571 108.163265 37.1428571 127.755102 34.2857143 137.142857 31.0204082 132.653061 29.3877551 120 28.1632653 111.428571 29.3877551 100.816327 32.244898 94.6938776","63.2653061 105.714286 64.4897959 100 66.9387755 94.6938776 70.2040816 101.22449 71.0204082 111.836735 68.1632653 133.061224 65.3061224 137.55102 62.4489796 128.571429 62.0408163 111.428571","38.7755102 129.387755 38.3673469 112.244898 41.2244898 118.367347 44.4897959 129.387755 42.8571429 135.102041 40 146.122449 36.3265306 146.530612 35.5102041 140","59.5918367 145.714286 55.5102041 128.979592 60.8163265 113.877551 61.2244898 130.204082 64.0816327 139.591837 62.8571429 146.530612","32.6530612 138.367347 26.5306122 145.714286 25.7142857 136.734694 25.7142857 127.346939 26.9387755 114.285714 29.3877551 133.469388","71.8367347 113.061224 73.877551 124.081633 73.877551 140.408163 72.6530612 145.714286 66.5306122 138.367347 70.2040816 133.469388"]],["KNEES",["33.877551 140 34.6938776 143.265306 35.5102041 147.346939 36.3265306 151.020408 35.1020408 156.734694 29.7959184 156.734694 27.3469388 152.653061 27.3469388 147.346939 30.2040816 144.081633","65.7142857 140 72.244898 147.755102 72.244898 152.244898 69.7959184 157.142857 64.8979592 156.734694 62.8571429 151.020408"]],["CALVES",["71.4285714 160.408163 73.4693878 153.469388 76.7346939 161.22449 79.5918367 167.755102 78.3673469 187.755102 79.5918367 195.510204 74.6938776 195.510204","24.8979592 194.693878 27.755102 164.897959 28.1632653 160.408163 26.122449 154.285714 24.8979592 157.55102 22.4489796 161.632653 20.8163265 167.755102 22.0408163 188.163265 20.8163265 195.510204","72.6530612 195.102041 69.7959184 159.183673 65.3061224 158.367347 64.0816327 162.44898 64.0816327 165.306122 65.7142857 177.142857","35.5102041 158.367347 35.9183673 162.44898 35.9183673 166.938776 35.1020408 172.244898 35.1020408 176.734694 32.244898 182.040816 30.6122449 187.346939 26.9387755 194.693878 27.3469388 187.755102 28.1632653 180.408163 28.5714286 175.510204 28.9795918 169.795918 29.7959184 164.081633 30.2040816 158.77551"]],["FOREARM",["6.12244898 88.5714286 10.2040816 75.1020408 14.6938776 70.2040816 16.3265306 74.2857143 19.1836735 73.4693878 4.48979592 97.5510204 0 100","84.4897959 69.7959184 83.2653061 73.4693878 80 73.0612245 95.1020408 98.3673469 100 100.408163 93.4693878 89.3877551 89.7959184 76.3265306","77.5510204 72.244898 77.5510204 77.5510204 80.4081633 84.0816327 85.3061224 89.7959184 92.244898 101.22449 94.6938776 99.5918367","6.93877551 101.22449 13.4693878 90.6122449 18.7755102 84.0816327 21.6326531 77.1428571 21.2244898 71.8367347 4.89795918 98.7755102"]]],"posteriorData":[["HEAD",["50.6382979 0 45.9574468 0.85106383 40.8510638 5.53191489 40.4255319 12.7659574 45.106383 20 55.7446809 20 59.1489362 13.6170213 59.5744681 4.68085106 55.7446809 1.27659574"]],["TRAPEZIUS",["44.6808511 21.7021277 47.6595745 21.7021277 47.2340426 38.2978723 47.6595745 64.6808511 38.2978723 53.1914894 35.3191489 40.8510638 31.0638298 36.5957447 39.1489362 33.1914894 43.8297872 27.2340426","52.3404255 21.7021277 55.7446809 21.7021277 56.5957447 27.2340426 60.8510638 32.7659574 68.9361702 36.5957447 64.6808511 40.4255319 61.7021277 53.1914894 52.3404255 64.6808511 53.1914894 38.2978723"]],["BACK_DELTOIDS",["29.3617021 37.0212766 22.9787234 39.1489362 17.4468085 44.2553191 18.2978723 53.6170213 24.2553191 49.3617021 27.2340426 46.3829787","71.0638298 37.0212766 78.2978723 39.5744681 82.5531915 44.6808511 81.7021277 53.6170213 74.893617 48.9361702 72.3404255 45.106383"]],["UPPER_BACK",["31.0638298 38.7234043 28.0851064 48.9361702 28.5106383 55.3191489 34.0425532 75.3191489 47.2340426 71.0638298 47.2340426 66.3829787 36.5957447 54.0425532 33.6170213 41.2765957","68.9361702 38.7234043 71.9148936 49.3617021 71.4893617 56.1702128 65.9574468 75.3191489 52.7659574 71.0638298 52.7659574 66.3829787 63.4042553 54.4680851 66.3829787 41.7021277"]],["TRICEPS",["26.8085106 49.787234 17.8723404 55.7446809 14.4680851 72.3404255 16.5957447 81.7021277 21.7021277 63.8297872 26.8085106 55.7446809","73.6170213 50.212766 82.1276596 55.7446809 85.9574468 73.1914894 83.4042553 82.1276596 77.8723404 62.9787234 73.1914894 55.7446809","26.8085106 58.2978723 26.8085106 68.5106383 22.9787234 75.3191489 19.1489362 77.4468085 22.5531915 65.5319149","72.7659574 58.2978723 77.0212766 64.6808511 80.4255319 77.4468085 76.5957447 75.3191489 72.7659574 68.9361702"]],["LOWER_BACK",["47.6595745 72.7659574 34.4680851 77.0212766 35.3191489 83.4042553 49.3617021 102.12766 46.8085106 82.9787234","52.3404255 72.7659574 65.5319149 77.0212766 64.6808511 83.4042553 50.6382979 102.12766 53.1914894 83.8297872"]],["FOREARM",["86.3829787 75.7446809 91.0638298 83.4042553 93.1914894 94.0425532 100 106.382979 96.1702128 104.255319 88.0851064 89.3617021 84.2553191 83.8297872","13.6170213 75.7446809 8.93617021 83.8297872 6.80851064 93.6170213 0 106.382979 3.82978723 104.255319 12.3404255 88.5106383 15.7446809 82.9787234","81.2765957 79.5744681 77.4468085 77.8723404 79.1489362 84.6808511 91.0638298 103.829787 93.1914894 108.93617 94.4680851 104.680851","18.7234043 79.5744681 22.1276596 77.8723404 20.8510638 84.2553191 9.36170213 102.978723 6.80851064 108.510638 5.10638298 104.680851"]],["GLUTEAL",["44.6808511 99.5744681 30.212766 108.510638 29.787234 118.723404 31.4893617 125.957447 47.2340426 121.276596 49.3617021 114.893617","55.3191489 99.1489362 51.0638298 114.468085 52.3404255 120.851064 68.0851064 125.957447 69.787234 119.148936 69.3617021 108.510638"]],["ABDUCTOR",["48.0851064 122.978723 44.6808511 122.978723 41.2765957 125.531915 45.106383 144.255319 48.5106383 135.744681 48.9361702 129.361702","51.9148936 122.553191 55.7446809 123.404255 59.1489362 125.957447 54.893617 144.255319 51.9148936 136.170213 51.0638298 129.361702"]],["HAMSTRING",["28.9361702 122.12766 31.0638298 129.361702 36.5957447 125.957447 35.3191489 135.319149 34.4680851 150.212766 29.3617021 158.297872 28.9361702 146.808511 27.6595745 141.276596 27.2340426 131.489362","71.4893617 121.702128 69.3617021 128.93617 63.8297872 125.957447 65.5319149 136.595745 66.3829787 150.212766 71.0638298 158.297872 71.4893617 147.659574 72.7659574 142.12766 73.6170213 131.914894","38.7234043 125.531915 44.2553191 145.957447 40.4255319 166.808511 36.1702128 152.765957 37.0212766 135.319149","61.7021277 125.531915 63.4042553 136.170213 64.2553191 153.191489 60 166.808511 56.1702128 146.382979"]],["KNEES",["34.4680851 153.191489 31.0638298 159.148936 33.6170213 166.382979 37.4468085 162.553191","66.3829787 153.617021 62.9787234 162.978723 66.8085106 166.382979 69.3617021 159.148936"]],["CALVES",["29.3617021 160.425532 28.5106383 167.234043 24.6808511 179.574468 23.8297872 192.765957 25.5319149 197.021277 28.5106383 193.191489 29.787234 180 31.9148936 171.06383 31.9148936 166.808511","37.4468085 165.106383 35.3191489 167.659574 33.1914894 171.914894 31.0638298 180.425532 30.212766 191.914894 34.0425532 200 38.7234043 190.638298 39.1489362 168.93617","62.9787234 165.106383 61.2765957 168.510638 61.7021277 190.638298 66.3829787 199.574468 70.6382979 191.914894 68.9361702 179.574468 66.8085106 170.212766","70.6382979 160.425532 72.3404255 168.510638 75.7446809 179.148936 76.5957447 192.765957 74.4680851 196.595745 72.3404255 193.617021 70.6382979 179.574468 68.0851064 168.085106"]],["LEFT_SOLEUS",["28.5106383 195.744681 30.212766 195.744681 33.6170213 201.702128 30.6382979 220 28.5106383 213.617021 26.8085106 198.297872"]],["RIGHT_SOLEUS",["69.787234 195.744681 71.9148936 195.744681 73.6170213 198.297872 71.9148936 213.191489 70.212766 219.574468 67.2340426 202.12766"]]]};
var MUSC = {
  pettorali: 'Pettorali', spalle_ant: 'Spalle anteriori', spalle_lat: 'Spalle laterali', spalle_post: 'Spalle posteriori', bicipiti: 'Bicipiti', tricipiti: 'Tricipiti',
  avambracci: 'Avambracci', addominali: 'Addominali', obliqui: 'Obliqui', trapezio: 'Trapezio', dorsali: 'Dorsali e romboidi', lombari: 'Lombari',
  glutei: 'Glutei', quadricipiti: 'Quadricipiti', femorali: 'Femorali', adduttori: 'Adduttori', abduttori: 'Abduttori', polpacci: 'Polpacci'
};
var LIBMAP = { CHEST: 'pettorali', OBLIQUES: 'obliqui', ABS: 'addominali', BICEPS: 'bicipiti', TRICEPS: 'tricipiti', FRONT_DELTOIDS: 'spalle_ant', ABDUCTORS: 'adduttori',
  QUADRICEPS: 'quadricipiti', CALVES: 'polpacci', FOREARM: 'avambracci', TRAPEZIUS: 'trapezio', BACK_DELTOIDS: 'spalle_post', UPPER_BACK: 'dorsali', LOWER_BACK: 'lombari',
  GLUTEAL: 'glutei', ABDUCTOR: 'abduttori', HAMSTRING: 'femorali', LEFT_SOLEUS: 'polpacci', RIGHT_SOLEUS: 'polpacci' };
var PUSH = ['pettorali', 'spalle_ant', 'spalle_lat', 'tricipiti'], PULL = ['dorsali', 'trapezio', 'spalle_post', 'bicipiti'], LEGS = ['quadricipiti', 'femorali', 'glutei', 'polpacci', 'adduttori', 'abduttori'];
function exMuscles(name) {
  var n = String(name || '').toLowerCase().replace(/[()\-–_,]/g, ' ');
  if (cardioExercise(name) || /stretch|mobilit|riscaldament|warm.?up/.test(n)) return null;
  if (/polpacc|calf|calves/.test(n)) return { polpacci: 1 };
  if (/side plank|plank laterale|obliq|russian|woodchop|twist|side bend|piegamenti laterali/.test(n)) return { obliqui: 1, addominali: .5 };
  if (/plank/.test(n)) return { addominali: 1, obliqui: .5 };
  if (/crunch|sit.?up|addominal|\babs?\b|ab wheel|rollout|leg raise|knee raise|toes to bar|hollow|v.?up|mountain climber|dead bug|sollevamento gambe|ginocchia al petto/.test(n)) return { addominali: 1, obliqui: .25 };
  if (/rear delt|reverse fly|reverse pec|reverse butterfly|inverse|deltoid\w* posterior|posteriori|face pull|alzate a 90|90°|bent over (lateral|raise)|y raise/.test(n)) return { spalle_post: 1, trapezio: .5, dorsali: .25 };
  if (/upright row|tirate al mento|rematore verticale/.test(n)) return { spalle_lat: 1, trapezio: .5 };
  if (/scrollat|shrug/.test(n)) return { trapezio: 1 };
  if (/hip thrust|glute|glutei|gluteo|ponte|pull.?through|donkey|frog pump/.test(n)) return { glutei: 1, femorali: .25 };
  if (/wrist|polso|reverse curl|curl inverso|avambracc|forearm|farmer|hand grip|grip trainer|pinza/.test(n) && !/close.?grip|presa stretta/.test(n)) return /farmer/.test(n) ? { avambracci: 1, trapezio: .5 } : { avambracci: 1 };
  if (/leg curl|nordic|hamstring curl|femoral/.test(n)) return { femorali: 1 };
  if (/close.?grip bench|panca (presa )?stretta|jm press/.test(n)) return { tricipiti: 1, pettorali: .5, spalle_ant: .25 };
  if (/tricip|triceps|pushdown|push down|skull|french|kickback|overhead extension|estensioni? .*(sopra|testa)/.test(n)) return { tricipiti: 1 };
  if (/chest dip|dip .*petto|dip alle parallele per il petto/.test(n)) return { pettorali: 1, tricipiti: .5, spalle_ant: .25 };
  if (/\bdips?\b|parallele/.test(n)) return { tricipiti: 1, pettorali: .5, spalle_ant: .25 };
  if (/curl|preacher|scott|hammer|martello|bicip/.test(n)) return { bicipiti: 1, avambracci: .5 };
  if (/piegamenti diamante|diamond/.test(n)) return { tricipiti: 1, pettorali: .5, spalle_ant: .5 };
  if (/piegament|push.?up/.test(n)) return { pettorali: 1, tricipiti: .5, spalle_ant: .5 };
  if (/croci|farfalla|pec deck|butterfly|\bfly\b|flye|crossover|cable fly/.test(n)) return { pettorali: 1, spalle_ant: .25 };
  if (/arnold|military|lento|shoulder press|overhead press|\bohp\b|press sopra|spinte? .*spalle|landmine press|push press/.test(n)) return { spalle_ant: 1, spalle_lat: .5, tricipiti: .5 };
  if (/panca|chest press|bench|spinte|pettoral|svend/.test(n)) return { pettorali: 1, tricipiti: .5, spalle_ant: .5 };
  if (/alzat|raise/.test(n)) return /lateral|laterali|side/.test(n) ? { spalle_lat: 1 } : /front|frontali|anterior/.test(n) ? { spalle_ant: 1 } : { spalle_lat: .5, spalle_ant: .5 };
  if (/braccia dritte|straight arm|pullover/.test(n)) return { dorsali: 1 };
  if (/trazion|pull.?up|\bchin|lat machine|pulldown|lat pull|\blat\b/.test(n)) return { dorsali: 1, bicipiti: .5, avambracci: .25 };
  if (/rematore|\brow\b|rowing|pulley|inverted row|trx/.test(n)) return { dorsali: 1, trapezio: .5, spalle_post: .5, bicipiti: .5 };
  if (/hyperext|iperestens|back extension|lombar|superman/.test(n)) return { lombari: 1, glutei: .5 };
  if (/stacco|deadlift|good morning|\brdl\b|kettlebell swing|swing/.test(n)) return { femorali: 1, glutei: 1, lombari: .5 };
  if (/leg extension|estensioni? (delle )?gambe|sissy/.test(n)) return { quadricipiti: 1 };
  if (/abduttor|abductor|abduction|abduzion/.test(n)) return { abduttori: 1 };
  if (/adduttor|adductor|adduction|adduzion/.test(n)) return { adduttori: 1 };
  if (/squat|leg press|pressa|affond|lunge|step.?up|hack|thruster|wall sit/.test(n)) return { quadricipiti: 1, glutei: .5, femorali: .25, adduttori: .25 };
  if (/clean|snatch|strappo|slancio/.test(n)) return { quadricipiti: .5, glutei: .5, femorali: .5, trapezio: .5, spalle_ant: .5 };
  return undefined;
}
function setScore(st) { return st.kg > 0 && st.reps > 0 ? e1rm(st.kg, st.reps) : (st.reps || 0); }
function bodyStats(range) {
  var t = todayStr(), from = range === 'week' ? weekStart(t) : range === '4w' ? addDays(t, -27) : range === 'cut' ? S().startDate : '0000-00-00';
  var all = Array.from(state.workouts.values()).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var list = all.filter(function (w) { return w.date >= from && w.date <= t; });
  var first = all.length ? all[0].date : t, start = from > first ? from : first; if (start > t) start = t;
  var weeks = range === 'week' ? 1 : Math.max(1, (diffDays(start, t) + 1) / 7);
  var M = {}, unknown = {};
  Object.keys(MUSC).forEach(function (k) { M[k] = { sessions: {}, sets: 0, vol: 0, bwReps: 0, last: null, ex: {} }; });
  list.forEach(function (w) {
    (w.exercises || []).forEach(function (ex) {
      var mm = exMuscles(ex.name), sets = setsOf(ex, w.date);
      if (mm === undefined) { unknown[ex.name] = 1; return; }
      if (!mm || !sets.length) return;
      var best = Math.max.apply(null, sets.map(setScore)), weighted = sets.some(function (st) { return st.kg > 0; });
      Object.keys(mm).forEach(function (k) {
        var m = M[k], f = mm[k];
        m.sets += sets.length * f;
        if (f >= 1) {
          m.sessions[w.date] = 1;
          sets.forEach(function (st) { if (st.kg > 0) m.vol += st.kg * st.reps; else m.bwReps += st.reps || 0; });
          if (!m.last || w.date > m.last) m.last = w.date;
          var e = m.ex[ex.name] || (m.ex[ex.name] = { pts: [], weighted: weighted });
          e.pts.push({ d: w.date, v: best, top: sets.reduce(function (a, st) { return setScore(st) > setScore(a) ? st : a; }, sets[0]) });
        }
      });
    });
  });
  Object.keys(M).forEach(function (k) {
    var m = M[k], trends = [];
    m.nSess = Object.keys(m.sessions).length;
    m.perWeek = m.sets / weeks;
    Object.keys(m.ex).forEach(function (name) {
      var p = m.ex[name].pts;
      if (p.length >= 2) {
        var a = p.length >= 4 ? (p[0].v + p[1].v) / 2 : p[0].v, b = p.length >= 4 ? (p[p.length - 1].v + p[p.length - 2].v) / 2 : p[p.length - 1].v;
        if (a > 0 && b > 0) { m.ex[name].pct = (b - a) / a * 100; trends.push({ pct: m.ex[name].pct, w: p.length }); }
      }
    });
    var tw = trends.reduce(function (a, x) { return a + x.w; }, 0);
    m.trend = tw ? trends.reduce(function (a, x) { return a + x.pct * x.w; }, 0) / tw : null;
  });
  return { M: M, weeks: weeks, from: start, to: t, unknown: Object.keys(unknown), n: list.length };
}
function muscleWeekly(key, nWeeks) {
  var t = todayStr(), out = [];
  for (var i = nWeeks - 1; i >= 0; i--) {
    var ws = addDays(weekStart(t), -7 * i), we = addDays(ws, 6), s = 0;
    state.workouts.forEach(function (w) {
      if (w.date < ws || w.date > we) return;
      (w.exercises || []).forEach(function (ex) { var mm = exMuscles(ex.name); if (mm && mm[key]) s += setsOf(ex, w.date).length * mm[key]; });
    });
    out.push({ ws: ws, v: s });
  }
  return out;
}
/* più lavora, più si accende: un colore solo, che parte da quello del muscolo a riposo (--muscolo) */
function heatColor(f) { f = clamp01(f); return f ? 'color-mix(in oklab,#FF6A2B ' + Math.round(16 + 84 * f) + '%,var(--muscolo))' : 'var(--muscolo)'; }
function trendInfo(p) {
  if (p == null) return { cls: '', t: 'Dati insufficienti' };
  if (p > 3) return { cls: 'good', t: 'In crescita, ' + sgn(p, 1) + '%' };
  if (p < -3) return { cls: 'bad', t: 'In calo, ' + sgn(p, 1) + '%' };
  return { cls: '', t: 'Stabile, ' + sgn(p, 1) + '%' };
}
function buildFigure(svg, data) {
  if (svg.dataset.built) return;
  svg.dataset.built = '1';
  data.forEach(function (item) {
    var key = LIBMAP[item[0]] || null;
    item[1].forEach(function (pts) {
      var pg = el('polygon', { points: pts.trim(), class: key ? 'm' : 'nm' });
      if (key) { pg.setAttribute('data-m', key); pg.setAttribute('tabindex', '0'); pg.setAttribute('role', 'button'); pg.setAttribute('aria-label', MUSC[key]); }
      svg.appendChild(pg);
    });
  });
}
/* W2 · sagoma con i muscoli allenati nella settimana in corso, in Sedute */
function renderWeekMuscles() {
  var f = $('#wk-body-front'), b = $('#wk-body-back'), list = $('#wk-muscles-list'); if (!f || !b || !list) return;
  if (!f.dataset.built) { buildFigure(f, BODY.anteriorData); buildFigure(b, BODY.posteriorData); [f, b].forEach(function (svg) { svg.querySelectorAll('polygon').forEach(function (pg) { pg.removeAttribute('tabindex'); pg.removeAttribute('role'); pg.removeAttribute('aria-label'); }); }); }
  var st = bodyStats('week'), M = st.M, keys = Object.keys(MUSC), max = Math.max.apply(null, keys.map(function (k) { return M[k].perWeek; }).concat([0]));
  [f, b].forEach(function (svg) { svg.querySelectorAll('polygon.m').forEach(function (pg) { var k = pg.getAttribute('data-m'), v = M[k] ? M[k].perWeek : 0; pg.style.fill = v > 0 ? heatColor(.25 + .75 * v / Math.max(max, 1)) : ''; pg.classList.toggle('on', v > 0); }); });
  var top = keys.filter(function (k) { return M[k].perWeek > 0; }).sort(function (a, c) { return M[c].perWeek - M[a].perWeek; });
  if (!top.length) { list.innerHTML = '<p class="wkm-empty">Nessuna seduta questa settimana. Dopo il prossimo import da Hevy la sagoma si colora con i muscoli allenati.</p>'; return; }
  list.innerHTML = '<p class="wkm-sub">' + st.n + (st.n === 1 ? ' seduta' : ' sedute') + ' da lunedì · serie per muscolo</p>' + top.slice(0, 6).map(function (k) { var v = M[k].perWeek; return '<div class="wkm-row"><span>' + esc(MUSC[k]) + '</span><b>' + fmt(v, v % 1 ? 1 : 0) + '</b><i style="--w:' + (v / max).toFixed(3) + ';--c:' + heatColor(.25 + .75 * v / max) + '"></i></div>'; }).join('') + (top.length > 6 ? '<p class="wkm-more">e altri ' + (top.length - 6) + '</p>' : '');
}
document.addEventListener('click', function (e) { if (!e.target.closest('[data-wk-body]')) return; state.bodyRange = 'week'; var c = document.querySelector('.segbar button[data-sub="corpo"]'); if (c) c.click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (er) {} });
function renderBody() {
  var sec = $('#tab-corpo'); if (!sec) return;
  buildFigure($('#body-front'), BODY.anteriorData);
  buildFigure($('#body-back'), BODY.posteriorData);
  if (!sec.dataset.bound) {
    sec.dataset.bound = '1';
    var pick = function (e) { var p = e.target.closest('[data-m]'); if (!p) return; state.bodySel = p.getAttribute('data-m'); state.bodyAuto = false; state.bodyPop = true; renderBody(); if (window.innerWidth < 900) { try { $('#body-detail').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (er) {} } };
    sec.addEventListener('click', pick);
    sec.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-m]')) { e.preventDefault(); pick(e); } });
    $$('[data-brange]').forEach(function (b) { b.addEventListener('click', function () { state.bodyRange = b.dataset.brange; renderBody(); }); });
    $$('[data-bview]').forEach(function (b) { b.addEventListener('click', function () { state.bodyView = b.dataset.bview; renderBody(); }); });
  }
  var range = state.bodyRange || '4w', view = state.bodyView || 'heat';
  $$('[data-brange]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.brange === range ? 'true' : 'false'); });
  $$('[data-bview]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.bview === view ? 'true' : 'false'); });
  var st = bodyStats(range), M = st.M;
  var keys = Object.keys(MUSC), max = Math.max.apply(null, keys.map(function (k) { return M[k].perWeek; }).concat([1]));
  if (!state.bodySel || state.bodyAuto !== false || keys.indexOf(state.bodySel) < 0) state.bodyAuto = true, state.bodySel = keys.slice().sort(function (a, b) { return M[b].perWeek - M[a].perWeek; })[0];
  $$('#tab-corpo polygon.m').forEach(function (pg) {
    var k = pg.getAttribute('data-m'), on = k === state.bodySel;
    pg.style.fill = view === 'heat' ? heatColor(M[k].perWeek / max) : (on ? 'var(--acc)' : 'var(--muscolo)');
    pg.classList.toggle('sel', on);
  });
  $('#body-scale').hidden = view !== 'heat';
  $('#body-scale-max').textContent = 'Di più: ' + fmt(max, 1) + ' serie a settimana';
  $('#body-period').textContent = '' + alD('Dal', st.from) + ' a oggi: ' + st.n + (st.n === 1 ? ' seduta' : ' sedute') + ' in Hevy.';

  /* dettaglio muscolo */
  var k = state.bodySel, m = M[k], ti = trendInfo(m.trend);
  var wk = muscleWeekly(k, 8), wmax = Math.max.apply(null, wk.map(function (x) { return x.v; }).concat([1]));
  var bars = '<div class="wkbars" aria-hidden="true">' + wk.map(function (x) {
    var dm = fmtShort(x.ws).split(' ');
    return '<div class="wkb' + (x.v > 0 ? '' : ' vuota') + '"><b>' + (x.v > 0 ? fmt(x.v, x.v % 1 ? 1 : 0) : '') + '</b><i style="height:' + (x.v > 0 ? Math.max(4, x.v / wmax * 96).toFixed(0) : 4) + 'px"></i><span>' + dm[0] + '<br>' + (dm[1] || '') + '</span></div>';
  }).join('') + '</div>';
  var exRows = Object.keys(m.ex).sort(function (a, b) { return m.ex[b].pts.length - m.ex[a].pts.length; }).map(function (name) {
    var e = m.ex[name], last = e.pts[e.pts.length - 1], tri = trendInfo(e.pct);
    return '<div class="frow"><span><b style="color:var(--ink);font-weight:500">' + esc(name) + '</b><br><span class="faint small">' + e.pts.length + (e.pts.length === 1 ? ' seduta' : ' sedute') + ', ultima ' + fmtShort(last.d) + ': ' + esc(fmtSet(last.top)) + '</span></span><b class="tr ' + tri.cls + '">' + (e.pct == null ? '—' : (e.pct > 3 ? '↑ ' : e.pct < -3 ? '↓ ' : '→ ') + sgn(e.pct, 1) + '%') + '</b></div>';
  }).join('');
  var box = $('#body-detail');
  box.innerHTML = '<div class="cd-head"><h3>' + MUSC[k] + '</h3>' + (m.nSess ? '<span class="chip ' + ti.cls + '">' + ti.t + '</span>' : '') + '</div>'
    + (m.nSess || m.sets
      ? '<div class="bstats"><div class="ds"><div class="l">Sedute</div><div class="v">' + m.nSess + '</div><div class="s">come muscolo principale</div></div>'
        + '<div class="ds"><div class="l">Serie a settimana</div><div class="v">' + fmt(m.perWeek, 1) + '</div><div class="s">' + fmt(m.sets, m.sets % 1 ? 1 : 0) + ' in totale</div></div>'
        + '<div class="ds"><div class="l">Volume</div><div class="v">' + (m.vol > 0 ? fmt(m.vol, 0) + '<small>kg</small>' : (m.bwReps ? fmt(m.bwReps, 0) + '<small>rip</small>' : '—')) + '</div><div class="s">' + (m.vol > 0 ? 'kg × ripetizioni' : m.bwReps ? 'a corpo libero' : '') + '</div></div>'
        + '<div class="ds"><div class="l">Ultima volta</div><div class="v" style="font-size:1.15rem">' + (m.last ? fmtShort(m.last) : '—') + '</div><div class="s">' + (m.last ? (diffDays(m.last, todayStr()) === 0 ? 'oggi' : diffDays(m.last, todayStr()) === 1 ? 'ieri' : diffDays(m.last, todayStr()) + ' giorni fa') : 'solo come secondario') + '</div></div></div>'
        + '<div tabindex="0" role="group" aria-label="Serie a settimana, ultime 8 settimane"><div class="small muted" style="margin:14px 0 4px">Serie a settimana, ultime 8 settimane</div>' + bars + '</div>'
        + (exRows ? '<div><div class="small muted" style="margin:10px 0 2px">I tuoi esercizi: quanto è cresciuto il carico</div>' + exRows + '</div>' : '')
      : '<div class="empty">Non hai allenato questo muscolo nel periodo scelto.' + (function () { var a = bodyStats('all').M[k]; return a.last ? ' L\'ultima volta è stata ' + ilD(a.last) + '.' : ' Nelle sedute di Hevy non c\'è nessun esercizio che lo alleni.'; })() + '</div><div tabindex="0" role="group" aria-label="Serie a settimana, ultime 8 settimane"><div class="small muted" style="margin:10px 0 4px">Serie a settimana, ultime 8 settimane</div>' + bars + '</div>');
  if (state.bodyPop) { state.bodyPop = false; box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }

  /* equilibrio */
  var order = keys.slice().sort(function (a, b) { return M[b].perWeek - M[a].perWeek; });
  var fermi = order.filter(function (kk) { return !(M[kk].perWeek > 0); }), scelto = function (kk) { return kk === state.bodySel ? ' on' : ''; };
  $('#body-rank').innerHTML = order.filter(function (kk) { return M[kk].perWeek > 0; }).map(function (kk) {
    var v = M[kk].perWeek;
    return '<button type="button" class="rk' + scelto(kk) + '" data-m="' + kk + '"><span class="nm">' + MUSC[kk] + '</span><span class="bar"><i style="width:' + (v / max * 100).toFixed(1) + '%;background:' + heatColor(v / max) + '"></i></span><span class="vv">' + fmt(v, 1) + '</span></button>';
  }).join('') + (fermi.length ? '<div class="rk-fermi"><span>' + (fermi.length === order.length ? 'Nessun muscolo allenato nel periodo scelto' : 'Fermi nel periodo scelto') + '</span><div>' + fermi.map(function (kk) { return '<button type="button" class="' + scelto(kk).trim() + '" data-m="' + kk + '">' + MUSC[kk] + '</button>'; }).join('') + '</div></div>' : '');
  var sum = function (arr) { return arr.reduce(function (a, kk) { return a + M[kk].perWeek; }, 0); };
  var push = sum(PUSH), pull = sum(PULL), legs = sum(LEGS), upper = sum(keys.filter(function (kk) { return LEGS.indexOf(kk) < 0 && kk !== 'addominali' && kk !== 'obliqui' && kk !== 'lombari'; }));
  var ratio = function (a, b) { return b > 0 ? a / b : null; };
  var pr = ratio(push, pull);
  var coppia = function (n1, a, n2, b, frase) { var mx = Math.max(a, b, 0.1), riga = function (n, v, k) { return '<div class="bq"><span>' + n + '</span><i style="--w:' + (v / mx).toFixed(3) + '" class="' + k + '"></i><b>' + fmt(v, 1) + '</b></div>'; }; return '<div class="ds">' + riga(n1, a, 'uno') + riga(n2, b, 'due') + '<p>' + frase + '</p></div>'; };
  $('#body-ratios').innerHTML =
    coppia('Spinta', push, 'Tirata', pull, !push && !pull ? 'Nel periodo scelto non ci sono serie.' : pr == null ? 'Nel periodo scelto non hai fatto tirata.' : pr > 1.25 ? 'Per ogni serie di tirata ne fai ' + fmt(pr, 1) + ' di spinta: prevale la spinta.' : pr < 0.8 ? 'Per ogni serie di spinta ne fai ' + fmt(1 / Math.max(pr, 0.01), 1) + ' di tirata: prevale la tirata.' : 'Sono in equilibrio.')
    + coppia('Parte alta', upper, 'Gambe', legs, legs > 0 ? (upper > legs * 3 ? 'Le gambe lavorano molto meno della parte alta.' : 'Serie a settimana per la parte alta e per le gambe.') : 'Nel periodo scelto non ci sono serie per le gambe.');
  $('#body-unknown').hidden = !st.unknown.length;
  $('#body-unknown').textContent = st.unknown.length ? 'Esercizi che non so ancora collegare a un muscolo: ' + st.unknown.join(', ') + '. Dimmeli e li aggiungo.' : '';
}

