/* ===================== Progressi › Settimane =====================
   In cima la settimana in corso. Sotto tutte le altre: una riga ciascuna, divise per mese; mese e settimana si aprono toccandoli, e quello
   che è chiuso non viene nemmeno preparato. Così un anno intero sta in due schermate e si apre subito. */

/* settimane o mesi con dei dati, dal primo all'ultimo, con le loro medie */
function periodi(sett) {
  var s = S(), start = s.startDate || firstVersion().from || dayList()[0], t0 = todayStr(), gruppi = new Map(), righe = [], prima = null; if (!start) return righe;
  var chiave = sett ? weekStart : function (d) { return d.slice(0, 7); }, g = function (k) { if (!gruppi.has(k)) gruppi.set(k, { days: [], work: 0 }); return gruppi.get(k); };
  state.days.forEach(function (v, d) { if (d >= start && d <= t0) g(chiave(d)).days.push(Object.assign({ d: d }, v)); });
  state.workouts.forEach(function (w) { if (w.date >= start && w.date <= t0) g(chiave(w.date)).work++; });
  var fuori = isOutlier(), chiuso = dayClosed(t0, state.days.get(t0)) ? t0 : addDays(t0, -1);
  Array.from(gruppi.keys()).sort().forEach(function (k) {
    var x = gruppi.get(k), ds = x.days, m = k.split('-'), da = sett ? k : k + '-01', a = sett ? addDays(k, 6) : k + '-' + pad(new Date(+m[0], +m[1], 0).getDate());
    var w = mean(ds.filter(function (d) { return d.weight > 0 && !fuori[d.d]; }).map(function (d) { return d.weight; }));
    var kd = ds.filter(function (d) { return hasKcal(d) && countable(d.d, d); }).map(fastMacros), kb = kd.filter(function (d) { return balOf(d.d); });
    righe.push({ k: k, da: da, a: a, n: sett ? Math.floor(diffDays(weekStart(start), k) / 7) + 1 : 0, ora: a >= t0, giorni: ds.length,
      w: w, dw: w != null && prima != null ? w - prima : null, kcal: mean(kd.map(function (d) { return d.kcal; })), bal: kb.length ? mean(kb.map(function (d) { return balOf(d.d).v; })) : null, nb: kb.length,
      p: mmean(kd, 'protein'), c: mmean(kd, 'carbs'), f: mmean(kd, 'fat'), passi: mean(ds.filter(function (d) { return d.steps > 0 && countable(d.d, d); }).map(function (d) { return d.steps; })),
      work: x.work, nd: kd.length, span: Math.max(0, diffDays(da < start ? start : da, a < chiuso ? a : chiuso) + 1) });
    prima = w;
  });
  return righe;
}
/* «21–27 dic», «30 nov–6 dic» */
function settTitolo(da) { var a = addDays(da, 6); return da.slice(0, 7) === a.slice(0, 7) ? +da.slice(8) + '–' + fmtShort(a) : fmtShort(da) + '–' + fmtShort(a); }
/* peso medio e quanto è cambiato: verde se va dalla parte dell'obiettivo */
function settPeso(r) {
  var dir = goalDir(), v = r.dw == null ? null : rnd(r.dw, 1), tono = !v || !dir ? '' : v * dir > 0 ? ' bene' : ' male';
  return '<span class="stt-peso">' + (r.w == null ? '<b>—</b>' : '<b>' + fmt(r.w, 1) + '<small> kg</small></b>') + (v == null ? '' : '<em class="' + tono.trim() + '">' + sgn(v, 1) + ' kg</em>') + '</span>';
}
/* le medie del periodo, tutte: quelle che contano di più per prime */
function settMedie(r) {
  var x = function (nome, v, unita, c) { return '<div' + (c ? ' style="--c:' + c + '"' : '') + '><dt>' + nome + '</dt><dd>' + v + (unita ? '<small> ' + unita + '</small>' : '') + '</dd></div>'; }, n = function (v, u) { return [v == null ? '—' : fmt(v, 0), v == null ? '' : u]; };
  var kc1 = n(r.kcal, 'al giorno'), pr = n(r.p, 'g'), ca = n(r.c, 'g'), gr = n(r.f, 'g'), pa = n(r.passi, 'al giorno');
  return '<dl class="stt-medie">' + x('Calorie', kc1[0], kc1[1], HEX.kcal) + x(r.bal > 0 ? 'Surplus' : 'Deficit', r.bal == null ? '—' : fmt(Math.abs(r.bal), 0), r.bal == null ? '' : 'al giorno', r.bal > 0 ? HEX.warn : HEX.good)
    + x('Passi', pa[0], pa[1], HEX.steps) + x('Allenamenti', fmt(r.work, 0), '', '#B07CFF') + x('Proteine', pr[0], pr[1], HEX.prot) + x('Carboidrati', ca[0], ca[1], HEX.carb) + x('Grassi', gr[0], gr[1], HEX.fat) + '</dl>';
}
function settDiario(r) { return 'Calorie scritte in ' + r.nd + (r.span === 1 ? ' giorno su 1' : ' giorni su ' + r.span) + (r.nb && r.nb !== r.nd ? ': ' + (r.bal > 0 ? 'surplus' : 'deficit') + ' calcolato su ' + r.nb + (r.nb === 1 ? ' completo' : ' completi') : '') + '.'; }
/* i sette giorni: una colonna ciascuno, alta quanto si è mangiato; la linea è l'obiettivo. Toccandone una si apre quel giorno */
function settGiorni(da) {
  var t = todayStr(), alto = 1, G = [], i;
  for (i = 0; i < 7; i++) { var d = addDays(da, i), v = state.days.get(d), T = dayTarget(d), k = v && v.kcal > 0 && d <= t ? v.kcal : 0; G.push({ d: d, k: k, fz: isFast(v), T: T && T.kcal > 0 ? T.kcal : null }); alto = Math.max(alto, k, G[i].T || 0); }
  alto *= 1.08;
  return '<div class="stt-giorni">' + G.map(function (x, i) {
    var st = x.fz ? 'under' : kcalStatus(x.k, x.d), tono = st === 'none' ? (x.k ? 'reg' : 'vuoto') : st, poi = x.d > t, pd = parseD(x.d);
    var dice = DOWL[i] + ' ' + pd.getDate() + ' ' + MESI_L[pd.getMonth()] + (poi ? ': ancora da venire' : x.k ? ': ' + fmt(x.k, 0) + ' kcal' + (x.T ? ' su ' + fmt(x.T, 0) : '') : x.fz ? ': digiuno confermato' : ': nessuna caloria scritta');
    return '<button type="button" class="stt-g ' + (poi ? 'poi' : tono) + (x.d === t ? ' oggi' : '') + '" data-day="' + x.d + '"' + (poi ? ' disabled' : '') + ' aria-label="' + dice + '"><span class="stt-n">' + (x.k ? Math.round(x.k) : x.fz ? '0' : '') + '</span>'
      + '<span class="stt-col">' + (x.k || (poi && x.T) ? '<i style="height:' + ((x.k || x.T) / alto * 100).toFixed(1) + '%"></i>' : '') + (x.T ? '<em style="bottom:' + (x.T / alto * 100).toFixed(1) + '%"></em>' : '') + '</span><span class="stt-d">' + DOW[i].charAt(0).toUpperCase() + '<b>' + pd.getDate() + '</b></span></button>';
  }).join('') + '</div>';
}
var SETT_LEGENDA = '<div class="legend stt-leg"><span><i class="ok"></i>Nell’obiettivo</span><span><i class="over"></i>Sopra</span><span><i class="under"></i>Sotto</span><span><i class="meta"></i>Obiettivo del giorno</span></div>';
function settCopia(da) { return '<button type="button" class="btn ghost small stt-copia" data-rep-copia="' + da + '">Copia il resoconto</button>'; }
function settDentro(r) { return '<div class="stt-dentro">' + settMedie(r) + settGiorni(r.da) + '<div class="stt-fine"><small>' + settDiario(r) + '</small>' + settCopia(r.da) + '</div></div>'; }
/* sette puntini: com'è andato ogni giorno, prima ancora di aprire */
function settPunti(da) {
  var h = ''; for (var i = 0; i < 7; i++) { var d = addDays(da, i), v = state.days.get(d), st = isFast(v) ? 'under' : kcalStatus(v && v.kcal, d); h += '<i class="' + (st === 'none' ? (v && v.kcal > 0 ? 'reg' : 'vuoto') : st) + '"></i>'; }
  return '<span class="stt-punti" aria-hidden="true">' + h + '</span>';
}
function settRiga(r) {
  var su = !!state.settSu[r.k], v = r.dw == null ? null : rnd(r.dw, 1);
  return '<div class="stt-sett' + (su ? ' su' : '') + '" data-sett="' + r.k + '"><button type="button" class="stt-riga" aria-expanded="' + su + '" aria-label="Settimana ' + alD('dal', r.da) + ' ' + alD('al', r.a) + (r.w == null ? '' : ', peso medio ' + fmt(r.w, 1) + ' kg' + (v == null ? '' : ', ' + sgn(v, 1) + ' sulla settimana prima')) + '"><span class="stt-nome"><b>' + settTitolo(r.da) + '</b>' + settPunti(r.da) + '</span>' + settPeso(r) + '<i class="stt-giu" aria-hidden="true"></i></button>'
    + (su ? settDentro(r) : '') + '</div>';
}
function meseCorpo(m) { return '<div class="stt-corpo">' + settMedie(m) + (m.sett.length ? '<div class="stt-righe">' + m.sett.map(settRiga).join('') + '</div>' : '') + '</div>'; }
function meseScheda(m) {
  var su = state.mesiSu[m.k] != null ? state.mesiSu[m.k] : m.primo, p = m.k.split('-');
  return '<section class="stt-mese' + (su ? ' su' : '') + '" data-mese="' + m.k + '"><button type="button" class="stt-testa" aria-expanded="' + su + '"><span class="stt-nome"><b>' + cap(MESI_L[+p[1] - 1]) + '</b><small>' + p[0] + (m.k === todayStr().slice(0, 7) ? ' · in corso' : '') + '</small></span>' + settPeso(m) + '<i class="stt-giu" aria-hidden="true"></i></button>' + (su ? meseCorpo(m) : '') + '</section>';
}
/* ogni settimana sta nel mese in cui cade la maggior parte dei suoi giorni (il giovedì) */
function mesiConSettimane() {
  var mesi = periodi(false).reverse(), per = {}, ora = weekStart(todayStr()); mesi.forEach(function (m) { m.sett = []; per[m.k] = m; });
  periodi(true).reverse().forEach(function (r) { if (r.k === ora) return; var m = per[addDays(r.k, 3).slice(0, 7)] || per[r.a.slice(0, 7)] || per[r.k.slice(0, 7)]; if (m) m.sett.push(r); });
  var primo = mesi.filter(function (m) { return m.sett.length; })[0]; if (primo) primo.primo = true;
  return mesi;
}
function renderSummary() {
  var box = $('#summary'), mesi; if (!state.settSu) { state.settSu = {}; state.mesiSu = {}; state.mesiVisti = 12; }
  mesi = state.mesi = mesiConSettimane();
  $('#settimane').hidden = !mesi.some(function (m) { return m.sett.length; });
  box.innerHTML = SETT_LEGENDA + mesi.slice(0, state.mesiVisti).map(meseScheda).join(''); $('#stt-prima').hidden = mesi.length <= state.mesiVisti;
  $('#summary-legend').innerHTML = '<p><b>Il peso</b> è la media delle pesate di quel periodo; accanto, quanto è cambiata da quello prima.</p><p><b>Deficit</b>: quanto hai mangiato in meno di quello che hai consumato, in media al giorno. Se hai mangiato di più si chiama <b>surplus</b>. Conta solo le giornate complete ed è una stima.</p><p><b>Passi</b>: passi quotidiani, palestra esclusa. <b>Allenamenti</b>: sedute importate da Hevy.</p>';
}
/* apre o chiude un mese o una settimana senza rifare il resto: il contenuto si prepara adesso e l'altezza cresce sotto il dito */
function settApri(e) {
  var b = e.target.closest('.stt-testa,.stt-riga'); if (!b || !state.mesi) return;
  var riga = b.classList.contains('stt-riga'), el = b.parentNode, k = riga ? el.dataset.sett : el.dataset.mese, su = !el.classList.contains('su'), dentro = b.nextElementSibling, r = null;
  (riga ? state.settSu : state.mesiSu)[k] = su; el.classList.toggle('su', su); b.setAttribute('aria-expanded', String(su));
  if (su) {
    state.mesi.forEach(function (m) { if (!riga && m.k === k) r = m; if (riga) m.sett.forEach(function (x) { if (x.k === k) r = x; }); });
    if (!r) return; if (dentro) dentro.remove(); b.insertAdjacentHTML('afterend', riga ? settDentro(r) : meseCorpo(r)); dentro = b.nextElementSibling;
    if (!RM) dentro.animate([{ height: 0, opacity: 0, overflow: 'hidden' }, { height: dentro.offsetHeight + 'px', opacity: 1, overflow: 'hidden' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
  } else if (dentro) {
    if (RM) { dentro.remove(); return; }
    var via = dentro.animate([{ height: dentro.offsetHeight + 'px', opacity: 1, overflow: 'hidden' }, { height: 0, opacity: 0, overflow: 'hidden' }], { duration: 200, easing: 'ease' }); via.onfinish = function () { if (!el.classList.contains('su')) dentro.remove(); };
  }
}
$('#summary').addEventListener('click', settApri);
$('#stt-prima').addEventListener('click', function () { state.mesiVisti += 12; renderSummary(); });
/* il resoconto da incollare nel diario: se il telefono non lascia copiare, il testo compare lì sotto già selezionato */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-rep-copia]'); if (!b) return; var testo = buildReport(b.dataset.repCopia).text;
  var fatto = function () { b.textContent = 'Copiato'; clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = 'Copia il resoconto'; }, 2400); };
  var mostra = function () { var p = b.parentNode.nextElementSibling; if (!p || p.tagName !== 'PRE') { p = document.createElement('pre'); p.className = 'report'; b.parentNode.after(p); } p.textContent = testo; try { var r = document.createRange(); r.selectNodeContents(p); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (x) {} };
  try { navigator.clipboard.writeText(testo).then(fatto, mostra); } catch (x) { mostra(); }
});
