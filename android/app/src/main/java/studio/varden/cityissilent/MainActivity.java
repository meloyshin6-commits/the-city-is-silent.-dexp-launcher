package studio.varden.cityissilent;
import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.ImpressionData;
import com.yandex.mobile.ads.rewarded.Reward;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;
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
 private final Handler handler=new Handler(Looper.getMainLooper());
 private RewardedAdLoader adLoader;
 private RewardedAd currentAd;
 private boolean sdkReady, busy, showing, destroyed;
 private int activeToken=-1;
 private Runnable loadTimeout;
 private static final String AD_UNIT=BuildConfig.DEBUG?"demo-rewarded-yandex":"R-M-20612483-1";
 public final class CityAdsBridge {
  @JavascriptInterface public String getVersionName(){return BuildConfig.VERSION_NAME;}
  @JavascriptInterface public void showRewarded(int token){runOnUiThread(()->requestRewarded(token));}
 }
 private boolean resumed;
 private boolean hasWindowFocus;
 private final java.util.ArrayDeque<String> pendingEvents=new java.util.ArrayDeque<>();
 private final Runnable flushEvents=()->{if(destroyed||web==null||!resumed||!hasWindowFocus)return;while(!pendingEvents.isEmpty())web.evaluateJavascript(pendingEvents.removeFirst(),null);};
 private void event(int token,String status){event(token,status,"");}
 private void event(int token,String status,String detail){
  android.util.Log.i("CityAds",status+" "+detail);
  if(destroyed)return;
  String script="window.cityAdEvent&&window.cityAdEvent("+token+","+org.json.JSONObject.quote(status)+","+org.json.JSONObject.quote(detail)+")";
  pendingEvents.add(script);
  handler.removeCallbacks(flushEvents);
  if(resumed&&hasWindowFocus)handler.postDelayed(flushEvents,(status.equals("closed")||status.equals("error"))?180:0);
 }
 private boolean valid(int token){return !destroyed&&busy&&activeToken==token;}
 private void finishAd(int token,String status){finishAd(token,status,"");}
 private void finishAd(int token,String status,String detail){
  if(!valid(token))return;
  if(loadTimeout!=null){handler.removeCallbacks(loadTimeout);loadTimeout=null;}
  if(adLoader!=null){if(!showing)adLoader.cancelLoading();adLoader=null;}
  if(currentAd!=null){currentAd.setAdEventListener(null);currentAd=null;}
  busy=false;showing=false;event(token,status,detail);
 }
 private void requestRewarded(int token){
  if(destroyed||busy){event(token,"error");return;}
  busy=true;activeToken=token;
  loadTimeout=()->{if(valid(token)&&!showing)finishAd(token,"error","Тайм-аут загрузки SDK");};
  handler.postDelayed(loadTimeout,30000);
  event(token,"loading",BuildConfig.DEBUG?"Тестовый блок Яндекса":"Релизный блок Яндекса");
  try{
   if(sdkReady){loadRewarded(token);return;}
   YandexAds.setUserConsent(false);
   YandexAds.setLocationTracking(false);
   YandexAds.initialize(this,()->{sdkReady=true;if(valid(token))loadRewarded(token);});
  }catch(Exception e){finishAd(token,"error",e.getClass().getSimpleName()+": "+String.valueOf(e.getMessage()));}
 }
 private void loadRewarded(int token){
  try{
   if(adLoader==null)adLoader=new RewardedAdLoader(this);
   adLoader.loadAd(new AdRequest.Builder(AD_UNIT).build(),new RewardedAdLoadListener(){
    @Override public void onAdLoaded(RewardedAd ad){
     if(!valid(token))return;
     currentAd=ad;
     if(loadTimeout!=null){handler.removeCallbacks(loadTimeout);loadTimeout=null;}
     ad.setAdEventListener(new RewardedAdEventListener(){
      private boolean rewarded;
      @Override public void onAdShown(){event(token,"shown");}
      @Override public void onAdFailedToShow(AdError error){finishAd(token,"error",error.toString());}
      @Override public void onAdDismissed(){finishAd(token,"closed");}
      @Override public void onAdClicked(){}
      @Override public void onAdImpression(ImpressionData data){}
      @Override public void onRewarded(Reward reward){if(valid(token)&&!rewarded){rewarded=true;event(token,"reward");}}
     });
     try{showing=true;ad.show(MainActivity.this);}catch(Exception e){finishAd(token,"error",e.getClass().getSimpleName()+": "+String.valueOf(e.getMessage()));}
    }
    @Override public void onAdFailedToLoad(AdRequestError error){finishAd(token,"error","Код "+error.getCode()+": "+error.getDescription());}
   });
  }catch(Exception e){finishAd(token,"error",e.getClass().getSimpleName()+": "+String.valueOf(e.getMessage()));}
 }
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
  web.addJavascriptInterface(new CityAdsBridge(),"CityAds");
  web.loadUrl("https://"+HOST+"/assets/index.html");
  immersive();
 }
 private void immersive(){
  if(android.os.Build.VERSION.SDK_INT>=30){
   WindowInsetsController c=getWindow().getInsetsController();
   if(c!=null){c.hide(WindowInsets.Type.systemBars());c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}
  } else getWindow().getDecorView().setSystemUiVisibility(5894);
 }
 @Override public void onWindowFocusChanged(boolean hasFocus){super.onWindowFocusChanged(hasFocus);hasWindowFocus=hasFocus;if(hasFocus){immersive();handler.removeCallbacks(flushEvents);handler.postDelayed(flushEvents,180);}}
 @Override protected void onPause(){resumed=false;super.onPause();if(web!=null)web.onPause();}
 @Override protected void onResume(){super.onResume();resumed=true;if(web!=null)web.onResume();immersive();handler.removeCallbacks(flushEvents);handler.postDelayed(flushEvents,180);}
 @Override protected void onDestroy(){destroyed=true;handler.removeCallbacksAndMessages(null);if(adLoader!=null)adLoader.cancelLoading();if(currentAd!=null)currentAd.setAdEventListener(null);if(web!=null){web.removeJavascriptInterface("CityAds");web.destroy();web=null;}super.onDestroy();}
}
