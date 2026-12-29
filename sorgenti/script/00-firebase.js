
/* Problemi della pagina: restano sul dispositivo (gli ultimi 20, senza dati del diario) e, con l'account collegato, anche nel
   proprio spazio privato. Così un guasto su un telefono non passa inosservato. */
window.GJ_problemi = (function () {
  var KEY = 'gj-problemi', visti = {}, api = { lista: lista, salva: salva, nuovo: null };
  function lista() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function salva(l) { try { if (l.length) localStorage.setItem(KEY, JSON.stringify(l.slice(-20))); else localStorage.removeItem(KEY); } catch (e) {} }
  function segna(msg, dove) {
    msg = String(msg || '').slice(0, 300); dove = String(dove || '').replace(/https?:\/\/[^\s)]*\//g, '').slice(0, 500);
    /* avvisi innocui del browser ed errori di altri siti, di cui non si sa niente */
    if (!msg || /ResizeObserver loop|^Script error/.test(msg) || visti[msg + dove]) return;
    visti[msg + dove] = 1;
    var l = lista(); l.push({ at: new Date().toISOString(), msg: msg, dove: dove, v: window.GJM && window.GJM.V || '', tel: String(navigator.userAgent || '').slice(0, 160) }); salva(l);
    if (api.nuovo) try { api.nuovo(); } catch (e) {}
  }
  window.addEventListener('error', function (e) { segna(e.message, e.error && e.error.stack); });
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && /permission-denied|unavailable|network|auth\//.test(r.code || '')) return; segna('Promessa: ' + (r && r.message || r), r && r.stack); });
  return api;
})();
/* Configurazione del progetto Firebase (Impostazioni progetto → Le tue app). Questi valori sono pubblici per natura:
   a proteggere i dati sono l'accesso con password e le regole di Firestore. */
window.GJ_FIREBASE = {
  apiKey: 'AIzaSyCBKM666qESfZA_nPCGYBqE1ddroFJGY9Y',
  authDomain: 'gymjourney-2df4b.firebaseapp.com',
  projectId: 'gymjourney-2df4b',
  storageBucket: 'gymjourney-2df4b.firebasestorage.app',
  messagingSenderId: '1081851663787',
  appId: '1:1081851663787:web:9a4f74541f338ffc58eeee'
};
