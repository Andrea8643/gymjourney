# GymJourney iOS — versione personale
App iPhone nativa UIKit/WebKit, costruita per ARM64 e iOS 16 o successivo. Il diario è la stessa pubblicazione HTTPS di GymJourney con lo stesso account Firebase: non viene creato un archivio parallelo, non cambia il sito, Android o il database. Gli aggiornamenti web arrivano alla riapertura/ricarica del diario. L'app iOS non incorpora credenziali, chiavi o accesso HealthKit: continua a funzionare il comando rapido già installato dall'utente, anche se l'IPA scade e l'utente usa il sito o la web app.

**Sincronizza ora** avvia, soltanto al tocco, il comando rapido già configurato (nome predefinito «Invia email», modificabile da Impostazioni). Con il callback supportato da Apple torna al diario e lo ricarica. Il callback non legge né mostra l'output del comando. Nessuna nuova automazione o scrittura parallela.

## Compilazione cloud
Su macOS con Xcode e SDK iPhoneOS: `./ios-app/build.sh <directory>`. La GitHub Action compila l'IPA non firmata e pubblica l'artefatto con SHA256. Non richiede un account Apple, certificati o segreti del repository. L'IPA è **da firmare personalmente prima dell'installazione**, non installabile toccando il file su iPhone. Non va firmata con una chiave di distribuzione di terzi.

## Installazione personale
Utilizzare un programma di firma personale come Sideloadly per Windows, dal sito ufficiale https://sideloadly.io/; l'Apple Account va inserito esclusivamente localmente dall'utente. Conservare lo stesso Apple Account e lo stesso identificativo dell'app quando si rinnova la firma, senza disinstallare. La firma gratuita ha durata di sette giorni; l'app può essere rinnovata via USB o con auto-refresh del programma se configurato. La web app resta disponibile in ogni caso. Accesso al diario con lo stesso account GymJourney, non crearne uno nuovo.

## Verifiche
Il build esegue test dell'origine HTTPS e dell'URL di Comandi Rapidi, valida Info.plist, architettura eseguibile, struttura IPA e checksum. La prova finale su iPhone necessita della firma e del dispositivo del proprietario: aprire il diario, accedere al proprio account, verificare valori già presenti, rotellina, eventuale comando rapido e ritorno. Non registrare alimenti fittizi per testare.
