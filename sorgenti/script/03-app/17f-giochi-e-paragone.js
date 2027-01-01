/* ===================== Il racconto: le figure che girano, i giochi, il paragone =====================
   Completa la regia di 17e-il-tuo-mese.js. Chi decide che cosa raccontare è 14d-racconto.js (e 14e-paragona.js per i due mesi). */

/* ---------- figure ---------- */
function wrCoppa(e, cls) { return '<div class="wr-coppa ' + (cls || '') + '">' + e + '</div>'; }
/* quadrante di dodici ore: h e m sono gli angoli delle lancette, un punto per ogni allenamento */
function wrOrologio(h, m, ore, cls) {
  var su = function (gradi, r) { var a = gradi * Math.PI / 180; return [(60 + Math.sin(a) * r).toFixed(1), (60 - Math.cos(a) * r).toFixed(1)]; }, t = '', p = '';
  for (var i = 0; i < 12; i++) { var a = su(i * 30, 49), b = su(i * 30, i % 3 ? 45 : 41); t += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>'; }
  (ore || []).slice(-24).forEach(function (v, i) { var c = su(v % 720 / 2, 34); p += '<circle class="pu" style="--i:' + i + '" cx="' + c[0] + '" cy="' + c[1] + '" r="2.7"/>'; });
  return '<div class="wr-orologio ' + (cls || '') + '" style="--h:' + h.toFixed(1) + 'deg;--m:' + m.toFixed(1) + 'deg"><svg viewBox="0 0 120 120"><circle class="qu" cx="60" cy="60" r="55"/>' + t + p + '<line class="hh" x1="60" y1="62" x2="60" y2="35"/><line class="mm" x1="60" y1="62" x2="60" y2="20"/><circle class="ce" cx="60" cy="60" r="4.4"/></svg></div>';
}
function wrCiambella(P) { var fatto = 0; return '<div class="wr-ciambella"><svg viewBox="0 0 120 120">' + P.map(function (x, i) { var h = '<circle class="p' + i + '" pathLength="100" cx="60" cy="60" r="43" style="--q:' + Math.max(0.5, x.q - 1.4) + ';--o:' + -fatto + ';--i:' + i + '"/>'; fatto += x.q; return h; }).join('') + '</svg></div>'; }
function wrLegenda(P) { return '<ul class="wr-leg">' + P.map(function (x, i) { return '<li style="--i:' + (i + 2) + '"><i class="p' + i + '"></i><span>' + esc(x.nome) + '</span><b>' + x.q + '%</b></li>'; }).join('') + '</ul>'; }
/* pista d'atletica vista dall'alto: r è la corsia */
function wrCorsia(r) { return 'M31 ' + (31 - r) + 'H69A' + r + ' ' + r + ' 0 0 1 69 ' + (31 + r) + 'H31A' + r + ' ' + r + ' 0 0 1 31 ' + (31 - r) + 'Z'; }
function wrMotivi(o, da) { return '<ul class="wr-mot">' + o.motivi.map(function (m, i) { return '<li style="--i:' + (i + (da || 3)) + '"><i>' + m[0] + '</i><span>' + esc(m[1]) + '</span></li>'; }).join('') + '</ul>'; }
/* una scritta grande che sta sempre in una riga: «1 h 22», «18:30» */
function wrOra(i, t) { return '<b class="wr-mega una wr-r" style="--i:' + i + ';--l:' + wrLargo(t) + '"><span>' + esc(t) + '</span></b>'; }
function wrTitolo(o) { return wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2'); }

/* quanto pende ogni cartellino */
var WR_STORTI = [-4, 3, -2, 4, -3, 2];
Object.assign(WR, {
  'missione-esito': function (o) { return wrDue('<div class="wr-anello conta" style="--q:' + o.q.toFixed(3) + '"><svg viewBox="0 0 120 120"><circle class="gu" cx="60" cy="60" r="50"/><circle class="va" pathLength="1" cx="60" cy="60" r="50"/></svg><em>' + o.emoji + '</em></div>', o.uno ? wrR(0, 'wr-k', esc(o.k), 'p') + wrOra(1, o.uno) + wrR(2, 'wr-u', esc(o.u), 'p') + wrFrasi(o, 3) : wrBase(o)); },
  camminata: function (o) { return wrDue(wrOrologio(0, 0, null, 'gira'), wrBase(o)); },
  volata: function (o) { return wrDue(wrFila('🔥', o.quanti), wrBase(o)); },
  pista: function (o) { return wrDue('<div class="wr-pista"><svg viewBox="0 0 100 62"><path class="te" d="' + wrCorsia(18) + '"/>' + [9.6, 13.8, 22.2, 26.4].map(function (r) { return '<path class="ri" d="' + wrCorsia(r) + '"/>'; }).join('') + '<path class="st" d="' + wrCorsia(18) + '"/></svg><i data-lungo="1"><u>🏃</u></i></div>', wrBase(o)); },
  orologio: function (o) { var m = o.ore.reduce(function (s, v) { return s + v; }, 0) / o.ore.length; return wrDue(wrOrologio(m % 720 / 2, m % 60 * 6, o.ore), wrR(0, 'wr-k', esc(o.k), 'p') + wrOra(1, o.uno) + wrFrasi(o, 3)); },
  equilibrio: function (o) { return wrDue(wrCiambella(o.parti), wrTitolo({ k: 'La tua palestra', t: o.k }) + wrLegenda(o.parti)); },
  macro: function (o) { return wrDue(wrCiambella(o.parti), wrTitolo({ k: 'Nel tuo piatto', t: o.k }) + wrLegenda(o.parti)); },
  lunga: function (o) { return wrDue('<div class="wr-anello conta" style="--q:' + o.q.toFixed(3) + '"><svg viewBox="0 0 120 120"><circle class="gu" cx="60" cy="60" r="50"/><circle class="va" pathLength="1" cx="60" cy="60" r="50"/></svg><em>⏱️</em></div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrOra(1, o.uno) + wrFrasi(o, 3)); },
  /* gli sgarri: un cartellino per giorno, quanto sono costati, e pace */
  sgarri: function (o) {
    var L = o.giorni, n = L.length + (o.altri ? 1 : 0), c = n < 3 ? n : n === 4 ? 2 : 3;
    return wrDue(n ? '<ul class="wr-sgarri" style="--c:' + c + ';--r:' + Math.ceil(n / c) + ';--m:' + [0, 52, 42][n < 3 ? n : 0] + '">' + L.map(function (g, i) { return '<li style="--i:' + i + ';--g:' + WR_STORTI[i % 6] + 'deg"><i aria-hidden="true">' + g.e + '</i><b>' + esc(g.g) + '</b><small>' + fmt(g.kcal, 0) + ' kcal</small></li>'; }).join('') + (o.altri ? '<li class="altri" style="--i:' + L.length + ';--g:' + WR_STORTI[L.length % 6] + 'deg"><b>+' + o.altri + '</b><small>' + (o.altri === 1 ? 'altro' : 'altri') + '</small></li>' : '') + '</ul>' : wrCoppa(o.emoji),
      wrR(0, 'wr-k', esc(o.k), 'p') + '<div class="wr-inriga">' + wrNumero(o, 1) + wrR(2, 'wr-u', esc(o.u), 'p') + '</div>' + (o.costo ? '<p class="wr-pari"><small>' + esc(o.costo[0]) + '</small><b style="--l:' + wrLargo(o.costo[1]) + '">' + esc(o.costo[1]) + '</b><span>' + esc(o.costo[2]) + '</span></p>' : o.t ? wrR(3, 'wr-t', esc(o.t), 'p') : '') + (o.s ? wrR(5, 'wr-p', esc(o.s), 'p') : ''));
  },
  ritmo: function (o) { return WR.presenza(o); },
  corrente: function (o) { return wrDue(wrCoppa(o.emoji, o.emoji === '💡' ? 'luce' : ''), wrBase(o)); },
  settimana: function (o) { return wrDue(wrCoppa(o.emoji), wrTitolo(o) + wrMotivi(o)); },
  'giorno-uno': function (o) { return wrDue(wrCoppa(o.emoji), wrTitolo(o) + wrMotivi(o)); },
  mesi: function (o) { return '<div class="wr-lato">' + wrR(0, 'wr-tt', esc(o.k), 'h2') + '<ol class="wr-mesi">' + o.mesi.map(function (x, i) { var c = WR_MESI[+x.k.slice(5) - 1]; return '<li style="--i:' + (i + 1) + ';--c1:' + c[0] + ';--c2:' + c[1] + '"><b>' + esc(x.nome) + '</b><span>' + x.x.split(' · ').map(function (y) { return '<u>' + esc(y) + '</u>'; }).join('') + '</span></li>'; }).join('') + '</ol></div>'; },
  /* il giorno d'oro da grattare: sotto c'è già tutto, il telo si consuma con il dito */
  gratta: function (o) { return wrDue(wrCoppa('☀️', 'sole'), wrR(0, 'wr-k', esc(o.k), 'p') + '<div class="wr-gratta wr-g"><div class="sotto">' + '<h2 class="wr-tt">' + esc(o.t) + '</h2>' + wrMotivi(o) + '</div><canvas aria-hidden="true"></canvas></div><button type="button" class="wr-scopri" data-wr-scopri>Scopri</button>'); }
});
WR.ripetizioni = WR.estremi = WR['passi-giorni']; WR.allora = WR.confronto;
WR.tavola = function (o) { return wrPioggia(o.emoji, 8) + '<div class="wr-giu">' + wrBase(o) + '</div>'; };
WR.proteine = function (o) { return wrDue(wrFila(o.emoji, 15), wrBase(o)); };
Object.assign(WR_TELA, {
  ritmo: WR_TELA.presenza, ripetizioni: WR_TELA['passi-giorni'], estremi: WR_TELA['passi-giorni'],
  equilibrio: function (x, b, T, c, o) { var R = Math.min(b.W, b.H) / 2 * 0.82, X = b.X + b.W / 2, Y = b.Y + b.H / 2, a = -Math.PI / 2; o.parti.forEach(function (p, i) { var z = a + p.q / 100 * 2 * Math.PI; x.beginPath(); x.arc(X, Y, R, a + 0.03, z - 0.03); x.lineWidth = R * 0.5; x.strokeStyle = ['#D92D0F', '#0B7A5B', '#3B2BD0'][i]; x.stroke(); a = z; }); }
}); WR_TELA.macro = WR_TELA.equilibrio;
WR_TELA.sgarri = function (x, b, T, c, o) {
  var L = o.giorni.map(function (g) { return [g.e, g.g, fmt(g.kcal, 0) + ' kcal']; }).concat(o.altri ? [['', '+' + o.altri, o.altri === 1 ? 'altro' : 'altri']] : []), n = L.length, col = n < 3 ? n : n === 4 ? 2 : 3, r = Math.ceil(n / col), w = Math.min(b.W / col / 1.12, b.H / r / 1.28, 430), h = w * 1.12;
  if (!n) return T.text(x, o.emoji, b.X + b.W / 2, b.Y + b.H * 0.7, { px: Math.min(420, b.H * 0.8), align: 'center' });
  L.forEach(function (l, i) { var g = Math.floor(i / col), m = Math.min(col, n - g * col); x.save(); x.translate(b.X + b.W / 2 + (i % col - (m - 1) / 2) * w * 1.12, b.Y + b.H / 2 + (g - (r - 1) / 2) * h * 1.1); x.rotate(WR_STORTI[i % 6] * Math.PI / 180); T.rr(x, -w / 2, -h / 2, w, h, w * 0.16, '#fff'); if (l[0]) T.text(x, l[0], 0, h * 0.06, { px: Math.round(w * 0.44), align: 'center', color: '#3A0628' }); T.text(x, l[1], 0, h * (l[0] ? 0.27 : 0.06), { px: Math.round(w * (l[0] ? 0.19 : 0.34)), w: 900, color: '#3A0628', align: 'center' }); T.text(x, l[2], 0, h * (l[0] ? 0.4 : 0.24), { px: Math.round(w * 0.12), w: 650, color: '#3A0628', align: 'center' }); x.restore(); });
};
Object.assign(WR_SCENE, { sgarri: 'confetto raggi', 'quiz-deficit': 'ametista quadri', 'missione-esito': 'menta onde', 'cursore-passi': 'indaco onde', 'quiz-giorno': 'petrolio punti', 'vero-passi': 'ciliegia raggi', camminata: 'crema strisce', volata: 'fiamma raggi', pista: 'menta strisce', 'chi-sono': 'petrolio onde', ordina: 'indaco quadri', intruso: 'ciliegia punti', orologio: 'cielo raggi', ripetizioni: 'corallo strisce', equilibrio: 'crema onde', lunga: 'cielo onde', ritmo: 'verde punti', 'quiz-volume': 'indaco punti', 'quiz-muscolo': 'ciliegia onde', 'vero-muscoli': 'petrolio raggi', 'cursore-kcal': 'indaco onde', 'quiz-piatto': 'petrolio quadri', 'quiz-settimana': 'prugna punti', 'vero-proteine': 'ciliegia strisce', macro: 'crema punti', corrente: 'notte raggi', estremi: 'corallo punti', carte: 'prugna raggi', settimana: 'menta raggi', 'giorno-uno': 'verde raggi', allora: 'notte strisce', mesi: 'nero strisce', missione: 'ametista onde',
  'vs-copertina': 'nero onde', 'vs-passi': 'notte onde', 'vs-corsa': 'nero strisce', 'vs-palestra': 'prugna raggi', 'vs-volume': 'notte punti', 'vs-forza': 'nero quadri', 'vs-muscoli': 'luna onde', 'vs-tempo': 'petrolio strisce', 'vs-diario': 'notte quadri', 'vs-centro': 'prugna onde', 'vs-kcal': 'nero raggi', 'vs-proteine': 'petrolio punti', 'vs-sonno': 'luna punti', 'vs-peso': 'notte strisce', 'vs-finale': 'nero onde' });

/* ---------- i giochi. Tutto ciò che si tocca sta in .wr-g: lì un dito che striscia non cambia scena ---------- */
var WR_FIGURE = { 'quiz-giorno': '🥇', intruso: '🕵️', 'quiz-volume': '⚖️', 'quiz-muscolo': '💪', 'quiz-piatto': '🍽️', 'quiz-settimana': '🗓️' };
var WR_GIOCHI = {
  scelta: function (o) {
    /* tre carte, ognuna con il suo mucchio: si tocca quella che si crede giusta */
    if (o.mazzo) return wrDue('<div class="wr-sc wr-tris">' + o.scelte.map(function (s, i) { var p = s.split(' '); return '<button type="button" data-wr-scelta="' + i + '" style="--i:' + (i * 1.4 + 1).toFixed(1) + ';--l:' + wrLargo(p[0]) + '"><span><i aria-hidden="true">' + new Array(o.mazzo[i] + 1).join('<u>' + o.emoji + '</u>') + '</i><b>' + esc(p[0]) + '</b><small>' + esc(p[1]) + '</small></span></button>'; }).join('') + '</div>', wrTitolo(o) + '<p class="wr-esito" aria-live="polite">' + esc(o.invito) + '</p>');
    var arte = o.indizi ? '<ul class="wr-indizi">' + o.indizi.map(function (t, i) { return '<li style="--i:' + (i * 5 + 1) + '"><i>' + (i + 1) + '</i><span>' + esc(t) + '</span></li>'; }).join('') + '</ul>' : o.vf ? '<div class="wr-vf" aria-hidden="true"><b>V</b><i>o</i><b>F</b></div>' : '<div class="wr-domanda' + (WR_FIGURE[o.id] ? ' figura' : '') + '" aria-hidden="true">' + (WR_FIGURE[o.id] || '?') + '</div>';
    return wrDue(arte, wrTitolo(o) + '<div class="wr-sc' + (o.scelte.length === 2 ? ' due' : o.scelte.length > 3 ? ' tante' : '') + '">' + o.scelte.map(function (s, i) { return '<button type="button" data-wr-scelta="' + i + '" style="--i:' + (i + 3) + '">' + esc(s) + '</button>'; }).join('') + '</div><p class="wr-esito" aria-live="polite"></p>');
  },
  cursore: function (o) {
    return wrDue('<div class="wr-cur" aria-hidden="true"><b style="--l:' + wrLargo(fmt(o.max, 0)) + '">' + fmt(o.parte, 0) + '</b><span>' + esc(o.u) + '</span></div>', wrTitolo(o) + '<div class="wr-corsia wr-g" style="--v:' + ((o.vero - o.min) / (o.max - o.min)).toFixed(4) + ';--p:' + ((o.parte - o.min) / (o.max - o.min)).toFixed(4) + '"><input type="range" min="' + o.min + '" max="' + o.max + '" step="' + o.passo + '" value="' + o.parte + '" aria-label="' + esc(o.t) + '"><i class="qui" aria-hidden="true"></i><p aria-hidden="true"><span>' + fmt(o.min, 0) + '</span><span>' + fmt(o.max, 0) + '</span></p></div><div class="wr-fondo"><button type="button" class="wr-scopri" data-wr-scopri>Scopri</button><p class="wr-esito" aria-live="polite"></p></div>');
  },
  ordina: function (o) { return wrDue('<div class="wr-podio" aria-hidden="true"><i>2</i><i>1</i><i>3</i></div>', wrTitolo(o) + '<div class="wr-sc wr-ord">' + o.voci.map(function (v, i) { return '<button type="button" data-wr-ord="' + i + '" style="--i:' + (i + 3) + '"><span class="riga"><i></i><span>' + esc(v.nome) + '</span><em></em></span></button>'; }).join('') + '</div><p class="wr-esito" aria-live="polite">Toccali uno alla volta.</p>'); },
  carte: function (o) { return wrDue('<div class="wr-mazzo">' + o.carte.map(function (c, i) { return '<button type="button" data-wr-carta="' + i + '" style="--i:' + i + '" aria-label="Carta ' + (i + 1) + '"><span class="giro"><span class="ret"><b>?</b></span><span class="fro"><i>' + c[0] + '</i><b style="--l:' + wrLargo(c[1]) + '">' + esc(c[1]) + '</b><small>' + esc(c[2]) + '</small></span></span></button>'; }).join('') + '</div>', wrTitolo(o) + '<p class="wr-esito" aria-live="polite"></p>'); },
  missione: function (o) { var p = o.proposte[0]; return wrDue(wrCoppa(p.e), wrR(0, 'wr-k', esc(o.k), 'p') + '<h2 class="wr-tt">' + esc(cap(p.testo)) + '</h2><p class="wr-p wr-miss-da">' + esc(p.da) + '</p><div class="wr-az"><button type="button" data-wr-miss="si">' + (o.presa ? 'È la mia' : 'Ci sto') + '</button>' + (o.proposte.length > 1 ? '<button type="button" data-wr-miss="altra">Un’altra</button>' : '') + '</div><p class="wr-esito" aria-live="polite"></p>'); },
  torri: function (o) { return WR.torri(o); }
};
function wrQuiz(o) { return WR_GIOCHI[o.gioco || 'scelta'](o); }
/* la missione accettata sta nelle preferenze (settings/main.missioni, un mese per chiave): il racconto di quel mese dirà com'è andata */
function missioneSalva(mese, p) {
  var tutte = Object.assign({}, state.settings.missioni || {}), k; tutte[mese] = { t: p.t, v: p.v }; k = Object.keys(tutte).sort(); while (k.length > 12) delete tutte[k.shift()];
  var main = Object.assign({}, state.settings, { missioni: tutte }); state.settings = main; saveDoc('settings/main', main); if (typeof renderMonthBanner === 'function') renderMonthBanner();
}

/* ---------- il paragone: due torri per ogni voce, con i colori dei due mesi. Con un amico (o.facce) ci sono anche le foto ---------- */
function wrFa(o, i) { return o.facce ? '<span class="fa" aria-hidden="true">' + Sfida.faccia(o.facce[i]) + '</span>' : ''; }
function wrChi(o, i) { return '<div class="chi ' + 'ab'[i] + '" style="--i:' + i + '">' + wrFa(o, i) + '<b class="wr-mega" style="--l:' + wrParola(o.nomi[i]) + '"><span>' + esc(o.nomi[i]) + '</span></b></div>'; }
function wrVinti(o) { return '<div class="wr-vinti" aria-hidden="true">' + [0, 1].map(function (i) { return '<span class="' + 'ab'[i] + '">' + wrFa(o, i) + '<b>' + o.vinti[i] + '</b></span>'; }).join('') + '</div>'; }
Object.assign(WR, {
  'vs-copertina': function (o) { if (o.facce) return '<div class="wr-spacca" aria-hidden="true"><i></i><i></i></div><div class="wr-lato wr-duello facce">' + wrChi(o, 0) + '<em>VS</em>' + wrChi(o, 1) + '</div><div class="wr-giu">' + wrR(0, 'wr-k', esc(o.k), 'p') + wrR(4, 'wr-p', esc(o.s), 'p') + '<p class="wr-tocca">Tocca per iniziare</p></div>'; return '<div class="wr-spacca" aria-hidden="true"><i></i><i></i></div><div class="wr-lato wr-duello">' + wrMega(1, o.nomi[0]) + '<em>VS</em>' + wrMega(3, o.nomi[1]) + '</div><div class="wr-giu">' + wrR(0, 'wr-k', esc(o.k), 'p') + wrR(4, 'wr-p', esc(o.s), 'p') + '<p class="wr-tocca">Tocca per iniziare</p></div>'; },
  torri: function (o) {
    var mx = Math.max(o.v[0], o.v[1]) || 1, g = o.quiz ? 'button type="button"' : 'div', torre = function (i) { return '<' + g + (o.quiz ? ' data-wr-torre="' + i + '" aria-label="' + esc(o.nomi[i]) + '"' : '') + ' class="wr-torre ' + 'ab'[i] + (o.vince === 'ab'[i] ? ' vince' : '') + '" style="--h:' + (o.v[i] / mx).toFixed(3) + ';--i:' + i + '"><span class="col"></span><span class="su"><em>👑</em><b style="--l:' + wrLargo(o.testi[i]) + '">' + esc(o.testi[i]) + '</b></span>' + wrFa(o, i) + '<small>' + esc(o.nomi[i]) + '</small></' + (o.quiz ? 'button' : 'div') + '>'; };
    return wrDue('<div class="wr-torri' + (o.quiz ? ' copre' : '') + (o.facce ? ' facce' : '') + '">' + torre(0) + torre(1) + '</div>', wrR(0, 'wr-k', o.emoji + '&ensp;' + esc(o.k), 'p') + (o.quiz ? wrR(1, 'wr-tt', esc(o.domanda), 'h2') + '<p class="wr-esito" aria-live="polite">Tocca la torre.</p>' : wrR(1, 'wr-tt', esc(o.t), 'h2') + (o.s ? wrR(3, 'wr-p', esc(o.s), 'p') : '')));
  },
  'vs-corsa': function (o) {
    var n = Math.max(o.linee[0].length, o.linee[1].length), mx = Math.max(o.linee[0][o.linee[0].length - 1], o.linee[1][o.linee[1].length - 1]), X = function (i) { return n > 1 ? i / (n - 1) * 100 : 0; }, Y = function (v) { return 100 - v / mx * 96; }, fine = o.linee.map(function (l) { return { x: X(l.length - 1), y: Y(l[l.length - 1]) }; });
    return wrDue('<div class="wr-gara"><div class="wr-svela"><div><svg viewBox="0 0 100 100" preserveAspectRatio="none">' + o.linee.map(function (l, k) { return '<path class="' + 'ab'[k] + '" d="' + l.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(v).toFixed(2); }).join('') + '"/>'; }).join('') + '</svg></div></div>' + fine.map(function (p, k) { return '<i class="' + 'ab'[k] + '" style="left:' + p.x.toFixed(1) + '%;top:' + p.y.toFixed(1) + '%"></i>'; }).join('') + '<p>' + o.nomi.map(function (n, k) { return '<span class="' + 'ab'[k] + '">' + esc(n) + '</span>'; }).join('') + '</p></div>', wrTitolo(o) + (o.s ? wrR(3, 'wr-p', esc(o.s), 'p') : ''));
  },
  'vs-forza': function (o) { return '<div class="wr-lato">' + wrTitolo(o) + '<div class="wr-prove"><p class="capi"><span class="a">' + esc(o.nomi[0]) + '</span><span class="b">' + esc(o.nomi[1]) + '</span></p>' + o.prove.map(function (r, i) { return '<div style="--i:' + (i + 3) + '"><b>' + esc(r.nome) + '</b><span class="a' + (r.vince === 'a' ? ' su' : '') + '">' + esc(r.a) + '</span><span class="b' + (r.vince === 'b' ? ' su' : '') + '">' + esc(r.b) + '</span></div>'; }).join('') + '</div></div>'; },
  'vs-muscoli': function (o) { return wrDue('<div class="wr-corpi">' + [0, 1].map(function (i) { return '<div class="' + 'ab'[i] + '"><svg viewBox="0 0 100 ' + (wrDietro(o.chiavi[i]) ? 222 : 200) + '" data-corpo="' + 'ab'[i] + '"></svg></div>'; }).join('') + '</div>', wrTitolo(o) + '<div class="wr-dueN">' + [0, 1].map(function (i) { return '<p class="' + 'ab'[i] + '"><small>' + esc(o.nomi[i]) + '</small><b>' + esc(o.muscoli[i]) + '</b></p>'; }).join('') + '</div>'); },
  'vs-finale': function (o) {
    return '<div class="wr-lato wr-fin wr-vsfin">' + wrR(0, 'wr-k', esc(o.t), 'p') + (o.righe.length ? '<div class="wr-tab">' + (o.facce ? '<p class="volti"><span></span>' + wrFa(o, 0) + wrFa(o, 1) + '</p>' : '') + '<p class="punti' + (Math.max(o.punti[0], o.punti[1]) > 99 ? ' tre' : '') + '"><span></span><b class="a">' + o.punti[0] + '</b><b class="b">' + o.punti[1] + '</b></p><p class="capi"><span></span><span class="a">' + esc(o.nomi[0]) + '</span><span class="b">' + esc(o.nomi[1]) + '</span></p>' + o.righe.map(function (r, i) { return '<div style="--i:' + (i + 1) + '"><span>' + esc(r.nome) + '</span><b class="a' + (r.vince === 'a' ? ' su' : '') + '">' + esc(r.a) + '</b><b class="b' + (r.vince === 'b' ? ' su' : '') + '">' + esc(r.b) + '</b></div>'; }).join('') + '</div>' : '') + (o.s ? wrR(8, 'wr-p', esc(o.s), 'p') : '') + (o.righe.length ? '<div class="wr-az"><button type="button" data-wr="immagine">Condividi</button><button type="button" data-wr="daccapo">Rivedi</button></div>' : '') + '</div>';
  }
});
/* ---------- la sfida finita: chi ha vinto, con la sua faccia ---------- */
WR['sf-vince'] = function (o) { return wrDue('<div class="wr-vince n' + Math.min(3, o.tutti.length) + '">' + o.tutti.slice(0, 3).map(function (u, n) { return '<div style="--i:' + n + '"><em>👑</em>' + Sfida.faccia(u) + '</div>'; }).join('') + '</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrMega(1, o.t) + (o.s ? wrR(3, 'wr-p', esc(o.s), 'p') : '')); };
WR['sf-classifica'] = WR.top;
/* ---------- un mese, o un anno, con un amico ---------- */
Object.assign(WR, {
  'am-sedute': function (o) { return '<div class="wr-lato">' + wrTitolo(o) + '<div class="wr-sedute">' + o.sedute.map(function (x, i) { return '<div class="' + 'ab'[i] + '" style="--i:' + (i + 1) + '">' + wrFa(o, i) + '<p><small>' + esc(o.nomi[i]) + ', ' + esc(x[1]) + '</small><b>' + esc(x[0]) + '</b></p></div>'; }).join('') + '</div></div>'; },
  'am-giorni': function (o) { var v = (parseD(o.cal[0].d).getDay() + 6) % 7, h = new Array(v + 1).join('<i class="fuori"></i>'); return wrDue('<div class="wr-griglia due" style="--r:' + Math.ceil((o.cal.length + v) / 7) + '">' + h + o.cal.map(function (g, i) { var k = i + v; return '<i class="' + (/^(a|b|pari)$/.test(g.chi) ? g.chi : 'no') + '" style="--o:' + (Math.floor(k / 7) + k % 7) + '">' + +g.d.slice(8) + '</i>'; }).join('') + '</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrVinti(o) + wrFrasi(o, 2)); },
  'am-mesi': function (o) { return wrDue('<div class="wr-mm">' + o.mm.map(function (m, i) { return '<i class="' + (m.n && m.vince ? m.vince : 'no') + '" style="--i:' + i + '"><small>' + cap(MESI[+m.k.slice(5) - 1]) + '</small><b>' + (m.n ? m.a + '–' + m.b : '·') + '</b></i>'; }).join('') + '</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrVinti(o) + wrFrasi(o, 2)); },
  'am-insieme': function (o) { return WR.passi(o); }
});
Object.assign(WR_TELA, {
  'am-insieme': WR_TELA.passi,
  'am-giorni': function (x, b, T, c, o) { var v = (parseD(o.cal[0].d).getDay() + 6) % 7, r = Math.ceil((o.cal.length + v) / 7), q = Math.min(b.W / 7, b.H / r), l = q * 0.87, X0 = b.X + (b.W - 7 * q) / 2, Y0 = b.Y + (b.H - r * q) / 2; o.cal.forEach(function (g, i) { var k = i + v, X = X0 + k % 7 * q, Y = Y0 + Math.floor(k / 7) * q, su = /^(a|b|pari)$/.test(g.chi); T.rr(x, X, Y, l, l, l * 0.3, { a: '#FF9250', b: '#4FA3FF', pari: '#FFE98F' }[g.chi] || 'rgba(255,255,255,.1)'); T.text(x, String(+g.d.slice(8)), X + l / 2, Y + l * 0.64, { px: Math.round(l * 0.38), w: 750, color: su ? '#0B0B14' : '#fff', align: 'center' }); }); },
  'am-mesi': function (x, b, T, c, o) { var q = Math.min(b.W / 4, b.H / 3), l = q * 0.9, X0 = b.X + (b.W - 4 * q) / 2, Y0 = b.Y + (b.H - 3 * q) / 2; o.mm.forEach(function (m, i) { var X = X0 + i % 4 * q, Y = Y0 + Math.floor(i / 4) * q, su = m.n && m.vince, col = su ? '#0B0B14' : '#fff'; T.rr(x, X, Y, l, l, l * 0.22, su ? { a: '#FF9250', b: '#4FA3FF', pari: '#FFE98F' }[m.vince] : 'rgba(255,255,255,.1)'); T.text(x, cap(MESI[+m.k.slice(5) - 1]), X + l / 2, Y + l * 0.42, { px: Math.round(l * 0.2), w: 700, color: col, align: 'center' }); T.text(x, m.n ? m.a + '–' + m.b : '·', X + l / 2, Y + l * 0.72, { px: Math.round(l * 0.24), w: 850, color: col, align: 'center' }); }); }
});
Object.assign(WR_SCENE, { 'vs-record': 'petrolio raggi', 'vs-fila': 'luna strisce', 'am-sedute': 'nero quadri', 'am-giorni': 'notte punti', 'am-mesi': 'notte onde', 'am-insieme': 'acqua onde' });
Object.assign(WR_SCENE, { 'vs-punti': 'nero raggi', 'sf-vince': 'oro raggi', 'sf-classifica': 'menta strisce' });
/* i muscoli che si vedono da dietro */
function wrDietro(k) { return /^(dorsali|trapezio|spalle_post|lombari|glutei|femorali|tricipiti|polpacci)$/.test(k); }
/* due colori che si distinguono: ogni mese ha il suo, ma se i due si somigliano (novembre e dicembre) il primo ne prende un altro */
function wrTinta(h) { var n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, a = Math.max(r, g, b), z = Math.min(r, g, b), d = a - z; return !d ? 0 : 60 * (a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4); }
function wrColoriDue(a, b) { var B = WR_MESI[+b.slice(5) - 1], lontano = function (c) { var d = Math.abs(wrTinta(c[0]) - wrTinta(B[0])); return Math.min(d, 360 - d) >= 62; }; return [[WR_MESI[+a.slice(5) - 1], WR_MESI[2], WR_MESI[4], WR_MESI[0], WR_MESI[1]].filter(lontano)[0], B]; }
