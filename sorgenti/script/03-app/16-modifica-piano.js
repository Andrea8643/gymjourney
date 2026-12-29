/* ===================== modifica del piano: domande semplici, effetto visibile subito =====================
   Quattro passi: obiettivo, calorie (chi le decide e da quale mantenimento si parte), macro e abitudini, riepilogo.
   Ogni scelta scrive gli stessi campi della versione del piano: stesso motore, stessi controlli. I testi dicono
   sempre che cosa scrivi tu, che cosa calcola l'app e che cosa cambia nel resto dell'app. */
function pedPathOf(v) {
  var km = v.kcal && v.kcal.mode, mm = v.macros && v.macros.mode, tm = v.tdee && v.tdee.mode;
  if (km === 'manuale') return mm === 'manuale' ? 'piano_mio' : 'so_calorie';
  return tm === 'profilo_adattivo' ? 'aiutami' : 'so_mantenimento';
}
function pedChoice(set, val, on, title, sub, extra) {
  return '<button type="button" class="ped-path ped-choice' + (on ? ' on' : '') + '" data-pset="' + set + '" data-v="' + esc(val) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><b>' + title + '</b><span>' + sub + '</span>' + (extra ? '<em class="ped-choice-x">' + extra + '</em>' : '') + '</button>';
}
/* una scelta a schede: aggiorna la bozza e ridisegna (i valori scritti nei campi restano nella bozza) */
function pedSet(kind, val) {
  var P = state.ped; if (!P) return; var v = P.v; P.mem = P.mem || {};
  /* valori di partenza per i campi che diventano tuoi: quelli che il piano usa adesso, da cambiare se vuoi */
  var now = (kind === 'kcal' && val === 'manuale') || (kind === 'macros' && val !== 'automatico') ? pedFacts(pedPreview()) : null;
  if (kind === 'phase') { v.goal.phase = val; if (val === 'mantenimento') v.goal.paceMode = 'standard'; else if (v.goal.paceMode === 'data' && !v.goal.endDate) v.goal.paceMode = 'standard'; }
  else if (kind === 'kcal') {
    if (v.kcal && v.kcal.mode === 'manuale' && v.kcal.manual) P.mem.kcal = clone(v.kcal.manual);
    if (val === 'manuale') { v.kcal = { mode: 'manuale', manual: v.kcal && v.kcal.manual || P.mem.kcal || { v: null, origin: 'utente' }, update: 'mai' }; if (v.kcal.manual.v == null && now && now.T != null) v.kcal.manual.v = Math.round(now.T / 10) * 10; }
    else v.kcal = { mode: v.tdee.mode === 'manuale_fisso' ? 'da_consumo_manuale' : 'da_stima_adattiva', update: v.kcal && v.kcal.update && v.kcal.update !== 'mai' ? v.kcal.update : 'proposta' };
  }
  else if (kind === 'tdee') {
    if (v.tdee && v.tdee.manual) P.mem.tdee = clone(v.tdee.manual);
    v.tdee = { mode: val, manual: v.tdee && v.tdee.manual || P.mem.tdee, compare: v.tdee && v.tdee.compare };
    if (!v.tdee.manual) delete v.tdee.manual; if (!v.tdee.compare) delete v.tdee.compare;
    if (v.kcal.mode !== 'manuale') v.kcal.mode = val === 'manuale_fisso' ? 'da_consumo_manuale' : 'da_stima_adattiva';
  }
  else if (kind === 'pace') v.goal.paceMode = val;
  else if (kind === 'macros') {
    v.macros.mode = val;
    if (val !== 'automatico' && now && now.z) MK3.forEach(function (m) { var f = v.macros[m[0]] || {}; if (f.v == null && now.z[m[0]] != null) v.macros[m[0]] = { v: Math.round(now.z[m[0]]), unit: 'g', locked: val === 'manuale' || !!f.locked }; });
  }
  v.path = pedPathOf(v);
  var drop = []; fixCompat(v, drop); state.pedMsg = '';
  pedRender();
}
/* numeri dell'anteprima, letti dal motore con la bozza */
function pedFacts(pv) {
  var o = { ok: false };
  if (!pv || pv.err || !pv.res) { o.err = pv && pv.err ? pv.err : pv && pv.E ? ((pv.E.messages || []).join(' ') || 'anteprima non disponibile') : 'anteprima non disponibile'; return o; }
  var r = pv.res, v = pv.v, g = v.goal || {};
  o.ok = true; o.r = r; o.v = v; o.g = g; o.T = r.T; o.R = r.R; o.E = pv.E;
  o.manual = v.kcal.mode === 'manuale';
  o.dir = g.phase === 'cut' ? -1 : g.phase === 'surplus' ? 1 : 0;
  o.bal = r.deficit != null ? r.deficit : null;
  o.kgW = o.bal != null && Math.abs(o.bal) >= 1 ? Math.abs(o.bal) * 7 / (GJM.K.RHO * GJM.rhoScale(o.bal > 0 ? -1 : 1)) : null;
  o.z = r.T != null ? GJM.freeze(r) : null;
  o.f = pv.E && pv.E.forecast; o.week = pv.E && pv.E.week;
  o.errors = r.errors || []; o.warnings = (r.warnings || []).slice();
  /* solo una nota: il conto usa sempre le calorie scelte o quelle che servono per la data */
  if (o.dir < 0 && o.T != null && r.floor > 0 && o.T < r.floor) o.warnings.push({ code: 'sotto_riposo', msg: 'sono meno del tuo consumo a riposo stimato (' + kc(Math.round(r.floor / 10) * 10) + '). Il calcolo usa comunque queste calorie' });
  return o;
}
function pedTdeeText(v, R) {
  var m = v.tdee && v.tdee.mode;
  return m === 'manuale_fisso' ? 'il tuo valore, sempre fisso' : m === 'manuale_da_calibrare' ? 'il tuo valore, corretto dal diario' : 'stimato dall’app con diario e bilancia';
}
function pedArrival(o) {
  var f = o.f, g = o.g;
  if (!o.dir || !(g.goalWeight > 0)) return null;
  if (!f || f.none) return { t: 'non disponibile', s: f && f.none ? f.none : 'servono pesate recenti' };
  if (f.done) return { t: 'già raggiunto', s: 'la tendenza è già oltre l’obiettivo' };
  var a = f.plan; if (!a || !a.central) return { t: 'non raggiungibile', s: a && a.why ? a.why : 'con queste calorie il peso non va verso l’obiettivo' };
  var late = g.endDate && a.central > g.endDate;
  return { t: fmtDay(a.central), s: g.endDate ? (late ? 'dopo la data che hai scelto (' + fmtDay(g.endDate) + ')' : 'in tempo per ' + ilD(g.endDate)) : 'previsione con queste calorie', late: late, a: a };
}
/* riquadro con l'effetto delle scelte, sempre visibile mentre modifichi */
function pedLiveHTML(o) {
  if (!o.ok) return '<p class="p2-warn">' + esc(o.err) + '</p>';
  var cell = function (k, v, s, cls) { return '<div class="ped-live-c' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b><small>' + s + '</small></div>'; };
  var h = cell('Calorie del giorno', o.T != null ? kc(o.T) : 'da completare', o.T == null ? 'vedi sotto cosa manca' : o.manual ? 'le scegli tu' : 'calcolate dall’app');
  h += cell('Mantenimento', o.R != null ? kc(o.R) : '—', pedTdeeText(o.v, o.R));
  if (o.T != null && o.R != null) {
    var b = o.bal, lab = Math.abs(b) < 1 ? 'Bilancio' : b > 0 ? 'Deficit al giorno' : 'Surplus al giorno', wrong = o.dir && b != null && ((o.dir < 0 && b <= 0) || (o.dir > 0 && b >= 0));
    h += cell(lab, Math.abs(b) < 1 ? 'in pari' : kc(Math.abs(b)), wrong ? (o.dir < 0 ? 'con queste calorie non dimagrisci' : 'con queste calorie non aumenti') : o.kgW != null ? 'all’inizio circa ' + fmt(o.kgW, 2) + ' kg a settimana' : 'il peso resta stabile', wrong ? 'is-warn' : '');
  }
  var ar = pedArrival(o);
  if (ar) h += cell('Arrivo a ' + fmt(o.g.goalWeight, 1) + ' kg', esc(ar.t), esc(ar.s), ar.late ? 'is-warn' : '');
  return '<p class="ped-live-t">Con le scelte di adesso</p><div class="ped-live-g">' + h + '</div>';
}
/* riga sotto le calorie scelte da te */
function pedKcalLine(o) {
  var lim = o.ok && o.warnings.filter(function (w) { return w.code === 'sotto_riposo'; })[0];
  return pedKcalLine0(o) + (lim ? '<br><span class="ped-warn-t">Nota: ' + esc(lim.msg) + '.</span>' : '');
}
function pedKcalLine0(o) {
  if (!o.ok || o.T == null) return o.ok ? 'Scrivi le calorie: subito qui sotto vedi che cosa significano rispetto al tuo mantenimento.' : '';
  if (o.R == null) return 'Il mantenimento non è ancora stimabile: le calorie restano le tue, deficit e previsioni compaiono con i primi dati.';
  var b = o.bal;
  return 'Il tuo mantenimento è circa <b>' + kc(o.R) + '</b>: con <b>' + kc(o.T) + '</b> mangi ' + kc(Math.abs(o.R - o.T)) + (o.T < o.R ? ' in meno' : ' in più') + ' del mantenimento, ' + (Math.abs(b) < 1 ? 'cioè sei in pari.' : 'cioè ' + (b > 0 ? 'un deficit' : 'un surplus') + ' vero di circa <b>' + kc(Math.abs(b)) + '</b> al giorno: anche la digestione cambia con quello che mangi.');
}
function pedPaceText(o) {
  var p = o.r && o.r.pace; if (!p) return '';
  return p.mode === 'data' ? 'arrivare entro ' + ilD(o.g.endDate) : p.mode === 'kcal' ? 'il ' + (o.dir < 0 ? 'deficit' : 'surplus') + ' che hai scelto' : 'il ritmo «' + lb('pace', p.mode).toLowerCase() + '» (circa ' + fmt(p.kgWeek, 2) + ' kg a settimana)';
}
/* riga sotto il ritmo, quando le calorie le calcola l'app */
function pedAutoLine(o) {
  if (!o.ok) return '';
  if (o.T == null) { var alt = o.errors.filter(function (e) { return e.alternatives && e.alternatives.length; })[0]; return o.errors.length ? '<span class="ped-bad">Calorie non calcolabili: ' + esc(o.errors.map(function (e) { return pedMsg(e.msg); }).join('; ')) + '.</span>' + (alt ? ' Puoi ' + esc(alt.alternatives.map(function (a) { return altText(a, o.g.endDate); }).join(', oppure ')) + '.' : '') : 'Completa le scelte qui sopra.'; }
  if (!o.dir || o.r.reached) return 'Calorie calcolate: <b>' + kc(o.T) + '</b>, uguali al mantenimento' + (o.r.reached ? ' (hai già raggiunto l’obiettivo)' : '') + '.';
  return 'Calorie calcolate: <b>' + kc(o.T) + '</b>, cioè ' + kc(Math.abs(o.R - o.T)) + (o.dir < 0 ? ' in meno' : ' in più') + ' del mantenimento (' + kc(o.R) + ') per ' + pedPaceText(o) + '. Il ' + (o.dir < 0 ? 'deficit' : 'surplus') + ' vero è circa <b>' + kc(Math.abs(o.bal)) + '</b> al giorno: anche la digestione cambia con quello che mangi.';
}
/* controllo dei macro: quante calorie fanno i grammi rispetto alle calorie del giorno */
function pedMacroLine(o) {
  if (!o.ok || !o.z || o.z.p == null || o.z.c == null || o.z.f == null) return '';
  var sum = 4 * o.z.p + 4 * o.z.c + 9 * o.z.f, d = Math.round(sum - o.T);
  var s = gr(o.z.p) + ' di proteine × 4 + ' + gr(o.z.c) + ' di carboidrati × 4 + ' + gr(o.z.f) + ' di grassi × 9 = <b>' + kc(sum) + '</b>';
  return Math.abs(d) <= 25 ? s + ': uguale alle calorie del giorno.' : '<span class="ped-bad">' + s + ': ' + fmt(Math.abs(d), 0) + ' kcal ' + (d > 0 ? 'in più' : 'in meno') + ' delle calorie del giorno (' + kc(o.T) + ').</span> Il diario confronta i macro con questi grammi e le calorie con ' + kc(o.T) + '.';
}
/* il riepilogo in frasi: che cosa succede salvando */
function pedStoryHTML(o, pv) {
  if (!o.ok) return '<p class="p2-warn">' + esc(o.err) + '</p>';
  var v = o.v, g = o.g, li = [], from = v.from, cur = activeVersion(addDays(from, -1));
  if (o.T != null) {
    if (o.manual) li.push('<b>Calorie: ' + kc(o.T) + ' al giorno</b>, ' + (v.kcal.manual && v.kcal.manual.origin === 'professionista' ? 'indicate da un professionista' : 'scelte da te') + '. L’app le usa così come sono e non le cambia mai: se il mantenimento stimato cambia, cambiano solo deficit e previsioni.');
    else li.push('<b>Calorie: ' + kc(o.T) + ' al giorno</b>, calcolate dall’app' + (o.dir && !o.r.reached ? ' (mantenimento ' + kc(o.R) + (o.dir < 0 ? ' meno ' : ' più ') + kc(Math.abs(o.R - o.T)) + ' per ' + pedPaceText(o) + ')' : ', uguali al mantenimento') + '. ' + (v.kcal.update === 'automatico' ? 'Quando il mantenimento stimato cambia, le aggiorna da sola (al massimo una volta a settimana) e te lo segnala.' : 'Quando il mantenimento stimato cambia, te lo propone in Oggi e decidi tu se applicarlo.'));
  }
  if (o.z && o.z.p != null) { var sum = 4 * o.z.p + 4 * o.z.c + 9 * o.z.f; li.push('<b>Macro: ' + gr(o.z.p) + ' di proteine, ' + gr(o.z.c) + ' di carboidrati, ' + gr(o.z.f) + ' di grassi</b> (' + kc(sum) + '), ' + (v.macros.mode === 'manuale' ? 'scelti da te.' : v.macros.mode === 'ibrido' ? 'in parte fissati da te, il resto calcolato dall’app.' : 'calcolati dall’app.')); }
  if (o.R != null) li.push('<b>Mantenimento: ' + kc(o.R) + '</b>, ' + (v.tdee.mode === 'manuale_fisso' ? 'il valore che hai scritto: resta sempre questo.' : v.tdee.mode === 'manuale_da_calibrare' ? 'parte dal valore che hai scritto e si corregge ogni giorno con diario e bilancia.' : 'stimato dall’app: si aggiorna da solo ogni giorno con diario e bilancia. Non dipende dal piano, ma da quello che mangi e da come cambia il peso.'));
  if (o.T != null && o.R != null && o.dir) { var b = o.bal; li.push(Math.abs(b) < 1 ? '<b>Bilancio in pari</b>: con queste calorie il peso resta stabile.' : '<b>' + (b > 0 ? 'Deficit' : 'Surplus') + ' di circa ' + kc(Math.abs(b)) + ' al giorno</b>' + (o.kgW != null ? ', all’inizio circa ' + fmt(o.kgW, 2) + ' kg a settimana' : '') + '.'); }
  var ar = pedArrival(o);
  if (ar) {
    var s = '<b>Obiettivo ' + fmt(g.goalWeight, 1) + ' kg</b>: ' + (ar.a ? 'con queste calorie l’arrivo previsto è ' + ilD(ar.a.central).replace(/^(il |l’)/, '$1<b>') + '</b>' + (ar.a.sens && ar.a.sens.from ? ' (8 volte su 10 ' + winOf(ar.a) + ')' : '') : ar.t === 'già raggiunto' ? 'già raggiunto' : 'la data di arrivo ' + (ar.t === 'non raggiungibile' ? 'non si può calcolare: ' : 'ancora non si può prevedere: ') + esc(ar.s)) + '.';
    var rq = o.f && o.f.required;
    if (g.endDate && rq) {
      var alts = rq.alternatives.filter(function (a) { return a.tipo !== 'modalita' && !(a.tipo === 'data' && ar.a && ar.a.central <= a.date); });
      s += rq.conflict ? ' Entro ' + ilD(g.endDate) + ' non ci arrivi: ' + esc(rq.why) + '.' + (o.manual ? '' : alts.length ? ' Puoi ' + esc(alts.map(function (a) { return altText(a, g.endDate); }).join(', oppure ')) + '.' : '') : ar.late ? ' Per arrivare entro ' + ilD(g.endDate) + ' servirebbero circa ' + kc(Math.round(rq.kcal / 10) * 10) + ' al giorno.' : ' Arrivi in tempo per ' + ilD(g.endDate) + '.';
    }
    li.push(s);
  } else if (!o.dir) li.push('<b>Obiettivo: mantenere il peso</b>' + (g.goalWeight > 0 ? ' attorno a ' + fmt(g.goalWeight, 1) + ' kg' : '') + '.');
  if (o.week && o.week.target > 0) li.push('<b>Budget della settimana: ' + kc(o.week.target) + '</b>, la somma delle calorie dei 7 giorni' + (v.days && v.days.mode === 'allenamento_riposo' ? ', con più calorie nei giorni di allenamento' : '') + '.');
  var prevT = cur && cur.kcal && cur.kcal.mode === 'manuale' && cur.kcal.manual ? cur.kcal.manual.v : cur && cur.resolved ? cur.resolved.kcal : null;
  var h = '<ul class="ped-story-l">' + li.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  h += '<p class="ped-story-n">Dal ' + fmtDay(from) + ' cambiano l’obiettivo di Oggi, il budget della settimana, i colori del calendario, la previsione del peso e l’obiettivo che vedono i tuoi amici. ' + (cur ? 'I giorni prima restano con il piano di allora' + (prevT > 0 ? ' (' + kc(prevT) + ')' : '') + ': grafici e bilanci del passato non cambiano. ' : '') + 'Il diario non viene toccato.</p>';
  return h;
}
/* un'alternativa del motore detta in una frase che regge da sola */
function altText(a, endDate) { return a.tipo === 'data' ? 'spostare la data ' + alD('al', a.date) + ' o dopo' : a.tipo === 'obiettivo' && a.w > 0 ? (endDate ? 'per ' + ilD(endDate) + ' ' : '') + 'puntare a circa ' + fmt(a.w, 1) + ' kg' : pedMsg(a.msg).replace(/^oppure /, ''); }
function pedMsg(m) { return String(m || '').replace(/servirebbe (\d+(?:,\d+)?)% del peso/g, function (x, n) { return 'servirebbe un ritmo ' + (/^(1|8|11)(,|$)/.test(n) ? 'dell’' : 'del ') + n + '% del peso'; }).replace(/consumo di riferimento/g, 'mantenimento').replace(/\bdel 1%/g, 'dell’1%').replace(/\bdel 11%/g, 'dell’11%').replace(/(oppure )?inserire un piano manuale o professionale/g, '$1scegliere tu le calorie (passo «Calorie», «Le scelgo io»)').replace(/serve un piano manuale o professionale/g, 'scegli tu le calorie (passo «Calorie», «Le scelgo io»)'); }
function pedIssuesHTML(o) {
  if (!o.ok) return '';
  var h = o.errors.map(function (e) { return '<p class="p2-warn"><b>Da sistemare:</b> ' + esc(pedMsg(e.msg)) + (e.alternatives && e.alternatives.length ? '. Puoi ' + esc(e.alternatives.map(function (a) { return altText(a, o.g.endDate); }).join(', oppure ')) : '') + '.</p>'; }).join('');
  h += o.warnings.filter(function (w) { return w.code !== 'obiettivo_raggiunto'; }).map(function (w) { return '<p class="p2-note">Nota: ' + esc(pedMsg(w.msg)) + '.</p>'; }).join('');
  return h;
}
function pedRefresh(pv) {
  var o = pedFacts(pv), set = function (id, html) { var el = document.getElementById(id); if (el && el.innerHTML !== html) el.innerHTML = html; };
  set('ped-live', pedLiveHTML(o)); set('ped-kline', pedKcalLine(o)); set('ped-aline', pedAutoLine(o)); set('ped-mline', pedMacroLine(o));
  set('ped-story', pedStoryHTML(o, pv)); set('ped-issues', pedIssuesHTML(o)); set('ped-prev', pedPrevHTML(pv));
}
function pedHTML() {
  var P = state.ped, v = P.v, g = v.goal || {}, td = v.tdee || {}, kc0 = v.kcal || {}, mc = v.macros || {}, hb = v.habits || {}, dm = v.days || {};
  var pv = pedPreview(), o = pedFacts(pv), why = pedBlocked(pv), E = state.E, at = Math.max(0, Math.min(3, P.uiStep || 0)), op = P.openD || {};
  var man = kc0.mode === 'manuale', dir = g.phase === 'cut' ? -1 : g.phase === 'surplus' ? 1 : 0, W = o.ok && o.r.W > 0 ? o.r.W : null;
  var trendW = E && E.weight && E.weight.trend && !E.weight.trend.none ? E.weight.trend.v : null;
  var q = function (title, copy) { return '<h4 class="ped-qt">' + title + '</h4>' + (copy ? '<p class="ped-qc">' + copy + '</p>' : ''); };
  var more = function (key, title, body) { return '<details class="more pf-more ped-more" data-ib-keep data-pdkey="' + key + '"' + (op[key] ? ' open' : '') + '><summary>' + title + '</summary><div class="in">' + body + '</div></details>'; };
  var prefix = (P.base ? '<p class="p2-note">Stai ripristinando le impostazioni di una versione precedente: controlla e salva per farle valere di nuovo da una data che scegli. Niente viene cancellato.</p>' : '') + P.msgs.map(function (m) { return '<p class="p2-note">' + esc(m) + '</p>'; }).join('');

  /* 1 · obiettivo */
  var s1 = '<section class="ped-sec2">' + q('Cosa vuoi fare?', '') + '<div class="ped-paths ped-choices ped-3">'
    + pedChoice('phase', 'cut', g.phase === 'cut', 'Dimagrire', 'Perdere peso mangiando meno di quanto consumi.')
    + pedChoice('phase', 'mantenimento', g.phase === 'mantenimento' || !g.phase, 'Mantenere il peso', 'Restare stabile: mangi quanto consumi.')
    + pedChoice('phase', 'surplus', g.phase === 'surplus', 'Aumentare di peso', 'Mettere su peso mangiando più di quanto consumi.') + '</div>';
  s1 += '<div class="settings-fields">' + pfField(dir ? 'Peso da raggiungere (kg)' : 'Peso attorno a cui restare (kg, facoltativo)', pinp('v.goal.goalWeight', g.goalWeight, 'num', ' type="number" step="0.1" inputmode="decimal"'), trendW ? 'La tendenza del tuo peso oggi è ' + fmt(trendW, 1) + ' kg.' : '');
  if (dir) s1 += pfField('Entro quando? (facoltativo)', pinp('v.goal.endDate', g.endDate, 'date', ' type="date"'), man ? 'Non cambia le calorie, che scegli tu: l’app ti dice se con quelle ci arrivi per questa data.' : 'Al passo dopo puoi far calcolare le calorie per arrivarci proprio entro questa data.');
  s1 += '</div>';
  if (dir) s1 += more('band', 'Margine attorno all’obiettivo', pfField('Margine (± kg)', pinp('v.goal.band', g.band, 'num', ' type="number" step="0.1" min="0.2" max="5" inputmode="decimal"'), 'Vale dopo l’obiettivo: in mantenimento il peso può oscillare di tanto senza che serva cambiare. L’obiettivo conta come raggiunto solo quando la tendenza del peso lo tocca, così la data di arrivo resta quella vera.'));
  s1 += '</section>';

  /* 2 · calorie e mantenimento */
  var s2 = '<section class="ped-sec2">' + q('Chi decide le calorie di ogni giorno?', 'È la scelta più importante: obiettivo di Oggi, budget della settimana e previsioni partono da questo numero.') + '<div class="ped-paths ped-choices">'
    + pedChoice('kcal', 'manuale', man, 'Le scelgo io', 'Scrivi tu il numero, per esempio quello della tua dieta o del nutrizionista. L’app lo usa così com’è e non lo cambia mai.')
    + pedChoice('kcal', 'auto', !man, 'Le calcola l’app', 'L’app parte dal tuo mantenimento e toglie o aggiunge calorie in base al ritmo che scegli. Quando il mantenimento cambia, ricalcola.') + '</div>';
  if (man) {
    var rg = kc0.manual && kc0.manual.range || [];
    s2 += '<div class="settings-fields">' + pfField('Calorie al giorno', pinp('v.kcal.manual.v', kc0.manual && kc0.manual.v, 'num', ' type="number" step="10" inputmode="numeric"')) + '</div><p class="ped-line" id="ped-kline" aria-live="polite">' + pedKcalLine(o) + '</p>';
    s2 += more('kmore', 'Un intervallo invece di un numero, o calorie di un professionista', '<div class="settings-fields">' + pfField('Minimo (facoltativo)', pinp('v.kcal.manual.range.0', rg[0], 'num', ' type="number" step="10" inputmode="numeric"')) + pfField('Massimo (facoltativo)', pinp('v.kcal.manual.range.1', rg[1], 'num', ' type="number" step="10" inputmode="numeric"')) + pfField('Chi le ha decise', psel('v.kcal.manual.origin', { utente: 'Io', professionista: 'Un professionista (nutrizionista, medico)' }, kc0.manual && kc0.manual.origin || 'utente')) + '</div><p class="ped-qc">Con un intervallo, nel diario conta come «nell’obiettivo» tutto quello che sta fra minimo e massimo; il numero sopra resta quello usato per budget e previsioni.</p>');
  } else {
    if (dir) {
      var pct = function (m) { var p = (GJM.PACE[g.phase] || {})[m]; return p != null ? 'circa ' + (W ? fmt(p / 100 * W, 2) + ' kg' : fmt(p, 2) + '% del peso') + ' a settimana' : ''; };
      s2 += q('A che ritmo?', 'Più è veloce, più calorie l’app toglie (o aggiunge) rispetto al mantenimento.') + '<div class="ped-paths ped-choices ped-2c">'
        + pedChoice('pace', 'graduale', g.paceMode === 'graduale', 'Graduale', pct('graduale'))
        + pedChoice('pace', 'standard', (g.paceMode || 'standard') === 'standard', 'Standard', pct('standard'))
        + pedChoice('pace', 'rapido', g.paceMode === 'rapido', 'Più rapido', pct('rapido'))
        + pedChoice('pace', 'data', g.paceMode === 'data', 'Entro la mia data', g.endDate ? 'arrivare a ' + (g.goalWeight > 0 ? fmt(g.goalWeight, 1) + ' kg' : 'l’obiettivo') + ' entro ' + ilD(g.endDate) : 'scegli prima la data al passo «Obiettivo»')
        + pedChoice('pace', 'kcal', g.paceMode === 'kcal', dir < 0 ? 'Con un deficit che scelgo' : 'Con un surplus che scelgo', 'scrivi tu quante calorie al giorno ' + (dir < 0 ? 'sotto' : 'sopra') + ' il mantenimento') + '</div>';
      if (g.paceMode === 'kcal') s2 += '<div class="settings-fields">' + pfField((dir < 0 ? 'Deficit' : 'Surplus') + ' al giorno (kcal)', pinp('v.goal.kcalDelta', g.kcalDelta, 'num', ' type="number" step="10" min="1" max="3000" inputmode="numeric"'), 'Il bilancio che vuoi ottenere, digestione già considerata.') + '</div>';
    }
    s2 += '<p class="ped-line" id="ped-aline" aria-live="polite">' + pedAutoLine(o) + '</p>';
    s2 += '<div class="settings-fields">' + pfField('Quando il mantenimento stimato cambia', psel('v.kcal.update', { proposta: 'Te lo propongo e decidi tu', automatico: 'Aggiorno le calorie da solo' }, kc0.update || 'proposta'), kc0.update === 'automatico' ? 'Al massimo una volta a settimana; ogni cambio resta nella cronologia del piano con il motivo.' : 'La proposta compare in Oggi: le calorie cambiano solo se la accetti.') + '</div>';
  }
  /* mantenimento */
  s2 += '<div class="ped-split"></div>' + q('Il tuo mantenimento', 'Il mantenimento è quante calorie consumi in media al giorno: mangiandole, il peso resta uguale. Serve all’app per calcolare deficit e previsioni' + (man ? '' : ' e le tue calorie') + '.') + '<div class="ped-paths ped-choices ped-3">'
    + pedChoice('tdee', 'profilo_adattivo', td.mode === 'profilo_adattivo', 'Lo stima l’app (consigliato)', 'Parte da sesso, età, altezza, peso e abitudini, poi si corregge ogni giorno con il diario e la bilancia.', td.mode === 'profilo_adattivo' && o.ok && o.R != null ? 'oggi ' + kc(o.R) : '')
    + pedChoice('tdee', 'manuale_da_calibrare', td.mode === 'manuale_da_calibrare', 'Ne ho uno mio, poi correggilo', 'Per esempio da un nutrizionista: l’app parte dal tuo numero e lo aggiusta con il diario.')
    + pedChoice('tdee', 'manuale_fisso', td.mode === 'manuale_fisso', 'Ne ho uno mio, tienilo fisso', 'L’app usa sempre il tuo numero, anche se diario e bilancia dicono altro.') + '</div>';
  if (td.mode !== 'profilo_adattivo') {
    var en = td.manual && td.manual.entered ? td.manual.entered : { v: td.manual && td.manual.v, unit: 'kcal' };
    s2 += '<div class="settings-fields">' + pfField('Il tuo mantenimento', '<div class="pf-unit-pair">' + pinp('v.tdee.manual.entered.v', en.v, 'num', ' type="number" step="10" inputmode="numeric" aria-label="Il tuo mantenimento"') + psel('v.tdee.manual.entered.unit', { kcal: 'kcal al giorno', kJ: 'kJ al giorno' }, en.unit || 'kcal') + '</div>')
      + pfField('Da dove viene', psel('v.tdee.manual.origin', { utente: 'Una mia stima', professionista: 'Un professionista', misura: 'Una misura (calorimetria)', app: 'Un’altra app o un dispositivo' }, td.manual && td.manual.origin || 'utente'))
      + pfField('Valido dal', pinp('v.tdee.manual.date', td.manual && td.manual.date, 'date', ' type="date"')) + '</div>';
    if (td.mode === 'manuale_fisso') s2 += '<label class="f ped-chk"><input type="checkbox" data-pk="v.tdee.compare" data-t="bool"' + (td.compare ? ' checked' : '') + '> Mostrami anche la stima dell’app come confronto (non cambia i calcoli)</label>';
  }
  s2 += '</section>';

  /* 3 · macro, settimana e abitudini */
  var s3 = '<section class="ped-sec2">' + q('Proteine, carboidrati e grassi: chi li decide?', '') + '<div class="ped-paths ped-choices ped-3">'
    + pedChoice('macros', 'manuale', mc.mode === 'manuale', 'Li scelgo io', 'Scrivi i grammi di ognuno: restano così.')
    + pedChoice('macros', 'automatico', mc.mode === 'automatico', 'Li calcola l’app', 'Li divide dentro le calorie del giorno, adatti a chi si allena.')
    + pedChoice('macros', 'ibrido', mc.mode === 'ibrido', 'Ne scelgo alcuni', 'Fissi quelli che vuoi (per esempio le proteine); gli altri li calcola l’app.') + '</div>';
  if (mc.mode !== 'automatico') {
    s3 += '<div class="pf-macro-editor">' + MK3.map(function (m) {
      var f = mc[m[0]] || {};
      return '<div class="pf-macro-card"><h4>' + m[1] + '</h4><div class="settings-fields">' + pfField('Quantità', pinp('v.macros.' + m[0] + '.v', f.v, 'num', ' type="number" step="1" inputmode="decimal" aria-label="' + m[1] + '"')) + pfField('Unità', psel('v.macros.' + m[0] + '.unit', { g: 'grammi al giorno', 'g/kg': 'grammi per kg di peso', '%': '% delle calorie' }, f.unit || 'g', true)) + '</div>'
        + (mc.mode === 'ibrido' ? '<label class="ped-chk"><input type="checkbox" data-pk="v.macros.' + m[0] + '.locked" data-t="bool" data-re="1"' + (f.locked ? ' checked' : '') + '> Lo scelgo io</label>' : '') + '</div>';
    }).join('') + '</div>';
  }
  s3 += '<p class="ped-line" id="ped-mline" aria-live="polite">' + pedMacroLine(o) + '</p>';
  var usesKg = mc.mode === 'automatico' || MK3.some(function (m) { return (mc[m[0]] || {}).unit === 'g/kg'; });
  var mopt = '';
  if (mc.mode !== 'manuale') mopt += pfField('Preferenza', psel('v.macros.pref', LBL.pref, mc.pref || 'bilanciata'), 'Una tendenza, non un valore fisso.') + pfField('Intervalli usati', psel('v.macros.policy', { allenamento_v1: 'Per chi si allena', generale_amdr_v1: 'Intervalli generali', personalizzata: 'Personalizzati da me' }, mc.policy || 'allenamento_v1', true));
  if (usesKg) mopt += pfField('Peso usato per i grammi per kg', psel('v.macros.weightRef.mode', LBL.wref, (mc.weightRef || {}).mode || 'tendenza', true), 'Mai la pesata di un giorno da sola.') + ((mc.weightRef || {}).mode === 'manuale' ? pfField('Peso (kg)', pinp('v.macros.weightRef.v', mc.weightRef.v, 'num', ' type="number" step="0.1" inputmode="decimal"')) : '');
  if (mopt) s3 += more('mmore', 'Altre opzioni dei macro', '<div class="settings-fields">' + mopt + '</div>');
  if (mc.mode !== 'manuale' && mc.policy === 'personalizzata') {
    var cu = mc.custom || {};
    s3 += '<div class="pf-macro-editor">' + MK3.map(function (m) { var b = cu[m[0]] || {}; return '<div class="pf-macro-card"><h4>' + m[1] + '</h4><div class="settings-fields">' + pfField('Minimo', pinp('v.macros.custom.' + m[0] + '.lo', b.lo, 'num', ' type="number" step="1"')) + pfField('Massimo', pinp('v.macros.custom.' + m[0] + '.hi', b.hi, 'num', ' type="number" step="1"')) + pfField('Unità', psel('v.macros.custom.' + m[0] + '.unit', { g: 'g', 'g/kg': 'g/kg', '%': '%' }, b.unit || 'g')) + '</div></div>'; }).join('') + '</div>';
  }
  s3 += '<div class="ped-split"></div>' + q('La settimana', '') + '<div class="settings-fields">' + pfField('Calorie nei giorni della settimana', psel('v.days.mode', { uguale: 'Uguali tutti i giorni', allenamento_riposo: 'Più calorie nei giorni di allenamento' }, dm.mode || 'uguale', true), dm.mode === 'allenamento_riposo' ? 'Il totale della settimana resta lo stesso: i giorni di riposo ne hanno un po’ meno.' : 'Lo stesso obiettivo ogni giorno.');
  if (dm.mode === 'allenamento_riposo') s3 += pfField('Calorie in più nei giorni di allenamento', pinp('v.days.delta', dm.delta, 'num', ' type="number" step="10" min="0"'), (hb.trainDays || []).length ? '' : 'Scegli qui sotto i giorni in cui ti alleni di solito.');
  s3 += '</div>' + more('locked', 'Giorni con calorie fissate (facoltativo)', '<div class="ped-week">' + WD.map(function (d, i) { return '<label class="f">' + d + pinp('v.days.locked.' + i, dm.locked && dm.locked[i] > 0 ? dm.locked[i] : '', 'num', ' type="number" step="10"') + '</label>'; }).join('') + '</div><p class="ped-qc">Un giorno fissato tiene le sue calorie; gli altri si dividono il resto della settimana.</p>');
  s3 += more('habits', 'Le tue abitudini (facoltative)', '<p class="ped-qc">Servono a stimare il mantenimento finché il diario non basta e a prevedere i giorni che devono ancora arrivare. Se non sai un valore, lascialo vuoto.</p><div class="settings-fields">'
    + pfField('Passi in un giorno normale, palestra esclusa', pinp('v.habits.steps', hb.steps, 'num', ' type="number" step="500" min="0" inputmode="numeric"'), 'Circa: se registri i passi nel diario uso quelli.')
    + pfField('Passi nel fine settimana (se diversi)', pinp('v.habits.stepsWeekend', hb.stepsWeekend, 'num', ' type="number" step="500" min="0" inputmode="numeric"'))
    + pfField('Quanto cambiano i passi da un giorno all’altro', psel('v.habits.stepsVar', LBL.stepsVar, hb.stepsVar || ''))
    + pfField('Allenamenti a settimana', pinp('v.habits.trainPerWeek', hb.trainPerWeek, 'num', ' type="number" step="1" min="0" max="14"'))
    + pfField('Tipo di allenamento', psel('v.habits.trainType', LBL.trainType, hb.trainType || ''))
    + pfField('Minuti per allenamento', pinp('v.habits.trainMin', hb.trainMin, 'num', ' type="number" step="5" min="0" max="300"'), 'Vuoto: uso la durata tipica delle tue sedute in Hevy.')
    + pfField('Pausa minima tra le serie (minuti)', pinp('v.habits.trainRestMin', hb.trainRestMin, 'num', ' type="number" step="0.5" min="0.5" max="30" inputmode="decimal"'), 'Facoltativo. L’app stima separatamente lo sforzo delle serie e il recupero.')
    + pfField('Obiettivo di passi: minimo', pinp('v.steps.min', v.steps && v.steps.min, 'num', ' type="number" step="500" min="0"'))
    + pfField('Obiettivo di passi: massimo', pinp('v.steps.max', v.steps && v.steps.max, 'num', ' type="number" step="500" min="0"')) + '</div>'
    + '<div class="ped-days"><span class="muted small">Giorni in cui ti alleni di solito (facoltativo):</span>' + WD.map(function (d, i) { return '<label class="ped-chk"><input type="checkbox" data-wd="' + i + '"' + ((hb.trainDays || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</div>'
    + '<div class="ped-acts"><span class="muted small">Altre attività abituali non contate nei passi (bici, sport, lavoro fisico…):</span>' + (hb.acts || []).map(function (a, i) {
      return '<div class="ped-act">' + psel('v.habits.acts.' + i + '.type', actTypes(), a.type || 'altro') + '<label class="f">minuti' + pinp('v.habits.acts.' + i + '.min', a.min, 'num', ' type="number" step="5" min="0"') + '</label><label class="f">volte a settimana' + pinp('v.habits.acts.' + i + '.perWeek', a.perWeek, 'num', ' type="number" step="1" min="0" max="14"') + '</label><button type="button" class="linkbtn small" data-pa="act-del" data-i="' + i + '">Togli</button></div>';
    }).join('') + '<button type="button" class="btn ghost fit small" data-pa="act-add">Aggiungi un’attività</button></div>') + '</section>';

  /* 4 · riepilogo */
  var s4 = '<section class="ped-sec2"><div class="settings-fields">' + pfField('Da quando vale', pinp('v.from', v.from, 'date', ' type="date"'), 'I giorni prima restano con il piano di allora.') + '</div>'
    + q('Che cosa succede salvando', '') + '<div class="ped-story" id="ped-story" aria-live="polite">' + pedStoryHTML(o, pv) + '</div><div id="ped-issues">' + pedIssuesHTML(o) + '</div>'
    + more('calc', 'Dettagli del calcolo', '<div class="ped-prev" id="ped-prev" aria-live="polite">' + pedPrevHTML(pv) + '</div>')
    + '<div class="settings-fields">' + pfField('Nota per ricordarti il perché (facoltativa)', pinp('v.note', v.note || '', 'str', ' type="text" maxlength="120"')) + '</div></section>'
    + '<div class="row"><button type="button" class="btn fit" data-pa="ped-save"' + (why ? ' disabled' : '') + '>Salva il piano</button><button type="button" class="btn ghost fit" data-pa="ped-cancel">Annulla</button><span class="muted small" id="ped-msg">' + esc(why ? 'Non salvabile: ' + why + '.' : state.pedMsg || '') + '</span></div>';

  var steps = [{ name: 'Obiettivo', copy: 'Che cosa vuoi ottenere. Le calorie arrivano al passo dopo.', html: s1 }, { name: 'Calorie', copy: 'Chi decide le calorie e da quale mantenimento si parte.', html: s2 }, { name: 'Macro', copy: 'Macro, settimana e abitudini.', html: s3 }, { name: 'Riepilogo', copy: 'Controlla che cosa cambia e scegli da quando vale.', html: s4 }];
  return '<div class="profile-wizard ped-v2"><div class="profile-wizard-head"><div><span class="profile-eyebrow">MODIFICA IL PIANO</span><h3>Un passaggio alla volta</h3><p>I cambiamenti restano in bozza fino al salvataggio.</p></div><button type="button" class="linkbtn small" data-pa="ped-cancel">Annulla</button></div>'
    + '<nav class="profile-steps" aria-label="Passaggi del piano">' + steps.map(function (x, i) { return '<button type="button" data-profile-step="' + i + '"' + (at === i ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '</span>' + x.name + '</button>'; }).join('') + '</nav>' + prefix
    + '<div class="ped-live" id="ped-live" aria-live="polite"' + (at === 3 ? ' hidden' : '') + '>' + pedLiveHTML(o) + '</div>'
    + steps.map(function (x, i) { return '<section class="profile-step" data-profile-stage="' + i + '"' + (i !== at ? ' hidden' : '') + '><p class="profile-step-copy">' + x.copy + '</p>' + x.html + '</section>'; }).join('')
    + (at < 3 ? '<div class="profile-step-actions">' + (at ? '<button type="button" class="btn ghost fit" data-profile-step="' + (at - 1) + '">Indietro</button>' : '') + '<button type="button" class="btn fit" data-profile-step="' + (at + 1) + '">Continua</button></div>' : '<button type="button" class="linkbtn small" data-profile-step="2">Torna ai macro</button>') + '</div>';
}

function profHTML(){
  var p=profileDoc(),sc=p.scope||{},rm=p.rmrMeasured||{},wU=p.entered&&p.entered.weightUnit||'kg',hU=p.entered&&p.entered.heightUnit||'cm';
  var basics='<div class="settings-fields">'+pfField('Nome','<input name="name" type="text" autocomplete="given-name" value="'+esc(p.name||S().name||'')+'">')+pfField('Età','<input name="age" type="number" min="10" max="110" step="1" inputmode="numeric" value="'+esc(p.age==null?'':p.age)+'">')+pfField('Sesso usato dalla formula','<select name="sex">'+opts({'':'Non indicato',M:'Maschile',F:'Femminile'},p.sex||'')+'</select>','Serve a stimare il consumo a riposo.')+pfField('Altezza','<div class="pf-unit-pair"><input aria-label="Altezza" name="h" type="number" step="0.5" inputmode="decimal" value="'+esc(p.heightCm==null?'':hU==='in'?rnd(p.heightCm/2.54,1):p.heightCm)+'"><select aria-label="Unità dell’altezza" name="hU">'+opts({cm:'cm',in:'pollici'},hU)+'</select></div>')+pfField('Peso iniziale del profilo','<div class="pf-unit-pair"><input aria-label="Peso iniziale" name="w" type="number" step="0.1" inputmode="decimal" value="'+esc(p.weight==null?'':wU==='lb'?rnd(p.weight/GJM.units.KG_PER_LB,1):p.weight)+'"><select aria-label="Unità del peso" name="wU">'+opts({kg:'kg',lb:'libbre'},wU)+'</select></div>','Usato finché non registri le pesate nel diario.')+'</div>';
  var scope=[['gravidanza','Gravidanza'],['allattamento','Allattamento'],['disturbi','Disturbi alimentari dichiarati'],['condizioni','Condizioni o terapie che cambiano liquidi, appetito o metabolismo']].map(function(x){return '<label class="ped-chk pf-check-card"><input type="checkbox" name="sc_'+x[0]+'"'+(sc[x[0]]?' checked':'')+'><span>'+x[1]+'</span></label>';}).join('');
  var measured='<div class="settings-fields">'+pfField('Consumo a riposo (kcal)','<input name="rmr" type="number" step="10" inputmode="numeric" value="'+esc(rm.v||'')+'">')+pfField('Peso all’esame (kg)','<input name="rmrW" type="number" step="0.1" value="'+esc(rm.w||'')+'">')+pfField('Data dell’esame','<input name="rmrD" type="date" value="'+esc(rm.date||'')+'">')+'</div><p class="pf-section-copy">Sostituisce la formula del solo riposo, non il consumo totale.</p>';
  return '<form id="prof-form" class="stack">'+pfSection('I dati di base','Questi dati servono alla stima iniziale del consumo.',basics)+pfSection('Condizioni da considerare','Seleziona solo le voci che ti riguardano. Determinano se il piano automatico è applicabile.','<div class="pf-check-grid">'+scope+'</div>'+pfMore('Come vengono usate queste informazioni','<p>In queste situazioni, sotto i 18 anni o con BMI sotto 18,5, restano disponibili diario, grafici e un piano manuale o indicato da un professionista.</p>'))+pfMore('Hai una misura del consumo a riposo?',measured,rm.v>0)+pfMore('Formato delle etichette alimentari',pfField('Convenzione delle etichette','<select name="labelConv">'+opts({ue:'Unione Europea',usa:'Stati Uniti'},p.labelConv==='usa'?'usa':'ue')+'</select>','Serve al confronto tra calorie e macro quando registri fibre o polioli.'))+'<div class="pf-save-row"><button type="submit" class="btn fit">Salva i dati personali</button><span class="muted small" id="prof-msg" role="status">'+esc(state.profMsg||'')+'</span></div></form>';
}

function jobsHTML(){
  var js=((planDoc()||{}).jobs||[]).slice().sort(function(a,b){return a.from<b.from?-1:1;}),current=null;js.forEach(function(j){if(j.from<=todayStr())current=j;});
  function jobCard(j){var days=j.days||[],hours=days.length?days.length*j.hours:j.hoursWeek||0;return '<div class="pl-it'+(j===current?' cur':'')+'"><div class="pl-top"><span class="pl-t">'+esc((GJM.JOB[j.type]||{}).nome||j.type)+'</span><span class="pl-b">'+(j===current?'Attuale':j.from>todayStr()?'Programmato':'Precedente')+'</span></div><div class="pl-v">'+(days.length?days.length+' giorni × '+fmt(j.hours,1)+' ore':fmt(hours,hours%1?1:0)+' ore a settimana')+'</div><small class="pl-s">'+alD('Dal',j.from)+(days.length?' · '+days.map(function(d){return cap(WD[d]);}).join(', '):' · giorni non specificati')+'</small><div class="pl-act"><button type="button" class="linkbtn small" data-pa="job-del" data-from="'+j.from+'" data-type="'+esc(j.type)+'">Rimuovi periodo</button></div></div>';}
  var h=current?jobCard(current):'<p class="pl-empty">Nessun lavoro impostato: il lavoro non aggiunge energia al calcolo.</p>',others=js.filter(function(j){return j!==current;});if(others.length)h+=pfMore('Altri periodi di lavoro',others.map(jobCard).join(''));
  var days=current&&current.days||[],type=current&&current.type||'non_so';
  var form='<div class="settings-fields" id="job-new">'+pfField('Da quando vale','<input name="from" type="date" value="'+todayStr()+'">')+pfField('Attività lavorativa','<select name="type">'+opts(Object.keys(GJM.JOB).reduce(function(a,k){a[k]=GJM.JOB[k].nome;return a;},{}),type)+'</select>')+pfField('Ore per giornata lavorativa','<input name="hd" type="number" min="0" max="16" step="0.5" value="'+esc(days.length?current.hours:'')+'">','Indica poi i giorni della settimana.')+pfMore('Non hai giorni fissi? Usa le ore settimanali',pfField('Ore totali a settimana','<input name="hw" type="number" min="0" max="80" step="1" value="'+esc(current&&!days.length?current.hoursWeek||'':'')+'">','Lascia i giorni non selezionati per usare questo totale.'))+'</div><div class="ped-days pf-workdays"><span>Giorni in cui lavori</span>'+WD.map(function(d,i){return '<label class="ped-chk"><input type="checkbox" name="jd'+i+'"'+(days.indexOf(i)>=0?' checked':'')+'><span>'+cap(d)+'</span></label>';}).join('')+'</div><div class="pf-save-row"><button type="button" class="btn fit" data-pa="job-add">Salva questo periodo</button><span class="muted small" id="job-msg" role="status"></span></div>';
  return h+pfSection(current?'Cambia il lavoro o i turni':'Imposta il tuo lavoro','Il calendario resta valido finché non aggiungi un nuovo periodo.',form)+pfMore('Come viene usato nel calcolo','<p>Il cammino al lavoro è già nei passi. Qui conta la postura o lo sforzo aggiuntivo. Un nuovo periodo modifica il calendario dalla data scelta e conserva quello precedente per lo storico.</p>');
}

function eventsHTML(){
  var es=((planDoc()||{}).events||[]).slice().sort(function(a,b){return a.from<b.from?1:-1;});
  var h=es.length?'<div class="pl-list">'+es.map(function(e){return plItem({t:esc(cap(EV_KIND[e.kind]||e.kind)),v:fmtDay(e.from)+(e.to?' – '+fmtDay(e.to):''),s:e.label?esc(e.label):'',act:'<button type="button" class="linkbtn small" data-pa="ev-del" data-id="'+esc(e.id||e.from+e.kind)+'">Rimuovi evento</button>'});}).join('')+'</div>':'<p class="pl-empty">Non hai registrato eventi.</p>';
  var scelte=Object.assign({},EV_KIND);if(profileDoc().sex==='M')delete scelte.ciclo;
  var select='<select name="kind">'+opts(scelte,'lavoro')+'</select>';
  return h+pfSection('Registra un cambiamento','Segna ciò che può cambiare la tua routine o rendere meno leggibile il peso.','<div class="settings-fields" id="ev-new">'+pfField('Che cosa è cambiato?',select)+pfField('Data di inizio','<input name="from" type="date" value="'+todayStr()+'">')+pfField('Data di fine (facoltativa)','<input name="to" type="date">','Per ferie, viaggi e malattia.')+pfField('Una nota per ricordarlo','<input name="label" type="text" maxlength="60" placeholder="Facoltativa">')+'</div><div class="pf-save-row"><button type="button" class="btn fit" data-pa="ev-add">Salva l’evento</button><span class="muted small" id="ev-msg" role="status"></span></div>')+pfMore('Quale effetto ha sul percorso?','<p>Ciclo mestruale: segna il primo giorno. Nei giorni attorno il corpo trattiene acqua, quindi la bilancia conta un po’ meno e la data non salta.</p><p>I cambiamenti duraturi fanno ripartire la calibrazione dai dati successivi all’evento. Ferie, viaggio e malattia sono eccezioni brevi: quei giorni pesano meno, senza azzerare il percorso.</p>');
}

function profileSupLabel(s){var l=s&&s.label||{};return '<div class="settings-fields">'+pfField('Quantità di una porzione','<input name="lq" type="number" step="0.1" min="0" value="'+esc(l.qty!=null?l.qty:'')+'" placeholder="es. 30">')+pfField('Unità della porzione','<select name="lu">'+opts({g:'g',ml:'ml',capsule:'capsule',mg:'mg'},l.unit||'g')+'</select>')+pfField('Calorie per porzione','<input name="lk" type="number" step="1" min="0" value="'+esc(l.kcal!=null?l.kcal:'')+'">')+pfField('Proteine per porzione (g)','<input name="lp" type="number" step="0.1" min="0" value="'+esc(l.p!=null?l.p:'')+'">')+pfField('Carboidrati per porzione (g)','<input name="lc" type="number" step="0.1" min="0" value="'+esc(l.c!=null?l.c:'')+'">')+pfField('Grassi per porzione (g)','<input name="lf" type="number" step="0.1" min="0" value="'+esc(l.f!=null?l.f:'')+'">')+'</div>';}
function suppHTML(){
  var ss=(planDoc()||{}).supplements||[];
  var h=ss.length?ss.map(function(s,i){var evs=(s.events||[]).slice().sort(function(a,b){return a.date<b.date?-1:1;}),last=evs[evs.length-1],inf=GJM.supp.info(s),nut=inf.nutrients;
    var inDiary=nut&&nut.kcal>0&&(state.days.get(todayStr())||{}).meals&&state.days.get(todayStr()).meals.some(function(m){return m.srcKey==='sup:'+s.id+':'+todayStr();});
    var detail='<dl class="p2-sup-dl"><dt>Energia e nutrienti</dt><dd>'+esc(inf.energia)+'</dd><dt>Effetti considerati</dt><dd>'+esc(inf.effetto)+'</dd><dt>Stima personale</dt><dd>'+esc(inf.nonNoto)+'</dd><dt>Nel calcolo</dt><dd>'+esc(inf.calcolo)+'</dd></dl>';
    var change='<div class="ped-act pf-sup-event"><div class="settings-fields">'+pfField('Che cosa vuoi registrare?','<select name="t">'+opts(SUP_EV,'variazione')+'</select>')+pfField('Data','<input name="d" type="date" value="'+todayStr()+'">')+pfField('Dose ('+esc(s.unit||'g')+')','<input name="q" type="number" step="0.1" placeholder="Facoltativa">')+'</div><button type="button" class="btn fit small" data-pa="sup-ev" data-i="'+i+'">Registra il cambiamento</button></div>';
    var edit='<div data-supedit="'+i+'"><div class="settings-fields">'+pfField('Nome del prodotto','<input name="name" type="text" maxlength="40" value="'+esc(s.name||'')+'">')+pfField('Ingrediente principale','<input name="ing" type="text" maxlength="40" value="'+esc(s.ingredient||'')+'">')+pfField('Unità della dose','<select name="unit">'+opts({g:'g',mg:'mg',capsule:'capsule',ml:'ml'},s.unit||'g')+'</select>')+'</div>'+profileSupLabel(s)+'</div><div class="pf-save-row"><button type="button" class="btn fit small" data-pa="sup-edit" data-i="'+i+'">Salva prodotto</button><span class="muted small" data-supmsg="'+i+'"></span></div>';
    return '<div class="p2-sup" data-sup="'+i+'"><div class="pf-sup-heading"><div><h3>'+esc(s.name||'Integratore')+'</h3><span>'+esc(s.ingredient||inf.catNome)+'</span></div><span class="pf-active-badge">'+(!last?'Da completare':inf.attivo?'In uso':'Sospeso')+'</span></div><div class="pf-sup-dose">'+(last&&last.dose?fmt(last.dose,1)+' '+esc(s.unit||'g'):'Dose non indicata')+(last&&last.freq?' <small>'+esc(last.freq)+'</small>':'')+'</div><p class="pf-section-copy">'+esc(inf.registrato)+'</p>'+(nut&&nut.kcal>0?(inDiary?'<p class="p2-note">Già aggiunto al diario di oggi.</p>':'<button type="button" class="btn ghost fit small" data-pa="sup-diary" data-i="'+i+'">Aggiungi una dose al diario di oggi</button>'):'')+pfMore('Registra un cambiamento',change)+pfMore('Assunzioni e cambiamenti registrati','<ul class="p2-evl">'+evs.map(function(e){return '<li><b>'+esc(SUP_EV[e.type]||e.type)+'</b> · '+fmtShort(e.date)+(e.dose?' · '+fmt(e.dose,1)+' '+esc(s.unit||'g'):'')+'</li>';}).join('')+'</ul>')+pfMore('Come viene considerato nel calcolo',detail)+pfMore('Modifica prodotto ed etichetta',edit)+'<button type="button" class="linkbtn small pf-remove" data-pa="sup-del" data-i="'+i+'">Rimuovi integratore</button></div>';
  }).join(''):'<p class="pl-empty">Nessun integratore registrato.</p>';
  var form='<div id="sup-new"><div class="settings-fields">'+pfField('Nome del prodotto','<input name="name" type="text" maxlength="40" placeholder="es. Creatina">')+pfField('Ingrediente principale (facoltativo)','<input name="ing" type="text" maxlength="40">')+pfField('Dose assunta','<input name="dose" type="number" step="0.1">')+pfField('Unità della dose','<select name="unit">'+opts({g:'g',mg:'mg',capsule:'capsule',ml:'ml'},'g')+'</select>')+pfField('Frequenza (facoltativa)','<input name="freq" type="text" maxlength="30" placeholder="es. al giorno">')+pfField('Data di inizio','<input name="from" type="date" value="'+todayStr()+'">')+'</div><label class="ped-chk pf-check-card"><input type="checkbox" name="load"><span>Ho iniziato con una fase di carico</span></label>'+pfMore('Valori nutrizionali dell’etichetta (facoltativi)','<p class="pf-section-copy">Inserisci i valori per una porzione dell’etichetta, che può essere diversa dalla dose assunta.</p>'+profileSupLabel(null))+'</div><div class="pf-save-row"><button type="button" class="btn fit" data-pa="sup-add">Salva integratore</button><span class="muted small" id="sup-msg" role="status"></span></div>';
  return h+pfSection('Aggiungi un integratore','Registra ciò che assumi e quando hai iniziato.',form)+pfMore('Come vengono usati questi dati','<p>Avvio, carico, variazioni di dose, sospensione e ripresa restano nel percorso. La creatina segnala una transizione del peso senza sottrarre acqua inventata. Caffeina, termogenici e vitamine non aumentano il consumo stimato. I prodotti con calorie contano quando li aggiungi al diario, secondo etichetta e dose, senza duplicarli.</p>');
}

var PROFILE_ROWS={piano:{g:'Il tuo piano',t:'Il piano che stai seguendo',s:'Calorie, macro e data di attivazione'},modifica:{g:'Il tuo piano',t:'Modifica obiettivi e piano',s:'Una guida con anteprima prima di salvare'},tu:{g:'Profilo e routine',t:'Dati personali',s:'Nome, misure e condizioni da considerare'},lavoro:{g:'Profilo e routine',t:'Lavoro e turni',s:'Attività, giorni e ore di lavoro'},eventi:{g:'Profilo e routine',t:'Eventi del percorso',s:'Cambiamenti di routine, ferie o altri eventi'},integratori:{g:'Profilo e routine',t:'Integratori',s:'Prodotti, dosi e cambiamenti nel tempo'},storia:{g:'Archivio',t:'Piani precedenti e programmati',s:'Consulta o ripristina una configurazione'},passi:{g:'Archivio',t:'Dati dei passi',s:'Controlla il significato dei dati importati'},hevy:{g:'Archivio',t:'Copertura degli allenamenti',s:'Periodi compresi nei file Hevy'},conferma:{g:'Archivio',t:'Giornate da confermare',s:'Controlla le calorie importate'},migrazione:{g:'Archivio',t:'Dati del vecchio sito',s:'Importazione e recupero delle impostazioni'}};
PF_ROWS.forEach(function(r){var x=PROFILE_ROWS[r.id];if(x){r.g=x.g;r.t=x.t;r.sub=x.s;}});
PF_ROWS[1].v=function(){return state.ped?'In modifica':'';};
PF_ROWS.filter(function(r){return r.id==='storia';})[0].show=function(){return planVersions().length>1;};
PF_ROWS.filter(function(r){return r.id==='lavoro';})[0].v=function(){var j=null;((planDoc()||{}).jobs||[]).forEach(function(x){if(x.from<=todayStr()&&(!j||j.from<=x.from))j=x;});return j?j.days&&j.days.length?j.days.length+' giorni · '+fmt(j.hours,1)+' h':fmt(j.hoursWeek||0,0)+' h/settimana':'Da impostare';};
PF_ROWS.filter(function(r){return r.id==='eventi'||r.id==='integratori';}).forEach(function(r){var key=r.id==='eventi'?'events':'supplements',noun=r.id==='eventi'?'evento':'prodotto',plural=r.id==='eventi'?'eventi':'prodotti';r.v=function(){var n=((planDoc()||{})[key]||[]).length;return n?n+' '+(n===1?noun:plural):'Nessuno';};});


/* Profile navigation, one-topic editor and confirmation-aware save feedback. */
var ProfileUX={view:'journey',active:null,records:{},seq:0,closing:0,observer:null};
function profileRecord(id){return ProfileUX.records[id]||(ProfileUX.records[id]={state:'clean',dirty:false,rev:0,submitted:false,pending:0,serial:0,paths:{},seq:0,scroll:0});}
function profileText(el,text){if(el&&el.textContent!==text)el.textContent=text;}
function profileRow(id){return PF_ROWS.filter(function(r){return r.id===id;})[0];}
function profileCurrentJob(){var j=null;((planDoc()||{}).jobs||[]).forEach(function(x){if(x.from<=todayStr()&&(!j||j.from<=x.from))j=x;});return j;}
function profileCompactNumber(n){return fmt(n,Math.abs(n-Math.round(n))>.001?1:0);}
function profileWorkDays(days){var list=(days||[]).slice().sort(function(a,b){return a-b;});if(!list.length)return '';if(list.length===7)return 'tutti i giorni';var ranges=[],run=[list[0]];for(var i=1;i<list.length;i++){if(list[i]===list[i-1]+1)run.push(list[i]);else{ranges.push(run);run=[list[i]];}}ranges.push(run);if(ranges.length>1&&list[0]===0&&list[list.length-1]===6){var first=ranges.shift(),last=ranges.pop();ranges.unshift(last.concat(first));}return ranges.map(function(x){return x.length>2?WD[x[0]]+'–'+WD[x[x.length-1]]:x.map(function(d){return WD[d];}).join(', ');}).join(', ');}
function profileSummary(id){
  var p=profileDoc(),v=activeVersion();
  if(id==='tu')return [p.age?p.age+' anni':null,p.heightCm?profileCompactNumber(p.heightCm)+' cm':null].filter(Boolean).join(' · ')||'Completa i dati di base';
  if(id==='modifica'){var z=state.E&&state.E.plan&&state.E.plan.active;return v?(z&&z.kcal?fmt(z.kcal,0)+' kcal al giorno · ':'')+profilePhase(v.goal&&v.goal.phase):'Crea il tuo primo piano';}
  if(id==='lavoro'){var j=profileCurrentJob();if(!j)return 'Nessun lavoro impostato';if(j.days&&j.days.length)return profileCompactNumber(j.days.length*j.hours)+' h/settimana · '+profileWorkDays(j.days);return profileCompactNumber(j.hoursWeek||0)+' h/settimana · giorni variabili';}
  if(id==='integratori'){var ss=(planDoc()||{}).supplements||[],names=ss.filter(function(s){return GJM.supp.info(s).attivo;}).map(function(s){return s.name||'Integratore';});return names.length?names.slice(0,2).join(' · ')+(names.length>2?' e altri '+(names.length-2):''):ss.length?'Nessun prodotto attualmente in uso':'Nessun integratore registrato';}
  if(id==='eventi'){var es=((planDoc()||{}).events||[]).slice().sort(function(a,b){return a.from<b.from?1:-1;});return es.length?cap(EV_KIND[es[0].kind]||es[0].kind)+' · '+fmtDay(es[0].from):'Nessun evento registrato';}
  var r=profileRow(id);return r&&r.v?r.v():'';
}

function buildProfile(){
  var sec=$('#tab-dati'),box=$('#plan-box');if(!sec||!box||sec.dataset.pf)return;sec.dataset.pf='seven';sec.setAttribute('data-ib-keep','');
  var setPanel=box.closest('.panel'),acct=$('#acct-out').closest('.panel'),hevy=$('#hevy-panel'),legacy=$('#sync-btn')&&$('#sync-btn').closest('.panel'),backup=Array.prototype.filter.call(sec.querySelectorAll('.panel'),function(p){return !!p.querySelector('#bk-down');})[0];
  var lead=sec.querySelector('.area-lead');if(lead)lead.remove();
  var nav=document.createElement('div');nav.className='profile-navigation';nav.innerHTML='<div class="segbar profile-switch" role="tablist" aria-label="Sezioni del profilo"><button type="button" role="tab" id="profile-tab-journey" data-profile-view="journey" aria-controls="profile-journey-panel" aria-selected="true" tabindex="0">Il mio percorso</button><button type="button" role="tab" id="profile-tab-notices" data-profile-view="notices" aria-controls="profile-notices-panel" aria-selected="false" tabindex="-1">Avvisi <span class="notice-count" hidden></span></button><button type="button" role="tab" id="profile-tab-settings" data-profile-view="settings" aria-controls="profile-settings-panel" aria-selected="false" tabindex="-1">Impostazioni</button></div><button type="button" class="profile-help" data-profile-help><span aria-hidden="true">?</span> Come funziona</button>';
  var old=sec.querySelector(':scope > .segbar');if(old)old.replaceWith(nav);else sec.insertBefore(nav,setPanel);
  var notice=document.createElement('div');notice.id='profile-notice';notice.className='profile-notice';notice.hidden=true;notice.innerHTML='<span role="status" aria-live="polite"></span><button type="button" class="linkbtn small" data-profile-resume>Apri</button>';sec.insertBefore(notice,setPanel);
  setPanel.classList.add('pf-settings');box.innerHTML='<section id="profile-journey-panel" class="profile-view" role="tabpanel" aria-labelledby="profile-tab-journey"><div class="panel pf-card" id="pf-card"></div><div id="profile-current-plan"></div></section><section id="profile-notices-panel" class="profile-view" role="tabpanel" aria-labelledby="profile-tab-notices" hidden><div id="notices-body"></div></section><section id="profile-settings-panel" class="profile-view" role="tabpanel" aria-labelledby="profile-tab-settings" hidden><div class="profile-settings-intro"><h2>Le tue impostazioni</h2><p>Apri una voce per vedere e modificare i tuoi dati.</p></div><div id="profile-settings-menu"></div></section>';
  var groups={},menu=$('#profile-settings-menu'),advanced=document.createElement('details');advanced.className='profile-archive';advanced.id='profile-advanced';advanced.innerHTML='<summary><span><b>Archivio e dettagli dei dati</b><small>Piani precedenti, dati importati e controlli</small></span></summary><div class="profile-archive-body"></div>';
  PF_ROWS.forEach(function(r){
    var d=document.createElement(r.id==='piano'?'section':'details');d.className='pf-row'+(r.id==='piano'?' pf-plan-card':' profile-menu-row');d.id='pf-'+r.id;d.dataset.ibt=r.t;
    if(r.id==='piano'){d.open=true;d.innerHTML='<header class="profile-plan-heading">'+pfIcon(r.ic,r.c)+'<div><h2>Il tuo piano attivo</h2><span>Calorie, macro e obiettivo della fase</span></div><span id="pfv-piano" hidden></span></header><div class="pf-body"></div>';$('#profile-current-plan').appendChild(d);return;}
    d.dataset.profileEditor=r.id;d.innerHTML='<summary>'+pfIcon(r.ic,r.c)+'<span class="pf-summary-copy"><span class="pf-t">'+esc(r.id==='modifica'?'Obiettivi e piano':r.t)+'</span><span class="pf-v" id="pfv-'+r.id+'"></span><small class="pf-sub">'+esc(r.sub||'')+'</small></span><span class="profile-draft-badge" hidden>Bozza</span><span class="pf-chev" aria-hidden="true">›</span></summary><div class="pf-body"></div>';
    d.addEventListener('toggle',function(){if(d.open&&(!ProfileUX.active||ProfileUX.active.node!==d))profileOpen(r.id);});
    if(r.g==='Archivio')advanced.lastElementChild.appendChild(d);else{var group=r.id==='modifica'?'Piano e obiettivi':'Profilo e routine';if(!groups[group]){var g=document.createElement('div');g.className='profile-menu-group';g.innerHTML='<h3>'+group+'</h3><div class="pf-list"></div>';menu.appendChild(g);groups[group]=g.lastElementChild;}groups[group].appendChild(d);}
  });
  menu.appendChild(advanced);var dc=$('#dati-count');if(dc)advanced.lastElementChild.appendChild(dc);var unsaved=$('#unsaved-panel');if(unsaved)menu.insertBefore(unsaved,menu.firstChild);
  var tools=document.createElement('div');tools.className='profile-menu-group';tools.innerHTML='<h3>Dati e account</h3><div class="pf-list"></div>';menu.appendChild(tools);
  function tool(panel,id,title,copy,ic,color,archive){if(!panel)return;var d=document.createElement('details');d.id='profile-tool-'+id;d.className='profile-tool profile-menu-row';d.dataset.profileTool=id;d.dataset.ibt=title;d.dataset.desc=copy+'.';d.innerHTML='<summary>'+pfIcon(ic,color)+'<span class="pf-summary-copy"><span class="pf-t">'+title+'</span><small class="pf-sub">'+copy+'</small></span><span class="pf-chev" aria-hidden="true">›</span></summary><div class="profile-tool-body"></div>';panel.classList.add('pf-panel');d.lastElementChild.appendChild(panel);(archive?advanced.lastElementChild:tools.lastElementChild).appendChild(d);d.addEventListener('toggle',function(){if(d.open&&(!ProfileUX.active||ProfileUX.active.node!==d))profileOpen('tool:'+id);});}
  tool($('#peso-panel'),'peso','Peso e promemoria','Un avviso per pesarti e il peso che arriva da solo','bell','#0A84FF');tool($('#aspetto-panel'),'aspetto','Aspetto','Tema chiaro o scuro, vista semplice','look','#BF8AFF');tool(hevy,'import','Importa gli allenamenti','Carica o aggiorna i dati da Hevy','up','#BF8AFF');tool(backup,'backup','Backup ed esportazioni','Conserva o ripristina il tuo percorso','shield','#75CBE6');tool(acct,'account','Account','Accesso e indirizzo email','user','#98A9AF');tool(legacy,'legacy','Importa dal vecchio sito','Recupera i dati della versione precedente','up','#98A9AF',true);
  var dialog=document.createElement('dialog');dialog.id='profile-dialog';dialog.className='profile-modal';dialog.setAttribute('aria-labelledby','profile-dialog-title');dialog.setAttribute('aria-describedby','profile-dialog-description');dialog.innerHTML='<div class="profile-modal-inner"><header class="profile-modal-head"><div><span class="profile-eyebrow">LE TUE IMPOSTAZIONI</span><h2 id="profile-dialog-title" tabindex="-1"></h2><p id="profile-dialog-description"></p></div><button type="button" class="profile-modal-close" data-profile-close aria-label="Chiudi la modifica">×</button></header><div class="profile-modal-body"></div><footer class="profile-modal-foot"><div id="profile-save-status" role="status" aria-live="polite" aria-atomic="true"></div><div class="profile-modal-actions"><button type="button" class="btn ghost fit" data-profile-discard>Annulla</button><button type="button" class="btn ghost fit" data-profile-prev hidden>Indietro</button><button type="button" class="btn fit" data-profile-commit>Salva</button></div></footer></div>';
  box.appendChild(dialog);dialog.addEventListener('cancel',function(e){e.preventDefault();profileClose();});dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)profileClose();}});
  dialog.addEventListener('keydown',function(e){if(e.key!=='Tab')return;var list=Array.prototype.filter.call(dialog.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]'),function(x){return !x.disabled&&x.getClientRects().length;});if(!list.length)return;var first=list[0],last=list[list.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('#profile-dialog-title'))){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
  bindPlan(box);profileSetView('journey');try{renderNotices(false);}catch(e){}
  if(window.visualViewport){var fit=function(){dialog.style.setProperty('--profile-vh',window.visualViewport.height+'px');dialog.style.setProperty('--profile-vtop',window.visualViewport.offsetTop+'px');};window.visualViewport.addEventListener('resize',fit);window.visualViewport.addEventListener('scroll',fit);fit();}
}

function profileSetView(view,focus){
  ProfileUX.view=view==='settings'||view==='notices'?view:'journey';['journey','notices','settings'].forEach(function(k){var b=$('#profile-tab-'+k),p=$('#profile-'+k+'-panel'),on=k===ProfileUX.view;if(p)p.hidden=!on;if(b){b.setAttribute('aria-selected',on?'true':'false');b.tabIndex=on?0:-1;if(focus&&on)b.focus();}});var nav=$('#tab-dati .profile-switch');if(nav)nav.dataset.view=ProfileUX.view;
  /* aprire gli avvisi li segna come visti: il numero sull'icona resta solo per le cose da fare */
  if(ProfileUX.view==='notices'){try{renderNotices(true);}catch(e){}}
}
function profileReveal(el){var row=el&&el.closest('.profile-menu-row');if(row){profileSetView('settings');profileOpen(row.dataset.profileEditor||'tool:'+row.dataset.profileTool);return;}for(var p=el&&el.parentElement;p&&p.id!=='tab-dati';p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}
function profileRestoreRow(){var a=ProfileUX.active;if(!a)return;a.record.scroll=$('#profile-dialog .profile-modal-body').scrollTop;a.node.classList.remove('profile-modal-row');a.node.querySelectorAll('.profile-managed-save').forEach(function(b){b.classList.remove('profile-managed-save');});a.node.open=false;if(a.placeholder.parentNode)a.placeholder.parentNode.insertBefore(a.node,a.placeholder);a.placeholder.remove();ProfileUX.active=null;if(ProfileUX.observer){ProfileUX.observer.disconnect();ProfileUX.observer=null;}}
function profileOpen(id,trigger){
  var dialog=$('#profile-dialog'),node=id.indexOf('tool:')===0?$('#profile-tool-'+id.slice(5)):$('#pf-'+id),r=profileRow(id);if(!dialog||!node)return;if(ProfileUX.active&&ProfileUX.active.id===id)return;
  if(ProfileUX.closing){clearTimeout(ProfileUX.closing);ProfileUX.closing=0;dialog.classList.remove('is-closing');}if(ProfileUX.active)profileRestoreRow();
  var rec=profileRecord(id);if(id==='modifica'&&!state.ped){state.pedMsg='';pedOpen();rec.dirty=true;rec.state='draft';rec.submitted=false;}
  if(r&&(node.dataset.fresh!=='1'||id==='modifica'))pfBody(r);
  var ph=document.createComment('profile editor');node.parentNode.insertBefore(ph,node);ProfileUX.active={id:id,node:node,record:rec,placeholder:ph,trigger:trigger||document.activeElement};
  node.classList.add('profile-modal-row');node.hidden=false;node.open=true;$('#profile-dialog .profile-modal-body').appendChild(node);
  profileText($('#profile-dialog-title'),id==='modifica'?'Modifica il piano':node.dataset.ibt||'Impostazioni');profileText($('#profile-dialog-description'),id==='modifica'?'Una guida con anteprima prima del salvataggio.':r&&r.sub||node.dataset.desc||'Gestisci i dati del tuo account.');
  document.documentElement.classList.add('profile-modal-open');if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');}$('#profile-dialog .profile-modal-body').scrollTop=rec.scroll||0;
  profileObserve();profilePaint();try{$('#profile-dialog-title').focus({preventScroll:true});}catch(e){}
}
function profileClose(discard){
  var dialog=$('#profile-dialog'),a=ProfileUX.active;if(!dialog||!a||ProfileUX.closing)return;
  if(discard){if(a.id==='modifica'){state.ped=null;state.pedMsg='';}a.node.dataset.fresh='';a.record.dirty=false;if(!a.record.pending&&a.record.state!=='queued')a.record.state='clean';}
  function finish(){ProfileUX.closing=0;var trigger=a.trigger;profileRestoreRow();if(dialog.close)dialog.close();else dialog.removeAttribute('open');dialog.classList.remove('is-closing');document.documentElement.classList.remove('profile-modal-open');profilePaint();if(trigger&&document.contains(trigger)&&trigger.getClientRects().length)try{trigger.focus({preventScroll:true});}catch(e){}else{var b=$('#profile-tab-'+ProfileUX.view);if(b)b.focus();}}
  if(RM)finish();else{dialog.classList.add('is-closing');ProfileUX.closing=setTimeout(finish,170);}
}
function profileObserve(){if(ProfileUX.observer)ProfileUX.observer.disconnect();if(!ProfileUX.active||typeof MutationObserver==='undefined')return;ProfileUX.observer=new MutationObserver(function(){profileSyncFooter();});ProfileUX.observer.observe(ProfileUX.active.node,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});}
function pfBody(r){profileSourceBody(r);var node=$('#pf-'+r.id);if(!node)return;node.querySelector('.pf-body')._result=null;if(r.id==='integratori'){var fs=Array.prototype.filter.call(node.querySelectorAll('fieldset.pf-fieldset'),function(x){return x.querySelector('#sup-new');})[0];if(fs){var d=document.createElement('details');d.className='more pf-more profile-add-supp';d.innerHTML='<summary>Aggiungi un integratore</summary><div class="in"></div>';while(fs.children.length){var child=fs.firstElementChild;if(child.tagName==='LEGEND'||child.classList.contains('pf-section-copy'))child.remove();else d.lastElementChild.appendChild(child);}if(!((planDoc()||{}).supplements||[]).length)d.open=true;fs.replaceWith(d);}}
  if(ProfileUX.active&&ProfileUX.active.node===node){profileObserve();profilePaint();}
}
function pedRender(){profileSourcePedRender();if(ProfileUX.active&&ProfileUX.active.id==='modifica'){profileObserve();profileSyncFooter();}}
function renderSettings(){profileSourceSettings();PF_ROWS.forEach(function(r){if(r.id==='piano')return;var node=$('#pf-'+r.id),value=$('#pfv-'+r.id);if(!node)return;var text='';try{text=profileSummary(r.id);}catch(e){}profileText(value,text);var sub=node.querySelector(':scope > summary .pf-sub');if(sub)sub.hidden=!!text;var badge=node.querySelector('.profile-draft-badge');if(badge)badge.hidden=!profileRecord(r.id).dirty;});profilePaint();}

function profileStatusText(rec){
  if(rec.state==='error')return rec.error||'Salvataggio non riuscito. Rivedi i dati e riprova.';
  if(rec.state==='queued'||rec.state==='waiting')return rec.persisted===false?'Non ancora sincronizzato: tieni aperta questa pagina.':'In attesa di sincronizzazione. L’app riprova automaticamente.';
  if(rec.state==='saving')return 'Salvataggio in corso…';
  if(rec.state==='preview')return 'Anteprima: queste modifiche non vengono salvate.';
  if(rec.dirty)return 'Bozza · modifiche non ancora salvate';
  if(rec.state==='saved')return 'Salvato e sincronizzato';
  return 'Dati attuali';
}
function profilePaint(){
  var a=ProfileUX.active;if(a){var rec=a.record,st=$('#profile-save-status');profileText(st,profileStatusText(rec));st.dataset.state=rec.state==='clean'&&rec.dirty?'draft':rec.state;
    ['#prof-msg','#job-msg','#ev-msg','#sup-msg'].forEach(function(id){var e=a.node.querySelector(id);if(e&&/salvat|sincronizz|versione/i.test(e.textContent))profileText(e,profileStatusText(rec));});
    if(a.id==='modifica'&&!state.ped&&rec.submitted){var body=a.node.querySelector('.pf-body'),html='<div class="profile-save-result" data-state="'+rec.state+'"><span class="profile-result-mark" aria-hidden="true">'+(rec.state==='saved'?'✓':rec.state==='error'?'!':'↗')+'</span><h3>'+(rec.state==='saved'?'Piano salvato':rec.state==='error'?'Il piano richiede attenzione':rec.state==='preview'?'Anteprima del piano':'Aggiornamento in corso')+'</h3><p>'+esc(profileStatusText(rec))+'</p></div>';if(body._result!==html){body._result=html;body.innerHTML=html;}}
    profileSyncFooter();
  }
  var chosen=null;Object.keys(ProfileUX.records).forEach(function(k){var r=ProfileUX.records[k];if((r.dirty||r.state!=='clean')&&(!chosen||r.seq>chosen.rec.seq))chosen={id:k,rec:r};});var notice=$('#profile-notice');if(notice){notice.hidden=!chosen;if(chosen){notice.dataset.state=chosen.rec.state;profileText(notice.querySelector('[role=status]'),profileStatusText(chosen.rec));notice.querySelector('button').dataset.profileResume=chosen.id;profileText(notice.querySelector('button'),chosen.rec.dirty?'Riprendi':'Dettagli');}}
}
function profileSourceButton(){var a=ProfileUX.active;if(!a)return null;var n=a.node;if(a.id==='tu')return n.querySelector('button[type=submit]');if(a.id==='modifica')return state.ped?n.querySelector('[data-pa=ped-save]'):null;var keys={lavoro:'job-add',eventi:'ev-add',passi:'sem-add'};if(keys[a.id])return n.querySelector('[data-pa="'+keys[a.id]+'"]');if(a.id==='integratori'&&a.record.suppKey){var k=a.record.suppKey,b=n.querySelector('[data-pa="'+k.pa+'"]'+(k.i!=null?'[data-i="'+k.i+'"]':''));for(var p=b&&b.parentElement;p&&p!==n;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open)return null;return b;}return null;}
function profileSyncFooter(){
  var a=ProfileUX.active;if(!a)return;var rec=a.record,commit=$('[data-profile-commit]'),prev=$('[data-profile-prev]'),cancel=$('[data-profile-discard]'),source=profileSourceButton(),wizard=a.id==='modifica'&&state.ped,stage=wizard?state.ped.uiStep||0:3;
  prev.hidden=!wizard||stage===0;cancel.hidden=a.id==='modifica'&&!state.ped&&rec.submitted&&!(rec.state==='error'&&rec.planDraft);cancel.disabled=rec.pending>0;profileText(cancel,rec.dirty||wizard?'Annulla':'Chiudi');
  a.node.querySelectorAll('.profile-managed-save').forEach(function(x){if(x!==source)x.classList.remove('profile-managed-save');});if(source)source.classList.add('profile-managed-save');
  var text=wizard&&stage<3?'Continua':source?source.textContent.trim():a.id==='integratori'?'Aggiungi integratore':a.id==='modifica'&&rec.state==='error'&&rec.planDraft?'Rivedi la bozza':'Chiudi';profileText(commit,text);
  commit.disabled=wizard&&stage<3?false:!!source&&(!!source.disabled||rec.pending>0||rec.submitted&&!rec.dirty&&(rec.state==='saved'||rec.state==='queued'||rec.state==='waiting'));
  if(a.id.indexOf('tool:')===0||!source&&!wizard&&a.id!=='integratori'&&a.id!=='modifica'){commit.hidden=true;}else commit.hidden=false;
  if(wizard&&stage===3&&source&&source.disabled){var m=a.node.querySelector('#ped-msg');if(m&&m.textContent.trim()){profileText($('#profile-save-status'),m.textContent.trim());$('#profile-save-status').dataset.state='error';}}
}
function profileChanged(target){var a=ProfileUX.active;if(!a||!a.node.contains(target))return;var r=a.record;r.rev++;r.dirty=true;r.seq=++ProfileUX.seq;if(!r.pending)r.state='draft';a.node.querySelectorAll('[aria-invalid=true]').forEach(function(el){el.removeAttribute('aria-invalid');el.removeAttribute('aria-errormessage');if(el.dataset.profileDescription!=null){if(el.dataset.profileDescription)el.setAttribute('aria-describedby',el.dataset.profileDescription);else el.removeAttribute('aria-describedby');delete el.dataset.profileDescription;}});a.node.querySelectorAll('.profile-field-error').forEach(function(el){el.remove();});profileChooseSupplement(target);profilePaint();}
function profileFieldError(el,message){var label=el.closest('label');if(!label)return;el.setAttribute('aria-invalid','true');var hint=label.querySelector('.profile-field-error');if(!hint){hint=document.createElement('small');hint.className='profile-field-error';hint.id='profile-error-'+(ProfileUX.active.id+'-'+(el.name||++ProfileUX.seq)).replace(/[^a-z0-9_-]/gi,'-');label.appendChild(hint);}hint.textContent=message;if(el.dataset.profileDescription==null)el.dataset.profileDescription=el.getAttribute('aria-describedby')||'';el.setAttribute('aria-errormessage',hint.id);el.setAttribute('aria-describedby',[el.dataset.profileDescription,hint.id].filter(Boolean).join(' '));}
function profileChooseSupplement(target){var a=ProfileUX.active;if(!a||a.id!=='integratori')return;var owner=target.closest('.ped-act,[data-supedit],#sup-new'),button=null;if(owner){if(owner.id==='sup-new')button=a.node.querySelector('[data-pa=sup-add]');else if(owner.matches('[data-supedit]'))button=owner.parentElement.querySelector('[data-pa=sup-edit]');else button=owner.querySelector('[data-pa=sup-ev]');}else{var more=target.closest('details.pf-more');if(more&&more.open)button=more.querySelector('[data-pa=sup-add],[data-pa=sup-edit],[data-pa=sup-ev]');}if(button)a.record.suppKey={pa:button.dataset.pa,i:button.dataset.i};}
function profileValidation(){var a=ProfileUX.active;if(!a||a.record.pending)return;var msgs=Array.prototype.map.call(a.node.querySelectorAll('#prof-msg,#job-msg,#ev-msg,#sup-msg,#ped-msg,[data-supmsg]'),function(e){return e.textContent.trim();}).filter(function(s){return s&&(/^Non salv/i.test(s)||!/salvat|sincronizz|confermat|anteprima:/i.test(s));});var error=msgs.join(' ');if(a.id==='modifica'&&state.ped&&state.pedMsg&&/^Non salvato/.test(state.pedMsg))error=state.pedMsg;if(!error)return;a.record.state='error';a.record.error=error;
  var targets=[];if(a.id==='tu'){if(/altezza/i.test(error))targets.push('[name=h]');if(/peso/i.test(error))targets.push('[name=w]');if(/età/i.test(error))targets.push('[name=age]');}else{if(/nome/i.test(error))targets.push('[name=name]');if(/ore/i.test(error))targets.push('[name=hd]');if(/data|inizio|fine/i.test(error))targets.push(a.id==='eventi'?'[name=to],[name=from]':'[name=from]');}
  targets.forEach(function(sel){a.node.querySelectorAll(sel).forEach(function(el){profileFieldError(el,error);});});profilePaint();var first=a.node.querySelector('[aria-invalid=true]');if(first){first.focus();first.scrollIntoView({block:'center',behavior:RM?'auto':'smooth'});}}
function profileCommit(){var a=ProfileUX.active;if(!a)return;if(a.id==='modifica'&&state.ped&&(state.ped.uiStep||0)<3){state.ped.uiStep=(state.ped.uiStep||0)+1;pedRender();$('#profile-dialog .profile-modal-body').scrollTop=0;return;}
  var source=profileSourceButton();if(source){if(source.disabled)return;if(a.id==='modifica')a.record.planDraft=clone(state.ped);source.click();profileValidation();profilePaint();return;}
  if(a.id==='integratori'){var d=a.node.querySelector('.profile-add-supp');if(d){d.open=true;a.record.suppKey={pa:'sup-add'};profileSyncFooter();var field=d.querySelector('input');if(field){field.focus();field.scrollIntoView({block:'center',behavior:RM?'auto':'smooth'});}}return;}
  if(a.id==='modifica'&&a.record.state==='error'&&a.record.planDraft){state.ped=clone(a.record.planDraft);state.pedMsg='';a.record.dirty=true;a.record.state='draft';pfBody(profileRow('modifica'));return;}
  profileClose();
}

/* The existing transport resolves only when Firebase acknowledges a write. */
function saveDoc(path,data){
  var a=ProfileUX.active,tracked=a&&/^(settings\/(piano|main)|days\/)/.test(path),rec=tracked?a.record:null;
  if(!rec)return profileSourceSaveDoc(path,data);
  var rev=rec.rev,serial=++rec.serial;rec.pending++;rec.submitted=true;rec.dirty=false;rec.state=typeof db==='undefined'||!db?'preview':'saving';rec.seq=++ProfileUX.seq;rec.error='';rec.paths[path]=true;rec.savedRev=rev;
  if(window.GJ_sync&&window.GJ_sync.status){var sync=window.GJ_sync.status();rec.persisted=sync.persisted;rec.rejectedBefore=(sync.rejected||[]).map(function(x){return x.id;});}
  profilePaint();var timer=setTimeout(function(){if(rec.pending&&rec.state==='saving'){rec.state='waiting';profilePaint();}},4200),result;
  try{result=profileSourceSaveDoc(path,data);}catch(err){result=Promise.reject(err);}
  Promise.resolve(result).then(function(){clearTimeout(timer);rec.pending--;if(rec.state!=='preview'&&rec.state!=='error'&&rec.pending===0){rec.state=rec.dirty||rec.rev!==rev?'draft':'saved';}profilePaint();},function(err){clearTimeout(timer);rec.pending--;if(err&&err.code==='queued'){if(rec.state!=='error')rec.state='queued';}else{rec.state='error';rec.error=err&&err.code==='restore'?'Modifica sostituita dal ripristino dei dati.':'Salvataggio non riuscito. I dati da recuperare sono in Impostazioni, alla voce Modifiche non salvate.';}profilePaint();});
  return result;
}
function profileSyncStatus(st){if(!st)return;Object.keys(ProfileUX.records).forEach(function(id){var rec=ProfileUX.records[id];if(rec.state!=='queued')return;rec.persisted=st.persisted;var rejected=(st.rejected||[]).some(function(r){return rec.paths[r.path]&&(rec.rejectedBefore||[]).indexOf(r.id)<0;});if(rejected){rec.state='error';rec.error='Il server ha rifiutato la modifica. Puoi recuperarla da Modifiche non salvate.';}else if(!Object.keys(rec.paths).some(function(p){return (st.paths||[]).indexOf(p)>=0;})){rec.state=rec.dirty?'draft':'saved';}});profilePaint();}

document.addEventListener('click',function(e){
  var summary=e.target.closest('#tab-dati .profile-menu-row > summary');if(summary){e.preventDefault();var row=summary.parentElement;profileOpen(row.dataset.profileEditor||'tool:'+row.dataset.profileTool,summary);return;}
  var tab=e.target.closest('[data-profile-view]');if(tab){profileSetView(tab.dataset.profileView);return;}
  if(e.target.closest('[data-profile-help]')){show('regole');return;}
  var resume=e.target.closest('[data-profile-resume]');if(resume){profileOpen(resume.dataset.profileResume,resume);return;}
  var step=e.target.closest('[data-profile-step]');if(step&&state.ped){state.ped.uiStep=Math.max(0,Math.min(3,+step.dataset.profileStep||0));pedRender();if(ProfileUX.active)$('#profile-dialog .profile-modal-body').scrollTop=0;return;}
  var edit=e.target.closest('[data-profile-edit]'),open=e.target.closest('[data-profile-open]');if(edit||open){profileOpen(edit?'modifica':open.dataset.profileOpen,edit||open);return;}
  if(e.target.closest('[data-profile-close]')){profileClose();return;}
  if(e.target.closest('[data-profile-discard]')){profileClose(ProfileUX.active&&ProfileUX.active.record.dirty);return;}
  if(e.target.closest('[data-profile-prev]')&&state.ped){state.ped.uiStep=Math.max(0,(state.ped.uiStep||0)-1);pedRender();$('#profile-dialog .profile-modal-body').scrollTop=0;return;}
  if(e.target.closest('[data-profile-commit]')){profileCommit();return;}
  var a=ProfileUX.active;if(!a||!a.node.contains(e.target))return;
  var path=e.target.closest('[data-path]');if(path)profileChanged(path);
  var action=e.target.closest('[data-pa]');if(action&&action.dataset.pa==='ver-restore'){profileOpen('modifica',action);return;}
  if(action&&action.dataset.pa==='ped-cancel'&&!state.ped){a.record.dirty=false;a.record.state='clean';profileClose();return;}
  if(action&&/^(job-add|ev-add|sup-add|sup-edit|sup-ev|ped-save|sem-add)$/.test(action.dataset.pa)){profileValidation();profilePaint();}
});
document.addEventListener('input',function(e){profileChanged(e.target);});
document.addEventListener('change',function(e){if(e.target.tagName==='SELECT'||e.target.type==='checkbox'||e.target.type==='date')profileChanged(e.target);});
document.addEventListener('focusin',function(e){if(ProfileUX.active&&ProfileUX.active.node.contains(e.target)){profileChooseSupplement(e.target);profileSyncFooter();}});
document.addEventListener('toggle',function(e){if(ProfileUX.active&&ProfileUX.active.node.contains(e.target)){profileChooseSupplement(e.target);profileSyncFooter();}},true);
document.addEventListener('submit',function(e){if(ProfileUX.active&&e.target.id==='prof-form'){profileValidation();profilePaint();}});
document.addEventListener('invalid',function(e){var a=ProfileUX.active;if(!a||!a.node.contains(e.target))return;a.record.state='error';a.record.error='Controlla i campi evidenziati prima di salvare.';profileFieldError(e.target,e.target.validationMessage||'Controlla il valore inserito.');profilePaint();},true);
document.addEventListener('keydown',function(e){var b=e.target.closest('[data-profile-view]');if(!b||['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)<0)return;e.preventDefault();var V=['journey','notices','settings'],i=V.indexOf(b.dataset.profileView);profileSetView(e.key==='Home'?V[0]:e.key==='End'?V[2]:V[(i+(e.key==='ArrowRight'?1:V.length-1))%V.length],true);});

var energyViewCache = { E: null, value: null };
function energyView() {
  if (energyViewCache.E !== state.E) { energyViewCache.E = state.E; energyViewCache.value = GJEnergySummary.build(engineD(), state.E, GJM); }
  return energyViewCache.value || { available: false, history: [] };
}
/* One reporting cutoff per calendar week. Daily reconstructions keep their own date. */
var needWeekCache={source:null,entries:[]};
function needWeekContext(date){
  var from=GJEnergySummary.add(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7)),to=GJEnergySummary.add(from,6);
  var latest=state.E&&state.E.asOf||todayStr(),cutoff=to<latest?to:latest;
  if(needWeekCache.source!==state.E){needWeekCache.source=state.E;needWeekCache.entries=[];}
  var cached=needWeekCache.entries.filter(function(x){return x.from===from;})[0];if(cached)return cached;
  var result={from:from,to:to,cutoff:cutoff,E:null,view:{available:false,history:[]}};
  if(from>latest){result.future=true;return result;}
  try{
    result.E=cutoff===latest?state.E:GJM.engine(engineD(),cutoff);
    result.view=cutoff===latest?energyView():GJEnergySummary.build(engineD(),result.E,GJM);
    result.view=Object.assign({},result.view,{referenceAsOf:cutoff,referenceCurrent:to>=latest});
  }catch(e){result.error=e;}
  needWeekCache.entries.push(result);if(needWeekCache.entries.length>8)needWeekCache.entries.shift();
  return result;
}
/* Browsing a date uses an independent model result; it never replaces state.E or saves a plan. */
var needDateCache={source:null,entries:[]};
function needDateContext(date){
  if(!state.E||date===todayStr())return {date:date,historical:date!==todayStr(),E:state.E,view:energyView()};
  if(needDateCache.source!==state.E){needDateCache.source=state.E;needDateCache.entries=[];}
  var cached=needDateCache.entries.filter(function(x){return x.date===date;})[0];if(cached)return cached;
  var result={date:date,historical:true,E:null,view:{available:false,history:[]}};
  try{var D=engineD();result.E=GJM.engine(D,date);result.view=GJEnergySummary.build(D,result.E,GJM);
    /* il consumo del giorno è lo stesso che mostra Progressi: ricostruito con tutti i dati disponibili oggi */
    var o=state.E.dayOf?state.E.dayOf(date):null;
    if(o&&o.C!=null){result.day=o;result.view=Object.assign({},result.view,{today:Object.assign({},result.view.today||{},{d:date,C:o.C,A:o.A||(result.view.today||{}).A,usable:o.usable,lo:o.lo,hi:o.hi})});}
  }catch(e){result.error=e;}
  needDateCache.entries.push(result);if(needDateCache.entries.length>8)needDateCache.entries.shift();
  return result;
}
function renderHistoricalNeed(date,box){
  var context=needDateContext(date),weekly=needWeekContext(date),E=context.E,h=$('#need-card h2'),why=$('#nc-why');
  if(h)h.textContent='Mantenimento e piano del '+fmtDay(date);
  if(why)why.innerHTML='<p>Il piano e il consumo del giorno seguono il giorno scelto con le frecce. Il mantenimento medio, invece, è un unico riferimento per tutta la settimana da lunedì a domenica.</p><p>Per una settimana conclusa uso la stima aggiornata alla sua domenica; per quella in corso uso la stima aggiornata a oggi. La data di aggiornamento è indicata nel riquadro. Il consumo del singolo giorno è ricostruito con tutti i dati di oggi, come in Progressi: nuove pesate possono ritoccarlo di poco.</p><p>Nuovi dati o correzioni dello storico possono aggiornare il riferimento. Consultare lo storico non modifica il piano.</p>';
  if(context.error){box.innerHTML='<div class="p2-empty"><b>Non riesco a ricostruire questa data.</b><p>'+esc(String(context.error.message||context.error))+'</p></div>';return;}
  if(!E||E.status==='nessun_piano'){box.innerHTML='<div class="p2-empty"><b>Nessun piano in vigore '+ilD(date)+'.</b><p>Non ci sono obiettivi registrati per questa data.</p></div>';return;}
  var td=E.today||{},T=td.target,M=td.macros,B=td.balance,Rs=td.residual,cf=E.confidence||{},tr=E.weight&&E.weight.trend,rows=[];
  if(B&&context.day&&context.day.B!=null&&B.T!=null)B=Object.assign({},B,{expected:context.day.B-(1-GJM.K.TEF)*B.T});
  var note=T?'È quanto prevedeva il piano per '+ilD(date)+', in vigore '+alD('dal',T.from)+'. L’obiettivo alimentare è distinto dal consumo stimato.':'Nessun obiettivo disponibile per questa data.';
  rows.push(p2tile('Obiettivo calorico del giorno',T?kc(T.v):'—',note,{rule:'obiettivo-kcal'}));
  var balance='—',balanceNote='Bilancio del piano non disponibile.';
  if(B&&B.expected!=null){var ex=B.expected;balance=Math.abs(ex)<50?'Equilibrio':'<em>'+(ex>0?'Deficit atteso':'Surplus atteso')+'</em>'+kc(Math.abs(ex));balanceNote='Consumo stimato con le calorie del piano '+fmt(B.expected+B.T,0)+' − obiettivo '+fmt(B.T,0)+' kcal. Il bilancio del diario usa invece le calorie effettivamente confermate.';}
  if(Rs&&Rs.intake!=null)balanceNote+='<div class="p2-res"><span>Scostamento dalle calorie del piano</span><b>'+(Rs.v>=0?kc(Rs.v)+' sotto':kc(-Rs.v)+' sopra')+'</b><small>'+fmt(Rs.intake,0)+' kcal registrate · '+lb('fstate',Rs.state).toLowerCase()+'</small></div>';
  else balanceNote+='<p>Calorie del giorno non registrate: scostamento non disponibile.</p>';
  rows.push(p2tile('Rispetto al piano',balance,balanceNote,{rule:'deficit-sett'}));
  rows.push(p2tile('Macro',M?macroHTML(M):'—','Quantità previste dal piano in vigore '+ilD(date)+'.',{cls:'wide',rule:'macro'}));
  rows.push(p2tile('Fiducia nella stima '+alD('al',date),lb('conf',cf.level),esc(confidenceDetail(E).summary),{rule:'margine'}));
  rows.push(p2tile('Peso, tendenza',tr&&!tr.none?fmt(tr.v,1)+' kg':'—',tr&&!tr.none?'Tendenza ricostruita con le pesate fino '+alD('al',date)+'. Ultima pesata: '+fmt(tr.last.w,1)+' kg '+ilD(tr.last.d)+'.':'Nessuna pesata disponibile fino a questa data.',{rule:'tendenza'}));
  box.innerHTML=needSummaryWrap(weekly.view,context.view,date,maintenanceHeroHTML(weekly.view,{historical:true,date:date,E:weekly.E,weekError:weekly.error})+dailyEnergyHTML(context.view,context)+'<div class="p2-tiles">'+rows.join('')+'</div>');
}
function maintenanceSpan(r) { return fmt(r.lo,0)+'–'+fmt(r.hi,0)+' kcal/giorno'; }
function maintenanceRangeLabel(r) { return (r.rangeKind==='routine'?'Fascia iniziale della routine ':'Intervallo indicativo ')+maintenanceSpan(r); }
function routineEnergyHTML(r) {
  var j=r.routine.job, a=[], R=r.routine;
  var hours=j&&j.days&&j.days.length?j.days.length+' giorni × '+fmt(j.hours,1)+' h · '+esc(j.days.map(function(x){return WD[x];}).join(', ')):
    j&&j.hoursWeek>0?fmt(j.hoursWeek,0)+' h/settimana · giorni non specificati':'Nessun orario di lavoro impostato';
  var work=R.work;
  var intensity=work&&j&&GJM.JOB[j.type];
  a.push('<span><b>Lavoro</b>'+hours+(intensity?'<br>'+esc(intensity.nome):'')+(work?'<br><strong>+'+fmt(work.daily,0)+' kcal/giorno</strong> sul mantenimento<br>Fascia del lavoro '+maintenanceSpan(work):'')+'</span>');
  a.push('<span><b>Allenamento</b>'+(R.trainPerWeek!=null?fmt(R.trainPerWeek,R.trainPerWeek%1?1:0)+' sedute/settimana · '+(R.trainObserved?'ultime 4 settimane importate da Hevy':'dal profilo'):'Frequenza da completare')+(R.trainRestMin>0&&R.trainRestMin<=30?'<br>Pausa minima '+fmt(R.trainRestMin,R.trainRestMin%1?1:0)+' min tra le serie':'')+'</span>');
  a.push('<span><b>Passi abituali</b>'+(r.unknown.some(function(x){return x.indexOf('Passi abituali')===0;})?'Da completare':R.steps!=null?fmt(R.steps,0)+' al giorno':'Da completare')+'</span>');
  return '<div class="maintenance-routine">'+a.join('')+'</div>';
}
function dailyEnergyHTML(view,options) {
  var past=options&&options.historical,dayLabel=past?fmtDay(options.date):'oggi · '+fmtDay(view.today&&view.today.d||todayStr());
  var x=view.today;if(!x||x.C==null)return '<p class="muted small">Consumo '+(past?'del giorno selezionato':'di oggi')+' non stimabile con i dati disponibili.</p>';
  var a=x.A||{},p=a.parts||{},closed=x.usable,src=a.orig||{};
  var selectedDate=options&&options.date||x.d||todayStr();
  var selectedJob=null;
  ((planDoc()||{}).jobs||[]).forEach(function(j){if(j.from<=selectedDate&&(!selectedJob||j.from>=selectedJob.from))selectedJob=j;});
  var weekday=(new Date(selectedDate+'T00:00:00Z').getUTCDay()+6)%7;
  var scheduledRest=selectedJob&&selectedJob.days&&selectedJob.days.length&&selectedJob.days.indexOf(weekday)<0;
  var jobLabel=scheduledRest?'Oggi non hai lavorato':(src.job||'').replace(/\s*\(dichiarato\)/gi,'')||(p.job===0?'Nessun contributo lavorativo':'Non disponibile');
  var sessions=Array.from(state.workouts.values()).filter(function(w){return w.date===selectedDate;}).sort(function(a,b){return (a.start||'').localeCompare(b.start||'');});
  var gy=a.gym||{},dayRec=state.days.get(selectedDate)||{},workoutNote='';
  /* una seduta importata vale più della spunta di riposo; senza sedute, il riposo confermato vale più della routine */
  var workoutLabel=sessions.length?sessions.map(function(w){return w.title||w.name||'Seduta senza titolo';}).join(' · ')
    :gy.k>0.5?(past?'Seduta non registrata: conto la tua routine':'Nessuna seduta registrata finora: conto la tua routine')
    :dayRec.riposo===true?'Riposo confermato da te'
    :/hevy/i.test(gy.orig||'')?'Nessuna seduta: riposo':'Nessun allenamento';
  if(dayRec.riposo===true&&sessions.length)workoutNote='Questo giorno era segnato come riposo, ma c’è una seduta importata da Hevy: conto la seduta.';
  else if(!sessions.length&&dayRec.riposo!==true&&gy.k>0.5)workoutNote=(gy.orig?cap(String(gy.orig).replace(/,\s*energia media.*$/i,''))+'. ':'')+'Si aggiorna quando importi le sedute da Hevy o segni il riposo.';
  var status=closed?'Ricostruito dal diario completo':past?'Calorie incomplete · per la digestione si usa il piano':'Previsione · si aggiorna con il diario completo';
  var dateLabel=past?cap(fmtDay(options.date)):'Oggi, '+fmtDay(view.today&&view.today.d||todayStr());
  return '<div class="daily-energy de2" role="group" aria-label="Consumo stimato del giorno selezionato"><div class="de-main"><span class="daily-energy-title">Consumo stimato del giorno</span><strong class="daily-energy-date">'+esc(dateLabel)+'</strong><div class="de-value"><b>'+fmt(x.C,0)+'</b><span>kcal</span></div><span class="de-status'+(closed?' is-done':'')+'">'+status+'</span></div>'
    +'<dl class="de-facts"><div><dt>Lavoro</dt><dd>'+esc(jobLabel)+'</dd></div><div><dt>Allenamento</dt><dd>'+esc(workoutLabel)+(workoutNote?'<small>'+esc(workoutNote)+'</small>':'')+'</dd></div><div><dt>Passi</dt><dd>'+(a.steps!=null?fmt(a.steps,0):'Non disponibili')+(src.steps?'<small>'+esc(src.steps)+'</small>':'')+'</dd></div></dl>'
    +'<p class="de-note">Segue lavoro, allenamento, passi e digestione di questo giorno: può essere diverso dal mantenimento medio.</p></div>';
}
function maintenanceWeekDetailsHTML(view){
  var W=view.week,r=view.reference;if(!W||!r)return '';
  var days=W.days||[],future=days.filter(function(x){return x.kind==='futuro';}).length,complete=days.filter(function(x){return x.kind!=='futuro'&&x.usable;}).length;
  var total=W.consumption!=null?kc(W.consumption):'Non disponibile per tutti i 7 giorni';
  return '<div class="maintenance-week-explain"><p><b>Riferimento della routine su 7 giorni: '+kc(r.weekly)+'.</b> È il mantenimento medio moltiplicato per sette, prima degli arrotondamenti: l’equivalente di una settimana tipo, non la somma dei consumi del diario.</p><p><b>Somma dei consumi giornalieri stimati, '+fmtShort(view.from)+' – '+fmtShort(view.to)+': '+total+'.</b> '+complete+'/7 giorni con calorie complete'+(future?'; '+future+' giorni futuri previsti dal piano e dalla routine':'')+'. Nei giorni con calorie incomplete la digestione usa il piano.</p><p>Questi due totali possono differire: il primo rappresenta la routine con un unico aggiornamento; il secondo somma giornate diverse, con le rispettive attività, calorie e calibrazioni.</p><div class="energy-week-days">'+days.map(function(x){return '<span><b>'+fmtShort(x.d)+'</b><strong>'+(x.C!=null?kc(x.C):'—')+'</strong><small>'+(x.kind==='futuro'?'Previsto':x.usable?'Ricostruito':'Dati incompleti')+'</small></span>';}).join('')+'</div></div>';
}
function maintenanceHeroHTML(view,options) {
  if(!view.available)return '<div class="maintenance-hero"><h3>Mantenimento medio della settimana</h3><p>'+(options&&options.weekError?'La ricostruzione della settimana non è disponibile. Riprova dopo aver ricaricato la pagina.':'Completa profilo e piano per ottenere la prima stima. I dati mancanti non sono attività confermate.')+'</p></div>';
  var past=options&&options.historical,r=view.reference,change=view.change,E=options&&options.E||state.E;
  var latest=state.E&&state.E.asOf||todayStr(),cutoff=view.referenceAsOf||E&&E.asOf||latest,range=fmtShort(view.from)+' – '+fmtShort(view.to),current=view.referenceCurrent!=null?view.referenceCurrent:view.from<=latest&&view.to>=latest;
  var changeText=change?'Rispetto al riferimento di fine settimana scorsa: '+(change.total>=0?'+':'−')+fmt(Math.abs(change.total),0)+' kcal/giorno.':'Primo riferimento disponibile: non c’è ancora una settimana precedente confrontabile.';
  if(change&&change.routine!=null)changeText+=' Routine e peso di riferimento: '+sgn(change.routine,0)+'; aggiornamento della calibrazione: '+sgn(change.calibration,0)+' kcal/giorno. È una scomposizione del modello, non una misura delle cause fisiologiche.';
  var interval=r.lo!=null?'<p class="maintenance-range"><strong>'+maintenanceRangeLabel(r)+'</strong><br>'+(r.rangeKind==='diario'?'Aggiornato con pesate e calorie registrate.':'Scenari della tua settimana tipo, con stime diverse per riposo, passi, allenamento e lavoro. La fascia si aggiorna quando ci sono abbastanza pesate e giornate complete.')+'</p>':r.rangeKind==='sotto_riposo'?'<p class="maintenance-range">Il valore è sotto il consumo a riposo stimato. La fascia è sospesa.</p>':'';
  return '<section class="maintenance-hero" aria-label="Mantenimento medio stimato della settimana selezionata"><div class="maintenance-top"><span>SETTIMANA '+range+'</span><button type="button" class="rq" data-rule="fabbisogno" aria-label="Spiega il mantenimento">?</button></div><h3>Mantenimento medio della settimana</h3><div class="maintenance-value"><b>'+fmt(r.R,0)+'</b><span>kcal al giorno<br><small>media giornaliera della routine</small></span></div>'+interval+'<p class="maintenance-cutoff">'+(current?'Aggiornato':'Ricostruito')+' al <b>'+fmtDay(cutoff)+'</b> · vale per tutta la settimana.</p><div class="maintenance-bottom"><span><small>Mantenimento × 7 giorni</small><b>'+kc(r.weekly)+'</b></span><span><small>Stato della stima</small><b>'+(r.manual?'Valore manuale':r.calibrated?'Adattata al diario':'Stima iniziale')+'</b></span><span><small>Fiducia nella stima</small><b>'+esc(confLabel({confidence:view.confidence||E&&E.confidence}))+'</b></span></div>'+routineEnergyHTML(r)
    +(r.routine.work?'<p class="maintenance-work-note">La quota del lavoro è una media su 7 giorni. Stima lo sforzo e il tempo in piedi oltre ai passi già contati. La sua fascia varia con l’intensità del turno.</p>':'')
    +(r.unknown.length?'<div class="maintenance-missing"><b>Stima da completare</b><p>'+r.unknown.map(esc).join(' ')+'</p></div>':'')
    +'<details class="maintenance-details"><summary>Totali della settimana e metodo di calcolo</summary><p>Il riferimento usa peso, routine e calibrazione disponibili fino '+alD('al',cutoff)+'. Per le settimane concluse la data è la domenica; per la settimana in corso è oggi. Non uso dati successivi a questa data. Nuove registrazioni o correzioni possono aggiornare il valore: non è un numero congelato.</p>'+maintenanceWeekDetailsHTML(view)+'<p>'+esc(changeText)+'</p><p>'+(r.verified?'Ultima calibrazione utilizzabile: '+fmtDay(r.verified)+'.':'Nessuna calibrazione personale utilizzabile: la stima parte dal profilo o dal valore manuale.')+' Il riferimento si aggiorna con pesate, dati corretti e cambiamenti della routine; i pasti parziali non diventano nuove prove del metabolismo.</p><button type="button" class="context-link" data-rule="margine">Perché questo livello di fiducia?</button></details></section>';
}
function enRange(a,b){var A=a.split('-'),B=b.split('-');return A[1]===B[1]?(+A[2])+'–'+fmtShort(b):fmtShort(a)+'–'+fmtShort(b);}
function energyWeeksHTML(view) {
  var W=view.week,R=view.reference&&view.reference.R;
  var current='';
  if(W){
    var vals=W.days.map(function(x){return x.C;}).filter(function(v){return v!=null;}),mx=Math.max.apply(null,vals.concat(R?[R]:[1]));
    var done=W.days.filter(function(x){return x.kind!=='futuro'&&x.usable;}).length,fut=W.days.filter(function(x){return x.kind==='futuro';}).length,today=W.days.some(function(x){return x.kind==='oggi'&&!x.usable;});
    var sub=enRange(view.from,view.to)+' · '+done+(done===1?' giorno':' giorni')+' con calorie confermate'+(today?', oggi in corso':'')+(fut?', '+fut+(fut===1?' giorno':' giorni')+' da venire':'');
    var days=W.days.map(function(x){var cls=x.kind==='futuro'?'is-future':x.kind==='oggi'&&!x.usable?'is-today':x.usable?'is-done':'is-partial',dd=x.d.split('-'),wd=(new Date(x.d+'T00:00:00Z').getUTCDay()+6)%7;
      return '<div class="ew-day '+cls+'" style="--h:'+(x.C!=null?(x.C/mx).toFixed(4):0)+'"><span class="ew-col"><span class="ew-v">'+(x.C!=null?fmt(x.C,0):'—')+'</span><span class="ew-bar"></span></span><span class="ew-d">'+DOW[wd]+'<b>'+(+dd[2])+'</b></span></div>';}).join('');
    var hasPartial=W.days.some(function(x){return x.kind==='trascorso'&&!x.usable;});
    current='<section class="ew-card" aria-label="Consumo della settimana in corso"><header class="ew-head"><div><h3>Settimana in corso</h3><p>'+esc(sub)+'</p></div>'+(W.consumption!=null?'<div class="ew-total"><b>'+fmt(W.consumption,0)+'</b><span>kcal stimate</span></div>':'')+'</header>'
      +'<div class="ew-chart"'+(R?' style="--r:'+(R/mx).toFixed(4)+'"':'')+' role="img" aria-label="Consumo stimato di ogni giorno della settimana'+(R?'; la linea tratteggiata è il mantenimento medio, '+fmt(R,0)+' kcal':'')+'">'+(R?'<div class="ew-ref" aria-hidden="true"></div>':'')+days+'</div>'
      +'<div class="ew-legend"><span class="k-done">ricostruito dal diario</span>'+(hasPartial?'<span class="k-partial">calorie incomplete</span>':'')+'<span class="k-today">oggi, previsione</span>'+(fut?'<span class="k-future">giorni futuri</span>':'')+(R?'<span class="k-ref">mantenimento medio '+fmt(R,0)+'</span>':'')+'</div>'
      +'<p class="ew-note">È la somma dei consumi stimati di ogni giorno, non un obiettivo da mangiare.</p></section>';
  }
  var H=view.history,hx=H.length?Math.max.apply(null,H.map(function(x){return x.reference.R;})):1;
  var rows=H.map(function(x,i){var older=H[i+1],delta=older?x.reference.R-older.reference.R:null,why=!older?'Primo confronto':x.reference.calibrated!==older.reference.calibrated?'Nuova calibrazione personale':Math.abs(delta)<5?'Riferimento stabile':x.reference.manual!==older.reference.manual?'Modalità del consumo cambiata':Math.abs(x.reference.k-older.reference.k)>.001?'Calibrazione aggiornata; routine e peso possono contribuire':'Routine e peso di riferimento';
    var st=x.reference.manual?'Manuale':x.reference.calibrated?'Calibrato':'Stima iniziale',dc=delta==null?'is-none':Math.abs(delta)<15?'is-flat':delta>0?'is-up':'is-down';
    return '<li class="eh-row"><div class="eh-week"><b>'+esc(enRange(x.from,x.to))+'</b><span class="eh-tags"><span class="eh-tag'+(x.reference.calibrated?' is-cal':'')+'">'+st+'</span><span class="eh-tag">Diario '+x.complete+'/7</span></span></div><div class="eh-track"><i style="--w:'+(x.reference.R/hx).toFixed(4)+'"></i></div><div class="eh-val"><b>'+fmt(x.reference.R,0)+'</b><span>kcal/giorno</span></div><div class="eh-delta '+dc+'"'+(delta!=null?' title="rispetto alla settimana prima"':'')+'>'+(delta!=null?sgn(delta,0):'—')+'</div><p class="eh-why">'+esc(why)+'</p></li>';}).join('');
  var history='<section class="ew-card eh-card" aria-label="Le settimane precedenti"><header class="ew-head"><div><h3>Settimane precedenti</h3><p>Mantenimento medio stimato con i dati che c\'erano allora; la variazione è rispetto alla settimana prima</p></div></header>'+(H.length?'<ol class="eh-list">'+rows+'</ol>':'<p class="ew-note">Ancora nessuna settimana precedente disponibile.</p>')+'</section>';
  /* la settimana in corso giorno per giorno è già in Progressi › Settimana in corso */
  return history;
}
function energyTotalsHTML(view){
  var totals=view.history.map(function(x){return '<li>'+esc(enRange(x.from,x.to))+': consumo ricostruito '+(x.consumption!=null?kc(x.consumption):'non completo')+'; riferimento di mantenimento equivalente '+kc(x.reference.weekly)+'/settimana.</li>';}).join('');
  return '<details class="ex-row"><summary><span class="ex-t">Consumi ricostruiti e significato del confronto<small>Settimana per settimana, consumo e mantenimento equivalente</small></span></summary><p>I riferimenti sono ricalcolati con il diario attualmente disponibile, usando per ciascuna data solo pesate e attività fino a quel giorno. Non sono copie immutabili di ciò che vedevi allora: correggere lo storico può aggiornarli.</p>'+(totals?'<ul>'+totals+'</ul>':'')+'<p>La differenza può dipendere da peso, passi, allenamenti, calendario lavorativo o nuova calibrazione. Le spiegazioni non attribuiscono automaticamente una variazione al metabolismo.</p></details>';
}
function energyValidationHTML(view) {
  var v=view.validation||{n:0};
  return '<details class="ex-row energy-validation"><summary><span class="ex-t">Verifica su periodi successivi<small>'+(v.n?v.n+' confronti disponibili':'Non ancora disponibile')+'</small></span></summary>'+(v.n?'<p>Errore medio sul peso di tendenza a 14 giorni: <b>'+fmt(v.mae,2)+' kg</b> con la stima adattiva'+(v.baselineMae!=null?'; <b>'+fmt(v.baselineMae,2)+' kg</b> con il riferimento iniziale':'')+'. '+(v.baselineMae!=null?(v.mae<v.baselineMae?'In questi confronti la stima adattiva ha un errore minore.':'In questi confronti non risulta un miglioramento della stima adattiva.'):'')+'</p><ul>'+v.rows.map(function(x){return '<li>'+fmtShort(x.from)+'–'+fmtShort(x.to)+': tendenza prevista '+fmt(x.predicted,2)+' kg, osservata '+fmt(x.actual,2)+' kg.</li>';}).join('')+'</ul><p>'+esc(v.note)+'</p>':'<p>Servono periodi di 14 giorni successivi a una calibrazione utilizzabile, con calorie complete e pesate sufficienti alle due estremità. Nessun punteggio viene inventato per il primo utilizzo.</p>')+'<p>Questo controllo usa il peso registrato, non una misura delle calorie bruciate. Non cambia da solo il piano o il livello di fiducia.</p></details>';
}
var originalCurrentEnergy=renderCurrentEnergy;
renderCurrentEnergy=function(){
  originalCurrentEnergy();var box=$('#energy-now-body');if(!box)return;var technical=box.innerHTML,view=energyView();
  $('#energy-now h2').textContent='Mantenimento e consumi della settimana';
  box.innerHTML=maintenanceHeroHTML(view)+dailyEnergyHTML(view)+energyWeeksHTML(view)+'<div class="ex-group"><h3 class="ex-title">Per chi vuole i dettagli tecnici</h3>'+energyTotalsHTML(view)+((view.validation||{}).n?energyValidationHTML(view):'')+'<details class="ex-row energy-technical"><summary><span class="ex-t">Formule, stima iniziale e calcoli intermedi<small>Da cosa è fatto il consumo di oggi e come si adatta ai tuoi dati</small></span></summary>'+technical+'</details></div>';
};

bind();
bindFriends();
bindDatePicker();
bindCurio();
$$('.rc-tog').forEach(function (b) {
  b.addEventListener('click', function () {
    var box = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true', lbl = b.querySelector('span'), what = b.dataset.lbl || 'gli ultimi 30 giorni';
    b.setAttribute('aria-expanded', open ? 'true' : 'false'); if (box) box.classList.toggle('open', open);
    if (lbl) lbl.textContent = (open ? 'Nascondi ' : 'Mostra ') + what;
  });
});
bindModel();
bindRules();
bindDiary();
document.addEventListener('click',function(e){var b=e.target.closest('[data-summary-help]');if(!b)return;var d=$('#sum-more');setDisclosure(d,true).then(function(done){if(!done)return;var x=$('#explain-'+b.dataset.summaryHelp);if(x){x.focus({preventScroll:true});x.scrollIntoView({behavior:RM?'auto':'smooth',block:'nearest'});}});});
document.addEventListener('toggle',function(e){if(e.target.id==='sum-more'){$$('.sumbox .rq').forEach(function(b){b.setAttribute('aria-expanded',String(e.target.open));});}},true);
var h = (location.hash || '').replace('#', '');
if (['oggi', 'diario', 'allenamenti', 'corpo', 'correzioni', 'ricette', 'amici', 'regole', 'dati'].indexOf(h) >= 0) show(h);
renderAll();

/* usati dal codice di account, importazione e modulo del giorno */
window.GJ = { DEF: DEF, readNum: readNum, saveDayForm: saveDayForm, welcome: function () { if (!document.getElementById('gj-welcome')) obOpen(); }, syncMaster: syncMaster, goHevy: function () { show('dati'); setTimeout(function () { var h = document.getElementById('hevy-panel'); if (h) { profileReveal(h); h.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 300); }, state: state, saveDay: saveDay, addMeal: addMeal, setSel: setSel, todayStr: todayStr, addDays: addDays, fmt: fmt, show: show, openNotices: openNotices, renderNotices: renderNotices, syncDoc: syncDoc, setMcp: function (m) { mcp = m; syncTried = false; } };
/* Oggi tiene solo l'essenziale: gli altri riquadri passano nelle sezioni di Progressi */
(function slimToday() {
  var oggi = document.getElementById('tab-oggi');
  function dsec(n) { return document.querySelector('#tab-diario .dsec[data-dsec="' + n + '"]'); }
  function afterLead(sec, el) { var lead = sec.querySelector(':scope > .area-lead'); if (lead) lead.after(el); else sec.prepend(el); }
  var grid = oggi.querySelector(':scope > .grid2'), split = document.getElementById('split-oggi').closest('.panel');
  split.classList.add('split-today'); oggi.insertBefore(split, grid);
  dsec('giorno').appendChild(grid.querySelector('[data-cat="avvisi"]')); grid.remove();
  afterLead(dsec('calorie'), document.getElementById('energy-now'));
  afterLead(dsec('storico'), oggi.querySelector(':scope > .sumbox'));
  var pz = dsec('peso'), chartP = document.getElementById('w-chart').closest('.panel');
  pz.appendChild(chartP);
  /* «Come leggere numeri, stime e previsioni» va dietro la «i» del grafico */
  chartP.appendChild(oggi.querySelector(':scope > .model-note'));
})();
