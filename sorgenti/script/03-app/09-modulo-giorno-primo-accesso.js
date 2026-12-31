/* ===================== modulo del giorno e primo accesso ===================== */
/* Salvataggio del modulo del giorno: stato delle calorie dichiarato, passi con il contratto «palestra esclusa»,
   pesata con ora e condizione, riposo confermato, attività fuori palestra. Con i pasti, il totale scritto a mano
   diventa la voce «Correzione del totale» (R01): niente si perde e il totale resta la somma delle voci. */
var NUTR4 = ['kcal', 'protein', 'carbs', 'fat'];
function saveDayForm(date, o) {
  return saveDay(date, function (d) {
    var same = function (a, b) { return (a == null ? null : +a) === (b == null ? null : +b); };
    if (d.meals && d.meals.length) {
      if (NUTR4.some(function (k) { return !same(o[k], d[k]); })) { var n = applyManualMealTotals(d, { kcal: o.kcal, protein: o.protein, carbs: o.carbs, fat: o.fat }); Object.keys(d).forEach(function (k) { delete d[k]; }); Object.assign(d, n); }
    } else NUTR4.forEach(function (k) { if (o[k] == null) delete d[k]; else d[k] = o[k]; });
    d.st = Object.assign({}, d.st || {});
    if (o.kcalState === 'zero_confermato') { d.kcal = 0; d.st.kcal = 'zero_confermato'; }
    else if (d.kcal > 0 && o.kcalState) d.st.kcal = o.kcalState;
    else if (!(d.kcal > 0)) delete d.st.kcal;
    if (!same(o.weight, d.weight)) delete d.wOk;
    if (o.weight == null) { delete d.weight; delete d.weightTime; delete d.weightCond; }
    else { d.weight = o.weight; if (o.weightTime !== undefined) d.weightTime = o.weightTime || null; d.weightCond = o.weightCond || null; }
    if (o.steps == null) { delete d.steps; delete d.st.steps; }
    else {
      /* il significato cambia solo se cambi il numero dei passi: risalvare il giorno per altro (il peso, una nota) non
         trasforma un valore vecchio, importato o dichiarato «non noto» in «palestra esclusa» (sezione 2) */
      if (!same(o.steps, d.steps)) { d.stepsV = GJM.steps.CONTRACT; d.stepsSem = 'quotidiani_esclusa_palestra'; delete d.stepsSrc; }
      d.steps = o.steps; if (o.steps === 0) d.st.steps = 'zero_confermato'; else delete d.st.steps;
    }
    ['alcohol', 'fiber', 'polyols'].forEach(function (k) { if (o[k] === undefined) return; if (o[k] == null) delete d[k]; else d[k] = o[k]; });
    if (!Object.keys(d.st).length) delete d.st;
    if (o.sleepH !== undefined) d.sleepH = o.sleepH; d.note = o.note || null; d.source = d.source || 'app';
    if (o.riposo) d.riposo = true; else delete d.riposo;
    if (o.acts !== undefined || o.actsNone !== undefined) {
    if (o.acts && o.acts.length) { d.acts = o.acts.map(function (a, i) { return { id: a.id || 'a' + (i + 1), type: a.type, min: a.min || null, km: a.km || null }; }); delete d.actsNone; }
    else { delete d.acts; if (o.actsNone) d.actsNone = true; else delete d.actsNone; }
    }
  });
}

/* ---------- primo accesso: quattro percorsi, pochi passaggi, stesso motore ---------- */
var OB = null;
function obField(label, inner, hint) { return '<label class="f"><span>' + label + '</span>' + inner + (hint ? '<small class="muted">' + hint + '</small>' : '') + '</label>'; }
function obIn(name, val, attrs) { return '<input name="' + name + '" value="' + esc(val == null ? '' : val) + '"' + (attrs || '') + '>'; }
function obSel(name, map, cur) { return '<select name="' + name + '">' + opts(map, cur == null ? '' : cur) + '</select>'; }
/* un numero e la sua unità, nella stessa riga */
function obUnita(campo, unita, nome) { return '<span class="con-unita">' + campo + unita.replace('<select', '<select aria-label="' + nome + '"') + '</span>'; }
function obStepHTML() {
  var s = OB.s, a = OB.a, h = '<div class="ob-steps">' + [1, 2, 3, 4, 5].map(function (i) { return '<i class="' + (i === s ? 'on' : i < s ? 'ok' : '') + '"></i>'; }).join('') + '</div>';
  if (s === 1) h += '<h2>Benvenuto in GymJourney</h2><p class="muted">Pochi dati per partire; tutto si cambia poi dal Profilo.</p><div class="df-grid">'
    + obField('Come ti chiami?', obIn('name', a.name, ' autocomplete="given-name"'))
    + obField('Sesso', obSel('sex', { '': 'Non indicato', M: 'Maschile', F: 'Femminile' }, a.sex), 'serve a stimare quanto consumi')
    + obField('Età', obIn('age', a.age, ' type="number" min="10" max="110" inputmode="numeric"'))
    + obField('Altezza', obUnita(obIn('h', a.h, ' type="number" step="0.5" inputmode="decimal"'), obSel('hU', { cm: 'cm', 'in': 'pollici' }, a.hU || 'cm'), 'Unità dell’altezza'))
    + obField('Peso di oggi', obUnita(obIn('w', a.w, ' type="number" step="0.1" inputmode="decimal"'), obSel('wU', { kg: 'kg', lb: 'libbre' }, a.wU || 'kg'), 'Unità del peso'), 'diventa la prima pesata del diario')
    + '</div>';
  if (s === 2) h += '<h2>Come vuoi impostare il piano?</h2><div class="ped-paths">' + Object.keys(PATHS).map(function (k) { return '<button type="button" class="ped-path' + (a.path === k ? ' on' : '') + '" data-obpath="' + k + '"><b>' + esc(PATHS[k].t) + '</b><span>' + esc(PATHS[k].s) + '</span></button>'; }).join('') + '</div>';
  if (s === 3) {
    h += '<h2>' + esc(PATHS[a.path].t) + '</h2><div class="df-grid">' + obField('Che cosa vuoi fare', obSel('phase', LBL.fase, a.phase || 'mantenimento'));
    h += obField('Peso obiettivo (kg)', obIn('gw', a.gw, ' type="number" step="0.1" inputmode="decimal"'), 'facoltativo in mantenimento');
    if (a.path === 'piano_mio' || a.path === 'so_calorie') h += obField('Calorie al giorno', obIn('kcal', a.kcal, ' type="number" step="10" inputmode="numeric"')) + obField('Indicate da', obSel('kOrig', { utente: 'Me', professionista: 'Un professionista' }, a.kOrig));
    if (a.path === 'piano_mio') h += obField('Proteine (g)', obIn('p', a.p, ' type="number" step="1"')) + obField('Carboidrati (g)', obIn('c', a.c, ' type="number" step="1"')) + obField('Grassi (g)', obIn('f', a.f, ' type="number" step="1"'));
    if (a.path === 'so_calorie') h += obField('Proteine fisse (facoltativo)', obUnita(obIn('pFix', a.pFix, ' type="number" step="0.1"'), obSel('pU', { 'g/kg': 'g per kg', g: 'g al giorno' }, a.pU || 'g/kg'), 'Unità delle proteine'));
    if (a.path === 'so_mantenimento') h += obField('Quanto consumi (kcal al giorno)', obIn('tdee', a.tdee, ' type="number" step="10" inputmode="numeric"')) + obField('Come usarlo', obSel('tdeeMode', { manuale_fisso: LBL.tdee.manuale_fisso, manuale_da_calibrare: LBL.tdee.manuale_da_calibrare }, a.tdeeMode || 'manuale_fisso')) + obField('Provenienza', obSel('tOrig', { utente: 'Stima mia', professionista: 'Professionista', misura: 'Misura', app: 'Altra app o dispositivo' }, a.tOrig));
    if (a.path === 'so_mantenimento' || a.path === 'aiutami') h += obField('Ritmo', obSel('pace', LBL.pace, a.pace || 'standard'), 'vale se vuoi dimagrire o aumentare') + obField('Entro quando', obIn('end', a.end, ' type="date"'), 'serve solo se scegli «Con una data»') + obField('Calorie in meno o in più al giorno', obIn('dk', a.dk, ' type="number" step="10" min="1" max="3000" inputmode="numeric"'), 'serve solo se scegli «Deficit o surplus in kcal»') + obField('Aggiornamenti', obSel('upd', { proposta: LBL.update.proposta, automatico: LBL.update.automatico }, a.upd || 'proposta'));
    if (a.path !== 'piano_mio') h += obField('Preferenza dei macro', obSel('pref', LBL.pref, a.pref || 'bilanciata'));
    h += '</div>';
  }
  if (s === 4) h += '<h2>La tua settimana tipo</h2><div class="df-grid">'
    + obField('Passi quotidiani, palestra esclusa', obIn('steps', a.steps, ' type="number" step="500" min="0" inputmode="numeric"'), 'circa; vuoto se non lo sai o non hai un contapassi')
    + obField('Passi nel fine settimana (se diversi)', obIn('stepsWe', a.stepsWe, ' type="number" step="500" min="0" inputmode="numeric"'), 'vuoto se sono come negli altri giorni')
    + obField('Quanto cambiano da un giorno all\'altro', obSel('stepsVar', LBL.stepsVar, a.stepsVar || ''), 'aiuta a stimare meglio quanto consumi')
    + obField('Allenamenti a settimana', obIn('train', a.train, ' type="number" step="1" min="0" max="14"'))
    + obField('Tipo di allenamento', obSel('trainType', LBL.trainType, a.trainType || ''))
    + obField('Durata tipica (minuti)', obIn('trainMin', a.trainMin, ' type="number" step="5" min="0" max="300"'))
    + obField('Lavoro', obSel('job', Object.assign({ '': 'Non indicato' }, (function () { var o = {}; Object.keys(GJM.JOB).forEach(function (k) { o[k] = GJM.JOB[k].nome; }); return o; })()), a.job))
    + obField('Ore di lavoro a settimana', obIn('jobH', a.jobH, ' type="number" step="1" min="0" max="80"'))
    + '</div><p class="muted small">Se una di queste ti riguarda, spuntala (puoi lasciarle vuote):</p>'
    + [['gravidanza', 'Gravidanza'], ['allattamento', 'Allattamento'], ['disturbi', 'Disturbi alimentari dichiarati'], ['condizioni', 'Condizioni o terapie che cambiano liquidi, appetito o metabolismo']].map(function (x) { return '<label class="ped-chk"><input type="checkbox" name="sc_' + x[0] + '"' + (a['sc_' + x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('');
  if (s === 5) { var pv = obPreview(); OB.pv = pv; h += '<h2>Ecco il tuo piano</h2>' + pedPrevHTML(pv) + '<p class="muted small">Il peso di oggi è la tua prima pesata. Lavoro, integratori e altro si aggiungono dal Profilo.</p>'; }
  h += '<p class="small" data-obmsg style="color:var(--bad);margin:0">' + esc(OB.msg || '') + '</p><div class="row">' + (s > 1 ? '<button type="button" class="btn ghost fit" data-ob="back">Indietro</button>' : '') + (s < 5 ? '<button type="button" class="btn fit" data-ob="next">' + (s === 2 ? 'Continua' : 'Avanti') + '</button>' : '<button type="button" class="btn fit" data-ob="go"' + (pedBlocked(OB.pv) ? ' disabled' : '') + '>Inizia</button>') + '</div>';
  return h;
}
function obRead() { var f = OB.el.querySelector('form'); if (!f) return; Array.prototype.forEach.call(f.elements, function (e) { if (!e.name) return; OB.a[e.name] = e.type === 'checkbox' ? e.checked : e.value; }); }
function obCheck() {
  var a = OB.a, s = OB.s, h = n2(a.h), w = n2(a.w), age = n2(a.age);
  if (s === 1) {
    if (!String(a.name || '').trim()) return 'scrivi il nome';
    if (h != null) { var hc = a.hU === 'in' ? h * 2.54 : h; if (hc < 100 || hc > 250) return 'altezza fuori scala: controlla l\'unità'; }
    if (w == null) return 'serve il peso di oggi'; var wk = GJM.units.toKg(w, a.wU); if (wk < 25 || wk > 350) return 'peso fuori scala: controlla l\'unità';
    if (age != null && (age < 10 || age > 110)) return 'età fuori scala';
  }
  if (s === 2 && !a.path) return 'scegli un percorso';
  if (s === 3) {
    if ((a.path === 'piano_mio' || a.path === 'so_calorie') && !(n2(a.kcal) >= 500)) return 'scrivi le calorie al giorno';
    if (a.path === 'piano_mio' && [a.p, a.c, a.f].some(function (x) { return n2(x) == null; })) return 'scrivi proteine, carboidrati e grassi';
    if (a.path === 'so_mantenimento' && !(n2(a.tdee) >= 800)) return 'scrivi quanto consumi al giorno';
    if (a.pace === 'data' && !a.end) return 'con «Con una data» serve la data obiettivo';
    if (a.pace === 'kcal' && a.phase !== 'mantenimento' && !(n2(a.dk) >= 1 && n2(a.dk) <= 3000)) return 'scrivi quante calorie in meno o in più al giorno (da 1 a 3.000)';
  }
  return '';
}
function obBuild() {
  var a = OB.a, t = todayStr(), h = n2(a.h), w = n2(a.w), wk = Math.round(GJM.units.toKg(w, a.wU) * 10) / 10;
  var prof = { name: String(a.name || '').trim(), sex: a.sex || null, age: n2(a.age), heightCm: h != null ? Math.round((a.hU === 'in' ? h * 2.54 : h) * 10) / 10 : null, weight: wk, units: a.wU === 'lb' ? 'imperiale' : 'metrico', entered: { weightUnit: a.wU, heightUnit: a.hU, weight: w, height: h }, scope: {} };
  ['gravidanza', 'allattamento', 'disturbi', 'condizioni'].forEach(function (k) { if (a['sc_' + k]) prof.scope[k] = true; });
  var v = defaultVersion();
  v.goal = { phase: a.phase || 'mantenimento', goalWeight: n2(a.gw), band: GJM.K.BAND, paceMode: a.phase === 'mantenimento' ? 'standard' : (a.pace || 'standard'), kcalDelta: a.pace === 'kcal' ? n2(a.dk) : null, endDate: a.end || null, startDate: t, startWeight: wk };
  applyPath(v, a.path);
  if (a.path === 'piano_mio' || a.path === 'so_calorie') v.kcal.manual = { v: n2(a.kcal), origin: a.kOrig || 'utente', range: null };
  if (a.path === 'piano_mio') { v.macros.p = { v: n2(a.p), unit: 'g', locked: true }; v.macros.c = { v: n2(a.c), unit: 'g', locked: true }; v.macros.f = { v: n2(a.f), unit: 'g', locked: true }; }
  if (a.path === 'so_calorie' && n2(a.pFix) > 0) { v.macros.mode = 'ibrido'; v.macros.p = { v: n2(a.pFix), unit: a.pU || 'g/kg', locked: true }; }
  if (a.path === 'so_mantenimento') { v.tdee = { mode: a.tdeeMode || 'manuale_fisso', manual: { v: n2(a.tdee), unit: 'kcal/giorno', origin: a.tOrig || 'utente', date: t, entered: { v: n2(a.tdee), unit: 'kcal' } } }; }
  if (v.kcal.mode !== 'manuale') v.kcal.update = a.upd || 'proposta';
  if (a.pref) v.macros.pref = a.pref;
  fixCompat(v, []);
  v.habits = { steps: n2(a.steps), stepsWeekend: n2(a.stepsWe), stepsVar: a.stepsVar || null, trainPerWeek: n2(a.train), trainMin: n2(a.trainMin), trainType: a.trainType || null, trainDays: [], acts: [] };
  v.steps = { min: n2(a.steps) > 0 ? n2(a.steps) : null, max: null };
  v.from = t; v.status = 'attiva'; v.origin = 'primo_accesso'; v.reason = 'piano iniziale';
  var jobs = a.job && GJM.JOB[a.job] ? [{ from: t, type: a.job, hoursWeek: n2(a.jobH) || 0, origin: 'dichiarato al primo accesso' }] : [];
  return { profile: prof, v: v, jobs: jobs };
}
function obPreview() {
  var b = obBuild(), t = todayStr(), v = clone(b.v); v.id = 'bozza'; v.created = nowISO();
  var days = {}; state.days.forEach(function (x, d) { days[d] = x; });
  days[t] = Object.assign({}, days[t] || {}, { weight: b.profile.weight });
  var D = { profile: b.profile, plan: { schema: 2, versions: [v] }, days: days, workouts: [], events: [], jobs: b.jobs, supplements: [], hevy: {}, stepsRanges: [] }, E2;
  try { E2 = GJM.engine(D, t); } catch (e) { return { err: 'errore interno del motore: ' + e.message }; }
  return { E: E2, res: E2.plan && E2.plan.fresh, at: t, v: v };
}
function obFinish() {
  var pv = OB.pv || obPreview(); if (pedBlocked(pv)) return;
  var b = obBuild(), t = todayStr(), v = b.v;
  v.id = newId('v'); v.created = nowISO(); v.resolved = GJM.freeze(pv.res);
  var piano = { schema: 2, profile: b.profile, versions: [v], jobs: b.jobs, events: [], supplements: [], hevy: {}, stepsRanges: [], created: nowISO() };
  /* sedute di Hevy già importate prima del primo accesso: il file copre i giorni dalla prima all'ultima */
  var wd = []; state.workouts.forEach(function (w) { if (w.source === 'hevy' && w.date) wd.push(w.date); }); wd.sort();
  if (wd.length) piano.hevy = { ranges: [{ from: wd[0], to: wd[wd.length - 1], complete: true, origin: 'sedute già importate al primo accesso' }] };
  var reg = { done: {} }; reg.done[GJM.MIG_ID] = { id: GJM.MIG_ID, at: nowISO(), notNeeded: true, notes: ['Account nuovo: nessuna impostazione precedente da migrare.'] };
  state.piano = piano; state.migr = reg;
  var main = Object.assign({}, state.settings, { name: b.profile.name, sleepGoal: state.settings.sleepGoal || 8, vista: state.settings.vista || 'semplice' }); /* chi comincia vede l'essenziale */
  state.settings = main;
  Promise.all([saveDoc('settings/piano', piano), saveDoc('settings/migrazioni', reg), saveDoc('settings/main', main)]).catch(function () {});
  try { saveDay(t, function (d) { d.weight = b.profile.weight; d.source = d.source || 'app'; }); } catch (e) {}
  OB.el.remove(); OB = null; renderAll();
}
function obRender() { OB.el.querySelector('form').innerHTML = obStepHTML(); }
function obOpen() {
  if (document.getElementById('gj-welcome')) return;
  var el = document.createElement('div'); el.id = 'gj-welcome'; el.className = 'df-bg ob-bg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Primo accesso');
  el.innerHTML = '<form class="panel stack df-card ob-card" novalidate></form>';
  document.body.appendChild(el);
  OB = { el: el, s: 1, a: { wU: 'kg', hU: 'cm' }, msg: '' };
  obRender();
  el.addEventListener('click', function (e) {
    var p = e.target.closest('[data-obpath]'); if (p) { OB.a.path = p.dataset.obpath; OB.msg = ''; obRender(); return; }
    var b = e.target.closest('[data-ob]'); if (!b) return;
    obRead();
    if (b.dataset.ob === 'back') { OB.s = Math.max(1, OB.s - 1); OB.msg = ''; obRender(); return; }
    if (b.dataset.ob === 'next') { var m = obCheck(); OB.msg = m ? 'Controlla: ' + m + '.' : ''; if (!m) OB.s++; obRender(); return; }
    if (b.dataset.ob === 'go') obFinish();
  });
  el.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
}

/* ===================== regole: generate dal motore (costanti, registro delle assunzioni, risultati di oggi) =====================
   Ogni numero scritto qui viene da GJM.K, GJM.REG o dal risultato del motore: se cambia una costante, cambia anche il testo. */
function rulesData() {
  var s = S(), t = todayStr(), E = state.E, K = GJM.K, TRANS = GJM.TRANS, NW = weightNow(), ld = lastDataDate();
  var F = fmt, row = function (l, v) { return '<div class="frow"><span>' + l + '</span><b>' + v + '</b></div>'; };
  var tk = function (k) { return function (x) { return '<span class="tk t-' + k + '">' + x + '</span>'; }; };
  var P = tk('peso'), KC = tk('kcal'), PR = tk('prot'), CA = tk('carb'), GR = tk('fat'), PA = tk('passi'), AL = tk('allen'), SO = tk('sonno'), PF = tk('prof'), C = tk('c'), O = tk('o');
  var L = function (l, e, tot) { return { l: l, e: e, tot: tot }; };
  var ST = function (n, t0, sub, rows) { return { n: n, t: t0, sub: sub, rows: rows }; };
  var fx = function () {
    var rowH = function (r) { return '<div class="fx-row' + (r.tot ? ' fx-tot' : '') + '"><span class="fx-l">' + r.l + '</span><span class="fx-e">' + r.e + '</span></div>'; };
    return '<div class="fx">' + Array.prototype.slice.call(arguments).map(function (it) {
      if (typeof it === 'string') return '<p class="fx-p">' + it + '</p>';
      if (it.rows) return '<div class="fx-step">' + (it.t ? '<div class="fx-h">' + (it.n ? '<span class="fx-n">' + it.n + '</span>' : '') + '<div><b>' + it.t + '</b>' + (it.sub ? '<small>' + it.sub + '</small>' : '') + '</div></div>' : '') + it.rows.map(rowH).join('') + '</div>';
      return '<div class="fx-step fx-plain">' + rowH(it) + '</div>';
    }).join('').replace(/<\/div><div class="fx-step fx-plain">/g, '') + '</div>';
  };
  var R = [], add = function (o) { R.push(o); };
  var wl = Array.from(state.workouts.values()).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var d7 = lastNDays(7), g = function (d, k) { var v = state.days.get(d); return v && v[k] > 0 ? v[k] : null; };
  var rg = function (id) { var x = GJM.reg(id); return x ? '<small class="r-src">' + esc(x.nome) + ': ' + esc(({ scientifico: 'coefficiente pubblicato', convenzione: 'approssimazione d\'uso comune', ingegneria: 'scelta del prodotto', prodotto: 'vincolo del prodotto' })[x.tipo] || x.tipo) + (x.fonte ? ' · ' + esc(x.fonte) : '') + '</small>' : ''; };
  var B = E && E.base && E.base.ok ? E.base : null, cal = E && E.calibration, tw = E && E.weight && E.weight.trend, f = E && E.forecast, A = E && E.today && E.today.consumption ? E.today.consumption.A : null;
  var pct = function (x) { return F(x * 100, 0) + '%'; };

  /* ---------- da dove arrivano i dati ---------- */
  add({ id: 'fonti', g: 'fonti', t: 'I dati che uso', w: 'Tutto il sito',
    what: 'Il sito non inventa dati: usa il diario che scrivi tu, le sedute importate da Hevy e il tuo piano a versioni. Tutti i numeri energetici vengono da un solo motore di calcolo.',
    how: fx(L('Diario', P('peso') + ' con ora e condizione, ' + KC('calorie') + ' con lo stato della giornata, ' + PR('P') + ' ' + CA('C') + ' ' + GR('G') + ', ' + PA('passi quotidiani, palestra esclusa') + ', riposo confermato, altre attività, pasti'),
      L('Hevy', AL('sedute') + ' con titolo, orari, esercizi, serie; i periodi coperti dall\'import'),
      L('Piano', PF('versioni datate') + ': percorso, consumo, calorie, macro, abitudini; profilo, lavoro, eventi, integratori'),
      L('Previsioni salvate', 'una fotografia al giorno di ciò che il motore diceva, mai riscritta')),
    why: 'Gli allenamenti arrivano solo dal file di Hevy. Il motore usa per ogni data solo i dati fino a quella data, così un risultato passato non cambia guardando il futuro.',
    ex: function () { var dd = dayList(), nk = dd.filter(function (d) { return state.days.get(d).kcal > 0; }).length; return row('Giorni nel diario', dd.length + ' (' + nk + ' con calorie)') + row('Sedute da Hevy', wl.length) + row('Versioni del piano', planVersions().length) + row('Previsioni salvate', state.prev.size); } });
  add({ id: 'stati', g: 'fonti', t: 'Giornata completa, parziale, da confermare', w: 'Diario, calibrazione, bilancio',
    what: 'Ogni giornata con calorie ha uno stato: completa, parziale, digiuno confermato o da confermare. Solo le complete (e i digiuni confermati) entrano nel confronto fra calorie e peso.',
    how: fx(L('Completa', 'hai segnato tutto: entra nei calcoli'), L('Parziale', 'manca qualcosa: non entra nel bilancio; nella calibrazione viene stimata e conta meno'), L('Digiuno confermato', 'zero calorie dichiarate: entra come zero'), L('Da confermare', 'calorie scritte prima di questa versione, senza stato: contano come giornate incomplete finché non le confermi'), L('Giorno senza calorie', 'non è un digiuno: è un dato mancante')),
    why: 'Una giornata da 500 kcal scritte fino a pranzo non è una giornata da 500 kcal. Non deduco «completa» dalla data passata né da un numero maggiore di zero.',
    ex: function () { var c = { completo: 0, parziale: 0, zero_confermato: 0, da_confermare: 0 }; state.days.forEach(function (v, d) { if (d < t && (v.kcal > 0 || (v.st && v.st.kcal === 'zero_confermato'))) { var st = GJM.fieldState(v, 'kcal', false); if (c[st] != null) c[st]++; } }); return row('Complete', c.completo) + row('Parziali', c.parziale) + row('Digiuni confermati', c.zero_confermato) + row('Da confermare', c.da_confermare); } });
  add({ id: 'pasti', g: 'fonti', t: 'Pasti e totale del giorno', w: 'Diario, ricette, import',
    what: 'Con i pasti, il totale del giorno è sempre la somma delle voci. Se correggi il totale a mano, la differenza diventa la voce visibile «Correzione del totale».',
    how: fx(L('Esempio', 'pasto ' + KC('500') + ' → totale corretto a ' + KC('2.000') + ' (correzione ' + KC('+1.500') + ') → altro pasto ' + KC('200') + ' = ' + O('2.200')), L('Totale scritto prima dei pasti', 'diventa la prima voce, così non si perde'), L('Import ripetuti', 'una voce con la stessa chiave d\'origine sostituisce la precedente')),
    why: 'Una sola autorità per il totale: niente si perde e niente viene contato due volte. Le differenze fra calorie e 4/4/9 dei macro sono segnalate, non corrette.' });
  add({ id: 'alcol-fibre', g: 'fonti', t: 'Calorie, macro, alcol, fibre e polioli', w: 'Modulo del giorno, dettaglio del giorno',
    what: 'Il 4/4/9 è il piano teorico. Negli alimenti veri l\'alcol, le fibre e i polioli hanno coefficienti diversi e le etichette arrotondano: se li scrivi (facoltativo), il confronto fra calorie e nutrienti li conta. Non cambio mai le calorie né i macro che hai scritto.',
    how: fx(L('Energia attesa', PR('proteine') + ' × 4 + ' + CA('carboidrati digeribili') + ' × 4 + ' + GR('grassi') + ' × 9 + ' + 'alcol' + ' × ' + C(F(K.ALC, 0)) + ' + ' + 'fibre' + ' × ' + C(F(K.FIB, 0)) + ' + ' + 'polioli' + ' × ' + C(F(K.POLY, 1))), L('Etichette UE', 'i carboidrati comprendono i polioli, non le fibre'), L('Etichette USA', 'i carboidrati totali comprendono fibre e polioli: li tolgo prima di moltiplicare per 4'), L('Segnalazione', 'differenza oltre ' + C('150 kcal') + ' e ' + C('15%') + ': resta una segnalazione, non una correzione')) + rg('altri_nutrienti'),
    why: 'Una differenza da sola non dimostra una registrazione sbagliata. Gli obiettivi macro non contano mai come nutrienti già mangiati.',
    ex: function () { var n = 0, x = 0; state.days.forEach(function (v) { var me = GJM.meals.energy(v, profileDoc().labelConv); if (me && me.kcal) { n++; if (me.has) x++; } }); return row('Giorni con calorie e macro', n) + row('Con alcol, fibre o polioli scritti', x) + row('Etichette', profileDoc().labelConv === 'usa' ? 'USA' : 'UE'); } });
  add({ id: 'passi-contratto', g: 'fonti', t: 'Passi quotidiani, palestra esclusa', w: 'Diario, anelli, consumo',
    what: 'Il campo dei passi contiene solo i passi della vita quotidiana. Cammino e corsa fatti in palestra arrivano da Hevy e sono contati lì.',
    how: fx(L(O('Energia dei passi'), PA('passi') + ' × ' + C(F(K.STRIDE, 3)) + ' × ' + PF('altezza') + ' (lunghezza del passo) × ' + C('0,5') + ' kcal per kg per km × ' + P('peso')), L('Passi scritti prima', 'significato non noto: se quel giorno c\'è cammino in palestra mostro un intervallo invece di contarli due volte'), L('Passi totali della giornata', 'se li dichiari per un periodo, tolgo la parte stimata della palestra con un intervallo'), L('Passi da confermare', 'un giorno passato non segnato completo: uso il numero scritto; se è sotto la tua abitudine (o mediana) l\'intervallo arriva fino a quella'), L('Zero passi', 'solo se scrivi 0: è un dato, non un vuoto'), L('Nessun dato e nessuna abitudine', 'non è zero: valore tipico di ' + F(K.STEPS_UNK[1], 0) + ' passi con intervallo ' + F(K.STEPS_UNK[0], 0) + '–' + F(K.STEPS_UNK[2], 0))) + rg('passo') + rg('cammino') + rg('passi_da_confermare') + rg('passi_ignoti'),
    why: 'È una stima: andatura, terreno e pendenza non si conoscono dal solo conteggio. I passi non vengono trattati come corsa o salita.' });
  add({ id: 'pesata-errata', g: 'fonti', t: 'Pesate poco plausibili e condizione della pesata', w: 'Peso, tendenza, avvisi',
    what: 'Una pesata lontana più del ' + F(K.OUTLIER_FRAC * 100, 1) + '% (almeno ' + K.OUTLIER_KG + ' kg) dalla mediana delle pesate dei 7 giorni prima e dopo (fino alla data del calcolo) resta nel diario ma non entra nella tendenza finché non la confermi. Nei primi ' + K.START_DAYS + ' giorni del piano, se le pesate vicine sono meno di 3, il confronto è con il peso di partenza del profilo. Le pesate fatte la sera o dopo mangiato restano visibili ma non entrano nella tendenza.',
    how: fx(L('Controllo', '|' + P('pesata') + ' − mediana delle vicine| > ' + C(F(K.OUTLIER_FRAC * 100, 1) + '% della mediana, almeno ' + K.OUTLIER_KG + ' kg')), L('Confermata', 'entra di nuovo nei calcoli'), L('Condizione', 'mattino, mattino a digiuno o non indicata: comparabili; sera, dopo mangiato, altro: non comparabili')) + rg('outlier'),
    why: 'È un controllo, non una legge del corpo: serve a non far partire una revisione da un errore di battitura.',
    ex: function () {
      weightsSeries(); var fl = state.wOutliers || [], cf = state.wConfirmed || [];
      return row('Pesate incluse ed escluse', esc(wCountsText()))
        + row('Pesate da controllare ora', fl.length ? fl.map(function (x) { return fmtShort(x.d) + ' ' + F(x.w, 1) + ' kg (' + (x.start ? 'peso di partenza ' : 'vicine ') + F(x.med, 1) + ')'; }).join(', ') : 'nessuna')
        + (cf.length ? row('Confermate da te', cf.map(function (x) { return fmtShort(x.d) + ' ' + F(x.w, 1) + ' kg'; }).join(', ')) : '')
        + row('Non comparabili', String(((E && E.weight && E.weight.other) || []).length));
    } });
  add({ id: 'mancanti', g: 'fonti', t: 'Giorni senza un dato', w: 'Tutte le medie',
    what: 'Un dato mancante non vale zero: il giorno è escluso solo dalla media di quel dato.',
    how: fx(L(O('Media'), 'somma dei valori presenti ÷ giorni in cui il valore c\'è')),
    why: 'Contare zero passi o zero calorie per un giorno non registrato abbasserebbe la media in modo falso. Nel consumo stimato un dato di attività che manca non diventa zero: diventa un intervallo (passi tipici, allenamenti da 0 a 3 sedute a settimana), finché non lo scrivi o non indichi un\'abitudine. Nessuna seduta in Hevy non vuol dire riposo, a meno che tu non lo confermi o dichiari il periodo coperto da Hevy.' + rg('passi_ignoti') + rg('allenamenti_ignoti') });
  add({ id: 'colori', g: 'fonti', t: 'Colori del sito', w: 'Tutto il sito',
    what: 'Ogni tipo di dato ha sempre lo stesso colore, nelle formule, negli anelli e nei grafici.',
    how: fx(L(P('peso') + ' ' + KC('calorie') + ' ' + PR('proteine') + ' ' + CA('carboidrati') + ' ' + GR('grassi'), 'dati del diario'), L(PA('passi') + ' ' + AL('allenamenti'), 'attività'), L(PF('profilo'), 'dati del tuo piano e profilo'), L(C('numero fisso') + ' · ' + O('risultato'), 'costanti e risultati del calcolo'), L('Colore dei giorni', '<span class="st-good">verde</span> vicino all\'obiettivo (±' + TOL_VIEW + ' kcal, scelta di visualizzazione) · <span class="st-warn">giallo</span> sopra · <span class="st-under">azzurro</span> sotto')),
    why: 'Il giallo indica solo «sopra l\'obiettivo»: non è un giudizio e non dice che hai preso peso.' });
  add({ id: 'registro', g: 'fonti', t: 'Formule, coefficienti e fonti', w: 'Tutto il motore',
    what: 'L\'elenco completo di formule, coefficienti e assunzioni usati dal motore, con il tipo (pubblicato, convenzione, scelta del prodotto, vincolo del prodotto) e la fonte.',
    how: '<div class="fx">' + GJM.REG.map(function (x) { return '<div class="fx-step"><div class="fx-h"><div><b>' + esc(x.nome) + '</b><small>' + esc(({ scientifico: 'coefficiente pubblicato', convenzione: 'approssimazione d\'uso comune', ingegneria: 'scelta del prodotto', prodotto: 'vincolo del prodotto' })[x.tipo] || x.tipo) + '</small></div></div>' + (x.formula ? '<div class="fx-row"><span class="fx-l">Formula</span><span class="fx-e">' + esc(x.formula) + '</span></div>' : '') + (x.valore != null ? '<div class="fx-row"><span class="fx-l">Valore</span><span class="fx-e">' + esc(Array.isArray(x.valore) ? x.valore.join('–') : String(x.valore).replace('.', ',')) + (x.unita ? ' ' + esc(x.unita) : '') + '</span></div>' : '') + (x.misura ? '<div class="fx-row"><span class="fx-l">Che cosa misura</span><span class="fx-e">' + esc(x.misura) + '</span></div>' : '') + (x.ipotesi ? '<div class="fx-row"><span class="fx-l">Ipotesi</span><span class="fx-e">' + esc(x.ipotesi) + '</span></div>' : '') + (x.popolazione ? '<div class="fx-row"><span class="fx-l">Popolazione</span><span class="fx-e">' + esc(x.popolazione) + '</span></div>' : '') + (x.fonte ? '<div class="fx-row"><span class="fx-l">Fonte</span><span class="fx-e">' + esc(x.fonte) + '</span></div>' : '') + '</div>'; }).join('') + '</div>',
    why: 'Una scelta del prodotto non è una legge fisiologica: è scritta come tale e provata nei test.' });

  /* ---------- peso ---------- */
  add({ id: 'tendenza', g: 'peso', t: 'Andamento del peso', w: 'Oggi, Progressi › Peso',
    what: 'Il tuo peso «di fondo», lo stesso numero in tutta l\'app. Con la stima adattiva del consumo è il peso stimato dal calcolo del mantenimento fin dalle prime pesate: unisce pesate, calorie e attività e separa il tessuto dall\'acqua, quindi una pesata alta dopo una giornata abbondante non lo trascina; all\'inizio del percorso e a ogni cambio di fase tiene conto del glicogeno atteso. Con un consumo manuale fisso è una retta robusta (Theil–Sen) sulle pesate degli ultimi ' + K.TREND_DAYS + ' giorni; con meno di ' + K.TREND_MIN + ' pesate, la mediana degli ultimi 7 giorni.',
    how: fx(L(O('Pendenza'), 'mediana delle pendenze fra tutte le coppie di ' + P('pesate')), L(O('Livello di oggi'), 'mediana di (' + P('pesata') + ' − pendenza × giorni) + pendenza × giorni fino a oggi'), L('Senza pesate da 7 giorni', 'la tendenza non viene prolungata: resta all\'ultima pesata, con fiducia bassa')) + rg('tendenza'),
    why: 'Un solo riferimento evita numeri diversi in schermate diverse. Nessuna quantità d\'acqua, glicogeno o creatina viene sottratta a mano: il calcolo la riconosce dalle pesate dei giorni seguenti.',
    pl: { s: 'Il peso «di fondo» indicato dalle pesate recenti, senza farsi trascinare da una sola pesata.', n: function () { return NW ? { l: 'Tendenza di oggi', v: F(NW.w, 1) + ' kg', sub: NW.n + ' pesate, ' + (NW.ref === 'filtro' ? 'stima del mantenimento' : NW.method === 'retta' ? 'retta robusta' : NW.method === 'mediana7' ? 'mediana di 7 giorni' : 'ultima pesata') } : null; } },
    ex: function () { if (!tw || tw.none) return row('Tendenza', 'nessuna pesata'); return row('Metodo', tw.ref === 'filtro' ? 'stima del mantenimento (retta delle pesate: ' + F(tw.line.v, 1) + ' kg)' : tw.method) + row('Pesate usate', tw.n + ' dal ' + fmtShort(tw.from) + ' al ' + fmtShort(tw.to)) + (tw.slope != null ? row('Pendenza', sgn(tw.slope * 7, 1) + ' kg a settimana') : '') + row('Livello di oggi', F(tw.v, 1) + ' kg') + (tw.estrapolato ? row('Prolungata', tw.age + ' giorni dopo l\'ultima pesata') : ''); } });
  add({ id: 'peso-adesso', g: 'peso', t: 'Ultima pesata e tendenza', w: 'Oggi, Profilo',
    what: 'L\'ultima pesata è un dato osservato; la tendenza è una stima. Le mostro separate, con la data della pesata.',
    how: fx(L(P('Ultima pesata'), 'il valore del diario, com\'è'), L(O('Tendenza'), 'vedi «Andamento del peso»')),
    why: 'Una singola pesata oscilla di 0,5–1 kg per acqua e contenuto intestinale: non la uso da sola per decidere.',
    ex: function () { return (NW ? row('Ultima pesata', F(NW.last.w, 1) + ' kg ' + ilD(NW.last.d)) + row('Tendenza', F(NW.w, 1) + ' kg') : row('Pesate', 'nessuna')) + row('Pesate incluse ed escluse', esc(wCountsText())); } });
  add({ id: 'media7', g: 'peso', t: 'Media di 7 giorni', w: 'Progressi › Peso (linea del grafico)',
    what: 'La media semplice delle pesate accettate nei 7 giorni fino a ogni data. È la linea continua del grafico, il metodo «senza correzioni» con cui confronto la tendenza.',
    how: fx(L(O('Media'), 'somma delle ' + P('pesate') + ' degli ultimi 7 giorni ÷ quante sono')),
    why: 'È semplice e trasparente, ma in ritardo rispetto alla tendenza quando il peso si muove.' });
  add({ id: 'ritmo', g: 'peso', t: 'Ritmo del peso e ritmo del piano', w: 'Oggi, Progressi',
    what: 'Il ritmo osservato è la pendenza della tendenza; il ritmo del piano è quello scelto nella versione attiva.',
    how: fx(L(O('Ritmo osservato'), 'pendenza della tendenza × 7 (kg a settimana)'), L(PF('Ritmo del piano'), 'graduale, standard o più rapido in % del peso a settimana, oppure calcolato da una data')),
    why: 'Due settimane di bilancia possono muoversi molto per acqua: il confronto è un\'indicazione, non una misura del grasso.',
    ex: function () { var tr = trendRate(), tg = targetRate(); return row('Osservato', tr ? sgn(tr.perWeek, 1) + ' kg a settimana' : '—') + row('Piano', tg != null ? sgn(tg, 1) + ' kg a settimana' : '—'); } });
  add({ id: 'grafico-peso', g: 'peso', t: 'Grafico del peso', w: 'Progressi › Peso',
    what: 'Punti = pesate accettate; linea continua = media di 7 giorni; tratto della tendenza sugli ultimi ' + K.TREND_DAYS + ' giorni; linea del piano solo se c\'è una data obiettivo; proiezione verso l\'obiettivo e tratto delle date di arrivo possibili; linee verticali = eventi del percorso.',
    how: fx(L('Punti', P('pesate') + ' del diario'), L('Tratteggio verso il futuro', 'scenario con le calorie del piano, non una misura'), L('Eventi', 'creatina, cambi di fase, lavoro: segnalano che il peso è meno leggibile, senza correggerlo')),
    why: 'La distanza fra un punto e la linea non misura acqua o grasso.' });
  add({ id: 'acqua', g: 'peso', t: 'Acqua, glicogeno e creatina', w: 'Oggi, Peso, Calorie',
    what: 'Non sottraggo una quantità d\'acqua o glicogeno calcolata in automatico. Dopo questi eventi la bilancia si può spostare per acqua e glicogeno: per qualche giorno le sue variazioni vengono attribuite soprattutto all\'acqua, non al grasso, e il calcolo del mantenimento non si ferma. Inizio del percorso e cambio di fase: ' + TRANS.fase.days + ' giorni (il glicogeno si riempie o si svuota in circa due settimane). Creatina con carico: ' + TRANS.creatina_carico.days + ' giorni; senza carico (inizio o ripresa) e alla sospensione: ' + TRANS.creatina_avvio.days + ' giorni, perché l\'acqua si accumula o si perde più lentamente. Malattia: la sua durata più ' + TRANS.malattia.days + ' giorni.',
    how: fx(L('Durata', 'diversa per ogni evento (vedi sopra)'), L('Ampiezza', 'fino a circa ' + F(TRANS.fase.kg, 1) + ' kg per un cambio di fase, ' + F(TRANS.creatina_avvio.kg, 1) + ' kg per la creatina, distribuiti sui giorni della transizione'), L('Effetto', 'nessuna massa sottratta; nel mantenimento lo sbalzo non viene scambiato per grasso')) + rg('transizione') + rg('integratori'),
    why: '«3 g al giorno» non dice quanta acqua trattiene una persona: ogni numero sarebbe inventato.' });

  /* ---------- energia ---------- */
  add({ id: 'consumo', g: 'energia', t: 'Consumo stimato di un giorno', w: 'Oggi, Progressi › Calorie, Giorno',
    what: 'Il consumo di un giorno è la somma di componenti separate, ciascuna con la sua origine, moltiplicata per il fattore personale e più la digestione. Per i giorni passati uso ciò che è registrato (consumo ricostruito); per oggi e i giorni futuri le abitudini e il calendario (consumo previsto).',
    how: fx(ST('1', 'Attività senza digestione', '', [L('Riposo', 'Mifflin–St Jeor da ' + PF('sesso, età, altezza') + ' e ' + P('peso') + ' (o il valore misurato, se lo inserisci)'), L('Attività di base', C(pct(K.BASE)) + ' del riposo'), L('Passi', PA('passi quotidiani, palestra esclusa') + ' convertiti in energia'), L('Palestra', AL('sedute di Hevy') + ': pesi a ' + C(F(K.STRENGTH_MET, 1) + ' MET') + ' sulla durata non cardio, cardio per tipo, durata, distanza'), L('Lavoro', 'solo postura o sforzo oltre lo stare seduti, nei giorni e nelle ore dichiarate'), L('Altre attività', 'bici, sport, carichi: registrate nel giorno o abituali')]),
      ST('2', 'Consumo', '', [L(O('Consumo'), 'fattore personale × attività + ' + C(pct(K.TEF)) + ' delle calorie del giorno', true)])) + rg('rmr') + rg('met') + rg('tef'),
    why: 'Separare le componenti rende visibile la provenienza di ogni numero. Il fattore personale corregge l\'insieme: con questi dati non si può dire quale componente sbaglia.',
    pl: { s: 'Quanto stimo che tu consumi in un giorno, sommando riposo, attività di base, passi, palestra, lavoro e altre attività.', n: function () { var c = E && E.today && E.today.consumption; return c ? { l: 'Consumo stimato di oggi', v: F(c.v, 0) + ' kcal', sub: c.lo != null ? 'intervallo ' + F(c.lo, 0) + '–' + F(c.hi, 0) : '' } : null; } },
    ex: function () { if (!A || !A.ok) return row('Componenti', A && A.why || '—'); var p = A.parts; return row('Riposo', F(p.rmr, 0)) + row('Base', F(p.base, 0)) + row('Passi', F(p.steps, 0) + ' (' + esc(A.orig.steps) + ')') + row('Palestra', F(p.gym, 0) + ' (' + esc(A.gym.orig || '') + ')') + row('Lavoro', F(p.job, 0)) + row('Altre', F(p.other, 0)) + row('Fattore personale', F(E.today.consumption.k, 3)); } });
  add({ id: 'fabbisogno', g: 'energia', t: 'Quanto consumi in media', w: 'Oggi, Progressi › Calorie, Profilo',
    what: 'Il consumo usato dal piano per calcolare deficit o surplus: la media della settimana tipo, moltiplicata per il fattore personale. La settimana tipo usa quello che registri quando c\'è (mediana dei passi delle ultime 4 settimane, sedute di Hevy se coprono almeno 21 degli ultimi 28 giorni), altrimenti le abitudini dichiarate. Da dove viene lo decidi nel Profilo: manuale fisso, manuale da calibrare, oppure stima dal profilo poi adattiva.',
    how: fx(L('Manuale fisso', 'il valore che inserisci; una stima adattiva compare solo come confronto, se la chiedi'), L('Manuale da calibrare', 'il tuo valore è il punto di partenza, poi si calibra sul diario'), L('Dal profilo', 'stima iniziale, poi calibrata sul diario'), L(O('Riferimento'), 'fattore × attività media della settimana tipo ÷ (1 − ' + C(pct(K.TEF)) + ')')),
    why: 'Un consumo manuale fisso non viene aggirato da una stima nascosta: per usare la stima devi cambiare modalità. Se cammini o ti alleni molto più (o meno) di quanto avevi dichiarato, la previsione di attività lo segue subito, perché è un dato osservato; il fattore personale invece viene rivalutato con il bilancio integrato; dati rumorosi ricevono meno peso. Dopo un cambiamento strutturale (nuovo lavoro, turni, infortunio, ripresa, dieta diversa) il fattore calcolato prima resta, ma conta meno: la sua incertezza torna quella dell\'inizio finché non ci sono dati nuovi. Un\'eccezione breve (ferie, viaggio, malattia) non lo cambia.',
    ex: function () { return B ? row(esc(B.label), F(B.R, 0) + ' kcal') + row('Fattore personale', F(B.k, 3)) + (B.kSD ? row('Incertezza', '±' + F(B.kSD * 100, 1) + '%') : '') + (B.transfer ? row('Conta meno', esc(B.transfer.why)) : '') + (E.initial ? row('Stima iniziale dal profilo', F(E.initial.R, 0) + ' (' + F(E.initial.lo, 0) + '–' + F(E.initial.hi, 0) + ')') : '') : row('Consumo', (E && E.cfg && E.cfg.why) || 'non disponibile'); } });
  add({ id: 'calibrazione', g: 'energia', t: 'Calibrazione sul diario', w: 'Progressi › Calorie',
    what: 'Ogni giorno confronto le calorie registrate con l\'andamento delle pesate e correggo il fattore personale che moltiplica la stima delle attività. Uso tutto lo storico dall\'inizio della stima adattiva, con più peso ai dati recenti. Separo il tessuto (grasso e muscolo) dall\'acqua: le oscillazioni della bilancia non spostano il mantenimento quanto un cambiamento che dura.',
    how: fx(ST('1', 'Requisiti', '', [L('Pesate', 'almeno ' + C(K.MIN_W) + ' accettate su almeno ' + C(K.MIN_SPAN) + ' giorni; prima vale la stima di partenza'), L('Diario', 'calorie complete per almeno l’' + C(pct(K.COMPLETE_MIN)) + ' dei giorni recenti; sotto questa soglia resta il fattore personale precedente')]),
      ST('2', 'Calcolo', '', [L(O('Ogni giorno'), 'tessuto(oggi) = tessuto(ieri) + [calorie di ieri senza digestione − fattore × attività di ieri] ÷ ' + C(F(K.RHO, 0)) + ' (' + C(F(K.RHO_GAIN, 0)) + ' in surplus)'), L(O('Pesata'), 'tessuto + acqua; l\'acqua oscilla attorno a zero e somiglia a quella del giorno prima'), L(O('Fattore'), 'aggiornato a ogni pesata in base alla differenza fra peso previsto e peso osservato; può cambiare lentamente nel tempo'), L('Pesate lontane', 'dopo giornate molto sopra il solito, o se molto distanti dalla previsione, contano meno; non vengono scartate')])) + rg('finestra') + rg('rappr') + rg('identif') + rg('revisione'),
    why: 'Calorie scritte e peso non separano introito reale e consumo reale: se il diario omette sempre 300 kcal, il consumo calibrato risulta più basso di circa 300 kcal. È «calibrato sul diario», non misurato.',
    ex: function () { if (!cal) return row('Calibrazione', 'non applicabile (consumo fisso)'); return row('Stato', lb('qualita', cal.status)) + (cal.window ? row('Periodo', fmtShort(cal.window.from) + '–' + fmtShort(cal.window.to)) : '') + (cal.completeness ? row('Giornate complete', pct(cal.completeness.frac || 0)) : '') + (B ? row('Mantenimento', F(B.R, 0) + ' kcal') : '') + (cal.reasons && cal.reasons.length ? row('Perché', esc(cal.reasons.join('; '))) : ''); } });
  add({ id: 'obiettivo-kcal', g: 'energia', t: 'Calorie del piano', w: 'Oggi, Profilo',
    what: 'Le calorie da mangiare vengono dalla versione attiva del piano: manuali (restano le tue), dal consumo manuale fisso, oppure dalla stima adattiva. Nei piani automatici: consumo di riferimento ± il ritmo scelto, entro i limiti del prodotto.',
    how: fx(L(O('Calorie automatiche'), KC('consumo di riferimento') + ' ± ' + PF('ritmo') + ' × ' + P('peso') + ' × ' + C(F(K.RHO, 0)) + ' ÷ 7 ÷ (1 − ' + C(pct(K.TEF)) + ')'), L('Con una data', 'calorie costanti che portano all\'obiettivo alla data, con la stessa simulazione delle previsioni'), L('In kcal', 'scrivi tu il deficit o il surplus al giorno: ' + KC('consumo di riferimento') + ' − deficit ÷ (1 − digestione) = calorie del piano (in cut); un piano già scritto in calorie non riceve un secondo deficit'), L('Nessun limite di ritmo', 'il conto usa la data, il ritmo o il deficit che scegli; da sola l\'app non scende sotto ' + C(F(K.AUTO_MIN, 0) + ' kcal')), L('Obiettivo entro ±' + K.BAND + ' kg', 'mantenimento: nessun deficit o surplus automatico')) + rg('sotto_riposo') + rg('fascia'),
    why: 'I limiti sono vincoli del prodotto, non soglie di sicurezza personali. Una revisione cambia le calorie solo come nuova versione, con data e motivo; le revisioni automatiche solo se le hai scelte.',
    ex: function () { var z = E && E.plan && E.plan.active, r = E && E.plan && E.plan.fresh; return z ? row('Calorie attive', F(z.kcal, 0) + ' kcal (' + esc(E.today.target.origin || '') + ')') + (r && r.T != null && r.T !== z.kcal ? row('Con i dati di oggi', F(r.T, 0) + ' kcal') : '') + (r && r.pace ? row('Ritmo', F(r.pace.pct, 1) + '% (' + F(r.pace.kgWeek, 1) + ' kg a settimana)') : '') : row('Piano', 'nessun piano attivo'); } });
  add({ id: 'macro', g: 'energia', t: 'Macro entro le calorie', w: 'Oggi, Profilo',
    what: 'I macro sono manuali, automatici o ibridi (alcuni fissati). Gli automatici si ripartiscono entro le calorie con gli intervalli della politica scelta e la tua preferenza; un valore fissato non viene mai cambiato da un aggiornamento.',
    how: fx(L('Chi si allena', PR('proteine') + ' ' + C('1,4–2,0 g/kg') + ' del peso di riferimento, ' + GR('grassi') + ' ' + C('20–35%') + ', ' + CA('carboidrati') + ' il resto'), L('Adulti, intervalli generali', PR('proteine') + ' ' + C('10–35%') + ', ' + GR('grassi') + ' ' + C('20–35%') + ', ' + CA('carboidrati') + ' ' + C('45–65%')), L(O('Ripartizione'), 'la più vicina ai valori preferiti con 4 ' + PR('P') + ' + 4 ' + CA('C') + ' + 9 ' + GR('G') + ' = calorie'), L('g fissi e g/kg', '150 g restano 150 g; 2 g/kg diventano grammi col peso di riferimento (tendenza, obiettivo o inserito)'), L('Conflitto', 'se i valori fissati non entrano nelle calorie, lo mostro e conservo i valori')) + rg('macro_pol_allenamento') + rg('macro_pol_generale') + rg('macro_energia'),
    why: 'Il peso di riferimento è visibile e non è mai l\'ultima pesata da sola.',
    ex: function () { var m = E && E.today && E.today.macros; return m ? row('Macro', F(m.p, 0) + ' P · ' + F(m.c, 0) + ' C · ' + F(m.f, 0) + ' G') + row('Modalità', esc(lb('macros', m.mode))) + (m.weightRef ? row('Peso di riferimento', F(m.weightRef.v, 1) + ' kg (' + esc(lb('wref', m.weightRef.mode)).toLowerCase() + ')') : '') : ''; } });
  add({ id: 'settimana', g: 'energia', t: 'Settimana corrente e budget', w: 'Oggi',
    what: 'La settimana da lunedì a domenica: obiettivo della settimana, calorie registrate, residuo e consumo dei sette giorni. I giorni passati usano il consumo ricostruito, oggi e i futuri quello previsto.',
    how: fx(L(O('Budget'), '7 × calorie del piano, ripartite fra i giorni (uguali, o più nei giorni di allenamento); i giorni con calorie fissate restano e gli altri si dividono il resto'), L('Limiti per giorno', 'ogni giorno non fissato resta entro ±' + C(pct(K.DAY_SHIFT)) + ' dal suo obiettivo normale; se il resto non ci sta, la settimana è «in conflitto»: i giorni fissati restano, gli altri tengono il loro obiettivo e vedi di quanto la settimana supera il budget'), L(O('Residuo'), 'budget − calorie registrate'), L('Giorni sopra l\'obiettivo', 'mostro l\'effetto aritmetico sul residuo; non tolgo calorie al giorno dopo e non accumulo debiti')) + rg('giorni_margine'),
    why: 'Un giorno abbondante entra nei conti com\'è, senza punizioni automatiche.',
    ex: function () { var w = E && E.week; return w ? row('Settimana', fmtShort(w.from) + '–' + fmtShort(w.to)) + row('Da mangiare in tutto', w.target != null ? KC(F(w.target, 0)) : '—') + row('Mangiate finora', KC(F(w.logged, 0))) + row('Ti restano', w.residual != null ? KC(F(w.residual, 0)) : '—') + (w.budget && w.budget.status === 'conflitto' ? row('Giorni fissati', 'in conflitto: ' + esc(w.budget.msg)) : '') : ''; } });
  add({ id: 'sgarri', g: 'energia', t: 'Giorni sopra l\'obiettivo', w: 'Calendario, grafico delle calorie',
    what: 'Tre confronti diversi, mai mescolati: sopra l\'obiettivo del piano, sopra il consumo stimato, diario parziale o incerto. Il primo non dimostra un surplus reale.',
    how: fx(L('Sopra l\'obiettivo', KC('calorie') + ' > obiettivo del giorno + ' + C(TOL_VIEW)), L('Sopra il consumo', 'bilancio stimato positivo, solo per giornate complete'), L('Parziale', 'nessun bilancio')),
    why: 'Tutte le giornate complete, anche le più abbondanti, entrano nei calcoli: niente viene tolto per rendere la curva più regolare.' });
  add({ id: 'bilancio', g: 'energia', t: 'Bilancio di un giorno', w: 'Progressi, Riepilogo, Resoconto',
    what: 'Calorie registrate meno consumo stimato di quel giorno, solo per le giornate complete.',
    how: fx(L(O('Bilancio'), KC('calorie') + ' − ' + KC('consumo stimato del giorno')), L('Segno', 'negativo = deficit stimato, positivo = surplus stimato')),
    why: 'È una stima: il consumo non è misurato.' });
  add({ id: 'deficit-sett', g: 'energia', t: 'Deficit o surplus atteso dal piano', w: 'Oggi',
    what: 'Il deficit o surplus atteso di oggi è il consumo previsto di oggi meno le calorie del piano. La digestione usa le stesse calorie della simulazione.',
    how: fx(L(O('Atteso'), KC('consumo stimato del giorno') + ' − ' + KC('calorie del piano'))),
    why: 'Se il risultato è matematicamente un surplus, non lo chiamo deficit.',
    ex: function () { var b = E && E.today && E.today.balance; return b ? row(b.expected > 0 ? 'Deficit atteso' : b.expected < 0 ? 'Surplus atteso' : 'Equilibrio', F(Math.abs(b.expected), 0) + ' kcal (su ' + F(b.R, 0) + ')') : ''; } });
  add({ id: 'deficit-tot', g: 'energia', t: 'Il deficit dall\'inizio', w: 'Progressi › Calorie',
    what: 'La somma dei bilanci stimati delle giornate complete dall\'inizio del piano. L\'equivalente in kg (a ' + F(K.RHO, 0) + ' kcal/kg) è teorico.',
    how: fx(L(O('Totale'), 'somma di (' + KC('calorie') + ' − ' + KC('consumo stimato del giorno') + ')'), L('Esclusi', 'giornate parziali, da confermare, senza calorie')),
    why: 'Non misura il grasso perso o preso.' });
  add({ id: 'margine', g: 'energia', t: 'Incertezza e fiducia', w: 'Oggi, Calorie, Previsioni',
    what: 'La fiducia riguarda la stima del fabbisogno, non un giudizio su tutto il diario. I livelli sono Bassa, Media e Più alta: dipendono dai riscontri utilizzabili e dall’incertezza calcolata, non dal solo tempo trascorso. Nessun livello garantisce una precisione individuale.',
    how: fx(L('Intervallo del consumo di oggi', 'due volte l’incertezza combinata di calibrazione e attività; indicativo, senza copertura probabilistica garantita'), L('Intervallo delle date', 'scenari con consumo più alto e più basso'), L('Non è', 'una probabilità')),
    why: 'Un intervallo onesto è più utile di un numero preciso ma sbagliato.' });
  add({ id: 'kcalkg', g: 'energia', t: 'Calorie per kg', w: 'Previsioni, Bilancio',
    what: 'Uso ' + F(K.RHO, 0) + ' kcal per kg come approssimazione locale, su poche settimane. Nelle previsioni mostro anche le date con ' + F(K.RHO_LO, 0) + ' e ' + F(K.RHO_HI, 0) + ' kcal/kg.',
    how: rg('rho'),
    why: 'La densità energetica reale cambia con acqua, glicogeno e composizione.' });

  /* ---------- previsioni ---------- */
  add({ id: 'arrivo', g: 'previsione', t: 'Quando potresti arrivare all\'obiettivo', w: 'Progressi › Previsioni, Oggi',
    what: 'Una simulazione dalla traiettoria aggiornata con calorie, attività e pesate: con le calorie del piano, con la media delle giornate complete delle ultime 2 settimane e, se c\'è una data, le calorie costanti necessarie. Con calorie fisse, oltre ' + K.HORIZON + ' giorni la data è indicativa.',
    how: fx(L(O('Ogni giorno'), 'peso − (consumo − calorie) ÷ ' + C(F(K.RHO, 0))), L('Consumo', 'consumo di riferimento senza digestione + variazione per kg di peso + ' + C(pct(K.TEF)) + ' delle calorie dello scenario, meno l\'adattamento atteso'), L('Stato iniziale', 'riferimento energetico corretto da un filtro delle pesate; componente temporanea distinta dal livello di fondo'), L('Ordine', 'pesata mattutina, poi calorie del giorno, poi stato del mattino successivo'), L('Data', 'primo giorno in cui la simulazione tocca l\'obiettivo'), L('Revisioni', 'ogni settimana le calorie si correggono con le pesate per tenere la data, come farà davvero il piano'), L('Margine', 'il percorso è rifatto 240 volte con consumo, peso di partenza, energia per kg (5.000–9.400 kcal/kg) e oscillazioni della bilancia un po\' diversi: contiene 8 arrivi su 10'), L('Non quantificati', 'giorni diversi dal piano, malattie, cambi di routine')) + rg('data_tenuta') + rg('apprendimento') + rg('bilancia') + rg('livello') + rg('orizzonte'),
    why: 'Sono scenari condizionati: le calorie aggiornano la traiettoria, le pesate la correggono e la calibrazione esistente aggiorna il consumo. Ogni giornata entra una volta sola. Non aggiungere i giorni equivalenti alla data già aggiornata.',
    ex: function () { if (!f || f.none) return row('Previsione', f && f.none || '—'); return (f.plan ? row('Con le calorie del piano', arrText(f.plan, false)) : '') + (f.logged ? row('Con le calorie registrate', arrText(f.logged, false)) : row('Con le calorie registrate', esc(f.loggedWhy || '—'))) + (f.required ? row('Calorie per la data', f.required.conflict ? 'data troppo vicina: ' + esc(f.required.why) : F(f.required.kcal, 0)) : ''); } });
  add({ id: 'prospetto', g: 'previsione', t: 'Prospetto a 12 settimane', w: 'Progressi › Previsioni',
    what: 'La stessa simulazione, letta a 2, 4, 8 e 12 settimane, con le calorie del piano e con quelle registrate. Si ferma all\'obiettivo.',
    how: fx(L(O('Peso alla settimana n'), 'simulazione giorno per giorno fino a 7 × n giorni')),
    why: 'La fascia viene dagli stessi percorsi simulati della data di arrivo e ne contiene 8 su 10, se le giornate somigliano allo scenario.' });
  add({ id: 'per-scadenza', g: 'previsione', t: 'Calorie per arrivare a una data', w: 'Progressi › Previsioni, Profilo',
    what: 'Le calorie costanti che, con la stessa simulazione, portano all\'obiettivo esattamente alla data. Mostro il numero che serve davvero, senza limiti di ritmo. Se servirebbero meno di 800 kcal la data è troppo vicina e propongo alternative.',
    how: fx(L(O('Calorie'), 'ricerca per bisezione sulla simulazione')),
    why: 'È un calcolo, non un consiglio: dice che cosa serve per quella data con il tuo consumo di oggi.' });
  add({ id: 'domani', g: 'previsione', t: 'Oggi e domani sulla bilancia', w: 'Oggi',
    what: 'Quanto segnerà la bilancia, e il giorno è sempre scritto. La mattina vedi il numero di oggi, fatto con quello che hai mangiato ieri; appena scrivi il peso diventa quello di domani. Tengo separati il grasso (calorie mangiate meno calorie consumate) e l\'acqua con il cibo di passaggio, e dico da che giorno la bilancia torna entro 2 etti dal tuo peso vero, se poi mangi come al solito. Se la giornata non è finita, conto quello che manca per arrivare al tuo obiettivo. Quando mangi molto più del solito ti chiedo che cosa: 4000 kcal di dolci pesano un chilo scarso, di verdura cinque.',
    how: fx(L(O('Domani'), 'peso vero + grasso di oggi + acqua e cibo'), L('Peso vero', 'lo stesso di «Il tuo peso»: senza gli sbalzi di acqua e cibo'), L('Grasso', '(calorie − consumo) ÷ energia per kg'), L('Carboidrati', 'riempiono o svuotano le scorte di zuccheri: ogni grammo trattiene ' + C('2,7 g') + ' d\'acqua; cambiano anche il sale che i reni trattengono'), L('Sale', 'non è nel diario: lo stimo dalle calorie, dai nomi dei pasti o da quello che mi dici di aver mangiato'), L('Cibo in pancia', C('9,5 g') + ' per ogni grammo di fibre in più e ' + C('70 g') + ' per ogni kg di cibo in più; un po\' di più se finisci di mangiare tardi; ogni giorno ne resta meno di metà'), L('Proteine', 'di quelle in più un quinto resta qualche giorno, con la sua acqua'), L('Grassi', 'non trattengono acqua: contano nelle calorie'), L('Solito', 'media delle ultime 4 settimane, i giorni recenti contano di più; riparte quando cambi piano'), L('Come imparo', 'ogni pesata mi dice di quanto ho sbagliato. L\'errore lo divido fra le cose in gioco quella mattina: carboidrati, sale, cibo in pancia, cena tardi, grandi mangiate, palestra e i tipi di cibo che mi hai detto. Parto dalle medie misurate su persone vere e le correggo un po\' alla volta con le tue pesate'), L('Quanto dura', 'i saltelli di tutti i giorni spariscono subito; l\'acqua e il cibo di una giornata diversa vanno via una parte al giorno, di solito in 3–4 giorni. Quanti ne servono a te lo imparo dalle tue pesate'), L('Una pesata strana', 'se è molto lontana da quella attesa insegna poco: può essere un numero scritto male'), L('Nei giorni dopo', 'scorte e liquidi tornano al solito quasi del tutto in 2–4 giorni'), L('Fascia', 'contiene la pesata 8 volte su 10')) + rg('acqua_cibo') + rg('cibo_pancia') + rg('risposta_cibo'),
    why: 'È una previsione della bilancia: non entra nel consumo, nel piano né nella data di arrivo, che usano il peso vero. Non posso sapere quanto hai bevuto, il sale preciso o l\'ora della cena: per questo c\'è una fascia.',
    ex: function () { var t = E && E.weight && E.weight.tomorrow; if (!t || t.none) return ''; return row('Peso vero di oggi', F(t.veroOggi, 1) + ' kg') + row('Grasso di oggi', pesoSegno(t.grasso)) + row('Acqua e cibo sopra o sotto il peso vero', pesoSegno(t.acqua)) + row('Domani mattina', F(t.c, 1) + ' kg') + (t.prova.errore != null ? row('Quanto sbaglio in media, ultime 4 settimane', pesoPiccolo(t.prova.errore)) : ''); } });

  /* ---------- riquadri e medie ---------- */
  add({ id: 'tile-kcal', g: 'medie', t: 'Calorie medie, 7 giorni', w: 'Progressi › Settimane',
    what: 'La media delle calorie dei giorni registrati negli ultimi 7 giorni di calendario; il bilancio solo sulle giornate complete.',
    how: fx(L(O('Media'), 'somma delle ' + KC('calorie') + ' ÷ giorni con calorie'), L(O('Bilancio'), 'media dei bilanci stimati delle giornate complete')),
    why: 'I giorni più abbondanti restano inclusi; quelli senza dato non valgono zero.' });
  add({ id: 'tile-passi', g: 'medie', t: 'Passi medi, 7 giorni', w: 'Progressi › Settimane',
    what: 'La media dei passi quotidiani (palestra esclusa) dei giorni registrati negli ultimi 7 giorni.',
    how: fx(L(O('Media'), 'somma dei ' + PA('passi') + ' ÷ giorni con passi'), L('Obiettivo', 'il minimo della versione attiva del piano')),
    why: 'Il cardio in palestra è contato nelle sedute di Hevy.' });
  add({ id: 'anelli', g: 'medie', t: 'Anelli e barre del giorno', w: 'Oggi, Progressi',
    what: 'Gli anelli confrontano il giorno con gli obiettivi della versione del piano attiva quel giorno (non quella di oggi).',
    how: fx(L('Calorie', KC('calorie') + ' ÷ obiettivo del giorno'), L('Macro', 'grammi ÷ obiettivo della versione'), L('Passi', PA('passi quotidiani') + ' ÷ obiettivo minimo')),
    why: 'Un giorno passato resta confrontato con il piano di allora.' });
  add({ id: 'grafico-kcal', g: 'medie', t: 'Grafico delle calorie', w: 'Progressi › Calorie',
    what: 'Le calorie delle ultime 4 settimane. Il colore di ogni giorno usa l\'obiettivo attivo quel giorno (±' + TOL_VIEW + ' kcal); la linea verde è l\'obiettivo di ogni giorno (fa un gradino quando cambi il piano), il tratteggio il mantenimento. Con l\'interruttore vedi il consumo ricostruito di ogni giorno passato.',
    how: fx(L('Barra', KC('calorie') + ' del giorno'), L('Tratteggio', KC('consumo di riferimento')), L('Tratti per giorno', 'consumo ricostruito')),
    why: 'Sopra l\'obiettivo e sopra il consumo sono confronti diversi.' });

  /* ---------- riepilogo ---------- */
  add({ id: 'riepilogo', g: 'riepilogo', t: 'Colonne del riepilogo', w: 'Progressi › Settimane',
    what: 'Una riga per settimana o per mese: peso medio, variazione, calorie medie, bilancio stimato medio (solo giornate complete, con il loro numero), macro, passi, sedute, giorni con calorie.',
    how: fx(L(O('Bilancio'), 'media di (' + KC('calorie') + ' − consumo stimato) sulle giornate complete')),
    why: 'Le medie usano solo i giorni con quel dato.' });
  add({ id: 'resoconto', g: 'riepilogo', t: 'Resoconto della settimana', w: 'Progressi › Settimane',
    what: 'Il testo della settimana da copiare: medie, bilancio stimato sulle giornate complete, macro con l\'obiettivo della versione, sedute, dettaglio giornaliero con lo stato delle calorie.',
    how: fx(L('Bilancio', 'solo giornate complete; le altre sono indicate come parziali o da confermare')),
    why: 'I numeri delle settimane passate possono cambiare se correggi il diario; le previsioni di allora restano nelle fotografie salvate.' });

  /* ---------- avvisi ---------- */
  add({ id: 'semaforo', g: 'avvisi', t: 'Il percorso in breve', w: 'Oggi',
    what: 'Cinque numeri: tendenza del peso, consumo di riferimento, controlli dei dati, ultima pesata, arrivo con le calorie del piano.',
    how: fx(L('Ogni riquadro', 'rimanda alla regola del suo numero')),
    why: '«Nessuna segnalazione» non vuol dire salute certificata né consumo esatto.' });
  add({ id: 'av-dati', g: 'avvisi', t: 'Avvisi che l\'app controlla davvero', w: 'Oggi › Da tenere d\'occhio',
    what: 'Solo questi controlli, tutti implementati nel motore o nel diario.',
    how: fx(L('Giornata incompleta', 'oggi macro scritti ma calorie no'), L('Giornate da confermare', 'calorie degli ultimi 28 giorni senza stato'), L('Il peso scende in fretta', 'tendenza di 2 settimane oltre ' + C(K.FAST_PCT + '%') + ' del peso a settimana'), L('Aumento rapido', 'oltre ' + C('1%') + ' a settimana'), L('Calorie sotto il riposo', 'media delle giornate complete degli ultimi 7 giorni sotto il dispendio a riposo stimato (almeno 4 giornate)'), L('Pesata datata', 'ultima pesata di più di 7 giorni fa'), L('Calorie e macro diversi', 'differenza da 4/4/9 (con alcol, fibre e polioli scritti) oltre ' + C('150 kcal') + ' e ' + C('15%') + ', segnalata e non corretta')) + rg('avviso_introito_basso'),
    why: 'Nessun avviso è una diagnosi. Superare il dispendio a riposo non garantisce l\'adeguatezza.',
    ex: function () { var al = state.alerts || []; return al.length ? al.map(function (a) { return row(esc(a.t), a.lvl === 'warn' ? 'attenzione' : 'informazione'); }).join('') : row('Oggi', 'nessuna segnalazione'); } });
  add({ id: 'esiti', g: 'avvisi', t: 'Esiti della rivalutazione', w: 'Oggi (punto 7)',
    what: 'Ogni rivalutazione finisce in uno di otto esiti: 1 percorso compatibile, 2 dati insufficienti, 3 pesata isolata, 4 transizione, 5 cambiamento persistente (proposta o revisione), 6 obiettivo o data da rivedere (anche «obiettivo raggiunto»), 7 configurazione in conflitto, 8 fuori ambito.',
    how: fx(L('Ogni esito dice', 'che cosa cambia, da quando, perché, su quali dati, cosa resta bloccato e quando si rivaluta'), L('Obiettivo raggiunto', 'in cut o surplus, con la tendenza entro la fascia dell\'obiettivo: non continuo il deficit o il surplus solo perché la fase salvata è ancora quella. Propongo una versione «mantenimento» al consumo di riferimento (con gli aggiornamenti automatici si applica da sola); un piano con calorie manuali non lo riscrivo')),
    why: 'Anche «non cambio nulla» ha un motivo scritto.',
    ex: function () { var rv = E && E.review; return rv ? row('Oggi', esc(lb('esito', rv.goalReached ? 'raggiunto' : rv.n))) + (rv.why ? row('Perché', esc(rv.why)) : '') + (rv.next ? row('Prossima rivalutazione', fmtDay(rv.next)) : '') : ''; } });
  add({ id: 'energia-sedute', g: 'allenamenti', t: 'Energia delle sedute', w: 'Progressi › Giorno, consumo',
    what: 'Ogni seduta è scomposta: il cardio con tipo, durata e distanza; il resto della durata totale (pause comprese) come pesi. Niente calorie dal tonnellaggio o dal massimale.',
    how: fx(L('Pesi', C(F(K.STRENGTH_MET, 1) + ' MET') + ' netti ' + C('(' + F(K.STRENGTH_LO, 1) + '–' + F(K.STRENGTH_HI, 1) + ')') + ' × ' + P('peso') + ' × minuti non di cardio'), L('Cardio', 'per tipo: con distanza e durata le equazioni ACSM, altrimenti i MET del Compendium; senza durata non la invento'), L('Dati incompatibili', 'cardio più lungo della seduta: conto solo il cardio e lo segnalo'), L('Durata stimata', 'da sedute simili o dall\'abitudine: stesso valore centrale, intervallo ±' + F(K.DUR_EST * 100, 0) + '% più largo'), L('Stessa attività nel diario e in Hevy', 'conto la più grande; l\'intervallo arriva fino alla somma'), L('Sedute nello stesso minuto', 'con titoli diversi restano due sedute'), L('Senza Hevy', 'fuori dai periodi coperti uso le abitudini dichiarate; «nessuna seduta» non è riposo confermato')) + rg('forza') + rg('met') + rg('corsa') + rg('durata_stimata') + rg('doppione_attivita') + rg('allenamenti_ignoti'),
    why: 'Una seduta di 75 minuti con 20 di cardio non vale 75 minuti di pesi più 20 di cardio.' });
  add({ id: 'tile-sedute', g: 'medie', t: 'Sedute, 7 giorni e 4 settimane', w: 'Progressi › Settimane, Riepilogo',
    what: "Le sedute in Hevy negli ultimi 7 giorni e nelle ultime 4 settimane, fino a oggi. Le barrette sono le sedute di ciascuna delle ultime 8 settimane.",
    how: fx(L(O('Sedute'), AL('sedute') + ' con data tra oggi−6 e oggi, oppure tra oggi−27 e oggi'), L('Colore', '<span class="st-good">verde</span> se arrivi alle sedute della tua settimana (' + weeklyTarget() + ') · <span class="st-acc">blu</span> una in meno · <span class="st-warn">giallo</span> di più in meno')),
    why: "Contano tutte le sedute, cardio compreso.",
    ex: function () { var a = wl.filter(function (w) { return w.date >= addDays(t, -6) && w.date <= t; }).length, b = wl.filter(function (w) { return w.date >= addDays(t, -27) && w.date <= t; }).length; return row('Ultimi 7 giorni', a) + row('Ultime 4 settimane', b); } });
  add({ id: 'tipo-seduta', g: 'allenamenti', t: 'Tipo di seduta', w: 'Allenamenti, Costanza, split',
    what: "Ogni seduta prende un gruppo dal suo titolo in Hevy.",
    how: fx(L('Tipo', 'il titolo della seduta in Hevy, così com\'è: due sedute con lo stesso titolo sono dello stesso tipo'), L('Colore', 'uno diverso per ogni titolo, uguale in tutto il sito')),
    why: "Il titolo è come chiami tu la seduta, quindi è la fonte più sicura.",
    ex: function () { return wl.slice(-5).reverse().map(function (w) { return row(fmtShort(w.date) + ': ' + esc(w.title), esc(wGroup(w))); }).join(''); } });
  add({ id: 'split', g: 'allenamenti', t: 'Settimana di allenamento', w: 'Allenamenti, «La tua split»',
    what: "La split è l'ordine dei tuoi giorni di allenamento, fatto con i titoli delle sedute in Hevy. Lo scegli con «Cambia l'ordine», anche ripetendo lo stesso tipo; se non lo scegli, uso la tua ultima settimana completa. Conto quali giorni hai fatto da lunedì a domenica.",
    how: fx(L('Tipo', 'il titolo della seduta in Hevy'), L('Colore', 'uno diverso per ogni titolo'), L('Fatta', 'ogni seduta della settimana segna il primo giorno con lo stesso titolo, seguendo l\'ordine'), L('Prossima', 'il primo giorno non fatto dopo l\'ultimo fatto')),
    why: "Così l'ordine delle sedute rispetta come ti alleni davvero.",
    ex: function () { var P = splitPlan(weekStart(t)); return row('Questa settimana', P.slots.filter(function (x) { return x.w; }).length + ' su ' + P.slots.length + ': ' + P.slots.map(function (x) { return esc(x.g) + (x.w ? ' ✓ ' + fmtShort(x.w.date) : ' da fare'); }).join(', ')); } });
  add({ id: 'costanza', g: 'allenamenti', t: 'Costanza', w: 'Allenamenti',
    what: "Il calendario delle sedute, negli ultimi 30 giorni o nel mese scelto. Ogni quadrato è un giorno, colorato col tipo di seduta.",
    how: fx(L(O('Sedute'), AL('sedute') + ' nel periodo'), L(O('Media a settimana'), 'sedute ÷ giorni del periodo × ' + C('7') + ' (per il mese in corso i giorni passati finora; se hai iniziato dopo, dal giorno della prima seduta)'), L(O('Durata media'), 'media delle durate, dall\'orario di inizio e fine in Hevy')),
    why: "Per il mese in corso conto solo i giorni già passati, altrimenti la media sarebbe falsamente bassa.",
    ex: function () { var a = addDays(t, -29), n = wl.filter(function (w) { return w.date >= a && w.date <= t; }).length; return row('Ultimi 30 giorni', n + ' sedute ÷ 30 × 7 = ' + F(n / 30 * 7, 1) + ' a settimana'); } });
  add({ id: 'massimale', g: 'allenamenti', t: 'Massimale stimato e progressione', w: 'Allenamenti, Corpo, avvisi',
    what: "Per confrontare serie con pesi e ripetizioni diversi, ogni serie diventa il peso che potresti alzare una volta sola. In ogni seduta vale la serie migliore.",
    how: fx(L(O('Massimale stimato'), AL('kg') + ' × (1 + ' + AL('ripetizioni') + ' ÷ ' + C('30') + ')  — formula di Epley'), L('Riscaldamento', 'le serie segnate (r) non contano'), L('Corpo libero · tempo', AL('ripetizioni') + ' della serie migliore · ' + AL('minuti'))),
    why: "Epley è precisa fino a circa 10–12 ripetizioni e ancora accettabile fino a 15; oltre, la stima perde senso, quindi uso 15 come tetto invece di scartare la serie.",
    ex: function () {
      for (var i = wl.length - 1; i >= 0; i--) { var w = wl[i]; for (var j = 0; j < (w.exercises || []).length; j++) { var ex = w.exercises[j], st = setsOf(ex, w.date).filter(function (x) { return x.kg > 0 && x.reps > 0; }); if (st.length) { var b = st.reduce(function (a, x) { return e1rm(x.kg, x.reps) > e1rm(a.kg, a.reps) ? x : a; }); return row(esc(ex.name) + ', ' + fmtShort(w.date), F(b.kg, 1) + ' × (1 + ' + b.reps + ' ÷ 30) = ' + F(e1rm(b.kg, b.reps), 1) + ' kg'); } } }
      return '';
    } });

  /* ---------- corpo ---------- */
  add({ id: 'muscoli', g: 'corpo', t: 'Quali muscoli allena ogni esercizio', w: 'Corpo',
    what: "Ogni esercizio, dal nome, è collegato a un muscolo principale e a uno o più secondari.",
    how: fx(L('Principale', 'ogni serie conta ' + C('1')), L('Secondario', 'ogni serie conta ' + C('0,5') + ' o ' + C('0,25'))),
    why: "Nella panca lavorano anche tricipiti e spalle, ma meno del petto: contarli per intero gonfierebbe i loro numeri.",
    ex: function () {
      var names = {}; wl.forEach(function (w) { (w.exercises || []).forEach(function (ex) { names[ex.name] = 1; }); });
      var h = Object.keys(names).sort(function (a, b) { return a.localeCompare(b, 'it'); }).map(function (n) {
        var m = exMuscles(n); return row(esc(n), m === undefined ? '<span style="color:var(--warn)">non riconosciuto</span>' : m === null ? 'cardio' : Object.keys(m).map(function (k) { return MUSC[k] + (m[k] < 1 ? ' ×' + F(m[k], 2) : ''); }).join(', '));
      }).join('');
      return '<div class="rscroll">' + h + '</div>';
    } });
  add({ id: 'serie-muscolo', g: 'corpo', t: 'Serie a settimana, sedute e volume', w: 'Corpo',
    what: "Per ogni muscolo: quante serie fa in media a settimana, in quante sedute è stato il muscolo principale e quanto peso hai sollevato.",
    how: fx(L(O('Serie a settimana'), 'somma delle ' + AL('serie') + ' pesate (1, 0,5 o 0,25) ÷ settimane del periodo'), L(O('Sedute'), 'sedute in cui è il muscolo principale'), L(O('Volume'), 'somma di ' + AL('kg × ripetizioni') + ' dove è principale'), L('Colore', 'dal bianco (poche serie) al rosso (il muscolo più allenato del periodo)')),
    why: "Il colore è relativo: rosso vuol dire il più allenato tra i tuoi muscoli, non troppo." });
  add({ id: 'trend-muscolo', g: 'corpo', t: 'In crescita, stabile, in calo', w: 'Corpo',
    what: "Per ogni esercizio confronto il massimale stimato delle prime sedute del periodo con quello delle ultime.",
    how: fx(L(O('Variazione'), '(ultime − prime) ÷ prime × 100, sul ' + AL('massimale stimato')), L('Con 4+ sedute', 'media delle prime 2 e delle ultime 2'), L('Giudizio', 'oltre ' + C('+3%') + ' in crescita · sotto ' + C('−3%') + ' in calo · in mezzo stabile'), L('Per un muscolo', 'media delle variazioni dei suoi esercizi, pesata per numero di sedute')),
    why: "Il ±3% evita di chiamare progresso o calo la normale variazione da una seduta all'altra." });
  add({ id: 'equilibrio', g: 'corpo', t: 'Spinta e tirata, parte alta e gambe', w: 'Corpo',
    what: "Confronta le serie a settimana dei muscoli che spingono con quelli che tirano.",
    how: fx(L(O('Spinta'), 'pettorali + spalle anteriori + tricipiti'), L(O('Tirata'), 'dorsali + trapezio + spalle posteriori + bicipiti'), L(O('Rapporto'), 'spinta ÷ tirata: sopra ' + C('1,25') + ' prevale la spinta, sotto ' + C('0,8') + ' la tirata')),
    why: "È un conteggio delle serie che hai registrato: dice come è distribuito l'allenamento, non misura la postura né quanto crescono i muscoli." });
  /* la frase semplice di ogni voce; il testo preciso resta dentro «Formula e dettagli» */
  var FACILE = {
    'fonti': 'Uso solo quello che scrivi nel diario, le sedute che importi da Hevy e il tuo piano. Se un dato manca, non lo invento.',
    'stati': 'Segna «completa» la giornata in cui hai scritto tutto quello che hai mangiato: solo quelle entrano nel confronto con il peso.',
    'alcol-fibre': 'Un grammo di proteine o di carboidrati vale 4 kcal, uno di grassi 9. Alcol e fibre hanno un valore loro: se li scrivi ne tengo conto. Le calorie che hai scritto non cambiano mai.',
    'pesata-errata': 'Se una pesata è molto lontana dalle altre ti chiedo conferma: può essere un errore di battitura. Finché non la confermi resta nel diario ma non entra nei conti.',
    'registro': 'Tutte le formule che uso, una per una, con la fonte di ognuna.',
    'peso-adesso': 'L\'ultima pesata è quello che segna la bilancia. L\'andamento è il peso di fondo, senza gli sbalzi di acqua e cibo. Li vedi separati.',
    'media7': 'La media delle pesate degli ultimi 7 giorni: è la linea piena del grafico.',
    'ritmo': 'Quanti chili a settimana stai perdendo o prendendo davvero, accanto a quelli previsti dal piano.',
    'grafico-peso': 'I puntini sono le pesate, la linea piena è la media di 7 giorni. A destra c\'è la previsione verso l\'obiettivo; i segni sotto le date sono gli eventi, come una malattia.',
    'acqua': 'Dopo un cambio di piano, una malattia o la creatina il peso può spostarsi per l\'acqua, non per il grasso. Per qualche giorno ne tengo conto, senza togliere niente a mano.',
    'fabbisogno': 'Quante calorie consumi al giorno, in media, in una tua settimana normale. Parto da peso, passi, allenamenti e lavoro e correggo con il tuo diario.',
    'calibrazione': 'Ogni giorno confronto quello che mangi con come cambia il peso. Se scendi più o meno del previsto, correggo la stima di quanto consumi.',
    'obiettivo-kcal': 'Sono le calorie del tuo piano. Se le hai scelte tu, restano quelle finché non le cambi.',
    'macro': 'Proteine, carboidrati e grassi stanno sempre dentro le calorie del piano. Quelli che fissi tu non cambiano mai; gli altri li calcolo io.',
    'settimana': 'Quanto puoi mangiare in tutta la settimana, quanto hai già mangiato e quanto ti resta, giorno per giorno.',
    'sgarri': 'Mangiare sopra l\'obiettivo non vuol dire prendere peso: conta se superi quello che consumi. Per questo li tengo separati.',
    'bilancio': 'Quello che hai mangiato meno quello che hai consumato. Con il segno meno sei sotto il consumo. Vale solo per le giornate complete.',
    'deficit-sett': 'La differenza fra quello che consumi oggi e quello che il piano ti fa mangiare.',
    'deficit-tot': 'La somma dei bilanci di tutte le giornate complete, dall\'inizio del piano. I chili sono indicativi.',
    'margine': 'Dice quanto è preciso il numero di quanto consumi: con più pesate e più giornate complete, il margine si stringe.',
    'kcalkg': 'Un chilo di peso vale circa ' + F(K.RHO, 0) + ' kcal. È una media: per questo intorno alla data trovi anche un prima e un dopo.',
    'arrivo': 'Parto dal tuo peso di oggi e vado avanti un giorno alla volta, con le calorie del piano, finché arrivo all\'obiettivo. Ogni pesata e ogni giornata registrata aggiornano la data.',
    'prospetto': 'Lo stesso calcolo della data, letto dopo 2, 4, 8 e 12 settimane.',
    'per-scadenza': 'Se scegli una data, qui trovi quante calorie al giorno servono per arrivarci. Mostro il numero che serve davvero.',
    'domani': 'In un giorno il grasso cambia di pochi grammi, l\'acqua anche di un chilo. La trattengono soprattutto i carboidrati e il sale; i grassi no. Poi c\'è il cibo ancora in pancia, che pesa di più se hai mangiato tanta verdura. Se ne va tutto da solo in pochi giorni. Ogni volta che ti pesi vedo di quanto ho sbagliato e correggo i conti su di te.',
    'anelli': 'Gli anelli mostrano quanto manca agli obiettivi di quel giorno: calorie, proteine e passi.',
    'grafico-kcal': 'Ogni barra è un giorno: verde nell\'obiettivo, gialla sopra, azzurra sotto. La linea verde è l\'obiettivo, quella tratteggiata è quanto consumi in media.',
    'riepilogo': 'Una riga per settimana o per mese, con le medie di peso, calorie, macro, passi e allenamenti.',
    'resoconto': 'Il testo della tua settimana, pronto da copiare e incollare dove vuoi.',
    'semaforo': 'Cinque numeri per capire subito come sta andando: il peso, quanto consumi, i dati, l\'ultima pesata e la data di arrivo.',
    'av-dati': 'Guardo se ci sono pesate strane, dati che mancano o numeri che non tornano. Non valuto la tua salute.',
    'esiti': 'Ogni giorno guardo i dati e dico se il piano va bene così, se servono altri dati o se conviene rivederlo. Decidi sempre tu.',
    'energia-sedute': 'Quanto consumi in palestra: il cardio dal tipo, dalla durata e dalla distanza; il resto dai minuti di allenamento, pause comprese.'
  };
  R.forEach(function (r) { if (FACILE[r.id]) { r.pl = r.pl || {}; r.pl.s = FACILE[r.id]; } });
  return R;
}
var RULE_GROUPS = [
  { id: 'fonti', t: 'Da dove arrivano i dati' },
  { id: 'peso', t: 'Peso' },
  { id: 'energia', t: 'Consumo, calorie e macro' },
  { id: 'previsione', t: 'Previsioni' },
  { id: 'medie', t: 'Riquadri e medie' },
  { id: 'riepilogo', t: 'Riepilogo e resoconto' },
  { id: 'avvisi', t: 'Avvisi ed esiti' },
  { id: 'allenamenti', t: 'Allenamenti' },
  { id: 'corpo', t: 'Corpo' }
];
var GLOSS = [
  ['Andamento del peso', 'il peso «di fondo» indicato dalle pesate recenti, senza farsi trascinare da una sola', 'tendenza'],
  ['Peso vero', 'il tuo peso senza l\'acqua e il cibo di passaggio: è quello di «Il tuo peso»', 'domani'],
  ['Media di 7 giorni', 'la media semplice delle pesate dell\'ultima settimana', 'media7'],
  ['Consumo stimato', 'quante calorie consumi in un giorno preciso: cambia con passi, palestra e lavoro', 'consumo'],
  ['Quanto consumi in media', 'le calorie che consumi al giorno in una tua settimana normale', 'fabbisogno'],
  ['Calibrato sul diario', 'la stima è già corretta con quello che mangi e con come cambia il peso', 'calibrazione'],
  ['Giornata completa', 'una giornata in cui hai segnato tutto: solo queste entrano nel confronto col peso', 'stati'],
  ['Deficit', 'quando mangi meno di quello che consumi: è quello che fa scendere il grasso. Il contrario è il surplus', 'bilancio'],
  ['Passi quotidiani', 'i passi della vita di tutti i giorni, palestra esclusa', 'passi-contratto'],
  ['Margine', 'quanto il numero vero può stare sopra o sotto quello scritto', 'margine'],
  ['Periodo di passaggio', 'giorni in cui il peso si muove per l\'acqua: creatina, malattie, cambi di piano', 'acqua']
];
function inlineExplanationHTML(id) {
  var r = null; try { r = rulesData().filter(function (x) { return x.id === id; })[0]; } catch (e) { r = null; }
  if (id === 'semaforo') return summaryExplanationHTML();
  if (id === 'margine') return confidenceExplanationHTML(state.E) + '<button type="button" class="context-link" data-gorule="margine">Tutti i dettagli in Come funziona ›</button>';
  if (!r) return '<p>La spiegazione di questo dato non è ancora disponibile.</p>';
  var ex = ''; try { ex = r.ex ? r.ex() : ''; } catch (e) { ex = ''; }
  var tone = /peso|tendenza|media7|ritmo|acqua/.test(id) ? 'weight' : /kcal|consumo|fabbisogno|deficit|bilancio|calibr|macro|settimana/.test(id) ? 'energy' : /av-|semaforo|esiti/.test(id) ? 'check' : /arrivo|prospetto|domani|scadenza/.test(id) ? 'goal' : 'history';
  return explainBlock('', tone, r.t, '', r.pl && r.pl.s || r.what, [], '') + (ex ? '<div class="r-sec rex">' + ex + '</div>' : '') + '<button type="button" class="context-link" data-gorule="' + esc(id) + '">Tutti i dettagli in Come funziona ›</button>';
}

