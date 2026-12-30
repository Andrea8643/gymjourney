package it.gymjourney.sync;
import java.net.URI;

/** Only the existing HTTPS GymJourney deployment can be embedded or hand off a session. */
final class WebOrigin {
    static final String HOME="https://andrea8643.github.io/gymjourney/";
    static boolean trusted(String url){
        if(url==null)return false;
        try{
            URI u=new URI(url);
            if(!"https".equals(u.getScheme())||!"andrea8643.github.io".equalsIgnoreCase(u.getHost())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443))return false;
            String path=u.getPath();
            if(path==null||!path.startsWith("/gymjourney/")||path.indexOf('\\')>=0)return false;
            for(String part:path.split("/",-1))if(part.equals(".")||part.equals(".."))return false;
            return true;
        }catch(Exception e){return false;}
    }
    static boolean diary(String url){
        if(!trusted(url))return false;
        String p=URI.create(url).getPath();
        return "/gymjourney/".equals(p)||"/gymjourney/index.html".equals(p);
    }
}
