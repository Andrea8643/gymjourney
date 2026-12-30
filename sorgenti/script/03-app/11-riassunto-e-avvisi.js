/* ===== riassunto con semaforo, avvisi dalle regole del profilo, settimana A-B-C-D ===== */
/* esercizi principali: i 4 fatti più spesso nelle sedute del periodo */
var LVL_C = { bad: HEX.bad || '#FF7A85', warn: '#F6B25A', good: '#5FD49E', info: '#8EA8FF' };
function lastWorkoutDate() {
  var l = Array.from(state.workouts.values()).map(function (w) { return w.date; }).sort();
  return l.length ? l[l.length - 1] : null;
}
function splitWeek(ws) {
  var we = addDays(ws, 6);
  var list = Array.from(state.workouts.values()).filter(function (w) { return w.date >= ws && w.date <= we; })
    .sort(function (a, b) { return (a.date + (a.start || '')) < (b.date + (b.start || '')) ? -1 : 1; });
  return { list: list, ws: ws, we: we, n: list.length };
}
/* i tuoi tipi di seduta: quelli delle ultime 4 settimane (o di sempre, se sono vuote), nell'ordine in cui li hai iniziati */
function splitTypes() {
  var t = todayStr(), from = addDays(t, -27), all = Array.from(state.workouts.values());
  var rec = all.filter(function (w) { return w.date >= from && w.date <= t; }); if (!rec.length) rec = all;
  var cnt = {}, last = {};
  rec.forEach(function (w) { var g = wGroup(w); cnt[g] = (cnt[g] || 0) + 1; });
  all.forEach(function (w) { var g = wGroup(w); if (!last[g] || w.date > last[g]) last[g] = w.date; });
  var ix = function (g) { groupInfo(g); var i = gCache.map[g]; return i == null ? 1e9 : i; };
  return Object.keys(cnt).sort(function (a, b) { return ix(a) - ix(b); }).map(function (g) { return { g: g, n: cnt[g], last: last[g] }; });
}
/* sedute a settimana: la media delle ultime 4 settimane complete */
function autoTarget() {
  /* solo settimane complete dopo quella della prima seduta (la prima di solito è a metà); se non ce ne sono ancora: i tipi di seduta che usi */
  var ws = weekStart(todayStr()), first = Array.from(state.workouts.values()).map(function (w) { return w.date; }).sort()[0], tot = 0, nW = 0;
  if (!first) return 1;
  for (var k = 1; k <= 4; k++) { var w0 = addDays(ws, -7 * k); if (w0 <= weekStart(first)) break; tot += splitWeek(w0).n; nW++; }
  return nW ? Math.max(1, Math.round(tot / nW)) : Math.max(1, splitTypes().length);
}
function weeklyTarget() { return splitOrder().list.length || autoTarget(); }
/* tutti i titoli arrivati da Hevy, i più recenti prima */
function allTitles() {
  var n = {}, last = {};
  state.workouts.forEach(function (w) { var g = wGroup(w); n[g] = (n[g] || 0) + 1; if (!last[g] || w.date > last[g]) last[g] = w.date; });
  return Object.keys(n).sort(function (a, b) { return last[a] < last[b] ? 1 : last[a] > last[b] ? -1 : n[b] - n[a]; }).map(function (g) { return { g: g, n: n[g], last: last[g] }; });
}
/* senza un ordine scelto: le sedute dell'ultima settimana completa con il numero solito di sedute, nell'ordine in cui le hai fatte */
function autoOrder() {
  var ws = weekStart(todayStr()), target = autoTarget(), k, w;
  for (k = 1; k <= 8; k++) { w = splitWeek(addDays(ws, -7 * k)); if (w.n === target) return w.list.map(wGroup); }
  for (k = 1; k <= 8; k++) { w = splitWeek(addDays(ws, -7 * k)); if (w.n) return w.list.map(wGroup); }
  return splitTypes().map(function (x) { return x.g; });
}
function splitOrder() { var o = S().splitOrder; return o && o.length ? { list: o.slice(), custom: true } : { list: autoOrder(), custom: false }; }
/* abbina le sedute della settimana ai giorni della split, in ordine: la prossima è il primo giorno non fatto dopo l'ultimo fatto */
function splitPlan(ws) {
  var sw = splitWeek(ws), ord = splitOrder(), ptr = 0, extra = [], i, next = null;
  var slots = ord.list.map(function (g, n) { return { g: g, k: initials(g), i: n, w: null }; });
  sw.list.forEach(function (w) {
    var g = wGroup(w), hit = null, x;
    for (x = ptr; x < slots.length && !hit; x++) if (!slots[x].w && slots[x].g === g) hit = slots[x];
    for (x = 0; x < ptr && !hit; x++) if (!slots[x].w && slots[x].g === g) hit = slots[x];
    if (hit) { hit.w = w; ptr = hit.i + 1; } else extra.push(w);
  });
  for (i = ptr; i < slots.length && !next; i++) if (!slots[i].w) next = slots[i];
  for (i = 0; i < slots.length && !next; i++) if (!slots[i].w) next = slots[i];
  return { sw: sw, slots: slots, next: next, extra: extra, custom: ord.custom };
}
function wCountsText() {
  weightsSeries(); var c = state.wCount || { all: 0, ok: 0, bad: 0, conf: 0, other: 0 };
  if (!c.all) return 'Nel diario non ci sono ancora pesate.';
  return 'Pesate nel diario: ' + c.all + '. Incluse nei calcoli: ' + c.ok + (c.conf ? ' (di cui ' + c.conf + (c.conf === 1 ? ' confermata' : ' confermate') + ' da te dopo l\'avviso)' : '')
    + '. Escluse: ' + c.bad + (c.bad ? ' (' + state.wOutliers.map(function (x) { return fmtShort(x.d) + ' ' + fmt(x.w, 1) + ' kg'; }).join(', ') + '): le trovi in Oggi, «Pesata da controllare».' : '.')
    + (c.other ? ' Non comparabili per l\'ora o la condizione (sera, dopo mangiato, altro): ' + c.other + ', restano nel diario e nei grafici ma non nella tendenza.' : '');
}
/* pesate messe da parte: un avviso per ciascuna (le 3 più recenti), con il confronto e i due pulsanti */
function wCheckText(x) {
  var diff = x.w - x.med;
  return 'Il ' + fmtDay(x.d) + ' hai scritto ' + fmt(x.w, 1) + ' kg, ma '
    + (x.start ? 'il peso di partenza del profilo è ' + fmt(x.med, 1) + ' kg e nei giorni vicini ci sono meno di 3 pesate per un confronto'
      : 'le ' + (x.n || '') + ' pesate dei 7 giorni prima e dopo sono intorno a ' + fmt(x.med, 1) + ' kg')
    + ' (' + (diff > 0 ? '+' : '−') + fmt(Math.abs(diff), 1) + ' kg, oltre la soglia di ' + fmt(x.thr != null ? x.thr : GJM.outlierKg(x.med), 1) + ' kg). Per ora non la uso nei calcoli. Se il peso è giusto premi «È giusta» e rientra nei conti; se è un errore di battitura correggilo.';
}
function wCheckAlerts() {
  weightsSeries();
  var o = (state.wOutliers || []).slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; }), out = [];
  o.slice(0, 3).forEach(function (x) { out.push({ lvl: 'warn', t: 'Pesata da controllare', x: wCheckText(x), short: 'pesata del ' + fmtShort(x.d) + ' da controllare', wchk: x }); });
  if (o.length > 3) out.push({ lvl: 'warn', t: 'Altre pesate da controllare', x: 'Ci sono altre ' + (o.length - 3) + (o.length - 3 === 1 ? ' pesata messa' : ' pesate messe') + ' da parte: ' + o.slice(3).map(function (x) { return fmtShort(x.d) + ' ' + fmt(x.w, 1) + ' kg'; }).join(', ') + '. Controllale una alla volta: dopo le prime tre compaiono qui.', short: 'altre pesate da controllare' });
  return out;
}
/* Presentation only: keep the existing outlier and confirmation rules. */
function weightCheckNoticeHTML(a) {
  var x = a.wchk, delta = x.w - x.med;
  var icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="4"/><path d="M8 11a4 4 0 0 1 8 0M12 11l2-3M9 17h6"/></svg>';
  return '<section class="alert wcheck-notice" aria-label="Pesata da controllare del ' + esc(fmtDay(x.d)) + '">'
    + '<header class="wcheck-heading"><span class="wcheck-icon">' + icon + '</span><div><h3>Pesata da controllare</h3><p>' + esc(fmtDay(x.d)) + '</p></div><span class="wcheck-badge">Da verificare</span></header>'
    + '<div class="wcheck-content"><div class="wcheck-readings">'
    + '<div class="wcheck-reading wcheck-entered"><span>Peso inserito</span><strong>' + fmt(x.w, 1) + '<small>kg</small></strong></div>'
    + '<div class="wcheck-reading"><span>' + (x.start ? 'Peso iniziale' : 'Riferimento vicino') + '</span><strong>' + fmt(x.med, 1) + '<small>kg</small></strong></div>'
    + '<div class="wcheck-reading wcheck-delta"><span>Differenza</span><strong>' + (delta > 0 ? '+' : delta < 0 ? '−' : '') + fmt(Math.abs(delta), 1) + '<small>kg</small></strong></div></div>'
    + '<div class="wcheck-decision"><p>Per ora questa pesata è <b>esclusa dai calcoli</b>. Confermala se è corretta, oppure modifica il valore.</p>'
    + '<div class="wcheck-actions"><button type="button" class="btn fit wcheck-confirm" data-wok="' + esc(x.d) + '" data-w="' + x.w + '"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 10 4 4 8-8"/></svg>È giusta</button>'
    + '<button type="button" class="btn fit wcheck-correct" data-wfix="' + esc(x.d) + '"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 4 4 4M3 17l4-1L17 6a2.8 2.8 0 0 0-4-4L3 12Z"/></svg>Correggi</button></div></div></div>'
    + '<details class="wcheck-method"><summary>Perché questo avviso?<span class="disclosure-cue" aria-hidden="true"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 8 4 4 4-4"/></svg></span></summary><div><p>' + esc(a.x) + '</p></div></details></section>';
}

function alertHTML(a) {
  if (a.wchk) return weightCheckNoticeHTML(a);
  return '<div class="alert" style="--c:' + LVL_C[a.lvl] + '"><i></i><div><div class="at">' + esc(a.t) + '</div><div class="ax">' + esc(a.x) + '</div>'
    + (a.wchk ? '<div class="row al-act"><button type="button" class="btn ghost fit small" data-wok="' + esc(a.wchk.d) + '" data-w="' + a.wchk.w + '">È giusta</button><button type="button" class="btn ghost fit small" data-wfix="' + esc(a.wchk.d) + '">Correggi</button></div>' : '')
    + '</div></div>';
}
/* le pesate da controllare compaiono anche in cima a Oggi, prima degli anelli, non solo nel Diario */
function renderWCheckToday(al) {
  var oggi = $('#tab-oggi'); if (!oggi) return;
  var box = $('#wchk-today');
  if (!box) { box = document.createElement('div'); box.id = 'wchk-today'; box.className = 'stack'; oggi.insertBefore(box, oggi.firstChild); }
  var w = al.filter(function (a) { return a.wchk || a.t === 'Altre pesate da controllare'; });
  var html = w.map(alertHTML).join('');
  if (box._noticeHTML !== html) { box.innerHTML = html; box._noticeHTML = html; }
  box.hidden = !w.length; oggi.classList.toggle('has-weight-check', !!w.length);
  box.setAttribute('aria-label', 'Pesate da verificare');
}
/* ---------- centro avvisi (Profilo › Avvisi) ----------
   Una sola lista per tutta l'app. «Da fare»: pesate da confermare, giornate da confermare, proposte del piano: restano
   contate finché non le sistemi. «Da controllare»: avvisi di attenzione, contati finché non apri gli avvisi.
   «Da sapere»: informazioni, mai contate. Il numero compare sull'icona Profilo (da qualsiasi schermata) e sulla scheda
   Avvisi; quando arriva qualcosa di nuovo da fare o da controllare compare anche un avviso in alto, una volta sola. */
var NOTICE_SEEN = 'gj-avvisi-visti', NOTICE_TOLD = 'gj-avvisi-notificati';
/* memoria per dispositivo: chiave → ultimo giorno in cui l'avviso c'era. Le cose da fare si dimenticano appena spariscono
   (se tornano, vanno segnalate di nuovo); gli avvisi del calcolo restano ricordati 14 giorni, così un avviso che va e viene
   non riaccende il numero ogni mattina. */
function noticeStore(k, v) { try { if (v === undefined) { var x = JSON.parse(localStorage.getItem(k) || '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return {}; } }
function noticePrune(map, keys, today) {
  var out = {};
  Object.keys(map).forEach(function (k) { if (keys.indexOf(k) >= 0) out[k] = today; else if (k.indexOf('avviso:') === 0 && typeof map[k] === 'string' && diffDays(map[k], today) <= 14) out[k] = map[k]; });
  return out;
}
function noticeItems() {
  var E = state.E, items = [];
  (state.alerts || []).forEach(function (a) {
    if (a.wchk) items.push({ key: 'peso:' + a.wchk.d + ':' + a.wchk.w, kind: 'fare', a: a, weigh: true });
    else if (a.t === 'Altre pesate da controllare') items.push({ key: 'peso:altre', kind: 'fare', a: a, weigh: true });
    else if (a.t === 'Giornate da confermare') items.push({ key: 'conferma', kind: 'fare', a: a, confirm: true });
    else items.push({ key: 'avviso:' + (a.id || a.t), kind: a.lvl === 'warn' || a.lvl === 'bad' ? 'controllare' : 'sapere', a: a });
  });
  if (pianoManca()) items.unshift({ key: 'piano', kind: 'fare', piano: true, a: { t: 'Imposta un piano', x: '', short: 'non hai un piano attivo' } });
  var lv = lavoroAvviso(); if (lv) items.push({ key: 'avviso:' + lv.id, kind: 'controllare', a: lv });
  var r = E && E.revision;
  if (r && r.kind === 'proposta' && r.candidate && !proposalDismissed(E)) items.push({ key: 'proposta:' + r.candidate.previous + ':' + ((r.candidate.resolved || {}).kcal || ''), kind: 'fare', proposal: r });
  return items;
}
/* calorie uguali e solo i grammi dei macro da ritoccare: succede quando il peso cambia e i macro li calcola l'app */
function soloMacro(r) { return !r.goalReached && r.dk != null && Math.abs(r.dk) < 1; }
/* ogni avviso ha l'icona e il colore del suo argomento, una frase o due e i suoi pulsanti; il resto si apre */
function avvisoHTML(x) {
  var a = x.a || {}, ic, titolo = a.t, testo = '', dentro = '', az = '';
  if (x.piano) { ic = ['obiettivo', '#E80E48']; titolo = 'Ehi, imposta un piano'; testo = 'Senza, l’app non sa quante calorie darti e non può dirti quando arrivi.'; az = '<button type="button" class="btn" data-profile-edit="0">Imposta il piano</button>'; }
  else if (x.proposal) {
    var r = x.proposal, z = r.candidate.resolved || {}, o = state.E && state.E.plan && state.E.plan.active || {}, solo = soloMacro(r); ic = r.goalReached ? ['coppa', '#D69A00'] : solo ? ['macro', '#1FA55A'] : ['calorie', '#E80E48'];
    titolo = r.goalReached ? 'Obiettivo raggiunto: passo al mantenimento?' : solo ? 'Aggiorno i macro al tuo peso?' : 'Aggiorno le calorie?';
    testo = solo ? 'Le calorie restano ' + fmt(z.kcal, 0) + ': cambiano solo i grammi, ' + alD('dal', r.date) + '.' : 'Vale ' + alD('dal', r.date) + '.' + (r.why ? ' ' + esc(cap(r.why)) + '.' : '');
    var riga = function (n, c, p, d, u) { return d == null ? '' : '<li style="--c:' + c + '"><i aria-hidden="true"></i><span>' + n + '</span><b>' + (p != null && Math.round(p) !== Math.round(d) ? '<s>' + fmt(p, 0) + '</s><u aria-hidden="true">→</u>' : '') + fmt(d, 0) + '<small> ' + u + '</small></b></li>'; };
    dentro = '<ul class="av-c">' + (solo ? '' : riga('Calorie', HEX.kcal, o.kcal, z.kcal, 'kcal')) + riga('Proteine', HEX.prot, o.p, z.p, 'g') + riga('Carboidrati', HEX.carb, o.c, z.c, 'g') + riga('Grassi', HEX.fat, o.f, z.f, 'g') + '</ul>';
    az = '<button type="button" class="btn" data-rev-apply>Sì, aggiorna</button><button type="button" class="btn ghost" data-rev-skip>Lascia così</button>';
  }
  else if (a.wchk) { var w = a.wchk, d = w.w - w.med; ic = ['peso', '#2F86F5']; titolo = 'Questo peso è giusto?'; testo = 'Il ' + fmtDay(w.d) + ' hai scritto <b>' + fmt(w.w, 1) + ' kg</b>: ' + fmt(Math.abs(d), 1) + ' kg in ' + (d > 0 ? 'più' : 'meno') + (w.start ? ' del peso di partenza.' : ' dei giorni vicini.') + ' Finché non lo dici, non lo conto.'; az = '<button type="button" class="btn" data-wok="' + esc(w.d) + '" data-w="' + w.w + '">È giusto</button><button type="button" class="btn ghost" data-wfix="' + esc(w.d) + '">Correggi</button>'; }
  else if (x.confirm) { ic = ['diario', '#D69A00']; titolo = 'Queste giornate sono complete?'; testo = esc(a.x); az = '<button type="button" class="btn" data-goto-confirm>Guardale</button>'; }
  else {
    ic = a.lavoro ? ['lavoro', '#F08A12'] : x.weigh ? ['peso', '#2F86F5'] : x.kind === 'controllare' ? ['avviso', '#F08A12'] : ['info', '#6664E8'];
    var f = String(a.x || '').match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*\s*/g) || [String(a.x || '')]; testo = esc(f.slice(0, 2).join('').trim()); if (f.length > 2) dentro = moreHTML('Leggi il resto', '<p>' + esc(f.slice(2).join('').trim()) + '</p>');
    if (a.lavoro) az = '<button type="button" class="btn ghost" data-profile-open="lavoro">Apri il lavoro</button>';
  }
  return '<article class="panel pr-c av' + (x.kind === 'fare' ? ' is-fare' : '') + '">' + prIc(ic[0], ic[1]) + '<div><h3>' + esc(titolo) + '</h3>' + (testo ? '<p>' + testo + '</p>' : '') + dentro + (az ? '<div class="av-az">' + az + '</div>' : '') + '</div></article>';
}
function noticeToast(n, line) {
  var t = document.getElementById('gj-toast');
  if (!t) {
    t = document.createElement('div'); t.id = 'gj-toast'; t.className = 'gj-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.hidden = true;
    t.innerHTML = '<span class="gj-toast-dot" aria-hidden="true"></span><div class="gj-toast-copy"><b></b><span></span></div><button type="button" class="btn fit small" data-open-notices>Apri</button><button type="button" class="gj-toast-x" data-toast-close aria-label="Chiudi l\'avviso">✕</button>';
    /* sta nella pagina, sotto l'intestazione: non copre niente e resta finché non lo apri, lo chiudi o cambi sezione */
    var sb = $('#sync-banner'); sb.parentNode.insertBefore(t, sb.nextSibling);
  }
  t.querySelector('b').textContent = n === 1 ? 'C’è 1 avviso' : 'Ci sono ' + n + ' avvisi';
  t.querySelector('.gj-toast-copy span').textContent = line ? cap(line) + (n > 1 ? ' e altro' : '') : n > 1 ? 'Li trovi nel Profilo' : 'Lo trovi nel Profilo';
  /* se stai già leggendo più in basso aspetta che torni in cima: così il testo non si sposta sotto le dita */
  var mostra = function () { if (window.scrollY > 24) return; window.removeEventListener('scroll', mostra); clearTimeout(t._h); t.hidden = false; t.classList.remove('out'); void t.offsetWidth; t.classList.add('in'); };
  if (window.scrollY > 24) window.addEventListener('scroll', mostra, { passive: true }); else mostra();
}
function noticeToastHide() { var t = document.getElementById('gj-toast'); if (!t || t.hidden) return; t.classList.remove('in'); t.classList.add('out'); clearTimeout(t._h); t._h = setTimeout(function () { t.hidden = true; }, RM ? 0 : 200); }
function openNotices() {
  noticeToastHide(); show('dati');
  setTimeout(function () { try { buildProfile(); profileSetView('notices'); var p = $('#profile-notices-panel'); if (p) p.scrollIntoView({ block: 'start', behavior: 'auto' }); window.scrollTo(0, 0); } catch (e) {} }, 60);
}
function renderNotices(markSeen) {
  if (!state.E && !(state.alerts || []).length && !pianoManca()) return;
  var it = noticeItems(), keys = it.map(function (x) { return x.key; }), today = todayStr();
  var seen = noticePrune(noticeStore(NOTICE_SEEN), keys, today), told = noticePrune(noticeStore(NOTICE_TOLD), keys, today);
  var panel = $('#profile-notices-panel'), viewing = !!(panel && !panel.hidden && onScreen(panel));
  if (markSeen || viewing) it.forEach(function (x) { if (x.kind !== 'fare') seen[x.key] = today; });
  noticeStore(NOTICE_SEEN, seen);
  var nWeigh = (state.wOutliers || []).length;
  var todo = it.filter(function (x) { return x.kind === 'fare'; }), check = it.filter(function (x) { return x.kind === 'controllare'; }), know = it.filter(function (x) { return x.kind === 'sapere'; });
  var count = nWeigh + todo.filter(function (x) { return !x.weigh; }).length + check.filter(function (x) { return !seen[x.key]; }).length;
  /* pallino sull'icona Profilo (barra in basso o laterale) */
  $$('.tabs .tab[data-tab="dati"]').forEach(function (b) {
    var bd = b.querySelector('.nav-badge'); if (!bd) { bd = document.createElement('span'); bd.className = 'nav-badge'; bd.setAttribute('aria-hidden', 'true'); b.appendChild(document.createTextNode(' ')); b.appendChild(bd); }
    bd.textContent = count > 9 ? '9+' : String(count); bd.hidden = !count;
    b.setAttribute('aria-label', count ? 'Profilo ' + (count > 9 ? '9+' : count) + (count === 1 ? ' avviso da controllare' : ' avvisi da controllare') : 'Profilo');
  });
  var cnt = $('#profile-tab-notices .notice-count'); if (cnt) { cnt.textContent = count > 9 ? '9+' : String(count); cnt.hidden = !count; }
  var tabN = $('#profile-tab-notices'); if (tabN) tabN.setAttribute('aria-label', count ? 'Avvisi ' + (count > 9 ? '9+' : count) + ' da controllare' : 'Avvisi');
  /* elenco in Profilo › Avvisi */
  var body = $('#notices-body');
  if (body) {
    var sect = function (titolo, list) { return list.length ? '<section class="av-g"><h2>' + titolo + '</h2>' + list.map(avvisoHTML).join('') + '</section>' : ''; };
    var html = it.length ? sect(todo.length === 1 ? 'Una cosa da fare' : todo.length + ' cose da fare', todo) + sect('Da guardare', check) + sect('Da sapere', know)
      : '<section class="panel pr-c pr-manca av-ok">' + prIc('spunta', '#1FA55A') + '<h2>Tutto a posto</h2><p>Quando c’è qualcosa da fare lo trovi qui, con il numero sull’icona Profilo.</p></section>';
    if (body._html !== html) { body.innerHTML = html; body._html = html; }
  }
  /* avviso a comparsa, una volta per ogni cosa nuova da fare o da controllare (non mentre stai già guardando gli avvisi) */
  var fresh = todo.concat(check).filter(function (x) { return !x.piano && !told[x.key] && !seen[x.key]; });
  if (fresh.length) {
    fresh.forEach(function (x) { told[x.key] = today; });
    if (!viewing && !document.getElementById('gj-welcome') && count) noticeToast(count, fresh[0].proposal ? (soloMacro(fresh[0].proposal) ? 'macro da aggiornare al tuo peso' : 'nuove calorie da vedere') : fresh[0].a.short || fresh[0].a.t);
  }
  noticeStore(NOTICE_TOLD, told);
}
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-open-notices]')) { e.preventDefault(); openNotices(); return; }
  if (e.target.closest('[data-toast-close]')) { noticeToastHide(); }
});
function renderAlerts() {
  var al = state.alerts = wCheckAlerts().concat(computeAlerts());
  renderWCheckToday(al); pianoPopupPresto();
  try { renderNotices(false); } catch (e) { console.error(e); }
  $('#al-count').textContent = al.length ? al.length + (al.length === 1 ? ' avviso' : ' avvisi') : 'Nessun avviso';
  $('#alerts').innerHTML = al.length ? al.map(function (a) {
    return alertHTML(a);
  }).join('') + '<button type="button" class="linkbtn small notice-link" data-open-notices>Tutti gli avvisi in Profilo › Avvisi</button>' : '<div class="alert" style="--c:' + LVL_C.info + '"><i></i><div><div class="at">Nessuna anomalia dei dati rilevata</div><div class="ax">Questo controllo non valuta salute, composizione corporea o precisione del consumo stimato.</div></div></div>';
}
function renderSplitBox(id) {
  var box = $('#' + id); if (!box) return;
  var t = todayStr(), ws = weekStart(t), P = splitPlan(ws), sw = P.sw, prev = splitWeek(addDays(ws, -7)), lw = lastWorkoutDate();
  if (!lw) { box.innerHTML = '<div class="splitnote">Nessuna seduta ancora. Esporta gli allenamenti da Hevy e caricali in Profilo: i tipi di seduta e i loro colori arrivano dai titoli che usi in Hevy.</div>'; return; }
  var last = {}; allTitles().forEach(function (x) { last[x.g] = x.last; });
  var N = P.slots.length, daysLeft = diffDays(t, sw.we) + 1, done = P.slots.filter(function (s) { return s.w; }).length;
  var html = '<div class="split-intro"><b>La tua split</b><span>' + (P.custom ? 'L\'ordine dei giorni l\'hai scelto tu.' : 'Ordine preso dalla tua ultima settimana completa su Hevy.') + ' Ogni tipo ha il suo colore, uguale nel calendario.</span><button type="button" class="linkbtn small" data-split-edit>Cambia l\'ordine</button></div><div class="split">' + P.slots.map(function (x) {
    var dw = x.w, isNext = P.next === x, c = groupInfo(x.g).c, cls = dw ? ' done' : isNext ? ' next' : ' todo', pd = dw ? parseD(dw.date) : null;
    return '<div class="sp' + cls + '" style="--c:' + c + '"><div class="sp-top"><span class="sp-index">' + pad(x.i + 1) + ' / ' + pad(N) + '</span><span class="sp-state">' + (dw ? 'Fatta' : isNext ? 'Prossima' : 'Da fare') + '</span></div><div class="k">' + esc(x.k) + (dw ? ' <span class="ok">✓</span>' : '') + '</div><div class="g">' + esc(x.g) + '</div><div class="d">'
      + (dw ? DOW[(pd.getDay() + 6) % 7] + ' ' + pd.getDate() : last[x.g] ? 'Ultima: ' + fmtShort(last[x.g]) : 'Mai fatta') + '</div></div>';
  }).join('') + '</div>';
  var lines = [];
  lines.push('<b>' + done + ' su ' + N + '</b> sedute della split fatte questa settimana (' + fmtShort(sw.ws) + '–' + fmtShort(sw.we) + '). ' + (done >= N ? 'Settimana completata.' : (daysLeft === 1 ? 'Resta oggi' : 'Restano ' + daysLeft + ' giorni') + ' fino a domenica.'));
  if (P.extra.length) lines.push('In più: ' + P.extra.map(function (w) { return esc(wGroup(w)); }).join(', ') + '.');
  lines.push('Settimana scorsa: ' + prev.n + (prev.n === 1 ? ' seduta.' : ' sedute.'));
  if (lw < sw.ws) lines.push('L\'ultima seduta importata è del ' + fmtDay(lw) + ': se nel frattempo ti sei allenato, esporta di nuovo da Hevy e carica il file.');
  if (id === 'split-all') {
    /* C · in Palestra: una riga con i giorni della split, un'etichetta con quante sedute mancano, una nota corta */
    var total = sw.n, target = Math.max(N, total);
    var completed = P.slots.filter(function (slot) { return slot.w; }).concat(P.extra.map(function (w) {
      var g = wGroup(w);
      return { g: g, k: initials(g), w: w };
    }));
    completed.sort(function (a, b) { return sw.list.indexOf(a.w) - sw.list.indexOf(b.w); });
    var row = completed.concat(P.slots.filter(function (slot) { return !slot.w; })).map(function (x) { var dw = x.w, isNext = P.next === x, c = groupInfo(x.g).c, pd = dw ? parseD(dw.date) : null; return '<div class="spc' + (dw ? ' done' : isNext ? ' next' : '') + '" style="--c:' + c + '"><b>' + esc(x.k) + (dw ? '<i aria-hidden="true">✓</i>' : '') + '</b><span>' + (dw ? DOW[(pd.getDay() + 6) % 7] + ' ' + pd.getDate() : isNext ? 'prossima' : 'da fare') + '</span></div>'; }).join('');
    var note = ['Settimana scorsa: ' + prev.n + (prev.n === 1 ? ' seduta.' : ' sedute.'), lw < sw.ws ? 'Ultima seduta importata: ' + fmtDay(lw) + '.' : ''].filter(Boolean).join(' ');
    box.innerHTML = '<div class="spc-head"><span class="spc-chip' + (total >= target && done === N ? ' full' : '') + '">' + total + ' di ' + target + ' sedute' + (total >= target && done === N ? ' ✓' : '') + '</span><button type="button" class="linkbtn small" data-split-edit>Cambia l’ordine</button></div><span class="spc-barra" aria-hidden="true"><i style="--w:' + Math.min(1, total / Math.max(1, target)).toFixed(3) + '"></i></span><div class="spc-row" style="--n:' + Math.min(N + P.extra.length, 4) + '">' + row + '</div><p class="spc-note">' + note + '</p>';
    if (P.next) box.innerHTML += carichiSedutaHTML(P.next.g);
    return;
  }
  box.innerHTML = html + '<div class="splitnote">' + lines.join(' ') + '</div>';
}
/* finestra per scegliere l'ordine dei giorni della split: si scelgono solo titoli già arrivati da Hevy */
var splitRows = [];
function splitEditBox() {
  var box = document.getElementById('split-edit'); if (box) return box;
  box = document.createElement('div'); box.id = 'split-edit'; box.className = 'df-bg'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'L’ordine della tua split'); document.body.appendChild(box);
  box.addEventListener('change', function (e) { var s = e.target.closest('select[data-i]'); if (s) { splitRows[+s.dataset.i] = s.value; drawSplitEdit(); } });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (e.target === box || (b && b.hasAttribute('data-x'))) { box.hidden = true; return; } if (!b) return;
    var i = +(b.dataset.up || b.dataset.down || b.dataset.del || 0), tmp;
    if (b.dataset.up) { tmp = splitRows[i - 1]; splitRows[i - 1] = splitRows[i]; splitRows[i] = tmp; }
    else if (b.dataset.down) { tmp = splitRows[i + 1]; splitRows[i + 1] = splitRows[i]; splitRows[i] = tmp; }
    else if (b.dataset.del) splitRows.splice(i, 1);
    else if (b.hasAttribute('data-add')) splitRows.push((allTitles()[0] || {}).g);
    else if (b.hasAttribute('data-save') || b.hasAttribute('data-auto')) {
      var next = Object.assign({}, state.mainRaw || {}, { splitOrder: b.hasAttribute('data-save') ? splitRows.filter(Boolean) : [] });
      state.mainRaw = next; state.settings = Object.assign({}, DEF, next); saveDoc('settings/main', next); box.hidden = true; renderAll(); return;
    } else return;
    drawSplitEdit();
  });
  return box;
}
function drawSplitEdit() {
  var box = splitEditBox(), titles = allTitles(), n = splitRows.length;
  box.innerHTML = '<div class="panel stack df-card"><div class="panel-head" style="margin:0"><h2>L\'ordine della tua split</h2><button type="button" class="btn ghost icon fit" data-x aria-label="Chiudi">✕</button></div>'
    + '<p class="muted small" style="margin:0">Scegli quale seduta fai il primo giorno, il secondo e così via. Puoi ripetere lo stesso tipo. I tipi sono i titoli delle tue sedute in Hevy.</p>'
    + '<div class="se-list">' + splitRows.map(function (g, i) {
      return '<div class="se-row" style="--c:' + groupInfo(g).c + '"><span class="se-n">' + (i + 1) + '</span><select data-i="' + i + '" aria-label="Giorno ' + (i + 1) + '">'
        + titles.map(function (x) { return '<option' + (x.g === g ? ' selected' : '') + '>' + esc(x.g) + '</option>'; }).join('') + '</select>'
        + '<button type="button" class="btn ghost icon fit" data-up="' + i + '" aria-label="Sposta su"' + (i ? '' : ' disabled') + '>↑</button>'
        + '<button type="button" class="btn ghost icon fit" data-down="' + i + '" aria-label="Sposta giù"' + (i < n - 1 ? '' : ' disabled') + '>↓</button>'
        + '<button type="button" class="btn ghost icon fit" data-del="' + i + '" aria-label="Togli"' + (n > 1 ? '' : ' disabled') + '>✕</button></div>';
    }).join('') + '</div>'
    + '<button type="button" class="btn ghost fit" data-add>+ Aggiungi un giorno</button>'
    + '<div class="row"><button type="button" class="btn fit" data-save>Salva</button><button type="button" class="btn ghost fit" data-auto>Usa l\'ordine automatico</button></div></div>';
  tingi(box); box.hidden = false;
}
document.addEventListener('click', function (e) {
  if (!e.target.closest('[data-split-edit]')) return;
  if (!allTitles().length) return;
  splitRows = splitOrder().list; drawSplitEdit();
});
/* Spiegazioni contestuali: gli stessi valori e periodi dei calcoli visualizzati. */
function explainBlock(id, tone, title, value, lead, steps, note) {
  return '<article class="explain-card tone-'+tone+'"'+(id?' id="explain-'+id+'" tabindex="-1"':'')+'><div class="explain-heading"><h3>'+title+'</h3>'+(value?'<span class="explain-value">'+value+'</span>':'')+'</div><p class="explain-lead">'+lead+'</p>'+(steps&&steps.length?'<ol class="explain-steps">'+steps.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ol>':'')+(note?'<div class="explain-note"><b>Da ricordare</b><p>'+note+'</p></div>':'')+'</article>';
}
var helpSeq=0;
/* la pastiglia «Apri / Chiudi» su ogni riquadro apribile, anche su quelli disegnati dopo (amici, finestre) */
function apriChiudi(){
  $$('details:not(.cz) > summary').forEach(function(s){if(s.querySelector('.disclosure-cue'))return;var c=document.createElement('span');c.className='disclosure-cue';c.setAttribute('aria-hidden','true');c.innerHTML='<span class="cue-open">Apri</span><span class="cue-close">Chiudi</span><svg class="disclosure-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';s.appendChild(c);});
}
function decorateHelpControls(){
  apriChiudi();
  $$('.rq[data-rule]').forEach(function(b){if(!b.closest('#tab-regole')){if(b.textContent!=='i'){b.textContent='i';}b.classList.add('ib');b.setAttribute('aria-label','Spiegazione');b.setAttribute('title','Spiegazione');if(!b.hasAttribute('aria-expanded'))b.setAttribute('aria-expanded','false');return;}b.innerHTML='Spiega<svg class="disclosure-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';b.setAttribute('aria-label','Spiega questo dato qui');if(!b.hasAttribute('aria-expanded'))b.setAttribute('aria-expanded','false');});
  $$('.context-help[data-context-rule]').forEach(function(p){p.querySelector('.context-help-body').innerHTML=inlineExplanationHTML(p.dataset.contextRule);});
}
function openLocalExplanation(b){
  if(b.dataset.rule==='semaforo'){var d=$('#sum-more');var opening=!motionTarget(d,d.open);setDisclosure(d,opening);b.setAttribute('aria-expanded',String(opening));return;}
  var linked=b.getAttribute('aria-controls'), old=linked?document.getElementById(linked):null;
  if(old){var opening=!motionTarget(old,!old.hidden);animatePanel(old,opening,false);b.setAttribute('aria-expanded',String(opening));return;}
  var pane=document.createElement('div');pane.className='context-help';pane.id='context-help-'+(++helpSeq);pane.dataset.contextRule=b.dataset.rule;
  pane.innerHTML='<div class="context-help-top"><span>LA SPIEGAZIONE, QUI</span><button type="button" class="context-close" aria-label="Chiudi spiegazione">Chiudi ×</button></div><div class="context-help-body">'+inlineExplanationHTML(b.dataset.rule)+'</div>';
  var host=b.closest('.panel,.hero-main,.tile')||b.parentElement;
  host.insertBefore(pane,host.children[1]||null);b.setAttribute('aria-controls',pane.id);b.setAttribute('aria-expanded','true');
  pane.hidden=true;animatePanel(pane,true,false);
  pane.querySelector('.context-close').addEventListener('click',function(){animatePanel(pane,false,false);b.setAttribute('aria-expanded','false');b.focus({preventScroll:true});});
}

/* ---------- deficit totale: giorno per giorno con il fabbisogno della propria settimana ---------- */
/* ===== regole: come si calcola ogni numero, con i dati attuali ===== */
/* ---------- ricerca delle regole: accenti, singolare e plurale, sinonimi, più parole ---------- */
var RULE_SYN = [
  ['fabbisogno', 'fabbisogni', 'tdee', 'mantenimento', 'metabolismo', 'consumo', 'consumi', 'consumate', 'bruciate', 'bruciare', 'dispendio', 'bmr'],
  ['sgarro', 'sgarri', 'sgarrare', 'cheat', 'abbuffata', 'sforamento', 'sforare'],
  ['allenamento', 'allenamenti', 'allenarsi', 'allenare', 'seduta', 'sedute', 'palestra', 'workout', 'split', 'esercizio', 'esercizi', 'hevy', 'scheda'],
  ['peso', 'pesi', 'pesata', 'pesate', 'bilancia', 'chili', 'pesare', 'dimagrire', 'dimagrimento'],
  ['calorie', 'caloria', 'kcal', 'mangiato', 'mangiate', 'mangiare', 'introito', 'cibo', 'dieta'],
  ['deficit', 'surplus', 'bilancio'],
  ['passi', 'passo', 'camminare', 'camminata', 'steps'],
  ['sonno', 'dormire', 'dormito', 'notte', 'notti'],
  ['macro', 'macronutrienti', 'proteine', 'carboidrati', 'grassi'],
  ['previsione', 'previsioni', 'arrivo', 'arrivare', 'arriverei', 'scadenza', 'quando', 'traguardo'],
  ['ritmo', 'velocita', 'veloce', 'lento', 'andamento', 'tendenza', 'calo', 'scendere'],
  ['media', 'medie', 'medio', 'medi'],
  ['muscolo', 'muscoli', 'muscolare', 'corpo', 'serie', 'volume', 'spinta', 'tirata'],
  ['forza', 'massimale', 'carico', 'carichi', 'progressione', 'progressi', 'epley'],
  ['acqua', 'glicogeno', 'creatina', 'ritenzione', 'gonfiore', 'gonfio', 'liquidi', 'sale', 'sodio'],
  ['avviso', 'avvisi', 'allarme', 'allarmi', 'semaforo', 'critico', 'problema'],
  ['settimana', 'settimane', 'settimanale', 'lunedi', 'domenica'],
  ['documento', 'documenti', 'master', 'log', 'drive', 'google', 'fonte', 'fonti', 'aggiornare', 'aggiornamento'],
  ['margine', 'errore', 'incertezza', 'precisione', 'preciso', 'affidabile', 'affidabilita', 'controllo'],
  ['prospetto', 'proiezione', 'futuro', 'mesi', 'mese', 'bmi', 'sottopeso'],
  ['riepilogo', 'resoconto', 'tabella', 'consuntivo'],
  ['costanza', 'calendario', 'frequenza']
];
var RULE_STOP = { il: 1, lo: 1, la: 1, i: 1, gli: 1, le: 1, un: 1, una: 1, uno: 1, di: 1, del: 1, della: 1, dei: 1, delle: 1, da: 1, dal: 1, in: 1, con: 1, su: 1, per: 1, tra: 1, fra: 1, a: 1, al: 1, alla: 1, e: 1, o: 1, che: 1, come: 1, si: 1, mi: 1, mio: 1, mia: 1, cosa: 1, quanto: 1, quanti: 1, perche: 1, viene: 1, calcola: 1, calcolato: 1, calcolo: 1, calcolare: 1, regola: 1, regole: 1 };
function rNorm(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function rStem(w) { return w.length > 4 ? w.replace(/(he|hi|i|e|a|o)$/, '') : w; }
function rWords(x) { return rNorm(String(x || '').replace(/<[^>]+>/g, ' ')).split(/[^a-z0-9]+/).filter(Boolean); }
function rMatch(q, t) {
  if (q === t) return true;
  if (q.length >= 3 && t.indexOf(q) === 0) return true;
  var n = Math.min(q.length, t.length), p = 0; if (n < 4) return false;
  while (p < n && q.charAt(p) === t.charAt(p)) p++;
  return p >= Math.max(4, n - 3);
}
var RULE_SYN_ST = RULE_SYN.map(function (g) { return g.map(function (w) { return rStem(rNorm(w)); }); });
function rTerms(q) {
  return rWords(q).filter(function (w) { return !RULE_STOP[w]; }).map(function (w) {
    var st = rStem(w), alt = {};
    RULE_SYN_ST.forEach(function (g) { if (g.some(function (x) { return rMatch(st, x) || rMatch(x, st); })) g.forEach(function (x) { alt[x] = 1; }); });
    delete alt[st];
    return { w: w, st: st, alt: Object.keys(alt) };
  });
}
function rScore(r, terms, gname) {
  var pl = r.pl || {};
  var F = [[r.t, 6], [gname, 3], [pl.s || '', 3.5], [(pl.p || []).join(' '), 2], [r.w, 2], [r.what, 3], [r.how || '', 1.5], [r.why || '', 1]].map(function (f) { var ws = rWords(f[0]); return { words: ws, toks: ws.map(rStem), wt: f[1] }; });
  var total = 0, hit = 0;
  terms.forEach(function (T) {
    var best = 0;
    F.forEach(function (f) {
      if (f.words.indexOf(T.w) >= 0) best = Math.max(best, f.wt * 1.25);
      else if (f.toks.some(function (t) { return rMatch(T.st, t); })) best = Math.max(best, f.wt);
      else if (f.toks.some(function (t) { return T.alt.some(function (a) { return rMatch(a, t); }); })) best = Math.max(best, f.wt * 0.6);
    });
    if (best > 0) { hit++; total += best; }
  });
  return { score: total, all: hit === terms.length, any: hit > 0 };
}
function rHl(html, terms) {
  if (!terms || !terms.length) return html;
  return String(html).split(/(<[^>]+>)/).map(function (part) {
    if (part.charAt(0) === '<') return part;
    return part.replace(/[A-Za-zÀ-ÿ0-9]+/g, function (w) {
      var st = rStem(rNorm(w));
      return terms.some(function (T) { return rMatch(T.st, st) || T.alt.some(function (a) { return rMatch(a, st); }); }) ? '<mark>' + w + '</mark>' : w;
    });
  }).join('');
}
function ruleHTML(r, open, terms, gname) {
  var H = function (x) { return terms ? rHl(x, terms) : x; }, pl = r.pl || {};
  var safe = function (fn) { if (!fn) return ''; try { return fn() || ''; } catch (e) { return ''; } };
  var ex = safe(r.ex), num = null; try { num = pl.n ? pl.n() : null; } catch (e) { num = null; }
  var plainEx = safe(pl.e), viz = safe(pl.v), short = pl.s || r.what;
  var body = '<p class="r-short">' + H(short) + '</p>'
    + (r.id === 'margine' ? confidenceExplanationHTML(state.E) : '')
    + (num ? '<div class="r-num"><small>' + num.l + '</small><b>' + num.v + '</b>' + (num.sub ? '<span>' + num.sub + '</span>' : '') + '</div>' : '')
    + (viz ? '<div class="r-vizbox">' + viz + '</div>' : '')
    + (pl.p && pl.p.length ? '<div class="r-sec"><h4>Il ragionamento, passo per passo</h4><ol class="r-steps">' + pl.p.map(function (x) { return '<li>' + H(x) + '</li>'; }).join('') + '</ol></div>' : '')
    + (plainEx ? '<div class="r-sec r-mine"><h4>Con i tuoi numeri</h4><p>' + H(plainEx) + '</p></div>' : '')
    + (r.how || r.why || ex ? '<details class="r-tech"' + (terms && !pl.s ? ' open' : '') + '><summary>Formula e dettagli, per chi vuole controllare</summary><div class="r-tech-in">'
    + (pl.s ? '<div class="rs"><h4>In termini precisi</h4><p>' + H(r.what) + '</p></div>' : '')
    + (r.how ? '<div class="rs"><h4>La formula</h4>' + H(r.how) + '</div>' : '')
    + (r.why ? '<div class="rs"><h4>Perché proprio così</h4><p>' + H(r.why) + '</p></div>' : '')
    + (ex ? '<div class="rs rex"><h4>Il calcolo completo con i tuoi dati</h4>' + ex + '</div>' : '')
    + '</div></details>' : '')
    + '<p class="r-where">Dove lo trovi: ' + H(r.w) + '</p>';
  return '<details class="rule" id="rule-' + r.id + '"' + (open ? ' open' : '') + '><summary><span class="rt">' + H(r.t) + '</span><span class="rw">' + (gname ? '<span class="rg">' + gname + '</span> · ' : '') + H(short.length > 150 ? short.slice(0, 147).replace(/\s+\S*$/, '') + '…' : short) + '</span></summary><div class="rb">' + body + '</div></details>';
}
function renderRules() {
  var box = $('#rules-list'); if (!box) return;
  var R; try { R = rulesData(); } catch (e) { box.innerHTML = '<div class="empty">Non riesco a preparare le regole adesso.</div>'; return; }
  var raw = ($('#rules-q').value || '').trim(), terms = raw ? rTerms(raw) : [], open = state.ruleOpen || {}, html = '';
  var gName = {}; RULE_GROUPS.forEach(function (G) { gName[G.id] = G.t; });
  var gl = $('#rules-gloss'); if (gl && !gl.dataset.done) { gl.dataset.done = '1'; gl.innerHTML = GLOSS.map(function (g) { return '<button type="button" class="gl" data-gorule="' + g[2] + '"><b>' + g[0] + '</b><span>' + g[1] + '</span></button>'; }).join(''); }
  $('#rules-index').innerHTML = RULE_GROUPS.map(function (G) { return '<button type="button" class="chip" data-rg="' + G.id + '">' + G.t + '</button>'; }).join('');
  $('#rules-index').hidden = !!raw;
  if (!raw || !terms.length) {
    RULE_GROUPS.forEach(function (G) {
      var items = R.filter(function (r) { return r.g === G.id; });
      if (items.length) html += '<div class="rgroup" id="rg-' + G.id + '"><h2>' + G.t + '</h2>' + items.map(function (r) { return ruleHTML(r, open[r.id]); }).join('') + '</div>';
    });
    box.innerHTML = html;
    $('#rules-count').textContent = raw ? 'Scrivi una parola più lunga' : R.length + ' regole';
    return;
  }
  var scored = R.map(function (r) { var sc = rScore(r, terms, gName[r.g]); return { r: r, sc: sc }; });
  var all = scored.filter(function (x) { return x.sc.all; }), partial = false;
  if (!all.length) { all = scored.filter(function (x) { return x.sc.any; }); partial = true; }
  all.sort(function (a, b) { return b.sc.score - a.sc.score; });
  var words = terms.map(function (T) { return '«' + esc(T.w) + '»'; }).join(' e ');
  if (!all.length) {
    box.innerHTML = '<div class="empty">Nessuna regola parla di ' + words + '. Prova con un\'altra parola, per esempio: peso, calorie, consumo, obiettivo, allenamento, passi, previsione.</div>';
    $('#rules-count').textContent = '0 regole trovate';
    return;
  }
  var top = all[0].sc.score, main = all.filter(function (x) { return x.sc.score >= top * 0.4; }), rest = all.slice(main.length);
  html = '<p class="rules-found">' + (partial ? 'Nessuna regola contiene tutte le parole: ecco quelle che ne contengono almeno una, dalla più vicina.' : main.length + (main.length === 1 ? ' regola parla di ' : ' regole parlano di ') + words + ', dalla più vicina. La prima è già aperta.') + '</p>'
    + main.map(function (x, i) { return ruleHTML(x.r, i === 0 || open[x.r.id], terms, gName[x.r.g]); }).join('')
    + (rest.length ? '<details class="more rules-rest"><summary>Altre ' + rest.length + ' regole che ne parlano solo di passaggio</summary><div class="in">' + rest.map(function (x) { return ruleHTML(x.r, open[x.r.id], terms, gName[x.r.g]); }).join('') + '</div></details>' : '');
  box.innerHTML = html;
  $('#rules-count').textContent = main.length + (main.length === 1 ? ' regola trovata' : ' regole trovate');
}
var renderRulesBase=renderRules;renderRules=function(){renderRulesBase();if(!state.framing)decorateHelpControls();};
function openRule(id) {
  state.ruleOpen = state.ruleOpen || {}; state.ruleOpen[id] = true;
  if (state.tab !== 'regole') show('regole'); else renderRules();
  setTimeout(function () { var e = $('#rule-' + id); if (e) { e.open = true; try { e.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (er) { e.scrollIntoView(); } e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); } }, 450);
}
