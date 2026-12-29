
/* Aspetto dell'app, deciso prima che la pagina si disegni.
   Tema: scuro (come è nata), chiaro o come il telefono. Il foglio chiaro si scarica solo se serve e prende il posto degli stili
   scuri; se non arriva (prima volta senza rete) resta il tema scuro.
   Vista: semplice (solo l'essenziale) o completa. */
window.GJ_aspetto = (function () {
  var root = document.documentElement, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null, foglio = null;
  function leggi(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function scelta() { var t = leggi('gj-tema'); return t === 'chiaro' || t === 'auto' ? t : 'scuro'; }
  function chiaro() { var t = scelta(); return t === 'chiaro' || (t === 'auto' && !!(mq && mq.matches)); }
  /* arrivato davvero, non una pagina d'errore o un file vuoto */
  function arrivato() { try { return !!(foglio && foglio.sheet && foglio.sheet.cssRules.length > 500); } catch (e) { return false; } }
  function giro() {
    var on = chiaro() && arrivato();
    root.classList.toggle('chiaro', on);
    Array.prototype.forEach.call(document.querySelectorAll('style'), function (s) { s.media = on ? 'not all' : 'all'; });
    if (arrivato()) foglio.media = on ? 'all' : 'not all';
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = on ? '#F4F4F7' : '#000000';
  }
  function applica() {
    if (chiaro() && !foglio) {
      foglio = document.createElement('link'); foglio.rel = 'stylesheet'; foglio.id = 'foglio-chiaro'; foglio.href = window.GJ_FOGLIO_CHIARO;
      foglio.onload = giro; foglio.onerror = function () { foglio.remove(); foglio = null; giro(); };
      document.head.appendChild(foglio);
    } else giro();
  }
  if (chiaro()) {
    /* scritto nella pagina mentre si apre: il browser lo aspetta e non si vede il lampo scuro */
    document.write('<link rel="stylesheet" id="foglio-chiaro" href="' + window.GJ_FOGLIO_CHIARO + '">');
    foglio = document.getElementById('foglio-chiaro');
    if (foglio) { foglio.onload = giro; foglio.onerror = function () { foglio.remove(); foglio = null; giro(); }; }
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', applica);
  root.classList.toggle('semplice', leggi('gj-vista') === 'semplice');
  return {
    giro: giro, scelta: scelta,
    tema: function (t) { scrivi('gj-tema', t); applica(); },
    vista: function (v) { scrivi('gj-vista', v); root.classList.toggle('semplice', v === 'semplice'); }
  };
})();
