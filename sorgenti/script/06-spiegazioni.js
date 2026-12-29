
/* «i» del piano di oggi → la riga giusta del Profilo */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-pfopen]'); if (!b || !window.GJ) return;
  e.preventDefault();
  var id = b.dataset.pfopen;
  window.GJ.show('dati');
  setTimeout(function () {
    var d = document.getElementById('pf-' + id); if (!d) return;
    if (!d.open) d.open = true;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 320);
});
