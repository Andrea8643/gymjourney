/* ===================== medaglie dei traguardi =====================
   Un solo disegno ovunque: Profilo, collezione, dettaglio, sfide e feste. La forma dice «medaglia»; l'icona è a tratti, come tutte le
   altre dell'app, e dice che cosa si conta; il colore è quello che quel dato ha già (diario arancio e verde, palestra viola, passi
   azzurri, peso blu, macro con i loro); in basso c'è il numero da raggiungere. Finché manca qualcosa la medaglia è vuota e il suo
   contorno si riempie. Niente sfumature con un nome (id): due disegni uguali nella stessa pagina si confonderebbero. */
(function (root) {
'use strict';
var D = {
  streak: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.4-5 .4 1.5 1.1 2.3 2.1 2.6C11.4 8 11 5.6 12 3z',
  diary: 'M7.5 4H18v16H7.5A2.5 2.5 0 0 1 5 17.500v-11A2.500 2.500 0 0 1 7.500 4zM9 11.800l2.200 2.200 3.800-4.200',
  weekend: 'M6 6h12a2 2 0 0 1 2 2v9.500a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM4 10.500h16M8.500 4v3.500M15.500 4v3.500M13 15h4',
  note: 'M4.500 19.500l1-4.200L16 4.800a1.900 1.900 0 0 1 2.700 0l.5.5a1.900 1.900 0 0 1 0 2.700L8.700 18.500zM14 7l3 3',
  macro: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 12V4M12 12l6.900 4M12 12l-6.900 4',
  balanced: 'M12 4v16M8 20h8M5 7.500h14M5 7.500l-2.400 5.800a2.600 2.600 0 0 0 4.800 0zM19 7.500l-2.400 5.800a2.600 2.600 0 0 0 4.800 0z',
  protein: 'M12 3.800c3.500 0 6.200 4.700 6.200 8.900a6.200 6.200 0 0 1-12.400 0c0-4.200 2.700-8.900 6.200-8.900zM12 10.600a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  carbs: 'M12 21V9.500M12 9c-2-1-3-3-3-5.200 2 .5 3 2.600 3 5.200zM12 9c2-1 3-3 3-5.200-2 .5-3 2.600-3 5.200zM12 14.200c-2.700 0-4.600-1.400-5.200-3.700 2.700-.2 4.800 1.200 5.200 3.700zM12 14.200c2.700 0 4.600-1.400 5.200-3.700-2.700-.2-4.800 1.200-5.200 3.700zM12 19c-2.700 0-4.600-1.400-5.200-3.700 2.700-.2 4.800 1.200 5.200 3.700zM12 19c2.700 0 4.600-1.400 5.200-3.700-2.700-.2-4.800 1.200-5.200 3.700z',
  fat: 'M12 3.500c3.500 4.200 6.100 7.300 6.100 10.700a6.100 6.100 0 0 1-12.200 0c0-3.400 2.600-6.500 6.100-10.700zM9.300 14.700a2.900 2.900 0 0 0 2.500 2.700',
  fiber: 'M5 19c0-9 5-14 15-14 0 10-5 15-14 14M5 19.500c2.500-4.700 5.500-7.300 10-9.300',
  sleep: 'M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z',
  rest: 'M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z',
  steps: 'M8 3c2 0 3 2.500 3 5s-1 4-3 4-3-1.500-3-4 1-5 3-5zM6 15h4v2a2 2 0 0 1-4 0zM16 7c2 0 3 2.500 3 5s-1 4-3 4-3-1.500-3-4 1-5 3-5zM14 19h4v.5a2 2 0 0 1-4 0z',
  workouts: 'M6.500 6.500v11M17.500 6.500v11M3.200 9.200v5.600M20.800 9.200v5.600M6.500 12h11',
  weight: 'M7.500 4h9A3.500 3.500 0 0 1 20 7.500v9a3.500 3.500 0 0 1-3.500 3.500h-9A3.500 3.500 0 0 1 4 16.500v-9A3.500 3.500 0 0 1 7.500 4zM8.300 10.800a4.700 4.700 0 0 1 7.400 0M12 10.500l1.700-2.200',
  recipe: 'M4 11h16M5.500 11v5.500a3 3 0 0 0 3 3h7a3 3 0 0 0 3-3V11M9 7.700c0-1.200 1-1.500 1-2.900M14 7.700c0-1.200 1-1.500 1-2.900',
  recipes: 'M12 6.500C10.400 5.200 8 4.600 4.500 4.800v13c3.500-.2 5.900.4 7.500 1.700 1.600-1.300 4-1.900 7.500-1.700v-13C16 4.600 13.600 5.200 12 6.500zM12 6.500v13',
  /* le coppe della sfida: una per tema */
  tema_weekend: 'M12 8.200a3.800 3.800 0 1 1 0 7.600 3.800 3.800 0 0 1 0-7.600zM12 3v2.200M12 18.800V21M3 12h2.200M18.800 12H21M5.600 5.600l1.600 1.600M16.800 16.800l1.600 1.600M18.400 5.600l-1.600 1.600M7.200 16.800l-1.600 1.600',
  tema_centro: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 12h.01',
  tema_tutto: 'M7.500 5h9L20.500 10 12 20 3.500 10zM3.500 10h17M9.200 10 12 19.500 14.800 10 12 5z',
  tema_stella: 'M13 3 5.500 13.500H11L10 21l8-11h-5.600z',
  /* i titoli da mostrare nelle sfide */
  first: 'M6 21V4M6 4.500h12l-2.300 4 2.300 4H6',
  rhythm: 'M3 12.500h3.200L9 6l3.600 12 2.900-8 1.600 2.500H21',
  week: 'M12 3.700l2.500 5.200 5.700.8-4.100 4 1 5.600-5.100-2.700-5.100 2.700 1-5.600-4.100-4 5.700-.8z',
  fortnight: 'M13 3 5.500 13.500H11L10 21l8-11h-5.600z',
  month: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5.500H4.700c0 3 1.300 4.700 3.700 5.100M16 5.500h3.300c0 3-1.300 4.700-3.700 5.100M12 13v3.500M8.500 20h7M9.700 20c0-2 .8-3.500 2.300-3.500s2.300 1.500 2.300 3.500',
  comeback: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300M19.500 4v4.200h-4.200',
  team: 'M9 11.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM3 19c.6-3.200 2.900-5 6-5s5.400 1.800 6 5M16 11.300a2.800 2.800 0 1 0-1-5.400M17.200 14.200c2 .5 3.300 2 3.800 4.400'
};
/* famiglia: [colore, colore dell'icona, che cosa si conta, una, tante, una riga in più] */
var F = {
  streak: ['#FF9F0A', '#2B1700', 'Giorni di diario completo, di fila', 'giorno', 'giorni', 'Vale la tua serie più lunga.'],
  diary: ['#30D158', '#062A12', 'Giorni di diario completo, in tutto', 'giorno', 'giorni', 'Anche non uno dopo l’altro.'],
  weekend: ['#FF9F0A', '#2B1700', 'Sabati e domeniche con il diario completo', 'giorno', 'giorni', ''],
  note: ['#B4BEFF', '#171A38', 'Giorni con una nota', 'giorno', 'giorni', 'Le note le leggi solo tu.'],
  macro: ['#30D158', '#062A12', 'Giorni con tutti e tre i macro scritti', 'giorno', 'giorni', ''],
  balanced: ['#30D158', '#062A12', 'Giorni con tutti e tre i macro giusti', 'giorno', 'giorni', 'Giusto vuol dire entro il 10% dal tuo obiettivo.'],
  protein: ['#A6FF00', '#1C2B00', 'Giorni con le proteine giuste', 'giorno', 'giorni', 'Entro il 10% dal tuo obiettivo.'],
  carbs: ['#FFB340', '#2B1700', 'Giorni con i carboidrati giusti', 'giorno', 'giorni', 'Entro il 10% dal tuo obiettivo.'],
  fat: ['#BF5AF2', '#FFFFFF', 'Giorni con i grassi giusti', 'giorno', 'giorni', 'Entro il 10% dal tuo obiettivo.'],
  fiber: ['#7BD85A', '#11290A', 'Giorni con le fibre scritte', 'giorno', 'giorni', 'Conta scriverle, non mangiarne di più.'],
  workouts: ['#A578FF', '#FFFFFF', 'Sedute in palestra', 'seduta', 'sedute', ''],
  steps: ['#1FD6F5', '#00272F', 'Giorni con i passi scritti', 'giorno', 'giorni', 'Conta scriverli, non farne tanti.'],
  rest: ['#7D7AFF', '#FFFFFF', 'Giorni di riposo segnati', 'giorno', 'giorni', ''],
  sleep: ['#7D7AFF', '#FFFFFF', 'Notti scritte', 'notte', 'notti', ''],
  weight: ['#2E96FF', '#FFFFFF', 'Giorni con il peso scritto', 'giorno', 'giorni', 'Conta pesarsi, non il numero.'],
  recipe: ['#FFAE52', '#2B1700', 'Giorni con una tua ricetta', 'giorno', 'giorni', ''],
  recipes: ['#FFAE52', '#2B1700', 'Ricette diverse finite nel diario', 'ricetta', 'ricette', ''],
  tema_weekend: ['#FFC21A', '#2E2500'], tema_passi: ['#1FD6F5', '#00272F'], tema_centro: ['#FF6B6B', '#3A0505'], tema_tutto: ['#5AA9FF', '#04203F'], tema_palestra: ['#A578FF', '#FFFFFF'], tema_diario: ['#30D158', '#062A12'], tema_stella: ['#FF6FB5', '#3A0628'], tema_fila: ['#FF8F4F', '#331200']
};
D.tema_passi = D.steps; D.tema_palestra = D.workouts; D.tema_diario = D.diary; D.tema_fila = D.streak;
var GRUPPI = [['Diario', ['streak', 'diary', 'weekend', 'note']], ['Palestra, passi e peso', ['workouts', 'steps', 'weight', 'rest', 'sleep']], ['Alimentazione', ['macro', 'balanced', 'protein', 'carbs', 'fat', 'fiber']], ['Ricette', ['recipe', 'recipes']]];
var ORO = ['#FFD60A', '#2E2500'];
function chi(x) { return String(x && x.id || '').split('-')[0]; }
function fam(x) { return x && x.reward ? ORO : F[chi(x)] || ORO; }
function esagono(r) { var p = []; for (var i = 0; i < 6; i++) { var a = (60 * i - 90) * Math.PI / 180; p.push((32 + r * Math.cos(a)).toFixed(1) + ' ' + (32 + r * Math.sin(a)).toFixed(1)); } return 'M' + p.join('L') + 'Z'; }
function tono(c, con, q) { var n = parseInt(c.slice(1), 16), m = parseInt(con.slice(1), 16), v = [16, 8, 0].map(function (s) { return Math.round((n >> s & 255) * (1 - q) + (m >> s & 255) * q); }); return '#' + v.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
var FUORI = esagono(26), DENTRO = esagono(19.5), GIRO = esagono(27.5);
/* o.size: 'lg' nel dettaglio, 'sm' negli avvisi; o.muta: senza numero */
function coin(x, o) {
  o = o || {}; var on = !!(x && x.done), f = fam(x), c = f[0], d = D[chi(x)] || D.week, q = x && x.goal ? Math.max(0, Math.min(1, (x.current || 0) / x.goal)) : 0, n = o.muta || !x || !x.goal || x.reward && !x.at ? '' : String(x.goal), w = 12 + n.length * 7.4;
  var ico = function (col) { return '<g transform="translate(32 ' + (n ? 30 : 32) + ') scale(1.12) translate(-12 -12)" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></g>'; };
  var num = n ? '<rect class="mz-p" x="' + (32 - w / 2).toFixed(1) + '" y="48" width="' + w.toFixed(1) + '" height="18" rx="9"/><text class="mz-n" x="32" y="61.300" text-anchor="middle">' + n + '</text>' : '';
  var s = on
    ? '<path d="' + FUORI + '" fill="' + tono(c, '#0E1018', 0.34) + '" stroke="' + tono(c, '#0E1018', 0.34) + '" stroke-width="7" stroke-linejoin="round"/><path d="' + DENTRO + '" fill="' + c + '" stroke="' + c + '" stroke-width="8" stroke-linejoin="round"/><path d="M12.500 24.500V22.300L31 11.600" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>' + ico(f[1])
    : '<path class="mz-v" d="' + FUORI + '" stroke-width="7" stroke-linejoin="round"/><path class="mz-t" d="' + GIRO + '" fill="none" stroke-width="3.400" stroke-linejoin="round"/>' + (q > 0 ? '<path d="' + GIRO + '" fill="none" stroke="' + c + '" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round" pathLength="100" stroke-dasharray="' + Math.max(1, Math.round(q * 100)) + ' 200"/>' : '') + ico('var(--mz-i)');
  return '<span class="mz ' + (on ? 'is-on' : 'is-off') + (o.size ? ' mz-' + o.size : '') + '" style="--c:' + c + '" aria-hidden="true"><svg viewBox="0 0 64 68">' + s + num + '</svg></span>';
}
root.GJBadge = { coin: coin, chi: chi, F: F, GRUPPI: GRUPPI, color: function (x) { return fam(x)[0]; } };
})(typeof window !== 'undefined' ? window : this);
