
/* G9 · pannello rapido: sceglie cosa registrare e apre il modulo del giorno sul campo giusto */
(function () {
  var fab = document.getElementById('qa-fab'), sheet = document.getElementById('qa-sheet'); if (!fab || !sheet) return;
  var last = null;
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function open() { if (mark) hideHevy(); last = document.activeElement; sheet.hidden = false; fab.setAttribute('aria-expanded', 'true'); document.documentElement.classList.add('qa-open'); requestAnimationFrame(function () { sheet.classList.add('on'); var b = sheet.querySelector('.qa-item'); if (b) b.focus({ preventScroll: true }); }); }
  var grid = sheet.querySelector('.qa-grid'), all = sheet.querySelector('.qa-all'), title = document.getElementById('qa-title'), backBtn = sheet.querySelector('[data-qa-back]'), slot = document.getElementById('qa-hevy'), mark = null;
  /* «Allenamenti»: porta qui il pannello di importazione di Hevy (stesso filtro, stessa anteprima, stesso salvataggio) e lo rimette al suo posto quando si torna indietro o si chiude */
  function showHevy() {
    var hp = document.getElementById('hevy-panel'); if (!hp || !slot) return;
    if (!mark) { mark = document.createComment('hevy-panel'); hp.parentNode.insertBefore(mark, hp); }
    slot.appendChild(hp); slot.hidden = false; grid.hidden = true; all.hidden = true; backBtn.hidden = false; title.textContent = 'Importa allenamenti';
    var pick = hp.querySelector('#imp-file'); if (pick) pick.focus({ preventScroll: true });
  }
  function hideHevy() {
    var hp = document.getElementById('hevy-panel');
    if (mark && hp && mark.parentNode) { mark.parentNode.insertBefore(hp, mark); mark.remove(); }
    mark = null; if (slot) slot.hidden = true; grid.hidden = false; all.hidden = false; backBtn.hidden = true; title.textContent = 'Registra oggi';
  }
  function close(back) { setTimeout(hideHevy, 230); sheet.classList.remove('on'); fab.setAttribute('aria-expanded', 'false'); document.documentElement.classList.remove('qa-open'); setTimeout(function () { if (!sheet.classList.contains('on')) sheet.hidden = true; }, 220); if (back !== false && last && last.isConnected) last.focus({ preventScroll: true }); }
  fab.addEventListener('click', function () { if (sheet.hidden) open(); else close(); });
  sheet.addEventListener('click', function (e) {
    if (e.target.closest('[data-qa-close]')) { close(); return; }
    if (e.target.closest('[data-qa-back]')) { hideHevy(); var f = sheet.querySelector('[data-qa-hevy]'); if (f) f.focus({ preventScroll: true }); return; }
    if (e.target.closest('[data-qa-hevy]')) { showHevy(); return; }
    var b = e.target.closest('[data-qa-field]'); if (!b) return;
    close(false);
    if (window.openDayForm) window.openDayForm(today(), b.dataset.qaField || null);
  });
  document.addEventListener('keydown', function (e) {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var items = Array.from(sheet.querySelectorAll('button,input,select,summary')).filter(function (x) { return !x.disabled && x.getClientRects().length; }), first = items[0], lastB = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastB.focus(); } else if (!e.shiftKey && document.activeElement === lastB) { e.preventDefault(); first.focus(); }
  });
})();


