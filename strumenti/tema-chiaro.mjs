// Ricava il tema chiaro dagli stili dell'app (che nascono scuri): stesse regole, colori rimappati.
// Regola che tiene leggibile ogni combinazione: tutti i testi diventano scuri, tutti gli sfondi chiari o di tinta media.
// Le tinte (rosa, blu, verde…) restano le stesse. I ritocchi a mano stanno in sorgenti/tema-chiaro-ritocchi.css.
import { createHash } from 'node:crypto';

/* ---------- colori: sRGB ⇄ OKLab ---------- */
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function toLch([r, g, b]) {
  r = lin(r / 255); g = lin(g / 255); b = lin(b / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function toRgb([L, C, h]) {
  for (let c = C; ; c -= 0.004) {
    const A = c * Math.cos(h), B = c * Math.sin(h), l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const o = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (c <= 0 || o.every((v) => v > -0.0005 && v < 1.0005)) return o.map((v) => Math.round(255 * gam(Math.min(1, Math.max(0, v)))));
  }
}
function parse(t) {
  t = t.trim().toLowerCase();
  if (t === 'white') return [255, 255, 255, 1]; if (t === 'black') return [0, 0, 0, 1];
  if (t[0] === '#') { let h = t.slice(1); if (h.length < 6) h = h.replace(/./g, '$&$&'); const n = h.match(/../g).map((x) => parseInt(x, 16)); return [n[0], n[1], n[2], n[3] == null ? 1 : n[3] / 255]; }
  const p = t.slice(t.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean), num = (x, k) => (/%$/.test(x) ? (parseFloat(x) / 100) * k : parseFloat(x)), a = p[3] == null ? 1 : num(p[3], 1);
  if (/^rgb/.test(t)) return [num(p[0], 255), num(p[1], 255), num(p[2], 255), a];
  const H = parseFloat(p[0]) / 60, S = num(p[1], 1), l = num(p[2], 1), c = (1 - Math.abs(2 * l - 1)) * S, x = c * (1 - Math.abs((H % 2) - 1)), q = l - c / 2, v = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(H) % 6];
  return [...v.map((k) => Math.round((k + q) * 255)), a];
}
const out = ([r, g, b], a) => (a >= 0.999 ? '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('') : `rgba(${r},${g},${b},${+a.toFixed(3)})`);
const curva = (P, x) => { for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, b] = [P[i - 1], P[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return P[P.length - 1][1]; };
const lum = (c) => 0.2126 * lin(c[0] / 255) + 0.7152 * lin(c[1] / 255) + 0.0722 * lin(c[2] / 255);

/* ---------- che cosa diventa un colore, secondo dove è usato ---------- */
const NEUTRO = 0.035, OMBRA = [38, 38, 64];
const SFONDO = [[0, 0.965], [0.13, 0.965], [0.19, 0.99], [0.235, 1], [0.28, 0.975], [0.33, 0.945], [0.4, 0.91], [0.5, 0.86]];
const TESTO_N = [[0.5, 0.5], [0.6, 0.5], [0.7, 0.45], [0.8, 0.38], [0.93, 0.24], [1, 0.2]], TESTO_C = [[0.5, 0.46], [0.6, 0.48], [0.7, 0.49], [0.8, 0.47], [0.9, 0.42], [1, 0.3]];
function sfondo(c, sel) {
  const a = c[3], [L, C, h] = toLch(c);
  if (L < 0.5 || (L < 0.62 && C >= NEUTRO && C < 0.1)) {
    if (a >= 0.3 && a < 0.999 && /backdrop|scrim|overlay|veil/i.test(sel)) return out([20, 20, 32], 0.4);
    if (a < 0.35) return out(OMBRA, a * 0.3);
    return out(toRgb([curva(SFONDO, L), Math.min(C * 0.55, 0.045), h]), a);
  }
  if (C < NEUTRO) return a < 0.5 ? out(OMBRA, a * 0.75) : out(c, a);
  return out(a > 0.999 && L > 0.86 ? toRgb([0.8, C, h]) : c, a);
}
function testo(c) {
  const a = c[3], [L, C, h] = toLch(c);
  if (L < 0.5) return out(c, a);
  return out(toRgb([curva(C < NEUTRO ? TESTO_N : TESTO_C, L), C, h]), a < 0.999 ? Math.max(a, Math.min(0.9, a + 0.12)) : 1);
}
function bordo(c) {
  const a = c[3], [L, C, h] = toLch(c);
  if (C < NEUTRO) return a < 0.999 ? (L < 0.5 ? out(OMBRA, a * 0.3) : out(OMBRA, Math.min(1, a))) : out(toRgb([L < 0.5 ? curva(SFONDO, L) - 0.08 : 1.2 - L, C, h]), 1);
  if (a < 0.999) return out(c, a);
  return out(toRgb(L < 0.5 ? [0.84, C * 0.6, h] : [Math.min(L, 0.66), C, h]), 1);
}
function ombra(c) {
  const a = c[3], [L, C] = toLch(c);
  if (C >= NEUTRO && L >= 0.35) return out(c, a * 0.7);
  if (L >= 0.5) return out([255, 255, 255], a * 0.6);
  return a > 0.999 ? sfondo(c, '') : out([24, 24, 48], a * 0.22);
}
function tratto(c) {
  const [L, C, h] = toLch(c);
  if (C < NEUTRO) return c[3] < 0.999 ? bordo(c) : L < 0.4 ? sfondo(c, '') : testo(c);
  return out(L > 0.75 ? toRgb([0.68, C, h]) : c, c[3]);
}
const riempi = (c, s) => (toLch(c)[0] < 0.4 ? sfondo(c, s) : c[3] < 0.5 ? out(toLch(c)[1] < NEUTRO ? OMBRA : c, c[3]) : testo(c));

/* ---------- variabili: di che cosa sono fatte ---------- */
const V_TESTO = /^--(ink|ink-2|ink-3|en-ink|en-mute|fa-mute|progress-text|progress-muted|chip-t|context-t|day-t|detail-t|scenario-t|stat-t|tinta-l)$/;
const V_SFONDO = /^--(bg|bg-2|surface|surface-2|surface-3|surface-4|field|pop|fondo|glass|glass-2|glass-3|en-card|progress-surface|progress-inset|progress-shade|progress-glow|gg-surface)$/;
const V_BORDO = /^--(line|line-2|en-line|fa-line|progress-rule|progress-edge)$/;
const TOKEN = /#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|hsla?\([^()]*\)|\b(?:white|black)\b/gi;

function ruolo(p) {
  if (/^(color|-webkit-text-fill-color|caret-color|text-decoration(-color)?|-webkit-text-stroke(-color)?)$/.test(p)) return testo;
  if (p === 'fill') return riempi;
  if (p === 'stroke') return tratto;
  if (/^background/.test(p)) return sfondo;
  if (/^(border|outline|column-rule)/.test(p)) return bordo;
  if (/shadow$|^filter$|^-webkit-filter$/.test(p)) return ombra;
  if (V_TESTO.test(p)) return testo;
  if (V_SFONDO.test(p)) return sfondo;
  if (V_BORDO.test(p)) return bordo;
  return null;
}
/* tinta usata come testo: la stessa, più scura */
const scurisci = (v) => /^color-mix\(/.test(v) ? v.replace(/^(color-mix\((?:[^()]|\([^()]*\))*\))/, 'color-mix(in oklab,$1 70%,#12121c)') : v.replace(/^var\((--[\w-]+)(\s*,\s*[^()]*(?:\([^()]*\))?[^()]*)?\)/, (m, n) => (V_TESTO.test(n) || V_SFONDO.test(n) || n === '--accent-ink' || n === '--su-tinta' || n === '--sel-t' ? m : `color-mix(in oklab,${m} 56%,#12121c)`));

export function temaChiaro(css, ritocchi) {
  /* indirizzi e testi fra virgolette: messi da parte, così i loro caratteri non confondono la lettura */
  const via = [];
  css = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'/g, (m) => { via.push(m); return `§${via.length - 1}§`; });
  css = css.replace(/([^{};]*)\{([^{}]*)\}/g, (m, sel, corpo) => {
    /* il racconto del mese (.wr…, 18-racconto.css) ha colori suoi, uguali nei due temi */
    if (/\.wr/.test(sel)) return m;
    const D = corpo.split(';'), val = (p) => { const d = D.filter((x) => new RegExp('^\\s*' + p + '\\s*:', 'i').test(x)).pop(); return d ? d.slice(d.indexOf(':') + 1) : ''; };
    /* bottone pieno con la scritta bianca nella stessa regola: resta com'è, se il bianco si legge */
    const bg = (val('background') || val('background-color')).match(TOKEN), tx = val('color').match(TOKEN), pieno = bg && tx && !/var\(/.test(val('color')) && bg.every((x) => { if (/var\(/.test(x)) return false; const c = parse(x); return c[3] > 0.999 && toLch(c)[1] > 0.1 && 1.05 / (lum(c) + 0.05) >= 3; }) && lum(parse(tx[0])) > 0.85;
    const clip = /background-clip\s*:\s*text/i.test(corpo), bottone = /var\(--btn\)/.test(val('background') + val('background-color'));
    return sel + '{' + D.map((d) => {
      const i = d.indexOf(':'); if (i < 0) return d;
      const p = d.slice(0, i).trim().toLowerCase(); let v = d.slice(i + 1), f = ruolo(p);
      if (p === '--field') return d.slice(0, i + 1) + 'color-mix(in srgb,var(--tinta) 6%,rgba(255,255,255,.62))'; /* campi e grafici: quasi bianchi */
      if (p === 'color-scheme') return d.slice(0, i + 1) + v.replace(/dark/g, 'light');
      if (!f || (pieno && (/^background/.test(p) || f === testo)) || (bottone && f === testo)) return d;
      if (clip && f === sfondo) f = testo;
      v = v.replace(TOKEN, (t) => (/var\(/.test(t) ? t : f(parse(t), sel)));
      if (f === testo || f === riempi) v = v.replace(/^\s+/, '').replace(/^(var|color-mix)\(.*$/, scurisci);
      return d.slice(0, i + 1) + v;
    }).join(';') + '}';
  });
  css = css.replace(/§(\d+)§/g, (_, n) => via[+n]);
  return '/* Generato da strumenti/costruisci.mjs a partire da sorgenti/stili: non modificare qui. Ritocchi a mano in sorgenti/tema-chiaro-ritocchi.css */\n' + css.replace(/\n{2,}/g, '\n').trim() + '\n' + ritocchi.trim() + '\n/* fine del tema chiaro */\n';
}
export const impronta = (t) => createHash('sha256').update(t).digest('hex').slice(0, 10);
