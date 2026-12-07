package studio.varden.cityissilent;
import android.app.Activity;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebChromeClient;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;

public class MainActivity extends Activity {
 private WebView web;
 private static final String HOST="appassets.androidplatform.net";
 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  web=new WebView(this);
  setContentView(web);
  web.setBackgroundColor(0xff0e1012);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.getSettings().setMediaPlaybackRequiresUserGesture(false);
  web.getSettings().setTextZoom(100);
  WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
    if("https".equals(request.getUrl().getScheme())&&HOST.equals(request.getUrl().getHost()))return loader.shouldInterceptRequest(request.getUrl());
    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return !("https".equals(req.getUrl().getScheme())&&HOST.equals(req.getUrl().getHost()));}
  });
  web.setWebChromeClient(new WebChromeClient());
  web.loadUrl("https://"+HOST+"/assets/index.html");
  immersive();
 }
 private void immersive(){
  if(android.os.Build.VERSION.SDK_INT>=30){
   WindowInsetsController c=getWindow().getInsetsController();
   if(c!=null){c.hide(WindowInsets.Type.systemBars());c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}
  } else getWindow().getDecorView().setSystemUiVisibility(5894);
 }
 @Override public void onWindowFocusChanged(boolean hasFocus){super.onWindowFocusChanged(hasFocus);if(hasFocus)immersive();}
 @Override protected void onPause(){super.onPause();if(web!=null){web.onPause();web.pauseTimers();}}
 @Override protected void onResume(){super.onResume();if(web!=null){web.onResume();web.resumeTimers();}immersive();}
 @Override protected void onDestroy(){if(web!=null){web.destroy();web=null;}super.onDestroy();}
}
