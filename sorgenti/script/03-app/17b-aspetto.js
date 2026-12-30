/* ===================== aspetto: tema e vista =====================
   Il tema vale per questo dispositivo; la vista semplice segue l'account (settings/main.vista) e si copia qui per aprirsi subito giusta. */
function vistaSemplice() { return state.settings.vista === 'semplice'; }
function renderAspetto() {
  if (!window.GJ_aspetto) return;
  if (loaded2.main) GJ_aspetto.vista(vistaSemplice() ? 'semplice' : 'completa');
  var t = GJ_aspetto.scelta(), v = vistaSemplice() ? 'semplice' : 'completa';
  $$('[data-tema]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tema === t ? 'true' : 'false'); });
  $$('.asp-scelta [data-vista]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.vista === v ? 'true' : 'false'); });
  /* se la scheda aperta in Progressi non c'è nella vista semplice, torna al giorno */
  if (vistaSemplice()) { var on = document.querySelector('#tab-diario .dviews [aria-selected="true"]'); if (on && /^(storico|curiosita)$/.test(on.dataset.dview || '')) { var g = document.querySelector('#tab-diario .dviews [data-dview="giorno"]'); if (g) g.click(); } }
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-tema],[data-vista]'); if (!b) return;
  if (b.dataset.tema) GJ_aspetto.tema(b.dataset.tema);
  else {
    var main = Object.assign({}, state.settings, { vista: b.dataset.vista });
    state.settings = main; saveDoc('settings/main', main);
  }
  renderAspetto(); renderAll();
});
