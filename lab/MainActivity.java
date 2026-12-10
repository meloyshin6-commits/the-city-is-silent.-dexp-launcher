package studio.varden.androidlab;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.*;
import android.view.View;
import android.util.Log;
import java.io.*;
import java.util.*;
public class MainActivity extends Activity {
  private static final String HOST="vars-lab.invalid";
  private WebView web;
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().getDecorView().setSystemUiVisibility(5894);
    web=new WebView(this);
    setContentView(web);
    WebView.setWebContentsDebuggingEnabled(true);
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onConsoleMessage(ConsoleMessage m){
        Log.i("VARS_WEB",m.messageLevel()+" "+m.message()+" @"+m.lineNumber()); return true;
      }
    });
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !local(r.getUrl());}
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();
        if(!local(u)) return reply("text/plain",403,new ByteArrayInputStream("Offline test lab".getBytes()));
        String p=u.getPath(); if(p==null || p.contains("..") || p.contains("\\")) return reply("text/plain",403,new ByteArrayInputStream(new byte[0]));
        if(p.endsWith("/"))p+="index.html";
        try{return reply(mime(p),200,getAssets().open("site"+p));}
        catch(IOException e){return reply("text/plain",404,new ByteArrayInputStream(new byte[0]));}
      }
      @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){Log.e("VARS_WEB","RENDER_PROCESS_GONE");finish();return true;}
    });
    web.loadUrl("https://"+HOST+"/visual-lab/0.4.30/index.html");
  }
  static boolean local(Uri u){return "https".equals(u.getScheme()) && HOST.equals(u.getHost());}
  static String mime(String p){if(p.endsWith(".html"))return "text/html";if(p.endsWith(".js")||p.endsWith(".mjs"))return "application/javascript";if(p.endsWith(".css"))return "text/css";if(p.endsWith(".png"))return "image/png";if(p.endsWith(".webp"))return "image/webp";if(p.endsWith(".svg"))return "image/svg+xml";if(p.endsWith(".jpg")||p.endsWith(".jpeg"))return "image/jpeg";if(p.endsWith(".mp3"))return "audio/mpeg";if(p.endsWith(".ogg"))return "audio/ogg";if(p.endsWith(".mp4"))return "video/mp4";if(p.endsWith(".json"))return "application/json";return "application/octet-stream";}
  static WebResourceResponse reply(String mime,int status,InputStream stream){
    Map<String,String> h=new HashMap<>();
    h.put("Cache-Control","no-store");
    h.put("Content-Security-Policy","default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-src 'none'; form-action 'none'; object-src 'none'");
    return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("javascript")?"UTF-8":null,status,status==200?"OK":status==403?"Forbidden":"Not Found",h,stream);
  }
}
