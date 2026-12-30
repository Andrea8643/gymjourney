/* ===================== registrare in un attimo =====================
   Il «+» apre un foglietto già sul dato che manca: il numero grande, − e +, Salva. Il peso parte dall'ultima pesata, così di solito
   bastano due tocchi. Ogni «Aggiungi» dell'app apre lo stesso foglietto, sul suo dato e sul suo giorno. Il modulo con tutti i campi resta
   un tocco più in là, e i controlli e il salvataggio sono i suoi (GJ_modulo): non ce ne sono due diversi. */
var REG = {
  weight: { nome: 'Peso in chili', u: 'kg', passo: 0.1, dec: 1, tasti: 'decimal' },
  kcal: { nome: 'Calorie mangiate', u: 'kcal', passo: 50, dec: 0, tasti: 'numeric' },
  steps: { nome: 'Passi', u: 'passi', passo: 500, dec: 0, tasti: 'numeric' }
};
var reg = { d: '', k: '', stato: '', segno: null, fermo: 0 };
/* le calorie sono fatte quando la giornata è chiusa: quelle che arrivano da sole (Yazio, Health Connect) restano «parziali» finché non lo dici tu */
function regFatto(d, k) { var v = state.days.get(d) || {}; return k === 'weight' ? v.weight > 0 : k === 'kcal' ? dayClosed(d, v) || isFast(v) : k === 'steps' ? v.steps > 0 || !!(v.st && v.st.steps === 'zero_confermato') : false; }
/* il primo che manca, nell'ordine in cui arrivano durante la giornata */
function regManca(d) { return ['weight', 'kcal', 'steps'].filter(function (k) { return !regFatto(d, k); })[0] || 'weight'; }
/* l'ultima pesata prima di quel giorno */
function regPrima(d) { var best = null; state.days.forEach(function (v, k) { if (k < d && v && v.weight > 0 && (!best || k > best.d)) best = { d: k, w: v.weight }; }); return best; }
function regPassiSoliti(d) { var l = []; state.days.forEach(function (v, k) { if (k < d && k >= addDays(d, -28) && v && v.steps > 0) l.push(v.steps); }); l.sort(function (a, b) { return a - b; }); return l.length > 4 ? l[l.length >> 1] : null; }
function regNum() { var x = readNum($('#reg-v').value, reg.k); return x.bad || x.amb || x.v == null ? null : x.v; }
/* da dove partono − e + quando il campo è vuoto: quello che fai di solito */
function regBase() { var p = regPrima(reg.d), T = dayTarget(reg.d); return reg.k === 'weight' ? (p ? p.w : S().startWeight || 70) : reg.k === 'kcal' ? (T && T.kcal > 0 ? T.kcal : 2000) : Math.round((regPassiSoliti(reg.d) || 6000) / 500) * 500; }
function regScrivi(x) { var R = REG[reg.k], i = $('#reg-v'); i.value = x == null ? '' : R.dec ? fmt(x, R.dec) : String(Math.round(x)); regMisura(); regNota(); }
/* il campo è largo quanto il numero, così l'unità gli sta accanto; oltre le quattro cifre il numero si fa più piccolo invece di tagliarsi */
function regMisura() {
  var i = $('#reg-v'), t = i.value || i.placeholder, z, c = regMisura.c || (regMisura.c = document.createElement('canvas').getContext('2d')); i.style.setProperty('--n', Math.max(4, t.replace(/[.,]/g, '').length + 0.4 * (t.match(/[.,]/g) || []).length));
  z = getComputedStyle(i); c.font = z.fontWeight + ' ' + z.fontSize + ' ' + z.fontFamily; i.style.width = Math.ceil(c.measureText(t).width + t.length * (parseFloat(z.letterSpacing) || 0) + 8) + 'px';
}
/* al multiplo successivo: 2188 diventa 2200, poi 2250 */
function regPasso(n) {
  var R = REG[reg.k], x = regNum(), p = R.passo; if (x == null) { regScrivi(regBase()); return; }
  regScrivi(Math.max(0, rnd(n > 0 ? Math.floor(x / p + 1e-6) * p + p : Math.ceil(x / p - 1e-6) * p - p, R.dec)));
}
/* una frase che dice che cosa vuol dire il numero, mentre lo scrivi */
function regNota() {
  var x = regNum(), h = '', d = state.days.get(reg.d) || {}, p, T;
  if (reg.k === 'weight') {
    p = regPrima(reg.d); var q = p && (p.d === addDays(reg.d, -1) ? 'a ieri' : alD('al', p.d)), v = p && x != null ? rnd(x - p.w, 1) : null;
    h = !p ? 'La tua prima pesata: da qui parte tutto.' : v === 0 ? 'Uguale ' + q + '.' : v == null ? '' : '<b>' + sgn(v, 1) + ' kg</b> rispetto ' + q + ' (' + fmt(p.w, 1) + ').';
  } else if (reg.k === 'kcal') {
    T = dayTarget(reg.d); T = T && T.kcal > 0 ? T.kcal : null;
    h = !T ? '' : x == null || x === 0 ? 'Il tuo obiettivo è <b>' + fmt(T, 0) + '</b>.' : x <= T ? 'Ne restano <b>' + fmt(T - x, 0) + '</b> per arrivare a ' + fmt(T, 0) + '.' : '<b>' + fmt(x - T, 0) + '</b> sopra l’obiettivo di ' + fmt(T, 0) + '.';
    if (d.meals && d.meals.length) h += '<small>I pasti restano: la differenza diventa una voce in più.</small>';
  } else { p = regPassiSoliti(reg.d); h = (p ? 'Di solito ne fai <b>' + fmt(Math.round(p / 100) * 100, 0) + '</b>. ' : '') + 'La palestra non va contata: la aggiungo io.'; }
  $('#reg-nota').innerHTML = h; regDire('');
}
function regDire(t, attento) { var m = $('#reg-msg'); m.textContent = t; m.hidden = !t; m.classList.toggle('attento', !!attento); }
function regStato(k) { reg.stato = k; $$('[data-reg-stato]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.regStato === k)); }); }
function regVoce(k) {
  var f = $('#registra'), R = REG[k], d = state.days.get(reg.d) || {}, i = $('#reg-v'), n = function (x) { return x == null ? '' : String(x).replace('.', ','); }; reg.k = k;
  $$('[data-reg]', f).forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.reg === k)); b.classList.toggle('fatto', regFatto(reg.d, b.dataset.reg)); });
  $('#reg-form').hidden = !R; $('#reg-tutti').hidden = !R; regHevy(!R); f.dataset.voce = k; if (!R) return;
  $('#reg-u').textContent = R.u; i.inputMode = R.tasti; i.setAttribute('aria-label', R.nome); $('[data-reg-passo="-1"]').setAttribute('aria-label', 'Togli ' + n(R.passo)); $('[data-reg-passo="1"]').setAttribute('aria-label', 'Aggiungi ' + n(R.passo));
  $('#reg-altro').innerHTML = k === 'weight'
    ? '<label class="reg-riga"><span>Quando ti pesi</span><select id="reg-cond">' + [['', 'Non indicato'], ['mattino_digiuno', 'Mattino, a digiuno'], ['mattino', 'Mattino'], ['sera', 'Sera'], ['dopo_pasto', 'Dopo mangiato'], ['altro', 'Altro momento']].map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></label>'
    : k === 'kcal' ? '<div class="reg-macro">' + [['protein', 'Proteine', HEX.prot], ['carbs', 'Carboidrati', HEX.carb], ['fat', 'Grassi', HEX.fat]].map(function (x) { return '<label style="--c:' + x[2] + '"><span>' + x[1] + '</span><input data-reg-macro="' + x[0] + '" inputmode="decimal" autocomplete="off" placeholder="g" value="' + n(d[x[0]]) + '"></label>'; }).join('') + '</div>'
      + '<div class="reg-chiedi" role="group" aria-label="Hai segnato tutto?"><p>Hai segnato tutto?</p><button type="button" data-reg-stato="completo">Sì, tutto</button><button type="button" data-reg-stato="parziale">Manca ancora</button></div>' : '';
  if (k === 'weight') { $('#reg-cond').value = d.weightCond || (d.weight == null ? 'mattino_digiuno' : ''); regScrivi(d.weight > 0 ? d.weight : regBase()); }
  else if (k === 'kcal') { var st = d.st && d.st.kcal; regStato(st === 'completo' || isFast(d) ? 'completo' : st === 'parziale' || (!st && reg.d === todayStr()) ? 'parziale' : ''); regScrivi(d.kcal > 0 ? d.kcal : isFast(d) ? 0 : null); }
  else regScrivi(d.steps != null ? d.steps : null);
  if (window.GJ_modulo) GJ_modulo.prepara(reg.d);
}
/* gli allenamenti arrivano dal file di Hevy: qui si porta lo stesso pannello del Profilo, e dopo torna al suo posto */
function regHevy(su) {
  var p = $('#hevy-panel'), posto = $('#reg-hevy'); if (!p) return; posto.hidden = !su;
  if (su && !reg.segno) { reg.segno = document.createComment('hevy-panel'); p.before(reg.segno); posto.appendChild(p); }
  else if (!su && reg.segno) { reg.segno.before(p); reg.segno.remove(); reg.segno = null; }
}
function apriRegistra(d, k) {
  var f = $('#registra'), t = todayStr(), p, dito = window.matchMedia && matchMedia('(pointer:coarse)').matches; reg.d = d && d <= t ? d : t; p = parseD(reg.d); if (Fogli.aperto(f)) return;
  f.hidden = false; $('#reg-giorno').textContent = (reg.d === t ? 'Oggi, ' : reg.d === addDays(t, -1) ? 'Ieri, ' : '') + DOWL[(p.getDay() + 6) % 7] + ' ' + p.getDate() + ' ' + MESI_L[p.getMonth()];
  $('#reg-tutti').textContent = 'Tutti i dati ' + (reg.d === t ? 'di oggi' : 'del giorno') + ' ›'; $('#reg-salva').textContent = 'Salva'; regVoce(REG[k] || k === 'hevy' ? k : regManca(reg.d)); $('.fog-corpo', f).scrollTop = 0;
  /* sul telefono la tastiera sale da sola solo dove c'è da scrivere: il peso si aggiusta con − e + */
  Fogli.apri(f, REG[reg.k] && (!dito || !$('#reg-v').value) ? $('#reg-v') : null); if (!dito && REG[reg.k]) $('#reg-v').select();
}
function regSalva(e) {
  e.preventDefault(); var x = $('#reg-v').value.trim(), v = {}; if (!x) { regDire(reg.k === 'kcal' ? 'Scrivi le calorie, oppure 0 se hai digiunato.' : 'Scrivi un numero.', true); $('#reg-v').focus(); return; }
  v[reg.k] = x; if (reg.k === 'weight') v.weightCond = $('#reg-cond').value;
  if (reg.k === 'kcal') { if (!reg.stato) { regDire('Dimmi se hai segnato tutto: cambia i conti di quel giorno.', true); return; } $$('[data-reg-macro]').forEach(function (i) { v[i.dataset.regMacro] = i.value; }); v.kcalState = reg.stato; }
  if (!GJ_modulo.scrivi(reg.d, v, regDire)) return;
  $('#reg-salva').textContent = 'Salvato ✓'; try { if (navigator.vibrate) navigator.vibrate(12); } catch (er) {} setTimeout(function () { Fogli.chiudi($('#registra')); }, RM ? 0 : 380);
}
(function () {
  var f = $('#registra'), i = $('#reg-v'), tieni = 0; if (!f) return;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#qa-fab'); if (b) { apriRegistra(todayStr()); return; }
    b = e.target.closest('[data-addfield]'); if (b) { e.preventDefault(); apriRegistra(b.dataset.adddate, b.dataset.addfield); }
  });
  f.addEventListener('click', function (e) {
    var b = e.target.closest('[data-reg]'); if (b) { regVoce(b.dataset.reg); if (REG[reg.k] && !i.value) i.focus({ preventScroll: true }); return; }
    b = e.target.closest('[data-reg-stato]'); if (b) { regStato(b.dataset.regStato); regDire(''); return; }
    b = e.target.closest('[data-reg-passo]'); if (b && !e.detail) { regPasso(+b.dataset.regPasso); return; } /* tastiera: il dito e il mouse li segue pointerdown */
    if (e.target.closest('#reg-tutti')) { var v = {}; if (i.value.trim()) v[reg.k] = i.value; Fogli.chiudi(f, true); GJ_modulo.apri(reg.d, reg.k, v); }
  });
  /* tenendo premuto − o + il numero corre */
  var molla = function () { clearTimeout(tieni); tieni = 0; };
  f.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('[data-reg-passo]'); if (!b || e.button) return; e.preventDefault(); var n = +b.dataset.regPasso, giri = 0; molla(); regPasso(n);
    tieni = setTimeout(function corre() { regPasso(n); tieni = setTimeout(corre, ++giri > 14 ? 35 : 90); }, 420);
  });
  ['pointerup', 'pointercancel', 'pointerleave', 'contextmenu'].forEach(function (t) { f.addEventListener(t, function (e) { if (t === 'contextmenu') { if (e.target.closest('[data-reg-passo]')) e.preventDefault(); } else molla(); }, true); });
  i.addEventListener('input', function () { regMisura(); regNota(); });
  $('#reg-form').addEventListener('submit', regSalva);
  f.addEventListener('foglio-chiuso', function () { molla(); setTimeout(function () { if (!Fogli.aperto(f)) regHevy(false); }, 320); });
  /* scorciatoia sull'icona dell'app (Android): «#registra=peso» apre direttamente il foglietto, appena i dati ci sono */
  var chiesto = '', presto = function () {
    var m = /^#registra=(\w+)/.exec(location.hash); if (m) { chiesto = { peso: 'weight', calorie: 'kcal', passi: 'steps', allenamenti: 'hevy' }[m[1]] || ''; try { history.replaceState(null, '', '#' + state.tab); } catch (e) {} if (!chiesto) return; }
    if (!chiesto) return; if (!loaded2.main || !loaded2.days || !dmLibero()) { setTimeout(presto, 500); return; } apriRegistra(todayStr(), chiesto); chiesto = '';
  };
  window.addEventListener('hashchange', presto); setTimeout(presto, 0);
})();
