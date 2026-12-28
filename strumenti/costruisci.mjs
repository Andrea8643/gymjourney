// Ricompone index.html dai file in sorgenti/ (nessuna dipendenza da installare).
//   node strumenti/costruisci.mjs              scrive index.html
//   node strumenti/costruisci.mjs --controlla  esce con errore se index.html non corrisponde ai sorgenti
// In sorgenti/pagina.html i segni @@cartella/@@ e @@file@@ vengono sostituiti dal contenuto, in ordine di nome e senza aggiungere niente.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'sorgenti');
const read = (p) => readFileSync(join(src, p), 'utf8');

export function componi() {
  return read('pagina.html').replace(/@@([\w./-]+)@@/g, (_, p) =>
    p.endsWith('/') ? readdirSync(join(src, p)).filter((f) => /\.(css|js)$/.test(f)).sort().map((f) => read(p + f)).join('') : read(p));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = componi(), out = join(root, 'index.html');
  if (process.argv.includes('--controlla')) {
    if (readFileSync(out, 'utf8') !== page) { console.error('index.html non corrisponde ai sorgenti: esegui «node strumenti/costruisci.mjs»'); process.exit(1); }
    console.log('index.html corrisponde ai sorgenti');
  } else { writeFileSync(out, page); console.log('index.html ricomposto: ' + page.split('\n').length + ' righe'); }
}
