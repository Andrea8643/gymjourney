/* ===================== Il tuo mese e il tuo anno: la regia =====================
   GJRacconto (14d-racconto.js) scrive le scene dai dati; qui si mettono in scena: palco a tutto schermo, una scena alla volta, che
   avanza da sola. Si tocca a destra per andare avanti, a sinistra per tornare, si tiene premuto per fermare. Gli stili sono in
   stili/18-racconto.css, uguali nei due temi. */

/* ---------- dai dati dell'app a quelli del racconto ---------- */
function primoGiornoDati() { var p = null, v = function (d) { if (GJM.date.valid(d) && (!p || d < p)) p = d; }; state.days.forEach(function (g, d) { if (g.kcal > 0 || g.steps > 0 || g.weight > 0 || g.note) v(d); }); state.workouts.forEach(function (w) { v(w.date); }); return p; }
function raccontoGiorni(da, a) {
  var t = todayStr(), out = [], conSeduta = {}; state.workouts.forEach(function (w) { conSeduta[w.date] = 1; });
  for (var d = da; d <= a && d <= t; d = addDays(d, 1)) {
    var g = state.days.get(d) || {}, x = GJM.intakeOf(g, d === t), b = x.usable ? balOf(d) : null;
    out.push({ d: d, kcal: x.usable ? x.kcal : null, piena: !!x.usable, stato: x.usable ? kcalStatus(x.kcal, d) : 'none', passi: g.steps > 0 ? +g.steps : 0, prot: g.protein > 0 ? +g.protein : 0, sonno: g.sleepH > 0 ? +g.sleepH : 0, nota: typeof g.note === 'string' ? g.note : '', pasti: (g.meals || []).filter(function (m) { return !m.adj && !/^(totale|correzione|integratori)$/i.test(m.slot || ''); }).map(function (m) { return String(m.name || ''); }), bil: b ? b.v : null, qualcosa: g.kcal > 0 || g.steps > 0 || g.weight > 0 || x.usable || !!conSeduta[d] });
  }
  return out;
}
/* '2026-12' è un mese, '2026' un anno; si parte dal primo giorno in cui c'è qualcosa, se cade lì dentro */
function raccontoDati(chiave) {
  var anno = chiave.length === 4, t = todayStr(), dopo = function (k) { return anno ? String(+k + 1) + '-01-01' : ymd(new Date(+k.slice(0, 4), +k.slice(5), 1)); }, inizio = function (k) { return anno ? k + '-01-01' : k + '-01'; };
  var da = inizio(chiave), a = addDays(dopo(chiave), -1), primo = primoGiornoDati(); if (primo && primo > da && primo <= a) da = primo;
  var kp = anno ? String(+chiave - 1) : ymd(new Date(+chiave.slice(0, 4), +chiave.slice(5) - 2, 1)).slice(0, 7), pda = inizio(kp), pa = addDays(inizio(chiave), -1); if (primo && primo > pda && primo <= pa) pda = primo;
  var sedute = Array.from(state.workouts.values()).filter(function (w) { return GJM.date.valid(w.date) && w.date <= t; }).sort(function (x, y) { return x.date < y.date ? -1 : 1; }).map(function (w) {
    return { d: w.date, titolo: normTitle(w.title), min: w.durMin, ora: w.start || '', esercizi: (w.exercises || []).map(function (ex) {
      /* negli esercizi assistiti setsOf dà il peso davvero sollevato; se non può (manca il peso del corpo) l'aiuto non è un carico */
      var serie = setsOf(ex, w.date).filter(function (s) { return s.reps > 0; }), aiuto = isAssisted(ex.name) && serie.some(function (s) { return s.help == null; });
      return { nome: String(ex.name || '').trim(), cardio: cardioExercise(ex.name), assistito: aiuto, serie: serie.map(function (s) { return { kg: s.kg > 0 && !aiuto ? s.kg : 0, rip: s.reps }; }), muscoli: exMuscles(ex.name) || {} };
    }) };
  });
  var fine = a < t ? a : t, livelli = null, linea = []; try { livelli = GJM.levelHistory(GJM.prepare(engineD(), t)); } catch (e) {}
  var pesate = weightsSeries().filter(function (p) { return p.d >= da && p.d <= fine; });
  if (livelli) { for (var d = da; d <= fine; d = addDays(d, 1)) if (livelli[d] > 0) linea.push({ d: d, w: livelli[d] }); }
  if (linea.length < 5) linea = pesate.map(function (p) { var v = pesate.filter(function (q) { return Math.abs(diffDays(p.d, q.d)) <= 3; }); return { d: p.d, w: v.reduce(function (s, q) { return s + q.w; }, 0) / v.length }; });
  if (pesate.length < 3) linea = [];
  var s = S(), ora = null; try { ora = weightNow(); } catch (e) {} var f = model && model.fc;
  return { oggi: t, nome: s.name || '', tipo: anno ? 'anno' : 'mese', da: da, a: a, giorni: raccontoGiorni(da, a), prima: primo && primo <= pa ? { da: pda, a: pa, giorni: raccontoGiorni(pda, pa) } : null, sedute: sedute, muscoli: MUSC, kcalKg: KCAL_KG * GJM.rhoScale(goalDir() || -1),
    linea: linea, pesate: pesate.map(function (p) { return { d: p.d, w: p.w }; }), pesoDa: linea.length ? linea[0].w : null, pesoA: linea.length ? linea[linea.length - 1].w : null,
    obiettivo: goalDir() && ora ? { inizio: s.startWeight, meta: s.goalWeight, ora: ora.w, verso: goalDir(), arrivo: f && f.now && f.now.date && !f.done ? f.now.date : null } : null };
}
function raccontoDi(chiave) { return GJRacconto.scrivi(raccontoDati(chiave)); }

/* ---------- la copertina nelle Curiosità: il mese di adesso in grande, quelli passati e l'anno in fila ---------- */
/* nei primi sei giorni si mostra il mese appena chiuso, se c'è qualcosa da raccontare */
function monthToShow() { var t = todayStr(), k = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7) - 2, 1)).slice(0, 7); return +t.slice(8) <= 6 && mesiRaccontabili().indexOf(k) >= 0 ? k : t.slice(0, 7); }
function mesiRaccontabili() { var m = {}; state.days.forEach(function (g, d) { if (GJM.date.valid(d) && d <= todayStr() && (g.kcal > 0 || g.steps > 0 || g.weight > 0)) m[d.slice(0, 7)] = (m[d.slice(0, 7)] || 0) + 1; }); return Object.keys(m).filter(function (k) { return m[k] >= 5; }).sort().reverse(); }
/* un colore per mese, dal blu di gennaio al viola di dicembre; sul primo dei due la scritta bianca si legge sempre (lo controlla la prova) */
var WR_MESI = [['#1B62F5', '#4FA3FF'], ['#D1246B', '#FF7DB0'], ['#0A7F57', '#43CB95'], ['#7C3AED', '#B794F6'], ['#C2400D', '#FF9250'], ['#946200', '#F5B82E'], ['#077A97', '#3CC4DF'], ['#D62F2F', '#FF8A7A'], ['#A64D08', '#EE9E50'], ['#B83D0B', '#FF8F4F'], ['#4C5FD7', '#95A3FF'], ['#5B1FE0', '#B455F0']];
function wrCopertina(chiave, sopra) { var anno = chiave.length === 4, c = anno ? ['#7A2FE0', '#FF5FA2'] : WR_MESI[+chiave.slice(5) - 1]; return '<button type="button" class="wrb" data-month-open="' + chiave + '" style="--c1:' + c[0] + ';--c2:' + c[1] + '"><span class="wrb-sf" aria-hidden="true"></span><span class="wrb-t"><small>' + sopra + '</small><b>' + (anno ? chiave : cap(MESI_L[+chiave.slice(5) - 1])) + '</b><span class="wrb-f">Numeri, record e indovinelli: questa storia parla di te.</span><span class="wrb-go"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z"/></svg>Guarda</span></span></button>'; }
function renderMonthBanner() {
  var t = todayStr(), ym = monthToShow(), cur = ym === t.slice(0, 7), altri = mesiRaccontabili().filter(function (k) { return k !== ym; }), tutti = altri.concat(ym).sort(), diAnno = function (a) { return tutti.filter(function (k) { return k.slice(0, 4) === a; }).length; };
  /* l'anno da raccontare: quello del mese in copertina, o il precedente finché il nuovo ha un mese solo */
  var anno = ym.slice(0, 4); if (diAnno(anno) < 2 && diAnno(String(+anno - 1)) >= 2) anno = String(+anno - 1); var conAnno = diAnno(anno) >= 2, html = wrCopertina(ym, cur ? 'Il tuo mese, fin qui' : 'Il tuo mese è pronto');
  var fila = (conAnno ? '<button type="button" class="wrc wrc-anno" data-month-open="' + anno + '"><small>Il tuo</small><b>' + anno + '</b></button>' : '') + altri.slice(0, 11).map(function (k) { var j = +k.slice(5) - 1, c = WR_MESI[j]; return '<button type="button" class="wrc" data-month-open="' + k + '" style="--c1:' + c[0] + ';--c2:' + c[1] + '"><small>' + k.slice(0, 4) + '</small><b>' + cap(MESI_L[j]) + '</b></button>'; }).join('');
  var box = $('#month-banner-cu'), tutto = html + (fila ? '<div class="wrc-fila" role="group" aria-label="Rivedi altri periodi">' + fila + '</div>' : ''); if (box && box.gjTesto !== tutto) { box.gjTesto = tutto; box.innerHTML = tutto; }
  /* in Oggi solo nei primi sei giorni del mese nuovo, quando il racconto è completo; a Capodanno tocca all'anno intero */
  var hero = $('#hero-today'), o = $('#month-banner-oggi'), show = !cur && hero, oggi = show && t.slice(5, 7) === '01' && conAnno ? wrCopertina(anno, 'Il tuo anno è pronto') : html;
  if (show && !o) { o = document.createElement('div'); o.id = 'month-banner-oggi'; hero.parentNode.insertBefore(o, hero.nextSibling); }
  if (o) { o.hidden = !show; if (show && o.gjTesto !== oggi) { o.gjTesto = oggi; o.innerHTML = oggi; } }
}

/* ---------- le scene ---------- */
/* tema e disegno di fondo di ogni scena: ognuna ha un colore solo, pieno, con il suo contrasto */
var WR_SCENE = { copertina: 'viola onde', presenza: 'verde quadri', 'quiz-passi': 'notte onde', passi: 'ciano strisce', 'passi-giorni': 'notte punti', palestra: 'ametista raggi', 'quiz-esercizio': 'prugna onde', top: 'giallo strisce', sollevati: 'prugna punti', muscoli: 'nero onde', record: 'arancio raggi', nuovi: 'confetto punti', tavola: 'rosa punti', proteine: 'lime onde', piatti: 'corallo quadri', centro: 'verde onde', energia: 'fiamma strisce', peso: 'blu onde', sonno: 'luna onde', ricordo: 'carta punti', oro: 'oro raggi', confronto: 'notte strisce', tipo: 'nero raggi', strada: 'acqua quadri', finale: 'viola onde' };
/* quanto è larga una scritta, in em: numeri e nomi riempiono la riga senza uscirne e senza spezzarsi */
function wrLargo(t) { var w = 0; t = String(t); for (var i = 0; i < t.length; i++) w += /[.,'’:]/.test(t[i]) ? 0.3 : /[iljtfr\sI]/.test(t[i]) ? 0.4 : /[mwMW%]/.test(t[i]) ? 0.98 : /[0-9+−A-Z]/.test(t[i]) ? 0.67 : 0.61; return Math.max(0.6, w).toFixed(2); }
function wrParola(t) { return String(t).split(/\s+/).reduce(function (a, p) { return Math.max(a, +wrLargo(p)); }, 0.6); }
/* un pezzo di testo che entra dal basso; --i è il suo turno */
function wrR(i, cls, h, tag) { return '<' + (tag || 'span') + ' class="wr-r ' + cls + '" style="--i:' + i + '"><span>' + h + '</span></' + (tag || 'span') + '>'; }
function wrNumero(o, i) { var fin = (o.pre || '') + fmt(o.n, o.dec || 0) + (o.u === '%' ? '%' : ''); return '<b class="wr-n wr-r' + (o.dec ? ' virgola' : '') + '" style="--i:' + (i || 1) + ';--l:' + wrLargo(fin) + '" data-conta="' + o.n + '" data-dec="' + (o.dec || 0) + '" data-pre="' + (o.pre || '') + '" data-post="' + (o.u === '%' ? '%' : '') + '"><span>' + fin + '</span></b>'; }
function wrMega(i, t) { return '<b class="wr-mega wr-r" style="--i:' + i + ';--l:' + wrParola(t) + '"><span>' + esc(t) + '</span></b>'; }
function wrFrasi(o, i) { return (o.t ? wrR(i, 'wr-t', esc(o.t), 'p') : '') + (o.s ? wrR(i + 1, 'wr-p', esc(o.s), 'p') : ''); }
function wrBase(o) { return (o.k ? wrR(0, 'wr-k', esc(o.k), 'p') : '') + wrNumero(o, 1) + (o.u && o.u !== '%' ? wrR(2, 'wr-u', esc(o.u), 'p') : '') + wrFrasi(o, 3); }
/* in alto la figura, che prende lo spazio che resta; in basso le parole */
function wrDue(arte, parole) { return '<div class="wr-arte">' + arte + '</div><div class="wr-giu">' + parole + '</div>'; }
function wrPioggia(e, n) { var h = ''; for (var i = 0; i < n; i++) h += '<i style="--x:' + (i * 37 % 100) + ';--y:' + (i * 23 % 50) + ';--d:' + (i * 0.53 % 5).toFixed(2) + 's;--v:' + (5 + i % 4) + 's;--z:' + (0.8 + i % 3 * 0.35).toFixed(2) + '">' + e + '</i>'; return '<div class="wr-pioggia">' + h + '</div>'; }
/* n figure uguali: fra tutte le griglie possibili si prende quella in cui vengono più grandi */
function wrFila(e, n, cls) { var c = 1, z = 0, h = ''; for (var k = 1; k <= n; k++) { var q = Math.min(100 / k / 1.27, 76 / Math.ceil(n / k) / 1.2); if (q > z) { z = q; c = k; } } for (var i = 0; i < n; i++) h += '<i style="--i:' + i + '">' + e + '</i>'; return '<div class="wr-emoji ' + (cls || '') + '" style="--c:' + c + ';--r:' + Math.ceil(n / c) + '">' + h + '</div>'; }
function wrPiatto(n) { n = n.toLowerCase(); for (var i = 0; i < RC_ICONS.length; i++) if (RC_ICONS[i][0].test(n)) return RC_ICONS[i][1]; return '🍽️'; }
function wrLista(o, emoji) { var mx = o.lista[0].v; return '<ol class="wr-top">' + o.lista.map(function (x, i) { return '<li style="--i:' + (o.lista.length - i) + ';--w:' + (x.v / mx).toFixed(3) + '"><b>' + (emoji ? wrPiatto(x.nome) : i + 1) + '</b><span>' + esc(x.nome) + '<small>' + esc(x.x) + '</small></span></li>'; }).join('') + '</ol>'; }
/* la linea del peso è il profilo di una collina che scende (o sale) dietro alle parole; i piccoli denti del filtro si smussano */
function wrLiscia(o) { var w = o.linea.map(function (p) { return p.w; }), n = w.length; return w.map(function (_, i) { var r = Math.min(3, i, n - 1 - i), s = 0; for (var k = i - r; k <= i + r; k++) s += w[k]; return s / (2 * r + 1); }); }
function wrLinea(o) {
  var v = wrLiscia(o), n = v.length;
  var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), sp = Math.max(0.6, hi - lo), X = function (i) { return 3 + i / (n - 1) * 91; }, Y = function (x) { return 50 - ((x - lo) - (hi - lo) / 2) / sp * 76; };
  var dd = v.map(function (x, i) { return (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(x).toFixed(2); }).join('');
  return '<div class="wr-linea"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ar" d="' + dd + 'L120 ' + Y(v[n - 1]).toFixed(2) + 'L120 400L-20 400L-20 ' + Y(v[0]).toFixed(2) + 'Z"/><path class="li" d="' + dd + '"/></svg><i style="left:' + X(n - 1) + '%;top:' + Y(v[n - 1]).toFixed(2) + '%"></i></div>';
}
function wrRadar(q) {
  var K = ['costanza', 'movimento', 'forza', 'precisione', 'grinta'].filter(function (k) { return q[k] != null; }), P = function (i, r) { var a = -Math.PI / 2 + i * 2 * Math.PI / K.length; return (50 + Math.cos(a) * r).toFixed(1) + ',' + (50 + Math.sin(a) * r).toFixed(1); }, giro = function (r) { return K.map(function (_, i) { return P(i, r); }).join(' '); };
  if (K.length < 3) return ''; return '<div class="wr-radar"><svg viewBox="0 0 100 100">' + [11, 22, 33].map(function (r) { return '<polygon class="gr" points="' + giro(r) + '"/>'; }).join('') + '<polygon class="va" points="' + K.map(function (k, i) { return P(i, 5 + q[k] / 100 * 28); }).join(' ') + '"/></svg>' + K.map(function (k, i) { var p = P(i, i && K.length === 5 ? 45 : 42).split(','); return '<span style="left:' + p[0] + '%;top:' + p[1] + '%">' + cap(k) + '<b>' + q[k] + '</b></span>'; }).join('') + '</div>';
}
/* i giorni del mese come un calendario; per l'anno, un piccolo calendario per ogni mese */
function wrGiorni(G, num) { var h = '', vuoti = (parseD(G[0].d).getDay() + 6) % 7; for (var i = 0; i < vuoti; i++) h += '<i class="fuori"></i>'; return h + G.map(function (g, i) { return '<i class="' + (g.si ? 'si' : 'no') + '" style="--i:' + i + '">' + (num ? +g.d.slice(8) : '') + '</i>'; }).join(''); }
function wrCielo(n) { var h = ''; for (var i = 0, k = 0; k < Math.min(n, 60) && i < 400; i++) { var x = 2 + (50 + i * 75.48776662) % 100 * 0.96, y = 2 + (50 + i * 56.9840291) % 100 * 0.96; if (Math.pow((x - 50) / 32, 2) + Math.pow((y - 50) / 42, 2) < 1) continue; h += '<i style="--x:' + x.toFixed(1) + ';--y:' + y.toFixed(1) + ';--i:' + k + ';--z:' + (3.2 + k * 7 % 5 * 1.1).toFixed(1) + '"></i>'; k++; } return '<div class="wr-cielo"><b></b>' + h + '</div>'; }
var WR_VIA = 'M10 50C30 50 28 14 50 14S70 44 90 38', WR_COLLE = 'M4 68C16 68 20 54 32 54C44 54 46 60 56 51C68 40 66 27 78 24C86 22 90 18 95 11';
var WR = {
  copertina: function (o) { var p = esc(o.parola), riga = new Array(9).join(p + ' '); return '<div class="wr-nastri"><div>' + [0, 1, 2, 3, 4, 5].map(function () { return '<span>' + riga + '</span>'; }).join('') + '</div></div><div class="wr-giu">' + wrR(0, 'wr-ciao', esc(o.k), 'p') + wrR(1, 'wr-t', 'ecco il tuo', 'p') + wrMega(2, o.parola) + wrR(4, 'wr-p', esc(o.s), 'p') + '<p class="wr-tocca">Tocca per iniziare</p></div>'; },
  presenza: function (o) {
    var M = {}, G = o.griglia; if (G.length <= 40) return wrDue('<div class="wr-griglia" style="--r:' + Math.ceil((G.length + (parseD(G[0].d).getDay() + 6) % 7) / 7) + '">' + wrGiorni(G, true) + '</div>', wrBase(o));
    G.forEach(function (g) { (M[g.d.slice(0, 7)] = M[g.d.slice(0, 7)] || []).push(g); }); var K = Object.keys(M).sort(), c = K.length <= 4 ? 2 : K.length <= 6 ? 3 : 4; return wrDue('<div class="wr-anno" style="--c:' + c + ';--r:' + Math.ceil(K.length / c) + '">' + K.map(function (k, i) { return '<div style="--i:' + i + '"><em>' + MESI[+k.slice(5) - 1] + '</em><div>' + wrGiorni(M[k]) + '</div></div>'; }).join('') + '</div>', wrBase(o));
  },
  passi: function (o) { return o.via ? wrDue('<div class="wr-via"><svg viewBox="0 0 100 62"><path class="so" d="' + WR_VIA + '"/><path class="st" pathLength="1" d="' + WR_VIA + '"/></svg><span class="da">' + o.via[0] + '</span><span class="a">' + o.via[1] + '</span><i data-lungo="1"><u>📍</u></i></div>', wrBase(o)) : wrPioggia('👟', 7) + '<div class="wr-giu">' + wrBase(o) + '</div>'; },
  'passi-giorni': function (o) { var mx = Math.max.apply(null, o.barre.map(function (b) { return b.v; }).concat([1])); return wrDue('<div class="wr-barre">' + o.barre.map(function (b, i) { var L = o.barre, vicino = L.length > 12 && !b.on && [i - 1, i + 1].some(function (k) { return L[k] && L[k].on; }); return '<i class="' + (b.on ? 'on' : '') + '" style="--h:' + (b.v / mx).toFixed(3) + ';--i:' + i + '"><em>' + (L.length <= 12 || b.on || !vicino && (i === 0 || (i + 1) % 10 === 0) ? b.e : '') + '</em></i>'; }).join('') + '</div>', wrBase(o)); },
  palestra: function (o) { var h = ''; for (var i = 0; i < o.dischi; i++) h += '<i style="--i:' + i + ';--k:' + Math.floor(i / 2) + '" class="' + (i % 2 ? 'dx' : 'sx') + '"></i>'; return wrDue('<div class="wr-bilanciere"><s></s>' + h + '</div>', wrBase(o)); },
  top: function (o) { return '<div class="wr-lato">' + wrR(0, 'wr-tt', esc(o.k), 'h2') + wrLista(o) + '</div>'; },
  sollevati: function (o) { return wrDue(o.quanti ? wrFila(o.emoji, o.quanti, 'cade') : '', wrBase(o)); },
  muscoli: function (o) { return wrDue('<div class="wr-corpo"><svg viewBox="0 0 100 200" data-corpo="davanti"></svg><svg viewBox="0 -1 100 222" data-corpo="dietro"></svg></div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrMega(1, o.t) + wrR(3, 'wr-p', esc(o.s), 'p') + (o.podio.length > 1 ? wrR(4, 'wr-pill', o.podio.slice(1).map(function (x, i) { return '<em>' + (i + 2) + '°</em> ' + esc(x); }).join('&ensp;')) : '')); },
  record: function (o) { return wrDue('<div class="wr-coppa">🏆</div>', wrR(0, 'wr-k', esc(o.k), 'p') + '<div class="wr-inriga">' + wrNumero(o, 1) + wrR(2, 'wr-u', esc(o.u), 'p') + '</div><ul class="wr-rec">' + o.lista.map(function (r, i) { return '<li style="--i:' + (i + 3) + '"><b>' + esc(r.nome) + '</b><span>' + esc(r.ora) + '<small>prima ' + esc(r.prima) + '</small></span></li>'; }).join('') + '</ul>' + (o.s ? wrR(7, 'wr-p', esc(o.s), 'p') : '')); },
  nuovi: function (o) { return o.uno ? wrDue('<div class="wr-coppa">✨</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrMega(1, o.uno) + wrFrasi(o, 3)) : wrDue('<div class="wr-adesivi" style="--q:' + [9.8, 8.6, 7.4][o.nomi.length - 2] + '">' + o.nomi.map(function (n, i) { return '<span style="--i:' + i + ';--g:' + [-5, 4, -3, 5][i % 4] + 'deg">' + esc(n) + '</span>'; }).join('') + '</div>', wrBase(o)); },
  tavola: function (o) { return wrPioggia('🍕', 12) + '<div class="wr-giu">' + wrBase(o) + '</div>'; },
  proteine: function (o) { return wrDue(wrFila('🥚', 15), wrBase(o)); },
  piatti: function (o) { return wrDue('<div class="wr-coppa">' + wrPiatto(o.lista[0].nome) + '</div>', wrR(0, 'wr-tt', esc(o.k), 'h2') + wrLista(o, true)); },
  centro: function (o) { return wrDue('<div class="wr-anello" style="--q:' + (o.n / o.su).toFixed(3) + '"><svg viewBox="0 0 120 120"><circle class="gu" cx="60" cy="60" r="50"/><circle class="va" pathLength="1" cx="60" cy="60" r="50"/><circle class="gu b" cx="60" cy="60" r="31"/><circle class="ce" cx="60" cy="60" r="14"/></svg></div>', wrBase(o)); },
  energia: function (o) { return wrDue(o.quanti && o.emoji ? wrFila(o.emoji, o.quanti) : '', wrBase(o)); },
  peso: function (o) { return wrDue(wrLinea(o), wrBase(o)); },
  sonno: function (o) { return wrDue(wrCielo(o.notti), wrBase(o)); },
  ricordo: function (o) { return '<div class="wr-lato"><div class="wr-foglio">' + wrR(0, 'wr-k', esc(o.k), 'p') + '<blockquote>' + esc(o.t) + '</blockquote>' + wrR(3, 'wr-p', esc(o.s), 'p') + '</div></div>'; },
  oro: function (o) { return wrDue('<div class="wr-coppa sole">☀️</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2') + '<ul class="wr-mot">' + o.motivi.map(function (m, i) { return '<li style="--i:' + (i + 3) + '"><i>' + m[0] + '</i><span>' + esc(m[1]) + '</span></li>'; }).join('') + '</ul>'); },
  confronto: function (o) { return '<div class="wr-lato">' + wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2') + '<ul class="wr-conf">' + o.righe.map(function (r, i) { return '<li class="' + (r.su ? 'su' : 'giu') + '" style="--i:' + (i + 3) + '"><i>' + (r.su ? '↑' : '↓') + '</i><span>' + esc(r.nome) + '<small>' + esc(r.ora) + '</small></span><b>' + esc(r.diff) + '</b></li>'; }).join('') + '</ul></div>'; },
  tipo: function (o) { return '<div class="wr-carta"><div class="ret"><p>' + esc(o.k) + '</p><b>?</b></div><div class="fro"><i>' + o.emoji + '</i><p>Sei ' + o.art + (/’$/.test(o.art) ? '' : ' ') + '<b style="--l:' + wrLargo(o.nome) + '">' + esc(o.nome) + '</b></p><small>' + esc(o.s) + '</small>' + (o.poi ? '<em>anche un po’ ' + o.poi.emoji + ' ' + esc(o.poi.nome) + '</em>' : '') + wrRadar(o.q) + '</div></div>'; },
  strada: function (o) { return wrDue('<div class="wr-colle" style="--f:' + o.fr.toFixed(3) + '"><svg viewBox="0 0 100 80"><path class="ar" d="' + WR_COLLE + 'L130 -4L130 400L-30 400L-30 70Z"/><path class="so" d="' + WR_COLLE + '"/><path class="st" pathLength="1" d="' + WR_COLLE + '"/></svg>' + (o.fr >= 1 ? '<em class="arrivo">🎉</em>' : (o.fr < 0.82 ? '<em>🏁</em>' : '') + '<i data-lungo="' + o.fr.toFixed(3) + '"><u>🏃</u></i>') + '</div>', wrBase(o)); },
  finale: function (o) { return '<div class="wr-lato wr-fin">' + wrR(0, 'wr-k', esc(o.k), 'p') + '<dl>' + o.dati.map(function (d, i) { return '<div style="--i:' + (i + 1) + '"><dt>' + esc(d[0]) + '</dt><dd style="--l:' + wrLargo(d[1]) + '">' + esc(d[1]) + '</dd></div>'; }).join('') + '</dl>' + (o.tipo || o.primo ? '<p class="wr-riga">' + (o.tipo ? '<span>' + o.tipo.emoji + ' ' + esc(o.tipo.nome) + '</span>' : '') + (o.primo ? '<span>1° ' + esc(o.primo) + '</span>' : '') + '</p>' : '') + wrR(8, 'wr-t', esc(o.t), 'p') + wrR(9, 'wr-p', esc(o.s), 'p') + (o.dati.length ? '<div class="wr-az"><button type="button" data-wr="immagine">Condividi</button><button type="button" data-wr="daccapo">Rivedi</button></div>' : '') + '</div>'; }
};
function wrQuiz(o) { return wrDue('<div class="wr-domanda" aria-hidden="true">?</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2') + '<div class="wr-sc">' + o.scelte.map(function (s, i) { return '<button type="button" data-wr-scelta="' + i + '" style="--i:' + (i + 3) + '">' + esc(s) + '</button>'; }).join('') + '</div><p class="wr-esito" aria-live="polite"></p>'); }
/* le stesse figure disegnate nell'immagine da condividere: x è la tela, b lo spazio libero, T gli attrezzi di GJShare, c i colori */
function wrGiorniTela(x, b, T, c, G, num) {
  var v = (parseD(G[0].d).getDay() + 6) % 7, r = Math.ceil((G.length + v) / 7), q = Math.min(b.W / 7, b.H / r), l = q * 0.87, X0 = b.X + (b.W - 7 * q) / 2, Y0 = b.Y + (b.H - r * q) / 2;
  G.forEach(function (g, i) { var k = i + v, X = X0 + k % 7 * q, Y = Y0 + Math.floor(k / 7) * q; T.rr(x, X, Y, l, l, l * 0.3, g.si ? c.e : 'rgba(0,0,0,.2)'); if (num) T.text(x, String(+g.d.slice(8)), X + l / 2, Y + l * 0.64, { px: Math.round(l * 0.38), w: 750, color: g.si ? '#0C2E12' : '#fff', align: 'center' }); });
}
function wrTraccia(x, b, d, vw, vh, fai) { var z = Math.min(b.W / vw, b.H / vh); x.translate(b.X + (b.W - vw * z) / 2, b.Y + (b.H - vh * z) / 2); x.scale(z, z); x.lineCap = 'round'; x.lineJoin = 'round'; fai(new Path2D(d)); }
var WR_TELA = {
  presenza: function (x, b, T, c, o) {
    if (o.griglia.length <= 40) return wrGiorniTela(x, b, T, c, o.griglia, true); var M = {}; o.griglia.forEach(function (g) { (M[g.d.slice(0, 7)] = M[g.d.slice(0, 7)] || []).push(g); });
    var K = Object.keys(M).sort(), n = K.length <= 4 ? 2 : K.length <= 6 ? 3 : 4, w = b.W / n, h = Math.min(b.H / Math.ceil(K.length / n), w * 1.1), Y0 = b.Y + (b.H - h * Math.ceil(K.length / n)) / 2;
    K.forEach(function (k, i) { var X = b.X + i % n * w, Y = Y0 + Math.floor(i / n) * h; T.text(x, MESI[+k.slice(5) - 1], X + w * 0.07, Y + h * 0.13, { px: Math.round(h * 0.12), w: 800, color: c.i }); wrGiorniTela(x, { X: X + w * 0.05, Y: Y + h * 0.17, W: w * 0.9, H: h * 0.76 }, T, c, M[k]); });
  },
  passi: function (x, b, T, c, o) {
    if (!o.via) return T.text(x, '👟', b.X + b.W / 2, b.Y + b.H * 0.7, { px: Math.min(420, b.H * 0.8), align: 'center' });
    wrTraccia(x, { X: b.X, Y: b.Y + 40, W: b.W, H: b.H - 40 }, WR_VIA, 100, 66, function (p) { x.strokeStyle = c.i; x.globalAlpha = 0.16; x.lineWidth = 7; x.stroke(p); x.globalAlpha = 1; x.lineWidth = 2.6; x.stroke(p); T.text(x, o.via[0], 2, 63, { px: 6.8, w: 850, color: c.i }); T.text(x, o.via[1], 98, 52, { px: 6.8, w: 850, color: c.i, align: 'right' }); T.text(x, '📍', 90, 37, { px: 17, align: 'center' }); });
  },
  'passi-giorni': function (x, b, T, c, o) { var n = o.barre.length, w = b.W / n, mx = Math.max.apply(null, o.barre.map(function (g) { return g.v; }).concat([1])), H = b.H; o.barre.forEach(function (g, i) { var h = Math.max(14, g.v / mx * H); x.globalAlpha = g.on ? 1 : 0.36; T.rr(x, b.X + i * w, b.Y + H - h, w * 0.74, h, Math.min(10, w * 0.3), c.e); }); x.globalAlpha = 1; },
  palestra: function (x, b, T, c, o) { var H = Math.min(b.H, 560), Y = b.Y + b.H / 2; T.rr(x, -30, Y - 14, 1140, 28, 14, '#fff'); for (var i = 0; i < o.dischi; i++) { var k = Math.floor(i / 2), h = H * (0.96 - k * 0.08); T.rr(x, i % 2 ? 640 + k * 56 : 440 - 48 - k * 56, Y - h / 2, 48, h, 18, k % 2 ? '#fff' : c.e); } },
  muscoli: function (x, b, T, c, o, s) {
    var z = Math.min(b.H / 206, b.W / 214); ['davanti', 'dietro'].forEach(function (lato, i) { x.save(); x.translate(b.X + b.W / 2 + (i ? 4 : -104) * z, b.Y + (b.H - 206 * z) / 2 + (i ? 1 : 0)); x.scale(z, i ? z * 0.93 : z); x.lineWidth = 0.7; x.strokeStyle = c.a;
      s.querySelectorAll('[data-corpo="' + lato + '"] polygon').forEach(function (p) { var n = p.getAttribute('points').trim().split(/[\s,]+/).map(Number); x.beginPath(); for (var j = 0; j + 1 < n.length; j += 2) x[j ? 'lineTo' : 'moveTo'](n[j], n[j + 1]); x.closePath(); x.fillStyle = p.style.getPropertyValue('--c') || getComputedStyle(p).fill; x.fill(); x.stroke(); }); x.restore(); });
  },
  centro: function (x, b, T, c, o) { var R = Math.min(b.W, b.H) / 2, X = b.X + b.W / 2, Y = b.Y + b.H / 2, giro = function (r, l, col, q) { x.beginPath(); x.arc(X, Y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q); x.lineWidth = l; x.strokeStyle = col; x.stroke(); }; x.lineCap = 'round'; giro(R * 0.88, R * 0.22, 'rgba(0,0,0,.2)', 1); giro(R * 0.55, R * 0.16, 'rgba(0,0,0,.2)', 1); giro(R * 0.88, R * 0.22, c.e, o.n / o.su); x.beginPath(); x.arc(X, Y, R * 0.25, 0, 7); x.fillStyle = c.e; x.fill(); },
  /* solo la forma: i chili restano nell'app */
  peso: function (x, b, T, c, o) {
    var v = wrLiscia(o), n = v.length, lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), sp = Math.max(0.6, hi - lo), P = v.map(function (w, i) { return [b.X + i / (n - 1) * b.W * 0.95, b.Y + b.H * (0.5 - ((w - lo) - (hi - lo) / 2) / sp * 0.82)]; }), linea = function () { P.forEach(function (p, i) { x[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); }, u = P[n - 1];
    x.beginPath(); linea(); x.lineTo(1100, u[1]); x.lineTo(1100, 1940); x.lineTo(-20, 1940); x.lineTo(-20, P[0][1]); x.closePath(); x.fillStyle = 'rgba(0,0,0,.2)'; x.fill(); x.beginPath(); linea(); x.lineWidth = 20; x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = c.e; x.stroke(); x.beginPath(); x.arc(u[0], u[1], 30, 0, 7); x.fillStyle = '#fff'; x.fill(); x.stroke();
  },
  strada: function (x, b, T, c, o) { wrTraccia(x, b, WR_COLLE, 100, 78, function (p) { x.beginPath(); var a = new Path2D(WR_COLLE + 'L130 -4L130 400L-30 400L-30 70Z'), e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', WR_COLLE); x.fillStyle = 'rgba(0,0,0,.2)'; x.fill(a); x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.26)'; x.stroke(p); x.setLineDash([e.getTotalLength() * o.fr, 999]); x.strokeStyle = c.e; x.stroke(p); x.setLineDash([]); T.text(x, o.fr >= 1 ? '🎉' : '🏁', 92, 5, { px: 14, align: 'center' }); }); }
};
/* tutto il testo della scena in una frase, per chi la ascolta */
function wrVoce(o) { return [o.k, o.id === 'tipo' ? 'Sei ' + o.art + ' ' + o.nome + (o.poi ? ', e anche un po’ ' + o.poi.nome : '') : '', o.n != null ? (o.pre || '') + fmt(o.n, o.dec || 0) + ' ' + (o.u || '') : '', o.t, (o.lista || []).map(function (x) { return x.nome + ' ' + (x.x || x.ora); }).join(', '), (o.righe || []).map(function (r) { return r.nome + ' ' + r.diff; }).join(', '), (o.nomi || []).join(', '), o.uno || '', (o.motivi || []).map(function (m) { return m[1]; }).join(', '), (o.dati || []).map(function (d) { return d.join(' '); }).join(', '), o.s].filter(Boolean).join('. ').replace(/\.\./g, '.'); }

/* ---------- il palco ---------- */
var Racconto = (function () {
  var box = null, R = null, i = 0, fermo = false, conti = 0, premuto = 0, tenuto = false, da = null, DURATE = { copertina: 6000, presenza: 7000, passi: 7200, top: 7800, record: 7800, confronto: 7800, peso: 7000, tipo: 11000, oro: 7600, strada: 7400, finale: 0 };
  var IC = { pausa: '<path d="M9 5.5v13M15 5.5v13"/>', via: '<path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z" fill="currentColor"/>', cond: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' };
  function ico(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }
  function q(s) { return box.querySelector(s); }
  function pausa(v) { fermo = v; box.classList.toggle('fermo', v); var b = q('.wr-pausa'); b.innerHTML = ico(v ? 'via' : 'pausa'); b.setAttribute('aria-label', v ? 'Riprendi' : 'Ferma'); }
  /* i numeri salgono da zero, in poco più di un secondo */
  function conta(s) {
    if (RM) return; var giro = ++conti;
    s.querySelectorAll('[data-conta]').forEach(function (b) {
      var fin = +b.dataset.conta, dec = +b.dataset.dec, t0 = performance.now() + 380, el = b.firstChild, scrivi = function (v) { el.textContent = b.dataset.pre + fmt(v, dec) + b.dataset.post; }; scrivi(0);
      (function passo(t) { if (giro !== conti) return; var p = Math.max(0, Math.min(1, (t - t0) / 1250)); scrivi(fin * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(passo); else scrivi(fin); })(performance.now());
    });
  }
  function corpo(s, o) { var a = s.querySelector('[data-corpo="davanti"]'); if (!a) return; var b = s.querySelector('[data-corpo="dietro"]'), mx = Math.max.apply(null, Object.keys(o.carico).map(function (k) { return o.carico[k]; }).concat([1])); buildFigure(a, BODY.anteriorData); buildFigure(b, BODY.posteriorData); [a, b].forEach(function (svg) { svg.querySelectorAll('polygon').forEach(function (p, n) { p.removeAttribute('tabindex'); p.removeAttribute('role'); p.removeAttribute('aria-label'); var v = o.carico[p.getAttribute('data-m')] || 0; if (v > 0) { p.classList.add('acceso'); var k = 0.2 + 0.8 * v / mx; p.style.setProperty('--c', 'rgb(' + [[38, 255], [44, 90], [74, 31]].map(function (x) { return Math.round(x[0] + (x[1] - x[0]) * k); }).join(',') + ')'); p.style.setProperty('--i', n % 14); } }); }); }
  /* il segnaposto e l'omino seguono la strada disegnata: le sue curve si traducono nei pixel del riquadro (il disegno è centrato e intero) */
  function cammino(s) {
    s.querySelectorAll('[data-lungo]').forEach(function (e) {
      var r = e.parentNode, p = r.querySelector('.st'), v = p.ownerSVGElement.viewBox.baseVal, W = r.offsetWidth, H = r.offsetHeight, z = Math.min(W / v.width, H / v.height), x0 = (W - v.width * z) / 2, y0 = (H - v.height * z) / 2, L = p.getTotalLength(), d = ''; if (!z) return;
      for (var k = 0; k <= 40; k++) { var u = p.getPointAtLength(L * k / 40); d += (k ? 'L' : 'M') + (x0 + u.x * z).toFixed(1) + ' ' + (y0 + u.y * z).toFixed(1); }
      e.style.offsetPath = 'path("' + d + '")'; e.style.setProperty('--fin', (+e.dataset.lungo * 100).toFixed(1) + '%');
    });
  }
  /* schermo basso o carattere più largo del previsto: le parole si rimpiccioliscono, non si tagliano */
  function adatta(s) {
    s.querySelectorAll('.wr-n>span,.wr-mega>span,.wr-tt>span,.wr-u>span,.wr-fin dd,.fro b,.fro>em').forEach(function (e) { var largo = e.scrollWidth, posto = e.clientWidth; if (posto && largo > posto + 1) { var p = e.closest('.wr-r') || e; p.style.fontSize = (parseFloat(getComputedStyle(p).fontSize) * posto / largo * 0.99).toFixed(1) + 'px'; } });
    var g = s.querySelector('.wr-lato,.wr-giu'); if (!g) return; var c = getComputedStyle(s), H = s.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom), h = g.offsetHeight; if (h > H + 1) { g.style.alignSelf = 'start'; g.style.transformOrigin = '0 0'; g.style.transform = 'scale(' + (H / h).toFixed(3) + ')'; }
  }
  /* telefono girato: il palco resta in piedi, solo più piccolo; se cambia la larghezza la scena si rimisura */
  var larga = 0;
  function misura() { if (!box) return; var p = q('.wr-palco'), g = innerHeight < 560 && innerWidth > innerHeight; p.classList.toggle('girato', g); p.style.transform = g ? 'scale(' + (innerHeight / 700).toFixed(4) + ')' : ''; if (larga && larga !== innerWidth) mostra(i, 0); larga = innerWidth; }
  function mostra(n, verso) {
    if (n < 0) n = 0; if (n >= R.scene.length) { chiudi(); return; } i = n; var o = R.scene[i], palco = q('.wr-scene'), tema = WR_SCENE[o.id].split(' ');
    var s = document.createElement('section'); s.className = 'wr-s t-' + tema[0] + ' f-' + tema[1] + ' s-' + o.id + (verso ? verso > 0 ? ' avanti p' + i % 3 : ' indietro' : ''); s.dataset.id = o.id; if (!o.quiz && o.id !== 'finale') s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<div class="wr-sf"></div>' + (o.quiz ? wrQuiz(o) : WR[o.id](o)); corpo(s, o);
    /* la scena di prima resta sotto finché la nuova l'ha coperta */
    var vecchie = Array.from(palco.children); palco.appendChild(s); adatta(s); cammino(s); setTimeout(function () { vecchie.forEach(function (v) { v.remove(); }); }, RM ? 0 : 620);
    q('.wr-voce').textContent = o.quiz ? '' : wrVoce(o); var pal = q('.wr-palco'); pal.className = 'wr-palco t-' + tema[0] + (pal.classList.contains('girato') ? ' girato' : ''); q('.wr-condividi').hidden = !!o.quiz || o.id === 'ricordo' || o.id === 'copertina' || o.id === 'finale' && !o.dati.length; q('.wr-succ').hidden = o.id === 'finale';
    var ms = o.quiz ? 0 : DURATE[o.id] != null ? DURATE[o.id] : 6400; box.querySelectorAll('.wr-prog i').forEach(function (p, k) { p.className = k < i ? 'fatta' : k === i ? 'ora' : ''; p.innerHTML = '<b' + (k === i && ms && !RM ? ' style="animation-duration:' + ms + 'ms"' : '') + '></b>'; if (k === i && !ms) p.classList.add('attesa'); });
    conta(s); if (o.id === 'finale' && window.GJFesta) setTimeout(window.GJFesta, 500); if (fermo) pausa(false);
  }
  function scegli(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], k = +b.dataset.wrScelta, giusta = k === o.giusta; if (s.classList.contains('risposto')) return; s.classList.add('risposto');
    s.querySelectorAll('[data-wr-scelta]').forEach(function (x, n) { x.disabled = true; x.classList.add(n === o.giusta ? 'giusta' : n === k ? 'sbagliata' : 'altra'); });
    s.querySelector('.wr-esito').textContent = giusta ? ['Esatto!', 'Centro!'][i % 2] : 'Quasi! Era ' + o.scelte[o.giusta].replace(/^Circa/, 'circa') + '.'; if (giusta && window.GJFesta) window.GJFesta(); try { if (navigator.vibrate) navigator.vibrate(giusta ? 30 : 12); } catch (e) {}
    var n = i; setTimeout(function () { if (box && i === n) mostra(i + 1, 1); }, 1900);
  }
  function immagine(o) {
    var c = getComputedStyle(q('.wr-palco')), v = function (k) { return c.getPropertyValue(k).trim(); }, base = { a: v('--a'), b: v('--b'), i: v('--tx'), acc: v('--e'), periodo: R.P.titolo, file: 'gymjourney-' + R.P.da.slice(0, R.P.tipo === 'anno' ? 4 : 7) + '-' + o.id + '.png' }; if (!fermo) pausa(true);
    if (o.id === 'finale') { GJShare.racconto(Object.assign(base, { titolo: R.P.tipo === 'anno' ? 'Il mio ' + R.P.nome : 'Il mio ' + R.P.nome, dati: o.dati, tipo: o.tipo, primo: o.primo })); return; }
    /* il peso assoluto resta nell'app: nell'immagine va solo quanto è cambiato. Le frasi passano alla prima persona */
    var io = GJRacconto.mio, peso = o.id === 'peso', x = { k: io(o.k), n: o.n != null ? (o.pre || '') + fmt(o.n, o.dec || 0) + (o.u === '%' ? '%' : '') : '', u: o.u === '%' ? '' : o.u || '', t: peso ? R.P.tipo === 'anno' ? 'In un anno.' : 'In un mese.' : io(o.t), s: peso || o.id === 'strada' ? '' : io(o.s), quanti: o.quanti || { tavola: 12, proteine: 15 }[o.id] || 1, emoji: o.emoji || (o.id === 'piatti' ? wrPiatto(o.lista[0].nome) : { tavola: '🍕', proteine: '🥚', record: '🏆', top: '🏋️', oro: '☀️', sonno: '🌙', nuovi: '✨', confronto: '📈' }[o.id]) || '' };
    if (peso && !o.pre) { x.n = ''; x.u = ''; x.t = 'Peso stabile.'; }
    if (o.id === 'tipo') { x.k = 'Che tipo sono?'; x.t = 'Sono ' + o.art + (/’$/.test(o.art) ? '' : ' ') + o.nome + '.'; }
    if (o.uno) x.u = o.uno; x.luce = o.id === 'oro';
    x.righe = (o.lista || []).map(function (r, n) { return [(o.id === 'top' ? n + 1 + '. ' : '') + r.nome, r.ora || r.x.split(' · ')[0]]; }).concat((o.righe || []).map(function (r) { return [r.nome, r.diff]; }), (o.motivi || []).map(function (m) { return [m[0] + '  ' + io(m[1]), '']; }), (o.nomi || []).map(function (n) { return [n, '']; }));
    if (WR_TELA[o.id]) x.arte = function (tela, b, T) { WR_TELA[o.id](tela, b, T, { a: base.a, e: base.acc, i: base.i }, o, q('.wr-scene>:last-child')); };
    GJShare.scena(Object.assign(base, x));
  }
  function chiudi() { if (!box) return; conti++; document.removeEventListener('visibilitychange', nascosta); removeEventListener('resize', misura); larga = 0; box.remove(); box = null; document.documentElement.classList.remove('ms-open'); if (da && da.isConnected) da.focus({ preventScroll: true }); }
  function nascosta() { if (document.hidden && box && !fermo) pausa(true); }
  function apri(chiave, da0) {
    chiudi(); R = raccontoDi(chiave); da = da0 || null; fermo = false; i = 0;
    box = document.createElement('div'); box.className = 'wr'; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Il tuo racconto: ' + R.P.titolo);
    box.innerHTML = '<div class="wr-palco"><div class="wr-scene"></div><p class="sr-solo wr-voce" aria-live="polite"></p><button type="button" class="wr-nav wr-prec" aria-label="Scena precedente"></button><button type="button" class="wr-nav wr-succ" aria-label="Scena successiva"></button><div class="wr-alto"><div class="wr-prog" aria-hidden="true">' + R.scene.map(function () { return '<i></i>'; }).join('') + '</div><div class="wr-comandi"><span>GymJourney · ' + esc(R.P.nome) + '</span><button type="button" class="wr-pausa" aria-label="Ferma">' + ico('pausa') + '</button><button type="button" class="wr-condividi" aria-label="Condividi questa scena">' + ico('cond') + '</button><button type="button" class="wr-x" aria-label="Chiudi">' + ico('x') + '</button></div></div></div><p class="wr-gira">Gira il telefono: si vede meglio.</p>';
    document.body.appendChild(box); document.documentElement.classList.add('ms-open'); misura(); addEventListener('resize', misura); mostra(0, 0); box.focus({ preventScroll: true }); document.addEventListener('visibilitychange', nascosta);
    box.addEventListener('animationend', function (e) { if (e.animationName === 'wr-tempo' && !fermo) mostra(i + 1, 1); });
    /* tenere premuto ferma tutto; strisciare di lato cambia scena, verso il basso chiude */
    var x0 = 0, y0 = 0; box.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; tenuto = false; clearTimeout(premuto); if (e.target.closest('.wr-nav') && !fermo) premuto = setTimeout(function () { tenuto = true; box.classList.add('fermo'); }, 260); });
    var su = function (e) { clearTimeout(premuto); if (!box) return; if (tenuto) { box.classList.remove('fermo'); return; } var dx = e.clientX - x0, dy = e.clientY - y0; if (e.type === 'pointerup' && dy > 90 && dy > Math.abs(dx) * 1.4) { tenuto = true; chiudi(); } else if (e.type === 'pointerup' && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) { tenuto = true; if (dx < 0) mostra(i + 1, 1); else if (i) mostra(i - 1, -1); } };
    box.addEventListener('pointerup', su); box.addEventListener('pointercancel', su);
    box.addEventListener('click', function (e) {
      if (tenuto) { tenuto = false; return; } var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('wr-x')) chiudi(); else if (b.classList.contains('wr-pausa')) pausa(!fermo); else if (b.classList.contains('wr-condividi') || b.dataset.wr === 'immagine') immagine(R.scene[i]); else if (b.dataset.wr === 'daccapo') mostra(0, -1); else if (b.dataset.wrScelta != null) scegli(b); else if (b.classList.contains('wr-prec')) mostra(i ? i - 1 : 1, i ? -1 : 1); /* sulla copertina ogni tocco comincia: «Tocca per iniziare» sta a sinistra */ else if (b.classList.contains('wr-succ')) mostra(i + 1, 1);
    });
    box.addEventListener('keydown', function (e) { if (document.querySelector('.gj-share')) return; if (e.key === 'Escape') chiudi(); else if (e.key === 'ArrowRight') mostra(i + 1, 1); else if (e.key === 'ArrowLeft') { if (i) mostra(i - 1, -1); } else if (e.key === ' ' && !/^BUTTON$/.test(e.target.tagName)) { e.preventDefault(); pausa(!fermo); } else if (e.key === 'Tab') { var B = Array.from(box.querySelectorAll('button')).filter(function (b) { return !b.disabled && b.getClientRects().length; }), k = B.indexOf(document.activeElement), n = e.shiftKey ? k - 1 : k + 1; e.preventDefault(); if (B.length) B[(n + B.length) % B.length].focus(); } });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-month-open]'); if (b) { e.preventDefault(); apri(b.dataset.monthOpen, b); } });
  return { apri: apri };
})();
