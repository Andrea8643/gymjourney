/* ===================== Il lavoro: che cosa fai, da quando a quando, quanto conta =====================
   Un periodo di lavoro sta in piano.jobs: { id, from, to?, type, mest?, name?, hoursWeek | days + hours }. Il motore usa solo type, ore e date;
   mest e name servono a chi legge. Insieme al lavoro nasce il suo evento (piano.events, kind 'lavoro', jobId), e insieme se ne vanno. */

/* Lavori di esempio e livello di sforzo (GJM.JOB) da cui partire. Il livello è la media del turno, pause comprese, senza i passi.
   Riferimenti: Compendium of Physical Activities 2024, voci 11xxx (stare in piedi con cose leggere 1,8 volte il riposo; montare e riparare
   pezzi pesanti 3,3; sollevare di continuo 4,5; fonderia 5,3) e la revisione di Poulianiti e altri, Industrial Health 2019: nelle fabbriche
   3,8 kcal al minuto in media negli uomini. Poi sono le pesate a dire quanto pesa davvero */
var MESTIERI = [
  ['ufficio', 'Ufficio, computer, studio', 'seduto'], ['guida', 'Guida, consegne in auto', 'in_piedi_leggero'], ['negozio', 'Negozio, cassa, accoglienza', 'in_piedi_leggero'], ['scuola', 'Scuola, asilo', 'in_piedi_leggero'],
  ['confeziona', 'Confezionamento, montaggio leggero', 'in_piedi_leggero'], ['cucina', 'Cucina, bar, sala', 'in_piedi_moderato'], ['pulizie', 'Pulizie', 'in_piedi_moderato'], ['cura', 'Ospedale, assistenza', 'in_piedi_moderato'],
  ['officina', 'Officina, manutenzione, macchine', 'in_piedi_moderato'], ['stampi', 'Cambio stampi, attrezzaggio presse', 'in_piedi_moderato'], ['magazzino', 'Magazzino, corriere', 'in_piedi_moderato'],
  ['cantiere', 'Cantiere, muratura', 'pesante'], ['carico', 'Carico e scarico a mano, traslochi', 'pesante'], ['campi', 'Campi, boschi, giardini', 'pesante'], ['fonderia', 'Fonderia, acciaieria', 'pesante']
];
var SFORZO = { seduto: 'Quasi tutto il turno su una sedia.', in_piedi_leggero: 'In piedi, con cose leggere in mano.', in_piedi_moderato: 'In piedi, con attrezzi, spinte e ogni tanto pesi.', pesante: 'Pesi e fatica per gran parte del turno.', non_so: 'Finché non scegli, non lo conto.' };
function mestiere(k) { return MESTIERI.filter(function (m) { return m[0] === k; })[0] || null; }
function lavoroOre(j) { return j ? j.days && j.days.length ? j.days.length * (+j.hours || 0) : +j.hoursWeek || 0 : 0; }
function lavoroNome(j) { var m = mestiere(j.mest); return j.name || (m && m[1]) || (GJM.JOB[j.type] || {}).nome || j.type; }
function lavori() { return ((planDoc() || {}).jobs || []).slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }); }
function lavoroOggi() { return GJM.jobAt(lavori(), todayStr()); }
function lavoroProssimo() { return lavori().filter(function (j) { return j.from > todayStr(); })[0] || null; }
function profileCurrentJob() { return lavoroOggi() || lavoroProssimo(); }
/* kcal che il conto aggiunge per quel lavoro, per ora e al giorno in media: le stesse che usa il motore, con il tuo peso e il tuo consumo */
function lavoroKcal(type, ore) {
  var t = GJM.JOB[type], W = 0, b = state.E && state.E.base; try { W = (weightNow() || {}).w || +S().startWeight || 0; } catch (e) {}
  if (!t || !(t.net > 0) || !(W > 0)) return null; var q = W * (b && b.ok && b.k > 0 ? b.k : 1) / (1 - GJM.K.TEF); return { ora: t.net * q, giorno: t.net * q * ore / 7, lo: t.lo * q * ore / 7, hi: t.hi * q * ore / 7 };
}
function decine(v) { return fmt(Math.round(v / 10) * 10, 0); }
function lavoroConto(type, ore) {
  var k = lavoroKcal(type, ore); if (!k) return type === 'seduto' ? 'Stare in sedia non aggiunge niente al conto.' : SFORZO[type] || '';
  return 'Conto circa ' + decine(k.ora) + ' kcal in più per ogni ora, oltre ai passi' + (ore > 0 ? ': <b>+' + decine(k.giorno) + ' al giorno</b> in media.' : '.');
}
function lavoroPeriodo(j) { return cap(alD('dal', j.from)) + (j.to ? ' ' + alD('al', j.to) : ''); }

/* ---------- il modulo in Profilo › Lavoro ---------- */
function lavoroScheda(j, stato) {
  var ore = lavoroOre(j), g = j.days || [], id = esc(j.id || j.from + '|' + j.type), k = lavoroKcal(j.type, ore);
  return '<div class="pl-it lv-s' + (stato === 'ora' ? ' cur' : '') + '"><div class="pl-top"><span class="pl-t">' + esc(lavoroNome(j)) + '</span><span class="pl-b">' + ({ ora: 'Adesso', poi: 'In programma', prima: 'Finito' })[stato] + '</span></div>'
    + '<div class="pl-v">' + (g.length ? g.length + ' giorni × ' + fmt(j.hours, j.hours % 1 ? 1 : 0) + ' ore' : fmt(ore, ore % 1 ? 1 : 0) + ' ore a settimana') + '</div><small class="pl-s">' + esc(lavoroPeriodo(j)) + '. ' + esc((GJM.JOB[j.type] || {}).nome || '') + (g.length ? ', ' + profileWorkDays(g) : '') + '.' + (k && stato !== 'prima' ? ' Consumi circa ' + decine(k.giorno) + ' kcal in più al giorno, in media.' : '') + '</small>'
    + (stato === 'prima' ? '' : pfMore(j.to ? 'Cambia quando finisce' : 'Scrivi quando finisce', '<div class="lv-fine">' + pfField('Ultimo giorno di lavoro', '<input type="date" data-lv-fine="' + id + '" min="' + j.from + '" value="' + (j.to || '') + '">', 'Se lo lasci vuoto, continua finché non cambi.') + '<button type="button" class="btn fit small" data-pa="job-to" data-id="' + id + '">Salva la data</button></div>'))
    + '<div class="pl-act"><button type="button" class="linkbtn small" data-pa="job-del" data-id="' + id + '">Rimuovi</button></div></div>';
}
function jobsHTML() {
  var js = lavori(), t = todayStr(), ora = lavoroOggi(), poi = js.filter(function (j) { return j.from > t; }), prima = js.filter(function (j) { return j !== ora && j.from <= t; }).reverse(), z = state.lavoroBozza || ora || {}, g = z.days || [], fissi = g.length > 0;
  var h = ora ? lavoroScheda(ora, 'ora') : poi.length ? '' : '<p class="pl-empty">Nessun lavoro: non aggiungo niente al conto.</p>'; h += poi.map(function (j) { return lavoroScheda(j, 'poi'); }).join('');
  if (prima.length) h += pfMore('Lavori di prima', prima.map(function (j) { return lavoroScheda(j, 'prima'); }).join(''));
  var mest = MESTIERI.reduce(function (a, m) { a[m[0]] = m[1]; return a; }, { '': 'Scegli quello che somiglia di più' }), liv = Object.keys(GJM.JOB).reduce(function (a, k) { a[k] = GJM.JOB[k].nome; return a; }, {}), ore = fissi ? '' : z.hoursWeek || '';
  var form = '<div id="job-new" class="lv-f"><div class="settings-fields">' + pfField('Che lavoro è?', '<select name="mest">' + opts(mest, z.mest || '') + '</select>', 'Serve a stimare la fatica.') + pfField('Quanto è faticoso?', '<select name="type">' + opts(liv, z.type || 'non_so') + '</select>', 'Puoi cambiarlo quando vuoi.')
    + pfField('Da quando', '<input name="from" type="date" value="' + esc(z !== ora && z.from || t) + '">') + pfField('Fino a quando (facoltativo)', '<input name="to" type="date" value="' + esc(z !== ora && z.to || '') + '">', 'Per un contratto che finisce.')
    + pfField('Come sono i tuoi giorni?', '<select name="modo">' + opts({ ore: 'Turni o giorni che cambiano', giorni: 'Sempre gli stessi giorni' }, fissi ? 'giorni' : 'ore') + '</select>')
    + '<div data-lv="ore"' + (fissi ? ' hidden' : '') + '>' + pfField('Ore a settimana', '<input name="hw" type="number" min="0" max="80" step="0.5" inputmode="decimal" value="' + esc(ore) + '">') + '</div><div data-lv="giorni"' + (fissi ? '' : ' hidden') + '>' + pfField('Ore al giorno', '<input name="hd" type="number" min="0" max="16" step="0.5" inputmode="decimal" value="' + esc(fissi ? z.hours : '') + '">') + '</div>'
    + pfField('Come lo chiami? (facoltativo)', '<input name="name" type="text" maxlength="50" autocomplete="off" value="' + esc(z !== ora && z.name || '') + '">') + '</div>'
    + '<div class="ped-days pf-workdays" data-lv="giorni"' + (fissi ? '' : ' hidden') + '><span>Giorni in cui lavori</span>' + WD.map(function (d, i) { return '<label class="ped-chk"><input type="checkbox" name="jd' + i + '"' + (g.indexOf(i) >= 0 ? ' checked' : '') + '><span>' + cap(d) + '</span></label>'; }).join('') + '</div>'
    + '<p class="lv-conto" aria-live="polite">' + lavoroConto(z.type || 'non_so', lavoroOre(z)) + '</p></div><div class="pf-save-row"><button type="button" class="btn fit" data-pa="job-add">Salva questo lavoro</button><span class="muted small" id="job-msg" role="status"></span></div>';
  return h + pfSection(ora || poi.length ? 'Aggiungi un altro lavoro' : 'Aggiungi il tuo lavoro', 'Da quel giorno lo conto nel tuo consumo. Le calorie da mangiare restano quelle che hai scelto tu.', form) + pfMore('Come viene usato nel calcolo', '<p>I passi fatti al lavoro li conti già con il telefono: qui aggiungo solo la fatica di stare in piedi, spingere e sollevare. È una stima: poi sono le tue pesate a correggerla.</p>');
}
function lavoroLeggi() {
  var f = formVals($('#job-new')), n = function (v) { return v === '' ? null : n2(v); }, j = { id: newId('job'), from: f.from, type: f.type, origin: 'dichiarato nel Profilo', _k: todayStr() }, giorni = f.modo === 'giorni', D = WD.map(function (x, i) { return f['jd' + i] ? i : -1; }).filter(function (i) { return i >= 0; });
  if (!dValidApp(f.from)) return 'Data di inizio non valida.'; if (f.to && (!dValidApp(f.to) || f.to < f.from)) return 'La fine è prima dell’inizio.';
  if (giorni && !D.length) return 'Scegli i giorni in cui lavori.'; if (giorni && !(n(f.hd) > 0)) return 'Scrivi quante ore fai al giorno.'; if (!giorni && !(n(f.hw) > 0)) return 'Scrivi quante ore fai a settimana.';
  if (f.to) j.to = f.to; if (f.mest) j.mest = f.mest; if (f.name.trim()) j.name = f.name.trim(); if (giorni) { j.days = D; j.hours = n(f.hd); } else j.hoursWeek = n(f.hw); return j;
}
/* un solo salvataggio per il lavoro e per il suo evento: così non resta mai l'uno senza l'altro */
function lavoroAggiungi(j) {
  var p = clone(state.piano || { schema: 2, versions: [] }), ev = (p.events || []).slice(), ore = lavoroOre(j); p.jobs = (p.jobs || []).concat([j]);
  if (!ev.some(function (e) { return e.kind === 'lavoro' && e.from === j.from; })) ev.push({ id: newId('ev'), kind: 'lavoro', from: j.from, to: null, label: lavoroNome(j) + ', ' + fmt(ore, ore % 1 ? 1 : 0) + ' ore a settimana', jobId: j.id, created: nowISO(), _k: todayStr() });
  p.events = ev; state.lavoroBozza = null; savePlan(p, 'lavoro dal ' + j.from); pfRefresh(['lavoro', 'eventi']);
}
function lavoroTrova(id) { return lavori().filter(function (j) { return (j.id || j.from + '|' + j.type) === id; })[0]; }
function lavoroAzione(b) {
  var a = b.dataset.pa, err = function (m) { var e = $('#job-msg'); if (e) e.textContent = m; };
  if (a === 'job-add') { var j = lavoroLeggi(); if (typeof j === 'string') return err(j); lavoroAggiungi(j); return; }
  var x = lavoroTrova(b.dataset.id), p = clone(state.piano), stesso = function (y) { return x.id ? y.id === x.id : y.from === x.from && y.type === x.type; }; if (!x) return;
  if (a === 'job-to') { var v = (document.querySelector('[data-lv-fine="' + b.dataset.id + '"]') || {}).value || ''; if (v && (!dValidApp(v) || v < x.from)) return err('La fine è prima dell’inizio.'); p.jobs.forEach(function (y) { if (stesso(y)) { if (v) y.to = v; else delete y.to; } }); savePlan(p, v ? 'fine del lavoro il ' + v : 'lavoro senza una fine'); }
  if (a === 'job-del') { if (!confirm('Tolgo questo lavoro? Se è solo finito, scrivi la data di fine: così resta nella tua storia.')) return; p.jobs = p.jobs.filter(function (y) { return !stesso(y); }); if (x.id) p.events = (p.events || []).filter(function (e) { return e.jobId !== x.id; }); savePlan(p, 'lavoro tolto'); }
  pfRefresh(['lavoro', 'eventi']);
}
document.addEventListener('click', function (e) { var b = e.target.closest('[data-pa="job-add"],[data-pa="job-del"],[data-pa="job-to"]'); if (b) lavoroAzione(b); });
/* scegliere il lavoro propone la fatica; ogni cambio aggiorna quante calorie conto */
['change', 'input'].forEach(function (t) {
  document.addEventListener(t, function (e) {
    var F = e.target.closest && e.target.closest('#job-new'); if (!F) return; var q = function (n) { return F.querySelector('[name="' + n + '"]'); };
    if (e.target.name === 'mest' && t === 'change') { var m = mestiere(e.target.value); if (m) q('type').value = m[2]; }
    if (e.target.name === 'modo') F.querySelectorAll('[data-lv]').forEach(function (x) { x.hidden = x.dataset.lv !== q('modo').value; });
    var fissi = q('modo').value === 'giorni', ore = fissi ? F.querySelectorAll('[name^="jd"]:checked').length * (n2(q('hd').value) || 0) : n2(q('hw').value) || 0, h = lavoroConto(q('type').value, ore), c = F.querySelector('.lv-conto'); if (c._h !== h) { c._h = h; c.innerHTML = h; }
  });
});

/* ---------- dove si vede che è contato ---------- */
/* la data scritta in Progressi › Peso */
function arrivoPrevisto() { var p = state.E && state.E.forecast && !state.E.forecast.done && state.E.forecast.plan; return p && p.central || null; }
/* nella scheda della data di arrivo: una riga sola, con la fine solo se cade prima dell'arrivo */
function lavoroRigaData(f) {
  var w = f && f.work, p = f && f.plan; if (!w || !w.length) return ''; var a = w[0], n = decine(Math.abs(a.delta)) + ' kcal al giorno';
  var t = a.delta > 0 ? cap(alD('dal', a.d)) + ' conto anche il lavoro: <b>+' + n + '</b>' + (a.to && p && p.central && a.to < p.central ? ', fino ' + alD('al', a.to) : '') + '.' : cap(alD('dal', a.d)) + (a.kcal > 0 ? ' il lavoro cambia' : ' il lavoro finisce') + ': <b>−' + n + '</b>.';
  return '<p class="lv-riga"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7.5" width="18" height="12" rx="2.6"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 12.5h18"/></svg><span>' + t + '</span></p>';
}
/* un contratto che scade nelle prossime due settimane, o appena scaduto: se è stato prolungato, la data va cambiata */
function lavoroAvviso() {
  var t = todayStr(), j = lavori().filter(function (x) { return x.to && x.from <= t && diffDays(t, x.to) <= 14 && diffDays(x.to, t) <= 14; }).pop(); if (!j || lavori().some(function (x) { return x.from > j.from; })) return null; var finito = j.to < t;
  return { id: 'lavoro-fine-' + j.to, lvl: 'warn', t: finito ? 'Il lavoro è finito?' : 'Il lavoro sta per finire', x: (finito ? 'Dal ' + fmtDay(addDays(j.to, 1)) + ' non lo conto più. ' : cap(alD('al', j.to)).replace(/^Al/, 'Fino al') + ' lo conto, poi basta. ') + 'Se continua, cambia la data in Profilo, alla voce Lavoro.', short: finito ? 'controlla la fine del lavoro' : 'il lavoro sta per finire', lavoro: true };
}

/* ---------- un lavoro proposto da un collegamento ----------
   #lavoro?dal=2027-01-04&al=2027-04-04&ore=40&mest=stampi&nome=Fabbrica — non entra niente finché non si tocca «Sì, aggiungi».
   I dati stanno dopo il #: il browser non li manda a nessun server. Restano da parte anche se prima bisogna entrare con l'account */
var LV_K = 'gj-lavoro-proposto';
function lavoroDaIndirizzo() {
  var m = /^#lavoro\?(.+)$/.exec(location.hash || ''); if (!m) return; var j = null;
  try { var q = new URLSearchParams(m[1]), me = mestiere(q.get('mest')), ty = q.get('sforzo') || (me && me[2]), o = parseFloat(q.get('ore')); if (dValidApp(q.get('dal')) && GJM.JOB[ty] && o > 0 && o <= 80) { j = { from: q.get('dal'), type: ty, hoursWeek: o }; if (me) j.mest = me[0]; if (dValidApp(q.get('al')) && q.get('al') >= j.from) j.to = q.get('al'); if (q.get('nome')) j.name = q.get('nome').slice(0, 50); } } catch (e) {}
  try { history.replaceState(null, '', location.pathname + location.search + '#oggi'); } catch (e) {} if (j) { try { sessionStorage.setItem(LV_K, JSON.stringify(j)); } catch (e) {} state.lavoroProposto = j; lavoroPresto(); }
}
function lavoroRiga(t, v) { return '<div><dt>' + t + '</dt><dd>' + v + '</dd></div>'; }
function lavoroPresto() {
  var j = state.lavoroProposto; if (!j) { try { j = state.lavoroProposto = JSON.parse(sessionStorage.getItem(LV_K) || 'null'); } catch (e) {} } if (!j || !planVersions().length || $('#lavoro-proposta')) return;
  if (!dmLibero()) { clearTimeout(lavoroPresto.t); lavoroPresto.t = setTimeout(lavoroPresto, 900); return; }
  var gia = lavori().some(function (x) { return x.from === j.from && lavoroOre(x) === lavoroOre(j); }), k = lavoroKcal(j.type, lavoroOre(j)), d = document.createElement('dialog'); d.id = 'lavoro-proposta'; d.className = 'lv-p'; d.setAttribute('aria-labelledby', 'lv-p-t');
  d.innerHTML = '<h2 id="lv-p-t">' + (gia ? 'Questo lavoro c’è già' : 'Aggiungo questo lavoro?') + '</h2><dl>' + lavoroRiga('Lavoro', esc(lavoroNome(j))) + lavoroRiga('Quando', esc(lavoroPeriodo(j))) + lavoroRiga('Ore', fmt(lavoroOre(j), lavoroOre(j) % 1 ? 1 : 0) + ' a settimana') + lavoroRiga('Fatica', esc(GJM.JOB[j.type].nome)) + (k ? lavoroRiga('Consumo', '+' + decine(k.giorno) + ' kcal al giorno in media') : '') + '</dl><p>Entra anche fra i tuoi eventi. Le calorie da mangiare restano le tue.</p>'
    + '<div class="lv-az">' + (gia ? '<button type="button" class="btn" data-lv-p="no">Ho capito</button>' : '<button type="button" class="btn" data-lv-p="si">Sì, aggiungi</button><button type="button" class="btn ghost" data-lv-p="cambia">Cambia qualcosa</button><button type="button" class="linkbtn" data-lv-p="no">Non ora</button>') + '</div>';
  document.body.appendChild(d); try { tingi(d, $('.tab[data-tab="dati"]')); } catch (e) {} if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  var via = function () { try { sessionStorage.removeItem(LV_K); } catch (e) {} state.lavoroProposto = null; if (d.close) d.close(); d.remove(); }, arrivo = arrivoPrevisto;
  d.addEventListener('cancel', function (e) { e.preventDefault(); via(); });
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lv-p]'); if (!b) return; var a = b.dataset.lvP;
    if (a === 'no') return via();
    if (a === 'cambia') { state.lavoroBozza = j; via(); show('dati'); setTimeout(function () { buildProfile(); profileSetView('settings'); var n = $('#pf-lavoro'); if (n) n.dataset.fresh = ''; profileOpen('lavoro'); }, 120); return; }
    var prima = arrivo(), t0 = Date.now(); lavoroAggiungi(Object.assign({ id: newId('job'), origin: 'proposto da un collegamento', _k: todayStr() }, j)); try { sessionStorage.removeItem(LV_K); } catch (x) {} state.lavoroProposto = null;
    d.innerHTML = '<div class="lv-ok" aria-hidden="true">✓</div><h2 id="lv-p-t">Fatto</h2><p>Lo conto ' + (j.from > todayStr() ? alD('dal', j.from) : 'da adesso') + '. Lo trovi in Profilo, alla voce Lavoro, e fra gli eventi.</p><div class="lv-az"><button type="button" class="btn" data-lv-p="no">Chiudi</button></div>';
    /* il calcolo si rifà poco dopo il salvataggio: appena la data cambia lo si dice */
    (function guarda() { if (!d.isConnected || Date.now() - t0 > 6000) return; var dopo = arrivo(); if (!prima || !dopo || dopo === prima) { setTimeout(guarda, 200); return; } var x = document.createElement('dl'); x.innerHTML = lavoroRiga('Arrivo previsto', cap(fmtDay(dopo))) + lavoroRiga('Prima era', cap(fmtDay(prima))); d.querySelector('p').after(x); })();
  });
}
window.addEventListener('hashchange', lavoroDaIndirizzo); lavoroDaIndirizzo();
