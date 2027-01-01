# Istruzioni per chi lavora su questo progetto con un assistente

Leggi prima `README.md` per la struttura. Qui ci sono le scelte già prese dal proprietario e le trappole note.

## Scelte del proprietario (non rimetterle in discussione)

- **Solo cose gratuite.** Firebase resta sul piano Spark: niente Storage, niente Cloud Functions, niente servizi a consumo. Niente Hevy Pro: gli allenamenti si importano dal file esportato.
- **Le calorie le decide l'utente.** Se le ha scritte lui, l'app non le cambia e non propone di farle calcolare. La data si calcola da quelle, dal diario e dal peso.
- **Nessun limite «di sicurezza» cambia un conto.** Si possono mostrare note, non bloccare né correggere i valori scelti.
- **Un numero deve dire da solo che cos'è.** Accanto a ogni cifra una o due frasi corte, mai un paragrafo: «Hai mangiato 13.603 kcal in meno di quelle che hai consumato», non «Calorie in meno». «Come ora», «obiettivo», «rispetto al piano» vogliono sempre il numero a cui si riferiscono. Si dice deficit o surplus, non «bilancio −456».
- **Una cosa da fare non deve sembrare un'informazione.** Ha un colore diverso dal riquadro in cui sta (l'arancione), pulsanti in rilievo con icona e spunta, e il risultato che cambia lì accanto. Se sta più in basso dello schermo non si aspetta che la si trovi: un pop-up la annuncia e ci porta.
- **Parole semplici.** Frasi brevi, niente termini tecnici in primo piano; i dettagli dietro «Apri» o «Perché». Se una frase ha bisogno di spiegazioni, va riscritta.
- **Il peso di domani non si prevede.** C'era un riquadro che lo faceva (con domande sul cibo, pop-up e un calcolo che imparava dalle pesate): sbagliava quasi quanto dire «domani come oggi», e dopo le giornate più grandi di chili. Il proprietario l'ha tolto: non riproporlo. L'ultima versione è nell'unione della pull request 52.
- **«Importa gli allenamenti»** resta con questo nome.
- **Si deve poter tornare indietro.** Ogni pubblicazione è una sola unione, annullabile (README, «Tornare indietro»). Una novità non cambia né cancella dati esistenti in un modo che la versione prima non capisca, e la sua voce si può togliere da sola.
- L'app è in italiano. Il repository è pubblico: niente dati personali in codice, prove, commit o pull request.

## Come si lavora

1. Modifica i file in `sorgenti/`, mai `index.html`; poi `node strumenti/costruisci.mjs`.
2. Prove (comandi nel README): motore, schermate, regole e account. Un solo caso: `node tests/schermate/prova.mjs pieno:diario`. Le schermate girano nei due temi e segnalano anche i testi che non si leggono. Prima di spingere, una volta anche con `CARATTERE="DejaVu Sans"` davanti: ha lettere più larghe, come su GitHub e su certi telefoni.
3. Prima di pubblicare: nuovo nome della cache in `sw.js` (`CACHE`). La versione del motore (`M.V` in `sorgenti/script/02-motore/01-regole-e-costanti.js`) cambia solo se cambiano i conti: nella storia della data compare come «aggiornamento del calcolo».
4. Pubblicare significa unire una pull request in `main`. Il proprietario non vuole che glielo si chieda ogni volta: finito il lavoro che ha chiesto e con tutte le prove verdi si pubblica, si controlla che il sito risponda con la versione nuova e gli si dice che cosa è cambiato. Si chiede ancora prima di ciò che non si può annullare: cancellare dati, toccare gli account.
5. Le regole di Firestore le pubblica il proprietario dalla console: le funzioni nuove devono continuare a funzionare (o sparire in silenzio) se non le ha ancora pubblicate.

## Dati (Firestore, sotto `users/{uid}/`)

- `settings/main` preferenze (`vista`: semplice o completa; `missioni`: una per mese, `{t, v}`, accettata nel racconto); `settings/piano` profilo, versioni del piano, eventi, integratori, lavoro (`jobs[]`: `from`, `to` se è a termine, `type` = quanto si fatica, `hoursWeek` oppure `days` + `hours`, `mest`, `name`, `id`; l'evento gemello ha `kind: 'lavoro'` e `jobId`); `settings/misure` centimetri per giorno; `settings/spesa` lista della spesa; `settings/peso` chiave della casella del telefono.
- `days/{AAAA-MM-GG}` un giorno: `weight`, `kcal`, `protein`, `carbs`, `fat`, `steps`, `sleepH`, `meals`, `note`, `st` (stato: una giornata conta solo se `st.kcal` è `completo` o `zero_confermato`), `cibo` (risposte di una funzione tolta: nessuno lo legge più, ma resta nei giorni in cui c'è).
- `workouts/{id}`, `recipes/{id}`; `previsioni/{giorno}` fotografia di ciò che il motore diceva quel giorno, scritta una volta sola.
- `problemi/{id}` errori della pagina. Tutto ciò che sta in `settings`, `days`, `workouts`, `recipes`, `previsioni` entra da solo in backup e ripristino.
- Fuori da `users/`: amici, sfide, `friendCheers/{a}/from/{da}` incoraggiamenti, `pesoInbox/{chiave}/v/{peso}` peso dal telefono. Una raccolta nuova va aggiunta anche a `GJ_account.elimina`, altrimenti chi elimina l'account lascia dati: `tests/account/prova.mjs` lo controlla.
- Le foto dei progressi stanno solo sul dispositivo (IndexedDB `gj-foto`), per scelta del proprietario: niente password, niente invio.
- Chi aggiunge un campo a `days` deve controllare modulo del giorno, unione di Yazio, backup e ripristino.

## Motore

- Funzioni pure, provate con Node (`module.exports = M`). Ingresso: `M.engine(dati, oggi)`.
- Il consumo personale è un filtro di Kalman su peso, calorie e attività (`04-filtro-bilancio.js`); la data nasce da percorsi simulati (`05-ritmi-e-previsioni.js`).
- **Un lavoro già scritto ma non ancora iniziato** (o a termine) conta dal suo primo giorno all'ultimo: `jobAt` dice quale vale quel giorno, `jobSteps` i cambi futuri, e i percorsi simulati li seguono (`step`). Chi non ha lavori programmati ha gli stessi numeri di prima. L'interfaccia è `16b-lavoro.js`; un collegamento `#lavoro?dal=AAAA-MM-GG&al=…&ore=40&mest=…&nome=…` propone un lavoro da aggiungere con un tocco (lavoro ed evento insieme) e non scrive niente prima del sì.
- I margini sono tarati: «8 volte su 10» deve restare vero. Se cambi incertezze, adattamento o revisioni, rimisura con utenti simulati prima di pubblicare.

## Aspetto

- `tema-chiaro.css` è generato: tutti i testi diventano scuri, tutti gli sfondi chiari. Un ritocco va in `sorgenti/tema-chiaro-ritocchi.css`.
- **Un solo sistema grafico**, in `sorgenti/stili/17-sistema.css` (l'ultimo foglio generale: gli stili nuovi vanno lì). Ogni sezione dichiara la sua `--tinta` (e `--su-tinta`, `--btn`); superfici, bordi, testi e stati si ricavano da quella: `--surface-2/3/4`, `--field`, `--line`, `--line-2`, `--ink-2/3`, `--tinta-l`, `--scheda`, `--acceso`. Mai un colore scritto a mano e mai un grigio: passando il mouse un comando si accende nel colore della sua sezione.
- **Neutro = blu notte.** Senza una tinta propria una cosa prende quella di `:root`, poco carica (`--g-*`): così sono il primo riquadro di Oggi, tutte le finestre dove si inseriscono i dati, il Profilo, Curiosità, Ricette e Amici. Il proprietario li vuole neutri: una sezione tutta del suo colore gli è sembrata «l'inferno».
- **La Palestra sta in mezzo**: tutta viola era troppo, neutra era «troppo spenta». Quattro tinte chiare (lilla, azzurro, menta, rosa), sempre a coppie e leggere: ogni scheda dichiara `--tinta`, `--tinta2` (la luce nell'altro angolo) e `--segno` (icona del titolo). Il pesca e l'arancio sul blu notte diventano marrone: non usarli per i fondi. I tipi di seduta restano pastello (`--cl`, `--pieno` con la lettera scura). Il calendario delle sedute è una griglia: ogni giorno ha la sua casella con il bordo, e lo controlla una prova.
- **Il colore vuol dire due cose sole.** «Si tocca»: `--accento` della sezione (`--acc`, `--acc-l`), su voce accesa, pulsante principale, collegamenti e icona del titolo. «È un dato»: peso blu, calorie rosse, passi azzurri, palestra viola, diario verde, macro e tipi di seduta con i loro colori, sempre su un segno piccolo (icona, lettera, pallino, barra), mai pieno sullo sfondo della scheda. L'eccezione è il racconto: lì ogni scena è di un colore pieno. La mappa di calore ha un colore solo che si accende (`heatColor`). Il rosso resta alle Calorie (`#need-card`, Progressi › Calorie) e al solo pulsante principale (`--btn`).
- I componenti stanno in `@layer rifiniture`, dichiarato per primo: lì un `!important` vince su tutti gli altri fogli. Le variabili `--tinta` si dichiarano fuori dal livello, e un selettore nuovo che la cambia va aggiunto all'elenco «quello che ne discende».
- Giorni: verde nell'obiettivo, giallo sopra, azzurro sotto, viola registrato senza obiettivo (`--st-ok/over/under/reg`). Un giorno con dei dati non è mai grigio.
- Ogni `details` riceve da solo la pastiglia «Apri / Chiudi» (`apriChiudi`); una finestra prende i colori della sezione da cui nasce con `tingi(finestra, pulsante)`. I fogli delle «i» hanno un solo livello di riquadri.
- **Riepilogo** (Progressi › Settimane, `renderSummary`): accanto al bilancio medio c'è il totale della settimana o del mese, somma **con il segno** dei bilanci degli stessi giorni della media (solo giornate complete, mai futuri). «Deficit totale», «Surplus totale», «Bilancio totale: 0 kcal» se fa zero, N/D se non c'è nessuna giornata completa: mai zero al posto di un dato che manca. Due prove lo confrontano con i singoli giorni, una col motore e una nell'app. Peso, media e totale hanno una regola sola di colore, scelta dal proprietario: verde verso l'obiettivo (`verso`), rosato lontano (`contro`), nessuno su uno zero.
- Curiosità (`14c-curiosita.js`): un numero grande, che cos'è, una frase; i dati da cui viene si aprono sotto. Mai parole da statistica (mediana, osservazioni, soglia): una prova lo controlla.
- **Il racconto** (il tuo mese, il tuo anno, tutto il percorso) è a scene, come quello di Spotify. Il proprietario lo vuole ricco, personale, interattivo e **mai uguale da un mese all'altro**. `14d-racconto.js` (puro, provato con Node) decide le scene e scrive le frasi; `17e-il-tuo-mese.js` è la regia, `17f-giochi-e-paragone.js` ha figure nuove, giochi e paragone; `18-racconto.css` gli stili `.wr-*`, uguali nei due temi (il generatore del tema chiaro li salta).
  - Alcune scene ci sono sempre; le altre stanno in piccoli mazzi (`pesca`) che girano con il mese (`turno`), come i paragoni (`uno`). Aggiungerne una vuol dire metterla in un mazzo di `scrivi()`, in `WR_SCENE` (colore e disegno) e in `WR`; un gioco va in `WR_GIOCHI`, e ciò che si trascina sta in `.wr-g`, o il dito cambia scena.
  - Regole: solo dati veri; una scena c'è solo se i dati la reggono; una o due frasi corte; niente giudizi; parole che vanno bene per chiunque (mai «ti sei visto»); quello che si condivide è in prima persona (`mio()`) e non contiene mai i chili del peso.
  - **Il conto del mese** (`energia`) sta in cima, subito dopo i giorni segnati, e torna nel riassunto finale: «Il tuo deficit calorico totale», le calorie, e a quanto grasso equivalgono. È lo stesso numero di Progressi › Calorie. C'è solo se va dalla parte dell'obiettivo.
  - **Deve scorrere.** Al proprietario dava fastidio un passaggio a scatti e i pezzi che arrivano uno dopo l'altro. Mentre si legge una scena quella dopo è già disegnata e ferma (`fai`, `preparaDopo`, classe `pronta`); al tocco parte e basta. Regole, controllate da `provaPassaggi`: si muovono solo `transform` e `opacity` (un tratto che si disegna può usare `strokeDash…`, mai su tutto lo schermo; niente `clip-path` né maschere); figura e parole partono insieme da `--via`; ciò che si muove ha `will-change`; niente livelli più lunghi di 1280 px; l'app dietro è spenta (`ms-solo`, poi `ms-buio`). La scena che si vede è `.wr-scene>.viva`, non l'ultima del palco.
  - **Paragona** (`14e-paragona.js`, puro): due mesi interi, o gli stessi giorni (chiave `2026-12~2027-01~7`). Durate diverse si confrontano a settimana; le calorie non danno punti; per il peso conta chi si è avvicinato di più all'obiettivo.
  - La figura sta in `.wr-arte`, che si adatta allo spazio che resta: le parole non si coprono mai. `tests/schermate/racconto.mjs` apre tutte le scene, fa ogni gioco e dice quali non si sono viste, in quattro formati e una volta con lettere più larghe (ogni telefono ha il suo carattere: le colonne sono `minmax(0,1fr)` e `adatta()` stringe le scritte che non ci stanno).
  - In Curiosità c'è una scheda sola (`wrSchedaHTML`): mese in corso, tutto il percorso, paragona, e le frecce per gli altri mesi.
- **Profilo** (`15b-profilo.js` disegna, `16-modifica-piano.js` monta le voci e le finestre): quattro voci, Piano · Percorso · Avvisi · Impostazioni. Il proprietario vuole capire a colpo d'occhio se ha un piano attivo e **chi ha deciso ogni numero**.
  - `pianoFatti` è la sola fonte: ogni riga dice «Hai scelto tu» o «Calcola l'app», e lo ripetono Piano, il riepilogo della guida (`tu` / `l'app`) e le Impostazioni. Un dato nuovo del piano va aggiunto lì.
  - Senza un piano attivo lo si dice in tre posti: la pagina, un avviso con il numero sull'icona, e il pop-up «Ehi, imposta un piano!» (`06e-manca-il-piano.js`, una volta al giorno, chiave `gj-piano-pop`).
  - Nelle Impostazioni ogni riga mostra il valore di oggi e apre una finestra sola; le righe sono a gruppi. `data-profile-edit="0..3"` apre la guida del piano al passo giusto. Dove la scelta è fra poche cose ci sono tessere con icona (`.im-tessere`), non elenchi a tendina.
  - Gli avvisi del motore si leggono così come sono scritti in `07-motore-completo.js`; quelli della guida passano da `PED_DICE`: una o due frasi, mai «dispendio a riposo stimato».
- **Traguardi** (`14f-medaglie.js`): esagoni disegnati, mai faccine. Il colore è quello del dato che contano (`GJBadge.F`), il numero sta in basso, il bordo si riempie finché non arrivano. «Il mio percorso» vive solo in Profilo › Percorso; le Sfide ci rimandano.
- **Amici: in ogni confronto si vedono le foto, mai le iniziali da sole.** `mio()`, `suo()`, `gettone()` nelle sfide, `fzFacce` nel confronto; `GJFriendAvatars.watch` tiene aggiornate quelle di tutti gli amici. Chi non ha messo la foto ha la sua iniziale nello stesso cerchio. Le impostazioni degli Amici si salvano da sole a ogni interruttore, e accanto a ogni voce c'è scritto che cosa vedono adesso.
- Testi semplici: la frase di ogni voce della guida sta in `FACILE` (`09-modulo-giorno-primo-accesso.js`); le formule restano in «Formula e dettagli».
- Una scheda da nascondere nella vista semplice prende l'attributo `data-avanzato`.
- La pagina esegue solo i propri script, riconosciuti dall'impronta: niente `onclick="…"`, niente `<script>` creati dal codice, niente servizi esterni nuovi senza aggiungerli in `protezione()` (`strumenti/costruisci.mjs`).

## Trappole

- Niente deve poter tenere ferma l'apertura dell'app: un file in più si chiede con `fetch` e un limite di tempo, mai con `<link>` o `<script>` che la pagina aspetta.
- Gli stili sono a strati, con molti `!important`: controlla sempre a 390 px di larghezza.
- L'app si usa su **iPhone 14 e Nothing Phone**, oltre che al computer. Sull'iPhone, e non su Chrome: un campo data con l'aspetto di sistema impone la sua larghezza (serve `appearance:none`); il testo che esce da un `<button>` viene tagliato; un campo sotto i 16 px fa ingrandire la pagina; nell'app installata una fascia sfocata sotto l'orologio copre circa 78 px, quindi titoli e finestre partono da `--fascia`. `tests/schermate/prova.mjs` controlla larghezza, accavallamenti e campi.
- Il motore di Safari si può provare anche su Linux: `apt-get install gir1.2-webkit2-4.1 python3-gi xvfb` e una `WebKit2.WebView` sotto `xvfb-run` (con `gtk-enable-animations` si accende o si spegne il movimento). Playwright qui ha solo Chromium. Le griglie non si mettono su un `<button>`: dentro ci va uno `<span>`.
- `min()` e `max()` con dentro una percentuale non valgono come misura di un `radial-gradient`: tutto lo sfondo sparisce. Si scrive la percentuale da sola.
- Un ascolto su tutta la pagina (`MutationObserver` su `body`) costa a ogni fotogramma in cui un numero sale: quello di `10-spiegazioni.js` guarda solo gli elementi che arrivano o se ne vanno, mai i testi. Nei numeri che salgono si cambia `firstChild.data`, non `textContent`.
- Le prove di velocità fatte con Playwright sono a movimenti spenti se non si chiede `reducedMotion: 'no-preference'`, e Chromium nasconde i difetti di Safari: la fluidità si misura nel motore di Safari (qui sopra).
- Le funzioni di `03-app` vivono in un unico blocco e non sono globali; `window.GJ` espone il minimo.
- Ogni testo dell'utente o di altri (titoli, note, nomi, ricette) passa da `esc()` prima di entrare nell'HTML.
- Nella pagina non deve stare un campo `type="password"` fermo lì: il gestore delle password del telefono scrive la mail nel primo campo di testo che lo precede (era successo alla ricerca delle ricette). Si crea quando serve, dentro un `<form>` con il suo nome utente, come in «Elimina l'account».
