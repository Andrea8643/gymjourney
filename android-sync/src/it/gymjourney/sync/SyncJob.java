package it.gymjourney.sync;
import android.app.job.*;
public class SyncJob extends JobService {
    @Override public boolean onStartJob(JobParameters p){
        if(!Bridge.enabled(this)||!Bridge.has(this,Bridge.BG))return false;
        Bridge.EXEC.execute(()->{try{Bridge.status(this,Bridge.sync(this,false));jobFinished(p,false);}catch(Exception e){Bridge.status(this,"Ultimo invio non riuscito; controlla i permessi o la rete.");jobFinished(p,true);}});return true;}
    @Override public boolean onStopJob(JobParameters p){return Bridge.enabled(this);}
}
