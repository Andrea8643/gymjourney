/* ===================== lista della spesa =====================
   Scegli le ricette e quante porzioni: gli ingredienti uguali si sommano. Sta in settings/spesa, quindi la vedi anche dal computer. */
state.spesa = { ric: {}, fatte: {}, extra: [] };
var SP_UNITA = { g: 'g gr grammi grammo', kg: 'kg chilo chili', ml: 'ml', cl: 'cl', l: 'l lt litro litri', cucchiai: 'cucchiaio cucchiai', cucchiaini: 'cucchiaino cucchiaini', fette: 'fetta fette', spicchi: 'spicchio spicchi', pizzichi: 'pizzico pizzichi', pezzi: 'pz pezzo pezzi', scatolette: 'scatoletta scatolette', vasetti: 'vasetto vasetti', tazze: 'tazza tazze', bicchieri: 'bicchiere bicchieri', confezioni: 'confezione confezioni' };
var SP_UNO = { cucchiai: 'cucchiaio', cucchiaini: 'cucchiaino', fette: 'fetta', spicchi: 'spicchio', pizzichi: 'pizzico', pezzi: 'pezzo', scatolette: 'scatoletta', vasetti: 'vasetto', tazze: 'tazza', bicchieri: 'bicchiere', confezioni: 'confezione' };
var SP_DI = {}; Object.keys(SP_UNITA).forEach(function (k) { SP_UNITA[k].split(' ').forEach(function (x) { SP_DI[x] = k; }); });
function subscribeSpesa(fail) { db.doc('settings/spesa').onSnapshot(function (s) { var d = s.exists ? s.data() : {}; state.spesa = { ric: d.ric || {}, fatte: d.fatte || {}, extra: Array.isArray(d.extra) ? d.extra : [] }; renderSpesa(); }, fail); }
/* «200 g di riso», «riso 200 g», «1/2 cipolla», «2 uova», «sale q.b.» */
function spLeggi(t) {
  t = String(t || '').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/\s+/g, ' ').trim();
  var U = Object.keys(SP_DI).sort(function (a, b) { return b.length - a.length; }).join('|'), N = '(\\d+(?:[.,]\\d+)?(?:\\/\\d+)?)', num1 = function (x) { var p = x.replace(',', '.').split('/'); return p[1] ? p[0] / p[1] : +p[0]; };
  var a = new RegExp('^' + N + '\\s*(?:(' + U + ')\\b\\.?)?\\s*(?:di |d’|d\')?(.+)$', 'i').exec(t), b = a ? null : new RegExp('^(.+?)[\\s:,(-]+' + N + '\\s*(' + U + ')\\b\\.?\\)?$', 'i').exec(t);
  if (a) return { n: num1(a[1]), u: a[2] ? SP_DI[a[2].toLowerCase()] : '', nome: a[3].trim() };
  if (b) return { n: num1(b[2]), u: SP_DI[b[3].toLowerCase()], nome: b[1].trim() };
  return { n: null, u: '', nome: t };
}
function spLista() {
  var M = {}, K = { kg: ['g', 1000], l: ['ml', 1000], cl: ['ml', 10] };
  Object.keys(state.spesa.ric).forEach(function (id) {
    var r = state.recipes.get(id), por = +state.spesa.ric[id]; if (!r || !(por > 0)) return;
    var k = por / Math.max(1, recipeServings(r));
    (r.ingredients || []).forEach(function (t) {
      var x = spLeggi(t), c = K[x.u]; if (c) { x.u = c[0]; x.n *= c[1]; }
      var key = x.nome.toLowerCase().replace(/[.;]+$/, '') + '|' + x.u + (x.n == null ? '|-' : ''), o = M[key] || (M[key] = { key: key, nome: x.nome, u: x.u, n: x.n == null ? null : 0 });
      if (x.n != null) o.n += x.n * k;
    });
  });
  state.spesa.extra.forEach(function (t, i) { M['+' + i + t] = { key: '+' + t, nome: t, u: '', n: null, extra: i }; });
  return Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return a.nome.toLowerCase() < b.nome.toLowerCase() ? -1 : 1; });
}
function spQuanto(o) {
  if (o.n == null) return '';
  if (o.u === 'g' || o.u === 'ml') return o.n >= 1000 ? fmt(o.n / 1000, 2).replace(/,?0+$/, '') + (o.u === 'g' ? ' kg' : ' l') : fmt(Math.ceil(o.n), 0) + ' ' + o.u;
  var n = Math.round(o.n * 10) / 10;
  return fmt(n, n % 1 ? 1 : 0) + (o.u ? ' ' + (n > 1 ? o.u : SP_UNO[o.u] || o.u) : '');
}
function spSalva() { renderSpesa(); clearTimeout(state.spT); state.spT = setTimeout(function () { saveDoc('settings/spesa', state.spesa); }, 700); }
function renderSpesa() {
  var box = $('#spesa-body'); if (!box || !onScreen(box)) return;
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text') return;
  var R = Array.from(state.recipes.entries()).filter(function (e) { return (e[1].ingredients || []).length; }).sort(function (a, b) { return String(a[1].name).localeCompare(b[1].name, 'it'); }), L = spLista(), fatte = L.filter(function (o) { return state.spesa.fatte[o.key]; }).length, nR = Object.keys(state.spesa.ric).filter(function (id) { return state.recipes.has(id); }).length;
  $('#spesa-n').textContent = L.length ? L.length - fatte + (L.length - fatte === 1 ? ' cosa' : ' cose') + ' da comprare' : 'Dalle tue ricette';
  var h = R.length ? '<h3 class="sd-tit">Che cosa cucini</h3><ul class="sd-lista">' + R.map(function (e) { var n = +state.spesa.ric[e[0]] || 0; return '<li><span>' + esc(e[1].name) + '</span><span class="sp-por"><button type="button" data-sp-meno="' + esc(e[0]) + '" aria-label="Una porzione in meno: ' + esc(e[1].name) + '"' + (n ? '' : ' disabled') + '>−</button><b>' + (n || 0) + '</b><button type="button" data-sp-piu="' + esc(e[0]) + '" aria-label="Una porzione in più: ' + esc(e[1].name) + '">+</button></span></li>'; }).join('') + '</ul>'
    : '<p class="sd-nota">Aggiungi una ricetta con i suoi ingredienti: qui li ritrovi già sommati.</p>';
  if (L.length) h += '<h3 class="sd-tit">Da comprare</h3><ul class="sp-lista">' + L.map(function (o) { var ok = !!state.spesa.fatte[o.key], q = spQuanto(o); return '<li' + (ok ? ' class="fatta"' : '') + '><label><input type="checkbox" data-sp-fatta="' + esc(o.key) + '"' + (ok ? ' checked' : '') + '><span>' + esc(o.nome) + '</span>' + (q ? '<b>' + esc(q) + '</b>' : '') + '</label>' + (o.extra != null ? '<button type="button" data-sp-via="' + o.extra + '" aria-label="Togli ' + esc(o.nome) + '">✕</button>' : '') + '</li>'; }).join('') + '</ul>';
  h += '<div class="row" style="align-items:end"><label class="f" style="flex:1 1 180px"><span>Aggiungi altro</span><input type="text" id="sp-extra" maxlength="60" placeholder="es. Caffè" enterkeyhint="done"></label><button type="button" class="btn ghost fit small" data-sp-extra>Aggiungi</button></div>'
    + (L.length ? '<div class="row"><button type="button" class="btn fit small" data-sp-manda>Condividi la lista</button><button type="button" class="btn ghost fit small" data-sp-svuota>Svuota</button><span class="sd-nota" id="sp-msg" role="status"></span></div>' : '');
  box.innerHTML = h;
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-sp-piu],[data-sp-meno],[data-sp-extra],[data-sp-via],[data-sp-manda],[data-sp-svuota]'); if (!b) return;
  var s = state.spesa, d = b.dataset, id = d.spPiu || d.spMeno;
  if (id) {
    var r = state.recipes.get(id), n = +s.ric[id] || 0; if (!r) return;
    /* il primo tocco mette la ricetta intera, poi si va di una porzione */
    n = d.spPiu ? n ? Math.min(60, n + 1) : Math.max(1, Math.round(recipeServings(r))) : n - 1; if (n > 0) s.ric[id] = n; else delete s.ric[id];
    spSalva(); var q = $('#spesa-body').querySelector('[data-sp-' + (d.spPiu ? 'piu' : 'meno') + '="' + CSS.escape(id) + '"]'); if (q) q.focus({ preventScroll: true }); return;
  }
  if ('spExtra' in d) { var t = $('#sp-extra').value.trim(); if (!t) return; $('#sp-extra').value = ''; b.focus(); s.extra = s.extra.concat([t.slice(0, 60)]).slice(-60); spSalva(); return; }
  if (d.spVia) { s.extra = s.extra.filter(function (x, i) { return i !== +d.spVia; }); spSalva(); return; }
  if ('spSvuota' in d) { if (!confirm('Svuoto la lista della spesa?')) return; state.spesa = { ric: {}, fatte: {}, extra: [] }; spSalva(); return; }
  var testo = 'Lista della spesa\n' + spLista().filter(function (o) { return !s.fatte[o.key]; }).map(function (o) { var q = spQuanto(o); return '• ' + o.nome + (q ? ': ' + q : ''); }).join('\n');
  if (navigator.share) { navigator.share({ text: testo }).catch(function () {}); return; }
  if (navigator.clipboard) navigator.clipboard.writeText(testo).then(function () { $('#sp-msg').textContent = 'Copiata: incollala dove vuoi.'; }, function () {});
});
document.addEventListener('change', function (e) {
  var k = e.target.dataset && e.target.dataset.spFatta; if (k == null) return;
  if (e.target.checked) state.spesa.fatte[k] = 1; else delete state.spesa.fatte[k]; spSalva();
});
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'sp-extra') { e.preventDefault(); document.querySelector('[data-sp-extra]').click(); } });
document.addEventListener('toggle', function (e) { if (e.target.id === 'spesa-box' && e.target.open) renderSpesa(); }, true);
