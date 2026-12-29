/* ===================== eliminare l'account ===================== */
function renderAccount() { var b = $('#elimina-box'); if (b) b.hidden = !window.GJ_account; }
document.addEventListener('click', async function (e) {
  var b = e.target.closest && e.target.closest('[data-elimina]'); if (!b) return;
  if (b.dataset.elimina === 'copia') { $('#bk-down').click(); $('#elimina-msg').textContent = 'Preparo la copia: la trovi fra i file scaricati.'; return; }
  var msg = $('#elimina-msg'), pw = $('#elimina-pw').value, dire = function (t) { msg.textContent = t; };
  if (!pw) { dire('Scrivi la tua password per confermare.'); $('#elimina-pw').focus(); return; }
  if (!confirm('Elimino per sempre il tuo account e tutti i tuoi dati. Non si può tornare indietro. Continuo?')) return;
  b.disabled = true; dire('Controllo la password…');
  try {
    await GJ_account.elimina(pw, dire);
    await fotoTx('readwrite', function (s) { FOTO.lista = null; var c = fotoChi(), q = s.openCursor(); q.onsuccess = function () { var x = q.result; if (!x) return; if (x.value.chi === c) x.delete(); x.continue(); }; return q; }).catch(function () {});
    await GJ_account.chiudi();
  } catch (x) {
    b.disabled = false; var c = x && x.code || '';
    dire(/wrong-password|invalid-credential|invalid-login/.test(c) ? 'La password non è giusta: non ho cancellato niente.' : /too-many-requests/.test(c) ? 'Troppi tentativi: aspetta qualche minuto e riprova.'
      : /permission-denied/.test(c) ? 'Da qui non si può ancora completare: riprova dopo il prossimo aggiornamento. Se vuoi, intanto usa «Azzera il percorso» in Backup ed esportazioni.'
      : 'Si è interrotto' + (c ? ' (' + c + ')' : '') + ': controlla la connessione e tocca di nuovo «Elimina per sempre», riprende da dove era rimasto.');
  }
});
