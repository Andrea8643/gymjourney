// Persone inventate, con un corpo «vero» diverso dal modello dell'app: scorte di zuccheri, liquidi, sale, intestino, allenamento
// e un diario che sbaglia. Servono a misurare quanto sbaglia il peso di domani (sorgenti/script/02-motore/05b-peso-di-domani.js):
//   node tests/persone-simulate.cjs 40      quaranta persone, errore dopo i giorni normali, abbondanti e scarsi
const INIZIO = '2026-06-01', piu = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

function caso(seme) {
  let s = (seme * 2654435761) >>> 0 || 1;
  const u = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < 12; i++) u();
  const n = () => Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u());
  return { u, n, fra: (a, b) => a + (b - a) * u(), attorno: (m, sd) => m * Math.exp(sd * n()) };
}

/* { D: dati come li legge il motore, vero: per ogni giorno bilancia, peso vero e grasso del giorno, T/P/C/F: piano } */
function persona(seme, giorni = 90, risposta = 1) {
  const { u, n, fra, attorno } = caso(seme + 17), donna = u() < 0.5, W0 = donna ? fra(54, 85) : fra(66, 105), H = donna ? fra(157, 175) : fra(168, 190), eta = Math.round(fra(20, 50)), passi = fra(5000, 11000), allena = [0, 2, 4];
  const riposo = 10 * W0 + 6.25 * H - 5 * eta + (donna ? -161 : 5), cammino = (q) => q * 0.0005 * W0 * H / 100 * 0.415, mio = attorno(1, 0.09), rho = fra(7000, 8400), dimentica = fra(0, 0.14);
  const T = Math.round(((riposo * 1.15 + cammino(passi) + 780 / 7) / 0.9 - fra(200, 600)) / 10) * 10, P = Math.round(W0 * fra(1.5, 2)), F = Math.round(T * fra(0.25, 0.33) / 9), C = Math.round((T - 4 * P - 9 * F) / 4);
  /* come risponde questo corpo: scorte, acqua per grammo, liquidi per carboidrati e sale, velocità con cui tornano a posto */
  const scorte = fra(0.38, 0.6), idrata = fra(2.3, 3.8), kZ = attorno(0.8, 0.3) * risposta, kC = attorno(0.5, 0.45) * risposta, kS = attorno(0.6, 0.35) * risposta, via = fra(0.6, 1.25), usa = fra(20, 70), sodio = fra(1.2, 1.9), salato = fra(0.2, 0.4), pancia = fra(0.08, 0.16), acqua = fra(0.12, 0.28);
  let L = W0, z = 1, eC = 0, eS = 0, prot = 0, cibo = 0, resto = 0, solC = C, solI = T, solP = P;
  const days = {}, vero = [];
  for (let g = 0; g < giorni; g++) {
    const d = piu(INIZIO, g), wd = g % 7, w = L + scorte * (z - 1) * (1 + idrata) + eC + eS + prot + cibo + resto + 0.1 * n(), q = u(), tipo = q < 0.07 ? 'abbondante' : q < 0.12 ? 'scarso' : 'normale';
    let I = T + (wd > 4 ? 180 : -20) + 170 * n(), c, f, p = P * attorno(1, 0.12);
    if (tipo === 'abbondante') { const x = fra(800, 1900), k = fra(0.4, 0.65); I = T + x; c = C + x * k / 4; f = F + x * (0.92 - k) / 9; } else if (tipo === 'scarso') { I = T - fra(400, 800); c = C * fra(0.35, 0.7); f = Math.max(15, (I - 4 * c - 4 * p) / 9); } else { c = C * I / T * attorno(1, 0.17); f = Math.max(12, (I - 4 * c - 4 * p) / 9); }
    I = 4 * c + 4 * p + 9 * f;
    const st = Math.max(1500, passi * attorno(1, 0.25)), al = allena.includes(wd) && u() < 0.9, B = mio * (riposo * 1.15 + cammino(st) + (al ? 260 : 0)), na = sodio * I * attorno(1, salato) + (u() < 0.08 ? fra(1200, 3000) : 0), scrive = 1 - dimentica;
    vero.push({ d, w, L, tipo, grasso: (0.9 * I - B) / rho });
    days[d] = { steps: Math.round(st), kcal: Math.round(I * scrive + 60 * n()), protein: Math.round(p * scrive * attorno(1, 0.05)), carbs: Math.round(c * scrive * attorno(1, 0.06)), fat: Math.round(f * scrive * attorno(1, 0.08)), st: { kcal: 'completo' } };
    if (u() < 0.9) days[d].weight = Math.round(w * 10) / 10;
    for (let h = 0; h < 24; h++) { /* si mangia nelle prime 14 ore dopo la pesata */
      const m = h < 14 ? 24 / 14 : 0, ci = 4 * c * m, cs = 4 * solC;
      z += (kZ * (ci - cs * z * z) - (al && h > 8 && h < 11 ? 32 * usa : 0)) / (24 * 4206 * scorte);
      eC += (kC * 4000 / 3220 * Math.max(-1, Math.min(2.2, (ci - cs) / Math.max(cs, 700))) - via * eC) / 24;
      eS += (kS * (na * m - sodio * solI) / 3220 - via * eS) / 24;
      prot += (0.52 * (p * m - solP) / 1000 - 0.35 * prot) / 24;
    }
    z = Math.max(0.35, z); solC += (c - solC) / 14; solI += (I - solI) / 14; solP += (p - solP) / 14;
    cibo = 0.35 * cibo + pancia * ((I / T - 1) * 1.4 + 0.9 * n()); resto = 0.4 * resto + acqua * n(); L += (0.9 * I - B) / rho;
  }
  const g = (v) => ({ v, unit: 'g' }), piano = { id: 'a', status: 'attiva', from: INIZIO, goal: { phase: 'cut', startDate: INIZIO, startWeight: W0, goalWeight: Math.round(W0 - 9) }, habits: { steps: Math.round(passi), trainType: 'pesi', trainPerWeek: 3, trainMin: 70, trainDays: allena }, tdee: { mode: 'profilo_adattivo' }, kcal: { mode: 'manuale', manual: { v: T } }, macros: { mode: 'manuale', p: g(P), c: g(C), f: g(F) } };
  return { vero, T, P, C, F, D: { profile: { sex: donna ? 'F' : 'M', age: eta, heightCm: Math.round(H), weight: Math.round(W0 * 10) / 10 }, jobs: [], workouts: [], days, plan: { versions: [piano] } } };
}

/* il peso di domani come lo calcola il motore, senza i percorsi della data di arrivo (molto più veloce) */
function domani(M, x, d) {
  const ctx = M.prepare(x.D, d), v = M.versionAt(ctx.versions, d), cfg = M.tdeeCfg(ctx, v), kh = M.kHistory(ctx, d, cfg);
  return M.scaleTomorrow(ctx, (q) => M.dayInfo(ctx, cfg, q, (y) => (y < d && kh.smooth ? kh.smooth(y) : kh.k), () => x.T), { kcal: x.T, p: x.P, c: x.C, f: x.F });
}

/* una riga per mattina: pesata vera, previsione, previsione con le sole calorie */
function prova(M, persone, { da = 0, passo = 4, risposta = 1 } = {}) {
  const righe = [];
  for (let s = da; s < da + persone; s++) {
    const x = persona(s, 90, risposta);
    for (let g = 14 + (s % passo); g < 89; g += passo) {
      const w1 = x.D.days[piu(INIZIO, g + 1)].weight, t = w1 && domani(M, x, piu(INIZIO, g));
      if (t && !t.none) righe.push({ tipo: x.vero[g].tipo, w1, c: t.c, lo: t.lo, hi: t.hi, soloCalorie: t.vero, grasso: t.grasso, grassoVero: x.vero[g].grasso, risposta: t.risposta.g });
    }
  }
  return righe;
}
const media = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
function esito(R) { return { n: R.length, errore: media(R.map((x) => Math.abs(x.w1 - x.c))), soloCalorie: media(R.map((x) => Math.abs(x.w1 - x.soloCalorie))), dentro: media(R.map((x) => (x.w1 >= x.lo - 0.05 && x.w1 <= x.hi + 0.05 ? 1 : 0))), grasso: media(R.map((x) => Math.abs(x.grasso - x.grassoVero))), risposta: media(R.map((x) => x.risposta)) }; }
module.exports = { persona, domani, prova, esito };

if (require.main === module) {
  const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), modulo = { exports: {} };
  require('vm').runInNewContext(Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)).find((x) => x[1].includes('root.GJM = M'))[1], { module: modulo });
  const R = prova(modulo.exports, +process.argv[2] || 40), f = (v) => v.toFixed(2).replace('.', ',');
  for (const [nome, L] of [['tutti i giorni', R], ['normali', R.filter((x) => x.tipo === 'normale')], ['abbondanti', R.filter((x) => x.tipo === 'abbondante')], ['scarsi', R.filter((x) => x.tipo === 'scarso')]]) { const e = esito(L); console.log(nome.padEnd(15), 'mattine', String(e.n).padStart(4), '· errore medio', f(e.errore), 'kg · con le sole calorie', f(e.soloCalorie), 'kg · dentro la fascia', Math.round(100 * e.dentro) + '%'); }
}
