/* ===== Oggi: il peso di domani, quanto è grasso, quanto è acqua, quando la bilancia torna a dire il vero =====
   I numeri vengono tutti dal motore (E.weight.tomorrow); qui si scelgono solo le parole. */
/* 90 g, 650 g, 1,2 kg */
function pesoPiccolo(kg) { var a = Math.abs(kg), g = Math.round(a * 100) * 10; return g >= 1000 ? fmt(a, 1) + ' kg' : fmt(g, 0) + ' g'; }
function pesoSegno(kg) { var t = pesoPiccolo(kg); return t === '0 g' ? t : (kg > 0 ? '+' : '−') + t; }
function giornoIntero(d) { var p = parseD(d); return DOWL[(p.getDay() + 6) % 7] + ' ' + p.getDate() + ' ' + MESI_L[p.getMonth()]; }
/* «110 g più del solito», «come al solito» */
function rispettoAlSolito(v, u, unita) { var d = v - u; return Math.abs(d) < Math.max(0.08 * u, unita === ' g' ? 5 : 60) ? 'come al solito' : fmt(Math.abs(d), 0) + (d > 0 ? ' più' : ' meno') + ' del solito'; }

/* ---------- che cosa hai mangiato? tre domande da toccare, solo se la giornata è molto più abbondante del solito ----------
   4000 kcal di dolci pesano un chilo scarso, di verdura cinque: cambia quanto cibo resta in pancia, e quanto sale. Le risposte
   stanno nel giorno (campo «cibo»: k tipi, s sale, h ora) e il motore le usa anche nei giorni dopo */
var DM_Q = {
  k: [['dolci', 'Dolci e creme'], ['pizza', 'Pizza e panini'], ['snack', 'Fritti e snack'], ['piatti', 'Primi e secondi'], ['verdura', 'Verdura e frutta'], ['bere', 'Alcol e bibite']],
  s: [['poco', 'Poco'], ['normale', 'Normale'], ['molto', 'Molto']],
  h: [['presto', 'Entro le 20'], ['medio', '20–22'], ['tardi', 'Dopo le 22']]
};
function dmNome(q, v) { var x = DM_Q[q].filter(function (y) { return y[0] === v; })[0]; return x ? x[1] : ''; }
function domaniDomanda(q) {
  if (!q) return '';
  var r = q.risposte || {}, k = (Array.isArray(r.k) ? r.k : []).filter(function (x) { return dmNome('k', x); }), ha = k.length || r.s || r.h, oggi = q.d === todayStr(), salta = null; try { salta = localStorage.getItem('gj-dm-salta'); } catch (e) {}
  if (state.dmAperta !== q.d && !(q.insolito && !ha && !q.pasti.length && salta !== q.d)) {
    if (!ha && !(q.insolito && q.pasti.length)) return '';
    var detto = ha ? k.map(function (x) { return dmNome('k', x); }).concat(r.s ? [{ poco: 'poco salato', normale: 'salato il giusto', molto: 'molto salato' }[r.s]] : [], r.h ? [{ presto: 'finito entro le 20', medio: 'finito fra le 20 e le 22', tardi: 'finito dopo le 22' }[r.h]] : []) : q.pasti.map(function (x) { return dmNome('k', x); });
    return '<div class="dm-detto"><span><b>' + (oggi ? 'Oggi' : 'Ieri') + ':</b> ' + esc(detto.filter(Boolean).join(' · ')) + '</span><button type="button" class="linkbtn small" data-dm-apri="' + q.d + '">Cambia</button></div>';
  }
  var gruppo = function (n, titolo) { return '<div class="dm-q" role="group" aria-label="' + titolo + '"><small>' + titolo + '</small><div class="dm-chips' + (n === 'k' ? '' : ' in-tre') + '">' + DM_Q[n].map(function (x) { var on = n === 'k' ? k.indexOf(x[0]) >= 0 : r[n] === x[0]; return '<button type="button" data-dmq="' + n + ':' + x[0] + '" data-dmd="' + q.d + '" aria-pressed="' + on + '">' + x[1] + '</button>'; }).join('') + '</div></div>'; };
  return '<div class="dm-chiedi"><p>' + (q.insolito ? '<b>' + (oggi ? 'Oggi' : 'Ieri') + ' hai mangiato ' + fmt(q.inPiu, 0) + ' kcal più del solito.</b> Dimmi che cosa: così stimo quanto cibo ' + (oggi ? 'avrai' : 'hai') + ' ancora in pancia.' : '<b>Che cosa hai mangiato ' + (oggi ? 'oggi' : 'ieri') + '?</b> Così stimo quanto cibo ' + (oggi ? 'avrai' : 'hai') + ' ancora in pancia.') + '</p>'
    + gruppo('k', 'Soprattutto, anche più di uno') + gruppo('s', 'Quanto era salato') + gruppo('h', 'Quando hai finito di mangiare')
    + '<div class="dm-fine"><button type="button" class="btn fit small" data-dm-fatto="' + q.d + '">Fatto</button>' + (ha ? '' : '<button type="button" class="linkbtn small" data-dm-salta="' + q.d + '">Salta</button>') + '</div></div>';
}
/* la risposta si salva subito; il giorno in cui il giorno è stato scritto (_k) non cambia */
function dmRispondi(d, n, v) {
  var next = JSON.parse(JSON.stringify(state.days.get(d) || {})), c = next.cibo || {};
  if (n === 'k') { var k = Array.isArray(c.k) ? c.k : [], i = k.indexOf(v); if (i >= 0) k.splice(i, 1); else k.push(v); if (k.length) c.k = k; else delete c.k; }
  else if (c[n] === v) delete c[n]; else c[n] = v;
  if (Object.keys(c).length) next.cibo = c; else delete next.cibo;
  next.date = d; state.dmAperta = d; state.days.set(d, next); renderAll();
  Promise.resolve(saveDoc('days/' + d, next)).catch(function () {});
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-dmq],[data-dm-fatto],[data-dm-salta],[data-dm-apri]'); if (!b) return;
  if (b.dataset.dmq) { var q = b.dataset.dmq.split(':'); dmRispondi(b.dataset.dmd, q[0], q[1]); return; }
  if (b.dataset.dmSalta) { try { localStorage.setItem('gj-dm-salta', b.dataset.dmSalta); } catch (er) {} }
  state.dmAperta = b.dataset.dmApri || null; renderDomani();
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
function domaniHTML(t) {
  if (!t) return '';
  var testa = '<div class="dm-testa"><span class="dm-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17c3-9 6-9 8-4s5 4 8-6"/><path d="M16.5 7H20v3.5"/></svg></span><h2>Domani sulla bilancia</h2><button type="button" class="ib" data-rule="domani" aria-label="Spiegazione: il peso di domani" title="Spiegazione">i</button></div>';
  if (t.none) {
    if (!/pesata/.test(t.why)) return '';
    return testa + '<p class="dm-manca">' + (t.why === 'nessuna_pesata' ? 'Segna il tuo peso: da lì calcolo quello di domani mattina.' : 'L’ultima pesata è di più di una settimana fa: segna il peso e calcolo quello di domani mattina.') + '</p><button type="button" class="btn fit" data-addfield="weight" data-adddate="' + todayStr() + '">Segna il peso</button>';
  }
  var f = t.cibo, u = t.solito, c = rnd(t.c, 1), da = t.oggi ? rnd(t.oggi.w, 1) : rnd(t.veroOggi, 1), delta = rnd(c - da, 1), grasso = Math.round(t.grasso * 100) / 100, acqua = delta - grasso, tot = c - rnd(t.vero, 1), surplus = goalDir() > 0;
  var quale = f.stato === 'completo' ? (f.kcal > 0 ? 'Con le ' + fmt(f.kcal, 0) + ' kcal mangiate oggi' : 'Con il digiuno di oggi') : f.stato === 'finora' ? 'Con le ' + fmt(f.kcal, 0) + ' kcal segnate finora' : f.registrate > 0 ? 'Se oggi arrivi a ' + fmt(f.kcal, 0) + ' kcal: ne hai segnate ' + fmt(f.registrate, 0) : 'Se oggi mangi ' + fmt(f.kcal, 0) + ' kcal, come da piano';
  var notaG = grasso > 0.004 ? 'resta' : grasso < -0.004 ? 'perso davvero' : 'nessun cambiamento', notaA = Math.abs(acqua) < 0.05 ? 'come ' + (t.oggi ? 'stamattina' : 'oggi') : acqua > 0 ? (tot > 0.15 ? 'poi se ne va' : 'torna al suo posto') : (tot < -0.15 ? 'poi torna' : 'sta andando via');
  /* le prossime mattine, fino a quando la bilancia torna a dire il vero */
  var r = t.ritorno, quanti = Math.min(6, Math.max(4, (r ? r.giorni : 6) + 1)), G = t.giorni.slice(0, quanti), P = G.map(function (g, i) { return { d: g.d, c: g.c, domani: i === 0 }; }), V = G.map(function (g) { return g.vero; });
  if (t.oggi) { P.unshift({ d: todayStr(), c: t.oggi.w, oggi: true }); V.unshift(t.veroOggi); }
  var mosso = P.some(function (p, i) { return Math.abs(p.c - V[i]) > 0.15; }), fuori = r ? r.giorni - 1 : 0, piu = t.acqua > 0;
  var giorni = '<ol class="dm-giorni" aria-label="Peso previsto ogni mattina">' + P.map(function (p) { return '<li class="' + (p.domani ? 'dm-dom' : r && p.d === r.d ? 'dm-ok' : '') + '"><small>' + (p.oggi ? 'oggi' : p.domani ? 'domani' : DOW[(parseD(p.d).getDay() + 6) % 7]) + '</small><b>' + fmt(p.c, 1) + '</b></li>'; }).join('') + '</ol>';
  var ora = t.oggi ? Math.round(t.oggi.acqua * 20) / 20 : 0, torna = 'Il tuo peso vero è <b>' + fmt(t.veroOggi, 1) + ' kg</b>' + (Math.abs(ora) >= 0.25 ? ': stamattina ' + (ora > 0 ? pesoPiccolo(ora) + ' erano acqua e cibo in più' : 'ti mancavano ' + pesoPiccolo(ora) + ' fra acqua e cibo') : '') + '. '
    + (r && !fuori ? (mosso ? 'Domani' : 'Nessuno sbalzo in vista: domani') + ' la bilancia è affidabile.' : (fuori === 1 ? 'Domani' : r ? 'Per ' + fuori + ' mattine' : 'Per più di due settimane') + ' la bilancia segnerà ' + (piu ? 'più' : 'meno') + ' del vero' + (r ? ': da <b>' + giornoIntero(r.d) + '</b> torna affidabile, se mangi come al solito.' : '.'));
  /* da dove viene: una riga per ogni cosa mangiata oggi, più l'acqua dei giorni prima; insieme fanno il numero del riquadro */
  var q = t.daOggi, prev = f.stato === 'previsto' ? ' previsti' : '', resto = Math.round(acqua * 100) * 10, riga = function (n, col, nota, kg) { var g = Math.round(kg * 100) * 10; resto -= g; return '<li style="--c:' + col + '"><i aria-hidden="true"></i><span><b>' + n + '</b><small>' + nota + '</small></span><em>' + pesoSegno(g / 1000) + '</em></li>'; };
  var righe = '<ul class="dm-righe">'
    + riga('Carboidrati', HEX.carb, fmt(f.c, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.c, u.c, ' g'), q.carboidrati)
    + riga('Proteine', HEX.prot, fmt(f.p, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.p, u.p, ' g'), q.proteine)
    + riga('Grassi', HEX.fat, fmt(f.f, 0) + ' g' + prev + ', ' + rispettoAlSolito(f.f, u.f, ' g') + ': non trattengono acqua', 0)
    + riga('Sale', '#40C4FF', t.carico.come === 'risposte' ? 'stimato da quello che mi hai detto' : t.carico.come === 'pasti' ? 'stimato dai nomi dei pasti' : 'non è nel diario: lo stimo dalle calorie', q.sale)
    + riga('Cibo ancora in pancia', '#C9976B', Math.abs(t.carico.kg) < 0.15 ? 'quantità come al solito' : 'circa ' + fmt(Math.abs(t.carico.kg), 1) + ' kg di cibo in ' + (t.carico.kg > 0 ? 'più' : 'meno') + ' del solito', q.pancia);
  if (resto) righe += riga('Giorni scorsi', '#93A0E0', t.oggi ? (resto < 0 ? 'acqua e cibo di prima che se ne vanno' : 'quello che stamattina mancava e torna') : resto > 0 ? 'acqua e cibo che hai ancora in corpo' : 'all’ultima pesata eri un po’ sotto il tuo peso vero', resto / 1000);
  righe += '</ul>';
  var R = t.risposta, pv = t.prova;
  var conto = (f.stimati ? '<p>I grammi che mancano li ricavo dalle calorie, divise come al tuo solito.</p>' : '') + '<p>Con ' + fmt(f.kcal, 0) + ' kcal mangiate e circa ' + fmt(t.consumo, 0) + ' consumate ' + (grasso > 0.004 ? 'metti su' : grasso < -0.004 ? 'perdi' : 'resti pari con') + ' ' + (Math.abs(grasso) > 0.004 ? 'circa ' + pesoPiccolo(grasso) + ' di ' + (surplus && grasso > 0 ? 'grasso e muscolo' : 'grasso') : 'il grasso') + '.</p>'
    + (Math.abs(R.cento) > 0.05 ? '<p>Su di te, 100 g di carboidrati in più del solito fanno segnare circa ' + pesoPiccolo(R.cento) + ' in più la mattina dopo. ' + (R.n >= 15 ? 'L’ho imparato dalle tue pesate.' : 'Per ora è un valore medio: lo correggo con le tue pesate.') + '</p>' : '')
    + (pv.errore != null ? '<p>' + (pv.ultima ? 'Per stamattina avevo previsto ' + fmt(pv.ultima.prevista, 1) + ' kg, la bilancia ha segnato ' + fmt(pv.ultima.pesata, 1) + '. ' : '') + 'Nell’ultimo mese ho sbagliato in media di ' + pesoPiccolo(pv.errore) + '.</p>' : '<p>Con le pesate dei prossimi giorni diventa più preciso.</p>');
  return testa
    + '<div class="dm-num"><div><b>' + fmt(c, 1) + '<i> kg</i></b><span>' + (Math.abs(delta) < 0.05 ? 'come ' + (t.oggi ? 'stamattina' : 'il tuo peso vero') : (delta > 0 ? '+' : '−') + fmt(Math.abs(delta), 1) + ' kg ' + (t.oggi ? 'da stamattina' : 'sul peso vero')) + '</span></div><div class="dm-fascia"><span>tra ' + fmt(t.lo, 1) + ' e ' + fmt(t.hi, 1) + '</span><small>8 volte su 10</small></div></div>'
    + '<p class="dm-con">' + quale + '</p>' + domaniDomanda(t.domanda)
    + '<div class="dm-due"><div class="dm-g tinta"><small>' + (surplus ? 'Grasso e muscolo' : 'Grasso vero') + '</small><b>' + pesoSegno(grasso) + '</b><span>' + notaG + '</span></div><div class="dm-a tinta"><small>Acqua e cibo</small><b>' + pesoSegno(acqua) + '</b><span>' + notaA + '</span></div></div>'
    + '<div class="dm-dopo' + (mosso ? '' : ' dm-calma') + '" data-avanzato>' + domaniGrafico(P, V) + giorni + '</div>'
    + '<p class="dm-torna"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M8.5 3v4M15.5 3v4M9 15l2 2 4-4"/></svg><span>' + torna + '</span></p>'
    + '<details class="g3-more dm-perche" data-avanzato' + (state.domaniOpen ? ' open' : '') + '><summary>Come lo calcolo</summary><div class="g3-more-body"><p>' + (t.oggi ? 'Da stamattina a domani mattina' : 'Domani mattina, sul tuo peso vero') + ': ' + pesoSegno(acqua) + ' di acqua e cibo.</p>' + righe + conto + (t.domanda && !t.domanda.insolito && !t.domanda.risposte && state.dmAperta !== todayStr() ? '<button type="button" class="linkbtn small dm-dimmi" data-dm-apri="' + todayStr() + '">Dimmi che cosa hai mangiato oggi ›</button>' : '') + '</div></details>';
}
document.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('dm-perche')) state.domaniOpen = e.target.open; }, true);
function renderDomani() {
  var riga = document.getElementById('oggi-peso'); if (!riga) return;
  var box = document.getElementById('domani-card');
  if (!box) { box = document.createElement('section'); box.id = 'domani-card'; box.className = 'panel tinta'; box.setAttribute('aria-label', 'Domani sulla bilancia'); box.dataset.ibs = ''; box.dataset.ibt = 'Il peso di domani'; riga.parentNode.insertBefore(box, riga.nextSibling); }
  var E = state.E, html = domaniHTML(E && E.weight && E.weight.tomorrow);
  box.hidden = !html;
  if (box.gjTesto === html) return;
  /* chi usa la tastiera resta sulla risposta appena toccata */
  var a = document.activeElement, qui = a && box.contains(a) ? a.getAttribute('data-dmq') : null;
  box.gjTesto = html; box.innerHTML = html; apriChiudi();
  if (qui) { var n = box.querySelector('[data-dmq="' + qui + '"]'); if (n) n.focus({ preventScroll: true }); }
}
