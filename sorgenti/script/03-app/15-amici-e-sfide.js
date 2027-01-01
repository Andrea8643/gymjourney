/* ===================== sfondo animato ===================== */
var FX_THEMES = {
  oggi: ['#8EA8FF', '#5DD6C3', '#A897FF'], giorno: ['#F6C85F', '#FF9466', '#8EA8FF'], peso: ['#8EA8FF', '#5DD6C3', '#74C0FC'],
  energia: ['#FF9466', '#F48FB1', '#F6C85F'], prev: ['#5FD49E', '#5DD6C3', '#8EA8FF'], allen: ['#A897FF', '#8EA8FF', '#F48FB1'],
  avvisi: ['#F6B25A', '#FF7A85', '#A897FF'], storico: ['#74C0FC', '#A897FF', '#5DD6C3'], corpo: ['#F48FB1', '#A897FF', '#FF9466'],
  diario: ['#F6C85F', '#74C0FC', '#8EA8FF'], allenamenti: ['#A897FF', '#8EA8FF', '#F48FB1'], ricette: ['#FF9466', '#F6C85F', '#5FD49E'],
  regole: ['#8EA8FF', '#A897FF', '#74C0FC'], dati: ['#74C0FC', '#5DD6C3', '#8EA8FF']
};
var FX = { key: '', cur: null, tgt: null, glyphs: [], t: 0, last: 0, phase: 0, sy: 0, run: false };
function fxRgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function fxTheme(key) {
  if (!FX_THEMES[key] || key === FX.key) return;
  FX.key = key; var c = FX_THEMES[key], r = document.documentElement.style;
  r.setProperty('--th-a', c[0]); r.setProperty('--th-b', c[1]); r.setProperty('--th-c', c[2]);
  FX.tgt = c.map(fxRgb); if (!FX.cur) FX.cur = FX.tgt.map(function (x) { return x.slice(); });
  if (RM) fxDraw(0);
}
/* la sezione che stai guardando decide i colori */
function fxPick() {
  var mid = window.innerHeight * 0.42, best = null, bd = 1e9;
  $$('main > section:not([hidden]) [data-cat]').forEach(function (p) {
    if (!p.offsetParent) return; var r = p.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight || r.height < 40) return;
    var d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
    if (d < bd) { bd = d; best = p; }
  });
  fxTheme(best && (window.scrollY > 60 || state.tab !== 'oggi') ? best.dataset.cat : state.tab || 'oggi');
}
function fxGlyph(c, k, s) {
  c.beginPath();
  if (k === 0) { /* manubrio */ c.moveTo(-.42 * s, 0); c.lineTo(.42 * s, 0); c.rect(-.4 * s, -.22 * s, .1 * s, .44 * s); c.rect(.3 * s, -.22 * s, .1 * s, .44 * s); c.rect(-.5 * s, -.14 * s, .08 * s, .28 * s); c.rect(.42 * s, -.14 * s, .08 * s, .28 * s); }
  else if (k === 1) { /* kettlebell */ c.moveTo(.32 * s, .14 * s); c.arc(0, .14 * s, .32 * s, 0, 6.283); c.moveTo(-.17 * s, -.12 * s); c.lineTo(-.17 * s, -.24 * s); c.arc(0, -.24 * s, .17 * s, Math.PI, 2 * Math.PI); c.lineTo(.17 * s, -.12 * s); }
  else if (k === 2) { /* disco */ c.arc(0, 0, .45 * s, 0, 6.283); c.moveTo(.28 * s, 0); c.arc(0, 0, .28 * s, 0, 6.283); c.moveTo(.07 * s, 0); c.arc(0, 0, .07 * s, 0, 6.283); }
  else if (k === 3) { /* bilanciere */ c.moveTo(-.7 * s, 0); c.lineTo(.7 * s, 0); c.rect(-.56 * s, -.3 * s, .1 * s, .6 * s); c.rect(.46 * s, -.3 * s, .1 * s, .6 * s); c.rect(-.44 * s, -.2 * s, .07 * s, .4 * s); c.rect(.37 * s, -.2 * s, .07 * s, .4 * s); }
  else { /* battito */ c.moveTo(-.6 * s, 0); c.lineTo(-.2 * s, 0); c.lineTo(-.1 * s, -.32 * s); c.lineTo(.02 * s, .34 * s); c.lineTo(.12 * s, -.12 * s); c.lineTo(.2 * s, 0); c.lineTo(.6 * s, 0); }
  c.stroke();
}
function fxCol(i, a) { var c = FX.cur[i]; return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }
function fxDraw(dt) {
  var c = FX.ctx; if (!c || !FX.cur) return;
  var w = FX.w, h = FX.h, k = 1 - Math.exp(-dt * 2.2);
  for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) FX.cur[i][j] += (FX.tgt[i][j] - FX.cur[i][j]) * (RM ? 1 : k);
  c.setTransform(FX.dpr, 0, 0, FX.dpr, 0, 0); c.clearRect(0, 0, w, h);
  /* pavimento della palestra in prospettiva, che scorre verso di te */
  var hz = h * .7, vx = w / 2, fl = h - hz;
  var gr = c.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, fxCol(0, .02)); gr.addColorStop(1, fxCol(0, .34));
  c.strokeStyle = gr; c.lineWidth = 1;
  c.beginPath();
  for (var v = -14; v <= 14; v++) { c.moveTo(vx + v * w * .012, hz); c.lineTo(vx + v * w * .16, h); }
  c.stroke();
  c.beginPath();
  for (var q = 0; q < 14; q++) { var z = ((q + FX.phase) % 14) / 14, y = hz + fl * Math.pow(z, 2.3); c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  var hg = c.createLinearGradient(0, 0, w, 0); hg.addColorStop(0, fxCol(1, 0)); hg.addColorStop(.5, fxCol(1, .55)); hg.addColorStop(1, fxCol(1, 0));
  c.strokeStyle = hg; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, hz); c.lineTo(w, hz); c.stroke();
  /* attrezzi che salgono piano e si spostano quando scorri */
  c.lineWidth = 1.8; c.lineJoin = 'round'; c.lineCap = 'round';
  FX.glyphs.forEach(function (g) {
    var span = h + 160, yy = ((g.y - FX.sy * g.dp) % span + span) % span - 80;
    c.save(); c.translate(g.x, yy); c.rotate(g.r); c.strokeStyle = fxCol(g.ci, g.a * (yy > hz ? .6 : 1)); fxGlyph(c, g.k, g.s); c.restore();
  });
  /* battito che attraversa lo schermo */
  var per = 9, u = (FX.t % per) / per, px = -300 + u * (w + 600), by = h * .24;
  var lg = c.createLinearGradient(px - 260, 0, px, 0); lg.addColorStop(0, fxCol(2, 0)); lg.addColorStop(1, fxCol(2, .6));
  c.strokeStyle = lg; c.lineWidth = 1.8; c.beginPath();
  for (var x = px - 260; x <= px; x += 3) {
    var m = ((x % 170) + 170) % 170, yv = 0;
    if (m > 60 && m < 70) yv = -(m - 60) * 2.2; else if (m >= 70 && m < 82) yv = -22 + (m - 70) * 4.4; else if (m >= 82 && m < 92) yv = 30 - (m - 82) * 3.6; else if (m >= 92 && m < 98) yv = -6 + (m - 92);
    if (x === px - 260) c.moveTo(x, by + yv); else c.lineTo(x, by + yv);
  }
  c.stroke();
}
function fxLoop(now) {
  if (!FX.run) return;
  requestAnimationFrame(fxLoop);
  if (document.hidden) { FX.last = now; return; }
  if (!FX.last) { FX.last = now; return; }
  var dt = Math.min(.1, (now - FX.last) / 1000);
  if (dt < (FX.w < 700 ? 1 / 30 : 1 / 45)) return;
  FX.last = now; FX.t += dt;
  var sy = window.scrollY || 0, dsy = sy - FX.sy; FX.sy = sy;
  FX.phase = (FX.phase + dt * .35 + dsy * .004 + 14) % 14;
  FX.glyphs.forEach(function (g) { g.y -= g.vy * dt; g.r += g.vr * dt; });
  fxDraw(dt);
}

// One reversible height transition for native disclosures and contextual help.
var motionStates=new WeakMap();
function motionReduced(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches;}
function motionTarget(el,fallback){var s=motionStates.get(el);return s?s.open:fallback;}
function animatePanel(el,open,isDetails){
  var previous=motionStates.get(el),start=el.getBoundingClientRect().height;
  var props=['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth','marginTop','marginBottom'];
  var current=window.getComputedStyle(el),fromSpace={};props.forEach(function(p){fromSpace[p]=current[p];});
  var saved=previous?previous.saved:{overflow:el.style.overflow,boxSizing:el.style.boxSizing};
  if(previous){previous.animation.cancel();previous.resolve(false);motionStates.delete(el);}
  var wasVisible=isDetails?el.open:!el.hidden;
  if(!wasVisible&&!open)return Promise.resolve(true);
  if(motionReduced()||!el.animate){
    if(isDetails)el.open=open;else el.hidden=!open;
    el.style.overflow=saved.overflow;el.style.boxSizing=saved.boxSizing;
    return Promise.resolve(true);
  }
  el.style.boxSizing='border-box';
  var end;
  if(isDetails){
    // Measure natural endpoints before painting; keep content rendered until closing finishes.
    el.open=false;var closed=el.getBoundingClientRect().height;
    el.open=true;end=open?el.getBoundingClientRect().height:closed;
    if(!wasVisible&&!previous)start=closed;
  }else{
    el.hidden=false;end=open?el.getBoundingClientRect().height:0;
    if(!wasVisible&&!previous)start=0;
  }
  el.style.overflow='clip';
  var duration=el.closest('#tab-dati')?220:el.classList.contains('impact-reconstruction')?260:Math.min(580,360+Math.sqrt(Math.abs(end-start))*4);
  return new Promise(function(resolve){
    var frames=isDetails?[{height:start+'px'},{height:end+'px'}]:[{height:start+'px',opacity:wasVisible?1:0},{height:end+'px',opacity:open?1:0}];
    if(!isDetails){var natural=window.getComputedStyle(el);props.forEach(function(p){frames[0][p]=wasVisible?fromSpace[p]:'0px';frames[1][p]=open?natural[p]:'0px';});}
    var animation=el.animate(frames,{duration:duration,easing:'cubic-bezier(.22,.68,.25,1)',fill:'both'});
    var record={animation:animation,open:open,saved:saved,resolve:resolve};motionStates.set(el,record);
    animation.onfinish=function(){
      if(motionStates.get(el)!==record)return;
      if(isDetails)el.open=open;else el.hidden=!open;
      animation.cancel();el.style.overflow=saved.overflow;el.style.boxSizing=saved.boxSizing;
      motionStates.delete(el);resolve(true);
    };
  });
}
function setDisclosure(el,open){return animatePanel(el,open,true);}
document.addEventListener('click',function(e){
  var summary=e.target.closest('summary');if(!summary||summary.parentElement.tagName!=='DETAILS')return;
  if(e.target.closest('a,button,input,select,textarea')||summary.closest('#tab-dati .profile-menu-row'))return;
  e.preventDefault();var d=summary.parentElement;setDisclosure(d,!motionTarget(d,d.open));
},true);
window.addEventListener('resize',function(){
  document.querySelectorAll('details,.context-help').forEach(function(el){
    var s=motionStates.get(el);if(!s)return;
    s.animation.cancel();if(el.tagName==='DETAILS')el.open=s.open;else el.hidden=!s.open;
    el.style.overflow=s.saved.overflow;el.style.boxSizing=s.saved.boxSizing;motionStates.delete(el);s.resolve(true);
  });
});

var renderCurioV4Base=renderCurio;renderCurio=function(){renderCurioV4Base();if(!state.framing)decorateHelpControls();};
var renderWorkoutsV4Base=renderWorkouts;renderWorkouts=function(){renderWorkoutsV4Base();if(!state.framing)decorateHelpControls();};
var renderRecipesV4Base=renderRecipes;renderRecipes=function(){renderRecipesV4Base();if(!state.framing)decorateHelpControls();};
/* Costanza, livelli e premi personali: regole pure. La sfida fra amici è in 14g-sfida.js. */
(function(root){
'use strict';
var VERSION='diario-spark-1',DAY=86400000;
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;var t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s&&s>='1900-01-01'&&s<='2200-12-31';}
function add(d,n){if(!date(d))throw Error('Data non valida');return new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);}
function zone(z){try{if(typeof z!=='string'||z.length>64)return false;new Intl.DateTimeFormat('en',{timeZone:z}).format(0);return true;}catch(e){return false;}}
function dayAt(ms,z){var p=new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms)),o={};p.forEach(function(x){o[x.type]=x.value;});return o.year+'-'+o.month+'-'+o.day;}
function eligible(d){if(!d||!d.st)return false;var v=d.kcal,s=d.st.kcal;if((typeof v!=='number'&&typeof v!=='string')||(typeof v==='string'&&!/^[0-9]+([.][0-9]+)?$/.test(v))||v===''||!Number.isFinite(+v)||+v<0||+v>50000)return false;return s==='zero_confermato'?+v===0:s==='completo'&&+v>0;}
function multiplier(n){return n>=14?1.25:n>=7?1.2:n>=3?1.1:1;}
function personal(calendar,today){
  var dates=Object.keys(calendar||{}).filter(function(d){return date(d)&&d<=today&&calendar[d]&&calendar[d].ok;}).sort(),set=new Set(dates),last=null,run=0,record=0,xp=0,comeback=false,returning=false;
  dates.forEach(function(d){if(last&&add(last,1)===d)run++;else{run=1;returning=!!last;}if(run>=3&&returning)comeback=true;record=Math.max(record,run);last=d;xp+=Number.isFinite(calendar[d].xp)?calendar[d].xp:0;});
  var anchor=set.has(today)?today:add(today,-1),streak=0;while(set.has(anchor)){streak++;anchor=add(anchor,-1);}
  var next=[1,3,7,14,30].find(function(n){return n>record;})||Math.ceil((record+1)/30)*30;
  return {complete:dates.length,streak:streak,record:record,xp:xp,last:dates[dates.length-1]||null,missing:streak?null:add(today,-1),todayComplete:set.has(today),next:next,multiplier:multiplier(streak),comeback:comeback};
}
function reconcile(old,raw,today,full){
  var out={};Object.keys(old||{}).forEach(function(d){out[d]=Object.assign({},old[d]);});
  if(full)Object.keys(out).forEach(function(d){if(!Object.prototype.hasOwnProperty.call(raw,d))out[d].ok=false;});
  Object.keys(raw).sort().forEach(function(d){if(!date(d))return;var ok=d<=today&&eligible(raw[d]),entry=out[d]||{date:d,ok:false,xp:null,version:VERSION};entry.ok=ok;out[d]=entry;});
  // Freeze the first legitimate award for a date. A correction can deactivate/reinstate it, never multiply it.
  var run=0,last=null;Object.keys(out).filter(function(d){return date(d)&&d<=today;}).sort().forEach(function(d){var e=out[d];if(!e.ok){run=0;last=d;return;}run=last&&add(last,1)===d?run+1:1;last=d;if(e.xp==null){e.xp=Math.round(20*multiplier(run));e.multiplier=multiplier(run);e.version=VERSION;}});
  return out;
}
var REWARDS=[
  {id:'first',at:1,name:'Primo passo',title:'Un giorno alla volta',frame:'base',symbol:'✦'},
  {id:'rhythm',at:3,name:'Prendi il ritmo',title:'In movimento',frame:'violet',symbol:'◆'},
  {id:'week',at:7,name:'Settimana completa',title:'Costante',frame:'electric',symbol:'★'},
  {id:'fortnight',at:14,name:'Due settimane insieme al diario',title:'Sempre sul pezzo',frame:'gold',symbol:'✷'},
  {id:'month',at:30,name:'Un mese di costanza',title:'Passo dopo passo',frame:'aurora',symbol:'✺'},
  {id:'comeback',at:null,name:'Si riparte',title:'Di nuovo in pista',frame:null,symbol:'↗'},
  {id:'team',at:null,name:'Squadra affiatata',title:'Compagno di percorso',frame:null,symbol:'◇'}
];
function unlocked(stats,previous){var ids=(previous||[]).filter(function(id){return REWARDS.some(function(r){return r.id===id;});});REWARDS.forEach(function(r){if(r.at&&stats.record>=r.at||r.id==='comeback'&&stats.comeback){if(ids.indexOf(r.id)<0)ids.push(r.id);}});return ids;}
function level(xp){return Math.floor(Math.sqrt(Math.max(0,xp)/100))+1;}
function levelBounds(xp){var n=level(xp);return {level:n,from:(n-1)*(n-1)*100,to:n*n*100};}
var api={VERSION:VERSION,DAY:DAY,date:date,add:add,zone:zone,dayAt:dayAt,eligible:eligible,multiplier:multiplier,personal:personal,reconcile:reconcile,REWARDS:REWARDS,unlocked:unlocked,level:level,levelBounds:levelBounds};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GJGame=api;
})(typeof window!=='undefined'?window:this);

/* Progressi personali su Firestore: serie, XP, premi e il titolo scelto. Niente funzioni a pagamento né server. */
(function(root){
'use strict';
function describeError(e){
  var code=String(e&&e.code||'app-error').replace(/^firestore\//,''),operation=e&&e.gjOperation||'Aggiornamento di serie e XP',message;
  if(code==='resource-exhausted')message='Il servizio è al limite per oggi: serie e XP si aggiornano più tardi.';
  else if(/unavailable|deadline-exceeded|network|offline/.test(code))message='Sei senza connessione: serie e XP si aggiornano appena torni online.';
  else if(/unauthenticated/.test(code))message='La sessione è scaduta: esci ed entra di nuovo.';
  else if(/permission-denied/.test(code))message='Serie e XP non si sono salvati. Il diario sì.';
  else if(/failed-precondition|unimplemented|not-found|invalid-argument|out-of-range/.test(code))message='Serie e XP non si sono salvati per un problema tecnico. Il diario sì.';
  else message='Un errore dell’app ha fermato l’aggiornamento di serie e XP. Il diario resta com’è.';
  return {code:code,operation:operation,date:e&&e.gjDate||'',message:message,detail:String(e&&e.message||'Errore senza dettaglio').slice(0,1800)};
}
function contextError(e,operation,date){if(!e||typeof e!=='object')e=new Error(String(e||'Errore sconosciuto'));if(!e.gjOperation)e.gjOperation=operation;if(date)e.gjDate=date;return e;}
function serverDiary(data){
  if(!data||data._del)return null;
  if(!Object.prototype.hasOwnProperty.call(data,'j')&&!Object.prototype.hasOwnProperty.call(data,'f'))return data;
  var value=typeof data.j==='string'?JSON.parse(data.j):{};
  if(data.f)Object.keys(data.f).forEach(function(k){if(data.f[k]==='-')delete value[k];else value[k]=JSON.parse(data.f[k]);});
  return value;
}
function achievementResetPath(uid){return 'users/'+uid+'/internal/achievementReset';}
async function resetPersonal(db,sdk,uid,id){
  var root=db.doc('sparkGamePersonal/'+uid), member=db.doc('sparkGameMembers/'+uid), marker=db.doc(achievementResetPath(uid));
  var stamp=sdk.firestore.FieldValue.serverTimestamp;
  await db.runTransaction(async function(tx){
    var snapshots=await Promise.all([tx.get(marker),tx.get(root),tx.get(member)]), previous=snapshots[0].exists?snapshots[0].data():null;
    if(previous&&previous.id===id)return;
    var p=snapshots[1].exists?snapshots[1].data():null, m=snapshots[2].exists?snapshots[2].data():null;
    if(p){
      (p.years||[]).forEach(function(year){if(/^\d{4}$/.test(year))tx.set(root.collection('calendar').doc(year),{days:{},version:'diario-spark-1'});});
      tx.set(root,{years:[],badges:[],teams:{},version:'diario-spark-1',updatedAt:stamp()});
    }
    if(m&&(m.frame!=='base'||m.title))tx.update(member,{frame:'base',title:'',updatedAt:stamp()});
    tx.set(marker,{id:id,at:stamp()});
  });
}
async function personalDiarySinceReset(db,uid,marker,local){
  if(!marker||!marker.at)return local;
  var q=await db.collection('users/'+uid+'/days').where('_u','>=',marker.at).get({source:'server'}), rows={};
  q.forEach(function(s){var day=serverDiary(s.data());if(day)rows[s.id]=day;});
  return rows;
}
function create(ctx,notify){
  var C=root.GJGame,uid=null,db=null,sdk=null,epoch=0,member=null,memberLoaded=false,personal=null,calendar={},yearOff={},yearLoaded={},off=[],loading=false,available=true,syncing=false,again=false,lastHash='',personalLoaded=false,retryAt=0,lastEmission='',lastFailure='';
  function error(s){throw Error(s);}
  function stamp(){return sdk.firestore.FieldValue.serverTimestamp();}
  function millis(t){return t&&typeof t.toMillis==='function'?t.toMillis():0;}
  function ref(p){return db.doc(p);}
  function zone(){return member&&member.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome';}
  function today(){return C.dayAt(Date.now(),zone());}
  /* si gioca sempre, a meno di averlo spento */
  function enabled(){return memberLoaded&&!(member&&member.enabled===false);}
  /* pronti solo quando i progressi salvati ci sono già: prima si contano dal diario, così nessuno vede zero */
  function profile(){if(!memberLoaded)return null;var p=C.personal(calendar,today()),teams=personal&&personal.teams||{};return {enabled:enabled(),ready:personalLoaded&&!!personal&&(personal.years||[]).every(function(y){return yearLoaded[y];}),timezone:zone(),equipped:member&&member.frame||'base',title:member&&member.title||'',badges:personal&&personal.badges||[],stats:Object.assign({},p,{xp:p.xp+50*Object.keys(teams).length})};}
  function emit(){var value={profile:profile(),loading:loading,available:available};var key=JSON.stringify(value);if(key===lastEmission)return;lastEmission=key;notify(value);}
  function failure(e){available=false;loading=false;retryAt=Math.max(retryAt,Date.now()+30000);var d=describeError(e),key=JSON.stringify(d);if(key!==lastFailure){lastFailure=key;notify({error:d.message,diagnostic:d});}emit();}
  function listenerFailure(operation){var generation=epoch;return function(e){if(generation===epoch)failure(contextError(e,operation));};}
  function watchYears(){
    var years=personal&&personal.years||[],e=epoch;
    Object.keys(yearOff).forEach(function(y){if(!years.includes(y)){yearOff[y]();delete yearOff[y];delete yearLoaded[y];}});
    Object.keys(calendar).forEach(function(d){if(!years.includes(d.slice(0,4)))delete calendar[d];});
    years.forEach(function(y){if(yearOff[y])return;yearOff[y]=ref('sparkGamePersonal/'+uid+'/calendar/'+y).onSnapshot(function(s){if(e!==epoch||!yearOff[y]||s.metadata&&s.metadata.hasPendingWrites)return;var next={};Object.keys(calendar).forEach(function(d){if(d.slice(0,4)!==y)next[d]=calendar[d];});Object.assign(next,s.exists?s.data().days||{}:{});calendar=next;yearLoaded[y]=true;emit();},listenerFailure('Caricamento della costanza personale'));});
  }
  function disconnect(){epoch++;off.forEach(function(f){f();});off=[];Object.keys(yearOff).forEach(function(k){yearOff[k]();});yearOff={};yearLoaded={};uid=null;member=null;memberLoaded=false;personal=null;calendar={};loading=false;syncing=false;again=false;lastHash='';personalLoaded=false;retryAt=0;lastEmission='';lastFailure='';available=true;}
  function connect(id){
    if(uid===id)return;disconnect();uid=id;if(!id)return;sdk=ctx.sdk||root.firebase;if(!sdk||!sdk.apps.length){failure();return;}db=sdk.firestore();loading=true;available=true;var e=epoch;
    off.push(ref('sparkGameMembers/'+uid).onSnapshot({includeMetadataChanges:true},function(s){if(e!==epoch||s.metadata&&(s.metadata.hasPendingWrites||s.metadata.fromCache&&!s.exists))return;member=s.exists?s.data():null;memberLoaded=true;loading=false;if(!enabled())available=true;else if(ctx.ready&&ctx.ready())sync().catch(failure);emit();},listenerFailure('Caricamento del profilo di gioco')));
    off.push(ref('sparkGamePersonal/'+uid).onSnapshot(function(s){if(e!==epoch||s.metadata&&s.metadata.hasPendingWrites)return;personal=s.exists?s.data():null;personalLoaded=true;watchYears();emit();},listenerFailure('Caricamento dei progressi personali')));
    off.push(ref(achievementResetPath(uid)).onSnapshot({includeMetadataChanges:true},function(s){
      if(e!==epoch||!s.exists||s.metadata&&(s.metadata.hasPendingWrites||s.metadata.fromCache))return;
      lastHash='';if(ctx.ready&&ctx.ready())sync().catch(failure);
    },listenerFailure('Aggiornamento del reset dei traguardi')));emit();
  }
  async function syncPersonal(raw){
    var e=epoch,me=uid,rootRef=ref('sparkGamePersonal/'+me),markerRef=ref(achievementResetPath(me)),day=today();
    for(var attempt=0;attempt<2;attempt++){
      var markerSnap=await markerRef.get({source:'server'}), marker=markerSnap.exists?markerSnap.data():null;
      var source=await personalDiarySinceReset(db,me,marker,raw), resetAt=marker?millis(marker.at):0, team={};
      (ctx.squadre?ctx.squadre():[]).forEach(function(x){if(!resetAt||x.ms>resetAt)team[x.id]=true;});
      var saved=await db.runTransaction(async function(tx){
      var current=await tx.get(markerRef);
      if((current.exists?current.data().id:null)!==(marker?marker.id:null))return false;
      var ps=await tx.get(rootRef),p=ps.exists?ps.data():{years:[],badges:[],teams:{}},ys=Array.from(new Set((p.years||[]).concat(Object.keys(source).filter(C.date).map(function(d){return d.slice(0,4);})))) .sort();
      var ss=await Promise.all(ys.map(function(y){return tx.get(ref('sparkGamePersonal/'+me+'/calendar/'+y));})),old={};ss.forEach(function(s){if(s.exists)Object.assign(old,s.data().days||{});});
      var cal=C.reconcile(old,source,day,true),st=C.personal(cal,day),teams=Object.assign({},p.teams||{},team),badges=C.unlocked(st,p.badges||[]);if(Object.keys(teams).length&&!badges.includes('team'))badges.push('team');
      if(e!==epoch||uid!==me)return true;
      ys.forEach(function(y,i){var days={};Object.keys(cal).forEach(function(d){if(d.slice(0,4)===y)days[d]=cal[d];});if(!ss[i].exists||JSON.stringify(ss[i].data().days)!==JSON.stringify(days))tx.set(ref('sparkGamePersonal/'+me+'/calendar/'+y),{days:days,version:C.VERSION});});
      var next={years:ys,badges:badges,teams:teams,version:C.VERSION};if(!ps.exists||JSON.stringify(p.years)!==JSON.stringify(ys)||JSON.stringify(p.badges)!==JSON.stringify(badges)||JSON.stringify(p.teams)!==JSON.stringify(teams))tx.set(rootRef,Object.assign(next,{updatedAt:stamp()}));
      return true;
      });
      if(saved||e!==epoch)return;
    }
    error('Il reset dei traguardi è ancora in corso. Riprova tra poco.');
  }
  async function sync(force){
    if(!uid||!enabled()||!ctx.ready||!ctx.ready()||root.GJ_backup&&root.GJ_backup.restoring()||!force&&Date.now()<retryAt)return;if(syncing){again=true;return;}syncing=true;var e=epoch,success=false;
    try{var rows={},summary=[];ctx.days().forEach(function(v,d){rows[d]=v;summary.push([d,v&&v.kcal,v&&v.st&&v.st.kcal]);});summary.sort(function(a,b){return a[0].localeCompare(b[0]);});var key=JSON.stringify([uid,today(),summary,(ctx.squadre?ctx.squadre():[]).map(function(x){return x.id;})]);if(force||key!==lastHash){try{await syncPersonal(rows);}catch(err){throw contextError(err,'Salvataggio di serie e XP');}if(e!==epoch)return;lastHash=key;}available=true;retryAt=0;lastFailure='';success=true;emit();}
    catch(err){if(e!==epoch)return;retryAt=Date.now()+30000;again=false;available=false;throw err;}
    finally{if(e===epoch){syncing=false;if(success&&again){again=false;Promise.resolve().then(function(){return sync();}).catch(failure);}}}
  }
  async function action(data){
    if(!uid)error('Accedi al tuo account.');data=data||{};var me=uid,a=data.action,e=epoch,io=function(x){return ref('sparkGameMembers/'+me).set(Object.assign({enabled:enabled(),timezone:zone(),frame:member&&member.frame||'base',title:member&&member.title||''},x,{updatedAt:stamp()}));};
    if(a==='enable'||a==='disable'){await io({enabled:a==='enable'});if(e===epoch&&a==='enable'){member=Object.assign({timezone:zone(),frame:'base',title:''},member||{},{enabled:true});await sync(true);}return {ok:true};}
    if(a==='refresh'){await sync(true);emit();return {ok:true};}
    if(a==='equip'){var reward=C.REWARDS.find(function(r){return r.id===data.reward;});if(!reward||!personal||!personal.badges.includes(reward.id))error('Questo premio non è ancora sbloccato.');await io({frame:reward.frame||member&&member.frame||'base',title:reward.title});return {ok:true};}
    error('Operazione non riconosciuta.');
  }
  /* le vecchie sfide a invito non ci sono più: una rimasta aperta si annulla quando si toglie quell'amico o si elimina l'account */
  async function cancelPeer(p){
    var me=uid,q=await ref('sparkGamePersonal/'+me).collection('inbox').get({source:'server'});
    for(var s of q.docs){var v=s.data();if(v.peerUid!==p||!v.open||millis(v.until)<=Date.now())continue;var due=[v.from,v.to],b=db.batch(),i=db.batch(),zero=sdk.firestore.Timestamp.fromMillis(0);
      b.update(ref('sparkGameRounds/'+v.gameId),{status:'cancelled',updatedAt:stamp()});due.forEach(function(u){b.set(ref('sparkGameLocks/'+u),{gameId:v.gameId,until:zero});});await b.commit();
      due.forEach(function(u,n){i.set(ref('sparkGamePersonal/'+u+'/inbox/'+v.gameId),{gameId:v.gameId,from:v.from,to:v.to,peerUid:due[1-n],status:'cancelled',pending:false,open:false,until:zero,updatedAt:stamp()});});await i.commit();}
  }
  return {cancelPeer:cancelPeer,connect:connect,disconnect:disconnect,action:action,localChanged:function(){sync().catch(failure);}};
}
root.GJGameSpark={create:create,describeError:describeError,serverDiary:serverDiary,resetPersonal:resetPersonal,personalDiarySinceReset:personalDiarySinceReset};
})(typeof window!=='undefined'?window:this);

/* Personal milestones derived exclusively from recorded data. No competitive points are written. */
(function(root){'use strict';
function valid(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0;}
function evaluate(input,today,personal){
 var C=root.GJGame,days=input.days||{},dates=Object.keys(days).filter(function(d){return C.date(d)&&d<=today;}).sort(),complete=dates.filter(function(d){return C.eligible(days[d]);}),counts={},targets=input.targets||function(){return {};},sessions=(input.workouts||[]).filter(function(w){return C.date(w.date)&&w.date<=today;}),seen=new Set();
 sessions=sessions.filter(function(w){var k=w.id||w.date+'|'+w.title+'|'+(w.start||'');if(seen.has(k))return false;seen.add(k);return true;});
 var week=function(d){var n=new Date(d+'T12:00:00Z').getUTCDay();return C.add(d,-((n+6)%7));},start=week(today),rows={};
 dates.forEach(function(d){var x=days[d],t=targets(d)||{},ok=C.eligible(x),all=ok&&['protein','carbs','fat'].every(function(k){return valid(x[k]);});
 function on(k,target){return ok&&valid(x[k])&&valid(target)&&target>0&&Math.abs(x[k]-target)<=target*.1;}
 var recipe=ok&&(x.meals||[]).some(function(m){return m.recipe&&!m.adj&&!m.adjTotal;});
 rows[d]={diary:ok,macro:all,protein:on('protein',t.p),carbs:on('carbs',t.c),fat:on('fat',t.f),balanced:all&&on('protein',t.p)&&on('carbs',t.c)&&on('fat',t.f),fiber:ok&&valid(x.fiber),sleep:valid(x.sleepH)&&x.sleepH>0&&x.sleepH<=24,steps:valid(x.steps),weight:valid(x.weight)&&x.weight>0,rest:x.riposo===true&&!sessions.some(function(w){return w.date===d;}),note:typeof x.note==='string'&&x.note.trim().length>=5,recipe:recipe,weekend:ok&&[0,6].includes(new Date(d+'T12:00:00Z').getUTCDay())};
 Object.keys(rows[d]).forEach(function(k){if(rows[d][k])counts[k]=(counts[k]||0)+1;});});
 var items=[];function add(id,name,cat,current,goal,desc,symbol,blocked){items.push({id:id,name:name,category:cat,current:Math.min(current||0,goal),total:current||0,goal:goal,done:!blocked&&current>=goal,description:desc,symbol:symbol||'✦',blocked:!!blocked});}
 [[60,'Due mesi di ritmo'],[90,'Un trimestre insieme'],[180,'La forza dell’abitudine'],[365,'Un anno, un passo alla volta']].forEach(function(v){add('streak-'+v[0],v[1],'Costanza',personal.record,v[0],v[0]+' giornate consecutive di diario completo.','🔥');});
 [[50,'Cinquanta pagine'],[100,'Cento giorni raccontati'],[250,'Il tuo archivio cresce'],[500,'Cinquecento passi']].forEach(function(v){add('diary-'+v[0],v[1],'Costanza',complete.length,v[0],v[0]+' date diverse con il diario completo.','◈');});
 var groups=[['macro','Nutrizione',[1,7,30,90],['Macro in chiaro','Sette giornate complete di macro','Un mese a tutto tondo','Macro, che costanza'],'Calorie complete e tutti e tre i macro registrati.','◒'],['protein','Nutrizione',[1,7,30],['Proteine sul tuo piano','Il tuo equilibrio proteico','Trenta giorni sul tuo obiettivo'],'Giornate complete con proteine entro il 10% dell’obiettivo personale di quella data. Superarlo di più non dà vantaggi.','✧'],['carbs','Nutrizione',[7,30],['Energia sul tuo piano','Il tuo ritmo dei carboidrati'],'Giornate complete con carboidrati entro il 10% dell’obiettivo personale.','◇'],['fat','Nutrizione',[7,30],['Grassi, il tuo equilibrio','Un mese sul tuo piano'],'Giornate complete con grassi entro il 10% dell’obiettivo personale.','◐'],['balanced','Nutrizione',[1,7,30],['Tre su tre','La tua settimana in equilibrio','Il tuo mese in equilibrio'],'Tutti e tre i macro entro il 10% dei rispettivi obiettivi, con calorie complete.','◎'],['fiber','Nutrizione',[1,7,30],['Un dettaglio in più','Fibre nel diario','Il quadro si completa'],'Giornate complete con le fibre annotate: conta registrarle, non aumentarle.','❋'],['steps','Movimento',[7,30,100],['Passi in chiaro','Un mese in movimento','Cento giorni di passi'],'Giornate diverse con passi registrati, compreso zero: non serve inseguire numeri alti.','↗'],['weight','Diario',[7,30,100],['La tua linea prende forma','Trenta punti di riferimento','Uno storico che conta'],'Pesate in date diverse: conta il dato, non aumentare o perdere peso.','⌁'],['rest','Recupero',[3,12,30],['Anche riposare conta','Recupero consapevole','Spazio al recupero'],'Giornate con riposo dalla palestra confermato nel diario.','◌'],['note','Diario',[1,7,30],['Una riga per te','Sette pagine personali','Il tuo racconto'],'Note di almeno cinque caratteri in date diverse. Restano private.','✎'],['recipe','Ricette',[1,5,15,30],['Dal ricettario al piatto','La tua cucina prende vita','Quindici giornate in cucina','Un mese di ricette'],'Giornate complete con almeno una ricetta nel diario. Più porzioni non aumentano il conteggio.','◓'],['weekend','Costanza',[4,12,30],['Anche nel weekend','Weekend dopo weekend','Il diario ti accompagna'],'Giornate di sabato o domenica con il diario completo.','✶']];
 groups.forEach(function(g){var needs=['protein','carbs','fat','balanced'].includes(g[0]),available=!needs||dates.some(function(d){var t=targets(d)||{};return g[0]==='balanced'?['p','c','f'].every(function(k){return valid(t[k])&&t[k]>0;}):valid(t[{protein:'p',carbs:'c',fat:'f'}[g[0]]])&&t[{protein:'p',carbs:'c',fat:'f'}[g[0]]]>0;});g[2].forEach(function(n,i){add(g[0]+'-'+n,g[3][i],g[1],counts[g[0]],n,g[4],g[5],!available);});});
 [[1,'La prima seduta'],[10,'Dieci appuntamenti con te'],[25,'Venticinque sedute'],[50,'Cinquanta volte presente'],[100,'Un centinaio di sedute'],[250,'Una lunga storia in palestra']].forEach(function(v){add('workouts-'+v[0],v[1],'Movimento',sessions.length,v[0],'Sedute registrate nel tuo storico, senza obiettivi di durata o calorie bruciate.','◆');});
 var recipes=new Set();complete.forEach(function(d){(days[d].meals||[]).forEach(function(m){if(m.recipe&&!m.adj&&!m.adjTotal)recipes.add(m.recipe);});});[3,5,10].forEach(function(n){add('recipes-'+n,n+' ricette da scoprire','Ricette',recipes.size,n,'Ricette diverse registrate in giornate complete.','◒');});
 var weekRows=Object.keys(rows).filter(function(d){return d>=start;});var templates=[{key:'macro',name:'Scrivi tutti e tre i macro',goal:3,desc:'In 3 giorni completi.'},{key:'weight',name:'Scrivi il tuo peso',goal:4,desc:'In 4 giorni diversi.'},{key:'steps',name:'Scrivi i tuoi passi',goal:4,desc:'In 4 giorni, qualunque sia il numero.'},{key:'note',name:'Scrivi una nota',goal:2,desc:'In 2 giorni diversi: la leggi solo tu.'},{key:'recipe',name:'Mangia una tua ricetta',goal:1,desc:'In un giorno completo.'},{key:'diary',name:'Completa il diario',goal:5,desc:'In 5 giorni della settimana.'}];
 var t0=targets(today)||{};if(valid(t0.p)&&t0.p>0)templates.push({key:'protein',name:'Centra le proteine',goal:3,desc:'In 3 giorni, entro il 10% dal tuo obiettivo.'});
 var rotation=Math.floor(Date.parse(start+'T00:00:00Z')/604800000)%templates.length;var missions=[0,1,2].map(function(i){var m=templates[(rotation+i*2)%templates.length],n=weekRows.filter(function(d){return rows[d][m.key];}).length;return Object.assign({},m,{current:Math.min(n,m.goal),done:n>=m.goal});});
 return {items:items,missions:missions,weekFrom:start,weekTo:C.add(start,6),unlocked:items.filter(function(x){return x.done;}).length,counts:counts};
}
var api={evaluate:evaluate};if(typeof module==='object'&&module.exports)module.exports=api;else root.GJMilestones=api;
})(typeof window!=='undefined'?window:this);

/* A separate, opt-in friend photo. Private settings/avatar is never readable by friends. */
(function(root){'use strict';
var pattern=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
/* le foto di tutti gli amici accettati, non solo di quello aperto: un confronto deve sempre far vedere chi è chi */
function create(ctx){var uid=null,ownOff=null,viste={},enabled=false,busy=false,lastSource=null,epoch=0,stored='',known=false;
 function db(){return root.firebase&&root.firebase.firestore();}
 function stamp(){return root.firebase.firestore.FieldValue.serverTimestamp();}
 function lascia(id){if(viste[id]){viste[id].off();delete viste[id];}}
 function stop(){epoch++;if(ownOff)ownOff();ownOff=null;Object.keys(viste).forEach(lascia);uid=null;enabled=false;lastSource=null;busy=false;stored='';known=false;}
 function connect(id){if(uid===id)return;stop();uid=id;if(!id||!db())return;var current=epoch;
  ownOff=db().doc('friendAvatars/'+id).onSnapshot({includeMetadataChanges:true},function(s){if(current!==epoch||s.metadata&&s.metadata.fromCache)return;var v=s.exists?s.data():null;enabled=!!(v&&v.enabled);stored=v&&typeof v.image==='string'?v.image:'';known=true;ctx.changed();refresh();},function(){});
 }
 function guarda(id){var expected=epoch,v=viste[id]={img:null,off:function(){}};
  v.off=db().doc('friendAvatars/'+id).onSnapshot({includeMetadataChanges:true},function(s){if(expected!==epoch||viste[id]!==v||s.metadata&&s.metadata.fromCache)return;var d=s.exists?s.data():null,n=d&&d.enabled&&typeof d.image==='string'&&pattern.test(d.image)?d.image:null;if(n===v.img)return;v.img=n;ctx.changed();},function(){if(expected!==epoch||viste[id]!==v)return;v.off=function(){};if(v.img){v.img=null;ctx.changed();}});
 }
 /* ids: gli amici accettati. Chi non lo è più non si guarda più */
 function watch(ids){if(!uid||!db())return;ids=ids.slice(0,40);Object.keys(viste).forEach(function(k){if(ids.indexOf(k)<0)lascia(k);});ids.forEach(function(k){if(!viste[k])guarda(k);});}
 function image(id){var s=id===uid?ctx.own():viste[id]?viste[id].img:null;return typeof s==='string'&&pattern.test(s)?s:null;}
 function smallPhoto(source){return new Promise(function(resolve,reject){if(!source){resolve('');return;}if(!pattern.test(source)){reject(Error('La foto non è valida.'));return;}var im=new Image();im.onload=function(){var canvas=document.createElement('canvas');canvas.width=canvas.height=144;var c=canvas.getContext('2d');c.fillStyle='#231A1D';c.fillRect(0,0,144,144);var n=Math.min(im.naturalWidth,im.naturalHeight);c.drawImage(im,(im.naturalWidth-n)/2,(im.naturalHeight-n)/2,n,n,0,0,144,144);var result=canvas.toDataURL('image/jpeg',.75);if(result.length>80000)reject(Error('La foto è troppo grande.'));else resolve(result);};im.onerror=function(){reject(Error('La foto non si apre.'));};im.src=source;});}
 /* La foto del profilo è sempre visibile agli amici accettati: si pubblica da sola e si aggiorna quando cambia; scrive solo se è davvero diversa. */
 function refresh(){if(!known||busy||!uid||!db()||(ctx.ready&&!ctx.ready()))return;var source=ctx.own();if(source===lastSource)return;var current=epoch;busy=true;smallPhoto(source).catch(function(){return '';}).then(function(data){if(current!==epoch)return;lastSource=source;if(enabled&&data===stored)return;return db().doc('friendAvatars/'+uid).set({enabled:true,image:data,updatedAt:stamp()}).then(function(){if(current!==epoch)return;enabled=true;stored=data;});}).catch(function(){if(current===epoch)lastSource=null;}).then(function(){if(current===epoch)busy=false;});}
 return {connect:connect,disconnect:stop,watch:watch,image:image,refresh:refresh};
}
root.GJFriendAvatars={create:create};
})(typeof window!=='undefined'?window:this);

/* Serie, missioni, traguardi e titoli (Profilo › Percorso), e l'interruttore della sfida. La sfida è in 15a-sfida.js. */
(function(root){
'use strict';
function create(ctx){
  var C=root.GJGame,S={uid:null,profile:null,loading:false,available:true,busy:false,message:'',error:'',epoch:0,timer:null,dialog:null,opener:null,lastRefresh:0};
  var esc=ctx.esc;
  var Free=root.GJGameSpark.create(ctx,function(v){if(v.error){S.error=v.error;S.transportError=v.error;S.errorDiagnostic=v.diagnostic||null;changed();return;}if(v.available&&S.error===S.transportError){S.error='';S.transportError='';S.errorDiagnostic=null;}S.profile=v.profile;S.loading=v.loading;S.available=v.available;changed();});
  function env(){return ctx.env();}
  function today(){var p=S.profile;return C.dayAt(Date.now(),p&&p.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome');}
  function button(a,label,key,extra){return '<button type="button" class="gg-btn'+(extra==='primary'?' gg-primary':'')+'" data-game-action="'+a+'"'+(key?' data-key="'+esc(key)+'"':'')+(S.busy&&['enable','disable-confirm','refresh','equip'].includes(a)?' disabled':'')+'>'+label+'</button>';}
  function avatar(name,frame,own,uid,cls){var image=ctx.avatar&&ctx.avatar(uid);if(typeof image!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(image))image=null;return '<span class="gg-avatar gg-frame-'+esc(frame||'base')+(own?' gg-own':' gg-peer')+(cls?' '+cls:'')+'" aria-hidden="true">'+(image?'<img src="'+esc(image)+'" alt="" decoding="async">':esc(String(name||'?').slice(0,1).toUpperCase()))+'</span>';}
  function mio(cls){return avatar(ctx.name()||'Tu',S.profile&&S.profile.equipped,true,S.uid,cls);}
  function suo(uid,name,cls,cornice){return avatar(name,cornice,false,uid,cls);}
  function stats(){
    if(S.profile&&S.profile.enabled&&S.profile.ready)return S.profile.stats;
    var rows={};ctx.days().forEach(function(v,k){rows[k]=v;});return C.personal(C.reconcile({},rows,today(),true),today());
  }
  function statusMessage(){var d=S.errorDiagnostic;return S.error||S.message?'<div class="gg-message'+(S.error?' gg-error':'')+'" role="status"><span>'+esc(S.error||S.message)+'</span>'+(S.error&&d?'<div class="gg-error-actions">'+button('refresh','Riprova sincronizzazione')+'<details class="gg-error-details"><summary>Dettagli del problema</summary><dl><div><dt>Operazione</dt><dd>'+esc(d.operation)+(d.date?' · '+esc(d.date):'')+'</dd></div><div><dt>Codice</dt><dd>'+esc(d.code)+'</dd></div></dl><p>'+esc(d.detail)+'</p></details></div>':'')+'</div>':'';}

  function changed(){ctx.changed();}
  function failure(e){if(root.GJGameSpark.describeError){var d=root.GJGameSpark.describeError(e);S.errorDiagnostic=d;return d.message;}return e&&e.message||'Operazione non completata. Riprova.';}

  async function run(data){
    if(S.busy)return;S.busy=true;S.error='';S.errorDiagnostic=null;S.message='';changed();var epoch=S.epoch;
    try{await Free.action(data);if(epoch!==S.epoch)return;S.available=true;S.message=data.action==='enable'?'Sei in gara.':data.action==='equip'?'Titolo cambiato.':data.action==='disable'?'Sfida spenta.':'Aggiornato.';}
    catch(e){if(epoch===S.epoch)S.error=failure(e);}
    finally{if(epoch===S.epoch){S.busy=false;changed();}}
  }
  function disconnect(){S.epoch++;clearInterval(S.timer);closeDialog();Free.disconnect();S.uid=null;S.profile=null;S.loading=false;S.busy=false;S.error='';S.message='';S.lastRefresh=0;}
  function connect(uid){if(S.uid===uid)return;disconnect();S.uid=uid;if(!uid)return;Free.connect(uid);S.timer=setInterval(function(){if(S.uid&&env().opened)Free.localChanged();},60000);}
  function milestones(){var input=ctx.milestones?ctx.milestones():{days:Object.fromEntries(ctx.days()),workouts:[],targets:function(){return {};}};return root.GJMilestones.evaluate(input,today(),stats());}
  /* ---------- Profilo › Percorso: costanza, missioni, traguardi ---------- */
  function costanzaHTML(){
    var p=stats(),xp=Math.max(0,Math.round(p.xp||0)),b=C.levelBounds(xp),pct=Math.max(0,Math.min(100,(xp-b.from)/(b.to-b.from)*100)),titolo=livelloTitolo(p),t=today(),days=ctx.days(),g=[];for(var i=6;i>=0;i--)g.push(C.add(t,-i));
    var dire=p.todayComplete?'Oggi è fatto: la serie continua.':p.streak?'Completa il diario di oggi e diventano '+(p.streak+1)+'.':p.complete?'Completa il diario di oggi e la serie riparte.':'Completa il diario di oggi: è il primo passo.';
    return '<section class="panel pr-c pr-serie"><header class="pr-h">'+prIc('calorie','#F08A12')+'<h2>La tua costanza</h2>'+(p.record?'<span class="pr-pct">record '+p.record+'</span>':'')+'</header><p class="pr-grande"><b>'+p.streak+(p.streak===1?' giorno':' giorni')+'</b> di fila con il diario completo</p>'
      +'<div class="pr-7">'+g.map(function(d){var ok=C.eligible(days.get(d)),o=d===t,n=new Date(d+'T12:00:00Z');return '<button type="button" class="'+(ok?'is-ok':o?'is-oggi':'is-no')+'" data-game-action="open-day" data-key="'+d+'" aria-label="'+esc(n.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})+': '+(ok?'completo':o?'ancora aperto':'da completare'))+'"><small>'+n.toLocaleDateString('it-IT',{weekday:'short',timeZone:'UTC'}).charAt(0).toUpperCase()+'</small><i>'+(ok?prSvg('spunta'):Number(d.slice(-2)))+'</i></button>';}).join('')+'</div><p class="pr-frase">'+dire+'</p>'
      +'<div class="pr-livello"><b class="pr-lv" aria-hidden="true">'+b.level+'</b><div><p><b>Livello '+b.level+(titolo?' · '+esc(titolo):'')+'</b><span>'+xp.toLocaleString('it-IT')+' XP</span></p><div class="pr-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct)+'" aria-label="Avanzamento verso il livello '+(b.level+1)+'"><i style="width:'+pct.toFixed(1)+'%"></i></div><small>Ancora '+Math.max(0,b.to-xp).toLocaleString('it-IT')+' XP per il livello '+(b.level+1)+'</small></div></div>'
      +'<details class="g3-more"><summary>Come si guadagnano gli XP</summary><div class="g3-more-body"><p>Ogni giorno di diario completo vale 20 XP. Di fila valgono di più: +10% da 3 giorni, +20% da 7, +25% da 14.</p></div></details></section>';
  }
  function missioniHTML(){var m=milestones(),n=m.missions.filter(function(x){return x.done;}).length;return '<section class="panel pr-c pr-miss"><header class="pr-h">'+prIc('missioni','#1FA55A')+'<h2>Missioni</h2><span class="pr-pct">'+n+' di '+m.missions.length+'</span></header><ul class="pr-ml">'+m.missions.map(function(x){return '<li class="'+(x.done?'is-fatta':'')+'"><span class="pr-anello" style="--p:'+Math.round(Math.min(1,x.current/x.goal)*100)+'" aria-hidden="true"><b>'+(x.done?prSvg('spunta'):x.current+'/'+x.goal)+'</b></span><div><b>'+esc(x.name)+'</b><small>'+esc(x.desc)+'</small></div></li>';}).join('')+'</ul><p class="pr-frase">Valgono fino a domenica: lunedì ne arrivano tre nuove.</p></section>';}
  function quanti(m){var owned=S.profile&&S.profile.badges||[];return {got:m.unlocked+owned.length,tot:m.items.length+C.REWARDS.length,owned:owned};}
  function mancaTesto(x){var n=Math.max(0,x.goal-x.total),f=root.GJBadge.F[root.GJBadge.chi(x)]||[];return (n===1?'Ne manca 1':'Ne mancano '+n)+(f[3]?' '+(n===1?f[3]:f[4]):'');}
  function prossimo(m){return m.items.filter(function(x){return !x.done&&!x.blocked;}).sort(function(a,b){return b.current/b.goal-a.current/a.goal||a.goal-b.goal;})[0];}
  function medaglia(x){return '<button type="button" class="mz-b'+(x.done?' is-on':'')+'" data-game-action="milestone" data-key="'+x.id+'" aria-label="'+esc(x.name+(x.done?': raggiunto':x.blocked?': serve un obiettivo nel piano':': '+x.current+' di '+x.goal))+'">'+root.GJBadge.coin(x)+'<b>'+esc(x.name)+'</b></button>';}
  function traguardiHTML(){
    var m=milestones(),q=quanti(m),fatti=m.items.filter(function(x){return x.done;}).sort(function(a,b){return b.goal-a.goal;}),visti={},scelti=[],x=prossimo(m);
    fatti.forEach(function(y){var k=root.GJBadge.chi(y);if(scelti.length<4&&!visti[k]){visti[k]=1;scelti.push(y);}});
    return '<section class="panel pr-c pr-trag"><header class="pr-h">'+prIc('coppa','#D69A00')+'<h2>Traguardi</h2><span class="pr-pct">'+q.got+' di '+q.tot+'</span></header>'
      +(x?'<button type="button" class="pr-pross" data-game-action="milestone" data-key="'+x.id+'">'+root.GJBadge.coin(x)+'<span><small>Il prossimo</small><b>'+esc(x.name)+'</b><em>'+mancaTesto(x)+'</em></span><u aria-hidden="true">›</u></button>':'')
      +(scelti.length?'<div class="mz-fila">'+scelti.map(medaglia).join('')+'</div>':'<p class="pr-frase">Il primo arriva con il primo giorno di diario completo.</p>')
      +'<button type="button" class="btn ghost" data-game-action="rewards">Vedi tutti i traguardi</button></section>';
  }
  function percorso(){return [costanzaHTML(),missioniHTML(),traguardiHTML()];}
  /* la collezione: una riga per ogni cosa che si conta, con tutte le sue medaglie in fila. Si vede subito a che punto si è */
  function collectionHTML(){
    var B=root.GJBadge,m=milestones(),q=quanti(m),per={};m.items.forEach(function(x){var k=B.chi(x);(per[k]||(per[k]=[])).push(x);});
    return '<div class="mz-testa"><p><b>'+q.got+'</b> traguardi su '+q.tot+'</p><div class="pr-barra"><i style="width:'+(q.tot?Math.round(q.got/q.tot*100):0)+'%"></i></div></div>'+B.GRUPPI.map(function(G){var righe=G[1].filter(function(k){return per[k];});return righe.length?'<section class="mz-gruppo"><h3>'+G[0]+'</h3>'+righe.map(function(k){
      var L=per[k].slice().sort(function(a,b){return a.goal-b.goal;}),f=B.F[k],dopo=L.find(function(x){return !x.done;}),bl=L[0].blocked;
      return '<div class="mz-fam" style="--c:'+f[0]+'"><div class="mz-dice"><p><b>'+f[2]+'</b><small>'+(bl?'Serve un obiettivo nel piano.':dopo?mancaTesto(dopo)+' per la prossima.':'Tutte raggiunte.')+'</small></p><strong>'+(bl?'—':L[0].total.toLocaleString('it-IT'))+'</strong></div><div class="mz-fila is-'+L.length+'">'+L.map(medaglia).join('')+'</div></div>';}).join('')+'</section>':'';}).join('')
      +'<section class="mz-gruppo"><h3>Titoli per le sfide</h3><p class="mz-nota">Il titolo che scegli compare accanto al tuo nome quando giochi con un amico.</p>'+rewardCards()+'</section>';
  }
  function showMilestone(id){var B=root.GJBadge,m=milestones().items.find(function(x){return x.id===id;});if(!m)return;var f=B.F[B.chi(m)]||[],pct=Math.min(100,Math.round(m.current/m.goal*100));dialog(m.name,'<div class="mz-det" style="--c:'+f[0]+'">'+B.coin(m,{size:'lg'})+'<p class="mz-stato"><b>'+(m.blocked?'Serve un obiettivo nel piano':m.done?'Raggiunto':m.current+' di '+m.goal)+'</b></p>'+(m.done||m.blocked?'':'<div class="pr-barra"><i style="width:'+pct+'%"></i></div>')+'<p>'+(m.blocked?'Imposta calorie e macro: da quel giorno comincia a contare.':m.done?f[2]+': ne hai '+m.total.toLocaleString('it-IT')+'.':mancaTesto(m)+'. '+f[2]+'.')+(f[5]&&!m.blocked?' '+f[5]:'')+'</p></div>');}
  function rewardCards(){var B=root.GJBadge,owned=S.profile&&S.profile.badges||[],q=stats();return '<div class="mz-fila mz-titoli">'+C.REWARDS.map(function(r){var yes=owned.includes(r.id),x={id:r.id,reward:true,at:r.at,done:yes,goal:r.at||1,current:r.at?Math.min(q.record,r.at):0};return '<button type="button" class="mz-b'+(yes?' is-on':'')+'" data-game-action="reward" data-key="'+r.id+'" aria-label="'+esc(r.title+(yes?': sbloccato':': da sbloccare'))+'">'+B.coin(x)+'<b>'+esc(r.title)+'</b></button>';}).join('')+'</div>';}

  function attivo(){return !(S.profile&&!S.profile.enabled);}
  function settingsHTML(){var on=attivo();return '<section class="ax-c gg-settings"><header>'+prIc('coppa','#D69A00')+'<h3>Sfida della settimana</h3></header>'+statusMessage()+'<div class="ax-righe"><label class="ax-r"><span><b>Sono in gara</b><small>Parte da sola ogni lunedì: non c’è niente da accettare</small></span><input type="checkbox" role="switch" data-game-switch'+(on?' checked':'')+(S.busy||!S.profile?' disabled':'')+'></label></div><p class="ax-nota">I punti vengono da calorie, passi e allenamenti che mostri qui sopra. Quello che nascondi non conta.</p><div class="ax-az"><button type="button" class="gg-btn" data-sfida="regole">Come funziona</button></div></section>';}
  function closeDialog(){var d=S.dialog,opener=S.opener;S.dialog=null;S.opener=null;document.documentElement.classList.remove('gj-game-modal-open');if(!d)return;if(d.open)d.close();d.remove();if(opener&&opener.isConnected)opener.focus({preventScroll:true});}
  function dialog(title,content){var opener=document.activeElement;closeDialog();S.opener=opener;var el=document.createElement('dialog');el.id='gj-game-dialog';el.className='gg-dialog';el.setAttribute('aria-labelledby','gj-game-dialog-title');el.innerHTML='<div class="gg-dialog-layout"><header><h2 id="gj-game-dialog-title" tabindex="-1">'+esc(title)+'</h2><button type="button" data-game-action="close" aria-label="Chiudi finestra">×</button></header><div class="gg-dialog-body">'+content+'</div></div>';tingi(el,opener);document.body.appendChild(el);S.dialog=el;el.addEventListener('cancel',function(e){e.preventDefault();closeDialog();});el.addEventListener('close',function(){if(S.dialog===el)closeDialog();});el.addEventListener('click',function(e){if(e.target===el){var r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});try{el.showModal();document.documentElement.classList.add('gj-game-modal-open');el.querySelector('header button').focus({preventScroll:true});}catch(e){closeDialog();throw e;}}

  function showReward(id){var B=root.GJBadge,r=C.REWARDS.find(function(x){return x.id===id;});if(!r)return;var owned=S.profile&&S.profile.badges&&S.profile.badges.includes(id),q=stats(),come=r.at?r.at===1?'Con il primo giorno di diario completo.':'Con '+r.at+' giorni di diario completo di fila.':r.id==='team'?'Riuscendo in una missione insieme a un amico.':'Ripartendo con 3 giorni di fila dopo una pausa.';dialog(r.title,'<div class="mz-det">'+B.coin({id:r.id,reward:true,at:r.at,done:owned,goal:r.at||1,current:r.at?Math.min(q.record,r.at):0},{size:'lg'})+'<p class="mz-stato"><b>'+(owned?'Sbloccato':'Da sbloccare')+'</b></p><p>'+come+(r.frame?' Porta anche una cornice per la foto.':'')+'</p>'+(owned?S.profile&&S.profile.title===r.title?'<p class="mz-usato">'+prSvg('spunta')+'È il titolo accanto al tuo nome</p>':button('equip','Mettilo accanto al mio nome',id,'primary'):'')+'</div>');}
  function partecipa(si){return run(si?{action:'enable'}:{action:'disable'});}
  document.addEventListener('change',function(ev){
    if(!ev.target.matches('#tab-amici [data-game-switch]'))return;
    if(ev.target.checked){partecipa(true);return;}
    ev.target.checked=true;dialog('Esci dalla gara?','<p>I tuoi amici non ti vedranno più nella sfida. Diario, confronto e albo d’oro restano come sono.</p><div class="gg-actions">'+button('disable-confirm','Sì, esco',null,'primary')+button('close','Resto in gara')+'</div>');
  });
  document.addEventListener('click',function(ev){var b=ev.target.closest('#tab-amici [data-game-action], #tab-dati [data-game-action], #gj-game-dialog [data-game-action]');if(!b)return;var a=b.dataset.gameAction,k=b.dataset.key;if(a==='close'){closeDialog();return;}if(a==='rewards'){dialog('Traguardi',collectionHTML());return;}if(a==='milestone'){showMilestone(k);return;}if(a==='reward'){showReward(k);return;}if(a==='open-day'){closeDialog();ctx.openDay(k);return;}
    if(a==='disable-confirm'){closeDialog();partecipa(false);return;}if(a==='equip'){closeDialog();run({action:'equip',reward:k});return;}if(a==='refresh'){run({action:'refresh'});return;}
  });
  return {stats:stats,milestones:milestones,owned:function(){return S.profile&&S.profile.badges||[];},collection:function(){dialog('Traguardi',collectionHTML());},percorso:percorso,milestone:showMilestone,leave:closeDialog,finestra:dialog,mio:mio,suo:suo,attivo:attivo,partecipa:partecipa,settingsHTML:settingsHTML,connect:connect,disconnect:disconnect,localChanged:function(){Free.localChanged();},cancelPeer:function(p){return Free.cancelPeer(p);},refresh:function(){if(S.uid&&attivo()&&!S.busy&&env().opened&&Date.now()-S.lastRefresh>30000){S.lastRefresh=Date.now();Free.action({action:'refresh'}).catch(function(e){S.error=failure(e);changed();});}}};
}
root.GJGameUI={create:create};
})(typeof window!=='undefined'?window:this);





(function(root){
'use strict';
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function snapshot(E,date){
 var goal=E&&E.plan&&E.plan.version&&E.plan.version.goal||{},f=E&&E.forecast,phase=['cut','surplus','mantenimento'].indexOf(goal.phase)>=0?goal.phase:'none';
 var out={asOf:date,phase:phase,status:'unavailable',target:typeof goal.goalWeight==='number'&&isFinite(goal.goalWeight)&&goal.goalWeight>0?goal.goalWeight:null,arrival:null,from:null,to:null,far:false};
 if(!E||E.status==='nessun_piano'||phase==='none'){out.status='no_plan';return out;}
 if(!f||f.none)return out;
 if(f.maint){out.status='maintenance';return out;}
 if(f.done){out.status='reached';return out;}
 if(f.plan&&validDate(f.plan.central)){out.status='estimated';out.arrival=f.plan.central;out.from=validDate(f.plan.from)?f.plan.from:null;out.to=validDate(f.plan.to)?f.plan.to:null;out.far=!!f.plan.far;}
 return out;
}
function view(g){
 if(!g||!validDate(g.asOf))return {title:'Non disponibile',sub:'La previsione non è ancora stata condivisa per questo giorno.'};
 var label=g.phase==='cut'?'Dimagrimento':g.phase==='surplus'?'Aumento di peso':g.phase==='mantenimento'?'Mantenimento':'';
 var kg=typeof g.target==='number'&&g.target>0&&isFinite(g.target)?g.target.toLocaleString('it-IT',{maximumFractionDigits:1,minimumFractionDigits:1})+' kg':null;
 var goal=label+(kg?' · '+kg:'');
 if(g.status==='maintenance')return {title:'Mantenimento',sub:'Stabilità del peso: nessuna data di arrivo.'};
 if(g.status==='reached')return {title:'Obiettivo raggiunto',sub:goal+' · secondo la stima del modello'};
 if(g.status==='no_plan')return {title:'Nessun obiettivo',sub:'Nessun percorso attivo in questa data.'};
 if(g.status!=='estimated'||!validDate(g.arrival))return {title:'Data non stimabile',sub:goal||'Servono un piano e dati sufficienti.'};
 var fmt=function(d){return new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});};
 return {title:fmt(g.arrival),sub:goal+' · seguendo il piano',range:validDate(g.from)&&validDate(g.to)?fmt(g.from)+' - '+fmt(g.to):'',far:!!g.far};
}
var api={snapshot:snapshot,view:view,validDate:validDate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GJFriendGoals=api;
})(typeof window!=='undefined'?window:this);

/* Social data uses separate Firestore paths; the private users/{uid} archive is untouched. */
function bindFriends() {
  var F={uid:null,profile:null,config:null,links:[],blocks:[],selected:null,period:'today',date:null,view:'list',remote:null,error:'',message:'',busy:false,ready:false,opened:false,unsub:[],peerUnsub:null,epoch:0,publishHash:'',timer:0,publishing:false,interacting:false,gameQueued:false,renderQueued:false};
  var FD=window.GJFriendData, fs=null, auth=null;
  var Photos=window.GJFriendAvatars.create({own:function(){return state.avatarUid===F.uid?state.avatar:null;},ready:function(){return !!F.uid&&state.avatarUid===F.uid;},changed:function(){sfidaCambiata();if(F.opened)refreshAvatars();}});
  function pronto(){return !!loaded2.days&&!!window.GJ_user&&GJ_user.uid===F.uid&&!!window.GJ_sync&&GJ_sync.serverOk()&&!GJ_sync.status().pending;}
  var Games=window.GJGameUI.create({esc:esc,env:function(){return {uid:F.uid,opened:F.opened};},days:function(){return state.days;},avatar:function(uid){return Photos.image(uid);},milestones:function(){return {days:Object.fromEntries(Array.from(state.days.entries()).map(function(x){return [x[0],typeof recipeReconciledView==='function'?recipeReconciledView(x[1]).day:x[1]];})),workouts:Array.from((state.workouts||new Map()).values()),targets:function(d){return typeof dayTarget==='function'?dayTarget(d):{};}};},ready:pronto,squadre:function(){return Sfida?Sfida.squadre():[];},name:function(){return F.profile&&F.profile.nickname||'Tu';},changed:function(){sfidaCambiata();if(state.tab==='dati')renderProfileIdentity();},openDay:function(date){if(window.openDayForm)window.openDayForm(date);}});
  /* la sfida della settimana (15a-sfida.js): quello che le serve di questa pagina */
  var GIOCO=['calories','steps','workouts'];
  function daMostrare(){var p=Object.assign({},condiviso().prefs);if(!GIOCO.some(function(k){return p[k];}))['calories','macros','steps','workouts'].forEach(function(k){p[k]=true;});return p;}
  /* che cosa vedono gli amici (o vedrebbero, accendendolo adesso): proprio quello, niente di più */
  function cosaMostro(){var p=daMostrare(),n={calories:'calorie',macros:'macro',steps:'passi',workouts:'allenamenti',weight:'peso'},l=Object.keys(n).filter(function(k){return p[k];}).map(function(k){return n[k];});return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]||'';}
  Sfida=creaSfida({
    fs:function(){return fs;},amici:function(){return friendList().map(function(x){return {uid:relationPeer(x),nome:relationName(x)};});},nome:function(){return F.profile&&F.profile.nickname||S().name||'Tu';},
    mostro:function(){var c=F.config;return c&&c.enabled&&GIOCO.some(function(k){return c.prefs[k];})?{calories:!!c.prefs.calories,steps:!!c.prefs.steps,workouts:!!c.prefs.workouts}:null;},revisione:function(){return F.config&&F.config.revision;},
    giornate:giornate,partecipo:function(){return Games.attivo();},pronto:function(){return !!F.uid&&pronto();},
    mio:Games.mio,suo:Games.suo,finestra:Games.finestra,chiudi:Games.leave,cambiato:function(){sfidaCambiata();},
    vai:function(){show('amici');setFriendsView('games',false,true);scrollTo(0,0);},impostazioni:function(){setFriendsView('settings',true,true);},avvisa:function(t){F.message=t;note();},partecipa:function(si){Games.partecipa(si);},
    cosa:cosaMostro,
    /* accende «Mostra i miei dati» con quello che serve per giocare, e lo salva: lo stesso interruttore delle impostazioni */
    accendiDati:function(){F.bozza={enabled:true,prefs:daMostrare()};salvaCondiviso();},
    spinta:function(u){var s=F.cheerSent[u];return F.cheerOff?'':s&&Date.now()-s.at<10*60000?'<em class="sfd-spinta">Spinta mandata</em>':'<button type="button" class="gg-btn sfd-spinta" data-friend-action="spinta" data-key="'+esc(u)+'"'+(F.busy?' disabled':'')+'>Manda una spinta</button>';}
  });
  /* i propri giorni con la forma che hanno per gli amici, e con le sole voci chieste. Gli allenamenti si dividono prima per data: così un anno
     intero non li scorre tutti ogni giorno */
  function giornate(p){var D=engineD(),E=state.E,t=todayStr(),W={};(D.workouts||[]).forEach(function(w){(W[w.date]=W[w.date]||[]).push(w);});return function(d){return FD.makeDay(Object.assign({},D,{workouts:W[d]||[]}),E,p,d,t,GJM);};}
  function possoPubblicare(){return !(!F.uid||!window.GJ_user||GJ_user.uid!==F.uid||!liveProfile()||!loaded2.days||!loaded2.piano||!loaded2.workouts||!window.GJ_sync||!GJ_sync.serverOk()||GJ_sync.status().pending);}
  function amiciTutti(){return friendList().map(function(x){return {uid:relationPeer(x),nome:relationName(x)};});}
  /* Confronto › Mese e Anno (15c-mesi-in-due.js): quello che gli serve di questa pagina */
  Mesi=creaMesi({
    fs:function(){return fs;},anno:function(){return F.period==='year';},amici:amiciTutti,amico:function(){return amiciTutti().filter(function(x){return x.uid===F.selected;})[0]||null;},cfg:function(){return F.remote&&F.remote.config||null;},
    mia:function(){return F.config;},mostro:function(){return !!(F.config&&F.config.enabled);},nome:function(){return F.profile&&F.profile.nickname||S().name||'Io';},giornate:giornate,posso:possoPubblicare,aspetta:function(){return Sfida.prima();},cosa:cosaMostro,mio:Games.mio,suo:Games.suo,finestra:Games.finestra,chiudi:Games.leave,
    cambiato:function(){if(F.opened)refreshComparison();},rifai:function(){render();},rileggi:function(){if(F.selected)subscribePeer(F.selected);},avvisa:function(t){F.message=t;note();},
    giorno:function(d){F.period='today';setComparisonDate(d);suPagina();},periodo:function(p){F.period=p;render();suPagina();},vai:function(){F.period='month';show('amici');setFriendsView('list',false,true);if(F.selected)subscribePeer(F.selected);render();scrollTo(0,0);},
    condividi:function(t){var u=location.origin+location.pathname,di=function(x){F.message=x;note();};if(navigator.share){navigator.share({title:'GymJourney',text:t,url:u}).catch(function(){});return;}if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t+'\n'+u).then(function(){di('Messaggio copiato: incollalo nella chat che preferisci.');},function(){di(t);});else di(t);},
    scheda:fzScheda,freccia:fzFreccia,nav:fzNav,giu:function(){return FZ_GIU;},fondo:fzFondo,
    nuovaRevisione:function(){var c=F.config;if(!c)return Promise.resolve();return saveSharing({enabled:!!c.enabled,prefs:c.prefs}).then(function(){render();},function(e){F.error=report(e);note();throw e;});},
    cancellaPrima:function(d){return fs.collection('friendShares/'+F.uid+'/days').where('date','<',d).limit(300).get({source:'server'}).then(function(q){if(!q.docs.length)return;var b=fs.batch();q.docs.forEach(function(x){b.delete(x.ref);});return b.commit();});},
    scrivi:function(L,rev){var b=fs.batch();L.forEach(function(r){b.set(fs.doc('friendShares/'+F.uid+'/days/'+r.date),Object.assign({},r,{revision:rev,updatedAt:stamp()}));});return b.commit();},avvisaAmici:function(){return rootRef().update({updatedAt:stamp()});}
  });
  /* si torna in cima al confronto: da un calendario lungo si finirebbe a metà della pagina nuova */
  function suPagina(){var e=$('#friend-comparison');if(e&&e.getBoundingClientRect().top<0)e.scrollIntoView({block:'start'});}
  /* un dato della sfida è cambiato: si ridisegna una volta sola, anche se ne arrivano tanti insieme */
  var sfidaT=0;function sfidaCambiata(){if(sfidaT)return;sfidaT=setTimeout(function(){sfidaT=0;Sfida.aggiorna();updateRequestBadge();if(F.opened)refreshGamePanel();Sfida.riga();Sfida.popup();Mesi.popup();},60);}
  try{window.GJGameAPI=Games;}catch(e){}
  var emptyPrefs=function(){return {calories:false,macros:false,steps:false,workouts:false,weight:false,goals:true};};
  /* l'obiettivo è sempre condiviso: una vecchia impostazione che lo escludeva si riscrive da sola (stessa revisione, gli altri dati non cambiano) */
  function fixGoalPref(s){var c=s.data();if(!c||!c.prefs||c.prefs.goals!==false||s.metadata.hasPendingWrites||F.fixingGoal)return;F.fixingGoal=true;F.config=Object.assign({},c,{prefs:Object.assign({},c.prefs,{goals:true})});
    rootRef().set({enabled:!!c.enabled,prefs:F.config.prefs,revision:c.revision,nickname:c.nickname,updatedAt:stamp()}).catch(function(){}).then(function(){F.fixingGoal=false;});}
  function defaults(){return {enabled:false,prefs:emptyPrefs(),revision:'initial-not-shared',nickname:F.profile?F.profile.nickname:'Utente'};}
  function stamp(){return firebase.firestore.FieldValue.serverTimestamp();}
  function randomCode(){var b=new Uint8Array(12);crypto.getRandomValues(b);return Array.from(b,function(x){return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[x%32];}).join('');}
  function fmtCode(x){return x?x.match(/.{1,4}/g).join('–'):'';}
  /* F1 · invito: apre la condivisione del telefono (WhatsApp, Instagram…) con codice e link; altrimenti copia il messaggio */
  function inviteButton(t){return F.profile&&F.profile.code?'<button type="button" class="btn fit small friends-invite" data-friend-action="invite"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"/></svg>'+t+'</button>':'';}
  function inviteText(){return 'Ti va di seguire insieme il percorso in palestra? Su GymJourney aggiungimi con il mio codice amico: '+fmtCode(F.profile.code);}
  function invite(){
    if(!F.profile||!F.profile.code)return;var url=location.origin+location.pathname,text=inviteText();
    if(navigator.share){navigator.share({title:'GymJourney',text:text,url:url}).catch(function(){});return;}
    var all=text+'\n'+url;
    if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(all).then(function(){F.message='Invito copiato: incollalo nella chat che preferisci.';note();},function(){F.message=all;note();});
    else{F.message=all;note();}
  }
  /* incoraggiamenti: una frase già pronta per volta, solo fra amici accettati (friendCheers/{a chi}/from/{da chi}) */
  var FRASI={bravo:'Ottimo lavoro!',forza:'Forza, ci sei quasi!',costanza:'Che costanza!',record:'Che allenamento!',riposo:'Riposati, te lo meriti',insieme:'Avanti così, insieme'};
  F.cheers=[];F.cheerSent={};F.cheerOff=false;
  function quando(ms){var m=Math.max(0,Math.round((Date.now()-ms)/60000));return m<2?'adesso':m<60?m+' minuti fa':m<1440?Math.round(m/60)+(Math.round(m/60)===1?' ora fa':' ore fa'):m<2880?'ieri':Math.round(m/1440)+' giorni fa';}
  function cheersHTML(){
    var nomi={};friendList().forEach(function(x){nomi[relationPeer(x)]=relationName(x);});
    var L=F.cheers.filter(function(c){return nomi[c.uid]&&FRASI[c.k];});if(!L.length)return '';
    return '<div class="friends-cheers" role="status">'+L.map(function(c){return '<div class="friends-person-row"><div class="friends-person"><span class="friends-avatar">'+faAvatar(c.uid,nomi[c.uid])+'</span><div><b>'+FRASI[c.k]+'</b><small>'+esc(nomi[c.uid])+' · '+quando(c.at)+'</small></div></div><div class="friends-actions">'+actionButton('cheer-ok','Grazie!',c.uid)+'</div></div>';}).join('')+'</div>';
  }
  function cheerSendHTML(short){
    if(F.cheerOff)return '';var ora=F.cheerSent[F.selected];
    return '<details class="more friends-cheer-send" data-ib-keep><summary>'+(ora?'Mandato a '+esc(short)+': «'+FRASI[ora.k]+'»':'Incoraggia '+esc(short))+'</summary><div class="in"><div class="mis-chips">'+Object.keys(FRASI).map(function(k){return '<button type="button" data-friend-action="cheer" data-key="'+k+'"'+(F.busy?' disabled':'')+'>'+FRASI[k]+'</button>';}).join('')+'</div></div></details>';
  }
  async function cheer(k,a){
    var u=a||F.selected,s=F.cheerSent[u];if(!u||!FRASI[k])return;
    if(s&&Date.now()-s.at<10*60000)problem('Ne hai appena mandato uno: aspetta qualche minuto.');
    try{await fs.doc('friendCheers/'+u+'/from/'+F.uid).set({k:k,at:stamp()});F.cheerSent[u]={k:k,at:Date.now()};F.message=a?'Spinta mandata.':'Incoraggiamento inviato.';}
    catch(e){if(/permission-denied/.test(e&&e.code||'')){
      /* o ne ha già ricevuto uno da poco (mandato da un altro dispositivo), o le regole nuove non sono ancora pubblicate */
      var prima=await fs.doc('friendCheers/'+u+'/from/'+F.uid).get({source:'server'}).then(function(x){return x.exists;},function(){return false;});
      if(prima)problem('Ne hai mandato uno da poco: aspetta qualche minuto.');F.cheerOff=true;problem('Gli incoraggiamenti non sono ancora attivi: riprova dopo il prossimo aggiornamento.');}throw e;}
  }
  function relationPeer(x){return x.from===F.uid?x.to:x.from;}
  function relationName(x){return x.from===F.uid?x.toName:x.fromName;}
  function incomingRequests(){return F.links.filter(function(x){return x.status==='pending'&&x.to===F.uid&&F.blocks.indexOf(x.from)<0;});}
  function refreshGamePanel(){
    if(!F.opened)return;if(F.interacting){F.gameQueued=true;return;}
    var p=$('#friend-game-content'),s=$('#friends-settings-panel .gg-settings'),html=p?sfideHTML():'';
    if(p&&p._gjHTML!==html){p._gjHTML=html;p.innerHTML=html;}if(p&&F.view==='games')Sfida.guardata();
    if(s){var h=Games.settingsHTML();if(s._gjHTML!==h){s.outerHTML=h;var next=$('#friends-settings-panel .gg-settings');if(next)next._gjHTML=h;}}
  }
  /* senza amici o senza rete la pagina c'è lo stesso: si gioca contro la propria settimana prima */
  function sfideHTML(){return '<div class="gg-root">'+cheersHTML()+Sfida.pagina()+'<button type="button" class="sf-link" data-go-percorso>Serie, livello e traguardi sono in Profilo, alla voce Percorso <span aria-hidden="true">›</span></button></div>';}
  function releaseInteraction(){setTimeout(function(){F.interacting=false;var full=F.renderQueued,game=F.gameQueued;F.renderQueued=F.gameQueued=false;if(full)render();else if(game)refreshGamePanel();},0);}
  document.addEventListener('pointerdown',function(e){if(e.target.closest('#tab-amici'))F.interacting=true;},true);
  document.addEventListener('pointerup',releaseInteraction,true);document.addEventListener('pointercancel',releaseInteraction,true);if(window.addEventListener)window.addEventListener('blur',releaseInteraction);
  var lastRequestCount=null;
  function updateRequestBadge(){
    var amici=F.uid?friendList().map(relationPeer):[],ch=F.cheers.filter(function(c){return amici.indexOf(c.uid)>=0;}).length,count=F.uid?incomingRequests().length:0,fine=F.uid&&Sfida.daVedere()?1:0,tab=$('.tab[data-tab="amici"]'),badge=$('#friend-request-badge'),status=$('#friend-request-status');
    var message=count===1?'1 richiesta da gestire':count+' richieste da gestire',sfida=fine?'una sfida finita':'';
    var tutto=count+ch+fine;if(badge){badge.textContent=tutto>99?'99+':tutto?String(tutto):'';badge.hidden=tutto===0;}
    var dentro=count+fine,innerBadge=$('#friends-view-requests');if(innerBadge){innerBadge.textContent=dentro>99?'99+':dentro?String(dentro):'';innerBadge.hidden=dentro===0;}
    var listTab=$('#friends-tab-games'),di=[count?message:'',sfida].filter(Boolean).join(', ');if(listTab)listTab.setAttribute('aria-label',di?'Sfide, '+di:'Sfide');
    var dice=[count?message:'',sfida,ch?(ch===1?'1 incoraggiamento':ch+' incoraggiamenti'):''].filter(Boolean).join(', ');
    if(tab){tab.setAttribute('aria-label',dice?'Amici '+(tutto>99?'99+':tutto)+': '+dice:'Amici');tab.setAttribute('title',dice||'Amici');}
    if(status&&lastRequestCount!==count)status.textContent=count?message+'.':F.uid&&lastRequestCount>0?'Nessuna richiesta da gestire.':'';
    lastRequestCount=count;
  }
  function friendList(){var seen={};return F.links.filter(function(x){var p=relationPeer(x);if(x.status!=='accepted'||F.blocks.indexOf(p)>=0||seen[p])return false;seen[p]=true;return true;});}
  function report(e){var code=String(e&&e.code||'');return /permission-denied/.test(code)?'Il servizio non ha autorizzato questa operazione. Riprova; se il problema persiste, è necessaria una verifica tecnica.':/unavailable|network|offline|timeout/.test(code)?'Connessione non disponibile. Riprova online.':e&&e.userMessage||'Operazione non completata. Riprova.';}
  function problem(s){var e=new Error(s);e.userMessage=s;throw e;}
  function note(){var n=$('#friends-status');if(n){n.textContent=F.error||F.message;n.classList.toggle('is-error',!!F.error);}}
  function actionButton(a,t,x){return '<button type="button" class="btn '+(a==='accept'||a==='activate'?'':'ghost ')+'fit small" data-friend-action="'+a+'"'+(x?' data-key="'+esc(x)+'"':'')+(F.busy?' disabled':'')+'>'+t+'</button>';}
  function rootRef(){return fs.doc('friendShares/'+F.uid);}
  function profileRef(){return fs.doc('socialProfiles/'+F.uid);}
  function safeName(v){return String(v||'').trim().slice(0,40);}
  function liveProfile(){return F.profile&&F.config;}
  function panelsHTML(list,settings,games){
    return '<div id="friends-games-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-games"'+(F.view!=='games'?' hidden':'')+'>'+(games||list)+'</div><div id="friends-list-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-list"'+(F.view!=='list'?' hidden':'')+'>'+list+'</div><div id="friends-settings-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-settings"'+(F.view!=='settings'?' hidden':'')+'>'+settings+'</div>';
  }
  function setFriendsView(view,focus,animate){
    F.view=['games','list','settings'].indexOf(view)>=0?view:'list';
    document.querySelectorAll('#tab-amici [data-friends-view]').forEach(function(b){var active=b.dataset.friendsView===F.view;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;if(active&&focus)b.focus({preventScroll:true});});
    ['games','list','settings'].forEach(function(v){var p=$('#friends-'+v+'-panel');if(p){p.hidden=v!==F.view;p.classList.remove('friends-pane-enter');if(v===F.view&&animate){void p.offsetWidth;p.classList.add('friends-pane-enter');}}});if(F.view==='games'&&F.opened&&F.uid)Sfida.guardata();
  }
  function fillPanels(list,settings,games){var box=$('#friends-body');box.innerHTML=panelsHTML(list,settings,games);setFriendsView(F.view);note();}
  function render(){
    if(F.interacting){F.renderQueued=true;return;}
    updateRequestBadge();
    var box=$('#friends-body');if(!box)return;
    if(!F.uid){var login='<div class="friends-empty"><b>Amici ti aspetta nel tuo account</b><p>Entra con il tuo account per aggiungere amici e scegliere cosa condividere.</p></div>';fillPanels(login,login);return;}
    if(!F.ready){var loading='<div class="friends-empty">Caricamento della sezione Amici…</div>';fillPanels(loading,loading);return;}
    if(!F.profile){fillPanels(fzSoli('Crea il tuo codice e aggiungi il primo: poi vedete calorie, passi e obiettivi uno accanto all’altro.','<button type="button" class="btn fit small" data-friends-view-go="settings">Aggiungi il tuo primo amico</button>'),'<div class="friends-onboarding">'+prIc('amici')+'<h2>Aggiungi i tuoi amici</h2><p>Scegli il nome che leggeranno. I tuoi dati restano nascosti finché non decidi tu.</p><label class="f"><span>Il tuo nome</span><input id="friend-nickname" maxlength="40" value="'+esc(safeName(S().name)||'Utente')+'" autocomplete="nickname"></label>'+actionButton('activate','Crea il mio codice')+'</div>');return;}
    var cfg=F.config||defaults(),friends=friendList(),incoming=incomingRequests(),outgoing=F.links.filter(function(x){return x.status==='pending'&&x.from===F.uid;});
    var h=impostazioniHTML(cfg,friends);
    var requests='';if(incoming.length||outgoing.length){requests+='<div class="friends-requests"><h3>Richieste</h3>';incoming.forEach(function(x){requests+='<div class="friends-person-row"><div class="friends-person"><span class="friends-avatar">'+esc(x.fromName.slice(0,1).toUpperCase())+'</span><div><b>'+esc(x.fromName)+'</b><small>Vuole aggiungerti agli amici</small></div></div><div class="friends-actions">'+actionButton('accept','Accetta',x.id)+actionButton('decline','Rifiuta',x.id)+'</div></div>';});outgoing.forEach(function(x){requests+='<div class="friends-person-row"><div><b>'+esc(x.toName)+'</b><small>Richiesta inviata · in attesa</small></div>'+actionButton('decline','Annulla',x.id)+'</div>';});requests+='</div>';}
    var list=friends.length?cheersHTML()+'<div id="friend-comparison">'+comparisonHTML()+'</div>':fzSoli('Manda un invito con il tuo codice: appena un amico accetta, vi vedete uno accanto all’altro.',inviteButton('Invita un amico')+'<button type="button" class="btn ghost fit small" data-friends-view-go="settings">Ho un codice</button>');
    tenendo(function(){fillPanels(requests+list,h,requests+'<div id="friend-game-content">'+sfideHTML()+'</div>');var gp=$('#friend-game-content');if(gp)gp._gjHTML=sfideHTML();});
  }
  /* ---------- impostazioni degli Amici: chi sei per loro, come se ne aggiunge uno, che cosa vedono, le sfide, chi c'è ----------
     Gli interruttori si salvano da soli: niente «Salva» da ricordare. Sotto ogni voce c'è quello che gli amici vedono adesso */
  function condiviso(){return F.bozza||{enabled:!!(F.config&&F.config.enabled),prefs:Object.assign(emptyPrefs(),F.config&&F.config.prefs)};}
  function esempi(){
    var o={},t=todayStr();try{var D=engineD(),r=null,i,k={calories:true,macros:true,steps:true,workouts:true,weight:true};for(i=0;i<7;i++){r=FD.makeDay(D,state.E,k,FD.add(t,-i),t,GJM);['calories','macros','steps','workouts','weight'].forEach(function(q){if(o[q])return;var x=sideStat([r],q,true,true);if(x.miss)return;o[q]=q==='calories'?x.txt+' kcal'+(x.pct!=null?', il '+Math.round(x.pct)+'% del tuo obiettivo':''):q==='macros'?['protein','carbs','fat'].map(function(m){return x.m[m]==null?'—':fmt(x.m[m],0);}).join(' · ')+'\u00a0g':q==='steps'?x.txt+' passi':q==='weight'?x.txt+' kg':x.txt;});}
      var g=goalAt(t,D,state.E);if(g&&g.target)o.goals=fmt(g.target,1)+' kg'+(g.status==='estimated'&&g.arrival?', '+fmtDay(g.arrival):'');}catch(e){}return o;
  }
  function impostazioniHTML(cfg,friends){
    var c=condiviso(),E=esempi(),nome=F.profile.nickname,occ=F.busy?' disabled':'';
    var riga=function(k,col,ic,t,no,gen,sempre){var on=sempre||c.prefs[k];return '<label class="ax-r'+(on?'':' is-spenta')+'">'+prIc(ic,col)+'<span><b>'+t+'</b><small>'+(on?E[k]?'Vedono: '+esc(E[k]).replace(/&amp;/g,'&'):gen:no)+'</small></span>'+(sempre?'<em>'+prSvg('lucchetto')+'sempre</em>':'<input type="checkbox" role="switch" name="'+k+'"'+(on?' checked':'')+'>')+'</label>';};
    var rigaMesi=function(){var on=Mesi.acceso(),p=primoGiornoDati();return '<label class="ax-r'+(on?'':' is-spenta')+'">'+prIc('calendario','#E8705C')+'<span><b>Anche i mesi passati</b><small>'+(on?p?'Vedono dal '.replace('dal ',GJRacconto.attrezzi.con('dal',p))+GJRacconto.attrezzi.gm(p)+(p.slice(0,4)!==todayStr().slice(0,4)?' '+p.slice(0,4):'')+', per paragonare mesi e anni':'Per paragonare mesi e anni':'Accendilo per paragonare mesi e anni interi')+'</small></span><input type="checkbox" role="switch" name="mesi"'+(on?' checked':'')+(state.amiciLetti?'':' disabled')+'></label>';};
    var io='<section class="ax-c ax-io"><header>'+prIc('tu','#2F86F5')+'<h3>Come ti vedono</h3></header><div class="ax-chi"><div id="ax-foto">'+fotoHTML(nome)+'</div><form id="friend-name-form"><label class="f"><span>Il nome che leggono gli amici</span><span class="ax-cod"><input name="nickname" maxlength="40" value="'+esc(nome)+'" autocomplete="nickname" required><button class="btn ghost fit small"'+occ+'>Salva</button></span></label></form></div><p class="ax-nota">Tocca la foto per cambiarla: la vedono solo gli amici che accetti.</p></section>';
    var agg='<section class="ax-c ax-agg"><header>'+prIc('amici','#E8705C')+'<h3>Aggiungi un amico</h3></header><div class="ax-passo friends-code-card"><p><b>Dagli il tuo codice</b><small>Lo scrive nella sua app, in questa pagina.</small></p><div class="ax-cod"><b>'+fmtCode(F.profile.code)+'</b>'+actionButton('copy','Copia')+'</div>'+inviteButton('Manda un invito')+'</div>'
      +'<form id="friend-request-form" class="ax-passo"><p><b>Oppure scrivi il suo</b><small>Sono 12 fra lettere e numeri.</small></p><div class="ax-cod"><label><span class="sr-solo">Codice amico</span><input name="code" placeholder="Il suo codice" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label><button class="btn fit small"'+occ+'>Aggiungi</button></div></form></section>';
    var ved='<section class="ax-c ax-vedono"><header>'+prIc('occhio','#9B5BE8')+'<h3>Che cosa vedono di te</h3><span class="ax-ok" role="status">'+(F.salvato?prSvg('spunta')+'Salvato':'')+'</span></header><form id="friend-sharing-form"><div class="ax-righe"><label class="ax-r ax-tutto"><span><b>Mostra i miei dati</b><small>'+(c.enabled?Mesi.acceso()?'Solo agli amici che accetti':'Gli ultimi '+(Mesi.rifiutato()?'14 ':'')+'giorni, solo agli amici che accetti':'Adesso vedono solo il tuo obiettivo')+'</small></span><input type="checkbox" role="switch" name="enabled"'+(c.enabled?' checked':'')+'></label>'
      +riga('goals','#6664E8','arrivo','Obiettivo e data di arrivo','','il peso da raggiungere e quando',true)+(c.enabled?riga('calories','#E80E48','calorie','Calorie','Nascoste','quante ne mangi e il tuo obiettivo')+riga('macros','#1FA55A','macro','Macro','Nascosti','proteine, carboidrati e grassi')+riga('steps','#0FA3C2','passi','Passi','Nascosti','quanti ne fai')+riga('workouts','#8E55EA','seduta','Allenamenti','Nascosti','il nome della seduta, o riposo')+riga('weight','#2F86F5','peso','Peso','Nascosto','la pesata del giorno')+rigaMesi():'')
      +'</div></form><p class="ax-nota ax-mai">'+prSvg('lucchetto')+'Pasti, note ed email non si vedono mai.</p></section>';
    var chi=friends.length||F.blocks.length?'<section class="ax-c ax-amici"><header>'+prIc('amici','#1FA55A')+'<h3>I tuoi amici</h3></header><div class="ax-elenco">'+friends.map(function(x){var u=relationPeer(x),n=relationName(x),d=x.acceptedAt&&x.acceptedAt.toMillis?new Date(x.acceptedAt.toMillis()).toLocaleDateString('sv-SE'):'';return '<details class="ax-am" data-ib-keep><summary>'+faccia(u,n,'ax-f')+'<span><b>'+esc(n)+'</b>'+(d?'<small>Amici '+alD('dal',d)+'</small>':'')+'</span></summary><div class="in"><p>Se lo togli non vedete più i dati l’uno dell’altro, ed esce dalla sfida e dall’albo d’oro. Se lo blocchi non può neanche richiederti l’amicizia.</p><div class="ax-az">'+actionButton('remove','Togli dagli amici',u)+actionButton('block','Blocca',u)+'</div></div></details>';}).join('')
      +F.blocks.map(function(u){return '<div class="ax-bl"><span>Persona bloccata</span>'+actionButton('unblock','Sblocca',u)+'</div>';}).join('')+'</div></section>':'';
    return '<div class="ax-col">'+io+agg+chi+'</div><div class="ax-col">'+ved+Games.settingsHTML()+'</div>';
  }
  /* un interruttore toccato: si aggiorna subito la riga, si salva poco dopo; accendendo tutto con niente scelto si parte dalle voci più usate */
  function cambiaCondiviso(el){
    if(el.name==='mesi'){Mesi.accendi(el.checked);F.salvato=true;render();clearTimeout(F.salvatoT);F.salvatoT=setTimeout(function(){F.salvato=false;var e=$('.ax-ok');if(e)e.textContent='';},3000);var m=$('#friend-sharing-form [name="mesi"]');if(m)m.focus({preventScroll:true});return;}
    var c=condiviso(),n={enabled:c.enabled,prefs:Object.assign({},c.prefs)},v=['calories','macros','steps','workouts','weight'];
    if(el.name==='enabled'){n.enabled=el.checked;if(n.enabled&&!v.some(function(k){return n.prefs[k];}))['calories','macros','steps','workouts'].forEach(function(k){n.prefs[k]=true;});}
    else{n.prefs[el.name]=el.checked;if(!v.some(function(k){return n.prefs[k];}))n.enabled=false;}
    F.bozza=n;F.salvato=false;clearTimeout(F.salvaT);F.salvaT=setTimeout(salvaCondiviso,700);var nome=el.name;render();var e=$('#friend-sharing-form [name="'+nome+'"]')||$('#friend-sharing-form [name="enabled"]');if(e)e.focus({preventScroll:true});
  }
  function salvaCondiviso(){
    if(!F.bozza)return;if(F.busy){F.salvaT=setTimeout(salvaCondiviso,400);return;}var b=F.bozza;
    perform(function(){return saveSharing(b);}).then(function(){if(F.bozza!==b)return;F.bozza=null;F.salvato=!F.error;render();clearTimeout(F.salvatoT);F.salvatoT=setTimeout(function(){F.salvato=false;var e=$('.ax-ok');if(e)e.textContent='';},3000);});
  }
  function comparisonDate(){return F.date||todayStr();}
  function setComparisonDate(d){if(!window.GJGame.date(d)||d>todayStr())return;F.date=d;if(F.selected)subscribePeer(F.selected);render();}
  /* quando: le frecce ai lati, in mezzo il giorno (o i sette giorni) che si tocca per sceglierne un altro. Di sette giorni in sette giorni si va a passi di sette */
  function comparisonNavigator(){
    var d=comparisonDate(),t=todayStr(),sett=F.period==='week',nome=sett?fmtShort(FD.add(d,-6))+' – '+fmtShort(d):(d===t?'Oggi, ':d===FD.add(t,-1)?'Ieri, ':cap(new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'short',timeZone:'UTC'}))+' ')+(d.slice(0,4)===t.slice(0,4)||d>=FD.add(t,-1)?parseD(d).getDate()+' '+MESI_L[parseD(d).getMonth()]:fmtShort(d)+' '+d.slice(0,4));
    return fzNav(fzFreccia('data-friend-action="date-prev"','‹',sett?'Sette giorni prima':'Giorno prima'),'<label class="fz-quando"><span>'+esc(nome)+'</span>'+FZ_GIU+'<input type="date" data-friend-date value="'+d+'" max="'+t+'" min="1900-01-01" aria-label="Scegli la data del confronto"></label>',fzFreccia('data-friend-action="date-next"','›',sett?'Sette giorni dopo':'Giorno dopo',d>=t))+(d!==t?'<button type="button" class="fz-oggi" data-friend-action="date-today"><span>Torna a oggi</span></button>':'');
  }
  var FZ_GIU='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9.500 6 6 6-6"/></svg>';
  function fzFreccia(attr,segno,voce,spenta){return '<button type="button" class="fz-fr" '+attr+' aria-label="'+voce+'"'+(spenta?' disabled':'')+'>'+segno+'</button>';}
  function fzNav(a,b,c){return '<div class="fz-nav">'+a+b+c+'</div>';}
  /* ---------- la scheda del confronto ----------
     È la prima cosa della pagina, e una sola per tutti i periodi: in cima che cosa si guarda e quando, poi le due facce, i numeri, chi è avanti.
     Cambiando periodo niente si sposta. L'amico si cambia toccando la sua faccia. o = { nome, nav, io, lui, chips, sotto }, e io e lui = { num,
     dice, corona } */
  function fzScheda(o){
    var mio=(F.profile&&F.profile.nickname)||S().name||'Tu';
    return '<section class="fz-hero" aria-label="Tu e '+esc(o.nome)+'"><div class="fz-testa"><div class="friends-period" role="group" aria-label="Periodo del confronto">'+[['today','Giorno'],['week','7 giorni'],['month','Mese'],['year','Anno']].map(function(x){return '<button type="button" data-friend-action="period" data-key="'+x[0]+'" aria-pressed="'+(F.period===x[0])+'">'+x[1]+'</button>';}).join('')+'</div>'+o.nav+'</div>'+fzPersona('me',F.uid,mio,'Tu',o.io)+'<span class="fz-vs" aria-hidden="true">VS</span>'+fzPersona('pe',F.selected,o.nome,fzShort(o.nome),o.lui)+(o.chips?'<div class="fz-score">'+o.chips+'</div>':'')+(o.sotto||'')+'</section>';
  }
  function fzSoli(t,b){return '<section class="fz-hero" aria-label="Il confronto con un amico">'+fzPersona('me',F.uid,(F.profile&&F.profile.nickname)||S().name||'Tu','Tu')+'<span class="fz-vs" aria-hidden="true">VS</span><div class="fz-p is-pe"><span class="fz-chi"><span class="fz-av" aria-hidden="true"><i>?</i></span><b class="fz-n">Un amico</b></span></div><div class="fz-avviso"><h4>Qui ti confronti con i tuoi amici</h4><p>'+t+'</p><div class="fz-due">'+b+'</div></div></section>';}
  function fzPersona(side,uid,name,label,x){
    var f='<span class="fz-av" aria-hidden="true"><i data-av="'+esc(uid||'')+'" data-n="'+esc(name||'')+'">'+faAvatar(uid,name)+'</i>'+(x&&x.corona?'<em>👑</em>':'')+'</span><b class="fz-n">'+esc(label)+(side==='pe'?FZ_GIU:'')+'</b>';
    return '<div class="fz-p is-'+side+'">'+(side==='pe'?'<button type="button" class="fz-chi" data-friend-action="amici" aria-haspopup="dialog" aria-label="'+esc(label)+'. Scegli un altro amico">'+f+'</button>':'<span class="fz-chi">'+f+'</span>')+(x?(x.num||'')+(x.dice?'<span class="fz-wd">'+x.dice+'</span>':''):'')+'</div>';
  }
  /* in fondo, quello che non serve per guardare: una parola di incoraggiamento, e quando si aggiornano i dati */
  function fzFondo(short,nota){return cheerSendHTML(short)+(nota===null?'':'<p class="fz-help">'+(nota?nota+' ':'')+'I dati di '+esc(short)+' si aggiornano quando apre l’app.</p>')+'<button type="button" class="fz-agg" data-friend-action="refresh"><span>Aggiorna adesso</span></button>';}
  /* gli amici fra cui scegliere, e come aggiungerne uno */
  function apriAmici(){
    var L=friendList();Games.finestra(L.length>1?'Con chi ti confronti?':'I tuoi amici','<div class="sfd-det am-scelta"><div class="am-elenco">'+L.map(function(x){var u=relationPeer(x),n=relationName(x),d=x.acceptedAt&&x.acceptedAt.toMillis?new Date(x.acceptedAt.toMillis()).toLocaleDateString('sv-SE'):'',si=u===F.selected;return '<button type="button" data-friend-action="select" data-key="'+esc(u)+'" aria-pressed="'+si+'">'+faccia(u,n,'ax-f')+'<span><b>'+esc(n)+'</b>'+(d?'<small>Amici '+alD('dal',d)+'</small>':'')+'</span>'+(si?prSvg('spunta'):'')+'</button>';}).join('')+'</div>'+inviteButton('Invita un amico')+'</div>');
  }

  var goalMemo={E:null,rows:{}};
  function goalAt(date,D,E){
    if(goalMemo.E!==E){goalMemo={E:E,rows:{}};}
    if(goalMemo.rows[date])return goalMemo.rows[date];
    var result;try{result=date===E.asOf?E:GJM.engine(D,date);}catch(e){result=null;}
    return (goalMemo.rows[date]=window.GJFriendGoals.snapshot(result,date));
  }
  function goalRow(own,peer,allowed,peerName){
    function card(side,label,g,ok){
      var weight=g&&typeof g.target==='number'&&isFinite(g.target)&&g.target>0?fmt(g.target,1)+' kg':'—';
      var title='In attesa';
      if(!ok){title='Non condiviso';weight='—';}
      else if(g){
        if(g.status==='estimated'&&window.GJFriendGoals.validDate(g.arrival))title=new Date(g.arrival+'T12:00:00Z').toLocaleDateString('it-IT',g.arrival.slice(0,4)!==todayStr().slice(0,4)?{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}:{day:'numeric',month:'long',timeZone:'UTC'});
        else if(g.status==='maintenance')title='Mantenimento';
        else if(g.status==='reached')title='Raggiunto';
        else if(g.status==='no_plan'){title='Nessun obiettivo';weight='—';}
        else title='Data da stimare';
      }
      return '<div class="fz-wc fz-goal-cell is-'+side+'"><span>'+esc(label)+'</span><b>'+esc(title)+'</b><small>'+esc(weight)+'</small></div>';
    }
    var name=peerName||'Il tuo amico',pending=allowed&&!peer;
    var foot=pending?'<p class="fz-goal-status">'+esc(name)+' deve aprire l’app: poi vedi anche la sua data.</p>':'';
    return '<section class="fz-card fz-goal-card" data-metric="goals" aria-label="Obiettivo">'+fzFacce('<svg viewBox="0 0 24 24"><path d="M6 21V4M6 4.5h12l-2.300 4 2.300 4H6"/></svg>','Obiettivo')+'<div class="fz-wo">'+card('me','Tu',own,true)+card('pe',fzShort(name),peer,allowed)+'</div>'+foot+'</section>';
  }
  function localRows(){var D=engineD(),E=state.E,t=todayStr(),anchor=comparisonDate(),out=[];for(var i=6;i>=0;i--)out.push(FD.makeDay(D,E,{calories:true,macros:true,steps:true,workouts:true,weight:true},FD.add(anchor,-i),t,GJM));return out;}
  function val(n,unit){return n==null?'—':fmt(n,unit==='kg'?1:0)+(unit?' '+unit:'');}
  var FA_IC={
    calories:'<svg viewBox="0 0 24 24"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z"/></svg>',
    macros:'<svg viewBox="0 0 24 24"><path d="M12 3v18M4 7h16M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/></svg>',
    steps:'<svg viewBox="0 0 24 24"><path d="M8 3c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z"/></svg>',
    workouts:'<svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/></svg>',
    weight:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 10a3 3 0 0 1 6 0M12 10l1.5-2"/></svg>'
  };
  function initial(n){var c=String(n||'').trim().charAt(0).toUpperCase();return c||'?';}
  /* Foto profilo condivisa (la stessa delle Sfide); l'iniziale solo se la foto non c'è. */
  function faAvatar(uid,name){var img=uid?Photos.image(uid):null;return img?'<img src="'+esc(img)+'" alt="" decoding="async">':esc(initial(name));}
  /* Valore di una persona per una metrica, già pronto per il confronto. */
  function sideStat(rows,key,allowed,own){
    function miss(t,sub){return {miss:t,sub:sub||''};}
    if(!allowed)return miss('Non condiviso');
    if(!rows)return miss('In attesa dei dati');
    var week=F.period==='week',whose=own?'del tuo':'del suo';
    if(key==='calories'||key==='steps'){
      var o;
      if(week){
        var a=FD.aggregate(rows,key);if(a.value==null)return miss('Nessuna giornata completa',a.n+' giorni su 7');
        o={v:a.value,txt:fmt(a.value,0),sub:a.n+' giorni su 7',st:a.n+' giorni su 7',done:true};
        if(key==='calories'){var ps=rows.map(function(x){return x&&x.calories;}).filter(function(x){return x&&x.value!=null&&x.target>0&&FD.complete(x.state);}).map(function(x){return x.value/x.target*100;});if(ps.length){o.pct=ps.reduce(function(t,p){return t+p;},0)/ps.length;o.sub=Math.round(o.pct)+'% '+whose+' obiettivo in media · '+o.sub;}}
        else o.sub='media · '+o.sub;
        return o;
      }
      var x=rows[0]&&rows[0][key];if(!x||x.value==null)return miss('Non registrato');
      var st=FD.complete(x.state)?'completo':x.state==='parziale'?'in corso':'da confermare';
      o={v:x.value,txt:fmt(x.value,0),sub:st,st:st,done:FD.complete(x.state)};
      if(key==='calories'&&x.target>0){o.pct=x.value/x.target*100;o.sub=Math.round(o.pct)+'% '+whose+' obiettivo · '+st;}
      return o;
    }
    if(key==='macros'){
      var ms=rows.map(function(x){return x&&x.macros;}).filter(function(x){return x&&(!week||FD.complete(x.state));}),m={};
      ['protein','carbs','fat'].forEach(function(k){var vs=ms.map(function(x){return x[k];}).filter(function(v){return v!=null;});m[k]=vs.length?vs.reduce(function(t,v){return t+v;},0)/vs.length:null;});
      if(m.protein==null&&m.carbs==null&&m.fat==null)return miss(week?'Nessuna giornata completa':'Non registrato');
      return {m:m};
    }
    if(key==='workouts'){
      var known=rows.filter(function(x){return x&&x.workouts!=null;});
      if(!known.length)return miss('Non registrato');
      var total=known.reduce(function(t,x){return t+x.workouts;},0);
      var items=known.filter(function(x){return x.workouts>0;}).map(function(x){var names=Array.isArray(x.workoutNames)?x.workoutNames:[],t=names.length?names.join(' · '):'Allenamento';if(x.workouts>names.length&&names.length)t+=' · altri '+(x.workouts-names.length);return {date:x.date,text:t,noName:!names.length};});
      var sed=function(n){return n===1?'1 seduta':fmt(n,0)+' sedute';};
      if(week)return {v:total,txt:sed(total),sub:'in '+(known.length===1?'1 giorno':known.length+' giorni')+' su 7',items:items,text:true};
      if(!total)return {v:0,txt:'Riposo',sub:'giorno di riposo',text:true};
      return {v:total,txt:esc(items.map(function(i){return i.text;}).join(' · ')),sub:sed(total)+(items.some(function(i){return i.noName;})?' · nome non ancora condiviso':''),text:true,long:items.map(function(i){return i.text;}).join(' · ').length>12};
    }
    var vals=rows.map(function(x){return x&&x.weight;}).filter(function(v){return v!=null;});
    if(!vals.length)return miss('Non registrato');
    var w=vals[vals.length-1];return {v:w,txt:fmt(w,1),unit:'kg',sub:week?'ultimo peso disponibile':'pesata del giorno'};
  }
              var FZ_COL={calories:'#FF4D7A',macros:'#B8FF3A',steps:'#3EE6FF',workouts:'#D08BF5'};
  function fzShort(n){n=String(n||'');return n.length>12&&n.indexOf(' ')>0?n.split(' ')[0]:n;}
  /* Giorno: solo la pesata di quel giorno. 7 giorni: media delle pesate presenti, aggiornata a ogni nuova pesata. */
  function fzWeight(rows,dates,allowed,week){
    if(!allowed)return {miss:'peso non condiviso'};
    if(!rows)return {miss:'in attesa dei dati'};
    var pts=[];rows.forEach(function(x,i){if(x&&x.weight!=null)pts.push({v:x.weight,d:dates[i]});});
    var last=dates[dates.length-1];
    if(week){
      if(!pts.length)return {miss:'nessuna pesata'};
      return {v:pts.reduce(function(t,p){return t+p.v;},0)/pts.length,n:pts.length,week:true};
    }
    var today=pts.length&&pts[pts.length-1].d===last?pts[pts.length-1]:null;
    if(!today)return {miss:'nessuna pesata'};
    var prev=pts.length>1?pts[pts.length-2]:null;
    return {v:today.v,d:today.d,prev:prev};
  }
  function fzPeso(w){
    var sub=w.miss?esc(w.miss):w.week?(w.n===1?'1 pesata nei 7 giorni':'media di '+w.n+' pesate'):w.prev?(Math.abs(w.v-w.prev.v)<0.05?'uguale':(w.v>w.prev.v?'+':'−')+fmt(Math.abs(w.v-w.prev.v),1)+' kg')+' dal '+esc(fmtShort(w.prev.d)):'pesata del giorno';
    return {num:w.miss?'<span class="fz-w is-miss">—</span>':'<span class="fz-w">'+fmt(w.v,1)+'<small> kg</small></span>',dice:sub};
  }
  function fzGoal(rows,week){
    var ts=(rows||[]).map(function(x){return x&&x.calories&&x.calories.target>0?x.calories.target:null;});
    if(week){var v=ts.filter(function(t){return t!=null;});if(!v.length)return null;var mn=Math.min.apply(null,v),mx=Math.max.apply(null,v);return {v:v.reduce(function(t,x){return t+x;},0)/v.length,avg:mx-mn>=1};}
    var last=ts[ts.length-1];if(last!=null)return {v:last};
    for(var i=ts.length-2;i>=0;i--)if(ts[i]!=null)return {v:ts[i],old:true};
    return null;
  }
  function fzBadge(side,txt){return '<span class="fz-badge is-'+side+'">'+txt+'</span>';}
  function fzFacce(ic,t){var l=friendList().find(function(x){return relationPeer(x)===F.selected;});return '<header class="fz-h">'+faccia(F.uid,F.profile&&F.profile.nickname||S().name,'fz-f is-me')+'<span class="fz-title"><span class="fz-ic" aria-hidden="true">'+ic+'</span><h4>'+t+'</h4></span>'+faccia(F.selected,l?relationName(l):'','fz-f is-pe')+'</header>';}
  function fzHead(k,t,badge){return fzFacce(FA_IC[k],t)+(badge?'<p class="fz-esito">'+badge+'</p>':'');}
  function fzMirror(a,b,max,tick){function half(side,v){return '<span class="is-'+side+'">'+(v!=null&&max>0?'<i style="width:'+(Math.max(0,Math.min(v,max))/max*100).toFixed(1)+'%"></i>':'')+(tick?'<em style="--t:'+tick+'%"></em>':'')+'</span>';}return '<div class="fz-mirror" aria-hidden="true">'+half('me',a)+half('pe',b)+'</div>';}
  function fzVal(side,s,big,small){if(s.miss)return '<span class="fz-v is-'+side+' is-miss"><b>—</b><small>'+esc(s.miss)+(s.sub?' · '+esc(s.sub):'')+'</small></span>';return '<span class="fz-v is-'+side+'"><b>'+big+'</b>'+(small?'<small>'+small+'</small>':'')+'</span>';}
  function fzRow(k,a,b,peerName,week,goals){
    var who=esc(fzShort(peerName)),names={calories:week?'Calorie medie':'Calorie',macros:week?'Macro medie':'Macro',steps:week?'Passi medi':'Passi',workouts:week?'Allenamenti':'Allenamento'},lead=null,cmp=false,badge='',body='';
    var tag=function(side){return side==='me'?'Tu':who;};
    if(k==='calories'){
      var ok=!a.miss&&!b.miss&&a.pct!=null&&b.pct!=null;
      if(ok&&a.done&&b.done){cmp=true;var da=Math.abs(a.pct-100),db=Math.abs(b.pct-100);if(Math.abs(da-db)<1)badge=fzBadge('tie','Pari');else{lead=da<db?'me':'pe';badge=fzBadge(lead,tag(lead)+' più vicino all’obiettivo');}}
      else if(ok)badge=fzBadge('tie','Giornata in corso');
      var cv=function(side,x){return fzVal(side,x,x.pct!=null?Math.round(x.pct)+'%':x.txt+' kcal',(x.pct!=null?x.txt+' kcal'+(week?' in media':'')+' · ':'')+esc(x.st||''));};
      var gl=function(side,g,allowed){return '<span class="fz-goal is-'+side+'"><small>'+(g&&g.avg?'Obiettivo medio':'Obiettivo')+'</small><b>'+(g?fmt(g.v,0)+' kcal':allowed?'non impostato':'non condiviso')+'</b></span>';};
      body='<div class="fz-goals">'+gl('me',goals&&goals.me,true)+gl('pe',goals&&goals.pe,goals&&goals.peOk)+'</div><div class="fz-nums">'+cv('me',a)+cv('pe',b)+'</div>'+fzMirror(a.miss?null:a.pct,b.miss?null:b.pct,125,80)+'<p class="fz-foot">La tacca è l’obiettivo di ognuno.</p>';
    }else if(k==='macros'){
      var miss=[a.miss?'Tu: '+a.miss.toLowerCase():'',b.miss?who+': '+b.miss.toLowerCase():''].filter(Boolean),C=['#B8FF3A','#FFB340','#D08BF5'];
      body='<div class="fz-mac">'+['protein','carbs','fat'].map(function(m,i){var x=a.m?a.m[m]:null,y=b.m?b.m[m]:null,mx=Math.max(x||0,y||0),w=function(v){return v!=null&&mx>0?'<i style="width:'+(v/mx*100).toFixed(1)+'%"></i>':'';};
        return '<b class="is-me"><span class="fa-sr">Tu: </span>'+(x==null?'—':fmt(x,0)+' g')+'</b><span class="bar is-me" aria-hidden="true">'+w(x)+'</span><span class="lab" style="color:'+C[i]+'">'+['Proteine','Carbo','Grassi'][i]+'</span><span class="bar is-pe" aria-hidden="true">'+w(y)+'</span><b class="is-pe"><span class="fa-sr">'+who+': </span>'+(y==null?'—':fmt(y,0)+' g')+'</b>';}).join('')+'</div>'+(week?'<p class="fz-foot">Medie dei giorni completi.</p>':'')+(miss.length?'<p class="fz-foot">'+miss.join(' · ')+'</p>':'');
    }else if(k==='steps'){
      if(!a.miss&&!b.miss&&a.v!=null&&b.v!=null){cmp=true;var d=Math.abs(a.v-b.v);if(Math.round(d)===0)badge=fzBadge('tie','Pari');else{lead=a.v>b.v?'me':'pe';badge=fzBadge(lead,tag(lead)+' +'+fmt(d,0)+(week?' al giorno':''));}}
      body='<div class="fz-nums">'+fzVal('me',a,a.txt,esc(a.sub||''))+fzVal('pe',b,b.txt,esc(b.sub||''))+'</div>'+fzMirror(a.miss?null:a.v,b.miss?null:b.v,Math.max(a.v||0,b.v||0),0);
    }else if(k==='workouts'){
      if(!a.miss&&!b.miss&&a.v!=null&&b.v!=null){cmp=true;if(week){if(a.v!==b.v){lead=a.v>b.v?'me':'pe';var dd=Math.abs(a.v-b.v);badge=fzBadge(lead,tag(lead)+' +'+(dd===1?'1 seduta':dd+' sedute'));}else badge=fzBadge('tie','Pari');}else if((a.v>0)!==(b.v>0)){lead=a.v>0?'me':'pe';badge=fzBadge(lead,'Solo '+(lead==='me'?'tu':tag(lead)));}}
      var card=function(side,label,x){if(x.miss)return '<div class="fz-wc is-'+side+' is-miss"><span>'+label+'</span><b>—</b><small>'+esc(x.miss)+(x.sub?' · '+esc(x.sub):'')+'</small></div>';var list=week&&x.items&&x.items.length?'<ul>'+x.items.slice(0,4).map(function(i){return '<li><small>'+esc(fmtShort(i.date))+'</small>'+esc(i.text)+'</li>';}).join('')+(x.items.length>4?'<li><small>e altre '+(x.items.length-4)+'</small></li>':'')+'</ul>':'';return '<div class="fz-wc is-'+side+'"><span>'+label+'</span><b>'+x.txt+'</b><small>'+esc(x.sub||'')+'</small>'+list+'</div>';};
      body='<div class="fz-wo">'+card('me','Tu',a)+card('pe',who,b)+'</div>';
    }
    return {lead:lead,cmp:cmp,html:'<section class="fz-card" data-metric="'+k+'" aria-label="'+names[k]+'" style="--mc:'+FZ_COL[k]+'">'+fzHead(k,names[k],badge)+body+'</section>'};
  }
  function comparisonHTML(){
    var link=friendList().find(function(x){return relationPeer(x)===F.selected;});if(!link)return '<div class="friends-empty">Seleziona un amico per confrontare i dati.</div>';
    var r=F.remote,week=F.period==='week',lungo=F.period==='month'||F.period==='year',dates=[],i;for(i=6;i>=0;i--)dates.push(FD.add(comparisonDate(),-i));
    var own7=localRows(),name=relationName(link),short=fzShort(name),keys=FD.KEYS.filter(function(k){return k!=='weight'&&k!=='goals'&&((F.config&&F.config.prefs[k])||(r&&r.config&&r.config.prefs[k]));});
    var ctrl='<h3 class="fa-sr">Tu e '+esc(name)+' · '+(lungo?F.period==='year'?'un anno intero':'un mese intero':week?'7 giorni fino '+alD('al',comparisonDate()):fmtDay(comparisonDate()))+'</h3>';
    if(lungo)return ctrl+Mesi.pagina({uid:F.selected,nome:name},r);
    var wMe=fzWeight(own7,dates,true,week);
    function hero(wPe,chips){return fzScheda({nome:name,nav:comparisonNavigator(),io:fzPeso(wMe),lui:fzPeso(wPe),chips:chips||''});}
    /* che l'amico mostri i dati o no, in fondo si può sempre incoraggiare */
    function pagina(h,nota){return ctrl+'<div class="fz-board">'+h+fzFondo(short,nota)+'</div>';}
    var hist=comparisonDate()<FD.add(todayStr(),-13)&&r&&r.config&&!(week?r.days||[]:(r.days||[]).slice(-1)).some(Boolean)?'<p class="friends-history-note">'+esc(short)+' non mostra '+(week?'questi giorni':'questo giorno')+': servono i suoi mesi passati.</p>':'';
    if(!r)return pagina(hero({miss:'caricamento…'})+'<div class="friends-empty">Caricamento dei riepiloghi condivisi…</div>',null);
    if(r.error||!r.config)return pagina(hero({miss:'non disponibile'})+'<div class="friends-empty">'+esc(r.error||name+' non sta condividendo dati al momento.')+'</div>',null);
    /* riepiloghi spenti dall'amico: l'obiettivo però è sempre condiviso, quindi i due obiettivi restano a confronto */
    if(!r.config.enabled){var pd=(r.days||[])[(r.days||[]).length-1],ghtml=week?'':goalRow(goalAt(comparisonDate(),engineD(),state.E),pd&&pd.goal||null,true,name);return pagina(hero({miss:'non condiviso'})+hist+ghtml+'<div class="friends-empty">'+esc(name)+' non mostra i suoi dati: vedi solo il suo obiettivo'+(week?', alla voce Giorno.':'.')+'</div>',null);}
    var peer7=r.days||[],cut=function(x){return week?x:x.slice(-1);},own=cut(own7),peer=cut(peer7);
    var goals={me:fzGoal(own7.slice(),week),pe:r.config.prefs.calories?fzGoal(peer7.slice(),week):null,peOk:!!r.config.prefs.calories};
    var rows=keys.map(function(k){return fzRow(k,sideStat(own,k,true,true),sideStat(peer,k,r.config.prefs[k],false),name,week,goals);});
    if(!week){var ownGoal=goalAt(comparisonDate(),engineD(),state.E),peerGoal=peer.length&&peer[peer.length-1]?peer[peer.length-1].goal:null;var goalHtml=goalRow(ownGoal,peerGoal,true,name),wi=keys.indexOf('workouts');rows.splice(wi>=0?wi+1:rows.length,0,{html:goalHtml,lead:null,cmp:false});}
    var me=rows.filter(function(x){return x.lead==='me';}).length,pe=rows.filter(function(x){return x.lead==='pe';}).length,cmp=rows.filter(function(x){return x.cmp;}).length;
    var chips=cmp?(me===pe?'<span class="is-tie">'+(me?'Siete pari, '+me+' a '+pe:'Per ora siete pari')+'</span>':'<span class="is-'+(me>pe?'me">Sei avanti ':'pe">'+esc(short)+' è avanti ')+Math.max(me,pe)+' a '+Math.min(me,pe)+'</span>'):'';
    return pagina(hero(fzWeight(peer7,dates,r.config.prefs.weight,week),chips)+hist+(rows.length?rows.map(function(x,i){return rows.length%2&&i===rows.length-1?x.html.replace('class="fz-card','class="is-larga fz-card'):x.html;}).join(''):'<div class="friends-empty">Nessun altro dato selezionato per il confronto.</div>'),'Le calorie si confrontano in percentuale, perché ognuno ha il suo obiettivo.');
  }
  function refreshAvatars(){document.querySelectorAll('#tab-amici [data-av]').forEach(function(e){var h=faAvatar(e.dataset.av,e.dataset.n);if(e.innerHTML!==h)e.innerHTML=h;});var f=$('#ax-foto'),h=f&&fotoHTML(F.profile&&F.profile.nickname||S().name);if(f&&f.innerHTML!==h)f.innerHTML=h;}
  /* una foto che si aggiorna da sola quando arriva */
  function faccia(uid,nome,cls){return '<span class="'+cls+'" data-av="'+esc(uid||'')+'" data-n="'+esc(nome||'')+'" aria-hidden="true">'+faAvatar(uid,nome)+'</span>';}
  function refreshComparison(){var x=$('#friend-comparison'),h=x?comparisonHTML():'';if(x&&x._gjHTML!==h)tenendo(function(){x._gjHTML=h;x.innerHTML=h;});}
  /* la scheda si ridisegna ogni volta che arrivano i dati: il comando appena usato resta quello scelto, e «Incoraggia» resta aperto se lo era. Il campo della data no: sull'iPhone si riaprirebbe il calendario */
  function tenendo(fai){
    var x=$('#friend-comparison'),a=document.activeElement,q='',su=x&&x.querySelector('.friends-cheer-send');if(su)F.incoraggia=su.open;
    if(x&&a&&x.contains(a))q=['data-friend-action','data-key','data-mesi'].filter(function(k){return a.hasAttribute(k);}).map(function(k){return '['+k+'="'+a.getAttribute(k).replace(/["\\]/g,'\\$&')+'"]';}).join('');
    fai();x=$('#friend-comparison');if(!x)return;su=x.querySelector('.friends-cheer-send');if(su&&F.incoraggia)su.open=true;if(!q)return;
    var z=x.querySelector(q);if(!z||z.disabled)z=x.querySelector('.fz-fr:not(:disabled)');if(z)z.focus({preventScroll:true});
  }
  function stopPeer(){F.epoch++;if(F.peerUnsub)F.peerUnsub();F.peerUnsub=null;F.remote=null;}
  function subscribePeer(uid){stopPeer();F.selected=uid;if(!uid){render();return;}var epoch=F.epoch,readVersion=0;
    F.peerUnsub=fs.doc('friendShares/'+uid).onSnapshot({includeMetadataChanges:true},function(s){
      if(epoch!==F.epoch)return;var read=++readVersion,lungo=F.period==='month'||F.period==='year',cfg=s.exists?s.data():null,prima=F.remote&&F.remote.config;
      /* se l'amico mostra le stesse cose di prima, quello che si vede resta lì mentre si rilegge: la pagina non lampeggia a ogni dato che segna */
      if(!lungo&&!(prima&&cfg&&cfg.enabled&&prima.revision===cfg.revision)){F.remote=null;refreshComparison();}if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;
      if(!cfg||lungo){F.remote={config:cfg,days:[]};refreshComparison();return;}
      var dates=[];for(var i=6;i>=0;i--)dates.push(FD.add(comparisonDate(),-i));
      Promise.all(dates.map(function(d){return fs.doc('friendShares/'+uid+'/days/'+d).get({source:'server'}).then(function(x){return x.exists&&x.data().revision===cfg.revision?x.data():null;});})).then(function(days){if(epoch!==F.epoch||read!==readVersion)return;F.remote={config:cfg,days:days};refreshComparison();}).catch(function(){if(epoch!==F.epoch||read!==readVersion)return;F.remote=cfg.enabled?{error:'Dati non disponibili online o condivisione revocata.'}:{config:cfg,days:[]};refreshComparison();});
    },function(){readVersion++;if(epoch!==F.epoch)return;F.peerUnsub=null;F.remote={error:'Condivisione non disponibile o amicizia rimossa.'};refreshComparison();});
  }
  function guardaFoto(){if(F.uid)Photos.watch(friendList().map(relationPeer));}
  function applyLinks(a,b){F.links=a.concat(b).filter(function(x,i,arr){return arr.findIndex(function(y){return y.id===x.id;})===i;});var list=friendList();if(F.selected&&!list.some(function(x){return relationPeer(x)===F.selected;})){stopPeer();F.selected=null;}if(!F.selected&&list.length)F.selected=relationPeer(list[0]);guardaFoto();Sfida.segui();render();sfidaCambiata();if(F.opened&&F.selected&&!F.peerUnsub)subscribePeer(F.selected);}
  function listen(){var outgoing=[],incoming=[];
    // A locally pending acceptance is not yet authorization on the server.
    F.unsub.push(fs.collection('friendships').where('from','==',F.uid).onSnapshot({includeMetadataChanges:true},function(q){if(q.metadata.fromCache)return;outgoing=q.docs.filter(function(d){return !d.metadata.hasPendingWrites;}).map(function(d){return Object.assign({id:d.id},d.data());});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
    F.unsub.push(fs.collection('friendships').where('to','==',F.uid).onSnapshot({includeMetadataChanges:true},function(q){if(q.metadata.fromCache)return;incoming=q.docs.filter(function(d){return !d.metadata.hasPendingWrites;}).map(function(d){return Object.assign({id:d.id},d.data());});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
    F.unsub.push(fs.collection('friendCheers/'+F.uid+'/from').onSnapshot(function(q){F.cheers=q.docs.map(function(d){var c=d.data();return {uid:d.id,k:c.k,at:c.at&&c.at.toMillis?c.at.toMillis():Date.now()};}).sort(function(a,b){return b.at-a.at;});render();},function(){F.cheerOff=true;}));
    F.unsub.push(rootRef().onSnapshot(function(s){if(!s.exists)return;F.config=s.data();fixGoalPref(s);render();queuePublish();sfidaCambiata();},function(e){F.error=report(e);note();}));
    F.unsub.push(profileRef().collection('blocks').onSnapshot(function(q){F.blocks=q.docs.map(function(d){return d.id;});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
  }
  function clean(){Photos.disconnect();Games.disconnect();Sfida.collega(null);Mesi.collega(null);clearTimeout(F.timer);F.unsub.forEach(function(u){u();});F.unsub=[];stopPeer();F.profile=null;F.config=null;F.links=[];F.blocks=[];F.selected=null;F.view='list';F.ready=false;F.publishHash='';lastRequestCount=null;updateRequestBadge();}
  async function load(uid){clean();F.uid=uid;Photos.connect(uid);F.error='';if(!uid){render();return;}var expected=uid;
    try{var s=await profileRef().get({source:'server'});if(F.uid!==expected)return;F.profile=s.exists?s.data():null;
      if(F.profile){Games.connect(uid);Sfida.collega(uid);Mesi.collega(uid);var c=await rootRef().get({source:'server'});if(F.uid!==expected)return;F.config=c.exists?c.data():defaults();listen();}
      F.ready=true;render();queuePublish();
    }catch(e){if(F.uid!==expected)return;F.ready=true;F.error=report(e);render();}
  }
  async function activate(){var n=safeName($('#friend-nickname').value);if(!n)problem('Inserisci un nome visibile agli amici.');
    for(var i=0;i<4;i++){var code=randomCode(),cr=fs.doc('friendCodes/'+code),pr=profileRef(),rr=rootRef();
      var made=await fs.runTransaction(async function(tx){var existing=await tx.get(pr);if(existing.exists)return false;var taken=await tx.get(cr);if(taken.exists)return null;
        tx.set(pr,{code:code,nickname:n,updatedAt:stamp()});tx.set(cr,{uid:F.uid,nickname:n,updatedAt:stamp()});tx.set(rr,{enabled:false,prefs:emptyPrefs(),revision:randomCode(),nickname:n,updatedAt:stamp()});return true;});
      if(made!==null){await load(F.uid);F.message='Codice creato. Per ora i tuoi dati restano nascosti.';return;}
    }problem('Non è stato possibile creare il codice. Riprova.');
  }
  async function request(code){code=String(code||'').toUpperCase().replace(/[^A-Z2-7]/g,'');if(!/^[A-Z2-7]{12}$/.test(code))problem('Inserisci un codice amico valido di 12 caratteri.');
    var found=await fs.doc('friendCodes/'+code).get({source:'server'});if(!found.exists)problem('Codice non trovato. Controllalo con il tuo amico.');var peer=found.data();if(peer.uid===F.uid)problem('Questo è il tuo codice. Inserisci quello del tuo amico.');
    var a=fs.doc('friendships/'+F.uid+'~'+peer.uid),b=fs.doc('friendships/'+peer.uid+'~'+F.uid);
    await fs.runTransaction(async function(tx){var ss=await Promise.all([tx.get(a),tx.get(b)]);if(ss.some(function(s){return s.exists;}))problem('Esiste già un’amicizia o una richiesta fra voi. Controlla le richieste ricevute.');
      tx.set(a,{from:F.uid,to:peer.uid,fromName:F.profile.nickname,toName:peer.nickname,toCode:code,status:'pending',createdAt:stamp()});});F.message='Richiesta inviata a '+peer.nickname+'.';
  }
  async function saveSharing(b){
    var n=safeName(F.profile.nickname)||'Utente',prefs=emptyPrefs();FD.KEYS.forEach(function(k){prefs[k]=k==='goals'?true:!!b.prefs[k];});
    var cfg={enabled:!!b.enabled,prefs:prefs,revision:randomCode(),nickname:n,updatedAt:stamp()};await rootRef().set(cfg);F.config=Object.assign({},cfg);F.publishHash='';queuePublish();
  }
  async function saveName(v){
    var n=safeName(v);if(!n)problem('Scrivi un nome.');var c=F.config||defaults(),batch=fs.batch();
    batch.set(rootRef(),{enabled:!!c.enabled,prefs:c.prefs,revision:c.revision,nickname:n,updatedAt:stamp()});batch.set(profileRef(),{code:F.profile.code,nickname:n,updatedAt:stamp()});batch.update(fs.doc('friendCodes/'+F.profile.code),{nickname:n,updatedAt:stamp()});await batch.commit();
    F.profile.nickname=n;F.config=Object.assign({},c,{nickname:n});F.message='Nome salvato.';
  }
  async function disconnect(uid,block){await Games.cancelPeer(uid);Sfida.togli(uid);Mesi.togli(uid);if(!friendList().some(function(x){return relationPeer(x)===uid;}))problem('Amicizia non trovata.');var refs=[fs.doc('friendships/'+F.uid+'~'+uid),fs.doc('friendships/'+uid+'~'+F.uid)];await fs.runTransaction(async function(tx){var ss=await Promise.all(refs.map(function(r){return tx.get(r);}));ss.forEach(function(s,i){if(s.exists)tx.delete(refs[i]);});if(block)tx.set(profileRef().collection('blocks').doc(uid),{createdAt:stamp()});});stopPeer();F.selected=null;F.message=block?'Utente bloccato.':'Amicizia rimossa e accesso ai riepiloghi revocato.';}
  async function publish(){
    if(F.publishing||!possoPubblicare())return;
    var uid=F.uid,cfg=F.config,D=engineD(),E=state.E,rows=[],on=!!cfg.enabled,pr=on?cfg.prefs:emptyPrefs();F.publishing=true;try{for(var i=13;i>=0;i--){var date=FD.add(todayStr(),-i),row=on?FD.makeDay(D,E,pr,date,todayStr(),GJM):{date:date};await new Promise(function(resolve){setTimeout(resolve,0);});if(F.uid!==uid||!F.config||F.config.revision!==cfg.revision||!!F.config.enabled!==on)return;row.goal=goalAt(date,D,E);rows.push(row);}
    var hash=JSON.stringify({uid:uid,revision:cfg.revision,on:on,rows:rows});if(hash===F.publishHash)return;
    var batch=fs.batch();rows.forEach(function(row){batch.set(fs.doc('friendShares/'+uid+'/days/'+row.date),Object.assign({},row,{revision:cfg.revision,updatedAt:stamp()}));});batch.update(fs.doc('friendShares/'+uid),{updatedAt:stamp()});await batch.commit();if(F.uid===uid&&F.config.revision===cfg.revision)F.publishHash=hash;
    }catch(e){/* con i riepiloghi spenti e le regole del database non ancora aggiornate, la scrittura del solo obiettivo è rifiutata: niente avviso */if(F.opened&&on){F.error=report(e);note();}}finally{F.publishing=false;if(F.uid===uid&&F.config&&(F.config.revision!==cfg.revision||!!F.config.enabled!==on||state.E!==E))queuePublish();}
  }
  function queuePublish(){Games.localChanged();sfidaCambiata();clearTimeout(F.timer);F.timer=setTimeout(publish,900);Mesi.coda();if(F.opened)refreshComparison();}
  async function perform(fn){if(F.busy)return;F.busy=true;F.error='';F.message='';note();try{await fn();}catch(e){F.error=report(e);}finally{F.busy=false;render();}}
  document.addEventListener('submit',function(e){if(e.target.id==='friend-request-form'){e.preventDefault();var code=e.target.elements.code.value;perform(function(){return request(code);});}if(e.target.id==='friend-sharing-form')e.preventDefault();if(e.target.id==='friend-name-form'){e.preventDefault();var nome=e.target.elements.nickname.value;perform(function(){return saveName(nome);});}});
  document.addEventListener('click',function(e){var viewButton=e.target.closest('#tab-amici [data-friends-view],#tab-amici [data-friends-view-go]');if(viewButton){setFriendsView(viewButton.dataset.friendsView||viewButton.dataset.friendsViewGo,false,true);return;}var b=e.target.closest('[data-friend-action]');if(!b)return;var a=b.dataset.friendAction,k=b.dataset.key;
    if(a==='date-prev'||a==='date-next'||a==='date-today'){var n=F.period==='week'?7:1,q=a==='date-today'?todayStr():FD.add(comparisonDate(),a==='date-prev'?-n:n);setComparisonDate(q>todayStr()?todayStr():q);return;}if(a==='amici'){apriAmici();return;}if(a==='select'){Games.leave();if(k!==F.selected){var su=$('.friends-cheer-send');if(su)su.open=false;subscribePeer(k);}render();return;}if(a==='invite'){Games.leave();invite();return;}if(a==='period'){F.period=['week','month','year'].indexOf(k)>=0?k:'today';if(F.selected)subscribePeer(F.selected);render();return;}
    if(a==='refresh'){queuePublish();Mesi.riprova();Games.refresh();if(!F.ready||!F.profile){if(F.uid)load(F.uid);}else if(F.selected)subscribePeer(F.selected);return;}
    perform(async function(){if(a==='activate')return activate();if(a==='copy'){if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(F.profile.code);F.message='Codice copiato.';}else{F.message='Il tuo codice: '+F.profile.code;}return;}
      if(a==='accept'){await fs.doc('friendships/'+k).update({status:'accepted',acceptedAt:stamp()});F.message='Amicizia accettata. Scegli cosa condividere nelle impostazioni.';}
      if(a==='decline')await fs.doc('friendships/'+k).delete();
      if(a==='cheer')return cheer(k);if(a==='spinta')return cheer('forza',k);
      if(a==='cheer-ok'){await fs.doc('friendCheers/'+F.uid+'/from/'+k).delete();F.cheers=F.cheers.filter(function(c){return c.uid!==k;});}
      if(a==='remove'||a==='block'){if(!confirm(a==='block'?'Blocco questa persona? Non potrà più chiederti l’amicizia.':'Tolgo questa persona dai tuoi amici?'))return;return disconnect(k,a==='block');}
      if(a==='unblock'){await profileRef().collection('blocks').doc(k).delete();F.message='Utente sbloccato. Per tornare amici serve una nuova richiesta.';}
    });
  });
  document.addEventListener('change',function(e){if(e.target.matches('#tab-amici [data-friend-date]'))setComparisonDate(e.target.value);if(e.target.matches('#friend-sharing-form input[role=switch]'))cambiaCondiviso(e.target);});
  document.addEventListener('keydown',function(e){var b=e.target.closest('#tab-amici [data-friends-view]');if(!b||['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)<0)return;e.preventDefault();var views=['list','games','settings'],i=views.indexOf(F.view),v=e.key==='Home'?views[0]:e.key==='End'?views[2]:views[(i+(e.key==='ArrowLeft'?2:1))%3];setFriendsView(v,true,true);});
  var originalShow=show;show=function(tab){var wasOpen=F.opened;originalShow(tab);F.opened=tab==='amici';if(F.opened){if(!wasOpen)F.view=Sfida.daVedere()?'games':'list';Games.refresh();guardaFoto();render();if(F.uid&&F.error)load(F.uid);else if(F.selected&&!F.peerUnsub)subscribePeer(F.selected);}else{Games.leave();stopPeer();}};
  var originalRender=renderAll;renderAll=function(){originalRender();Photos.refresh();queuePublish();};
  var originalSync=window.GJ_onSync;window.GJ_onSync=function(st){if(originalSync)originalSync(st);queuePublish();};
  /* riparti: dopo un ripristino (o ricominciando da zero) i giorni di prima non devono più vedersi. Una revisione nuova li nasconde tutti, poi si ripubblica */
  window.GJFriends={chiudi:function(){return load(null);},open:function(){show('amici');},localChanged:queuePublish,rifai:function(){if(F.opened)render();},riparti:function(){var c=F.config;return F.uid&&c&&c.enabled?saveSharing({enabled:true,prefs:c.prefs}).catch(function(){}):Promise.resolve();}};
  if(window.firebase&&firebase.apps&&firebase.apps.length){fs=firebase.firestore();auth=firebase.auth();auth.onAuthStateChanged(function(u){load(u?u.uid:null);});}else render();
  if((location.hash||'')==='#amici')show('amici');
}
