
(function(root){
'use strict';
var KEYS=['calories','macros','steps','workouts','weight','goals'];
function add(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}
function value(v,max){return v!==null&&v!==''&&v!==undefined&&isFinite(+v)&&+v>=0&&+v<=max?+v:null;}
function status(day,key,isToday,M){var s=M.fieldState(day,key,isToday);return ['completo','parziale','da_confermare','mancante','zero_confermato'].indexOf(s)>=0?s:'mancante';}
function makeDay(D,E,prefs,date,today,M){
 var x=(D.days||{})[date]||{},s=status(x,'kcal',date===today,M),it=M.intakeOf(x,date===today),o={date:date};
 if(prefs.calories){var target=E&&E.dayOf?E.dayOf(date):null;o.calories={value:value(it.kcal,50000),target:target?value(target.target,50000):null,state:s};}
 if(prefs.macros){var zf=s==='zero_confermato',zv=function(v){return zf&&v==null?0:v;};o.macros={protein:zv(value(x.protein,10000)),carbs:zv(value(x.carbs,10000)),fat:zv(value(x.fat,10000)),state:s};}
 if(prefs.steps)o.steps={value:value(x.steps,200000),state:status(x,'steps',date===today,M)};
 if(prefs.weight)o.weight=value(x.weight,1000);
 if(prefs.workouts){var byDate={};byDate[date]=(D.workouts||[]).filter(function(w){return w.date===date;}).sort(function(a,b){return String(a.start||'').localeCompare(String(b.start||''));});
   var sessions=M.dayWorkouts({byDate:byDate},date).list,count=sessions.length;
   var covered=!!(D.hevy&&D.hevy.ranges&&D.hevy.ranges.some(function(r){return r.complete&&r.from<=date&&r.to>=date;}));
   o.workouts=count?Math.min(count,100):x.riposo===true||covered?0:null;
   if(o.workouts!=null)o.workoutNames=sessions.slice(0,10).map(function(w){return String(w.title||'Allenamento senza titolo').replace(/\s+/g,' ').trim().slice(0,120)||'Allenamento senza titolo';});
 }
 return o;
}
function complete(s){return s==='completo'||s==='zero_confermato';}
function aggregate(rows,key){
 var xs=rows.map(function(d){return d&&d[key];}).filter(function(x){return x&&x.value!=null&&complete(x.state);});
 return {n:xs.length,value:xs.length?xs.reduce(function(s,x){return s+x.value;},0)/xs.length:null};
}
var api={KEYS:KEYS,add:add,value:value,makeDay:makeDay,complete:complete,aggregate:aggregate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GJFriendData=api;
})(typeof window!=='undefined'?window:this);

(function(root){
'use strict';
var V={version:'1.0.0'}, DAY=86400000;
function add(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);}
function monday(d){return add(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));}
function mean(a){return a.length?a.reduce(function(s,x){return s+x;},0)/a.length:null;}
function finite(x){return typeof x==='number'&&isFinite(x);}
function reference(D,M,d,E,knownBy){
  var ctx=E&&E.ctx||M.prepare(D,d,{knownBy:!!knownBy}),v=M.versionAt(ctx.versions,d);if(!v)return null;
  var cfg=M.tdeeCfg(ctx,v);if(!cfg.ok)return null;
  var hm=cfg.useProfile?M.habitMean(ctx,d,{useProfile:true}):null;
  var kh=cfg.adaptive?M.kHistory(ctx,d,cfg):null,k=kh?kh.k:cfg.k0;
  var R=cfg.mode==='manuale_fisso'?cfg.manual:hm?k*hm.A/(1-M.K.TEF):cfg.manual?k*cfg.manual:null;
  if(E&&E.base&&E.base.ok){R=E.base.R;k=E.base.k;}
  if(!(R>0))return null;
  var sd=cfg.adaptive&&kh&&kh.method==='filtro'?kh.kSDlast:cfg.adaptive&&kh&&kh.lastCal?kh.lastCal.kSD:cfg.sd0;
  if(E&&E.base)sd=E.base.kSD;
  var calibrated=!!(kh&&kh.lastCal),scale=k/(1-M.K.TEF),rest=hm?M.rmrAt(ctx.profile,hm.W):null;
  var lo=null,hi=null,rangeKind=null;
  var belowRest=rest!=null&&R<rest,minR=belowRest?0:rest||0;
  if(cfg.adaptive){
    if(calibrated&&finite(sd)&&k>0){
      /* Dopo la calibrazione il fattore include già l'incertezza delle attività. */
      var margin=2*Math.abs(sd/k)*R;
      lo=Math.max(minR,R-margin);hi=R+margin;rangeKind='diario';
    }else if(hm){
      /* Prima del diario usiamo gli scenari della settimana tipo. Il prior rimane nel filtro. */
      lo=Math.max(minR,Math.min(R,hm.lo*scale));hi=Math.max(R,hm.hi*scale);rangeKind='routine';
    }
  }
  var job=M.jobAt(ctx.jobs,d);
  var work=null;
  if(hm&&cfg.adaptive){
    var daily=mean(hm.days.map(function(x){return x.parts.job;}))*scale;
    if(daily>0)work={daily:daily,lo:mean(hm.days.map(function(x){return x.job.lo;}))*scale,hi:mean(hm.days.map(function(x){return x.job.hi;}))*scale};
  }
  var steps=hm?mean(hm.days.map(function(x){return x.steps;})):null;
  var training=cfg.useProfile?M.observedTraining(ctx,ctx.weightAt(d),d):null;
  var habits=ctx.habitsAt(d),unknown=[];
  if(hm&&hm.days.some(function(x){return x.stepsUnknown;}))unknown.push('Passi abituali non disponibili: il motore usa un riferimento generico, non passi registrati.');
  if(hm&&hm.days.some(function(x){return x.gym&&x.gym.unknown;}))unknown.push('Frequenza o durata degli allenamenti non disponibili: la palestra non è confermata come riposo.');
  return{date:d,R:R,weekly:R*7,k:k,sd:sd,lo:lo,hi:hi,rangeKind:rangeKind,belowRest:belowRest,
    prior:cfg.mode==='manuale_fisso'?null:hm?cfg.k0*hm.A/(1-M.K.TEF):cfg.manual,hmA:hm&&hm.A,perKg:hm?k*hm.perKg:0,priorPerKg:hm?cfg.k0*hm.perKg:0,
    calibrated:calibrated,verified:kh&&kh.lastCal?kh.lastCal.d:null,manual:cfg.mode==='manuale_fisso',
    routine:{job:job,work:work,steps:steps,trainPerWeek:training?training.perWeek:habits.trainPerWeek,trainObserved:!!training,trainMin:training?null:habits.trainMin,trainRestMin:habits.trainType==='cardio'?null:habits.trainRestMin,trainCoverage:training?training.orig:null},unknown:unknown};
}
function validation(D,M,asOf){
  var rows=[];
  for(var q=0;q<3;q++){
    var end=add(asOf,-q*14),from=add(end,-14),r=reference(D,M,from,null,true);
    if(!r||r.manual||!r.calibrated)continue;
    /* stesso peso di riferimento dell'app (Tendenza del peso) alla partenza, con i dati noti allora, e all'arrivo */
    var ca=M.prepare(D,from,{knownBy:true}),cb=M.prepare(D,end),a=M.refWeight(ca,from),b=M.refWeight(cb,end);
    if(a.none||b.none||a.datato||b.datato||a.n<4||b.n<4)continue;
    var I=[],ok=true;for(var j=0;j<14;j++){var it=M.intakeOf((D.days||{})[add(from,j)]||{},false);if(!it.usable||!finite(it.kcal)){ok=false;break;}I.push(it.kcal);}if(!ok)continue;
    var predict=function(R,perKg){return M.simulate({w0:a.v,B0:(1-M.K.TEF)*R,perKg:perKg,I:function(i){return I[i];},days:14}).slice(-1)[0];};
    var p=predict(r.R,r.perKg),z=r.prior>0?predict(r.prior,r.priorPerKg):null;
    rows.push({from:from,to:end,predicted:p,actual:b.v,error:p-b.v,baseline:z,baselineError:z==null?null:z-b.v});
  }
  return{n:rows.length,horizon:14,rows:rows,mae:mean(rows.map(function(x){return Math.abs(x.error);})),baselineMae:mean(rows.filter(function(x){return x.baselineError!=null;}).map(function(x){return Math.abs(x.baselineError);})),
    note:'Controllo retrospettivo: calibrazione e peso iniziale usano solo dati fino alla partenza; le calorie successive servono alla simulazione. Confronto con la tendenza finale, non con una singola pesata. Non misura il dispendio reale; eventuali correzioni tardive del diario non sono ricostruibili come dati originariamente noti.'};
}
function build(D,E,M){
  var o={available:false,history:[],validation:{n:0,rows:[]}};if(!E||!E.asOf||!E.base||!E.base.ok||!E.dayOf)return o;
  var asOf=E.asOf,r=reference(D,M,asOf,E);if(!r)return o;
  o.available=true;o.reference=r;o.from=monday(asOf);o.to=add(o.from,6);o.today=E.dayOf(asOf);o.confidence=E.confidence;o.week=E.week;
  var earliest=(D.plan&&D.plan.versions||[]).map(function(v){return v.from;}).sort()[0]||asOf;
  for(var w=1;w<=6;w++){
    var f=add(o.from,-7*w),t=add(f,6);if(t<earliest)continue;var rr=reference(D,M,t,{ctx:E.ctx}),xs=[];
    for(var i=0;i<7;i++){var x=E.dayOf(add(f,i));if(x&&finite(x.C))xs.push(x);}
    if(!rr||!xs.length)continue;
    o.history.push({from:f,to:t,reference:rr,consumption:xs.length===7?xs.reduce(function(s,x){return s+x.C;},0):null,coverage:xs.length,complete:xs.filter(function(x){return x.usable;}).length});
  }
  var prev=o.history[0];if(prev){o.change={total:r.R-prev.reference.R,routine:null,calibration:null};if(finite(r.hmA)&&finite(prev.reference.hmA)&&!r.manual&&!prev.reference.manual){o.change.routine=prev.reference.k*(r.hmA-prev.reference.hmA)/(1-M.K.TEF);o.change.calibration=(r.k-prev.reference.k)*r.hmA/(1-M.K.TEF);}}
  o.validation=validation(D,M,asOf);return o;
}
V.build=build;V.reference=reference;V.validation=validation;V.add=add;
if(typeof module==='object'&&module.exports)module.exports=V;else root.GJEnergySummary=V;
})(typeof window!=='undefined'?window:this);

/* Account e database: Firebase (piano gratuito Spark). Ogni persona entra con email e password
   e legge o scrive solo users/{suo id}/...; le regole di Firestore impediscono di vedere i dati degli altri.
   Per spendere poche letture tengo una copia dei dati in questo browser e chiedo al server solo ciò che è cambiato. */
(function () {
  var CFG = window.GJ_FIREBASE;
  if (window.claude || !window.firebase || !CFG || /INCOLLA/.test(String(CFG.apiKey || ''))) return;
  firebase.initializeApp(CFG);
  var auth = firebase.auth(), fs = firebase.firestore();
  auth.languageCode = 'it';
  /* versione di prova (prova.html): legge i dati veri, ma non scrive niente, né online né nelle copie sul telefono. Le modifiche si
     vedono finché la pagina resta aperta. */
  var PROVA = !!window.GJ_PROVA;
  if (PROVA) (function () {
    var no = function () { var e = new Error('versione di prova: non salva'); e.code = 'prova/sola-lettura'; return Promise.reject(e); }, C = firebase.firestore;
    ['set', 'update', 'delete'].forEach(function (m) { C.DocumentReference.prototype[m] = no; });
    C.WriteBatch.prototype.commit = no; C.Firestore.prototype.runTransaction = no;
  })();
  else try { fs.enablePersistence({ synchronizeTabs: true }).catch(function () {}); } catch (e) {}

  var COLS = ['settings', 'days', 'workouts', 'recipes', 'previsioni'];
  var BOX = 'width:min(100%,360px);display:grid;gap:12px;background:#151b33;border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:22px;color:#EEF0F8;font-family:Onest,system-ui,sans-serif';
  var INP = 'font:inherit;font-size:1rem;padding:12px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:inherit;width:100%;box-sizing:border-box';
  var BTN = 'font:inherit;font-weight:600;padding:12px;border:0;border-radius:999px;background:#8EA8FF;color:#0D1120;cursor:pointer';
  var LNK = 'font:inherit;font-size:.92rem;padding:4px;border:0;background:none;color:#B9C7FF;cursor:pointer;text-decoration:underline';
  var LBL = 'display:grid;gap:6px;font-size:.88rem;color:#A6ADC4';

  function lsGet(k) { if (PROVA) return null; try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { if (PROVA) return; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function copy(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function whenDom(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function overlay(id, html) {
    var o = document.createElement('div'); o.id = id;
    o.setAttribute('style', 'position:fixed;inset:0;z-index:999;display:grid;place-items:center;overflow:auto;background:rgba(9,12,24,.94);backdrop-filter:blur(8px);padding:16px');
    o.innerHTML = html; document.body.appendChild(o); return o;
  }

  /* ---------- accesso ---------- */
  function authMsg(e) {
    var c = e && e.code || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Email o password sbagliate.';
    if (/email-already-in-use/.test(c)) return 'Esiste già un account con questa email: tocca «Ho già un account» ed entra.';
    if (/weak-password/.test(c)) return 'La password deve avere almeno 6 caratteri.';
    if (/invalid-email|missing-email/.test(c)) return 'Controlla l\'email: non sembra scritta bene.';
    if (/network-request-failed/.test(c)) return 'Nessuna connessione a internet. Riprova.';
    if (/too-many-requests/.test(c)) return 'Troppi tentativi. Aspetta qualche minuto e riprova.';
    if (/operation-not-allowed/.test(c)) return 'L\'accesso con email non è attivo nel progetto Firebase.';
    return 'Accesso non riuscito' + (c ? ' (' + c + ')' : '') + '.';
  }
  function loginBox() {
    return new Promise(function (res) {
      var mode = 'in', eliminato = false; try { eliminato = !!sessionStorage.getItem('gj-eliminato'); sessionStorage.removeItem('gj-eliminato'); } catch (e) {}
      var o = overlay('gj-login', '<form style="' + BOX + '" novalidate>'
        + '<b style="font-size:1.35rem">GymJourney</b><span data-sub style="color:#A6ADC4;font-size:.95rem"></span>'
        + '<label style="' + LBL + '">Email<input name="email" type="email" autocomplete="email" inputmode="email" style="' + INP + '"></label>'
        + '<label style="' + LBL + '">Password<input name="pw" type="password" autocomplete="current-password" style="' + INP + '"></label>'
        + '<span data-err role="alert" style="color:#FF7A85;font-size:.9rem;min-height:1em"></span>'
        + '<button type="submit" data-go style="' + BTN + '"></button>'
        + '<button type="button" data-sw style="' + LNK + '"></button>'
        + '<button type="button" data-rs style="' + LNK + '">Ho dimenticato la password</button>'
        + '<a href="privacy.html" style="' + LNK + ';text-align:center">Come trattiamo i tuoi dati</a></form>');
      var f = o.querySelector('form'), err = o.querySelector('[data-err]'), go = o.querySelector('[data-go]');
      function paint() {
        o.querySelector('[data-sub]').textContent = eliminato ? 'Il tuo account e i tuoi dati sono stati eliminati.' : mode === 'in' ? 'Entra per vedere il tuo percorso.' : 'Crea il tuo account: i tuoi dati restano solo tuoi.';
        go.textContent = mode === 'in' ? 'Entra' : 'Crea account';
        o.querySelector('[data-sw]').textContent = mode === 'in' ? 'Non hai un account? Creane uno' : 'Ho già un account';
        f.pw.setAttribute('autocomplete', mode === 'in' ? 'current-password' : 'new-password');
        err.textContent = '';
      }
      paint(); setTimeout(function () { f.email.focus(); }, 50);
      o.querySelector('[data-sw]').addEventListener('click', function () { mode = mode === 'in' ? 'up' : 'in'; eliminato = false; paint(); });
      o.querySelector('[data-rs]').addEventListener('click', function () {
        var em = f.email.value.trim();
        if (!em) { err.style.color = '#FF7A85'; err.textContent = 'Scrivi prima la tua email qui sopra.'; return; }
        auth.sendPasswordResetEmail(em).then(function () { err.style.color = '#5FD49E'; err.textContent = 'Ti ho mandato un\'email per scegliere una nuova password. Controlla anche lo spam.'; })
          .catch(function (e) { err.style.color = '#FF7A85'; err.textContent = authMsg(e); });
      });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); err.style.color = '#FF7A85'; err.textContent = ''; go.disabled = true;
        var em = f.email.value.trim(), pw = f.pw.value;
        if (mode === 'up' && pw.length < 8) { err.textContent = 'Scegli una password di almeno 8 caratteri.'; go.disabled = false; f.pw.focus(); return; }
        var p = mode === 'in' ? auth.signInWithEmailAndPassword(em, pw) : auth.createUserWithEmailAndPassword(em, pw);
        p.then(function (cr) { o.remove(); res(cr.user); }).catch(function (e2) { err.textContent = authMsg(e2); go.disabled = false; });
      });
    });
  }
  var first = true;
  var userP = new Promise(function (res) {
    auth.onAuthStateChanged(function (u) {
      if (!first) { if (!u) location.reload(); return; }
      first = false;
      if (u) res(u); else whenDom(function () { loginBox().then(res); });
    });
  });

  /* ---------- archivio ----------
     Sul server ogni documento è { f: { campo: valore in JSON }, _u } oppure, se salvato prima di questa versione,
     { j: tutto il documento in JSON, _u }. Il formato vecchio si legge così com'è; i campi in f prevalgono su j,
     e il valore '-' in f indica un campo cancellato. Una modifica scrive solo i campi cambiati (f.campo, con merge),
     così due dispositivi che cambiano campi diversi dello stesso giorno non si cancellano a vicenda.
     In questo browser tengo tre cose:
     - conf: l'ultimo stato confermato dal server (è anche la copia salvata nel browser per leggere poco);
     - coda: le modifiche non ancora confermate, salvate subito nel browser, quindi sopravvivono alla ricarica;
     - store: conf con sopra la coda, cioè quello che l'app mostra.
     Se il server rifiuta una modifica in modo definitivo, l'app torna al valore confermato e il valore tentato
     va nell'elenco «Modifiche non salvate», da cui si può rimandare o scaricare. */
  var uid = null, conf = new Map(), store = new Map(), docL = {}, colL = {}, pend = {}, ready = null, since = 0, lastPull = 0, saveT = 0;
  var queue = {}, rejected = [], waiters = {}, inflight = {}, qVer = 0, retryT = 0, tries = 0, persistOk = true;
  var DEL = '-', WAIT = 15000, TIMEOUT = 20000, BACKOFF = [2000, 5000, 15000, 30000, 60000];
  var PERMANENT = /permission-denied|invalid-argument|failed-precondition|out-of-range|already-exists|unimplemented|not_owner/;
  function cacheKey() { return 'gj-cache-' + uid; }
  function queueKey() { return 'gj-coda-' + uid; }
  function rejKey() { return 'gj-nonsalvate-' + uid; }
  function ref(p) { return fs.doc('users/' + uid + '/' + p); }
  function stamp() { return firebase.firestore.FieldValue.serverTimestamp(); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function errCode(e) { return e && (e.code || e.message) || String(e); }
  function withTimeout(pr, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { var e = new Error('il server non ha confermato'); e.code = 'timeout'; rej(e); }, ms);
      pr.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
    });
  }
  /* documento del server → oggetto dell'app (undefined se cancellato); lancia se illeggibile */
  function decode(x) {
    if (!x || x._del) return undefined;
    var o = typeof x.j === 'string' ? JSON.parse(x.j) : {};
    if (x.f) Object.keys(x.f).forEach(function (k) { if (x.f[k] === DEL) delete o[k]; else o[k] = JSON.parse(x.f[k]); });
    return o;
  }
  function encodeAll(v) { var f = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) f[k] = JSON.stringify(v[k]); }); return f; }
  /* la copia locale serve ad aprire subito l'app; se lo spazio del browser non basta (foto delle ricette, foto profilo)
     salvo una copia senza i documenti più pesanti e con t: 0, così all'avvio si rilegge tutto dal server e non manca nulla.
     Se non entra neanche quella la tolgo: lo spazio serve prima alla coda delle modifiche non ancora confermate. */
  function lsTry(k, v) { if (PROVA) return true; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function saveCache() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      var o = {}, slim = {}, cut = 0; conf.forEach(function (v, p) { o[p] = v; var j = JSON.stringify(v); if (j && j.length > 20000) cut++; else slim[p] = v; });
      if (lsTry(cacheKey(), JSON.stringify({ v: 2, t: since, docs: o }))) return;
      lsSet(cacheKey(), null);
      if (cut && lsTry(cacheKey(), JSON.stringify({ v: 2, t: 0, docs: slim }))) return;
      lsSet(cacheKey(), null);
    }, 300);
  }
  /* la coda si salva subito, senza attese: è l'unica copia delle modifiche non confermate */
  function saveQueue() {
    if (PROVA) return;
    var ok = true;
    function write() {
      if (Object.keys(queue).length) localStorage.setItem(queueKey(), JSON.stringify(queue)); else localStorage.removeItem(queueKey());
      if (rejected.length) localStorage.setItem(rejKey(), JSON.stringify(rejected)); else localStorage.removeItem(rejKey());
    }
    try { write(); } catch (e) {
      /* spazio pieno: la copia per l'avvio veloce si può rifare dal server, la coda no. Tolgo la copia e riprovo. */
      try { localStorage.removeItem(cacheKey()); write(); } catch (e2) { ok = false; }
    }
    persistOk = ok; notify();
  }
  function vis(p) {
    var e = queue[p], c = conf.get(p);
    if (!e) return c === undefined ? undefined : copy(c);
    if (e.mode === 'delete') return undefined;
    var o = e.mode === 'replace' || c === undefined ? {} : copy(c);
    Object.keys(e.fields).forEach(function (k) { var v = e.fields[k].v; if (v === DEL) delete o[k]; else o[k] = copy(v); });
    return o;
  }
  /* ricalcola quello che l'app mostra per p; true se è cambiato (chi chiama emette) */
  function refresh(p) {
    var v = vis(p);
    if (same(v, store.get(p))) return false;
    if (v === undefined) store.delete(p); else store.set(p, v);
    return true;
  }
  function refreshAll() {
    var ps = {}; store.forEach(function (v, p) { ps[p] = 1; }); conf.forEach(function (v, p) { ps[p] = 1; }); Object.keys(queue).forEach(function (p) { ps[p] = 1; });
    return Object.keys(ps).filter(refresh);
  }
  function snapDoc(p) { var v = store.get(p); return { exists: v !== undefined, id: p.split('/')[1], data: function () { return copy(v); } }; }
  function snapCol(c) {
    var docs = []; store.forEach(function (v, p) { var s = p.split('/'); if (s[0] === c && s.length === 2) docs.push({ id: s[1], data: function () { return copy(v); } }); });
    return { docs: docs, size: docs.length, metadata: { fromCache: false } };
  }
  function emit(p) {
    (docL[p] || []).forEach(function (l) { try { l(snapDoc(p)); } catch (e) { console.error(e); } });
    var c = p.split('/')[0];
    if (pend[c]) return;
    pend[c] = setTimeout(function () { pend[c] = 0; (colL[c] || []).forEach(function (l) { try { l(snapCol(c)); } catch (e) { console.error(e); } }); }, 40);
  }
  /* Private Yazio inbox, enabled only for the owner through settings/yazio-sync.
     The inbox receives snapshots while the app is closed; the normal signed-in owner
     consumes them atomically when the app is opened or already running. */
  var yazioListener = null, yazioPending = new Map(), yazioBusy = false, yazioTimer = 0;
  /* problemi della pagina non ancora copiati online: nello spazio privato di chi li ha avuti, al massimo cinque per volta */
  function mandaProblemi() {
    if (!uid || !window.GJ_problemi) return;
    var l = GJ_problemi.lista(), n = 0;
    l.forEach(function (x) { if (x.ok || n >= 5) return; n++; x.ok = 1; fs.doc('users/' + uid + '/problemi/' + x.at.replace(/\D/g, '')).set({ at: x.at, msg: x.msg, dove: x.dove, v: x.v, tel: x.tel }).catch(function () {}); });
    if (n) GJ_problemi.salva(l);
    GJ_problemi.nuovo = mandaProblemi;
  }
  function reconcileYazioInbox() {
    var cfg = store.get('settings/yazio-sync');
    if (!uid || !lastPull || !cfg || cfg.enabled !== true || !window.GJYazioSync) {
      if (yazioListener) { yazioListener(); yazioListener = null; }
      yazioPending.clear(); clearTimeout(yazioTimer); yazioTimer = 0; return;
    }
    if (yazioListener) return;
    yazioListener = fs.collection('users/' + uid + '/yazioInbox').where('pending', '==', true)
      .onSnapshot({ includeMetadataChanges: true }, function (snap) {
        if (snap.metadata.fromCache) return;
        yazioPending.clear(); snap.docs.forEach(function (doc) { yazioPending.set(doc.id, { ref: doc.ref }); });
        scheduleYazioDrain(0);
      }, function (e) { console.warn('Yazio inbox:', errCode(e)); yazioListener = null; });
  }
  // Scope the requested default to an owner with a proven Health Connect source only.
  var androidRestTimer = 0, androidRestCreating = new Set(), androidRestDeleted = new Set();
  function androidRestToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function scheduleAndroidRest(delay) {
    if (androidRestTimer || PROVA || !uid || !lastPull || !window.GJYazioSync) return;
    androidRestTimer = setTimeout(function () { androidRestTimer = 0; reconcileAndroidRest(); }, delay == null ? 120 : delay);
  }
  function createAndroidRestDay(item) {
    // An explicitly deleted day is not recreated solely to add the default.
    if (androidRestCreating.has(item.path) || androidRestDeleted.has(item.path)) return;
    androidRestCreating.add(item.path);
    var r = ref(item.path), day = item.path.slice(5);
    fs.runTransaction(async function (tx) {
      var old = await tx.get(r);
      if (old.exists) return old.data()._del ? 'deleted' : 'present';
      if (window.GJYazioSync.workoutOn(store, day)) return 'workout';
      tx.set(r, { f: encodeAll(item.fields), _u: stamp() }, { merge: true }); return 'created';
    }).then(function (out) {
      if (out === 'deleted') androidRestDeleted.add(item.path);
      if (out === 'created' || out === 'present') return pull().then(function (ch) { ch.forEach(emit); });
    }).catch(function () {}).finally(function () { androidRestCreating.delete(item.path); });
  }
  function reconcileAndroidRest() {
    var cfg = store.get('settings/yazio-sync');
    if (chiuso || PROVA || !cfg || cfg.enabled !== true || !window.GJYazioSync) return;
    var plan = window.GJYazioSync.androidRestDefaults(store, androidRestToday(), true);
    if (!plan.length) return;
    var dialog = document.getElementById('dayform');
    if (yazioBusy || (dialog && !dialog.hidden) || (window.GJ_backup && GJ_backup.restoring())) { scheduleAndroidRest(2000); return; }
    var waiting = false;
    plan.forEach(function (item) {
      if (queue[item.path] || inflight[item.path]) { waiting = true; return; }
      if (!store.has(item.path)) { createAndroidRestDay(item); return; }
      // Only the two automatic flags (and missing day identity) are patched. Manual data remains.
      edit(item.path, 'merge', item.fields).catch(function () {});
    });
    if (waiting) scheduleAndroidRest(2000);
  }
  function scheduleYazioDrain(delay) {
    if (yazioTimer || yazioBusy || !yazioPending.size) return;
    yazioTimer = setTimeout(function () { yazioTimer = 0; drainYazioInbox(); }, delay);
  }
  async function drainYazioInbox() {
    var cfg = store.get('settings/yazio-sync');
    if (yazioBusy || !cfg || cfg.enabled !== true || !uid || !lastPull || !window.GJM || !window.GJYazioSync) return;
    if (window.GJ_backup && GJ_backup.restoring()) { scheduleYazioDrain(10000); return; }
    yazioBusy = true; var changed = false;
    try {
      for (var entry of Array.from(yazioPending.entries()).sort(function (a,b) { return a[0].localeCompare(b[0]); })) {
        var date = entry[0], day = window.GJYazioSync.dayForInbox(date), path = 'days/' + day;
        // Let local changes finish before merging a fresh server snapshot.
        var dialog = document.getElementById('dayform');
        if (queue[path] || inflight[path] || (dialog && !dialog.hidden)) continue;
        try {
          var out = await window.GJYazioSync.consume(fs, uid, entry[1].ref, window.GJM, decode, stamp,
            function () { return firebase.firestore.FieldValue.delete(); }, window.GJYazioSync.workoutOn(store, day));
          if (yazioPending.get(date) === entry[1]) yazioPending.delete(date); if (out && out.changed) changed = true;
        } catch (e) { console.warn('Yazio sync:', errCode(e)); }
      }
      if (changed) { var ch = await pull(); ch.forEach(emit); }
    } finally { yazioBusy = false; if (yazioPending.size) scheduleYazioDrain(15000); }
  }
  /* Peso in arrivo dal telefono: una casella con chiave segreta (pesoInbox/{chiave}), riempita da Comandi Rapidi dell'iPhone anche ad
     app chiusa. Il comando crea un documento vuoto con il peso nel nome; qui lo leggo, lo metto nel giorno in cui è arrivato, se quel
     giorno non ha già un peso, e lo tolgo dalla casella. */
  var pesoBusy = false, pesoT = 0, PESO_API = 'https://firestore.googleapis.com/v1/projects/' + CFG.projectId + '/databases/(default)/documents/pesoInbox/';
  function pesoChiave() { var c = store.get('settings/peso'); return c && /^[a-z0-9]{40}$/.test(c.chiave || '') ? c.chiave : null; }
  function pesoLeggi(nome) {
    var m = /^\s*(\d{2,3})(?:[.,](\d+))?\s*(kg|lb|lbs|libbre)?\s*$/i.exec(nome); if (!m) return null;
    var w = parseFloat(m[1] + '.' + (m[2] || '0')) * (/^l/i.test(m[3] || '') ? 0.45359237 : 1); w = Math.round(w * 10) / 10;
    return w >= 25 && w <= 400 ? w : null;
  }
  async function pesoControlla() {
    var k = pesoChiave(), out = { n: 0, ultimo: null };
    if (!k || !uid || pesoBusy || !lastPull || (window.GJ_backup && GJ_backup.restoring())) return out;
    pesoBusy = true;
    try {
      var r = await fetch(PESO_API + k + '/v?pageSize=100', { headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken() }, cache: 'no-store' });
      if (!r.ok) { var er = new Error('casella del peso: ' + r.status); er.code = r.status === 403 ? 'permission-denied' : 'unavailable'; throw er; }
      var L = ((await r.json()).documents || []).sort(function (a, b) { return a.createTime < b.createTime ? -1 : 1; });
      for (var i = 0; i < L.length; i++) {
        var nome = L[i].name.slice(L[i].name.lastIndexOf('/') + 1), w = pesoLeggi(nome), t = new Date(L[i].createTime), d = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2), cur = store.get('days/' + d);
        if (w != null) {
          if (!cur || !(cur.weight > 0)) { await edit('days/' + d, 'merge', cur ? { weight: w } : { date: d, _k: d, source: 'app', st: {}, weight: w }); out.n++; }
          out.ultimo = { d: d, w: w };
        }
        await fs.doc('pesoInbox/' + k + '/v/' + nome).delete();
      }
      if (out.ultimo) edit('settings/peso', 'merge', { ultimo: out.ultimo });
    } finally { pesoBusy = false; }
    return out;
  }
  window.GJ_peso = {
    stato: function () { var c = store.get('settings/peso') || {}; return { chiave: pesoChiave(), ultimo: c.ultimo || null }; },
    url: function () { return PESO_API + pesoChiave() + '/v?documentId='; },
    controlla: pesoControlla,
    attiva: async function () {
      var a = new Uint8Array(40); crypto.getRandomValues(a); var k = Array.prototype.map.call(a, function (x) { return 'abcdefghijkmnpqrstuvwxyz23456789'[x & 31]; }).join('');
      await withTimeout(fs.doc('pesoInbox/' + k).set({ uid: uid, at: stamp() }), WAIT);
      await edit('settings/peso', 'replace', { chiave: k, creata: new Date().toISOString() });
    },
    disattiva: async function () {
      var k = pesoChiave(); if (!k) return;
      await pesoControlla().catch(function () {});
      await withTimeout(fs.doc('pesoInbox/' + k).delete(), WAIT); await edit('settings/peso', 'delete', {});
    }
  };
  async function pull() {
    /* 5 minuti di margine: un salvataggio arrivato al server quasi insieme all'ultima lettura non va perso.
       since = 0 vuol dire lettura completa: allora tolgo anche i documenti che sul server non esistono più. */
    var full = !since, from = firebase.firestore.Timestamp.fromMillis(Math.max(0, since - 5 * 60 * 1000)), max = since, changed = [], seen = {};
    var snaps = await Promise.all(COLS.map(function (c) { return fs.collection('users/' + uid + '/' + c).where('_u', '>', from).get({ source: 'server' }); }));
    snaps.forEach(function (q, i) {
      q.forEach(function (d) {
        var x = d.data(), p = COLS[i] + '/' + d.id, t = x._u && x._u.toMillis ? x._u.toMillis() : 0, v;
        if (t > max) max = t;
        seen[p] = 1;
        try { v = decode(x); } catch (e) { return; }
        if (v === undefined) conf.delete(p); else conf.set(p, v);
        if (refresh(p)) changed.push(p);
      });
    });
    if (full) conf.forEach(function (v, p) { if (!seen[p]) { conf.delete(p); orphan(p, v); if (refresh(p)) changed.push(p); } });
    since = max; lastPull = Date.now(); saveCache(); reconcileYazioInbox(); scheduleAndroidRest(); mandaProblemi();
    clearTimeout(pesoT); if (pesoChiave()) pesoT = setTimeout(function () { pesoControlla().catch(function (e) { console.warn('Peso dal telefono:', errCode(e)); }); }, 1200);
    return changed;
  }
  /* documento presente solo nella copia di una versione precedente e mai arrivato al server */
  function orphan(p, v) {
    if (queue[p]) return;
    rejected.push({ id: rid(), path: p, op: 'replace', value: v, at: new Date().toISOString(), err: 'trovato solo in questo dispositivo, mai salvato sul server' });
    saveQueue();
  }
  function rid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function load() {
    if (ready) return ready;
    ready = (async function () {
      var u = await userP; uid = u.uid; window.GJ_user = u;
      /* copia del formato precedente (senza v: 2): può contenere modifiche mai confermate, quindi la uso solo
         per mostrare subito qualcosa e rileggo tutto dal server */
      try { var c = JSON.parse(lsGet(cacheKey()) || 'null'); if (c) { since = c.v === 2 ? c.t || 0 : 0; Object.keys(c.docs || {}).forEach(function (p) { conf.set(p, c.docs[p]); }); } } catch (e) {}
      try { queue = JSON.parse(lsGet(queueKey()) || '{}') || {}; } catch (e) { queue = {}; }
      try { rejected = JSON.parse(lsGet(rejKey()) || '[]') || []; } catch (e) { rejected = []; }
      Object.keys(queue).forEach(function (p) { if (queue[p].n > qVer) qVer = queue[p].n; Object.keys(queue[p].fields || {}).forEach(function (k) { if (queue[p].fields[k].n > qVer) qVer = queue[p].fields[k].n; }); });
      refreshAll();
      try { await pull(); } catch (e) { console.warn(e); if (!store.size) throw e; }
      whenDom(function () { account(u); if (lastPull > 0 && !store.has('settings/main') && !store.has('settings/piano')) welcome(); });
      notify(); flushAll();
    })();
    return ready;
  }

  /* ---------- coda delle modifiche ---------- */
  /* vero mentre l'account si elimina: da lì in poi l'app non scrive più niente */
  var chiuso = false;
  function edit(p, mode, fields) {
    if (chiuso) return Promise.resolve();
    var e = queue[p], n = ++qVer;
    if (mode === 'delete') e = queue[p] = { mode: 'delete', fields: {}, n: n, at: e ? e.at : Date.now() };
    else if (mode === 'replace' || (e && e.mode !== 'merge')) e = queue[p] = { mode: 'replace', fields: {}, n: n, at: e ? e.at : Date.now() };
    else if (!e) e = queue[p] = { mode: 'merge', fields: {}, n: n, at: Date.now() };
    Object.keys(fields).forEach(function (k) { e.fields[k] = { v: fields[k], n: n }; });
    e.n = n;
    saveQueue();
    if (refresh(p)) emit(p);
    if (PROVA) return Promise.resolve();
    var w = waitFor(p, n);
    flushOne(p);
    return w;
  }
  function setDoc(p, data) {
    var cur = store.get(p), e = queue[p], f = {};
    data = copy(data);
    Object.keys(data).forEach(function (k) { if (data[k] === undefined) delete data[k]; });
    if (e && e.mode !== 'merge') return edit(p, 'replace', data);
    Object.keys(data).forEach(function (k) { if (!cur || !same(data[k], cur[k])) f[k] = data[k]; });
    if (cur) Object.keys(cur).forEach(function (k) { if (!(k in data)) f[k] = DEL; });
    if (!Object.keys(f).length && cur) return e ? waitFor(p, e.n) : Promise.resolve();
    return edit(p, 'merge', f);
  }
  /* la promessa si risolve quando il server conferma; se il server rifiuta in modo definitivo la rifiuta con
     quel motivo; se dopo 15 secondi non c'è risposta la rifiuta con «queued»: la modifica resta in coda */
  function waitFor(p, n) {
    return new Promise(function (res, rej) {
      var w = { n: n, res: res, rej: rej };
      w.t = setTimeout(function () { drop(p, w); var e = new Error('in coda: il server non ha ancora confermato'); e.code = 'queued'; rej(e); }, WAIT);
      (waiters[p] = waiters[p] || []).push(w);
    });
  }
  function drop(p, w) { waiters[p] = (waiters[p] || []).filter(function (x) { return x !== w; }); }
  function settle(p, n, err) {
    (waiters[p] || []).filter(function (w) { return w.n <= n; }).forEach(function (w) { clearTimeout(w.t); drop(p, w); if (err) w.rej(err); else w.res(); });
  }
  function payload(e) {
    if (e.mode === 'delete') return [{ _del: true, _u: stamp() }];
    var f = {};
    Object.keys(e.fields).forEach(function (k) { var v = e.fields[k].v; if (v === DEL) { if (e.mode === 'merge') f[k] = DEL; } else f[k] = JSON.stringify(v); });
    if (e.mode === 'replace') return [{ f: f, _u: stamp() }];
    return [{ f: f, _u: stamp(), _del: firebase.firestore.FieldValue.delete() }, { merge: true }];
  }
  /* toglie dalla coda ciò che è stato inviato e non è cambiato nel frattempo */
  function unqueue(p, snap) {
    var e = queue[p]; if (!e) return;
    if (e.n === snap.n) { delete queue[p]; return; }
    if (e.mode === 'merge' && snap.mode === 'merge') {
      Object.keys(snap.fields).forEach(function (k) { if (e.fields[k] && e.fields[k].n === snap.fields[k].n) delete e.fields[k]; });
      if (!Object.keys(e.fields).length) delete queue[p];
    }
  }
  async function flushOne(p) {
    var e = queue[p]; if (PROVA || !e || inflight[p] || !uid) return;
    inflight[p] = true;
    var snap = JSON.parse(JSON.stringify(e)), good = false;
    try {
      var args = payload(snap), r = ref(p);
      await withTimeout(r.set.apply(r, args), TIMEOUT);
      good = true;
      var c = conf.get(p);
      if (snap.mode === 'delete') conf.delete(p);
      else {
        var o = snap.mode === 'replace' || c === undefined ? {} : copy(c);
        Object.keys(snap.fields).forEach(function (k) { var v = snap.fields[k].v; if (v === DEL) delete o[k]; else o[k] = copy(v); });
        conf.set(p, o);
      }
      unqueue(p, snap); tries = 0; saveCache(); saveQueue();
      if (refresh(p)) emit(p);
      settle(p, snap.n);
    } catch (err) {
      var code = errCode(err);
      if (PERMANENT.test(code)) {
        var at = new Date().toISOString(), cv = conf.get(p);
        if (snap.mode === 'merge') Object.keys(snap.fields).forEach(function (k) {
          if (k === '_k') return;
          var v = snap.fields[k].v;
          rejected.push({ id: rid(), path: p, op: 'field', field: k, value: v === DEL ? null : v, removed: v === DEL, confirmed: cv ? cv[k] : undefined, at: at, err: code });
        });
        else rejected.push({ id: rid(), path: p, op: snap.mode, value: snap.mode === 'replace' ? vis(p) : undefined, confirmed: cv, at: at, err: code });
        unqueue(p, snap); saveQueue();
        if (refresh(p)) emit(p);
        settle(p, snap.n, err);
      } else {
        if (queue[p]) { queue[p].err = code; queue[p].tries = (queue[p].tries || 0) + 1; saveQueue(); }
        retryLater();
      }
    } finally { inflight[p] = false; }
    if (good && queue[p] && queue[p].n !== snap.n) flushOne(p);
    if (good && p.indexOf('workouts/') === 0) scheduleAndroidRest();
  }
  function flushAll() { clearTimeout(retryT); retryT = 0; Object.keys(queue).forEach(flushOne); }
  function retryLater() {
    if (retryT) return;
    var d = BACKOFF[Math.min(tries, BACKOFF.length - 1)]; tries++;
    retryT = setTimeout(function () { retryT = 0; flushAll(); }, d);
  }
  window.addEventListener('online', function () { tries = 0; flushAll(); });
  function status() {
    var ps = Object.keys(queue), oldest = 0, err = '';
    ps.forEach(function (p) { if (!oldest || queue[p].at < oldest) oldest = queue[p].at; if (queue[p].err) err = queue[p].err; });
    return { pending: ps.length, paths: ps, oldest: oldest, err: err, rejected: copy(rejected), persisted: persistOk };
  }
  function notify() { if (window.GJ_onSync) { try { window.GJ_onSync(status()); } catch (e) { console.error(e); } } }
  window.GJ_sync = {
    status: status,
    /* vero dopo almeno una lettura riuscita dal server: la migrazione aspetta questo, non la copia locale */
    serverOk: function () { return lastPull > 0; },
    /* rimanda al server una modifica rifiutata */
    retry: function (id) {
      var r = rejected.filter(function (x) { return x.id === id; })[0]; if (!r) return Promise.resolve();
      rejected = rejected.filter(function (x) { return x !== r; }); saveQueue();
      if (r.op === 'field') { var f = {}; f[r.field] = r.removed ? DEL : r.value; if (queue[r.path] && queue[r.path].mode !== 'merge') return Promise.resolve(); return edit(r.path, 'merge', f); }
      if (r.op === 'delete') return edit(r.path, 'delete', {});
      return edit(r.path, 'replace', r.value || {});
    },
    discard: function (id) { rejected = rejected.filter(function (x) { return x.id !== id; }); saveQueue(); },
    flush: function () { tries = 0; flushAll(); }
  };

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !uid) return;
    if (Object.keys(queue).length) { tries = 0; flushAll(); }
    scheduleAndroidRest();
    if (Date.now() - lastPull > 60 * 1000) pull().then(function (ch) { ch.forEach(emit); }).catch(function () {});
  });
  setInterval(function () { if (document.visibilityState === 'visible') scheduleAndroidRest(); }, 60000);
  var db = {
    doc: function (p) {
      return {
        set: function (data) { return load().then(function () { return setDoc(p, data); }); },
        delete: function () { return load().then(function () { return store.has(p) || queue[p] ? edit(p, 'delete', {}) : undefined; }); },
        get: async function () { await load(); return snapDoc(p); },
        onSnapshot: function (cb) { (docL[p] = docL[p] || []).push(cb); load().then(function () { cb(snapDoc(p)); }); return function () {}; }
      };
    },
    collection: function (c) {
      return {
        get: async function () { await load(); return snapCol(c); },
        onSnapshot: function (cb) { (colL[c] = colL[c] || []).push(cb); load().then(function () { cb(snapCol(c)); }); return function () {}; }
      };
    }
  };

  /* ---------- backup completo e ripristino ----------
     Non si fidano della copia di questo dispositivo: leggono tutti i documenti direttamente dal server,
     scrivono aspettando la conferma di ciascuno e solo dopo aggiornano lo stato confermato. */
  async function remote() {
    await load();
    var snaps = await withTimeout(Promise.all(COLS.map(function (c) { return fs.collection('users/' + uid + '/' + c).get({ source: 'server' }); })), window.GJ_backup.timeoutMs);
    var docs = {}, bad = [], max = 0;
    snaps.forEach(function (q, i) {
      q.forEach(function (d) {
        var x = d.data(), p = COLS[i] + '/' + d.id, t = x._u && x._u.toMillis ? x._u.toMillis() : 0, v;
        if (t > max) max = t;
        try { v = decode(x); } catch (e) { bad.push(p); return; }
        if (v !== undefined) docs[p] = v;
      });
    });
    return { docs: docs, bad: bad, max: max };
  }
  function rsKey() { return 'gj-ripristino-' + uid; }
  window.GJ_backup = {
    timeoutMs: 20000,
    /* tutti i documenti come sono sul server; senza connessione la copia di questo dispositivo, dichiarata come tale */
    dump: async function () {
      await load();
      try { var r = await remote(); return { docs: r.docs, fromServer: true, bad: r.bad }; }
      catch (e) { return { docs: window.GJ_backup.current(), fromServer: false, bad: [], error: errCode(e) }; }
    },
    remote: remote,
    resetAchievements: async function (id) {
      await load();
      return withTimeout(window.GJGameSpark.resetPersonal(fs, firebase, uid, id), window.GJ_backup.timeoutMs);
    },
    current: function () { var o = {}; store.forEach(function (v, p) { o[p] = copy(v); }); return o; },
    /* scrittura completa del documento; lo stato confermato cambia solo dopo la conferma del server */
    write: async function (p, v) {
      await load();
      await withTimeout(ref(p).set({ f: encodeAll(v), _u: stamp() }), window.GJ_backup.timeoutMs);
      conf.set(p, copy(v)); saveCache(); if (refresh(p)) emit(p);
    },
    remove: async function (p) {
      await load();
      await withTimeout(ref(p).set({ _del: true, _u: stamp() }), window.GJ_backup.timeoutMs);
      conf.delete(p); saveCache(); if (refresh(p)) emit(p);
    },
    /* lo stato confermato diventa quello appena letto dal server */
    adopt: function (r) {
      conf.forEach(function (v, p) { if (!(p in r.docs) && r.bad.indexOf(p) < 0) conf.delete(p); });
      Object.keys(r.docs).forEach(function (p) { conf.set(p, copy(r.docs[p])); });
      if (r.max > since) since = r.max;
      saveCache();
      var ch = refreshAll(); ch.forEach(emit);
      return ch.length;
    },
    /* prima di un ripristino: le modifiche in coda passano nell'elenco «Modifiche non salvate» */
    clearQueue: function (why) {
      var at = new Date().toISOString(), n = 0;
      Object.keys(queue).forEach(function (p) {
        var e = queue[p], cv = conf.get(p);
        if (e.mode === 'merge') Object.keys(e.fields).forEach(function (k) { if (k === '_k') return; var v = e.fields[k].v; rejected.push({ id: rid(), path: p, op: 'field', field: k, value: v === DEL ? null : v, removed: v === DEL, confirmed: cv ? cv[k] : undefined, at: at, err: why }); n++; });
        else { rejected.push({ id: rid(), path: p, op: e.mode, value: e.mode === 'replace' ? vis(p) : undefined, confirmed: cv, at: at, err: why }); n++; }
        var err = new Error(why); err.code = 'restore'; settle(p, e.n, err);
      });
      queue = {}; saveQueue();
      refreshAll().forEach(emit);
      return n;
    },
    /* ripristino in corso: resta in questo browser finché il controllo sul server non lo trova completo */
    pending: async function () { await load(); try { return JSON.parse(lsGet(rsKey()) || 'null'); } catch (e) { return null; } },
    setPending: function (o) { window.GJ_backup._busy = o != null; try { if (o == null) localStorage.removeItem(rsKey()); else localStorage.setItem(rsKey(), JSON.stringify(o)); return true; } catch (e) { return false; } },
    restoring: function () { if (window.GJ_backup._busy) return true; try { return !!localStorage.getItem(rsKey()); } catch (e) { return false; } },
    email: function () { return (window.GJ_user && window.GJ_user.email) || ''; },
    cols: COLS.slice()
  };
  var downloads = {
    save: async function (o) {
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob([o.data], { type: 'text/plain;charset=utf-8' }));
      a.href = u; a.download = o.filename || 'gymjourney.txt'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      return { status: 'saved' };
    }
  };
  window.claude = {
    use: async function (name) {
      if (name === 'db') { await load(); return db; }
      if (name === 'downloads') return downloads;
      return null;
    }
  };

  /* ---------- account: pulsante in alto e riquadro in Dati e profilo ---------- */
  function signOut() {
    if (!confirm('Sei entrato come ' + (window.GJ_user && window.GJ_user.email) + '.\nVuoi uscire?')) return;
    auth.signOut();
  }
  function account(u) {
    var pill = document.getElementById('acct-pill'), em = document.getElementById('acct-email'), out = document.getElementById('acct-out');
    if (pill) { pill.hidden = false; pill.textContent = String(u.email || 'Account').split('@')[0]; pill.title = u.email + ' · tocca per uscire'; pill.onclick = signOut; }
    if (em) em.textContent = u.email;
    if (out) out.onclick = signOut;
  }

  /* ---------- primo accesso: profilo di partenza ---------- */
  /* primo accesso: il percorso guidato del giro 2 (profilo, scelta del percorso, piano con anteprima del motore) */
  function welcome() { if (window.GJ && window.GJ.welcome) window.GJ.welcome(); }

  /* ---------- importazione una tantum dal vecchio sito (Apps Script + Google Documenti) ---------- */
  window.GJ_importOld = async function () {
    var url = (document.getElementById('old-url').value || '').trim(), pin = (document.getElementById('old-pin').value || '').trim();
    var msg = document.getElementById('sync-detail'), btn = document.getElementById('sync-btn');
    function say(t) { msg.textContent = t; }
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) { say('Incolla l\'indirizzo del vecchio sito: quello che finisce con /exec.'); return; }
    function run(fn) {
      var args = Array.prototype.slice.call(arguments, 1);
      return fetch(url, { method: 'POST', body: JSON.stringify({ fn: fn, args: args }) })
        .then(function (r) { if (!r.ok) throw new Error('il server ha risposto ' + r.status); return r.json(); })
        .then(function (o) { if (o && o.ok) return o.result; throw new Error(o && o.error || 'errore'); });
    }
    btn.disabled = true;
    try {
      say('Controllo il PIN…');
      try { await run('ml_ping', pin); } catch (e) { say(/PIN_ERRATO/.test(e.message) ? 'PIN sbagliato.' : 'Il vecchio sito non risponde (' + e.message + ').'); return; }
      say('Copio profilo e ricette…');
      var srv = await run('ml_load', pin), keys = Object.keys(srv || {}).filter(function (p) { return /^(settings|recipes)\/[\w-]+$/.test(p); });
      for (var i = 0; i < keys.length; i++) {
        var v; try { v = JSON.parse(srv[keys[i]]); } catch (e) { continue; }
        if (keys[i] === 'settings/main') { var cur = store.get('settings/main') || {}; v = Object.assign({}, window.GJ.DEF, v, { name: cur.name || v.name || '' }); }
        await db.doc(keys[i]).set(v);
      }
      var w = document.getElementById('gj-welcome'); if (w) w.remove();
      say('Copio il diario…');
      /* solo il diario: gli allenamenti arrivano esclusivamente dal file di Hevy */
      window.GJ.setMcp({ callTool: async function (server, tool, args) { return { payload: { fileContent: await run('ml_doc', pin, args && args.fileId) } }; } });
      var a = await window.GJ.syncMaster();
      say('Importazione finita: ' + a.n + ' giorni del diario' + (keys.length ? ', profilo e ' + (keys.length - (srv['settings/main'] ? 1 : 0)) + ' ricette' : '') + ' copiati nel tuo account. Da ora i dati del giorno li inserisci qui, e gli allenamenti li carichi dal file di Hevy.');
    } catch (e) {
      say('Importazione non riuscita: ' + (e && e.message || e) + '. Puoi riprovare: i dati già copiati non si duplicano.');
    } finally {
      window.GJ.setMcp(null); btn.disabled = false;
    }
  };

  /* ---------- eliminare l'account ----------
     Prima le sfide aperte e il profilo pubblico (per le regole è il segno che la persona se ne va), poi tutto quello che era condiviso,
     poi il diario; l'accesso per ultimo. Ogni passo si può ripetere: se la rete cade si riparte senza danni. */
  if (!PROVA) window.GJ_account = {
    elimina: async function (password, dire) {
      var u = auth.currentUser, me = u.uid, SRV = { source: 'server' };
      await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, password));
      var leggi = function (p) { return fs.doc(p).get(SRV).then(function (s) { return s.exists ? s.data() : null; }); }, togli = function (p) { return fs.doc(p).delete(); };
      var toglise = async function (p) { if (await leggi(p)) await togli(p); };
      var svuota = async function (q) { for (;;) { var s = await q.limit(200).get(SRV); if (s.empty) return; var b = fs.batch(); s.docs.forEach(function (d) { b.delete(d.ref); }); await b.commit(); } };
      /* prova a vuoto: se le regole pubblicate non permettono ancora la chiusura mi fermo qui, prima di toccare qualsiasi cosa */
      await fs.collection('friendShares/' + me + '/days').limit(1).get(SRV);
      dire('Chiudo sfide e amicizie…');
      var codice = (await leggi('socialProfiles/' + me) || {}).code, punt = (await fs.collection('sparkGamePersonal/' + me + '/inbox').get(SRV)).docs;
      for (var i = 0; i < punt.length; i++) if (punt[i].data().open && window.GJGameAPI) await window.GJGameAPI.cancelPeer(punt[i].data().peerUid);
      if (window.GJ_peso && pesoChiave()) await window.GJ_peso.disattiva();
      if (codice) { await togli('socialProfiles/' + me); await svuota(fs.collection('socialProfiles/' + me + '/blocks')); }
      /* da qui l'app smette di scrivere; se qualcosa si interrompe riprende, così quello che aggiungi dopo non va perso */
      chiuso = true; try { await cancella(); } catch (e) { chiuso = false; throw e; }
      dire('Ho cancellato tutto. Chiudo l’account…');
      async function cancella() {
      queue = {}; saveQueue(); if (window.GJFriends && GJFriends.chiudi) GJFriends.chiudi();
      if (codice) await toglise('friendCodes/' + codice);
      for (i = 0; i < punt.length; i++) { var g = 'sparkGameRounds/' + punt[i].id; if (await leggi(g)) { await svuota(fs.collection(g + '/days')); await togli(g); } }
      var lega = (await fs.collection('friendships').where('from', '==', me).get(SRV)).docs.concat((await fs.collection('friendships').where('to', '==', me).get(SRV)).docs);
      for (i = 0; i < lega.length; i++) { var l = lega[i].data(); await toglise('friendCheers/' + (l.from === me ? l.to : l.from) + '/from/' + me).catch(function () {}); await lega[i].ref.delete(); }
      await svuota(fs.collection('friendCheers/' + me + '/from'));
      await svuota(fs.collection('friendShares/' + me + '/days'));
      for (var p of ['friendShares/', 'friendAvatars/', 'sparkGameMembers/', 'sparkGameLocks/']) await toglise(p + me);
      await svuota(fs.collection('sparkGamePersonal/' + me + '/inbox')); await svuota(fs.collection('sparkGamePersonal/' + me + '/calendar')); await toglise('sparkGamePersonal/' + me);
      /* archivio foto della versione di ottobre, se qualcosa è rimasto */
      if (await leggi('privatePhotoVaults/' + me)) { var fo = (await fs.collection('privatePhotoVaults/' + me + '/entries').get(SRV)).docs; for (i = 0; i < fo.length; i++) { await togli('privatePhotoVaults/' + me + '/assets/' + fo[i].id); await fo[i].ref.delete(); } await togli('privatePhotoVaults/' + me); }
      dire('Cancello il diario…');
      for (var c of COLS.concat(['yazioInbox', 'problemi'])) await svuota(fs.collection('users/' + me + '/' + c));
      }
    },
    /* ultimo passo: copie sul dispositivo e accesso */
    chiudi: async function () {
      try { Object.keys(localStorage).filter(function (k) { return k.indexOf(uid) >= 0 || k === 'gj-problemi'; }).forEach(function (k) { localStorage.removeItem(k); }); sessionStorage.setItem('gj-eliminato', '1'); } catch (e) {}
      var u = auth.currentUser;
      try { await fs.terminate(); await fs.clearPersistence(); } catch (e) {}
      await u.delete();
    }
  };
})();
