
/* ---------- inserimento dei dati di un giorno: stato delle calorie, passi palestra esclusa, pesata con ora e condizione ---------- */
(function () {
  var G = window.GJ, M = window.GJM, state = G.state, todayStr = G.todayStr;
  var FIELDS = [
    { k: 'kcal', l: 'Calorie (kcal)', m: 'numeric' },
    { k: 'weight', l: 'Peso (kg)', m: 'decimal' },
    { k: 'carbs', l: 'Carboidrati (g)', m: 'decimal' },
    { k: 'protein', l: 'Proteine (g)', m: 'decimal' },
    { k: 'fat', l: 'Grassi (g)', m: 'decimal' },
    { k: 'steps', l: 'Passi', m: 'numeric' }
  ];
  /* sezione 6.1: facoltativi, servono solo a spiegare la differenza fra calorie e 4/4/9 */
  var XF = [{ k: 'alcohol', l: 'Alcol (g)' }, { k: 'fiber', l: 'Fibre (g)' }, { k: 'polyols', l: 'Polioli (g)' }];
  var COND = { '': 'Non indicato', mattino_digiuno: 'Mattino, a digiuno', mattino: 'Mattino', sera: 'Sera', dopo_pasto: 'Dopo mangiato', altro: 'Altro momento' };
/* Presentation of the existing day-state select; values and save validation stay unchanged. */
function installDayStatePicker(form, box) {
  var select=form.querySelector('select[name="kcalState"]'),trigger=form.querySelector('#day-state-trigger'),menu=form.querySelector('#day-state-menu');
  var choices=[['','Scegli…','Stato non ancora indicato','none','#8E8E93'],['completo','Completa','Ho segnato tutto','check','#30D158'],['parziale','Parziale','Manca ancora qualcosa','half','#FF9F0A'],['zero_confermato','Digiuno confermato','Zero calorie registrate','zero','#64D2FF'],['da_confermare','Da confermare','Il totale è da verificare','ask','#FFD60A']];
  menu.innerHTML=choices.map(function(x){return '<button type="button" role="option" tabindex="-1" data-day-state="'+x[0]+'" aria-selected="false"><span class="day-state-symbol" aria-hidden="true" style="--ic:'+x[4]+'">'+GJ_ICO[x[3]]+'</span><span class="day-state-copy"><b>'+x[1]+'</b><small>'+x[2]+'</small></span><span class="day-state-check" aria-hidden="true">✓</span></button>';}).join('');
  var options=Array.from(menu.querySelectorAll('[role=option]'));
  function sync(){var x=choices.find(function(x){return x[0]===select.value;})||choices[0];trigger.querySelector('[data-day-state-label]').textContent=x[1];trigger.dataset.state=x[0];options.forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.dayState===select.value));});}
  function close(focus){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true});}
  function open(focus){sync();menu.hidden=false;trigger.setAttribute('aria-expanded','true');var current=options.find(function(b){return b.dataset.dayState===select.value;})||options[0];if(focus)current.focus();else menu.scrollIntoView({block:'nearest',behavior:'auto'});}
  trigger.addEventListener('click',function(){if(menu.hidden)open(false);else close(false);});
  trigger.addEventListener('keydown',function(e){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open(true);}});
  menu.addEventListener('click',function(e){var b=e.target.closest('[data-day-state]');if(!b)return;select.value=b.dataset.dayState;sync();close(true);select.dispatchEvent(new Event('change',{bubbles:true}));});
  menu.addEventListener('keydown',function(e){var i=options.indexOf(document.activeElement),n;if(e.key==='ArrowDown')n=(i+1)%options.length;if(e.key==='ArrowUp')n=(i+options.length-1)%options.length;if(e.key==='Home')n=0;if(e.key==='End')n=options.length-1;if(n!=null){e.preventDefault();options[n].focus();}});
  document.addEventListener('pointerdown',function(e){if(!menu.contains(e.target)&&!trigger.contains(e.target))close(false);});
  form.addEventListener('focusout',function(e){if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&!trigger.contains(e.relatedTarget))close(false);});
  select.addEventListener('change',sync);sync();
  return {sync:function(){close(false);sync();},close:close,isOpen:function(){return !menu.hidden;}};
}

var GJ_ICO={none:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/></svg>',sunrise:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 6v3M5.6 11.6l1.6 1.2M18.4 11.6l-1.6 1.2"/></svg>',sun:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>',moon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',meal:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2.5-3 6h3v12"/></svg>',clock:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',check:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg>',half:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',zero:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="m6.5 17.5 11-11"/></svg>',ask:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/></svg>'};
/* Presentation of the existing weight-condition select; values and save validation stay unchanged. */
function installWeightConditionPicker(form, box) {
  var select=form.querySelector('select[name="weightCond"]'),trigger=form.querySelector('#weight-condition-trigger'),menu=form.querySelector('#weight-condition-menu');
  var choices=[['','Non indicato','Condizione non specificata','none','#8E8E93'],['mattino_digiuno','Mattino, a digiuno','Pesata del mattino, a digiuno','sunrise','#FFB340'],['mattino','Mattino','Pesata effettuata al mattino','sun','#FFD60A'],['sera','Sera','Pesata effettuata alla sera','moon','#7D7AFF'],['dopo_pasto','Dopo mangiato','Pesata effettuata dopo un pasto','meal','#FF6A3D'],['altro','Altro momento','Un altro momento della giornata','clock','#64D2FF']];
  menu.innerHTML=choices.map(function(x){return '<button type="button" role="option" tabindex="-1" data-weight-condition="'+x[0]+'" aria-selected="false"><span class="weight-condition-symbol" aria-hidden="true" style="--ic:'+x[4]+'">'+GJ_ICO[x[3]]+'</span><span class="weight-condition-copy"><b>'+x[1]+'</b><small>'+x[2]+'</small></span><span class="weight-condition-check" aria-hidden="true">✓</span></button>';}).join('');
  var options=Array.from(menu.querySelectorAll('[role=option]'));
  function sync(){var x=choices.find(function(x){return x[0]===select.value;})||choices[0];trigger.querySelector('[data-weight-condition-label]').textContent=x[1];trigger.dataset.state=x[0];options.forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.weightCondition===select.value));});}
  function close(focus){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true});}
  function open(focus){sync();menu.hidden=false;trigger.setAttribute('aria-expanded','true');var current=options.find(function(b){return b.dataset.weightCondition===select.value;})||options[0];if(focus)current.focus();else menu.scrollIntoView({block:'nearest',behavior:'auto'});}
  trigger.addEventListener('click',function(){if(menu.hidden)open(false);else close(false);});
  trigger.addEventListener('keydown',function(e){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open(true);}});
  menu.addEventListener('click',function(e){var b=e.target.closest('[data-weight-condition]');if(!b)return;select.value=b.dataset.weightCondition;sync();close(true);select.dispatchEvent(new Event('change',{bubbles:true}));});
  menu.addEventListener('keydown',function(e){var i=options.indexOf(document.activeElement),n;if(e.key==='ArrowDown')n=(i+1)%options.length;if(e.key==='ArrowUp')n=(i+options.length-1)%options.length;if(e.key==='Home')n=0;if(e.key==='End')n=options.length-1;if(n!=null){e.preventDefault();options[n].focus();}});
  document.addEventListener('pointerdown',function(e){if(!menu.contains(e.target)&&!trigger.contains(e.target))close(false);});
  form.addEventListener('focusout',function(e){if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&!trigger.contains(e.relatedTarget))close(false);});
  select.addEventListener('change',sync);sync();
  return {sync:function(){close(false);sync();},close:close,isOpen:function(){return !menu.hidden;}};
}

  var KST = { '': 'Scegli…', completo: 'Completa: ho segnato tutto', parziale: 'Parziale: manca qualcosa', zero_confermato: 'Digiuno confermato (zero calorie)', da_confermare: 'Da confermare' };
  function opts(map, cur) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + map[k] + '</option>'; }).join(''); }
  var box = document.createElement('div');
  box.id = 'dayform'; box.className = 'df-bg'; box.hidden = true;
  box.innerHTML = '<form class="panel df-card df-form" role="dialog" aria-modal="true" aria-labelledby="dayform-title" novalidate>'
    + '<div class="df-head"><h2 id="dayform-title">I dati del giorno</h2><button type="button" class="df-close" data-x aria-label="Chiudi senza salvare">✕</button></div>'
    + '<div class="df-content"><label class="f df-date"><span>Giorno</span><input type="date" name="date" required></label>'
    + '<p class="muted small df-meals" hidden></p>'
    + '<div class="df-grid">' + FIELDS.map(function (f) { return '<label class="f"><span>' + f.l + '</span><input name="' + f.k + '" inputmode="' + f.m + '" autocomplete="off"></label>'; }).join('')
    + '<label class="df-rest"><span class="df-rest-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6M4 15h16M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M5 18v2M19 18v2"/></svg></span><span class="df-rest-t"><b>Giorno di riposo</b><small>Nessun allenamento in palestra</small></span><input type="checkbox" name="riposo" role="switch"></label>'
    + '<div class="f weight-condition-field"><span id="weight-condition-label">Condizione della pesata</span><select name="weightCond" aria-label="Condizione della pesata" tabindex="-1" aria-hidden="true">' + opts(COND, '') + '</select><button type="button" id="weight-condition-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="weight-condition-menu" aria-labelledby="weight-condition-label weight-condition-value"><span id="weight-condition-value" data-weight-condition-label>Non indicato</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></div>'
    + '<div class="f day-state-field"><span id="day-state-label">Calorie del giorno</span><select name="kcalState" aria-label="Calorie del giorno" tabindex="-1" aria-hidden="true">' + opts(KST, 'parziale') + '</select><button type="button" id="day-state-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="day-state-menu" aria-labelledby="day-state-label day-state-value"><span id="day-state-value" data-day-state-label>Parziale</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></div><div id="weight-condition-menu" role="listbox" aria-label="Condizione della pesata" hidden></div><div id="day-state-menu" role="listbox" aria-label="Stato delle calorie del giorno" hidden></div></div>'
    + '<label class="f df-notes"><span>Note</span><textarea name="note" rows="2"></textarea></label>'
    + '<details class="more df-extra" data-xf><summary>Alcol, fibre e polioli</summary><div class="in"><div class="df-grid">' + XF.map(function (x) { return '<label class="f"><span>' + x.l + '</span><input name="' + x.k + '" inputmode="decimal" autocomplete="off"></label>'; }).join('') + '</div><p class="muted small">Valori facoltativi per il confronto fra calorie e macronutrienti.</p></div></details></div>'
    + '<div class="df-footer"><p class="small df-message" data-msg role="alert"></p><div class="df-actions"><button class="btn ghost fit" type="button" data-x>Annulla</button><button class="btn fit" type="submit">Salva</button></div></div></form>';
  document.body.appendChild(box);
  var f = box.querySelector('form'), msg = box.querySelector('[data-msg]'), opener = null;
  var dayStatePicker=installDayStatePicker(f,box),weightConditionPicker=installWeightConditionPicker(f,box);
  function show(v) { return v == null ? '' : String(v).replace('.', ','); }
  function fill(date) {
    var d = state.days.get(date) || {}, t = todayStr();
    f.date.value = date;
    FIELDS.forEach(function (x) {
      var v = d[x.k];
      if (x.k === 'sleepH' && v != null) { var h = Math.floor(v), m = Math.round((v - h) * 60); v = m ? h + ':' + String(m).padStart(2, '0') : String(h); }
      if (x.k === 'kcal' && v === 0 && !(d.st && d.st.kcal === 'zero_confermato')) v = null;
      f[x.k].value = show(v);
    });
    f.note.value = d.note || ''; delete f.dataset.kcalOk;
    /* una pesata nuova parte da «mattino, a digiuno», il caso più comune; una pesata già salvata tiene la sua condizione */
    f.weightCond.value = d.weightCond || (d.weight == null ? 'mattino_digiuno' : '');weightConditionPicker.sync();
    XF.forEach(function (x) { f[x.k].value = show(d[x.k]); }); box.querySelector('[data-xf]').open = XF.some(function (x) { return d[x.k] > 0; });
    var ks = d.st && d.st.kcal ? d.st.kcal : d.kcal > 0 ? M.fieldState(d, 'kcal', date === t) : (date === t ? 'parziale' : '');
    f.kcalState.value = KST[ks] != null ? ks : '';dayStatePicker.sync();
    f.riposo.checked = d.riposo === true;
    var mm = box.querySelector('.df-meals');
    if (d.meals && d.meals.length) { mm.hidden = false; mm.textContent = 'Il totale è la somma dei pasti di questo giorno (' + d.meals.length + '). Se lo cambi qui, la differenza diventa una voce in più, «Correzione del totale».'; } else mm.hidden = true;
    msg.className = 'small df-message'; msg.style.color = ''; msg.textContent = '';
  }
  var RANGE = { weight: [30, 300], kcal: [0, 20000], protein: [0, 500], carbs: [0, 1500], fat: [0, 500], steps: [0, 100000], sleepH: [0, 20], alcohol: [0, 500], fiber: [0, 200], polyols: [0, 300] };
  var HINT = { weight: 'in kg, tra 30 e 300', kcal: 'fino a 20.000', protein: 'in grammi, fino a 500', carbs: 'in grammi, fino a 1.500', fat: 'in grammi, fino a 500', steps: 'fino a 100.000', sleepH: 'ore e minuti, es. 7:30, fino a 20 ore', alcohol: 'in grammi, fino a 500', fiber: 'in grammi, fino a 200', polyols: 'in grammi, fino a 300' };
  function parse(k, s) {
    s = String(s || '').trim(); if (!s) return null;
    var v = null, t = s.replace(/[\s  ]/g, '');
    if (k === 'sleepH') {
      var m = t.match(/^(\d{1,2})(?::|h|ore)(\d{1,2})?(?:m|min)?$/i);
      if (m) { if (m[2] && +m[2] > 59) return undefined; v = Math.round((+m[1] + (+m[2] || 0) / 60) * 100) / 100; }
    }
    if (v == null) {
      if (!/^-?[\d.,]+$/.test(t)) return undefined;
      var x = G.readNum(t, k);
      if (x.bad || x.amb || x.v == null) return undefined;
      v = x.v;
    }
    if (isNaN(v) || v < RANGE[k][0] || v > RANGE[k][1]) return undefined;
    return v;
  }
  function fitViewport(){
    if(box.hidden)return;var v=window.visualViewport;
    box.style.setProperty('--df-vh',(v?v.height:window.innerHeight)+'px');
    box.style.setProperty('--df-top',(v?v.offsetTop:0)+'px');
  }
  /* v: valori già scritti nel foglietto rapido, da non perdere passando al modulo intero */
  window.openDayForm = function (date, field, v) {
    opener=document.activeElement;fill(date || todayStr());if(v)Object.keys(v).forEach(function(k){f[k].value=v[k];});box.hidden=false;
    document.documentElement.classList.add('dayform-open');fitViewport();
    box.querySelector('.df-content').scrollTop=0;
    requestAnimationFrame(function(){if(box.hidden)return;var el=field&&f[field]&&f[field].focus?f[field]:null;if(el){el.focus({preventScroll:true});try{el.scrollIntoView({block:'center'});}catch(e){}if(el.select)el.select();}else box.querySelector('.df-close').focus({preventScroll:true});});
  };
  function close(){weightConditionPicker.close(false);dayStatePicker.close(false);box.hidden=true;document.documentElement.classList.remove('dayform-open');if(opener&&opener.isConnected)opener.focus({preventScroll:true});}
  box.addEventListener('click',function(e){if(e.target===box||e.target.closest('[data-x]'))close();});
  document.addEventListener('keydown',function(e){
    if(box.hidden)return;
    if(e.key==='Escape'&&weightConditionPicker.isOpen()){e.preventDefault();e.stopPropagation();weightConditionPicker.close(true);return;}
    if(e.key==='Escape'&&dayStatePicker.isOpen()){e.preventDefault();e.stopPropagation();dayStatePicker.close(true);return;}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key!=='Tab')return;
    var items=Array.from(f.querySelectorAll('button,input,select,textarea,summary')).filter(function(el){return !el.disabled&&el.getClientRects().length;}),first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  },true);
  window.addEventListener('resize',fitViewport);
  if(window.visualViewport){window.visualViewport.addEventListener('resize',fitViewport);window.visualViewport.addEventListener('scroll',fitViewport);}
  f.date.addEventListener('change', function () { if (f.date.value) fill(f.date.value); });
  /* controlla e salva quello che c'è nei campi; dire(testo, attento) spiega che cosa non va. Vero se ha salvato */
  function manda(dire) {
    var date = f.date.value; if (!date) return false;
    var vals = {}, bad = [];
    FIELDS.concat(XF).forEach(function (x) { var v = parse(x.k, f[x.k].value); if (v === undefined) bad.push(x.l.replace(/ \(.*\)$/, '') + ' (' + HINT[x.k] + ')'); else vals[x.k] = v; });
    var ks = f.kcalState.value;
    if (ks === 'zero_confermato' && vals.kcal > 0) bad.push('Calorie: con «digiuno confermato» lascia vuoto o scrivi 0');
    /* 0 calorie con «Completa» vuol dire digiuno: lo salvo come digiuno confermato */
    if (vals.kcal === 0 && ks === 'completo' && date <= todayStr()) ks = 'zero_confermato';
    if (vals.kcal === 0 && ks !== 'zero_confermato') vals.kcal = null;
    if (vals.kcal > 0 && !ks) bad.push('Calorie del giorno: scegli se la giornata è completa o parziale');
    /* campo vuoto con «Completa»: non cancello niente in silenzio, chiedo cosa si intende */
    if (vals.kcal == null && f.kcal.value.trim() === '' && ks === 'completo') bad.push('Calorie: il campo è vuoto ma la giornata è «Completa». Scrivi le calorie, 0 se hai digiunato, oppure scegli un altro stato per cancellarle');
    if (ks === 'completo' && date > todayStr()) bad.push('un giorno futuro non può essere completo');
    if (bad.length) { dire('Controlla: ' + bad.join(', ') + '.', true); return false; }
    /* calorie molto sopra il solito (o oltre 6.000): chiedo conferma una volta, con il valore in kJ se potrebbe esserlo */
    if (vals.kcal > 0 && f.dataset.kcalOk !== String(vals.kcal)) {
      var usual = []; state.days.forEach(function (x, d) { if (d < date && d >= G.addDays(date, -28) && M.intakeOf(x, false).usable && x.kcal > 0) usual.push(+x.kcal); });
      usual.sort(function (a, b) { return a - b; });
      var med = usual.length >= 5 ? usual[usual.length >> 1] : null;
      if (vals.kcal >= 6000 || (med && vals.kcal > 2.5 * med)) {
        f.dataset.kcalOk = String(vals.kcal);
        dire('Calorie molto alte: ' + G.fmt(vals.kcal, 0) + ' kcal' + (med ? ', di solito circa ' + G.fmt(med, 0) : '') + '. Se sono giuste premi di nuovo «Salva».' + (med && Math.abs(vals.kcal / 4.184 - med) < 0.35 * med ? ' Se invece le hai lette in kJ, sono circa ' + G.fmt(vals.kcal / 4.184, 0) + ' kcal.' : ''));
        return false;
      }
    }
    vals.kcalState = ks; vals.weightCond = f.weightCond.value || null;
    vals.riposo = f.riposo.checked;
    vals.note = f.note.value.trim() || null;
    G.saveDayForm(date, vals);
    return true;
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var date = f.date.value;
    if (manda(function (t, attento) { msg.className = 'small'; msg.style.color = attento ? 'var(--bad)' : 'var(--warn, #f5b14c)'; msg.textContent = t; })) { close(); G.setSel(date); }
  });
  window.GJ_modulo = {
    apri: window.openDayForm, prepara: fill,
    scrivi: function (date, v, dire) { var gia = f.dataset.kcalOk; fill(date); if (gia) f.dataset.kcalOk = gia; Object.keys(v).forEach(function (k) { f[k].value = v[k]; }); return manda(dire); }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-adddata]'); if (!b) return;
    e.preventDefault();
    openDayForm(b.dataset.adddata === 'sel' ? state.sel : todayStr());
  });
})();
