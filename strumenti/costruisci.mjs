// Ricompone index.html, tema-chiaro.css e i promemoria del calendario (nessuna dipendenza da installare).
//   node strumenti/costruisci.mjs              scrive i file
//   node strumenti/costruisci.mjs --controlla  esce con errore se non corrispondono ai sorgenti
//   node strumenti/costruisci.mjs --prova      scrive invece prova.html: la stessa app, che legge i dati veri ma non salva niente
// In sorgenti/pagina.html i segni @@cartella/@@ e @@file@@ vengono sostituiti dal contenuto, in ordine di nome e senza aggiungere niente.
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { temaChiaro, impronta } from './tema-chiaro.mjs';
import { alleggerisci } from './alleggerisci.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'sorgenti');
const read = (p) => readFileSync(join(src, p), 'utf8');

const pezzo = (p) => (p.endsWith('/') ? readdirSync(join(src, p)).filter((f) => /\.(css|js)$/.test(f)).sort().map((f) => read(p + f)).join('') : read(p));

/* promemoria per pesarsi: un evento quotidiano per ogni quarto d'ora fra le 5 e mezzogiorno; l'ora è quella del telefono */
function promemoria() {
  const file = {}, sito = 'https://andrea8643.github.io/gymjourney/';
  for (let m = 300; m <= 720; m += 15) {
    const o = String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');
    file[`promemoria/pesati-${o}.ics`] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GymJourney//Promemoria//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:gymjourney-pesati@andrea8643.github.io', 'DTSTAMP:20261229T000000Z',
      `DTSTART:20270101T${o}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'SUMMARY:Pesati', 'DESCRIPTION:Al risveglio\\, prima di colazione. Poi segna il peso in GymJourney.', 'URL:' + sito, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Pesati', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }
  return file;
}

const AVVISO_PROVA = '    <div class="banner" role="note"><b>Versione di prova.</b> Vedi i tuoi dati veri e puoi toccare tutto: qui non si salva niente. <a href="./" style="color:inherit">Torna all’app</a></div>\n';

/* Protezione della pagina: il browser esegue solo gli script scritti qui (riconosciuti dalla loro impronta) e la libreria di Firebase.
   Se un testo malevolo riuscisse a entrare nella pagina, non potrebbe eseguire niente né mandare dati a siti estranei. */
function protezione(html) {
  const imp = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  return ["default-src 'self'", `script-src 'self' https://www.gstatic.com/firebasejs/ https://apis.google.com ${[...new Set(imp)].join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "font-src 'self' data:",
    "connect-src 'self' https://*.googleapis.com https://www.gstatic.com https://script.google.com https://script.googleusercontent.com", "frame-src 'self' https://gymjourney-2df4b.firebaseapp.com https://apis.google.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');
}

/* il tema chiaro nasce dagli stessi stili, nell'ordine in cui la pagina li carica; l'impronta nell'indirizzo fa scaricare la versione nuova */
export function componi({ prova = false } = {}) {
  const pagina = read('pagina.html'), nomi = [...pagina.matchAll(/@@(stili\/[\w./-]+)@@/g)].map((m) => m[1]);
  const codice = pagina.replace(/@@([\w./-]+)@@/g, (_, p) => (p.startsWith('script/') ? pezzo(p) : '')) + readFileSync(join(root, 'yazio-sync.js'), 'utf8');
  /* STILI_INTERI=1 salta l'alleggerimento: serve a confrontare le due versioni */
  const { fogli } = process.env.STILI_INTERI ? { fogli: nomi.map(pezzo) } : alleggerisci(nomi.map(pezzo), codice), chiaro = temaChiaro(fogli.join('\n'), read('tema-chiaro-ritocchi.css'));
  const segni = { 'impronta-tema': impronta(chiaro), 'foglio-chiaro': prova ? 'prova-tema.css' : 'tema-chiaro.css', protezione: '@@protezione@@', prova: prova ? AVVISO_PROVA : '' };
  let intera = pagina.replace(/@@([\w./-]+)@@/g, (_, p) => (p in segni ? segni[p] : p.startsWith('stili/') ? fogli[nomi.indexOf(p)] : pezzo(p)));
  if (prova) intera = intera.replace('<meta name="viewport"', '<meta name="robots" content="noindex"><script>window.GJ_PROVA=true</script><meta name="viewport"');
  if (prova) return { 'prova.html': intera.replace('@@protezione@@', protezione(intera)), 'prova-tema.css': chiaro };
  return { ...promemoria(), 'index.html': intera.replace('@@protezione@@', protezione(intera)), 'tema-chiaro.css': chiaro };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = componi({ prova: process.argv.includes('--prova') });
  for (const [nome, testo] of Object.entries(file)) {
    const out = join(root, nome);
    if (process.argv.includes('--controlla')) {
      if (readFileSync(out, 'utf8') !== testo) { console.error(nome + ' non corrisponde ai sorgenti: esegui «node strumenti/costruisci.mjs»'); process.exit(1); }
      if (!nome.includes('/')) console.log(nome + ' corrisponde ai sorgenti');
    } else { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, testo); if (!nome.includes('/')) console.log(nome + ' ricomposto: ' + testo.split('\n').length + ' righe'); }
  }
}
