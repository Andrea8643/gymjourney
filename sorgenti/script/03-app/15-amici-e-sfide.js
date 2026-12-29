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

/* Personal stories derived locally from the diary. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GJCuriosity=factory();})(typeof window!=='undefined'?window:this,function(){
'use strict';
var DAY=86400000,COL={Bilancia:'#B8A5FF',Energia:'#FFB183',Abitudini:'#74DCC5',Allenamenti:'#9EBEFF','Da sapere':'#C49BFF'};
function validDate(d){if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;var n=Date.parse(d+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d;}
function add(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);}
function diff(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/DAY);}
function wd(d){return (new Date(d+'T00:00:00Z').getUTCDay()+6)%7;}
function week(d){return add(d,-wd(d));}
function num(v){return typeof v==='number'&&Number.isFinite(v);}
function avg(a){return a.length?a.reduce(function(s,v){return s+v;},0)/a.length:null;}
function med(a){if(!a.length)return null;var b=a.slice().sort(function(x,y){return x-y;}),n=b.length;return n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2;}
function f(v,n){return num(v)?v.toLocaleString('it-IT',{minimumFractionDigits:n||0,maximumFractionDigits:n||0}):'—';}
function signed(v,n){return (v>0?'+':'')+f(v,n);}
function date(d){var a=d.split('-'),m=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];return +a[2]+' '+m[+a[1]-1]+' '+a[0];}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function clean(s){return String(s||'').trim().replace(/\s+/g,' ');}
function norm(s){return clean(s).toLocaleLowerCase('it-IT');}
function complete(d,k){return d.states&&(d.states[k]==='completo'||d.states[k]==='zero_confermato');}
function values(days,k,max){return days.filter(function(d){return complete(d,k)&&num(d[k])&&d[k]>=0&&(max==null||d[k]<=max);}).map(function(d){return {d:d.date,v:d[k]};});}
function milestoneScale(max,min){var out=[];for(var n=min;n<=max&&Number.isFinite(n);n*=10){[1,2,5].forEach(function(m){if(n*m<=max)out.push(n*m);});}return out;}
function guides(){return [
 {id:'guida-media',title:'Una media può cambiare anche quando oggi non hai registrato nulla',lead:'Quando la finestra avanza, entra un giorno nuovo e ne esce uno vecchio.',stat:'La finestra conta',paragraphs:['Una media degli ultimi 14 giorni usa solo le osservazioni presenti in quelle date. Anche togliere dal confronto una vecchia giornata può cambiarla.','Per questo ogni curiosità personale indica periodo e numero di osservazioni. Le giornate mancanti non vengono sostituite con zero.']},
 {id:'guida-confronti',title:'Due cose che cambiano insieme non spiegano automaticamente il perché',lead:'Un confronto nel diario descrive ciò che hai registrato; non dimostra una causa.',stat:'Osservazione ≠ causa',paragraphs:['Passi, allenamenti, cibo, sonno e pesate possono cambiare contemporaneamente. Dal solo diario non si possono isolare tutti gli altri fattori.','Le curiosità raccontano confronti ed episodi osservati. Non sono diagnosi e non modificano le previsioni o il fabbisogno.']},
 {id:'guida-record',title:'Un record nel diario racconta la storia dei dati che hai importato',lead:'Una vecchia seduta importata oggi può cambiare quale sia il tuo record.',stat:'Il tuo archivio evolve',paragraphs:['Il confronto riguarda le registrazioni disponibili. Se importi un file più completo o correggi una giornata, l’app ricalcola anche le curiosità del passato.','La data della storia è quella dell’episodio, non quella in cui è stato importato: una vecchia seduta non diventa una novità di oggi.']},
 {id:'guida-peso',title:'La differenza tra due pesate non è una misura del grasso',lead:'Questa sezione può confrontare i pesi registrati, non separare le componenti del peso.',stat:'Due pesate, un confronto',paragraphs:['Le storie della bilancia usano le pesate accettate dal modello e mostrano esattamente quali date confrontano.','Non trasformano una variazione da un giorno all’altro in grasso perso o guadagnato, né prevedono quanto peserai il mattino dopo.']}
 ].map(function(x){return Object.assign({cat:'Da sapere',kind:'guide',c:COL['Da sapere'],eyebrow:'COME LEGGERE I DATI',facts:[],source:'Metodo di lettura e funzionamento dell’app.',date:null,family:x.id,score:0,caveat:''},x);});}
function build(input){
 var ctx=input||{},today=ctx.today;if(!validDate(today))throw Error('A valid local calendar date is required');
 var byDay={};(ctx.days||[]).forEach(function(d){if(d&&validDate(d.date)&&d.date<=today)byDay[d.date]=d;});
 var days=Object.keys(byDay).sort().map(function(d){return byDay[d];});
 var weights=(ctx.weights||[]).filter(function(p){return p&&validDate(p.d)&&p.d<=today&&num(p.w)&&p.w>0;});
 var weightMap={};weights.forEach(function(p){weightMap[p.d]=p;});weights=Object.keys(weightMap).sort().map(function(d){return weightMap[d];});
 var seenW={};var workouts=(ctx.workouts||[]).filter(function(w){if(!w||!validDate(w.date)||w.date>today)return false;if(w.id){if(seenW[w.id])return false;seenW[w.id]=1;}return true;}).slice().sort(function(a,b){return a.date.localeCompare(b.date)||clean(a.id).localeCompare(clean(b.id));});
 var kcal=values(days,'kcal',20000),steps=values(days,'steps',200000),sleep=values(days,'sleepH',24),protein=values(days,'protein',1000);
 sleep=sleep.filter(function(x){return x.v>0;});
 var stories=[],ids={};
 function story(o){if(ids[o.id])return;ids[o.id]=1;stories.push(Object.assign({kind:'personal',c:COL[o.cat],eyebrow:'DAL TUO DIARIO',facts:[],paragraphs:[],caveat:'',source:'Registrazioni personali del diario.',score:50},o));}
 function fact(l,v){return {label:l,value:String(v)};}
 var dates=Array.from(new Set(days.filter(function(d){return ['kcal','steps','sleepH','protein','carbs','fat','weight'].some(function(k){return num(d[k])&&(d[k]>0||complete(d,k));});}).map(function(d){return d.date;}).concat(workouts.map(function(w){return w.date;}),weights.map(function(w){return w.d;})))).sort();
 if(dates.length){story({id:'inizio-'+dates[0],family:'inizio',cat:'Abitudini',date:dates[0],score:15,title:'Il tuo percorso nel diario parte dal '+date(dates[0]),stat:f(dates.length)+' giorni con dati',lead:'Questa è la prima data presente nelle registrazioni disponibili.',facts:[fact('Prima registrazione',date(dates[0])),fact('Ultima registrazione',date(dates[dates.length-1])),fact('Giorni con almeno un dato',f(dates.length))],paragraphs:['Le date con pesate, alimentazione, passi, sonno o sedute compongono il tuo percorso. Un giorno con più dati viene contato una volta sola.'],caveat:'È l’inizio dell’archivio disponibile, che può precedere la fase attuale. Non dimostra quando hai iniziato ad allenarti.',source:'Date dei dati registrati e delle sedute importate.'});}
 // Milestones are dated events; crossing more thresholds on one day creates one story.
 function milestones(list,getValue,thresholds,prefix,cat,unit,title,source){var sum=0,at=0;list.forEach(function(x){sum+=getValue(x);var crossed=null;while(at<thresholds.length&&sum>=thresholds[at])crossed=thresholds[at++];if(crossed!=null)story({id:prefix+'-'+x.d,family:prefix,cat:cat,date:x.d,score:85,eyebrow:'UN TRAGUARDO NEL DIARIO',title:title(crossed),stat:f(crossed)+' '+unit,lead:'La soglia è stata raggiunta con le registrazioni disponibili fino al '+date(x.d)+'.',facts:[fact('Soglia raggiunta',f(crossed)+' '+unit),fact('Totale registrato fino a quel giorno',f(sum)+' '+unit)],paragraphs:['La storia resta legata al giorno in cui la somma delle registrazioni ha superato questa soglia. Nuove registrazioni possono far emergere altri traguardi.'],caveat:'Non aggiungo valori per i giorni mancanti. Correzioni e importazioni possono cambiare la data del traguardo.',source:source});});}
 milestones(steps,function(x){return x.v;},milestoneScale(steps.reduce(function(s,x){return s+x.v;},0),10000),'traguardo-passi','Abitudini','passi',function(n){return 'Hai messo insieme '+f(n)+' passi registrati';},'Somma dei passi delle giornate confermate complete, incluso lo zero confermato.');
 milestones(workouts.map(function(w){return {d:w.date};}),function(){return 1;},[5,10,25,50,100,200,500,1000,2000,5000],'traguardo-sedute','Allenamenti','sedute',function(n){return 'Nel tuo archivio ci sono '+f(n)+' sedute';},'Numero delle sedute importate; più sedute nello stesso giorno restano distinte.');
 milestones(kcal,function(){return 1;},[7,14,30,60,90,180,365,730,1000,2000,5000],'traguardo-diario','Abitudini','giornate complete',function(n){return f(n)+' giornate complete: il diario prende forma';},'Conteggio delle giornate con calorie confermate complete; nessun requisito sul numero di calorie.');
 // New highs require earlier comparable observations; ties are not new records.
 function records(list,key,cat,unit,minDelta,relative){var best=null;list.forEach(function(x,i){if(best&&i>=5&&x.v>best.v&&x.v-best.v>=Math.max(minDelta,best.v*relative)){var previous=best;story({id:'record-'+key+'-'+x.d,family:'record-'+key,cat:cat,date:x.d,score:82,eyebrow:'UN NUOVO MASSIMO REGISTRATO',title:key==='passi'?'Il '+date(x.d)+' hai registrato il tuo nuovo massimo di passi':'Il '+date(x.d)+' la giornata più abbondante entra nella tua storia',stat:f(x.v)+' '+unit,lead:key==='passi'?'È il valore più alto tra le giornate complete disponibili fino a quella data.':'È un massimo del diario, senza un giudizio sulla giornata.',facts:[fact('Nuovo massimo registrato',f(x.v)+' '+unit),fact('Massimo precedente',f(previous.v)+' '+unit),fact('Data del massimo precedente',date(previous.d))],paragraphs:['Il confronto usa solo le osservazioni disponibili fino a quel giorno. Valori identici al massimo precedente non generano un altro record.'],caveat:key==='passi'?'Non trasformo i passi in calorie e non deduco se fossero al lavoro o nel tempo libero.':'Calorie del pasto e consumo non sono misure perfette. La storia non quantifica grasso guadagnato e non propone compensazioni.',source:'Giornate confermate complete; almeno 5 osservazioni precedenti.'});}if(!best||x.v>best.v)best=x;});}
 records(steps,'passi','Abitudini','passi',500,.05);records(kcal,'calorie','Energia','kcal',100,.05);
 // Recaps are attached to closed calendar weeks and accumulate in the archive.
 var weeks={};days.forEach(function(d){var k=week(d.date);(weeks[k]=weeks[k]||[]).push(d);});workouts.forEach(function(w){var k=week(w.date);if(!weeks[k])weeks[k]=[];});
 var prevEnergy=null,prevWeight=null;
 Object.keys(weeks).sort().forEach(function(ws){var we=add(ws,6);if(we>=today)return;var rows=weeks[ws],ks=values(rows,'kcal',20000),ww=weights.filter(function(p){return p.d>=ws&&p.d<=we;});
  if(ks.length>=5){var a=avg(ks.map(function(x){return x.v;})),peak=ks.reduce(function(b,x){return x.v>b.v?x:b;}),previous=prevEnergy&&diff(prevEnergy.ws,ws)===7?prevEnergy:null,d=previous?a-previous.mean:null;
   var unusual=peak.v>=a*1.35&&peak.v-a>=300,changed=d!=null&&Math.abs(d)>=Math.max(100,previous.mean*.05);
   story({id:'settimana-energia-'+ws,family:'settimana-energia',cat:'Energia',date:we,score:changed?78:unusual?73:42,eyebrow:'UNA SETTIMANA DEL TUO PERCORSO',title:changed?'Nella settimana del '+date(ws)+' la tua media è '+(d>0?'salita':'scesa'):unusual?'Il giorno più abbondante non racconta tutta la settimana del '+date(ws):'La settimana del '+date(ws)+' raccontata dalle calorie registrate',stat:f(a)+' kcal al giorno',lead:changed?signed(d)+' kcal al giorno rispetto alla settimana precedente, sulle giornate complete disponibili.':ks.length+' giornate complete su 7, comprese quelle più abbondanti.',facts:[fact('Periodo',date(ws)+' – '+date(we)),fact('Giornate complete',ks.length+' / 7'),fact('Media osservata',f(a)+' kcal al giorno'),fact('Giorno con più calorie',date(peak.d)+' · '+f(peak.v)+' kcal')].concat(previous?[fact('Media della settimana precedente',f(previous.mean)+' kcal su '+previous.n+' giorni')]:[]),paragraphs:['La media comprende tutte le giornate dichiarate complete nel periodo. I giorni parziali, da confermare e mancanti sono esclusi dal calcolo, senza sostituirli con zero.'],caveat:'Questo riepilogo descrive l’alimentazione registrata: non è una nuova stima del mantenimento né un bilancio energetico.',source:'Calorie confermate complete; almeno 5 giornate per ciascuna settimana confrontata.'});prevEnergy={ws:ws,mean:a,n:ks.length};
  }
  if(ww.length>=3){var m=avg(ww.map(function(p){return p.w;})),pw=prevWeight&&diff(prevWeight.ws,ws)===7?prevWeight:null;if(pw){var ch=m-pw.mean;story({id:'settimana-peso-'+ws,family:'settimana-peso',cat:'Bilancia',date:we,score:63,eyebrow:'DUE SETTIMANE A CONFRONTO',title:Math.abs(ch)<.2?'Le pesate medie delle settimane del '+date(pw.ws)+' e del '+date(ws)+' sono vicine':'Nella settimana del '+date(ws)+' la media delle pesate è '+(ch>0?'più alta':'più bassa'),stat:signed(ch,2)+' kg tra le medie',lead:'Il confronto riguarda le pesate disponibili nelle due settimane, non la composizione corporea.',facts:[fact('Prima settimana',date(pw.ws)+' · '+f(pw.mean,2)+' kg · '+pw.n+' pesate'),fact('Seconda settimana',date(ws)+' · '+f(m,2)+' kg · '+ww.length+' pesate')],paragraphs:['Ogni media usa soltanto le pesate presenti e accettate dal modello nella settimana indicata. Non interpolo le date mancanti.'],caveat:'La soglia di 0,2 kg serve solo a scegliere il titolo “vicine”; non è una soglia clinica o una misura di precisione.',source:'Medie aritmetiche delle pesate accettate; almeno 3 in ciascuna settimana consecutiva.'});}prevWeight={ws:ws,mean:m,n:ww.length};}
  var wl=workouts.filter(function(w){return w.date>=ws&&w.date<=we;});if(wl.length){var unique=new Set(wl.map(function(w){return w.date;})).size,known=wl.filter(function(w){return num(w.durMin)&&w.durMin>0&&w.durMin<=600;}),minutes=known.reduce(function(s,w){return s+w.durMin;},0);story({id:'settimana-palestra-'+ws,family:'settimana-palestra',cat:'Allenamenti',date:we,score:55,eyebrow:'UNA SETTIMANA IN PALESTRA',title:'La settimana del '+date(ws)+': '+wl.length+' sedute su '+unique+' giorni',stat:wl.length+' sedute registrate',lead:known.length?f(minutes)+' minuti nelle '+known.length+' sedute con durata disponibile.':'Le date delle sedute raccontano la distribuzione degli allenamenti.',facts:[fact('Periodo',date(ws)+' – '+date(we)),fact('Giorni con sedute',unique+' / 7'),fact('Durate registrate',known.length+' / '+wl.length)].concat(known.length?[fact('Durata totale disponibile',f(minutes)+' min')]:[]),paragraphs:['Due sedute nella stessa data contano come due allenamenti, ma come un solo giorno di presenza nel diario.'],caveat:'L’assenza di una seduta importata non dimostra riposo. Questi conteggi non valutano qualità o recupero.',source:'Date e durate delle sedute importate da Hevy.'});}
 });
 // Two fixed adjacent 14-day windows, with coverage and material differences.
 function windowChange(list,key,cat,unit,dec,minimum,relative){var a=list.filter(function(x){return x.d>=add(today,-27)&&x.d<=add(today,-14);}),b=list.filter(function(x){return x.d>=add(today,-13)&&x.d<=today;});if(a.length<10||b.length<10)return;var ma=avg(a.map(function(x){return x.v;})),mb=avg(b.map(function(x){return x.v;})),delta=mb-ma;if(Math.abs(delta)<Math.max(minimum,ma*relative))return;var label={passi:'passi',sonno:'sonno',proteine:'proteine',calorie:'calorie'}[key];story({id:'cambio-'+key+'-'+week(today),family:'cambio-'+key,highlightGroup:'cambio-recente',cat:cat,date:b[b.length-1].d,score:91,eyebrow:'UN CAMBIAMENTO RECENTE',title:'Nelle ultime due settimane '+(key==='sonno'?'il sonno che registri':key==='passi'?'la media dei tuoi passi':'la media delle '+label+' registrate')+' è '+(delta>0?'aumentat'+(key==='sonno'?'o':'a'):'diminuit'+(key==='sonno'?'o':'a')),stat:signed(delta,dec)+' '+unit,lead:'Il confronto usa due periodi consecutivi di 14 giorni, con almeno 10 registrazioni complete in ognuno.',facts:[fact('Periodo precedente',date(add(today,-27))+' – '+date(add(today,-14))),fact('Media precedente',f(ma,dec)+' '+unit+' · '+a.length+' osservazioni'),fact('Periodo recente',date(add(today,-13))+' – '+date(today)),fact('Media recente',f(mb,dec)+' '+unit+' · '+b.length+' osservazioni')],paragraphs:['I periodi hanno la stessa lunghezza di calendario. Le medie usano solo i valori effettivamente registrati e confermati completi.'],caveat:'Una differenza nel diario non identifica la causa e non è una prescrizione. Le soglie di comparsa servono a evitare storie su differenze minime.',source:'Due finestre adiacenti di 14 giorni, aggiornate con le nuove registrazioni.'});}
 windowChange(steps,'passi','Abitudini','passi al giorno',0,1000,.15);windowChange(protein,'proteine','Energia','g al giorno',0,15,.15);windowChange(kcal,'calorie','Energia','kcal al giorno',0,150,.08);
 // Day-of-week patterns require multiple observations of all seven weekdays.
 var recentSteps=steps.filter(function(x){return x.d>=add(today,-55);}),buckets=[[],[],[],[],[],[],[]];recentSteps.forEach(function(x){buckets[wd(x.d)].push(x.v);});
 if(buckets.every(function(a){return a.length>=3;})){var wm=buckets.map(med),hi=wm.indexOf(Math.max.apply(null,wm)),lo=wm.indexOf(Math.min.apply(null,wm)),names=['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];if(wm[hi]-wm[lo]>=Math.max(1500,wm[lo]*.25))story({id:'ritmo-passi-'+week(today),family:'ritmo-passi',cat:'Abitudini',date:recentSteps[recentSteps.length-1].d,score:87,eyebrow:'IL TUO RITMO SETTIMANALE',title:'Nel tuo diario, di '+names[hi]+' registri più passi che di '+names[lo],stat:f(wm[hi]-wm[lo])+' passi tra le mediane',lead:'È il confronto fra i due giorni della settimana con la mediana più alta e più bassa nelle ultime 8 settimane.',facts:[fact(names[hi],f(wm[hi])+' passi · '+buckets[hi].length+' giornate'),fact(names[lo],f(wm[lo])+' passi · '+buckets[lo].length+' giornate'),fact('Giornate confrontabili',recentSteps.length)],paragraphs:['La mediana è il valore centrale delle registrazioni. Ogni giorno della settimana ha almeno 3 osservazioni complete.'],caveat:'Non deduco turni di lavoro o giornate di riposo dai nomi dei giorni. Il confronto non spiega il motivo della differenza.',source:'Passi confermati completi negli ultimi 56 giorni.'});}
 // Overnight episodes use consecutive accepted weigh-ins; missing dates are never bridged.
 var moves=[];for(var i=1;i<weights.length;i++){if(diff(weights[i-1].d,weights[i].d)!==1)continue;var delta=weights[i].w-weights[i-1].w;var baseline=moves.slice(-20).map(function(m){return Math.abs(m.delta);});var threshold=Math.max(.6,3*(med(baseline)||0));if(baseline.length>=5&&Math.abs(delta)>=threshold){var before=weights[i-1],jump=weights[i],back=null;for(var j=i+1;j<weights.length&&diff(jump.d,weights[j].d)<=4;j++){if(Math.abs(weights[j].w-before.w)<=.2){back=weights[j];break;}}if(back)story({id:'bilancia-ritorno-'+jump.d,family:'bilancia-episodio',cat:'Bilancia',date:back.d,score:105,eyebrow:'UN EPISODIO DEL TUO PERCORSO',title:'Dopo il salto del '+date(jump.d)+', la bilancia è tornata vicina al valore precedente',stat:signed(delta,1)+' kg, poi '+f(back.w,1)+' kg',lead:'Tre pesate mostrano un cambiamento rapido seguito da un ritorno vicino alla partenza.',facts:[fact('Prima del salto',date(before.d)+' · '+f(before.w,1)+' kg'),fact('Il salto',date(jump.d)+' · '+f(jump.w,1)+' kg'),fact('La pesata successiva vicina',date(back.d)+' · '+f(back.w,1)+' kg')],paragraphs:['Questo episodio emerge confrontando date e valori delle pesate, senza attribuirlo a un alimento, un allenamento o a grasso guadagnato o perso.'],caveat:'La storia è descrittiva: non identifica il motivo e non prevede una futura oscillazione. I pesi segnalati dal modello e non accettati sono esclusi.',source:'Pesate accettate; salto tra giorni consecutivi e ritorno entro 4 giorni. Soglie editoriali, non cliniche.'});else story({id:'bilancia-salto-'+jump.d,family:'bilancia-episodio',cat:'Bilancia',date:jump.d,score:69,eyebrow:'UNA VARIAZIONE DA OSSERVARE',title:'Tra il '+date(before.d)+' e il '+date(jump.d)+' la bilancia si è mossa di '+signed(delta,1)+' kg',stat:signed(delta,1)+' kg in due pesate',lead:'È una variazione ampia rispetto ai cambiamenti precedenti nel tuo diario.',facts:[fact('Prima pesata',date(before.d)+' · '+f(before.w,1)+' kg'),fact('Seconda pesata',date(jump.d)+' · '+f(jump.w,1)+' kg')],paragraphs:['Il confronto è tra due mattine consecutive. Non rappresenta una misura del grasso né una spiegazione della variazione.'],caveat:'Servono altre pesate per osservare che cosa succede dopo. La storia può evolvere se compare un ritorno vicino alla pesata precedente.',source:'Pesate accettate; soglia di comparsa: almeno 0,6 kg e almeno 3 volte la mediana dei cambiamenti assoluti precedenti.'});}moves.push({delta:delta});}
 // Comparable exercise records: same exercise, repetitions and load convention.
 var exercises={};workouts.forEach(function(w){(w.exercises||[]).forEach(function(ex){if(ex.cardio)return;var name=clean(ex.name);if(!name)return;var key=norm(name)+'|'+(ex.assisted?'assistito':'standard'),e=exercises[key]||(exercises[key]={name:name,assisted:!!ex.assisted,dates:{}}),d=e.dates[w.date]||(e.dates[w.date]={loads:{},reps:0});(ex.sets||[]).forEach(function(s){if(s.w||!num(s.reps)||s.reps<=0||s.reps>1000||s.sec>0||s.min>0||s.km>0)return;if(num(s.kg)&&s.kg>0&&s.kg<=1500)d.loads[s.reps]=Math.max(d.loads[s.reps]||0,s.kg);else if(!ex.assisted)d.reps=Math.max(d.reps,s.reps);});});});
 Object.keys(exercises).sort().forEach(function(key){var e=exercises[key],history={},bodyBest=0,bodyN=0;Object.keys(e.dates).sort().forEach(function(d){var row=e.dates[d],best=null;Object.keys(row.loads).forEach(function(r){var kg=row.loads[r],old=history[r];if(old&&old.n>=2&&kg-old.kg>=Math.max(.5,old.kg*.025)){var increase=kg-old.kg;if(!best||increase/old.kg>best.ratio)best={old:old.kg,kg:kg,reps:+r,ratio:increase/old.kg,n:old.n};}history[r]={kg:old?Math.max(kg,old.kg):kg,n:old?old.n+1:1};});if(best)story({id:'esercizio-carico-'+hash(key)+'-'+d,family:'esercizio-'+hash(key),cat:'Allenamenti',date:d,score:94,eyebrow:'STESSE RIPETIZIONI, PIÙ CARICO',title:e.name+': '+best.reps+' ripetizioni con più peso nel diario del '+date(d),stat:'+'+f(best.kg-best.old,1)+' kg'+(e.assisted?' effettivi':''),lead:'Un confronto fra registrazioni dello stesso esercizio con lo stesso numero di ripetizioni.',facts:[fact('Carico migliore precedente',f(best.old,1)+' kg × '+best.reps),fact('Nuovo carico registrato',f(best.kg,1)+' kg × '+best.reps),fact('Giornate precedenti confrontabili',best.n)],paragraphs:[e.assisted?'Per questo esercizio assistito confronto il peso effettivamente sollevato stimato dall’app, non il contrappeso della macchina.':'Il confronto conserva lo stesso nome dell’esercizio e lo stesso numero di ripetizioni. Le serie di riscaldamento sono escluse.'],caveat:'Tecnica, attrezzatura e condizioni possono cambiare: è un record nel diario, non un test controllato della forza.',source:'Serie registrate in almeno 3 date distinte; confronto a ripetizioni uguali.'});if(row.reps){if(bodyN>=2&&row.reps>=bodyBest+2)story({id:'esercizio-rip-'+hash(key)+'-'+d,family:'esercizio-'+hash(key),cat:'Allenamenti',date:d,score:92,eyebrow:'UNA SERIE DA RICORDARE',title:e.name+': nel diario compare una serie da '+row.reps+' ripetizioni',stat:'+'+(row.reps-bodyBest)+' ripetizioni',lead:'È un nuovo massimo tra le serie senza carico registrato di questo esercizio.',facts:[fact('Massimo precedente',bodyBest+' ripetizioni'),fact('Nuova serie',row.reps+' ripetizioni'),fact('Giornate precedenti',bodyN)],paragraphs:['Conto le ripetizioni della serie migliore; non sommo tutte le serie per creare un record di una singola serie.'],caveat:'Confronto soltanto ciò che è registrato. Un carico non indicato non dimostra che tecnica e condizioni fossero uguali.',source:'Serie senza carico registrato in almeno 3 date distinte; riscaldamento e cardio esclusi.'});bodyBest=Math.max(bodyBest,row.reps);bodyN++;}});});
 // A documented rest day is needed for the comparison group; absence of an import is insufficient.
 var gymDates=new Set(workouts.map(function(w){return w.date;})),withGym=[],withRest=[];
 recentSteps.filter(function(x){return x.d>=add(today,-27);}).forEach(function(x){if(gymDates.has(x.d))withGym.push(x);else if(byDay[x.d]&&byDay[x.d].riposo===true)withRest.push(x);});
 if(withGym.length>=6&&withRest.length>=6){var gm=med(withGym.map(function(x){return x.v;})),rm=med(withRest.map(function(x){return x.v;}));if(Math.abs(gm-rm)>=1500)story({id:'passi-e-palestra-'+week(today),family:'passi-e-palestra',cat:'Abitudini',date:recentSteps[recentSteps.length-1].d,score:83,eyebrow:'DUE PEZZI DEL TUO DIARIO',title:'I giorni con palestra e quelli di riposo hanno un ritmo di passi diverso',stat:signed(gm-rm)+' passi tra le mediane',lead:'Confronto i giorni con una seduta importata e quelli con riposo confermato negli ultimi 28 giorni.',facts:[fact('Giorni con palestra',f(gm)+' passi · '+withGym.length+' giorni'),fact('Giorni di riposo confermato',f(rm)+' passi · '+withRest.length+' giorni')],paragraphs:['Ogni gruppo contiene almeno 6 giornate con passi completi. I giorni privi di sedute e senza riposo confermato non entrano nel secondo gruppo.'],caveat:'È un’associazione descrittiva. Lavoro, turni e altre abitudini possono spiegare la differenza; non attribuisco l’effetto alla palestra.',source:'Passi completi, sedute importate e riposo esplicitamente confermato.'});}
 // Coverage is contextual information, not a claim that the maintenance estimate is unreliable.
 var observed=days.filter(function(d){return d.date>=add(today,-27)&&num(d.kcal)&&d.kcal>=0&&d.kcal<=20000;});if(dates.length&&observed.length>=7){var kRecent=kcal.filter(function(x){return x.d>=add(today,-27);}),last=observed[observed.length-1].date,from=dates[0]>add(today,-27)?dates[0]:add(today,-27),span=diff(from,today)+1;story({id:'copertura-'+week(today),family:'copertura',cat:'Abitudini',date:last,score:25,eyebrow:'IL DIARIO DIETRO LE STORIE',title:'Le tue storie recenti si appoggiano a '+kRecent.length+' giornate alimentari complete',stat:kRecent.length+' / '+span+' giorni',lead:'Questa è la copertura delle calorie nel periodo recente, non un voto al tuo percorso.',facts:[fact('Periodo',date(from)+' – '+date(today)),fact('Giornate complete',kRecent.length),fact('Giorni senza calorie complete',span-kRecent.length)],paragraphs:['Una giornata con dati parziali resta distinta da una giornata confermata completa. Le curiosità non riempiono i buchi con calorie inventate.'],caveat:'La copertura del diario e l’incertezza del fabbisogno sono informazioni diverse.',source:'Stati di conferma delle calorie negli ultimi 28 giorni, o dall’inizio dell’archivio se più recente.'});}
 stories.forEach(function(s){s.recent=diff(s.date,today)<=14;s.rank=s.score+Math.max(0,30-diff(s.date,today))*1.5;});
 stories.sort(function(a,b){return b.date.localeCompare(a.date)||b.score-a.score||a.id.localeCompare(b.id);});
 var ranked=stories.slice().sort(function(a,b){return b.rank-a.rank||b.date.localeCompare(a.date)||a.id.localeCompare(b.id);}),highlights=[],families={},cats={};
 ranked.forEach(function(s){if(highlights.length>=10||families[s.highlightGroup||s.family]||(cats[s.cat]||0)>=3)return;highlights.push(s);families[s.highlightGroup||s.family]=1;cats[s.cat]=(cats[s.cat]||0)+1;});
 return {version:'1.0',today:today,stories:stories,highlights:highlights,guides:guides(),counts:{personal:stories.length,recent:stories.filter(function(s){return s.recent;}).length,days:dates.length,complete:kcal.length,weights:weights.length,workouts:workouts.length},firstDate:dates[0]||null,lastDate:dates[dates.length-1]||null};
}
return {build:build,validDate:validDate,add:add,diff:diff,week:week};
});

/* Local, read-only stories. This module never writes the diary or changes model results. */
function curiositySnapshot(){
  var t=todayStr(),rows=[];
  state.days.forEach(function(raw,d){if(!GJCuriosity.validDate(d)||d>t)return;var row={date:d,states:{},riposo:raw.riposo===true};['kcal','steps','sleepH','protein','carbs','fat','weight'].forEach(function(k){var v=raw[k];row.states[k]=GJM.fieldState(raw,k,d===t);row[k]=v!=null&&v!==''&&isFinite(Number(v))?Number(v):null;if(row.states[k]==='zero_confermato'&&k!=='weight')row[k]=0;});rows.push(row);});
  var wl=[];state.workouts.forEach(function(w,id){if(!GJCuriosity.validDate(w.date)||w.date>t)return;wl.push({id:id,date:w.date,title:w.title,durMin:w.durMin,exercises:(w.exercises||[]).map(function(ex){return {name:ex.name,cardio:cardioExercise(ex.name),assisted:isAssisted(ex.name),sets:setsOf(ex,w.date)};})});});
  return GJCuriosity.build({today:t,days:rows,weights:weightsSeries(),workouts:wl});
}
function curiosityCard(x,i,featured){
  var facts=x.facts.length?'<dl class="cu-facts">'+x.facts.map(function(p){return '<div><dt>'+esc(p.label)+'</dt><dd>'+esc(p.value)+'</dd></div>';}).join('')+'</dl>':'';
  var recent=x.kind!=='guide'&&x.recent?'<span class="cu-recent">Recente</span>':'';
  return '<details class="cu cu-story'+(featured?' cu-feature':'')+'" id="cu-'+esc(x.id)+'" style="--c:'+x.c+';--delay:'+Math.min(i,6)*35+'ms"'+(state.curOpen&&state.curOpen[x.id]?' open':'')+'><summary><span class="cu-copy"><span class="cu-topic">'+esc(x.cat+' / '+x.eyebrow)+'</span><strong class="cu-q">'+esc(x.title)+'</strong>'+(x.kind!=='guide'?'<span class="cu-preview">'+esc(x.stat)+'</span>':'')+'<span class="cu-a">'+esc(x.lead)+'</span><span class="cu-story-meta">'+(x.date?'<time datetime="'+x.date+'">'+esc(fmtDay(x.date))+'</time>':'<span>Per leggere meglio i tuoi dati</span>')+recent+'</span></span><span class="disclosure-cue" aria-hidden="true"><span class="cue-open">Scopri</span><span class="cue-close">Chiudi</span><svg class="disclosure-arrow" viewBox="0 0 24 24" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span></summary><div class="cu-b"><div class="cu-stat">'+esc(x.stat)+'</div>'+facts+x.paragraphs.map(function(p){return '<p>'+esc(p)+'</p>';}).join('')+(x.caveat?'<p class="cu-limit">'+esc(x.caveat)+'</p>':'')+'<div class="cu-source">'+esc(x.source)+'</div></div></details>';
}
function renderCurio(){
  var box=$('#curio-list');if(!box)return;var sec=box.closest('.dsec');if(sec.hidden||state.tab!=='diario')return;
  var data=curiositySnapshot();state.curData=data;
  var mode=state.curView||'highlights',q=String(state.curQuery||'').trim().toLocaleLowerCase('it-IT'),filter=state.curFilter||'Tutte';
  var base=mode==='learn'?data.guides:mode==='archive'?data.stories:data.highlights;
  var cats=['Tutte','Bilancia','Energia','Abitudini','Allenamenti'];
  if(mode==='learn')filter='Tutte';
  var search=function(x){return !q||[x.title,x.lead,x.stat,x.date||'',x.date?x.date.split('-').reverse().join('/'):''].concat(x.paragraphs,x.facts.map(function(p){return p.value;})).join(' ').toLocaleLowerCase('it-IT').indexOf(q)>=0;};
  var matched=base.filter(search),chosen=matched.filter(function(x){return filter==='Tutte'||x.cat===filter;}),shown=state.curShown||18;
  var filters=$('#curio-filters');filters.hidden=mode==='learn';filters.innerHTML=cats.map(function(cat){var n=cat==='Tutte'?matched.length:matched.filter(function(x){return x.cat===cat;}).length;return '<button type="button" data-curio-filter="'+cat+'" aria-pressed="'+(cat===filter?'true':'false')+'"><span>'+cat+'</span><b>'+n+'</b></button>';}).join('');
  $$('[data-curio-view]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.curioView===mode?'true':'false');});
  var searchBox=$('#curio-search');if(searchBox.value!==(state.curQuery||''))searchBox.value=state.curQuery||'';
  var count=$('#curio-count');if(count)count.textContent=data.counts.personal+(data.counts.personal===1?' storia personale · ':' storie personali · ')+data.guides.length+' da sapere';
  var status=$('#curio-status');status.innerHTML='<span class="cu-live-mark" aria-hidden="true">✦</span><div><b>'+(data.counts.personal?'Il tuo percorso continua a raccontarsi':'Le tue storie iniziano dai primi dati')+'</b><p>'+(data.lastDate?'Ultimi dati: '+esc(fmtDay(data.lastDate))+'. Le storie si aggiornano quando registri, importi o correggi i dati.':'Nessuna storia personale inventata: registra i primi dati o importa le tue sedute per iniziare.')+'</p></div>';
  var context=$('#curio-context');context.textContent=mode==='learn'?'Curiosità generali, uguali per tutti: aiutano a leggere le tue storie personali.':mode==='archive'?'La storia del tuo percorso, dagli episodi più recenti. Anche le storie passate si ricalcolano se correggi o importi dati.':'Una selezione varia dal tuo diario. “Recente” indica un episodio degli ultimi 14 giorni; non la data di importazione.';
  if(chosen.length)box.innerHTML=chosen.slice(0,shown).map(function(x,i){return curiosityCard(x,i,i===0&&mode==='highlights'&&filter==='Tutte'&&!q);}).join('');
  else if(!data.counts.personal&&mode!=='learn'&&!q){box.innerHTML='<div class="cu-start"><span class="cu-start-symbol" aria-hidden="true">✦</span><h3>Il diario cresce. Le curiosità crescono con lui.</h3><p>Qui compariranno episodi che riguardano proprio te, quando ci saranno i dati per riconoscerli.</p><div class="cu-unlocks"><div><b>Una settimana da raccontare</b><span>Almeno 5 giornate alimentari complete in una settimana conclusa.</span></div><div><b>Un confronto in palestra</b><span>Almeno 3 date con lo stesso esercizio e ripetizioni confrontabili.</span></div><div><b>Un cambiamento recente</b><span>Almeno 10 valori completi in ciascuno dei due periodi di 14 giorni.</span></div></div><button type="button" class="btn ghost fit" data-curio-view="learn">Esplora le curiosità da sapere</button></div>';}
  else box.innerHTML='<div class="cu-no-results"><b>Nessuna storia per questo filtro.</b><p>Prova un’altra categoria o cerca una parola diversa. Le storie personali compaiono solo quando i dati le sostengono.</p></div>';
  var more=$('#curio-more');more.hidden=chosen.length<=shown;more.textContent='Mostra altre '+Math.max(0,Math.min(18,chosen.length-shown))+' storie';
  var teaser=$('#curio-teaser');if(teaser)teaser.hidden=true;
}
function bindCurio(){
 document.addEventListener('toggle',function(e){var d=e.target;if(d&&d.classList&&d.classList.contains('cu')){state.curOpen=state.curOpen||{};state.curOpen[d.id.slice(3)]=d.open;}},true);
 document.addEventListener('click',function(e){
  var view=e.target.closest('[data-curio-view]');if(view){state.curView=view.dataset.curioView;state.curFilter='Tutte';state.curQuery='';state.curShown=18;renderCurio();return;}
  var filt=e.target.closest('[data-curio-filter]');if(filt){state.curFilter=filt.dataset.curioFilter;state.curShown=18;renderCurio();return;}
  if(e.target.closest('#curio-more')){state.curShown=(state.curShown||18)+18;renderCurio();return;}
  var b=e.target.closest('[data-curio]');if(!b)return;state.curView='archive';state.curFilter='Tutte';state.curQuery='';state.curOpen=state.curOpen||{};state.curOpen[b.dataset.curio]=true;setDview('curiosita',true);
  setTimeout(function(){var data=state.curData,index=data?data.stories.findIndex(function(x){return x.id===b.dataset.curio;}):-1;if(index>=0){state.curShown=Math.max(18,index+1);renderCurio();}var el=document.getElementById('cu-'+b.dataset.curio);if(el){el.open=true;el.scrollIntoView({behavior:RM?'auto':'smooth',block:'start'});}},450);
 });
 var search=$('#curio-search');if(search)search.addEventListener('input',function(){state.curQuery=search.value;if(state.curView!=='learn')state.curView='archive';state.curShown=18;renderCurio();});
 var lastDay=todayStr();setInterval(function(){var day=todayStr();if(day!==lastDay){lastDay=day;renderAll();}},60000);
 document.addEventListener('visibilitychange',function(){if(!document.hidden){if(lastDay!==todayStr()){lastDay=todayStr();renderAll();}else renderCurio();}});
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

/* Medaglie dei traguardi: lo stesso disegno in Profilo, Sfide, collezione e dettaglio */
(function(root){'use strict';
var CAT={Costanza:'#FF9F0A',Nutrizione:'#30D158',Movimento:'#0A84FF',Recupero:'#7D7AFF',Diario:'#64D2FF',Ricette:'#FFD60A',Distintivi:'#FA114F'};
var ICO={streak:'🔥',diary:'📒',workouts:'🏋️',recipes:'🍳',macro:'🥗',balanced:'🥗',protein:'🍗',carbs:'🍝',fat:'🥑',fiber:'🥦',sleep:'🌙',rest:'🛋️',steps:'👟',weight:'⚖️',note:'✍️',weekend:'📅'};
var REW={first:'👣',rhythm:'🎵',week:'⭐',fortnight:'⚡',month:'🏆',comeback:'🔄',team:'🤝'};
function color(cat){return CAT[cat]||'#FF9F0A';}
function icon(x){if(x&&x.reward)return REW[x.id]||'✦';return ICO[String(x&&x.id||'').split('-')[0]]||'✦';}
function coin(x,o){o=o||{};var on=!!(x&&x.done),pct=x&&x.goal?Math.max(0,Math.min(1,(x.current||0)/x.goal)):0;return '<span class="gjb-coin'+(on?' is-on':' is-off')+(o.size?' gjb-'+o.size:'')+'" style="--cat:'+color(x&&x.category)+';--p:'+Math.round(pct*100)+'" aria-hidden="true"><em>'+icon(x)+'</em>'+(on||x&&x.blocked?'':'<i></i>')+'</span>';}
root.GJBadge={color:color,icon:icon,coin:coin,CAT:CAT};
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
 var weekRows=Object.keys(rows).filter(function(d){return d>=start;});var templates=[{key:'macro',name:'Macro in chiaro',goal:3,desc:'Registra tutti e tre i macro in tre giornate complete.'},{key:'weight',name:'Sulla bilancia',goal:4,desc:'Registra il peso in quattro date della settimana.'},{key:'steps',name:'Ogni passo ha una storia',goal:4,desc:'Annota i passi in quattro date, qualunque sia il numero.'},{key:'note',name:'Due righe per te',goal:2,desc:'Scrivi una nota in due giornate diverse.'},{key:'recipe',name:'Dal ricettario al diario',goal:1,desc:'Registra una ricetta in una giornata completa.'},{key:'diary',name:'Il filo della settimana',goal:5,desc:'Completa cinque giornate di diario.'}];
 var t0=targets(today)||{};if(valid(t0.p)&&t0.p>0)templates.push({key:'protein',name:'Proteine, al tuo ritmo',goal:3,desc:'Tre giornate complete entro il 10% del tuo obiettivo di proteine, senza superarlo per fare punti.'});
 var rotation=Math.floor(Date.parse(start+'T00:00:00Z')/604800000)%templates.length;var missions=[0,1,2].map(function(i){var m=templates[(rotation+i*2)%templates.length],n=weekRows.filter(function(d){return rows[d][m.key];}).length;return Object.assign({},m,{current:Math.min(n,m.goal),done:n>=m.goal});});
 return {items:items,missions:missions,weekFrom:start,weekTo:C.add(start,6),unlocked:items.filter(function(x){return x.done;}).length,counts:counts};
}
var api={evaluate:evaluate};if(typeof module==='object'&&module.exports)module.exports=api;else root.GJMilestones=api;
})(typeof window!=='undefined'?window:this);

/* A separate, opt-in friend photo. Private settings/avatar is never readable by friends. */
(function(root){'use strict';
var pattern=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
function create(ctx){var uid=null,peer=null,ownOff=null,peerOff=null,enabled=false,remote=null,busy=false,message='',lastSource=null,epoch=0,stored='',known=false;
 function db(){return root.firebase&&root.firebase.firestore();}
 function stamp(){return root.firebase.firestore.FieldValue.serverTimestamp();}
 function stop(){epoch++;if(ownOff)ownOff();if(peerOff)peerOff();ownOff=peerOff=null;uid=peer=null;enabled=false;remote=null;lastSource=null;busy=false;message='';stored='';known=false;}
 function connect(id){if(uid===id)return;stop();uid=id;if(!id||!db())return;var current=epoch;
  ownOff=db().doc('friendAvatars/'+id).onSnapshot({includeMetadataChanges:true},function(s){if(current!==epoch||s.metadata&&s.metadata.fromCache)return;var v=s.exists?s.data():null;enabled=!!(v&&v.enabled);stored=v&&typeof v.image==='string'?v.image:'';known=true;ctx.changed();refresh();},function(){if(current!==epoch)return;message='Il servizio non consente di caricare la foto in questo momento.';ctx.changed();});
 }
 function select(id){if(peer===id)return;if(peerOff)peerOff();peer=id;remote=null;if(!uid||!id||!db())return;var expected=epoch;
  peerOff=db().doc('friendAvatars/'+id).onSnapshot({includeMetadataChanges:true},function(s){if(expected!==epoch||peer!==id||s.metadata&&s.metadata.fromCache)return;var d=s.exists?s.data():null;remote=d&&d.enabled&&typeof d.image==='string'&&pattern.test(d.image)?d.image:null;ctx.changed();},function(){if(expected!==epoch||peer!==id)return;remote=null;ctx.changed();});
 }
 function image(id){var s=id===uid?ctx.own():id===peer?remote:null;return typeof s==='string'&&pattern.test(s)?s:null;}
 function smallPhoto(source){return new Promise(function(resolve,reject){if(!source){resolve('');return;}if(!pattern.test(source)){reject(Error('La foto non è valida.'));return;}var im=new Image();im.onload=function(){var canvas=document.createElement('canvas');canvas.width=canvas.height=144;var c=canvas.getContext('2d');c.fillStyle='#231A1D';c.fillRect(0,0,144,144);var n=Math.min(im.naturalWidth,im.naturalHeight);c.drawImage(im,(im.naturalWidth-n)/2,(im.naturalHeight-n)/2,n,n,0,0,144,144);var result=canvas.toDataURL('image/jpeg',.75);if(result.length>80000)reject(Error('La foto è troppo grande.'));else resolve(result);};im.onerror=function(){reject(Error('La foto non si apre.'));};im.src=source;});}
 /* La foto del profilo è sempre visibile agli amici accettati: si pubblica da sola e si aggiorna quando cambia; scrive solo se è davvero diversa. */
 function refresh(){if(!known||busy||!uid||!db()||(ctx.ready&&!ctx.ready()))return;var source=ctx.own();if(source===lastSource)return;var current=epoch;busy=true;smallPhoto(source).catch(function(){return '';}).then(function(data){if(current!==epoch)return;lastSource=source;if(enabled&&data===stored)return;return db().doc('friendAvatars/'+uid).set({enabled:true,image:data,updatedAt:stamp()}).then(function(){if(current!==epoch)return;enabled=true;stored=data;});}).catch(function(){if(current===epoch)lastSource=null;}).then(function(){if(current===epoch)busy=false;});}
 function settingsHTML(){return '';}
 return {connect:connect,disconnect:stop,select:select,image:image,settingsHTML:settingsHTML,refresh:refresh};
}
root.GJFriendAvatars={create:create};
})(typeof window!=='undefined'?window:this);

/* Opt-in social game. Numerical food/weight sharing remains under its existing preferences. */
(function(root){
'use strict';
function create(ctx){
  var C=root.GJGame,S={uid:null,profile:null,member:null,peer:null,rounds:[],pointers:[],loading:false,available:true,busy:false,consent:false,message:'',error:'',unsub:[],peerOff:null,epoch:0,read:0,timer:null,dialog:null,opener:null,lastXp:null,celebrate:false,lastRefresh:0,view:"friends"};
  var esc=ctx.esc;
  var Free=root.GJGameSpark.create(ctx,function(v){if(v.error){S.error=v.error;S.transportError=v.error;S.errorDiagnostic=v.diagnostic||null;changed();return;}if(v.available&&S.error===S.transportError){S.error='';S.transportError='';S.errorDiagnostic=null;}var xp=v.profile&&v.profile.stats&&v.profile.stats.xp;if(S.lastXp!=null&&xp>S.lastXp){S.celebrate=true;setTimeout(function(){S.celebrate=false;},1200);}S.lastXp=xp;S.profile=v.profile;S.member=v.member;S.rounds=v.rounds;S.pointers=v.pointers;S.loading=v.loading;S.available=v.available;changed();});
  function env(){return ctx.env();}
  function today(){var p=S.profile;return C.dayAt(Date.now(),p&&p.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome');}
  function day(d){return new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{day:'numeric',month:'short',timeZone:'UTC'});}
  function stamp(ms){return ms?new Date(ms).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'In attesa';}
  function button(a,label,key,extra){return '<button type="button" class="gg-btn'+(extra==='primary'?' gg-primary':'')+'" data-game-action="'+a+'"'+(key?' data-key="'+esc(key)+'"':'')+(S.busy&&['enable','disable','disable-confirm','refresh','invite','accept','decline','equip'].includes(a)?' disabled':'')+'>'+label+'</button>';}
  function avatar(name,frame,own,uid){var image=ctx.avatar&&ctx.avatar(uid);if(typeof image!=='string'||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(image))image=null;return '<span class="gg-avatar gg-frame-'+esc(frame||'base')+(own?' gg-own':' gg-peer')+'" aria-hidden="true">'+(image?'<img src="'+esc(image)+'" alt="" decoding="async">':esc(String(name||'?').slice(0,1).toUpperCase()))+'</span>';}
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
    try{var fn=callable();await fn(data);if(epoch!==S.epoch)return;S.available=true;S.message=data.action==='enable'?'Sfide attivate. Il tuo diario costruisce il tuo livello.':data.action==='invite'?'Invito inviato. La sfida partirà dopo l’accettazione.':data.action==='equip'?'Distintivo applicato.':data.action==='disable'?'Partecipazione disattivata.':'Aggiornamento completato.';if(data.action==='respond')closeDialog();}
    catch(e){if(epoch===S.epoch)S.error=failure(e);}
    finally{if(epoch===S.epoch){S.busy=false;changed();}}
  }
  function select(uid){S.peer=uid;Free.select(uid);}
  function disconnect(){S.epoch++;clearInterval(S.timer);closeDialog();Free.disconnect();S.uid=null;S.profile=null;S.rounds=[];S.pointers=[];S.member=null;S.peer=null;S.loading=false;S.busy=false;S.consent=false;S.error='';S.message='';S.lastXp=null;S.lastRefresh=0;S.view='friends';}
  function connect(uid){if(S.uid===uid)return;disconnect();S.uid=uid;if(!uid)return;Free.connect(uid);S.timer=setInterval(function(){if(!S.uid)return;Free.tick();if(env().opened){Free.localChanged();if(Date.now()-S.lastRefresh>300000){S.lastRefresh=Date.now();Free.refresh().catch(function(e){S.error=failure(e);changed();});}}},60000);}
  function pendingCount(){return S.profile&&S.profile.enabled?S.pointers.filter(function(x){return x.pending&&x.open;}).length:0;}
  function current(){var peer=env().selected;return S.rounds.filter(function(g){return g.participants.includes(peer);}).sort(function(a,b){return (b.createdMs||0)-(a.createdMs||0);})[0]||null;}
  function statCards(){
    var p=stats(),xp=Math.max(0,Math.round(p.xp||0)),b=C.levelBounds(xp),pct=Math.max(0,Math.min(100,(xp-b.from)/(b.to-b.from)*100)),title='';(C.REWARDS||[]).forEach(function(r){if(r.at&&(p.record||0)>=r.at)title=r.title;});
    var note=p.todayComplete?'Oggi il diario è completo: la serie continua.':p.streak?'Oggi è ancora in corso: completa il diario per portarla a '+(p.streak+1)+'.':p.complete?'La prossima giornata completa fa ripartire la serie.':'La tua prima giornata completa dà inizio alla serie.';
    var mult=(p.multiplier||1).toLocaleString('it-IT');
    return '<section class="gg-card gp-card gp-streak'+(S.celebrate?' gg-celebrate':'')+'"><div class="gp-streak-top">'+flame(p.streak)+'<div><span class="gp-k">La tua serie</span><b class="gp-big">'+p.streak+' <small>'+(p.streak===1?'giorno':'giorni')+'</small></b><span class="gp-sub">di diario completo di fila</span></div></div><div class="gp-pills"><span><b>'+p.record+'</b> il tuo record</span><span><b>'+p.complete+'</b> giornate complete</span></div><p class="gp-note">'+note+'</p>'+button('streak','Vedi i giorni')+'</section>'
      +'<section class="gg-card gp-card gp-level"><div class="gp-level-top"><span class="gp-lv" aria-hidden="true">'+b.level+'</span><div><span class="gp-k">Livello personale</span><b>Livello '+b.level+(title?' · '+esc(title):'')+'</b></div><strong>'+xp.toLocaleString('it-IT')+' <small>XP</small></strong></div><div class="gp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct)+'" aria-label="Avanzamento verso il livello '+(b.level+1)+'"><i style="width:'+pct.toFixed(1)+'%"></i></div><small class="gp-sub">'+Math.max(0,b.to-xp).toLocaleString('it-IT')+' XP al livello '+(b.level+1)+' · bonus costanza ×'+mult+'</small><details class="g3-more gp-how"><summary>Come si guadagnano gli XP</summary><div class="g3-more-body"><p>Ogni giornata con il diario completo vale 20 XP. Il bonus costanza li moltiplica: ×1,10 da 3 giorni di fila, ×1,20 da 7, ×1,25 da 14. Una giornata già contata non vale di nuovo se la registri un’altra volta.</p><p>XP e livello sono solo tuoi: non cambiano i punti delle sfide con gli amici.</p></div></details></section>';
  }
  function flame(n){return '<span class="gg-fire '+(n?'is-lit':'is-cold')+'" aria-hidden="true"><svg viewBox="0 0 48 60"><defs><linearGradient id="gg-fire-color" x2="0" y2="1"><stop stop-color="#FFCB7A"/><stop offset="1" stop-color="#FA365A"/></linearGradient></defs><path class="flame-outer" fill="url(#gg-fire-color)" d="M25 2c4 15 18 20 18 35a19 19 0 0 1-38 0c0-8 4-15 10-21-1 9 1 13 5 15C27 25 28 14 25 2Z"/><path class="flame-inner" fill="#FFE8B2" d="M25 30c1 7 10 11 9 18-1 5-5 8-10 8s-9-4-9-9c0-6 7-10 10-17Z"/></svg></span>';}
  function milestones(){var input=ctx.milestones?ctx.milestones():{days:Object.fromEntries(ctx.days()),workouts:[],targets:function(){return {};}};return root.GJMilestones.evaluate(input,today(),stats());}
  function milestoneCards(items){var B=root.GJBadge;return '<div class="gjb-grid">'+items.map(function(m){return '<button type="button" class="gjb-tile'+(m.done?' is-on':'')+'" data-game-action="milestone" data-key="'+m.id+'" style="--cat:'+B.color(m.category)+'">'+B.coin(m)+'<b>'+esc(m.name)+'</b><small class="gjb-cat">'+esc(m.category)+'</small><small class="gjb-st">'+(m.blocked?'Obiettivo da impostare':m.done?'✓ Raggiunto':m.current+' / '+m.goal)+'</small></button>';}).join('')+'</div>';}
  function missionSection(){var m=milestones(),MC=['#FF9F0A','#30D158','#64D2FF'],n=m.missions.filter(function(x){return x.done;}).length;return '<section class="gg-card gp-card gp-missions"><div class="gp-head"><div><span class="gp-k">Missioni della settimana</span><b>'+n+' di '+m.missions.length+' completate</b></div><small class="gp-period">'+day(m.weekFrom)+' – '+day(m.weekTo)+'</small></div><div class="gp-mlist">'+m.missions.map(function(x,i){var pct=Math.round(Math.min(1,x.current/x.goal)*100);return '<div class="gp-m'+(x.done?' is-done':'')+'" style="--mc:'+MC[i%3]+';--p:'+pct+'"><span class="gp-ring" aria-hidden="true"><b>'+(x.done?'✓':x.current+'/'+x.goal)+'</b></span><div><h4>'+esc(x.name)+'</h4><p>'+esc(x.desc)+'</p></div></div>';}).join('')+'</div><p class="gp-note">Nuove missioni ogni lunedì. Contano i tuoi dati reali e non cambiano i punti della gara.</p></section>';}
  function collectionHTML(filter){var B=root.GJBadge,m=milestones(),owned=S.profile&&S.profile.badges||[],cats=['Tutti','Raggiunti','Da scoprire','Costanza','Nutrizione','Movimento','Recupero','Diario','Ricette'],items=m.items.filter(function(x){return filter==='Raggiunti'?x.done:filter==='Da scoprire'?!x.done:!filter||filter==='Tutti'||x.category===filter;}),got=m.unlocked+owned.length,tot=m.items.length+C.REWARDS.length;
    return '<div class="gjb-head"><div class="gjb-count"><b>'+got+'</b><span>di '+tot+' traguardi raggiunti</span></div><div class="gjb-bar"><i style="width:'+(tot?Math.round(got/tot*100):0)+'%"></i></div><small>Si aggiornano da soli con i dati che registri.</small></div><div class="gjb-chips" aria-label="Categorie dei traguardi">'+cats.map(function(c){return '<button type="button" data-game-action="collection-filter" data-key="'+c+'" aria-pressed="'+(c===(filter||'Tutti'))+'"'+(B.CAT[c]?' style="--cat:'+B.CAT[c]+'"':'')+'>'+(B.CAT[c]?'<i aria-hidden="true"></i>':'')+c+'</button>';}).join('')+'</div>'+(items.length?milestoneCards(items):'<p class="gjb-empty">Nessun traguardo in questo gruppo.</p>')+(!filter||filter==='Tutti'?'<section class="gjb-prizes"><h3>I tuoi distintivi</h3><p>Il titolo da mostrare accanto al tuo nome nelle sfide. Alcuni aggiungono una cornice alla foto. Non cambiano il punteggio.</p>'+rewardCards(true)+'</section>':'');}
  function showMilestone(id){var B=root.GJBadge,m=milestones().items.find(function(x){return x.id===id;});if(!m)return;var pct=m.goal?Math.min(100,Math.round(m.current/m.goal*100)):0;dialog(m.name,'<div class="gjb-detail" style="--cat:'+B.color(m.category)+'">'+B.coin(m,{size:'lg'})+'<span class="gjb-tag">'+esc(m.category)+'</span><p class="gjb-desc">'+esc(m.description)+'</p><div class="gjb-prog"><div class="gjb-bar"><i style="width:'+(m.done?100:pct)+'%"></i></div><b>'+(m.blocked?'Imposta l’obiettivo nel piano':m.done?'✓ Raggiunto'+(m.total>m.goal?' · '+m.total+' in tutto':''):m.current+' / '+m.goal)+'</b></div><p class="gjb-note">'+(m.done?'Traguardo raggiunto con i dati registrati.':'Il progresso si aggiorna quando registri o correggi i tuoi dati.')+' Non cambia i punti della gara.</p></div>');}
  function rulesHTML(){return '<div class="gg-rules"><h3>Sette giorni. Un passo al giorno.</h3><p>Conferma le calorie del diario quando hai registrato tutto. La quantità mangiata non cambia i punti.</p><dl><div><dt>Ogni giornata completa</dt><dd>+10 punti</dd></div><div><dt>Arrivi a 5 giornate</dt><dd>+10 bonus</dd></div><div><dt>Le completi tutte e 7</dt><dd>+20 bonus</dd></div></dl><p>Massimo 100 punti a testa. Gli XP e i loro moltiplicatori fanno crescere il livello personale e non aumentano il punteggio della gara.</p><p>La sfida inizia alla mezzanotte successiva all’accettazione. Apri l’app online per sincronizzare il diario: dopo l’ultimo giorno hai ancora 48 ore. Le conferme arrivate dopo la scadenza non cambiano la gara.</p></div>';}
  function rewardCards(all){var B=root.GJBadge,owned=S.profile&&S.profile.badges||[],stats0=stats(),rewards=all?C.REWARDS:C.REWARDS.slice(0,3);return '<div class="gjb-grid">'+rewards.map(function(r){var yes=owned.includes(r.id),desc=r.at?r.at+(r.at===1?' giorno completo':' giorni di fila'):r.id==='team'?'Missione di squadra':'Ripartire dopo una pausa',x={id:r.id,reward:true,done:yes,category:'Distintivi',current:r.at?Math.min(stats0.record,r.at):0,goal:r.at||1};return '<button type="button" class="gjb-tile'+(yes?' is-on':'')+'" data-game-action="reward" data-key="'+r.id+'" style="--cat:'+B.color('Distintivi')+'">'+B.coin(x)+'<b>'+esc(r.name)+'</b><small class="gjb-cat">'+esc(desc)+'</small><small class="gjb-st">'+(yes?'✓ Sbloccato':r.at?x.current+' / '+r.at:'Da conquistare')+'</small></button>';}).join('')+'</div>';}
  function rewardsSection(){var B=root.GJBadge,m=milestones(),owned=S.profile&&S.profile.badges||[],got=m.unlocked+owned.length,tot=m.items.length+C.REWARDS.length,done=m.items.filter(function(x){return x.done;}).sort(function(a,b){return b.goal-a.goal;}),seen={},pick=[];done.forEach(function(x){if(pick.length<3&&!seen[x.category]){seen[x.category]=1;pick.push(x);}});done.forEach(function(x){if(pick.length<3&&pick.indexOf(x)<0)pick.push(x);});var next=m.items.filter(function(x){return !x.done&&!x.blocked;}).sort(function(a,b){return b.current/b.goal-a.current/a.goal;}).slice(0,4-pick.length);
    return '<section class="gg-card gp-card gp-trophies"><div class="gp-head"><div><span class="gp-k">Traguardi</span><b>'+got+' di '+tot+' raggiunti</b></div><button type="button" class="gp-link" data-game-action="rewards">Vedi tutti ›</button></div><div class="gp-shelf">'+pick.concat(next).map(function(x){return '<button type="button" class="gp-medal'+(x.done?' is-on':'')+'" data-game-action="milestone" data-key="'+x.id+'">'+B.coin(x)+'<b>'+esc(x.name)+'</b><small>'+(x.done?esc(x.category):x.current+' / '+x.goal)+'</small></button>';}).join('')+'</div></section>';}

  function stateLabel(x){return {complete:'Completo',open:'Oggi in corso',partial:'Da completare',unknown:'Dati non disponibili',future:'Deve ancora iniziare',pending:'In attesa di sincronizzazione'}[x.state]||'In attesa';}
  function displayRow(x,own,g){return own&&g&&g.status==='active'&&Date.now()<g.settleMs&&x.date<=C.dayAt(Date.now(),g.timezone)&&!x.complete&&C.eligible(ctx.days().get(x.date))?Object.assign({},x,{state:'pending'}):x;}
  function roundHTML(g){
    var e=env(),uid=S.uid,peer=g.participants.find(function(u){return u!==uid;}),name=g.names[peer]||'Amico';
    if(g.status==='pending')return '<section class="gg-card gg-duel"><span class="gg-kicker">UNA SFIDA DA CONDIVIDERE</span><h3>'+esc(g.to===uid?name+' ti ha invitato':'Invito inviato a '+name)+'</h3><p>Sette giorni di diario completo. Fino a 100 punti a testa e una missione di squadra.</p><p class="gg-note">Si parte alla mezzanotte successiva all’accettazione · fuso '+esc(g.timezone)+'. L’invito scade dopo 7 giorni.</p><div class="gg-actions">'+(g.to===uid?button('accept','Accetta la sfida',g.id,'primary')+button('decline','Rifiuta',g.id):button('decline','Annulla invito',g.id))+button('rules','Come si gioca')+'</div></section>';
    if(!['active','settled'].includes(g.status))return '<section class="gg-card"><span class="gg-kicker">SFIDA ARCHIVIATA</span><h3>'+({declined:'Invito rifiutato',cancelled:'Sfida annullata',expired:'Invito scaduto'}[g.status]||'Sfida conclusa')+'</h3><p>'+esc(g.reason||'Puoi ripartire con una nuova sfida.')+'</p>'+button('invite','Nuova sfida',peer,'primary')+'</section>';
    if(g.factsAvailable===false)return '<section class="gg-card"><span class="gg-kicker">AGGIORNAMENTO DELLA SFIDA</span><h3>Attendo i dati dei punteggi</h3><p>Riapri online per sincronizzare il confronto. I dati non disponibili non vengono mostrati come zero.</p>'+button('refresh','Riprova')+'</section>';
    var value=g.progress||C.round(g,Date.now()),mine=value.people[uid],theirs=value.people[peer],phase=g.status==='settled'?'finished':C.round(g,Date.now()).phase,waitingFinal=phase==='finished'&&g.status!=='settled';
    var result=phase==='finished'?(waitingFinal?'La sfida è terminata. Attendo la sincronizzazione finale.':value.winner==='tie'?'Stesso impegno, stesso traguardo.':value.winner===uid?'Hai vinto questa sfida.':value.winner?'La sfida va a '+name+'.':'Sfida conclusa senza un confronto completo.'):'';
    var dates=C.roundDates(g),currentDay=C.dayAt(Date.now(),g.timezone),ownName='Tu',short=name.length>12&&name.indexOf(' ')>0?name.split(' ')[0]:name;
    var meIni=String(ctx.name()||'Tu').trim().charAt(0).toUpperCase()||'T',peIni=String(name).trim().charAt(0).toUpperCase()||'?';
    var own=mine.rows.map(function(x){return displayRow(x,true,g);}),oth=theirs.rows;
    function streak(rows){var n=0;for(var i=rows.length-1;i>=0;i--){var x=rows[i];if(!x||x.date>currentDay)continue;if(x.complete)n++;else if(x.date===currentDay)continue;else break;}return n;}
    var todayRow=own.find(function(x){return x.date===currentDay;}),open=phase==='active'&&todayRow&&!todayRow.complete&&todayRow.state!=='pending',next=mine.days+1,gain=10+(next===5?10:0)+(next===7?20:0),idx=dates.indexOf(currentDay);
    var badge=phase==='scheduled'?'Si parte il '+day(g.startDate):phase==='active'?(currentDay===g.endDate?'Ultimo giorno':'Giorno '+(idx+1)+' di 7'):phase==='settling'?'Ultimi aggiornamenti':waitingFinal?'Conferma dei risultati':value.winner==='tie'?'Pari':value.winner===uid?'Hai vinto':value.winner?'Vince '+short:'Conclusa';
    var badgeCls=phase==='active'&&currentDay===g.endDate?' is-hot':phase==='finished'&&!waitingFinal&&value.winner===uid?' is-win':'';
    var diff=mine.points-theirs.points;
    var msg=phase==='scheduled'?'La sfida parte il <b>'+day(g.startDate)+'</b>. Intanto il diario di oggi costruisce la tua serie personale.':phase==='finished'?esc(result):(diff>0?'Sei avanti di <b>'+diff+' punti</b>.':diff<0?'<b>'+esc(short)+'</b> è avanti di <b>'+(-diff)+' punti</b>.':'Siete <b>pari</b>.')+(open?' Il diario di oggi vale <b>+'+gain+'</b>.':'');
    var gm=Math.max(mine.points,0),gp=Math.max(theirs.points,0),zero=!gm&&!gp;
    var tug='<div class="gz-tug'+(zero?' is-zero':'')+'" role="img" aria-label="'+esc('Tu '+mine.points+' punti, '+name+' '+theirs.points+' punti')+'"><i class="is-me" style="flex-grow:'+(zero?1:Math.max(gm,3))+'"></i><i class="is-pe" style="flex-grow:'+(zero?1:Math.max(gp,3))+'"></i></div>';
    var FIRE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z"/></svg>';
    function face(u,n,side){return '<button type="button" class="gz-face is-'+side+'" data-game-action="score" data-key="'+esc(u)+'" aria-label="'+esc('Giornate conteggiate di '+n)+'">'+avatar(n,u===uid?S.profile&&S.profile.equipped:S.member&&S.member.frame,u===uid,u)+'</button>';}
    var share='<button type="button" class="gg-share" data-share-duel data-own="'+mine.points+'" data-peer-pts="'+theirs.points+'" data-own-days="'+mine.days+'" data-peer-days="'+theirs.days+'" data-peer="'+esc(name)+'" data-period="'+esc(day(g.startDate)+' – '+day(g.endDate))+'" data-result="'+esc(result||'Il tuo passo. Il suo passo. Insieme.')+'" data-team="'+(value.teamTotal!=null?value.teamTotal:'')+'"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5"/></svg>Condividi</button>';
    var hero='<section class="gg-card gz-hero"><div class="gz-top"><span class="gz-k">Tu e '+esc(short)+' · '+day(g.startDate)+' – '+day(g.endDate)+'</span><span class="gz-badge'+badgeCls+'">'+esc(badge)+'</span></div>'
      +'<div class="gz-line">'+face(uid,ctx.name()||ownName,'me')+'<div class="gz-mid"><div class="gz-pts"><b class="is-me">'+mine.points+'</b><small>punti su 100</small><b class="is-pe">'+theirs.points+'</b></div>'+tug+'</div>'+face(peer,name,'pe')+'</div>'
      +'<div class="gz-streaks"><span class="is-me">'+FIRE+'<span><span><b>'+streak(own)+'</b> di fila</span><small>'+mine.days+'/7 giorni completi</small></span></span><span class="is-pe">'+FIRE+'<span><span><b>'+streak(oth)+'</b> di fila</span><small>'+theirs.days+'/7 giorni completi</small></span></span></div>'
      +'<p class="gz-msg">'+msg+'</p><div class="gz-tools">'+button('rules','Le regole')+share+'</div></section>';
    function coin(side,ini,x,t){var st=!x?'miss':x.complete?'done':x.state==='pending'?'wait':t?'open':'miss';return '<span class="gz-coin is-'+side+' is-'+st+'" aria-hidden="true">'+(st==='wait'?'…':esc(ini))+'</span>';}
    function dayRow(d){var i=dates.indexOf(d),a=own[i],b=oth[i],t=d===currentDay,ac=!!(a&&a.complete),bc=!!(b&&b.complete),wait=!!(a&&a.state==='pending'),lab,cls;
      if(ac&&bc){cls='both';lab='Entrambi';}
      else if(t){cls='open';lab=ac?'Tu fatto · '+esc(short)+' può ancora':wait?'Il tuo è in sincronizzazione':bc?esc(short)+' fatto · tocca a te, +'+gain:'Ancora aperto · vale +'+gain;}
      else if(wait){cls='me';lab='Il tuo è in sincronizzazione';}
      else if(ac){cls='me';lab='Solo tu';}else if(bc){cls='pe';lab='Solo '+esc(short);}else{cls='none';lab='Nessuno';}
      var wd=new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'short',timeZone:'UTC'});
      return '<button type="button" class="gz-day'+(t?' is-today':'')+'" data-game-action="day" data-key="'+d+'" aria-haspopup="dialog" aria-label="'+esc(day(d)+': tu '+stateLabel(a||{})+', '+name+' '+stateLabel(b||{}))+'"><span class="gz-date"><b>'+(t?'Oggi':wd.charAt(0).toUpperCase()+wd.slice(1,3))+'</b><small>'+(t?wd+' '+Number(d.slice(-2)):day(d))+'</small></span>'+coin('me',meIni,a,t)+coin('pe',peIni,b,t)+'<span class="gz-lab is-'+cls+'">'+lab+'</span><span class="gz-chev" aria-hidden="true">›</span></button>';}
    var past=dates.filter(function(d){return d<=currentDay;}).reverse();
    var list=past.length?'<section class="gg-card gz-days"><div class="gz-dh"><h3>Giorno per giorno</h3><small>un gettone per ogni diario completo</small></div>'+past.slice(0,4).map(dayRow).join('')+(past.length>4?'<details class="gz-more"><summary>Mostra '+(past.length===5?'l’altro giorno':'gli altri '+(past.length-4)+' giorni')+' ›</summary>'+past.slice(4).map(dayRow).join('')+'</details>':'')+'</section>':'';
    var cta=open?'<div class="gz-cta-wrap">'+button('open-day','Completa il diario di oggi · +'+gain,currentDay,'primary')+'</div>':phase==='active'?'<p class="gz-done">'+(todayRow&&todayRow.state==='pending'?'Diario di oggi completo: i punti arrivano appena si sincronizza.':'Oggi hai fatto il tuo passo: il diario completo è già conteggiato.')+'</p>':phase==='settling'?'<p class="gz-done">C’è ancora tempo per sincronizzare. Chiusura dei risultati: '+stamp(g.settleMs)+'.</p>':g.status==='settled'?'<div class="gz-cta-wrap">'+button('invite','La rivincita?',peer,'primary')+'</div>':phase==='finished'?'<div class="gz-cta-wrap">'+button('refresh','Aggiorna risultati',null,'primary')+'</div>':'';
    var tt=value.teamTotal||0,dm=Math.min(mine.days,10),dp=Math.min(theirs.days,10-dm),needT=Math.max(0,10-tt),needM=Math.max(0,4-mine.days),needP=Math.max(0,4-theirs.days),left=[];
    if(needT)left.push((needT===1?'manca 1 giornata':'mancano '+needT+' giornate')+' in totale');
    if(needP)left.push(esc(short)+' deve farne ancora '+needP);
    if(needM)left.push('tu ancora '+needM);
    var teamTxt=value.cooperative?'Obiettivo raggiunto insieme.':left.length?left.join(', ').replace(/^./,function(c){return c.toUpperCase();})+'.':'Ci siete: il premio arriva alla chiusura.';
    var team='<section class="gg-card gz-team'+(value.cooperative?' is-achieved':'')+'"><div class="gz-ring" role="img" aria-label="Missione di squadra: '+tt+' giornate su 10" style="--a:'+(dm*36)+'deg;--b:'+((dm+dp)*36)+'deg"><b>'+Math.min(tt,10)+'<small>/10</small></b></div><div><h3>Missione di squadra</h3><p>10 giornate in due, almeno 4 a testa. '+teamTxt+'</p><span class="gz-prize">'+(value.cooperative?'Alla chiusura: badge Squadra affiatata e +50 XP a testa':'Premio: badge e +50 XP a testa')+'</span></div></section>';
    var sync='<p class="gg-sync">'+(g.status==='settled'?'Risultato alla chiusura':'Punteggi provvisori')+' · aggiornato '+stamp(g.updatedMs)+(g.correctedAfterClose?' · diario corretto dopo la chiusura':'')+'</p>';
    return hero+list+cta+team+scoreLedger(g)+sync;
  }
  function renderSocial(){
    var e=env(),p=S.profile,friend=e.friends.find(function(x){return x.uid===e.selected;}),html=statusMessage();
    if(e.friends.length)html+='<div class="gg-friend-strip" aria-label="Scegli un amico">'+e.friends.map(function(x){return '<button type="button" data-friend-action="select" data-key="'+esc(x.uid)+'" class="gg-friend-chip'+(e.selected===x.uid?' is-selected':'')+'">'+avatar(x.name,null,false,x.uid)+'<span>'+esc(x.name)+'</span></button>';}).join('')+'</div>';
    var invitations=S.rounds.filter(function(g){return g.status==='pending'&&g.to===e.uid&&!g.participants.includes(e.selected);});
    invitations.forEach(function(g){html+='<div class="gg-invite-alert"><span>'+esc(g.names[g.from]||'Un amico')+' ti invita a una sfida.</span>'+button('show-invite','Apri invito',g.from)+'</div>';});
    if(!p||!p.enabled){html+='<section class="gg-card gg-welcome"><span class="gg-kicker">IL PERCORSO SI FA INSIEME</span><div class="gg-welcome-symbol" aria-hidden="true">✦</div><h2>Un piccolo passo.<br>Una bella sfida.</h2><p>Il tuo diario diventa una sfida di costanza con gli amici. Sette giorni, un obiettivo comune e nuovi traguardi da sbloccare.</p><div class="gg-welcome-facts"><span>7 giorni</span><span>100 punti</span><span>Una squadra</span></div><div class="gg-actions">'+button('settings','Attiva le sfide',null,'primary')+button('rules','Scopri come funziona')+'</div></section>';}
    else if(S.loading)html+='<div class="gg-card gg-loading" role="status">Aggiorno le tue sfide…</div>';
    else{var g=current();if(g)html+=roundHTML(g);else html+='<section class="gg-card gg-duel gg-new"><span class="gg-kicker">LA PROSSIMA SFIDA TI ASPETTA</span><h2>'+esc(friend?'Tu e '+friend.name:'Trova il tuo compagno di percorso')+'</h2><p>Sette giorni per fare spazio alla costanza. Ogni giornata completa del diario vale dieci punti.</p><div class="gg-actions">'+(friend?button('invite','Sfida '+esc(friend.name),friend.uid,'primary'):button('settings','Aggiungi un amico',null,'primary'))+button('rules','Le regole')+'</div>'+(friend&&S.member&&!S.member.enabled?'<p class="gg-note">'+esc(friend.name)+(S.member.unknown?' non ha ancora reso disponibile la partecipazione alle sfide.':' deve ancora attivare le sfide dalle sue impostazioni.')+'</p>':'')+'</section>';}
    
    return '<div class="gg-root">'+html+'</div>';
  }

  function scoreLedger(g){
    if(!g||!g.progress||!g.progress.people[S.uid])return '';
    var p=g.progress.people[S.uid],n=p.days;
    var entries=[{label:n+(n===1?' giornata completa × 10':' giornate complete × 10'),value:n*10,done:n>0,desc:'Punti confermati dal diario'},
      {label:'Bonus 5 giornate',value:n>=5?10:0,done:n>=5,desc:n>=5?'Bonus ottenuto':Math.max(0,5-n)+(5-n===1?' giornata':' giornate')+' al bonus di +10'},
      {label:'Bonus 7 giornate',value:n===7?20:0,done:n===7,desc:n===7?'Bonus ottenuto':Math.max(0,7-n)+(7-n===1?' giornata':' giornate')+' al bonus di +20'}];
    return '<details class="gg-card gg-ledger"><summary class="gg-ledger-sum"><span><span class="gg-kicker">IL TUO PUNTEGGIO</span><b>Da dove arrivano i tuoi '+p.points+' punti su 100</b></span></summary><div class="gg-ledger-rows">'+entries.map(function(x){return '<div class="'+(x.done?'is-earned':'is-waiting')+'"><span class="gg-state-symbol" aria-hidden="true">'+(x.done?'✓':'○')+'</span><div><b>'+x.label+'</b><small>'+x.desc+'</small></div><strong>+'+x.value+'</strong></div>';}).join('')+'</div><p class="gg-note">Questi sono i punti della sfida con il tuo amico. Quantità di calorie, peso e XP personali non aumentano questo punteggio.</p>'+button('score','Vedi le giornate conteggiate',S.uid)+'</details>';
  }
  function render(){
    var personal=S.view==='personal',m=milestones(),p=stats(),g=current();
    var nav='<div class="gg-hub-switch" role="group" aria-label="Scegli il percorso delle sfide">'+
      '<button type="button" data-game-action="view" data-key="friends" aria-pressed="'+!personal+'"><span aria-hidden="true">↔</span><span><b>Con gli amici</b><small>Punti e squadra</small></span></button>'+
      '<button type="button" data-game-action="view" data-key="personal" aria-pressed="'+personal+'"><span aria-hidden="true">✦</span><span><b>Il mio percorso</b><small>Serie, XP e traguardi</small></span></button></div>';
    var intro='<header class="gg-hub-intro"><span class="gg-kicker">'+(personal?'IL TUO PERCORSO PERSONALE':'COSTANZA DA CONDIVIDERE')+'</span><h2>'+(personal?'Ogni passo lascia il segno.':'Insieme, una giornata alla volta.')+'</h2><p>'+(personal?'Qui crescono la tua serie, il livello e la collezione. Sono separati dai punti delle sfide con gli amici.':'La gara assegna fino a 100 punti a testa. La missione di squadra si costruisce insieme.')+'</p></header>';
    var guide='<section class="gg-personal-guide"><div><span class="gg-reward-tag">XP · livello personale</span><b>'+p.xp+' XP nel tuo percorso</b><p>Ogni giornata completa parte da 20 XP. Il bonus costanza è ×1,10 da 3 giorni, ×1,20 da 7 e ×1,25 da 14. Gli XP già assegnati alla data non aumentano registrandola di nuovo.</p></div><div><span class="gg-reward-tag">Traguardi · collezione</span><b>'+m.unlocked+' obiettivi personali raggiunti</b><p>Missioni settimanali e traguardi raccontano i dati che registri: non assegnano punti gara o XP aggiuntivi. Apri una tessera per leggere il criterio.</p></div></section>';
    return '<div class="gg-hub gg-view-'+S.view+'">'+nav+intro+'<div class="gg-hub-pane"'+(personal?' hidden':'')+'>'+renderSocial()+'</div><div class="gg-hub-pane gg-personal-pane"'+(!personal?' hidden':'')+'>'+statusMessage()+statCards()+missionSection()+rewardsSection()+'</div></div>';
  }
  function settingsHTML(){var p=S.profile,enabled=p&&p.enabled;return '<section class="gg-card gg-settings"><span class="gg-kicker">FACOLTATIVO, COME PIACE A TE</span><h3>Le tue sfide</h3><p>Gli amici vedono se partecipi e i distintivi che mostri. Solo i due partecipanti vedono date complete e punteggi della sfida. Calorie e peso seguono le preferenze qui sotto.</p>'+statusMessage()+(enabled?'<div class="gg-setting-active"><span>Partecipazione attiva</span><b>'+esc(p.timezone)+'</b></div>'+button('refresh','Aggiorna punti')+button('disable','Disattiva sfide'):'<label class="gg-consent"><input type="checkbox" data-game-consent'+(S.consent?' checked':'')+'> <span>Attivo le sfide e condivido partecipazione e premi con gli amici; date complete e punti con il mio sfidante.</span></label>'+button('enable','Attiva la partecipazione',null,'primary'))+'<p class="gg-note">Le sfide sono facoltative. Apri l’app online per aggiornare il diario e i punti. Disattivare la partecipazione annulla le sfide ancora aperte.</p></section>';}
  function closeDialog(){var d=S.dialog,opener=S.opener;S.dialog=null;S.opener=null;document.documentElement.classList.remove('gj-game-modal-open');if(!d)return;if(d.open)d.close();d.remove();if(opener&&opener.isConnected)opener.focus({preventScroll:true});}
  function dialog(title,content){var opener=document.activeElement;closeDialog();S.opener=opener;var el=document.createElement('dialog');el.id='gj-game-dialog';el.className='gg-dialog';el.setAttribute('aria-labelledby','gj-game-dialog-title');el.innerHTML='<div class="gg-dialog-layout"><header><h2 id="gj-game-dialog-title" tabindex="-1">'+esc(title)+'</h2><button type="button" data-game-action="close" aria-label="Chiudi finestra">×</button></header><div class="gg-dialog-body">'+content+'</div></div>';tingi(el,opener);document.body.appendChild(el);S.dialog=el;el.addEventListener('cancel',function(e){e.preventDefault();closeDialog();});el.addEventListener('close',function(){if(S.dialog===el)closeDialog();});el.addEventListener('click',function(e){if(e.target===el){var r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});try{el.showModal();document.documentElement.classList.add('gj-game-modal-open');el.querySelector('header button').focus({preventScroll:true});}catch(e){closeDialog();throw e;}}

  function detailsDay(d){var g=current(),e=env();if(!g)return '<p>Questa sfida non è più disponibile.</p>';var dates=C.roundDates(g),i=dates.indexOf(d),own=g.progress&&g.progress.people[e.uid],peer=g.participants.find(function(u){return u!==e.uid;}),other=g.progress&&g.progress.people[peer],a=own&&own.rows.find(function(x){return x.date===d;}),b=other&&other.rows.find(function(x){return x.date===d;}),label=new Date(d+'T12:00:00Z').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});return '<div class="gg-day-detail"><nav class="gg-day-navigation" aria-label="Scorri i giorni della sfida">'+(i>0?button('day','‹ Giorno precedente',dates[i-1]):'<button class="gg-btn" disabled>‹ Giorno precedente</button>')+(i<6?button('day','Giorno successivo ›',dates[i+1]):'<button class="gg-btn" disabled>Giorno successivo ›</button>')+'</nav><h3 class="gg-day-heading">'+esc(label)+'</h3><dl><div><dt>Tu</dt><dd>'+esc(a?stateLabel(displayRow(a,true,g)):'Dati non disponibili')+'</dd></div><div><dt>'+esc(g.names[peer]||'Amico')+'</dt><dd>'+esc(b?stateLabel(b):'Dati non disponibili')+'</dd></div></dl>'+(a&&displayRow(a,true,g).state==='pending'?'<p>Il tuo diario è completo. Attendo la conferma del servizio per assegnare i punti.</p>':'')+button('open-day','Apri il tuo diario',d,'primary')+'</div>';}

  function showReward(id){var r=C.REWARDS.find(function(x){return x.id===id;});if(!r)return;var owned=S.profile&&S.profile.badges&&S.profile.badges.includes(id);dialog(r.name,'<div class="gg-prize"><span class="gg-prize-symbol">'+r.symbol+'</span><h3>'+esc(r.title)+'</h3><p class="gg-prize-purpose">Questo è il titolo che puoi mostrare accanto al tuo nome nelle sfide con gli amici.'+(r.frame?' Include una cornice per la foto.':'')+' Nessun vantaggio nei punti.</p><p>'+esc(r.at?'Si sblocca con '+r.at+(r.at===1?' giorno di diario completo.':' giorni consecutivi di diario completo.'):r.id==='team'?'Completa la missione di squadra alla chiusura della sfida.':'Riparti con tre giorni consecutivi dopo un’interruzione.')+'</p>'+(owned?(S.profile&&S.profile.title===r.title?'<p class="gg-current-prize">✓ Già sul tuo profilo nelle sfide</p>':button('equip','Mostra sul profilo nelle sfide',id,'primary')):'<p class="gg-note">Completa il criterio per sbloccare questo distintivo.</p>')+'</div>');}
  document.addEventListener('change',function(ev){if(ev.target.matches('#tab-amici [data-game-consent]'))S.consent=ev.target.checked;});
  document.addEventListener('click',function(ev){var b=ev.target.closest('#tab-amici [data-game-action], #gj-game-dialog [data-game-action]');if(!b)return;var a=b.dataset.gameAction,k=b.dataset.key;if(a==='view'){if(k!=='friends'&&k!=='personal')return;S.view=k;closeDialog();changed();return;}if(a==='close'){closeDialog();return;}if(a==='rules'){dialog('Come funziona la sfida',rulesHTML());return;}if(a==='settings'){ctx.settings();return;}if(a==='show-invite'){ctx.select(k);return;}if(a==='rewards'){dialog('La tua collezione',collectionHTML('Tutti'));return;}if(a==='collection-filter'){var body=S.dialog&&S.dialog.querySelector('.gg-dialog-body');if(body){body.innerHTML=collectionHTML(k);var f=Array.from(body.querySelectorAll('[data-game-action=collection-filter]')).find(function(x){return x.dataset.key===k;});if(f)f.focus({preventScroll:true});}return;}if(a==='milestone'){showMilestone(k);return;}if(a==='reward'){showReward(k);return;}if(a==='day'){dialog('Una giornata, due passi',detailsDay(k));return;}if(a==='open-day'){closeDialog();ctx.openDay(k);return;}
    if(a==='streak'){var keys=[],t=today();for(var i=13;i>=0;i--)keys.push(C.add(t,-i));var days=ctx.days();dialog('I giorni della tua serie','<p class="gg-note">Ultime due settimane. Oggi ancora aperto non interrompe la serie maturata fino a ieri.</p><div class="gg-streak-list">'+keys.map(function(d){var ok=C.eligible(days.get(d));return '<div><span>'+day(d)+'</span><b>'+ (ok?'Completo':d===t?'Oggi in corso':'Da completare')+'</b>'+button('open-day','Apri',d)+'</div>';}).join('')+'</div>');return;}
    if(a==='score'){var g=current();if(!g||!g.progress)return;var x=g.progress.people[k];dialog('Da dove arrivano i punti','<div class="gg-score-detail"><h3>'+esc(k===S.uid?'Tu':g.names[k])+'</h3><strong>'+x.points+' / 100</strong><dl><div><dt>'+x.days+' giornate complete × 10</dt><dd>'+x.days*10+'</dd></div><div><dt>Bonus cinque giornate</dt><dd>'+(x.days>=5?10:0)+'</dd></div><div><dt>Bonus tutte e sette</dt><dd>'+(x.days===7?20:0)+'</dd></div></dl>'+x.rows.map(function(d){return '<p><b>'+day(d.date)+'</b> · '+stateLabel(displayRow(d,k===S.uid,g))+'</p>';}).join('')+'</div>');return;}
    if(a==='enable'){var check=document.querySelector('#tab-amici [data-game-consent]');if(!check||!check.checked){S.error='Spunta la partecipazione per attivare le sfide.';changed();return;}run({action:'enable',consent:true,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Rome'});return;}
    if(a==='disable'){dialog('Disattivare le sfide?','<p>Gli inviti e le sfide aperte verranno annullati. Il diario e il confronto restano disponibili.</p><div class="gg-actions">'+button('disable-confirm','Disattiva partecipazione',null,'primary')+button('close','Resta nelle sfide')+'</div>');return;}
    if(a==='disable-confirm'){closeDialog();run({action:'disable'});return;}if(a==='invite'){run({action:'invite',peer:k});return;}if(a==='accept'||a==='decline'){run({action:'respond',gameId:k,accept:a==='accept'});return;}if(a==='equip'){closeDialog();run({action:'equip',reward:k});return;}if(a==='refresh'){run({action:'refresh'});return;}
  });
  return {stats:stats,milestones:milestones,owned:function(){return S.profile&&S.profile.badges||[];},collection:function(){dialog('La tua collezione',collectionHTML('Tutti'));},milestone:showMilestone,leave:closeDialog,render:render,settingsHTML:settingsHTML,connect:connect,disconnect:disconnect,select:select,localChanged:function(){Free.localChanged();},cancelPeer:function(p){return Free.cancelPeer(p);},pendingCount:pendingCount,refresh:function(){if(S.profile&&S.profile.enabled&&!S.busy&&env().opened&&Date.now()-S.lastRefresh>30000){S.lastRefresh=Date.now();try{callable()({action:'refresh'}).catch(function(){});}catch(e){S.error=failure(e);}}}};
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
  var Photos=window.GJFriendAvatars.create({esc:esc,own:function(){return state.avatarUid===F.uid?state.avatar:null;},ready:function(){return !!F.uid&&state.avatarUid===F.uid;},changed:function(){if(!F.opened)return;refreshGamePanel();refreshAvatars();var s=$('.friends-photo-setting');if(s){var h=Photos.settingsHTML();if(s.outerHTML!==h)s.outerHTML=h;}}});
  var Games=window.GJGameUI.create({esc:esc,env:function(){return {uid:F.uid,opened:F.opened,selected:F.selected,friends:friendList().map(function(x){return {uid:relationPeer(x),name:relationName(x)};})};},days:function(){return state.days;},avatar:function(uid){return Photos.image(uid);},milestones:function(){return {days:Object.fromEntries(Array.from(state.days.entries()).map(function(x){return [x[0],typeof recipeReconciledView==='function'?recipeReconciledView(x[1]).day:x[1]];})),workouts:Array.from((state.workouts||new Map()).values()),targets:function(d){return typeof dayTarget==='function'?dayTarget(d):{};}};},ready:function(){return !!loaded2.days&&!!window.GJ_user&&GJ_user.uid===F.uid&&!!window.GJ_sync&&GJ_sync.serverOk()&&!GJ_sync.status().pending;},name:function(){return F.profile&&F.profile.nickname||'Tu';},changed:function(){updateRequestBadge();if(F.opened){refreshGamePanel();}},settings:function(){setFriendsView('settings',true,true);},select:function(uid){subscribePeer(uid);render();setFriendsView('games',false,true);},openDay:function(date){if(window.openDayForm)window.openDayForm(date);}});
  try{window.GJGameAPI=Games;}catch(e){}
  var labels={calories:'Calorie e obiettivo',macros:'Proteine, carboidrati e grassi',steps:'Passi',workouts:'Allenamenti: nome delle sedute e riposo',weight:'Peso (facoltativo)',goals:'Obiettivo e data stimata di arrivo'};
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
  function actionButton(a,t,x){return '<button type="button" class="btn '+(a==='accept'?'':'ghost ')+'fit small" data-friend-action="'+a+'"'+(x?' data-key="'+esc(x)+'"':'')+(F.busy?' disabled':'')+'>'+t+'</button>';}
  function rootRef(){return fs.doc('friendShares/'+F.uid);}
  function profileRef(){return fs.doc('socialProfiles/'+F.uid);}
  function safeName(v){return String(v||'').trim().slice(0,40);}
  function liveProfile(){return F.profile&&F.config;}
  function panelsHTML(list,settings,games){
    var intro=$('#friends-intro-template');settings+=Photos.settingsHTML();
    return '<div id="friends-games-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-games"'+(F.view!=='games'?' hidden':'')+'>'+(games||list)+'</div><div id="friends-list-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-list"'+(F.view!=='list'?' hidden':'')+'>'+list+'</div><div id="friends-settings-panel" class="friends-pane" role="tabpanel" aria-labelledby="friends-tab-settings"'+(F.view!=='settings'?' hidden':'')+'>'+(intro?intro.innerHTML:'')+settings+'</div>';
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
    if(!F.profile){fillPanels('<div class="friends-list-heading"><h3>I tuoi amici <span>0</span></h3></div><div class="friends-empty"><b>Il primo confronto inizia con un amico</b><p>Apri le impostazioni per creare il tuo codice e aggiungere le persone che conosci.</p><button type="button" class="btn fit small" data-friends-view-go="settings">Aggiungi il tuo primo amico</button></div>','<div class="friends-onboarding"><div class="friends-symbol" aria-hidden="true">＋</div><h2>Crea il tuo codice amico</h2><p>Nessun dato del diario viene condiviso finché non lo scegli.</p><label class="f"><span>Nome visibile agli amici</span><input id="friend-nickname" maxlength="40" value="'+esc(safeName(S().name)||'Utente')+'" autocomplete="nickname"></label>'+actionButton('activate','Crea il mio codice amico')+'</div>');return;}
    var cfg=F.config||defaults(),friends=friendList(),incoming=incomingRequests(),outgoing=F.links.filter(function(x){return x.status==='pending'&&x.from===F.uid;});
    var h='<div class="friends-top-grid"><div class="friends-code-card"><small>Il tuo codice amico</small><b>'+fmtCode(F.profile.code)+'</b><span>Condividilo con chi vuoi aggiungere.</span>'+'<div class="friends-invite-row">'+inviteButton('Invita un amico')+actionButton('copy','Copia codice')+'</div></div><form id="friend-request-form" class="friends-add"><label class="f"><span>Aggiungi un amico</span><input name="code" placeholder="Codice amico" maxlength="20" autocomplete="off" spellcheck="false" required></label><button class="btn fit small"'+(F.busy?' disabled':'')+'>Invia richiesta</button></form></div>';
    h+='<details class="friends-settings"><summary>La tua condivisione <span class="friends-state">'+(cfg.enabled?'Attiva':'Disattivata')+'</span></summary><div class="friends-settings-body" data-ib-keep><form id="friend-sharing-form"><label class="f"><span>Nome visibile</span><input name="nickname" maxlength="40" value="'+esc(F.profile.nickname)+'" required></label><label class="friends-check friends-master"><input type="checkbox" name="enabled"'+(cfg.enabled?' checked':'')+'>Condividi i riepiloghi con gli amici accettati</label><div class="friends-pref-grid">'+FD.KEYS.filter(function(k){return k!=='goals';}).map(function(k){return '<label class="friends-check"><input type="checkbox" name="'+k+'"'+(cfg.prefs[k]?' checked':'')+'>'+labels[k]+'</label>';}).join('')+'<p class="friends-check friends-fixed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 0c5-4 9 4 14 0v9c-5 4-9-4-14 0"/></svg><span><b>'+labels.goals+'</b>: sempre visibili ai tuoi amici</span></p></div><p class="friends-help">Scegli quali riepiloghi degli ultimi 14 giorni condividere. Il tuo obiettivo e la data stimata di arrivo invece si vedono sempre, anche con i riepiloghi disattivati. Pasti, note, email e dettagli degli allenamenti restano privati. La condivisione si aggiorna quando apri l’app online e il diario è salvato.</p><button class="btn fit small"'+(F.busy?' disabled':'')+'>Salva condivisione</button></form></div></details>';
    var requests='';if(incoming.length||outgoing.length){requests+='<div class="friends-requests"><h3>Richieste</h3>';incoming.forEach(function(x){requests+='<div class="friends-person-row"><div class="friends-person"><span class="friends-avatar">'+esc(x.fromName.slice(0,1).toUpperCase())+'</span><div><b>'+esc(x.fromName)+'</b><small>Vuole aggiungerti agli amici</small></div></div><div class="friends-actions">'+actionButton('accept','Accetta',x.id)+actionButton('decline','Rifiuta',x.id)+'</div></div>';});outgoing.forEach(function(x){requests+='<div class="friends-person-row"><div><b>'+esc(x.toName)+'</b><small>Richiesta inviata · in attesa</small></div>'+actionButton('decline','Annulla',x.id)+'</div>';});requests+='</div>';}
    var list='<div class="friends-list-heading"><h3>I tuoi amici <span>'+friends.length+'</span></h3><div class="friends-invite-row">'+inviteButton('Invita')+actionButton('refresh','Aggiorna')+'</div></div>';
    if(!friends.length)list+='<div class="friends-empty"><b>Il primo confronto inizia con un amico</b><p>Mandagli un invito con il tuo codice: quando ti aggiunge, qui vedi il confronto. Anche senza uno storico puoi iniziare: i dati mancanti verranno indicati.</p><div class="friends-invite-row">'+inviteButton('Invita un amico')+'<button type="button" class="btn ghost fit small" data-friends-view-go="settings">Ho un codice</button></div></div>';
    else{list+=cheersHTML()+'<div class="friends-pills">'+friends.map(function(x){var uid=relationPeer(x);return '<button type="button" class="friends-pill" data-friend-action="select" data-key="'+esc(uid)+'" aria-pressed="'+(F.selected===uid)+'"><i aria-hidden="true">'+faAvatar(uid,relationName(x))+'</i>'+esc(relationName(x))+'</button>';}).join('')+'</div><div id="friend-comparison">'+comparisonHTML()+'</div>';}
    if(F.blocks.length)h+='<details class="friends-settings"><summary>Persone bloccate · '+F.blocks.length+'</summary><div class="friends-settings-body">'+F.blocks.map(function(uid){return '<div class="friends-person-row"><span>Utente bloccato · '+esc(uid.slice(0,6))+'…</span>'+actionButton('unblock','Sblocca',uid)+'</div>';}).join('')+'</div></details>';
    fillPanels(list+requests,Games.settingsHTML()+h,'<div id="friend-game-content">'+Games.render()+'</div>'+requests);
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
    var foot=pending?'<p class="fz-goal-status">'+esc(name)+' deve aprire o ricaricare l’app aggiornata per inviare la previsione. La funzione è già attiva.</p>':'';
    return '<section class="fz-card fz-goal-card" data-metric="goals" aria-label="Obiettivo" style="--mc:#FFB340"><header class="fz-h"><span class="fz-title"><span class="fz-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 21V4m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></svg></span><h4>Obiettivo</h4></span></header><div class="fz-wo">'+card('me','Tu',own,true)+card('pe',fzShort(name),peer,allowed)+'</div>'+foot+'</section>';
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
        var a=FD.aggregate(rows,key);if(a.value==null)return miss('Nessuna giornata completa',a.n+'/7 giornate complete');
        o={v:a.value,txt:fmt(a.value,0),sub:a.n+'/7 giornate complete',st:a.n+'/7 complete',done:true};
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
      if(!known.length)return miss('Non registrato',week?'nessun giorno confermato':'allenamento o riposo non confermato');
      var total=known.reduce(function(t,x){return t+x.workouts;},0);
      var items=known.filter(function(x){return x.workouts>0;}).map(function(x){var names=Array.isArray(x.workoutNames)?x.workoutNames:[],t=names.length?names.join(' · '):'Allenamento';if(x.workouts>names.length&&names.length)t+=' · altri '+(x.workouts-names.length);return {date:x.date,text:t,noName:!names.length};});
      var sed=function(n){return n===1?'1 seduta':fmt(n,0)+' sedute';};
      if(week)return {v:total,txt:sed(total),sub:'in '+known.length+'/7 giorni noti',items:items,text:true};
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
    if(!today)return {miss:last===todayStr()?'non ancora pesato oggi':'nessuna pesata il '+fmtShort(last)};
    var prev=pts.length>1?pts[pts.length-2]:null;
    return {v:today.v,d:today.d,prev:prev};
  }
  function fzPerson(side,uid,name,label,w){
    var sub=w.miss?esc(w.miss):w.week?(w.n===1?'1 pesata nei 7 giorni':'media di '+w.n+' pesate'):w.prev?(Math.abs(w.v-w.prev.v)<0.05?'uguale':(w.v>w.prev.v?'+':'−')+fmt(Math.abs(w.v-w.prev.v),1)+' kg')+' dal '+esc(fmtShort(w.prev.d)):'pesata del giorno';
    var wt=w.miss?'<span class="fz-w is-miss">—</span>':'<span class="fz-w">'+fmt(w.v,1)+'<small> kg</small></span>';
    return '<div class="fz-p is-'+side+'"><span class="fz-av" aria-hidden="true"><i>'+faAvatar(uid,name)+'</i></span><b class="fz-n">'+esc(label)+'</b>'+wt+'<span class="fz-wd">'+sub+'</span></div>';
  }
  function fzGoal(rows,week){
    var ts=(rows||[]).map(function(x){return x&&x.calories&&x.calories.target>0?x.calories.target:null;});
    if(week){var v=ts.filter(function(t){return t!=null;});if(!v.length)return null;var mn=Math.min.apply(null,v),mx=Math.max.apply(null,v);return {v:v.reduce(function(t,x){return t+x;},0)/v.length,avg:mx-mn>=1};}
    var last=ts[ts.length-1];if(last!=null)return {v:last};
    for(var i=ts.length-2;i>=0;i--)if(ts[i]!=null)return {v:ts[i],old:true};
    return null;
  }
  function fzBadge(side,txt){return '<span class="fz-badge is-'+side+'">'+txt+'</span>';}
  function fzHead(k,t,badge){return '<header class="fz-h"><span class="fz-title"><span class="fz-ic" aria-hidden="true">'+FA_IC[k]+'</span><h4>'+t+'</h4></span>'+(badge||'')+'</header>';}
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
      body='<div class="fz-goals">'+gl('me',goals&&goals.me,true)+gl('pe',goals&&goals.pe,goals&&goals.peOk)+'</div><div class="fz-nums">'+cv('me',a)+cv('pe',b)+'</div>'+fzMirror(a.miss?null:a.pct,b.miss?null:b.pct,125,80)+'<p class="fz-foot">percentuale del proprio obiettivo · la tacca bianca è il 100%</p>';
    }else if(k==='macros'){
      var miss=[a.miss?'Tu: '+a.miss.toLowerCase():'',b.miss?who+': '+b.miss.toLowerCase():''].filter(Boolean),C=['#B8FF3A','#FFB340','#D08BF5'];
      body='<div class="fz-mac">'+['protein','carbs','fat'].map(function(m,i){var x=a.m?a.m[m]:null,y=b.m?b.m[m]:null,mx=Math.max(x||0,y||0),w=function(v){return v!=null&&mx>0?'<i style="width:'+(v/mx*100).toFixed(1)+'%"></i>':'';};
        return '<b class="is-me"><span class="fa-sr">Tu: </span>'+(x==null?'—':fmt(x,0)+' g')+'</b><span class="bar is-me" aria-hidden="true">'+w(x)+'</span><span class="lab" style="color:'+C[i]+'">'+['Proteine','Carbo','Grassi'][i]+'</span><span class="bar is-pe" aria-hidden="true">'+w(y)+'</span><b class="is-pe"><span class="fa-sr">'+who+': </span>'+(y==null?'—':fmt(y,0)+' g')+'</b>';}).join('')+'</div>'+(week?'<p class="fz-foot">medie delle giornate complete</p>':'')+(miss.length?'<p class="fz-foot">'+miss.join(' · ')+'</p>':'');
    }else if(k==='steps'){
      if(!a.miss&&!b.miss&&a.v!=null&&b.v!=null){cmp=true;var d=Math.abs(a.v-b.v);if(Math.round(d)===0)badge=fzBadge('tie','Pari');else{lead=a.v>b.v?'me':'pe';badge=fzBadge(lead,tag(lead)+' +'+fmt(d,0)+(week?' al giorno':''));}}
      body='<div class="fz-nums">'+fzVal('me',a,a.txt,esc(a.sub||''))+fzVal('pe',b,b.txt,esc(b.sub||''))+'</div>'+fzMirror(a.miss?null:a.v,b.miss?null:b.v,Math.max(a.v||0,b.v||0),0);
    }else if(k==='workouts'){
      if(!a.miss&&!b.miss&&a.v!=null&&b.v!=null){cmp=true;if(week){if(a.v!==b.v){lead=a.v>b.v?'me':'pe';var dd=Math.abs(a.v-b.v);badge=fzBadge(lead,tag(lead)+' +'+(dd===1?'1 seduta':dd+' sedute'));}else badge=fzBadge('tie','Pari');}else if((a.v>0)!==(b.v>0)){lead=a.v>0?'me':'pe';badge=fzBadge(lead,tag(lead)+' si è allenato');}}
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
    var manage='<details class="fz-manage"><summary>Gestisci l’amicizia con '+esc(short)+'</summary><div class="friends-actions">'+actionButton('remove','Rimuovi amico',F.selected)+actionButton('block','Blocca',F.selected)+'</div></details>';
    ctrl+=cheerSendHTML(short);
    var myName=(F.profile&&F.profile.nickname)||S().name||'Tu',wMe=fzWeight(own7,dates,true,week);
    function hero(wPe,chips){return '<section class="fz-hero" aria-label="Tu e '+esc(name)+': peso">'+fzPerson('me',F.uid,myName,'Tu',wMe)+'<span class="fz-vs" aria-hidden="true">VS</span>'+fzPerson('pe',F.selected,name,short,wPe)+(chips||'')+'</section>';}
    var hist=comparisonDate()<FD.add(todayStr(),-13)?'<p class="friends-history-note">Il riepilogo condiviso dall’amico copre gli ultimi 14 giorni. Per le date precedenti i suoi dati possono non essere disponibili.</p>':'';
    if(!r)return ctrl+'<div class="fz-board">'+hero({miss:'caricamento…'})+'<div class="friends-empty">Caricamento dei riepiloghi condivisi…</div></div>'+manage;
    if(r.error||!r.config)return ctrl+'<div class="fz-board">'+hero({miss:'non disponibile'})+'<div class="friends-empty">'+esc(r.error||name+' non sta condividendo dati al momento.')+'</div></div>'+manage;
    /* riepiloghi spenti dall'amico: l'obiettivo però è sempre condiviso, quindi i due obiettivi restano a confronto */
    if(!r.config.enabled){var pd=(r.days||[])[(r.days||[]).length-1],ghtml=week?'':goalRow(goalAt(comparisonDate(),engineD(),state.E),pd&&pd.goal||null,true,name);return ctrl+hist+'<div class="fz-board">'+hero({miss:'non condiviso'})+ghtml+'<div class="friends-empty">'+esc(name)+' ha spento i riepiloghi: vedi solo il suo obiettivo'+(week?', nella vista Giorno.':'.')+'</div></div>'+manage;}
    var peer7=r.days||[],cut=function(x){return week?x:x.slice(-1);},own=cut(own7),peer=cut(peer7);
    var goals={me:fzGoal(own7.slice(),week),pe:r.config.prefs.calories?fzGoal(peer7.slice(),week):null,peOk:!!r.config.prefs.calories};
    var rows=keys.map(function(k){return fzRow(k,sideStat(own,k,true,true),sideStat(peer,k,r.config.prefs[k],false),name,week,goals);});
    if(!week){var ownGoal=goalAt(comparisonDate(),engineD(),state.E),peerGoal=peer.length&&peer[peer.length-1]?peer[peer.length-1].goal:null;var goalHtml=goalRow(ownGoal,peerGoal,true,name),wi=keys.indexOf('workouts');rows.splice(wi>=0?wi+1:rows.length,0,{html:goalHtml,lead:null,cmp:false});}
    var me=rows.filter(function(x){return x.lead==='me';}).length,pe=rows.filter(function(x){return x.lead==='pe';}).length,cmp=rows.filter(function(x){return x.cmp;}).length;
    var chips=cmp?'<div class="fz-score">'+(me||pe?'<span class="is-me">Tu avanti in '+me+'</span><span class="is-pe">'+esc(short)+' in '+pe+'</span>':'<span class="is-tie">Per ora siete pari</span>')+'</div>':'';
    return ctrl+hist+'<div class="fz-board">'+hero(fzWeight(peer7,dates,r.config.prefs.weight,week),chips)+(rows.length?rows.map(function(x){return x.html;}).join(''):'<div class="friends-empty">Nessun altro dato selezionato per il confronto.</div>')+'<p class="fz-help">Ognuno ha il proprio obiettivo: le calorie si leggono in percentuale del proprio target. Le medie usano solo giornate complete. I dati di '+esc(short)+' si aggiornano quando apre l’app online.</p></div>'+manage;
  }
  function refreshAvatars(){document.querySelectorAll('#tab-amici .friends-pill[data-key]').forEach(function(b){var i=b.querySelector('i'),h=faAvatar(b.dataset.key,b.textContent);if(i&&i.innerHTML!==h)i.innerHTML=h;});var d=$('#friend-comparison .fz-hero');if(d){var link=friendList().find(function(x){return relationPeer(x)===F.selected;}),me=d.querySelector('.fz-p.is-me .fz-av>i'),pe=d.querySelector('.fz-p.is-pe .fz-av>i'),hm=faAvatar(F.uid,(F.profile&&F.profile.nickname)||S().name),hp=link?faAvatar(F.selected,relationName(link)):'';if(me&&me.innerHTML!==hm)me.innerHTML=hm;if(pe&&link&&pe.innerHTML!==hp)pe.innerHTML=hp;}}
  function refreshComparison(){var x=$('#friend-comparison');if(x)x.innerHTML=comparisonHTML();}
  function stopPeer(){Photos.select(null);F.epoch++;if(F.peerUnsub)F.peerUnsub();F.peerUnsub=null;F.remote=null;}
  function subscribePeer(uid){stopPeer();F.selected=uid;Games.select(uid);Photos.select(uid);if(!uid){render();return;}var epoch=F.epoch,readVersion=0;
    F.peerUnsub=fs.doc('friendShares/'+uid).onSnapshot({includeMetadataChanges:true},function(s){
      if(epoch!==F.epoch)return;var read=++readVersion;F.remote=null;refreshComparison();if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;
      var cfg=s.exists?s.data():null;if(!cfg){F.remote={config:cfg,days:[]};refreshComparison();return;}
      var dates=[];for(var i=6;i>=0;i--)dates.push(FD.add(comparisonDate(),-i));
      Promise.all(dates.map(function(d){return fs.doc('friendShares/'+uid+'/days/'+d).get({source:'server'}).then(function(x){return x.exists&&x.data().revision===cfg.revision?x.data():null;});})).then(function(days){if(epoch!==F.epoch||read!==readVersion)return;F.remote={config:cfg,days:days};refreshComparison();}).catch(function(){if(epoch!==F.epoch||read!==readVersion)return;F.remote=cfg.enabled?{error:'Dati non disponibili online o condivisione revocata.'}:{config:cfg,days:[]};refreshComparison();});
    },function(){readVersion++;if(epoch!==F.epoch)return;F.peerUnsub=null;F.remote={error:'Condivisione non disponibile o amicizia rimossa.'};refreshComparison();});
  }
  function applyLinks(a,b){F.links=a.concat(b).filter(function(x,i,arr){return arr.findIndex(function(y){return y.id===x.id;})===i;});var list=friendList();if(F.selected&&!list.some(function(x){return relationPeer(x)===F.selected;})){stopPeer();F.selected=null;}if(!F.selected&&list.length)F.selected=relationPeer(list[0]);render();if(F.opened&&F.selected&&!F.peerUnsub)subscribePeer(F.selected);}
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
      if(made!==null){await load(F.uid);F.message='Codice creato. La condivisione è ancora disattivata.';return;}
    }problem('Non è stato possibile creare il codice. Riprova.');
  }
  async function request(code){code=String(code||'').toUpperCase().replace(/[^A-Z2-7]/g,'');if(!/^[A-Z2-7]{12}$/.test(code))problem('Inserisci un codice amico valido di 12 caratteri.');
    var found=await fs.doc('friendCodes/'+code).get({source:'server'});if(!found.exists)problem('Codice non trovato. Controllalo con il tuo amico.');var peer=found.data();if(peer.uid===F.uid)problem('Questo è il tuo codice. Inserisci quello del tuo amico.');
    var a=fs.doc('friendships/'+F.uid+'~'+peer.uid),b=fs.doc('friendships/'+peer.uid+'~'+F.uid);
    await fs.runTransaction(async function(tx){var ss=await Promise.all([tx.get(a),tx.get(b)]);if(ss.some(function(s){return s.exists;}))problem('Esiste già un’amicizia o una richiesta fra voi. Controlla le richieste ricevute.');
      tx.set(a,{from:F.uid,to:peer.uid,fromName:F.profile.nickname,toName:peer.nickname,toCode:code,status:'pending',createdAt:stamp()});});F.message='Richiesta inviata a '+peer.nickname+'.';
  }
  async function saveSharing(form){var n=safeName(form.nickname.value);if(!n)problem('Inserisci il nome visibile.');var prefs=emptyPrefs();FD.KEYS.forEach(function(k){prefs[k]=k==='goals'?true:!!(form.elements[k]&&form.elements[k].checked);});var enabled=form.enabled.checked;if(enabled&&!FD.KEYS.some(function(k){return k!=='goals'&&prefs[k];}))problem('Scegli almeno un riepilogo da condividere, oppure disattiva i riepiloghi: l’obiettivo resta comunque visibile agli amici.');
    var cfg={enabled:enabled,prefs:prefs,revision:randomCode(),nickname:n,updatedAt:stamp()},batch=fs.batch();batch.set(rootRef(),cfg);batch.set(profileRef(),{code:F.profile.code,nickname:n,updatedAt:stamp()});batch.update(fs.doc('friendCodes/'+F.profile.code),{nickname:n,updatedAt:stamp()});await batch.commit();F.profile.nickname=n;F.config=Object.assign({},cfg);F.publishHash='';F.message=enabled?'Condivisione attiva per i soli dati selezionati, più l’obiettivo.':'Riepiloghi disattivati: gli amici vedono solo il tuo obiettivo.';queuePublish();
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
  document.addEventListener('submit',function(e){if(e.target.id==='friend-request-form'){e.preventDefault();var code=e.target.elements.code.value;perform(function(){return request(code);});}if(e.target.id==='friend-sharing-form'){e.preventDefault();var form=e.target;perform(function(){return saveSharing(form);});}});
  document.addEventListener('click',function(e){var viewButton=e.target.closest('#tab-amici [data-friends-view],#tab-amici [data-friends-view-go]');if(viewButton){setFriendsView(viewButton.dataset.friendsView||viewButton.dataset.friendsViewGo,false,true);return;}var b=e.target.closest('[data-friend-action]');if(!b)return;var a=b.dataset.friendAction,k=b.dataset.key;
    if(a==='date-prev'||a==='date-next'||a==='date-today'){setComparisonDate(a==='date-today'?todayStr():FD.add(comparisonDate(),a==='date-prev'?-1:1));return;}if(a==='select'){subscribePeer(k);render();return;}if(a==='invite'){invite();return;}if(a==='period'){F.period=k==='week'?'week':'today';if(F.selected)subscribePeer(F.selected);render();return;}
    if(a==='refresh'){queuePublish();Games.refresh();if(!F.ready||!F.profile){if(F.uid)load(F.uid);}else if(F.selected)subscribePeer(F.selected);return;}
    perform(async function(){if(a==='activate')return activate();if(a==='copy'){if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(F.profile.code);F.message='Codice copiato.';}else{F.message='Il tuo codice: '+F.profile.code;}return;}
      if(a==='accept'){await fs.doc('friendships/'+k).update({status:'accepted',acceptedAt:stamp()});F.message='Amicizia accettata. Scegli cosa condividere nelle impostazioni.';}
      if(a==='decline')await fs.doc('friendships/'+k).delete();
      if(a==='cheer')return cheer(k);
      if(a==='cheer-ok'){await fs.doc('friendCheers/'+F.uid+'/from/'+k).delete();F.cheers=F.cheers.filter(function(c){return c.uid!==k;});}
      if(a==='remove'||a==='block')return disconnect(k,a==='block');
      if(a==='unblock'){await profileRef().collection('blocks').doc(k).delete();F.message='Utente sbloccato. Per tornare amici serve una nuova richiesta.';}
    });
  });
  document.addEventListener('change',function(e){if(e.target.matches('#tab-amici [data-friend-date]'))setComparisonDate(e.target.value);});
  document.addEventListener('keydown',function(e){var b=e.target.closest('#tab-amici [data-friends-view]');if(!b||['ArrowLeft','ArrowRight','Home','End'].indexOf(e.key)<0)return;e.preventDefault();var views=['list','games','settings'],i=views.indexOf(F.view),v=e.key==='Home'?views[0]:e.key==='End'?views[2]:views[(i+(e.key==='ArrowLeft'?2:1))%3];setFriendsView(v,true,true);});
  var originalShow=show;show=function(tab){var wasOpen=F.opened;originalShow(tab);F.opened=tab==='amici';if(F.opened){if(!wasOpen)F.view='list';Games.refresh();render();if(F.uid&&F.error)load(F.uid);else if(F.selected&&!F.peerUnsub)subscribePeer(F.selected);}else{Games.leave();stopPeer();}};
  var originalRender=renderAll;renderAll=function(){originalRender();Photos.refresh();queuePublish();};
  var originalSync=window.GJ_onSync;window.GJ_onSync=function(st){if(originalSync)originalSync(st);queuePublish();};
  window.GJFriends={chiudi:function(){return load(null);},open:function(){show('amici');},localChanged:queuePublish};
  if(window.firebase&&firebase.apps&&firebase.apps.length){fs=firebase.firestore();auth=firebase.auth();auth.onAuthStateChanged(function(u){load(u?u.uid:null);});}else render();
  if((location.hash||'')==='#amici')show('amici');
}


/* Profile presentation: existing field names, plan rules and save handlers are retained. */
function pfSection(title,copy,body){return '<fieldset class="pf-fieldset"><legend>'+title+'</legend>'+(copy?'<p class="pf-section-copy">'+copy+'</p>':'')+body+'</fieldset>';}
function pfField(title,control,hint){return '<label class="f"><span>'+title+'</span>'+control+(hint?'<small class="muted">'+hint+'</small>':'')+'</label>';}
function pfMore(title,body,open){return '<details class="more pf-more" data-ib-keep'+(open?' open':'')+'><summary>'+title+'</summary><div class="in">'+body+'</div></details>';}
function pfMini(title,value,copy){return '<div class="pf-mini"><span>'+title+'</span><b>'+value+'</b>'+(copy?'<small>'+copy+'</small>':'')+'</div>';}
function profilePhase(k){return {cut:'Dimagrimento',surplus:'Aumento di peso',mantenimento:'Mantenimento'}[k]||lb('fase',k);}
function profileJourneyHTML(start,goal,lw,phase,from){
  if(phase==='mantenimento')return '<div class="pf-journey-note">Mantenimento del peso: il riferimento è la stabilità nel tempo.</div>';
  if(!(start>0&&goal>0)||start===goal)return '';
  if(!lw||from&&lw.d<from)return '<div class="pf-journey-note">La barra del percorso comparirà con la prima pesata di questa fase.</div>';
  var raw=(lw.w-start)/(goal-start),fraction=Math.max(0,Math.min(1,raw)),pct=raw>=1?100:Math.min(99,Math.round(fraction*100));
  var status=raw>=1?(lw.trend?'Peso obiettivo raggiunto secondo la tendenza.':'Peso obiettivo raggiunto nell’ultima pesata.'):'Distanza dall’obiettivo: '+fmt(Math.abs(lw.w-goal),1)+' kg';
  var desc='Partenza '+fmt(start,1)+' kg; '+(lw.trend?'tendenza del peso ':'ultima pesata ')+fmt(lw.w,1)+' kg del '+fmtDay(lw.d)+'; obiettivo '+fmt(goal,1)+' kg.';
  return '<div class="pf-journey"><div class="pf-journey-heading"><span>Il tuo percorso in peso</span><b>'+pct+'%</b></div><div class="pf-journey-track" role="progressbar" aria-label="Percorso verso il peso obiettivo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+(Math.round(fraction*1000)/10)+'" aria-valuetext="'+esc(desc)+'" style="--journey-progress:'+(Math.round(fraction*10000)/100)+'%"><span class="pf-journey-fill"></span><span class="pf-journey-marker" aria-hidden="true"></span></div><div class="pf-journey-meta"><span>'+status+'</span><small>'+(lw.trend?'Senza contare gli sbalzi della bilancia':'In base all’ultima pesata')+'</small></div></div>';
}

PATHS.piano_mio.t='Ho già calorie e macro';PATHS.piano_mio.s='Inserisci i tuoi valori e mantienili sotto il tuo controllo.';
PATHS.so_calorie.t='Conosco le calorie';PATHS.so_calorie.s='Scegli le calorie; l’app ti aiuta a ripartire i macro.';
PATHS.so_mantenimento.t='Conosco il mantenimento';PATHS.so_mantenimento.s='Parti da un consumo che conosci e scegli il tuo obiettivo.';
PATHS.aiutami.t='Voglio una guida';PATHS.aiutami.s='Parti dai tuoi dati per costruire calorie e macro.';

function profileGameData(){
  var A=window.GJGameAPI,C=window.GJGame,t=todayStr(),p=null,m=null;
  try{p=A&&A.stats?A.stats():null;}catch(e){}
  if(!p&&C&&C.personal){var rows={};state.days.forEach(function(v,k){rows[k]=v;});try{p=C.personal(C.reconcile({},rows,t,true),t);}catch(e){}}
  try{m=A&&A.milestones?A.milestones():null;}catch(e){}
  if(!m&&window.GJMilestones&&p){try{m=GJMilestones.evaluate({days:Object.fromEntries(Array.from(state.days.entries()).map(function(x){return [x[0],typeof recipeReconciledView==='function'?recipeReconciledView(x[1]).day:x[1]];})),workouts:Array.from((state.workouts||new Map()).values()),targets:function(d){return typeof dayTarget==='function'?dayTarget(d):{};}},t,p);}catch(e){}}
  var owned=[];try{owned=A&&A.owned?A.owned():[];}catch(e){}
  return {p:p,m:m,owned:owned||[]};
}
function profileLevelHTML(p){
  var C=window.GJGame;if(!p||!C||!C.levelBounds)return '';
  var xp=Math.max(0,Math.round(p.xp||0)),b=C.levelBounds(xp),pct=Math.max(0,Math.min(100,(xp-b.from)/(b.to-b.from)*100)),title='';
  (C.REWARDS||[]).forEach(function(r){if(r.at&&(p.record||0)>=r.at)title=r.title;});
  return '<div class="pe-level"><span class="pe-lv" aria-hidden="true">'+b.level+'</span><div class="pe-lv-main"><b>Livello '+b.level+(title?' · '+esc(title):'')+'</b><div class="pe-lv-bar" role="progressbar" aria-label="Avanzamento verso il livello '+(b.level+1)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct)+'"><i style="width:'+pct.toFixed(1)+'%"></i></div><small>'+xp.toLocaleString('it-IT')+' / '+b.to.toLocaleString('it-IT')+' XP al livello '+(b.level+1)+'</small></div></div>';
}
function profileShelfHTML(m,owned){
  if(!m||!m.items)return '';
  var C=window.GJGame,total=m.items.length+((C&&C.REWARDS)||[]).length,got=m.unlocked+owned.length;
  var done=m.items.filter(function(x){return x.done;}),seen={},pick=[];
  done.slice().sort(function(a,b){return b.goal-a.goal;}).forEach(function(x){if(pick.length<3&&!seen[x.category]){seen[x.category]=1;pick.push(x);}});
  done.slice().sort(function(a,b){return b.goal-a.goal;}).forEach(function(x){if(pick.length<3&&pick.indexOf(x)<0)pick.push(x);});
  var next=m.items.filter(function(x){return !x.done&&!x.blocked;}).sort(function(a,b){return b.current/b.goal-a.current/a.goal;})[0];
  var ICO={streak:'🔥',diary:'📒',workouts:'🏋️',recipes:'🍳',macro:'🥗',balanced:'🥗',protein:'🍗',carbs:'🍝',fat:'🥑',fiber:'🥦',sleep:'🌙',rest:'🛋️',steps:'👟',weight:'⚖️',note:'✍️',weekend:'📅'},ico=function(x){return ICO[String(x.id).split('-')[0]]||esc(x.symbol||'✦');},medal=function(x,on){return '<button type="button" class="pe-medal'+(on?' is-on':' is-next')+'" data-pe-milestone="'+esc(x.id)+'" aria-label="'+esc(x.name+(on?', '+x.category+': raggiunto':', '+x.current+' / '+x.goal+': prossimo traguardo'))+'">'+(window.GJBadge?GJBadge.coin(x):'<span class="pe-coin"><em>'+ico(x)+'</em></span>')+' <b>'+esc(x.name)+'</b> <small>'+(on?esc(x.category):x.current+' / '+x.goal)+'</small></button>';};
  var h=pick.map(function(x){return medal(x,true);}).join('')+(next?medal(next,false):'');
  if(!h)h='<p class="pe-empty">Il primo traguardo arriva con la prima giornata completa del diario.</p>';
  return '<div class="pe-shelf-head"><h3>Traguardi</h3><button type="button" class="pe-count" data-pe-collection>'+got+' / '+total+' <span aria-hidden="true">›</span></button></div><div class="pe-shelf">'+h+'</div>';
}
function renderProfileIdentity(){
  var card=$('#pf-card');if(!card)return;
  var p=profileDoc(),s=S(),v=activeVersion(),g=v&&v.goal||{},lw=null,name=(p.name||s.name||'Il tuo profilo').trim(),t=todayStr();
  state.days.forEach(function(day,date){if(date<=t&&day&&day.weight>0&&(!lw||date>lw.d))lw={d:date,w:day.weight};});
  var start=g.startWeight>0?g.startWeight:p.weight>0?p.weight:null,goal=g.goalWeight>0?g.goalWeight:null;
  var phase=v?profilePhase(g.phase||'mantenimento'):'Piano da completare',from=g.startDate||v&&v.from;
  var G=profileGameData(),ses=0,seen={};(state.workouts||new Map()).forEach(function(w){if(w&&w.date&&w.date<=t){var k=w.id||w.date+'|'+w.title+'|'+(w.start||'');if(!seen[k]){seen[k]=1;ses++;}}});
  var now=null;try{now=weightNow();}catch(e){}var dlt=now&&now.w!=null&&start?now.w-start:null;
  var tile=function(v2,l){return '<div class="pe-num"><b>'+v2+'</b><small>'+l+'</small></div>';};
  var h='<div class="pe-top"><button type="button" class="pe-av" data-photo aria-label="Cambia la foto del profilo">'+avatarHTML(name)+'</button><b class="pe-name">'+esc(name)+'</b><span class="pe-phase">'+esc(phase)+(from?' · '+alD('dal',from):'')+'</span>';
  h+='<span class="pe-acts"><button type="button" class="pe-link" data-photo>'+(state.avatar?'Cambia foto':'Aggiungi foto')+'</button><button type="button" class="pe-link" data-profile-open="tu">Dati personali</button>'+(state.avatar?'<button type="button" class="pe-link" data-photo-del>Rimuovi foto</button>':'')+'</span></div>';
  h+=profileLevelHTML(G.p);
  h+='<div class="pe-nums">'+tile(G.p?fmt(G.p.complete||0,0):'—','giorni completi')+tile(fmt(ses,0),ses===1?'seduta':'sedute')+tile(dlt!=null?(dlt>0.05?'+':dlt<-0.05?'−':'')+fmt(Math.abs(dlt),1):'—','kg dall’inizio')+'</div>';
  if(v)h+=profileJourneyHTML(start,goal,now&&now.w!=null?{d:t,w:now.w,trend:true}:lw,g.phase,from);
  h+=profileShelfHTML(G.m,G.owned);
  if(state.photoMsg)h+='<p class="pf-photo-msg" role="status">'+esc(state.photoMsg)+'</p>';
  if(card._h!==h){card._h=h;card.innerHTML=h;}
}
document.addEventListener('click',function(e){
  var c=e.target.closest('#pf-card [data-pe-collection]'),m=e.target.closest('#pf-card [data-pe-milestone]'),A=window.GJGameAPI;
  if(c&&A&&A.collection){A.collection();return;}
  if(m&&A&&A.milestone){A.milestone(m.dataset.peMilestone);}
});

function planNowHTML(){
  var E=state.E,v=activeVersion();if(!v)return '<div class="pf-empty"><b>Costruiamo il tuo primo piano</b><p>Parti dai valori che conosci oppure lascia che l’app ti guidi.</p><button type="button" class="btn fit" data-profile-edit>Crea il piano</button></div>';
  var z=E&&E.plan?E.plan.active:v.resolved,g=v.goal||{},fr=E&&E.plan&&E.plan.fresh;
  var mac=function(k,n,c){return '<span class="pv-mac" style="--mc:'+c+'"><i>'+n+'</i><b>'+(z&&z[k]!=null?fmt(z[k],0):'—')+'<small>g</small></b></span>';};
  var h='<div class="pf-plan-top"><span class="pf-active-badge">Attivo '+alD('dal',v.from)+'</span><button type="button" class="btn ghost fit small" data-profile-edit>Modifica il piano</button></div>';
  h+='<div class="pv-hero"><div class="pv-kc"><small>Calorie del giorno</small><b>'+(z&&z.kcal!=null?fmt(z.kcal,0):'—')+'<span>kcal</span></b></div><div class="pv-macs">'+mac('p','Proteine',HEX.prot)+mac('c','Carboidrati',HEX.carb)+mac('f','Grassi',HEX.fat)+'</div></div>';
  /* quattro fatti in parole semplici: chi decide le calorie, dove porta il piano, il mantenimento, i macro */
  var man=v.kcal&&v.kcal.mode==='manuale',f=E&&E.forecast,dir=g.phase==='cut'?-1:g.phase==='surplus'?1:0,arr='';
  if(dir&&g.goalWeight>0){var a=f&&!f.none&&!f.done&&f.plan&&f.plan.central?f.plan.central:null;arr=f&&f.done?'Già raggiunto':a?'Arrivo previsto '+ilD(a)+(g.endDate?(a>g.endDate?'; la data che ti sei dato ('+fmtDay(g.endDate)+') con queste calorie non si raggiunge':'; in tempo per '+ilD(g.endDate)):''):'Arrivo previsto non ancora calcolabile';}
  var R=E&&E.base&&E.base.ok?E.base.R:null,tm=(v.tdee||{}).mode,msum=z&&z.p!=null&&z.c!=null&&z.f!=null?4*z.p+4*z.c+9*z.f:null;
  var reference=R!=null?energyView().reference:null;
  var maintenanceNote=tm==='manuale_fisso'?'Valore impostato da te.':reference&&reference.calibrated?'Dalle tue pesate e da quello che registri.':'Prima stima, dal tuo profilo: si aggiusta con le pesate.';
  if(reference&&reference.lo!=null)maintenanceNote='<strong>'+maintenanceRangeLabel(reference)+'</strong><br>'+maintenanceNote;
  if(reference&&reference.belowRest)maintenanceNote+=' È meno di quanto direbbe la formula: valgono i tuoi dati.';
  if(reference&&reference.routine.work)maintenanceNote+='<br>Di cui lavoro: circa '+fmt(reference.routine.work.daily,0)+' kcal/giorno.';
  h+='<div class="pf-plan-facts">'
    +pfMini('Calorie',man?'Scelte da te':'Calcolate dall’app',man?'L’app usa questo numero così com’è e non lo cambia mai.':(v.kcal&&v.kcal.update==='automatico'?'Partono dal mantenimento e si aggiornano da sole quando cambia (al massimo una volta a settimana).':'Partono dal mantenimento: quando cambia ti propongo il nuovo valore e decidi tu.'))
    +pfMini('Il tuo obiettivo',esc(profilePhase(g.phase))+(g.goalWeight?' · '+fmt(g.goalWeight,1)+' kg':''),dir?esc(arr):'Peso stabile secondo il piano')
    +pfMini('Consumi in media',R!=null?kc(R):'—',R!=null?maintenanceNote:'')
    +pfMini('Macro',v.macros&&v.macros.mode==='manuale'?'Scelti da te':v.macros&&v.macros.mode==='ibrido'?'In parte scelti da te':'Calcolati dall’app',msum!=null?'Fanno '+kc(msum)+(z.kcal!=null&&Math.abs(msum-z.kcal)>25?', '+fmt(Math.abs(msum-z.kcal),0)+' '+(msum>z.kcal?'più':'meno')+' delle calorie del giorno':'')+'.':'Proteine, carboidrati e grassi')+'</div>';
  if(E&&E.plan&&E.plan.reconstructed)h+='<p class="p2-note">Questi valori sono calcolati alla data di inizio del piano.</p>';
  if(fr&&fr.errors&&fr.errors.length)h+='<p class="p2-warn">Da verificare con i dati di oggi: '+esc(fr.errors.map(function(e){return pedMsg(e.msg);}).join('; '))+'. Il piano salvato resta attivo.</p>';
  return h;
}

