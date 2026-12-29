# Istruzioni per chi lavora su questo progetto con un assistente

Leggi prima `README.md` per la struttura. Qui ci sono le scelte già prese dal proprietario e le trappole note.

## Scelte del proprietario (non rimetterle in discussione)

- **Solo cose gratuite.** Firebase resta sul piano Spark: niente Storage, niente Cloud Functions, niente servizi a consumo. Niente Hevy Pro: gli allenamenti si importano dal file esportato.
- **Le calorie le decide l'utente.** Se le ha scritte lui, l'app non le cambia e non propone di farle calcolare. La data si calcola da quelle, dal diario e dal peso.
- **Nessun limite «di sicurezza» cambia un conto.** Si possono mostrare note, non bloccare né correggere i valori scelti.
- **Parole semplici.** Frasi brevi, niente termini tecnici in primo piano; i dettagli dietro «Apri» o «Perché». Se una frase ha bisogno di spiegazioni, va riscritta.
- **«Importa gli allenamenti»** resta con questo nome.
- **Si deve poter tornare indietro.** Ogni pubblicazione è una sola unione, annullabile (README, «Tornare indietro»). Una novità non cambia né cancella dati esistenti in un modo che la versione prima non capisca, e la sua voce si può togliere da sola.
- L'app è in italiano. Il repository è pubblico: niente dati personali in codice, prove, commit o pull request.

## Come si lavora

1. Modifica i file in `sorgenti/`, mai `index.html`; poi `node strumenti/costruisci.mjs`.
2. Prove (comandi nel README): motore, schermate, regole e account. Un solo caso: `node tests/schermate/prova.mjs pieno:diario`. Le schermate girano nei due temi e segnalano anche i testi che non si leggono.
3. Prima di pubblicare: nuovo nome della cache in `sw.js` (`CACHE`). La versione del motore (`M.V` in `sorgenti/script/02-motore/01-regole-e-costanti.js`) cambia solo se cambiano i conti: nella storia della data compare come «aggiornamento del calcolo».
4. Pubblicare significa unire una pull request in `main`: chiedi conferma, poi controlla che il sito risponda con la versione nuova.
5. Le regole di Firestore le pubblica il proprietario dalla console: le funzioni nuove devono continuare a funzionare (o sparire in silenzio) se non le ha ancora pubblicate.

## Dati (Firestore, sotto `users/{uid}/`)

- `settings/main` preferenze (`vista`: semplice o completa); `settings/piano` profilo, versioni del piano, eventi, integratori, lavoro; `settings/misure` centimetri per giorno; `settings/spesa` lista della spesa; `settings/peso` chiave della casella del telefono.
- `days/{AAAA-MM-GG}` un giorno: `weight`, `kcal`, `protein`, `carbs`, `fat`, `steps`, `sleepH`, `meals`, `note`, `st` (stato: una giornata conta solo se `st.kcal` è `completo` o `zero_confermato`).
- `workouts/{id}`, `recipes/{id}`; `previsioni/{giorno}` fotografia di ciò che il motore diceva quel giorno, scritta una volta sola.
- `problemi/{id}` errori della pagina. Tutto ciò che sta in `settings`, `days`, `workouts`, `recipes`, `previsioni` entra da solo in backup e ripristino.
- Fuori da `users/`: amici, sfide, `friendCheers/{a}/from/{da}` incoraggiamenti, `pesoInbox/{chiave}/v/{peso}` peso dal telefono. Una raccolta nuova va aggiunta anche a `GJ_account.elimina`, altrimenti chi elimina l'account lascia dati: `tests/account/prova.mjs` lo controlla.
- Le foto dei progressi stanno solo sul dispositivo (IndexedDB `gj-foto`), per scelta del proprietario: niente password, niente invio.
- Chi aggiunge un campo a `days` deve controllare modulo del giorno, unione di Yazio, backup e ripristino.

## Motore

- Funzioni pure, provate con Node (`module.exports = M`). Ingresso: `M.engine(dati, oggi)`.
- Il consumo personale è un filtro di Kalman su peso, calorie e attività (`04-filtro-bilancio.js`); la data nasce da percorsi simulati (`05-ritmi-e-previsioni.js`).
- I margini sono tarati: «8 volte su 10» deve restare vero. Se cambi incertezze, adattamento o revisioni, rimisura con utenti simulati prima di pubblicare.

## Aspetto

- `tema-chiaro.css` è generato: tutti i testi diventano scuri, tutti gli sfondi chiari. Un ritocco va in `sorgenti/tema-chiaro-ritocchi.css`.
- **Un solo sistema grafico**, in `sorgenti/stili/17-sistema.css` (l'ultimo foglio: gli stili nuovi vanno lì). Ogni sezione dichiara la sua `--tinta` (e `--su-tinta`, `--btn`); superfici, bordi, testi e stati si ricavano da quella: `--surface-2/3/4`, `--field`, `--line`, `--line-2`, `--ink-2/3`, `--tinta-l`, `--scheda`, `--acceso`. Mai un colore scritto a mano e mai un grigio: passando il mouse un comando si accende nel colore della sua sezione.
- I componenti stanno in `@layer rifiniture`, dichiarato per primo: lì un `!important` vince su tutti gli altri fogli. Le variabili `--tinta` si dichiarano fuori dal livello, e un selettore nuovo che la cambia va aggiunto all'elenco «quello che ne discende».
- Giorni: verde nell'obiettivo, giallo sopra, azzurro sotto, viola registrato senza obiettivo (`--st-ok/over/under/reg`). Un giorno con dei dati non è mai grigio.
- Ogni `details` riceve da solo la pastiglia «Apri / Chiudi» (`apriChiudi`); una finestra prende i colori della sezione da cui nasce con `tingi(finestra, pulsante)`. I fogli delle «i» hanno un solo livello di riquadri.
- Testi semplici: la frase di ogni voce della guida sta in `FACILE` (`09-modulo-giorno-primo-accesso.js`); le formule restano in «Formula e dettagli».
- Una scheda da nascondere nella vista semplice prende l'attributo `data-avanzato`.
- La pagina esegue solo i propri script, riconosciuti dall'impronta: niente `onclick="…"`, niente `<script>` creati dal codice, niente servizi esterni nuovi senza aggiungerli in `protezione()` (`strumenti/costruisci.mjs`).

## Trappole

- Niente deve poter tenere ferma l'apertura dell'app: un file in più si chiede con `fetch` e un limite di tempo, mai con `<link>` o `<script>` che la pagina aspetta.
- Gli stili sono a strati, con molti `!important`: controlla sempre a 390 px di larghezza.
- Le funzioni di `03-app` vivono in un unico blocco e non sono globali; `window.GJ` espone il minimo.
- Ogni testo dell'utente o di altri (titoli, note, nomi, ricette) passa da `esc()` prima di entrare nell'HTML.
