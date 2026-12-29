// Regole di Firestore per peso dal telefono, incoraggiamenti e chiusura dell'account.
// Serve l'emulatore locale: FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 e, se le librerie stanno altrove, GJ_FIREBASE_TEST_DEPS=cartella
// con firebase@10.12.2 e @firebase/rules-unit-testing@3. Senza emulatore la prova viene saltata.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

async function ambiente(projectId) {
  const load = process.env.GJ_FIREBASE_TEST_DEPS ? createRequire(resolve(process.env.GJ_FIREBASE_TEST_DEPS, 'package.json')) : require;
  const firebase = load('firebase/compat/app');
  load('firebase/compat/firestore');
  const kit = load('@firebase/rules-unit-testing');
  const env = await kit.initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: Number(endpoint.split(':')[1]), rules } });
  await env.clearFirestore();
  return { env, ...kit, now: () => firebase.firestore.FieldValue.serverTimestamp(), Timestamp: firebase.firestore.Timestamp };
}
const amici = (db, a, b) => db.doc(`friendships/${a}~${b}`).set({ from: a, to: b, status: 'accepted' });

test('the phone can only add weights to a box whose key it knows', { skip: !endpoint }, async (t) => {
  const { env, assertFails, assertSucceeds, now } = await ambiente('demo-gymjourney-peso');
  t.after(() => env.cleanup());
  const key = 'a2'.repeat(20), io = env.authenticatedContext('io').firestore(), altro = env.authenticatedContext('altro').firestore(), telefono = env.unauthenticatedContext().firestore();
  await assertFails(telefono.doc(`pesoInbox/${key}/v/75,7`).set({}));
  await assertFails(io.doc('pesoInbox/corta').set({ uid: 'io', at: now() }));
  await assertFails(io.doc(`pesoInbox/${key}`).set({ uid: 'altro', at: now() }));
  await assertSucceeds(io.doc(`pesoInbox/${key}`).set({ uid: 'io', at: now() }));
  await assertSucceeds(telefono.doc(`pesoInbox/${key}/v/75,7`).set({}));
  await assertFails(telefono.doc(`pesoInbox/${key}/v/75,8`).set({ x: 1 }));
  await assertFails(telefono.doc(`pesoInbox/${key}/v/${'9'.repeat(41)}`).set({}));
  await assertFails(telefono.doc(`pesoInbox/${key}`).get());
  await assertFails(telefono.collection(`pesoInbox/${key}/v`).get());
  await assertFails(altro.collection(`pesoInbox/${key}/v`).get());
  await assertFails(altro.doc(`pesoInbox/${key}`).get());
  const box = await assertSucceeds(io.collection(`pesoInbox/${key}/v`).get());
  assert.deepEqual(box.docs.map((d) => d.id), ['75,7']);
  await assertSucceeds(io.doc(`pesoInbox/${key}/v/75,7`).delete());
  await assertSucceeds(io.doc(`pesoInbox/${key}`).delete());
  await assertFails(telefono.doc(`pesoInbox/${key}/v/75,7`).set({}));
});

test('encouragements travel only between accepted friends, with fixed phrases and a pause', { skip: !endpoint }, async (t) => {
  const { env, assertFails, assertSucceeds, now, Timestamp } = await ambiente('demo-gymjourney-incoraggiamenti');
  t.after(() => env.cleanup());
  const a = env.authenticatedContext('a').firestore(), b = env.authenticatedContext('b').firestore(), c = env.authenticatedContext('c').firestore();
  await env.withSecurityRulesDisabled((x) => amici(x.firestore(), 'a', 'b'));
  await assertFails(c.doc('friendCheers/b/from/c').set({ k: 'bravo', at: now() }));
  await assertFails(a.doc('friendCheers/b/from/a').set({ k: 'testo libero', at: now() }));
  await assertFails(a.doc('friendCheers/b/from/a').set({ k: 'bravo', at: now(), nota: 'x' }));
  await assertFails(a.doc('friendCheers/b/from/c').set({ k: 'bravo', at: now() }));
  await assertSucceeds(a.doc('friendCheers/b/from/a').set({ k: 'bravo', at: now() }));
  await assertFails(a.doc('friendCheers/b/from/a').set({ k: 'forza', at: now() }));
  await env.withSecurityRulesDisabled((x) => x.firestore().doc('friendCheers/b/from/a').set({ k: 'bravo', at: Timestamp.fromMillis(Date.now() - 11 * 60000) }));
  await assertSucceeds(a.doc('friendCheers/b/from/a').set({ k: 'forza', at: now() }));
  assert.equal((await assertSucceeds(b.collection('friendCheers/b/from').get())).size, 1);
  await assertFails(a.collection('friendCheers/b/from').get());
  await assertFails(c.doc('friendCheers/b/from/a').get());
  await env.withSecurityRulesDisabled((x) => x.firestore().doc('socialProfiles/b/blocks/a').set({ createdAt: now() }));
  await assertFails(a.doc('friendCheers/b/from/a').set({ k: 'bravo', at: now() }));
  await assertSucceeds(b.doc('friendCheers/b/from/a').delete());
});

test('shared data can be deleted only by someone who is leaving', { skip: !endpoint }, async (t) => {
  const { env, assertFails, assertSucceeds, now, Timestamp } = await ambiente('demo-gymjourney-chiusura');
  t.after(() => env.cleanup());
  const io = env.authenticatedContext('io').firestore(), altro = env.authenticatedContext('altro').firestore(), estraneo = env.authenticatedContext('estraneo').firestore();
  await env.withSecurityRulesDisabled(async (x) => {
    const db = x.firestore(), g = { id: 'g1', from: 'io', to: 'altro', participants: ['io', 'altro'], status: 'settled' };
    await amici(db, 'io', 'altro');
    for (const u of ['io', 'altro']) { await db.doc(`socialProfiles/${u}`).set({ code: 'ABCDEFGH2345', nickname: u }); await db.doc(`sparkGameMembers/${u}`).set({ enabled: true }); }
    await db.doc('sparkGameRounds/g1').set(g); await db.doc('sparkGameRounds/g1/days/io~2026-01-05').set({ uid: 'io' });
    await db.doc('sparkGameRounds/g2').set({ ...g, id: 'g2', status: 'active' });
    await db.doc('sparkGamePersonal/io').set({ years: [] }); await db.doc('sparkGamePersonal/io/calendar/2026').set({ days: {} }); await db.doc('sparkGamePersonal/io/inbox/g1').set({ gameId: 'g1' });
    await db.doc('sparkGameLocks/io').set({ gameId: 'g1', until: Timestamp.fromMillis(0) });
    await db.doc('friendShares/io').set({ enabled: true }); await db.doc('friendShares/io/days/2026-01-05').set({ date: '2026-01-05' }); await db.doc('friendAvatars/io').set({ enabled: false });
    await db.doc('privatePhotoVaults/io').set({ schema: 1 }); await db.doc('privatePhotoVaults/io/entries/foto-1').set({ schema: 1 }); await db.doc('privatePhotoVaults/io/assets/foto-1').set({ schema: 1 });
  });
  const condivisi = ['sparkGameRounds/g1/days/io~2026-01-05', 'sparkGameRounds/g1', 'sparkGamePersonal/io/inbox/g1', 'sparkGamePersonal/io/calendar/2026', 'sparkGamePersonal/io', 'sparkGameLocks/io', 'privatePhotoVaults/io/assets/foto-1', 'privatePhotoVaults/io/entries/foto-1', 'privatePhotoVaults/io'];
  /* finché il profilo pubblico c'è, le sfide non si cancellano */
  for (const p of condivisi) await assertFails(io.doc(p).delete());
  await assertFails(altro.doc('socialProfiles/io').delete());
  await assertSucceeds(io.doc('socialProfiles/io').delete());
  assert.equal((await assertSucceeds(io.collection('sparkGameRounds/g1/days').get())).size, 1);
  await assertFails(estraneo.doc('sparkGameRounds/g1').delete());
  await assertFails(io.doc('sparkGameRounds/g2').delete());
  for (const p of condivisi) await assertSucceeds(io.doc(p).delete());
  assert.equal((await assertSucceeds(io.collection('friendShares/io/days').get())).size, 1);
  for (const p of ['friendShares/io/days/2026-01-05', 'friendShares/io', 'friendAvatars/io', 'sparkGameMembers/io', 'friendships/io~altro']) await assertSucceeds(io.doc(p).delete());
  for (const p of ['sparkGameMembers/altro', 'friendAvatars/altro', 'friendShares/altro', 'socialProfiles/altro']) await assertFails(io.doc(p).delete());
});

test('a weight sent by the phone lands in the diary once and never replaces one written by hand', { skip: !endpoint }, async (t) => {
  const projectId = 'demo-gymjourney-telefono';
  const { env, now } = await ambiente(projectId);
  t.after(() => env.cleanup());
  const db = env.authenticatedContext('io').firestore(), html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const from = html.indexOf('  var pesoBusy = false'), to = html.indexOf('  async function pull() {', from);
  assert(from > 0 && to > from);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), store = new Map();
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'io', user_id: 'io', aud: projectId, iss: `https://securetoken.google.com/${projectId}`, iat: 1, exp: 9999999999, firebase: { sign_in_provider: 'custom' } })}.`;
  const locale = (u) => u.replace('https://firestore.googleapis.com', `http://${endpoint}`);
  const page = vm.createContext({
    Date, crypto: globalThis.crypto, Uint8Array, clearTimeout, setTimeout, window: {}, store, uid: 'io', lastPull: 1, WAIT: 5000, CFG: { projectId },
    auth: { currentUser: { getIdToken: async () => token } }, stamp: now, withTimeout: (p) => p, fetch: (u, o) => fetch(locale(u), o),
    fs: { doc: (p) => ({ set: (d) => db.doc(p).set({ ...d }), delete: () => db.doc(p).delete() }) },
    edit: async (p, mode, fields) => { if (mode === 'delete') store.delete(p); else store.set(p, { ...(mode === 'merge' ? store.get(p) : {}), ...fields }); }
  });
  vm.runInContext(html.slice(from, to), page);
  const box = page.window.GJ_peso, send = async (v) => (await fetch(locale(box.url()) + encodeURIComponent(v), { method: 'POST' })).status;
  await box.attiva();
  assert.equal(await send('75,7'), 200);
  assert.equal(await send('ciao'), 200);
  const first = await box.controlla();
  assert.equal(first.n, 1);
  assert.equal(store.get(`days/${first.ultimo.d}`).weight, 75.7);
  assert.equal((await db.collection(`pesoInbox/${box.stato().chiave}/v`).get()).size, 0);
  store.set(`days/${first.ultimo.d}`, { weight: 80 });
  await send('165 lb');
  const second = await box.controlla();
  assert.deepEqual([second.n, second.ultimo.w, store.get(`days/${first.ultimo.d}`).weight], [0, 74.8, 80]);
  const old = box.url();
  await box.disattiva();
  assert.equal((await fetch(`${locale(old)}70`, { method: 'POST' })).status, 403);
});
