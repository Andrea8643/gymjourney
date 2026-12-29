// Ricompone index.html, tema-chiaro.css e i promemoria del calendario (nessuna dipendenza da installare).
//   node strumenti/costruisci.mjs              scrive i file
//   node strumenti/costruisci.mjs --controlla  esce con errore se non corrispondono ai sorgenti
// In sorgenti/pagina.html i segni @@cartella/@@ e @@file@@ vengono sostituiti dal contenuto, in ordine di nome e senza aggiungere niente.
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { temaChiaro, impronta } from './tema-chiaro.mjs';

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

/* il tema chiaro nasce dagli stessi stili, nell'ordine in cui la pagina li carica; l'impronta nell'indirizzo fa scaricare la versione nuova */
export function componi() {
  const pagina = read('pagina.html'), stili = [...pagina.matchAll(/@@(stili\/[\w./-]+)@@/g)].map((m) => pezzo(m[1])).join('\n');
  const chiaro = temaChiaro(stili, read('tema-chiaro-ritocchi.css'));
  return { ...promemoria(), 'index.html': pagina.replace(/@@([\w./-]+)@@/g, (_, p) => (p === 'impronta-tema' ? impronta(chiaro) : pezzo(p))), 'tema-chiaro.css': chiaro };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = componi();
  for (const [nome, testo] of Object.entries(file)) {
    const out = join(root, nome);
    if (process.argv.includes('--controlla')) {
      if (readFileSync(out, 'utf8') !== testo) { console.error(nome + ' non corrisponde ai sorgenti: esegui «node strumenti/costruisci.mjs»'); process.exit(1); }
      if (!nome.includes('/')) console.log(nome + ' corrisponde ai sorgenti');
    } else { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, testo); if (!nome.includes('/')) console.log(nome + ' ricomposto: ' + testo.split('\n').length + ' righe'); }
  }
}
