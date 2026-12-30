/* ===================== fogli =====================
   Un foglio sale dal basso sopra la pagina in cui sei; quando lo chiudi la pagina è ancora dov'era. Si chiude con la ×, toccando
   fuori, con Esc e trascinandolo giù: dalla testata sempre, dal contenuto solo quando è già in cima (altrimenti il dito scorre).
   Nella pagina: <div class="fog" hidden><div class="fog-dietro" data-fog-x></div><section class="fog-c" role="dialog">…</section></div> */
var Fogli = (function () {
  var pila = [];
  function apri(f, fuoco) {
    if (pila.indexOf(f) >= 0) return;
    clearTimeout(f._t); f._da = document.activeElement; pila.push(f); f.hidden = false;
    document.documentElement.classList.add('foglio-su'); void f.offsetWidth; f.classList.add('on');
    var a = fuoco || f.querySelector('.fog-x'); if (a) try { a.focus({ preventScroll: true }); } catch (e) {}
  }
  function chiudi(f, senzaFuoco) {
    if (pila.indexOf(f) < 0) return;
    pila = pila.filter(function (x) { return x !== f; }); f.classList.remove('on');
    if (!pila.length) document.documentElement.classList.remove('foglio-su');
    var da = f._da; f._da = null; if (!senzaFuoco && da && da.isConnected && da !== document.body) try { da.focus({ preventScroll: true }); } catch (e) {}
    f._t = setTimeout(function () { f.hidden = true; f.style.removeProperty('--tastiera'); }, RM ? 0 : 300);
    f.dispatchEvent(new CustomEvent('foglio-chiuso'));
  }
  /* la carta segue il dito; oltre un quarto della sua altezza, o con un colpo veloce, se ne va. corpo() è la parte che scorre */
  function trascina(carta, corpo, via) {
    var stato = 0, x0 = 0, y0 = 0, t0 = 0, dy = 0;
    carta.addEventListener('touchstart', function (e) {
      var c = corpo ? corpo() : null, p = e.touches[0]; stato = 0;
      if (e.touches.length > 1 || e.target.closest('input,select,textarea,[data-fermo]') || (c && c.contains(e.target) && c.scrollTop > 0)) return;
      stato = 1; x0 = p.clientX; y0 = p.clientY; t0 = e.timeStamp; dy = 0;
    }, { passive: true });
    carta.addEventListener('touchmove', function (e) {
      if (!stato) return;
      var p = e.touches[0], d = p.clientY - y0, h = Math.abs(p.clientX - x0);
      if (stato === 1) { if (!d && !h) return; if (d <= 0 || h > d) { stato = 0; return; } stato = 2; carta.style.transition = 'none'; }
      dy = Math.max(0, d); if (e.cancelable) e.preventDefault(); carta.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    var fine = function (e) {
      if (stato !== 2) { stato = 0; return; }
      stato = 0; carta.style.transition = ''; carta.style.transform = '';
      if (e.type === 'touchend' && (dy > Math.min(150, carta.offsetHeight / 4) || (dy > 36 && dy / Math.max(1, e.timeStamp - t0) > 0.55))) via();
    };
    carta.addEventListener('touchend', fine); carta.addEventListener('touchcancel', fine);
  }
  document.addEventListener('click', function (e) { var x = e.target.closest('[data-fog-x]'); if (x) chiudi(x.closest('.fog')); });
  document.addEventListener('keydown', function (e) {
    var f = pila[pila.length - 1]; if (!f || /(^| )(dayform-open|ib-on|ms-open)( |$)/.test(document.documentElement.className) || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); chiudi(f); return; }
    if (e.key !== 'Tab') return;
    var l = Array.from(f.querySelectorAll('button,input,select,summary,a[href],[tabindex="0"]')).filter(function (x) { return !x.disabled && x.getClientRects().length; }), a = l[0], z = l[l.length - 1], ora = document.activeElement;
    if (!f.contains(ora)) { e.preventDefault(); if (a) a.focus(); } else if (e.shiftKey && ora === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && ora === z) { e.preventDefault(); a.focus(); }
  });
  /* la tastiera copre il fondo dello schermo: il foglio sale sopra, così Salva si vede sempre */
  var vv = window.visualViewport, alza = function () { var f = pila[pila.length - 1]; if (f) f.style.setProperty('--tastiera', Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + 'px'); };
  if (vv) { vv.addEventListener('resize', alza); vv.addEventListener('scroll', alza); }
  $$('.fog').forEach(function (f) { trascina(f.querySelector('.fog-c'), function () { return f.querySelector('.fog-corpo'); }, function () { chiudi(f); }); });
  return { apri: apri, chiudi: chiudi, trascina: trascina, aperto: function (f) { return pila.indexOf(f) >= 0; } };
})();
