/* ===================== misure e foto =====================
   Misure in centimetri in settings/misure ({v: {giorno: {vita, fianchi, …}}}): seguono l'account, il backup e il ripristino.
   Foto solo su questo dispositivo (archivio del browser), rimpicciolite: non vengono mai inviate da nessuna parte. */
var MIS = [['vita', 'Vita'], ['fianchi', 'Fianchi'], ['petto', 'Petto'], ['braccio', 'Braccio'], ['coscia', 'Coscia']], POSE = { davanti: 'Davanti', lato: 'Di lato', dietro: 'Dietro' };
state.mis = {}; state.misSel = 'vita';
function subscribeMisure(fail) { db.doc('settings/misure').onSnapshot(function (s) { var d = s.exists ? s.data() : null; state.mis = d && d.v && typeof d.v === 'object' ? d.v : {}; renderMisure(); }, fail); }
function misGiorni(k) { return Object.keys(state.mis).filter(function (d) { return GJM.date.valid(d) && (k ? +state.mis[d][k] > 0 : true); }).sort(); }
function misSalva(d, v) {
  var m = clone(state.mis); if (v) m[d] = v; else delete m[d];
  state.mis = m; renderMisure(); return saveDoc('settings/misure', { v: m });
}
/* linea semplice: punti {d, y}, etichette a sinistra e prima/ultima data sotto */
function miniLinea(svg, P, f) {
  var W = chartW(svg), H = W < 520 ? 170 : 230, m = { l: 48, r: 12, t: 12, b: 26 }, d0 = P[0].d, n = Math.max(1, diffDays(d0, P[P.length - 1].d)), ys = P.map(function (p) { return p.y; });
  var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = Math.max(0.6, (hi - lo) * 0.25); lo -= pad; hi += pad;
  var X = function (d) { return m.l + diffDays(d0, d) / n * (W - m.l - m.r); }, Y = function (v) { return m.t + (hi - v) / (hi - lo) * (H - m.t - m.b); };
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = '';
  [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1].forEach(function (v) { svg.appendChild(el('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'sd-griglia' })); svg.appendChild(el('text', { x: m.l - 7, y: Y(v) + 4, 'text-anchor': 'end', class: 'sd-asse' }, f(v))); });
  if (P.length > 1) svg.appendChild(el('polyline', { points: P.map(function (p) { return X(p.d).toFixed(1) + ',' + Y(p.y).toFixed(1); }).join(' '), class: 'sd-linea' }));
  P.forEach(function (p) { svg.appendChild(el('circle', { cx: X(p.d), cy: Y(p.y), r: 4, class: 'sd-oggi' })); });
  svg.appendChild(el('text', { x: m.l, y: H - 6, class: 'sd-asse' }, fmtShort(d0))); if (P.length > 1) svg.appendChild(el('text', { x: W - m.r, y: H - 6, 'text-anchor': 'end', class: 'sd-asse' }, fmtShort(P[P.length - 1].d)));
}
function renderMisure() {
  var box = $('#mis-body'); if (!box || !onScreen(box)) return;
  if (box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return; /* non cancello quello che stai scrivendo */
  var con = MIS.filter(function (x) { return misGiorni(x[0]).length; }), h = '';
  if (con.length) {
    if (!con.some(function (x) { return x[0] === state.misSel; })) state.misSel = con[0][0];
    var k = state.misSel, g = misGiorni(k), a = +state.mis[g[0]][k], b = +state.mis[g[g.length - 1]][k], df = Math.round((b - a) * 10) / 10, nome = con.filter(function (x) { return x[0] === k; })[0][1];
    h += '<div class="mis-chips" role="group" aria-label="Quale misura vedere">' + con.map(function (x) { return '<button type="button" data-mis="' + x[0] + '" aria-pressed="' + (x[0] === k) + '">' + x[1] + '</button>'; }).join('') + '</div>'
      + '<div class="mis-ora"><b>' + fmt(b, 1) + ' cm</b><span>' + nome + ' ' + ilD(g[g.length - 1]) + (g.length > 1 ? ' · ' + (df === 0 ? 'come il ' : sgn(df, 1) + ' cm dal ') + fmtDay(g[0]) : '') + '</span></div>'
      + (g.length > 1 ? '<svg id="mis-grafico" class="mis-grafico" role="img" aria-label="' + nome + ' nel tempo"></svg>' : '');
  } else h += '<p class="sd-nota">A volte la bilancia sta ferma ma il corpo cambia: misurare vita e fianchi una volta al mese lo fa vedere.</p>';
  h += '<details class="more" id="mis-form"' + (state.misOpen ? ' open' : '') + '><summary>' + (con.length ? 'Aggiungi o correggi una misura' : 'Aggiungi le misure') + '</summary><div class="in"><div class="mis-campi"><label class="f"><span>Giorno</span><input type="date" name="d" value="' + (state.misD || todayStr()) + '" max="' + todayStr() + '"></label>'
    + MIS.map(function (x) { var v = (state.mis[state.misD || todayStr()] || {})[x[0]]; return '<label class="f"><span>' + x[1] + ' (cm)</span><input type="text" inputmode="decimal" name="' + x[0] + '" value="' + (v > 0 ? String(v).replace('.', ',') : '') + '" placeholder="—" autocomplete="off"></label>'; }).join('')
    + '</div><p class="sd-nota">Compila solo quelle che ti interessano. Metro aderente senza stringere, sempre alla stessa ora.</p><div class="row"><button type="button" class="btn fit small" data-mis-salva>Salva le misure</button><span class="sd-nota" id="mis-msg" role="status"></span></div></div></details>';
  var tutti = misGiorni();
  if (tutti.length) h += '<details class="more"' + (state.misEl ? ' open' : '') + ' id="mis-elenco"><summary>Tutte le misure (' + tutti.length + ')</summary><div class="in"><ul class="sd-lista">' + tutti.slice().reverse().map(function (d) { return '<li><span><b>' + fmtDay(d) + '</b><br>' + MIS.filter(function (x) { return +state.mis[d][x[0]] > 0; }).map(function (x) { return x[1] + ' ' + fmt(+state.mis[d][x[0]], 1); }).join(' · ') + '</span><button type="button" class="linkbtn small" data-mis-togli="' + d + '" aria-label="Togli le misure del ' + fmtDay(d) + '">Togli</button></li>'; }).join('') + '</ul></div></details>';
  box.innerHTML = h;
  if ($('#mis-grafico')) miniLinea($('#mis-grafico'), misGiorni(state.misSel).map(function (d) { return { d: d, y: +state.mis[d][state.misSel] }; }), function (v) { return fmt(v, 1); });
  fotoRender();
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-mis],[data-mis-salva],[data-mis-togli]'); if (!b) return;
  if (b.dataset.mis) { state.misSel = b.dataset.mis; renderMisure(); return; }
  if (b.dataset.misTogli) { if (!confirm('Tolgo le misure del ' + fmtDay(b.dataset.misTogli) + '?')) return; misSalva(b.dataset.misTogli, null); return; }
  var f = $('#mis-form'), val = function (n) { return f.querySelector('[name="' + n + '"]').value.trim(); }, d = val('d'), v = {}, msg = $('#mis-msg'), male = null;
  if (!GJM.date.valid(d) || d > todayStr()) { msg.textContent = 'Scegli un giorno fino a oggi.'; return; }
  MIS.forEach(function (x) { var t = val(x[0]); if (!t) return; var n = n2(t); if (!(n >= 10 && n <= 300)) male = x[1]; else v[x[0]] = Math.round(n * 10) / 10; });
  if (male) { msg.textContent = male + ': scrivi i centimetri, per esempio 84,5.'; return; }
  if (!Object.keys(v).length && !state.mis[d]) { msg.textContent = 'Scrivi almeno una misura.'; return; }
  state.misOpen = false; state.misD = null; b.focus(); misSalva(d, Object.keys(v).length ? v : null);
});
document.addEventListener('change', function (e) {
  var i = e.target; if (!i.matches || !i.matches('#mis-form [name="d"]')) return;
  if (!GJM.date.valid(i.value)) return;
  state.misD = i.value; state.misOpen = true; i.blur(); renderMisure();
});

/* ---------- foto ---------- */
var FOTO = { db: null, url: [], lista: null, a: null, b: null };
function fotoDb() {
  return FOTO.db || (FOTO.db = new Promise(function (ok, no) {
    if (!window.indexedDB) return no(new Error('archivio non disponibile'));
    var r = indexedDB.open('gj-foto', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('foto', { keyPath: 'id' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { FOTO.db = null; no(r.error); };
  }));
}
function fotoTx(modo, fn) { return fotoDb().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('foto', modo), q = fn(t.objectStore('foto')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error || new Error('spazio finito')); }; }); }); }
/* ogni account vede solo le proprie, anche se il telefono è condiviso */
function fotoChi() { return window.GJ_user && GJ_user.uid || 'locale'; }
function fotoLeggi() { return fotoTx('readonly', function (s) { return s.getAll(); }).then(function (l) { return (l || []).filter(function (x) { return x.chi === fotoChi(); }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.id < b.id ? -1 : 1; }); }); }
async function fotoRiduci(file) {
  var img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { img = await new Promise(function (ok, no) { var i = new Image(), u = URL.createObjectURL(file); i.onload = function () { URL.revokeObjectURL(u); ok(i); }; i.onerror = function () { URL.revokeObjectURL(u); no(new Error('immagine non leggibile')); }; i.src = u; }); }
  var k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error('immagine non leggibile')); }, 'image/jpeg', 0.85); });
}
function fotoPeso(d) { var s = state.E && state.E.weight && state.E.weight.trend, w = state.days.get(d); return w && w.weight > 0 ? w.weight : s && s.byD && s.byD[d] > 0 ? s.byD[d] : null; }
async function fotoRender() {
  var box = $('#foto-body'); if (!box) return;
  try { FOTO.lista = await fotoLeggi(); } catch (e) { box.innerHTML = '<p class="sd-nota">Questo browser non permette di conservare foto.</p>'; return; }
  FOTO.url.forEach(function (u) { URL.revokeObjectURL(u); }); FOTO.url = [];
  var L = FOTO.lista, src = function (x) { var u = URL.createObjectURL(x.blob); FOTO.url.push(u); return u; }, alt = function (x) { return 'Foto ' + POSE[x.posa].toLowerCase() + ' del ' + fmtDay(x.d); }, by = function (id) { return L.filter(function (x) { return x.id === id; })[0]; }, h = '';
  if (L.length > 1) {
    var b = by(FOTO.b) || L[L.length - 1], pari = L.filter(function (x) { return x.posa === b.posa && x.id !== b.id; }), a = by(FOTO.a) && FOTO.a !== b.id ? by(FOTO.a) : pari[0] || L[0];
    var lato = function (x, k) { var w = fotoPeso(x.d); return '<figure><img src="' + src(x) + '" alt="' + alt(x) + '" loading="lazy"><figcaption><label class="f"><span class="sr-solo">' + (k === 'a' ? 'Prima foto' : 'Seconda foto') + '</span><select data-foto-lato="' + k + '">' + L.map(function (y) { return '<option value="' + y.id + '"' + (y.id === x.id ? ' selected' : '') + '>' + fmtShort(y.d) + ' ' + y.d.slice(0, 4) + ' · ' + POSE[y.posa].toLowerCase() + '</option>'; }).join('') + '</select></label>' + (w ? '<b>' + fmt(w, 1) + ' kg</b>' : '') + '</figcaption></figure>'; };
    h += '<div class="foto-due">' + lato(a, 'a') + lato(b, 'b') + '</div>';
  }
  h += L.length ? '<div class="foto-tutte">' + L.slice().reverse().map(function (x) { return '<div><img src="' + src(x) + '" alt="' + alt(x) + '" loading="lazy"><span>' + fmtShort(x.d) + '</span><button type="button" data-foto-togli="' + x.id + '" aria-label="Elimina: ' + alt(x) + '">✕</button></div>'; }).join('') + '</div>' : '<p class="sd-nota">Una foto al mese, stessa luce e stessa posizione: qui le metti a confronto.</p>';
  h += '<div class="mis-campi"><label class="f"><span>Giorno</span><input type="date" id="foto-d" value="' + todayStr() + '" max="' + todayStr() + '"></label><label class="f"><span>Posizione</span><select id="foto-p">' + Object.keys(POSE).map(function (k) { return '<option value="' + k + '"' + (FOTO.posa === k ? ' selected' : '') + '>' + POSE[k] + '</option>'; }).join('') + '</select></label></div>'
    + '<div class="row"><label class="btn fit small imp-pick">Aggiungi una foto<input type="file" id="foto-f" accept="image/*"></label>' + (L.length ? '<button type="button" class="btn ghost fit small" data-foto-copia>Salva una copia</button>' : '') + '<span class="sd-nota" id="foto-msg" role="status"></span></div>'
    + '<p class="sd-nota">Le foto restano solo su questo telefono: non vanno online e non entrano nel backup. Se cancelli l’app si perdono, quindi ogni tanto salva una copia.</p>';
  box.innerHTML = h;
}
document.addEventListener('change', async function (e) {
  var i = e.target; if (!i.matches) return;
  if (i.matches('[data-foto-lato]')) { FOTO[i.dataset.fotoLato] = i.value; fotoRender(); return; }
  if (i.id === 'foto-p') { FOTO.posa = i.value; return; }
  if (i.id !== 'foto-f' || !i.files || !i.files[0]) return;
  var msg = $('#foto-msg'), d = $('#foto-d').value, posa = $('#foto-p').value; if (!GJM.date.valid(d) || d > todayStr()) d = todayStr();
  msg.textContent = 'Preparo la foto…';
  try {
    var blob = await fotoRiduci(i.files[0]);
    await fotoTx('readwrite', function (s) { return s.put({ id: newId('foto'), chi: fotoChi(), d: d, posa: posa, blob: blob }); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    FOTO.posa = posa; await fotoRender();
  } catch (x) { msg.textContent = 'Non riesco a salvarla: ' + (x && x.message || x) + '.'; }
});
document.addEventListener('click', async function (e) {
  var b = e.target.closest && e.target.closest('[data-foto-togli],[data-foto-copia]'); if (!b) return;
  if (b.dataset.fotoTogli) {
    if (!confirm('Elimino questa foto? Non si può recuperare.')) return;
    await fotoTx('readwrite', function (s) { return s.delete(b.dataset.fotoTogli); }); fotoRender(); return;
  }
  var L = FOTO.lista || [], file = []; for (var i = 0; i < L.length; i++) file.push(new File([L[i].blob], 'gymjourney-' + L[i].d + '-' + L[i].posa + '-' + (i + 1) + '.jpg', { type: 'image/jpeg' }));
  /* sul telefono si apre la condivisione («Salva immagini»); sul computer un unico file zip */
  try { if (navigator.canShare && navigator.canShare({ files: file }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: file }); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
  var u = URL.createObjectURL(await zipSemplice(file)), a = document.createElement('a'); a.href = u; a.download = 'gymjourney-foto-' + todayStr() + '.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
});
/* zip senza compressione (le foto sono già compresse) */
async function zipSemplice(file) {
  var T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  var parti = [], indice = [], off = 0, le = function (v, b) { var o = []; for (var i = 0; i < b; i++) o.push((v >>> (8 * i)) & 255); return o; };
  for (var i = 0; i < file.length; i++) {
    var d = new Uint8Array(await file[i].arrayBuffer()), nome = new TextEncoder().encode(file[i].name), crc = 0xFFFFFFFF; for (var j = 0; j < d.length; j++) crc = T[(crc ^ d[j]) & 255] ^ (crc >>> 8); crc = (crc ^ 0xFFFFFFFF) >>> 0;
    var testa = [].concat(le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(d.length, 4), le(d.length, 4), le(nome.length, 2), le(0, 2));
    parti.push(new Uint8Array([0x50, 0x4B, 3, 4].concat(testa)), nome, d); indice.push(new Uint8Array([0x50, 0x4B, 1, 2].concat(le(20, 2), testa, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4))), nome); off += 30 + nome.length + d.length;
  }
  var dim = indice.reduce(function (s, x) { return s + x.length; }, 0);
  return new Blob(parti.concat(indice, [new Uint8Array([0x50, 0x4B, 5, 6].concat(le(0, 2), le(0, 2), le(file.length, 2), le(file.length, 2), le(dim, 4), le(off, 4), le(0, 2)))]), { type: 'application/zip' });
}
