/* ---------- editor della versione: anteprima, salvataggio, righe del Profilo (la guida a passi è in 16) ---------- */
function actTypes() { var o = {}; Object.keys(GJM.ACT_T).forEach(function (k) { o[k] = GJM.ACT_T[k].nome || k; }); return o; }
function pedPrevHTML(pv) {
  if (!pv) return '';
  if (pv.err) return '<p class="p2-warn">' + esc(pv.err) + '</p>';
  var r = pv.res, E2 = pv.E, cur = state.E && state.E.plan && state.E.plan.active, z = r && r.T != null ? GJM.freeze(r) : null;
  if (!r) return '<p class="p2-warn">' + esc((E2.messages || []).join(' ') || 'Anteprima non disponibile.') + '</p>';
  var rows = [], dd = function (a, b, u) { return a != null && b != null && Math.round(a) !== Math.round(b) ? ' <small>(' + sgn(a - b, 0) + ' ' + u + ' rispetto a ora)</small>' : ''; };
  var mano = pv.v && pv.v.kcal && pv.v.kcal.mode === 'manuale', arr = E2.forecast && E2.forecast.plan && E2.forecast.plan.central, gw = pv.v && pv.v.goal && pv.v.goal.goalWeight;
  rows.push(kvr('Calorie al giorno', mano ? 'scelte da te' : 'calcolate dall’app', r.T != null ? kc(r.T) + dd(r.T, cur && cur.kcal, 'kcal') : 'non calcolabili'));
  if (r.R != null) rows.push(kvr('Consumi in media', '', kc(r.R)));
  /* i chili a settimana, non le calorie di differenza: togliere 1700 da 2307 non dà il numero giusto, perché mangiando meno si consuma anche un po' meno */
  if (r.T != null && r.R != null) { var kgS = r.pace ? Math.abs(r.pace.kgWeek) : Math.abs(r.deficit) * 7 / KCAL_KG; rows.push(kvr('Il peso', '', Math.abs(r.deficit) < 50 ? 'resta stabile' : (r.deficit > 0 ? 'scende' : 'sale') + ' di circa ' + fmt(kgS, 1) + ' kg a settimana')); }
  if (arr && gw > 0) rows.push(kvr('Arrivi a ' + fmt(gw, 1) + ' kg', 'se segui il piano', fmtDay(arr)));
  if (z && (z.p != null || z.c != null || z.f != null)) rows.push(kvr('Macro', 'proteine, carboidrati, grassi', gr(z.p) + ' · ' + gr(z.c) + ' · ' + gr(z.f) + (cur && cur.p != null ? '<small> ora ' + gr(cur.p) + ' · ' + gr(cur.c) + ' · ' + gr(cur.f) + '</small>' : '')));
  var h = (cur ? '<h3 class="ped-h">Che cosa cambia ' + alD('dal', pv.v.from) + '</h3>' : '') + '<div class="kvl">' + rows.join('') + '</div>';
  if (r.errors.length) h += r.errors.map(function (e) { return '<p class="p2-warn"><b>Così non torna:</b> ' + esc(e.msg) + (e.alternatives && e.alternatives.length ? '<br>Puoi: ' + e.alternatives.map(function (a) { return esc(a.msg); }).join('; ') : '') + '</p>'; }).join('');
  if (r.warnings.length) h += r.warnings.map(function (w) { return '<p class="p2-note">' + esc(w.msg) + '</p>'; }).join('');
  var gsh = E2 && E2.forecast && E2.forecast.glycogen;
  if (gsh) h += '<p class="p2-note">Nelle prime due settimane la bilancia può ' + (gsh.dir > 0 ? 'salire' : 'scendere') + ' di circa ' + fmt(gsh.lo, 1) + '–' + fmt(gsh.hi, 1) + ' kg in più del previsto: è acqua, non grasso. Il conto ne tiene già conto.</p>';
  if (r.scope && !r.scope.ok) h += '<p class="p2-note">Fuori dall\'ambito del piano automatico (' + esc(r.scope.why.join(', ')) + '): restano diario, registrazioni, grafici e un piano manuale o indicato da un professionista.</p>';
  var bl = pedBlocked(pv);
  h += bl ? '<p class="p2-warn">Per salvare: ' + esc(bl) + '.</p>' : '<p class="muted small">' + (cur ? 'I piani di prima restano salvati: puoi sempre tornare indietro.' : 'Puoi cambiare tutto quando vuoi, dal Profilo.') + '</p>';
  return h;
}
var pedTimer = 0;
/* anteprima e pulsante «Salva» seguono la bozza: con un valore non valido il pulsante si spegne e dice perché */
function pedSchedule() {
  clearTimeout(pedTimer);
  pedTimer = setTimeout(function () {
    var b = $('#ped-prev') || $('#ped-live'); if (!b || !state.ped) return;
    var pv = pedPreview(), why = pedBlocked(pv), sb = $('[data-pa=ped-save]'), m = $('#ped-msg');
    pedRefresh(pv);
    if (sb) sb.disabled = !!why;
    if (m) m.textContent = why ? 'Manca ancora qualcosa. ' + why + '.' : '';
  }, 250);
}
function profileSourcePedRender() { var b = $('#ped-body'); if (!b) return; b.innerHTML = state.ped ? pedHTML() : pedClosedHTML(); }
function pedClosedHTML() {
  return '<p class="muted">Ogni modifica crea una nuova versione del piano con la sua data: i giorni passati restano calcolati con il piano di allora.</p>'
    + (state.pedMsg ? '<p class="p2-note">' + esc(state.pedMsg) + '</p>' : '')
    + '<div class="row"><button type="button" class="btn fit" data-pa="ped-open">' + (activeVersion() ? 'Modifica il piano' : 'Crea il piano') + '</button></div>';
}
/* un campo della bozza è cambiato */
function pedField(el) {
  var P = state.ped; if (!P) return;
  var pk = el.dataset.pk.replace(/^v\./, ''), t = el.dataset.t, val;
  if (t === 'bool') val = !!el.checked; else if (t === 'num') val = n2(el.value); else val = el.value || null;
  if (pk === 'note') { P.v.note = el.value; return; }
  if (/^kcal\.manual\.range\.\d$/.test(pk)) { var rr = (P.v.kcal.manual.range || [null, null]).slice(); rr[+pk.slice(-1)] = val; P.v.kcal.manual.range = rr[0] == null && rr[1] == null ? null : rr; pedSchedule(); return; }
  if (/^days\.locked\.\d$/.test(pk)) { var lk = (P.v.days.locked || [null, null, null, null, null, null, null]).slice(); lk[+pk.slice(-1)] = val; P.v.days.locked = lk.some(function (x) { return x > 0; }) ? lk : null; pedSchedule(); return; }
  setP(P.v, pk, val);
  if (/^tdee\.manual\.entered/.test(pk)) { var en = P.v.tdee.manual.entered || {}; P.v.tdee.manual.v = en.v != null ? Math.round(GJM.units.toKcal(en.v, en.unit || 'kcal')) : null; P.v.tdee.manual.unit = 'kcal/giorno'; }
  if (pk === 'macros.policy' && val === 'personalizzata' && !P.v.macros.custom) P.v.macros.custom = clone({ p: GJM.POL.allenamento_v1.p, c: { lo: 0, hi: null, unit: 'g', rest: true }, f: GJM.POL.allenamento_v1.f });
  if (/^macros\.custom\.c/.test(pk) && P.v.macros.custom && P.v.macros.custom.c) P.v.macros.custom.c.rest = P.v.macros.custom.c.lo == null || P.v.macros.custom.c.lo === 0;
  if (pk === 'goal.phase' && val === 'mantenimento') P.v.goal.paceMode = 'standard';
  if (el.dataset.re) { P.msgs = []; fixCompat(P.v, P.msgs); state.pedMsg = ''; pedRender(); } else pedSchedule();
}

/* ---------- piano attivo e cronologia ---------- */
function pvRow(k, v, sub) { return '<div class="pv-r"><span class="pv-k">' + k + '</span><span class="pv-v">' + v + '</span>' + (sub ? '<small class="pv-s">' + sub + '</small>' : '') + '</div>'; }
/* elenco a schede (al posto delle tabelle, che sul telefono uscivano dal riquadro) */
function plItem(o) { return '<div class="pl-it' + (o.cur ? ' cur' : '') + '"><div class="pl-top"><span class="pl-t">' + o.t + '</span>' + (o.badge ? '<span class="pl-b">' + o.badge + '</span>' : '') + '</div>' + (o.v ? '<div class="pl-v">' + o.v + '</div>' : '') + (o.s ? '<small class="pl-s">' + o.s + '</small>' : '') + (o.act ? '<div class="pl-act">' + o.act + '</div>' : '') + '</div>'; }
function historyHTML() {
  var vs = planVersions().slice().sort(function (a, b) { return a.from < b.from ? 1 : a.from > b.from ? -1 : (a.created || '') < (b.created || '') ? 1 : -1; }), act = activeVersion(), t = todayStr();
  if (!vs.length) return '<p class="muted">Ancora nessuna versione.</p>';
  var ORI = { migrazione: 'Migrazione', profilo: 'Modifica', revisione_automatica: 'Revisione automatica', proposta_accettata: 'Proposta accettata', ripristino: 'Ripristino', primo_accesso: 'Primo accesso', obiettivo_raggiunto: 'Obiettivo raggiunto' };
  return '<div class="pl-list">' + vs.map(function (v) {
    var z = v.resolved || {}, man = v.kcal && v.kcal.mode === 'manuale' && v.kcal.manual ? v.kcal.manual.v : null;
    var st = v.status !== 'attiva' ? 'annullata' : v === act ? 'attiva oggi' : v.from > t ? 'programmata' : 'precedente';
    return plItem({ cur: v === act, t: '' + alD('Dal', v.from) + ' · ' + esc(ORI[v.origin] || v.origin || '—'), badge: st,
      v: (man || z.kcal ? fmt(man || z.kcal, 0) + ' kcal' : 'calorie ricostruite') + (z.p != null ? ' · P ' + fmt(z.p, 0) + ' · C ' + fmt(z.c, 0) + ' · G ' + fmt(z.f, 0) + ' g' : ''),
      s: (v.reason ? esc(cap(v.reason)) + '. ' : '') + (z.method ? 'Calcolata con ' + esc(z.method) + '.' : ''),
      act: v.status === 'attiva' && v.from > t ? '<button type="button" class="linkbtn small" data-pa="ver-cancel" data-id="' + esc(v.id) + '">Annulla</button>' : v.status === 'attiva' && v !== act ? '<button type="button" class="linkbtn small" data-pa="ver-restore" data-id="' + esc(v.id) + '">Ripristina</button>' : '' });
  }).join('') + '</div><p class="muted small">«Ripristina» apre l\'editor con le impostazioni di quella versione: diventano una nuova versione solo quando salvi.</p>';
}

/* ---------- profilo ---------- */
function profSave(f) {
  var p = clone(profileDoc()), old = clone(p), err = [];
  var hU = f.hU.value, wU = f.wU.value, h = n2(f.h.value), w = n2(f.w.value), a = n2(f.age.value);
  if (h != null) h = hU === 'in' ? h * 2.54 : h;
  if (w != null) w = GJM.units.toKg(w, wU);
  if (h != null && (h < 100 || h > 250)) err.push('altezza fuori scala (100–250 cm' + (hU === 'in' ? ': controlla l\'unità' : '') + ')');
  if (w != null && (w < 25 || w > 350)) err.push('peso fuori scala (25–350 kg' + (wU === 'lb' ? ': controlla l\'unità' : '') + ')');
  if (a != null && (a < 10 || a > 110)) err.push('età fuori scala');
  if (err.length) { state.profMsg = 'Non salvato: ' + err.join('; ') + '.'; $('#prof-msg').textContent = state.profMsg; return; }
  p.labelConv = f.labelConv.value === 'usa' ? 'usa' : 'ue';
  p.name = f.name.value.trim(); p.sex = f.sex.value || null; p.age = a; p.heightCm = h != null ? Math.round(h * 10) / 10 : null; p.weight = w != null ? Math.round(w * 10) / 10 : null;
  p.entered = { weightUnit: wU, heightUnit: hU, weight: n2(f.w.value), height: n2(f.h.value) };
  var rv = n2(f.rmr.value); p.rmrMeasured = rv > 0 ? { v: rv, w: n2(f.rmrW.value), date: f.rmrD.value || null, origin: 'esame dichiarato' } : null;
  p.scope = {}; ['gravidanza', 'allattamento', 'disturbi', 'condizioni'].forEach(function (k) { if (f['sc_' + k].checked) p.scope[k] = true; });
  p.updated = nowISO();
  var pl = clone(state.piano || { schema: 2, versions: [] });
  pl.profileHistory = (pl.profileHistory || []).concat([{ until: nowISO(), profile: old }]).slice(-30);
  pl.profile = p;
  state.profMsg = 'Profilo salvato. Il profilo precedente resta nel backup.';
  savePlan(pl, 'profilo aggiornato');
  if (p.name && p.name !== (state.settings.name || '')) { var sm = Object.assign({}, state.settings, { name: p.name }); state.settings = sm; saveDoc('settings/main', sm); }
}

/* ---------- liste: lavoro, eventi, integratori, passi, Hevy ---------- */
function listSave(key, list, why) { var p = clone(state.piano || { schema: 2, versions: [] }); p[key] = list; savePlan(p, why); }
function stepsSemHTML() {
  var rs = (planDoc() || {}).stepsRanges || [];
  return '<p><b>' + esc(GJM.steps.SEM.quotidiani_esclusa_palestra) + '</b>: nel diario scrivi solo i passi di tutti i giorni. Cammino e corsa fatti in palestra arrivano da Hevy: non sommarli.</p>'
    + '<p class="muted small">Per i giorni più vecchi non so se i passi comprendono la palestra. Se te lo ricordi, scrivilo qui per un periodo.</p>'
    + (rs.length ? '<ul class="p2-evl">' + rs.map(function (r, i) { return '<li>' + fmtShort(r.from) + ' – ' + (r.to ? fmtShort(r.to) : 'oggi') + ' · ' + esc(GJM.steps.SEM[r.sem] || r.sem) + ' <button type="button" class="linkbtn small" data-pa="sem-del" data-i="' + i + '">Togli</button></li>'; }).join('') + '</ul>' : '')
    + '<div class="settings-fields" id="sem-new"><label class="f">Dal<input name="from" type="date"></label><label class="f">Al<input name="to" type="date"></label><label class="f">I passi di quei giorni<select name="sem">' + opts({ totali_giornata: 'Palestra compresa', quotidiani_esclusa_palestra: 'Palestra esclusa', semantica_sconosciuta: 'Non lo so' }, 'totali_giornata') + '</select></label></div><div class="row"><button type="button" class="btn ghost fit small" data-pa="sem-add">Dichiara</button><span class="muted small" id="sem-msg"></span></div>';
}
function hevyHTML() {
  var rs = ((planDoc() || {}).hevy || {}).ranges || [];
  return '<p class="muted small">Un periodo coperto vuol dire che il file di Hevy contiene tutte le sedute di quei giorni: un giorno senza sedute conta come «nessuna seduta». Fuori dai periodi coperti uso le abitudini dichiarate. Nessuna seduta non vuol dire riposo confermato: quello lo dichiari nel giorno.</p>'
    + (rs.length ? '<ul class="p2-evl">' + rs.map(function (r, i) { return '<li>' + fmtShort(r.from) + ' – ' + fmtShort(r.to) + ' · ' + (r.complete ? 'coperto' : 'non completo') + (r.origin ? ' <small>(' + esc(r.origin) + ')</small>' : '') + ' <button type="button" class="linkbtn small" data-pa="hevy-tog" data-i="' + i + '">' + (r.complete ? 'Segna non completo' : 'Segna coperto') + '</button></li>'; }).join('') + '</ul>' : '<p class="muted">Nessun periodo coperto: importa il file di Hevy.</p>');
}

/* ---------- migrazione: note, giornate da confermare, riconciliazioni, annullamento ---------- */
function toConfirm() { var t = todayStr(), l = []; state.days.forEach(function (v, d) { if (d < t && v && v.kcal > 0 && GJM.fieldState(v, 'kcal', false) === 'da_confermare') l.push(d); }); return l.sort(); }
/* conferma in blocco delle giornate «da confermare» (migrate o importate senza spunta) */
function confirmHTML(tc) {
  var h = '';
  h += '<h3 class="ped-h">Giornate da confermare: ' + tc.length + '</h3>';
  if (tc.length) h += '<p class="muted small">Le calorie scritte prima di questa versione, o importate senza la spunta «complete», non dicono se la giornata era completa. Conferma solo i giorni in cui hai segnato tutto quello che hai mangiato: gli altri restano fuori dalla calibrazione (niente viene cancellato). Puoi farlo anche giorno per giorno dal diario.</p>'
    + '<div class="settings-fields" id="mig-bulk"><label class="f">Dal<input name="from" type="date" value="' + tc[0] + '"></label><label class="f">Al<input name="to" type="date" value="' + tc[tc.length - 1] + '"></label></div><div class="row"><button type="button" class="btn ghost fit small" data-pa="mig-ok">Segna come complete</button><button type="button" class="btn ghost fit small" data-pa="mig-part">Segna come parziali</button><span class="muted small" id="mig-msg"></span></div>';
  else h += '<p class="muted small">Nessuna: ogni giornata con calorie ha uno stato dichiarato.</p>';
  return h;
}
function migrHTML() {
  var reg = state.migr || {}, rec = reg.done && reg.done[GJM.MIG_ID];
  if (!rec) {
    if (reg.hold) return '<p>La migrazione è stata annullata. Le vecchie impostazioni sono intatte e una copia del piano migrato è nel registro.</p><div class="row"><button type="button" class="btn ghost fit small" data-pa="mig-redo">Rifai la migrazione</button></div>';
    return '<p class="muted">Nessuna migrazione da mostrare.</p>';
  }
  var tc = toConfirm(), rc = [];
  state.days.forEach(function (v, d) { var r = GJM.meals.reconcile(v); if (r) rc.push({ d: d, r: r }); });
  rc.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  var h = '<p class="muted small">Migrazione «' + esc(rec.id) + '» del ' + fmtDay(String(rec.at).slice(0, 10)) + '. Le vecchie impostazioni (settings/main) non sono state modificate: una copia è nel registro, insieme a queste note.</p>'
    + '<ul class="p2-evl">' + (rec.notes || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
  h += confirmHTML(tc);
  if (rc.length) h += '<h3 class="ped-h">Pasti e totale diversi: ' + rc.length + '</h3><ul class="p2-evl">' + rc.slice(0, 30).map(function (x) { return '<li><button type="button" class="linkbtn" data-day="' + x.d + '">' + fmtShort(x.d) + '</button> totale ' + fmt(x.r.kcal, 0) + ' kcal, pasti ' + fmt(x.r.pasti, 0) + ' kcal</li>'; }).join('') + '</ul>';
  if (rec.stepsUnknown) h += '<p class="muted small">Passi ' + alD('dal', rec.stepsUnknown.from) + ' ' + alD('al', rec.stepsUnknown.to) + ': significato non noto. Puoi dichiararlo nella sezione «Passi: significato dei dati».</p>';
  h += '<details class="more"' + (state.migArm ? ' open' : '') + '><summary>Annulla la migrazione</summary><div class="in"><p class="muted small">Toglie il piano migrato e tutte le versioni successive (ne resta una copia nel registro); il diario e le vecchie impostazioni non cambiano. Potrai rifarla da qui.</p><button type="button" class="btn ghost fit small" data-pa="mig-undo">' + (state.migArm ? 'Tocca di nuovo per confermare' : 'Annulla la migrazione') + '</button></div></details>';
  return h;
}
function bulkState(from, to, st) {
  var ds = toConfirm().filter(function (d) { return d >= from && d <= to; }), k = todayStr();
  ds.forEach(function (d) { var v = clone(state.days.get(d)); v.st = Object.assign({}, v.st || {}, { kcal: st }); v._k = v._k || k; v.stAt = nowISO(); state.days.set(d, v); saveDoc('days/' + d, v); });
  renderAll();
  return ds.length;
}

/* ---------- struttura della pagina Profilo ---------- */
function migrRowShown() { var r = state.migr || {}, rec = r.done && r.done[GJM.MIG_ID]; return !!(r.hold || (rec && !rec.notNeeded)); }
var PF_ROWS = [
  { g: 'Il tuo piano', id: 'piano', ic: 'target', c: HEX.kcal, t: 'Piano attivo', v: function () { var v = activeVersion(), z = state.E && state.E.plan && state.E.plan.active; return v ? (z ? fmt(z.kcal, 0) + ' kcal' : lb('fase', v.goal && v.goal.phase)) : 'nessuno'; }, b: planNowHTML, live: true },
  { g: 'Il tuo piano', id: 'modifica', ic: 'list', c: HEX.good, t: 'Modifica il piano', v: function () { return state.ped ? 'bozza aperta' : ''; }, b: function () { return '<div id="ped-body">' + (state.ped ? pedHTML() : pedClosedHTML()) + '</div>'; } },
  { g: 'Il tuo piano', id: 'storia', ic: 'flag', c: HEX.accent, t: 'Cronologia delle versioni', v: function () { var n = planVersions().length; return n ? n + (n === 1 ? ' versione' : ' versioni') : ''; }, b: historyHTML, live: true },
  { g: 'Tu', id: 'tu', ic: 'user', c: '#5E5CE6', t: 'Dati personali e ambito', v: function () { var p = profileDoc(); return p.age ? p.age + ' anni' : ''; }, b: profHTML },
  { g: 'Vita quotidiana', id: 'lavoro', ic: 'key', c: '#8E8E93', t: 'Lavoro', v: function () { var j = ((planDoc() || {}).jobs || []).length; return j ? j + (j === 1 ? ' periodo' : ' periodi') : 'nessuno'; }, b: jobsHTML },
  { g: 'Vita quotidiana', id: 'eventi', ic: 'flag', c: '#FF9F0A', t: 'Eventi del percorso', v: function () { var n = ((planDoc() || {}).events || []).length; return n ? String(n) : ''; }, b: eventsHTML },
  { g: 'Vita quotidiana', id: 'integratori', ic: 'shield', c: '#64D2FF', t: 'Integratori', v: function () { var n = ((planDoc() || {}).supplements || []).length; return n ? String(n) : ''; }, b: suppHTML },
  { g: 'Dati', id: 'passi', ic: 'list', c: HEX.steps, t: 'Passi: significato dei dati', v: function () { return ''; }, b: stepsSemHTML },
  { g: 'Dati', id: 'hevy', ic: 'up', c: '#FF9F0A', t: 'Hevy: periodi coperti', v: function () { var r = ((planDoc() || {}).hevy || {}).ranges || []; return r.length ? r.length + (r.length === 1 ? ' periodo' : ' periodi') : ''; }, b: hevyHTML, live: true },
  { g: 'Dati', id: 'conferma', ic: 'list', c: HEX.kcal, t: 'Giornate da confermare', v: function () { var n = toConfirm().length; return n ? String(n) : ''; }, b: function () { return confirmHTML(toConfirm()); }, live: true, show: function () { return toConfirm().length > 0 && !migrRowShown(); } },
  { g: 'Dati', id: 'migrazione', ic: 'shield', c: '#BF5AF2', t: 'Migrazione dalla versione precedente', v: function () { var n = toConfirm().length; return n ? n + ' da confermare' : ''; }, b: migrHTML, live: true, show: migrRowShown }
];
function profileSourceBody(r) { var d = $('#pf-' + r.id); if (!d) return; d.querySelector('.pf-body').innerHTML = r.b(); d.dataset.fresh = '1'; }
/* aggiorna i corpi indicati (o quelli «live» aperti) senza toccare un modulo che si sta compilando */
function pfRefresh(ids) {
  PF_ROWS.forEach(function (r) {
    var d = $('#pf-' + r.id); if (!d) return;
    if (ids && ids.indexOf(r.id) >= 0) { if (d.open) pfBody(r); else d.dataset.fresh = ''; }
  });
}
function profileSourceSettings() {
  buildProfile();
  PF_ROWS.forEach(function (r) {
    var d = $('#pf-' + r.id); if (!d) return;
    d.hidden = r.show ? !r.show() : false;
    var e = $('#pfv-' + r.id); if (e) { var t = ''; try { t = r.v(); } catch (er) {} e.textContent = t; }
    if (r.live && d.open) { var a = document.activeElement; if (!a || !d.contains(a) || !/INPUT|SELECT|TEXTAREA/.test(a.tagName)) pfBody(r); }
  });
  var dc = $('#dati-count'); if (dc) dc.textContent = state.days.size + ' giorni · ' + state.workouts.size + ' sedute · ' + state.recipes.size + ' ricette';
}

/* ---------- azioni ---------- */
function formVals(root) { var o = {}; root.querySelectorAll('input,select').forEach(function (e) { o[e.name] = e.type === 'checkbox' ? e.checked : e.value; }); return o; }
function bindPlan(box) {
  box.addEventListener('input', function (e) { var el = e.target.closest('[data-pk]'); if (el && el.tagName === 'INPUT' && el.type !== 'checkbox') pedField(el); });
  box.addEventListener('change', function (e) {
    var el = e.target.closest('[data-pk]');
    if (el && (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'date')) { pedField(el); return; }
    var wd = e.target.closest('[data-wd]');
    if (wd && state.ped) { var hb = state.ped.v.habits, i = +wd.dataset.wd, l = (hb.trainDays || []).filter(function (x) { return x !== i; }); if (wd.checked) l.push(i); hb.trainDays = l.sort(); pedSchedule(); }
  });
  box.addEventListener('submit', function (e) { if (e.target.id === 'prof-form') { e.preventDefault(); profSave(e.target); } });
  /* «Altre opzioni» del piano restano aperte o chiuse anche quando l'editor si ridisegna */
  box.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.pdkey && state.ped) { state.ped.openD = state.ped.openD || {}; state.ped.openD[d.dataset.pdkey] = d.open; } }, true);
  box.addEventListener('click', function (e) {
    var ps = e.target.closest('[data-pset]');
    if (ps && state.ped) { profileChanged(ps); pedSet(ps.dataset.pset, ps.dataset.v); return; }
    var p = e.target.closest('[data-path]');
    if (p && state.ped) { state.ped.msgs = []; applyPath(state.ped.v, p.dataset.path); fixCompat(state.ped.v, state.ped.msgs); pedRender(); return; }
    var b = e.target.closest('[data-pa]'); if (!b) return;
    var a = b.dataset.pa, pl = planDoc() || {}, msg = function (id, t) { var m = $(id); if (m) m.textContent = t; };
    if (a === 'ped-open') { state.pedMsg = ''; pedOpen(); pedRender(); renderSettings(); return; }
    if (a === 'ped-cancel') { state.ped = null; state.pedMsg = ''; pedRender(); renderSettings(); return; }
    if (a === 'ped-save') { pedSave(); return; }
    if (a === 'act-add' && state.ped) { state.ped.v.habits.acts = (state.ped.v.habits.acts || []).concat([{ type: 'bici', min: 30, perWeek: 2 }]); pedRender(); return; }
    if (a === 'act-del' && state.ped) { state.ped.v.habits.acts.splice(+b.dataset.i, 1); pedRender(); return; }
    if (a === 'ver-restore') { var v0 = planVersions().filter(function (x) { return x.id === b.dataset.id; })[0]; if (!v0) return; pedOpen(v0); var dm = $('#pf-modifica'); if (dm) { dm.open = true; pfBody(PF_ROWS[1]); dm.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } return; }
    if (a === 'ver-cancel') { cancelVersion(b.dataset.id); return; }
    if (a === 'ev-add') {
      var g = formVals($('#ev-new'));
      if (!dValidApp(g.from)) return msg('#ev-msg', 'Data non valida.');
      if (g.to && (!dValidApp(g.to) || g.to < g.from)) return msg('#ev-msg', 'La fine è prima dell\'inizio.');
      listSave('events', (pl.events || []).concat([{ id: newId('ev'), kind: g.kind, from: g.from, to: g.to || null, label: g.label.trim() || null, created: nowISO(), _k: todayStr() }]), 'evento ' + g.kind + ' dal ' + g.from); pfRefresh(['eventi']); return;
    }
    if (a === 'ev-del') { listSave('events', (pl.events || []).filter(function (e2) { return (e2.id || e2.from + e2.kind) !== b.dataset.id; }), 'evento tolto'); pfRefresh(['eventi']); return; }
    if (a === 'sup-add') {
      var s = formVals($('#sup-new'));
      if (!s.name.trim()) return msg('#sup-msg', 'Scrivi il nome.');
      if (!dValidApp(s.from)) return msg('#sup-msg', 'Data di inizio non valida.');
      var ev = [{ date: s.from, type: s.load ? 'carico' : 'avvio', dose: n2(s.dose), freq: s.freq || null, _k: todayStr() }];
      listSave('supplements', (pl.supplements || []).concat([{ id: newId('sup'), name: s.name.trim(), ingredient: s.ing.trim() || (/creatin/i.test(s.name) ? 'creatina' : null), unit: s.unit, label: supLabel(s), events: ev, _k: todayStr() }]), 'integratore ' + s.name); pfRefresh(['integratori']); return;
    }
    if (a === 'sup-edit') {
      var box = document.querySelector('[data-supedit="' + b.dataset.i + '"]'), ev2 = formVals(box), ss3 = clone(pl.supplements || []), sx = ss3[+b.dataset.i]; if (!sx) return;
      if (!ev2.name.trim()) { var mm = document.querySelector('[data-supmsg="' + b.dataset.i + '"]'); if (mm) mm.textContent = 'Scrivi il nome.'; return; }
      sx.name = ev2.name.trim(); sx.ingredient = ev2.ing.trim() || null; sx.unit = ev2.unit; var nl = supLabel(ev2); if (nl || !sx.kcalDose) { sx.label = nl; delete sx.kcalDose; } sx.edited = nowISO();
      listSave('supplements', ss3, 'integratore modificato: ' + sx.name); pfRefresh(['integratori']); return;
    }
    if (a === 'sup-diary') {
      var sy = (pl.supplements || [])[+b.dataset.i]; if (!sy) return; var iy = GJM.supp.info(sy), ny = iy.nutrients; if (!ny || !(ny.kcal > 0)) return;
      var t0 = todayStr(); addMeal(t0, { slot: 'Integratori', name: sy.name + (iy.dose ? ' (' + fmt(iy.dose, 1) + ' ' + (sy.unit || 'g') + ')' : ''), kcal: ny.kcal, p: ny.p, c: ny.c, f: ny.f, srcKey: 'sup:' + sy.id + ':' + t0 }); pfRefresh(['integratori']); return;
    }
    if (a === 'sup-del') { if (!confirm('Tolgo questo integratore e i suoi eventi? Per una pausa usa «Sospensione».')) return; var ss = (pl.supplements || []).slice(); ss.splice(+b.dataset.i, 1); listSave('supplements', ss, 'integratore tolto'); pfRefresh(['integratori']); return; }
    if (a === 'sup-ev') {
      var row = b.closest('.ped-act'), t = row.querySelector('[name=t]').value, d = row.querySelector('[name=d]').value, q = n2(row.querySelector('[name=q]').value);
      if (!dValidApp(d)) return; var ss2 = clone(pl.supplements || []), sp = ss2[+b.dataset.i]; if (!sp) return;
      sp.events = (sp.events || []).concat([{ date: d, type: t, dose: q, _k: todayStr() }]); listSave('supplements', ss2, sp.name + ': ' + t + ' il ' + d); pfRefresh(['integratori']); return;
    }
    if (a === 'sem-add') {
      var m = formVals($('#sem-new'));
      if (!dValidApp(m.from)) return msg('#sem-msg', 'Indica almeno la data di inizio.');
      if (m.to && m.to < m.from) return msg('#sem-msg', 'La fine è prima dell\'inizio.');
      listSave('stepsRanges', (pl.stepsRanges || []).concat([{ from: m.from, to: m.to || null, sem: m.sem, at: nowISO(), _k: todayStr() }]), 'significato dei passi dal ' + m.from); pfRefresh(['passi']); return;
    }
    if (a === 'sem-del') { var rs = (pl.stepsRanges || []).slice(); rs.splice(+b.dataset.i, 1); listSave('stepsRanges', rs, 'significato dei passi tolto'); pfRefresh(['passi']); return; }
    if (a === 'hevy-tog') { var hv = clone(pl.hevy || {}), r0 = (hv.ranges || [])[+b.dataset.i]; if (!r0) return; r0.complete = !r0.complete; listSave('hevy', hv, 'copertura di Hevy cambiata'); pfRefresh(['hevy']); return; }
    if (a === 'mig-ok' || a === 'mig-part') { var bk = formVals($('#mig-bulk')); if (!dValidApp(bk.from) || !dValidApp(bk.to)) return; var n = bulkState(bk.from, bk.to, a === 'mig-ok' ? 'completo' : 'parziale'); state.migMsg = n + ' giornate aggiornate.'; pfRefresh(['migrazione', 'conferma']); setTimeout(function () { msg('#mig-msg', state.migMsg); }, 50); return; }
    if (a === 'mig-undo') { if (!state.migArm) { state.migArm = true; pfRefresh(['migrazione']); setTimeout(function () { if (state.migArm) { state.migArm = false; pfRefresh(['migrazione']); } }, 6000); return; } state.migArm = false; undoMigration().then(function () { pfRefresh(['migrazione', 'piano', 'storia']); }); return; }
    if (a === 'mig-redo') { redoMigration().then(function () { pfRefresh(['migrazione', 'piano', 'storia']); }); return; }
  });
}

