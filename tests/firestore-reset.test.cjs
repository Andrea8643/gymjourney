// Run against the local Firestore emulator with firebase@10.12.2 and @firebase/rules-unit-testing@3 installed.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { createRequire } = require('node:module');
const { webcrypto } = require('node:crypto');
const { test } = require('node:test');
const vm = require('node:vm');

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = 'demo-gymjourney-reset';
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

function modules() {
  const load = process.env.GJ_FIREBASE_TEST_DEPS
    ? createRequire(resolve(process.env.GJ_FIREBASE_TEST_DEPS, 'package.json')) : require;
  const firebase = load('firebase/compat/app');
  load('firebase/compat/firestore');
  return { firebase, ...load('@firebase/rules-unit-testing') };
}

function appScript(first, last, globals) {
  const start = html.indexOf(first);
  const end = html.indexOf(last, start);
  assert.ok(start >= 0 && end > start, `Script boundaries: ${first}`);
  const context = vm.createContext(globals);
  vm.runInContext(html.slice(start, end), context);
  return context;
}

test('Firestore restore clears only the owner’s achievements, survives retries and cannot revive old diary data', { skip: !endpoint }, async (t) => {
  assert.match(endpoint, /^127\.0\.0\.1:\d+$/);
  const { firebase, initializeTestEnvironment, assertFails } = modules();
  const port = Number(endpoint.split(':')[1]);
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port, rules } });
  t.after(() => env.cleanup());
  await env.clearFirestore();
  const owner = 'owner-test', peer = 'peer-test', day = '2026-01-05';
  const mine = env.authenticatedContext(owner).firestore();
  const other = env.authenticatedContext(peer).firestore();
  const stamp = firebase.firestore.FieldValue.serverTimestamp;
  const version = 'diario-spark-1';
  const personal = (uid) => `sparkGamePersonal/${uid}`;
  const marker = (uid) => `users/${uid}/internal/achievementReset`;
  const diary = `users/${owner}/days/${day}`;
  const member = (uid) => `sparkGameMembers/${uid}`;
  const complete = { kcal: 2000, st: { kcal: 'completo' } };
  const oldPersonal = () => ({ years: ['2026'], badges: ['first', 'team'], teams: { 'round-test': true }, version, updatedAt: stamp() });
  const oldMember = () => ({ enabled: true, timezone: 'Europe/Rome', frame: 'violet', title: 'In movimento', updatedAt: stamp() });
  const oldYear = () => ({ days: { [day]: { date: day, ok: true, xp: 20, version } }, version });
  const sparkStart = html.indexOf('function serverDiary(data){');
  const sparkEnd = html.indexOf('function create(ctx,notify){', sparkStart);
  assert.ok(sparkStart >= 0 && sparkEnd > sparkStart);
  const spark = vm.runInThisContext(`(function () { ${html.slice(sparkStart, sparkEnd)}
    return { serverDiary, resetPersonal, personalDiarySinceReset }; })()`);
  const stampBefore = firebase.firestore.Timestamp.fromMillis(1000);
  await env.withSecurityRulesDisabled(async (ctx) => {
    const admin = ctx.firestore();
    for (const uid of [owner, peer]) {
      await admin.doc(personal(uid)).set(oldPersonal());
      await admin.doc(member(uid)).set(oldMember());
      await admin.doc(`${personal(uid)}/calendar/2026`).set(oldYear());
    }
    await admin.doc(`${personal(owner)}/inbox/round-test`).set({ gameId: 'round-test', status: 'settled' });
    await admin.doc('sparkGameRounds/round-test').set({ from: owner, to: peer, status: 'settled' });
    await admin.doc(diary).set({ f: { kcal: '2000', st: '{"kcal":"completo"}' }, _u: stampBefore });
    await admin.doc(`users/${owner}/settings/main`).set({ f: {}, _u: stampBefore });
  });

  await assertFails(other.doc(marker(owner)).set({ id: 'other', at: stamp() }));
  await assertFails(spark.resetPersonal(other, firebase, owner, 'forbidden'));
  await assertFails(env.unauthenticatedContext().firestore().doc(personal(owner)).get());

  const cols = ['settings', 'days', 'workouts', 'recipes', 'previsioni'];
  const elements = new Map([['#bk-prev', { querySelectorAll: () => [] }], ['#bk-msg', {}], ['#bk-file', {}]]);
  const archive = (p) => mine.doc(`users/${owner}/${p}`);
  async function remote() {
    const docs = {};
    for (const col of cols) {
      const records = await mine.collection(`users/${owner}/${col}`).get({ source: 'server' });
      records.forEach((row) => { const value = spark.serverDiary(row.data()); if (value) docs[`${col}/${row.id}`] = value; });
    }
    return { docs, bad: [], max: 0 };
  }
  let pending = null, loseResetResponse = true;
  const backup = {
    remote, current: () => ({}), pending: async () => pending, setPending: (value) => { pending = value; return true; },
    write: (p, v) => archive(p).set({ f: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, JSON.stringify(x)])), _u: stamp() }),
    remove: (p) => archive(p).set({ _del: true, _u: stamp() }),
    async resetAchievements(id) {
      await spark.resetPersonal(mine, firebase, owner, id);
      if (loseResetResponse) {
        loseResetResponse = false;
        throw Error('Simulated connection loss after the server committed');
      }
    },
    adopt() {}, email: () => ''
  };
  const restore = appScript('/* ---------- backup completo (JSON)', '/* ---------- stato dei salvataggi', {
    window: { crypto: webcrypto }, crypto: webcrypto, TextEncoder, confirm: () => true, GJ_backup: backup,
    $: (selector) => elements.get(selector), fmtDay: (value) => value, todayStr: () => day, dl: { save: async () => {} }, renderAll() {}
  });
  const fresh = await restore.window.GJ_bk.build({ 'settings/main': {}, 'settings/migrazioni': { hold: true } }, false);
  restore.bkPending = { bk: fresh };
  await restore.bkApply('merge');
  assert.deepEqual((await mine.doc(personal(owner)).get()).data().badges, ['first', 'team']);
  assert.equal((await mine.doc(marker(owner)).get()).exists, false);

  restore.bkPending = { bk: fresh };
  await restore.bkApply('replace');
  assert.match(elements.get('#bk-msg').textContent, /Ripristino incompleto/);
  const committed = (await mine.doc(marker(owner)).get()).data();
  assert.equal(committed.id, pending.resetId);
  await restore.bkResume();
  assert.match(elements.get('#bk-msg').textContent, /traguardi personali azzerati/);
  assert.equal(pending, null);
  assert.equal((await mine.doc(diary).get()).data()._del, true);
  const p = (await mine.doc(personal(owner)).get()).data();
  assert.deepEqual({ years: p.years, badges: p.badges, teams: p.teams }, { years: [], badges: [], teams: {} });
  assert.deepEqual((await mine.doc(`${personal(owner)}/calendar/2026`).get()).data().days, {});
  const m = (await mine.doc(member(owner)).get()).data();
  assert.deepEqual({ enabled: m.enabled, timezone: m.timezone, frame: m.frame, title: m.title }, { enabled: true, timezone: 'Europe/Rome', frame: 'base', title: '' });
  assert.equal((await mine.doc(`${personal(owner)}/inbox/round-test`).get()).exists, true);
  assert.deepEqual((await other.doc(personal(peer)).get()).data().badges, ['first', 'team']);
  await env.withSecurityRulesDisabled(async (ctx) => assert.equal((await ctx.firestore().doc('sparkGameRounds/round-test').get()).data().status, 'settled'));

  const reset = (await mine.doc(marker(owner)).get()).data();
  assert.ok(reset.at.isEqual(committed.at));
  assert.equal(Object.keys(await spark.personalDiarySinceReset(mine, owner, reset, { [day]: complete })).length, 0);
  await archive(`days/${day}`).set({ f: { kcal: '2000', st: '{"kcal":"completo"}' }, _u: stamp() });
  const recreated = await spark.personalDiarySinceReset(mine, owner, reset, {});
  assert.deepEqual(JSON.parse(JSON.stringify(recreated[day])), complete);
  await mine.doc(personal(owner)).set(oldPersonal());
  await spark.resetPersonal(mine, firebase, owner, reset.id);
  assert.deepEqual((await mine.doc(personal(owner)).get()).data().badges, ['first', 'team']);
});
