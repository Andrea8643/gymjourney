package it.gymjourney.sync;
import android.app.*;
import android.app.job.*;
import android.os.*;
import android.content.*;
import android.graphics.Color;
import android.text.InputType;
import android.widget.*;
import android.view.*;
import android.net.Uri;
import java.util.*;

public class MainActivity extends Activity {
    private LinearLayout root; private TextView status; private boolean busy;
    static final int JOB=4219;
    static boolean schedule(Context c){
        try {
            JobScheduler js=c.getSystemService(JobScheduler.class);
            if(js==null)return false;
            if(Bridge.loggedIn(c)&&Bridge.enabled(c)&&Bridge.has(c,Bridge.BG)){
                if(js.getPendingJob(JOB)!=null)return true;
                JobInfo job=new JobInfo.Builder(JOB,new ComponentName(c,SyncJob.class)).setPeriodic(15*60*1000L).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build();
                return js.schedule(job)==JobScheduler.RESULT_SUCCESS;
            }
            js.cancel(JOB);
            return false;
        }catch(RuntimeException e){
            // A device-specific scheduler failure must not close the app or hide the manual sync result.
            android.util.Log.w("GymJourneySync","Background scheduling unavailable: "+e.getClass().getSimpleName());
            return false;
        }
    }
    private boolean backgroundScheduled(){
        try{
            JobScheduler js=getSystemService(JobScheduler.class);
            return js!=null&&js.getPendingJob(JOB)!=null;
        }catch(RuntimeException e){return false;}
    }
    @Override public void onCreate(Bundle b){super.onCreate(b);getWindow().setStatusBarColor(Color.rgb(17,24,44));getWindow().setNavigationBarColor(Color.rgb(17,24,44));render();}
    @Override public void onResume(){super.onResume();if(!busy){schedule(this);render();}}
    private int dp(int x){return (int)(getResources().getDisplayMetrics().density*x);}
    private TextView text(String s,int size){TextView t=new TextView(this);t.setText(s);t.setTextColor(Color.WHITE);t.setTextSize(size);t.setPadding(0,dp(9),0,dp(9));root.addView(t);return t;}
    private Button btn(String label,Runnable action){Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setEnabled(!busy);b.setOnClickListener(v->action.run());root.addView(b,new LinearLayout.LayoutParams(-1,-2));return b;}
    private EditText input(String hint,int type){EditText e=new EditText(this);e.setHint(hint);e.setInputType(type);e.setSingleLine(true);root.addView(e,new LinearLayout.LayoutParams(-1,-2));return e;}
    private void render(){
        ScrollView scroll=new ScrollView(this);root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(24),dp(24),dp(24),dp(24));root.setBackgroundColor(Color.rgb(17,24,44));scroll.addView(root,new ScrollView.LayoutParams(-1,-1));setContentView(scroll);
        root.setOnApplyWindowInsetsListener((view,insets)->{android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()); root.setPadding(dp(24)+bars.left,dp(24)+bars.top,dp(24)+bars.right,dp(24)+bars.bottom); return insets;});
        root.requestApplyInsets();
        text("Sincronizzazione Health Connect",26);text("Cronometer e passi da Health Connect, direttamente nel tuo diario GymJourney.",16);
        if(!Bridge.loggedIn(this)){
            text("Accedi con il tuo account GymJourney. La password viene inviata solo a Firebase e non viene conservata.",15);
            EditText email=input("E-mail GymJourney",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
            EditText password=input("Password",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
            btn("Collega account",()->{String e=email.getText().toString().trim(), p=password.getText().toString();password.setText("");if(e.isEmpty()||p.isEmpty()){Bridge.status(this,"Inserisci e-mail e password.");render();return;} run(()->{Bridge.login(this,e,p);return Bridge.status(this);});});
        }else{
            text("Account: "+Bridge.email(this),16);
            text("Alimentazione: "+(Bridge.has(this,Bridge.NUT)?"autorizzata":"non autorizzata")+"\nPassi: "+(Bridge.has(this,Bridge.STEPS)?"autorizzati":"non autorizzati")+"\nLettura in background: "+(Bridge.has(this,Bridge.BG)?"attiva":"non attiva"),16);
            btn("Concedi permessi di lettura",()->{
                ArrayList<String> req=new ArrayList<>();if(!Bridge.has(this,Bridge.NUT))req.add(Bridge.NUT);if(!Bridge.has(this,Bridge.STEPS))req.add(Bridge.STEPS);
                if(!req.isEmpty())requestPermissions(req.toArray(new String[0]),1);else if(!Bridge.has(this,Bridge.BG))requestPermissions(new String[]{Bridge.BG},2);else render();
            });
            btn("Attiva sincronizzazione e invia ora",()->run(()->Bridge.sync(this,true)));
            btn("Sincronizza ora",()->run(()->Bridge.sync(this,false)));
            text(Bridge.enabled(this)?(backgroundScheduled()?"Sincronizzazione attiva. Android può inviare aggiornamenti ogni circa 15 minuti (il sistema può ritardarli).":"Sincronizzazione manuale attiva. Invio automatico non pianificato: controlla il permesso in background e riprova."):"Sincronizzazione in pausa.",15);
            btn("Metti in pausa",()->{Bridge.prefs(this).edit().putBoolean("enabled",false).commit();schedule(this);Bridge.status(this,"Sincronizzazione in pausa.");render();});
            btn("Torna al diario",()->{startActivity(new Intent(this,JourneyActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));finish();});
            btn("Scollega account",()->run(()->{getSystemService(JobScheduler.class).cancel(JOB);Bridge.signOut(this);return "Account scollegato."; }));
        }
        if(!Bridge.loggedIn(this))btn("Torna al diario",()->{startActivity(new Intent(this,JourneyActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP));finish();});
        status=text(Bridge.status(this),15); if(busy)status.setText("Operazione in corso…");
        btn("Informativa privacy",()->new AlertDialog.Builder(this).setTitle("Privacy").setMessage(PrivacyActivity.NOTE).setPositiveButton("Chiudi",null).show());
    }
    @Override public void onRequestPermissionsResult(int code,String[] p,int[] results){super.onRequestPermissionsResult(code,p,results);if(code==1&&(Bridge.has(this,Bridge.NUT)||Bridge.has(this,Bridge.STEPS))&&!Bridge.has(this,Bridge.BG))requestPermissions(new String[]{Bridge.BG},2);else{schedule(this);render();}}
    private interface Task {String run()throws Exception;}
    private void run(Task task){if(busy)return;busy=true;render();Bridge.EXEC.execute(()->{String msg;try{msg=task.run();}catch(Bridge.HttpError e){msg=e.code==400||e.code==401?"Accesso o sessione non valida. Controlla l’account.":"Connessione non riuscita. Riprova."; } catch(Exception e){msg="Sincronizzazione non riuscita. Controlla permessi e connessione, poi riprova."; }Bridge.status(this,msg);runOnUiThread(()->{busy=false;schedule(this);render();});});}
}
