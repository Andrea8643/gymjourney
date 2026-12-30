/* Private, write-only Yazio inbox. No UI, credentials, IDs or third-party calls. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GJYazioSync = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var FIELDS = ['kcal', 'protein', 'carbs', 'fat', 'steps'];
  function copy(x) { return JSON.parse(JSON.stringify(x || {})); }
  function dayOK(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    var t = new Date(d + 'T00:00:00Z');
    return Number.isFinite(t.getTime()) && t.toISOString().slice(0, 10) === d;
  }
  function dayForInbox(id) {
    var date = typeof id === 'string' ? id.replace(/-steps$/, '') : '';
    return dayOK(date) ? date : null;
  }
  function stepsOnly(s) {
    return FIELDS.slice(0, 4).every(function (k) { return !Object.prototype.hasOwnProperty.call(s, k); });
  }
  function android(s) { return s && s.source === 'Health Connect'; }
  function hasSteps(s) { return Number.isInteger(s.steps) && s.steps >= 0 && s.steps <= 100000; }
  function valid(s, date, isStepsOnly) {
    if (!(s && s.date === date && dayOK(date) && s.pending === true &&
      s.capturedAt && typeof s.capturedAt.toMillis === 'function' && Number.isFinite(s.capturedAt.toMillis()) &&
      (hasSteps(s) || (android(s) && !Object.prototype.hasOwnProperty.call(s, 'steps'))))) return false;
    var only = stepsOnly(s);
    if (typeof isStepsOnly === 'boolean' && only !== isStepsOnly) return false;
    if (android(s)) {
      if (only) return hasSteps(s);
      return typeof s.kcal === 'number' && Number.isFinite(s.kcal) && s.kcal > 0 &&
        FIELDS.slice(1, 4).every(function (k) { return !Object.prototype.hasOwnProperty.call(s, k) || (typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0); });
    }
    return only || (FIELDS.slice(0, 4).every(function (k) {
      return typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] >= 0;
    }) && s.kcal > 0);
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  // The Android user's explicit default is rest until an actual workout is recorded.
  // This is independent of nutrition completeness and never affects an iPhone-only account.
  function androidDay(d) { return d && (d.androidRestAuto === true || d.stepsSrc === 'Health Connect'); }
  function restFields(d, hasWorkout) {
    var f = {}, rest = !hasWorkout;
    if (d.androidRestAuto !== true) f.androidRestAuto = true;
    if (d.riposo !== rest) f.riposo = rest;
    return f;
  }
  function workoutOn(store, date) {
    for (var entry of store) if (entry[0].indexOf('workouts/') === 0 && entry[1] && entry[1].date === date) return true;
    return false;
  }
  // Existing Health Connect days are recognized, including those received before this feature.
  // Do not fill undocumented historical gaps or alter any iPhone-only account.
  function androidRestDefaults(store, today, enabled) {
    var active = false, days = new Map(), workouts = new Set(), out = [];
    if (!enabled || !dayOK(today)) return out;
    for (var entry of store) {
      var p = entry[0], d = entry[1];
      if (p.indexOf('workouts/') === 0 && d && dayOK(d.date)) workouts.add(d.date);
      if (p.indexOf('days/') === 0 && d && dayOK(p.slice(5))) {
        days.set(p.slice(5), d); if (androidDay(d)) active = true;
      }
    }
    if (!active) return out;
    // Confirm only today's default and actual Android-synced days. A real session wins.
    if (!days.has(today) && !workouts.has(today)) days.set(today, {});
    for (var entry of days) {
      var date = entry[0], d = entry[1];
      if (date > today || (date !== today && !androidDay(d))) continue;
      var f = restFields(d, workouts.has(date));
      if (!Object.keys(f).length) continue;
      if (!d.date) f.date = date;
      if (!d._k) f._k = date;
      if (!d.source) f.source = 'app';
      out.push({ path: 'days/' + date, fields: f });
    }
    return out;
  }
  function merge(before, snapshot, engine, skipSteps, hasWorkout) {
    if (!valid(snapshot, snapshot && snapshot.date)) throw new Error('invalid Yazio snapshot');
    var d = copy(before), target = {}, macros = FIELDS.slice(0, 4), changed = false;
    var only = stepsOnly(snapshot);
    if (only && skipSteps) return d;
    if (!only) {
      macros.forEach(function (k) {
        if (android(snapshot) && !Object.prototype.hasOwnProperty.call(snapshot, k)) { target[k] = d[k]; return; }
        target[k] = snapshot[k]; if (d[k] !== snapshot[k]) changed = true;
      });
      // Use the existing correction-of-total mechanism, retaining original manual meals.
      if (changed && Array.isArray(d.meals) && d.meals.length) {
        d = engine.meals.setManualTotal(d, target);
      } else if (changed) macros.forEach(function (k) { if (target[k] !== undefined) d[k] = target[k]; });
      d.st = Object.assign({}, d.st || {});
      if (android(snapshot)) { if (!d.st.kcal || d.st.kcal === 'mancante' || d.st.kcal === 'zero_confermato') d.st.kcal = 'parziale'; }
      else { d.st.kcal = 'completo'; d.riposo = true; }
    }
    if (android(snapshot)) Object.assign(d, restFields(d, !!hasWorkout));
    d.date = d.date || snapshot.date; d._k = d._k || snapshot.date; d.source = d.source || 'app';
    if (!skipSteps && hasSteps(snapshot)) {
      // Apple Health counts the full day, including any gym steps; do not double-count exercise.
      d.st = Object.assign({}, d.st || {});
      d.steps = snapshot.steps; d.stepsV = engine.steps.CONTRACT; d.stepsSem = 'totali_giornata';
      d.stepsSrc = android(snapshot) ? 'Health Connect' : 'Salute Apple';
      if (snapshot.steps === 0) d.st.steps = 'zero_confermato'; else delete d.st.steps;
    }
    return d;
  }
  function patch(before, after) {
    var fields = {};
    Object.keys(after).forEach(function (k) { if (!same(before[k], after[k])) fields[k] = JSON.stringify(after[k]); });
    Object.keys(before).forEach(function (k) { if (!(k in after)) fields[k] = '-'; });
    return fields;
  }
  // Executed exclusively under the owner's existing Firebase session. The technical account
  // never reads the diary or has permission to write a day document. One Firestore transaction
  // consumes a snapshot and writes only the changed fields, retry-safe across multiple devices.
  async function consume(fs, owner, inboxRef, engine, decode, stamp, deleteField, hasWorkout) {
    var date = dayForInbox(inboxRef.id), only = inboxRef.id.endsWith('-steps');
    if (!date) return { skipped: true };
    var dayRef = fs.doc('users/' + owner + '/days/' + date);
    return fs.runTransaction(async function (tx) {
      var box = await tx.get(inboxRef);
      if (!box.exists || !box.data().pending) return { skipped: true };
      var s = box.data();
      if (!valid(s, date, only)) {
        tx.update(inboxRef, { pending: false, outcome: 'invalid', appliedAt: stamp() });
        return { invalid: true };
      }
      var old = await tx.get(dayRef), raw = old.exists ? old.data() : null;
      // Do not resurrect a day explicitly deleted after this snapshot was captured.
      if (raw && raw._del && raw._u && raw._u.toMillis() > s.capturedAt.toMillis()) {
        tx.update(inboxRef, { pending: false, outcome: 'deleted_after_capture', appliedAt: stamp() });
        return { skipped: true };
      }
      // The independent inbox cannot replace a pending nutrition snapshot. If both are
      // present, use the newer steps total regardless of the order they are consumed.
      var otherRef = fs.doc('users/' + owner + '/yazioInbox/' + date + (only ? '' : '-steps'));
      var other = await tx.get(otherRef), os = other.exists ? other.data() : null;
      var newer = os && hasSteps(os) && os.outcome !== 'invalid' && os.outcome !== 'deleted_after_capture' &&
        valid(Object.assign({}, os, { pending: true }), date, !only) &&
        os.capturedAt.toMillis() > s.capturedAt.toMillis();
      var before = raw && !raw._del ? (decode(raw) || {}) : {}, next = merge(before, s, engine, newer, hasWorkout), changes = patch(before, next);
      var changed = Object.keys(changes).length > 0;
      if (changed) tx.set(dayRef, { f: changes, _u: stamp(), _del: deleteField() }, { merge: true });
      tx.update(inboxRef, { pending: false, outcome: changed ? 'applied' : 'unchanged', appliedAt: stamp() });
      return { date: date, changed: changed };
    });
  }
  return { valid: valid, merge: merge, patch: patch, consume: consume, dayForInbox: dayForInbox, workoutOn: workoutOn, androidRestDefaults: androidRestDefaults };
});
