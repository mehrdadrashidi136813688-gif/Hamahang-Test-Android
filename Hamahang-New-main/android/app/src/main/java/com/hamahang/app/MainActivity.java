package com.hamahang.app;

import androidx.activity.ComponentActivity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import com.journeyapps.barcodescanner.ScanContract;
import com.journeyapps.barcodescanner.ScanOptions;
import androidx.activity.result.ActivityResultLauncher;

public class MainActivity extends ComponentActivity {
    private WebView webView;
    private long lastBackPress = 0;
    private final ActivityResultLauncher<ScanOptions> barcodeLauncher = registerForActivityResult(new ScanContract(), result -> {
        if (result.getContents() != null && webView != null) {
            String value = org.json.JSONObject.quote(result.getContents());
            webView.evaluateJavascript("window.onNativeBarcodeResult && window.onNativeBarcodeResult(" + value + ")", null);
        }
    });

    public class ScannerBridge {
        @JavascriptInterface public void startScan() {
            runOnUiThread(() -> {
                ScanOptions options = new ScanOptions();
                options.setDesiredBarcodeFormats(ScanOptions.ALL_CODE_TYPES);
                options.setPrompt("کد QR یا بارکد را در کادر قرار دهید");
                options.setBeepEnabled(false);
                options.setOrientationLocked(false);
                barcodeLauncher.launch(options);
            });
        }
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new ScannerBridge(), "AndroidScanner");
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("window.hamahangHandleBack ? window.hamahangHandleBack() : false", value -> {
                if (!"true".equals(value)) {
                    long now = System.currentTimeMillis();
                    if (now - lastBackPress < 2000) finish();
                    else { lastBackPress = now; Toast.makeText(this, "برای خروج، یک بار دیگر بازگشت را بزنید", Toast.LENGTH_SHORT).show(); }
                }
            });
        } else super.onBackPressed();
    }
}
