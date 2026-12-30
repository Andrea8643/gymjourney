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
test('steps alone create a day without invented nutrition or rest, and preserve manual entries', () => {
  const box = { date, steps: 236, capturedAt: { toMillis: () => Date.now() }, pending: true };
  assert.equal(sync.valid(box, date, true), true);
  assert.equal(sync.valid(box, date, false), false);
  assert.equal(sync.dayForInbox(date + '-steps'), date);
  assert.equal(sync.dayForInbox(date + '-wrong'), null);
  const empty = sync.merge({}, box, M);
  assert.equal(empty.steps, 236);
  assert.equal(empty.stepsSem, 'totali_giornata');
  for (const k of ['kcal','protein','carbs','fat','riposo','weight']) assert.ok(!(k in empty));
  assert.equal(empty.st.kcal, undefined);
  const before = { date, kcal: 1430, carbs: 112.75, protein: 123.6, fat: 45.25, weight: 65.3, riposo: false, note: 'manual', meals: [{id:'a',kcal:500}], st: {kcal:'parziale',sleep:'completo'} };
  const after = sync.merge(before, box, M);
  for (const k of ['kcal','carbs','protein','fat','weight','riposo','note','meals','st']) assert.deepEqual(after[k], before[k]);
  assert.equal(after.steps,236);
  assert.deepEqual(sync.merge(before, box, M, true), before);
  assert.equal(sync.merge(before, {...box,steps:0}, M).st.steps,'zero_confermato');
  assert.equal(sync.valid({...box,steps:1.2},date,true),false);
  assert.equal(sync.valid({...box,kcal:0},date,true),false);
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
  const stepsPath=boxPath+'-steps';
  const baseTime=Math.max(Date.now(),larger.capturedAt.toMillis()+1);
  const steps={date, steps:236, capturedAt:T.fromMillis(baseTime+2),pending:true};
  const nutrition={...larger,kcal:2000,protein:100,carbs:200,fat:70,steps:100,capturedAt:T.fromMillis(baseTime+1)};
  await assertSucceeds(tech.doc(boxPath).set(nutrition));
  await assertSucceeds(tech.doc(stepsPath).set(steps));
  await assertFails(tech.doc(stepsPath).get());
  await assertFails(tech.doc(stepsPath).delete());
  await assertFails(tech.doc(stepsPath).set({...steps, kcal:123,capturedAt:T.fromMillis(baseTime+3)}));
  await assertFails(tech.doc(stepsPath).set({...steps, steps:-1,capturedAt:T.fromMillis(baseTime+3)}));
  await assertFails(tech.doc(stepsPath).set({...steps,capturedAt:T.fromMillis(baseTime)}));
  await assertFails(tech.doc(`users/${peer}/yazioInbox/${date}-steps`).set(steps));
  await assertFails(tech.doc(boxPath).set({...steps,capturedAt:T.fromMillis(baseTime+3)}));
  // Process newer steps first: pending older nutrition still applies without reverting steps.
  await sync.consume(mine,user,mine.doc(stepsPath),M,decode,stamp,del);
  await sync.consume(mine,user,mine.doc(boxPath),M,decode,stamp,del);
  let paired=decode((await mine.doc(dayPath).get()).data());
  assert.equal(paired.steps,236);assert.equal(paired.kcal,2000);assert.equal(paired.weight,65.5);
  // Reverse order and use a newer full snapshot: the older steps-only record cannot overwrite.
  await assertSucceeds(tech.doc(stepsPath).set({...steps,steps:999,capturedAt:T.fromMillis(baseTime+4)}));
  await assertSucceeds(tech.doc(boxPath).set({...nutrition,steps:1000,capturedAt:T.fromMillis(baseTime+5)}));
  await sync.consume(mine,user,mine.doc(boxPath),M,decode,stamp,del);
  await sync.consume(mine,user,mine.doc(stepsPath),M,decode,stamp,del);
  paired=decode((await mine.doc(dayPath).get()).data());
  assert.equal(paired.steps,1000);assert.equal(paired.kcal,2000);assert.equal(paired.weight,65.5);
  // A different signed-in user can supply its private Android inbox without any shared grant.
  const peerBox = other.doc(`users/${peer}/yazioInbox/${date}`), peerDay = other.doc(`users/${peer}/days/${date}`);
  const android = { date, source:'Health Connect', kcal:120, protein:4, carbs:15, pending:true,capturedAt:T.now() };
  await assertSucceeds(peerBox.set(android));
  await assertFails(mine.doc(peerBox.path).get());
  await assertFails(mine.doc(peerBox.path).set(android));
  await assertFails(tech.doc(boxPath).set({...p,source:'Health Connect',capturedAt:T.now()}));
  await assertFails(tech.doc(peerBox.path).set(android));
  await assertSucceeds(peerDay.set({f:{weight:'70',note:'"keep"',steps:'42',riposo:'false'},_u:T.now()}));
  await sync.consume(other,peer,peerBox,M,decode,stamp,del);
  const peerSaved=decode((await peerDay.get()).data());
  assert.equal(peerSaved.kcal,120);assert.equal(peerSaved.steps,42);assert.equal(peerSaved.weight,70);assert.equal(peerSaved.note,'keep');assert.equal(peerSaved.riposo,true);assert.equal(peerSaved.androidRestAuto,true);assert.equal(peerSaved.st.kcal,'parziale');
  // Hevy imported either before a full re-sync or before a steps-only re-sync must win.
  const newerAndroid={...android,kcal:140,capturedAt:T.fromMillis(android.capturedAt.toMillis()+1)};
  await assertSucceeds(peerBox.set(newerAndroid));
  await sync.consume(other,peer,peerBox,M,decode,stamp,del,true);
  let trained=decode((await peerDay.get()).data());
  assert.equal(trained.riposo,false);assert.equal(trained.androidRestAuto,true); assert.equal(trained.kcal,140);
  const peerSteps=other.doc(peerBox.path+'-steps');
  await assertSucceeds(peerSteps.set({date,source:'Health Connect',steps:2500,pending:true,capturedAt:T.fromMillis(android.capturedAt.toMillis()+2)}));
  await sync.consume(other,peer,peerSteps,M,decode,stamp,del,true);
  trained=decode((await peerDay.get()).data());
  assert.equal(trained.riposo,false);assert.equal(trained.steps,2500);assert.equal(trained.kcal,140);

  await env.withSecurityRulesDisabled(async c => {await c.firestore().doc(grant).set({enabled:false,ownerUid:user});});
  await assertFails(tech.doc(boxPath).set({...p,capturedAt:T.now()}));
});

test('Android imports Cronometer nutrition independently, defaults to rest and preserves missing steps', () => {
  const snapshot = {date, source:'Health Connect', kcal:120, protein:4, carbs:15, pending:true, capturedAt:{toMillis:()=>Date.now()}};
  const before = {date, steps:800, fat:7, weight:70, note:'preserve', riposo:false};
  assert.equal(sync.valid(snapshot,date,false),true);
  const a = sync.merge(before,snapshot,M);
  assert.equal(a.steps,800); assert.equal(a.fat,7); assert.equal(a.weight,70); assert.equal(a.riposo,true); assert.equal(a.androidRestAuto,true); assert.equal(a.st.kcal,'parziale');
  assert.equal(a.kcal,120); assert.equal(a.protein,4); assert.equal(a.carbs,15);
  assert.deepEqual(sync.patch(a,sync.merge(a,snapshot,M)),{});
  assert.equal(sync.valid({...snapshot, fat:'bad'},date,false),false);
  assert.equal(sync.valid({...snapshot, steps:-1},date,false),false);
});
test('Android steps-only snapshot labels the true source, preserves nutrition and defaults to rest', () => {
  const snapshot = {date, source:'Health Connect', steps:2040,pending:true,capturedAt:{toMillis:()=>Date.now()}};
  assert.equal(sync.valid(snapshot,date,true),true);
  const before={date,kcal:1500,protein:100,st:{kcal:'completo'},riposo:false};
  const a=sync.merge(before,snapshot,M);
  assert.equal(a.steps,2040); assert.equal(a.stepsSrc,'Health Connect'); assert.equal(a.riposo,true); assert.equal(a.androidRestAuto,true); assert.equal(a.st.kcal,'completo'); assert.equal(a.kcal,1500);
  assert.equal(sync.valid({...snapshot, steps:undefined},date,true),false);
});

test('Android snapshot never re-checks rest when a real workout exists', () => {
  const box = {date, source:'Health Connect', steps:2040,pending:true,capturedAt:{toMillis:()=>Date.now()}};
  const before = {date, riposo:true, androidRestAuto:true, weight:72, note:'keep', st:{kcal:'parziale'}};
  const result = sync.merge(before,box,M,false,true);
  assert.equal(result.riposo,false); assert.equal(result.weight,72); assert.equal(result.note,'keep');
  assert.equal(result.st.kcal,'parziale');
  assert.deepEqual(sync.patch(result,sync.merge(result,box,M,false,true)),{});
  assert.equal(sync.merge(result,box,M,false,false).riposo,true);
});
test('Android default applies today and to synced days, respects workout import and ignores iPhone accounts', () => {
  const today='2026-12-30', yesterday='2026-12-29', older='2026-12-27';
  const iphone = new Map([['days/'+yesterday,{date:yesterday, stepsSrc:'Salute Apple', riposo:true}], ['workouts/hevy',{date:yesterday}]]);
  assert.deepEqual(sync.androidRestDefaults(iphone,today,true),[]);
  const records = new Map([['days/'+yesterday,{date:yesterday, stepsSrc:'Health Connect', riposo:true, weight:70, _k:yesterday, source:'app'}],['days/'+older,{date:older, riposo:false}],['workouts/hevy',{date:yesterday}]]);
  assert.deepEqual(sync.androidRestDefaults(records,today,false),[]);
  let result = sync.androidRestDefaults(records,today,true);
  assert.deepEqual(result.find(x=>x.path==='days/'+yesterday).fields,{androidRestAuto:true,riposo:false});
  assert.deepEqual(result.find(x=>x.path==='days/'+today).fields,{androidRestAuto:true,riposo:true,date:today,_k:today,source:'app'});
  assert.ok(!result.some(x=>x.path==='days/'+older));
  assert.equal(sync.workoutOn(records,yesterday),true); assert.equal(sync.workoutOn(records,today),false);
  for(const item of result)records.set(item.path,{...records.get(item.path),...item.fields});
  assert.deepEqual(sync.androidRestDefaults(records,today,true),[]);
  records.set('workouts/new_hevy',{date:today});
  result=sync.androidRestDefaults(records,today,true);
  assert.deepEqual(result,[{path:'days/'+today,fields:{riposo:false}}]);
  records.delete('workouts/new_hevy');records.set('days/'+today,{...records.get('days/'+today),riposo:false});
  assert.deepEqual(sync.androidRestDefaults(records,today,true),[{path:'days/'+today,fields:{riposo:true}}]);
});
