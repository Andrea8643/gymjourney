
/* Aspetto dell'app, deciso prima che la pagina si disegni.
   Tema: scuro (come è nata), chiaro o come il telefono. Il foglio chiaro si chiede a parte e prende il posto degli stili scuri quando è
   arrivato per intero. La pagina non lo aspetta mai: se la rete tarda o manca si apre scura, funziona, e diventa chiara da sola appena
   il foglio c'è. (Un foglio caricato con <link> qui terrebbe ferma tutta l'app quando la rete non risponde.)
   Vista: semplice (solo l'essenziale) o completa. */
window.GJ_aspetto = (function () {
  var root = document.documentElement, mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null, foglio = null, chiesto = false;
  function leggi(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scrivi(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function scelta() { var t = leggi('gj-tema'); return t === 'chiaro' || t === 'auto' ? t : 'scuro'; }
  function chiaro() { var t = scelta(); return t === 'chiaro' || (t === 'auto' && !!(mq && mq.matches)); }
  function mostra() { root.style.visibility = ''; root.style.background = ''; }
  function giro() {
    var on = chiaro() && !!foglio;
    root.classList.toggle('chiaro', on);
    Array.prototype.forEach.call(document.querySelectorAll('style'), function (s) { s.media = (s === foglio) === on ? 'all' : 'not all'; });
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = on ? '#F4F4F7' : '#000000';
  }
  function chiedi() {
    if (chiesto) return; chiesto = true;
    fetch(window.GJ_FOGLIO_CHIARO).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      /* arrivato davvero e per intero, non una pagina d'errore o un pezzo */
      if (t.indexOf('/* Generato da strumenti/costruisci.mjs') !== 0 || t.indexOf('/* fine del tema chiaro */') < 0) return;
      foglio = document.createElement('style'); foglio.id = 'foglio-chiaro'; foglio.textContent = t; document.head.appendChild(foglio); giro();
    }).catch(function () {}).then(function () { chiesto = false; mostra(); });
  }
  function applica() { if (chiaro() && !foglio) chiedi(); giro(); }
  if (chiaro()) {
    /* un attimo di fondo chiaro invece del lampo scuro; al massimo un secondo, poi la pagina si vede comunque */
    root.style.background = '#F4F4F7'; root.style.visibility = 'hidden'; setTimeout(mostra, 1000); chiedi();
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', applica);
  window.addEventListener('online', applica);
  root.classList.toggle('semplice', leggi('gj-vista') === 'semplice');
  return {
    giro: giro, scelta: scelta,
    tema: function (t) { scrivi('gj-tema', t); applica(); },
    vista: function (v) { scrivi('gj-vista', v); root.classList.toggle('semplice', v === 'semplice'); }
  };
})();
