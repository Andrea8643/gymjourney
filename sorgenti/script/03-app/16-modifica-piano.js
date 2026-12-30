/* ===================== modifica del piano: domande semplici, effetto visibile subito =====================
   Quattro passi: obiettivo, calorie (chi le decide e da quale mantenimento si parte), macro e abitudini, riepilogo.
   Ogni scelta scrive gli stessi campi della versione del piano: stesso motore, stessi controlli. I testi dicono
   sempre che cosa scrivi tu, che cosa calcola l'app e che cosa cambia nel resto dell'app. */
function pedPathOf(v) {
  var km = v.kcal && v.kcal.mode, mm = v.macros && v.macros.mode, tm = v.tdee && v.tdee.mode;
  if (km === 'manuale') return mm === 'manuale' ? 'piano_mio' : 'so_calorie';
  return tm === 'profilo_adattivo' ? 'aiutami' : 'so_mantenimento';
}
/* una scelta: icona, nome, una riga. Sempre la stessa forma in tutto il piano */
function pedChoice(set, val, on, title, sub, ic) {
  return '<button type="button" class="ped-path ped-choice pd-s' + (on ? ' on' : '') + '" data-pset="' + set + '" data-v="' + esc(val) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (ic ? '<i aria-hidden="true">' + prSvg(ic) + '</i>' : '') + '<b>' + title + '</b><span>' + sub + '</span></button>';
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
  if (o.dir < 0 && o.T != null && r.floor > 0 && o.T < r.floor) o.warnings.push({ code: 'sotto_riposo', msg: 'sono meno di quelle che consumi stando a riposo (' + fmt(Math.round(r.floor / 10) * 10, 0) + '). Il conto le usa lo stesso' });
  return o;
}
function pedArrival(o) {
  var f = o.f, g = o.g;
  if (!o.dir || !(g.goalWeight > 0)) return null;
  if (!f || f.none) return { t: 'ancora non si sa', s: 'servono pesate recenti' };
  if (f.done) return { t: 'ci sei già', s: 'obiettivo raggiunto', a: f.plan || {} };
  var a = f.plan; if (!a || !a.central) return { t: 'così non ci arrivi', s: 'con queste calorie' };
  var late = g.endDate && a.central > g.endDate;
  return { t: fmtDay(a.central), s: g.endDate ? (late ? 'dopo ' + ilD(g.endDate) : 'in tempo per ' + ilD(g.endDate)) : 'se segui il piano', late: late, a: a };
}
/* riquadro con l'effetto delle scelte, sempre visibile mentre modifichi */
function pedLiveHTML(o) {
  if (!o.ok) return '<p class="p2-warn">' + esc(o.err) + '</p>';
  var cell = function (c, k, v, s2, cls) { return '<div class="pd-l' + (cls ? ' ' + cls : '') + '" style="--c:' + c + '"><small>' + k + '</small><b>' + v + '</b><span>' + s2 + '</span></div>'; };
  var h = cell('#FF2F68', 'Calorie', o.T != null ? fmt(o.T, 0) : '—', o.T == null ? 'da completare' : o.manual ? 'scelte da te' : 'calcolate dall’app');
  if (o.T != null && o.R != null) { var b = o.bal, storto = o.dir && b != null && ((o.dir < 0 && b <= 0) || (o.dir > 0 && b >= 0)); h += cell('#2F96FF', 'Il peso', Math.abs(b) < 50 || o.kgW == null ? 'resta uguale' : (b > 0 ? '−' : '+') + fmt(o.kgW, 2) + ' kg', Math.abs(b) < 50 || o.kgW == null ? 'più o meno' : 'a settimana', storto ? 'is-warn' : ''); }
  var ar = pedArrival(o); if (ar) h += cell('#8C8AFF', 'Arrivi a ' + fmt(o.g.goalWeight, 1), esc(ar.t), esc(ar.s), ar.late || !ar.a ? 'is-warn' : '');
  return '<p class="ped-live-t">Con queste scelte</p><div class="pd-live">' + h + '</div>';
}
/* riga sotto le calorie scelte da te */
function pedKcalLine(o) {
  var lim = o.ok && o.warnings.filter(function (w) { return w.code === 'sotto_riposo'; })[0];
  return pedKcalLine0(o) + (lim ? '<br><span class="ped-warn-t">' + esc(cap(lim.msg)) + '.</span>' : '');
}
function pedKcalLine0(o) {
  if (!o.ok || o.T == null) return o.ok ? 'Scrivi le calorie: qui sotto vedi subito che cosa cambia.' : '';
  if (o.R == null) return 'Con i primi giorni di diario ti dico anche quante ne consumi.';
  var d = o.R - o.T; return 'Consumi circa <b>' + fmt(o.R, 0) + '</b> kcal al giorno: ' + (Math.abs(d) < 50 ? 'ne mangi altrettante.' : 'ne mangi <b>' + fmt(Math.abs(d), 0) + (d > 0 ? ' in meno' : ' in più') + '</b>.');
}
function pedPaceText(o) {
  var p = o.r && o.r.pace; if (!p) return '';
  return p.mode === 'data' ? 'arrivare entro ' + ilD(o.g.endDate) : p.mode === 'kcal' ? 'il ' + (o.dir < 0 ? 'deficit' : 'surplus') + ' che hai scelto' : 'il ritmo «' + lb('pace', p.mode).toLowerCase() + '» (circa ' + fmt(p.kgWeek, 2) + ' kg a settimana)';
}
/* riga sotto il ritmo, quando le calorie le calcola l'app */
function pedAutoLine(o) {
  if (!o.ok) return '';
  if (o.T == null) { var alt = o.errors.filter(function (e) { return e.alternatives && e.alternatives.length; })[0]; return o.errors.length ? '<span class="ped-bad">Calorie non calcolabili: ' + esc(o.errors.map(function (e) { return pedMsg(e.msg, e.code); }).join('; ')) + '.</span>' + (alt ? ' Puoi ' + esc(alt.alternatives.map(function (a) { return altText(a, o.g.endDate); }).join(', oppure ')) + '.' : '') : 'Completa le scelte qui sopra.'; }
  if (!o.dir || o.r.reached) return 'Calorie calcolate: <b>' + kc(o.T) + '</b>, quante ne consumi' + (o.r.reached ? ': hai già raggiunto l’obiettivo' : '') + '.';
  return 'Calorie calcolate: <b>' + kc(o.T) + '</b>. Ne consumi circa ' + fmt(o.R, 0) + ': ' + fmt(Math.abs(o.R - o.T), 0) + (o.dir < 0 ? ' in meno' : ' in più') + ' per ' + pedPaceText(o) + '.';
}
/* controllo dei macro: quante calorie fanno i grammi rispetto alle calorie del giorno */
function pedMacroLine(o) {
  if (!o.ok || !o.z || o.z.p == null || o.z.c == null || o.z.f == null) return '';
  var sum = 4 * o.z.p + 4 * o.z.c + 9 * o.z.f, d = Math.round(sum - o.T), t = function (n, c, v) { return '<div style="--c:' + c + '"><small>' + n + '</small><b>' + fmt(v, 0) + '<i> g</i></b></div>'; };
  return '<div class="pd-m3">' + t('Proteine', HEX.prot, o.z.p) + t('Carboidrati', HEX.carb, o.z.c) + t('Grassi', HEX.fat, o.z.f) + '</div>' + (Math.abs(d) <= 25 ? 'Insieme fanno ' + kc(sum) + ', come le calorie del giorno.' : '<span class="ped-bad">Insieme fanno ' + kc(sum) + ': ' + fmt(Math.abs(d), 0) + (d > 0 ? ' in più' : ' in meno') + ' delle calorie del giorno.</span>');
}
/* il riepilogo in frasi: che cosa succede salvando */
function pedStoryHTML(o, pv) {
  if (!o.ok) return '<p class="p2-warn">' + esc(o.err) + '</p>';
  var v = o.v, g = o.g, cur = activeVersion(), cz = state.E && state.E.plan && state.E.plan.active || cur && cur.resolved || null, z = o.z || {}, m = v.macros || {}, ps = pianoPassi(v), mm = m.mode === 'manuale' ? 'tu' : m.mode === 'ibrido' ? 'due' : 'app';
  var chi = function (k) { return '<em class="pr-chi-d is-' + (k === 'app' ? 'app' : 'tu') + '">' + prSvg(k === 'app' ? 'app' : 'tu') + (k === 'app' ? 'l’app' : k === 'due' ? 'tu e l’app' : 'tu') + '</em>'; };
  var riga = function (ic, c, k, val, chi2, prima) { return '<li>' + prIc(ic, c) + '<span><small>' + k + '</small><b>' + val + '</b>' + (prima ? '<i>prima ' + prima + '</i>' : '') + '</span>' + chi(chi2) + '</li>'; };
  var grammi = function (x) { return [x.p, x.c, x.f].map(function (y) { return y == null ? '—' : fmt(y, 0); }).join(' · ') + ' g'; }, cambia = function (a, b) { return cz && a != null && b != null && Math.round(a) !== Math.round(b); };
  var h = riga('obiettivo', '#E0567C', 'Obiettivo', esc(pianoObiettivo(g)) + (g.endDate ? ', entro ' + ilD(g.endDate) : ''), 'tu', cur && pianoObiettivo(cur.goal || {}) !== pianoObiettivo(g) ? esc(pianoObiettivo(cur.goal || {}).toLowerCase()) : '');
  h += riga('calorie', '#E80E48', 'Calorie', o.T != null ? kc(o.T) + ' al giorno' : 'Da completare', o.manual ? 'tu' : 'app', cambia(cz && cz.kcal, o.T) ? fmt(cz.kcal, 0) : '');
  if (z.p != null) h += riga('macro', '#1FA55A', 'Proteine, carboidrati, grassi', grammi(z), mm, cambia(cz && cz.p, z.p) || cambia(cz && cz.c, z.c) || cambia(cz && cz.f, z.f) ? grammi(cz) : '');
  h += riga('passi', '#0FA3C2', 'Passi', ps.v, 'tu', cur && pianoPassi(cur).v !== ps.v ? pianoPassi(cur).v.toLowerCase() : '');
  if (o.R != null) h += riga('consumo', '#D69A00', 'Quante calorie consumi', kc(o.R) + ' al giorno', v.tdee.mode === 'manuale_fisso' ? 'tu' : 'app', '');
  var ar = pedArrival(o); if (ar) h += riga('arrivo', '#6664E8', 'Quando arrivi a ' + fmt(g.goalWeight, 1) + ' kg', esc(cap(ar.t)) + (ar.late ? ', ' + esc(ar.s) : ''), 'app', '');
  var rq = o.f && o.f.required, nota = ''; if (g.endDate && ar && ar.late && rq) nota = '<p class="pr-nota">' + (rq.conflict ? 'Entro ' + ilD(g.endDate) + ' non ci arrivi: ' + esc(rq.why) + '.' : 'Per arrivarci entro ' + ilD(g.endDate) + ' servirebbero circa ' + kc(Math.round(rq.kcal / 10) * 10) + ' al giorno.') + '</p>';
  return '<ul class="pd-r">' + h + '</ul>' + nota;
}
/* un'alternativa del motore detta in una frase che regge da sola */
function altText(a, endDate) { return a.tipo === 'data' ? 'spostare la data ' + alD('al', a.date) + ' o dopo' : a.tipo === 'obiettivo' && a.w > 0 ? (endDate ? 'per ' + ilD(endDate) + ' ' : '') + 'puntare a circa ' + fmt(a.w, 1) + ' kg' : pedMsg(a.msg).replace(/^oppure /, ''); }
/* gli avvisi del motore detti in parole semplici; quelli che non hanno una frase loro passano come sono */
var PED_DICE = {
  piano_non_deficit: 'Con queste calorie non dimagrisci: ne mangi quante ne consumi, o di più', piano_non_surplus: 'Con queste calorie non aumenti: ne mangi quante ne consumi, o di meno',
  data_passata: 'La data che ti eri dato è passata: il piano continua, e se vuoi ne scegli un’altra', al_minimo: 'L’app non calcola meno calorie di così: arrivi un po’ più tardi',
  ritmo_sotto_margine: 'Mangi quasi quanto consumi: all’inizio il peso può restare fermo', scarto_4_4_9: 'I grammi che hai scelto non fanno le calorie del giorno',
  modalita_incompatibile: 'Le scelte sulle calorie non vanno d’accordo: riguarda il passo «Calorie»', kcal_non_valide: 'Scrivi le calorie al giorno, fra 500 e 10.000',
  dati_obiettivo: 'Manca qualcosa: scrivi il peso obiettivo, la data o quante calorie cambiare', non_e_deficit: 'Con queste scelte non dimagriresti: prova un altro ritmo'
};
function pedMsg(m, code) {
  m = String(m || ''); if (PED_DICE[code]) return PED_DICE[code]; var x;
  if (code === 'fase_direzione' && (x = /attuale \(([^)]*)\)/.exec(m))) return /^in cut/.test(m) ? 'Per dimagrire serve un peso obiettivo più basso di quello di adesso (' + x[1] + ')' : 'Per aumentare serve un peso obiettivo più alto di quello di adesso (' + x[1] + ')';
  if (code === 'fuori_ambito') return (x = /non disponibile: ([^.]*)\./.exec(m)) ? 'Qui le calorie non le calcolo io (' + x[1] + '): scegli «Lo scelgo io»' : 'Qui i macro non li calcolo io: scrivi i grammi';
  if (code === 'consumo_non_disponibile') return 'Non so ancora quante calorie consumi: ' + m;
  if (code === 'sotto_riposo') return cap(m);
  return m.replace(/consumo di riferimento/g, 'consumo').replace(/\bdel 1%/g, 'dell’1%').replace(/\bdel 11%/g, 'dell’11%').replace(/(oppure )?inserire un piano manuale o professionale/g, '$1scegliere tu le calorie').replace(/serve un piano manuale o professionale/g, 'scegli tu le calorie');
}
function pedIssuesHTML(o) {
  if (!o.ok) return '';
  var h = o.errors.map(function (e) { return '<p class="p2-warn"><b>Da sistemare:</b> ' + esc(pedMsg(e.msg, e.code)) + (e.alternatives && e.alternatives.length ? '. Puoi ' + esc(e.alternatives.map(function (a) { return altText(a, o.g.endDate); }).join(', oppure ')) : '') + '.</p>'; }).join('');
  h += o.warnings.filter(function (w) { return w.code !== 'obiettivo_raggiunto'; }).map(function (w) { return '<p class="p2-note">' + esc(pedMsg(w.msg, w.code)) + '.</p>'; }).join('');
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
  var s1 = '<section class="ped-sec2">' + q('Che cosa vuoi fare?', '') + '<div class="ped-paths ped-choices pd-3">'
    + pedChoice('phase', 'cut', g.phase === 'cut', 'Dimagrire', 'mangi meno di quanto consumi', 'giu')
    + pedChoice('phase', 'mantenimento', g.phase === 'mantenimento' || !g.phase, 'Mantenere', 'mangi quanto consumi', 'pari')
    + pedChoice('phase', 'surplus', g.phase === 'surplus', 'Aumentare', 'mangi più di quanto consumi', 'su') + '</div>';
  s1 += '<div class="im-griglia">' + pfField(dir ? 'Peso obiettivo (kg)' : 'Peso da tenere (kg)', pinp('v.goal.goalWeight', g.goalWeight, 'num', ' type="number" step="0.1" inputmode="decimal"'), trendW ? 'Adesso sei a ' + fmt(trendW, 1) + ' kg.' : dir ? '' : 'Facoltativo.');
  if (dir) s1 += pfField('Entro quando', pinp('v.goal.endDate', g.endDate, 'date', ' type="date"'), 'Facoltativo.');
  s1 += '</div>';
  s1 += '%%VIVO%%';
  if (dir) s1 += more('band', 'Margine intorno all’obiettivo', pfField('Margine (± kg)', pinp('v.goal.band', g.band, 'num', ' type="number" step="0.1" min="0.2" max="5" inputmode="decimal"'), 'Serve dopo, in mantenimento: dentro il margine gli sbalzi del peso sono normali.'));
  s1 += '</section>';

  /* 2 · calorie, e dietro un tocco quante se ne consumano */
  var s2 = '<section class="ped-sec2">' + q('Chi decide quanto mangi?', '') + '<div class="ped-paths ped-choices pd-2">'
    + pedChoice('kcal', 'manuale', man, 'Lo scelgo io', 'scrivi il numero: l’app non lo cambia mai', 'tu')
    + pedChoice('kcal', 'auto', !man, 'Lo calcola l’app', 'parte da quanto consumi e dal tuo obiettivo', 'app') + '</div>';
  if (man) {
    var rg = kc0.manual && kc0.manual.range || [];
    s2 += '<div class="settings-fields pd-grande">' + pfField('Calorie al giorno', pinp('v.kcal.manual.v', kc0.manual && kc0.manual.v, 'num', ' type="number" step="10" inputmode="numeric"')) + '</div><p class="ped-line" id="ped-kline" aria-live="polite">' + pedKcalLine(o) + '</p>';
    s2 += '%%VIVO%%' + more('kmore', 'Un intervallo, o calorie di un professionista', '<div class="settings-fields">' + pfField('Minimo (facoltativo)', pinp('v.kcal.manual.range.0', rg[0], 'num', ' type="number" step="10" inputmode="numeric"')) + pfField('Massimo (facoltativo)', pinp('v.kcal.manual.range.1', rg[1], 'num', ' type="number" step="10" inputmode="numeric"')) + pfField('Chi le ha decise', psel('v.kcal.manual.origin', { utente: 'Io', professionista: 'Un professionista (nutrizionista, medico)' }, kc0.manual && kc0.manual.origin || 'utente')) + '</div><p class="ped-qc">Con un intervallo va bene tutto quello che sta fra minimo e massimo. Per le previsioni conta il numero sopra.</p>');
  } else {
    if (dir) {
      var pct = function (m) { var p = (GJM.PACE[g.phase] || {})[m]; return p != null ? 'circa ' + (W ? fmt(p / 100 * W, 2) + ' kg' : fmt(p, 2) + '% del peso') + ' a settimana' : ''; };
      s2 += q('A che ritmo?', '') + '<div class="ped-paths ped-choices pd-2 pd-basse">'
        + pedChoice('pace', 'graduale', g.paceMode === 'graduale', 'Graduale', pct('graduale'))
        + pedChoice('pace', 'standard', (g.paceMode || 'standard') === 'standard', 'Standard', pct('standard'))
        + pedChoice('pace', 'rapido', g.paceMode === 'rapido', 'Più rapido', pct('rapido'))
        + pedChoice('pace', 'data', g.paceMode === 'data', 'Entro la mia data', g.endDate ? 'arrivare a ' + (g.goalWeight > 0 ? fmt(g.goalWeight, 1) + ' kg' : 'l’obiettivo') + ' entro ' + ilD(g.endDate) : 'prima scegli la data, al passo 1')
        + pedChoice('pace', 'kcal', g.paceMode === 'kcal', dir < 0 ? 'Con un taglio mio' : 'Con un’aggiunta mia', 'scrivi tu quante calorie ' + (dir < 0 ? 'togliere' : 'aggiungere')) + '</div>';
      if (g.paceMode === 'kcal') s2 += '<div class="settings-fields">' + pfField('Calorie da ' + (dir < 0 ? 'togliere' : 'aggiungere') + ' ogni giorno', pinp('v.goal.kcalDelta', g.kcalDelta, 'num', ' type="number" step="10" min="1" max="3000" inputmode="numeric"'), 'Rispetto a quelle che consumi.') + '</div>';
    }
    s2 += '<p class="ped-line" id="ped-aline" aria-live="polite">' + pedAutoLine(o) + '</p>';
    s2 += '<div class="settings-fields">' + pfField('Quando il conto cambia', psel('v.kcal.update', { proposta: 'Chiedimelo prima', automatico: 'Aggiornale da solo' }, kc0.update || 'proposta'), kc0.update === 'automatico' ? 'Al massimo una volta a settimana.' : 'Trovi la proposta negli avvisi.') + '</div>%%VIVO%%';
  }
  /* quante se ne consumano: quasi nessuno lo cambia, quindi sta chiuso con il numero in vista */
  var s2c = '<p class="ped-qc">È il numero da cui l’app calcola quando arrivi.</p><div class="ped-paths ped-choices pd-1">'
    + pedChoice('tdee', 'profilo_adattivo', td.mode === 'profilo_adattivo', 'Lo stima l’app', 'dai tuoi dati, poi si corregge da sola con diario e bilancia', 'app')
    + pedChoice('tdee', 'manuale_da_calibrare', td.mode === 'manuale_da_calibrare', 'Parti dal mio numero', 'poi correggilo con diario e bilancia', 'meta')
    + pedChoice('tdee', 'manuale_fisso', td.mode === 'manuale_fisso', 'Usa sempre il mio numero', 'anche se diario e bilancia dicono altro', 'tu') + '</div>';
  if (td.mode !== 'profilo_adattivo') {
    var en = td.manual && td.manual.entered ? td.manual.entered : { v: td.manual && td.manual.v, unit: 'kcal' };
    s2c += '<div class="settings-fields">' + pfField('Quante calorie consumi', '<div class="pf-unit-pair">' + pinp('v.tdee.manual.entered.v', en.v, 'num', ' type="number" step="10" inputmode="numeric" aria-label="Quante calorie consumi"') + psel('v.tdee.manual.entered.unit', { kcal: 'kcal al giorno', kJ: 'kJ al giorno' }, en.unit || 'kcal') + '</div>')
      + pfField('Da dove viene', psel('v.tdee.manual.origin', { utente: 'Una mia stima', professionista: 'Un professionista', misura: 'Una misura (calorimetria)', app: 'Un’altra app o un dispositivo' }, td.manual && td.manual.origin || 'utente'))
      + pfField('Valido dal', pinp('v.tdee.manual.date', td.manual && td.manual.date, 'date', ' type="date"')) + '</div>';
    if (td.mode === 'manuale_fisso') s2c += '<label class="f ped-chk"><input type="checkbox" data-pk="v.tdee.compare" data-t="bool"' + (td.compare ? ' checked' : '') + '> Mostrami anche la stima dell’app come confronto (non cambia i calcoli)</label>';
  }
  s2 += more('tdee', 'Quante calorie consumi: ' + (o.ok && o.R != null ? fmt(o.R, 0) : '—') + (td.mode === 'manuale_fisso' ? ', numero tuo' : ', stima dell’app'), s2c) + '</section>';

  /* 3 · macro, passi, settimana e abitudini */
  var s3 = '<section class="ped-sec2">' + q('Chi divide proteine, carboidrati e grassi?', '') + '<div class="ped-paths ped-choices pd-3">'
    + pedChoice('macros', 'manuale', mc.mode === 'manuale', 'Io', 'scrivo i grammi di ognuno', 'tu')
    + pedChoice('macros', 'automatico', mc.mode === 'automatico', 'L’app', 'li divide dentro le calorie', 'app')
    + pedChoice('macros', 'ibrido', mc.mode === 'ibrido', 'Tutti e due', 'ne fisso qualcuno, il resto l’app', 'meta') + '</div>';
  if (mc.mode !== 'automatico') {
    var col = { p: HEX.prot, c: HEX.carb, f: HEX.fat };
    s3 += '<div class="pd-mac">' + MK3.map(function (m) {
      var f = mc[m[0]] || {}, mio = mc.mode === 'manuale' || f.locked;
      return '<div style="--c:' + col[m[0]] + '"' + (mio ? '' : ' class="is-app"') + '><b><i aria-hidden="true"></i>' + m[1] + '</b>' + (mc.mode === 'ibrido' ? '<label class="pd-mio"><span>Lo scelgo io</span><input type="checkbox" role="switch" data-pk="v.macros.' + m[0] + '.locked" data-t="bool" data-re="1"' + (f.locked ? ' checked' : '') + '></label>' : '') + (mio ? '<div class="pf-unit-pair">' + pinp('v.macros.' + m[0] + '.v', f.v, 'num', ' type="number" step="1" inputmode="decimal" aria-label="' + m[1] + '"') + psel('v.macros.' + m[0] + '.unit', { g: 'grammi', 'g/kg': 'g per kg', '%': '% kcal' }, f.unit || 'g', true).replace('<select', '<select aria-label="Unità: ' + m[1] + '"') + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  s3 += '<div class="ped-line" id="ped-mline" aria-live="polite">' + pedMacroLine(o) + '</div>';
  var usesKg = mc.mode === 'automatico' || MK3.some(function (m) { return (mc[m[0]] || {}).unit === 'g/kg'; });
  var mopt = '';
  if (mc.mode !== 'manuale') mopt += pfField('Preferenza', psel('v.macros.pref', LBL.pref, mc.pref || 'bilanciata'), 'Una tendenza, non un valore fisso.') + pfField('Intervalli usati', psel('v.macros.policy', { allenamento_v1: 'Per chi si allena', generale_amdr_v1: 'Intervalli generali', personalizzata: 'Personalizzati da me' }, mc.policy || 'allenamento_v1', true));
  if (usesKg) mopt += pfField('Peso usato per i grammi per kg', psel('v.macros.weightRef.mode', LBL.wref, (mc.weightRef || {}).mode || 'tendenza', true), 'Mai la pesata di un giorno da sola.') + ((mc.weightRef || {}).mode === 'manuale' ? pfField('Peso (kg)', pinp('v.macros.weightRef.v', mc.weightRef.v, 'num', ' type="number" step="0.1" inputmode="decimal"')) : '');
  if (mopt) s3 += more('mmore', 'Altre opzioni dei macro', '<div class="settings-fields">' + mopt + '</div>');
  if (mc.mode !== 'manuale' && mc.policy === 'personalizzata') {
    var cu = mc.custom || {};
    s3 += '<div class="pf-macro-editor">' + MK3.map(function (m) { var b = cu[m[0]] || {}; return '<div class="pf-macro-card"><h4>' + m[1] + '</h4><div class="settings-fields">' + pfField('Minimo', pinp('v.macros.custom.' + m[0] + '.lo', b.lo, 'num', ' type="number" step="1"')) + pfField('Massimo', pinp('v.macros.custom.' + m[0] + '.hi', b.hi, 'num', ' type="number" step="1"')) + pfField('Unità', psel('v.macros.custom.' + m[0] + '.unit', { g: 'g', 'g/kg': 'g/kg', '%': '%' }, b.unit || 'g')) + '</div></div>'; }).join('') + '</div>';
  }
  s3 += q('Quanti passi vuoi fare al giorno?', '') + '<div class="im-griglia">' + pfField('Almeno', pinp('v.steps.min', v.steps && v.steps.min, 'num', ' type="number" step="500" min="0" inputmode="numeric"' + (hb.steps > 0 ? ' placeholder="' + hb.steps + '"' : ''))) + pfField('Al massimo', pinp('v.steps.max', v.steps && v.steps.max, 'num', ' type="number" step="500" min="0" inputmode="numeric"'), 'Facoltativo.') + '</div>';
  s3 += '%%VIVO%%';
  s3 += more('settimana', 'Calorie diverse in certi giorni', '<div class="settings-fields">' + pfField('Nei giorni della settimana', psel('v.days.mode', { uguale: 'Uguali tutti i giorni', allenamento_riposo: 'Di più quando mi alleno' }, dm.mode || 'uguale', true), dm.mode === 'allenamento_riposo' ? 'Il totale della settimana non cambia: a riposo ne hai un po’ meno.' : '')
    + (dm.mode === 'allenamento_riposo' ? pfField('Quante in più quando ti alleni', pinp('v.days.delta', dm.delta, 'num', ' type="number" step="10" min="0" inputmode="numeric"'), (hb.trainDays || []).length ? '' : 'Scegli i giorni in «Le tue abitudini».') : '') + '</div><p class="ped-qc">Oppure fissa un giorno: gli altri si dividono il resto.</p><div class="ped-week">' + WD.map(function (d, i) { return '<label class="f">' + cap(d) + pinp('v.days.locked.' + i, dm.locked && dm.locked[i] > 0 ? dm.locked[i] : '', 'num', ' type="number" step="10" inputmode="numeric"') + '</label>'; }).join('') + '</div>');
  s3 += more('habits', 'Le tue abitudini', '<p class="ped-qc">Aiutano la stima finché il diario è corto. Quello che non sai lascialo vuoto.</p><div class="settings-fields">'
    + pfField('Passi in un giorno normale, palestra esclusa', pinp('v.habits.steps', hb.steps, 'num', ' type="number" step="500" min="0" inputmode="numeric"'), 'Circa: se registri i passi nel diario uso quelli.')
    + pfField('Passi nel fine settimana (se diversi)', pinp('v.habits.stepsWeekend', hb.stepsWeekend, 'num', ' type="number" step="500" min="0" inputmode="numeric"'))
    + pfField('Quanto cambiano i passi da un giorno all’altro', psel('v.habits.stepsVar', LBL.stepsVar, hb.stepsVar || ''))
    + pfField('Allenamenti a settimana', pinp('v.habits.trainPerWeek', hb.trainPerWeek, 'num', ' type="number" step="1" min="0" max="14"'))
    + pfField('Tipo di allenamento', psel('v.habits.trainType', LBL.trainType, hb.trainType || ''))
    + pfField('Minuti per allenamento', pinp('v.habits.trainMin', hb.trainMin, 'num', ' type="number" step="5" min="0" max="300"'), 'Vuoto: uso la durata tipica delle tue sedute in Hevy.')
    + pfField('Pausa minima tra le serie (minuti)', pinp('v.habits.trainRestMin', hb.trainRestMin, 'num', ' type="number" step="0.5" min="0.5" max="30" inputmode="decimal"'), 'Facoltativo. L’app stima separatamente lo sforzo delle serie e il recupero.')
    + '</div>'
    + '<div class="ped-days"><span class="muted small">Giorni in cui ti alleni di solito (facoltativo):</span>' + WD.map(function (d, i) { return '<label class="ped-chk"><input type="checkbox" data-wd="' + i + '"' + ((hb.trainDays || []).indexOf(i) >= 0 ? ' checked' : '') + '> ' + d + '</label>'; }).join('') + '</div>'
    + '<div class="ped-acts"><span class="muted small">Altre attività abituali non contate nei passi (bici, sport, lavoro fisico…):</span>' + (hb.acts || []).map(function (a, i) {
      return '<div class="ped-act">' + psel('v.habits.acts.' + i + '.type', actTypes(), a.type || 'altro') + '<label class="f">minuti' + pinp('v.habits.acts.' + i + '.min', a.min, 'num', ' type="number" step="5" min="0"') + '</label><label class="f">volte a settimana' + pinp('v.habits.acts.' + i + '.perWeek', a.perWeek, 'num', ' type="number" step="1" min="0" max="14"') + '</label><button type="button" class="linkbtn small" data-pa="act-del" data-i="' + i + '">Togli</button></div>';
    }).join('') + '<button type="button" class="btn ghost fit small" data-pa="act-add">Aggiungi un’attività</button></div>') + '</section>';

  /* 4 · riepilogo: ogni numero, chi l'ha deciso, com'era prima */
  var s4 = '<section class="ped-sec2"><div class="ped-story" id="ped-story" aria-live="polite">' + pedStoryHTML(o, pv) + '</div><div id="ped-issues">' + pedIssuesHTML(o) + '</div>'
    + '<div class="settings-fields">' + pfField('Vale da', pinp('v.from', v.from, 'date', ' type="date"'), activeVersion() ? 'I giorni prima restano con il piano di allora.' : '') + '</div>'
    + more('calc', 'I conti, uno per uno', '<div class="ped-prev" id="ped-prev" aria-live="polite">' + pedPrevHTML(pv) + '</div>' + pfField('Una nota per ricordarti il perché', pinp('v.note', v.note || '', 'str', ' type="text" maxlength="120"'))) + '</section>'
    + '<div class="row"><button type="button" class="btn fit" data-pa="ped-save"' + (why ? ' disabled' : '') + '>Salva il piano</button><button type="button" class="btn ghost fit" data-pa="ped-cancel">Annulla</button><span class="muted small" id="ped-msg">' + esc(why ? 'Manca ancora qualcosa. ' + why + '.' : state.pedMsg || '') + '</span></div>';

  var steps = [['Obiettivo', s1], ['Calorie', s2], ['Macro e passi', s3], ['Riepilogo', s4]];
  return '<div class="profile-wizard ped-v2"><nav class="profile-steps" aria-label="Passi del piano">' + steps.map(function (x, i) { return '<button type="button" data-profile-step="' + i + '"' + (at === i ? ' aria-current="step"' : '') + (i < at ? ' class="is-fatto"' : '') + '><span>' + (i < at ? prSvg('spunta') : i + 1) + '</span>' + x[0] + '</button>'; }).join('') + '</nav>' + prefix
    + steps.map(function (x, i) { return '<section class="profile-step" data-profile-stage="' + i + '"' + (i !== at ? ' hidden' : '') + '>' + x[1].replace('%%VIVO%%', function () { return i === at ? '<div class="ped-live" id="ped-live" aria-live="polite">' + pedLiveHTML(o) + '</div>' : ''; }) + '</section>'; }).join('') + '</div>';
}

/* la foto del profilo dentro «Dati personali»: la stessa in cima al Profilo e, per chi ne ha, agli amici */
function fotoFormHTML(){return fotoHTML(profileDoc().name||S().name||'')+'<div><b>La tua foto</b><small>La vedono solo gli amici che accetti.</small><p><button type="button" class="btn ghost fit small" data-photo>'+(state.avatar?'Cambia':'Aggiungi')+'</button>'+(state.avatar?'<button type="button" class="btn ghost fit small" data-photo-del>Togli</button>':'')+'</p></div>';}
function profHTML(){
  var p=profileDoc(),sc=p.scope||{},rm=p.rmrMeasured||{},wU=p.entered&&p.entered.weightUnit||'kg',hU=p.entered&&p.entered.heightUnit||'cm',nSc=['gravidanza','allattamento','disturbi','condizioni'].filter(function(k){return sc[k];}).length;
  var base='<div class="im-griglia"><div class="im-intera">'+pfField('Nome','<input name="name" type="text" autocomplete="given-name" value="'+esc(p.name||S().name||'')+'">')+'</div>'+pfField('Età','<input name="age" type="number" min="10" max="110" step="1" inputmode="numeric" value="'+esc(p.age==null?'':p.age)+'">')+pfField('Sesso','<select name="sex">'+opts({'':'Non indicato',M:'Maschile',F:'Femminile'},p.sex||'')+'</select>')
    +pfField('Altezza','<div class="pf-unit-pair"><input aria-label="Altezza" name="h" type="number" step="0.5" inputmode="decimal" value="'+esc(p.heightCm==null?'':hU==='in'?rnd(p.heightCm/2.54,1):p.heightCm)+'"><select aria-label="Unità dell’altezza" name="hU">'+opts({cm:'cm',in:'in'},hU)+'</select></div>')+pfField('Peso di partenza','<div class="pf-unit-pair"><input aria-label="Peso di partenza" name="w" type="number" step="0.1" inputmode="decimal" value="'+esc(p.weight==null?'':wU==='lb'?rnd(p.weight/GJM.units.KG_PER_LB,1):p.weight)+'"><select aria-label="Unità del peso" name="wU">'+opts({kg:'kg',lb:'lb'},wU)+'</select></div>')+'</div><p class="ped-qc">Età, sesso, altezza e peso servono solo alla prima stima di quanto consumi. Poi contano le tue pesate.</p>';
  var scope=[['gravidanza','Gravidanza'],['allattamento','Allattamento'],['disturbi','Un disturbo alimentare'],['condizioni','Una terapia o una malattia che cambia peso o appetito']].map(function(x){return '<label class="ped-chk pf-check-card"><input type="checkbox" name="sc_'+x[0]+'"'+(sc[x[0]]?' checked':'')+'><span>'+x[1]+'</span></label>';}).join('');
  var misura='<p class="ped-qc">Se hai fatto un esame del consumo a riposo (calorimetria), qui vale più della stima.</p><div class="im-griglia">'+pfField('Consumo a riposo (kcal)','<input name="rmr" type="number" step="10" inputmode="numeric" value="'+esc(rm.v||'')+'">')+pfField('Peso quel giorno (kg)','<input name="rmrW" type="number" step="0.1" inputmode="decimal" value="'+esc(rm.w||'')+'">')+pfField('Data dell’esame','<input name="rmrD" type="date" value="'+esc(rm.date||'')+'">')+'</div>';
  return '<form id="prof-form" class="stack"><div id="im-foto" class="im-foto">'+fotoFormHTML()+'</div>'+base+pfMore('Gravidanza, terapie e altro'+(nSc?' · '+nSc:''),'<p class="ped-qc">Se una riguarda te, l’app non calcola le calorie: le scegli tu, o chi ti segue.</p><div class="pf-check-grid">'+scope+'</div>',nSc>0)+pfMore('Esame del consumo a riposo'+(rm.v>0?' · '+fmt(rm.v,0)+' kcal':''),misura)+pfMore('Etichette degli alimenti',pfField('Come sono scritte','<select name="labelConv">'+opts({ue:'Europee',usa:'Americane'},p.labelConv==='usa'?'usa':'ue')+'</select>','Le fibre si contano in modo diverso.'))+'<div class="pf-save-row"><button type="submit" class="btn fit">Salva</button><span class="muted small" id="prof-msg" role="status">'+esc(state.profMsg||'')+'</span></div></form>';
}

/* tipo di evento: icona, nome corto, colore, che cosa cambia nei conti */
var EV_VISTA={ferie:['sole','Ferie','#F0A012'],viaggio:['aereo','Viaggio','#0FA3C2'],malattia:['termometro','Malattia','#E0567C'],infortunio:['cerotto','Infortunio','#E8705C'],lavoro:['lavoro','Lavoro','#F08A12'],turni:['orologio','Turni','#6D7AA8'],attivita:['consumo','Attività','#8E55EA'],ripresa:['riparti','Ripresa','#1FA55A'],dieta:['posate','Dieta','#E80E48'],metodo_diario:['matita','Diario','#2F86F5'],ciclo:['goccia','Ciclo','#D43D74'],nota:['info','Altro','#6664E8']};
function eventoEffetto(k){return k==='ciclo'?'Segna il primo giorno: in quei giorni il corpo trattiene acqua e la bilancia conta meno.':GJM.EVENT_KINDS.EXCEPT[k]?'Quei giorni contano meno: il percorso non si azzera.':k==='nota'?'Resta come promemoria: non cambia i conti.':'Da quel giorno l’app ricomincia a imparare quanto consumi.';}
function eventsHTML(){
  var es=((planDoc()||{}).events||[]).slice().sort(function(a,b){return a.from<b.from?1:-1;}),t=todayStr(),vista=function(k){return EV_VISTA[k]||EV_VISTA.nota;},scelti=Object.keys(EV_VISTA).filter(function(k){return EV_KIND[k]&&(k!=='ciclo'||profileDoc().sex!=='M');}),k0=scelti[0];
  var lista=es.length?'<ul class="im-lista">'+es.map(function(e){var x=vista(e.kind);return '<li>'+prIc(x[0],x[2])+'<span><b>'+esc(e.kind==='nota'?e.label||x[1]:cap(EV_KIND[e.kind]||e.kind))+'</b><small>'+(e.to&&e.to!==e.from?fmtDay(e.from)+' – '+fmtDay(e.to):cap(fmtDay(e.from)))+(e.from>t?' · in arrivo':'')+(e.label&&e.kind!=='nota'?'<br>'+esc(e.label):'')+'</small></span><button type="button" class="linkbtn small" data-pa="ev-del" data-id="'+esc(e.id||e.from+e.kind)+'" aria-label="Togli: '+esc(cap(EV_KIND[e.kind]||e.kind))+', '+esc(fmtDay(e.from))+'">Togli</button></li>';}).join('')+'</ul>':'';
  return '<section class="im-nuovo"><h3>Che cosa è successo?</h3><div class="im-tessere" role="group" aria-label="Che cosa è successo?">'+scelti.map(function(k,i){var x=EV_VISTA[k];return '<button type="button" data-ev-k="'+k+'" aria-pressed="'+!i+'" style="--icona:'+x[2]+'"><i aria-hidden="true">'+prSvg(x[0])+'</i>'+x[1]+'</button>';}).join('')+'</div><div class="im-griglia" id="ev-new"><select name="kind" hidden>'+opts(scelti.reduce(function(a,k){a[k]=k;return a;},{}),k0)+'</select>'+pfField('Dal','<input name="from" type="date" value="'+t+'">')+'<div data-ev-fine'+(GJM.EVENT_KINDS.EXCEPT[k0]?'':' hidden')+'>'+pfField('Al','<input name="to" type="date">','Vuoto se non lo sai.')+'</div><div class="im-intera">'+pfField('Una nota','<input name="label" type="text" maxlength="60" placeholder="Facoltativa">')+'</div></div><p class="im-effetto" id="ev-effetto">'+eventoEffetto(k0)+'</p><div class="pf-save-row"><button type="button" class="btn fit" data-pa="ev-add">Aggiungi</button><span class="muted small" id="ev-msg" role="status"></span></div></section>'
    +(lista?'<section class="im-gia"><h3>Quello che hai già segnato</h3>'+lista+'</section>':'');
}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-ev-k]');if(!b)return;var F=b.closest('.im-nuovo'),k=b.dataset.evK;
  F.querySelectorAll('[data-ev-k]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});F.querySelector('[name=kind]').value=k;F.querySelector('[data-ev-fine]').hidden=!GJM.EVENT_KINDS.EXCEPT[k]&&k!=='infortunio';if(F.querySelector('[data-ev-fine]').hidden)F.querySelector('[name=to]').value='';F.querySelector('#ev-effetto').textContent=eventoEffetto(k);profileChanged(F.querySelector('[name=kind]'));
});

function profileSupLabel(s){var l=s&&s.label||{};return '<div class="im-griglia">'+pfField('Una porzione è','<input name="lq" type="number" step="0.1" min="0" value="'+esc(l.qty!=null?l.qty:'')+'" placeholder="es. 30">')+pfField('Unità','<select name="lu">'+opts({g:'g',ml:'ml',capsule:'capsule',mg:'mg'},l.unit||'g')+'</select>')+pfField('Calorie','<input name="lk" type="number" step="1" min="0" value="'+esc(l.kcal!=null?l.kcal:'')+'">')+pfField('Proteine (g)','<input name="lp" type="number" step="0.1" min="0" value="'+esc(l.p!=null?l.p:'')+'">')+pfField('Carboidrati (g)','<input name="lc" type="number" step="0.1" min="0" value="'+esc(l.c!=null?l.c:'')+'">')+pfField('Grassi (g)','<input name="lf" type="number" step="0.1" min="0" value="'+esc(l.f!=null?l.f:'')+'">')+'</div>';}
/* i più comuni: un tocco scrive nome, ingrediente e unità */
var SUP_DICE={creatina:'All’inizio trattiene un po’ di acqua: la bilancia sale, ma non è grasso.',calorico:'Conta quando lo metti nel diario.'};
var SUP_PRONTI=[['Creatina','creatina','g',5],['Proteine in polvere','proteine del siero','g',30],['Caffeina','caffeina','mg',200],['Omega 3','omega 3','capsule',2],['Vitamina D','vitamina D','capsule',1],['Multivitaminico','vitamine','capsule',1]];
function suppHTML(){
  var ss=(planDoc()||{}).supplements||[],t=todayStr();
  var h=ss.map(function(s,i){
    var evs=(s.events||[]).slice().sort(function(a,b){return a.date<b.date?-1:1;}),last=evs[evs.length-1],inf=GJM.supp.info(s),nut=inf.nutrients,u=esc(s.unit||'g'),stato=!last?'Da completare':inf.attivo?'In uso':'Sospeso';
    var inDiary=nut&&nut.kcal>0&&((state.days.get(t)||{}).meals||[]).some(function(m){return m.srcKey==='sup:'+s.id+':'+t;});
    var cambia='<div class="ped-act pf-sup-event"><div class="im-griglia"><div class="im-intera">'+pfField('Che cosa cambia','<select name="t">'+opts(SUP_EV,inf.attivo?'variazione':last?'ripresa':'avvio')+'</select>')+'</div>'+pfField('Dal','<input name="d" type="date" value="'+t+'">')+pfField('Dose ('+u+')','<input name="q" type="number" step="0.1" inputmode="decimal" placeholder="Facoltativa">')+'</div><button type="button" class="btn fit small" data-pa="sup-ev" data-i="'+i+'">Segna</button></div>'+(evs.length?'<ul class="p2-evl">'+evs.slice().reverse().map(function(e){return '<li><b>'+esc(SUP_EV[e.type]||e.type)+'</b> · '+fmtShort(e.date)+(e.dose?' · '+fmt(e.dose,1)+' '+u:'')+'</li>';}).join('')+'</ul>':'');
    var edit='<div data-supedit="'+i+'"><div class="im-griglia"><div class="im-intera">'+pfField('Nome','<input name="name" type="text" maxlength="40" value="'+esc(s.name||'')+'">')+'</div>'+pfField('Ingrediente','<input name="ing" type="text" maxlength="40" value="'+esc(s.ingredient||'')+'">')+pfField('Unità','<select name="unit">'+opts({g:'g',mg:'mg',capsule:'capsule',ml:'ml'},s.unit||'g')+'</select>')+'</div>'+pfMore('Calorie e macro dell’etichetta',profileSupLabel(s))+'</div><div class="pf-save-row"><button type="button" class="btn fit small" data-pa="sup-edit" data-i="'+i+'">Salva</button><span class="muted small" data-supmsg="'+i+'"></span></div><button type="button" class="linkbtn small pf-remove" data-pa="sup-del" data-i="'+i+'">Togli questo integratore</button>';
    return '<article class="im-sup" data-sup="'+i+'"><header>'+prIc('integratori','#1FA55A')+'<span><b>'+esc(s.name||'Integratore')+'</b><small>'+(last&&last.dose?fmt(last.dose,1)+' '+u+(last.freq?' '+esc(last.freq):''):'Dose non scritta')+(evs[0]?' · '+alD('dal',evs[0].date):'')+'</small></span><em class="im-stato is-'+(!last?'boh':inf.attivo?'si':'no')+'">'+stato+'</em></header>'
      +(nut&&nut.kcal>0?inDiary?'<p class="im-effetto">Già nel diario di oggi.</p>':'<button type="button" class="btn ghost" data-pa="sup-diary" data-i="'+i+'">Metti una dose nel diario di oggi</button>':'')+'<p class="im-effetto">'+(SUP_DICE[inf.cat]||'Non cambia i conti.')+'</p>'+pfMore(last?'Cambia dose, sospendi o riprendi':'Scrivi quando hai iniziato',cambia)+pfMore('Modifica o togli',edit)+'</article>';
  }).join('');
  var form='<div id="sup-new"><div class="im-pronti" role="group" aria-label="I più comuni">'+SUP_PRONTI.map(function(x,i){return '<button type="button" data-sup-p="'+i+'">'+x[0]+'</button>';}).join('')+'</div><div class="im-griglia"><div class="im-intera">'+pfField('Nome','<input name="name" type="text" maxlength="40" placeholder="Per esempio creatina">')+'</div>'+pfField('Dose','<input name="dose" type="number" step="0.1" inputmode="decimal">')+pfField('Unità','<select name="unit">'+opts({g:'g',mg:'mg',capsule:'capsule',ml:'ml'},'g')+'</select>')+pfField('Ogni quanto','<input name="freq" type="text" maxlength="30" placeholder="al giorno">')+pfField('Da quando','<input name="from" type="date" value="'+t+'">')+'</div><label class="ped-chk pf-check-card"><input type="checkbox" name="load"><span>Ho iniziato con una fase di carico</span></label>'+pfMore('Ingrediente, calorie e macro','<div class="settings-fields">'+pfField('Ingrediente','<input name="ing" type="text" maxlength="40">')+'</div>'+profileSupLabel(null))+'</div><div class="pf-save-row"><button type="button" class="btn fit" data-pa="sup-add">Aggiungi</button><span class="muted small" id="sup-msg" role="status"></span></div>';
  return h+pfSection('Aggiungi un integratore','',form);
}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-sup-p]');if(!b)return;var F=b.closest('#sup-new'),x=SUP_PRONTI[+b.dataset.supP],q=function(n){return F.querySelector('[name='+n+']');};
  q('name').value=x[0];q('ing').value=x[1];q('unit').value=x[2];q('dose').value=x[3];if(!q('freq').value)q('freq').value='al giorno';F.querySelectorAll('[data-sup-p]').forEach(function(y){y.setAttribute('aria-pressed',String(y===b));});profileChanged(q('name'));
});

var PROFILE_ROWS={piano:{t:'Il mio piano'},modifica:{t:'Il mio piano',s:'',ic:'obiettivo',c:'#E80E48',dove:'riserva'},storia:{t:'Piani di prima e programmati',s:'Li puoi rivedere e rimettere in uso',ic:'storia',c:'#E0567C',dove:'piano'},tu:{t:'Dati personali',s:'Servono a stimare quante calorie consumi',ic:'tu',c:'#2F86F5',dove:'tu'},lavoro:{t:'Lavoro',s:'Quanto ti fa consumare in più',ic:'lavoro',c:'#F08A12',dove:'tu'},eventi:{t:'Eventi del percorso',s:'Ferie, malattia e cambiamenti: i conti ne tengono conto',ic:'eventi',c:'#9B5BE8',dove:'tu'},integratori:{t:'Integratori',s:'Che cosa prendi, quanto e da quando',ic:'integratori',c:'#1FA55A',dove:'tu'},passi:{t:'Che cosa contano i passi',s:'Per i giorni importati da un’altra app',ic:'passi',c:'#0FA3C2',dove:'archivio'},hevy:{t:'Periodi coperti da Hevy',s:'In questi giorni l’app sa di avere tutte le sedute',ic:'seduta',c:'#8E55EA',dove:'archivio'},conferma:{t:'Giornate da confermare',s:'Le calorie di questi giorni sono complete?',ic:'diario',c:'#D69A00',dove:'dati'},migrazione:{t:'Dati del vecchio sito',s:'Che cosa è stato portato qui',ic:'archivio',c:'#6D7AA8',dove:'archivio'}};
PF_ROWS.forEach(function(r){var x=PROFILE_ROWS[r.id];if(x){r.t=x.t;r.sub=x.s;r.dove=x.dove;if(x.ic){r.ic=x.ic;r.c=x.c;}}});
PF_ROWS[1].v=function(){return state.ped?'In modifica':'';};
PF_ROWS.filter(function(r){return r.id==='storia';})[0].show=function(){return planVersions().length>1;};
PF_ROWS.filter(function(r){return r.id==='lavoro';})[0].v=function(){return profileSummary('lavoro');};
PF_ROWS.filter(function(r){return r.id==='eventi'||r.id==='integratori';}).forEach(function(r){var key=r.id==='eventi'?'events':'supplements',noun=r.id==='eventi'?'evento':'prodotto',plural=r.id==='eventi'?'eventi':'prodotti';r.v=function(){var n=((planDoc()||{})[key]||[]).length;return n?n+' '+(n===1?noun:plural):'Nessuno';};});


/* Profile navigation, one-topic editor and confirmation-aware save feedback. */
var PR_VISTE=['plan','journey','notices','settings'],ProfileUX={view:'plan',active:null,records:{},seq:0,closing:0,observer:null};
function profileRecord(id){return ProfileUX.records[id]||(ProfileUX.records[id]={state:'clean',dirty:false,rev:0,submitted:false,pending:0,serial:0,paths:{},seq:0,scroll:0});}
function profileText(el,text){if(el&&el.textContent!==text)el.textContent=text;}
function profileRow(id){return PF_ROWS.filter(function(r){return r.id===id;})[0];}
function profileCompactNumber(n){return fmt(n,Math.abs(n-Math.round(n))>.001?1:0);}
function profileWorkDays(days){var list=(days||[]).slice().sort(function(a,b){return a-b;});if(!list.length)return '';if(list.length===7)return 'tutti i giorni';var ranges=[],run=[list[0]];for(var i=1;i<list.length;i++){if(list[i]===list[i-1]+1)run.push(list[i]);else{ranges.push(run);run=[list[i]];}}ranges.push(run);if(ranges.length>1&&list[0]===0&&list[list.length-1]===6){var first=ranges.shift(),last=ranges.pop();ranges.unshift(last.concat(first));}return ranges.map(function(x){return x.length>2?WD[x[0]]+'–'+WD[x[x.length-1]]:x.map(function(d){return WD[d];}).join(', ');}).join(', ');}
function profileSummary(id){
  var p=profileDoc(),v=activeVersion();
  if(id==='tu')return [p.age?p.age+' anni':null,p.heightCm?profileCompactNumber(p.heightCm)+' cm':null].filter(Boolean).join(' · ')||'Da completare';
  if(id==='modifica'){var z=state.E&&state.E.plan&&state.E.plan.active;return v?(z&&z.kcal?fmt(z.kcal,0)+' kcal al giorno · ':'')+profilePhase(v.goal&&v.goal.phase):'Crea il tuo primo piano';}
  if(id==='lavoro'){var j=profileCurrentJob();if(!j)return 'Nessuno: non conto niente';return (j.from>todayStr()?cap(alD('dal',j.from))+' · ':'')+profileCompactNumber(lavoroOre(j))+' ore a settimana'+(j.days&&j.days.length?' · '+profileWorkDays(j.days):'');}
  if(id==='integratori'){var ss=(planDoc()||{}).supplements||[],names=ss.filter(function(s){return GJM.supp.info(s).attivo;}).map(function(s){return s.name||'Integratore';});return names.length?names.slice(0,2).join(' · ')+(names.length>2?' e altri '+(names.length-2):''):ss.length?'Niente in uso adesso':'Nessuno';}
  if(id==='eventi'){var es=((planDoc()||{}).events||[]).slice().sort(function(a,b){return a.from<b.from?1:-1;});return es.length?cap(EV_KIND[es[0].kind]||es[0].kind)+' · '+fmtDay(es[0].from):'Nessuno';}
  var r=profileRow(id);return r&&r.v?r.v():'';
}

function buildProfile(){
  var sec=$('#tab-dati'),box=$('#plan-box');if(!sec||!box||sec.dataset.pf)return;sec.dataset.pf='otto';sec.setAttribute('data-ib-keep','');
  var setPanel=box.closest('.panel'),acct=$('#acct-out').closest('.panel'),hevy=$('#hevy-panel'),legacy=$('#sync-btn')&&$('#sync-btn').closest('.panel'),backup=Array.prototype.filter.call(sec.querySelectorAll('.panel'),function(p){return !!p.querySelector('#bk-down');})[0];
  var lead=sec.querySelector('.area-lead');if(lead)lead.remove();
  var testa=document.createElement('div');testa.className='pr-testa';testa.innerHTML='<div id="pr-chi"></div><div class="segbar profile-switch" role="tablist" aria-label="Sezioni del profilo">'+[['plan','Piano'],['journey','Percorso'],['notices','Avvisi <span class="notice-count" hidden></span>'],['settings','Impostazioni']].map(function(x,i){return '<button type="button" role="tab" id="profile-tab-'+x[0]+'" data-profile-view="'+x[0]+'" aria-controls="profile-'+x[0]+'-panel" aria-selected="'+!i+'" tabindex="'+(i?-1:0)+'">'+x[1]+'</button>';}).join('')+'</div>';
  var old=sec.querySelector(':scope > .segbar');if(old)old.replaceWith(testa);else sec.insertBefore(testa,setPanel);
  var notice=document.createElement('div');notice.id='profile-notice';notice.className='profile-notice';notice.hidden=true;notice.innerHTML='<span role="status" aria-live="polite"></span><button type="button" class="linkbtn small" data-profile-resume>Apri</button>';sec.insertBefore(notice,setPanel);
  setPanel.classList.add('pf-settings');var vista=function(k,h){return '<section id="profile-'+k+'-panel" class="profile-view" role="tabpanel" aria-labelledby="profile-tab-'+k+'" hidden>'+h+'</section>';};
  box.innerHTML=vista('plan','<div id="profile-current-plan"></div>')+vista('journey','<div id="pr-percorso"></div>')+vista('notices','<div id="notices-body"></div>')+vista('settings','<div id="profile-settings-menu"></div>')+'<div id="pr-riserva" hidden></div>';
  /* le voci, per argomento: prima quelle che si cambiano più spesso */
  var menu=$('#profile-settings-menu'),G={};[['piano','Il mio piano'],['tu','Su di te'],['app','L’app'],['dati','I tuoi dati'],['aiuto','Account e aiuto']].forEach(function(x){var g=document.createElement('div');g.className='pr-gr';g.innerHTML='<h3>'+x[1]+'</h3><div class="pr-lista"></div>';menu.appendChild(g);G[x[0]]=g.lastElementChild;});
  G.piano.innerHTML='<div id="pr-menu-piano"></div>';
  var advanced=document.createElement('details');advanced.className='profile-archive';advanced.id='profile-advanced';advanced.innerHTML='<summary class="pr-m">'+prIc('archivio','#6D7AA8')+'<span><b>Dettagli dei dati</b><small>Passi, periodi coperti, vecchio sito</small></span></summary><div class="profile-archive-body"></div>';
  var testo=function(ic,c,t,id){return prIc(ic,c)+'<span><b>'+t+'</b><small'+(id?' id="'+id+'"':'')+'></small></span><em class="profile-draft-badge" hidden>Bozza</em><u aria-hidden="true">›</u>';};
  PF_ROWS.forEach(function(r){
    var d=document.createElement(r.id==='piano'?'section':'details');d.id='pf-'+r.id;d.dataset.ibt=r.t;
    if(r.id==='piano'){d.className='pr-viva';d.open=true;d.innerHTML='<span id="pfv-piano" hidden></span><div class="pf-body"></div>';$('#profile-current-plan').appendChild(d);return;}
    d.className='profile-menu-row';d.dataset.profileEditor=r.id;d.innerHTML='<summary class="pr-m">'+testo(r.ic,r.c,esc(r.t),'pfv-'+r.id)+'</summary><div class="pf-body"></div>';
    d.addEventListener('toggle',function(){if(d.open&&(!ProfileUX.active||ProfileUX.active.node!==d))profileOpen(r.id);});
    (r.dove==='archivio'?advanced.lastElementChild:r.dove==='riserva'?$('#pr-riserva'):G[r.dove]).appendChild(d);
  });
  function tool(panel,id,title,copy,ic,color,dove){if(!panel)return;var d=document.createElement('details');d.id='profile-tool-'+id;d.className='profile-tool profile-menu-row';d.dataset.profileTool=id;d.dataset.ibt=title;d.dataset.desc=copy;d.dataset.ic=ic;d.dataset.c=color;d.innerHTML='<summary class="pr-m">'+testo(ic,color,title,'ptv-'+id)+'</summary><div class="profile-tool-body"></div>';d.querySelector('small').textContent=copy;panel.classList.add('pf-panel');d.lastElementChild.appendChild(panel);(dove==='archivio'?advanced.lastElementChild:G[dove]).appendChild(d);d.addEventListener('toggle',function(){if(d.open&&(!ProfileUX.active||ProfileUX.active.node!==d))profileOpen('tool:'+id);});}
  tool($('#aspetto-panel'),'aspetto','Aspetto','Tema e vista semplice','aspetto','#6664E8','app');tool($('#peso-panel'),'peso','Promemoria e bilancia','Un avviso ogni mattina, o il peso che arriva da solo','campana','#2F86F5','app');
  tool(hevy,'import','Importa gli allenamenti','Dal file di Hevy','carica','#8E55EA','dati');tool(backup,'backup','Copia di sicurezza','Scarica, ripristina o ricomincia','copia','#1FA55A','dati');G.dati.appendChild(advanced);
  tool(acct,'account','Account','Accesso, uscita, cancellazione','account','#6D7AA8','aiuto');tool(legacy,'legacy','Importa dal vecchio sito','Recupera i dati della versione precedente','carica','#6D7AA8','archivio');
  var aiuto=document.createElement('div');aiuto.innerHTML='<button type="button" class="pr-m" data-profile-help>'+prIc('aiuto','#D69A00')+'<span><b>Come funziona</b><small>Ogni numero dell’app, spiegato</small></span><u aria-hidden="true">›</u></button>';G.aiuto.appendChild(aiuto.firstChild);
  var dc=$('#dati-count');if(dc)advanced.lastElementChild.appendChild(dc);var unsaved=$('#unsaved-panel');if(unsaved)menu.insertBefore(unsaved,menu.firstChild);
  var dialog=document.createElement('dialog');dialog.id='profile-dialog';dialog.className='profile-modal';dialog.setAttribute('aria-labelledby','profile-dialog-title');dialog.setAttribute('aria-describedby','profile-dialog-description');dialog.innerHTML='<div class="profile-modal-inner"><header class="profile-modal-head"><span id="profile-dialog-ic"></span><div><h2 id="profile-dialog-title" tabindex="-1"></h2><p id="profile-dialog-description"></p></div><button type="button" class="profile-modal-close" data-profile-close aria-label="Chiudi">×</button></header><div class="profile-modal-body"></div><footer class="profile-modal-foot"><div id="profile-save-status" role="status" aria-live="polite" aria-atomic="true"></div><div class="profile-modal-actions"><button type="button" class="btn ghost fit" data-profile-discard>Annulla</button><button type="button" class="btn ghost fit" data-profile-prev hidden>Indietro</button><button type="button" class="btn fit" data-profile-commit>Salva</button></div></footer></div>';
  box.appendChild(dialog);dialog.addEventListener('cancel',function(e){e.preventDefault();profileClose();});dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)profileClose();}});
  dialog.addEventListener('keydown',function(e){if(e.key!=='Tab')return;var list=Array.prototype.filter.call(dialog.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]'),function(x){return !x.disabled&&x.getClientRects().length;});if(!list.length)return;var first=list[0],last=list[list.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('#profile-dialog-title'))){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
  bindPlan(box);profileSetView('plan');try{renderNotices(false);}catch(e){}
  if(window.visualViewport){var fit=function(){dialog.style.setProperty('--profile-vh',window.visualViewport.height+'px');dialog.style.setProperty('--profile-vtop',window.visualViewport.offsetTop+'px');};window.visualViewport.addEventListener('resize',fit);window.visualViewport.addEventListener('scroll',fit);fit();}
}

function profileSetView(view,focus){
  ProfileUX.view=PR_VISTE.indexOf(view)>=0?view:'plan';PR_VISTE.forEach(function(k){var b=$('#profile-tab-'+k),p=$('#profile-'+k+'-panel'),on=k===ProfileUX.view;if(p)p.hidden=!on;if(b){b.setAttribute('aria-selected',on?'true':'false');b.tabIndex=on?0:-1;if(focus&&on)b.focus();}});if(ProfileUX.view==='journey')renderPercorso();pianoPopupPresto(80);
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
  profileText($('#profile-dialog-title'),id==='modifica'?(activeVersion()?'Modifica il piano':'Imposta il piano'):node.dataset.ibt||'Impostazioni');profileText($('#profile-dialog-description'),id==='modifica'?'':r?r.sub||'':node.dataset.desc||'');$('#profile-dialog-ic').innerHTML=prIc(r?r.ic:node.dataset.ic||'tu',r?r.c:node.dataset.c);dialog.dataset.k=id.replace('tool:','t-');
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
function renderSettings(){
  profileSourceSettings();if(!onScreen('tab-dati'))return;
  PF_ROWS.forEach(function(r){if(r.id==='piano')return;var node=$('#pf-'+r.id),value=$('#pfv-'+r.id);if(!node)return;var text='';try{text=profileSummary(r.id);}catch(e){}profileText(value,text||r.sub||'');var badge=node.querySelector('.profile-draft-badge');if(badge)badge.hidden=!profileRecord(r.id).dirty;});
  ['aspetto','peso','import','account'].forEach(function(k){var e=$('#ptv-'+k),t=null;try{t=strumentoValore(k);}catch(x){}if(e&&t!=null)profileText(e,t);});
  var m=$('#pr-menu-piano'),h=pianoMenuHTML();if(m&&m._h!==h){m._h=h;m.innerHTML=h;}profilePaint();
}

function profileStatusText(rec){
  if(rec.state==='error')return rec.error||'Salvataggio non riuscito. Rivedi i dati e riprova.';
  if(rec.state==='queued'||rec.state==='waiting')return rec.persisted===false?'Non ancora sincronizzato: tieni aperta questa pagina.':'In attesa di sincronizzazione. L’app riprova automaticamente.';
  if(rec.state==='saving')return 'Salvataggio in corso…';
  if(rec.state==='preview')return 'Anteprima: queste modifiche non vengono salvate.';
  if(rec.dirty)return 'Non ancora salvato';
  if(rec.state==='saved')return 'Salvato';
  return '';
}
function profilePaint(){
  var a=ProfileUX.active;if(a){var rec=a.record,st=$('#profile-save-status');profileText(st,profileStatusText(rec));st.dataset.state=rec.state==='clean'&&rec.dirty?'draft':rec.state;
    ['#prof-msg','#job-msg','#ev-msg','#sup-msg'].forEach(function(id){var e=a.node.querySelector(id);if(e&&/salvat|sincronizz|versione/i.test(e.textContent))profileText(e,profileStatusText(rec));});
    if(a.id==='modifica'&&!state.ped&&rec.submitted){var body=a.node.querySelector('.pf-body'),html='<div class="profile-save-result" data-state="'+rec.state+'"><span class="profile-result-mark" aria-hidden="true">'+(rec.state==='saved'?'✓':rec.state==='error'?'!':'↗')+'</span><h3>'+(rec.state==='saved'?'Piano salvato':rec.state==='error'?'Il piano richiede attenzione':rec.state==='preview'?'Anteprima del piano':'Aggiornamento in corso')+'</h3><p>'+esc(profileStatusText(rec))+'</p></div>';if(body._result!==html){body._result=html;body.innerHTML=html;}}
    profileSyncFooter();
  }
  var chosen=null;Object.keys(ProfileUX.records).forEach(function(k){var r=ProfileUX.records[k];if((r.dirty||r.state!=='clean')&&(!chosen||r.seq>chosen.rec.seq))chosen={id:k,rec:r};});var notice=$('#profile-notice');if(notice){notice.hidden=!chosen;if(chosen){notice.dataset.state=chosen.rec.state;profileText(notice.querySelector('[role=status]'),profileStatusText(chosen.rec));notice.querySelector('button').dataset.profileResume=chosen.id;profileText(notice.querySelector('button'),chosen.rec.dirty?'Riprendi':'Dettagli');}}
}
function profileSourceButton(){var a=ProfileUX.active;if(!a)return null;var n=a.node;if(a.id==='tu')return n.querySelector('button[type=submit]');if(a.id==='modifica')return state.ped?n.querySelector('[data-pa=ped-save]'):null;var keys={lavoro:'job-add',eventi:'ev-add',passi:'sem-add'};if(keys[a.id]){var bk=n.querySelector('[data-pa="'+keys[a.id]+'"]');for(var pk=bk&&bk.parentElement;pk&&pk!==n;pk=pk.parentElement)if(pk.tagName==='DETAILS'&&!pk.open)return null;return bk;}if(a.id==='integratori'&&a.record.suppKey){var k=a.record.suppKey,b=n.querySelector('[data-pa="'+k.pa+'"]'+(k.i!=null?'[data-i="'+k.i+'"]':''));for(var p=b&&b.parentElement;p&&p!==n;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open)return null;return b;}return null;}
function profileSyncFooter(){
  var a=ProfileUX.active;if(!a)return;var rec=a.record,commit=$('[data-profile-commit]'),prev=$('[data-profile-prev]'),cancel=$('[data-profile-discard]'),source=profileSourceButton(),wizard=a.id==='modifica'&&state.ped,stage=wizard?state.ped.uiStep||0:3;
  prev.hidden=!wizard||stage===0;cancel.hidden=a.id==='modifica'&&!state.ped&&rec.submitted&&!(rec.state==='error'&&rec.planDraft);cancel.disabled=rec.pending>0;profileText(cancel,rec.dirty||wizard?'Annulla':'Chiudi');
  a.node.querySelectorAll('.profile-managed-save').forEach(function(x){if(x!==source)x.classList.remove('profile-managed-save');});if(source)source.classList.add('profile-managed-save');
  var text=wizard&&stage<3?'Continua':source?source.textContent.trim():a.id==='integratori'?'Aggiungi':a.id==='modifica'&&rec.state==='error'&&rec.planDraft?'Rivedi la bozza':'Chiudi';profileText(commit,text);
  commit.disabled=wizard&&stage<3?false:!!source&&(!!source.disabled||rec.pending>0||rec.submitted&&!rec.dirty&&(rec.state==='saved'||rec.state==='queued'||rec.state==='waiting'));
  if(a.id.indexOf('tool:')===0||!source&&!wizard&&a.id!=='integratori'&&a.id!=='modifica'){commit.hidden=true;}else commit.hidden=false;
  var piede=$('#profile-dialog .profile-modal-foot');if(piede)piede.hidden=commit.hidden&&prev.hidden&&!profileStatusText(rec);
  if(wizard&&stage===3&&source&&source.disabled){var m=a.node.querySelector('#ped-msg');if(m&&m.textContent.trim()){profileText($('#profile-save-status'),m.textContent.trim());$('#profile-save-status').dataset.state='error';}}
}
function profileChanged(target){var a=ProfileUX.active;if(!a||!a.node.contains(target))return;var r=a.record;r.rev++;r.dirty=true;r.seq=++ProfileUX.seq;if(!r.pending)r.state='draft';a.node.querySelectorAll('[aria-invalid=true]').forEach(function(el){el.removeAttribute('aria-invalid');el.removeAttribute('aria-errormessage');if(el.dataset.profileDescription!=null){if(el.dataset.profileDescription)el.setAttribute('aria-describedby',el.dataset.profileDescription);else el.removeAttribute('aria-describedby');delete el.dataset.profileDescription;}});a.node.querySelectorAll('.profile-field-error').forEach(function(el){el.remove();});profileChooseSupplement(target);profilePaint();}
function profileFieldError(el,message){var label=el.closest('label');if(!label)return;el.setAttribute('aria-invalid','true');var hint=label.querySelector('.profile-field-error');if(!hint){hint=document.createElement('small');hint.className='profile-field-error';hint.id='profile-error-'+(ProfileUX.active.id+'-'+(el.name||++ProfileUX.seq)).replace(/[^a-z0-9_-]/gi,'-');label.appendChild(hint);}hint.textContent=message;if(el.dataset.profileDescription==null)el.dataset.profileDescription=el.getAttribute('aria-describedby')||'';el.setAttribute('aria-errormessage',hint.id);el.setAttribute('aria-describedby',[el.dataset.profileDescription,hint.id].filter(Boolean).join(' '));}
function profileChooseSupplement(target){var a=ProfileUX.active;if(!a||a.id!=='integratori')return;var owner=target.closest('.ped-act,[data-supedit],#sup-new'),button=null;if(owner){if(owner.id==='sup-new')button=a.node.querySelector('[data-pa=sup-add]');else if(owner.matches('[data-supedit]'))button=owner.parentElement.querySelector('[data-pa=sup-edit]');else button=owner.querySelector('[data-pa=sup-ev]');}else{var more=target.closest('details.pf-more');if(more&&more.open)button=more.querySelector('[data-pa=sup-add],[data-pa=sup-edit],[data-pa=sup-ev]');}if(button)a.record.suppKey={pa:button.dataset.pa,i:button.dataset.i};}
function profileValidation(){var a=ProfileUX.active;if(!a||a.record.pending)return;var msgs=Array.prototype.map.call(a.node.querySelectorAll('#prof-msg,#job-msg,#ev-msg,#sup-msg,#ped-msg,[data-supmsg]'),function(e){return e.textContent.trim();}).filter(function(s){return s&&(/^Non salv/i.test(s)||!/salvat|sincronizz|confermat|anteprima:/i.test(s));});var error=msgs.join(' ');if(a.id==='modifica'&&state.ped&&state.pedMsg&&/^Non salvato/.test(state.pedMsg))error=state.pedMsg;if(!error)return;a.record.state='error';a.record.error=error;
  var targets=[];if(a.id==='tu'){if(/altezza/i.test(error))targets.push('[name=h]');if(/peso/i.test(error))targets.push('[name=w]');if(/età/i.test(error))targets.push('[name=age]');}else{if(/nome/i.test(error))targets.push('[name=name]');if(/ore/i.test(error))targets.push('[name=hd],[name=hw]');if(/data|inizio|fine/i.test(error))targets.push(a.id==='eventi'||/fine/i.test(error)?'[name=to],[name=from]':'[name=from]');}
  targets.forEach(function(sel){a.node.querySelectorAll(sel).forEach(function(el){if(el.getClientRects().length)profileFieldError(el,error);});});profilePaint();var first=a.node.querySelector('[aria-invalid=true]');if(first){first.focus();first.scrollIntoView({block:'center',behavior:RM?'auto':'smooth'});}}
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
  var edit=e.target.closest('[data-profile-edit]'),open=e.target.closest('[data-profile-open]');if(edit||open){profileOpen(edit?'modifica':open.dataset.profileOpen,edit||open);if(edit&&state.ped&&/^[0-3]$/.test(edit.dataset.profileEdit||'')&&(state.ped.uiStep||0)!==+edit.dataset.profileEdit){state.ped.uiStep=+edit.dataset.profileEdit;pedRender();$('#profile-dialog .profile-modal-body').scrollTop=0;}return;}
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
document.addEventListener('keydown',function(e){var b=e.target.closest('.profile-switch [data-profile-view]');if(!b||['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)<0)return;e.preventDefault();var V=PR_VISTE,i=V.indexOf(b.dataset.profileView);profileSetView(e.key==='Home'?V[0]:e.key==='End'?V[3]:V[(i+(e.key==='ArrowRight'?1:V.length-1))%V.length],true);});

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
  rows.push(p2tile('Quanto era sicura la stima '+alD('al',date),lb('conf',cf.level),esc(confidenceDetail(E).summary),{rule:'margine'}));
  rows.push(p2tile('Peso, tendenza',tr&&!tr.none?fmt(tr.v,1)+' kg':'—',tr&&!tr.none?'Tendenza ricostruita con le pesate fino '+alD('al',date)+'. Ultima pesata: '+fmt(tr.last.w,1)+' kg '+ilD(tr.last.d)+'.':'Nessuna pesata disponibile fino a questa data.',{rule:'tendenza'}));
  box.innerHTML=needSummaryWrap(weekly.view,context.view,date,maintenanceHeroHTML(weekly.view,{historical:true,date:date,E:weekly.E,weekError:weekly.error})+dailyEnergyHTML(context.view,context)+'<div class="p2-tiles">'+rows.join('')+'</div>');
}
function maintenanceSpan(r) { return fmt(r.lo,0)+'–'+fmt(r.hi,0)+' kcal/giorno'; }
function maintenanceRangeLabel(r) { return 'Può essere fra '+fmt(r.lo,0)+' e '+fmt(r.hi,0)+' kcal'; }
function routineEnergyHTML(r) {
  var j=r.routine.job, a=[], R=r.routine;
  var hours=j&&j.days&&j.days.length?j.days.length+' giorni × '+fmt(j.hours,1)+' h · '+esc(j.days.map(function(x){return WD[x];}).join(', ')):
    j&&j.hoursWeek>0?fmt(j.hoursWeek,0)+' ore a settimana':'Nessun lavoro impostato';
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
  selectedJob=GJM.jobAt((planDoc()||{}).jobs,selectedDate);
  var weekday=(new Date(selectedDate+'T00:00:00Z').getUTCDay()+6)%7;
  var scheduledRest=selectedJob&&selectedJob.days&&selectedJob.days.length&&selectedJob.days.indexOf(weekday)<0;
  var jobLabel=scheduledRest?'Oggi non hai lavorato':(src.job||'').replace(/\s*\(dichiarato\)/gi,'')||(p.job===0?'Nessun lavoro impostato':'Non disponibile');
  var sessions=Array.from(state.workouts.values()).filter(function(w){return w.date===selectedDate;}).sort(function(a,b){return (a.start||'').localeCompare(b.start||'');});
  var gy=a.gym||{},dayRec=state.days.get(selectedDate)||{},workoutNote='';
  /* una seduta importata vale più della spunta di riposo; senza sedute, il riposo confermato vale più della routine */
  var workoutLabel=sessions.length?sessions.map(function(w){return w.title||w.name||'Seduta senza titolo';}).join(' · ')
    :gy.k>0.5?(past?'Seduta non registrata: conto la tua routine':'Nessuna seduta registrata finora: conto la tua routine')
    :dayRec.riposo===true?'Riposo confermato da te'
    :/hevy/i.test(gy.orig||'')?'Nessuna seduta: riposo':'Nessun allenamento';
  if(dayRec.riposo===true&&sessions.length)workoutNote='Questo giorno era segnato come riposo, ma c’è una seduta importata da Hevy: conto la seduta.';
  else if(!sessions.length&&dayRec.riposo!==true&&gy.k>0.5)workoutNote=(gy.orig?cap(String(gy.orig).replace(/,\s*energia media.*$/i,''))+'. ':'')+'Si aggiorna quando importi le sedute da Hevy o segni il riposo.';
  var status=closed?'Calcolato dal diario completo':past?'Diario non completo: è una stima':'Previsione: si aggiorna quando completi il diario';
  var dateLabel=past?cap(fmtDay(options.date)):'Oggi, '+fmtDay(view.today&&view.today.d||todayStr());
  return '<div class="daily-energy de2" role="group" aria-label="Quanto consumi nel giorno scelto"><div class="de-main"><span class="daily-energy-title">'+(past?'Quanto hai consumato':'Quanto consumi')+'</span><strong class="daily-energy-date">'+esc(dateLabel)+'</strong><div class="de-value"><b>'+fmt(x.C,0)+'</b><span>kcal</span></div><span class="de-status'+(closed?' is-done':'')+'">'+status+'</span></div>'
    +'<dl class="de-facts"><div><dt>Lavoro</dt><dd>'+esc(jobLabel)+'</dd></div><div><dt>Allenamento</dt><dd>'+esc(workoutLabel)+(workoutNote?'<small>'+esc(workoutNote)+'</small>':'')+'</dd></div><div><dt>Passi</dt><dd>'+(a.steps!=null?fmt(a.steps,0):'Non disponibili')+(src.steps?'<small>'+esc(passiTxt(src.steps))+'</small>':'')+'</dd></div></dl>'
    +'<p class="de-note">Cambia ogni giorno con lavoro, allenamento e passi: per questo può essere diverso dalla media.</p></div>';
}
/* da dove vengono i passi, detto in modo semplice */
function passiTxt(t){
  t=String(t);
  if(/^mediana/.test(t))return 'quanti ne fai di solito'+(/avevi dichiarato ([\d.]+)/.test(t)?' (nel profilo ne avevi scritti '+RegExp.$1+')':'');
  if(/^abitudine dichiarata/.test(t))return 'quelli che hai scritto nel profilo';
  if(/^non noti/.test(t))return 'non li conosco ancora: uso un valore tipico';
  return t==='diario'?'dal diario':t==='zero confermato'?'zero, confermato da te':t;
}
function maintenanceWeekDetailsHTML(view){
  var W=view.week,r=view.reference;if(!W||!r)return '';
  var days=W.days||[],future=days.filter(function(x){return x.kind==='futuro';}).length,complete=days.filter(function(x){return x.kind!=='futuro'&&x.usable;}).length;
  var total=W.consumption!=null?kc(W.consumption):'Non disponibile per tutti i 7 giorni';
  return '<div class="maintenance-week-explain"><p><b>Settimana tipo: '+kc(r.weekly)+'.</b> È la tua media moltiplicata per sette.</p><p><b>Dal '+fmtShort(view.from)+' al '+fmtShort(view.to)+': '+total+'.</b> È la somma dei sette giorni qui sotto: '+complete+(complete===1?' con le calorie complete':' con le calorie complete')+(future?', '+future+(future===1?' ancora da venire':' ancora da venire'):'')+'.</p><p>I due numeri possono essere diversi: passi, allenamenti e cibo cambiano da un giorno all’altro.</p><div class="energy-week-days">'+days.map(function(x){return '<span><b>'+fmtShort(x.d)+'</b><strong>'+(x.C!=null?fmt(x.C,0):'—')+'</strong><small>'+(x.kind==='futuro'?'previsto':x.usable?'dal diario':'da completare')+'</small></span>';}).join('')+'</div></div>';
}
function maintenanceHeroHTML(view,options) {
  if(!view.available)return '<div class="maintenance-hero"><h3>Quanto consumi in media</h3><p>'+(options&&options.weekError?'La ricostruzione della settimana non è disponibile. Riprova dopo aver ricaricato la pagina.':'Completa profilo e piano per ottenere la prima stima. I dati mancanti non sono attività confermate.')+'</p></div>';
  var past=options&&options.historical,r=view.reference,change=view.change,E=options&&options.E||state.E;
  var latest=state.E&&state.E.asOf||todayStr(),cutoff=view.referenceAsOf||E&&E.asOf||latest,range=fmtShort(view.from)+' – '+fmtShort(view.to),current=view.referenceCurrent!=null?view.referenceCurrent:view.from<=latest&&view.to>=latest;
  var changeText=change?(Math.abs(change.total)<1?'È uguale alla settimana scorsa.':'Rispetto alla settimana scorsa: '+(change.total>=0?'+':'−')+fmt(Math.abs(change.total),0)+' kcal al giorno.'):'È la prima settimana: non c’è ancora un confronto.';
  if(change&&change.routine!=null&&Math.abs(change.total)>=1)changeText+=' Per peso e abitudini '+sgn(change.routine,0)+', per i nuovi dati del diario '+sgn(change.calibration,0)+'.';
  var interval=r.lo!=null?'<p class="maintenance-range"><strong>'+maintenanceRangeLabel(r)+'</strong><br>'+(r.rangeKind==='diario'?'Calcolato dalle tue pesate e da quello che registri.':'È la prima stima, dalla tua settimana tipo: diventa più precisa con le pesate e le giornate complete.')+'</p>':'';
  return '<section class="maintenance-hero" aria-label="Quanto consumi in media nella settimana scelta"><div class="maintenance-top"><span>SETTIMANA '+range+'</span></div><h3>Quanto consumi in media</h3><div class="maintenance-value"><b>'+fmt(r.R,0)+'</b><span>kcal al giorno<br><small>media della settimana</small></span></div>'+interval+'<p class="maintenance-cutoff">'+(current?'Aggiornato':'Ricostruito')+' al <b>'+fmtDay(cutoff)+'</b> · vale per tutta la settimana.</p><div class="maintenance-bottom"><span><small>In tutta la settimana</small><b>'+kc(r.weekly)+'</b></span><span><small>Da dove viene</small><b>'+(r.manual?'L’hai scritto tu':r.calibrated?'Dal tuo diario':'Dal tuo profilo')+'</b></span><span><small>Stima</small><b>'+esc(confLabel({confidence:view.confidence||E&&E.confidence}))+'</b></span></div>'+routineEnergyHTML(r)
    +(r.routine.work?'<p class="maintenance-work-note">La quota del lavoro è una media su 7 giorni. Stima lo sforzo e il tempo in piedi oltre ai passi già contati. La sua fascia varia con l’intensità del turno.</p>':'')
    +(r.unknown.length?'<div class="maintenance-missing"><b>Stima da completare</b><p>'+r.unknown.map(esc).join(' ')+'</p></div>':'')
    +'<details class="maintenance-details"><summary>Come lo calcolo</summary><p>Parto da peso, passi, allenamenti e lavoro; poi correggo la stima con quello che mangi e con come cambia la bilancia. Uso i dati fino '+alD('al',cutoff)+': se aggiungi o correggi qualcosa, il numero si aggiorna.</p>'+maintenanceWeekDetailsHTML(view)+'<p>'+esc(changeText)+' '+(r.verified?'Ultimo aggiornamento con i tuoi dati: '+fmtDay(r.verified)+'.':'Per ora la stima parte dal profilo: diventa tua con le pesate e le giornate complete.')+'</p><button type="button" class="context-link" data-rule="margine">Quanto è sicura questa stima?</button></details></section>';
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
  var rows=H.map(function(x,i){var older=H[i+1],delta=older?x.reference.R-older.reference.R:null,why=!older?'La prima settimana':x.reference.calibrated!==older.reference.calibrated?'Da qui il conto usa i tuoi dati':Math.abs(delta)<5?'Come la settimana prima':x.reference.manual!==older.reference.manual?'Hai cambiato come si calcola':Math.abs(x.reference.k-older.reference.k)>.001?'Aggiornato con i tuoi dati':'Sono cambiati peso o abitudini';
    var st=x.reference.manual?'Scritto da te':x.reference.calibrated?'Dai tuoi dati':'Prima stima',dc=delta==null?'is-none':Math.abs(delta)<15?'is-flat':delta>0?'is-up':'is-down';
    return '<li class="eh-row"><div class="eh-week"><b>'+esc(enRange(x.from,x.to))+'</b><span class="eh-tags"><span class="eh-tag'+(x.reference.calibrated?' is-cal':'')+'">'+st+'</span><span class="eh-tag">Diario '+x.complete+'/7</span></span></div><div class="eh-track"><i style="--w:'+(x.reference.R/hx).toFixed(4)+'"></i></div><div class="eh-val"><b>'+fmt(x.reference.R,0)+'</b><span>kcal/giorno</span></div><div class="eh-delta '+dc+'"'+(delta!=null?' title="rispetto alla settimana prima"':'')+'>'+(delta!=null?sgn(delta,0):'—')+'</div><p class="eh-why">'+esc(why)+'</p></li>';}).join('');
  var history='<section class="ew-card eh-card" aria-label="Le settimane precedenti"><header class="ew-head"><div><h3>Settimane precedenti</h3><p>Quanto consumavi in media, e la differenza con la settimana prima</p></div></header>'+(H.length?'<ol class="eh-list">'+rows+'</ol>':'<p class="ew-note">Ancora nessuna settimana precedente disponibile.</p>')+'</section>';
  /* la settimana in corso giorno per giorno è già in Progressi › Settimana in corso */
  return history;
}
function energyTotalsHTML(view){
  var righe=view.history.map(function(x){return '<li><span>'+esc(enRange(x.from,x.to))+'<small>settimana tipo '+kc(x.reference.weekly)+'</small></span><b>'+(x.consumption!=null?kc(x.consumption):'dati incompleti')+'</b></li>';}).join('');
  return '<details class="ex-row"><summary><span class="ex-t">Il totale di ogni settimana<small>Quanto hai consumato, dal lunedì alla domenica</small></span></summary><div class="ex-in">'+(righe?'<ul class="sd-lista">'+righe+'</ul>':'<p>Ancora nessuna settimana conclusa.</p>')+'<p>Il numero a destra è la somma dei consumi di ogni giorno. «Settimana tipo» è la media di allora moltiplicata per sette. Se correggi il diario, questi numeri si aggiornano.</p></div></details>';
}
function energyValidationHTML(view) {
  var v=view.validation||{n:0};
  return '<details class="ex-row energy-validation"><summary><span class="ex-t">Quanto ci prende la stima<small>'+(v.n?(v.n===1?'1 controllo fatto finora':v.n+' controlli fatti finora'):'Servono altre due settimane di dati')+'</small></span></summary><div class="ex-in">'+(v.n?'<p>Ogni controllo prende la stima com’era allora, calcola il peso di due settimane dopo e lo confronta con quello vero. In media sbaglia di <b>'+fmt(v.mae,1)+' kg</b>'+(v.baselineMae!=null?'; senza i tuoi dati, con la sola prima stima, sbaglierebbe di <b>'+fmt(v.baselineMae,1)+' kg</b>':'')+'.</p><ul class="sd-lista">'+v.rows.map(function(x){return '<li><span>'+esc(enRange(x.from,x.to))+'<small>calcolato '+fmt(x.predicted,1)+' kg</small></span><b>'+fmt(x.actual,1)+' kg</b></li>';}).join('')+'</ul>':'<p>Il primo controllo arriva due settimane dopo che la stima usa i tuoi dati, con calorie complete e pesate.</p>')+'<p>Il controllo guarda solo il peso: non cambia il piano.</p></div></details>';
}
var originalCurrentEnergy=renderCurrentEnergy;
renderCurrentEnergy=function(){
  originalCurrentEnergy();var box=$('#energy-now-body');if(!box)return;var technical=box.innerHTML,view=energyView();
  $('#energy-now h2').textContent='Quanto consumi';
  box.innerHTML=maintenanceHeroHTML(view)+dailyEnergyHTML(view)+energyWeeksHTML(view)+'<div class="ex-group"><h3 class="ex-title">I conti, per chi è curioso</h3>'+energyTotalsHTML(view)+((view.validation||{}).n?energyValidationHTML(view):'')+'<details class="ex-row energy-technical"><summary><span class="ex-t">Tutti i numeri del calcolo<small>Da cosa è fatto il consumo di oggi</small></span></summary><div class="ex-in">'+technical+'</div></details></div>';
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
window.GJ = { tingi: tingi, DEF: DEF, readNum: readNum, saveDayForm: saveDayForm, welcome: function () { if (!document.getElementById('gj-welcome')) obOpen(); }, syncMaster: syncMaster, goHevy: function () { show('dati'); setTimeout(function () { var h = document.getElementById('hevy-panel'); if (h) { profileReveal(h); h.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 300); }, state: state, saveDay: saveDay, addMeal: addMeal, setSel: setSel, todayStr: todayStr, addDays: addDays, fmt: fmt, show: show, openNotices: openNotices, renderNotices: renderNotices, syncDoc: syncDoc, setMcp: function (m) { mcp = m; syncTried = false; } };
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
