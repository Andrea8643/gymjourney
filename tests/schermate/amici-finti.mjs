// Un Firebase finto per la sezione Amici: gira nella pagina, tiene i documenti in memoria e avvisa chi ascolta, come quello vero. Così si
// provano tutti gli stati della sfida (nessun amico, uno, tanti, chi non mostra i dati, chi è sparito…) senza emulatori. Le regole
// di Firestore e due telefoni veri si provano in tests/account/prova.mjs.
/* va passata ad addInitScript prima dell'archivio di prova, con { docs: percorso → contenuto, uid } */
export function firebaseFinto({ docs, uid }) {
  const D = new Map(Object.entries(docs)), ascolti = [], copia = (v) => v == null ? v : JSON.parse(JSON.stringify(v), (k, x) => x && x.__ms != null ? { toMillis: () => x.__ms, toDate: () => new Date(x.__ms), toJSON: () => x } : x);
  const ts = (ms) => ({ toMillis: () => ms, toDate: () => new Date(ms), toJSON: () => ({ __ms: ms }) }), meta = { fromCache: false, hasPendingWrites: false }, letture = window.__letture = [], scritture = window.__scritture = [];
  const foto = (p) => ({ exists: D.has(p), id: p.split('/').pop(), ref: ref(p), metadata: meta, data: () => copia(D.get(p)) }), sotto = (c, p) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/');
  const scrivi = (p, v) => { scritture.push(p); D.set(p, JSON.parse(JSON.stringify(v, (k, x) => x && x.__ora ? { __ms: Date.now() } : x))); }, avvisa = () => setTimeout(() => ascolti.forEach((a) => a()), 0);
  const ascolta = (leggi, arg) => { const f = arg.filter((x) => typeof x === 'function')[0]; let ultima = null, vivo = true; const giro = () => { if (!vivo) return; const s = leggi(), k = JSON.stringify(s.docs ? s.docs.map((d) => [d.id, d.data()]) : [s.exists, s.data()]); if (k === ultima) return; ultima = k; f(s); }; ascolti.push(giro); setTimeout(giro, 0); return () => { vivo = false; }; };
  function ref(p) { return { id: p.split('/').pop(), path: p, get: async () => { letture.push(p); return foto(p); }, set: async (v) => { scrivi(p, v); avvisa(); }, update: async (v) => { scrivi(p, Object.assign({}, D.get(p), v)); avvisa(); }, delete: async () => { D.delete(p); avvisa(); }, collection: (c) => insieme(p + '/' + c), onSnapshot: (...a) => ascolta(() => foto(p), a) }; }
  function insieme(c, filtri = []) { const leggi = () => { const L = [...D.keys()].filter((p) => sotto(c, p) && filtri.every(([k, v, op]) => (op === '<' ? D.get(p)[k] < v : D.get(p)[k] === v))).map(foto); return { docs: L, size: L.length, metadata: meta, forEach: (f) => L.forEach(f) }; }; return { doc: (id) => ref(c + '/' + id), where: (k, op, v) => insieme(c, filtri.concat([[k, v, op]])), orderBy: () => insieme(c, filtri), limit: () => insieme(c, filtri), get: async () => leggi(), onSnapshot: (...a) => ascolta(leggi, a) }; }
  const fs = { doc: ref, collection: insieme, batch: () => { const L = []; return { set: (r, v) => L.push(() => scrivi(r.path, v)), update: (r, v) => L.push(() => scrivi(r.path, Object.assign({}, D.get(r.path), v))), delete: (r) => L.push(() => D.delete(r.path)), commit: async () => { L.forEach((f) => f()); avvisa(); } }; }, runTransaction: async (f) => { const r = await f({ get: async (x) => foto(x.path), set: (x, v) => scrivi(x.path, v), update: (x, v) => scrivi(x.path, Object.assign({}, D.get(x.path), v)), delete: (x) => D.delete(x.path) }); avvisa(); return r; } };
  const firestore = () => fs; firestore.FieldValue = { serverTimestamp: () => ({ __ora: 1 }), delete: () => null }; firestore.Timestamp = { fromMillis: ts };
  window.firebase = { apps: [{}], firestore, auth: () => ({ onAuthStateChanged: (f) => { setTimeout(() => f({ uid }), 0); return () => {}; } }) };
  window.GJ_user = { uid }; window.GJ_sync = { serverOk: () => true, status: () => ({ pending: 0, paths: [], oldest: 0, err: '', rejected: [], persisted: true }), retry: async () => {}, discard() {}, flush() {} }; window.__amici = D;
}

const G = 86400000, piu = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * G).toISOString().slice(0, 10), ms = (n) => ({ __ms: n });
export const lunedi = (d) => piu(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
/* due quadratini colorati al posto delle foto: basta che si distinguano */
export const QUADRI = ['iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='].map((x) => 'data:image/png;base64,' + x);

/* persone: [{ uid, nome, foto, stato: 'gara' | 'nascosto' | 'fermo' | 'fuori', prefs, ritmo: 0…1, da: 'lunedì' se ha cominciato questa settimana, giorni: quanti
   giorni di dati (50), buco: [da, a] giorni fa che non si vedono, lungo: il nome di una seduta, agg: quando ha aperto l'app }] */
export function mondo({ oggi, io = 'io', mostro = true, prefs, partecipo = true, persone = [], accettati = true, foto = true }) {
  const docs = {}, ora = Date.now(), P = (p) => Object.assign({ calories: true, macros: true, steps: true, workouts: true, weight: false, goals: true }, p), nomi = { [io]: 'Prova' };
  const quota = (uid, nome, on, pr, agg) => { docs['socialProfiles/' + uid] = { code: 'ABCDEFGH2345', nickname: nome, updatedAt: ms(ora) }; docs['friendShares/' + uid] = { enabled: on, prefs: pr, revision: 'rev-' + uid + '-0001', nickname: nome, updatedAt: ms(agg) }; };
  quota(io, 'Prova', mostro, P(prefs), ora); if (!partecipo) docs['sparkGameMembers/' + io] = { enabled: false, timezone: 'Europe/Rome', frame: 'base', title: '', updatedAt: ms(ora) };
  persone.forEach((x, n) => {
    nomi[x.uid] = x.nome; const pr = P(x.prefs), agg = x.agg != null ? x.agg : x.stato === 'fermo' ? ora - 66 * G : ora - 60000, on = x.stato !== 'nascosto'; quota(x.uid, x.nome, on, pr, agg);
    docs['friendships/' + x.uid + '~' + io] = { from: x.uid, to: io, fromName: x.nome, toName: 'Prova', toCode: 'ABCDEFGH2345', status: accettati ? 'accepted' : 'pending', createdAt: ms(ora - 60 * G), acceptedAt: ms(ora - 59 * G) };
    if (x.stato === 'fuori' || x.titolo || x.cornice) docs['sparkGameMembers/' + x.uid] = { enabled: x.stato !== 'fuori', timezone: 'Europe/Rome', frame: x.cornice || 'base', title: x.titolo || '', updatedAt: ms(ora) };
    if (x.foto !== false && foto) docs['friendAvatars/' + x.uid] = { enabled: true, image: x.foto || QUADRI[n % 2], updatedAt: ms(ora) };
    if (on && x.stato !== 'fermo') for (let i = (x.da === 'lunedì' ? Math.round((Date.parse(oggi) - Date.parse(lunedi(oggi))) / G) + 1 : x.giorni || 50) - 1; i >= 0; i--) {
      const d = piu(oggi, -i), c = (k) => { const v = Math.sin((i + 1) * 12.9898 + (n + 1) * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }, r = x.ritmo == null ? 0.6 : x.ritmo, piena = i > 0 ? c(1) < 0.45 + r * 0.6 : c(1) < r - 0.35, target = 2400 + 100 * n, g = { date: d, revision: 'rev-' + x.uid + '-0001', updatedAt: ms(agg), goal: null };
      if (pr.calories) g.calories = { value: piena ? Math.round(target * (c(2) < r ? 0.95 + 0.1 * c(3) : 1.2 + 0.3 * c(3))) : i ? null : 900, target: x.senzaPiano ? null : target, state: piena ? 'completo' : i ? 'mancante' : 'parziale' };
      if (pr.steps) g.steps = { value: Math.round((2500 + 11000 * c(4) * (0.5 + r)) * (i ? 1 : 0.5)), state: 'completo' }; if (pr.workouts) g.workouts = c(5) < 0.25 + r * 0.45 ? 1 : 0; if (g.workouts) g.workoutNames = [['Push', 'Pull', 'Gambe', x.lungo || 'Full body'][Math.floor(c(6) * 4)]];
      if (pr.macros) g.macros = { protein: piena ? Math.round(110 + 60 * c(7)) : null, carbs: piena ? Math.round(180 + 80 * c(8)) : null, fat: piena ? Math.round(50 + 30 * c(9)) : null, state: g.calories ? g.calories.state : piena ? 'completo' : 'mancante' }; if (pr.weight && c(10) < 0.8) g.weight = Math.round((84 - 0.02 * (300 - i) + c(11)) * 10) / 10; if (x.buco && i >= x.buco[0] && i <= x.buco[1]) continue; docs['friendShares/' + x.uid + '/days/' + d] = g;
    }
  });
  return { docs, uid: io };
}
/* i propri giorni, come li avrebbe pubblicati quel telefono: servono a ricostruire le settimane passate */
export function miei(M, conto, oggi, giorni = 50) { const pr = M.docs['friendShares/' + M.uid].prefs, rev = M.docs['friendShares/' + M.uid].revision, sedute = {}; Object.keys(conto).forEach((k) => { if (k.startsWith('workouts/')) sedute[conto[k].date] = 1; }); for (let i = giorni; i >= 0; i--) { const d = piu(oggi, -i), g = conto['days/' + d]; if (!g) continue; const o = { date: d, revision: rev, updatedAt: ms(Date.now()) }; if (pr.calories) o.calories = { value: g.kcal == null ? null : +g.kcal, target: 1800, state: g.st && g.st.kcal || 'mancante' }; if (pr.steps) o.steps = { value: g.steps || null, state: 'completo' }; if (pr.workouts) o.workouts = sedute[d] ? 1 : 0; M.docs['friendShares/' + M.uid + '/days/' + d] = o; } return M; }
/* tutte le situazioni in cui ci si può trovare aprendo Sfide */
const B = (x) => Object.assign({ uid: 'bruno', nome: 'Bruno', stato: 'gara', ritmo: 0.62, titolo: 'Costante', cornice: 'gold' }, x);
export const SITUAZIONI = {
  uno: { persone: [B()] },
  tanti: { persone: [B(), { uid: 'carla', nome: 'Carla Maria', stato: 'gara', ritmo: 0.8 }, { uid: 'dario', nome: 'Dario', stato: 'gara', ritmo: 0.25, foto: false }, { uid: 'elena', nome: 'Elena Massimiliana De Santis Montefiori', stato: 'gara', ritmo: 0.5, prefs: { steps: false } }, { uid: 'ostile', nome: '<img src=x onerror="window.__xss=1">', stato: 'gara', ritmo: 0.4, senzaPiano: true }, { uid: 'fabio', nome: 'Fabio', stato: 'nascosto' }, { uid: 'gaia', nome: 'Gaia', stato: 'fuori' }] },
  soli: { persone: [] }, nascosto: { persone: [B({ stato: 'nascosto' })] }, fermo: { persone: [B({ stato: 'fermo' })] }, fuori: { persone: [B({ stato: 'fuori' })] }, 'io nascosto': { persone: [B()], mostro: false }, 'io nascosto, peso compreso': { persone: [B()], mostro: false, prefs: { calories: false, macros: false, workouts: false, weight: true } }, 'io fuori': { persone: [B()], partecipo: false }, nuovo: { persone: [B({ da: 'lunedì' })] }, 'solo passi': { persone: [B()], prefs: { calories: false, macros: false, workouts: false } }, richiesta: { persone: [B()], accettati: false }
};
/* i documenti degli amici per una situazione, con i propri giorni già pubblicati. oggi: il giorno della prova */
export function situazione(nome, conto, oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })) { return miei(mondo({ oggi, ...SITUAZIONI[nome] }), conto, oggi); }
