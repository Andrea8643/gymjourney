
/* Correzioni: la pagina interna comunica la sua altezza e quando cambia esercizio */
window.addEventListener('message', function (e) {
  if (e.origin !== location.origin || !e.data || !e.data.gjCorr) return;
  var f = document.getElementById('corr-frame'); if (!f) return;
  if (e.data.gjCorr === 'h' && e.data.h > 0) f.style.height = Math.ceil(e.data.h) + 'px';
  if (e.data.gjCorr === 'nav') { var top = f.getBoundingClientRect().top + window.scrollY - 80; if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); }
});
