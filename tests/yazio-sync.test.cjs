const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createRequire } = require('node:module');
const vm = require('node:vm');
const sync = require('../yazio-sync.js');
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const engineModule = { exports: {} };
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
vm.runInNewContext(scripts.find(([, , body]) => body.includes('root.GJM = M'))[2], { module: engineModule });
const M = engineModule.exports;
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const payload = (capturedAt = { toMillis: () => Date.now() }) => ({ date, kcal: 1430, carbs: 112.75, protein: 123.6, fat: 45.25, steps: 2590, pending: true, capturedAt });
const plain = x => JSON.parse(JSON.stringify(x));
test('Yazio totals update only authorized values and derived flags, preserving manual data', () => {
  const before = { date, weight: 65.3, weightCond: 'mattino_digiuno', note: 'manual note', sleepH: 7.5, acts: [{ id: '1' }], source: 'manual', _k: date, st: { sleep: 'completo', kcal: 'parziale', steps: 'zero_confermato' }, kcal: 900, carbs: 50, protein: 100, fat: 10, steps: 100 };
  const after = sync.merge(before, payload(), M);
  for (const k of ['weight', 'weightCond', 'note', 'sleepH', 'acts', 'source', '_k']) assert.deepEqual(after[k], before[k]);
  assert.equal(after.kcal, 1430); assert.equal(after.carbs, 112.75); assert.equal(after.protein, 123.6); assert.equal(after.fat, 45.25); assert.equal(after.steps, 2590);
  assert.equal(after.st.kcal, 'completo'); assert.equal(after.st.sleep, 'completo'); assert.equal(after.st.steps, undefined); assert.equal(after.riposo, true); assert.equal(after.stepsSem, 'totali_giornata');
  assert.deepEqual(sync.patch(after, sync.merge(after, payload(), M)), {});
  assert.ok(!('weight' in sync.patch(before, after)) && !('note' in sync.patch(before, after)));
  assert.equal(before.kcal, 900);
});
test('Yazio with existing meals preserves original entries and uses one replaceable correction', () => {
  const before = { date, note: 'keep', meals: [{ id: 'a', name: 'manual meal', kcal: 700, p: 40, c: 75, f: 25 }, { id: 'b', name: 'another meal', kcal: 300, p: 30, c: 25, f: 8 }] };
  const one = sync.merge(before, payload(), M), two = sync.merge(one, { ...payload(), kcal: 1700, protein: 130 }, M);
  assert.deepEqual(plain(two.meals.filter(m => !m.adjTotal)), before.meals);
  assert.equal(two.meals.filter(m => m.adjTotal).length, 1); assert.equal(two.kcal, 1700); assert.equal(two.protein, 130); assert.equal(two.note, 'keep');
});
test('high nutrition totals are imported, replace existing totals and preserve manual data', () => {
  const before = { date, weight: 65.3, note: 'keep', kcal: 1000, meals: [{ id: 'm', name: 'manual meal', kcal: 500, p: 40, c: 50, f: 15 }] };
  for (const high of [{ kcal: 9000, protein: 300, carbs: 600, fat: 200 }, { kcal: 22000, protein: 1000, carbs: 2000, fat: 1000 }]) {
    const s = { ...payload(), ...high };
    assert.equal(sync.valid(s, date), true);
    const next = sync.merge(before, s, M);
    for (const key of ['kcal', 'protein', 'carbs', 'fat']) assert.equal(next[key], high[key]);
    assert.equal(next.weight, before.weight); assert.equal(next.note, 'keep');
    assert.deepEqual(plain(next.meals.filter(m => !m.adjTotal)), before.meals);
    assert.deepEqual(sync.patch(next, sync.merge(next, s, M)), {});
  }
});
test('incomplete, malformed, zero-energy or multi-value steps cannot silently overwrite', () => {
  for (const s of [{ ...payload(), steps: [1,2] }, { ...payload(), steps: 1.5 }, { ...payload(), kcal: 0 }, { ...payload(), kcal: -1 }, { ...payload(), kcal: Infinity }, { ...payload(), protein: NaN }, { ...payload(), carbs: -1 }, { ...payload(), fat: '1000' }, { ...payload(), protein: null }, { ...payload(), date: '2026-02-31' }, { ...payload(), capturedAt: null }]) assert.equal(sync.valid(s, s.date), false);
});
const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
test('Firestore integration identity is write-only, owner-bound, current-date, no destructive or extra-field writes', { skip: !endpoint }, async (t) => {
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/);
  const load = process.env.GJ_FIREBASE_TEST_DEPS ? createRequire(resolve(process.env.GJ_FIREBASE_TEST_DEPS, 'package.json')) : require;
  const firebase = load('firebase/compat/app'); load('firebase/compat/firestore');
  const { initializeTestEnvironment, assertFails, assertSucceeds } = load('@firebase/rules-unit-testing');
  const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');
  const syncId = 'L6LYlNCKClPsuPj4zEq8oVGdlRs2', user = 'owner-test', peer = 'peer-test';
  const env = await initializeTestEnvironment({ projectId: 'demo-gymjourney-yazio', firestore: { host: '127.0.0.1', port: Number(endpoint.split(':')[1]), rules } });
  t.after(() => env.cleanup()); await env.clearFirestore();
  const tech = env.authenticatedContext(syncId).firestore(), mine = env.authenticatedContext(user).firestore(), other = env.authenticatedContext(peer).firestore();
  const grant = `yazioSyncGrants/${syncId}`, boxPath = `users/${user}/yazioInbox/${date}`, dayPath = `users/${user}/days/${date}`;
  const T = firebase.firestore.Timestamp, stamp = firebase.firestore.FieldValue.serverTimestamp, del = firebase.firestore.FieldValue.delete;
  const initial = { f: { weight: '65.3', note: '"manual note"', kcal: '1000', st: '{"sleep":"completo"}' }, _u: T.now() };
  await env.withSecurityRulesDisabled(async (c) => { const admin=c.firestore(); await admin.doc(grant).set({ ownerUid: user, enabled: true }); await admin.doc(dayPath).set(initial); });
  const p = payload(T.now());
  await assertSucceeds(tech.doc(boxPath).set(p));
  await assertFails(tech.doc(boxPath).get()); await assertFails(tech.collection(`users/${user}/yazioInbox`).get());
  await assertFails(tech.doc(dayPath).set({ f: { weight: '99' } }, { merge: true }));
  await assertFails(tech.doc(dayPath).get()); await assertFails(tech.doc(`users/${peer}/yazioInbox/${date}`).set(p));
  await assertFails(tech.doc(`users/${syncId}/settings/main`).set({ f: {} })); await assertFails(tech.doc(grant).get());
  await assertFails(tech.doc(boxPath).delete()); await assertFails(other.doc(boxPath).get());
  await assertFails(tech.doc(boxPath).set({ ...p, weight: 99, capturedAt: T.now() }));
  await assertFails(tech.doc(boxPath).set({ ...p, steps: 1.5, capturedAt: T.now() }));
  await assertFails(tech.doc(boxPath).set({ ...p, capturedAt: T.fromMillis(Date.now() - 3600000) }));
  await assertFails(tech.doc(`users/${user}/yazioInbox/2025-01-01`).set({ ...p, date: '2025-01-01' }));
  await assertFails(tech.doc(boxPath).set({ ...p, capturedAt: T.fromMillis(p.capturedAt.toMillis() - 1) }));
  const decode = r => Object.fromEntries(Object.entries(r.f || {}).filter(([,v])=>v !== '-').map(([k,v])=>[k,JSON.parse(v)]));
  const result = await sync.consume(mine, user, mine.doc(boxPath), M, decode, stamp, del);
  assert.equal(result.changed, true);
  const saved = decode((await mine.doc(dayPath).get()).data()); assert.equal(saved.kcal,1430); assert.equal(saved.weight,65.3); assert.equal(saved.note,'manual note'); assert.equal(saved.st.sleep,'completo'); assert.equal(saved.steps,2590); assert.equal(saved.st.kcal,'completo');
  assert.equal((await mine.doc(boxPath).get()).data().pending,false);
  await assertSucceeds(mine.doc(dayPath).set({f:{weight:'65.5',note:'"my manual edit"'}},{merge:true}));
  assert.equal((await sync.consume(mine,user,mine.doc(boxPath),M,decode,stamp,del)).skipped,true);
  assert.equal(decode((await mine.doc(dayPath).get()).data()).weight,65.5);
  const high = {...p, kcal:9000, protein:300, carbs:600, fat:200, capturedAt:T.fromMillis(Math.max(Date.now(), p.capturedAt.toMillis()+1))};
  await assertSucceeds(tech.doc(boxPath).set(high));
  for (const bogus of [{kcal:-1}, {protein:NaN}, {fat:Infinity}, {carbs:'1000'}]) {
    await assertFails(tech.doc(boxPath).set({...high, ...bogus, capturedAt:T.fromMillis(high.capturedAt.toMillis()+1)}));
  }
  assert.equal((await sync.consume(mine,user,mine.doc(boxPath),M,decode,stamp,del)).changed,true);
  let large = decode((await mine.doc(dayPath).get()).data());
  for (const key of ['kcal','protein','carbs','fat']) assert.equal(large[key],high[key]);
  assert.equal(large.weight,65.5);
  const larger = {...high, kcal:22000, protein:1000, carbs:2000, fat:1000, capturedAt:T.fromMillis(Math.max(Date.now(),high.capturedAt.toMillis()+1))};
  await assertSucceeds(tech.doc(boxPath).set(larger));
  assert.equal((await sync.consume(mine,user,mine.doc(boxPath),M,decode,stamp,del)).changed,true);
  large = decode((await mine.doc(dayPath).get()).data());
  for (const key of ['kcal','protein','carbs','fat']) assert.equal(large[key],larger[key]);
  assert.equal(large.weight,65.5);
  await env.withSecurityRulesDisabled(async c => {await c.firestore().doc(grant).set({enabled:false,ownerUid:user});});
  await assertFails(tech.doc(boxPath).set({...p,capturedAt:T.now()}));
});
