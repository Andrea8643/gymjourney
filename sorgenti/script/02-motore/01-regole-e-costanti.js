
/* GymJourney · motore di calcolo v2 (sorgenti in sorgenti/script/02-motore/, ricomposti da strumenti/costruisci.mjs) */
(function (root) {
'use strict';
/* ===== GymJourney · motore di calcolo, versione 2 =====
   Funzioni pure: nessun accesso alla pagina, all'archivio o all'orologio. Ogni calcolo riceve i dati (D) e la data
   «asOf» e usa soltanto ciò che era disponibile fino a quel giorno. Le date sono giorni del calendario dell'utente
   ('AAAA-MM-GG'); l'aritmetica usa UTC, così cambio dell'ora, fine mese e fine anno non duplicano né saltano giorni. */
var M = { V: '2.8.1-margine-chiaro' };

/* ---------- date ---------- */
function pad2(n) { return (n < 10 ? '0' : '') + n; }
var dMemo = new Map();
function dParse(s) { var v = dMemo.get(s); if (v !== undefined) return v; v = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); if (dMemo.size > 8000) dMemo.clear(); dMemo.set(s, v); return v; }
function dFmt(ms) { var x = new Date(ms); return x.getUTCFullYear() + '-' + pad2(x.getUTCMonth() + 1) + '-' + pad2(x.getUTCDate()); }
function dAdd(s, n) { return dFmt(dParse(s) + n * 86400000); }
function dDiff(a, b) { return Math.round((dParse(b) - dParse(a)) / 86400000); }
/* giorno della settimana: 0 = lunedì … 6 = domenica */
function dWd(s) { return (new Date(dParse(s)).getUTCDay() + 6) % 7; }
function dWeekStart(s) { return dAdd(s, -dWd(s)); }
function dValid(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dFmt(dParse(s)) === s; }
function dRange(a, b) { var out = []; if (!a || !b || a > b) return out; for (var d = a; d <= b; d = dAdd(d, 1)) out.push(d); return out; }
M.date = { add: dAdd, diff: dDiff, wd: dWd, weekStart: dWeekStart, valid: dValid, range: dRange, parse: dParse, fmt: dFmt };

/* ---------- numeri ---------- */
function isNum(x) { return typeof x === 'number' && isFinite(x); }
function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
function avg(a) { return a.length ? sum(a) / a.length : null; }
function median(a) {
  if (!a.length) return null;
  var b = a.slice().sort(function (x, y) { return x - y; }), h = b.length >> 1;
  return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
}
function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }
function r(x, n) { var p = Math.pow(10, n || 0); return Math.round(x * p) / p; }
/* numeri nei messaggi per le persone: virgola per i decimali, punto per le migliaia (13.500 kcal, 2,5%) */
function nf(x, n) {
  if (!isNum(x)) return String(x);
  var v = r(x, n), neg = v < 0, s = Math.abs(v).toFixed(n || 0).split('.'), i = s[0];
  if (i.length > 3) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + i + (s[1] && +s[1] ? ',' + s[1].replace(/0+$/, '') : '');
}
M.nf = nf;
var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
/* date nei messaggi: «4 gennaio 2027», non «2027-01-04» */
function dIt(s) { if (!dValid(s)) return String(s); var g = +s.slice(8, 10); return (g === 1 ? '1°' : g) + ' ' + MESI[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); }
M.date.it = dIt;
/* «del 3 ottobre», «dell'8 ottobre», «dell'11 ottobre» */
function delIt(s) { var g = dValid(s) ? +s.slice(8, 10) : 0; return (g === 8 || g === 11 ? 'dell\'' : 'del ') + dIt(s); }
function artIt(pre, s) { var g = dValid(s) ? +s.slice(8, 10) : 0; return pre + (g === 8 || g === 11 ? 'l\'' : ' ') + dIt(s); }
M.date.delIt = delIt;
function sd(a) { if (a.length < 2) return null; var m = avg(a), s = 0; a.forEach(function (x) { s += (x - m) * (x - m); }); return Math.sqrt(s / (a.length - 1)); }
/* retta robusta di Theil–Sen: pendenza = mediana delle pendenze fra tutte le coppie; poco sensibile a una pesata storta */
function theilSen(pts) {
  var n = pts.length; if (n < 2) return null;
  var sl = [];
  for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) if (pts[j].x !== pts[i].x) sl.push((pts[j].y - pts[i].y) / (pts[j].x - pts[i].x));
  if (!sl.length) return null;
  var b = median(sl), a = median(pts.map(function (p) { return p.y - b * p.x; }));
  var mx = avg(pts.map(function (p) { return p.x; })), sxx = 0, sse = 0;
  pts.forEach(function (p) { sxx += (p.x - mx) * (p.x - mx); var e = p.y - (a + b * p.x); sse += e * e; });
  var s = Math.sqrt(sse / Math.max(1, n - 2));
  /* errore della pendenza: formula dei minimi quadrati applicata ai residui della retta robusta (approssimazione dichiarata) */
  return { a: a, b: b, n: n, sxx: sxx, s: s, seB: sxx > 0 ? s / Math.sqrt(sxx) : null };
}
/* generatore pseudo-casuale con seme fisso, per prove riproducibili */
function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
M.num = { avg: avg, median: median, sum: sum, clamp: clamp, r: r, sd: sd, theilSen: theilSen, rng: rng, isNum: isNum };

/* copia profonda di dati semplici (niente funzioni) */
function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
M.clone = clone;

/* ---------- registro delle formule, dei coefficienti e delle assunzioni ----------
   tipo: 'scientifico' (coefficiente pubblicato), 'convenzione' (approssimazione d'uso comune), 'ingegneria' (scelta del
   prodotto, motivata e provata, non una legge fisiologica), 'prodotto' (vincolo del prodotto, non una soglia di sicurezza). */
var SRC = {
  mifflin: 'Mifflin MD, St Jeor ST et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 1990;51:241-247.',
  frankenfield: 'Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. J Am Diet Assoc 2005;105:775-789.',
  hall: 'Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. Lancet 2011;378:826-837.',
  sagayama: 'Sagayama H et al. Measurement of body composition in response to a short period of overfeeding. J Physiol Anthropol 2014;33:29.',
  foo: 'Foo WL et al. A short-term low-fiber diet reduces body mass in healthy young men: implications for weight-sensitive sports. Int J Sport Nutr Exerc Metab 2022;32:256-264.',
  fernandez: 'Fernández-Elías VE et al. Relationship between muscle water and glycogen recovery after prolonged exercise in the heat in humans. Eur J Appl Physiol 2015;115:1919-1926.',
  niddk: 'NIDDK Body Weight Planner: strumento per adulti, basato sul modello di Hall; non adatto a gravidanza, minori e condizioni mediche particolari.',
  lichtman: 'Lichtman SW et al. Discrepancy between self-reported and actual caloric intake and exercise in obese subjects. N Engl J Med 1992;327:1893-1898.',
  issn: 'Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports Nutr 2017;14:20.',
  dri: 'Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids (AMDR). 2005.',
  ioc: 'Mountjoy M et al. 2023 IOC consensus statement on Relative Energy Deficiency in Sport (REDs). Br J Sports Med 2023;57:1073-1097.',
  ods: 'NIH Office of Dietary Supplements. Dietary Supplements for Exercise and Athletic Performance (scheda per professionisti).',
  compendium: 'Herrmann SD et al. 2024 Adult Compendium of Physical Activities. J Sport Health Sci 2024;13:6-12 (pacompendium.com).',
  acsm: 'American College of Sports Medicine. ACSM\'s Guidelines for Exercise Testing and Prescription, equazioni metaboliche del cammino e della corsa.',
  westerterp: 'Westerterp KR. Diet induced thermogenesis. Nutr Metab 2004;1:5.',
  who: 'OMS: classificazione del BMI negli adulti (sottopeso sotto 18,5 kg/m²).',
  tudorlocke: 'Tudor-Locke C, Bassett DR Jr. How many steps/day are enough? Preliminary pedometer indices for public health. Sports Med 2004;34:1-8.',
  ue1169: 'Regolamento (UE) n. 1169/2011 relativo alla fornitura di informazioni sugli alimenti ai consumatori, allegato XIV: coefficienti di conversione per il calcolo dell\'energia.'
};
var REG = [
  { id: 'rmr', nome: 'Dispendio a riposo stimato (Mifflin–St Jeor)', formula: '10 × peso (kg) + 6,25 × altezza (cm) − 5 × età + 5 (uomo) oppure − 161 (donna)', unita: 'kcal/giorno', tipo: 'scientifico', fonte: SRC.mifflin, popolazione: 'adulti sani 19–78 anni, normopeso e obesi', misura: 'stima il dispendio a riposo, non il consumo totale', ipotesi: 'richiede sesso, età, altezza e peso; senza il sesso il motore non la usa' },
  { id: 'rmr_err', nome: 'Errore atteso della stima a riposo', valore: 0.10, unita: 'frazione', tipo: 'scientifico', fonte: SRC.frankenfield, misura: 'nella revisione l\'equazione stava entro ±10% dal valore misurato nella maggioranza dei soggetti, con errori più grandi per alcuni', ipotesi: 'la formula riguarda il riposo; per il consumo totale uso una prior ingegneristica più ampia (13%), perché passi, lavoro, palestra e precisione del diario aggiungono altri errori; nelle prove con utenti simulati contiene la data vera 8 volte su 10 già dalla prima settimana' },
  { id: 'base', nome: 'Attività quotidiana non rappresentata dai passi', valore: 0.15, unita: '× dispendio a riposo', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'postura, piccoli movimenti, faccende senza passi', ipotesi: 'valore iniziale; la calibrazione sul diario corregge l\'insieme, non questa voce da sola' },
  { id: 'tef', nome: 'Termogenesi della digestione', valore: 0.10, unita: '× calorie mangiate', tipo: 'convenzione', fonte: SRC.westerterp, misura: 'media di popolazione circa 10% dell\'energia ingerita', ipotesi: 'stessa percentuale in stima iniziale, calibrazione e scenari; nessun coefficiente per singolo macro, così proteine in più non aumentano da sole il consumo e le calorie suggerite' },
  { id: 'passo', nome: 'Lunghezza del passo', valore: 0.415, unita: '× altezza', tipo: 'convenzione', fonte: 'regola d\'uso comune dei contapassi', misura: 'non misurata: andatura, terreno e pendenza non si conoscono dal solo conteggio', ipotesi: 'cammino in piano' },
  { id: 'cammino', nome: 'Costo netto del cammino', valore: 0.5, unita: 'kcal per kg per km', tipo: 'convenzione', fonte: SRC.acsm, misura: 'componente orizzontale 0,1 mL O₂/kg/m × 5 kcal per litro di O₂', ipotesi: 'cammino in piano a 50–100 m/min; non tratto i passi come corsa o salita' },
  { id: 'corsa', nome: 'Costo netto della corsa', valore: 1.0, unita: 'kcal per kg per km', tipo: 'convenzione', fonte: SRC.acsm, misura: '0,2 mL O₂/kg/m × 5 kcal per litro', ipotesi: 'solo sopra 8 km/h con durata e distanza note' },
  { id: 'met', nome: 'Attività di palestra e fuori palestra', unita: 'MET', tipo: 'convenzione', fonte: SRC.compendium, misura: 'valori convenzionali per tipo di attività, non il consumo del singolo', ipotesi: 'uso MET − 1 (netti), perché il riposo è già contato' },
  { id: 'forza', nome: 'Allenamento con i pesi', valore: 3.5, unita: 'MET (02054)', tipo: 'convenzione', fonte: SRC.compendium, misura: '«multiple exercises, 8–15 reps at varied resistance», pause comprese', ipotesi: 'intervallo d\'incertezza da 3,0 (02056) a 6,0 MET (02050); niente calorie dal tonnellaggio né dall\'e1RM' },
  { id: 'rho', nome: 'Energia per kg di variazione di peso', valore: [7700, 6300], unita: 'kcal/kg (perdita, aumento)', tipo: 'convenzione', fonte: SRC.hall, misura: 'perdendo peso con allenamento e proteine adeguate si perde soprattutto grasso: 7.700 kcal/kg. In surplus con allenamento circa un terzo del peso preso è massa magra (circa 1.800 kcal/kg con la sua acqua), il resto grasso: 6.300 kcal/kg', ipotesi: 'la composizione reale varia da persona a persona: il calcolo è rifatto con 5.000 e 9.400 kcal/kg (circa 4.100 e 7.700 in aumento) e l\'incertezza entra nel margine e nelle date' },
  { id: 'apprendimento', nome: 'Data di arrivo con il piano seguito', valore: 240, unita: 'percorsi simulati', tipo: 'ingegneria', fonte: 'scelta del prodotto, verificata con utenti simulati', misura: 'la data è il calcolo giorno per giorno con le calorie del piano e le sue revisioni settimanali. Il margine viene da 240 percorsi in cui consumo, peso di partenza, energia per kg e oscillazioni della bilancia variano entro le incertezze di oggi: contiene l\'arrivo 8 volte su 10. Un errore del mantenimento pesa solo finché le pesate non lo rivelano; con calorie fisse resta per tutto il percorso e il margine è più largo. Nelle prime settimane il margine dei piani che si correggono è allargato fino al 25%, quanto serve nelle prove', ipotesi: 'l\'utente segue il piano ogni giorno e, se le calorie le calcola l\'app, accetta gli aggiornamenti settimanali' },
  { id: 'data_tenuta', nome: 'Data tenuta dal piano', valore: [30, 100], unita: '% del ritmo, kcal al giorno', tipo: 'prodotto', fonte: 'scelta del prodotto, verificata con utenti simulati', popolazione: 'piani automatici in cut e surplus con un peso obiettivo', misura: 'il ritmo scelto fissa la data; ogni revisione ricalcola le calorie da kg e giorni che mancano. Possono allontanarsi da quelle del ritmo scelto al massimo del 30%, o di 100 kcal se è di più; oltre, la data si sposta. Quando al ritmo scelto mancano meno di 10 giorni le calorie restano ferme fino alla data; se passa senza arrivo, le revisioni ripartono', ipotesi: 'cambiare obiettivo o ritmo fa ripartire una data nuova' },
  { id: 'bilancia', nome: 'Oscillazione personale della bilancia', valore: 0.4, unita: 'kg al giorno (valore iniziale)', tipo: 'ingegneria', fonte: 'massima verosimiglianza sulle tue pesate, con un\'ipotesi iniziale (scelta del prodotto)', popolazione: 'tutti gli utenti con almeno 6 pesate', misura: 'quanto il tuo peso si muove da un giorno all\'altro per acqua, sale e intestino, fra 0,16 e 0,95 kg: con una bilancia stabile il consumo diventa preciso prima, con una che oscilla molto il margine resta onesto', ipotesi: 'le pesate fatte in una pausa del diario non la cambiano' },
  { id: 'errore_diario', nome: 'Errore casuale del diario', valore: 300, unita: 'kcal per giorno', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'componente casuale dell’incertezza; si aggiungono autocorrelazione delle pesate, sensibilità energetica, discordanza delle finestre e pavimento di 75 kcal o 4%', ipotesi: 'riguarda solo l\'errore casuale; l\'errore sistematico non è separabile (vedi limite di identificazione)' },
  { id: 'identif', nome: 'Limite di identificazione', tipo: 'scientifico', fonte: SRC.lichtman, misura: 'calorie scritte e peso non separano introito reale e consumo reale', ipotesi: 'se mancano sempre 300 kcal al diario, il consumo ricostruito tende a essere più basso di circa 300 kcal, non più alto' },
  { id: 'finestra', nome: 'Filtro del bilancio energetico', tipo: 'ingegneria', fonte: 'filtro di Kalman sul bilancio energetico (scelta del prodotto)', misura: 'usa tutte le calorie e le pesate dall\'inizio della stima adattiva, e anche quelle registrate prima del primo piano (fino a 120 giorni, senza superare buchi di 14 giorni); il fattore personale può cambiare lentamente (0,35% al giorno), così i dati recenti contano di più. Diventa operativo con almeno 6 pesate su 13 giorni', ipotesi: 'l\'acqua di oggi somiglia a quella di ieri; il tessuto cambia solo con il bilancio fra calorie e consumo' },
  { id: 'rappr', nome: 'Giornate mancanti o incomplete', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'una giornata non completa entra con la mediana delle ultime 4 settimane e un\'incertezza più che doppia (±700 kcal invece di ±300): non blocca il calcolo, ma conta meno', ipotesi: 'le giornate non registrate somigliano alle altre; più sono, meno la stima si stringe' },
  { id: 'revisione', nome: 'Frequenza e passo delle revisioni', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'mantenimento aggiornato ogni giorno, a ogni pesata; calorie del piano rivalutate ogni 7 giorni e cambiate quando la differenza supera il 15% del deficit o surplus in corso (fra 20 e 50 kcal; in mantenimento 20) e anche metà dell\'incertezza attuale del mantenimento; i macro automatici seguono le calorie e da soli non fanno partire una revisione; al massimo 150 kcal per revisione, tranne quando il piano in vigore va nella direzione sbagliata (un cut che non è più un deficit)', ipotesi: 'in un surplus piccolo anche 40 kcal sono una parte importante: la soglia segue la fase. Le oscillazioni di qualche pesata non spostano il piano; un errore grande si corregge in più settimane. Ogni giornata e ogni pesata entrano una volta sola nel calcolo' },
  { id: 'limite_k', nome: 'Fattore di calibrazione plausibile', valore: [0.4, 2.5], tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'limiti ingegneristici ampi per incompatibilità estreme; non una misura fisiologica né un vincolo vicino alla stima teorica', ipotesi: 'il valore non troncato resta visibile nei dettagli' },
  { id: 'transizione', nome: 'Transizioni', unita: 'giorni', tipo: 'ingegneria', fonte: 'scelta del prodotto, basata sui tempi tipici di riequilibrio di glicogeno e acqua', misura: 'inizio del percorso 14 giorni (circa 0,7 kg attorno allo spostamento atteso); cambio di fase 14 giorni (circa 1,2 kg); creatina con carico 7 giorni, senza carico o alla sospensione 28 giorni (circa 1,5 kg); malattia: durata più 7 giorni. In questi giorni il peso si può spostare senza che lo spostamento venga contato come grasso. Dopo un cambio di fase, dal decimo giorno e per sei settimane, anche il consumo può cambiare più del solito (adattamento che rientra, movimento spontaneo), tanto più quanto erano grandi il deficit o il surplus prima e dopo il cambio; questa incertezza entra nel margine fin dal giorno del cambio. Un cambio di lavoro o di routine rende il fattore personale meno certo finché non arrivano dati nuovi', ipotesi: 'nessuna massa d\'acqua sottratta in automatico: il calcolo non si ferma, attribuisce lo sbalzo all\'acqua finché i dati non dicono altro' },
  { id: 'outlier', nome: 'Controllo di plausibilità delle pesate', valore: 0.045, unita: 'frazione della mediana delle vicine (almeno 2 kg)', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'le oscillazioni normali crescono con il peso (3 kg a 65 kg, 4,5 kg a 100 kg); controllo, non legge del corpo umano: la pesata resta e si può confermare', ipotesi: 'vicine = 7 giorni prima e dopo, solo fino alla data di calcolo; con meno di 3 vicine, nei primi 14 giorni del piano, confronto con il peso di partenza del profilo; altrimenti con le ultime 3 pesate accettate degli ultimi 60 giorni, con 0,15 kg di margine in più per ogni giorno passato (chi si pesa una volta a settimana, il rientro da una pausa)' },
  { id: 'tendenza', nome: 'Tendenza del peso', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'con la stima adattiva del consumo, il peso stimato dal filtro del bilancio energetico appena ci sono pesate (stesso numero in tutta l\'app; all\'inizio del percorso e a ogni cambio di fase tiene conto del glicogeno atteso); con un consumo manuale fisso, retta robusta (Theil–Sen) sulle pesate degli ultimi 14 giorni fino alla data, con meno di 4 pesate mediana degli ultimi 7 giorni. Il riferimento per leggere la pesata di un giorno è il peso del giorno prima più l\'effetto delle sue calorie, se la giornata è completa', ipotesi: 'confrontata con ultima pesata e media semplice nella validazione' },
  { id: 'fascia', nome: 'Fascia di mantenimento', valore: 1.0, unita: 'kg', tipo: 'prodotto', fonte: 'vincolo del prodotto', misura: 'un obiettivo entro la fascia non genera un deficit automatico', ipotesi: 'modificabile nel profilo' },
  { id: 'giorni_margine', nome: 'Margine dei giorni non bloccati nella settimana', valore: 0.2, unita: 'frazione dell\'obiettivo del giorno', tipo: 'prodotto', fonte: 'vincolo del prodotto', popolazione: 'tutti i piani con giorni a calorie fissate', misura: 'quando fissi le calorie di alcuni giorni, gli altri si spostano al massimo del 20% rispetto al loro obiettivo normale; se non basta, la settimana è «in conflitto» e nessun giorno viene tagliato oltre', ipotesi: 'non è una soglia di sicurezza: evita di caricare tutta la differenza su pochi giorni' },
  { id: 'sotto_riposo', nome: 'Calorie sotto il consumo a riposo', valore: 800, unita: 'kcal al giorno', tipo: 'prodotto', fonte: 'scelta del prodotto', misura: 'nessun limite di ritmo: il calcolo usa le calorie, la data, il ritmo o il deficit che scegli, anche sotto il consumo a riposo stimato, e lo dice con una nota. Quando le calorie le calcola l\'app, da sola non scende sotto 800 kcal: se servirebbe meno, la data si sposta. Le calorie scritte da te valgono così come sono', ipotesi: 'una nota è un\'informazione, non un consiglio' },
  { id: 'ambito', nome: 'Ambito del piano automatico', tipo: 'prodotto', fonte: SRC.niddk + ' ' + SRC.who, misura: 'adulti dai 18 anni, senza gravidanza o allattamento, senza disturbi alimentari dichiarati, senza condizioni o terapie che cambiano liquidi, appetito o metabolismo, BMI non sotto 18,5', ipotesi: 'fuori ambito restano diario, registrazione e piano manuale o professionale' },
  { id: 'livello', nome: 'Incertezza del livello della tendenza', valore: [0.2, 0.6], unita: 'kg', tipo: 'ingegneria', fonte: 'scelta del prodotto', popolazione: 'chi si pesa con una bilancia domestica', misura: 'con la retta: dispersione delle pesate attorno alla retta, portata al giorno di oggi (errore standard del livello), almeno 0,2 kg; con la mediana di 3 o più pesate: la loro dispersione ÷ √n, almeno 0,2 kg; con una o due pesate: 0,6 kg', ipotesi: 'acqua, sale, intestino e orario spostano la bilancia di alcuni etti da un giorno all\'altro; le previsioni partono da un livello incerto, non da un numero esatto' },
  { id: 'adattamento', nome: 'Adattamento del consumo alle calorie', valore: [14, 14], unita: '% della differenza di calorie, giorni', tipo: 'scientifico', fonte: SRC.hall, misura: 'mangiando meno del proprio consumo il corpo spende un po\' meno anche a parità di peso, mangiando di più spende un po\' di più: circa il 14% della differenza, raggiunto in un paio di settimane', ipotesi: 'è un valore medio: quanto cambia davvero il tuo consumo lo dicono le pesate' },
  { id: 'orizzonte', nome: 'Orizzonte delle previsioni', valore: 84, unita: 'giorni', tipo: 'ingegneria', fonte: 'scelta del prodotto', misura: 'con calorie fisse, oltre 12 settimane la data è solo indicativa; con il piano che si corregge vale il suo margine', ipotesi: 'la data è cercata fino a 3 anni' },
  { id: 'macro_pol_allenamento', nome: 'Politica macro «chi si allena»', tipo: 'scientifico', fonte: SRC.issn + ' ' + SRC.dri, popolazione: 'adulti sani che si allenano', misura: 'proteine 1,4–2,0 g/kg (ISSN); grassi 20–35% dell\'energia (AMDR); carboidrati: il resto, senza un intervallo da fonte', ipotesi: 'non è un minimo valido per tutti; i valori bloccati dall\'utente restano anche fuori intervallo, segnalati' },
  { id: 'macro_pol_generale', nome: 'Politica macro «adulti, intervalli generali»', tipo: 'scientifico', fonte: SRC.dri, popolazione: 'adulti della popolazione generale', misura: 'proteine 10–35%, grassi 20–35%, carboidrati 45–65% dell\'energia' },
  { id: 'altri_nutrienti', nome: 'Energia di alcol, fibre e polioli', formula: 'alcol 7, fibre 2, polioli 2,4 kcal per grammo', unita: 'kcal/g', tipo: 'convenzione', fonte: SRC.ue1169, misura: 'coefficienti di legge per le etichette, non l\'assorbimento della singola persona (l\'eritritolo vale 0)', ipotesi: 'etichette UE: i carboidrati comprendono i polioli e non le fibre; etichette USA: i carboidrati totali comprendono fibre e polioli' },
  { id: 'macro_energia', nome: 'Energia dei macro', formula: '4 × proteine + 4 × carboidrati + 9 × grassi', unita: 'kcal', tipo: 'convenzione', fonte: 'fattori di Atwater', misura: 'piano teorico; fibre, polioli, alcol ed etichette spiegano differenze con gli alimenti reali' },
  { id: 'passi_ignoti', nome: 'Passi quando non c\'è nessun dato', valore: [2000, 5000, 10000], unita: 'passi al giorno', tipo: 'convenzione', fonte: SRC.tudorlocke, popolazione: 'adulti sani', misura: 'nella classificazione per contapassi sotto 5.000 passi al giorno è «sedentario», da 10.000 «attivo»', ipotesi: 'solo se mancano i passi del giorno, un\'abitudine dichiarata e una mediana di almeno 5 giorni: valore centrale 5.000 e intervallo 2.000–10.000 (il limite basso è una scelta del prodotto); non è un tuo dato e non diventa zero' },
  { id: 'passi_da_confermare', nome: 'Passi di un giorno non segnato completo', tipo: 'prodotto', fonte: 'scelta del prodotto', popolazione: 'tutti gli utenti', unita: 'passi al giorno', misura: 'un numero di passi di un giorno passato è «da confermare» finché la giornata non è segnata completa: si usa il valore scritto, e se è sotto la tua abitudine (o mediana) l\'intervallo arriva fino a quella', ipotesi: 'il valore potrebbe essere stato scritto prima della fine della giornata' },
  { id: 'allenamenti_ignoti', nome: 'Allenamenti quando non c\'è nessun dato', valore: [0, 3, 60], unita: 'sedute a settimana, minuti', tipo: 'convenzione', fonte: SRC.compendium, popolazione: 'adulti', misura: 'se Hevy non copre il giorno e non hai indicato un\'abitudine, la palestra non è zero né una stima: va da 0 a 3 sedute di pesi da 60 minuti a settimana (MET del Compendium), con valore centrale 0', ipotesi: 'il limite alto è una scelta del prodotto per rendere visibile l\'incertezza; nessuna seduta presente non vuol dire riposo confermato' },
  { id: 'durata_stimata', nome: 'Durata di una seduta stimata', valore: 0.33, unita: 'frazione della durata', tipo: 'ingegneria', fonte: 'scelta del prodotto', popolazione: 'tutti gli utenti', misura: 'se la durata non è registrata e viene da sedute simili o dall\'abitudine, l\'intervallo di energia si allarga di un terzo in più e in meno', ipotesi: 'una durata stimata è meno certa di una registrata; senza nessuna stima la durata resta sconosciuta' },
  { id: 'doppione_attivita', nome: 'Stessa attività nel diario e in Hevy', tipo: 'prodotto', fonte: 'scelta del prodotto', popolazione: 'tutti gli utenti', unita: 'kcal', misura: 'se nello stesso giorno un\'attività fuori palestra (per esempio la bici) compare anche fra il cardio di Hevy, conto la più grande delle due; l\'intervallo arriva fino alla somma', ipotesi: 'potrebbe essere la stessa uscita registrata due volte, oppure due uscite diverse: non lo so' },
  { id: 'prestazioni', nome: 'Prestazioni registrate', formula: 'kg × (1 + ripetizioni ÷ 30), fino a 15 ripetizioni (Epley); cambio oltre ±2,5% fra le ultime 4 settimane e le 4 precedenti', unita: 'kg (massimale stimato)', tipo: 'convenzione', fonte: 'formula di Epley (1985), d\'uso comune; soglia ±2,5% scelta del prodotto', popolazione: 'chi registra sedute con i pesi in Hevy', misura: 'se i carichi salgono, restano o scendono; non misura muscolo, grasso né energia', ipotesi: 'in surplus si legge accanto al ritmo del peso: un aumento di peso non è «muscolo guadagnato»' },
  { id: 'macro_fase', nome: 'Macro secondo la fase', tipo: 'convenzione', fonte: SRC.issn, popolazione: 'adulti sani che si allenano', unita: 'g per kg', misura: 'in cut, senza un valore preferito, le proteine puntano al massimo dell\'intervallo della politica (2,0 g/kg in «chi si allena»); in mantenimento e surplus al centro; i campi bloccati non cambiano', ipotesi: 'la posizione ISSN indica apporti più alti nei periodi ipocalorici per conservare la massa magra; qui resta entro l\'intervallo della politica' },
  { id: 'passi_variabilita', nome: 'Variabilità dei passi', valore: [1000, 3000, 5000], unita: 'passi al giorno (±)', tipo: 'prodotto', fonte: 'scelta del prodotto', popolazione: 'tutti gli utenti', misura: 'nella settimana tipo, se registri i passi l\'intervallo va dal primo al terzo quartile degli ultimi 28 giorni; altrimenti ± la variabilità che dichiari (poco, abbastanza, molto)', ipotesi: 'la variabilità allarga l\'intervallo, non sposta il valore centrale' },
  { id: 'allenamento_tipo', nome: 'Tipo di allenamento abituale', tipo: 'convenzione', fonte: SRC.compendium, popolazione: 'adulti', unita: 'MET', misura: 'pesi: 3,5 MET (3,0–6,0); soprattutto cardio: cardio non specificato 6,0 MET (4,0–9,0); pesi e cardio: metà e metà', ipotesi: 'vale solo per gli allenamenti abituali dichiarati; le sedute di Hevy usano i loro esercizi' },
  { id: 'avviso_introito_basso', nome: 'Avviso «calorie registrate sotto il dispendio a riposo»', valore: 4, unita: 'giornate complete su 7', tipo: 'prodotto', fonte: SRC.ioc, popolazione: 'adulti; il documento IOC riguarda chi fa sport', misura: 'media delle giornate complete degli ultimi 7 giorni sotto il dispendio a riposo stimato, con almeno 4 giornate', ipotesi: 'il consenso IOC descrive la carenza energetica relativa nello sport: l\'app non la diagnostica dall\'introito o dal peso; superare il riposo non garantisce l\'adeguatezza' },
  { id: 'integratori', nome: 'Integratori come eventi del percorso', tipo: 'convenzione', fonte: SRC.ods, popolazione: 'adulti che si allenano', misura: 'avvio, carico, cambio di dose, sospensione e ripresa registrati con la data; la creatina apre un periodo di transizione in cui il peso è meno leggibile', ipotesi: 'nessuna quantità d\'acqua viene sottratta; la scheda ODS descrive effetti medi su prestazione e peso, non l\'effetto sul singolo' },
  { id: 'acqua_cibo', nome: 'Acqua portata dal cibo di un giorno', valore: [2.7, 4000, 3000, 1.35], unita: 'g d\'acqua per g di zuccheri di scorta; mg di sodio al giorno; mg per litro al giorno; mg di sodio per kcal', tipo: 'scientifico', fonte: SRC.hall + ' ' + SRC.fernandez + ' ' + SRC.sagayama, misura: 'le scorte di zuccheri (circa mezzo chilo) si riempiono o si svuotano con i carboidrati e trattengono acqua; i carboidrati cambiano anche il sale trattenuto dai reni; il sale in più segue le calorie in più o il tipo di cibo. Tutto è riferito a quello che si mangia di solito', ipotesi: 'il sale non è nel diario: vale una media, o quello che dici di aver mangiato; i grassi non trattengono acqua; di quello che il cibo non spiega una parte resta il giorno dopo' },
  { id: 'risposta_cibo', nome: 'Quanto risponde la bilancia al cibo', valore: 0.45, unita: 'frazione dell\'effetto del modello (valore iniziale)', tipo: 'ingegneria', fonte: SRC.sagayama + ' Poi le tue pesate, con un\'ipotesi iniziale (scelta del prodotto).', popolazione: 'dieci uomini sani nello studio; poi ogni persona ha la sua', misura: 'tre giorni con circa 1.450 kcal in più hanno dato 0,7 kg, quasi tutti d\'acqua: circa metà del modello. Da lì ogni pesata, confrontata con quella attesa, corregge la risposta personale: una per i carboidrati, una per il sale, una per il cibo in pancia, e così per cene tardi, grandi mangiate, palestra e tipi di cibo', ipotesi: 'verificata con persone simulate: dopo una grande mangiata l\'errore scende con il tempo. Su di te non è misurata prima: per questo il riquadro dice di quanto sbaglia' },
  { id: 'cibo_pancia', nome: 'Cibo ancora in pancia la mattina dopo', valore: [9.5, 70, 0.45], unita: 'g per g di fibre; g per kg di cibo; quota che resta ogni giorno', tipo: 'ingegneria', fonte: SRC.foo + ' ' + SRC.sagayama, popolazione: 'diciannove uomini sani nello studio sulle fibre', misura: 'passando da circa 30 a meno di 10 g di fibre al giorno il peso è sceso di 0,40 kg dopo quattro giorni e di 0,58 la mattina del quinto. Le fibre e il peso del cibo vengono dalle calorie, dai nomi dei pasti o dalle risposte alla domanda «che cosa hai mangiato»', ipotesi: 'medie delle tabelle degli alimenti per sei tipi di cibo; un pasto finito dopo le 22 lascia una parte in più; quando si va in bagno non lo so' }
];
/* per ogni voce: versione della fonte o della scelta, popolazione a cui si riferisce, unità (sezione 28) */
var REG_META = {
  rmr: { versione: 'Mifflin–St Jeor 1990' },
  rmr_err: { versione: 'revisione sistematica 2005', popolazione: 'adulti sani, non obesi e obesi' },
  base: { versione: 'motore 2.0', popolazione: 'tutti gli utenti' },
  tef: { versione: 'revisione 2004', popolazione: 'adulti, dieta mista' },
  passo: { versione: 'motore 2.0', popolazione: 'adulti, cammino in piano' },
  cammino: { versione: 'equazioni metaboliche ACSM (11ª edizione)', popolazione: 'adulti, cammino in piano 3–6 km/h' },
  corsa: { versione: 'equazioni metaboliche ACSM (11ª edizione)', popolazione: 'adulti, corsa in piano sopra 8 km/h' },
  met: { versione: 'Compendium 2024', popolazione: 'adulti (valori di riferimento, non misure individuali)', unita: 'MET (1 MET ≈ 1 kcal per kg all\'ora)' },
  forza: { versione: 'Compendium 2024, codice 02054', popolazione: 'adulti' },
  rho: { versione: 'Hall 2011 (approssimazione lineare, non il modello dinamico)', popolazione: 'adulti; la densità cambia con la fase e la composizione' },
  errore_diario: { versione: 'motore 2.3', popolazione: 'tutti gli utenti' },
  identif: { versione: 'studio 1992', popolazione: 'adulti con obesità nello studio; il limite logico vale per tutti', unita: 'nessuna (limite logico)' },
  finestra: { versione: 'motore 2.3', popolazione: 'tutti gli utenti' },
  rappr: { versione: 'motore 2.3', popolazione: 'tutti gli utenti', unita: '% delle giornate' },
  revisione: { versione: 'motore 2.3', popolazione: 'tutti gli utenti', unita: 'giorni e kcal' },
  limite_k: { versione: 'motore 2.0', popolazione: 'tutti gli utenti', unita: 'fattore (senza unità)' },
  apprendimento: { versione: 'motore 2.8', popolazione: 'tutti gli utenti' },
  data_tenuta: { versione: 'motore 2.8' },
  bilancia: { versione: 'motore 2.8' },
  transizione: { versione: 'motore 2.5', popolazione: 'tutti gli utenti' },
  outlier: { versione: 'motore 2.0', popolazione: 'tutti gli utenti' },
  tendenza: { versione: 'motore 2.0', popolazione: 'tutti gli utenti', unita: 'kg e kg al giorno' },
  fascia: { versione: 'motore 2.0', popolazione: 'tutti gli utenti' },
  giorni_margine: { versione: 'motore 2.0' },
  livello: { versione: 'motore 2.0' },
  sotto_riposo: { versione: 'motore 2.0', popolazione: 'adulti nell\'ambito del piano automatico', unita: 'kcal al giorno' },
  ambito: { versione: 'controllo dell\'ambito del motore 2.0', popolazione: 'adulti dai 18 anni', unita: 'anni, kg/m²' },
  orizzonte: { versione: 'motore 2.0', popolazione: 'tutti gli utenti' },
  macro_pol_allenamento: { versione: 'ISSN 2017 e DRI 2005', unita: 'g per kg e % delle calorie' },
  macro_pol_generale: { versione: 'DRI 2005', unita: '% delle calorie' },
  altri_nutrienti: { versione: 'Reg. UE 1169/2011, allegato XIV', popolazione: 'etichette degli alimenti venduti nell\'UE; per le etichette USA cambia solo che cosa contano i carboidrati' },
  macro_energia: { versione: 'fattori generali di Atwater', popolazione: 'alimenti comuni; fibre, polioli e alcol hanno fattori diversi' },
  passi_ignoti: { versione: 'classificazione 2004' },
  passi_da_confermare: { versione: 'motore 2.0' },
  allenamenti_ignoti: { versione: 'Compendium 2024, codice 02054' },
  durata_stimata: { versione: 'motore 2.0' },
  doppione_attivita: { versione: 'motore 2.0' },
  prestazioni: { versione: 'motore 2.0' },
  macro_fase: { versione: 'ISSN 2017' },
  passi_variabilita: { versione: 'motore 2.0' },
  allenamento_tipo: { versione: 'Compendium 2024' },
  avviso_introito_basso: { versione: 'consenso IOC 2023' },
  integratori: { versione: 'scheda ODS per professionisti' },
  acqua_cibo: { versione: 'Hall 2011, equazioni di glicogeno e liquidi', popolazione: 'adulti sani' },
  risposta_cibo: { versione: 'motore 2.8, risposte per causa' },
  cibo_pancia: { versione: 'motore 2.8' }
};
REG.forEach(function (x) { var m = REG_META[x.id] || {}; for (var k in m) if (x[k] == null) x[k] = m[k]; });
M.REG = REG; M.SRC = SRC;
function reg(id) { for (var i = 0; i < REG.length; i++) if (REG[i].id === id) return REG[i]; return null; }
M.reg = reg;

/* costanti usate nei calcoli: un solo punto autorevole */
var K = {
  ALC: 7, FIB: 2, POLY: 2.4,
  STEPS_UNK: [2000, 5000, 10000], DUR_EST: 0.33, PERF_TOL: 0.025, STEPS_VAR: { poco: 1000, medio: 3000, molto: 5000 }, GYM_UNK: { perWeek: 3, min: 60 },
  BASE: 0.15, TEF: 0.10, STRIDE: 0.415, WALK: 0.0005 /* kcal per kg per metro */, RUN: 0.001, KCAL_L: 5.0,
  RHO: 7700, RHO_LO: 5000, RHO_HI: 9400, RHO_GAIN: 6300,
  PRIOR_SD: 0.13, CAL_FLOOR_KCAL: 75, CAL_FLOOR_FRAC: 0.04, WIN: 42, MIN_SPAN: 13, MIN_W: 6, COMPLETE_MIN: 0.8, TYPE_MIN: 0.6, GAP_MAX: 3, IMPUTE_MAX: 100, IMPUTE_UP: 0.30,
  LEARN_DAYS: 42, K_LO: 0.4, K_HI: 2.5, REV_EVERY: 7, REV_MIN: 50, REV_MIN_FLOOR: 20, REV_MIN_FRAC: 0.15, REV_MAX: 150, REV_SD: 0.5, FLOOR_K_MIN: 0.8, TRANS_DAYS: 21,
  OUTLIER_KG: 2, OUTLIER_FRAC: 0.045, START_DAYS: 14, TREND_DAYS: 14, TREND_MIN: 4,
  FAST_PCT: 1.0, AUTO_MIN: 800, BAND: 1.0, REACH: 0.05, HORIZON: 84, ARR_MAX: 1095, ARR_ERR: 0.10,
  STRENGTH_MET: 3.5, STRENGTH_LO: 3.0, STRENGTH_HI: 6.0, SIG_DAY: 200, TOL_KCAL: 2, DAY_SHIFT: 0.2,
  LEVEL_MIN: 0.2, LEVEL_ONE: 0.6,
  HOLD: 0.30, HOLD_KCAL: 100, HOLD_END: 10, BEFORE_MAX: 120, BEFORE_GAP: 14
};
M.K = K;
/* Energia per kg di variazione del peso. Perdendo peso con allenamento e proteine adeguate si perde soprattutto grasso:
   7.700 kcal/kg. Prendendo peso in surplus con allenamento una parte è massa magra (circa 1.800 kcal/kg con la sua
   acqua) e il resto grasso (9.400 kcal/kg di lipidi): con circa il 35% di magra, 6.300 kcal/kg. Fascia di sensibilità
   proporzionale (5.000–9.400 in perdita, circa 4.100–7.700 in aumento). La fase decide quale vale. */
function rhoScale(dir) { return dir > 0 ? K.RHO_GAIN / K.RHO : 1; }
function rhoAt(ctx, d) { var v = versionAt(ctx.versions, d); return v && v.goal && v.goal.phase === 'surplus' ? K.RHO_GAIN : K.RHO; }
M.rhoScale = rhoScale; M.rhoAt = rhoAt;
/* Limite del bilancio energetico come frazione del consumo allo stesso introito. */

/* ---------- unità ---------- */
var KJ_PER_KCAL = 4.184, KG_PER_LB = 0.45359237;
/* riconosce l'unità dall'intestazione di una colonna; null = non dichiarata (l'import chiede) */
function energyUnit(h) {
  h = String(h || '').toLowerCase();
  if (/\bkj\b|kilojoule|\(kj\)|_kj\b/.test(h)) return 'kJ';
  if (/kcal|calori|\bcal\b|energ.*kcal/.test(h)) return 'kcal';
  return null;
}
function massUnit(h) {
  h = String(h || '').toLowerCase();
  if (/\blbs?\b|\(lbs?\)|_lbs?\b|pound|libbr/.test(h)) return 'lb';
  if (/\bkg\b|\(kg\)|_kg\b|chil/.test(h)) return 'kg';
  return null;
}
function toKcal(v, unit) { if (!isNum(v)) return null; return unit === 'kJ' ? v / KJ_PER_KCAL : v; }
function toKg(v, unit) { if (!isNum(v)) return null; return unit === 'lb' ? v * KG_PER_LB : v; }
M.units = { energyUnit: energyUnit, massUnit: massUnit, toKcal: toKcal, toKg: toKg, KJ_PER_KCAL: KJ_PER_KCAL, KG_PER_LB: KG_PER_LB };

/* ---------- stati dei campi del diario ----------
   mancante · parziale · completo · zero_confermato, più «da_confermare» per i dati scritti prima di questa versione,
   che non dicevano se la giornata era completa. Non deduco «completo» dalla data passata né da un valore maggiore di zero. */
var STATES = ['mancante', 'parziale', 'completo', 'zero_confermato', 'da_confermare'];
var NUTR = ['kcal', 'protein', 'carbs', 'fat'];
function positiveCalories(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !isNum(+value) || +value <= 0) return null;
  return +value;
}
function fieldState(day, k, isToday) {
  var st = day && day.st && day.st[k];
  var v = day ? day[k] : null;
  if (k === 'kcal' && st !== 'zero_confermato' && positiveCalories(v) == null) return 'mancante';
  if (st && STATES.indexOf(st) >= 0) return st;
  if (v == null || v === '' || !isNum(+v)) return 'mancante';
  if (NUTR.indexOf(k) >= 0) {
    /* i macro seguono lo stato delle calorie, se dichiarato */
    if (k !== 'kcal' && day.st && day.st.kcal && day.st.kcal !== 'mancante') return +v === 0 && day.st.kcal !== 'zero_confermato' ? 'da_confermare' : day.st.kcal === 'zero_confermato' ? 'completo' : day.st.kcal;
    return isToday ? 'parziale' : 'da_confermare';
  }
  /* passi: completi solo se la giornata è segnata completa; un giorno passato non basta (sezione 10) */
  /* oggi: con la giornata segnata completa (o digiuno confermato) anche i passi scritti sono definitivi */
  if (k === 'steps') { var closed = day.st && (day.st.kcal === 'completo' || day.st.kcal === 'zero_confermato'); return +v === 0 ? 'da_confermare' : closed ? 'completo' : isToday ? 'parziale' : 'da_confermare'; }
  return 'completo';
}
/* introito usabile: solo giornate dichiarate complete (o digiuno confermato) */
function intakeOf(day, isToday) {
  var s = fieldState(day, 'kcal', isToday);
  var v = positiveCalories(day && day.kcal);
  if (s === 'zero_confermato') return { kcal: 0, state: s, usable: true };
  return { kcal: v, state: s, usable: s === 'completo' };
}
M.fieldState = fieldState; M.intakeOf = intakeOf; M.STATES = STATES;

/* ---------- pasti e totale manuale (R01) ----------
   Una sola autorità per il totale: la somma delle voci. Se l'utente corregge il totale mentre ci sono pasti, la differenza
   diventa una voce visibile «Correzione del totale», modificabile. Così «pasto 500 → totale 2000 → altro pasto 200» dà 2200. */
function mealsTotal(meals) {
  var t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }, known = { protein: 0, carbs: 0, fat: 0 }, n = 0;
  (meals || []).forEach(function (m) {
    if (isNum(m.kcal)) t.kcal += m.kcal;
    [['protein', 'p'], ['carbs', 'c'], ['fat', 'f']].forEach(function (q) { if (isNum(m[q[1]])) { t[q[0]] += m[q[1]]; known[q[0]]++; } });
    n++;
  });
  var out = { kcal: Math.round(t.kcal), n: n, partial: {} };
  ['protein', 'carbs', 'fat'].forEach(function (k) { out[k] = known[k] ? r(t[k], 1) : null; out.partial[k] = known[k] > 0 && known[k] < n; });
  return out;
}
function nextId(meals, pre) { var i = (meals || []).length + 1, ids = {}; (meals || []).forEach(function (m) { ids[m.id] = 1; }); while (ids[pre + i]) i++; return pre + i; }
function applyTotals(day) {
  var t = mealsTotal(day.meals);
  day.kcal = t.kcal; day.protein = t.protein; day.carbs = t.carbs; day.fat = t.fat;
  if (t.protein == null) delete day.protein; if (t.carbs == null) delete day.carbs; if (t.fat == null) delete day.fat;
  day.mealsPartial = t.partial.protein || t.partial.carbs || t.partial.fat ? true : undefined;
  if (!day.mealsPartial) delete day.mealsPartial;
  return day;
}
/* giornata vecchia con pasti e un totale scritto a mano che non coincidono: prima di toccare i pasti la differenza diventa
   la voce «Correzione del totale», così aggiungere o togliere un pasto sposta il totale scritto invece di cancellarlo (R01) */
function keepTotal(day) {
  if (!day.meals || !day.meals.length) return day;
  var t = mealsTotal(day.meals), off = isNum(day.kcal) && Math.abs(t.kcal - day.kcal) > 1;
  [['protein', 'protein'], ['carbs', 'carbs'], ['fat', 'fat']].forEach(function (q) { if (isNum(day[q[0]]) && Math.abs((t[q[1]] || 0) - day[q[0]]) > 0.5) off = true; });
  return off ? setManualTotal(day, { kcal: isNum(day.kcal) ? day.kcal : null, protein: day.protein, carbs: day.carbs, fat: day.fat }) : day;
}
function addMeal(day, meal) {
  var d = keepTotal(clone(day || {})); d.meals = d.meals || [];
  /* un totale scritto prima dei pasti diventa la prima voce, così non si perde */
  if (!d.meals.length && isNum(d.kcal) && d.kcal > 0) d.meals.push({ id: 'm0', slot: 'Totale', name: 'Totale scritto prima dei pasti', kcal: d.kcal, p: isNum(d.protein) ? d.protein : null, c: isNum(d.carbs) ? d.carbs : null, f: isNum(d.fat) ? d.fat : null, adj: true });
  var m = clone(meal); m.id = m.id || nextId(d.meals, 'm');
  /* una voce importata o da integratore con la stessa chiave sostituisce la precedente: niente doppioni da import ripetuti */
  if (m.srcKey) d.meals = d.meals.filter(function (x) { return x.srcKey !== m.srcKey; });
  d.meals.push(m);
  return applyTotals(d);
}
function removeMeal(day, id) { var d = keepTotal(clone(day || {})); d.meals = (d.meals || []).filter(function (x) { return x.id !== id; }); if (!d.meals.length) { delete d.meals; delete d.kcal; delete d.protein; delete d.carbs; delete d.fat; return d; } return applyTotals(d); }
function setManualTotal(day, tot) {
  var d = clone(day || {});
  if (!d.meals || !d.meals.length) { NUTR.forEach(function (k) { if (tot[k] !== undefined) { if (tot[k] == null) delete d[k]; else d[k] = tot[k]; } }); return d; }
  var others = d.meals.filter(function (m) { return !m.adjTotal; }), base = mealsTotal(others);
  var adj = { id: 'corr', slot: 'Correzione', name: 'Correzione del totale', adj: true, adjTotal: true, kcal: (isNum(tot.kcal) ? tot.kcal : base.kcal) - base.kcal };
  [['protein', 'p'], ['carbs', 'c'], ['fat', 'f']].forEach(function (q) { adj[q[1]] = isNum(tot[q[0]]) ? r(tot[q[0]] - (base[q[0]] || 0), 1) : null; });
  d.meals = others;
  if (adj.kcal !== 0 || [['p', 'protein'], ['c', 'carbs'], ['f', 'fat']].some(function (q) {
    return adj[q[0]] != null && (adj[q[0]] !== 0 || base[q[1]] == null);
  })) d.meals.push(adj);
  return applyTotals(d);
}
/* giorni con pasti e totale che non coincidono (dati vecchi): da riconciliare, senza distruggere nessuno dei due */
function reconcileCheck(day) {
  if (!day || !day.meals || !day.meals.length || !isNum(day.kcal)) return null;
  var t = mealsTotal(day.meals); if (Math.abs(t.kcal - day.kcal) <= 1) return null;
  return { kcal: day.kcal, pasti: t.kcal, diff: day.kcal - t.kcal };
}
/* energia attesa dai nutrienti scritti (sezione 6.1; registro: macro_energia, altri_nutrienti): 4/4/9 più alcol, fibre e
   polioli con i coefficienti delle etichette. conv 'ue': i carboidrati comprendono i polioli e non le fibre; 'usa': i
   carboidrati totali comprendono fibre e polioli. Lo scarto che resta non dimostra un errore di registrazione: etichette
   arrotondate, alimenti senza etichetta, porzioni stimate. Non cambia nessun valore scritto. */
function macroEnergy(day, conv) {
  if (!day || ![day.protein, day.carbs, day.fat].every(function (x) { return x != null && x !== '' && isNum(+x) && +x >= 0; })) return null;
  var g = function (k) { return day[k] != null && isNum(+day[k]) && +day[k] > 0 ? +day[k] : 0; }, al = g('alcohol'), fi = g('fiber'), po = g('polyols');
  var P = +day.protein, C = +day.carbs, F = +day.fat;
  conv = conv === 'usa' ? 'usa' : 'ue';
  var cDig = Math.max(0, conv === 'usa' ? C - fi - po : C - po);
  var o = { conv: conv, atwater: 4 * P + 4 * C + 9 * F, extra: { alcohol: K.ALC * al, fiber: K.FIB * fi, polyols: K.POLY * po, carbsLess: 4 * (C - cDig) }, has: al > 0 || fi > 0 || po > 0 };
  o.expected = 4 * P + 4 * cDig + 9 * F + K.ALC * al + K.FIB * fi + K.POLY * po;
  if (day.kcal != null && isNum(+day.kcal) && +day.kcal > 0) {
    o.kcal = +day.kcal; o.tol = Math.max(150, 0.15 * o.kcal);
    o.gapAtwater = o.kcal - o.atwater; o.gap = o.kcal - o.expected;
    o.mismatch = Math.abs(o.gap) > o.tol; o.explained = o.has && Math.abs(o.gapAtwater) > o.tol && !o.mismatch;
  }
  return o;
}
M.meals = { total: mealsTotal, add: addMeal, remove: removeMeal, setManualTotal: setManualTotal, reconcile: reconcileCheck, keepTotal: keepTotal, energy: macroEnergy };

