package it.gymjourney.sync;
import android.content.*;
import android.content.pm.PackageManager;
import android.health.connect.*;
import android.health.connect.datatypes.*;
import android.health.connect.datatypes.units.*;
import android.os.OutcomeReceiver;
import android.security.keystore.*;
import android.util.Base64;
import org.json.*;
import java.util.concurrent.*;
import java.util.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.time.*;

final class Bridge {
    static final String NUT="android.permission.health.READ_NUTRITION", STEPS="android.permission.health.READ_STEPS", BG="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND";
    static final String APP="com.cronometer.android.gold";
    // Public Firebase web configuration. Authorization always comes from the signed-in user and existing owner rules.
    private static final String API="AIzaSyCBKM666qESfZA_nPCGYBqE1ddroFJGY9Y";
    private static final String DOC="projects/gymjourney-2df4b/databases/(default)/documents";
    private static final String BASE="https://firestore.googleapis.com/v1/"+DOC;
    private static final String KEY="gj.android.sync.v1";
    static final ExecutorService EXEC=Executors.newSingleThreadExecutor();
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("gj_sync",Context.MODE_PRIVATE);}
    static boolean has(Context c,String perm){return c.checkSelfPermission(perm)==PackageManager.PERMISSION_GRANTED;}
    static boolean loggedIn(Context c){return prefs(c).contains("session");}
    static boolean enabled(Context c){return prefs(c).getBoolean("enabled",false);}
    static String status(Context c){return prefs(c).getString("status","Non ancora sincronizzato.");}
    static void status(Context c,String msg){prefs(c).edit().putString("status",msg).commit();}
    static JSONObject obj(Object... args)throws JSONException {JSONObject j=new JSONObject();for(int i=0;i<args.length;i+=2)j.put((String)args[i],args[i+1]);return j;}
    static JSONObject field(String type,Object value)throws JSONException{return obj(type,value);}
    private static SecretKey key()throws Exception{
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(!ks.containsAlias(KEY)){KeyGenerator kg=KeyGenerator.getInstance("AES","AndroidKeyStore");kg.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());kg.generateKey();}
        return (SecretKey)ks.getKey(KEY,null);
    }
    private static void save(Context c,JSONObject a)throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());
        String value=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(a.toString().getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
        if(!prefs(c).edit().putString("session",value).commit())throw new IOException("Impossibile salvare la sessione.");
    }
    private static JSONObject session(Context c)throws Exception {
        String v=prefs(c).getString("session",null);
        if(v==null)throw new IOException("Accedi a GymJourney.");
        String[] parts=v.split(":",2);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new JSONObject(new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));
    }
    static synchronized void signOut(Context c)throws Exception {
        prefs(c).edit().clear().commit();KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);ks.deleteEntry(KEY);
    }
    static final class HttpError extends IOException {final int code; HttpError(int code){super("Errore di connessione ("+code+").");this.code=code;}}
    static String utf8(InputStream in)throws Exception {try(InputStream input=in; ByteArrayOutputStream b=new ByteArrayOutputStream()){byte[] a=new byte[8192];int n;while((n=input.read(a))!=-1){if(b.size()+n>1000000)throw new IOException("Risposta inattesa.");b.write(a,0,n);}return b.toString("UTF-8");}}
    static JSONObject request(String url,String method,String token,String contentType,String data)throws Exception {
        HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();conn.setConnectTimeout(15000);conn.setReadTimeout(20000);conn.setRequestMethod(method);conn.setInstanceFollowRedirects(false);
        try{if(token!=null)conn.setRequestProperty("Authorization","Bearer "+token);
            if(data!=null){conn.setDoOutput(true);conn.setRequestProperty("Content-Type",contentType);try(OutputStream out=conn.getOutputStream()){out.write(data.getBytes(StandardCharsets.UTF_8));}}
            int code=conn.getResponseCode();if(code<200||code>=300)throw new HttpError(code);
            return new JSONObject(utf8(conn.getInputStream()));
        }finally{conn.disconnect();}
    }
    static synchronized void login(Context c,String email,String password)throws Exception{
        JSONObject res=request("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+API,"POST",null,"application/json",obj("email",email,"password",password,"returnSecureToken",true).toString());
        String uid=res.getString("localId");if(!uid.matches("[A-Za-z0-9_-]{1,128}"))throw new IOException("Account non valido.");
        save(c,obj("uid",uid,"refresh",res.getString("refreshToken"),"email",email));prefs(c).edit().putBoolean("enabled",false).commit();
        status(c,"Account collegato. Concedi i permessi e attiva la sincronizzazione.");
    }
    static String email(Context c){try{return session(c).getString("email");}catch(Exception e){return "";}}
    static String uid(Context c){try{return session(c).getString("uid");}catch(Exception e){return "";}}
    // Explicit, local handoff of the existing Firebase session from the trusted in-app diary.
    // Validate the token's owner with Firebase before persisting anything. No password is passed.
    static synchronized void attachWebSession(Context c,String uid,String email,String refresh)throws Exception{
        if(!uid.matches("[A-Za-z0-9_-]{1,128}")||refresh.isEmpty())throw new IOException("Sessione non valida.");
        JSONObject res=request("https://securetoken.googleapis.com/v1/token?key="+API,"POST",null,"application/x-www-form-urlencoded","grant_type=refresh_token&refresh_token="+URLEncoder.encode(refresh,"UTF-8"));
        if(!uid.equals(res.getString("user_id")))throw new IOException("Account non corrispondente.");
        save(c,obj("uid",uid,"refresh",res.getString("refresh_token"),"email",email));
        prefs(c).edit().putBoolean("enabled",false).putString("status","Account collegato. Concedi i permessi e attiva la sincronizzazione.").commit();
    }
    private static JSONObject token(Context c)throws Exception{
        JSONObject a=session(c);
        JSONObject res=request("https://securetoken.googleapis.com/v1/token?key="+API,"POST",null,"application/x-www-form-urlencoded","grant_type=refresh_token&refresh_token="+URLEncoder.encode(a.getString("refresh"),"UTF-8"));
        if(!a.getString("uid").equals(res.getString("user_id")))throw new IOException("Account non corrispondente.");
        a.put("refresh",res.getString("refresh_token"));save(c,a);
        return obj("uid",a.getString("uid"),"token",res.getString("id_token"));
    }
    private static JSONObject get(String path,String token)throws Exception{
        try{return request(BASE+"/"+path,"GET",token,null,null);}
        catch(HttpError e){if(e.code==404)return null;throw e;}
    }
    private static JSONObject serverStamp()throws Exception{return obj("fieldPath","_u","setToServerValue","REQUEST_TIME");}
    static synchronized String sync(Context c,boolean activate)throws Exception{
        if(!loggedIn(c))throw new IOException("Accedi a GymJourney.");
        if(!activate&&!enabled(c))return "Sincronizzazione in pausa.";
        if(!has(c,NUT)&&!has(c,STEPS))throw new IOException("Concedi almeno un permesso di lettura.");
        JSONObject auth=token(c);String uid=auth.getString("uid"),tok=auth.getString("token");
        String prefix="users/"+uid+"/";
        JSONObject cfg=get(prefix+"settings/yazio-sync",tok);
        boolean configured=false;
        try { configured=cfg!=null && "true".equals(cfg.getJSONObject("fields").getJSONObject("f").getJSONObject("mapValue").getJSONObject("fields").getJSONObject("enabled").optString("stringValue")) && !cfg.getJSONObject("fields").has("_del"); } catch(JSONException ignored){}
        if(!configured&&!activate){prefs(c).edit().putBoolean("enabled",false).commit();return "Sincronizzazione disattivata nelle impostazioni GymJourney.";}
        JSONArray writes=new JSONArray();
        if(!configured)writes.put(obj("update",obj("name",DOC+"/"+prefix+"settings/yazio-sync","fields",obj("f",field("mapValue",obj("fields",obj("enabled",field("stringValue","true")))))),"updateMask",obj("fieldPaths",new JSONArray().put("f.enabled").put("_del")),"updateTransforms",new JSONArray().put(serverStamp())));
        LocalDate day=LocalDate.now();Snapshot sample=read(c,day);
        if(sample.nutrition||sample.steps!=null){
            String path=prefix+"yazioInbox/"+day+(sample.nutrition?"":"-steps");
            JSONObject fields=sample.fields(day),previous=get(path,tok);
            boolean equal=previous!=null && sameTotals(fields,previous.optJSONObject("fields"));
            if(!equal){
                JSONObject pre=previous==null?obj("exists",false):obj("updateTime",previous.getString("updateTime"));
                writes.put(obj("update",obj("name",DOC+"/"+path,"fields",fields),"currentDocument",pre));
            }
        }
        if(!activate&&!enabled(c))return "Sincronizzazione in pausa.";
        if(writes.length()>0)request(BASE+":commit","POST",tok,"application/json",obj("writes",writes).toString());
        prefs(c).edit().putBoolean("enabled",true).commit();
        if(!sample.nutrition&&sample.steps==null)return "Collegato. In attesa dei dati da Health Connect.";
        return "Dati ricevuti da Health Connect e "+(writes.length()>0?"inviati":"già inviati")+" a GymJourney. Apri GymJourney per applicarli.";
    }
    private static boolean sameTotals(JSONObject a,JSONObject b)throws Exception {
        if(b==null)return false;
        for(String k:new String[]{"date","source","kcal","protein","carbs","fat","steps"}){
            JSONObject x=a.optJSONObject(k),y=b.optJSONObject(k);
            if(x==null||y==null){if(x!=y)return false;continue;}
            if(k.equals("date")||k.equals("source")){if(!x.optString("stringValue").equals(y.optString("stringValue")))return false;}
            else if(k.equals("steps")){if(!x.optString("integerValue").equals(y.optString("integerValue")))return false;}
            else if(Double.compare(x.optDouble("doubleValue",Double.NaN),y.optDouble("doubleValue",Double.NaN))!=0)return false;
        }
        return true;
    }
    static class Snapshot {
        boolean nutrition=false; Double kcal,protein,carbs,fat;Long steps;
        JSONObject fields(LocalDate day)throws Exception{
            JSONObject f=obj("date",field("stringValue",day.toString()),"source",field("stringValue","Health Connect"),"capturedAt",field("timestampValue",Instant.now().toString()),"pending",field("booleanValue",true));
            if(nutrition){f.put("kcal",field("doubleValue",kcal));if(protein!=null)f.put("protein",field("doubleValue",protein));if(carbs!=null)f.put("carbs",field("doubleValue",carbs));if(fat!=null)f.put("fat",field("doubleValue",fat));}
            if(steps!=null)f.put("steps",field("integerValue",Long.toString(steps)));
            return f;
        }
    }
    static Double positive(Double x){return x!=null && Double.isFinite(x)&&x>=0?x:null;}
    static double kcal(double cal){return cal/1000.0;}
    private static <T> AggregateRecordsResponse<T> aggregate(HealthConnectManager m,AggregateRecordsRequest<T> request)throws Exception{
        CompletableFuture<AggregateRecordsResponse<T>> f=new CompletableFuture<>();
        m.aggregate(request,Runnable::run,new OutcomeReceiver<AggregateRecordsResponse<T>,HealthConnectException>(){
           public void onResult(AggregateRecordsResponse<T> value){f.complete(value);}
           public void onError(HealthConnectException error){f.completeExceptionally(error);}
        });return f.get(20,TimeUnit.SECONDS);
    }
    static Snapshot read(Context c,LocalDate day)throws Exception{
        HealthConnectManager m=c.getSystemService(HealthConnectManager.class);if(m==null)throw new IOException("Health Connect non disponibile.");
        ZoneId zone=ZoneId.systemDefault();
        TimeInstantRangeFilter filter=new TimeInstantRangeFilter.Builder().setStartTime(day.atStartOfDay(zone).toInstant()).setEndTime(day.plusDays(1).atStartOfDay(zone).toInstant()).build();
        Snapshot s=new Snapshot();DataOrigin origin=new DataOrigin.Builder().setPackageName(APP).build();
        // Keep nutrition restricted to Cronometer, never import expended energy or unrelated apps.
        if(has(c,NUT)){
            AggregateRecordsResponse<Energy> er=aggregate(m,new AggregateRecordsRequest.Builder<Energy>(filter).addDataOriginsFilter(origin).addAggregationType(NutritionRecord.ENERGY_TOTAL).build());
            Energy e=er.get(NutritionRecord.ENERGY_TOTAL);
            if(e!=null && positive(kcal(e.getInCalories()))!=null && kcal(e.getInCalories())>0){
                s.nutrition=true;s.kcal=kcal(e.getInCalories());
                AggregateRecordsResponse<Mass> r=aggregate(m,new AggregateRecordsRequest.Builder<Mass>(filter).addDataOriginsFilter(origin).addAggregationType(NutritionRecord.PROTEIN_TOTAL).addAggregationType(NutritionRecord.TOTAL_CARBOHYDRATE_TOTAL).addAggregationType(NutritionRecord.TOTAL_FAT_TOTAL).build());
                Mass p=r.get(NutritionRecord.PROTEIN_TOTAL),a=r.get(NutritionRecord.TOTAL_CARBOHYDRATE_TOTAL),f=r.get(NutritionRecord.TOTAL_FAT_TOTAL);
                s.protein=p==null?null:positive(p.getInGrams());s.carbs=a==null?null:positive(a.getInGrams());s.fat=f==null?null:positive(f.getInGrams());
            }
        }
        // Native aggregation handles overlapping device streams; no raw sample addition.
        if(has(c,STEPS)){
            Long v=aggregate(m,new AggregateRecordsRequest.Builder<Long>(filter).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build()).get(StepsRecord.STEPS_COUNT_TOTAL);
            if(v!=null&&v>=0&&v<=100000)s.steps=v;
        }
        return s;
    }
}
