# GymJourney

App web in italiano per seguire peso, calorie, allenamenti, ricette e traguardi. Si installa sul telefono dalla schermata Home e funziona anche senza rete.

Tutto si regge su servizi gratuiti: GitHub Pages per il sito, Firebase (piano Spark) per accesso e dati, GitHub Actions per le prove.

## Com'è fatta

| Dove | Cosa c'è |
|---|---|
| `sorgenti/pagina.html` | struttura della pagina, con i punti in cui entrano stili e script |
| `sorgenti/stili/` | fogli di stile, in ordine di numero |
| `sorgenti/script/01-dati/` | accesso, archivio, sincronizzazione, backup |
| `sorgenti/script/02-motore/` | motore di calcolo: consumo, piano, previsioni (funzioni pure, senza pagina) |
| `sorgenti/script/03-app/` | schermate |
| `index.html` | pagina pubblicata: si ricompone dai sorgenti, **non si modifica a mano** |
| `sw.js` | copia per l'uso senza rete e aggiornamenti |
| `yazio-sync.js` | unione dei dati in arrivo da Yazio |
| `firestore.rules` | regole di accesso ai dati |
| `correzioni/` | pagina con la tecnica degli esercizi |
| `privacy.html` | che dati ci sono, chi li vede, come si cancellano |
| `tema-chiaro.css`, `promemoria/` | generati da `strumenti/costruisci.mjs`, come `index.html` |
| `tests/` | motore (`reliability`), tutte le schermate (`schermate/`), regole dell'archivio (`firestore-*`), due account veri sugli emulatori (`account/`) |

## Lavorarci

Serve solo Node 20 o successivo.

```bash
node strumenti/costruisci.mjs
```

ricompone `index.html`, il tema chiaro e i promemoria dopo una modifica in `sorgenti/`.

```bash
node --test tests/reliability.test.cjs tests/yazio-sync.test.cjs
```

prova il motore e i dati. Le regole di Firestore si provano con l'emulatore ufficiale: i comandi sono in `.github/workflows/prove.yml`.

```bash
node tests/schermate/prova.mjs
```

apre l'app in un browser con conti inventati, preme ogni comando di ogni sezione e scorre tutte le scene e i giochi del racconto del mese, dell'anno, del percorso e del paragone (da sole: `prova.mjs racconto`), prova il lavoro proposto da un collegamento (`prova.mjs lavoro`) , e con un Firebase finto la sfida fra amici (`prova.mjs sfida`) e il paragone di un mese o di un anno con un amico (`prova.mjs mesi`), in ogni situazione; `tests/schermate/rete.mjs` controlla che si apra anche con la rete assente o che non risponde. Serve Playwright (`npm install --no-save playwright && npx playwright install chromium`).

A ogni pull request GitHub ripete tutte le prove da solo.

## Pubblicare

Il sito segue il ramo `main`: unire una pull request pubblica l'app in un paio di minuti. Prima di unire va aggiornato il nome della cache in `sw.js`, così i telefoni scaricano la versione nuova; se sono cambiati i conti, anche la versione del motore (`M.V`).

### Tornare indietro

Ogni pubblicazione è una sola unione in `main`. Per rimettere la pagina esattamente com'era: `git revert -m 1 <commit dell'unione>` su un ramo nuovo, poi pull request. I dati non si toccano: una versione precedente ignora quello che non conosce. La versione online prima delle novità del 29 dicembre 2026 è il commit `c60500d`, e il ritorno a quella versione è stato provato, anche su un telefono già aggiornato.

### Vedere prima

Per vedere una versione nuova con i propri dati prima di metterla al posto di quella attuale: `node strumenti/costruisci.mjs --prova` scrive `prova.html` e `prova-tema.css`, da pubblicare accanto all'app. Quella pagina legge i dati veri e non salva niente.

Le regole in `firestore.rules` **non** si pubblicano da sole: vanno incollate nella console di Firebase (Firestore → Regole).
