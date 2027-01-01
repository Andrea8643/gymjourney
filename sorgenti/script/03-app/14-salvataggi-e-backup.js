/* ---------- stato dei salvataggi ---------- */
var syncSt = null, syncT = 0;
var FIELD_L = { wOk: 'Pesata confermata', weight: 'Peso', kcal: 'Calorie', protein: 'Proteine', carbs: 'Carboidrati', fat: 'Grassi', steps: 'Passi', sleepH: 'Sonno', bedH: 'Ore a letto', note: 'Nota', meals: 'Pasti', source: 'Origine', date: 'Data' };
function syncWhere(p) {
  var s = p.split('/');
  if (s[0] === 'days') return 'Giorno ' + fmtDay(s[1]);
  if (s[0] === 'settings') return s[1] === 'main' ? 'Profilo e obiettivi' : s[1] === 'avatar' ? 'Foto del profilo' : 'Impostazioni';
  if (s[0] === 'workouts') return 'Seduta ' + (/^\d{4}-\d{2}-\d{2}/.test(s[1]) ? fmtDay(s[1].slice(0, 10)) : s[1]);
  return 'Ricetta ' + s[1];
}
function syncVal(v) {
  if (v === undefined || v === null) return 'vuoto';
  if (typeof v === 'number') return String(v).replace('.', ',');
  var t = typeof v === 'string' ? v : JSON.stringify(v);
  return t.length > 80 ? t.slice(0, 77) + '…' : t;
}
function syncWhat(r) {
  if (r.op === 'field') return { t: syncWhere(r.path) + ' · ' + (FIELD_L[r.field] || r.field), v: r.removed ? 'Avevi cancellato il campo' : 'Avevi inserito: ' + syncVal(r.value), c: 'salvato: ' + syncVal(r.confirmed) };
  if (r.op === 'delete') return { t: syncWhere(r.path), v: 'Avevi cancellato questa voce', c: 'sul server c\'è ancora' };
  return { t: syncWhere(r.path), v: 'Avevi inserito la voce intera: ' + syncVal(r.value), c: r.confirmed === undefined ? 'sul server non c\'è' : 'salvata: ' + syncVal(r.confirmed) };
}
function renderSync() {
  var st = syncSt, b = $('#sync-banner'); if (!b || !st) return;
  clearTimeout(syncT);
  var rej = st.rejected || [], txt = '';
  /* le modifiche normali si confermano in pochi decimi di secondo: l'avviso compare solo se l'attesa si allunga */
  var slow = st.pending && (st.err || Date.now() - st.oldest > 4000);
  if (st.pending && !slow) syncT = setTimeout(renderSync, 4200);
  if (slow) txt += (st.pending === 1 ? '1 voce modificata è' : st.pending + ' voci modificate sono') + ' in attesa del server' + (st.err ? ' (' + st.err + ')' : '') + ': ' + (st.persisted ? 'restano in questo dispositivo anche se chiudi la pagina, e riprovo da solo.' : 'ATTENZIONE, questo browser non riesce a conservarle: non chiudere la pagina finché non spariscono.');
  if (rej.length) txt += (txt ? ' ' : '') + (rej.length === 1 ? '1 modifica non salvata' : rej.length + ' modifiche non salvate') + ': il server le ha rifiutate. Le trovi in Profilo → «Modifiche non salvate».';
  b.textContent = txt; b.hidden = !txt;
  var panel = $('#unsaved-panel'); if (!panel) return;
  panel.hidden = !rej.length;
  $('#unsaved-list').innerHTML = rej.map(function (r) {
    var w = syncWhat(r), d = new Date(r.at);
    return '<div class="unsaved-row"><b>' + bkEsc(w.t) + '</b><span>' + bkEsc(w.v) + ' · ' + bkEsc(w.c) + '</span>'
      + '<span class="muted small">' + (isNaN(d) ? '' : 'Il ' + d.toLocaleDateString('it-IT') + ' alle ' + hm(d.getTime()) + ' · ') + 'motivo: ' + bkEsc(r.err) + '</span>'
      + '<div class="row"><button class="btn ghost fit small" data-us="retry" data-id="' + bkEsc(r.id) + '">Riprova</button><button class="btn ghost fit small" data-us="discard" data-id="' + bkEsc(r.id) + '">Scarta</button></div></div>';
  }).join('');
}
window.GJ_onSync = function (st) { syncSt = st; renderSync(); profileSyncStatus(st); };
async function unsavedAction(e) {
  var b = e.target.closest('[data-us]'); if (!b) return;
  var id = b.dataset.id, msg = $('#unsaved-msg');
  if (b.dataset.us === 'discard') {
    if (!confirm('Scarti questa modifica? Il valore che avevi inserito non sarà più recuperabile dall\'app.')) return;
    GJ_sync.discard(id); msg.textContent = 'Modifica scartata.'; return;
  }
  msg.textContent = 'Rimando la modifica al server…';
  try { await GJ_sync.retry(id); msg.textContent = 'Salvata e confermata dal server.'; }
  catch (er) { msg.textContent = er && er.code === 'queued' ? 'Il server non ha ancora risposto: la modifica è in coda e riprovo da solo.' : 'Il server l\'ha rifiutata di nuovo (' + (er && er.code || er) + '): resta nell\'elenco.'; }
  try { renderAll(); } catch (er2) {}
}
async function unsavedDownload() {
  var st = syncSt; if (!st || !dl) return;
  var list = (st.rejected || []).map(function (r) { var w = syncWhat(r); return { voce: w.t, tentato: w.v, salvato: w.c, quando: r.at, motivo: r.err, percorso: r.path, campo: r.field, valore: r.value }; });
  await dl.save({ filename: 'gymjourney-modifiche-non-salvate-' + todayStr() + '.json', data: JSON.stringify({ account: window.GJ_backup ? GJ_backup.email() : '', creato: new Date().toISOString(), modifiche: list }, null, 1) });
  $('#unsaved-msg').textContent = 'Elenco scaricato.';
}

/* «È giusta»: segno nel giorno che quel peso è confermato; «Correggi»: apro il giorno */
function wCheckAction(e) {
  var b = e.target.closest('[data-wok],[data-wfix]'); if (!b) return;
  if (b.dataset.wfix) { if (window.openDayForm) window.openDayForm(b.dataset.wfix); return; }
  var d = b.dataset.wok, w = +b.dataset.w, v = state.days.get(d);
  if (!v || v.weight !== w) { renderAll(); return; }
  b.disabled = true;
  saveDay(d, function (x) { x.wOk = w; }).catch(function () {});
}

async function doExport(kind) {
  var msg = $('#ex-msg'), lines, name;
  if (kind === 'days') {
    lines = ['data,peso_kg,kcal,proteine_g,carboidrati_g,grassi_g,passi,sonno_ore'];
    dayList().forEach(function (d) { var v = state.days.get(d); lines.push([d, v.weight, v.kcal, v.protein, v.carbs, v.fat, v.steps, v.sleepH].map(csvCell).join(',')); });
    name = 'gymjourney-diario.csv';
  } else {
    lines = ['data,seduta,esercizio,serie,kg,ripetizioni,riscaldamento'];
    Array.from(state.workouts.values()).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (w) {
      (w.exercises || []).forEach(function (ex) { (ex.sets || []).forEach(function (s, i) { lines.push([w.date, w.title, ex.name, i + 1, s.kg, s.reps, s.w ? 1 : 0].map(csvCell).join(',')); }); });
    });
    name = 'gymjourney-allenamenti.csv';
  }
  if (lines.length < 2) { msg.textContent = 'Non ci sono ancora dati da scaricare.'; return; }
  if (!dl) { msg.textContent = 'Il download non è disponibile in questa vista.'; return; }
  try { var r = await dl.save({ filename: name, data: lines.join('\n') }); msg.textContent = r && r.status === 'saved' ? 'File salvato.' : 'Richiesta inviata.'; }
  catch (e) { msg.textContent = 'Download annullato o non riuscito.'; }
}

/* ---------- eventi ---------- */
/* calendario per scegliere il giorno: mesi con le frecce o con i bottoni, giorni colorati come nel Diario */
var dp = { ym: null };
function dpOpen() {
  dp.ym = state.sel.slice(0, 7); dpRender(0);
  var pop = $('#dp-pop'), btn = $('#d-date'); tingi(pop, btn);
  if (pop.parentNode !== document.body) document.body.appendChild(pop);
  pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
  if (window.innerWidth > 600) { var r = btn.getBoundingClientRect(); pop.style.top = (r.bottom + window.scrollY + 8) + 'px'; pop.style.left = Math.max(16, Math.min(r.left + window.scrollX, window.innerWidth - pop.offsetWidth - 16)) + 'px'; }
  else { pop.style.top = ''; pop.style.left = ''; }
  if (window.innerWidth <= 600 && !$('.dp-bg')) { var bg = document.createElement('div'); bg.className = 'dp-bg'; bg.addEventListener('click', dpClose); document.body.appendChild(bg); }
}
function dpClose() {
  var pop = $('#dp-pop'); if (!pop || pop.hidden) return;
  pop.hidden = true; $('#d-date').setAttribute('aria-expanded', 'false');
  var bg = $('.dp-bg'); if (bg) bg.remove();
}
function dpRender(dir) {
  var pop = $('#dp-pop'), t = todayStr(), s = S(), p = dp.ym.split('-'), y = +p[0], m = +p[1];
  var first = dayList()[0] || s.startDate || t; if (s.startDate && s.startDate < first) first = s.startDate;
  var minYm = first.slice(0, 7), maxYm = t.slice(0, 7);
  var months = []; for (var k = minYm; k <= maxYm; k = ymd(new Date(+k.slice(0, 4), +k.slice(5, 7), 1)).slice(0, 7)) months.push(k);
  var start = new Date(y, m - 1, 1), off = (start.getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
  var wdays = {}; state.workouts.forEach(function (w) { wdays[w.date] = 1; });
  var cells = DOW.map(function (d) { return '<span class="w">' + d + '</span>'; }).join('');
  for (var i = 0; i < off; i++) cells += '<span></span>';
  for (var dd = 1; dd <= nd; dd++) {
    var ds = dp.ym + '-' + pad(dd), v = state.days.get(ds), st = v && v.kcal > 0 ? kcalStatus(v.kcal, ds) : '';
    var cls = [st === 'none' ? 'reg' : st, wdays[ds] ? 'wo' : '', ds === t ? 'today' : '', ds === state.sel ? 'sel' : '', ds === s.startDate ? 'start' : ''].filter(Boolean).join(' ');
    cells += '<button type="button" data-dp="' + ds + '" class="' + cls + '"' + (ds > t ? ' disabled' : '') + ' aria-label="' + fmtLong(ds) + '">' + dd + '</button>';
  }
  pop.innerHTML = '<div class="dp-h"><button type="button" data-dpm="-1" aria-label="Mese precedente"' + (dp.ym <= minYm ? ' disabled' : '') + '>‹</button><b>' + MESI_L[m - 1] + ' ' + y + '</b><button type="button" data-dpm="1" aria-label="Mese successivo"' + (dp.ym >= maxYm ? ' disabled' : '') + '>›</button></div>'
    + (months.length > 1 ? '<div class="dp-mo">' + months.map(function (k) { return '<button type="button" data-dpy="' + k + '" class="' + (k === dp.ym ? 'on' : '') + '">' + MESI[+k.slice(5, 7) - 1] + (k.slice(0, 4) !== t.slice(0, 4) ? ' ' + k.slice(2, 4) : '') + '</button>'; }).join('') + '</div>' : '')
    + '<div class="dp-g' + (dir ? ' swap' : '') + '" style="--dd:' + (dir || 1) + '">' + cells + '</div>'
    + '<div class="dp-f"><div class="lg"><span><i class="ok"></i>nell’obiettivo</span><span><i class="over"></i>sopra</span><span><i class="under"></i>sotto</span><span><i style="background:var(--sleep);border-radius:50%"></i>allenamento</span></div>'
    + '<div class="bt"><button type="button" class="btn ghost sm" data-dp="' + s.startDate + '">Inizio</button><button type="button" class="btn sm" data-dp="' + t + '">Oggi</button></div></div>';
  var on = pop.querySelector('.dp-mo .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function bindDatePicker() {
  var pop = $('#dp-pop');
  pop.addEventListener('click', function (e) {
    e.stopPropagation();
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.dpm) { var p = dp.ym.split('-'), n = +b.dataset.dpm; dp.ym = ymd(new Date(+p[0], +p[1] - 1 + n, 1)).slice(0, 7); dpRender(n); return; }
    if (b.dataset.dpy) { var old = dp.ym; dp.ym = b.dataset.dpy; dpRender(dp.ym > old ? 1 : -1); return; }
    if (b.dataset.dp) { dpClose(); setSel(b.dataset.dp > todayStr() ? todayStr() : b.dataset.dp); }
  });
  var x0 = null;
  pop.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  pop.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) { var btn = pop.querySelector('[data-dpm="' + (dx < 0 ? 1 : -1) + '"]'); if (btn && !btn.disabled) btn.click(); } }, { passive: true });
  document.addEventListener('click', function (e) { if (!e.target.closest('.dp-wrap') && !e.target.closest('#dp-pop')) dpClose(); });
  window.addEventListener('resize', dpClose);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') dpClose(); });
}
function setSel(d) { state.sel = d; var ym = d.slice(0, 7); state.calMonth = ym; renderAll(); }

function bind() {
  $$('.tab').forEach(function (b) { b.addEventListener('click', function () { var g = (b.dataset.group || '').split(' '); show(b.dataset.tab === 'dati' ? 'dati' : g.indexOf(state.tab) >= 0 ? state.tab : (b.dataset.last || b.dataset.tab)); }); });
  $$('.segbar button[data-sub]').forEach(function (b) { b.addEventListener('click', function () { var tb = $('.tab[data-group~="' + b.dataset.sub + '"]'); if (tb) tb.dataset.last = b.dataset.sub; show(b.dataset.sub); }); });
  $('#go-diary').addEventListener('click', function () { setSel(ringDay()); setDview('giorno', true); });
  $$('[data-range]').forEach(function (b) { b.addEventListener('click', function () { state.range = b.dataset.range; $$('[data-range]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); renderSummary(); }); });


  $('#d-date').addEventListener('click', function (e) { e.stopPropagation(); if ($('#dp-pop').hidden) dpOpen(); else dpClose(); });
  $('#d-prev').addEventListener('click', function () { setSel(addDays(state.sel, -1)); });
  $('#d-next').addEventListener('click', function () { setSel(addDays(state.sel, 1)); });
  $('#d-today').addEventListener('click', function () { setSel(todayStr()); });

  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-day]'); if (!c) return;
    setSel(c.dataset.day); if (state.dview !== 'giorno') { state.dview = 'giorno'; applyDview(false); } if (state.tab !== 'diario') show('diario');
    else if (c.closest('#d-recent')) { var tt = $('#d-title'); if (tt) setTimeout(function () { try { tt.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); } catch (er) {} }, 60); }
  });
  $('#c-prev').addEventListener('click', function () { var p = state.calMonth.split('-'); var d = new Date(+p[0], +p[1] - 2, 1); state.calMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1); renderCalendar(); });
  $('#c-next').addEventListener('click', function () { var p = state.calMonth.split('-'); var d = new Date(+p[0], +p[1], 1); state.calMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1); renderCalendar(); });

  $('#x-select').addEventListener('change', function (e) { state.exSel = e.target.value; renderWorkouts(); });
  $('#w-more').addEventListener('click', function () { state.wShown += 12; renderWorkouts(); });
  $('#w-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-delwork]'); if (!b) return;
    e.preventDefault();
    var id = b.dataset.delwork;
    if (state.delArm !== id) { state.delArm = id; renderWorkouts(); var again = $('[data-delwork="' + id + '"]'); if (again) again.closest('details').open = true; return; }
    state.delArm = ''; state.workouts.delete(id); deleteDoc('workouts/' + id); renderAll();
  });
  $('#w-date').value = todayStr(); addExerciseBlock();
  $('#w-addex').addEventListener('click', addExerciseBlock);
  $('#go-hevy').addEventListener('click', function () { window.GJ.goHevy(); });
  $('#w-exs').addEventListener('click', function (e) { if (e.target.classList.contains('wx-del')) { var blocks = $$('.ex-form', $('#w-exs')); if (blocks.length > 1) e.target.closest('.ex-form').remove(); } });
  $('#w-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var exs = $$('.ex-form', $('#w-exs')).map(function (b) { return { name: $('.wx-name', b).value.trim(), sets: parseSets($('.wx-sets', b).value) }; }).filter(function (x) { return x.name && x.sets.length; });
    if (!exs.length) return;
    var date = $('#w-date').value, title = $('#w-title').value.trim(), id = date + '_' + pad(new Date().getHours()) + pad(new Date().getMinutes());
    var data = { date: date, title: title, exercises: exs, source: 'manuale' };
    state.workouts.set(id, data); saveDoc('workouts/' + id, data); renderAll();
    $('#w-title').value = ''; $('#w-exs').innerHTML = ''; addExerciseBlock();
  });

  bindRecipes();

  $('#imp-file').addEventListener('change', function (e) {
    var f = e.target.files[0], msg = $('#imp-msg');
    msg.textContent = ''; state.importPlan = null; $('#imp-prev').hidden = true; $('#imp-go').hidden = true; $('#imp-amb').hidden = true;
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { state.importText = String(rd.result); state.importOv = {}; showImportPlan(); };
    rd.onerror = function () { var pv = $('#imp-prev'); pv.hidden = false; pv.textContent = 'Non riesco ad aprire il file.'; };
    rd.readAsText(f);
  });
  $('#hevy-from-save').addEventListener('click', async function () {
    var button = this, field = $('#hevy-from'), msg = $('#hevy-from-msg');
    if (state.hevyImportFrom === undefined || !db) return;
    var from = parseHevyImportDate(field.value);
    msg.hidden = false;
    field.setAttribute('aria-invalid', from === null ? 'true' : 'false');
    if (from === null) {
      msg.textContent = 'Inserisci una data valida nel formato GG/MM/AAAA.';
      field.focus();
      return;
    }
    button.disabled = true; field.disabled = true;
    msg.textContent = 'Salvataggio…';
    try {
      await saveDoc('settings/hevy-import', { from: from });
      msg.textContent = from ? 'Data salvata: resta fissa per tutti i prossimi file finché non la cambi.' : 'Filtro tolto: i prossimi file importeranno tutte le date.';
    } catch (e) {
      msg.textContent = e && e.code === 'queued' ? 'Salvataggio in coda.' : 'Salvataggio non riuscito.';
    } finally {
      field.disabled = false; button.disabled = false;
    }
  });
  $('#hevy-from').addEventListener('change', function () {
    var v = parseHevyImportDate(this.value);
    if (v !== null && v !== state.hevyImportFrom && !$('#hevy-from-save').disabled) $('#hevy-from-save').click();
  });
  $('#hevy-from').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  renderHevyFilter();
  $('#imp-go').addEventListener('click', function () {
    var plan = state.importPlan;
    if (!plan) return;
    if (plan.kind === 'Hevy' && db && (plan.from !== state.hevyImportFrom || $('#hevy-from-save').disabled)) {
      showImportPlan();
      return;
    }
    runImport(plan);
  });
  $('#imp-amb').addEventListener('change', function (e) { var s = e.target.closest('select[data-amb]'); if (!s || !s.value) return; state.importOv[s.dataset.amb] = s.value; showImportPlan(); });
  $('#sync-btn').addEventListener('click', function () { window.GJ_importOld(); });
  
  $('#ex-days').addEventListener('click', function () { doExport('days'); });
  $('#ex-work').addEventListener('click', function () { doExport('work'); });
  $('#bk-down').addEventListener('click', doBackup);
  $('#bk-reset').addEventListener('click', bkStartReset);
  $('#unsaved-list').addEventListener('click', unsavedAction);
  $('#unsaved-dl').addEventListener('click', unsavedDownload);
  document.addEventListener('click', wCheckAction);
  $('#bk-file').addEventListener('change', function () { bkPick(this.files && this.files[0]); });
  $('#bk-prev').addEventListener('click', function (e) { var b = e.target.closest('[data-bk]'); if (!b) return; var k = b.dataset.bk; if (k === 'cancel') { bkPending = null; bkClearBox(); return; } if (k === 'resume') { bkResume(); return; } if (k === 'drop') { bkDrop(); return; } bkApply(k); });
}

/* ---------- avvio ---------- */
function subscribe() {
  var fail = function (e) { if (e && e.code === 'revoked') showError(e); };
  db.doc('settings/main').onSnapshot(function (s) { state.mainRaw = s.exists ? s.data() : null; if (s.exists) state.settings = Object.assign({}, DEF, s.data()); loaded2.main = true; maybeMigrate(); renderAll(); }, fail);
  db.doc('settings/piano').onSnapshot(function (s) { state.piano = s.exists ? s.data() : null; loaded2.piano = true; maybeMigrate(); renderAll(); }, fail);
  db.doc('settings/migrazioni').onSnapshot(function (s) { state.migr = s.exists ? s.data() : null; loaded2.migr = true; maybeMigrate(); renderAll(); }, fail);
  db.collection('previsioni').onSnapshot(function (q) { var m = new Map(); q.docs.forEach(function (d) { m.set(d.id, d.data()); }); state.prev = m; loaded2.prev = true; renderAll(); }, fail);
  subscribeMisure(fail); subscribeSpesa(fail); subscribeSfide(fail); subscribeAmici(fail);
  db.doc('settings/hevy-import').onSnapshot(function (s) {
    var raw = s.exists && s.data().from;
    var parts = typeof raw === 'string' && raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    state.hevyImportFrom = parts && validYMD(parts[1], parts[2], parts[3]) ? raw : '';
    var field = $('#hevy-from');
    field.value = formatHevyImportDate(state.hevyImportFrom);
    renderHevyFilter();
    if ($('#hevy-from-msg').hidden) {
      field.disabled = false;
      $('#hevy-from-save').disabled = false;
    }
  }, fail);
  db.doc('settings/avatar').onSnapshot(function (s) { var d = s.exists ? s.data() : null; state.avatar = d && d.img ? d.img : null; state.avatarUid = window.GJ_user && GJ_user.uid || null; renderAll(); }, fail);
  db.collection('days').onSnapshot(function (q) {
    var m = new Map(); q.docs.forEach(function (d) { m.set(d.id, d.data()); }); state.days = m; loaded2.days = true; maybeMigrate(); renderAll();
    if (!loaded.days && !q.metadata.fromCache) { loaded.days = true; maybeSync(); }
  }, fail);
  db.collection('workouts').onSnapshot(function (q) {
    var m = new Map(); q.docs.forEach(function (d) { m.set(d.id, d.data()); }); state.workouts = m; loaded2.workouts = true; maybeMigrate(); renderAll();
    if (!loaded.workouts && !q.metadata.fromCache) { loaded.workouts = true; maybeSync(); }
  }, fail);
  setTimeout(function () { if (!loaded.days || !loaded.workouts) { loaded.days = loaded.workouts = true; maybeSync(); } }, 8000);
  db.collection('recipes').onSnapshot(function (q) { var m = new Map(); q.docs.forEach(function (d) { m.set(d.id, d.data()); }); state.recipes = m; renderAll(); }, fail);
}
async function init() {
  var c = window.claude;
  try { db = c && c.use ? await c.use('db') : null; } catch (e) { db = null; }
  try { dl = c && c.use ? await c.use('downloads') : null; } catch (e) { dl = null; }
  try { mcp = c && c.use ? await c.use('mcp') : null; } catch (e) { mcp = null; }
  if (!db) setOffline(); else subscribe();
  if (db && window.GJ_backup) bkCheckResume();
  if (window.GJ_sync) { syncSt = GJ_sync.status(); renderSync(); }
  if (!mcp) { setSync('good', 'Pronto', 'Nessuna importazione fatta.'); setTimeout(introData, 400); }
  else maybeSync();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && mcp && lastSync && Date.now() - lastSync > 5 * 60 * 1000) syncDoc();
  });
  if (!dl) { $('#ex-days').hidden = true; $('#ex-work').hidden = true; $('#ex-msg').textContent = 'Il download non è disponibile in questa vista.'; }
}

/* ===================== intro e movimento ===================== */
var intro = { t0: (window.performance && performance.now()) || 0, data: false, gone: false, timer: 0 };
function phaseWord() { var p = S().phase; return p === 'mantenimento' ? 'mantenimento' : p === 'surplus' ? 'massa' : 'dimagrimento'; }
function introText() {
  var el = $('#intro'); if (!el || intro.gone) return;
  var ready = loaded2.main && loaded2.piano && loaded2.migr, v = ready ? activeVersion() : null;
  if (!ready || !v) { $('#in-kick').textContent = 'Benvenuto in GymJourney'; $('#in-title').textContent = ready ? 'Il tuo prossimo passo inizia qui' : 'Il tuo percorso prende forma'; $('#in-day').textContent = ''; return; }
  var s = S(), t = todayStr(), back = false;
  try { back = !!localStorage.getItem('ml-chat-visited'); } catch (e) {}
  var h = new Date().getHours();
  $('#in-kick').textContent = (back ? 'Bentornato' : 'Benvenuto') + (s.name ? ', ' + s.name : '');
  var phase = v.goal && v.goal.phase, word = phase === 'cut' ? 'dimagrimento' : phase === 'surplus' ? 'massa' : phase === 'mantenimento' ? 'mantenimento' : null;
  if (word) $('#in-title').innerHTML = 'nel tuo percorso di <em>' + word + '</em>'; else $('#in-title').textContent = 'Il tuo prossimo passo inizia qui';
  var okD = function (x) { return typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x); };
  var tot = okD(s.startDate) && okD(s.endDate) ? diffDays(s.startDate, s.endDate) + 1 : 0, n = okD(s.startDate) ? diffDays(s.startDate, t) + 1 : 0;
  $('#in-day').textContent = (n >= 1 && n <= tot ? 'Giorno ' + n + ' di ' + tot + ' · ' : '') + (s.goalWeight > 0 ? 'obiettivo ' + fmt(s.goalWeight, 1) + ' kg' + (okD(s.endDate) ? ' entro ' + ilD(s.endDate) : '') : '');
}
function introStats() {
  var box = $('#in-stats'); if (!box || intro.gone) return;
  introRingsFill();
  var s = S(), NW = null; try { NW = weightNow(); } catch (e) {}
  var t = todayStr(), vt = state.days.get(t), y = addDays(t, -1), vy = state.days.get(y), items = [];
  if (NW && NW.w != null) {
    items.push({ l: 'Peso adesso', v: fmt(NW.w, 1) + ' kg', c: HEX.accent });
    var span = s.goalWeight - s.startWeight, frac = span ? clamp01((NW.w - s.startWeight) / span) : 0;
    $('#in-bar').style.width = (frac * 100).toFixed(1) + '%';
    var toGo = rnd((s.goalWeight - NW.w) * goalDir(), 2);
    items.push(toGo > 0.1 ? { l: 'Ti mancano', v: fmt(toGo, 1) + ' kg', c: HEX.steps } : { l: 'Obiettivo', v: 'raggiunto', c: HEX.good });
  }
  if (vt && vt.kcal > 0) items.push({ l: 'Oggi', v: fmt(vt.kcal, 0) + ' kcal', c: HEX.kcal });
  else if (vy && vy.kcal > 0) items.push({ l: 'Ieri', v: fmt(vy.kcal, 0) + ' kcal', c: HEX.kcal });
  var f = model && model.fc; if (f && f.now && f.now.date && !f.done) items.push({ l: 'Arrivo previsto', v: fmtShort(f.now.date), c: HEX.good });
  box.innerHTML = items.map(function (it) { return '<div class="in-stat" style="--c:' + it.c + '"><small>' + it.l + '</small><b>' + it.v + '</b></div>'; }).join('');
  $$('#in-stats .in-stat').forEach(function (x, i) { setTimeout(function () { x.classList.add('on'); }, 120 + i * 140); });
}
function introData() {
  if (intro.gone || intro.data || !(loaded2.main && loaded2.piano && loaded2.migr && loaded2.days && loaded2.workouts)) return; intro.data = true;
  var wait = Math.max(0, 1300 - (performance.now() - intro.t0));
  setTimeout(function () {
    try { introText(); introStats(); } catch (e) { introExit(); return; }
    setTimeout(function () { var g = $('#in-go'); if (g) g.classList.add('on'); }, 450);
    clearTimeout(intro.timer); intro.timer = setTimeout(introExit, 1400);
  }, wait);
}
function introExit() {
  var el = $('#intro'); if (!el || intro.gone) return;
  intro.gone = true; clearTimeout(intro.timer);
  try { localStorage.setItem('ml-chat-visited', '1'); } catch (e) {}
  var root = document.documentElement;
  el.classList.add('out');
  root.classList.add('intro-rise');
  $$('[data-v]').forEach(function (n) { n.dataset.v = ''; });
  setTimeout(function () { root.classList.remove('intro-on'); state.ringFresh = true; renderAll(); revealScan(); }, 260);
  setTimeout(function () { el.remove(); root.classList.remove('intro-rise'); }, 1300);
}
function introRingsFill() {
  var s = S(), t = todayStr(), d = null;
  [t, addDays(t, -1)].some(function (x) { var v = state.days.get(x); if (v && (v.kcal > 0 || v.steps > 0)) { d = v; return true; } return false; });
  d = d || {};
  var vals = { kcal: [d.kcal || 0, s.kcalMax], protein: [d.protein || 0, s.protein], carbs: [d.carbs || 0, s.carbs], fat: [d.fat || 0, s.fat], steps: [d.steps || 0, s.stepsMin], sleep: [d.sleepH || 0, s.sleepGoal || 8] };
  RINGS.forEach(function (R, i) {
    var c = $('#in-ring-' + R.k); if (!c) return; var C = 2 * Math.PI * R.r, v = vals[R.k], f = v[1] > 0 ? clamp01(v[0] / v[1]) : 0;
    setTimeout(function () { c.style.strokeDashoffset = (C * (1 - Math.max(0.015, f))).toFixed(2); }, i * 90);
  });
}
/* panca piana: il braccio è calcolato a ogni fotogramma (spalla fissa, braccio e avambraccio di lunghezza fissa, mano sul bilanciere),
   così il gomito si piega in modo naturale mentre il bilanciere scende al petto e risale */
function introLift() {
  var arm = $('#lf-arm'), bar = $('#lf-bar'); if (!arm || !bar) return;
  var SX = 152, SY = 158, A = 24, B = 44, TX = 153, TY = 93, BX = 160, BY = 128, T0 = performance.now() + 1150;
  var HOLD = 520, DOWN = 950, PAUSE = 160, UP = 820, CYC = HOLD + DOWN + PAUSE + UP, lockOn = false;
  var ez = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  function depth(t) {
    if (t < 0) return { k: 0, top: false };
    var c = t % CYC;
    if (c < HOLD) return { k: 0, top: t >= CYC };
    c -= HOLD; if (c < DOWN) return { k: ez(c / DOWN), top: false };
    c -= DOWN; if (c < PAUSE) return { k: 1, top: false };
    c -= PAUSE; return { k: 1 - ez(c / UP), top: false };
  }
  function draw(k) {
    var hx = TX + (BX - TX) * k, hy = TY + (BY - TY) * k, dx = hx - SX, dy = hy - SY;
    var d = Math.min(A + B - 0.01, Math.sqrt(dx * dx + dy * dy)), l = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - l * l));
    var ux = dx / d, uy = dy / d, px = SX + l * ux, py = SY + l * uy, ex = px - h * uy, ey = py + h * ux, ex2 = px + h * uy, ey2 = py - h * ux;
    if (ey2 > ey) { ex = ex2; ey = ey2; }
    arm.setAttribute('d', 'M' + SX + ' ' + SY + ' L' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ' L' + hx.toFixed(1) + ' ' + hy.toFixed(1));
    bar.setAttribute('transform', 'translate(' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ')');
  }
  draw(0);
  if (RM) return;
  (function frame(now) {
    if (intro.gone || !arm.isConnected) return;
    var s = depth(now - T0); draw(s.k);
    if (s.top !== lockOn) { lockOn = s.top; bar.classList.toggle('lock', lockOn); }
    requestAnimationFrame(frame);
  })(performance.now());
}
function introStart() {
  var el = $('#intro'); if (!el) return;
  introLift();
  if (RM) { introText(); setTimeout(introExit, 900); return; }
  introText();
  /* la scena resta al centro per la prima ripetizione, poi sale e arrivano le scritte */
  setTimeout(function () { el.classList.add('up'); }, 700);
  el.addEventListener('click', function (e) { if (intro.data || e.target.closest('.in-skip')) introExit(); });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { document.removeEventListener('keydown', k); introExit(); } });
  intro.timer = setTimeout(function () { introData(); }, 3100);
  setTimeout(function () { if (document.documentElement.classList.contains('intro-on')) { introExit(); document.documentElement.classList.remove('intro-on'); var e2 = $('#intro'); if (e2) e2.remove(); } }, 8000);
}
/* comparsa dei riquadri mentre scorri */
var revIO = null, revBatch = 0, revT = 0;
function revealScan() {
  if (RM || !('IntersectionObserver' in window)) return;
  if (!revIO) revIO = new IntersectionObserver(function (ents) {
    ents.forEach(function (en) {
      if (!en.isIntersecting) return;
      var n = en.target; revIO.unobserve(n);
      n.style.setProperty('--rd', Math.min(revBatch, 6) * 0.07 + 's'); revBatch++;
      clearTimeout(revT); revT = setTimeout(function () { revBatch = 0; }, 120);
      n.classList.add('rv-in');
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  $$('main .panel, main .tile, main .gol, main .rule, main .sess').forEach(function (n) {
    if (n.dataset.rv) return; n.dataset.rv = '1';
    var r = n.getBoundingClientRect();
    if (document.documentElement.classList.contains('intro-on') || r.top > window.innerHeight * 0.92 || r.height === 0) { n.classList.add('rv'); revIO.observe(n); }
  });
}
/* luce che segue il puntatore sui riquadri */
document.addEventListener('pointermove', function (e) {
  var p = e.target && e.target.closest ? e.target.closest('.panel') : null; if (!p) return;
  var r = p.getBoundingClientRect(); p.style.setProperty('--mx', (e.clientX - r.left) + 'px'); p.style.setProperty('--my', (e.clientY - r.top) + 'px');
}, { passive: true });
/* numeri degli anelli che salgono da zero */
function countUpIn(box) {
  if (RM || !box) return;
  box.querySelectorAll('.rl .v b').forEach(function (b, i) {
    var txt = b.textContent, n = +txt.replace(/\./g, '').replace(',', '.'); if (!(n > 0)) return;
    var t0 = performance.now() + i * 70, dur = 1100;
    (function step(now) { var k = Math.max(0, Math.min(1, (now - t0) / dur)); b.textContent = fmt(n * easeOut(k), 0); if (k < 1) requestAnimationFrame(step); else b.textContent = txt; })(performance.now());
    var dot = b.closest('.rl'); if (dot) setTimeout(function () { dot.classList.add('pop'); }, 900 + i * 70);
  });
}

