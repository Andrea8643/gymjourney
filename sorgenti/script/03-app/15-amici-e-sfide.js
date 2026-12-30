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
/* GymJourney Challenges v1: pure rules, shared by the page and the server. */
(function(root){
'use strict';
var VERSION='diario-spark-1',DAY=86400000;
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;var t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s&&s>='1900-01-01'&&s<='2200-12-31';}
function add(d,n){if(!date(d))throw Error('Data non valida');return new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);}
function zone(z){try{if(typeof z!=='string'||z.length>64)return false;new Intl.DateTimeFormat('en',{timeZone:z}).format(0);return true;}catch(e){return false;}}
function dayAt(ms,z){var p=new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms)),o={};p.forEach(function(x){o[x.type]=x.value;});return o.year+'-'+o.month+'-'+o.day;}
function midnight(d,z){if(!date(d)||!zone(z))throw Error('Data o fuso non valido');var target=Date.parse(d+'T00:00:00Z'),guess=target;for(var i=0;i<5;i++){var p=new Intl.DateTimeFormat('en-GB',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess)),o={};p.forEach(function(x){o[x.type]=x.value;});var shown=Date.UTC(+o.year,+o.month-1,+o.day,+o.hour,+o.minute,+o.second),delta=target-shown;guess+=delta;if(!delta)break;}if(dayAt(guess,z)!==d)throw Error('Mezzanotte non disponibile in questo fuso');return guess;}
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
function score(n){return 10*n+(n>=5?10:0)+(n===7?20:0);}
function roundDates(r){return Array.from({length:7},function(_,i){return add(r.startDate,i);});}
function round(r,now){var today=dayAt(now,r.timezone),ds=roundDates(r),people={};r.participants.forEach(function(uid){var rows=ds.map(function(d){var e=(r.facts&&r.facts[uid]||{})[d];return {date:d,complete:d<=today&&!!(e&&e.ok),state:d>today?'future':e&&e.ok?'complete':d===today?'open':e?'partial':'unknown'};}),n=rows.filter(function(x){return x.complete;}).length;people[uid]={days:n,points:score(n),rows:rows};});var a=people[r.participants[0]],b=people[r.participants[1]],cooperative=a.days+b.days>=10&&a.days>=4&&b.days>=4;return {people:people,cooperative:cooperative,teamTotal:a.days+b.days,phase:now<r.startMs?'scheduled':now<r.endMs?'active':now<r.settleMs?'settling':'finished',winner:!a.days||!b.days?null:a.points===b.points?'tie':a.points>b.points?r.participants[0]:r.participants[1]};}
function mergeFact(facts,uid,d,ok,ms,deadline){if(!date(d)||!Number.isFinite(ms)||ms>deadline)return false;var own=facts[uid]||(facts[uid]={}),old=own[d];if(old&&old.ms>=ms)return false;own[d]={ok:!!ok,ms:ms};return true;}
var api={VERSION:VERSION,DAY:DAY,date:date,add:add,zone:zone,dayAt:dayAt,midnight:midnight,eligible:eligible,multiplier:multiplier,personal:personal,reconcile:reconcile,REWARDS:REWARDS,unlocked:unlocked,level:level,levelBounds:levelBounds,score:score,roundDates:roundDates,round:round,mergeFact:mergeFact};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GJGame=api;
})(typeof window!=='undefined'?window:this);

/* Spark transport: Firestore only. No Functions, paid scheduler or external server. */
(function(root){
'use strict';
function describeError(e){
  var code=String(e&&e.code||'app-error').replace(/^firestore\//,''),operation=e&&e.gjOperation||'Aggiornamento delle sfide',message;
  if(code==='resource-exhausted')message='Il servizio delle sfide ha raggiunto un limite temporaneo. Riprova più tardi.';
  else if(/unavailable|deadline-exceeded|network|offline/.test(code))message='Non riesco a contattare il servizio delle sfide. I punti restano in attesa: riprova quando sei online.';
  else if(/unauthenticated/.test(code))message='La sessione delle sfide è scaduta. Accedi di nuovo per sincronizzare i punti.';
  else if(/permission-denied/.test(code))message='Il servizio non ha autorizzato l’aggiornamento della sfida. Il diario resta salvato; i punti sono in attesa.';
  else if(/failed-precondition|unimplemented|not-found/.test(code))message='Il servizio delle sfide richiede una verifica tecnica. Il diario resta disponibile.';
  else if(/invalid-argument|out-of-range/.test(code))message='Un dato della sfida non è stato accettato. I punti restano in attesa di sincronizzazione.';
  else if(code==='diary-not-synced')message='La giornata è completa sul dispositivo, ma il diario sul server non è ancora allineato. I punti verranno aggiornati dopo il salvataggio online.';
  else message='Un errore dell’app ha interrotto l’aggiornamento delle sfide. Il diario resta disponibile.';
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
  var C=root.GJGame,uid=null,db=null,sdk=null,epoch=0,peer=null,member=null,other=null,personal=null,calendar={},yearOff={},yearLoaded={},pointers=[],rounds={},roundOff={},off=[],loading=false,available=true,syncing=false,again=false,lastHash='',personalLoaded=false;
  function error(s){throw Error(s);}
  function stamp(){return sdk.firestore.FieldValue.serverTimestamp();}
  function millis(t){return t&&typeof t.toMillis==='function'?t.toMillis():0;}
  function ref(p){return db.doc(p);}
  function today(){return C.dayAt(Date.now(),member&&member.timezone||'Europe/Rome');}
  function enabled(){return !!(member&&member.enabled);}
  function profile(){if(!member)return null;var p=C.personal(calendar,today()),teams=personal&&personal.teams||{};return {enabled:member.enabled,ready:personalLoaded&&(!personal||(personal.years||[]).every(function(y){return yearLoaded[y];})),timezone:member.timezone,equipped:member.frame,title:member.title,badges:personal&&personal.badges||[],stats:Object.assign({},p,{xp:p.xp+50*Object.keys(teams).length})};}
  function emit(){var value={profile:profile(),member:other,rounds:Object.keys(rounds).map(function(k){return rounds[k];}),pointers:pointers.map(function(p){var g=rounds[p.gameId];return g?Object.assign({},p,{status:g.status,open:g.status==='pending'||g.status==='active',pending:g.status==='pending'&&g.to===uid,untilMs:g.status==='pending'?g.expiresMs:g.status==='active'?g.settleMs:0}):p;}).filter(function(p){return p.open&&p.untilMs>Date.now()&&ctx.env().friends.some(function(f){return f.uid===p.peerUid;});}),loading:loading,available:available};var key=JSON.stringify(value);if(key===lastEmission)return;lastEmission=key;notify(value);}
  var retryAt=0,lastEmission='',lastFailure='';
  function failure(e){available=false;loading=false;retryAt=Math.max(retryAt,Date.now()+30000);var d=describeError(e),key=JSON.stringify(d);if(key!==lastFailure){lastFailure=key;notify({error:d.message,diagnostic:d});}emit();}
  function listenerFailure(operation){var generation=epoch;return function(e){if(generation===epoch)failure(contextError(e,operation));};}
  function pointer(g,u){return {gameId:g.id,from:g.from,to:g.to,peerUid:g.from===u?g.to:g.from,status:g.status,pending:g.status==='pending'&&g.to===u,open:g.status==='pending'||g.status==='active',until:sdk.firestore.Timestamp.fromMillis(g.status==='pending'?g.expiresMs:g.status==='active'?g.settleMs:0),updatedAt:stamp()};}
  function writePointers(batch,g){g.participants.forEach(function(u){batch.set(ref('sparkGamePersonal/'+u+'/inbox/'+g.id),pointer(g,u));});}
  function decorate(v,id,facts){var g=Object.assign({},v,{id:id,createdMs:millis(v.createdAt),updatedMs:Math.max(millis(v.updatedAt),...Object.keys(facts||{}).flatMap(function(u){return Object.keys(facts[u]).map(function(d){return facts[u][d].ms;});})),facts:facts||{}});if(g.status==='active'||g.status==='settled'){g.dates=C.roundDates(g);g.progress=C.round(g,Date.now());}return g;}
  function cancelWatch(id){var w=roundOff[id];if(w){w.forEach(function(f){f();});delete roundOff[id];}delete rounds[id];}
  function watchRound(id){
    if(roundOff[id])return;var e=epoch,g0=null,facts={},factsReady=false;
    function update(){if(e!==epoch||!g0)return;rounds[id]=Object.assign(decorate(g0,id,facts),{factsAvailable:factsReady});emit();if(enabled()&&ctx.ready&&ctx.ready())sync().catch(failure);}
    var stop=ref('sparkGameRounds/'+id).onSnapshot({includeMetadataChanges:true},function(s){if(e!==epoch||s.metadata&&s.metadata.hasPendingWrites)return;if(!s.exists){cancelWatch(id);emit();return;}g0=s.data();update();},function(){if(e!==epoch)return;cancelWatch(id);pointers=pointers.map(function(p){return p.gameId===id?Object.assign({},p,{open:false,pending:false}):p;});emit();});
    roundOff[id]=[stop];
    var stopDays=ref('sparkGameRounds/'+id).collection('days').onSnapshot({includeMetadataChanges:true},function(q){if(e!==epoch||q.metadata&&(q.metadata.hasPendingWrites||q.metadata.fromCache))return;factsReady=true;facts={};q.docs.forEach(function(s){var d=s.data();(facts[d.uid]||(facts[d.uid]={}))[d.date]={ok:d.ok,ms:millis(d.updatedAt)};});update();},function(){if(e!==epoch)return;factsReady=false;update();var listeners=roundOff[id]||[];delete roundOff[id];listeners.forEach(function(f){f();});});roundOff[id].push(stopDays);
  }
  function watchNeeded(){
    if(!uid||!enabled())return;var ids=[],sorted=pointers.slice().sort(function(a,b){return b.updatedMs-a.updatedMs;});
    sorted.forEach(function(p){if(p.open&&p.untilMs>Date.now()&&ctx.env().friends.some(function(f){return f.uid===p.peerUid;}))ids.push(p.gameId);});
    var chosen=sorted.find(function(p){return p.peerUid===peer;});if(chosen)ids.push(chosen.gameId);
    Object.keys(roundOff).forEach(function(k){if(!ids.includes(k))cancelWatch(k);});ids.forEach(watchRound);emit();
  }
  function watchYears(){
    var years=personal&&personal.years||[],e=epoch;
    Object.keys(yearOff).forEach(function(y){if(!years.includes(y)){yearOff[y]();delete yearOff[y];delete yearLoaded[y];}});
    Object.keys(calendar).forEach(function(d){if(!years.includes(d.slice(0,4)))delete calendar[d];});
    years.forEach(function(y){if(yearOff[y])return;yearOff[y]=ref('sparkGamePersonal/'+uid+'/calendar/'+y).onSnapshot(function(s){if(e!==epoch||!yearOff[y]||s.metadata&&s.metadata.hasPendingWrites)return;var next={};Object.keys(calendar).forEach(function(d){if(d.slice(0,4)!==y)next[d]=calendar[d];});Object.assign(next,s.exists?s.data().days||{}:{});calendar=next;yearLoaded[y]=true;emit();},listenerFailure('Caricamento della costanza personale'));});
  }
  function select(p){peer=p||null;if(off.peer){off.peer();off.peer=null;}other=null;if(!uid||!peer){emit();return;}var e=epoch,target=peer;off.peer=ref('sparkGameMembers/'+peer).onSnapshot(function(s){if(e!==epoch||peer!==target||s.metadata&&s.metadata.hasPendingWrites)return;other=s.exists?s.data():{enabled:false};if(!other.enabled)Object.keys(rounds).forEach(function(id){if(rounds[id].participants.includes(peer))cancelWatch(id);});emit();},function(){if(e!==epoch)return;other={enabled:false,unknown:true};Object.keys(rounds).forEach(function(id){if(rounds[id].participants.includes(target))cancelWatch(id);});emit();});watchNeeded();}
  function disconnect(){epoch++;off.forEach(function(f){f();});if(off.peer)off.peer();off=[];Object.keys(yearOff).forEach(function(k){yearOff[k]();});yearOff={};yearLoaded={};Object.keys(roundOff).forEach(cancelWatch);uid=null;peer=null;member=null;other=null;personal=null;calendar={};pointers=[];rounds={};loading=false;syncing=false;again=false;lastHash='';personalLoaded=false;retryAt=0;lastEmission='';lastFailure='';available=true;}
  function connect(id){
    if(uid===id)return;disconnect();uid=id;if(!id)return;sdk=ctx.sdk||root.firebase;if(!sdk||!sdk.apps.length){failure();return;}db=sdk.firestore();loading=true;available=true;var e=epoch;
    off.push(ref('sparkGameMembers/'+uid).onSnapshot({includeMetadataChanges:true},function(s){if(e!==epoch||s.metadata&&s.metadata.hasPendingWrites)return;member=s.exists?s.data():null;loading=false;if(!enabled())available=true;if(!enabled())Object.keys(roundOff).forEach(cancelWatch);else{watchNeeded();if(ctx.ready&&ctx.ready())sync().catch(failure);}emit();},listenerFailure('Caricamento della partecipazione alle sfide')));
    off.push(ref('sparkGamePersonal/'+uid).onSnapshot(function(s){if(e!==epoch||s.metadata&&s.metadata.hasPendingWrites)return;personal=s.exists?s.data():null;personalLoaded=true;watchYears();emit();},listenerFailure('Caricamento dei progressi personali')));
    off.push(ref(achievementResetPath(uid)).onSnapshot({includeMetadataChanges:true},function(s){
      if(e!==epoch||!s.exists||s.metadata&&(s.metadata.hasPendingWrites||s.metadata.fromCache))return;
      lastHash='';if(ctx.ready&&ctx.ready())sync().catch(failure);
    },listenerFailure('Aggiornamento del reset dei traguardi')));
    off.push(ref('sparkGamePersonal/'+uid).collection('inbox').orderBy('updatedAt','desc').limit(30).onSnapshot({includeMetadataChanges:true},function(q){if(e!==epoch||q.metadata&&q.metadata.hasPendingWrites)return;pointers=q.docs.map(function(s){var p=s.data();return Object.assign({},p,{updatedMs:millis(p.updatedAt),untilMs:millis(p.until)});});watchNeeded();},listenerFailure('Caricamento degli inviti alle sfide')));emit();
  }
  async function syncPersonal(raw){
    var e=epoch,me=uid,rootRef=ref('sparkGamePersonal/'+me),markerRef=ref(achievementResetPath(me)),day=today();
    for(var attempt=0;attempt<2;attempt++){
      var markerSnap=await markerRef.get({source:'server'}), marker=markerSnap.exists?markerSnap.data():null;
      var source=await personalDiarySinceReset(db,me,marker,raw), resetAt=marker?millis(marker.at):0, team={};
      Object.keys(rounds).forEach(function(id){var g=rounds[id];if(g.status==='settled'&&(!resetAt||g.settleMs>resetAt)&&g.progress&&g.progress.cooperative)team[id]=true;});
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
  async function syncFacts(raw){
    var me=uid,e=epoch,now=Date.now(),writes=[];
    Object.keys(rounds).forEach(function(id){var g=rounds[id];if(g.status!=='active'||g.factsAvailable===false||now>=g.settleMs)return;g.dates.forEach(function(d,i){if(now<g.boundaries[i])return;var old=g.facts&&g.facts[me]&&g.facts[me][d],v=raw[d],ok=C.eligible(v);if((!v&&!old)||old&&old.ok===ok)return;writes.push({id:id,day:{uid:me,date:d,index:i,ok:ok,updatedAt:stamp()}});});});
    for(var i=0;i<writes.length;i+=1){if(e!==epoch)return;var w=writes[i];try{
      await db.runTransaction(async function(tx){
        var diaryRef=ref('users/'+me+'/days/'+w.day.date),source=await tx.get(diaryRef),raw=source.exists?source.data():null,day=serverDiary(raw),ok=C.eligible(day);
        if(ok!==w.day.ok){var waiting=new Error('La conferma locale e il diario salvato sul server non coincidono ancora.');waiting.code='diary-not-synced';throw waiting;}
        if(e!==epoch||uid!==me)return;
        // Private native mirrors let the existing rules verify the same saved diary.
        // The encoded f/j payload, revision, notes and all user values stay untouched.
        if(source.exists&&(raw.f||typeof raw.j==='string')){
          var kcal=day&&(typeof day.kcal==='number'||typeof day.kcal==='string')?day.kcal:null,state=day&&day.st&&typeof day.st.kcal==='string'?day.st.kcal:'mancante';
          tx.update(diaryRef,{kcal:kcal,st:{kcal:state}});
        }
        tx.set(ref('sparkGameRounds/'+w.id+'/days/'+me+'~'+w.day.date),w.day);
      });
    }catch(err){throw contextError(err,'Conferma della giornata della sfida',w.day.date);}}
  }
  async function sync(force){
    if(!uid||!enabled()||!ctx.ready||!ctx.ready()||root.GJ_backup&&root.GJ_backup.restoring()||!force&&Date.now()<retryAt)return;if(syncing){again=true;return;}syncing=true;var e=epoch,success=false;
    try{var rows={},summary=[];ctx.days().forEach(function(v,d){rows[d]=v;summary.push([d,v&&v.kcal,v&&v.st&&v.st.kcal]);});summary.sort(function(a,b){return a[0].localeCompare(b[0]);});var key=JSON.stringify([uid,today(),summary,Object.keys(rounds).map(function(id){return [id,rounds[id].status,!!(rounds[id].status==='settled'&&rounds[id].progress&&rounds[id].progress.cooperative)];})]);if(force||key!==lastHash){try{await syncPersonal(rows);}catch(err){throw contextError(err,'Sincronizzazione della costanza personale');}if(e!==epoch)return;lastHash=key;}await syncFacts(rows);available=true;retryAt=0;lastFailure='';success=true;emit();}
    catch(err){if(e!==epoch)return;retryAt=Date.now()+30000;again=false;available=false;throw err;}
    finally{if(e===epoch){syncing=false;if(success&&again){again=false;Promise.resolve().then(function(){return sync();}).catch(failure);}}}
  }
  async function transition(g,status,fields){
    var batch=db.batch(),next=Object.assign({},g,fields||{},{status:status});
    batch.update(ref('sparkGameRounds/'+g.id),Object.assign({status:status,updatedAt:stamp()},fields||{}));
    if(['active','cancelled','declined'].includes(status))g.participants.forEach(function(u){batch.set(ref('sparkGameLocks/'+u),{gameId:g.id,until:sdk.firestore.Timestamp.fromMillis(status==='active'?next.settleMs:0)});});
    await batch.commit();var indexBatch=db.batch();writePointers(indexBatch,next);await indexBatch.commit();
  }
  async function readRound(id){var s=await ref('sparkGameRounds/'+id).get({source:'server'});if(!s.exists)return null;var q=await ref('sparkGameRounds/'+id).collection('days').get({source:'server'}),facts={};q.docs.forEach(function(s){var v=s.data();(facts[v.uid]||(facts[v.uid]={}))[v.date]={ok:v.ok,ms:millis(v.updatedAt)};});return decorate(s.data(),id,facts);}
  async function refresh(){
    if(!uid||!enabled())return;var e=epoch;
    // Bounded catch-up; no hourly server or scans of all users.
    var due=pointers.filter(function(p){var g=rounds[p.gameId];return p.open&&p.untilMs<=Date.now()||g&&p.status!==g.status;}).slice(0,10);
    for(var p of due){if(e!==epoch)return;try{var g=await readRound(p.gameId);if(g&&g.status==='pending'&&g.expiresMs<=Date.now())await transition(g,'expired');else if(g&&g.status==='active'&&g.settleMs<=Date.now()){await transition(g,'settled');rounds[g.id]=Object.assign(g,{status:'settled'});}else if(g){var repair=db.batch();writePointers(repair,g);await repair.commit();}}catch(x){if(!/permission-denied/.test(String(x&&x.code)))throw x;}}
    Object.keys(rounds).forEach(function(id){var g=rounds[id];if(g.status==='active'||g.status==='settled')g.progress=C.round(g,Date.now());});await sync(true);watchNeeded();emit();
  }
  async function action(data){
    if(!uid)error('Accedi al tuo account.');data=data||{};var me=uid,a=data.action,e=epoch;
    if(a==='enable'){
      if(data.consent!==true||!C.zone(data.timezone))error('Conferma la partecipazione alle sfide.');
      var p=await ref('socialProfiles/'+me).get({source:'server'});if(!p.exists)error('Crea prima il tuo codice amico.');
      await ref('sparkGameMembers/'+me).set({enabled:true,timezone:member&&member.timezone||data.timezone,frame:member&&member.frame||'base',title:member&&member.title||'',updatedAt:stamp()});
      if(e===epoch){member=Object.assign({},member||{timezone:data.timezone,frame:'base',title:''},{enabled:true});await sync(true);}return {ok:true};
    }
    if(!enabled())error('Attiva prima la partecipazione alle sfide.');
    if(a==='disable'){
      // Revoke availability first; game data immediately becomes unreadable to the peer.
      var b=db.batch();b.set(ref('sparkGameMembers/'+me),{enabled:false,timezone:member.timezone,frame:'base',title:'',updatedAt:stamp()});
      pointers.filter(function(p){return p.open&&p.untilMs>Date.now();}).forEach(function(p){var g={id:p.gameId,from:p.from,to:p.to,participants:[p.from,p.to],status:'cancelled'};b.update(ref('sparkGameRounds/'+g.id),{status:'cancelled',updatedAt:stamp()});writePointers(b,g);g.participants.forEach(function(u){b.set(ref('sparkGameLocks/'+u),{gameId:g.id,until:sdk.firestore.Timestamp.fromMillis(0)});});});await b.commit();return {ok:true};
    }
    if(a==='refresh'){await refresh();return {ok:true};}
    if(a==='equip'){var reward=C.REWARDS.find(function(r){return r.id===data.reward;});if(!reward||!personal||!personal.badges.includes(reward.id))error('Questo premio non è ancora sbloccato.');await ref('sparkGameMembers/'+me).set({enabled:true,timezone:member.timezone,frame:reward.frame||member.frame,title:reward.title,updatedAt:stamp()});return {ok:true};}
    if(a==='invite'){
      if(!ctx.env().friends.some(function(f){return f.uid===data.peer;}))error('Scegli un amico accettato.');await refresh();
      // A server timestamp anchors expiry without trusting the device clock.
      await ref('sparkGameMembers/'+me).update({updatedAt:stamp()});
      var id=crypto.randomUUID(),target=data.peer,g;
      await db.runTransaction(async function(tx){
        var both=await Promise.all([tx.get(ref('sparkGameMembers/'+me)),tx.get(ref('sparkGameMembers/'+target)),tx.get(ref('sparkGameLocks/'+me)),tx.get(ref('sparkGameLocks/'+target))]);
        if(both.slice(0,2).some(function(s){return !s.exists||!s.data().enabled;}))error('Entrambi dovete attivare le sfide.');
        for(var i=2;i<4;i++)if(both[i].exists&&millis(both[i].data().until)>Date.now())error('Uno di voi ha già una sfida o un invito attivo.');
        var names={};names[me]=String(ctx.name?ctx.name():'Tu').slice(0,40)||'Tu';names[target]=ctx.env().friends.find(function(f){return f.uid===target;}).name.slice(0,40)||'Amico';
        var anchor=both[0].data().updatedAt,expires=Math.floor(millis(anchor))+7*C.DAY;
        g={id:id,from:me,to:target,participants:[me,target],names:names,status:'pending',timezone:both[0].data().timezone,rulesVersion:C.VERSION,createdAt:anchor,expiresMs:expires,updatedAt:stamp()};tx.set(ref('sparkGameRounds/'+id),g);
        [me,target].forEach(function(u){tx.set(ref('sparkGameLocks/'+u),{gameId:id,until:sdk.firestore.Timestamp.fromMillis(expires)});});writePointers(tx,g);
      });
      return {ok:true,id:id};
    }
    if(a==='respond'){
      var g=await readRound(data.gameId);if(!g||g.status!=='pending')error('Invito non più disponibile.');
      if(data.accept===true){if(g.to!==me)error('Solo il destinatario può accettare.');var start=C.add(C.dayAt(Date.now(),g.timezone),1),dates=[],boundaries=[];for(var n=0;n<8;n++){var date=C.add(start,n);boundaries.push(C.midnight(date,g.timezone));if(n<7)dates.push(date);}await transition(g,'active',{acceptedAt:stamp(),startDate:dates[0],endDate:dates[6],boundaries:boundaries,startMs:boundaries[0],endMs:boundaries[7],settleMs:boundaries[7]+2*C.DAY});}
      else await transition(g,g.from===me?'cancelled':'declined');return {ok:true};
    }
    error('Operazione non riconosciuta.');
  }
  async function cancelPeer(p){for(var v of pointers.filter(function(x){return x.peerUid===p&&x.open&&x.untilMs>Date.now();})){await transition({id:v.gameId,from:v.from,to:v.to,participants:[v.from,v.to]},'cancelled');}}
  return {cancelPeer:cancelPeer,connect:connect,disconnect:disconnect,select:select,action:action,refresh:refresh,localChanged:function(){sync().catch(failure);},tick:function(){Object.keys(rounds).forEach(function(id){var g=rounds[id];if(g.status==='active'||g.status==='settled')g.progress=C.round(g,Date.now());});emit();}};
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

/* Opt-in social game. Numerical food/weight sharing remains under its existing preferences. */
(function(root){
'use strict';
function create(ctx){
  var C=root.GJGame,S={uid:null,profile:null,member:null,peer:null,rounds:[],pointers:[],loading:false,available:true,busy:false,message:'',error:'',unsub:[],peerOff:null,epoch:0,read:0,timer:null,dialog:null,opener:null,lastXp:null,celebrate:false,lastRefresh:0};
  var esc=ctx.esc;
  var Free=root.GJGameSpark.create(ctx,function(v){if(v.error){S.error=v.error;S.transportError=v.error;S.errorDiagnostic=v.diagnostic||null;changed();return;}if(v.available&&S.error===S.transportError){S.error='';S.transportError='';S.errorDiagnostic=null;}var xp=v.profile&&v.profile.stats&&v.profile.stats.xp;if(S.lastXp!=null&&xp>S.lastXp){S.celebrate=true;setTimeout(function(){S.celebrate=false;},1200);}S.lastXp=xp;S.profile=v.profile;S.member=v.member;S.rounds=v.rounds;S.pointers=v.pointers;S.loading=v.loading;S.available=v.available;changed();});
  function env(){return ctx.env();}
  function today(){var p=S.profile;return C.dayAt(Date.now(),p&&p.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome');}
  function day(d){return new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{day:'numeric',month:'short',timeZone:'UTC'});}
  function stamp(ms){return ms?new Date(ms).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'In attesa';}
  function button(a,label,key,extra){return '<button type="button" class="gg-btn'+(extra==='primary'?' gg-primary':'')+'" data-game-action="'+a+'"'+(key?' data-key="'+esc(key)+'"':'')+(S.busy&&['enable','disable','disable-confirm','refresh','invite','accept','decline','equip'].includes(a)?' disabled':'')+'>'+label+'</button>';}
  function avatar(name,frame,own,uid,cls){var image=ctx.avatar&&ctx.avatar(uid);if(typeof image!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(image))image=null;return '<span class="gg-avatar gg-frame-'+esc(frame||'base')+(own?' gg-own':' gg-peer')+(cls?' '+cls:'')+'" aria-hidden="true">'+(image?'<img src="'+esc(image)+'" alt="" decoding="async">':esc(String(name||'?').slice(0,1).toUpperCase()))+'</span>';}
  function mio(cls){return avatar(ctx.name()||'Tu',S.profile&&S.profile.equipped,true,S.uid,cls);}
  function suo(uid,name,cls){return avatar(name,S.member&&uid===env().selected?S.member.frame:null,false,uid,cls);}
  function stats(){
    if(S.profile&&S.profile.enabled&&S.profile.ready)return S.profile.stats;
    var rows={};ctx.days().forEach(function(v,k){rows[k]=v;});return C.personal(C.reconcile({},rows,today(),true),today());
  }
  function statusMessage(){var d=S.errorDiagnostic;return S.error||S.message?'<div class="gg-message'+(S.error?' gg-error':'')+'" role="status"><span>'+esc(S.error||S.message)+'</span>'+(S.error&&d?'<div class="gg-error-actions">'+button('refresh','Riprova sincronizzazione')+'<details class="gg-error-details"><summary>Dettagli del problema</summary><dl><div><dt>Operazione</dt><dd>'+esc(d.operation)+(d.date?' · '+esc(d.date):'')+'</dd></div><div><dt>Codice</dt><dd>'+esc(d.code)+'</dd></div></dl><p>'+esc(d.detail)+'</p></details></div>':'')+'</div>':'';}

  function changed(){ctx.changed();}
  function callable(){return function(data){return Free.action(data);};}
  function failure(e){if(root.GJGameSpark.describeError){var d=root.GJGameSpark.describeError(e);S.errorDiagnostic=d;return d.message;}return e&&e.message||'Operazione non completata. Riprova.';}

  async function run(data){
    if(S.busy)return;S.busy=true;S.error='';S.errorDiagnostic=null;S.message='';changed();var epoch=S.epoch;
    try{var fn=callable();await fn(data);if(epoch!==S.epoch)return;S.available=true;S.message=data.action==='enable'?'Sfide attive.':data.action==='invite'?'Invito inviato.':data.action==='equip'?'Titolo cambiato.':data.action==='disable'?'Sfide spente.':'Aggiornato.';if(data.action==='respond')closeDialog();}
    catch(e){if(epoch===S.epoch)S.error=failure(e);}
    finally{if(epoch===S.epoch){S.busy=false;changed();}}
  }
  function select(uid){S.peer=uid;Free.select(uid);}
  function disconnect(){S.epoch++;clearInterval(S.timer);closeDialog();Free.disconnect();S.uid=null;S.profile=null;S.rounds=[];S.pointers=[];S.member=null;S.peer=null;S.loading=false;S.busy=false;S.error='';S.message='';S.lastXp=null;S.lastRefresh=0;}
  function connect(uid){if(S.uid===uid)return;disconnect();S.uid=uid;if(!uid)return;Free.connect(uid);S.timer=setInterval(function(){if(!S.uid)return;Free.tick();if(env().opened){Free.localChanged();if(Date.now()-S.lastRefresh>300000){S.lastRefresh=Date.now();Free.refresh().catch(function(e){S.error=failure(e);changed();});}}},60000);}
  function pendingCount(){return S.profile&&S.profile.enabled?S.pointers.filter(function(x){return x.pending&&x.open;}).length:0;}
  function current(){var peer=env().selected;return S.rounds.filter(function(g){return g.participants.includes(peer);}).sort(function(a,b){return (b.createdMs||0)-(a.createdMs||0);})[0]||null;}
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
  function rulesHTML(){return '<div class="gg-rules"><p>Sette giorni con un amico: vince chi completa più giorni di diario. Quanto mangi non conta.</p><dl><div><dt>Ogni giorno completo</dt><dd>+10</dd></div><div><dt>Quando arrivi a 5 giorni</dt><dd>+10</dd></div><div><dt>Se li completi tutti e 7</dt><dd>+20</dd></div></dl><p>Fino a 100 punti a testa. Si parte dalla mezzanotte dopo il sì, e alla fine ci sono altri due giorni per sincronizzare il telefono.</p></div>';}
  function rewardCards(){var B=root.GJBadge,owned=S.profile&&S.profile.badges||[],q=stats();return '<div class="mz-fila mz-titoli">'+C.REWARDS.map(function(r){var yes=owned.includes(r.id),x={id:r.id,reward:true,at:r.at,done:yes,goal:r.at||1,current:r.at?Math.min(q.record,r.at):0};return '<button type="button" class="mz-b'+(yes?' is-on':'')+'" data-game-action="reward" data-key="'+r.id+'" aria-label="'+esc(r.title+(yes?': sbloccato':': da sbloccare'))+'">'+B.coin(x)+'<b>'+esc(r.title)+'</b></button>';}).join('')+'</div>';}

  function stateLabel(x){return {complete:'Completo',open:'Oggi in corso',partial:'Da completare',unknown:'Dati non disponibili',future:'Deve ancora iniziare',pending:'In attesa di sincronizzazione'}[x.state]||'In attesa';}
  function displayRow(x,own,g){return own&&g&&g.status==='active'&&Date.now()<g.settleMs&&x.date<=C.dayAt(Date.now(),g.timezone)&&!x.complete&&C.eligible(ctx.days().get(x.date))?Object.assign({},x,{state:'pending'}):x;}
  /* le due facce, sempre: da una parte tu, dall'altra l'amico */
  function facce(peer,name,mezzo){return '<div class="sf-due"><div class="sf-p is-me">'+mio()+'<b>Tu</b></div><span class="sf-vs">'+(mezzo||'VS')+'</span><div class="sf-p is-pe">'+suo(peer,name)+'<b>'+esc(corto(name))+'</b></div></div>';}
  function corto(n){n=String(n||'Amico');return n.length>12&&n.indexOf(' ')>0?n.split(' ')[0]:n;}
  function roundHTML(g){
    var uid=S.uid,peer=g.participants.find(function(u){return u!==uid;}),name=g.names[peer]||'Amico',short=corto(name);
    if(g.status==='pending'){var mia=g.to===uid;return '<section class="gg-card sf-c">'+facce(peer,name)+'<h3>'+esc(mia?name+' ti sfida':'Hai sfidato '+name)+'</h3><p>Sette giorni: vince chi completa più giorni di diario. '+(mia?'Se accetti, si parte a mezzanotte.':'Si parte la mezzanotte dopo il suo sì.')+'</p><div class="gg-actions">'+(mia?button('accept','Accetta la sfida',g.id,'primary')+button('decline','Rifiuta',g.id):button('decline','Annulla l’invito',g.id))+button('rules','Le regole')+'</div>'+(g.expiresMs?'<small>L’invito scade il '+new Date(g.expiresMs).toLocaleDateString('it-IT',{day:'numeric',month:'long'})+'.</small>':'')+'</section>';}
    if(!['active','settled'].includes(g.status))return '<section class="gg-card sf-c">'+facce(peer,name)+'<h3>'+({declined:'Invito rifiutato',cancelled:'Sfida annullata',expired:'Invito scaduto'}[g.status]||'Sfida conclusa')+'</h3><p>'+esc(g.reason||'Ne puoi cominciare un’altra quando vuoi.')+'</p><div class="gg-actions">'+button('invite','Nuova sfida',peer,'primary')+'</div></section>';
    if(g.factsAvailable===false)return '<section class="gg-card sf-c">'+facce(peer,name)+'<h3>Sto cercando i punti</h3><p>Se non arrivano, controlla la connessione.</p><div class="gg-actions">'+button('refresh','Riprova')+'</div></section>';
    var value=g.progress||C.round(g,Date.now()),mine=value.people[uid],theirs=value.people[peer],phase=g.status==='settled'?'finished':C.round(g,Date.now()).phase,waitingFinal=phase==='finished'&&g.status!=='settled';
    var vinco=value.winner===uid,pari=value.winner==='tie',result=phase==='finished'?(waitingFinal?'Finita. Aspetto gli ultimi dati.':pari?'Pari: stesso impegno.':vinco?'Hai vinto questa sfida.':value.winner?'Ha vinto '+name+'.':'Finita senza un confronto completo.'):'';
    var dates=C.roundDates(g),currentDay=C.dayAt(Date.now(),g.timezone),own=mine.rows.map(function(x){return displayRow(x,true,g);}),oth=theirs.rows;
    function streak(rows){var n=0;for(var i=rows.length-1;i>=0;i--){var x=rows[i];if(!x||x.date>currentDay)continue;if(x.complete)n++;else if(x.date===currentDay)continue;else break;}return n;}
    var todayRow=own.find(function(x){return x.date===currentDay;}),open=phase==='active'&&todayRow&&!todayRow.complete&&todayRow.state!=='pending',next=mine.days+1,gain=10+(next===5?10:0)+(next===7?20:0),idx=dates.indexOf(currentDay);
    var badge=phase==='scheduled'?'Parte il '+day(g.startDate):phase==='active'?(currentDay===g.endDate?'Ultimo giorno':'Giorno '+(idx+1)+' di 7'):phase==='settling'?'Ultimi dati':waitingFinal?'Quasi finita':pari?'Pari':vinco?'Hai vinto':value.winner?'Vince '+short:'Finita';
    var diff=mine.points-theirs.points,avanti=phase==='finished'&&!waitingFinal?value.winner===uid?'me':value.winner===peer?'pe':'':'';
    var msg=phase==='scheduled'?'Si parte il <b>'+day(g.startDate)+'</b>.':phase==='finished'?esc(result):(diff>0?'Sei avanti di <b>'+diff+' punti</b>.':diff<0?'<b>'+esc(short)+'</b> è avanti di <b>'+(-diff)+' punti</b>.':'Siete <b>pari</b>.');
    var gm=Math.max(mine.points,0),gp=Math.max(theirs.points,0),zero=!gm&&!gp;
    var tug='<div class="gz-tug'+(zero?' is-zero':'')+'" role="img" aria-label="'+esc('Tu '+mine.points+' punti, '+name+' '+theirs.points+' punti')+'"><i class="is-me" style="flex-grow:'+(zero?1:Math.max(gm,3))+'"></i><i class="is-pe" style="flex-grow:'+(zero?1:Math.max(gp,3))+'"></i></div>';
    function persona(side,u,n,x,rows){var f=streak(rows);return '<button type="button" class="sf-p is-'+side+(avanti===side?' is-vince':'')+'" data-game-action="score" data-key="'+esc(u)+'" aria-label="'+esc((side==='me'?'Tu':n)+': '+x.points+' punti, '+x.days+' giorni completi su 7. Vedi quali')+'">'+(side==='me'?mio():suo(u,n))+'<b>'+(side==='me'?'Tu':esc(corto(n)))+'</b><small>'+x.days+(x.days===1?' giorno':' giorni')+' su 7</small>'+(f>1?'<em>'+prSvg('calorie')+f+' di fila</em>':'')+'</button>';}
    var share='<button type="button" class="gg-share" data-share-duel data-own="'+mine.points+'" data-peer-pts="'+theirs.points+'" data-own-days="'+mine.days+'" data-peer-days="'+theirs.days+'" data-peer="'+esc(name)+'" data-period="'+esc(day(g.startDate)+' – '+day(g.endDate))+'" data-result="'+esc(result||'Il tuo passo. Il suo passo. Insieme.')+'" data-team="'+(value.teamTotal!=null?value.teamTotal:'')+'">'+prSvg('carica')+'Condividi</button>';
    var cta=open?button('open-day','Completa il diario di oggi: +'+gain,currentDay,'primary'):phase==='active'?'<p class="gz-done">'+(todayRow&&todayRow.state==='pending'?'Il diario di oggi è completo: i punti arrivano fra poco.':'Oggi hai già fatto il tuo passo.')+'</p>':phase==='settling'?'<p class="gz-done">C’è ancora tempo per sincronizzare, fino al '+stamp(g.settleMs)+'.</p>':g.status==='settled'?button('invite','La rivincita?',peer,'primary'):phase==='finished'?button('refresh','Aggiorna il risultato',null,'primary'):'';
    var hero='<section class="gg-card sf-c sf-hero"><div class="sf-top"><span>'+day(g.startDate)+' – '+day(g.endDate)+'</span><span class="gz-badge">'+esc(badge)+'</span></div>'
      +'<div class="sf-due">'+persona('me',uid,ctx.name()||'Tu',mine,own)+'<div class="sf-pt"><p><b class="is-me">'+mine.points+'</b><i aria-hidden="true">–</i><b class="is-pe">'+theirs.points+'</b></p><small>punti su 100</small></div>'+persona('pe',peer,name,theirs,oth)+'</div>'+tug+'<p class="gz-msg">'+msg+'</p>'+cta+'<div class="gz-tools">'+button('rules','Le regole')+share+'</div></section>';
    /* giorno per giorno: la foto di ognuno, con la spunta se quel giorno il diario è completo */
    function gettone(side,x,t){var st=!x?'miss':x.complete?'done':x.state==='pending'?'wait':t?'open':'miss';return '<span class="sf-g is-'+side+' is-'+st+'">'+(side==='me'?mio():suo(peer,name))+(st==='done'?'<i>'+prSvg('spunta')+'</i>':st==='wait'?'<i>…</i>':'')+'</span>';}
    function dayRow(d){var i=dates.indexOf(d),a=own[i],b=oth[i],t=d===currentDay,ac=!!(a&&a.complete),bc=!!(b&&b.complete),wait=!!(a&&a.state==='pending'),lab,cls;
      if(ac&&bc){cls='both';lab='Tutti e due';}
      else if(t){cls='open';lab=ac?'Tu sì, '+esc(short)+' può ancora':wait?'Il tuo sta arrivando':bc?esc(short)+' sì, ora tocca a te':'Ancora aperto';}
      else if(wait){cls='me';lab='Il tuo sta arrivando';}
      else if(ac){cls='me';lab='Solo tu';}else if(bc){cls='pe';lab='Solo '+esc(short);}else{cls='none';lab='Nessuno dei due';}
      var wd=new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'short',timeZone:'UTC'});
      return '<button type="button" class="gz-day'+(t?' is-today':'')+'" data-game-action="day" data-key="'+d+'" aria-haspopup="dialog" aria-label="'+esc(day(d)+': tu '+stateLabel(a||{})+', '+name+' '+stateLabel(b||{}))+'"><span class="gz-date"><b>'+(t?'Oggi':wd.charAt(0).toUpperCase()+wd.slice(1,3))+'</b><small>'+(t?wd+' '+Number(d.slice(-2)):day(d))+'</small></span>'+gettone('me',a,t)+gettone('pe',b,t)+'<span class="gz-lab is-'+cls+'">'+lab+'</span><span class="gz-chev" aria-hidden="true">›</span></button>';}
    var past=dates.filter(function(d){return d<=currentDay;}).reverse();
    var list=past.length?'<section class="gg-card gz-days"><div class="gz-dh"><h3>Giorno per giorno</h3><small>La spunta vuol dire diario completo</small></div>'+past.map(dayRow).join('')+'</section>':'';
    /* la missione di squadra: chi ha già fatto la sua parte */
    var tt=value.teamTotal||0,dm=Math.min(mine.days,10),dp=Math.min(theirs.days,10-dm);
    function parte(side,n,x){var q=Math.min(4,x.days);return '<li class="is-'+side+'">'+(side==='me'?mio():suo(peer,name))+'<div><p><b>'+(side==='me'?'Tu':esc(corto(n)))+'</b><span>'+(x.days>=4?x.days+' giorni, fatto':q+' di 4')+'</span></p><div class="pr-barra"><i style="width:'+q*25+'%"></i></div></div></li>';}
    var team='<section class="gg-card gz-team'+(value.cooperative?' is-achieved':'')+'"><header><div class="gz-ring" role="img" aria-label="Missione di squadra: '+tt+' giorni su 10" style="--a:'+(dm*36)+'deg;--b:'+((dm+dp)*36)+'deg"><b>'+Math.min(tt,10)+'<small>/10</small></b></div><div><h3>Missione di squadra</h3><p>'+(value.cooperative?'Fatta insieme.':'10 giorni completi in due, almeno 4 a testa.')+'</p></div></header><ul class="sf-parti">'+parte('me','',mine)+parte('pe',name,theirs)+'</ul><span class="gz-prize">'+(value.cooperative?'Alla fine: +50 XP a testa':'Premio: +50 XP a testa')+'</span></section>';
    return '<div class="sf-griglia"><div>'+hero+team+'</div><div>'+list+scoreLedger(g)+'</div></div><p class="gg-sync">'+(g.status==='settled'?'Risultato finale':'Punteggi provvisori')+', aggiornati '+stamp(g.updatedMs)+(g.correctedAfterClose?' · diario corretto dopo la fine':'')+'</p>';
  }
  function render(){
    var e=env(),p=S.profile,friend=e.friends.find(function(x){return x.uid===e.selected;}),html=statusMessage();
    if(e.friends.length>1)html+='<div class="gg-friend-strip" aria-label="Scegli un amico">'+e.friends.map(function(x){return '<button type="button" data-friend-action="select" data-key="'+esc(x.uid)+'" class="gg-friend-chip'+(e.selected===x.uid?' is-selected':'')+'" aria-pressed="'+(e.selected===x.uid)+'">'+suo(x.uid,x.name)+'<span>'+esc(x.name)+'</span></button>';}).join('')+'</div>';
    S.rounds.filter(function(g){return g.status==='pending'&&g.to===e.uid&&!g.participants.includes(e.selected);}).forEach(function(g){html+='<div class="gg-invite-alert">'+suo(g.from,g.names[g.from])+'<span><b>'+esc(g.names[g.from]||'Un amico')+'</b> ti invita a una sfida.</span>'+button('show-invite','Apri',g.from,'primary')+'</div>';});
    var g=p&&p.enabled&&!S.loading?current():null;
    if(!p||!p.enabled)html+='<section class="gg-card sf-c sf-nuova">'+(friend?facce(friend.uid,friend.name):prIc('coppa','#D69A00'))+'<h3>'+esc(friend?'Sfida '+friend.name:'Sfida un amico')+'</h3><p>Sette giorni: ogni giorno di diario completo vale 10 punti.</p><div class="gg-actions">'+button('settings','Attiva le sfide',null,'primary')+button('rules','Come funziona')+'</div></section>';
    else if(S.loading)html+='<div class="gg-card gg-loading" role="status">Aggiorno le tue sfide…</div>';
    else if(g)html+=roundHTML(g);
    else html+='<section class="gg-card sf-c sf-nuova">'+(friend?facce(friend.uid,friend.name):prIc('amici','#E8705C'))+'<h3>'+esc(friend?'Sfida '+friend.name:'Ti serve un amico')+'</h3><p>'+(friend?'Sette giorni: ogni giorno di diario completo vale 10 punti.':'Aggiungilo con il suo codice, poi lo sfidi da qui.')+'</p><div class="gg-actions">'+(friend?button('invite','Comincia la sfida',friend.uid,'primary'):button('settings','Aggiungi un amico',null,'primary'))+button('rules','Le regole')+'</div>'+(friend&&S.member&&!S.member.enabled?'<small>'+esc(friend.name)+(S.member.unknown?' non ha ancora aperto le sfide.':' deve ancora attivare le sfide nelle sue impostazioni.')+'</small>':'')+'</section>';
    return '<div class="gg-root">'+html+'<button type="button" class="sf-link" data-go-percorso>Serie, livello e traguardi sono in Profilo, alla voce Percorso <span aria-hidden="true">›</span></button></div>';
  }

  function scoreLedger(g){
    if(!g||!g.progress||!g.progress.people[S.uid])return '';
    var p=g.progress.people[S.uid],n=p.days,manca=function(q){return n>=q?'Preso':'Ti '+(q-n===1?'manca 1 giorno':'mancano '+(q-n)+' giorni');};
    var righe=[[n+(n===1?' giorno completo':' giorni completi'),n*10,n>0,'10 punti l’uno'],['Premio dei 5 giorni',n>=5?10:0,n>=5,manca(5)],['Premio dei 7 giorni',n===7?20:0,n===7,manca(7)]];
    return '<details class="gg-card gg-ledger"><summary class="gg-ledger-sum"><b>Da dove arrivano i tuoi '+p.points+' punti</b></summary><div class="gg-ledger-rows">'+righe.map(function(x){return '<div class="'+(x[2]?'is-earned':'is-waiting')+'"><span class="gg-state-symbol" aria-hidden="true">'+(x[2]?'✓':'○')+'</span><div><b>'+x[0]+'</b><small>'+x[3]+'</small></div><strong>+'+x[1]+'</strong></div>';}).join('')+'</div></details>';
  }
  function settingsHTML(){var on=!!(S.profile&&S.profile.enabled);return '<section class="ax-c gg-settings"><header>'+prIc('coppa','#D69A00')+'<h3>Sfide</h3></header>'+statusMessage()+'<div class="ax-righe"><label class="ax-r"><span><b>Gioco con gli amici</b><small>Sette giorni: vince chi completa più giorni di diario</small></span><input type="checkbox" role="switch" data-game-switch'+(on?' checked':'')+(S.busy?' disabled':'')+'></label></div><p class="ax-nota">'+(on?'I tuoi giorni completi e i tuoi punti li vede solo chi gioca con te.':'Se le attivi, gli amici vedono che giochi e i tuoi titoli. Giorni e punti li vede solo chi sfidi.')+'</p><div class="ax-az">'+button('rules','Come funziona')+(on?button('refresh','Aggiorna i punti'):'')+'</div></section>';}
  function closeDialog(){var d=S.dialog,opener=S.opener;S.dialog=null;S.opener=null;document.documentElement.classList.remove('gj-game-modal-open');if(!d)return;if(d.open)d.close();d.remove();if(opener&&opener.isConnected)opener.focus({preventScroll:true});}
  function dialog(title,content){var opener=document.activeElement;closeDialog();S.opener=opener;var el=document.createElement('dialog');el.id='gj-game-dialog';el.className='gg-dialog';el.setAttribute('aria-labelledby','gj-game-dialog-title');el.innerHTML='<div class="gg-dialog-layout"><header><h2 id="gj-game-dialog-title" tabindex="-1">'+esc(title)+'</h2><button type="button" data-game-action="close" aria-label="Chiudi finestra">×</button></header><div class="gg-dialog-body">'+content+'</div></div>';tingi(el,opener);document.body.appendChild(el);S.dialog=el;el.addEventListener('cancel',function(e){e.preventDefault();closeDialog();});el.addEventListener('close',function(){if(S.dialog===el)closeDialog();});el.addEventListener('click',function(e){if(e.target===el){var r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});try{el.showModal();document.documentElement.classList.add('gj-game-modal-open');el.querySelector('header button').focus({preventScroll:true});}catch(e){closeDialog();throw e;}}

  function detailsDay(d){
    var g=current(),uid=S.uid;if(!g)return '<p>Questa sfida non c’è più.</p>';var dates=C.roundDates(g),i=dates.indexOf(d),peer=g.participants.find(function(u){return u!==uid;}),name=g.names[peer]||'Amico',P=g.progress&&g.progress.people||{},riga=function(u){return P[u]&&P[u].rows.find(function(x){return x.date===d;});},a=riga(uid),b=riga(peer);if(a)a=displayRow(a,true,g);
    var chi=function(side,x){var st=x?x.complete?'done':x.state==='pending'?'wait':'miss':'miss';return '<div class="sf-p is-'+side+' is-'+st+'">'+(side==='me'?mio():suo(peer,name))+'<b>'+(side==='me'?'Tu':esc(corto(name)))+'</b><small>'+esc(x?stateLabel(x):'Nessun dato')+'</small></div>';},vai=function(k,t){return k?button('day',t,k):'<button type="button" class="gg-btn" disabled>'+t+'</button>';};
    return '<div class="sf-giorno"><nav aria-label="Scorri i giorni della sfida">'+vai(dates[i-1],'‹')+'<b>'+esc(new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}))+'</b>'+vai(dates[i+1],'›')+'</nav><div class="sf-due">'+chi('me',a)+chi('pe',b)+'</div>'+(a&&a.state==='pending'?'<p>Il tuo diario è completo: i punti arrivano appena si sincronizza.</p>':'')+button('open-day','Apri il tuo diario',d,'primary')+'</div>';
  }

  function showReward(id){var B=root.GJBadge,r=C.REWARDS.find(function(x){return x.id===id;});if(!r)return;var owned=S.profile&&S.profile.badges&&S.profile.badges.includes(id),q=stats(),come=r.at?r.at===1?'Con il primo giorno di diario completo.':'Con '+r.at+' giorni di diario completo di fila.':r.id==='team'?'Completando una missione di squadra in una sfida.':'Ripartendo con 3 giorni di fila dopo una pausa.';dialog(r.title,'<div class="mz-det">'+B.coin({id:r.id,reward:true,at:r.at,done:owned,goal:r.at||1,current:r.at?Math.min(q.record,r.at):0},{size:'lg'})+'<p class="mz-stato"><b>'+(owned?'Sbloccato':'Da sbloccare')+'</b></p><p>'+come+(r.frame?' Porta anche una cornice per la foto.':'')+'</p>'+(owned?S.profile&&S.profile.title===r.title?'<p class="mz-usato">'+prSvg('spunta')+'È il titolo accanto al tuo nome</p>':button('equip','Mettilo accanto al mio nome',id,'primary'):'')+'</div>');}
  document.addEventListener('change',function(ev){
    if(!ev.target.matches('#tab-amici [data-game-switch]'))return;
    if(ev.target.checked){run({action:'enable',consent:true,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome'});return;}
    ev.target.checked=true;dialog('Smetti di giocare?','<p>Gli inviti e le sfide aperte si annullano. Diario e confronto restano come sono.</p><div class="gg-actions">'+button('disable-confirm','Sì, smetto',null,'primary')+button('close','Continuo')+'</div>');
  });
  document.addEventListener('click',function(ev){var b=ev.target.closest('#tab-amici [data-game-action], #tab-dati [data-game-action], #gj-game-dialog [data-game-action]');if(!b)return;var a=b.dataset.gameAction,k=b.dataset.key;if(a==='close'){closeDialog();return;}if(a==='rules'){dialog('Come funziona la sfida',rulesHTML());return;}if(a==='settings'){ctx.settings();return;}if(a==='show-invite'){ctx.select(k);return;}if(a==='rewards'){dialog('Traguardi',collectionHTML());return;}if(a==='milestone'){showMilestone(k);return;}if(a==='reward'){showReward(k);return;}if(a==='day'){dialog('Quel giorno',detailsDay(k));return;}if(a==='open-day'){closeDialog();ctx.openDay(k);return;}
    if(a==='score'){var g=current();if(!g||!g.progress||!g.progress.people[k])return;var x=g.progress.people[k],me=k===S.uid,n=me?'Tu':g.names[k]||'Amico';dialog(me?'I tuoi punti':'I punti di '+corto(n),'<div class="sf-punti"><div class="sf-p is-'+(me?'me':'pe')+'">'+(me?mio():suo(k,n))+'<b>'+x.points+' punti</b><small>'+x.days+(x.days===1?' giorno completo':' giorni completi')+' su 7</small></div><ul>'+x.rows.map(function(d){d=displayRow(d,me,g);return '<li class="'+(d.complete?'is-ok':'')+'"><span>'+new Date(d.date+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})+'</span><b>'+stateLabel(d)+'</b></li>';}).join('')+'</ul></div>');return;}
    if(a==='disable-confirm'){closeDialog();run({action:'disable'});return;}if(a==='invite'){run({action:'invite',peer:k});return;}if(a==='accept'||a==='decline'){run({action:'respond',gameId:k,accept:a==='accept'});return;}if(a==='equip'){closeDialog();run({action:'equip',reward:k});return;}if(a==='refresh'){run({action:'refresh'});return;}
  });
  return {stats:stats,milestones:milestones,owned:function(){return S.profile&&S.profile.badges||[];},collection:function(){dialog('Traguardi',collectionHTML());},percorso:percorso,milestone:showMilestone,leave:closeDialog,render:render,settingsHTML:settingsHTML,connect:connect,disconnect:disconnect,select:select,localChanged:function(){Free.localChanged();},cancelPeer:function(p){return Free.cancelPeer(p);},pendingCount:pendingCount,refresh:function(){if(S.profile&&S.profile.enabled&&!S.busy&&env().opened&&Date.now()-S.lastRefresh>30000){S.lastRefresh=Date.now();try{callable()({action:'refresh'}).catch(function(){});}catch(e){S.error=failure(e);}}}};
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
  var Photos=window.GJFriendAvatars.create({own:function(){return state.avatarUid===F.uid?state.avatar:null;},ready:function(){return !!F.uid&&state.avatarUid===F.uid;},changed:function(){if(!F.opened)return;refreshGamePanel();refreshAvatars();}});
  var Games=window.GJGameUI.create({esc:esc,env:function(){return {uid:F.uid,opened:F.opened,selected:F.selected,friends:friendList().map(function(x){return {uid:relationPeer(x),name:relationName(x)};})};},days:function(){return state.days;},avatar:function(uid){return Photos.image(uid);},milestones:function(){return {days:Object.fromEntries(Array.from(state.days.entries()).map(function(x){return [x[0],typeof recipeReconciledView==='function'?recipeReconciledView(x[1]).day:x[1]];})),workouts:Array.from((state.workouts||new Map()).values()),targets:function(d){return typeof dayTarget==='function'?dayTarget(d):{};}};},ready:function(){return !!loaded2.days&&!!window.GJ_user&&GJ_user.uid===F.uid&&!!window.GJ_sync&&GJ_sync.serverOk()&&!GJ_sync.status().pending;},name:function(){return F.profile&&F.profile.nickname||'Tu';},changed:function(){updateRequestBadge();if(F.opened)refreshGamePanel();if(state.tab==='dati')renderProfileIdentity();},settings:function(){setFriendsView('settings',true,true);},select:function(uid){subscribePeer(uid);render();setFriendsView('games',false,true);},openDay:function(date){if(window.openDayForm)window.openDayForm(date);}});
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
  async function cheer(k){
    var u=F.selected,s=F.cheerSent[u];if(!u||!FRASI[k])return;
    if(s&&Date.now()-s.at<10*60000)problem('Ne hai appena mandato uno: aspetta qualche minuto.');
    try{await fs.doc('friendCheers/'+u+'/from/'+F.uid).set({k:k,at:stamp()});F.cheerSent[u]={k:k,at:Date.now()};F.message='Incoraggiamento inviato.';}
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
    var p=$('#friend-game-content'),s=$('#friends-settings-panel .gg-settings'),html=Games.render();
    if(p&&p._gjHTML!==html){p._gjHTML=html;p.innerHTML=html;}
    if(s){var h=Games.settingsHTML();if(s._gjHTML!==h){s.outerHTML=h;var next=$('#friends-settings-panel .gg-settings');if(next)next._gjHTML=h;}}
  }
  function releaseInteraction(){setTimeout(function(){F.interacting=false;var full=F.renderQueued,game=F.gameQueued;F.renderQueued=F.gameQueued=false;if(full)render();else if(game)refreshGamePanel();},0);}
  document.addEventListener('pointerdown',function(e){if(e.target.closest('#tab-amici'))F.interacting=true;},true);
  document.addEventListener('pointerup',releaseInteraction,true);document.addEventListener('pointercancel',releaseInteraction,true);if(window.addEventListener)window.addEventListener('blur',releaseInteraction);
  var lastRequestCount=null;
  function updateRequestBadge(){
    var amici=F.uid?friendList().map(relationPeer):[],ch=F.cheers.filter(function(c){return amici.indexOf(c.uid)>=0;}).length,count=F.uid?incomingRequests().length+Games.pendingCount():0,tab=$('.tab[data-tab="amici"]'),badge=$('#friend-request-badge'),status=$('#friend-request-status');
    var message=count===1?'1 richiesta da gestire':count+' richieste da gestire';
    var tutto=count+ch;if(badge){badge.textContent=tutto>99?'99+':tutto?String(tutto):'';badge.hidden=tutto===0;}
    var innerBadge=$('#friends-view-requests');if(innerBadge){innerBadge.textContent=count>99?'99+':count?String(count):'';innerBadge.hidden=count===0;}
    var listTab=$('#friends-tab-games');if(listTab)listTab.setAttribute('aria-label',count?'Sfide, '+message:'Sfide');
    var dice=[count?message:'',ch?(ch===1?'1 incoraggiamento':ch+' incoraggiamenti'):''].filter(Boolean).join(', ');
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
    ['games','list','settings'].forEach(function(v){var p=$('#friends-'+v+'-panel');if(p){p.hidden=v!==F.view;p.classList.remove('friends-pane-enter');if(v===F.view&&animate){void p.offsetWidth;p.classList.add('friends-pane-enter');}}});
  }
  function fillPanels(list,settings,games){var box=$('#friends-body');box.innerHTML=panelsHTML(list,settings,games);setFriendsView(F.view);note();}
  function render(){
    if(F.interacting){F.renderQueued=true;return;}
    updateRequestBadge();
    var box=$('#friends-body');if(!box)return;
    if(!F.uid){var login='<div class="friends-empty"><b>Amici ti aspetta nel tuo account</b><p>Entra con il tuo account per aggiungere amici e scegliere cosa condividere.</p></div>';fillPanels(login,login);return;}
    if(!F.ready){var loading='<div class="friends-empty">Caricamento della sezione Amici…</div>';fillPanels(loading,loading);return;}
    if(!F.profile){fillPanels('<div class="friends-list-heading"><h3>I tuoi amici <span>0</span></h3></div><div class="friends-empty"><b>Qui ti confronti con i tuoi amici</b><p>Crea il tuo codice e aggiungi il primo: poi vedete calorie, passi e obiettivi uno accanto all’altro.</p><button type="button" class="btn fit small" data-friends-view-go="settings">Aggiungi il tuo primo amico</button></div>','<div class="friends-onboarding">'+prIc('amici')+'<h2>Aggiungi i tuoi amici</h2><p>Scegli il nome che leggeranno. I tuoi dati restano nascosti finché non decidi tu.</p><label class="f"><span>Il tuo nome</span><input id="friend-nickname" maxlength="40" value="'+esc(safeName(S().name)||'Utente')+'" autocomplete="nickname"></label>'+actionButton('activate','Crea il mio codice')+'</div>');return;}
    var cfg=F.config||defaults(),friends=friendList(),incoming=incomingRequests(),outgoing=F.links.filter(function(x){return x.status==='pending'&&x.from===F.uid;});
    var h=impostazioniHTML(cfg,friends);
    var requests='';if(incoming.length||outgoing.length){requests+='<div class="friends-requests"><h3>Richieste</h3>';incoming.forEach(function(x){requests+='<div class="friends-person-row"><div class="friends-person"><span class="friends-avatar">'+esc(x.fromName.slice(0,1).toUpperCase())+'</span><div><b>'+esc(x.fromName)+'</b><small>Vuole aggiungerti agli amici</small></div></div><div class="friends-actions">'+actionButton('accept','Accetta',x.id)+actionButton('decline','Rifiuta',x.id)+'</div></div>';});outgoing.forEach(function(x){requests+='<div class="friends-person-row"><div><b>'+esc(x.toName)+'</b><small>Richiesta inviata · in attesa</small></div>'+actionButton('decline','Annulla',x.id)+'</div>';});requests+='</div>';}
    var list='<div class="friends-list-heading"><h3>I tuoi amici <span>'+friends.length+'</span></h3><div class="friends-invite-row">'+inviteButton('Invita')+'<button type="button" class="btn icon" data-friend-action="refresh" aria-label="Aggiorna" title="Aggiorna"'+(F.busy?' disabled':'')+'><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.2h-4.2"/></svg></button></div></div>';
    if(!friends.length)list+='<div class="friends-empty"><b>Qui ti confronti con i tuoi amici</b><p>Mandagli un invito con il tuo codice: quando accetta, vi vedete uno accanto all’altro.</p><div class="friends-invite-row">'+inviteButton('Invita un amico')+'<button type="button" class="btn ghost fit small" data-friends-view-go="settings">Ho un codice</button></div></div>';
    else{list+=cheersHTML()+'<div class="friends-pills">'+friends.map(function(x){var uid=relationPeer(x);return '<button type="button" class="friends-pill" data-friend-action="select" data-key="'+esc(uid)+'" aria-pressed="'+(F.selected===uid)+'"><i aria-hidden="true">'+faAvatar(uid,relationName(x))+'</i>'+esc(relationName(x))+'</button>';}).join('')+'</div><div id="friend-comparison">'+comparisonHTML()+'</div>';}
    fillPanels(requests+list,h,requests+'<div id="friend-game-content">'+Games.render()+'</div>');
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
    var io='<section class="ax-c ax-io"><header>'+prIc('tu','#2F86F5')+'<h3>Come ti vedono</h3></header><div class="ax-chi"><div id="ax-foto">'+fotoHTML(nome)+'</div><form id="friend-name-form"><label class="f"><span>Il nome che leggono gli amici</span><span class="ax-cod"><input name="nickname" maxlength="40" value="'+esc(nome)+'" autocomplete="nickname" required><button class="btn ghost fit small"'+occ+'>Salva</button></span></label></form></div><p class="ax-nota">Tocca la foto per cambiarla: la vedono solo gli amici che accetti.</p></section>';
    var agg='<section class="ax-c ax-agg"><header>'+prIc('amici','#E8705C')+'<h3>Aggiungi un amico</h3></header><div class="ax-passo friends-code-card"><p><b>Dagli il tuo codice</b><small>Lo scrive nella sua app, in questa pagina.</small></p><div class="ax-cod"><b>'+fmtCode(F.profile.code)+'</b>'+actionButton('copy','Copia')+'</div>'+inviteButton('Manda un invito')+'</div>'
      +'<form id="friend-request-form" class="ax-passo"><p><b>Oppure scrivi il suo</b><small>Sono 12 fra lettere e numeri.</small></p><div class="ax-cod"><label><span class="sr-solo">Codice amico</span><input name="code" placeholder="Il suo codice" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label><button class="btn fit small"'+occ+'>Aggiungi</button></div></form></section>';
    var ved='<section class="ax-c ax-vedono"><header>'+prIc('occhio','#9B5BE8')+'<h3>Che cosa vedono di te</h3><span class="ax-ok" role="status">'+(F.salvato?prSvg('spunta')+'Salvato':'')+'</span></header><form id="friend-sharing-form"><div class="ax-righe"><label class="ax-r ax-tutto"><span><b>Mostra i miei dati</b><small>'+(c.enabled?'Gli ultimi 14 giorni, solo agli amici che accetti':'Adesso vedono solo il tuo obiettivo')+'</small></span><input type="checkbox" role="switch" name="enabled"'+(c.enabled?' checked':'')+'></label>'
      +riga('goals','#6664E8','arrivo','Obiettivo e data di arrivo','','il peso da raggiungere e quando',true)+(c.enabled?riga('calories','#E80E48','calorie','Calorie','Nascoste','quante ne mangi e il tuo obiettivo')+riga('macros','#1FA55A','macro','Macro','Nascosti','proteine, carboidrati e grassi')+riga('steps','#0FA3C2','passi','Passi','Nascosti','quanti ne fai')+riga('workouts','#8E55EA','seduta','Allenamenti','Nascosti','il nome della seduta, o riposo')+riga('weight','#2F86F5','peso','Peso','Nascosto','la pesata del giorno'):'')
      +'</div></form><p class="ax-nota ax-mai">'+prSvg('lucchetto')+'Pasti, note ed email non si vedono mai.</p></section>';
    var chi=friends.length||F.blocks.length?'<section class="ax-c ax-amici"><header>'+prIc('amici','#1FA55A')+'<h3>I tuoi amici</h3></header><div class="ax-elenco">'+friends.map(function(x){var u=relationPeer(x),n=relationName(x),d=x.acceptedAt&&x.acceptedAt.toMillis?new Date(x.acceptedAt.toMillis()).toLocaleDateString('sv-SE'):'';return '<details class="ax-am" data-ib-keep><summary>'+faccia(u,n,'ax-f')+'<span><b>'+esc(n)+'</b>'+(d?'<small>Amici '+alD('dal',d)+'</small>':'')+'</span></summary><div class="in"><p>Se lo togli non vedete più i dati l’uno dell’altro, e le sfide aperte si annullano. Se lo blocchi non può neanche richiederti l’amicizia.</p><div class="ax-az">'+actionButton('remove','Togli dagli amici',u)+actionButton('block','Blocca',u)+'</div></div></details>';}).join('')
      +F.blocks.map(function(u){return '<div class="ax-bl"><span>Persona bloccata</span>'+actionButton('unblock','Sblocca',u)+'</div>';}).join('')+'</div></section>':'';
    return '<div class="ax-col">'+io+agg+chi+'</div><div class="ax-col">'+ved+Games.settingsHTML()+'</div>';
  }
  /* un interruttore toccato: si aggiorna subito la riga, si salva poco dopo; accendendo tutto con niente scelto si parte dalle voci più usate */
  function cambiaCondiviso(el){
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
  function comparisonNavigator(){var d=comparisonDate();return '<div class="friends-date-nav"><button type="button" data-friend-action="date-prev" aria-label="Giorno precedente del confronto">‹</button><label class="friends-date-picker"><span>'+esc(fmtDay(d))+'</span><span aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 11h18M8 15h3v3H8z"/></svg></span><input type="date" data-friend-date value="'+d+'" max="'+todayStr()+'" min="1900-01-01" aria-label="Scegli la data del confronto"></label><button type="button" data-friend-action="date-next" aria-label="Giorno successivo del confronto"'+(d>=todayStr()?' disabled':'')+'>›</button>'+(d!==todayStr()?'<button type="button" data-friend-action="date-today">Oggi</button>':'')+'</div>';}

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
      if(!pts.length)return {miss:'nessuna pesata in 7 giorni'};
      return {v:pts.reduce(function(t,p){return t+p.v;},0)/pts.length,n:pts.length,week:true};
    }
    var today=pts.length&&pts[pts.length-1].d===last?pts[pts.length-1]:null;
    if(!today)return {miss:last===todayStr()?'oggi nessuna pesata':'nessuna pesata il '+fmtShort(last)};
    var prev=pts.length>1?pts[pts.length-2]:null;
    return {v:today.v,d:today.d,prev:prev};
  }
  function fzPerson(side,uid,name,label,w){
    var sub=w.miss?esc(w.miss):w.week?(w.n===1?'1 pesata nei 7 giorni':'media di '+w.n+' pesate'):w.prev?(Math.abs(w.v-w.prev.v)<0.05?'uguale':(w.v>w.prev.v?'+':'−')+fmt(Math.abs(w.v-w.prev.v),1)+' kg')+' dal '+esc(fmtShort(w.prev.d)):'pesata del giorno';
    var wt=w.miss?'<span class="fz-w is-miss">—</span>':'<span class="fz-w">'+fmt(w.v,1)+'<small> kg</small></span>';
    return '<div class="fz-p is-'+side+'"><span class="fz-av" aria-hidden="true"><i data-av="'+esc(uid||'')+'" data-n="'+esc(name||'')+'">'+faAvatar(uid,name)+'</i></span><b class="fz-n">'+esc(label)+'</b>'+wt+'<span class="fz-wd">'+sub+'</span></div>';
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
    var r=F.remote,week=F.period==='week',dates=[],i;for(i=6;i>=0;i--)dates.push(FD.add(comparisonDate(),-i));
    var own7=localRows(),name=relationName(link),short=fzShort(name),keys=FD.KEYS.filter(function(k){return k!=='weight'&&k!=='goals'&&((F.config&&F.config.prefs[k])||(r&&r.config&&r.config.prefs[k]));});
    var ctrl='<h3 class="fa-sr">Tu e '+esc(name)+' · '+(week?'7 giorni fino '+alD('al',comparisonDate()):fmtDay(comparisonDate()))+'</h3><div class="fz-ctrl"><div class="friends-period" role="group" aria-label="Periodo del confronto"><button type="button" data-friend-action="period" data-key="today" aria-pressed="'+(F.period==='today')+'">Giorno</button><button type="button" data-friend-action="period" data-key="week" aria-pressed="'+(F.period==='week')+'">7 giorni</button></div>'+comparisonNavigator()+'</div>';
    ctrl+=cheerSendHTML(short);
    var myName=(F.profile&&F.profile.nickname)||S().name||'Tu',wMe=fzWeight(own7,dates,true,week);
    function hero(wPe,chips){return '<section class="fz-hero" aria-label="Tu e '+esc(name)+': peso">'+fzPerson('me',F.uid,myName,'Tu',wMe)+'<span class="fz-vs" aria-hidden="true">VS</span>'+fzPerson('pe',F.selected,name,short,wPe)+(chips||'')+'</section>';}
    var hist=comparisonDate()<FD.add(todayStr(),-13)?'<p class="friends-history-note">Degli amici vedi gli ultimi 14 giorni: prima di allora i dati possono mancare.</p>':'';
    if(!r)return ctrl+'<div class="fz-board">'+hero({miss:'caricamento…'})+'<div class="friends-empty">Caricamento dei riepiloghi condivisi…</div></div>';
    if(r.error||!r.config)return ctrl+'<div class="fz-board">'+hero({miss:'non disponibile'})+'<div class="friends-empty">'+esc(r.error||name+' non sta condividendo dati al momento.')+'</div></div>';
    /* riepiloghi spenti dall'amico: l'obiettivo però è sempre condiviso, quindi i due obiettivi restano a confronto */
    if(!r.config.enabled){var pd=(r.days||[])[(r.days||[]).length-1],ghtml=week?'':goalRow(goalAt(comparisonDate(),engineD(),state.E),pd&&pd.goal||null,true,name);return ctrl+hist+'<div class="fz-board">'+hero({miss:'non condiviso'})+ghtml+'<div class="friends-empty">'+esc(name)+' non mostra i suoi dati: vedi solo il suo obiettivo'+(week?', alla voce Giorno.':'.')+'</div></div>';}
    var peer7=r.days||[],cut=function(x){return week?x:x.slice(-1);},own=cut(own7),peer=cut(peer7);
    var goals={me:fzGoal(own7.slice(),week),pe:r.config.prefs.calories?fzGoal(peer7.slice(),week):null,peOk:!!r.config.prefs.calories};
    var rows=keys.map(function(k){return fzRow(k,sideStat(own,k,true,true),sideStat(peer,k,r.config.prefs[k],false),name,week,goals);});
    if(!week){var ownGoal=goalAt(comparisonDate(),engineD(),state.E),peerGoal=peer.length&&peer[peer.length-1]?peer[peer.length-1].goal:null;var goalHtml=goalRow(ownGoal,peerGoal,true,name),wi=keys.indexOf('workouts');rows.splice(wi>=0?wi+1:rows.length,0,{html:goalHtml,lead:null,cmp:false});}
    var me=rows.filter(function(x){return x.lead==='me';}).length,pe=rows.filter(function(x){return x.lead==='pe';}).length,cmp=rows.filter(function(x){return x.cmp;}).length;
    var chips=cmp?'<div class="fz-score">'+(me===pe?'<span class="is-tie">'+(me?'Siete pari, '+me+' a '+pe:'Per ora siete pari')+'</span>':'<span class="is-'+(me>pe?'me">Sei avanti ':'pe">'+esc(short)+' è avanti ')+Math.max(me,pe)+' a '+Math.min(me,pe)+'</span>')+'</div>':'';
    return ctrl+hist+'<div class="fz-board">'+hero(fzWeight(peer7,dates,r.config.prefs.weight,week),chips)+(rows.length?rows.map(function(x,i){return rows.length%2&&i===rows.length-1?x.html.replace('class="fz-card','class="is-larga fz-card'):x.html;}).join(''):'<div class="friends-empty">Nessun altro dato selezionato per il confronto.</div>')+'<p class="fz-help">Le calorie si confrontano in percentuale, perché ognuno ha il suo obiettivo. I dati di '+esc(short)+' si aggiornano quando apre l’app.</p></div>';
  }
  function refreshAvatars(){document.querySelectorAll('#tab-amici .friends-pill[data-key]').forEach(function(b){var i=b.querySelector('i'),h=faAvatar(b.dataset.key,b.textContent);if(i&&i.innerHTML!==h)i.innerHTML=h;});document.querySelectorAll('#tab-amici [data-av]').forEach(function(e){var h=faAvatar(e.dataset.av,e.dataset.n);if(e.innerHTML!==h)e.innerHTML=h;});var f=$('#ax-foto'),h=f&&fotoHTML(F.profile&&F.profile.nickname||S().name);if(f&&f.innerHTML!==h)f.innerHTML=h;}
  /* una foto che si aggiorna da sola quando arriva */
  function faccia(uid,nome,cls){return '<span class="'+cls+'" data-av="'+esc(uid||'')+'" data-n="'+esc(nome||'')+'" aria-hidden="true">'+faAvatar(uid,nome)+'</span>';}
  function refreshComparison(){var x=$('#friend-comparison');if(x)x.innerHTML=comparisonHTML();}
  function stopPeer(){F.epoch++;if(F.peerUnsub)F.peerUnsub();F.peerUnsub=null;F.remote=null;}
  function subscribePeer(uid){stopPeer();F.selected=uid;Games.select(uid);if(!uid){render();return;}var epoch=F.epoch,readVersion=0;
    F.peerUnsub=fs.doc('friendShares/'+uid).onSnapshot({includeMetadataChanges:true},function(s){
      if(epoch!==F.epoch)return;var read=++readVersion;F.remote=null;refreshComparison();if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;
      var cfg=s.exists?s.data():null;if(!cfg){F.remote={config:cfg,days:[]};refreshComparison();return;}
      var dates=[];for(var i=6;i>=0;i--)dates.push(FD.add(comparisonDate(),-i));
      Promise.all(dates.map(function(d){return fs.doc('friendShares/'+uid+'/days/'+d).get({source:'server'}).then(function(x){return x.exists&&x.data().revision===cfg.revision?x.data():null;});})).then(function(days){if(epoch!==F.epoch||read!==readVersion)return;F.remote={config:cfg,days:days};refreshComparison();}).catch(function(){if(epoch!==F.epoch||read!==readVersion)return;F.remote=cfg.enabled?{error:'Dati non disponibili online o condivisione revocata.'}:{config:cfg,days:[]};refreshComparison();});
    },function(){readVersion++;if(epoch!==F.epoch)return;F.peerUnsub=null;F.remote={error:'Condivisione non disponibile o amicizia rimossa.'};refreshComparison();});
  }
  function guardaFoto(){if(F.opened&&F.uid)Photos.watch(friendList().map(relationPeer));}
  function applyLinks(a,b){F.links=a.concat(b).filter(function(x,i,arr){return arr.findIndex(function(y){return y.id===x.id;})===i;});var list=friendList();if(F.selected&&!list.some(function(x){return relationPeer(x)===F.selected;})){stopPeer();F.selected=null;}if(!F.selected&&list.length)F.selected=relationPeer(list[0]);guardaFoto();render();if(F.opened&&F.selected&&!F.peerUnsub)subscribePeer(F.selected);}
  function listen(){var outgoing=[],incoming=[];
    // A locally pending acceptance is not yet authorization on the server.
    F.unsub.push(fs.collection('friendships').where('from','==',F.uid).onSnapshot({includeMetadataChanges:true},function(q){if(q.metadata.fromCache)return;outgoing=q.docs.filter(function(d){return !d.metadata.hasPendingWrites;}).map(function(d){return Object.assign({id:d.id},d.data());});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
    F.unsub.push(fs.collection('friendships').where('to','==',F.uid).onSnapshot({includeMetadataChanges:true},function(q){if(q.metadata.fromCache)return;incoming=q.docs.filter(function(d){return !d.metadata.hasPendingWrites;}).map(function(d){return Object.assign({id:d.id},d.data());});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
    F.unsub.push(fs.collection('friendCheers/'+F.uid+'/from').onSnapshot(function(q){F.cheers=q.docs.map(function(d){var c=d.data();return {uid:d.id,k:c.k,at:c.at&&c.at.toMillis?c.at.toMillis():Date.now()};}).sort(function(a,b){return b.at-a.at;});render();},function(){F.cheerOff=true;}));
    F.unsub.push(rootRef().onSnapshot(function(s){if(!s.exists)return;F.config=s.data();fixGoalPref(s);render();queuePublish();},function(e){F.error=report(e);note();}));
    F.unsub.push(profileRef().collection('blocks').onSnapshot(function(q){F.blocks=q.docs.map(function(d){return d.id;});applyLinks(outgoing,incoming);},function(e){F.error=report(e);note();}));
  }
  function clean(){Photos.disconnect();Games.disconnect();clearTimeout(F.timer);F.unsub.forEach(function(u){u();});F.unsub=[];stopPeer();F.profile=null;F.config=null;F.links=[];F.blocks=[];F.selected=null;F.view='list';F.ready=false;F.publishHash='';lastRequestCount=null;updateRequestBadge();}
  async function load(uid){clean();F.uid=uid;Photos.connect(uid);F.error='';if(!uid){render();return;}var expected=uid;
    try{var s=await profileRef().get({source:'server'});if(F.uid!==expected)return;F.profile=s.exists?s.data():null;
      if(F.profile){Games.connect(uid);var c=await rootRef().get({source:'server'});if(F.uid!==expected)return;F.config=c.exists?c.data():defaults();listen();}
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
  async function disconnect(uid,block){await Games.cancelPeer(uid);if(!friendList().some(function(x){return relationPeer(x)===uid;}))problem('Amicizia non trovata.');var refs=[fs.doc('friendships/'+F.uid+'~'+uid),fs.doc('friendships/'+uid+'~'+F.uid)];await fs.runTransaction(async function(tx){var ss=await Promise.all(refs.map(function(r){return tx.get(r);}));ss.forEach(function(s,i){if(s.exists)tx.delete(refs[i]);});if(block)tx.set(profileRef().collection('blocks').doc(uid),{createdAt:stamp()});});stopPeer();F.selected=null;F.message=block?'Utente bloccato.':'Amicizia rimossa e accesso ai riepiloghi revocato.';}
  async function publish(){
    if(F.publishing||!F.uid||!window.GJ_user||GJ_user.uid!==F.uid||!liveProfile()||!F.config||!loaded2.days||!loaded2.piano||!loaded2.workouts||!window.GJ_sync||!GJ_sync.serverOk()||GJ_sync.status().pending)return;
    var uid=F.uid,cfg=F.config,D=engineD(),E=state.E,rows=[],on=!!cfg.enabled,pr=on?cfg.prefs:emptyPrefs();F.publishing=true;try{for(var i=13;i>=0;i--){var date=FD.add(todayStr(),-i),row=on?FD.makeDay(D,E,pr,date,todayStr(),GJM):{date:date};await new Promise(function(resolve){setTimeout(resolve,0);});if(F.uid!==uid||!F.config||F.config.revision!==cfg.revision||!!F.config.enabled!==on)return;row.goal=goalAt(date,D,E);rows.push(row);}
    var hash=JSON.stringify({uid:uid,revision:cfg.revision,on:on,rows:rows});if(hash===F.publishHash)return;
    var batch=fs.batch();rows.forEach(function(row){batch.set(fs.doc('friendShares/'+uid+'/days/'+row.date),Object.assign({},row,{revision:cfg.revision,updatedAt:stamp()}));});batch.update(fs.doc('friendShares/'+uid),{updatedAt:stamp()});await batch.commit();if(F.uid===uid&&F.config.revision===cfg.revision)F.publishHash=hash;
    }catch(e){/* con i riepiloghi spenti e le regole del database non ancora aggiornate, la scrittura del solo obiettivo è rifiutata: niente avviso */if(F.opened&&on){F.error=report(e);note();}}finally{F.publishing=false;if(F.uid===uid&&F.config&&(F.config.revision!==cfg.revision||!!F.config.enabled!==on||state.E!==E))queuePublish();}
  }
  function queuePublish(){Games.localChanged();clearTimeout(F.timer);F.timer=setTimeout(publish,900);if(F.opened){refreshComparison();refreshGamePanel();}}
  async function perform(fn){if(F.busy)return;F.busy=true;F.error='';F.message='';note();try{await fn();}catch(e){F.error=report(e);}finally{F.busy=false;render();}}
  document.addEventListener('submit',function(e){if(e.target.id==='friend-request-form'){e.preventDefault();var code=e.target.elements.code.value;perform(function(){return request(code);});}if(e.target.id==='friend-sharing-form')e.preventDefault();if(e.target.id==='friend-name-form'){e.preventDefault();var nome=e.target.elements.nickname.value;perform(function(){return saveName(nome);});}});
  document.addEventListener('click',function(e){var viewButton=e.target.closest('#tab-amici [data-friends-view],#tab-amici [data-friends-view-go]');if(viewButton){setFriendsView(viewButton.dataset.friendsView||viewButton.dataset.friendsViewGo,false,true);return;}var b=e.target.closest('[data-friend-action]');if(!b)return;var a=b.dataset.friendAction,k=b.dataset.key;
    if(a==='date-prev'||a==='date-next'||a==='date-today'){setComparisonDate(a==='date-today'?todayStr():FD.add(comparisonDate(),a==='date-prev'?-1:1));return;}if(a==='select'){subscribePeer(k);render();return;}if(a==='invite'){invite();return;}if(a==='period'){F.period=k==='week'?'week':'today';if(F.selected)subscribePeer(F.selected);render();return;}
    if(a==='refresh'){queuePublish();Games.refresh();if(!F.ready||!F.profile){if(F.uid)load(F.uid);}else if(F.selected)subscribePeer(F.selected);return;}
    perform(async function(){if(a==='activate')return activate();if(a==='copy'){if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(F.profile.code);F.message='Codice copiato.';}else{F.message='Il tuo codice: '+F.profile.code;}return;}
      if(a==='accept'){await fs.doc('friendships/'+k).update({status:'accepted',acceptedAt:stamp()});F.message='Amicizia accettata. Scegli cosa condividere nelle impostazioni.';}
      if(a==='decline')await fs.doc('friendships/'+k).delete();
      if(a==='cheer')return cheer(k);
      if(a==='cheer-ok'){await fs.doc('friendCheers/'+F.uid+'/from/'+k).delete();F.cheers=F.cheers.filter(function(c){return c.uid!==k;});}
      if(a==='remove'||a==='block'){if(!confirm(a==='block'?'Blocco questa persona? Non potrà più chiederti l’amicizia.':'Tolgo questa persona dai tuoi amici?'))return;return disconnect(k,a==='block');}
      if(a==='unblock'){await profileRef().collection('blocks').doc(k).delete();F.message='Utente sbloccato. Per tornare amici serve una nuova richiesta.';}
    });
  });
  document.addEventListener('change',function(e){if(e.target.matches('#tab-amici [data-friend-date]'))setComparisonDate(e.target.value);if(e.target.matches('#friend-sharing-form input[role=switch]'))cambiaCondiviso(e.target);});
  document.addEventListener('keydown',function(e){var b=e.target.closest('#tab-amici [data-friends-view]');if(!b||['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)<0)return;e.preventDefault();var views=['list','games','settings'],i=views.indexOf(F.view),v=e.key==='Home'?views[0]:e.key==='End'?views[2]:views[(i+(e.key==='ArrowLeft'?2:1))%3];setFriendsView(v,true,true);});
  var originalShow=show;show=function(tab){var wasOpen=F.opened;originalShow(tab);F.opened=tab==='amici';if(F.opened){if(!wasOpen)F.view='list';Games.refresh();guardaFoto();render();if(F.uid&&F.error)load(F.uid);else if(F.selected&&!F.peerUnsub)subscribePeer(F.selected);}else{Games.leave();stopPeer();}};
  var originalRender=renderAll;renderAll=function(){originalRender();Photos.refresh();queuePublish();};
  var originalSync=window.GJ_onSync;window.GJ_onSync=function(st){if(originalSync)originalSync(st);queuePublish();};
  window.GJFriends={chiudi:function(){return load(null);},open:function(){show('amici');},localChanged:queuePublish};
  if(window.firebase&&firebase.apps&&firebase.apps.length){fs=firebase.firestore();auth=firebase.auth();auth.onAuthStateChanged(function(u){load(u?u.uid:null);});}else render();
  if((location.hash||'')==='#amici')show('amici');
}
