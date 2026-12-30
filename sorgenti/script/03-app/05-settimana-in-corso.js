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
/* si legge come una frase: «Finora hai mangiato / 447 kcal in più / di quelle che hai consumato» e poi dove porta il piano */
function weeklyDeficitBanner(W, historical) {
  var e = W.energyBalance; if (!e) return '';
  var has = e.accumulated != null, v = has ? e.accumulated : 0, pari = Math.abs(v) < 25, T = e.target, verso = function (x) { return x > 0 ? ' in meno' : ' in più'; };
  var progress = has && T != null && Math.abs(T) > 0.5 && v * T > 0 ? Math.min(1, v / T) : 0;
  var piano = T == null ? '' : Math.abs(T) <= 0.5 ? (historical ? 'Il piano prevedeva di finire in pari.' : 'Per seguire il piano, domenica dovresti essere in pari.') : historical ? 'Il piano prevedeva <b>' + kc(Math.abs(T)) + verso(T) + '</b>.' : 'Per seguire il piano, domenica dovresti essere a <b>' + kc(Math.abs(T)) + verso(T) + '</b>' + (progress ? ': sei al ' + Math.round(progress * 100) + '%' : '') + '.';
  return '<div class="wk-hero wk-deficit" role="group" aria-label="Calorie mangiate rispetto a quelle consumate"><div class="wk-hero-top"><div><small>' + (historical ? 'In questa settimana hai mangiato' : 'Finora hai mangiato') + '</small><b>' + (!has ? '—' : pari ? 'le stesse kcal' : kc(Math.abs(v)) + verso(v)) + '</b><small class="wk-poi">di quelle che hai consumato</small></div></div>'
    + (progress ? '<div class="wk-prog"><i style="width:' + (progress * 100).toFixed(1) + '%"></i></div>' : '')
    + '<p class="wk-frase">' + (has ? piano : 'Comparirà con la prima giornata completa.') + '</p><small class="wk-conta">Conta ' + (e.n === 1 ? 'il solo giorno completo' : 'i ' + e.n + ' giorni completi') + ' su 7.</small></div>';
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
  var pct = W.target > 0 ? Math.max(0, Math.min(1, W.logged / W.target)) : 0, scritti = W.days.filter(function (x) { return x.kind !== 'futuro' && x.intake > 0; }).length;
  var uguali = W.days.every(function (x) { return x.target != null && Math.abs(x.target - W.days[0].target) < 1; });
  box.innerHTML = '<div class="wk-hero"><div class="wk-hero-top"><div><small>' + (W.residual < 0 ? 'Oltre l’obiettivo' : historical ? 'Rimaste' : 'Puoi ancora mangiare') + '</small><b>' + (W.residual != null ? kc(Math.abs(W.residual)) : '—') + '</b>' + (historical || W.residual == null ? '' : '<small class="wk-poi">' + (W.residual < 0 ? 'di questa settimana' : 'da qui a domenica') + '</small>') + '</div><span class="wk-pct">' + Math.round(pct * 100) + '%</span></div>'
    + '<div class="wk-prog"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></div><div class="wk-hero-foot"><span>Mangiate ' + kc(W.logged) + '</span><span>su ' + (W.target != null ? kc(W.target) : '—') + '</span></div></div>'
    + '<div class="wk-tiles"><div class="wk-t t-goal"><small>Da mangiare in tutto</small><b>' + (W.target != null ? kc(W.target) : '—') + '</b><span>' + (W.target == null ? '' : uguali ? 'il tuo piano: ' + fmt(W.days[0].target, 0) + ' al giorno × 7' : 'la somma dei 7 obiettivi del piano') + '</span></div>'
    + '<div class="wk-t t-eat"><small>' + (historical ? 'Mangiate' : 'Mangiate finora') + '</small><b>' + kc(W.logged) + '</b><span>in ' + scritti + (scritti === 1 ? ' giorno registrato' : ' giorni registrati') + '</span></div>'
    + '<div class="wk-t t-need"><small>' + 'Consumo in 7 giorni' + '</small><b>' + (W.consumption != null ? kc(W.consumption) : '—') + '</b><span>media ' + (W.mean7 != null ? kc(W.mean7) : '—') + ' al giorno</span></div>'
    + '<div class="wk-t t-days"><small>Diario completo</small><b>' + k.completi + ' su ' + (k.completi + k.parziali + k.vuoti) + (k.completi + k.parziali + k.vuoti === 1 ? ' giorno' : ' giorni') + '</b><span>' + wkRest(k) + '</span></div></div>'
    + weeklyDeficitBanner(W, historical)
    + '<div class="wk-days">' + days + '</div>'
    + '<div class="wk-key"><span class="t-ok">nell\'obiettivo</span><span class="t-over">sopra</span><span class="t-under">sotto</span><span class="t-mark">obiettivo del giorno</span></div>'
    + '<p class="muted small ib-note">Ogni barra è quello che hai mangiato quel giorno; il trattino è l\'obiettivo. Per i giorni passati uso i tuoi dati, per quelli che vengono faccio una previsione con le tue abitudini. Se un giorno mangi di più, il piano non toglie calorie ai giorni dopo.</p>'
    + '<p class="muted small ib-note">' + (k.completi === 1 ? 'Una giornata completa' : k.completi + ' giornate complete') + (k.parziali ? ', ' + k.parziali + ' da completare' : '') + (k.vuoti ? ', ' + k.vuoti + ' senza calorie' : '') + (historical || !k.futuri ? '' : k.futuri === 1 ? ', un giorno ancora da venire' : ', ' + k.futuri + ' giorni ancora da venire') + '.' + (W.nReconstructed ? ' Nelle giornate complete hai consumato in media ' + kc(W.meanReconstructed) + '.' : '') + '</p>';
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
  if (hw && !hw.dataset.v2) { hw.dataset.v2 = '1'; hw.innerHTML = '<p><b>Il tuo peso</b> qui è quello di fondo: senza gli sbalzi di acqua e cibo, così una cena abbondante non lo sposta.</p><p><b>Il ritmo</b> è quanti chili a settimana stai perdendo o prendendo davvero, accanto a quelli previsti dal piano.</p><button type="button" class="linkbtn small" data-gorule="tendenza">Tutti i dettagli in Come funziona ›</button>'; }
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
  if (s.startDate && s.endDate) { var tot = Math.max(1, diffDays(s.startDate, s.endDate) + 1), day = diffDays(s.startDate, t) + 1; phase = day < 1 ? (/^a/.test(ph) ? 'L’' : 'Il ') + ph + ' parte il ' + fmtShort(s.startDate) : day > tot ? 'Hai superato la data obiettivo del ' + fmtShort(s.endDate) : 'Giorno ' + day + ' di ' + tot + (/^a/.test(ph) ? ' dell’' : ' del ') + ph; }
  else if (s.startDate) phase = cap(ph) + ' dal ' + fmtShort(s.startDate);
  $('#h-sub').textContent = cap(DOWL[(now.getDay() + 6) % 7]) + ' ' + now.getDate() + ' ' + MESI_L[now.getMonth()] + '.' + (phase ? ' ' + phase + '.' : '');
}
function phaseDayText() {
  var s = S(), t = todayStr(); if (!s.startDate || !s.endDate) return '';
  var tot = Math.max(1, diffDays(s.startDate, s.endDate) + 1), n = diffDays(s.startDate, t) + 1;
  return n >= 1 && n <= tot ? 'giorno ' + n + ' di ' + tot : '';
}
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
  var arrAt = function (x) { return GJM.arrival({ w0: f.w0, B0: sp.B0 + x, perKg: sp.perKg, I: p.I, rho: sp.rho, ad: sp.ad, step: sp.step }, gw, dir, GJM.K.ARR_MAX); }, n0 = arrAt(0), at100 = function (x) { var n = arrAt(x); return n == null || n0 == null ? null : n - n0; }, slow = at100(dir < 0 ? -100 : 100), fast = at100(dir < 0 ? 100 : -100);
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
    n.ref === 'filtro' ? 'Unisco le pesate con quello che mangi e con quanto ti muovi: così una giornata molto abbondante conta come cibo e acqua di passaggio, non come grasso.' + (n.line && n.line.v != null ? ' Guardando solo le ' + n.n + ' pesate dal ' + fmtShort(n.from) + ' al ' + fmtShort(n.to) + ' sarebbe <b>' + fmt(n.line.v, 1) + ' kg</b>.' : '') : n.method === 'retta' ? 'Uso <b>' + n.n + ' pesate</b> dal ' + fmtShort(n.from) + ' al ' + fmtShort(n.to) + ' e tiro una linea che non si fa spostare da una pesata strana.' : 'Con meno di 4 pesate negli ultimi 14 giorni uso la mediana delle pesate degli ultimi 7 giorni, o l\'ultima pesata.',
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
  var tab = P ? '<div class="tw"><table class="p2-parts"><thead><tr><th>Voce</th><th>kcal</th><th>Da dove viene</th></tr></thead><tbody>'
    + part('Riposo' + (E.rmr && E.rmr.measured ? ' (misurato)' : ''), P.rmr, 'peso ' + fmt(E.rmr.W, 1) + ' kg')
    + part('Attività di base, senza i passi', P.base, 'il 15% del riposo')
    + part('Passi', P.steps, A.orig.steps + (A.steps != null ? ' (' + fmt(A.steps, 0) + ' passi)' : ''))
    + part('Palestra', P.gym, A.gym && A.gym.orig)
    + part('Lavoro', P.job, A.orig.job)
    + part('Altre attività', P.other, A.orig.other)
    + '<tr class="p2-tot"><td>Somma</td><td>' + fmt(A.A, 0) + '</td><td>fra ' + fmt(A.lo, 0) + ' e ' + fmt(A.hi, 0) + '</td></tr>'
    + '<tr><td>× correzione dal tuo diario</td><td>' + fmt(k, 3) + '</td><td>' + (E.verifiedOn && E.verifiedOn.applied ? 'da pesate e calorie' : 'valore di partenza') + '</td></tr>'
    + '<tr><td>+ digestione</td><td>' + fmt(GJM.K.TEF * (C.assumeIntake || 0), 0) + '</td><td>' + (C.closed ? 'il 10% di quello che hai mangiato (' : 'il 10% di quello che mangerai (') + kc(C.assumeIntake) + ')</td></tr>'
    + '<tr class="p2-tot"><td>Consumi oggi</td><td>' + fmt(C.v, 0) + '</td><td>' + (C.lo != null ? 'fra ' + fmt(C.lo, 0) + ' e ' + fmt(C.hi, 0) : '') + '</td></tr>'
    + '</tbody></table></div>' : '<p class="muted small">' + (E.cfg.mode === 'manuale_fisso' ? 'Consumo manuale fisso: ' + kc(E.cfg.manual) + '. ' + (E.cfg.useProfile ? '' : 'Senza profilo completo non posso scomporlo.') : esc(E.base && E.base.why || 'Componenti non disponibili')) + '</p>';
  box.innerHTML = '<div class="en-big"><b>' + (C ? fmt(C.v, 0) : '—') + '</b><span>kcal</span></div><div class="en-pills"><span class="en-pill">' + lb('origine', E.states.origine) + '</span><span class="en-pill">Fiducia ' + confLabel(E).toLowerCase() + '</span></div>'
    + '<div class="ib-note" data-ibl="Da che cosa è fatto">' + (C && C.lo != null ? '<p>Può essere fra ' + fmt(C.lo, 0) + ' e ' + fmt(C.hi, 0) + ' kcal.</p>' : '') + tab + '</div>'
    + '<div class="energy-distinction ib-note"><h4>Tre numeri da non confondere</h4><p><b>Consumi oggi</b>: cambia ogni giorno con passi, palestra e lavoro.</p><p><b>Consumi in media</b> (' + (E.base && E.base.ok ? kc(E.base.R) : '—') + '): quello di una tua settimana normale.</p><p><b>Da mangiare</b> (' + (E.today.target ? kc(E.today.target.v) : '—') + '): le calorie del piano. Superarle non vuol dire superare quello che consumi.</p></div>'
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
    h += '<p>Ogni giorno confronto quello che mangi con come cambia il peso. Se scendi più o meno del previsto, correggo la stima di quanto consumi. Uso tutto il tuo storico, e i dati recenti contano di più.</p>';
    h += '<p class="muted small">Gli sbalzi di acqua e cibo non contano come grasso. Se per un po’ registri poco, tengo l’ultima stima e aspetto.</p>';
    if (w) h += '<p class="muted small"><b>Dati usati:</b> ' + alD('dal', w.from) + ', ' + w.nW + ' pesate' + (cp ? ', giornate complete ' + Math.round(cp.frac * 100) + '%' : '') + '.' + (R ? ' Adesso consumi in media ' + kc(R) + (sdR ? ', ' + fmt(sdR, 0) + ' in più o in meno' : '') + '. ' : ' ') + esc(fq.reasons && fq.reasons[0] || '') + '</p>';
    var rows = kh.list.filter(function (x) { return x.evidence; }).slice(-14).reverse();
    if (rows.length) h += '<div class="tw"><table class="p2-parts"><thead><tr><th>Pesata</th><th>Correzione</th><th>Perché</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><td>' + fmtShort(x.d) + '</td><td>' + (Math.abs(x.step) >= 1 ? sgn(x.step, 0) + ' kcal' : 'invariato') + '</td><td>' + esc(x.why || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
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
    'Dipende da quello che fai quel giorno.' + (P ? ' Riposo ' + fmt(P.rmr, 0) + ', attività di base ' + fmt(P.base, 0) + ', passi ' + fmt(P.steps, 0) + ', palestra ' + fmt(P.gym, 0) + ', lavoro ' + fmt(P.job, 0) + ', altro ' + fmt(P.other, 0) + ' kcal.' : ''),
    'Poi lo correggo con quello che ho imparato dal tuo diario (× ' + fmt(E.kAt ? E.kAt(date) : 1, 3) + ') e aggiungo la digestione: il 10% delle calorie ' + (x.kind === 'trascorso' && x.usable ? 'mangiate' : 'del piano') + '.',
    x.kind === 'trascorso' ? 'Uso i dati di quel giorno: se correggi passi o allenamenti, cambia.' : 'È una previsione: si aggiorna quando la giornata è finita.'
  ], 'Il bilancio del giorno è quello che hai mangiato meno questo numero, se la giornata è completa.'));
  return '<div class="explain-grid">' + b.join('') + '</div>' + dayThreeHTML(date, x);
}
/* sezioni 13 e 20: per ogni giorno tre numeri distinti, mai mescolati. La stima del mattino viene solo dalla fotografia
   salvata quel giorno: se manca non la ricostruisco. */
function dayThreeHTML(date, x) {
  var sn = state.prev.get(date), sd = sn && sn.day, T = dayTarget(date), t = todayStr(), r = [];
  var at = sn && sn.at ? new Date(sn.at) : null, hh = at && !isNaN(at) ? ' alle ' + String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0') : '';
  var morning = sd && sd.C != null ? fmt(sd.C, 0) + ' kcal' + (sd.lo != null && sd.hi != null ? ' (' + fmt(sd.lo, 0) + '–' + fmt(sd.hi, 0) + ')' : '') + '<small>salvata' + (hh || ' quel giorno') + '</small>'
    : sd ? '—<small>' + esc(sd.why || 'non stimabile') + '</small>'
    : sn ? '—<small>quel giorno non era stata salvata</small>'
    : date > t ? '—<small>giorno futuro</small>' : date === t ? '—<small>la salvo alla prima apertura di oggi</small>' : '—<small>quel giorno non era stata salvata</small>';
  r.push(['La stima del mattino', morning]);
  r.push(['A giornata finita', x && x.kind === 'trascorso' ? (x.C != null ? fmt(x.C, 0) + ' kcal<small>' + esc(x.Corig) + '</small>' : '—<small>non stimabile</small>') : '—<small>' + (date === t ? 'la giornata non è finita' : 'giorno futuro') + '</small>']);
  var tg = T.kcal != null ? fmt(T.kcal, 0) + ' kcal' : '—<small>nessun piano attivo quel giorno</small>';
  if (sd && sd.target != null && T.kcal != null && Math.abs(sd.target - T.kcal) >= 1) tg += '<small>quel mattino era ' + fmt(sd.target, 0) + ' kcal</small>';
  else if (T.v) tg += '<small>piano dal ' + fmtShort(T.v.from) + '</small>';
  r.push(['Da mangiare quel giorno', tg]);
  return '<div class="p2-three"><b>Lo stesso giorno, tre numeri</b><dl>' + r.map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('') + '</dl></div>';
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
