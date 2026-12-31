// Persone inventate, con un corpo «vero» diverso dal modello dell'app: scorte di zuccheri, liquidi, sale, intestino, allenamento
// e un diario che sbaglia. Servono a misurare quanto sbaglia il peso di domani (sorgenti/script/02-motore/05b-peso-di-domani.js):
//   node tests/persone-simulate.cjs 40      quaranta persone: errore dopo i giorni normali, abbondanti e scarsi, con e senza le
//                                           risposte alla domanda «che cosa hai mangiato?», e quanto serve imparare da ognuna
const INIZIO = '2026-06-01', piu = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

function caso(seme) {
  let s = (seme * 2654435761) >>> 0 || 1;
  const u = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < 12; i++) u();
  const n = () => Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u());
  return { u, n, fra: (a, b) => a + (b - a) * u(), attorno: (m, sd) => m * Math.exp(sd * n()) };
}

/* 1.000 kcal di ogni tipo di cibo: fibre (g), peso (kg), sodio (g). Valori vicini a quelli delle tabelle, ma non uguali a quelli del motore */
const CIBI = { solito: [9, 1.0, 1.65], dolci: [6, 0.25, 0.6], snack: [8, 0.2, 2], pizza: [9, 0.42, 2.4], piatti: [8, 0.7, 1.5], verdura: [38, 1.9, 1], bere: [0, 0, 0.1] };

/* { D: dati come li legge il motore, vero: per ogni giorno bilancia, peso vero e grasso del giorno, T/P/C/F: piano,
   mille: quanto pesano davvero su questa persona, la mattina dopo, 1.000 kcal in più di un tipo di cibo }.
   suo = ha reazioni tutte sue; abbuffata = le calorie in più, al massimo, nelle giornate abbondanti */
function persona(seme, giorni = 90, risposta = 1, risponde = false, suo = false, abbuffata = 1900, avvio = false) {
  const { u, n, fra, attorno } = caso(seme + 17), donna = u() < 0.5, W0 = donna ? fra(54, 85) : fra(66, 105), H = donna ? fra(157, 175) : fra(168, 190), eta = Math.round(fra(20, 50)), passi = fra(5000, 11000), allena = [0, 2, 4];
  const riposo = 10 * W0 + 6.25 * H - 5 * eta + (donna ? -161 : 5), cammino = (q) => q * 0.0005 * W0 * H / 100 * 0.415, mio = attorno(1, 0.09), rho = fra(7000, 8400), dimentica = fra(0, 0.14);
  const T = Math.round(((riposo * 1.15 + cammino(passi) + 780 / 7) / 0.9 - fra(200, 600)) / 10) * 10, P = Math.round(W0 * fra(1.5, 2)), F = Math.round(T * fra(0.25, 0.33) / 9), C = Math.round((T - 4 * P - 9 * F) / 4);
  /* come risponde questo corpo: scorte, acqua per grammo, liquidi per carboidrati e sale, velocità con cui tornano a posto */
  const scorte = fra(0.38, 0.6), idrata = fra(2.3, 3.8), kZ = attorno(0.8, 0.3) * risposta, kC = attorno(0.5, 0.45) * risposta, kS = attorno(0.6, 0.35) * risposta, via = fra(0.6, 1.25), usa = fra(20, 70), sodio = fra(1.2, 1.9), salato = fra(0.2, 0.4), acqua = fra(0.12, 0.28);
  /* e l'intestino: quanto pesa la mattina dopo un grammo di fibre o un kg di cibo in più, e quanto ne resta ogni giorno */
  const kF = 0.0095 * attorno(1, 0.35), kK = 0.07 * attorno(1, 0.35), resta = fra(0.3, 0.6);
  /* le reazioni che ha solo questa persona, e che nessuna tabella può sapere (suo): kg in più o in meno per 1.000 kcal di ogni
     tipo di cibo, per ogni 1.000 kcal oltre le prime 500 in più, e la mattina dopo la palestra */
  const mie = caso(seme + 9001), reagisce = Object.fromEntries(Object.keys(CIBI).slice(1).map((k) => [k, suo ? 0.16 * mie.n() : 0])), tanto = suo ? 0.05 + 0.12 * mie.n() : 0, dolori = suo ? 0.06 + 0.09 * mie.n() : 0;
  /* avvio: le prime settimane di una dieta vera. Il peso crolla in pochi giorni (acqua, zuccheri, intestino) ben più in fretta di quanto
     dicano le calorie, e metà delle persone scrive a occhio le giornate più grandi */
  const crollo = avvio ? 1 + 2.2 * mie.u() : 0, tempo = 2.5 + 4 * mie.u(), occhio = avvio && mie.u() < 0.5;
  let mio2 = 0, L = W0, z = 1, eC = 0, eS = 0, prot = 0, cibo = 0, tardi = 0, resto = 0, solC = C, solI = T, solP = P;
  const days = {}, vero = [];
  for (let g = 0; g < giorni; g++) {
    const d = piu(INIZIO, g), wd = g % 7, w = L + scorte * (z - 1) * (1 + idrata) + eC + eS + prot + cibo + tardi + resto + mio2 + crollo * Math.exp(-g / tempo) + 0.1 * n(), q = u(), tipo = q < 0.07 ? 'abbondante' : q < 0.12 ? 'scarso' : 'normale';
    let I = T + (wd > 4 ? 180 : -20) + 170 * n(), c, f, p = P * attorno(1, 0.12);
    if (tipo === 'abbondante') { const x = fra(800, abbuffata), k = fra(0.4, 0.65); I = T + x; c = C + x * k / 4; f = F + x * (0.92 - k) / 9; } else if (tipo === 'scarso') { I = T - fra(400, 800); c = C * fra(0.35, 0.7); f = Math.max(15, (I - 4 * c - 4 * p) / 9); } else { c = C * I / T * attorno(1, 0.17); f = Math.max(12, (I - 4 * c - 4 * p) / 9); }
    I = 4 * c + 4 * p + 9 * f;
    const st = Math.max(1500, passi * attorno(1, 0.25)), al = allena.includes(wd) && u() < 0.9, B = mio * (riposo * 1.15 + cammino(st) + (al ? 260 : 0)), scrive = 1 - dimentica;
    /* di che cosa sono fatte le calorie in più; il resto è una giornata come le altre, ogni volta un po' diversa */
    const piu1 = Math.max(0, I - T), nomi = Object.keys(CIBI).slice(1), che = nomi[Math.floor(u() * nomi.length)], x = CIBI[che], b0 = CIBI.solito;
    const fib = (I - piu1) / 1000 * b0[0] * attorno(1, 0.25) + piu1 / 1000 * x[0] * attorno(1, 0.3), kg = (I - piu1) / 1000 * b0[1] * attorno(1, 0.15) + piu1 / 1000 * x[1] * attorno(1, 0.25);
    const na0 = ((I - piu1) * sodio + piu1 * x[2] * sodio / b0[2]), na = na0 * attorno(1, salato), notte = u() < (tipo === 'abbondante' ? 0.4 : 0.1);
    vero.push({ d, w, L, tipo, grasso: (0.9 * I - B) / rho });
    days[d] = { steps: Math.round(st), kcal: Math.round(I * scrive + 60 * n()), protein: Math.round(p * scrive * attorno(1, 0.05)), carbs: Math.round(c * scrive * attorno(1, 0.06)), fat: Math.round(f * scrive * attorno(1, 0.08)), st: { kcal: 'completo' } };
    if (occhio && tipo === 'abbondante') { const D0 = days[d], q = Math.round(D0.kcal * (1 + 0.22 * mie.n()) / 500) * 500 / D0.kcal; ['kcal', 'protein', 'carbs', 'fat'].forEach((k) => { D0[k] = Math.round(D0[k] * q); }); }
    if (u() < 0.9) days[d].weight = Math.round(w * 10) / 10;
    if (risponde && tipo === 'abbondante') days[d].cibo = { k: [che], s: na > 1.25 * na0 ? 'molto' : na < 0.8 * na0 ? 'poco' : 'normale', h: notte ? 'tardi' : 'medio' };
    for (let h = 0; h < 24; h++) { /* si mangia nelle prime 14 ore dopo la pesata */
      const m = h < 14 ? 24 / 14 : 0, ci = 4 * c * m, cs = 4 * solC;
      z += (kZ * (ci - cs * z * z) - (al && h > 8 && h < 11 ? 32 * usa : 0)) / (24 * 4206 * scorte);
      eC += (kC * 4000 / 3220 * Math.max(-1, Math.min(2.2, (ci - cs) / Math.max(cs, 700))) - via * eC) / 24;
      eS += (kS * (na * m - sodio * solI) / 3220 - via * eS) / 24;
      prot += (0.52 * (p * m - solP) / 1000 - 0.35 * prot) / 24;
    }
    z = Math.max(0.35, z); solC += (c - solC) / 14; solI += (I - solI) / 14; solP += (p - solP) / 14;
    mio2 = 0.45 * mio2 + reagisce[che] * piu1 / 1000 + tanto * Math.max(0, piu1 - 500) / 1000 + (al ? dolori : 0); cibo = resta * cibo + kF * (fib - T / 1000 * b0[0]) + kK * (kg - T / 1000 * b0[1]) + 0.09 * n(); tardi = notte ? fra(0.03, 0.09) * kg : 0; resto = 0.4 * resto + acqua * n(); L += (0.9 * I - B) / rho;
  }
  const mille = (k, mac) => {
    const x = CIBI[k], b0 = CIBI.solito, dopo = (dc, dp, dna) => { let zz = 1, ec = 0, es = 0, pr = 0; for (let h = 0; h < 24; h++) { const m = h < 14 ? 24 / 14 : 0, ci = 4 * (C + dc) * m, cs = 4 * C; zz += kZ * (ci - cs * zz * zz) / (24 * 4206 * scorte); ec += (kC * 4000 / 3220 * Math.max(-1, Math.min(2.2, (ci - cs) / Math.max(cs, 700))) - via * ec) / 24; es += (kS * ((sodio * T + dna) * m - sodio * T) / 3220 - via * es) / 24; pr += (0.52 * ((P + dp) * m - P) / 1000 - 0.35 * pr) / 24; } return scorte * (zz - 1) * (1 + idrata) + ec + es + pr; };
    return dopo(mac[1], mac[0], 1000 * x[2] * sodio / b0[2]) - dopo(0, 0, 0) + kF * x[0] + kK * x[1] + reagisce[k] + tanto * 0.5;
  };
  const g = (v) => ({ v, unit: 'g' }), piano = { id: 'a', status: 'attiva', from: INIZIO, goal: { phase: 'cut', startDate: INIZIO, startWeight: W0, goalWeight: Math.round(W0 - 9) }, habits: { steps: Math.round(passi), trainType: 'pesi', trainPerWeek: 3, trainMin: 70, trainDays: allena }, tdee: { mode: 'profilo_adattivo' }, kcal: { mode: 'manuale', manual: { v: T } }, macros: { mode: 'manuale', p: g(P), c: g(C), f: g(F) } };
  return { vero, mille, T, P, C, F, D: { profile: { sex: donna ? 'F' : 'M', age: eta, heightCm: Math.round(H), weight: Math.round(W0 * 10) / 10 }, jobs: [], workouts: [], days, plan: { versions: [piano] } } };
}

/* il peso di domani come lo calcola il motore, senza i percorsi della data di arrivo (molto più veloce) */
function domani(M, x, d) {
  const ctx = M.prepare(x.D, d), v = M.versionAt(ctx.versions, d), cfg = M.tdeeCfg(ctx, v), kh = M.kHistory(ctx, d, cfg);
  return M.scaleTomorrow(ctx, (q) => M.dayInfo(ctx, cfg, q, (y) => (y < d && kh.smooth ? kh.smooth(y) : kh.k), () => x.T), { kcal: x.T, p: x.P, c: x.C, f: x.F });
}

/* una riga per mattina: pesata vera, previsione, previsione con le sole calorie */
function prova(M, persone, { da = 0, passo = 4, risposta = 1, risponde = false, soloAbbondanti = false, avvio = false } = {}) {
  const righe = [];
  for (let s = da; s < da + persone; s++) {
    const x = persona(s, 90, risposta, risponde, false, 1900, avvio);
    for (let g = (avvio ? 6 : 14) + (soloAbbondanti ? 0 : s % passo); g < (avvio ? 30 : 89); g += soloAbbondanti ? 1 : passo) {
      if (soloAbbondanti && x.vero[g].tipo !== 'abbondante') continue;
      const w1 = x.D.days[piu(INIZIO, g + 1)].weight, t = w1 && domani(M, x, piu(INIZIO, g));
      if (t && !t.none) righe.push({ tipo: x.vero[g].tipo, w1, c: t.c, lo: t.lo, hi: t.hi, soloCalorie: t.vero, grasso: t.grasso, grassoVero: x.vero[g].grasso, risposta: t.risposta.g });
    }
  }
  return righe;
}
const media = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
function esito(R) { return { n: R.length, scarto: media(R.map((x) => x.w1 - x.c)), errore: media(R.map((x) => Math.abs(x.w1 - x.c))), soloCalorie: media(R.map((x) => Math.abs(x.w1 - x.soloCalorie))), larga: media(R.map((x) => (x.hi - x.lo) / 2)), dentro: media(R.map((x) => (x.w1 >= x.lo - 0.05 && x.w1 <= x.hi + 0.05 ? 1 : 0))), grasso: media(R.map((x) => Math.abs(x.grasso - x.grassoVero))), risposta: media(R.map((x) => x.risposta)) }; }
/* quanto serve imparare: persone con reazioni tutte loro, che rispondono alle domande. Dopo le grandi mangiate quanto sbaglia
   chi impara e chi usa le medie di tutti; e quello che dice di ogni cibo quanto è lontano dal vero, contro la media */
function imparando(M, persone, { da = 0, giorni = 150, abbuffata = 2800 } = {}) {
  const e = [], senza = [], detto = [], medio = [];
  for (let s = da; s < da + persone; s++) {
    const x = persona(s, giorni, 1, true, true, abbuffata), t = domani(M, x, piu(INIZIO, giorni - 1)); if (t.none) continue;
    if (t.prova.grandi) { e.push(t.prova.grandi.e); senza.push(t.prova.grandi.senza); }
    t.mille.tipi.filter((q) => q.volte > 1).forEach((q) => { const v = x.mille(q.k, M.water.CIBI[q.k].mac); detto.push(Math.abs(q.kg - v)); medio.push(Math.abs(q.media - v)); });
  }
  return { persone: e.length, errore: media(e), senza: media(senza), cibi: detto.length, detto: media(detto), medio: media(medio) };
}
module.exports = { persona, domani, prova, esito, imparando };

if (require.main === module) {
  const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), modulo = { exports: {} };
  require('vm').runInNewContext(Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)).find((x) => x[1].includes('root.GJM = M'))[1], { module: modulo });
  const N = +process.argv[2] || 40, M = modulo.exports, R = prova(M, N), f = (v) => v.toFixed(2).replace('.', ',');
  const riga = (nome, L) => { const e = esito(L); console.log(nome.padEnd(30), 'mattine', String(e.n).padStart(4), '· errore medio', f(e.errore), 'kg · con le sole calorie', f(e.soloCalorie), 'kg · dentro la fascia', Math.round(100 * e.dentro) + '%', '(larga ±' + f(e.larga) + ')'); };
  riga('tutti i giorni', R); riga('normali', R.filter((x) => x.tipo === 'normale')); riga('scarsi', R.filter((x) => x.tipo === 'scarso'));
  riga('abbondanti, senza risposte', prova(M, N, { soloAbbondanti: true })); riga('abbondanti, con le risposte', prova(M, N, { soloAbbondanti: true, risponde: true }));
  riga('prime settimane di dieta', prova(M, N, { avvio: true, passo: 2 }));
  const i = imparando(M, N); console.log('grandi mangiate, ' + i.persone + ' persone: errore', f(i.errore), 'kg imparando da ognuna,', f(i.senza), 'con le medie di tutti · quanto pesa ogni cibo:', f(i.detto), 'kg dal vero, la media', f(i.medio));
}
