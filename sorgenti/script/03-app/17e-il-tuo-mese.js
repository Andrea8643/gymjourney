/* ===================== Il tuo mese, il tuo anno, tutto il percorso, il paragone: la regia =====================
   GJRacconto (14d-racconto.js) e GJParagona (14e-paragona.js) scrivono le scene dai dati; qui si mettono in scena: palco a tutto
   schermo, una scena alla volta, che avanza da sola. Figure nuove, giochi e paragone sono in 17f-giochi-e-paragone.js. Si tocca a destra per andare avanti, a sinistra per tornare, si tiene premuto per fermare. Gli stili sono in
   stili/18-racconto.css, uguali nei due temi. */

/* ---------- dai dati dell'app a quelli del racconto ---------- */
function primoGiornoDati() { var p = null, v = function (d) { if (GJM.date.valid(d) && (!p || d < p)) p = d; }; state.days.forEach(function (g, d) { if (g.kcal > 0 || g.steps > 0 || g.weight > 0 || g.note) v(d); }); state.workouts.forEach(function (w) { v(w.date); }); return p; }
/* meta è l'obiettivo di calorie di quel giorno; piano è il deficit che ci sarebbe stato mangiando quello (chi mangia meno consuma anche un po' meno a digerire) */
function raccontoGiorni(da, a) {
  var t = todayStr(), out = [], conSeduta = {}; state.workouts.forEach(function (w) { conSeduta[w.date] = 1; });
  for (var d = da; d <= a && d <= t; d = addDays(d, 1)) {
    var g = state.days.get(d) || {}, x = GJM.intakeOf(g, d === t), b = x.usable ? balOf(d) : null, T = b ? dayTarget(d) : null, meta = T ? T.range ? T.range[1] : T.kcal : null;
    out.push({ d: d, kcal: x.usable ? x.kcal : null, piena: !!x.usable, stato: x.usable ? kcalStatus(x.kcal, d) : 'none', passi: g.steps > 0 ? +g.steps : 0, prot: g.protein > 0 ? +g.protein : 0, carb: g.carbs > 0 ? +g.carbs : 0, gras: g.fat > 0 ? +g.fat : 0, sonno: g.sleepH > 0 ? +g.sleepH : 0, nota: typeof g.note === 'string' ? g.note : '', pasti: (g.meals || []).filter(function (m) { return !m.adj && !/^(totale|correzione|integratori)$/i.test(m.slot || ''); }).map(function (m) { return String(m.name || ''); }), bil: b ? b.v : null, meta: meta > 0 ? meta : null, piano: b && meta > 0 ? b.C - GJM.K.TEF * (b.intake - meta) - meta : null, qualcosa: g.kcal > 0 || g.steps > 0 || g.weight > 0 || x.usable || !!conSeduta[d] });
  }
  return out;
}
/* '2026-12' è un mese, '2026' un anno, 'tutto' il percorso dal primo giorno a oggi; si parte dal primo giorno in cui c'è qualcosa.
   soli = solo i primi n giorni del mese, per confrontarli con gli stessi giorni di un altro */
function raccontoDati(chiave, soli) {
  var tutto = chiave === 'tutto', anno = chiave.length === 4, t = todayStr(), dopo = function (k) { return anno ? String(+k + 1) + '-01-01' : ymd(new Date(+k.slice(0, 4), +k.slice(5), 1)); }, inizio = function (k) { return anno ? k + '-01-01' : k + '-01'; }, primo = primoGiornoDati();
  var da = tutto ? primo || t : inizio(chiave), a = tutto ? t : addDays(dopo(chiave), -1), pda = null, pa = null; if (soli && addDays(da, soli - 1) < a) a = addDays(da, soli - 1); if (primo && primo > da && primo <= a) da = primo;
  if (!tutto && !soli) { pda = inizio(anno ? String(+chiave - 1) : ymd(new Date(+chiave.slice(0, 4), +chiave.slice(5) - 2, 1)).slice(0, 7)); pa = addDays(inizio(chiave), -1); if (primo && primo > pda && primo <= pa) pda = primo; }
  var sedute = Array.from(state.workouts.values()).filter(function (w) { return GJM.date.valid(w.date) && w.date <= t; }).sort(function (x, y) { return x.date < y.date ? -1 : 1; }).map(function (w) {
    return { d: w.date, titolo: normTitle(w.title), min: w.durMin, ora: w.start || '', esercizi: (w.exercises || []).map(function (ex) {
      /* negli esercizi assistiti setsOf dà il peso davvero sollevato; se non può (manca il peso del corpo) l'aiuto non è un carico */
      var serie = setsOf(ex, w.date).filter(function (s) { return s.reps > 0; }), aiuto = isAssisted(ex.name) && serie.some(function (s) { return s.help == null; });
      return { nome: String(ex.name || '').trim(), cardio: cardioExercise(ex.name), assistito: aiuto, serie: serie.map(function (s) { return { kg: s.kg > 0 && !aiuto ? s.kg : 0, rip: s.reps }; }), muscoli: exMuscles(ex.name) || {} };
    }) };
  });
  var fine = a < t ? a : t, livelli = raccontoLivelli(t), linea = [];
  var pesate = weightsSeries().filter(function (p) { return p.d >= da && p.d <= fine; });
  if (livelli) { for (var d = da; d <= fine; d = addDays(d, 1)) if (livelli[d] > 0) linea.push({ d: d, w: livelli[d] }); }
  if (linea.length < 5) linea = pesate.map(function (p) { var v = pesate.filter(function (q) { return Math.abs(diffDays(p.d, q.d)) <= 3; }); return { d: p.d, w: v.reduce(function (s, q) { return s + q.w; }, 0) / v.length }; });
  if (pesate.length < 3) linea = [];
  var s = S(), ora = null; try { ora = weightNow(); } catch (e) {}
  return { oggi: t, nome: s.name || '', tipo: tutto ? 'percorso' : anno ? 'anno' : 'mese', da: da, a: a, giorni: raccontoGiorni(da, a), prima: pa && primo && primo <= pa ? { da: pda, a: pa, giorni: raccontoGiorni(pda, pa) } : null, sedute: sedute, muscoli: MUSC, gruppi: { Spinta: PUSH, Tirata: PULL, Gambe: LEGS }, missioni: S().missioni || null, kcalKg: KCAL_KG * GJM.rhoScale(goalDir() || -1), verso: goalDir(),
    linea: linea, pesate: pesate.map(function (p) { return { d: p.d, w: p.w }; }), pesoDa: linea.length ? linea[0].w : null, pesoA: linea.length ? linea[linea.length - 1].w : null,
    obiettivo: goalDir() && ora ? { inizio: s.startWeight, meta: s.goalWeight, ora: ora.w, verso: goalDir(), arrivo: arrivoPrevisto() } : null };
}
/* il peso vero giorno per giorno; per un paragone serve due volte */
function raccontoLivelli(t) { if (!state.wrLiv || state.wrLiv.E !== state.E) { var L = null; try { L = GJM.levelHistory(GJM.prepare(engineD(), t)); } catch (e) {} state.wrLiv = { E: state.E, L: L }; } return state.wrLiv.L; }
/* '2026-12~2027-01' sono due mesi da paragonare, '2026-12~2027-01~7' i loro primi sette giorni */
function raccontoDi(chiave) {
  if (/^sfida:/.test(chiave)) return Sfida && Sfida.racconto(chiave.slice(6)); /* la storia di una settimana finita (15a-sfida.js) */
  if (/^amico:/.test(chiave)) return Mesi && Mesi.racconto(chiave.slice(6)); /* un mese o un anno con un amico (15c-mesi-in-due.js) */
  var p = chiave.split('~'); if (p.length < 2) return GJRacconto.scrivi(raccontoDati(chiave));
  var n = +p[2] || 0, nome = function (k, altro) { return MESI_L[+k.slice(5) - 1] + (k.slice(5) === altro.slice(5) ? ' ' + k.slice(0, 4) : ''); }, r = GJParagona.scrivi(raccontoDati(p[0], n), raccontoDati(p[1], n), { nomi: [nome(p[0], p[1]), nome(p[1], p[0])], giorni: n });
  r.colori = wrColoriDue(p[0], p[1]); return r;
}

/* ---------- copertine ---------- */
/* nei primi sei giorni si mostra il mese appena chiuso, se c'è qualcosa da raccontare */
function monthToShow() { var t = todayStr(), k = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7) - 2, 1)).slice(0, 7); return +t.slice(8) <= 6 && mesiRaccontabili().indexOf(k) >= 0 ? k : t.slice(0, 7); }
function mesiRaccontabili() { var m = {}; state.days.forEach(function (g, d) { if (GJM.date.valid(d) && d <= todayStr() && (g.kcal > 0 || g.steps > 0 || g.weight > 0)) m[d.slice(0, 7)] = (m[d.slice(0, 7)] || 0) + 1; }); return Object.keys(m).filter(function (k) { return m[k] >= 5; }).sort().reverse(); }
/* un colore per mese, dal blu di gennaio al viola di dicembre; sul primo dei due la scritta bianca si legge sempre (lo controlla la prova) */
var WR_MESI = [['#1B62F5', '#4FA3FF'], ['#D1246B', '#FF7DB0'], ['#0A7F57', '#43CB95'], ['#7C3AED', '#B794F6'], ['#C2400D', '#FF9250'], ['#946200', '#F5B82E'], ['#077A97', '#3CC4DF'], ['#D62F2F', '#FF8A7A'], ['#A64D08', '#EE9E50'], ['#B83D0B', '#FF8F4F'], ['#4C5FD7', '#95A3FF'], ['#5B1FE0', '#B455F0']];
function wrCopertina(chiave, sopra) { var anno = chiave.length === 4, c = anno ? ['#7A2FE0', '#FF5FA2'] : WR_MESI[+chiave.slice(5) - 1]; return '<button type="button" class="wrb" data-month-open="' + chiave + '" style="--c1:' + c[0] + ';--c2:' + c[1] + '"><span class="wrb-sf" aria-hidden="true"></span><span class="wrb-t"><small>' + sopra + '</small><b>' + (anno ? chiave : cap(MESI_L[+chiave.slice(5) - 1])) + '</b><span class="wrb-f">Numeri, record e indovinelli: questa storia parla di te.</span><span class="wrb-go"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z"/></svg>Guarda</span></span></button>'; }
/* ---------- la copertina nelle Curiosità: il mese in corso, tutto il percorso o due mesi a confronto; le frecce cambiano mese ---------- */
function wrMischia(a, b, q) { var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return '#' + [16, 8, 0].map(function (s) { return ('0' + Math.round((x >> s & 255) * (1 - q) + (y >> s & 255) * q).toString(16)).slice(-2); }).join(''); }
function wrColori(k) { return k === 'tutto' ? ['#0A3D91', '#22CFC0'] : k.length === 4 ? ['#7A2FE0', '#FF5FA2'] : WR_MESI[+k.slice(5) - 1]; }
/* dal primo mese a quello di adesso, che c'è sempre */
function wrMesi() { var t = todayStr().slice(0, 7), m = mesiRaccontabili().slice().sort(); if (m.indexOf(t) < 0) m.push(t); return m; }
/* il percorso intero, poi gli anni con almeno due mesi, se non coincidono con tutto il percorso */
function wrPeriodi(m) { var o = {}; m.forEach(function (k) { o[k.slice(0, 4)] = (o[k.slice(0, 4)] || 0) + 1; }); return ['tutto'].concat(Object.keys(o).filter(function (a) { return o[a] >= 2 && o[a] < m.length; }).sort().reverse()); }
function wrStato() { var m = wrMesi(), s = state.wr || (state.wr = { vista: 'mese', mese: monthToShow(), periodo: 'tutto', a: null, b: null, interi: false }); if (!s.scelto) s.mese = monthToShow(); if (m.indexOf(s.mese) < 0) s.mese = m[m.length - 1]; if (wrPeriodi(m).indexOf(s.periodo) < 0) s.periodo = 'tutto'; return s; }
function wrGiorniCon(k, n) { var c = 0; state.days.forEach(function (g, d) { if (d.slice(0, 7) === k && (!n || +d.slice(8) <= n) && (g.kcal > 0 || g.steps > 0 || g.weight > 0)) c++; }); return c; }
/* i due mesi scelti: a sinistra quello prima. Se uno è in corso si confrontano gli stessi giorni, finché ci sono dati in tutti e due */
function wrCoppia(s) {
  var t = todayStr(), m = wrMesi().filter(function (k) { return wrGiorniCon(k) >= 3; }); if (m.length < 2) return null;
  if (m.indexOf(s.b) < 0) s.b = m[m.length - 1]; if (m.indexOf(s.a) < 0 || s.a === s.b) s.a = m[m.indexOf(s.b) ? m.indexOf(s.b) - 1 : 1];
  var ora = t.slice(0, 7), fine = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7), 0)), g = (s.a === ora || s.b === ora) && t < fine ? +t.slice(8) : 0, posso = g > 0 && wrGiorniCon(s.a, g) >= 3 && wrGiorniCon(s.b, g) >= 3, stessi = posso && !s.interi;
  return { m: m, a: s.a, b: s.b, g: g, posso: posso, stessi: stessi, chiave: s.a + '~' + s.b + (stessi ? '~' + g : '') };
}
function wrNomeMese(k) { return cap(MESI_L[+k.slice(5) - 1]); }
function wrFreccia(attr, verso, voce, spenta) { return '<button type="button" ' + attr + ' aria-label="' + voce + '"' + (spenta ? ' disabled' : '') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (verso < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7') + '"/></svg></button>'; }
function wrGuarda(chiave, testo) { return '<button type="button" class="wrb-go" data-month-open="' + chiave + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z"/></svg>' + testo + '</button>'; }
/* che cosa c'è dentro, in una riga: «30 giorni · 13 allenamenti · 264.000 passi» */
function wrInBreve(da, a) {
  var g = 0, p = 0, w = 0; state.days.forEach(function (x, d) { if (d < da || d > a) return; if (x.kcal > 0 || x.steps > 0 || x.weight > 0) g++; if (x.steps > 0) p += +x.steps; }); state.workouts.forEach(function (x) { if (x.date >= da && x.date <= a) w++; });
  return [g ? g + (g === 1 ? ' giorno' : ' giorni') : '', w ? fmt(w, 0) + (w === 1 ? ' allenamento' : ' allenamenti') : '', p >= 1000 ? fmt(Math.round(p / 1000) * 1000, 0) + ' passi' : ''].filter(Boolean).map(function (x) { return x.replace(/ /g, '\u00a0'); }).join(' · ');
}
function wrSchedaHTML() {
  var t = todayStr(), ora = t.slice(0, 7), s = wrStato(), m = wrMesi(), diAnno = function (k) { return k.slice(0, 4) !== t.slice(0, 4) ? ' ' + k.slice(0, 4) : ''; }, c, corpo, verso = state.wrVerso ? ' va' + (state.wrVerso > 0 ? ' dx' : ' sx') : '';
  var voci = '<div class="wrx-voci" role="group" aria-label="Che cosa vuoi guardare">' + [['mese', 'Mese in corso'], ['tutto', 'Tutto il percorso'], ['paragona', 'Paragona']].map(function (v) { return '<button type="button" data-wrx="' + v[0] + '" aria-pressed="' + (v[0] === 'mese' ? s.vista === 'mese' && s.mese === ora : s.vista === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div>';
  if (s.vista === 'paragona') {
    var K = wrCoppia(s), col = K ? wrColoriDue(K.a, K.b) : [WR_MESI[+ora.slice(5) - 1], WR_MESI[+ora.slice(5) % 12]]; c = null;
    if (!K) { var poi = MESI_L[+ora.slice(5) % 12], questo = MESI_L[+ora.slice(5) - 1]; corpo = '<div class="wrx-vuoto"><b>Serve un altro mese</b><p>Da ' + poi + ' potrai mettere ' + questo + ' e ' + poi + ' uno accanto all’altro, anche negli stessi giorni.</p></div>'; }
    else {
      var lato = function (q, k, altro) { var i = K.m.indexOf(k), giu = K.m.slice(0, i).filter(function (x) { return x !== altro; }).length, su = K.m.slice(i + 1).filter(function (x) { return x !== altro; }).length; return '<div class="wrx-lato ' + q + '"><small>' + (K.stessi ? 'dal 1 ' + (K.g === 8 || K.g === 11 ? 'all’' : 'al ') + K.g : k === ora ? 'in corso' : k.slice(0, 4)) + '</small><b>' + wrNomeMese(k) + '</b><span class="wrx-fr">' + wrFreccia('data-wrx-lato="' + q + ':-1"', -1, wrNomeMese(k) + ': mese prima', !giu) + wrFreccia('data-wrx-lato="' + q + ':1"', 1, wrNomeMese(k) + ': mese dopo', !su) + '</span></div>'; };
      corpo = '<div class="wrx-due">' + lato('a', K.a, K.b) + '<i aria-hidden="true">VS</i>' + lato('b', K.b, K.a) + '</div>' + (K.posso ? '<div class="wrx-modo" role="group" aria-label="Che cosa si confronta"><button type="button" data-wrx-modo="giorni" aria-pressed="' + K.stessi + '">Stessi giorni</button><button type="button" data-wrx-modo="interi" aria-pressed="' + !K.stessi + '">Mesi interi</button></div>' : '') + '<div class="wrx-piede">' + wrGuarda(K.chiave, 'Guarda il paragone') + '</div>';
    }
    return '<section class="wrx due" aria-label="Il tuo racconto" style="--a1:' + col[0][0] + ';--a2:' + col[0][1] + ';--b1:' + col[1][0] + ';--b2:' + col[1][1] + '">' + voci + corpo + '</section>';
  }
  var tutto = s.vista === 'tutto', k = tutto ? s.periodo : s.mese, L = tutto ? wrPeriodi(m) : m, i = L.indexOf(k), primo = primoGiornoDati() || t; c = wrColori(k);
  var sopra = tutto ? k === 'tutto' ? cap(GJRacconto.attrezzi.con('dal', primo)) + GJRacconto.attrezzi.gm(primo) + diAnno(primo) + ' a oggi' : 'Il tuo anno' : k === ora ? 'Il tuo mese, fin qui' : k === monthToShow() ? 'Il tuo mese è pronto' : 'Il tuo mese' + (diAnno(k) ? ',' + diAnno(k) : ''), titolo = tutto ? k === 'tutto' ? 'Tutto il percorso' : k : wrNomeMese(k);
  var da = k === 'tutto' ? primo : tutto ? k + '-01-01' : k + '-01', a = k === 'tutto' ? t : tutto ? k + '-12-31' : k + '-31', riga = wrInBreve(da, a), miss = !tutto && k === ora && wrMissione(k);
  /* nei mesi le frecce vanno indietro e avanti nel tempo; nei periodi si passa dal percorso intero agli anni */
  var fr = L.length > 1 ? '<span class="wrx-fr">' + wrFreccia('data-wrx-vai="-1"', -1, tutto ? 'Periodo prima' : i > 0 ? 'Mese prima: ' + wrNomeMese(L[i - 1]) : 'Mese prima', i <= 0) + wrFreccia('data-wrx-vai="1"', 1, tutto ? 'Periodo dopo' : i < L.length - 1 ? 'Mese dopo: ' + wrNomeMese(L[i + 1]) : 'Mese dopo', i >= L.length - 1) + '</span>' : '';
  corpo = '<div class="wrx-testa"><small>' + sopra + '</small>' + fr + '</div><p class="wrx-nome' + verso + '" aria-live="polite">' + titolo + '</p><div class="wrx-piede"><p>' + (riga || 'Appena segni qualcosa, comincia la storia.') + (miss ? '<span>' + miss + '</span>' : '') + '</p>' + wrGuarda(k, 'Guarda ' + (tutto ? k === 'tutto' ? 'tutto' : 'il ' + k : titolo.toLowerCase())) + '</div>';
  return '<section class="wrx" aria-label="Il tuo racconto" style="--c1:' + c[0] + ';--c2:' + c[1] + '"><span class="wrb-sf" aria-hidden="true"></span>' + voci + corpo + '</section>';
}
/* la missione accettata per questo mese si legge anche qui */
function wrMissione(k) { var m = (state.settings.missioni || {})[k], M = m && GJRacconto.missioni[m.t]; return M ? M.e + ' La tua missione: ' + M.di(m.v) + '.' : ''; }
function renderMonthBanner() {
  var t = todayStr(), box = $('#month-banner-cu'), html = wrSchedaHTML(); if (box && box.gjTesto !== html) { box.gjTesto = html; box.innerHTML = html; } state.wrVerso = 0;
  /* in Oggi solo nei primi sei giorni del mese nuovo, quando il racconto è completo; a Capodanno tocca all'anno intero */
  var ym = monthToShow(), cur = ym === t.slice(0, 7), anno = ym.slice(0, 4), conAnno = mesiRaccontabili().filter(function (k) { return k.slice(0, 4) === anno; }).length >= 2, hero = $('#hero-today'), o = $('#month-banner-oggi'), show = !cur && hero, oggi = show ? t.slice(5, 7) === '01' && conAnno ? wrCopertina(anno, 'Il tuo anno è pronto') : wrCopertina(ym, 'Il tuo mese è pronto') : '';
  if (show && !o) { o = document.createElement('div'); o.id = 'month-banner-oggi'; hero.parentNode.insertBefore(o, hero.nextSibling); }
  if (o) { o.hidden = !show; if (show && o.gjTesto !== oggi) { o.gjTesto = oggi; o.innerHTML = oggi; } }
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-wrx],[data-wrx-vai],[data-wrx-lato],[data-wrx-modo]'); if (!b) return; var s = wrStato(), D = b.dataset, L, i, attr; s.scelto = true;
  if (D.wrx) { attr = '[data-wrx="' + D.wrx + '"]'; s.vista = D.wrx; if (D.wrx === 'mese') s.mese = todayStr().slice(0, 7); }
  else if (D.wrxVai) { attr = '[data-wrx-vai="' + D.wrxVai + '"]'; L = s.vista === 'tutto' ? wrPeriodi(wrMesi()) : wrMesi(); var c = s.vista === 'tutto' ? 'periodo' : 'mese'; i = Math.max(0, Math.min(L.length - 1, L.indexOf(s[c]) + +D.wrxVai)); s[c] = L[i]; state.wrVerso = +D.wrxVai; }
  else if (D.wrxModo) { attr = '[data-wrx-modo="' + D.wrxModo + '"]'; s.interi = D.wrxModo === 'interi'; }
  else { attr = '[data-wrx-lato="' + D.wrxLato + '"]'; var p = D.wrxLato.split(':'), K = wrCoppia(s), altro = p[0] === 'a' ? K.b : K.a; i = K.m.indexOf(K[p[0]]); do { i += +p[1]; } while (K.m[i] === altro); if (K.m[i]) s[p[0]] = K.m[i]; }
  renderMonthBanner(); var n = document.querySelector('#month-banner-cu ' + attr); if (n && n.disabled) n = n.parentNode.querySelector('button:not(:disabled)'); if (n) n.focus({ preventScroll: true });
});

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
  return '<div class="wr-linea"><div class="wr-svela"><div><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ar" d="' + dd + 'L120 ' + Y(v[n - 1]).toFixed(2) + 'L120 400L-20 400L-20 ' + Y(v[0]).toFixed(2) + 'Z"/><path class="li" d="' + dd + '"/></svg></div></div><i style="left:' + X(n - 1) + '%;top:' + Y(v[n - 1]).toFixed(2) + '%"></i></div>';
}
function wrRadar(q) {
  var K = ['costanza', 'movimento', 'forza', 'precisione', 'grinta'].filter(function (k) { return q[k] != null; }), P = function (i, r) { var a = -Math.PI / 2 + i * 2 * Math.PI / K.length; return (50 + Math.cos(a) * r).toFixed(1) + ',' + (50 + Math.sin(a) * r).toFixed(1); }, giro = function (r) { return K.map(function (_, i) { return P(i, r); }).join(' '); };
  if (K.length < 3) return ''; return '<div class="wr-radar"><svg viewBox="0 0 100 100">' + [11, 22, 33].map(function (r) { return '<polygon class="gr" points="' + giro(r) + '"/>'; }).join('') + '<polygon class="va" points="' + K.map(function (k, i) { return P(i, 5 + q[k] / 100 * 28); }).join(' ') + '"/></svg>' + K.map(function (k, i) { var p = P(i, i && K.length === 5 ? 45 : 42).split(','); return '<span style="left:' + p[0] + '%;top:' + p[1] + '%">' + cap(k) + '<b>' + q[k] + '</b></span>'; }).join('') + '</div>';
}
/* i giorni del mese come un calendario, che si riempie in diagonale (--o); per l'anno, un piccolo calendario per ogni mese */
function wrGiorni(G, num) { var h = '', vuoti = (parseD(G[0].d).getDay() + 6) % 7; for (var i = 0; i < vuoti; i++) h += '<i class="fuori"></i>'; return h + G.map(function (g, i) { var k = i + vuoti; return '<i class="' + (g.si ? 'si' : 'no') + '"' + (num ? ' style="--o:' + (Math.floor(k / 7) + k % 7) + '">' + +g.d.slice(8) : '>') + '</i>'; }).join(''); }
/* le stelle si accendono a gruppi: quattro disegni in tutto, non uno per stella */
function wrCielo(n) { var h = ['', '', '', '']; for (var i = 0, k = 0; k < Math.min(n, 60) && i < 400; i++) { var x = 2 + (50 + i * 75.48776662) % 100 * 0.96, y = 2 + (50 + i * 56.9840291) % 100 * 0.96; if (Math.pow((x - 50) / 32, 2) + Math.pow((y - 50) / 42, 2) < 1) continue; h[k % 4] += '<i style="--x:' + x.toFixed(1) + ';--y:' + y.toFixed(1) + ';--z:' + (3.2 + k * 7 % 5 * 1.1).toFixed(1) + '"></i>'; k++; } return '<div class="wr-cielo">' + h.map(function (x, g) { return '<u style="--i:' + g + '">' + x + '</u>'; }).join('') + '<b></b></div>'; }
var WR_VIA = 'M10 50C30 50 28 14 50 14S70 44 90 38', WR_COLLE = 'M4 68C16 68 20 54 32 54C44 54 46 60 56 51C68 40 66 27 78 24C86 22 90 18 95 11';
var WR = {
  copertina: function (o) { return '<div class="wr-nastri"><div>' + [0, 1, 2, 3, 4, 5].map(function () { return '<span>' + esc(o.parola) + ' </span>'; }).join('') + '</div></div><div class="wr-giu">' + wrR(0, 'wr-ciao', esc(o.k), 'p') + wrR(1, 'wr-t', esc(o.sopra), 'p') + wrMega(2, o.parola) + wrR(4, 'wr-p', esc(o.s), 'p') + '<p class="wr-tocca">Tocca per iniziare</p></div>'; },
  presenza: function (o) {
    var M = {}, G = o.griglia; if (G.length <= 40) return wrDue('<div class="wr-griglia" style="--r:' + Math.ceil((G.length + (parseD(G[0].d).getDay() + 6) % 7) / 7) + '">' + wrGiorni(G, true) + '</div>', wrBase(o));
    G.forEach(function (g) { (M[g.d.slice(0, 7)] = M[g.d.slice(0, 7)] || []).push(g); }); var K = Object.keys(M).sort(), c = K.length <= 4 ? 2 : K.length <= 6 ? 3 : 4; return wrDue('<div class="wr-anno" style="--c:' + c + ';--r:' + Math.ceil(K.length / c) + '">' + K.map(function (k, i) { return '<div style="--i:' + i + '"><em>' + MESI[+k.slice(5) - 1] + '</em><div>' + wrGiorni(M[k]) + '</div></div>'; }).join('') + '</div>', wrBase(o));
  },
  passi: function (o) { return o.via ? wrDue('<div class="wr-via"><svg viewBox="0 0 100 62"><path class="so" d="' + WR_VIA + '"/><path class="st" pathLength="1" d="' + WR_VIA + '"/></svg><span class="da">' + o.via[0] + '</span><span class="a">' + o.via[1] + '</span><i data-lungo="1"><u>📍</u></i></div>', wrBase(o)) : wrPioggia('👟', 5) + '<div class="wr-giu">' + wrBase(o) + '</div>'; },
  'passi-giorni': function (o) { var mx = Math.max.apply(null, o.barre.map(function (b) { return b.v; }).concat([1])); return wrDue('<div class="wr-barre">' + o.barre.map(function (b, i) { var L = o.barre, vicino = L.length > 12 && !b.on && [i - 1, i + 1].some(function (k) { return L[k] && L[k].on; }); return '<i class="' + (b.on ? 'on' : '') + '" style="--h:' + (b.v / mx).toFixed(3) + ';--i:' + i + '"><em>' + (L.length <= 12 || b.on || !vicino && (i === 0 || (i + 1) % 10 === 0) ? b.e : '') + '</em></i>'; }).join('') + '</div>', wrBase(o)); },
  palestra: function (o) { var h = ''; for (var i = 0; i < o.dischi; i++) h += '<i style="--i:' + i + ';--k:' + Math.floor(i / 2) + '" class="' + (i % 2 ? 'dx' : 'sx') + '"></i>'; return wrDue('<div class="wr-bilanciere"><s></s>' + h + '</div>', wrBase(o)); },
  top: function (o) { return '<div class="wr-lato">' + wrR(0, 'wr-tt', esc(o.k), 'h2') + wrLista(o) + '</div>'; },
  sollevati: function (o) { return wrDue(o.quanti ? wrFila(o.emoji, o.quanti, 'cade') : '', wrBase(o)); },
  muscoli: function (o) { return wrDue('<div class="wr-corpo"><div><svg viewBox="0 0 100 200" data-corpo="davanti"></svg></div><div><svg viewBox="0 -1 100 222" data-corpo="dietro"></svg></div></div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrMega(1, o.t) + wrR(3, 'wr-p', esc(o.s), 'p') + (o.podio.length > 1 ? wrR(4, 'wr-pill', o.podio.slice(1).map(function (x, i) { return '<em>' + (i + 2) + '°</em> ' + esc(x); }).join('&ensp;')) : '')); },
  record: function (o) { return wrDue('<div class="wr-coppa">🏆</div>', wrR(0, 'wr-k', esc(o.k), 'p') + '<div class="wr-inriga">' + wrNumero(o, 1) + wrR(2, 'wr-u', esc(o.u), 'p') + '</div><ul class="wr-rec">' + o.lista.map(function (r, i) { return '<li style="--i:' + (i + 3) + '"><b>' + esc(r.nome) + '</b><span>' + esc(r.ora) + '<small>prima ' + esc(r.prima) + '</small></span></li>'; }).join('') + '</ul>' + (o.s ? wrR(7, 'wr-p', esc(o.s), 'p') : '')); },
  nuovi: function (o) { return o.uno ? wrDue('<div class="wr-coppa">✨</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrMega(1, o.uno) + wrFrasi(o, 3)) : wrDue('<div class="wr-adesivi" style="--q:' + [9.8, 8.6, 7.4][o.nomi.length - 2] + '">' + o.nomi.map(function (n, i) { return '<span style="--i:' + i + ';--g:' + [-5, 4, -3, 5][i % 4] + 'deg">' + esc(n) + '</span>'; }).join('') + '</div>', wrBase(o)); },
  tavola: function (o) { return wrPioggia('🍕', 12) + '<div class="wr-giu">' + wrBase(o) + '</div>'; },
  proteine: function (o) { return wrDue(wrFila('🥚', 15), wrBase(o)); },
  piatti: function (o) { return wrDue('<div class="wr-coppa">' + wrPiatto(o.lista[0].nome) + '</div>', wrR(0, 'wr-tt', esc(o.k), 'h2') + wrLista(o, true)); },
  centro: function (o) { return wrDue('<div class="wr-anello" style="--q:' + (o.n / o.su).toFixed(3) + '"><svg viewBox="0 0 120 120"><circle class="gu" cx="60" cy="60" r="50"/><circle class="va" pathLength="1" cx="60" cy="60" r="50"/><circle class="gu b" cx="60" cy="60" r="31"/><circle class="ce" cx="60" cy="60" r="14"/></svg></div>', wrBase(o)); },
  /* due numeri che sono la stessa cosa detta in due modi: le calorie, e quanto grasso sono */
  energia: function (o) { return wrDue(wrFila(o.emoji, o.quanti), wrR(0, 'wr-k', esc(o.k), 'p') + wrNumero(o, 1) + wrR(2, 'wr-u', esc(o.u), 'p') + '<p class="wr-pari"><small>Pari a circa</small><span><b>' + esc(o.pari[0]) + '</b> ' + esc(o.pari[1]) + '</span></p>' + wrR(5, 'wr-p', esc(o.s), 'p')); },
  peso: function (o) { return wrDue(wrLinea(o), wrBase(o)); },
  sonno: function (o) { return wrDue(wrCielo(o.notti), wrBase(o)); },
  ricordo: function (o) { return '<div class="wr-lato"><div class="wr-foglio">' + wrR(0, 'wr-k', esc(o.k), 'p') + '<blockquote>' + esc(o.t) + '</blockquote>' + wrR(3, 'wr-p', esc(o.s), 'p') + '</div></div>'; },
  oro: function (o) { return wrDue('<div class="wr-coppa sole">☀️</div>', wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2') + '<ul class="wr-mot">' + o.motivi.map(function (m, i) { return '<li style="--i:' + (i + 3) + '"><i>' + m[0] + '</i><span>' + esc(m[1]) + '</span></li>'; }).join('') + '</ul>'); },
  confronto: function (o) { return '<div class="wr-lato">' + wrR(0, 'wr-k', esc(o.k), 'p') + wrR(1, 'wr-tt', esc(o.t), 'h2') + '<ul class="wr-conf">' + o.righe.map(function (r, i) { return '<li class="' + (r.su ? 'su' : 'giu') + '" style="--i:' + (i + 3) + '"><i>' + (r.su ? '↑' : '↓') + '</i><span>' + esc(r.nome) + '<small>' + esc(r.ora) + '</small></span><b>' + esc(r.diff) + '</b></li>'; }).join('') + '</ul></div>'; },
  tipo: function (o) { return '<div class="wr-arrivo"><div class="wr-carta"><div class="ret"><p>' + esc(o.k) + '</p><b>?</b></div><div class="fro"><i>' + o.emoji + '</i><p>Sei ' + o.art + (/’$/.test(o.art) ? '' : ' ') + '<b style="--l:' + wrLargo(o.nome) + '">' + esc(o.nome) + '</b></p><small>' + esc(o.s) + '</small>' + (o.poi ? '<em>anche un po’ ' + o.poi.emoji + ' ' + esc(o.poi.nome) + '</em>' : '') + wrRadar(o.q) + '</div></div></div>'; },
  strada: function (o) { return wrDue('<div class="wr-colle" style="--f:' + o.fr.toFixed(3) + '"><svg viewBox="0 0 100 80"><path class="ar" d="' + WR_COLLE + 'L130 -4L130 400L-30 400L-30 70Z"/><path class="so" d="' + WR_COLLE + '"/><path class="st" pathLength="1" d="' + WR_COLLE + '"/></svg>' + (o.fr >= 1 ? '<em class="arrivo">🎉</em>' : (o.fr < 0.82 ? '<em>🏁</em>' : '') + '<i data-lungo="' + o.fr.toFixed(3) + '"><u>🏃</u></i>') + '</div>', wrBase(o)); },
  finale: function (o) { return '<div class="wr-lato wr-fin">' + wrR(0, 'wr-k', esc(o.k), 'p') + '<dl>' + o.dati.map(function (d, i) { return '<div style="--i:' + (i + 1) + '"><dt>' + esc(d[0]) + '</dt><dd style="--l:' + wrLargo(d[1]) + '">' + esc(d[1]) + '</dd></div>'; }).join('') + '</dl>' + (o.tipo || o.primo || o.punti ? '<p class="wr-riga">' + (o.tipo ? '<span>' + o.tipo.emoji + ' ' + esc(o.tipo.nome) + '</span>' : '') + (o.punti ? '<span>🎯 ' + o.punti + ' indovinati</span>' : o.primo ? '<span>1° ' + esc(o.primo) + '</span>' : '') + '</p>' : '') + wrR(8, 'wr-t', esc(o.t), 'p') + wrR(9, 'wr-p', esc(o.s), 'p') + (o.dati.length ? '<div class="wr-az"><button type="button" data-wr="immagine">Condividi</button><button type="button" data-wr="daccapo">Rivedi</button></div>' : '') + '</div>'; }
};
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
function wrVoce(o) { return [o.k, o.id === 'tipo' ? 'Sei ' + o.art + ' ' + o.nome + (o.poi ? ', e anche un po’ ' + o.poi.nome : '') : '', o.n != null ? (o.pre || '') + fmt(o.n, o.dec || 0) + ' ' + (o.u || '') : '', o.t, (o.lista || []).map(function (x) { return x.nome + ' ' + (x.x || x.ora); }).join(', '), (o.righe || []).map(function (r) { return r.nome + ' ' + (r.diff || r.a + ' e ' + r.b); }).join(', '), (o.nomi && !o.testi && !o.punti && !o.vinti && !o.sedute ? o.nomi : []).join(', '), (o.sedute || []).map(function (x, n) { return o.nomi[n] + ' ' + x.join(', '); }).join('. '), (o.testi || []).map(function (x, n) { return o.nomi[n] + ' ' + x; }).join(', '), (o.parti || []).map(function (x) { return x.nome + ' ' + x.q + '%'; }).join(', '), (o.mesi || []).map(function (x) { return x.nome + ' ' + x.x; }).join(', '), (o.prove || []).map(function (x) { return x.nome + ' ' + x.a + ' e ' + x.b; }).join(', '), (o.muscoli || []).join(' e '), o.uno || '', (o.motivi || []).map(function (m) { return m[1]; }).join(', '), (o.giorni || []).map(function (g) { return g.g; }).join(', '), (o.dati || []).map(function (d) { return d.join(' '); }).join(', '), o.s].filter(Boolean).join('. ').replace(/\.\./g, '.'); }

/* ---------- il palco ---------- */
var Racconto = (function () {
  var box = null, R = null, i = 0, viva = null, pronta = null, gia = null, dopo = 0, fermo = false, conti = 0, premuto = 0, tenuto = false, da = null, attesa = 0, punti = null, DURATE = { copertina: 6000, sgarri: 10000, energia: 8600, presenza: 7000, passi: 7200, top: 7800, record: 7800, confronto: 7800, allora: 8200, mesi: 8200, macro: 7400, equilibrio: 7400, estremi: 7200, 'giorno-uno': 7600, settimana: 7600, peso: 7000, tipo: 11000, oro: 7600, strada: 7400, finale: 0, 'sf-vince': 9000, 'sf-classifica': 7800, 'vs-corsa': 7600, 'vs-forza': 8600, 'vs-muscoli': 7000, 'vs-finale': 0, 'am-sedute': 7600, 'am-giorni': 8200, 'am-mesi': 8200, 'am-insieme': 7400 };
  var IC = { pausa: '<path d="M9 5.5v13M15 5.5v13"/>', via: '<path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.4a1 1 0 0 0 0-1.7L10 4.7a1 1 0 0 0-1.5.9z" fill="currentColor"/>', cond: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' };
  function ico(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }
  function q(s) { return box.querySelector(s); }
  /* si ferma ciò che si muove adesso, e si riprende da lì; la scena pronta aspetta il suo turno. Si passa dalle animazioni e non dagli
     stili: una classe che vale per tutti i pezzi li farebbe ricalcolare uno per uno, proprio mentre la scena parte */
  function giri(e) { return e.getAnimations ? e.getAnimations({ subtree: true }) : []; }
  function ferma(v) { box.classList.toggle('fermo', v); giri(q('.wr-palco')).forEach(function (a) { if (v) { if (a.playState === 'running') a.pause(); } else if (a.playState === 'paused' && !a.effect.target.closest('.pronta')) a.play(); }); }
  function pausa(v) { fermo = v; ferma(v); var b = q('.wr-pausa'); b.innerHTML = ico(v ? 'via' : 'pausa'); b.setAttribute('aria-label', v ? 'Riprendi' : 'Ferma'); }
  /* il ritmo di tutte le entrate: 1 è quello scelto dal proprietario (più in fretta gli è sembrato troppo). Un numero solo, per stili e numeri */
  var RITMO = 1;
  /* i numeri salgono da zero in poco più di un secondo: trenta scritture al secondo bastano, e costano la metà di sessanta */
  function numero(b, v) { b.firstChild.firstChild.data = b.dataset.pre + fmt(v, +b.dataset.dec) + b.dataset.post; }
  function conta(s) {
    if (RM) return; var giro = ++conti, t0 = performance.now() + 380 * RITMO, scritto = 0, B = s.querySelectorAll('[data-conta]'); if (!B.length) return;
    (function passo() { if (giro !== conti) return; var t = performance.now(), p = Math.max(0, Math.min(1, (t - t0) / (1250 * RITMO))); if (p === 1 || t - scritto > 30) { scritto = t; B.forEach(function (b) { numero(b, +b.dataset.conta * (1 - Math.pow(1 - p, 4))); }); } if (p < 1) requestAnimationFrame(passo); })();
  }
  function corpo(s, o) {
    if (o.carichi) { ['a', 'b'].forEach(function (k, n) { var svg = s.querySelector('[data-corpo="' + k + '"]'); buildFigure(svg, wrDietro(o.chiavi[n]) ? BODY.posteriorData : BODY.anteriorData); accendi([svg], o.carichi[n]); }); return; }
    var a = s.querySelector('[data-corpo="davanti"]'); if (!a) return; var b = s.querySelector('[data-corpo="dietro"]'); buildFigure(a, BODY.anteriorData); buildFigure(b, BODY.posteriorData); accendi([a, b], o.carico);
  }
  /* i muscoli accesi stanno in tre disegni sopra quello spento, dal meno al più allenato: si accendono senza ridisegnare il corpo */
  function accendi(figure, carico) {
    var mx = Math.max.apply(null, Object.keys(carico).map(function (k) { return carico[k]; }).concat([1]));
    figure.forEach(function (svg) {
      var luci = [0, 1, 2].map(function (g) { var u = svg.cloneNode(false); u.removeAttribute('data-corpo'); u.setAttribute('class', 'luce'); u.style.setProperty('--i', g); return u; });
      svg.querySelectorAll('polygon').forEach(function (p) {
        p.removeAttribute('tabindex'); p.removeAttribute('role'); p.removeAttribute('aria-label'); var v = carico[p.getAttribute('data-m')] || 0; if (!(v > 0)) return;
        var k = 0.2 + 0.8 * v / mx, c = 'rgb(' + [[38, 255], [44, 90], [74, 31]].map(function (x) { return Math.round(x[0] + (x[1] - x[0]) * k); }).join(',') + ')', a = p.cloneNode(false); p.style.setProperty('--c', c); a.style.fill = c; luci[Math.min(2, Math.floor(v / mx * 3))].appendChild(a);
      });
      luci.forEach(function (u) { if (u.firstChild) svg.parentNode.appendChild(u); });
    });
  }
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
    s.querySelectorAll('.wr-n>span,.wr-mega>span,.wr-tt>span,.wr-u>span,.wr-fin dd,.fro b,.fro>em,.wr-cur b,.wr-torre b,.wr-dueN b,.wr-pari>b,.wr-tris b,.wr-tab .punti b').forEach(function (e) { var largo = e.scrollWidth, posto = e.clientWidth; if (posto && largo > posto) { var p = e.closest('.wr-r') || e; p.style.fontSize = (parseFloat(getComputedStyle(p).fontSize) * posto / largo * 0.98).toFixed(1) + 'px'; } });
    /* quattro nomi lunghi su un telefono stretto: gli adesivi si stringono quanto basta */
    s.querySelectorAll('.wr-adesivi').forEach(function (e) { var alto = e.offsetHeight, posto = e.parentElement.clientHeight; if (posto && alto > posto * 0.94) e.style.setProperty('--z', (posto * 0.94 / alto).toFixed(3)); });
    var g = s.querySelector('.wr-lato,.wr-giu'); if (!g) return; var c = getComputedStyle(s), H = s.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom), h = g.offsetHeight; if (h > H + 1) { g.style.alignSelf = 'start'; g.style.transformOrigin = '0 0'; g.style.transform = 'scale(' + (H / h).toFixed(3) + ')'; }
  }
  /* telefono girato: il palco resta in piedi, solo più piccolo; se cambia la larghezza la scena si rimisura */
  var larga = 0;
  function misura() { if (!box) return; var p = q('.wr-palco'), g = innerHeight < 560 && innerWidth > innerHeight; p.classList.toggle('girato', g); p.style.transform = g ? 'scale(' + (innerHeight / 700).toFixed(4) + ')' : ''; if (larga && larga !== innerWidth) mostra(i, 0); larga = innerWidth; }
  /* una scena intera, disegnata e misurata, ma ferma sul primo fotogramma e invisibile: chi tocca la fa solo partire */
  function fai(n, verso) {
    var o = R.scene[n], tema = WR_SCENE[o.id].split(' '), ultima = n === R.scene.length - 1, s = document.createElement('section'); if (ultima && punti.su) o = Object.assign({}, o, o.id === 'finale' && punti.si ? { punti: punti.si + ' su ' + punti.su } : {});
    s.className = 'wr-s pronta t-' + tema[0] + ' f-' + tema[1] + ' s-' + o.id + (verso ? verso > 0 ? ' avanti e' + n % 3 : ' indietro' : ''); s.dataset.id = o.id; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<div class="wr-velo"><i></i></div><div class="wr-sf"><i></i></div>' + (o.quiz ? wrQuiz(o) : o.gratta ? WR.gratta(o) : (WR[o.id] || WR.torri)(o)); corpo(s, o); colora([s], o.id);
    q('.wr-scene').appendChild(s); adatta(s); cammino(s); prepara(s, o); 
    /* il numero ha già il posto di quello finale: mentre sale non sposta niente, e il telefono rimisura lui solo */
    if (!RM) s.querySelectorAll('[data-conta]').forEach(function (b) { var t = b.firstChild; t.style.cssText = 'width:' + (t.offsetWidth + 1) + 'px;height:' + t.offsetHeight + 'px;contain:size layout'; numero(b, 0); });
    return { n: n, o: o, s: s, punti: punti.su, giri: [] };
  }
  /* la scena dopo si prepara appena il colore ha coperto e le prime parole sono arrivate: chi tocca in fretta la trova già fatta, e quello che
     ancora si muove qui lo porta avanti la parte grafica del telefono, che non aspetta questo lavoro */
  function preparaDopo() {
    clearTimeout(dopo); if (RM || !viva.getAnimations) return; var n = i, s = viva;
    dopo = setTimeout(function () { if (!box || viva !== s || n + 1 >= R.scene.length) return; pronta = fai(n + 1, 1); pronta.giri = giri(pronta.s); pronta.giri.forEach(function (a) { a.pause(); }); }, 950 * RITMO);
  }
  function mostra(n, verso) {
    if (n < 0) n = 0; if (n >= R.scene.length) { chiudi(); return; } clearTimeout(attesa); clearTimeout(dopo);
    var F = pronta && pronta.n === n && verso > 0 && (n < R.scene.length - 1 || pronta.punti === punti.su) ? pronta : null, palco = q('.wr-scene'), prima = viva; if (pronta && !F) pronta.s.remove(); pronta = null; if (!F) F = fai(n, verso);
    var s = F.s, o = F.o, aspetta = o.quiz || o.gratta, ultima = n === R.scene.length - 1, tema = WR_SCENE[o.id].split(' ')[0], alto = q('.wr-alto'); i = n; viva = s;
    Array.from(palco.children).forEach(function (v) { if (v !== s && v !== prima) v.remove(); }); s.classList.remove('pronta'); s.classList.add('viva'); if (o.quiz || ultima) s.removeAttribute('aria-hidden'); F.giri.forEach(function (a) { a.play(); });
    /* la scena di prima resta sotto finché il colore della nuova l'ha coperta */
    if (prima) { prima.classList.remove('viva'); prima.setAttribute('aria-hidden', 'true'); if (RM || !verso) prima.remove(); else setTimeout(function () { prima.remove(); }, 560 * RITMO + 60); }
    q('.wr-voce').textContent = o.quiz ? '' : wrVoce(o); if (alto.className !== 'wr-alto t-' + tema) alto.className = 'wr-alto t-' + tema; colora([alto], o.id); q('.wr-condividi').hidden = !!aspetta || /^(vs-)?copertina$|^ricordo$/.test(o.id) || ultima && !(o.dati || o.righe).length; q('.wr-succ').hidden = ultima;
    var ms = aspetta ? 0 : DURATE[o.id] != null ? DURATE[o.id] : 6400; box.querySelectorAll('.wr-prog i').forEach(function (p, k) { var c = k < i ? 'fatta' : k === i ? ms ? 'ora' : 'ora attesa' : ''; if (p.className === c && k !== i) return; p.className = c; p.innerHTML = '<b' + (k === i && ms && !RM ? ' style="animation-duration:' + ms + 'ms"' : '') + '></b>'; });
    conta(s); if (ultima && window.GJFesta) setTimeout(window.GJFesta, 500); if (fermo) pausa(false); preparaDopo();
  }
  /* la copertina e il finale hanno il colore del mese (o del percorso) scelto, lo stesso della scheda da cui si parte */
  function colora(dove, id) { var c = !R.colori && /^(copertina|finale)$/.test(id) ? wrColori(R.P.tipo === 'percorso' ? 'tutto' : R.P.da.slice(0, R.P.tipo === 'anno' ? 4 : 7)) : null; dove.forEach(function (e) { ['--a', '--b', '--e'].forEach(function (v, n) { if (c) e.style.setProperty(v, [c[0], wrMischia(c[0], '#000000', 0.14), '#FFE98F'][n]); else e.style.removeProperty(v); }); }); }
  /* fine di un gioco: che cos'era giusto, il punteggio (solo la prima volta), la festa, e poi avanti da sé */
  function esito(s, giusta, testo, ms) {
    var o = R.scene[i], n = i, e = s.querySelector('.wr-esito'); s.classList.add('risposto'); if (giusta != null && !punti.gia[o.id]) { punti.gia[o.id] = 1; punti.su++; if (giusta) punti.si++; }
    if (e) e.innerHTML = '<b>' + esc(testo[0]) + '</b>' + (testo[1] ? '<span>' + esc(testo[1]) + '</span>' : ''); if (giusta && window.GJFesta) window.GJFesta(); try { if (navigator.vibrate) navigator.vibrate(giusta ? 30 : 12); } catch (er) {}
    adatta(s); clearTimeout(attesa); attesa = setTimeout(function () { if (box && i === n) mostra(i + 1, 1); }, ms || (testo[1] ? 2700 : 1900));
  }
  function bravo() { return ['Esatto!', 'Centro!', 'Proprio così!'][i % 3]; }
  function scegli(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], k = +b.dataset.wrScelta, giusta = k === o.giusta; if (s.classList.contains('risposto')) return;
    s.querySelectorAll('[data-wr-scelta]').forEach(function (x, n) { x.disabled = true; x.classList.add(n === o.giusta ? 'giusta' : n === k ? 'sbagliata' : 'altra'); });
    esito(s, giusta, giusta ? [bravo(), o.dopo] : o.vf ? ['Quasi!', o.dopo] : ['Quasi! ' + (o.era || 'Era ' + o.scelte[o.giusta].replace(/^C(irca|ome)/, function (x) { return x.toLowerCase(); }) + '.'), o.dopo]);
  }
  function torre(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], giusta = 'ab'[+b.dataset.wrTorre] === o.vince; if (s.classList.contains('risposto')) return; s.querySelector('.wr-torri').classList.remove('copre'); s.querySelectorAll('.wr-torre').forEach(function (x) { x.disabled = true; }); b.classList.add('scelta');
    esito(s, giusta, [giusta ? bravo() : 'Quasi!', o.t], 3000);
  }
  function ordine(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], T = Array.from(s.querySelectorAll('[data-wr-ord]')), presi = T.filter(function (x) { return x.dataset.n; }); if (s.classList.contains('risposto')) return;
    /* toccare di nuovo l'ultimo lo toglie */
    if (b.dataset.n) { if (+b.dataset.n === presi.length) { delete b.dataset.n; b.querySelector('i').textContent = ''; b.setAttribute('aria-pressed', 'false'); } return; }
    b.dataset.n = presi.length + 1; b.querySelector('i').textContent = b.dataset.n; b.setAttribute('aria-pressed', 'true'); if (presi.length + 1 < T.length) return;
    var vero = o.voci.map(function (v) { return 1 + o.voci.filter(function (x) { return x.v > v.v; }).length; }), tutti = true;
    T.forEach(function (x, n) { var ok = +x.dataset.n === vero[n]; tutti = tutti && ok; x.disabled = true; x.classList.add(ok ? 'giusta' : 'sbagliata'); x.querySelector('i').textContent = vero[n]; x.querySelector('em').textContent = o.voci[n].x; });
    esito(s, tutti, tutti ? [bravo(), 'Tutti e tre al loro posto.'] : ['Quasi!', 'Ora i numeri sono quelli giusti.'], 3000);
  }
  function scopri(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], r = s.querySelector('input[type=range]'); if (s.classList.contains('risposto')) return;
    if (!r) { svela(s); return; } var v = +r.value, q0 = Math.abs(v - o.vero) / o.vero, n = s.querySelector('.wr-cur b'); r.disabled = true; s.querySelector('.wr-corsia').classList.add('vista'); if (n) n.textContent = fmt(o.vero, 0);
    esito(s, q0 <= 0.12, [q0 <= 0.03 ? 'In pieno!' : q0 <= 0.12 ? 'Vicinissimo!' : v > o.vero ? 'Un po’ meno!' : 'Un po’ di più!', o.dopo + ' Tu hai detto ' + fmt(v, 0) + '.'], 3200);
  }
  function carta(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], c = o.carte[+b.dataset.wrCarta]; if (s.classList.contains('risposto')) return; b.classList.add('girata', 'scelta'); s.querySelectorAll('[data-wr-carta]').forEach(function (x) { x.disabled = true; });
    /* prima la tua, poi anche le altre due: così si vede che cosa c'era sotto */
    setTimeout(function () { s.querySelectorAll('[data-wr-carta]').forEach(function (x) { x.classList.add('girata'); }); }, RM ? 0 : 1100); esito(s, null, [cap(c[1]), c[2] + '.'], 5200);
  }
  function missione(b) {
    var s = b.closest('.wr-s'), o = R.scene[i], n = +(s.dataset.n || 0), p; if (s.classList.contains('risposto')) return;
    if (b.dataset.wrMiss === 'altra') { n = (n + 1) % o.proposte.length; s.dataset.n = n; p = o.proposte[n]; s.querySelector('.wr-coppa').textContent = p.e; s.querySelector('.wr-tt').textContent = cap(p.testo); s.querySelector('.wr-miss-da').textContent = p.da; s.querySelector('[data-wr-miss="si"]').textContent = o.presa && !n ? 'È la mia' : 'Ci sto'; return; }
    p = o.proposte[n]; missioneSalva(o.per, p); o.presa = true; o.proposte.splice(n, 1); o.proposte.unshift(p); s.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); if (window.GJFesta) window.GJFesta(); esito(s, null, ['Affare fatto!', (/^a/.test(o.mese) ? 'Ad ' : 'A ') + o.mese + ' ti dico com’è andata.'], 2800);
  }
  /* il telo argentato: si disegna una volta, il dito lo cancella; a poco meno di metà cade da solo */
  function telo(s) {
    var W = s.querySelector('.wr-gratta'), c = W.querySelector('canvas'), w = W.offsetWidth, h = W.offsetHeight, z = Math.min(3, window.devicePixelRatio || 1), x = c.getContext('2d'), celle = {}, ultimo = null; if (!w || !h) return; c.width = w * z; c.height = h * z; x.scale(z, z);
    var g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#E9ECF5'); g.addColorStop(0.45, '#AEB6CC'); g.addColorStop(0.55, '#D9DEEB'); g.addColorStop(1, '#8D97B4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.34)'; x.lineWidth = w * 0.02; for (var k = -h; k < w; k += w * 0.075) { x.beginPath(); x.moveTo(k, h); x.lineTo(k + h, 0); x.stroke(); }
    x.fillStyle = '#2B3350'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '850 ' + Math.round(w * 0.085) + 'px ' + getComputedStyle(W).fontFamily; x.fillText('Gratta con il dito', w / 2, h / 2); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = w * 0.17;
    var dove = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; }, passa = function (e) { var p = dove(e), a = ultimo || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / (w * 0.05))); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(p[0] + 0.1, p[1]); x.stroke(); for (var j = 0; j <= n; j++) for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) { var X = Math.floor((a[0] + (p[0] - a[0]) * j / n) / w * 12) + dx, Y = Math.floor((a[1] + (p[1] - a[1]) * j / n) / h * 8) + dy; if (X >= 0 && X < 12 && Y >= 0 && Y < 8) celle[X + '.' + Y] = 1; } ultimo = p; if (Object.keys(celle).length >= 42) svela(s); };
    c.addEventListener('pointerdown', function (e) { ultimo = null; try { c.setPointerCapture(e.pointerId); } catch (er) {} passa(e); }); c.addEventListener('pointermove', function (e) { if (ultimo) passa(e); }); ['pointerup', 'pointercancel'].forEach(function (t) { c.addEventListener(t, function () { ultimo = null; }); });
  }
  function svela(s) { if (s.classList.contains('risposto')) return; var n = i; s.classList.add('risposto'); q('.wr-condividi').hidden = false; if (window.GJFesta) window.GJFesta(); clearTimeout(attesa); attesa = setTimeout(function () { if (box && i === n && !fermo) mostra(i + 1, 1); }, 6000); }
  /* quello che va messo in moto dopo che la scena è sul palco */
  function prepara(s, o) {
    var r = s.querySelector('input[type=range]'); if (r) r.addEventListener('input', function () { var n = s.querySelector('.wr-cur b'); n.textContent = fmt(+r.value, 0); s.querySelector('.wr-corsia').style.setProperty('--p', ((r.value - o.min) / (o.max - o.min)).toFixed(4)); });
    if (o.gratta) telo(s);
    /* il terreno sotto la linea e sotto il sentiero arriva in fondo alla scena e non oltre: un disegno più alto dello schermo pesa e non si vede */
    s.querySelectorAll('.wr-linea,.wr-colle').forEach(function (e) { var giu = Math.max(0, s.clientHeight - e.parentNode.offsetTop - e.offsetTop - e.offsetHeight), a = e.matches('.wr-colle') && e.querySelector('.ar'), y; e.style.setProperty('--giu', giu + 'px'); if (a && e.offsetHeight) { y = (82 + giu * 80 / e.offsetHeight).toFixed(0); a.setAttribute('d', WR_COLLE + 'L130 -4L130 ' + y + 'L-30 ' + y + 'L-30 70Z'); } });
    /* i nastri della copertina: tante volte la parola quante ne servono, non di più; il giro dura in proporzione a quanto è lunga */
    var N = Array.from(s.querySelectorAll('.wr-nastri span')); if (N.length && N[0].offsetWidth) { var w = N[0].offsetWidth, quante = Math.ceil(N[0].parentNode.offsetWidth / w) + 1, W = s.clientWidth, H = s.clientHeight, M = N.map(function (e) { return e.offsetTop + e.offsetHeight / 2; }); N.forEach(function (e, k) { var y = 0.36 * H + 1.25 * (M[k] - 0.36 * H); e.style.setProperty('--o', (Math.max(0, Math.min(1, (H - 0.84 * W - y) / (0.34 * W))) * (k ? 1 : 0.55)).toFixed(2)); e.textContent = new Array(quante + 1).join(e.textContent); e.style.setProperty('--n', quante); e.style.animationDuration = (w / W * 13).toFixed(1) + 's'; }); }
  }
  function immagine(o) {
    if (R.daFoto) o = R.daFoto.scene[i]; /* nella storia di una sfida «Tu» diventa il nome: la legge qualcun altro */
    var c = getComputedStyle(viva), v = function (k) { return c.getPropertyValue(k).trim(); }, tipo = R.P.tipo, base = { a: v('--a'), b: v('--b'), i: v('--tx'), acc: v('--e'), periodo: R.P.titolo, file: 'gymjourney-' + (tipo === 'percorso' ? 'percorso' : R.P.da.slice(0, tipo === 'anno' ? 4 : 7)) + '-' + o.id + '.png' }; if (!fermo) pausa(true); clearTimeout(attesa);
    /* il paragone: chi ha vinto, il punteggio grande, e i due numeri uno accanto all'altro */
    if (o.id === 'vs-finale') { var alto = Math.max(o.punti[0], o.punti[1]), basso = Math.min(o.punti[0], o.punti[1]); GJShare.scena(Object.assign(base, { k: o.t, n: alto + ' a ' + basso, u: '', t: '', s: '', righe: [['', o.nomi[0] + ' · ' + o.nomi[1]]].concat(o.righe.filter(function (r) { return r.vince !== 'pari'; }).map(function (r) { return [r.nome, r.a + ' · ' + r.b]; })).slice(0, 5), emoji: '🏆', quanti: 1 })); return; }
    if (o.id === 'finale') { GJShare.racconto(Object.assign(base, { titolo: 'Il mio ' + R.P.nome, dati: o.dati, tipo: o.tipo, primo: o.primo })); return; }
    /* il peso assoluto resta nell'app: nell'immagine va solo quanto è cambiato. Le frasi passano alla prima persona */
    var io = GJRacconto.mio, peso = o.id === 'peso', x = { k: io(o.k), n: o.n != null ? (o.pre || '') + fmt(o.n, o.dec || 0) + (o.u === '%' ? '%' : '') : '', u: o.u === '%' ? '' : o.u || '', t: peso ? { anno: 'In un anno.', percorso: 'Da quando ho iniziato.' }[tipo] || 'In un mese.' : io(o.t), s: peso || o.id === 'strada' ? '' : io(o.s), quanti: o.quanti || { tavola: 12, proteine: 15 }[o.id] || 1, emoji: o.emoji || (o.id === 'piatti' ? wrPiatto(o.lista[0].nome) : { record: '🏆', top: '🏋️', oro: '☀️', sonno: '🌙', nuovi: '✨', confronto: '📈', allora: '📈', camminata: '👟', pista: '🏃', orologio: '⏰', mesi: '🗓️', 'vs-corsa': '🏁', 'vs-forza': '💪', 'vs-muscoli': '💪', 'sf-classifica': '🏅', 'am-sedute': '🏋️' }[o.id]) || '' };
    if (peso && !o.pre) { x.n = ''; x.u = ''; x.t = 'Peso stabile.'; }
    if (o.id === 'tipo') { x.k = 'Che tipo sono?'; x.t = 'Sono ' + o.art + (/’$/.test(o.art) ? '' : ' ') + o.nome + '.'; }
    if (o.uno) { if (/^(orologio|lunga|missione-esito)$/.test(o.id)) x.n = o.uno; else x.u = o.uno; } x.luce = o.id === 'oro';
    x.righe = (o.lista || []).map(function (r, n) { return [(o.id === 'top' ? n + 1 + '. ' : '') + r.nome, r.ora || r.x.split(' · ')[0]]; }).concat((o.righe || []).map(function (r) { return [r.nome, r.diff]; }), (o.motivi || []).filter(function (m) { return !m[2]; }).map(function (m) { return [m[0] + '  ' + io(m[1]), '']; }), o.testi || o.prove || o.muscoli || o.linee || o.vinti || o.sedute || o.id === 'sf-vince' ? [] : (o.nomi || []).map(function (n) { return [n, '']; }), (o.testi || []).map(function (y, n) { return [o.nomi[n], y]; }), (o.vinti || []).map(function (y, n) { return [o.nomi[n], y + (y === 1 ? ' giornata' : ' giornate')]; }), (o.sedute || []).map(function (y, n) { return [o.nomi[n], y[0]]; }), (o.prove || []).map(function (y) { return [y.nome, y.vince === 'b' ? y.b : y.a]; }), (o.parti || []).map(function (y) { return [y.nome, y.q + '%']; }), (o.mesi || []).map(function (y) { return [y.nome, y.x.split(' · ')[0]]; }), (o.muscoli || []).map(function (y, n) { return [o.nomi[n], y]; }));
    if (WR_TELA[o.id]) x.arte = function (tela, b, T) { WR_TELA[o.id](tela, b, T, { a: base.a, e: base.acc, i: base.i }, o, viva); };
    GJShare.scena(Object.assign(base, x));
  }
  function chiudi() { if (!box) return; conti++; clearTimeout(attesa); clearTimeout(dopo); viva = pronta = null; document.removeEventListener('visibilitychange', nascosta); removeEventListener('resize', misura); larga = 0; box.remove(); box = null; document.documentElement.classList.remove('ms-open', 'ms-solo', 'ms-buio'); casa().style.height = ''; if (da && da.isConnected) da.focus({ preventScroll: true }); }
  function casa() { return document.querySelector('body>.wrap'); }
  function nascosta() { if (document.hidden && box && !fermo) pausa(true); }
  function apri(chiave, da0) {
    chiudi(); var alta = getComputedStyle(casa()).height; R = gia && gia.k === chiave && performance.now() - gia.t < 2000 ? gia.R : raccontoDi(chiave); gia = null; if (!R) return; da = da0 || null; fermo = false; i = 0; punti = { si: 0, su: 0, gia: {} };
    box = document.createElement('div'); box.className = 'wr'; box.style.setProperty('--t', RITMO); box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Il tuo racconto: ' + R.P.titolo); if (R.colori) ['a', 'b'].forEach(function (k, n) { box.style.setProperty('--' + k + '1', R.colori[n][0]); box.style.setProperty('--' + k + '2', R.colori[n][1]); });
    box.innerHTML = '<div class="wr-palco"><div class="wr-scene"></div><p class="sr-solo wr-voce" aria-live="polite"></p><button type="button" class="wr-nav wr-prec" aria-label="Scena precedente"></button><button type="button" class="wr-nav wr-succ" aria-label="Scena successiva"></button><div class="wr-alto"><div class="wr-prog" aria-hidden="true">' + R.scene.map(function () { return '<i></i>'; }).join('') + '</div><div class="wr-comandi"><span>GymJourney · ' + esc(R.P.tipo === 'percorso' ? 'tutto il percorso' : R.P.nome) + '</span><button type="button" class="wr-pausa" aria-label="Ferma">' + ico('pausa') + '</button><button type="button" class="wr-condividi" aria-label="Condividi questa scena">' + ico('cond') + '</button><button type="button" class="wr-x" aria-label="Chiudi">' + ico('x') + '</button></div></div></div><p class="wr-gira">Gira il telefono: si vede meglio.</p>';
    document.body.appendChild(box); document.documentElement.classList.add('ms-open'); misura(); addEventListener('resize', misura); mostra(0, 0); box.focus({ preventScroll: true }); document.addEventListener('visibilitychange', nascosta);
    /* l'app dietro, con i suoi vetri, verrebbe ricomposta a ogni fotogramma anche se non si vede: finché c'è il racconto è spenta.
       Subito con content-visibility, che non tocca i suoi elementi e quindi non rallenta l'apertura; poi, a copertina ferma, la si
       nasconde del tutto (Safari con la prima la spegne solo a metà). L'altezza resta quella: chiudendo si torna allo stesso punto */
    var questo = box; casa().style.height = alta; document.documentElement.classList.add('ms-solo'); setTimeout(function () { if (box === questo) document.documentElement.classList.add('ms-buio'); }, 1000);
    box.addEventListener('animationend', function (e) { if (e.animationName === 'wr-tempo' && !fermo) mostra(i + 1, 1); });
    /* tenere premuto ferma tutto; strisciare di lato cambia scena, verso il basso chiude */
    var x0 = 0, y0 = 0, gioca = false; box.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; tenuto = false; gioca = !!e.target.closest('.wr-g'); clearTimeout(premuto); if (e.target.closest('.wr-nav') && !fermo) premuto = setTimeout(function () { tenuto = true; if (box) ferma(true); }, 260); });
    var su = function (e) { clearTimeout(premuto); if (!box || gioca) return; if (tenuto) { ferma(false); return; } var dx = e.clientX - x0, dy = e.clientY - y0; if (e.type === 'pointerup' && dy > 90 && dy > Math.abs(dx) * 1.4) { tenuto = true; chiudi(); } else if (e.type === 'pointerup' && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) { tenuto = true; if (dx < 0) mostra(i + 1, 1); else if (i) mostra(i - 1, -1); } };
    box.addEventListener('pointerup', su); box.addEventListener('pointercancel', su);
    box.addEventListener('click', function (e) {
      if (tenuto) { tenuto = false; return; } var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('wr-x')) chiudi(); else if (b.classList.contains('wr-pausa')) pausa(!fermo); else if (b.classList.contains('wr-condividi') || b.dataset.wr === 'immagine') immagine(R.scene[i]); else if (b.dataset.wr === 'daccapo') mostra(0, -1); else if (b.dataset.wrScelta != null) scegli(b); else if (b.dataset.wrTorre != null) torre(b); else if (b.dataset.wrOrd != null) ordine(b); else if (b.dataset.wrCarta != null) carta(b); else if (b.dataset.wrMiss) missione(b); else if (b.hasAttribute('data-wr-scopri')) scopri(b); else if (b.classList.contains('wr-prec')) mostra(i ? i - 1 : 1, i ? -1 : 1); /* sulla copertina ogni tocco comincia: «Tocca per iniziare» sta a sinistra */ else if (b.classList.contains('wr-succ')) mostra(i + 1, 1);
    });
    box.addEventListener('keydown', function (e) { if (document.querySelector('.gj-share')) return; if (e.key !== 'Escape' && e.key !== 'Tab' && e.target.type === 'range') return; if (e.key === 'Escape') chiudi(); else if (e.key === 'ArrowRight') mostra(i + 1, 1); else if (e.key === 'ArrowLeft') { if (i) mostra(i - 1, -1); } else if (e.key === ' ' && !/^BUTTON$/.test(e.target.tagName)) { e.preventDefault(); pausa(!fermo); } else if (e.key === 'Tab') { var B = Array.from(box.querySelectorAll('button,input')).filter(function (b) { return !b.disabled && b.getClientRects().length && (!b.closest('.wr-s') || b.closest('.viva')); }), k = B.indexOf(document.activeElement), n = e.shiftKey ? k - 1 : k + 1; e.preventDefault(); if (B.length) B[(n + B.length) % B.length].focus(); } });
  }
  /* scrivere le scene costa un paio di fotogrammi: si fa mentre il dito è ancora sul pulsante, così il racconto si apre subito */
  document.addEventListener('pointerdown', function (e) { var b = e.target.closest('[data-month-open]'); if (b) gia = { k: b.dataset.monthOpen, t: performance.now(), R: raccontoDi(b.dataset.monthOpen) }; }, { passive: true });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-month-open]'); if (b) { e.preventDefault(); apri(b.dataset.monthOpen, b); } });
  return { apri: apri };
})();
