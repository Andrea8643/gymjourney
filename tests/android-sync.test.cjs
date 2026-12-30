const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = (file) => fs.readFileSync(path.join(__dirname, '..', 'android-sync', file), 'utf8');

test('Android 14+ network-constrained periodic sync declares its required permission', () => {
    const manifest = src('AndroidManifest.xml');
    const activity = src('src/it/gymjourney/sync/MainActivity.java');
    assert.match(activity, /setRequiredNetworkType\(JobInfo\.NETWORK_TYPE_ANY\)/);
    assert.match(manifest, /<uses-permission android:name="android\.permission\.ACCESS_NETWORK_STATE"\s*\/>/);
    assert.match(manifest, /<uses-permission android:name="android\.permission\.RECEIVE_BOOT_COMPLETED"\s*\/>/);
});

test('scheduling failure is handled and the UI checks the actual scheduled job', () => {
    const activity = src('src/it/gymjourney/sync/MainActivity.java');
    assert.match(activity, /js\.schedule\(job\)==JobScheduler\.RESULT_SUCCESS/);
    assert.match(activity, /catch\(RuntimeException e\)[\s\S]*?return false;/);
    assert.match(activity, /backgroundScheduled\(\)\?"Sincronizzazione attiva/);
    assert.match(activity, /getPendingJob\(JOB\)!=null/);
    assert.match(src('src/it/gymjourney/sync/Bridge.java'), /putString\("status",msg\)\.commit\(\)/);
});
