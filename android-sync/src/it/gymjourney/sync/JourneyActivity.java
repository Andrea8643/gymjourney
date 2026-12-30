package it.gymjourney.sync;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.util.Locale;
import java.util.UUID;

/** Native launcher for the original GymJourney diary; Health Connect lives in the same APK. */
public final class JourneyActivity extends Activity {
    static final String HOME=WebOrigin.HOME;
    private static final int PICK_FILE=6101, SAVE_FILE=6102;
    private static final int CHUNK=48*1024;
    private WebView web;
    private Button syncButton, settingsButton;
    private ValueCallback<Uri[]> picker;
    private File exportFile;
    private OutputStream exportOut;
    private String exportKey, exportName, exportMime;
    private long exportSize, exportOffset;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private boolean pairing, syncing, visible;
    private static final int BG_COLOR=Color.rgb(17,24,44);

    private static boolean trusted(Uri u){return u!=null&&WebOrigin.trusted(u.toString());}
    private boolean trustedPage(){return web!=null&&WebOrigin.trusted(web.getUrl());}
    private boolean diaryPage(){return web!=null&&WebOrigin.diary(web.getUrl());}
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private void note(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    private Button action(String title,Runnable run){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextColor(Color.WHITE);
        b.setMinHeight(dp(44));b.setMinimumHeight(dp(44));b.setMinWidth(0);b.setMinimumWidth(0);b.setSingleLine(true);b.setPadding(dp(5),0,dp(5),0);
        b.setBackgroundColor(Color.TRANSPARENT);b.setTextSize(13);b.setOnClickListener(v->run.run());return b;
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setStatusBarColor(BG_COLOR);getWindow().setNavigationBarColor(BG_COLOR);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        LinearLayout shell=new LinearLayout(this);shell.setOrientation(LinearLayout.VERTICAL);shell.setBackgroundColor(BG_COLOR);
        shell.setOnApplyWindowInsetsListener((view,insets)->{
            Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            Insets ime=insets.getInsets(WindowInsets.Type.ime());
            shell.setPadding(safe.left,safe.top,safe.right,Math.max(safe.bottom,ime.bottom));
            return insets;
        });
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setPadding(dp(8),0,dp(4),0);
        TextView title=new TextView(this);title.setText("GymJourney");title.setTextColor(Color.WHITE);title.setTextSize(15);title.setTypeface(null,android.graphics.Typeface.BOLD);
        title.setSingleLine(true);title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        bar.addView(title,new LinearLayout.LayoutParams(0,dp(46),1));title.setGravity(Gravity.CENTER_VERTICAL);
        syncButton=action("Sincronizza ora",this::syncNow);
        android.graphics.drawable.GradientDrawable accent=new android.graphics.drawable.GradientDrawable();
        accent.setColor(Color.rgb(45,76,151));accent.setCornerRadius(dp(10));
        syncButton.setBackground(accent);syncButton.setTextSize(12);
        LinearLayout.LayoutParams syncLayout=new LinearLayout.LayoutParams(-2,dp(38));syncLayout.setMargins(dp(2),dp(4),dp(2),dp(4));
        bar.addView(syncButton,syncLayout);
        Button reload=action("↻",()->{if(trustedPage())web.reload();else web.loadUrl(HOME);});reload.setContentDescription("Aggiorna diario");
        reload.setTextSize(20);bar.addView(reload,new LinearLayout.LayoutParams(dp(34),dp(46)));
        settingsButton=action("Impostazioni",this::openSync);settingsButton.setTextSize(12);
        bar.addView(settingsButton,new LinearLayout.LayoutParams(-2,dp(46)));
        shell.addView(bar,new LinearLayout.LayoutParams(-1,dp(46)));
        web=new WebView(this);web.setBackgroundColor(BG_COLOR);
        shell.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(shell);shell.requestApplyInsets();
        configureWeb();
        if(state==null||web.restoreState(state)==null)web.loadUrl(HOME);
    }
    private void configureWeb(){
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        s.setSafeBrowsingEnabled(true);CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                if(!req.isForMainFrame())return false;
                Uri u=req.getUrl();
                if(trusted(u))return false;
                String scheme=u.getScheme();
                if(req.hasGesture()&&("https".equals(scheme)||"http".equals(scheme)||"mailto".equals(scheme))){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException e){note("Nessuna app per aprire il collegamento.");}
                }
                return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!trusted(Uri.parse(url)))return;
                // Keep the suggested name of a user-requested blob export.
                v.evaluateJavascript("(function(){if(window.__gjHostCapture)return;window.__gjHostCapture=true;try{if(window.firebase&&firebase.apps.length)firebase.auth().onAuthStateChanged(function(){window.__gjHostAuthReady=true;});}catch(e){}document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[download]');if(a)window.__gjHostLast={url:a.href,name:a.download};},true);})();",null);
                checkWebAccount();
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e){
                if(req.isForMainFrame())note("Diario non raggiungibile. Controlla la rete e tocca Aggiorna.");
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(!trustedPage()){callback.onReceiveValue(null);return true;}
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                try{startActivityForResult(params.createIntent(),PICK_FILE);}
                catch(ActivityNotFoundException e){picker.onReceiveValue(null);picker=null;note("Selettore file non disponibile.");}
                return true;
            }
        });
        web.setDownloadListener((url,ua,disposition,mime,length)->{
            if(!trustedPage())return;
            if(url!=null&&url.startsWith("blob:"+HOME.substring(0,HOME.indexOf("/gymjourney/"))+"/")){
                beginBlobExport(url,mime,disposition);
            }else if(url!=null&&trusted(Uri.parse(url))){
                // Ordinary documented links can be saved using the device's browser.
                try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(ActivityNotFoundException e){note("Download non disponibile.");}
            }else note("Download non disponibile per questo indirizzo.");
        });
    }
    private static JSONObject jsonResult(String raw){
        try{
            Object v=new JSONTokener(raw).nextValue();
            if(v instanceof JSONObject)return (JSONObject)v;
            if(v instanceof String)return new JSONObject((String)v);
        }catch(Exception ignored){}
        return null;
    }
    private static final String ACCOUNT_JS="(function(){try{var u=window.firebase&&firebase.apps.length&&firebase.auth().currentUser;return u?JSON.stringify({uid:u.uid,email:u.email||''}):window.__gjHostAuthReady?JSON.stringify({uid:'',email:''}):null;}catch(e){return null;}})()";
    /** Send an immediate Health Connect snapshot directly from the diary toolbar. */
    private void syncNow(){
        if(syncing||pairing)return;
        if(!Bridge.loggedIn(this)||!Bridge.enabled(this)||(!Bridge.has(this,Bridge.NUT)&&!Bridge.has(this,Bridge.STEPS))){
            note("Collega e attiva la sincronizzazione nelle Impostazioni.");openSync();return;
        }
        syncing=true;syncButton.setEnabled(false);settingsButton.setEnabled(false);syncButton.setText("Invio…");
        // Compare the open diary account before sending: no silent write to a different account.
        if(diaryPage())web.evaluateJavascript(ACCOUNT_JS,raw->{
            if(isDestroyed()){return;}
            JSONObject account=jsonResult(raw);
            if(account!=null&&!account.optString("uid").equals(Bridge.uid(this))){
                Bridge.prefs(this).edit().putBoolean("enabled",false).commit();
                MainActivity.schedule(this);
                Bridge.status(this,"Sincronizzazione in pausa: controlla l’account del diario.");
                finishDirectSync("Controlla l’account nelle Impostazioni.",false);
                return;
            }
            sendDirectSync();
        });else sendDirectSync();
    }
    private void sendDirectSync(){
        Bridge.EXEC.execute(()->{
            String msg;boolean refresh=false;
            try{msg=Bridge.sync(this,false);refresh=msg.startsWith("Dati ricevuti");}
            catch(Bridge.HttpError e){msg=e.code==400||e.code==401?"Sessione non valida, controlla le Impostazioni.":"Connessione non riuscita. Riprova.";}
            catch(Exception e){msg="Sincronizzazione non riuscita. Controlla permessi e connessione.";}
            Bridge.status(this,msg);final String result=msg;final boolean updated=refresh;
            runOnUiThread(()->{
                if(isDestroyed())return;
                MainActivity.schedule(this);
                finishDirectSync(result,updated);
            });
        });
    }
    private void finishDirectSync(String result,boolean refresh){
        syncing=false;syncButton.setEnabled(true);settingsButton.setEnabled(true);syncButton.setText("Sincronizza ora");
        if(refresh&&diaryPage()){
            // The existing owner inbox listener applies the snapshot at page load.
            web.reload();note("Dati sincronizzati. Diario in aggiornamento.");
        }else note(result);
    }
    private void openSyncScreen(){startActivity(new Intent(this,MainActivity.class));}
    private void openSync(){
        if(pairing||syncing)return;
        if(!diaryPage()){openSyncScreen();return;}
        web.evaluateJavascript(ACCOUNT_JS,raw->{
            if(!diaryPage())return;
            JSONObject account=jsonResult(raw);
            if(account==null||account.optString("uid").isEmpty()){openSyncScreen();return;}
            String uid=account.optString("uid"),email=account.optString("email"),linked=Bridge.uid(this);
            if(uid.equals(linked)){openSyncScreen();return;}
            String message=linked.isEmpty()?"Collegare Health Connect a "+email+" senza inserire nuovamente la password?":"La sincronizzazione è collegata a un altro account. Passare all’account del diario "+email+"? L’invio precedente verrà messo in pausa.";
            new AlertDialog.Builder(this).setTitle("Collega sincronizzazione").setMessage(message)
                .setPositiveButton("Collega account",(d,w)->pair(uid,email))
                .setNeutralButton("Impostazioni Sync",(d,w)->openSyncScreen())
                .setNegativeButton("Annulla",null).show();
        });
    }
    private void pair(String uid,String email){
        if(pairing||!diaryPage())return;
        pairing=true;settingsButton.setEnabled(false);syncButton.setEnabled(false);
        String js="(function(){try{var u=firebase.auth().currentUser;return u&&u.uid==="+JSONObject.quote(uid)+"&&u.refreshToken?JSON.stringify({uid:u.uid,refresh:u.refreshToken}):null;}catch(e){return null;}})()";
        // Never install a JavaScriptInterface or log results. The only transfer is this
        // explicit one-shot read from the exact trusted diary origin after confirmation.
        web.evaluateJavascript(js,raw->{
            JSONObject v=jsonResult(raw);
            if(!diaryPage()||v==null||!uid.equals(v.optString("uid"))||v.optString("refresh").isEmpty()){
                pairing=false;settingsButton.setEnabled(true);syncButton.setEnabled(true);note("Sessione non pronta. Accedi al diario e riprova.");return;
            }
            String refresh=v.optString("refresh");
            Bridge.EXEC.execute(()->{
                boolean ok=false;
                try{Bridge.attachWebSession(this,uid,email,refresh);ok=true;}catch(Exception ignored){}
                final boolean verified=ok;
                runOnUiThread(()->{
                    pairing=false;settingsButton.setEnabled(true);syncButton.setEnabled(true);
                    if(verified){MainActivity.schedule(this);openSyncScreen();}
                    else note("Collegamento non riuscito. Riprova dalle impostazioni di sincronizzazione.");
                });
            });
        });
    }
    // A changed diary account must not silently continue syncing into another account.
    private void checkWebAccount(){
        if(!visible||!diaryPage())return;
        web.evaluateJavascript(ACCOUNT_JS,raw->{
            if(!diaryPage())return;
            JSONObject account=jsonResult(raw);
            if(account==null)return; // Firebase can still be loading; never pause on this alone.
            String uid=account.optString("uid"),linked=Bridge.uid(this);
            if(!uid.isEmpty()&&uid.equals(linked))Bridge.prefs(this).edit().putString("diaryUid",linked).apply();
            boolean signedOut=uid.isEmpty()&&linked.equals(Bridge.prefs(this).getString("diaryUid","__never__"));
            if(!linked.isEmpty()&&(signedOut||(!uid.isEmpty()&&!uid.equals(linked)))&&Bridge.enabled(this)){
                Bridge.prefs(this).edit().putBoolean("enabled",false).commit();
                MainActivity.schedule(this);
                Bridge.status(this,signedOut?"Sincronizzazione in pausa: sei uscito dal diario.":"Sincronizzazione in pausa: il diario è aperto con un altro account.");
                note(signedOut?"Uscita dal diario: sincronizzazione messa in pausa.":"Account del diario diverso: sincronizzazione messa in pausa.");
            }
        });
    }
    private final Runnable accountCheck=new Runnable(){public void run(){if(visible){checkWebAccount();ui.postDelayed(this,3500);}}};
    @Override protected void onResume(){super.onResume();visible=true;if(web!=null)web.onResume();ui.removeCallbacks(accountCheck);ui.post(accountCheck);}
    @Override protected void onPause(){visible=false;ui.removeCallbacks(accountCheck);if(web!=null)web.onPause();super.onPause();}
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);if(web!=null)web.saveState(out);}
    @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onDestroy(){
        ui.removeCallbacks(accountCheck);
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
        clearExport();if(web!=null){web.destroy();web=null;}super.onDestroy();
    }
    private void beginBlobExport(String url,String mime,String disposition){
        if(exportKey!=null||exportFile!=null){note("Completa prima il download in corso.");return;}
        exportKey="__gjExport_"+UUID.randomUUID().toString().replace("-","");
        exportMime=mime==null||mime.isEmpty()?"application/octet-stream":mime;
        exportName=URLUtil.guessFileName(url,disposition,mime);
        final String key=exportKey;
        String script="(function(){var k="+JSONObject.quote(key)+",u="+JSONObject.quote(url)+";window[k]={state:'loading'};var name=window.__gjHostLast&&window.__gjHostLast.url===u?window.__gjHostLast.name:'';fetch(u).then(function(r){return r.blob();}).then(function(b){window[k]={state:'ready',blob:b,size:b.size,mime:b.type,name:name};}).catch(function(){window[k]={state:'error'};});})()";
        web.evaluateJavascript(script,ignored->pollExportStart(key,0));
    }
    private void pollExportStart(String key,int tries){
        if(!key.equals(exportKey)||!trustedPage()){failExport();return;}
        web.evaluateJavascript("(function(){var x=window["+JSONObject.quote(key)+"];return x?JSON.stringify({state:x.state,size:x.size,mime:x.mime,name:x.name}):null;})()",raw->{
            if(!key.equals(exportKey))return;JSONObject v=jsonResult(raw);
            if(v!=null&&"ready".equals(v.optString("state"))){
                exportSize=v.optLong("size",-1);exportOffset=0;
                if(exportSize<0){failExport();return;}
                String n=v.optString("name");if(!n.isEmpty())exportName=n;
                String m=v.optString("mime");if(!m.isEmpty())exportMime=m;
                exportName=exportName.replaceAll("[/\\\\\\p{Cntrl}]","_");if(exportName.isEmpty())exportName="gymjourney-export";
                try{exportFile=File.createTempFile("gj-export-",".tmp",getCacheDir());exportOut=new BufferedOutputStream(new FileOutputStream(exportFile));}
                catch(IOException e){failExport();return;}
                nextChunk(key);
            }else if(v!=null&&"error".equals(v.optString("state"))||tries>120)failExport();
            else ui.postDelayed(()->pollExportStart(key,tries+1),100);
        });
    }
    private void nextChunk(String key){
        if(!key.equals(exportKey)||!trustedPage()){failExport();return;}
        if(exportOffset>=exportSize){
            try{exportOut.close();exportOut=null;}catch(IOException e){failExport();return;}
            web.evaluateJavascript("delete window["+JSONObject.quote(key)+"]",null);
            exportKey=null;
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(exportMime).putExtra(Intent.EXTRA_TITLE,exportName);
            try{startActivityForResult(i,SAVE_FILE);}catch(ActivityNotFoundException e){failExport();}
            return;
        }
        long end=Math.min(exportSize,exportOffset+CHUNK);
        String js="(function(){var x=window["+JSONObject.quote(key)+"];if(!x||!x.blob)return;x.part=null;var r=new FileReader();r.onload=function(){x.part=String(r.result).split(',')[1]||'';};r.onerror=function(){x.part='!';};r.readAsDataURL(x.blob.slice("+exportOffset+","+end+"));})()";
        web.evaluateJavascript(js,ignored->pollChunk(key,end,0));
    }
    private void pollChunk(String key,long end,int tries){
        if(!key.equals(exportKey)||!trustedPage()){failExport();return;}
        web.evaluateJavascript("(function(){var x=window["+JSONObject.quote(key)+"];return x?x.part:null;})()",raw->{
            if(!key.equals(exportKey))return;
            Object decoded=null;try{decoded=new JSONTokener(raw).nextValue();}catch(Exception ignored){}
            if(decoded instanceof String){
                try{byte[] bytes=android.util.Base64.decode((String)decoded,android.util.Base64.DEFAULT);if(bytes.length!=end-exportOffset)throw new IOException("Dimensione non valida");exportOut.write(bytes);exportOffset=end;nextChunk(key);}
                catch(Exception e){failExport();}
            }else if(tries>60)failExport();
            else ui.postDelayed(()->pollChunk(key,end,tries+1),60);
        });
    }
    private void failExport(){clearExport();note("Impossibile salvare il file. Riprova dal diario.");}
    private void clearExport(){
        if(exportKey!=null&&trustedPage())web.evaluateJavascript("delete window["+JSONObject.quote(exportKey)+"]",null);
        exportKey=null;
        if(exportOut!=null){try{exportOut.close();}catch(IOException ignored){}exportOut=null;}
        if(exportFile!=null){exportFile.delete();exportFile=null;}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK_FILE){if(picker!=null){picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));picker=null;}return;}
        if(request==SAVE_FILE){
            File source=exportFile;exportFile=null;
            if(source==null)return;
            Uri target=result==RESULT_OK&&data!=null?data.getData():null;
            if(target==null){source.delete();return;}
            new Thread(()->{
                boolean ok=false;
                try(InputStream in=new FileInputStream(source);OutputStream out=getContentResolver().openOutputStream(target)){
                    if(out==null)throw new IOException("File non disponibile");byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)out.write(b,0,n);ok=true;
                }catch(IOException ignored){}finally{source.delete();}
                final boolean saved=ok;runOnUiThread(()->note(saved?"File salvato.":"Salvataggio non riuscito."));
            }).start();
        }
    }
}
