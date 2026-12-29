// Ricompone index.html e tema-chiaro.css dai file in sorgenti/ (nessuna dipendenza da installare).
//   node strumenti/costruisci.mjs              scrive i due file
//   node strumenti/costruisci.mjs --controlla  esce con errore se non corrispondono ai sorgenti
// In sorgenti/pagina.html i segni @@cartella/@@ e @@file@@ vengono sostituiti dal contenuto, in ordine di nome e senza aggiungere niente.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { temaChiaro, impronta } from './tema-chiaro.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'sorgenti');
const read = (p) => readFileSync(join(src, p), 'utf8');

const pezzo = (p) => (p.endsWith('/') ? readdirSync(join(src, p)).filter((f) => /\.(css|js)$/.test(f)).sort().map((f) => read(p + f)).join('') : read(p));

/* il tema chiaro nasce dagli stessi stili, nell'ordine in cui la pagina li carica; l'impronta nell'indirizzo fa scaricare la versione nuova */
export function componi() {
  const pagina = read('pagina.html'), stili = [...pagina.matchAll(/@@(stili\/[\w./-]+)@@/g)].map((m) => pezzo(m[1])).join('\n');
  const chiaro = temaChiaro(stili, read('tema-chiaro-ritocchi.css'));
  return { 'index.html': pagina.replace(/@@([\w./-]+)@@/g, (_, p) => (p === 'impronta-tema' ? impronta(chiaro) : pezzo(p))), 'tema-chiaro.css': chiaro };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = componi();
  for (const [nome, testo] of Object.entries(file)) {
    const out = join(root, nome);
    if (process.argv.includes('--controlla')) {
      if (readFileSync(out, 'utf8') !== testo) { console.error(nome + ' non corrisponde ai sorgenti: esegui «node strumenti/costruisci.mjs»'); process.exit(1); }
      console.log(nome + ' corrisponde ai sorgenti');
    } else { writeFileSync(out, testo); console.log(nome + ' ricomposto: ' + testo.split('\n').length + ' righe'); }
  }
}
