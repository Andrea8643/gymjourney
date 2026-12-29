/* ===================== peso che arriva da solo e promemoria =====================
   Promemoria: un evento del calendario che si ripete ogni giorno (file già pronti in promemoria/), così avvisa il telefono e non serve
   nessun servizio. Peso: Comandi Rapidi dell'iPhone legge l'app Salute e lo mette nella casella segreta (window.GJ_peso). */
var ORE_PESATA = (function () { var o = []; for (var m = 5 * 60; m <= 12 * 60; m += 15) o.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60)); return o; })();
function renderPeso() {
  var s = $('#pro-ora'), box = $('#peso-body'); if (!box) return;
  if (!s.options.length) { s.innerHTML = ORE_PESATA.map(function (o) { return '<option' + (o === '07:00' ? ' selected' : '') + '>' + o + '</option>'; }).join(''); proLink(); }
  if (!window.GJ_peso) { box.innerHTML = '<p class="sd-nota">Entra con il tuo account per collegare il telefono.</p>'; return; }
  var st = GJ_peso.stato(), iphone = /iPhone|iPad|Macintosh/.test(navigator.userAgent), h = '';
  if (!st.chiave) {
    h = '<p class="sd-nota">Se la tua bilancia manda il peso all’app Salute, l’iPhone può passarlo qui da solo ogni mattina, anche con GymJourney chiuso. Si prepara una volta, in pochi minuti.</p>'
      + (iphone ? '' : '<p class="sd-nota">Per ora funziona solo con l’iPhone.</p>') + '<div class="row"><button type="button" class="btn fit small" data-peso="attiva">Prepara il collegamento</button><span class="sd-nota" id="peso-msg" role="status"></span></div>';
  } else {
    var passo = function (t) { return '<li>' + t + '</li>'; };
    h = '<p class="sd-nota">' + (st.ultimo ? 'Ultimo peso arrivato: <b>' + fmt(st.ultimo.w, 1) + ' kg</b>, ' + fmtDay(st.ultimo.d) + '.' : 'Collegamento pronto: ora prepara il comando sull’iPhone.') + '</p>'
      + '<details class="more"' + (st.ultimo ? '' : ' open') + '><summary>Come si prepara il comando</summary><div class="in"><ol class="peso-passi">'
      + passo('Copia questo indirizzo. È segreto: serve solo al tuo comando.<br><button type="button" class="btn ghost fit small" data-peso="copia">Copia l’indirizzo</button>')
      + passo('Apri <b>Comandi Rapidi</b> e tocca <b>+</b>. Cerca «campioni» e aggiungi l’azione di Salute che <b>trova i campioni</b>.')
      + passo('Impostala così: tipo <b>Peso</b>; aggiungi il filtro <b>data di inizio: è oggi</b>; ordina per <b>data di inizio</b>, dal più recente; limita a <b>1</b>.')
      + passo('Cerca «URL» e aggiungi <b>Ottieni contenuti di URL</b>. Incolla l’indirizzo e, subito dopo l’ultimo carattere, inserisci la variabile <b>Campioni di salute</b>: toccala e scegli <b>Valore</b>.')
      + passo('Nella stessa azione apri le opzioni e metti il metodo <b>POST</b>.')
      + passo('Vai in <b>Automazione</b>, tocca <b>+</b>, scegli <b>Ora del giorno</b> (un’ora in cui ti sei già pesato), ogni giorno, <b>esegui subito</b>, e scegli il comando.')
      + passo('Prova: pesati, avvia il comando e poi tocca «Controlla adesso».') + '</ol></div></details>'
      + '<div class="row"><button type="button" class="btn fit small" data-peso="controlla">Controlla adesso</button><button type="button" class="btn ghost fit small" data-peso="disattiva">Scollega</button></div><p class="sd-nota" id="peso-msg" role="status"></p>'
      + '<p class="sd-nota">Se quel giorno hai già scritto tu un peso, resta il tuo.</p>';
  }
  if (box._html !== h) { box.innerHTML = h; box._html = h; }
}
function proLink() { $('#pro-link').href = 'promemoria/pesati-' + $('#pro-ora').value.replace(':', '') + '.ics'; }
document.addEventListener('change', function (e) { if (e.target.id === 'pro-ora') proLink(); });
document.addEventListener('click', async function (e) {
  var b = e.target.closest && e.target.closest('[data-peso]'); if (!b || !window.GJ_peso) return;
  var a = b.dataset.peso, dire = function (t) { var m = $('#peso-msg'); if (m) m.textContent = t; };
  try {
    if (a === 'attiva') { b.disabled = true; dire('Preparo…'); await GJ_peso.attiva(); renderPeso(); return; }
    if (a === 'copia') { await navigator.clipboard.writeText(GJ_peso.url()); b.textContent = 'Copiato'; return; }
    if (a === 'controlla') { dire('Controllo…'); var r = await GJ_peso.controlla(); renderPeso(); dire(r.n ? 'Arrivato: ' + fmt(r.ultimo.w, 1) + ' kg, ' + fmtDay(r.ultimo.d) + '.' : r.ultimo ? 'Arrivato ' + fmt(r.ultimo.w, 1) + ' kg, ma quel giorno avevi già un peso: ho lasciato il tuo.' : 'Per ora non è arrivato niente.'); return; }
    if (a === 'disattiva') { if (!confirm('Scollego il telefono? L’indirizzo che hai copiato smette di funzionare; i pesi già arrivati restano.')) return; await GJ_peso.disattiva(); renderPeso(); }
  } catch (x) {
    b.disabled = false;
    dire(/permission-denied/.test(x && x.code || '') ? 'Questa funzione non è ancora attiva su questo account: riprova dopo il prossimo aggiornamento.' : 'Non riesco a collegarmi: controlla la connessione e riprova.');
  }
});
