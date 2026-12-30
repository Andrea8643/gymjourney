package it.gymjourney.sync;
import android.app.*;
import android.os.*;
import android.widget.*;
public class PrivacyActivity extends Activity {
    static final String NOTE="GymJourney Sync legge solo i passi aggregati e i totali nutrizionali registrati in Cronometer, dopo il tuo consenso. Invia esclusivamente tali totali al tuo account del progetto Firebase di GymJourney. Non accede a dati di altre persone, non legge alimenti dettagliati, non scrive in Health Connect, non usa pubblicità o servizi di analisi. La password non viene conservata; il token di sessione è cifrato dal Keystore Android. Puoi interrompere l'invio, scollegare l'account o revocare i permessi in Health Connect. I dati già salvati si gestiscono da GymJourney.";
    @Override public void onCreate(Bundle b){super.onCreate(b);TextView t=new TextView(this);t.setPadding(32,32,32,32);t.setTextSize(17);t.setText(NOTE);setContentView(t);}
}
