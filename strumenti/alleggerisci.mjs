// Toglie dagli stili pubblicati quello che non può servire: commenti, spazi e regole che cercano classi o identificativi che non
// compaiono da nessuna parte nella pagina e nel codice. I file in sorgenti/ restano interi.
// Prudenza: un nome composto dal codice («impact-» + tono, «lvl» + numero) conta come usato se ne compare un pezzo accanto a una virgoletta.
export function alleggerisci(fogli, testo) {
  /* i fogli si guardano insieme, nell'ordine della pagina, e poi si dividono di nuovo */
  const visti = new Map(), via = [], tolte = [], stacco = (i) => `.stacco${i}-${i}{--s:1}`;
  const parole = new Set(testo.match(/[A-Za-z_][\w-]*/g)), pezzi = new Set(); fogli.forEach((_, i) => parole.add(`stacco${i}-${i}`));
  let css = fogli.map((f, i) => f + '\n' + stacco(i) + '\n').join('');
  /* pezzi di nome che finiscono o cominciano accanto a una virgoletta o a un'aggiunta: possono completarsi mentre l'app gira */
  for (const m of testo.matchAll(/([A-Za-z_][\w-]*)(?=['"`]|\$\{)/g)) pezzi.add(m[1]);
  for (const m of testo.matchAll(/['"`}](-?[\w-]+)/g)) pezzi.add('…' + m[1]);
  const usato = (n) => {
    if (visti.has(n)) return visti.get(n);
    let ok = parole.has(n);
    for (let i = 1; !ok && i < n.length; i++) if (n[i] === '-' || n[i - 1] === '-' || /\d/.test(n[i])) ok = (n[i - 1] === '-' || /\d/.test(n[i])) && pezzi.has(n.slice(0, i)) || pezzi.has('…' + n.slice(i));
    visti.set(n, ok); return ok;
  };
  /* un selettore serve se tutte le classi e gli identificativi che pretende esistono; quelli dentro :not() non contano */
  const serve = (sel) => {
    let s = sel, p; do { p = s; s = s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''); } while (s !== p);
    /* dentro :is() e :where() basta una delle alternative */
    s = s.replace(/:(?:is|where|has|matches)\(((?:[^()]|\([^()]*\))*)\)/g, (m, x) => (m.startsWith(':has') || !x.trim() || divide(x).some(serve) ? '' : '.§mai'));
    if (s.includes('.§mai')) return false;
    return [...s.replace(/\[[^\]]*\]/g, '').matchAll(/[.#]((?:[\w-]|\\.)+)/g)].every((m) => m[1].includes('\\') || usato(m[1]));
  };
  css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'/g, (m) => { via.push(m); return `§${via.length - 1}§`; });
  css = css.replace(/([^{};]*)\{([^{}]*)\}/g, (m, sel, corpo) => {
    const t = sel.trim(); if (!t || t.startsWith('@') || /^(from|to|[\d.]+%)(\s*,|$)/.test(t)) return m;
    const tutti = divide(t), buoni = tutti.filter(serve);
    if (buoni.length === tutti.length) return m;
    /* un elenco con un selettore sconosciuto al browser vale zero per intero: se c'è qualcosa di particolare resta com'è */
    if (buoni.length) return /::?-(webkit|moz|ms)-/.test(t) ? m : sel.match(/^\s*/)[0] + buoni.join(',') + '{' + corpo + '}';
    tolte.push(t.replace(/\s+/g, ' ')); return '';
  });
  css = riscritti(css);
  /* gruppi rimasti vuoti e spazi superflui */
  let p; do { p = css; css = css.replace(/@(?:media|supports|container)[^{};]*\{\s*\}/g, ''); } while (css !== p);
  css = css.replace(/\s+/g, ' ').replace(/\s*([{};])\s*/g, '$1').replace(/;\}/g, '}');
  css = css.replace(/§(\d+)§/g, (_, n) => via[+n]);
  return { fogli: fogli.map((_, i) => { const k = css.indexOf(stacco(i)), f = css.slice(0, k); css = css.slice(k + stacco(i).length); return f.trim(); }), tolte };
}
/* Valori riscritti: se lo stesso selettore, più avanti e nelle stesse condizioni (o senza condizioni), dà un altro valore alla stessa
   proprietà con pari forza, il primo non vince mai. Non contano i valori che un browser meno recente potrebbe non capire. */
const INCERTO = /\b\d*(?:dvh|svh|lvh|dvw|svw)\b|color-mix|oklab|oklch|light-dark|-webkit-|-moz-|linear\(|§/;
function riscritti(css) {
  const R = [], ctx = []; let i = 0, da = 0;
  /* posizione di ogni regola e gruppo che la contiene */
  for (; i < css.length; i++) {
    if (css[i] === ';' && !ctx.regola) da = i + 1;
    else if (css[i] === '{') { const t = css.slice(da, i).trim(); if (t.startsWith('@') && !/^@(font-face|page|property)/.test(t)) ctx.push(t.replace(/\s+/g, ' ')); else { const fine = css.indexOf('}', i); R.push({ sel: t, c: ctx.join('|'), a: i + 1, b: fine }); i = fine; } da = i + 1; }
    else if (css[i] === '}') { ctx.pop(); da = i + 1; }
  }
  const dopo = new Map(), tagli = [];
  for (const r of R.reverse()) {
    if (/keyframes/.test(r.c) || r.sel.startsWith('@')) continue;
    const S = divide(r.sel).map((x) => x.replace(/\s+/g, ' ')), D = css.slice(r.a, r.b).split(';'), restano = [];
    for (const d of D.reverse()) {
      const k = d.indexOf(':'); if (k < 0) { if (d.trim()) restano.push(d); continue; }
      const p = d.slice(0, k).trim(), v = d.slice(k + 1).trim(), forte = /!\s*important$/i.test(v) ? 2 : 1;
      /* dentro un @layer le precedenze degli !important si rovesciano: lì conta solo una regola dello stesso livello */
      const vinto = S.every((x) => Math.max(/@layer/.test(r.c) ? 0 : dopo.get('|' + x + '|' + p) || 0, dopo.get(r.c + '|' + x + '|' + p) || 0) >= forte);
      if (vinto) continue;
      restano.push(d);
      if (!INCERTO.test(v)) for (const x of S) { const key = r.c + '|' + x + '|' + p; dopo.set(key, Math.max(dopo.get(key) || 0, forte)); }
    }
    if (restano.length < D.length) tagli.push([r.a, r.b, restano.reverse().join(';')]);
  }
  /* i tagli sono già dall'ultimo al primo */
  for (const [a, b, t] of tagli) css = css.slice(0, a) + t + css.slice(b);
  return css.replace(/([^{};]*)\{\s*\}/g, (m, sel) => (sel.trim().startsWith('@') ? m : ''));
}
function divide(t) { const o = []; let l = 0, c = ''; for (const x of t) { if (x === '(' || x === '[') l++; if (x === ')' || x === ']') l--; if (x === ',' && !l) { o.push(c.trim()); c = ''; } else c += x; } if (c.trim()) o.push(c.trim()); return o; }
