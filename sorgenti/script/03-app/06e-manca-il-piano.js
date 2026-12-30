/* ===================== senza un piano l'app non ha niente da dirti: lo dice lei =====================
   Un pop-up in ogni sezione tranne il Profilo, dove lo dice già la pagina, una volta al giorno finché il piano non c'è; e un avviso, con il
   numero sull'icona. Ha la forma
   di quello delle domande di «Domani sulla bilancia»: sta sopra la barra, aspetta che le finestre si chiudano, si tocca dappertutto. */
function pianoManca() { return !!loaded2.piano && !!loaded2.main && !activeVersion() && !planVersions().some(function (v) { return v.status === 'attiva' && v.from > todayStr(); }); }
function pianoPopup() {
  var pop = document.getElementById('pn-pop'), t = todayStr(), serve = pianoManca() && dmLetto('gj-piano-pop') !== t && state.pianoVisto !== t && state.tab !== 'dati';
  if (serve && (!dmLibero() || document.querySelector('#dm-pop.on'))) { serve = false; pianoPopupPresto(1500); }
  if (!serve) { if (pop && pop.classList.contains('on')) { pop.classList.remove('on'); setTimeout(function () { if (!pop.classList.contains('on')) pop.hidden = true; }, RM ? 0 : 300); } return; }
  if (!pop) {
    pop = document.createElement('div'); pop.id = 'pn-pop'; pop.className = 'dm-pop tinta'; pop.hidden = true; pop.setAttribute('role', 'status');
    pop.innerHTML = '<div class="dm-pop-c" data-pn-vai><i aria-hidden="true">' + prSvg('obiettivo') + '</i><p><b>Ehi, imposta un piano!</b><span>Bastano due minuti: poi sai quanto mangiare e quando arrivi.</span></p><button type="button" class="dm-pop-cta" data-pn-vai>Imposta il piano</button><button type="button" class="dm-pop-x" data-pn-x aria-label="Più tardi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
    document.body.appendChild(pop);
  }
  if (pop.classList.contains('on')) return; pop.hidden = false; void pop.offsetWidth; pop.classList.add('on');
}
function pianoPopupPresto(ms) { clearTimeout(state.pianoPopT); state.pianoPopT = setTimeout(pianoPopup, ms || (document.querySelector('#pn-pop.on') ? 80 : 1300)); }
document.addEventListener('click', function (e) {
  var x = e.target.closest && e.target.closest('[data-pn-x]'), v = e.target.closest && e.target.closest('[data-pn-vai]'); if (!x && !v) return;
  state.pianoVisto = todayStr(); try { localStorage.setItem('gj-piano-pop', todayStr()); } catch (er) {} pianoPopup();
  if (!x) { show('dati'); setTimeout(function () { buildProfile(); profileSetView('plan'); profileOpen('modifica'); }, 160); }
});
