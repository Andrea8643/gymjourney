/* ===== Oggi: che cosa segnerà la bilancia, quanto è grasso, quanto è acqua, quando torna a dire il vero =====
   I numeri vengono tutti dal motore; qui si scelgono solo le parole. Il riquadro guarda una mattina alla volta, e il giorno c'è
   sempre scritto: finché manca il peso di oggi è quella di oggi, con il cibo di ieri (E.weight.morning); scritto il peso diventa
   quella di domani, con il cibo di oggi (E.weight.tomorrow). Così il numero di domani parte sempre da una pesata vera. */
function dmBilancia() { var w = state.E && state.E.weight; return w ? w.morning || w.tomorrow : null; }
/* 90 g, 650 g, 1,2 kg */
function pesoPiccolo(kg) { var a = Math.abs(kg), g = Math.round(a * 100) * 10; return g >= 1000 ? fmt(a, 1) + '\u00a0kg' : fmt(g, 0) + '\u00a0g'; }
function pesoSegno(kg) { var t = pesoPiccolo(kg); return t === '0\u00a0g' ? t : (kg > 0 ? '+' : '−') + t; }
function giornoIntero(d) { var p = parseD(d); return DOWL[(p.getDay() + 6) % 7] + ' ' + p.getDate() + ' ' + MESI_L[p.getMonth()]; }
/* «110 g più del solito», «come al solito» */
function rispettoAlSolito(v, u, unita) { var d = v - u; return Math.abs(d) < Math.max(0.08 * u, unita === ' g' ? 5 : 60) ? 'come al solito' : fmt(Math.abs(d), 0) + (d > 0 ? ' più' : ' meno') + ' del solito'; }

/* ---------- che cosa hai mangiato? tre domande da toccare, solo se la giornata è molto più abbondante del solito ----------
   4000 kcal di dolci pesano un chilo scarso, di verdura cinque: cambia quanto cibo resta in pancia, e quanto sale. Le risposte
   stanno nel giorno (campo «cibo»: k tipi, s sale, h ora, i calorie scritte in quel momento) e il motore le usa anche nei
   giorni dopo. Si possono cambiare sempre; se dopo arriva altro cibo tornano da sole, già compilate */
var DM_Q = {
  k: [['dolci', 'Dolci e creme', '#E8589A', '<path d="M6.2 11a5.8 5.8 0 0 1 11.6 0"/><path d="M4.8 11h14.4l-1.7 8.2a1 1 0 0 1-1 .8h-9a1 1 0 0 1-1-.8z"/><path d="M12 5.2V3.6M10 14.2l.5 2.8M14 14.2l-.5 2.8"/>'],
    ['pizza', 'Pizza e panini', '#EC5B2A', '<path d="M3.8 6.6c5-2.8 11.4-2.8 16.4 0L12 20.6z"/><path d="M5.6 9.8c4-2 8.8-2 12.8 0"/><path d="M10.4 12.8h.01M13.6 13.4h.01M12 16.6h.01"/>'],
    ['snack', 'Fritti e snack', '#D99A00', '<path d="M5.8 10.4h12.4L17 20.2H7z"/><path d="M8.4 10.2V4.8M12 10.2V3.6M15.6 10.2V5.4"/>'],
    ['piatti', 'Primi e secondi', '#9A6BF0', '<path d="M3.8 12h16.4a8.2 8.2 0 0 1-16.4 0z"/><path d="M9 8.6c0-1.6 1.2-1.6 1.2-3.2M14 8.6c0-1.6 1.2-1.6 1.2-3.2"/>'],
    ['verdura', 'Verdura e frutta', '#22A652', '<path d="M5 19C4.6 9.6 9.8 4.8 19.4 4.6 19.8 14.4 14.8 19.6 5 19z"/><path d="M5 19l7.6-7.6"/>'],
    ['bere', 'Alcol e bibite', '#2F86F5', '<path d="M6 4h12l-1.5 15.1a1 1 0 0 1-1 .9h-7a1 1 0 0 1-1-.9z"/><path d="M6.6 9.6h10.8"/>']],
  s: [['poco', 'Poco'], ['normale', 'Normale'], ['molto', 'Molto']],
  h: [['presto', 'Entro le 20'], ['medio', '20–22'], ['tardi', 'Dopo le 22']]
};
var DM_POSATE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17.5 13V3c-2.4 1-3.5 3.4-3.5 6.4 0 2 1.1 3.6 3.5 3.6zM17.5 13v8"/></svg>', DM_SPUNTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9.5"/></svg>';
var DM_MATITA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4.4L15.8 4.8a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.4 19z"/><path d="m13.6 7 3.4 3.4"/></svg>';
function dmNome(q, v) { var x = DM_Q[q].filter(function (y) { return y[0] === v; })[0]; return x ? x[1] : ''; }
function dmTipi(q) { var r = q.risposte || {}; return (Array.isArray(r.k) ? r.k : []).filter(function (x) { return dmNome('k', x); }); }
function dmRisposto(q) { var r = q.risposte || {}; return dmTipi(q).length > 0 || !!r.s || !!r.h; }
function dmLetto(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
/* le domande servono: dopo le risposte è arrivato altro cibo; oppure giornata insolita, nessuna risposta, niente nei nomi
   dei pasti, non saltate */
function dmServe(q) { return !!q && (!!q.nuove || q.insolito && !dmRisposto(q) && !q.pasti.length && dmLetto('gj-dm-salta') !== q.d); }
/* «l'ho visto» e la × valgono per quelle calorie: se ne arrivano altre si torna a dirlo */
function dmChiave(q) { return q.nuove ? q.d + ':' + Math.round(q.kcal) : q.d; }
function domaniDomanda(q, stima, quando) {
  if (!q) return '';
  var r = q.risposte || {}, k = dmTipi(q), ha = dmRisposto(q), oggi = q.d === todayStr(), dai = !ha && q.insolito && q.pasti.length, nuove = q.nuove || (state.dmNuove && state.dmNuove.d === q.d ? state.dmNuove.n : 0);
  if (state.dmAperta !== q.d && !dmServe(q)) {
    if (!ha && !dai) return q.kcal > 0 ? '<div class="dm-detto"><span><b>Che cosa hai mangiato ' + (oggi ? 'oggi' : 'ieri') + '?</b> Se lo dici, ' + (dmVisto(q) ? 'imparo quanto ti pesa' : 'il numero è più preciso') + '.</span><button type="button" class="dm-cambia" data-dm-apri="' + q.d + '">Rispondi</button></div>' : '';
    var detto = ha ? k.map(function (x) { return dmNome('k', x); }).concat(r.s ? [{ poco: 'poco salato', normale: 'salato il giusto', molto: 'molto salato' }[r.s]] : [], r.h ? [{ presto: 'finito entro le\u00a020', medio: 'finito fra\u00a020\u00a0e\u00a022', tardi: 'finito dopo le\u00a022' }[r.h]] : []) : q.pasti.map(function (x) { return dmNome('k', x); });
    return '<div class="dm-detto"><span><b>' + (oggi ? 'Oggi' : 'Ieri') + ':</b> ' + esc(detto.filter(Boolean).join(' · ')) + '</span><button type="button" class="dm-cambia" data-dm-apri="' + q.d + '">' + DM_MATITA + 'Cambia</button></div>';
  }
  var gruppo = function (i, n, titolo, nota) {
    var fatta = n === 'k' ? k.length > 0 : !!r[n];
    return '<div class="dm-q" role="group" aria-label="' + titolo + '"><p class="dm-passo' + (fatta ? ' fatta' : '') + '"><i aria-hidden="true">' + (fatta ? DM_SPUNTA : i) + '</i><b>' + titolo + '</b>' + (nota ? '<span>' + nota + '</span>' : '') + '</p><div class="dm-chips' + (n === 'k' ? ' con-icona' : '') + '">' + DM_Q[n].map(function (x) {
      var on = n === 'k' ? k.indexOf(x[0]) >= 0 : r[n] === x[0], tocca = '<button type="button" data-dmq="' + n + ':' + x[0] + '" data-dmd="' + q.d + '" aria-pressed="' + on + '">';
      return tocca + (x[3] ? '<i class="dm-i" style="--c:' + x[2] + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + x[3] + '</svg></i><span>' + x[1].replace(' e ', '<br>e ') + '</span><em aria-hidden="true">' + (on ? DM_SPUNTA : '') + '</em>' : x[1]) + '</button>';
    }).join('') + '</div></div>';
  };
  return '<div class="dm-chiedi tinta" role="group" aria-label="Domande su che cosa hai mangiato" tabindex="-1"><div class="dm-ehi"><i aria-hidden="true">' + DM_POSATE + '</i><p><b>' + (nuove ? 'Hai ' + (nuove > 0 ? 'aggiunto altre ' : 'tolto ') + fmt(Math.abs(nuove), 0) + '\u00a0kcal' + (oggi ? '' : nuove > 0 ? ' a ieri' : ' da ieri') : q.insolito ? (oggi ? 'Oggi' : 'Ieri') + ' hai mangiato ' + fmt(q.inPiu, 0) + '\u00a0kcal più del solito' : 'Dimmi che cosa hai mangiato ' + (oggi ? 'oggi' : 'ieri')) + '</b><span>' + (nuove ? 'Le risposte vanno ancora bene? Tocca quelle da cambiare.' : 'Tocca le risposte qui sotto.') + '</span></p></div>'
    + gruppo(1, 'k', 'Che cosa?', 'anche più di uno') + gruppo(2, 's', 'Quanto era salato?') + gruppo(3, 'h', 'A che ora hai finito?')
    + '<div class="dm-fine">' + (dmVisto(q) ? '<p>Imparo quanto ti pesa: la prossima volta sarà più preciso.</p>' : stima ? '<p>' + quando + '<b>' + stima + ' kg</b></p>' : '<p>Mi serve per il peso di domani.</p>') + (ha ? '<button type="button" class="btn" data-dm-fatto="' + q.d + '">' + (q.nuove ? 'Vanno bene' : 'Fatto') + '</button>' : '<button type="button" class="linkbtn small" data-dm-salta="' + q.d + '">Salta</button>') + '</div></div>';
}
/* ---------- il pop-up: compare da solo, in ogni sezione, quando ci sono domande che non si vedono; un tocco porta lì ----------
   Resta finché non si risponde, non si arriva alle domande o non lo si chiude (la × vale per tutto quel giorno) */
function dmInVista() {
  var c = document.querySelector('#domani-card .dm-chiedi'); if (!c) return false;
  var b = c.getBoundingClientRect(); return b.height > 0 && b.top < window.innerHeight * 0.66 && b.bottom > 170;
}
/* le finestre aperte, gli altri avvisi e chi sta scrivendo vengono prima */
function dmLibero() {
  if ((intro && !intro.gone && document.getElementById('intro')) || /(^| )(intro-on|dayform-open|qa-open|ib-on|ms-open|profile-modal-open|recipe-dialog-open|gj-game-modal-open)( |$)/.test(document.documentElement.className)) return false;
  var a = document.activeElement; if (a && a.matches && a.matches('textarea,input:not([type=range]):not([type=checkbox]):not([type=radio])')) return false;
  return !Array.prototype.some.call(document.querySelectorAll('dialog[open],[aria-modal="true"],#still-complete,.gj-cheer'), function (x) { return x.getClientRects().length > 0; });
}
/* le domande della mattina che si guarda e, finché non ci si pesa, anche quella su una giornata abbondante di oggi: serve a domani */
function dmDomande() {
  var t = dmBilancia(), o = state.E && state.E.weight && state.E.weight.tomorrow, L = t && !t.none && t.domanda ? [t.domanda] : [], q = o && o !== t && !o.none ? o.domanda : null;
  if (q && q.d === todayStr() && (q.insolito || q.nuove || dmRisposto(q))) L.push(q);
  return L;
}
function dmDomanda() { var L = dmDomande(); return L.filter(dmServe)[0] || L[0] || null; }
/* la bilancia ha già visto quel giorno: le risposte non cambiano più il numero, insegnano quanto pesa quel cibo a questa persona */
function dmVisto(q) { var t = dmBilancia(); return !!(t && t.ultima && t.ultima.d > q.d); }
function dmPer(d) { return dmDomande().filter(function (q) { return q.d === d; })[0] || null; }
function domaniPopup() {
  var q = dmDomanda(), pop = document.getElementById('dm-pop'), acceso = !!pop && pop.classList.contains('on');
  var serve = dmServe(q), chiave = serve ? dmChiave(q) : ''; if (serve && (dmLetto('gj-dm-pop') === chiave || state.dmVisto === chiave)) serve = false;
  if (serve && dmInVista()) { state.dmVisto = chiave; serve = false; }
  if (serve && !dmLibero()) { serve = false; dmPopupPresto(700); }
  if (!serve) { if (acceso) { pop.classList.remove('on'); setTimeout(function () { if (!pop.classList.contains('on')) pop.hidden = true; }, RM ? 0 : 300); } return; }
  if (!pop) { pop = document.createElement('div'); pop.id = 'dm-pop'; pop.className = 'dm-pop tinta'; pop.hidden = true; pop.setAttribute('role', 'status'); document.body.appendChild(pop); }
  var t = dmBilancia(), giorno = q.d === todayStr() ? 'oggi' : 'ieri', quale = t.d === todayStr() ? (q.d === todayStr() ? '' : 'oggi') : 'domani';
  if (acceso && pop.dataset.k === chiave && pop.dataset.g === giorno) return;
  pop.dataset.k = chiave; pop.dataset.g = giorno;
  /* si tocca dappertutto, ma i comandi veri sono due: «Rispondi» e la × */
  pop.innerHTML = '<div class="dm-pop-c" data-dm-vai><i aria-hidden="true">' + DM_POSATE + '</i><p><b>' + (q.nuove ? 'Hai ' + (q.nuove > 0 ? 'aggiunto altro cibo!' : 'cambiato il cibo di ' + giorno + '!') : 'Ehi, ' + giorno + ' hai mangiato più del solito!') + '</b><span>' + (q.nuove ? (quale ? 'Il peso di ' + quale + ' è già ricalcolato. ' : '') + 'Le tue risposte vanno ancora bene?' : dmVisto(q) ? 'Rispondi a 3 domande: imparo quanto ti pesa, e la prossima volta sarà più preciso.' : 'Rispondi a 3 domande: il peso di ' + (quale || 'domani') + ' sarà più preciso.') + '</span></p><button type="button" class="dm-pop-cta" data-dm-vai>' + (q.nuove ? 'Controlla' : 'Rispondi') + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div><button type="button" class="dm-pop-x" data-dm-popx aria-label="Chiudi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';
  pop.hidden = false; void pop.offsetWidth; pop.classList.add('on');
}
function dmPopupPresto(ms) { clearTimeout(state.dmPopT); state.dmPopT = setTimeout(domaniPopup, ms || (document.querySelector('#dm-pop.on') ? 60 : 900)); }
/* porta in vista il riquadro; se con le domande aperte non ci sta tutto fra l'orologio e la barra, parte dalle domande.
   Le schede ancora sotto lo schermo sono spostate dall'animazione d'ingresso: conta il posto vero, non quello che si vede ora */
function dmAlto(e) { var y = 0; while (e) { y += e.offsetTop; e = e.offsetParent; if (e) y += e.clientTop; } return y; }
function dmInquadra(card) {
  var m = parseFloat(getComputedStyle(card).scrollMarginTop) || 12, t = document.querySelector('.tabs').getBoundingClientRect(), fondo = (t.top > window.innerHeight / 2 ? t.top : window.innerHeight) - 12;
  var c = card.querySelector('.dm-chiedi') || card, a = dmAlto(card), b = dmAlto(c), y = b + c.offsetHeight - a > fondo - m ? b : a;
  try { window.scrollTo({ top: y - m, behavior: RM ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, y - m); }
}
function dmVai() {
  var q = dmDomanda(), volte = 0; if (!q) return;
  state.dmVisto = dmChiave(q); domaniPopup();
  /* da un'altra sezione il riquadro va prima disegnato: si aspetta che ci sia */
  var arriva = function () {
    var card = document.getElementById('domani-card'), c = card && card.querySelector('.dm-chiedi'); if (!c || !c.offsetHeight) { if (volte++ < 20) setTimeout(arriva, 60); return; }
    dmInquadra(card); c.focus({ preventScroll: true });
    c.classList.add('dm-lampo'); setTimeout(function () { c.classList.remove('dm-lampo'); }, 2600);
  };
  if (state.tab === 'oggi') arriva(); else { show('oggi'); setTimeout(arriva, 120); }
}
(function () {
  var fermo = 0, guarda = function () { if (!fermo && document.querySelector('#dm-pop.on')) fermo = requestAnimationFrame(function () { fermo = 0; if (dmInVista()) domaniPopup(); }); };
  window.addEventListener('scroll', guarda, { passive: true }); window.addEventListener('resize', guarda);
})();
/* la risposta si salva subito, con le calorie di quel momento; il giorno in cui il giorno è stato scritto (_k) non cambia.
   Senza domanda (n) conferma quelle di prima */
function dmRispondi(d, n, v) {
  var next = JSON.parse(JSON.stringify(state.days.get(d) || {})), c = next.cibo && typeof next.cibo === 'object' && !Array.isArray(next.cibo) ? next.cibo : {}, q = dmPer(d);
  if (q && q.nuove) state.dmNuove = { d: d, n: q.nuove };
  if (n === 'k') { var k = Array.isArray(c.k) ? c.k : [], i = k.indexOf(v); if (i >= 0) k.splice(i, 1); else k.push(v); if (k.length) c.k = k; else delete c.k; }
  else if (n) { if (c[n] === v) delete c[n]; else c[n] = v; }
  delete c.i; if (Object.keys(c).length) { if (q && q.kcal > 0) c.i = Math.round(q.kcal); next.cibo = c; } else delete next.cibo;
  next.date = d; state.dmAperta = n ? d : null; state.days.set(d, next); renderAll();
  Promise.resolve(saveDoc('days/' + d, next)).catch(function () {});
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-dmq],[data-dm-fatto],[data-dm-salta],[data-dm-apri],[data-dm-vai],[data-dm-popx]'); if (!b) return;
  if (b.hasAttribute('data-dm-vai')) { dmVai(); return; }
  if (b.hasAttribute('data-dm-popx')) { try { localStorage.setItem('gj-dm-pop', b.parentNode.dataset.k); } catch (er) {} state.dmVisto = b.parentNode.dataset.k; domaniPopup(); return; }
  if (b.dataset.dmq) { var q = b.dataset.dmq.split(':'); dmRispondi(b.dataset.dmd, q[0], q[1]); return; }
  if (b.dataset.dmSalta) { try { localStorage.setItem('gj-dm-salta', b.dataset.dmSalta); } catch (er) {} }
  var qf = b.dataset.dmFatto && dmPer(b.dataset.dmFatto);
  if (qf && qf.nuove) dmRispondi(qf.d); state.dmNuove = null;
  state.dmAperta = b.dataset.dmApri || null; renderDomani();
  /* finite le domande il riquadro si accorcia: se il numero è rimasto sopra lo schermo, ci si torna */
  var card = document.getElementById('domani-card'); if (card && (b.dataset.dmApri || card.getBoundingClientRect().top < 0)) dmInquadra(card);
});

/* linea della bilancia (mattina per mattina) sopra o sotto la linea del peso vero: lo spazio in mezzo è acqua e cibo */
function domaniGrafico(P, vero) {
  var n = P.length, all = P.map(function (p) { return p.c; }).concat(vero), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), mid = (lo + hi) / 2, span = Math.max(0.8, (hi - lo) * 1.34);
  var X = function (i) { return (i + 0.5) / n * 100; }, Y = function (v) { return 50 - (v - mid) / span * 100; };
  var curva = function (v, da) { return v.map(function (y, i) { if (!i) return (da ? 'L' : 'M') + X(0).toFixed(2) + ' ' + Y(y).toFixed(2); var m = (X(i - 1) + X(i)) / 2; return 'C' + m.toFixed(2) + ' ' + Y(v[i - 1]).toFixed(2) + ' ' + m.toFixed(2) + ' ' + Y(y).toFixed(2) + ' ' + X(i).toFixed(2) + ' ' + Y(y).toFixed(2); }).join(''); };
  var retta = function (v) { return 'M0 ' + Y(v[0]).toFixed(2) + v.map(function (y, i) { return 'L' + X(i).toFixed(2) + ' ' + Y(y).toFixed(2); }).join('') + 'L100 ' + Y(v[n - 1]).toFixed(2); };
  var w = P.map(function (p) { return p.c; }), sopra = w.reduce(function (s, x, i) { return s + x - vero[i]; }, 0) >= 0;
  var area = curva(w) + vero.slice().reverse().map(function (y, i) { return 'L' + X(n - 1 - i).toFixed(2) + ' ' + Y(y).toFixed(2); }).join('') + 'Z';
  return '<div class="dm-graf" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false"><path class="dm-area" d="' + area + '"/><path class="dm-vero" d="' + retta(vero) + '"/><path class="dm-linea" d="' + curva(w) + '"/></svg>'
    + P.map(function (p, i) { return '<i class="' + (p.domani ? 'dm-qui' : '') + '" style="left:' + X(i).toFixed(2) + '%;top:' + Y(p.c).toFixed(2) + '%"></i>'; }).join('')
    + '<span class="dm-nome" style="' + (sopra ? 'top:calc(' + Y(vero[n - 1]).toFixed(2) + '% + 5px)' : 'bottom:calc(' + (100 - Y(vero[n - 1])).toFixed(2) + '% + 5px)') + '">peso vero</span></div>';
}
/* il numero da scrivere si rifà a ogni dato nuovo; se è cambiato il cibo si dice da quale numero viene. Quello detto ieri sera per
   stamattina resta lo stesso finché non cambia niente, e dopo la pesata il confronto si fa con quello che si era letto davvero.
   È un appunto di questo telefono: { d: mattina, c: numero, f e g: con quali dati, da e ora: il numero di prima, detto: la mattina prima } */
function dmNumero(t) {
  var chi = 'gj-dm-numero-' + (window.GJ_user && GJ_user.uid || 'local'), prima = window.GJ_PROVA ? null : dmLetto(chi), p = null, c = rnd(t.c, 1), G = [addDays(t.base, -1), t.base].map(function (d) { return state.days.get(d) || {}; });
  var f = G.map(function (x) { return ['kcal', 'protein', 'carbs', 'fat', 'fiber'].map(function (k) { return +x[k] || 0; }).join('/'); }).join(' '), g = JSON.stringify(G.map(function (x) { return [x.cibo || 0, x.weight || 0, x.st && x.st.kcal || 0]; }));
  try { p = JSON.parse(prima); } catch (e) {}
  if (!p || p.d !== t.d) p = { d: t.d, detto: p && p.c ? { d: p.d, c: p.c } : null };
  else if (t.d === todayStr() && p.f === f && p.g === g && Math.abs(p.c - c) < 0.15) c = p.c;
  else if (p.f !== f && p.c !== c) { p.da = p.c; p.ora = hm(Date.now()); }
  p.c = c; p.f = f; p.g = g; var ora = JSON.stringify(p);
  if (ora !== prima && !window.GJ_PROVA) try { localStorage.setItem(chi, ora); localStorage.removeItem(chi.replace('numero', 'stima')); } catch (e) {}
  return { c: c, detto: p.detto && p.detto.d === todayStr() ? p.detto.c : null, nota: p.da == null || p.da === c ? '' : '<p class="dm-agg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path d="M19.6 3.4v4h-4"/></svg><span>Ricalcolato alle ' + p.ora + ' con il cibo nuovo: prima era <b>' + fmt(p.da, 1) + ' kg</b></span></p>' };
}

/* ---------- impara: quanto ha sbagliato stamattina, che cosa ha corretto, che cosa sa di te ---------- */
var DM_CAUSE = { carbo: 'i carboidrati pesano', sale: 'il sale pesa', pancia: 'il cibo in pancia pesa', tardi: 'mangiare tardi pesa', tanto: 'le grandi mangiate pesano', palestra: 'la palestra pesa', dolci: 'dolci e creme pesano', pizza: 'pizza e panini pesano', snack: 'fritti e snack pesano', piatti: 'primi e secondi pesano', verdura: 'verdura e frutta pesano', bere: 'alcol e bibite pesano' };
function dmEsito(t, detto) {
  var u = t.prova && t.prova.ultima; if (!u || u.d !== todayStr() || t.d === u.d) return '';
  /* quello che si era letto: su questo telefono, o la fotografia di stamattina se la si è aperta altrove. Se non lo si era letto
     è quello che avrebbe detto il calcolo di adesso, e si dice così */
  var foto = state.prev.get(u.d); if (detto == null && foto && foto.morning && foto.morning.c > 0) detto = rnd(foto.morning.c, 1);
  var prima = detto != null ? detto : rnd(u.prevista, 1), ora = rnd(u.pesata, 1), e = rnd(ora - prima, 1), a = Math.abs(e), bene = a <= 0.2, k = u.corretto.filter(function (x) { return Math.abs(x.kg) >= 0.03 && DM_CAUSE[x.k]; })[0];
  return '<div class="dm-esito' + (bene ? ' bene' : '') + '"><i aria-hidden="true">' + (bene ? DM_SPUNTA : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M6.5 ' + (e > 0 ? '9.5 12 4l5.5 5.5' : '14.5 12 20l5.5-5.5') + '"/></svg>') + '</i><p><b>' + (a < 0.05 ? 'Stamattina: numero giusto' : bene ? 'Stamattina: quasi giusto' : 'Stamattina: sbagliato di ' + pesoPiccolo(e)) + '</b><span>' + (detto != null ? 'Avevo' : 'Avrei') + ' detto ' + fmt(prima, 1) + ' kg, hai segnato ' + fmt(ora, 1) + '. '
    + (k ? 'Ho corretto: su di te ' + DM_CAUSE[k.k] + (k.kg * k.x > 0 ? ' più' : ' meno') + ' di quanto pensavo.' : bene ? '' : 'Per ora è un’oscillazione: se si ripete, correggo i conti.') + '</span></p></div>';
}
/* le cose imparate che si discostano davvero dalla media, viste almeno tre volte */
function dmFatti(t) {
  var T = { carbo: function (x) { return Math.abs(t.risposta.cento) < 0.05 ? '' : '100 g di carboidrati in più ti fanno segnare circa <b>' + pesoPiccolo(t.risposta.cento) + '</b> in più: ' + x + ' della media.'; }, sale: function (x) { return 'Il sale ti trattiene <b>' + x + '</b> acqua della media.'; }, pancia: function (x) { return 'Quello che mangi ti pesa in pancia <b>' + x + '</b> della media.'; }, tardi: function (x) { return 'Finire di mangiare tardi ti pesa <b>' + x + '</b> della media.'; }, tanto: function (x) { return 'Dopo una grande mangiata segni <b>' + x + '</b> di quanto dicono le medie.'; }, palestra: function (x, r) { return 'La mattina dopo la palestra segni circa <b>' + pesoPiccolo(r.v) + '</b> in ' + x + '.'; } };
  var g = t.imparato.filter(function (r) { return r.k === 'tanto'; })[0], via = Math.max(2, Math.round(Math.log(0.12) / Math.log(t.risposta.resta)));
  return (g && g.volte >= 2 ? ['Dopo una grande mangiata ci metti circa <b>' + via + ' giorni</b> a tornare al tuo peso vero.'] : []).concat(t.imparato.filter(function (r) { var d = Math.abs(r.v - r.media); return T[r.k] && r.volte >= 3 && d >= 0.35 * r.sd0 && d >= 0.7 * r.sd; }).sort(function (a, b) { return Math.abs(b.v - b.media) / b.sd0 - Math.abs(a.v - a.media) / a.sd0; }).map(function (r) { return T[r.k](r.v > r.media ? 'più' : 'meno', r); }).filter(Boolean)).slice(0, 3);
}
function dmImparato(t) {
  var p = t.prova, e = p.errore, F = dmFatti(t), L = p.tappe, mx = Math.max.apply(null, L.map(function (x) { return x.e; }).concat([0.01])), sceso = p.prima != null && p.prima - e >= 0.03;
  var quanto = e == null ? '<p class="dm-sb">Mi servono ancora ' + (5 - p.n) + ' pesate per dirti di quanto sbaglio.</p>' : '<div class="dm-sb"><p><b>' + pesoPiccolo(e) + '</b><span>di errore medio ' + (p.grandi ? 'nei giorni normali' : 'nelle ultime 4 settimane') + (sceso ? '. Prima erano ' + pesoPiccolo(p.prima) : '') + '.</span></p>'
    + (L.length > 1 ? '<ol class="dm-tappe" aria-label="Di quanto ho sbagliato in media, quattro settimane alla volta">' + L.map(function (x, i) { return '<li class="' + (i === L.length - 1 ? 'on' : '') + '"><em>' + Math.round(x.e * 100) * 10 + '</em><i style="--h:' + (x.e / mx).toFixed(3) + '"></i><small>' + (i === L.length - 1 ? 'adesso' : fmtShort(x.da)) + '</small></li>'; }).join('') + '</ol>' : '') + (p.grandi ? '<p class="dm-serve">Dopo una grande mangiata sbaglio di <b>' + pesoPiccolo(p.grandi.e) + '</b>' + (p.grandi.n >= 4 && p.grandi.senza - p.grandi.e >= 0.03 ? '. Senza imparare da te sarebbero ' + pesoPiccolo(p.grandi.senza) : ', per ora' + (p.grandi.n < 6 ? ': ne ho viste solo ' + p.grandi.n : '')) + '.</p>' : '') + '</div>';
  var tipi = '<div class="dm-mille"><div><h4>Su di te, 1000 kcal in più</h4><p>Quanto segna la bilancia la mattina dopo, e quante volte l’ho visto.</p></div><ul>' + DM_Q.k.map(function (x) {
    var m = t.mille.tipi.filter(function (y) { return y.k === x[0]; })[0]; if (!m) return '';
    return '<li class="' + (m.volte ? 'on' : '') + '"><i class="dm-i" style="--c:' + x[2] + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + x[3] + '</svg></i><span>' + x[1] + '</span><b>' + pesoSegno(m.kg + t.mille.grasso) + '</b><small>' + (m.volte ? m.volte + (m.volte === 1 ? ' volta' : ' volte') : 'stima') + '</small></li>';
  }).join('') + '</ul><p>Restano solo ' + pesoPiccolo(t.mille.grasso) + ': il resto è acqua e cibo, e se ne va.</p></div>';
  return '<details class="g3-more dm-impara" data-avanzato' + (state.dmImparaOpen ? ' open' : '') + '><summary><span>Che cosa ho imparato di te<small>' + (e == null ? 'Comincio dalle tue pesate' : 'Sbaglio in media di ' + pesoPiccolo(e) + (p.grandi ? ' nei giorni normali' : '')) + '</small></span></summary><div class="g3-more-body">' + quanto + (F.length ? '<ul class="dm-fatti">' + F.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + tipi + '</div></details>';
}

function domaniHTML(t) {
  if (!t) return '';
  var oggi = todayStr(), qui = !t.none && t.d === oggi, d0 = t.none ? addDays(oggi, 1) : t.d;
  var testa = '<div class="dm-testa"><span class="dm-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17c3-9 6-9 8-4s5 4 8-6"/><path d="M16.5 7H20v3.5"/></svg></span><div><h2>' + (qui ? 'Oggi' : 'Domani') + ' sulla bilancia</h2><p>' + giornoIntero(d0) + '</p></div><button type="button" class="ib" data-rule="domani" aria-label="Spiegazione: il peso di domani" title="Spiegazione">i</button></div>';
  var scrivi = '<button type="button" class="btn dm-scrivi" data-addfield="weight" data-adddate="' + oggi + '">Scrivi il peso di oggi</button>';
  if (t.none) {
    if (!/pesata/.test(t.why) && state.days.get(oggi) && +state.days.get(oggi).weight > 0) return '';
    return testa + '<p class="dm-manca">' + (t.why === 'pesata_vecchia' ? 'L’ultima pesata è di più di una settimana fa. ' : '') + 'Scrivi il peso di oggi: poi ti dico quanto peserai domani.</p>' + scrivi;
  }
  /* oggi (qui) si guarda il cibo di ieri, domani quello di oggi */
  var N = dmNumero(t), f = t.cibo, u = t.solito, c = N.c, giorno = qui ? 'ieri' : 'oggi', prima = qui ? 'ieri' : 'stamattina', da = t.oggi ? rnd(t.oggi.w, 1) : rnd(t.veroOggi, 1), delta = rnd(c - da, 1), grasso = Math.round(t.grasso * 100) / 100, acqua = delta - grasso, tot = c - rnd(t.vero, 1), surplus = goalDir() > 0;
  var K = fmt(f.kcal, 0) + ' kcal', quale = f.stato === 'completo' ? (f.kcal > 0 ? 'Con le ' + K + ' mangiate ' + giorno : 'Con il digiuno di ' + giorno) : f.stato === 'finora' ? 'Con le ' + K + ' segnate ' + (qui ? 'ieri' : 'finora')
    : qui ? (f.registrate > 0 ? 'Ieri hai segnato solo ' + fmt(f.registrate, 0) + ' kcal: ne conto ' + fmt(f.kcal, 0) + ', come da piano' : 'Ieri non hai segnato le calorie: ne conto ' + fmt(f.kcal, 0) + ', come da piano') : f.registrate > 0 ? 'Se oggi arrivi a ' + K + ': ne hai segnate ' + fmt(f.registrate, 0) : 'Se oggi mangi ' + K + ', come da piano';
  var notaG = grasso > 0.004 ? 'resta' : grasso < -0.004 ? 'perso davvero' : 'nessun cambiamento', notaA = Math.abs(acqua) < 0.05 ? 'come ' + (t.oggi ? prima : 'al solito') : acqua > 0 ? (tot > 0.15 ? 'poi se ne va' : 'torna al suo posto') : (tot < -0.15 ? 'poi torna' : 'sta andando via');
  /* le prossime mattine, fino a quando la bilancia torna a dire il vero: solo dopo la pesata di oggi */
  var r = t.ritorno, quanti = Math.min(6, Math.max(4, (r ? r.giorni : 6) + 1)), G = t.giorni.slice(0, quanti), P = G.map(function (g, i) { return { d: g.d, c: i ? g.c : c, domani: i === 0 }; }), V = G.map(function (g) { return g.vero; });
  if (t.oggi) { P.unshift({ d: t.base, c: t.oggi.w, oggi: true }); V.unshift(t.veroOggi); }
  var mosso = P.some(function (p, i) { return Math.abs(p.c - V[i]) > 0.15; }), fuori = r ? r.giorni - 1 : 0, piu = t.acqua > 0;
  var giorni = '<ol class="dm-giorni" aria-label="Peso previsto ogni mattina">' + P.map(function (p) { return '<li class="' + (p.domani ? 'dm-dom' : r && p.d === r.d ? 'dm-ok' : '') + '"><small>' + (p.oggi ? 'oggi' : p.domani ? 'domani' : DOW[(parseD(p.d).getDay() + 6) % 7]) + '</small><b>' + fmt(p.c, 1) + '</b></li>'; }).join('') + '</ol>';
  var ora = t.oggi ? Math.round(t.oggi.acqua * 20) / 20 : 0, wA = Math.round(t.acqua * 20) / 20, torna = qui
    ? 'Il tuo peso vero è <b>' + fmt(t.vero, 1) + ' kg</b>' + (Math.abs(wA) >= 0.15 ? ': oggi la bilancia dovrebbe segnare ' + pesoPiccolo(wA) + ' in ' + (wA > 0 ? 'più' : 'meno') + ', fra acqua e cibo.' + (r && fuori ? ' Da <b>' + giornoIntero(r.d) + '</b> torna affidabile.' : '') : ': oggi la bilancia è affidabile.')
    : 'Il tuo peso vero è <b>' + fmt(t.veroOggi, 1) + ' kg</b>' + (Math.abs(ora) >= 0.25 ? ': stamattina ' + (ora > 0 ? pesoPiccolo(ora) + ' erano acqua e cibo in più' : 'ti mancavano ' + pesoPiccolo(ora) + ' fra acqua e cibo') : '') + '. '
    + (r && !fuori ? (mosso ? 'Domani' : 'Nessuno sbalzo in vista: domani') + ' la bilancia è affidabile.' : (fuori === 1 ? 'Domani' : r ? 'Per ' + fuori + ' mattine' : 'Per più di due settimane') + ' la bilancia segnerà ' + (piu ? 'più' : 'meno') + ' del vero' + (r ? ': da <b>' + giornoIntero(r.d) + '</b> torna affidabile, se mangi come al solito.' : '.'));
  /* da dove viene: una riga per ogni cosa mangiata, più l'acqua dei giorni prima; insieme fanno il numero del riquadro */
  var q = t.daOggi, prev = f.stato === 'previsto' ? ' previsti' : '', resto = Math.round(acqua * 100) * 10, riga = function (n, col, nota, kg) { var g = Math.round(kg * 100) * 10; resto -= g; return '<li style="--c:' + col + '"><i aria-hidden="true"></i><span><b>' + n + '</b><small>' + nota + '</small></span><em>' + pesoSegno(g / 1000) + '</em></li>'; };
  var righe = '<ul class="dm-righe">'
    + riga('Carboidrati', HEX.carb, fmt(f.c, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.c, u.c, ' g'), q.carboidrati)
    + riga('Proteine', HEX.prot, fmt(f.p, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.p, u.p, ' g'), q.proteine)
    + riga('Grassi', HEX.fat, fmt(f.f, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.f, u.f, ' g') + ': non trattengono acqua', 0)
    + riga('Sale', '#40C4FF', t.carico.come === 'risposte' ? 'stimato da quello che mi hai detto' : t.carico.come === 'pasti' ? 'stimato dai nomi dei pasti' : 'non è nel diario: lo stimo dalle calorie', q.sale)
    + riga('Cibo ancora in pancia', '#C9976B', Math.abs(t.carico.kg) < 0.15 ? 'quantità come al solito' : 'circa ' + fmt(Math.abs(t.carico.kg), 1) + ' kg di cibo in ' + (t.carico.kg > 0 ? 'più' : 'meno') + ' del solito', q.pancia)
    + (Math.abs(q.tuo) >= 0.005 ? riga('Come rispondi tu', '#30D158', 'la differenza che ho imparato dalle tue pesate', q.tuo) : '');
  if (resto) righe += riga('Giorni scorsi', '#93A0E0', t.oggi ? (resto < 0 ? 'acqua e cibo di prima che se ne vanno' : 'quello che ' + (qui ? 'ieri' : 'stamattina') + ' mancava e torna') : resto > 0 ? 'acqua e cibo che hai ancora in corpo' : 'all’ultima pesata eri un po’ sotto il tuo peso vero', resto / 1000);
  righe += '</ul>';
  var conto = (f.stimati ? '<p>I grammi che mancano li ricavo dalle calorie, divise come al tuo solito.</p>' : '') + '<p>Con ' + K + ' mangiate e circa ' + fmt(t.consumo, 0) + ' consumate ' + (grasso > 0.004 ? 'metti su' : grasso < -0.004 ? 'perdi' : 'resti pari con') + ' ' + (Math.abs(grasso) > 0.004 ? 'circa ' + pesoPiccolo(grasso) + ' di ' + (surplus && grasso > 0 ? 'grasso e muscolo' : 'grasso') : 'il grasso') + '.</p>';
  var D = dmDomande().map(function (x) { return domaniDomanda(x, qui && x.d === oggi ? '' : fmt(c, 1), qui ? 'Oggi dovresti pesare circa' : 'Domani peserai circa'); }).join('');
  return testa
    + '<div class="dm-num"><div><b>' + fmt(c, 1) + '<i> kg</i></b><span>' + (Math.abs(delta) < 0.05 ? 'come ' + (t.oggi ? prima : 'il tuo peso vero') : (delta > 0 ? '+' : '−') + fmt(Math.abs(delta), 1) + ' kg ' + (t.oggi ? 'da ' + prima : 'sul peso vero')) + '</span></div><div class="dm-fascia"><span>tra ' + fmt(t.lo, 1) + ' e ' + fmt(t.hi, 1) + '</span><small>8 volte su 10</small></div></div>'
    + '<p class="dm-con">' + quale + '</p>' + N.nota + (qui ? '<div class="dm-pesati">' + scrivi + '<p>Poi ti dico quanto peserai domani.</p></div>' : '') + D + dmEsito(t, N.detto)
    + '<div class="dm-due"><div class="dm-g tinta"><small>' + (surplus ? 'Grasso e muscolo' : 'Grasso vero') + '</small><b>' + pesoSegno(grasso) + '</b><span>' + notaG + '</span></div><div class="dm-a tinta"><small>Acqua e cibo</small><b>' + pesoSegno(acqua) + '</b><span>' + notaA + '</span></div></div>'
    + (qui ? '' : '<div class="dm-dopo' + (mosso ? '' : ' dm-calma') + '" data-avanzato>' + domaniGrafico(P, V) + giorni + '</div>')
    + '<p class="dm-torna"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 15l2 2 4-4"/></svg><span>' + torna + '</span></p>'
    + dmImparato(t)
    + '<details class="g3-more dm-perche" data-avanzato' + (state.domaniOpen ? ' open' : '') + '><summary>Come lo calcolo</summary><div class="g3-more-body"><p>' + (t.oggi ? (qui ? 'Da ieri mattina a oggi' : 'Da stamattina a domani mattina') : (qui ? 'Oggi' : 'Domani mattina') + ', sul tuo peso vero') + ': ' + pesoSegno(acqua) + ' di acqua e cibo.</p>' + righe + conto + '</div></details>';
}
document.addEventListener('toggle', function (e) { var c = e.target.classList; if (c && c.contains('dm-perche')) state.domaniOpen = e.target.open; else if (c && c.contains('dm-impara')) state.dmImparaOpen = e.target.open; }, true);
function renderDomani() {
  var riga = document.getElementById('oggi-peso'); if (!riga) return;
  var box = document.getElementById('domani-card');
  if (!box) { box = document.createElement('section'); box.id = 'domani-card'; box.className = 'panel tinta'; box.dataset.ibs = ''; box.dataset.ibt = 'Il peso di domani'; riga.parentNode.insertBefore(box, riga.nextSibling); }
  var t = dmBilancia(), html = domaniHTML(t); box.setAttribute('aria-label', t && t.d === todayStr() ? 'Oggi sulla bilancia' : 'Domani sulla bilancia');
  box.hidden = !html; dmPopupPresto();
  if (box.gjTesto === html) return;
  /* chi usa la tastiera resta sulla risposta appena toccata */
  var a = document.activeElement, qui = a && box.contains(a) ? a.getAttribute('data-dmq') : null;
  var prima = box.querySelector('.dm-fine b'); prima = prima && prima.textContent;
  box.gjTesto = html; box.innerHTML = html; apriChiudi();
  var stima = box.querySelector('.dm-fine b'); if (prima && stima && stima.textContent !== prima) stima.classList.add('dm-mosso');
  if (qui) { var n = box.querySelector('[data-dmq="' + qui + '"]'); if (n) n.focus({ preventScroll: true }); }
}
