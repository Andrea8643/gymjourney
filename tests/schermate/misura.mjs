// Le misure che valgono per ogni pagina fatta di schede: ogni scritta sta nello schermo e nella sua scheda, non ne tocca un'altra, non è troppo
// piccola; ogni pulsante si prende con il dito. Va passata ad addInitScript: poi nella pagina c'è __misura(dove, 'le schede') → errori.
export function misure() {
  window.__misura = (P, schede) => {
    const errori = [], piu = (m) => { if (!errori.includes(m)) errori.push(m); }, V = document.documentElement.clientWidth, vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', F = [];
    const testo = P.innerText, rotto = testo.match(/.{0,24}(undefined|NaN|Infinity|\[object|null).{0,20}/); if (rotto) piu('valore rotto «' + rotto[0] + '»'); if (window.__xss || document.querySelector('img[src="x"]')) piu('nome non protetto');
    P.querySelectorAll('*').forEach((e) => {
      if (!vis(e) || e.closest('svg,.sr-solo,.fa-sr') || e.closest('details:not([open])') && !e.closest('summary')) return; const T = Array.from(e.childNodes).filter((c) => c.nodeType === 3 && /[\p{L}\p{N}]/u.test(c.data)); if (!T.length) return;
      const r = document.createRange(), z = getComputedStyle(e); let q = null; T.forEach((c) => { r.selectNodeContents(c); Array.from(r.getClientRects()).forEach((k) => { if (k.width) q = q ? { l: Math.min(q.l, k.left), r: Math.max(q.r, k.right), t: Math.min(q.t, k.top), b: Math.max(q.b, k.bottom) } : { l: k.left, r: k.right, t: k.top, b: k.bottom }; }); }); if (!q) return; const dice = '«' + e.textContent.trim().slice(0, 28) + '»', corto = z.textOverflow === 'ellipsis';
      if (q.l < -1 || !corto && q.r > V + 1) piu(dice + ' esce dallo schermo'); const C = e.closest(schede), c = C && C.getBoundingClientRect(); if (c && !corto && (q.l < c.left + 5 || q.r > c.right - 5)) piu(dice + ' tocca il bordo della scheda'); if (parseFloat(z.fontSize) < 12.5) piu(dice + ' è a ' + z.fontSize); const m = (q.b - q.t) * 0.17; if (!corto) F.push({ e, q, dice, m });
    });
    F.forEach((a, i) => F.slice(i + 1).forEach((c) => { if (a.e.contains(c.e) || c.e.contains(a.e)) return; if (Math.min(a.q.r, c.q.r) - Math.max(a.q.l, c.q.l) > 2 && Math.min(a.q.b - a.m, c.q.b - c.m) - Math.max(a.q.t + a.m, c.q.t + c.m) > 2) piu(a.dice + ' finisce su ' + c.dice); }));
    P.querySelectorAll('button').forEach((b) => { if (!vis(b) || b.disabled || b.closest('details:not([open])') && !b.closest('summary')) return; const r = b.getBoundingClientRect(); if (r.height < 43.5 || r.width < 38) piu('pulsante piccolo: «' + (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 24) + '» ' + Math.round(r.width) + ' × ' + Math.round(r.height)); if (!(b.innerText.trim() || b.getAttribute('aria-label'))) piu('pulsante senza nome'); });
    return errori;
  };
}
