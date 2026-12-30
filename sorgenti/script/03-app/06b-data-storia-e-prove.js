/* ===================== «E se mangiassi…?» e storia della data =====================
   Due schede in Progressi › Peso. La prima prova calorie e passi diversi senza toccare il piano. La seconda mostra come si è
   mossa la data nelle fotografie salvate ogni giorno (previsioni/{giorno}), che cosa l'ha spostata da ieri e quanto hanno
   sbagliato le previsioni di qualche settimana fa. Nessuna formula nuova: tutto passa dal motore. */
function giorniTxt(n) { n = Math.abs(n); return n === 1 ? '1 giorno' : n + ' giorni'; }
function spostaTxt(n) { return n === 0 ? 'nessun effetto' : giorniTxt(n) + (n > 0 ? ' dopo' : ' prima'); }

/* ---------- E se mangiassi…? ---------- */
/* giorni all'obiettivo con queste calorie e questi passi in più, ogni giorno, partendo da oggi */
function giorniCon(f, kcal, passi) {
  var sp = f.simPlan, E = state.E, K = GJM.K, H = +profileDoc().heightCm || 170, W = f.w0;
  if (!sp || !(sp.B0 > 0)) return null;
  var extra = passi ? passi * K.STRIDE * H / 100 * K.WALK * W * (E.base && E.base.k > 0 ? E.base.k : 1) : 0;
  return GJM.arrival({ w0: f.w0, B0: sp.B0 + extra, perKg: sp.perKg, I: kcal, rho: sp.rho, ad: sp.ad, step: sp.step }, S().goalWeight, goalDir(), K.ARR_MAX);
}
function renderSe(f) {
  var box = $('#se-panel'); if (!box) return;
  var ok = f && f.plan && f.plan.central && f.simPlan && f.simPlan.B0 > 0 && goalDir() && S().goalWeight > 0;
  box.hidden = !ok; if (!ok) return;
  var T = f.plan.I, R = state.E.base.R, dir = goalDir(), key = T + '|' + S().goalWeight + '|' + dir, a = $('#se-kcal'), b = $('#se-passi');
  if (state.seKey !== key) { state.seKey = key; state.seK = Math.round(T / 50) * 50; state.seP = 0; }
  a.min = dir < 0 ? 500 : Math.round((R - 200) / 50) * 50; a.max = Math.round((R + (dir < 0 ? 300 : 1500)) / 50) * 50; a.step = 50;
  if (document.activeElement !== a) a.value = state.seK; if (document.activeElement !== b) b.value = state.seP;
  seMostra(f);
}
function seMostra(f) {
  var T = f.plan.I, k = state.seK, p = state.seP, same = Math.abs(k - T) < 25 && !p, kk = same ? T : k;
  var n0 = giorniCon(f, T, 0), n = giorniCon(f, kk, p), gw = fmt(S().goalWeight, 1);
  [$('#se-kcal'), $('#se-passi')].forEach(function (x) { x.style.setProperty('--pos', ((x.value - x.min) / Math.max(1, x.max - x.min) * 100).toFixed(1) + '%'); });
  /* i passi «come ora» sono quelli che usa anche la data: quanti ne fai di solito. Accanto, la media dell'ultima settimana */
  var hd = state.E.base.hm && state.E.base.hm.days || [], ora = hd.length ? mean(hd.map(function (x) { return x.steps; })) : null, dk = Math.round(kk - T), u7 = [];
  for (var i = 1; i <= 7; i++) { var g7 = state.days.get(addDays(todayStr(), -i)); if (g7 && g7.steps > 0) u7.push(+g7.steps); }
  $('#se-kcal-v').innerHTML = fmt(kk, 0) + ' kcal<small>' + (dk ? (dk > 0 ? '+' : '−') + fmt(Math.abs(dk), 0) + ' sul piano' : 'il tuo piano') + '</small>';
  $('#se-passi-v').innerHTML = (ora > 0 ? fmt(Math.round((ora + p) / 100) * 100, 0) : p ? '+' + fmt(p, 0) : 'come ora') + (ora > 0 ? '<small>' + (p ? '+' + fmt(p, 0) + ' su ora' : 'come ora') + '</small>' : '');
  $('#se-solito').textContent = ora > 0 ? 'Di solito ne fai ' + fmt(Math.round(ora / 100) * 100, 0) + ' al giorno' + (u7.length >= 3 ? '; negli ultimi 7 giorni, in media ' + fmt(Math.round(mean(u7) / 100) * 100, 0) : '') + '.' : '';
  /* con le calorie di adesso la data è quella della scheda; le altre si contano da lì, così i due numeri tornano sempre */
  var d = n == null ? null : f.plan.closed || n0 == null ? addDays(f.from, n) : addDays(f.plan.central, n - n0), diff = d ? diffDays(f.plan.central, d) : null;
  $('#se-titolo').textContent = d ? 'Arriveresti il' : 'Con queste calorie'; $('#se-data').textContent = d ? fmtDay(d) : 'non ci arrivi';
  $('#se-diff').textContent = !d ? 'Il peso si ferma prima di ' + gw + ' kg.' : same ? 'È la data di adesso.' : diff === 0 ? 'La stessa data di adesso.' : giorniTxt(diff) + (diff > 0 ? ' dopo' : ' prima') + ' rispetto ad adesso.';
  $('#se-diff').className = 'se-diff' + (d && diff < 0 ? ' prima' : d && diff > 0 ? ' dopo' : '');
  $('#se-torna').hidden = same;
  var m = giorniCon(f, T, 1000), g = m != null && n0 != null ? n0 - m : 0;
  $('#se-mille').textContent = g ? 'Con 1000 passi in più al giorno arrivi ' + giorniTxt(g) + (g > 0 ? ' prima' : ' dopo') + '.' : '';
}
document.addEventListener('input', function (e) {
  var id = e.target && e.target.id; if (id !== 'se-kcal' && id !== 'se-passi') return;
  var v = +e.target.value; if (id === 'se-kcal') state.seK = v > 0 ? v : state.seK; else state.seP = v > 0 ? v : 0;
  var f = state.E && state.E.forecast; if (f && f.plan && f.plan.central) seMostra(f);
});
document.addEventListener('click', function (e) {
  if (!e.target.closest || !e.target.closest('#se-torna')) return;
  state.seKey = null; renderSe(state.E && state.E.forecast);
});

/* ---------- come si è mossa la data ---------- */
/* fotografie degli ultimi giorni con lo stesso obiettivo di oggi, più la data di oggi */
function storiaPunti(f) {
  var t = todayStr(), v = activeVersion(), g = v && v.goal || {}, out = [];
  state.prev.forEach(function (s, d) {
    if (d >= t || diffDays(d, t) > 90 || !s || !s.arrival || !s.arrival.central) return;
    var q = GJM.versionAt(planVersions(), d), h = q && q.goal || {};
    if (h.phase !== g.phase || +h.goalWeight !== +g.goalWeight) return;
    out.push({ d: d, c: s.arrival.central, a: s.arrival.from, b: s.arrival.to, V: s.V });
  });
  out.sort(function (x, y) { return x.d < y.d ? -1 : 1; });
  if (f && f.plan && f.plan.central) out.push({ d: t, c: f.plan.central, a: f.plan.from, b: f.plan.to, V: GJM.V });
  return out;
}
function storiaGrafico(svg, P) {
  var W = chartW(svg), H = W < 520 ? 180 : 330, m = { l: 52, r: 12, t: 12, b: 26 }, d0 = P[0].d, n = Math.max(1, diffDays(d0, P[P.length - 1].d)), base = P[0].c, y = function (d) { return diffDays(base, d); };
  var v = P.map(function (p) { return y(p.c); }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), pad = Math.max(4, (hi - lo) * 0.25); lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
  var X = function (d) { return m.l + diffDays(d0, d) / n * (W - m.l - m.r); }, Y = function (k) { return m.t + (hi - k) / (hi - lo) * (H - m.t - m.b); };
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = '';
  [lo + (hi - lo) * 0.08, (lo + hi) / 2, hi - (hi - lo) * 0.08].forEach(function (k) {
    k = Math.round(k); svg.appendChild(el('line', { x1: m.l, x2: W - m.r, y1: Y(k), y2: Y(k), class: 'sd-griglia' })); svg.appendChild(el('text', { x: m.l - 7, y: Y(k) + 4, 'text-anchor': 'end', class: 'sd-asse' }, fmtShort(addDays(base, k))));
  });
  /* un cambio del calcolo sposta la data senza che sia successo niente: lo segno */
  P.forEach(function (p, i) { if (i && p.V !== P[i - 1].V) svg.appendChild(el('line', { x1: X(p.d), x2: X(p.d), y1: m.t, y2: H - m.b, class: 'sd-calcolo' })); });
  svg.appendChild(el('polyline', { points: P.map(function (p) { return X(p.d).toFixed(1) + ',' + Y(y(p.c)).toFixed(1); }).join(' '), class: 'sd-linea' }));
  var u = P[P.length - 1]; svg.appendChild(el('circle', { cx: X(u.d), cy: Y(y(u.c)), r: 5, class: 'sd-oggi' }));
  svg.appendChild(el('text', { x: m.l, y: H - 6, class: 'sd-asse' }, fmtShort(d0))); svg.appendChild(el('text', { x: W - m.r, y: H - 6, 'text-anchor': 'end', class: 'sd-asse' }, 'oggi'));
}
function renderStoria(f) {
  var box = $('#storia-panel'); if (!box) return;
  var ok = f && f.plan && f.plan.central && goalDir(); box.hidden = !ok; if (!ok) return;
  var P = storiaPunti(f), t = todayStr(), wrap = $('#storia-grafico-box'), at = function (n) { var q = null; P.forEach(function (p) { if (p.d <= addDays(t, -n) && diffDays(p.d, t) <= n + 3) q = p; }); return q; };
  wrap.hidden = P.length < 3; if (P.length >= 3) storiaGrafico($('#storia-grafico'), P);
  var riga = function (n, l) { var p = at(n); if (!p) return ''; var k = diffDays(p.c, f.plan.central); return '<div class="sd-riga"><span>' + l + '</span><b>' + fmtDay(p.c) + '</b><small>' + (k === 0 ? 'uguale a oggi' : 'da allora ' + (k > 0 ? '+' : '−') + giorniTxt(k)) + '</small></div>'; };
  var righe = riga(1, 'Ieri diceva') + riga(7, 'Una settimana fa') + riga(30, 'Un mese fa');
  $('#storia-righe').innerHTML = righe || '<p class="sd-nota">L’app salva la data ogni giorno che la apri: da domani qui vedi come si muove.</p>';
  var cambi = P.some(function (p, i) { return i && p.V !== P[i - 1].V; });
  $('#storia-nota').textContent = P.length >= 3 && cambi ? 'La linea tratteggiata segna un aggiornamento del calcolo: lì la data si sposta anche senza che sia cambiato niente.' : '';
  storiaPerche(f, P);
}
/* il perché richiede due o tre calcoli in più: si fanno dopo il disegno, una volta sola per ogni cambio dei dati */
function storiaPerche(f, P) {
  var box = $('#storia-perche'), sig = state.Esig;
  if (state.sdSig === sig) { box.innerHTML = state.sdHTML || ''; return; }
  clearTimeout(state.sdT);
  state.sdT = setTimeout(function () {
    if (state.Esig !== sig) return;
    var h = ''; try { h = storiaPercheHTML(f, P) + storiaErroriHTML(); } catch (e) { console.error(e); }
    state.sdSig = sig; state.sdHTML = h; box.innerHTML = h;
  }, 120);
}
/* dati come si vedevano la mattina di quel giorno: niente dopo, e la giornata ancora da mangiare */
function datiAl(D, d, conDiario) {
  var o = Object.assign({}, D, { days: {}, workouts: (D.workouts || []).filter(function (w) { return w.date <= d; }) });
  Object.keys(D.days).forEach(function (k) { if (k < d || (k === d && conDiario)) o.days[k] = D.days[k]; else if (k === d) { var x = D.days[k], q = { st: {} }; ['weight', 'wOk', 'weightAt', 'weightCond'].forEach(function (n) { if (x[n] != null) q[n] = x[n]; }); o.days[k] = q; } });
  return o;
}
function storiaPercheHTML(f, P) {
  var t = todayStr(), ieri = addDays(t, -1), p = P.length > 1 && P[P.length - 2].d === ieri ? P[P.length - 2] : null; if (!p) return '';
  var D = engineD(), cen = function (E) { return E && E.forecast && E.forecast.plan && E.forecast.plan.central || null; };
  var a = cen(GJM.engine(datiAl(D, ieri), ieri)), D1 = datiAl(D, t), oggi = D.days[t] || {}; if (D1.days[t]) { delete D1.days[t].weight; }
  var b = cen(GJM.engine(D1, t)), c = f.plan.central; if (!a || !b) return '';
  var tot = diffDays(p.c, c), calc = diffDays(p.c, a), diario = diffDays(a, b), pesata = diffDays(b, c), righe = [], x = D.days[ieri] || {}, pv = GJM.versionAt(planVersions(), ieri), ov = activeVersion();
  var r = function (tit, n) { righe.push('<li><span>' + tit + '</span><b class="' + (n < 0 ? 'prima' : n > 0 ? 'dopo' : '') + '">' + (n === 0 ? '0' : (n > 0 ? '+' : '−') + giorniTxt(n)) + '</b></li>'); };
  if (oggi.weight > 0) r('La pesata di oggi, ' + fmt(oggi.weight, 1) + ' kg', pesata);
  r(pv && ov && pv.id !== ov.id ? 'Il piano cambiato oggi e la giornata di ieri' : x.kcal > 0 ? 'Quello che hai mangiato ieri, ' + fmt(x.kcal, 0) + ' kcal' : 'Ieri, senza calorie registrate', diario);
  if (calc) r(p.V !== GJM.V ? 'Aggiornamento del calcolo dell’app' : 'Dati corretti o aggiunti dopo', calc);
  return '<h3 class="sd-tit">Da ieri ' + (tot === 0 ? 'la data non si è mossa' : 'la data è ' + (tot > 0 ? 'andata avanti' : 'tornata indietro') + ' di ' + giorniTxt(tot)) + '</h3><ul class="sd-lista">' + righe.join('') + '</ul>';
}
/* quanto hanno sbagliato le previsioni passate: rifaccio il calcolo com'era allora e lo confronto con il peso di oggi */
function storiaErroriHTML() {
  var t = todayStr(), D = engineD(), E = state.E, tr = E && E.weight && E.weight.trend, out = []; if (!tr || tr.none) return '';
  [14, 28].forEach(function (n) {
    var d = addDays(t, -n), v0 = GJM.versionAt(planVersions(), d); if (!v0) return;
    var q = GJM.engine(datiAl(D, d), d), pl = q && q.forecast && q.forecast.plan; if (!pl || !pl.path || pl.path[n] == null || !(q.weight && q.weight.trend && !q.weight.trend.none)) return;
    out.push('<li><span>' + (n === 14 ? 'Due' : 'Quattro') + ' settimane fa dicevo ' + fmt(pl.path[n], 1) + ' kg per oggi</span><b>' + fmt(Math.abs(pl.path[n] - tr.v), 1) + ' kg di differenza</b></li>');
  });
  return out.length ? '<h3 class="sd-tit">Quanto ci ho preso</h3><p class="sd-nota">Il tuo peso di oggi, senza gli sbalzi della bilancia, è ' + fmt(tr.v, 1) + ' kg.</p><ul class="sd-lista">' + out.join('') + '</ul>' : '';
}

/* ---------- dopo l'obiettivo ---------- */
/* obiettivo raggiunto con calorie scelte dall'utente: come tornare al mantenimento un po' alla volta. Solo un esempio: il piano
   lo cambia lui */
function dopoObiettivoHTML() {
  var E = state.E, T = E && E.today && E.today.target && E.today.target.v, R = E && E.base && E.base.ok ? E.base.R : null, dir = goalDir();
  if (!(T > 0) || !(R > 0)) return '';
  var h = '<p>Per restare a questo peso il tuo corpo consuma circa <b>' + kc(Math.round(R / 10) * 10) + '</b> al giorno.</p>', gap = R - T;
  if (Math.abs(gap) >= 120 && gap * dir < 0) {
    var passo = 150, sett = [], x = T;
    for (var i = 1; i <= 8 && Math.abs(R - x) > passo * 0.6; i++) { x += gap > 0 ? passo : -passo; if ((R - x) * gap < 0) x = R; sett.push('<li><span>Settimana ' + i + '</span><b>' + kc(Math.round(x / 10) * 10) + '</b></li>'); }
    h += '<p>Ci puoi arrivare un po’ alla volta, per esempio ' + (gap > 0 ? 'salendo' : 'scendendo') + ' di ' + passo + ' kcal a settimana:</p><ul class="sd-lista">' + sett.join('') + '</ul><p class="sd-nota">È solo un esempio: le calorie restano ' + kc(T) + ' finché non le cambi tu. ' + (gap > 0 ? 'Nei primi giorni la bilancia può salire di qualche etto: è acqua.' : '') + '</p>';
  }
  return h + '<button type="button" class="btn ghost fit small" data-profile-edit>Cambia le calorie</button>';
}

/* ---------- problemi registrati ---------- */
function renderProblemi() {
  var box = $('#problemi-box'), l = window.GJ_problemi ? GJ_problemi.lista() : []; if (!box) return;
  box.hidden = !l.length;
  $('#problemi-lista').innerHTML = l.slice(-8).reverse().map(function (x) { return '<li><span>' + esc(x.msg) + '<br><small>' + esc(fmtDay(x.at.slice(0, 10))) + (x.v ? ' · versione ' + esc(x.v) : '') + '</small></span></li>'; }).join('');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-problemi]');
  if (!b) { if (e.target.closest && e.target.closest('#tab-dati, .tab[data-tab="dati"]')) setTimeout(renderProblemi, 60); return; }
  if (b.dataset.problemi === 'svuota') { GJ_problemi.salva([]); renderProblemi(); return; }
  var t = GJ_problemi.lista().map(function (x) { return x.at + ' ' + x.v + '\n' + x.msg + '\n' + x.dove; }).join('\n\n');
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { b.textContent = 'Copiato'; }, function () {});
});

/* giorni attorno al ciclo segnato negli eventi: la bilancia conta meno, e lo dico */
function cicloNota() {
  var ev = (planDoc() || {}).events || []; if (!ev.some(function (e) { return e.kind === 'ciclo'; })) return '';
  return GJM.cicloDays({ memo: {}, events: ev })[todayStr()] ? '<span class="sd-nota" style="display:block">In questi giorni il ciclo può far salire un po’ la bilancia: per ora la conto meno.</span>' : '';
}
