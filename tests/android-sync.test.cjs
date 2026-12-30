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

test('one Android APK launches the original diary and keeps the existing sync identity', () => {
    const manifest = src('AndroidManifest.xml');
    const activity = src('src/it/gymjourney/sync/JourneyActivity.java');
    assert.match(manifest, /package="it\.gymjourney\.sync"/);
    assert.match(manifest, /android:label="GymJourney"/);
    assert.match(manifest, /android:name="\.JourneyActivity" android:exported="true"[\s\S]*?android\.intent\.category\.LAUNCHER/);
    assert.match(manifest, /android:name="\.MainActivity" android:exported="false"/);
    assert.match(activity, /new WebView\(this\)/);
    assert.match(activity, /web\.loadUrl\(HOME\)/);
    assert.match(activity, /new Intent\(this,MainActivity\.class\)/);
    assert.match(src('src/it/gymjourney/sync/MainActivity.java'), /new Intent\(this,JourneyActivity\.class\)/);
});

test('native diary constrains navigation and pairs only after explicit consent and Firebase validation', () => {
    const web = src('src/it/gymjourney/sync/JourneyActivity.java');
    const origin = src('src/it/gymjourney/sync/WebOrigin.java');
    const bridge = src('src/it/gymjourney/sync/Bridge.java');
    assert.match(origin, /"https"\.equals\(u\.getScheme\(\)\)/);
    assert.match(origin, /"andrea8643\.github\.io"\.equalsIgnoreCase\(u\.getHost\(\)\)/);
    assert.match(origin, /path\.startsWith\("\/gymjourney\/"\)/);
    assert.match(web, /\.setAllowFileAccess\(false\)/);
    assert.match(web, /MIXED_CONTENT_NEVER_ALLOW/);
    assert.doesNotMatch(web, /\.addJavascriptInterface\(/i);
    assert.match(web, /setPositiveButton\("Collega account",\(d,w\)->pair\(uid,email\)\)/);
    assert.match(bridge, /attachWebSession[\s\S]*?uid\.equals\(res\.getString\("user_id"\)\)[\s\S]*?save\(c,obj\(/);
    assert.match(web, /ACTION_CREATE_DOCUMENT/);
    assert.match(web, /onShowFileChooser/);
});

test('toolbar exposes direct sync, diary reload and settings as separate actions', () => {
    const web = src('src/it/gymjourney/sync/JourneyActivity.java');
    assert.match(web, /title\.setText\("GymJourney"\)[\s\S]*?action\("Sincronizza ora",this::syncNow\)[\s\S]*?action\("↻"[\s\S]*?action\("Impostazioni",this::openSync\)/);
    assert.match(web, /private void syncNow\(\)[\s\S]*?if\(syncing\|\|pairing\)return/);
    assert.match(web, /private void sendDirectSync\(\)[\s\S]*?Bridge\.sync\(this,false\)[\s\S]*?finishDirectSync\(result,updated\)/);
    assert.match(web, /private void finishDirectSync[\s\S]*?if\(refresh&&diaryPage\(\)\)[\s\S]*?web\.reload\(\)/);
    assert.match(web, /private void syncNow\(\)[\s\S]*?account\.optString\("uid"\)\.equals\(Bridge\.uid\(this\)\)/);
});
