/* ===================== Profilo: chi sei, il piano, il percorso =====================
   Quattro voci. Piano: i numeri di adesso e, per ognuno, chi l'ha deciso. Percorso: peso, costanza, missioni e traguardi (prima stavano
   anche in Amici, con lo stesso nome: ora c'è un posto solo). Avvisi: le cose da fare. Impostazioni: ogni riga dice il valore di adesso. */
var PR_IC = {
  obiettivo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
  calorie: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z"/>',
  passi: '<path d="M8 3c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z"/>',
  macro: '<circle cx="12" cy="12" r="8"/><path d="M12 12V4M12 12l6.9 4M12 12l-6.9 4"/>',
  consumo: '<path d="M13 3 5.500 13.500H11L10 21l8-11h-5.600z"/>',
  arrivo: '<path d="M6 21V4M6 4.500h12l-2.300 4 2.300 4H6"/>',
  peso: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.300 10.800a4.700 4.700 0 0 1 7.400 0M12 10.500l1.700-2.200"/>',
  seduta: '<path d="M6.500 6.500v11M17.500 6.500v11M3.200 9.200v5.600M20.800 9.200v5.600M6.500 12h11"/>',
  diario: '<path d="M7.500 4H18v16H7.500A2.500 2.500 0 0 1 5 17.500v-11A2.500 2.500 0 0 1 7.500 4zM9 11.800l2.200 2.200 3.800-4.200"/>',
  tu: '<circle cx="12" cy="8.300" r="3.800"/><path d="M4.700 20c1-3.700 3.800-5.600 7.300-5.600s6.300 1.900 7.300 5.600"/>',
  app: '<rect x="5" y="3.500" width="14" height="17" rx="3"/><path d="M8.500 8h7M8.500 12.300h.01M12 12.300h.01M15.500 12.300h.01M8.500 16.300h.01M12 16.300h.01M15.500 16.300h.01"/>',
  foto: '<path d="M4 9a2 2 0 0 1 2-2h1.600L9 5h6l1.400 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.200"/>',
  missioni: '<path d="M10 6h10M10 12h10M10 18h10M4 6l1.300 1.300L7.500 5M4 12l1.300 1.300L7.500 11M4 18l1.300 1.300L7.500 17"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M8 3v4M16 3v4M4 10.500h16M8.500 14.500h3M8.500 17h6"/>',
  record: '<path d="M13.500 3 5.500 13.500h5.700L10 21l8.500-11h-6z"/>',
  serie: '<path d="M10 14.200a4 4 0 0 0 5.900.4l2.900-2.900a4 4 0 0 0-5.700-5.700L12 7.100"/><path d="M14 9.800a4 4 0 0 0-5.900-.4l-2.900 2.900a4 4 0 0 0 5.700 5.700l1.100-1.100"/>',
  coppa: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.500H4.700c0 3 1.300 4.700 3.700 5.100M16 5.500h3.300c0 3-1.300 4.700-3.700 5.100M12 13v3.500M8.500 20h7M9.700 20c0-2 .8-3.500 2.300-3.500s2.300 1.500 2.300 3.500"/>',
  lavoro: '<rect x="3.500" y="7.500" width="17" height="12" rx="2.500"/><path d="M8.500 7.500V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.500M3.500 12.500h17"/>',
  eventi: '<path d="M6 6h12a2 2 0 0 1 2 2v9.500a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM4 10.500h16M8.500 4v3.500M15.500 4v3.500"/>',
  integratori: '<path d="M10.300 20.200a4.600 4.600 0 0 1-6.500-6.500l9.900-9.900a4.600 4.600 0 0 1 6.500 6.500zM8.700 8.800l6.500 6.500"/>',
  aspetto: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
  campana: '<path d="M6 9.500a6 6 0 0 1 12 0c0 5.500 2.300 6.500 2.300 6.500H3.700S6 15 6 9.500M10 19.500a2.100 2.100 0 0 0 4 0"/>',
  carica: '<path d="M12 15.500V4M7.500 8.500 12 4l4.500 4.500M5 15v3.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V15"/>',
  copia: '<path d="M12 3.500l7 2.700v5c0 4.700-2.900 7.600-7 9.300-4.100-1.700-7-4.600-7-9.300v-5zM9 11.800l2.200 2.200 3.800-4.200"/>',
  account: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="10" r="2.700"/><path d="M6.700 18.400c.9-2.400 2.800-3.700 5.300-3.700s4.400 1.300 5.300 3.700"/>',
  aiuto: '<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.500a2.500 2.500 0 1 1 3.700 2.200c-.9.500-1.300 1-1.300 2M12 16.500h.01"/>',
  archivio: '<rect x="3.500" y="4.500" width="17" height="4.500" rx="1.500"/><path d="M5 9v8.500a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  storia: '<path d="M4.500 12a7.500 7.500 0 1 0 2.200-5.300M4.500 4v4.200h4.200M12 8v4.300l2.800 1.700"/>',
  luna: '<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z"/>',
  lucchetto: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  spunta: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  avviso: '<path d="M12 4 3.500 19h17zM12 10v4M12 16.500h.01"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>',
  occhio: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  amici: '<path d="M9 11.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM3 19c.6-3.200 2.900-5 6-5s5.400 1.800 6 5M16 11.300a2.800 2.800 0 1 0-1-5.400M17.200 14.200c2 .5 3.300 2 3.800 4.400"/>',
  sole: '<circle cx="12" cy="12" r="3.800"/><path d="M12 3v2.200M12 18.800V21M3 12h2.200M18.800 12H21M5.600 5.600l1.600 1.600M16.800 16.800l1.600 1.600M18.400 5.600l-1.600 1.600M7.200 16.800l-1.600 1.600"/>',
  aereo: '<path d="M10.500 13.500 4 11.500l1.500-1.500 6 .5L16 6c1-1 2.700-1.300 3.300-.7s.3 2.300-.7 3.300L14.200 13l.5 6-1.500 1.500-2.700-7z"/>',
  termometro: '<path d="M14 13.500V6a2.500 2.500 0 0 0-5 0v7.500a4.300 4.300 0 1 0 5 0zM11.500 9v7.500"/>',
  cerotto: '<rect x="2.500" y="8" width="19" height="8" rx="4" transform="rotate(-40 12 12)"/><path d="M11 11.200h.01M13 12.800h.01"/>',
  riparti: '<path d="M8 5.500v13l10.500-6.500z"/>',
  orologio: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  posate: '<path d="M7 3.500V8a2.500 2.500 0 0 0 5 0V3.500M9.500 3.500V20.500M16.500 20.500V3.500c-2 1.300-3 3.600-3 6.500 0 1.700.9 2.700 3 2.700"/>',
  matita: '<path d="M4.500 19.500l1-4.200L16 4.800a1.900 1.900 0 0 1 2.700 0l.5.5a1.900 1.900 0 0 1 0 2.700L8.700 18.500zM14 7l3 3"/>',
  goccia: '<path d="M12 3.500c3.500 4.200 6.100 7.300 6.100 10.700a6.100 6.100 0 0 1-12.200 0c0-3.400 2.600-6.500 6.100-10.700z"/>',
  sedia: '<path d="M7 3.500v9h9.500M7 12.500V20.500M16.500 12.500v8M9.500 8.500h5"/>',
  piedi: '<circle cx="12" cy="4.800" r="1.900"/><path d="M12 8.500v6M8.500 10.500 12 8.500l3.500 2M9.500 20.500l2.500-6 2.500 6"/>',
  attrezzi: '<path d="M14.500 6.500a4 4 0 0 0 5 5L11 20a2.500 2.500 0 0 1-3.500-3.500zM14.500 6.500l3-3a4 4 0 0 0-5.500 4.500M4 4l5 5"/>',
  pesi: '<path d="M4.500 13.500 6.500 7h11l2 6.500V19h-15zM4.500 13.500h15M9 7a3 3 0 0 1 6 0"/>',
  giu: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  su: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  pari: '<path d="M5 9h14M5 15h14"/>',
  meta: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  boh: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 12h.01M12 12h.01M15.500 12h.01"/>'
};
function prSvg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PR_IC[k] + '</svg>'; }
function prIc(k, c) { return '<i class="pr-ic"' + (c ? ' style="--icona:' + c + '"' : '') + ' aria-hidden="true">' + prSvg(k) + '</i>'; }
/* una riga che si tocca: che cos'è, il valore di adesso, una frase corta */
function prRiga(r) { return '<button type="button" class="pr-r' + (r.vuoto ? ' is-vuota' : '') + '"' + r.a + '>' + prIc(r.ic, r.c) + '<span><small>' + r.k + '</small><b>' + r.v + '</b>' + (r.s ? '<em>' + r.s + '</em>' : '') + '</span><u aria-hidden="true">›</u></button>'; }

/* ---------- pezzi dei moduli ---------- */
function pfSection(title, copy, body) { return '<fieldset class="pf-fieldset"><legend>' + title + '</legend>' + (copy ? '<p class="pf-section-copy">' + copy + '</p>' : '') + body + '</fieldset>'; }
function pfField(title, control, hint) { return '<label class="f"><span>' + title + '</span>' + control + (hint ? '<small class="muted">' + hint + '</small>' : '') + '</label>'; }
function pfMore(title, body, open) { return '<details class="more pf-more" data-ib-keep' + (open ? ' open' : '') + '><summary>' + title + '</summary><div class="in">' + body + '</div></details>'; }
function profilePhase(k) { return { cut: 'Dimagrimento', surplus: 'Aumento di peso', mantenimento: 'Mantenimento' }[k] || lb('fase', k); }

/* ---------- il piano: ogni numero con chi l'ha deciso ---------- */
function pianoObiettivo(g) {
  var kg = g.goalWeight > 0 ? fmt(g.goalWeight, 1) + ' kg' : '';
  return g.phase === 'cut' ? kg ? 'Scendere a ' + kg : 'Dimagrire' : g.phase === 'surplus' ? kg ? 'Salire a ' + kg : 'Aumentare di peso' : kg ? 'Restare intorno a ' + kg : 'Mantenere il peso';
}
function pianoPassi(v) {
  var s = v.steps || {}, h = v.habits || {};
  if (s.min > 0) return { v: s.max > s.min ? 'Fra ' + fmt(s.min, 0) + ' e ' + fmt(s.max, 0) + ' al giorno' : 'Almeno ' + fmt(s.min, 0) + ' al giorno' };
  if (h.steps > 0) return { v: 'Circa ' + fmt(h.steps, 0) + ' al giorno', s: 'Quelli che fai di solito.' };
  return { v: 'Nessun obiettivo', s: 'Tocca per metterne uno.', vuoto: true };
}
function pianoArrivo(g) {
  var f = state.E && state.E.forecast, dir = g.phase === 'cut' ? -1 : g.phase === 'surplus' ? 1 : 0; if (!dir || !(g.goalWeight > 0)) return null;
  if (f && f.done) return { v: 'Ci sei già', s: 'Il tuo peso ha raggiunto l’obiettivo.' };
  var a = f && !f.none && f.plan, d = a && a.central; if (!d) return f && !f.none ? { v: 'Così non ci arrivi', s: 'Con queste calorie il peso non va verso l’obiettivo.' } : { v: 'Ancora non si può dire', s: 'Servono pesate recenti.', vuoto: true };
  return { v: cap(fmtDay(d)), s: g.endDate ? (d > g.endDate ? 'Dopo ' + ilD(g.endDate) + ', la data che volevi.' : 'In tempo per ' + ilD(g.endDate) + '.') : 'Se segui il piano ogni giorno.' };
}
function pianoFatti() {
  var v = activeVersion(); if (!v) return null;
  var E = state.E, z = E && E.plan && E.plan.active || v.resolved || {}, g = v.goal || {}, k = v.kcal || {}, m = v.macros || {}, tm = (v.tdee || {}).mode, tu = [], app = [];
  var man = k.mode === 'manuale', rg = man && k.manual && k.manual.range, R = E && E.base && E.base.ok ? E.base.R : null, kcal = z.kcal, due = (v.days || {}).mode === 'allenamento_riposo';
  tu.push({ ic: 'obiettivo', c: '#E0567C', k: 'Obiettivo', v: pianoObiettivo(g), s: g.endDate ? 'Vorresti farcela entro ' + ilD(g.endDate) + '.' : '', a: ' data-profile-edit="0"' });
  (man ? tu : app).push({ ic: 'calorie', c: '#E80E48', k: 'Calorie', v: rg && rg[0] > 0 && rg[1] > 0 ? 'Fra ' + fmt(rg[0], 0) + ' e ' + fmt(rg[1], 0) + ' kcal al giorno' : kcal != null ? kc(kcal) + ' al giorno' : 'Da completare', vuoto: kcal == null, a: ' data-profile-edit="1"',
    s: (man ? k.manual && k.manual.origin === 'professionista' ? 'Le ha decise un professionista: l’app non le cambia.' : 'L’app non le cambia mai.' : k.update === 'automatico' ? 'Si aggiornano da sole, al massimo una volta a settimana.' : 'Prima di cambiarle te lo chiede.') + (due ? ' Un po’ di più nei giorni di allenamento.' : '') });
  /* i macro: tutti tuoi, tutti dell'app, o divisi */
  var N = { p: 'proteine', c: 'carboidrati', f: 'grassi' }, nomi = function (l) { return cap(l.map(function (x) { return N[x]; }).join(', ').replace(/, ([^,]*)$/, ' e $1')); }, val = function (l) { return l.map(function (x) { return z[x] != null ? fmt(z[x], 0) : '—'; }).join(' · ') + ' g'; };
  var miei = m.mode === 'manuale' ? ['p', 'c', 'f'] : m.mode === 'ibrido' ? ['p', 'c', 'f'].filter(function (x) { return (m[x] || {}).locked; }) : [], suoi = ['p', 'c', 'f'].filter(function (x) { return miei.indexOf(x) < 0; });
  var pro = E && E.revision && E.revision.kind === 'proposta' && E.revision.candidate && !proposalDismissed(E);
  if (miei.length) tu.push({ ic: 'macro', c: '#1FA55A', k: nomi(miei), v: val(miei), s: 'L’app non ' + (miei.length > 1 ? 'li' : 'le') + ' cambia mai.', a: ' data-profile-edit="2"' });
  if (suoi.length) app.push({ ic: 'macro', c: '#1FA55A', k: nomi(suoi), v: val(suoi), s: pro ? 'C’è un aggiornamento da vedere.' : 'Li divide dentro ' + (man ? 'le tue ' : 'le ') + (kcal != null ? kc(kcal) : 'calorie') + '.', a: pro ? ' data-profile-view="notices"' : ' data-profile-edit="2"' });
  tu.push(Object.assign({ ic: 'passi', c: '#0FA3C2', k: 'Passi', a: ' data-profile-edit="2"' }, pianoPassi(v)));
  var d = R != null && kcal != null ? R - kcal : null, dice = d == null ? '' : Math.abs(d) < 50 ? 'Ne mangi altrettante: il peso resta uguale.' : 'Ne mangi ' + fmt(Math.abs(d), 0) + (d > 0 ? ' in meno: il peso scende.' : ' in più: il peso sale.');
  (tm === 'manuale_fisso' ? tu : app).push({ ic: 'consumo', c: '#D69A00', k: 'Quante calorie consumi', v: R != null ? kc(R) + ' al giorno' : 'Ancora non si può dire', vuoto: R == null, s: R == null ? 'Servono più giorni di diario e di peso.' : tm === 'manuale_fisso' ? 'Numero tuo: l’app non lo corregge. ' + dice : dice, a: ' data-goview="calorie"' });
  var ar = pianoArrivo(g); if (ar) app.push(Object.assign({ ic: 'arrivo', c: '#6664E8', k: 'Quando arrivi a ' + fmt(g.goalWeight, 1) + ' kg', a: ' data-goview="peso"' }, ar));
  return { v: v, g: g, z: z, tu: tu, app: app, man: man, mm: miei.length === 3 ? 'tu' : miei.length ? 'due' : 'app' };
}
/* le calorie del giorno divise fra i tre macro: gli stessi colori di Oggi */
function pianoTorta(z) {
  var P = [['p', HEX.prot, 4], ['c', HEX.carb, 4], ['f', HEX.fat, 9]], tot = P.reduce(function (s, x) { return s + (z[x[0]] > 0 ? z[x[0]] * x[2] : 0); }, 0), a = 0, h = '<circle class="pr-binario" cx="60" cy="60" r="51"/>', V = 6.4;
  if (tot > 0) P.forEach(function (x) { var q = (z[x[0]] || 0) * x[2] / tot * 100; if (q > 0) h += '<circle cx="60" cy="60" r="51" pathLength="100" stroke="' + x[1] + '" stroke-dasharray="' + Math.max(0.1, q - V).toFixed(1) + ' 200" stroke-dashoffset="' + (-(a + V / 2)).toFixed(1) + '"/>'; a += q; });
  else h += '<circle cx="60" cy="60" r="51" stroke="' + HEX.kcal + '"/>';
  return '<svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)" fill="none" stroke-width="12" stroke-linecap="round">' + h + '</g></svg>';
}
function planNowHTML() {
  var F = pianoFatti(), poi = planVersions().filter(function (x) { return x.status === 'attiva' && x.from > todayStr(); }).sort(function (a, b) { return a.from < b.from ? -1 : 1; })[0];
  if (!F) return '<section class="panel pr-c pr-manca">' + prIc('obiettivo') + '<h2>' + (poi ? 'Il tuo piano parte ' + ilD(poi.from) : 'Non hai un piano attivo') + '</h2><p>' + (poi ? 'Fino ad allora l’app non ha obiettivi da darti.' : 'Impostalo in due minuti. Poi ogni giorno sai:') + '</p>'
    + (poi ? '' : '<ul><li>' + prIc('calorie', '#E80E48') + 'quante calorie e macro mangiare</li><li>' + prIc('arrivo', '#6664E8') + 'quando arrivi al tuo peso</li><li>' + prIc('consumo', '#D69A00') + 'quante calorie consumi davvero</li></ul>')
    + '<button type="button" class="btn" data-profile-edit="0">' + (poi ? 'Fallo partire prima' : 'Imposta il piano') + '</button></section>';
  var z = F.z, mac = [['p', 'Proteine', HEX.prot], ['c', 'Carboidrati', HEX.carb], ['f', 'Grassi', HEX.fat]];
  var h = '<section class="panel pr-c pr-piano"><header class="pr-h">' + prIc('obiettivo', '#E80E48') + '<h2>Il mio piano</h2><span class="pr-stato"><i aria-hidden="true"></i>Attivo ' + alD('dal', F.v.from) + '</span></header>'
    + '<div class="pr-oggi"><div class="pr-torta">' + pianoTorta(z) + '<p><b>' + (z.kcal != null ? fmt(z.kcal, 0) : '—') + '</b><small>kcal al giorno</small></p></div><div class="pr-lato"><ul class="pr-mac">'
    + mac.map(function (x) { return '<li style="--c:' + x[2] + '"><i aria-hidden="true"></i><span>' + x[1] + '</span><b>' + (z[x[0]] != null ? fmt(z[x[0]], 0) : '—') + '<small> g</small></b></li>'; }).join('') + '</ul></div></div>';
  h += '<div class="pr-due"><section class="pr-g is-tu"><h3>' + prSvg('tu') + 'Hai scelto tu</h3><div class="pr-righe">' + F.tu.map(prRiga).join('') + '</div></section><section class="pr-g is-app"><h3>' + prSvg('app') + 'Calcola l’app</h3><div class="pr-righe">' + F.app.map(prRiga).join('') + '</div></section></div>';
  var fr = state.E && state.E.plan && state.E.plan.fresh; if (fr && fr.errors && fr.errors.length) h += '<p class="p2-warn">Da rivedere: ' + esc(fr.errors.map(function (e) { return pedMsg(e.msg, e.code); }).join('; ')) + '. Il piano resta attivo.</p>';
  if (poi) h += '<p class="pr-nota">' + cap(alD('dal', poi.from)) + ' parte un piano nuovo.</p>';
  return h + '<div class="pr-fine"><button type="button" class="btn" data-profile-edit="0">Modifica il piano</button>' + (planVersions().length > 1 ? '<button type="button" class="btn ghost" data-profile-open="storia">Piani di prima</button>' : '') + '</div></section>';
}

/* ---------- chi sei: sempre in cima al Profilo ---------- */
function profileGameData() {
  var A = window.GJGameAPI, C = window.GJGame, t = todayStr(), p = null; try { p = A && A.stats ? A.stats() : null; } catch (e) {}
  if (!p && C && C.personal) { var rows = {}; state.days.forEach(function (v, k) { rows[k] = v; }); try { p = C.personal(C.reconcile({}, rows, t, true), t); } catch (e) {} }
  return p;
}
function livelloTitolo(p) { var t = ''; ((window.GJGame || {}).REWARDS || []).forEach(function (r) { if (r.at && (p.record || 0) >= r.at) t = r.title; }); return t; }
function fotoHTML(nome) { return '<button type="button" class="pr-foto" data-photo aria-label="' + (state.avatar ? 'Cambia' : 'Aggiungi') + ' la foto del profilo"><span>' + avatarHTML(nome) + '</span><i aria-hidden="true">' + prSvg('foto') + '</i></button>'; }
function renderProfileIdentity() {
  var box = $('#pr-chi'); if (!box || !onScreen(box)) return;
  var v = activeVersion(), nome = (profileDoc().name || S().name || 'Il tuo profilo').trim(), p = profileGameData(), liv = p && window.GJGame && GJGame.levelBounds ? GJGame.levelBounds(Math.max(0, p.xp || 0)).level : 1;
  var h = fotoHTML(nome) + '<div class="pr-nome"><b class="pe-name">' + esc(nome) + '</b><span>' + (v ? esc(profilePhase((v.goal || {}).phase || 'mantenimento')) : 'Nessun piano attivo') + '</span></div>'
    + '<button type="button" class="pr-liv" data-profile-view="journey" aria-label="Livello ' + liv + ': apri il percorso"><b>' + liv + '</b><small>livello</small></button>' + (state.photoMsg ? '<p class="pr-foto-msg" role="status">' + esc(state.photoMsg) + '</p>' : '');
  if (box._h !== h) { box._h = h; box.innerHTML = h; }
  var f = $('#im-foto'); if (f) { var hf = fotoFormHTML(); if (f._h !== hf) { f._h = hf; f.innerHTML = hf; } }
  if (ProfileUX.view === 'journey') renderPercorso();
}

/* ---------- il percorso ---------- */
function percorsoPesoHTML() {
  var v = activeVersion(), g = v && v.goal || {}, p = profileDoc(), da = g.startDate || v && v.from, t = todayStr(), lw = null, now = null; try { now = weightNow(); } catch (e) {}
  state.days.forEach(function (x, d) { if (d <= t && x && x.weight > 0 && (!lw || d > lw.d)) lw = { d: d, w: x.weight }; });
  var ora = now && now.w != null ? now.w : lw ? lw.w : null, via = g.startWeight > 0 ? g.startWeight : p.weight > 0 ? p.weight : null, fine = g.goalWeight > 0 ? g.goalWeight : null, dir = g.phase === 'cut' || g.phase === 'surplus';
  var testa = '<header class="pr-h">' + prIc('peso', '#2F86F5') + '<h2>Il tuo peso</h2>', meno = function (x) { return (x > 0.05 ? '+' : x < -0.05 ? '−' : '') + fmt(Math.abs(x), 1); };
  var numeri = function () { var s = 0, passi = 0, visti = {}; (state.workouts || new Map()).forEach(function (w) { if (w && w.date && w.date <= t) { var k = w.id || w.date + '|' + w.title + '|' + (w.start || ''); if (!visti[k]) { visti[k] = 1; s++; } } }); state.days.forEach(function (x) { if (x && x.steps > 0) passi += x.steps; });
    var C = profileGameData(), pas = passi >= 1e6 ? [fmt(passi / 1e6, passi >= 1e7 ? 0 : 1), 'milioni di passi'] : passi >= 1e4 ? [fmt(passi / 1000, 0), 'mila passi'] : [fmt(passi, 0), 'passi'], n = function (a, b) { return '<div class="pe-num"><b>' + a + '</b><small>' + b + '</small></div>'; };
    return '<div class="pr-num">' + n(C ? fmt(C.complete || 0, 0) : '—', C && C.complete === 1 ? 'giorno completo' : 'giorni completi') + n(fmt(s, 0), s === 1 ? 'seduta' : 'sedute') + n(pas[0], pas[1]) + '</div>'; };
  if (!(ora > 0)) return '<section class="panel pr-c pr-peso">' + testa + '</header><p class="pr-frase">Con la prima pesata qui compare la tua strada.</p>' + numeri() + '</section>';
  if (!dir || !(via > 0 && fine > 0) || via === fine) return '<section class="panel pr-c pr-peso">' + testa + '</header><p class="pr-grande"><b>' + fmt(ora, 1) + ' kg</b> adesso' + (via > 0 && Math.abs(ora - via) > 0.05 ? ', ' + meno(ora - via) + ' kg dall’inizio' : '') + '</p>' + numeri() + '</section>';
  var q = Math.max(0, Math.min(1, (ora - via) / (fine - via))), pct = (ora - via) / (fine - via) >= 1 ? 100 : Math.min(99, Math.round(q * 100)), manca = Math.abs(fine - ora);
  return '<section class="panel pr-c pr-peso">' + testa + '<span class="pr-pct">' + pct + '% della strada</span></header><p class="pr-grande"><b>' + meno(ora - via) + ' kg</b> ' + (pct === 100 ? 'e ci sei: obiettivo raggiunto' : 'fatti, ne ' + (Math.abs(manca - 1) < 0.05 ? 'manca' : 'mancano') + ' ' + fmt(manca, 1)) + '</p>'
    + '<div class="pr-via" role="progressbar" aria-label="Strada fatta verso il peso obiettivo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" style="--p:' + (q * 100).toFixed(1) + '%"><i></i><u></u></div>'
    + '<div class="pr-estremi"><span><b>' + fmt(via, 1) + ' kg</b><small>' + (da ? fmtShort(da) : 'inizio') + '</small></span><span><b>' + fmt(ora, 1) + ' kg</b><small>adesso</small></span><span><b>' + fmt(fine, 1) + ' kg</b><small>obiettivo</small></span></div>' + numeri() + '</section>';
}
function renderPercorso() {
  var box = $('#pr-percorso'), A = window.GJGameAPI; if (!box || !onScreen(box)) return;
  var p = null; try { p = A && A.percorso ? A.percorso() : null; } catch (e) {}
  var h = '<div class="pr-col">' + percorsoPesoHTML() + (p ? p[2] : '') + '</div>' + (p ? '<div class="pr-col">' + p[0] + p[1] + '</div>' : '');
  if (box._h !== h) { box._h = h; box.innerHTML = h; try { decorateHelpControls(); } catch (e) {} }
}

/* ---------- le righe del piano nelle Impostazioni: ognuna apre proprio quel passo ---------- */
function prMenu(o) { return '<button type="button" class="pr-m"' + o.a + '>' + prIc(o.ic, o.c) + '<span><b>' + o.t + '</b><small>' + o.v + '</small></span><u aria-hidden="true">›</u></button>'; }
function pianoMenuHTML() {
  var F = pianoFatti(); if (!F) return prMenu({ ic: 'obiettivo', c: '#E80E48', t: 'Imposta il piano', v: 'Non ne hai uno attivo', a: ' data-profile-edit="0"' });
  var z = F.z, h = F.v.habits || {}, p = pianoPassi(F.v), chi = F.mm === 'tu' ? 'scelti da te' : F.mm === 'due' ? 'in parte tuoi' : 'li calcola l’app';
  return prMenu({ ic: 'obiettivo', c: '#E0567C', t: 'Obiettivo', v: esc(pianoObiettivo(F.g)), a: ' data-profile-edit="0"' })
    + prMenu({ ic: 'calorie', c: '#E80E48', t: 'Calorie', v: (z.kcal != null ? fmt(z.kcal, 0) + ' al giorno' : 'Da completare') + ' · ' + (F.man ? 'scelte da te' : 'le calcola l’app'), a: ' data-profile-edit="1"' })
    + prMenu({ ic: 'macro', c: '#1FA55A', t: 'Proteine, carboidrati, grassi', v: ['p', 'c', 'f'].map(function (x) { return z[x] != null ? fmt(z[x], 0) : '—'; }).join(' · ') + ' g · ' + chi, a: ' data-profile-edit="2"' })
    + prMenu({ ic: 'passi', c: '#0FA3C2', t: 'Passi e abitudini', v: p.v + (h.trainPerWeek > 0 ? ' · ' + fmt(h.trainPerWeek, 0) + (h.trainPerWeek === 1 ? ' allenamento' : ' allenamenti') : ''), a: ' data-profile-edit="2"' });
}
/* il valore di adesso anche per le voci che non sono un modulo */
function strumentoValore(id) {
  if (id === 'aspetto') { var t = window.GJ_aspetto ? GJ_aspetto.scelta() : 'scuro'; return ({ scuro: 'Scuro', chiaro: 'Chiaro', auto: 'Come il telefono' }[t] || 'Scuro') + ' · vista ' + (vistaSemplice() ? 'semplice' : 'completa'); }
  if (id === 'peso') { var st = null; try { st = window.GJ_peso && GJ_peso.stato(); } catch (e) {} return st && st.chiave ? 'Il peso arriva da solo' : 'Un avviso ogni mattina, o il peso che arriva da solo'; }
  if (id === 'import') { var u = null; state.workouts.forEach(function (w) { if (w.date && (!u || w.date > u)) u = w.date; }); return u ? 'Ultima seduta: ' + fmtDay(u) : 'Dal file di Hevy'; }
  if (id === 'account') { var m = ''; try { m = window.GJ_backup && GJ_backup.email ? GJ_backup.email() : ''; } catch (e) {} return m || 'Accesso, uscita, cancellazione'; }
  return null;
}
PATHS.piano_mio.t = 'Ho già calorie e macro'; PATHS.piano_mio.s = 'Scrivi i tuoi numeri: restano quelli.';
PATHS.so_calorie.t = 'So quante calorie mangiare'; PATHS.so_calorie.s = 'Scrivi le calorie: i macro li divide l’app.';
PATHS.so_mantenimento.t = 'So quante calorie consumo'; PATHS.so_mantenimento.s = 'Parti da quel numero e scegli il tuo obiettivo.';
PATHS.aiutami.t = 'Fai i conti tu'; PATHS.aiutami.s = 'L’app calcola calorie e macro dai tuoi dati.';
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-go-percorso]')) { show('dati'); buildProfile(); profileSetView('journey'); } });
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-torna-profilo]')) { show('dati'); profileSetView('settings', true); } });
