/* ---------- la settimana in corso (Progressi > Settimana in corso) ---------- */
function weekCardEl() {
  var c = $('#week-card'), host = $('.dsec[data-dsec="settimana"]');
  if (!c) {
    c = document.createElement('div'); c.className = 'panel p2-week'; c.id = 'week-card'; c.setAttribute('data-cat', 'energia');
    c.innerHTML = '<div class="panel-head"><div class="ph-t"><h2 id="wk-title">La settimana in corso</h2><button type="button" class="rq" data-rule="settimana" aria-label="Come si calcola" title="Come si calcola">?</button></div><div class="wk-nav" role="group" aria-label="Navigazione delle settimane"><button type="button" class="ht-nav" data-wk-step="-1" aria-label="Settimana precedente">‹</button><span class="hint" id="wk-range" aria-live="polite"></span><button type="button" class="ht-nav" data-wk-step="1" aria-label="Settimana successiva">›</button></div></div><div id="wk-body"></div>';
    c.addEventListener('click', function (e) {
      var button = e.target.closest('[data-wk-step]');
      if (!button || button.disabled) return;
      var current = weekStart(todayStr());
      var next = addDays(state.weekCardFrom || current, 7 * Number(button.dataset.wkStep));
      state.weekCardFrom = next < current ? next : null;
      renderWeekCard();
    });
  }
  if (host && c.parentNode !== host) host.appendChild(c);
  return c;
}
function weeklyDeficitBanner(W) {
  var e = W.energyBalance; if (!e) return '';
  var has = e.accumulated != null, surplus = has && e.accumulated < -0.5;
  var title = surplus ? 'Calorie in più, finora' : 'Calorie in meno, finora';
  var targetLabel = e.target == null ? 'Obiettivo non disponibile' : Math.abs(e.target) <= 0.5 ? 'Obiettivo: in pari' : 'Obiettivo: ' + kc(Math.abs(e.target)) + (e.target < 0 ? ' in più' : ' in meno');
  var progress = has && e.target > 0.5 ? Math.max(0, Math.min(1, e.accumulated / e.target)) : 0;
  var badge = has && e.target > 0.5 ? Math.round(progress * 100) + '%' : e.n + '/7';
  return '<div class="wk-hero wk-deficit" role="group" aria-label="Bilancio calorico settimanale stimato"><div class="wk-hero-top"><div><small>' + title + '</small><b>' + (has ? kc(Math.abs(e.accumulated)) : '—') + '</b></div><span class="wk-pct">' + badge + '</span></div>'
    + '<div class="wk-prog"><i style="width:' + (progress * 100).toFixed(1) + '%"></i></div><div class="wk-hero-foot"><span>' + targetLabel + '</span><span>' + e.n + '/7 giorni completi</span></div>'
    + '</div>';
}
function renderWeekCard() {
  var c = weekCardEl(), box = $('#wk-body', c), E = state.E; if (!box) return;
  var current = weekStart(todayStr()), from = state.weekCardFrom || current;
  var historical = from < current;
  $('#wk-title', c).textContent = historical ? 'Riepilogo della settimana' : 'La settimana in corso';
  $('#wk-range', c).textContent = fmtShort(from) + ' – ' + fmtShort(addDays(from, 6));
  $('[data-wk-step="1"]', c).disabled = !historical;
  if (historical && E) E = needWeekContext(from).E;
  if (!E || !E.week) { box.innerHTML = '<p class="p2-empty">Riepilogo non disponibile per questa settimana.</p>'; return; }
  var W = E.week, k = W.counts;
  if (historical) {
    // Il motore storico si ferma a domenica, che nel suo risultato è ancora «oggi».
    var sunday = W.days[6];
    k = Object.assign({}, k);
    k[sunday.usable ? 'completi' : sunday.intake != null ? 'parziali' : 'vuoti']++;
  }
  var st = function (x) { return x.kind === 'futuro' ? 'previsto' : x.usable ? (x.state === 'zero_confermato' ? 'digiuno confermato' : 'completo') : x.kind === 'oggi' ? 'in corso' : x.intake != null ? lb('fstate', x.state).toLowerCase() : 'senza calorie'; };
  var top = 1; W.days.forEach(function (x) { top = Math.max(top, x.target || 0, x.kind !== 'futuro' && x.intake || 0); }); top *= 1.12;
  var days = W.days.map(function (x) {
    var pd = parseD(x.d), eat = x.intake != null && x.kind !== 'futuro' ? x.intake : null;
    var tone = eat == null ? 'none' : x.target != null && eat > x.target + 50 ? 'over' : x.target != null && eat >= x.target - 50 ? 'ok' : 'under';
    var kind = historical && x.kind === 'oggi' ? 'trascorso' : x.kind;
    return '<div class="wk-day wk-' + kind + ' t-' + tone + '"><span class="wk-dn">' + DOWL[(pd.getDay() + 6) % 7].slice(0, 3) + '<b>' + pd.getDate() + '</b></span>'
      + '<div class="wk-mid"><div class="wk-bar">' + (eat != null ? '<i style="width:' + (eat / top * 100).toFixed(1) + '%"></i>' : '') + (x.target != null ? '<em style="left:' + (x.target / top * 100).toFixed(1) + '%"></em>' : '') + '</div>'
      + '<small><span class="wk-st">' + st(kind === x.kind ? x : Object.assign({}, x, { kind: kind })) + '</span>' + (x.C != null ? ' · consumo ' + fmt(x.C, 0) : '') + '</small></div>'
      + '<span class="wk-num"><b>' + (eat != null ? fmt(eat, 0) : '—') + '</b><small>/ ' + (x.target != null ? fmt(x.target, 0) : '—') + '</small></span></div>';
  }).join('');
  var pct = W.target > 0 ? Math.max(0, Math.min(1, W.logged / W.target)) : 0;
  box.innerHTML = '<div class="wk-hero"><div class="wk-hero-top"><div><small>' + (W.residual < 0 ? 'Oltre l’obiettivo' : historical ? 'Rimaste' : 'Puoi ancora mangiare') + '</small><b>' + (W.residual != null ? kc(Math.abs(W.residual)) : '—') + '</b></div><span class="wk-pct">' + Math.round(pct * 100) + '%</span></div>'
    + '<div class="wk-prog"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></div><div class="wk-hero-foot"><span>Mangiate ' + kc(W.logged) + '</span><span>su ' + (W.target != null ? kc(W.target) : '—') + '</span></div></div>'
    + '<div class="wk-tiles"><div class="wk-t t-goal"><small>Obiettivo settimanale</small><b>' + (W.target != null ? kc(W.target) : '—') + '</b></div>'
    + '<div class="wk-t t-eat"><small>' + (historical ? 'Mangiate' : 'Mangiate finora') + '</small><b>' + kc(W.logged) + '</b></div>'
    + '<div class="wk-t t-need"><small>' + 'Consumo in 7 giorni' + '</small><b>' + (W.consumption != null ? kc(W.consumption) : '—') + '</b><span>media ' + (W.mean7 != null ? kc(W.mean7) : '—') + ' al giorno</span></div>'
    + '<div class="wk-t t-days"><small>Giorni passati completi</small><b>' + k.completi + ' su ' + (k.completi + k.parziali + k.vuoti) + '</b><span>' + wkRest(k) + '</span></div></div>'
    + weeklyDeficitBanner(W)
    + '<div class="wk-days">' + days + '</div>'
    + '<div class="wk-key"><span class="t-ok">nell\'obiettivo</span><span class="t-over">sopra</span><span class="t-under">sotto</span><span class="t-mark">obiettivo del giorno</span></div>'
    + '<p class="muted small ib-note">Giorni passati: ' + k.completi + ' completi, ' + k.parziali + ' parziali o da confermare, ' + k.vuoti + ' senza calorie. ' + (historical ? '' : k.futuri + (k.completi + k.parziali + k.vuoti + k.futuri < 7 ? ' giorni ancora da venire più oggi, ancora in corso: sono stimati da abitudini e calendario. ' : ' giorni ancora da venire, stimati da abitudini e calendario. '))
    + (W.nReconstructed ? 'Media dei soli giorni ricostruiti con dati completi: ' + kc(W.meanReconstructed) + ' (' + W.nReconstructed + (W.nReconstructed === 1 ? ' giorno' : ' giorni') + '): non è il consumo della settimana. ' : '')
    + 'Ogni barra sono le calorie registrate quel giorno; la tacca è l\'obiettivo del giorno. Il consumo dei giorni passati è ricostruito con i loro dati, quello dei giorni che vengono è previsto. Un giorno sopra l\'obiettivo riduce solo aritmeticamente il residuo: il piano non toglie calorie ai giorni dopo.</p>';
}
/* ---------- peso: tendenza del motore, senza sottrarre acqua ---------- */
function renderHero() {
  var s = S(), t = todayStr(), E = state.E, NW = weightNow(), tr = E && E.weight ? E.weight.trend : null, v = activeVersion();
  var last = NW ? NW.last : null, lastAvg = NW ? NW.w : null, dir = goalDir();
  $('#h-lbl').innerHTML = '<span class="hl-t">Andamento del peso</span><span class="hero-sub">' + (!NW ? 'Ancora nessuna pesata: aggiungila dal pulsante sotto i cerchi'
    : NW.ref === 'filtro' ? 'Stimata da pesate e calorie: ' + NW.n + ' pesate dal ' + fmtShort(NW.from) + ' al ' + fmtShort(NW.to)
    : NW.method === 'retta' ? 'Retta robusta su ' + NW.n + ' pesate dal ' + fmtShort(NW.from) + ' al ' + fmtShort(NW.to) + (NW.estrapolato ? ', prolungata di ' + NW.age + ' giorni' : '')
    : NW.method === 'mediana7' ? (NW.n === 1 ? 'Una sola pesata negli ultimi 7 giorni' : 'Mediana delle ' + NW.n + ' pesate degli ultimi 7 giorni') : 'Ultima pesata, ' + fmtShort(last.d)) + '</span>';
  countTo($('#h-weight'), lastAvg, 1);
  var chips = '';
  if (last) {
    if (s.startWeight > 0) { var dlt = rnd(lastAvg - s.startWeight, 1); chips += '<span class="chip insight-chip insight-progress ' + (dir && dlt * dir > 0 ? 'good' : '') + '"><span class="insight-label">Dalla partenza</span><strong>' + sgn(dlt, 1) + ' kg</strong><small>Variazione della tendenza</small></span>'; }
    chips += '<span class="chip insight-chip insight-latest"><span class="insight-label">Ultima pesata</span><strong>' + fmt(last.w, 1) + ' kg</strong><small>' + (last.d === t ? 'Stamattina' : fmtShort(last.d)) + '</small></span>';
    if (NW.datato) chips += '<span class="chip insight-chip insight-status warn"><span class="insight-label">Pesata vecchia</span><strong>' + NW.age + ' giorni</strong><small>Tendenza e previsioni meno affidabili</small></span>';
  }
  var slope = NW && NW.slope != null ? NW.slope * 7 : null, tr0 = targetRate();
  if (slope != null && tr0 != null) {
    var ok = Math.abs(slope - tr0) <= 0.15, slow = (tr0 < 0 && slope > tr0) || (tr0 > 0 && slope < tr0);
    chips += '<span class="chip insight-chip insight-status ' + (ok ? 'good' : 'warn') + '"><span class="insight-label">Rispetto al ritmo del piano</span><strong>' + (ok ? 'Vicino' : slow ? 'Più lento' : 'Più veloce') + '</strong><small>' + sgn(slope, 1) + ' contro ' + sgn(tr0, 1) + ' kg a settimana; due settimane non bastano a dire perché</small></span>';
  }
  $('#h-chips').innerHTML = chips;
  $('#j-start').textContent = s.startWeight > 0 ? fmt(s.startWeight, 1) + ' kg' : '—';
  $('#j-goal').textContent = s.goalWeight > 0 ? fmt(s.goalWeight, 1) + ' kg' : '—';
  var span = s.goalWeight > 0 && s.startWeight > 0 ? s.goalWeight - s.startWeight : 0, frac = lastAvg != null && span ? clamp01((lastAvg - s.startWeight) / span) : 0;
  var tot = s.endDate ? diffDays(s.startDate, s.endDate) : 0, plan = tot > 0 ? clamp01(diffDays(s.startDate, t) / tot) : null;
  requestAnimationFrame(function () {
    $('#j-fill').style.width = (frac * 100).toFixed(1) + '%';
    $('#j-dot').style.left = (frac * 100).toFixed(1) + '%';
    $('#j-plan').style.display = plan == null ? 'none' : ''; if (plan != null) $('#j-plan').style.left = (plan * 100).toFixed(1) + '%';
  });
  var rem = lastAvg != null && s.goalWeight > 0 && dir ? rnd((s.goalWeight - lastAvg) * dir, 1) : null, left = s.endDate ? diffDays(t, s.endDate) : null, band = v && v.goal && v.goal.band > 0 ? v.goal.band : GJM.K.BAND;
  /* in cut o surplus l'obiettivo è raggiunto quando la tendenza lo tocca; la fascia ± vale in mantenimento */
  var mOff = lastAvg != null && s.goalWeight > 0 && !dir ? rnd(lastAvg - s.goalWeight, 1) : null;
  var goalTile = rem != null && rem <= 0 ? '<div class="hs"><div class="l">Obiettivo</div><div class="v good">raggiunto</div><div class="s">' + (rem < 0 ? fmt(-rem, 1) + ' kg oltre ' : '') + fmt(s.goalWeight, 1) + ' kg</div></div>'
    : mOff != null ? '<div class="hs"><div class="l">' + (Math.abs(mOff) <= band ? 'Obiettivo' : 'Fuori fascia') + '</div><div class="v' + (Math.abs(mOff) <= band ? ' good">entro la fascia' : ' acc">' + (mOff > 0 ? '+' : '−') + fmt(Math.abs(mOff), 1) + ' kg') + '</div><div class="s">±' + fmt(band, 1) + ' kg da ' + fmt(s.goalWeight, 1) + ' kg</div></div>'
    : '<div class="hs"><div class="l">Ti mancano</div><div class="v acc">' + (rem != null ? fmt(rem, 1) + ' kg' : '—') + '</div><div class="s">' + (s.goalWeight > 0 ? 'per arrivare a ' + fmt(s.goalWeight, 1) + ' kg' : 'mantenimento') + '</div></div>';
  $('#h-stats').innerHTML =
    '<div class="hs"><div class="l">Ritmo</div><div class="v">' + (slope != null ? sgn(slope, 1) + '<span class="faint" style="font-size:.8rem;font-weight:500"> kg/sett</span>' : '—') + '</div><div class="s">' + (tr0 != null ? 'piano ' + sgn(tr0, 1) : slope == null ? 'Servono 4 pesate in 2 settimane' : 'nessun ritmo nel piano') + '</div></div>'
    + goalTile
    + '<div class="hs"><div class="l">' + (left == null ? 'Data' : left >= 0 ? 'Giorni' : 'Oltre la data') + '</div><div class="v">' + (left == null ? '—' : Math.abs(left)) + '</div><div class="s">' + (left == null ? 'nessuna data obiettivo' : (left >= 0 ? 'fino al ' : 'dal ') + fmtShort(s.endDate)) + '</div></div>';
  var hw = $('#h-why');
  if (hw && !hw.dataset.v2) { hw.dataset.v2 = '1'; hw.innerHTML = '<p><b>Tendenza</b> è il tuo peso «di fondo», lo stesso usato in tutti i calcoli. È il peso stimato dallo stesso calcolo del mantenimento, che unisce pesate, calorie e attività fin dalle prime pesate: dopo una giornata molto abbondante il cibo e l’acqua di passaggio non lo trascinano, e all’inizio del percorso o di una fase nuova tiene conto del glicogeno che si svuota o si ricarica. Con un consumo manuale fisso è una retta robusta (Theil–Sen) sulle pesate delle ultime due settimane.</p><p><b>Ritmo</b> sono i kg a settimana della tendenza, accanto a quelli del piano. Il confronto dice se la bilancia si muove come previsto, non perché.</p><button type="button" class="linkbtn small" data-gorule="tendenza">Come si calcola, passo per passo ›</button>'; }
}
function renderHeaderDate(day) {
  var hd = $('#h-date'), date = parseD(day);
  if (hd) hd.textContent = cap(DOWL[(date.getDay() + 6) % 7]) + ' ' + date.getDate() + ' ' + MESI_L[date.getMonth()];
}
function renderHeader() {
  var s = S(), now = new Date(), t = todayStr();
  $('#h-greet').textContent = 'Ciao' + (s.name ? ', ' + s.name : '');
  renderHeaderDate(state.tab === 'oggi' ? ringDay() : t);
  var ph = phaseLabel().toLowerCase(), phase = '';
  if (s.startDate && s.endDate) { var tot = Math.max(1, diffDays(s.startDate, s.endDate) + 1), day = diffDays(s.startDate, t) + 1; phase = day < 1 ? 'Il ' + ph + ' parte il ' + fmtShort(s.startDate) : day > tot ? 'Hai superato la data obiettivo del ' + fmtShort(s.endDate) : 'Giorno ' + day + ' di ' + tot + ' del ' + ph; }
  else if (s.startDate) phase = cap(ph) + ' dal ' + fmtShort(s.startDate);
  $('#h-sub').textContent = cap(DOWL[(now.getDay() + 6) % 7]) + ' ' + now.getDate() + ' ' + MESI_L[now.getMonth()] + '.' + (phase ? ' ' + phase + '.' : '');
}
function phaseDayText() {
  var s = S(), t = todayStr(); if (!s.startDate || !s.endDate) return '';
  var tot = Math.max(1, diffDays(s.startDate, s.endDate) + 1), n = diffDays(s.startDate, t) + 1;
  return n >= 1 && n <= tot ? 'giorno ' + n + ' di ' + tot : '';
}
/* ---------- «bilancia di domani»: intervallo descrittivo, separato dalle previsioni d'arrivo ---------- */
/* Riferimento descrittivo dalla tendenza; non è una previsione alimentare o un giudizio sulla pesata. */
document.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('tmw-fold')) state.tmwOpen = e.target.open; }, true);

/* settimana in corso: oggi non è né passato né futuro, lo dico esplicitamente (la settimana finisce sempre di domenica) */
function wkRest(k) {
  var today = k.completi + k.parziali + k.vuoti + k.futuri < 7, parts = [];
  if (today) parts.push(dayClosed(todayStr(), state.days.get(todayStr())) ? 'oggi completo' : 'oggi in corso');
  if (k.futuri === 1) parts.push('domenica da venire'); else if (k.futuri > 1) parts.push(k.futuri + ' giorni da venire');
  return parts.length ? parts.join(' · ') : 'settimana conclusa';
}
/* ---------- il percorso in breve (Progressi > Settimane) ---------- */
/* arrivo: la data esatta del calcolo; il margine (8 percorsi su 10) è a parte (sensText) */
function arrText(a, short) {
  if (!a || !a.central) return a && a.why ? (short ? 'non raggiungibile' : a.why) : '—';
  if (short) return fmtDay(a.central);
  return '' + ilD(a.central) + (a.far ? ', indicativa: con calorie fisse oltre 12 settimane' : '');
}
/* «il 3 marzo», ma «l’8 marzo» e «l’11 marzo» */
function dayN(d) { try { var p = d ? parseD(d) : null; return p && !isNaN(p.getTime()) ? p.getDate() : 0; } catch (e) { return 0; } }
function ilD(d) { var n = dayN(d); return (n === 8 || n === 11 ? 'l’' : 'il ') + fmtDay(d); }
/* «al 3 marzo», «dall’8 marzo» */
function alD(pre, d) { var n = dayN(d); return pre + (n === 8 || n === 11 ? 'l’' : ' ') + fmtDay(d); }
function sensText(a) { return a && a.sens && a.sens.from ? ilD(a.sens.from) + (a.sens.to ? ' e ' + ilD(a.sens.to) : ' e oltre 3 anni') : '—'; }
/* G3 · spiegazioni dietro un tocco: una riga sotto il numero, il resto si apre */
function moreHTML(label, inner) { return '<details class="g3-more"><summary>' + label + '<span class="disclosure-cue" aria-hidden="true"><span class="cue-open">Apri</span><span class="cue-close">Chiudi</span><svg class="disclosure-arrow" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"></path></svg></span></summary><div class="g3-more-body">' + inner + '</div></details>'; }
/* la data d'arrivo spiegata con i numeri di oggi: il conto, perché resta ferma o può cambiare, da dove viene il margine */
function arrivalWhyHTML(f) {
  var p = f && f.plan, sp = f && f.simPlan, dir = goalDir(), gw = S().goalWeight;
  if (!p || !p.central || !sp || !(sp.B0 > 0) || !dir || !(gw > 0)) return '';
  var tef = GJM.K.TEF, C = sp.B0 + tef * p.I, d0 = (C - p.I) * -dir, nm = dir < 0 ? 'deficit' : 'surplus', kg = Math.abs(gw - f.w0), wk = p.days > 0 ? kg / p.days * 7 : 0, m1 = 1.28 * (p.kSDrel || 0) * sp.B0;
  var r10 = function (x) { return fmt(Math.round(x / 10) * 10, 0); }, gg = function (n) { return n + (n === 1 ? ' giorno' : ' giorni'); };
  var h = '<p><b>Il conto.</b> Mancano <b>' + fmt(kg, 1) + ' kg</b>. Oggi consumi circa ' + r10(C) + ' kcal e il piano ne prevede ' + r10(p.I) + ': ' + (d0 > 0 ? 'un ' + nm + ' di circa ' + r10(d0) + ' kcal al giorno' : 'oggi non è ancora un ' + nm) + '. ' + (d0 > 0 ? 'Simulando ogni giorno, con il consumo che ' + (dir < 0 ? 'scende un po’ mentre perdi peso e mangi meno' : 'sale un po’ mentre il peso aumenta e mangi di più') + (p.closed ? ' e le calorie corrette ogni settimana' : '') + ', l’obiettivo arriva in <b>' + gg(p.days) + '</b>, in media ' + fmt(wk, 2) + ' kg a settimana.' : '') + '</p>';
  var arrAt = function (x) { return GJM.arrival({ w0: f.w0, B0: sp.B0 + x, perKg: sp.perKg, I: p.I, rho: sp.rho, ad: sp.ad }, gw, dir, GJM.K.ARR_MAX); }, n0 = arrAt(0), at100 = function (x) { var n = arrAt(x); return n == null || n0 == null ? null : n - n0; }, slow = at100(dir < 0 ? -100 : 100), fast = at100(dir < 0 ? 100 : -100);
  if (p.closed) h += '<p><b>Perché la data resta ferma.</b> ' + (p.hold ? 'Ogni settimana l’app guarda i kg e i giorni che mancano: se consumi più o meno del previsto ritocca di poco le calorie, non la data. ' + (p.hold.was && p.hold.was !== p.hold.date ? 'Questa volta la data passa ' + alD('dal', p.hold.was) + ' ' + alD('al', p.hold.date) + ', perché per tenerla il ritmo sarebbe troppo lontano da quello che hai scelto. ' : '') + 'I ritocchi restano piccoli.' : 'Le calorie vengono ricalcolate ogni settimana con le tue pesate per arrivare nella data che hai scelto.') + '</p>';
  else h += '<p><b>Perché può cambiare.</b> Le calorie le scegli tu e restano uguali, quindi la data dipende da quanto consumi davvero, e il consumo è una stima. ' + (slow > 0 && fast < 0 ? 'Se consumi 100 kcal al giorno ' + (dir < 0 ? 'in meno' : 'in più') + ' del previsto arrivi circa ' + gg(slow) + ' dopo; se ne consumi 100 ' + (dir < 0 ? 'in più' : 'in meno') + ', circa ' + gg(-fast) + ' prima.' : '') + '</p>';
  h += '<p><b>Il margine.</b> Oggi conosco il tuo consumo con un margine di ±' + r10(m1) + ' kcal. Ho rifatto il percorso ' + GJM.PATHS.n + ' volte, ogni volta con un corpo un po’ diverso dalla stima: 8 volte su 10 l’arrivo cade ' + winOf(p) + (p.wide && p.wide.to ? ', 19 su 20 fra ' + ilD(p.wide.from) + ' e ' + ilD(p.wide.to) : '') + '. Vale se segui il piano ogni giorno; si stringe con ogni settimana di pesate e giornate complete' + (p.sharp ? ': ' + alD('dal', p.sharp.date) + ' circa scende sotto le 4 settimane' : '') + '.</p>';
  return moreHTML('Come nasce questa data', h);
}
/* margine in una riga: con il piano «di solito fra … e …»; si legge come 8 percorsi su 10 */
function winText(a) { return a && a.central && a.sens && a.sens.from ? 'Margine: fra ' + sensText(a) + ' (8 volte su 10).' : ''; }
/* «fra il 3 e il 20 marzo», oppure «dal 3 marzo in poi» quando l'altro estremo non si può ancora dire */
function winOf(a) { return a.sens.to ? 'fra ' + sensText(a) : alD('dal', a.sens.from) + ' in poi'; }
/* margine oltre le 6 settimane: non basta dare le date, serve dire perché è largo e da quando si stringe */
function isRough(p) { return !!(p && p.central && p.sens && p.sens.from && (!p.sens.to || GJM.date.diff(p.sens.from, p.sens.to) > GJM.PATHS.rough)); }
function planWinText(f) { var p = f && f.plan; return isRough(p) ? (f.histDays < 42 ? 'Prima stima: può cadere ' : 'Può cadere ') + winOf(p) + ' (8 volte su 10).' : winText(p); }
function planSubHTML(f) {
  var p = f && f.plan; if (!p || !p.central) return '';
  var h = p.closed ? 'Se segui il piano, da oggi <b>' + kc(p.I) + '</b> al giorno.' : 'Con le <b>' + kc(p.I) + '</b> al giorno che hai scelto. La calcolo da quello che mangi e da come cambia il tuo peso, e si aggiorna a ogni pesata.', n = f.histDays, w = p.hold && p.hold.was && p.hold.was !== p.hold.date ? p.hold.was : null;
  if (isRough(p)) {
    var sp = f.simPlan, gap = sp && sp.B0 > 0 ? Math.abs(sp.B0 + GJM.K.TEF * p.I - p.I) : null;
    h += n < 42 ? ' Ti pesi da ' + (n < 14 ? (n <= 1 ? 'poco' : n + ' giorni') : Math.round(n / 7) + ' settimane') + ', quindi per ora è una prima stima: può cadere ' + winOf(p) + ' (8 volte su 10).'
      : gap != null && gap < 300 ? ' ' + (goalDir() < 0 ? 'Il deficit' : 'Il surplus') + ' è piccolo, circa ' + fmt(Math.round(gap / 10) * 10, 0) + ' kcal al giorno: basta consumare un po’ di più o di meno per spostare la data, che 8 volte su 10 cade ' + winOf(p) + '.'
      : ' Può ancora spostarsi: 8 volte su 10 cade ' + winOf(p) + '.';
    if (p.sharp) h += ' Continuando a pesarti, ' + alD('dal', p.sharp.date) + ' circa il margine scende sotto le 4 settimane.';
    if (f.filter && f.filter.weigh < 0.6) h += ' Se ti pesi ogni mattina si stringe prima.';
  } else h += ' ' + winText(p);
  if (p.closed) h += w ? ' La data era ' + ilD(w) + ': per tenerla il ritmo sarebbe troppo lontano da quello che hai scelto.' : f.update === 'automatico' ? ' Ogni settimana l’app alza o abbassa le calorie, al massimo di ' + GJM.K.REV_MAX + ' kcal alla volta, in base alle tue pesate, per farti arrivare in questa data.' : ' Ogni settimana l’app ti propone di alzare o abbassare le calorie, al massimo di ' + GJM.K.REV_MAX + ' kcal alla volta, in base alle tue pesate, per farti arrivare in questa data: il margine vale se accetti.';
  return h;
}
function renderSummaryBox() {
  var E = state.E, NW = weightNow(), al = state.alerts || [], f = E && E.forecast, s = S();
  $('#sum-head').textContent = 'Il percorso in breve';
  function tile(id, tone, title, value, caption) { return '<div class="summary-metric tone-' + tone + '"><div class="summary-metric-top"><span>' + title + '</span><button type="button" class="metric-explain" data-summary-help="' + id + '" aria-controls="sum-more" aria-label="Spiega ' + title + '">Spiega <svg class="disclosure-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></button></div><b>' + value + '</b><small>' + caption + '</small></div>'; }
  var arr = f && f.plan ? arrText(f.plan, true) : f && f.done ? 'Raggiunto' : '—';
  $('#sum-kv').innerHTML = [
    tile('trend', 'weight', 'Andamento del peso', NW ? fmt(NW.w, 1) + ' kg' : '—', NW ? 'Pesate dal ' + fmtShort(NW.from) + ' al ' + fmtShort(NW.to) : 'Nessuna pesata'),
    tile('energy', 'energy', E && E.base && E.base.ok ? esc(E.base.label) : 'Consumo', E && E.base && E.base.ok ? kc(E.base.R) + ' al giorno' : '—', E ? lb('origine', E.states.origine) + ' · fiducia ' + confLabel(E).toLowerCase() : 'Nessun piano'),
    tile('checks', 'check', 'Controlli dei dati', al.length + ' ' + (al.length === 1 ? 'segnalazione' : 'segnalazioni'), al.length ? 'Da guardare in Progressi > Giorno' : 'Nessuna segnalazione da questi controlli'),
    tile('last', 'weight', 'Ultima pesata', NW ? fmt(NW.last.w, 1) + ' kg' : '—', NW ? 'Registrata ' + ilD(NW.last.d) : 'Nessuna pesata accettata'),
    tile('goal', 'goal', 'Arrivo con il piano', arr, f && f.plan ? esc(planWinText(f) || f.plan.why || '') : f && f.none ? esc(f.none) : 'Nessun obiettivo di peso')
  ].join('');
  $('#sum-lines').innerHTML = summaryExplanationHTML();
  $('#sum-sem').style.setProperty('--c', LVL_C.info); $('.sumbox').style.setProperty('--c', LVL_C.info); $('#sum-sem').setAttribute('aria-label', 'Informativo');
}
function summaryExplanationHTML() {
  var E = state.E, n = weightNow(), f = E && E.forecast, al = state.alerts || [], cards = [];
  cards.push(explainBlock('trend', 'weight', '1 · Andamento del peso', n ? fmt(n.w, 1) + ' kg' : 'Dati insufficienti', 'Il livello di peso indicato dalle pesate recenti. Serve a leggere la direzione quando la bilancia oscilla.', n ? [
    n.ref === 'filtro' ? 'Unisco le pesate con le calorie e l\'attività nello stesso calcolo del mantenimento: le giornate molto abbondanti contano come cibo e acqua di passaggio, non come grasso.' + (n.line && n.line.v != null ? ' La sola retta delle ' + n.n + ' pesate dal ' + fmtShort(n.from) + ' al ' + fmtShort(n.to) + ' darebbe <b>' + fmt(n.line.v, 1) + ' kg</b>.' : '') : n.method === 'retta' ? 'Uso <b>' + n.n + ' pesate</b> dal ' + fmtShort(n.from) + ' al ' + fmtShort(n.to) + ' e una retta robusta (Theil–Sen): la mediana delle pendenze fra tutte le coppie di pesate.' : 'Con meno di 4 pesate negli ultimi 14 giorni uso la mediana delle pesate degli ultimi 7 giorni, o l\'ultima pesata.',
    'Le pesate segnalate come poco plausibili restano nel diario ma non entrano finché non le confermi. Nessuna quantità d\'acqua viene sottratta.',
    'L\'ultima pesata è <b>' + fmt(n.last.w, 1) + ' kg</b> (' + fmtDay(n.last.d) + ').'
  ] : ['Aggiungi le pesate al diario.'], 'È una stima del peso, non della composizione corporea. Senza pesate da più di 7 giorni la tendenza non viene prolungata e la fiducia è bassa.'));
  cards.push(explainBlock('energy', 'energy', '2 · Quanto consumi al giorno', E && E.base && E.base.ok ? kc(E.base.R) + ' al giorno' : '—', 'Il consumo usato dal piano per calcolare deficit o surplus. Le abitudini dichiarate e i dati del diario lo descrivono; non è una misura.', E && E.base && E.base.ok ? [
    'Origine: <b>' + lb('origine', E.states.origine) + '</b>' + (E.verifiedOn ? ', ultimo confronto col diario ' + ilD(E.verifiedOn.d) : '') + '.',
    E.cfg.mode === 'manuale_fisso' ? 'È il valore che hai inserito: l\'app non lo cambia.' : 'Parte dalla stima iniziale e ogni 7 giorni si aggiorna con il tuo diario e le tue pesate delle ultime 4 settimane, se i dati sono completi.',
    'Fiducia: <b>' + confLabel(E) + '</b>. ' + esc(E.confidence && E.confidence.why || '')
  ] : ['Serve un piano attivo con un consumo definito.'], 'Il dettaglio dei componenti e delle revisioni è in Progressi > Calorie.'));
  cards.push(explainBlock('checks', 'check', '3 · Controlli dei dati', al.length + ' ' + (al.length === 1 ? 'segnalazione' : 'segnalazioni'), 'Controlli del diario e delle tendenze che l\'app esegue davvero.', al.length ? al.map(function (a) { return '<b>' + esc(a.t) + '.</b> ' + esc(a.x); }) : ['Nessuna segnalazione.'], '«Nessun avviso» non significa salute certificata né consumo esatto.'));
  cards.push(explainBlock('last', 'weight', '4 · Ultima pesata', n ? fmt(n.last.w, 1) + ' kg' : 'Nessuna pesata', 'L\'osservazione più recente accettata.', [esc(wCountsText())], 'Una pesata da sola non dice quanta parte sia acqua, contenuto intestinale o tessuto.'));
  cards.push(explainBlock('goal', 'goal', '5 · Arrivo con le calorie del piano', f && f.plan ? arrText(f.plan, false) : '—', 'Simulazione giorno per giorno con le calorie del piano e il consumo stimato che cambia con il peso.', f && f.plan ? [
    'Parto dal riferimento aggiornato con calorie e pesate di <b>' + fmt(f.w0, 1) + ' kg</b> ' + alD('al', f.from) + ', incerta di circa ±' + fmt(f.w0Se, 1) + ' kg (acqua, sale e orario spostano la bilancia).',
    planWinText(f),
    f.plan.closed ? 'Ogni settimana l\'app alza o abbassa le calorie, in base alle tue pesate, per farti arrivare in questa data.' : 'Le calorie le scegli tu e restano uguali: la data dipende da quanto consumi davvero, e ogni settimana di pesate la rende più precisa.'
  ] : [f && f.none ? esc(f.none) : 'Serve un obiettivo di peso.'], 'Vale se segui il piano ogni giorno. I giorni diversi dal piano spostano la data: li vedi nel confronto con il piano.'));
  return '<div class="explain-intro"><b>Come leggere questi numeri</b><p>Ogni scheda dice da dove arriva il numero e quanto fidarsi.</p></div><div class="explain-grid">' + cards.join('') + '</div>';
}
/* ---------- avvisi: solo controlli implementati ---------- */
function computeAlerts() {
  var out = [], t = todayStr(), v = state.days.get(t), E = state.E;
  if (v && !(v.kcal > 0) && (v.protein > 0 || v.carbs > 0 || v.fat > 0)) out.push({ lvl: 'info', t: 'Giornata ancora incompleta', x: 'Per oggi hai scritto dei macro, ma non le calorie. Non viene trattata come giornata da zero calorie.', short: 'calorie di oggi mancanti' });
  ((E && E.alerts) || []).forEach(function (a) { out.push({ lvl: a.livello === 'attenzione' ? 'warn' : 'info', t: a.titolo, x: a.testo, short: a.titolo.toLowerCase(), id: a.id }); });
  var conf = 0, from = addDays(t, -28); state.days.forEach(function (x, d) { if (d >= from && d < t && x.kcal > 0 && GJM.fieldState(x, 'kcal', false) === 'da_confermare') conf++; });
  if (conf) out.push({ lvl: 'info', t: 'Giornate da confermare', x: conf + (conf === 1 ? ' giornata' : ' giornate') + ' degli ultimi 28 giorni hanno calorie senza lo stato «completa» o «parziale». Finché non le confermi non entrano nel confronto con il peso: apri il giorno e scegli lo stato, oppure confermale tutte insieme dal Profilo.', short: 'giornate da confermare' });
  return out;
}
/* ---------- consumo stimato: componenti e calibrazione (Progressi > Calorie) ---------- */
function renderCurrentEnergy() {
  var box = $('#energy-now-body'); if (!box) return;
  var hd = $('#energy-now h2'); if (hd) hd.textContent = 'Consumo stimato di oggi';
  var E = state.E, t = todayStr();
  if (!E || !E.today) { box.innerHTML = '<p class="muted small">Serve un piano attivo.</p>'; return; }
  var C = E.today.consumption, A = C && C.A, P = A && A.ok ? A.parts : null, k = C ? C.k : null;
  var part = function (l, v, o) { return '<tr><td>' + l + '</td><td>' + (v != null ? fmt(v, 0) : '—') + '</td><td>' + esc(o || '') + '</td></tr>'; };
  var tab = P ? '<div class="tw"><table class="p2-parts"><thead><tr><th>Componente</th><th>kcal</th><th>Da dove</th></tr></thead><tbody>'
    + part('Riposo (Mifflin–St Jeor' + (E.rmr && E.rmr.measured ? ', misurato' : '') + ')', P.rmr, 'peso ' + fmt(E.rmr.W, 1) + ' kg')
    + part('Attività di base senza passi (15% del riposo)', P.base, 'ipotesi iniziale, corretta dalla calibrazione')
    + part('Passi quotidiani, palestra esclusa', P.steps, A.orig.steps + (A.steps != null ? ' (' + fmt(A.steps, 0) + ' passi)' : ''))
    + part('Palestra (Hevy)', P.gym, A.gym && A.gym.orig)
    + part('Lavoro (media del turno, esclusi i passi)', P.job, A.orig.job)
    + part('Altre attività', P.other, A.orig.other)
    + '<tr class="p2-tot"><td>Attività stimata (senza digestione)</td><td>' + fmt(A.A, 0) + '</td><td>intervallo ' + fmt(A.lo, 0) + '–' + fmt(A.hi, 0) + '</td></tr>'
    + '<tr><td>× fattore di calibrazione</td><td>' + fmt(k, 3) + '</td><td>' + (E.verifiedOn && E.verifiedOn.applied ? 'aggiornato col diario' : 'valore di partenza') + '</td></tr>'
    + '<tr><td>+ digestione (10% delle calorie)</td><td>' + fmt(GJM.K.TEF * (C.assumeIntake || 0), 0) + '</td><td>' + (C.closed ? 'sulle calorie confermate di oggi (' : 'sull\'obiettivo di oggi (') + kc(C.assumeIntake) + ')</td></tr>'
    + '<tr class="p2-tot"><td>Consumo stimato di oggi</td><td>' + fmt(C.v, 0) + '</td><td>' + (C.lo != null ? fmt(C.lo, 0) + '–' + fmt(C.hi, 0) : '') + '</td></tr>'
    + '</tbody></table></div>' : '<p class="muted small">' + (E.cfg.mode === 'manuale_fisso' ? 'Consumo manuale fisso: ' + kc(E.cfg.manual) + '. ' + (E.cfg.useProfile ? '' : 'Senza profilo completo non posso scomporlo.') : esc(E.base && E.base.why || 'Componenti non disponibili')) + '</p>';
  box.innerHTML = '<div class="en-big"><b>' + (C ? fmt(C.v, 0) : '—') + '</b><span>kcal</span></div><div class="en-pills"><span class="en-pill">' + lb('origine', E.states.origine) + '</span><span class="en-pill">Fiducia ' + confLabel(E).toLowerCase() + '</span></div>'
    + '<div class="ib-note" data-ibl="Da che cosa è fatto">' + (C && C.lo != null ? '<p>Intervallo indicativo: ' + fmt(C.lo, 0) + '–' + fmt(C.hi, 0) + ' kcal. ' + lb('qualita', E.states.qualita) + '.</p>' : '') + tab + '</div>'
    + '<div class="energy-distinction ib-note"><b>Consumo, consumo di riferimento e obiettivo sono tre cose diverse</b><p>Il <b>consumo stimato di oggi</b> segue l\'attività prevista per oggi. Il <b>consumo di riferimento</b> (' + (E.base && E.base.ok ? kc(E.base.R) : '—') + ') è la media della settimana tipo, usata dal piano per il deficit o il surplus. L\'<b>obiettivo</b> (' + (E.today.target ? kc(E.today.target.v) : '—') + ') è quanto mangiare: superarlo non vuol dire superare il consumo.</p></div>'
    + calibrationHTML(E);
}
function calibrationHTML(E) {
  var c = E.calibration, kh = E.kHistory || { list: [] }, h = '';
  if (E.cfg.mode === 'manuale_fisso') {
    h = '<p class="muted small">Consumo manuale fisso: non viene calibrato.' + (E.compare ? ' Confronto secondario con la stima dal diario: ' + (E.compare.status === 'calibrato' ? kc(E.compare.C) + ' (solo informativo, non cambia il piano)' : lb('qualita', E.compare.status).toLowerCase()) : '') + '</p>';
    return '<details class="more" data-ibfold><summary>Confronto con il diario</summary><div class="in">' + h + '</div></details>';
  }
  if (kh.method === 'filtro') {
    var fq = E.filterQuality || c || {}, w = fq.window, cp = fq.completeness, R = E.base && E.base.ok ? E.base.R : null, sdR = E.confidence && E.confidence.maintenanceSD;
    h += '<p><b>Come si adatta a te:</b> ogni giorno il calcolo confronta le calorie che registri con l\'andamento delle tue pesate. Se il peso scende più (o meno) di quanto le calorie farebbero prevedere, il mantenimento viene corretto. Usa tutto il tuo storico, dando più peso ai dati recenti, così segue anche i cambiamenti del tuo corpo.</p>';
    h += '<p class="muted small">Il calcolo tiene conto delle oscillazioni di acqua e cibo. Se le calorie recenti sono troppo incomplete, conserva l’ultima stima del fattore personale e aspetta altri dati.</p>';
    if (w) h += '<p class="muted small"><b>Dati usati:</b> ' + alD('dal', w.from) + ', ' + w.nW + ' pesate' + (cp ? ', giornate alimentari complete ' + Math.round(cp.frac * 100) + '%' : '') + '.' + (R ? ' Mantenimento attuale ' + kc(R) + (sdR ? ' (± ' + fmt(sdR, 0) + ')' : '') + '. ' : ' ') + lb('qualita', fq.status) + ': ' + esc(fq.reasons && fq.reasons[0] || '') + '</p>';
    var rows = kh.list.filter(function (x) { return x.evidence; }).slice(-14).reverse();
    if (rows.length) h += '<div class="tw"><table class="p2-parts"><thead><tr><th>Pesata</th><th>Mantenimento</th><th>Nota</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><td>' + fmtShort(x.d) + '</td><td>' + (Math.abs(x.step) >= 1 ? sgn(x.step, 0) + ' kcal' : 'invariato') + '</td><td>' + esc(x.why || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    else h += '<p class="muted small">Servono almeno ' + GJM.K.MIN_W + ' pesate su ' + GJM.K.MIN_SPAN + ' giorni e calorie complete per almeno l’' + Math.round(GJM.K.COMPLETE_MIN * 100) + '% dei giorni recenti.</p>';
    return '<details class="more" data-ibfold><summary>Come si adatta ai tuoi dati</summary><div class="in">' + h + '</div></details>';
  }
  if (c) {
    h += '<p><b>Ultimo controllo (' + fmtDay(c.asOf) + '):</b> ' + lb('qualita', c.status) + '. ' + esc((c.reasons || []).join('; ')) + '</p>';
    if (c.window) h += '<p class="muted small">Periodo: ' + (c.window.from ? fmtDay(c.window.from) : '—') + ' – ' + (c.window.to ? fmtDay(c.window.to) : '—') + ', ' + c.window.nW + ' pesate' + (c.completeness ? ', giornate complete ' + Math.round(c.completeness.frac * 100) + '% (fine settimana ' + Math.round(c.completeness.weekend * 100) + '%, feriali ' + Math.round(c.completeness.weekday * 100) + '%), buco massimo ' + c.completeness.maxGap + ' giorni' : '') + '.</p>';
    if (c.C != null) h += '<p class="muted small"><b>Bilancio integrato robusto:</b> collega ogni pesata alle calorie e alle attività cumulative dei giorni precedenti, inclusi quelli più abbondanti. Consumo medio ricostruito durante il periodo: <b>' + kc(c.C) + '</b>; equivalente di mantenimento nello stesso periodo: ' + kc(c.maintenance) + '. Sensibilità a 5.000 e 9.400 kcal/kg: ' + kc(c.sens.rho5000) + '–' + kc(c.sens.rho9400) + ' di consumo medio (non intervallo di probabilità). Fattore grezzo ' + fmt(c.kRaw, 3) + ', fattore applicato ' + fmt(c.kPost, 3) + '; peso statistico del diario ' + fmt(100 * c.wData, 0) + '%. Le finestre sovrapposte non sono prove indipendenti. L’intervallo comprende rumore del peso, discordanza fra finestre e ipotesi energetiche; non certifica una precisione individuale. Se mancano sistematicamente calorie nel diario, il consumo ricostruito sarà distorto.</p>';
  }
  if (kh.list.length) h += '<div class="tw"><table class="p2-parts"><thead><tr><th>Revisione</th><th>Esito</th><th>Fattore</th><th>Motivo</th></tr></thead><tbody>' + kh.list.slice(-14).reverse().map(function (x) { return '<tr><td>' + fmtShort(x.d) + '</td><td>' + (x.applied ? 'aggiornato ' + sgn(x.step, 0) + ' kcal' : lb('qualita', x.status)) + '</td><td>' + fmt(x.kBefore, 3) + ' → ' + fmt(x.kAfter, 3) + '</td><td>' + esc(x.why || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  if (kh.next) h += '<p class="muted small">Prossima valutazione del consumo: ' + fmtDay(kh.next) + '.</p>';
  return '<details class="more" data-ibfold><summary>Confronto con il diario e revisioni</summary><div class="in">' + (h || '<p class="muted small">Nessun controllo ancora.</p>') + '</div></details>';
}
function energyMethodHTML(date) {
  var x = dayInfoOf(date), E = state.E, b = [];
  if (!x || !E) return '<p class="muted small">Serve un piano attivo.</p>';
  var A = x.A, P = A && A.ok ? A.parts : null;
  b.push(explainBlock('', 'energy', 'Consumo stimato di questo giorno', x.C != null ? kc(x.C) : '—', esc(cap(x.Corig)) + '.', [
    'Il consumo cambia da giorno a giorno: passi, palestra, lavoro e altre attività di quel giorno.' + (P ? ' Qui: riposo ' + fmt(P.rmr, 0) + ', base ' + fmt(P.base, 0) + ', passi ' + fmt(P.steps, 0) + ', palestra ' + fmt(P.gym, 0) + ', lavoro ' + fmt(P.job, 0) + ', altro ' + fmt(P.other, 0) + ' kcal.' : ''),
    'Il totale senza digestione è moltiplicato per il fattore personale ' + (x.kind === 'trascorso' ? 'stimato per quel giorno con tutti i dati di oggi' : 'attuale') + ' (' + fmt(E.kAt ? E.kAt(date) : 1, 3) + '); poi si aggiunge il 10% delle calorie ' + (x.kind === 'trascorso' && x.usable ? 'registrate' : 'dell\'obiettivo') + '.',
    x.kind === 'trascorso' ? 'È una ricostruzione con i dati di quel giorno: se correggi passi o sedute, cambia. Il valore mostrato quel giorno è nella fotografia salvata, se c\'è.' : 'È una previsione: diventa ricostruzione quando il giorno è passato.'
  ], 'Il bilancio di un giorno è calorie registrate − consumo stimato, solo se la giornata è dichiarata completa.'));
  return '<div class="explain-grid">' + b.join('') + '</div>' + dayThreeHTML(date, x);
}
/* sezioni 13 e 20: per ogni giorno tre numeri distinti, mai mescolati. La stima del mattino viene solo dalla fotografia
   salvata quel giorno: se manca non la ricostruisco. */
function dayThreeHTML(date, x) {
  var sn = state.prev.get(date), sd = sn && sn.day, T = dayTarget(date), t = todayStr(), r = [];
  var at = sn && sn.at ? new Date(sn.at) : null, hh = at && !isNaN(at) ? ' alle ' + String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0') : '';
  var morning = sd && sd.C != null ? fmt(sd.C, 0) + ' kcal' + (sd.lo != null && sd.hi != null ? ' (' + fmt(sd.lo, 0) + '–' + fmt(sd.hi, 0) + ')' : '') + '<small>fotografia salvata' + hh + ', motore ' + esc(sn.V || '') + '</small>'
    : sd ? '—<small>' + esc(sd.why || 'non stimabile') + '</small>'
    : sn ? '—<small>la fotografia di quel giorno è di una versione che non salvava il consumo: non lo ricostruisco</small>'
    : date > t ? '—<small>giorno futuro</small>' : date === t ? '—<small>la salvo alla prima apertura dell\'app di oggi</small>' : '—<small>nessuna fotografia salvata quel giorno</small>';
  r.push(['Stima a inizio giornata', morning]);
  r.push(['Ricostruzione con i dati del giorno', x && x.kind === 'trascorso' ? (x.C != null ? fmt(x.C, 0) + ' kcal<small>' + esc(x.Corig) + '</small>' : '—<small>non stimabile</small>') : '—<small>' + (date === t ? 'la giornata non è finita' : 'giorno futuro') + '</small>']);
  var tg = T.kcal != null ? fmt(T.kcal, 0) + ' kcal' : '—<small>nessun piano attivo quel giorno</small>';
  if (sd && sd.target != null && T.kcal != null && Math.abs(sd.target - T.kcal) >= 1) tg += '<small>nella fotografia di quel giorno: ' + fmt(sd.target, 0) + ' kcal</small>';
  else if (T.v) tg += '<small>piano dal ' + fmtShort(T.v.from) + '</small>';
  r.push(['Obiettivo attivo quel giorno', tg]);
  return '<div class="p2-three"><b>Tre numeri diversi</b><dl>' + r.map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('') + '</dl></div>';
}
function renderFresh() {
  var box = $('#h-fresh'); if (!box) return;
  var t = todayStr(), ld = lastDataDate(), lw = lastWorkoutDate();
  if (!ld) { box.innerHTML = ''; return; }
  var gap = diffDays(ld, t), stale = gap >= 2;
  box.className = 'fresh' + (stale ? ' stale' : '');
  box.innerHTML = '<i></i><span>Dati aggiornati al <b>' + fmtDay(ld) + '</b>' + (stale ? ', mancano i giorni dal ' + fmtShort(addDays(ld, 1)) : '') + (lw ? '. Ultima seduta importata da Hevy: ' + fmtDay(lw) : '') + '.</span>';
}

/* ===================== Progressi: giorno, peso, calorie, settimane ===================== */
/* peso del corpo per gli esercizi assistiti: solo pesate fino al giorno della seduta (nessun dato del futuro) */
function bodyWAt(d) {
  var ws = weightsSeries(), best = null;
  for (var i = 0; i < ws.length; i++) { if (ws[i].d <= d) best = ws[i]; else break; }
  if (best) return best.w;
  var pw = profileDoc().weight > 0 ? profileDoc().weight : S().startWeight;
  return pw > 0 ? pw : null;
}
/* cardio riconosciuto dal nome dell'esercizio: stessa tabella del motore (GJM.EXC) */
function cardioExercise(name) { return !!GJM.exClass(name); }
function setsOf(ex, date) {
  var a = (ex.sets || []).filter(function (s) { return !s.w; });
  if (!isAssisted(ex.name)) return a;
  /* trazioni o dip assistiti: più kg di aiuto vuol dire meno forza; conto il peso che sollevi davvero, col peso del corpo di quel giorno */
  var bw = bodyWAt(date || todayStr()); if (!(bw > 0)) return a;
  return a.map(function (s) { return Object.assign({}, s, { kg: Math.max(0, Math.round((bw - (s.kg || 0)) * 10) / 10), help: s.kg || 0, bw: bw }); });
}
