package com.hamahang.app;

import androidx.webkit.WebResourceErrorCompat;
import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import org.json.JSONTokener;

public class MainActivity extends Activity {
    private static final int MEDIA_PERMISSION_REQUEST = 4105;
    private static final int FILE_CHOOSER_REQUEST = 4103;
    private static final int BACKUP_CREATE_REQUEST = 4104;
    private static final String APP_ASSET_HOST = "appassets.androidplatform.net";
    private static final String LEGACY_FILE_URL = "file:///android_asset/index.html";
    private static final String LOCAL_ASSET_URL = "https://" + APP_ASSET_HOST + "/assets/index.html";

    private WebView webView;
    private int initialRequestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    private volatile boolean legacyMigrationMode = true;
    private String legacyStorageJson;
    private PermissionRequest pendingMediaRequest;
    private ValueCallback<Uri[]> pendingFileChooserCallback;
    private String pendingBackupBase64;
    private OnBackInvokedCallback backInvokedCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initialRequestedOrientation = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE
                ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
                : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        applyImmersiveMode();

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        // File access is enabled only during the one-time legacy localStorage migration.
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (legacyMigrationMode && isLegacyAssetUrl(uri)) return null;
                WebResourceResponse localResponse = assetLoader.shouldInterceptRequest(uri);
                if (localResponse != null) return localResponse;
                if (uri != null && ("content".equalsIgnoreCase(uri.getScheme())
                        || "data".equalsIgnoreCase(uri.getScheme())
                        || "blob".equalsIgnoreCase(uri.getScheme()))) return null;
                return blockedResponse();
            }

            @Override
            @SuppressWarnings("deprecation")
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                Uri uri = Uri.parse(url);
                if (legacyMigrationMode && isLegacyAssetUrl(uri)) return null;
                WebResourceResponse localResponse = assetLoader.shouldInterceptRequest(uri);
                if (localResponse != null) return localResponse;
                if ("content".equalsIgnoreCase(uri.getScheme())
                        || "data".equalsIgnoreCase(uri.getScheme())
                        || "blob".equalsIgnoreCase(uri.getScheme())) return null;
                return blockedResponse();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (legacyMigrationMode && isLegacyAssetUrl(uri)) return false;
                return !isLocalAssetUrl(uri);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                Uri finishedUri = Uri.parse(url);
                if (legacyMigrationMode && isLegacyAssetUrl(finishedUri)
                        && "/android_asset/index.html".equals(finishedUri.getPath())) {
                    captureLegacyStorageAndSwitchOrigin();
                } else if (!legacyMigrationMode && isLocalAssetUrl(finishedUri)) {
                    completeLegacyStorageMigration();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                       WebResourceErrorCompat error) {
                super.onReceivedError(view, request, error);
                if (legacyMigrationMode && request.isForMainFrame()) {
                    legacyMigrationMode = false;
                    webView.getSettings().setAllowFileAccess(false);
                    webView.loadUrl(LOCAL_ASSET_URL);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> handleWebPermissionRequest(request));
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingMediaRequest == request) pendingMediaRequest = null;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (pendingFileChooserCallback != null) {
                    pendingFileChooserCallback.onReceiveValue(null);
                }
                pendingFileChooserCallback = filePathCallback;
                try {
                    Intent chooserIntent = fileChooserParams.createIntent();
                    startActivityForResult(chooserIntent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException exception) {
                    pendingFileChooserCallback = null;
                    filePathCallback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "برنامه‌ای برای انتخاب فایل پیدا نشد.", Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });

        // The JavaScript bridge is only exposed to the bundled app origin.
        webView.addJavascriptInterface(new HamahangNativeBridge(), "HamahangNative");
        webView.setVisibility(View.INVISIBLE);
        setContentView(webView);
        webView.loadUrl(LEGACY_FILE_URL);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backInvokedCallback = this::handleBackAction;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    backInvokedCallback
            );
        }
    }

    private boolean isLegacyAssetUrl(@Nullable Uri uri) {
        return uri != null && "file".equalsIgnoreCase(uri.getScheme())
                && uri.getPath() != null && uri.getPath().startsWith("/android_asset/");
    }

    private void captureLegacyStorageAndSwitchOrigin() {
        if (webView == null || !legacyMigrationMode) return;
        String extractionScript = "(function(){try{"
                + "const keys=['hamahang_profile_v2','hamahang_requests_v2','hamahang_favorites_v2','hamahang_photo_projects_v2','hamahang_settings_v2'];"
                + "const values={};keys.forEach(k=>values[k]=localStorage.getItem(k));"
                + "return JSON.stringify(values);"
                + "}catch(e){return null;}})()";
        webView.evaluateJavascript(extractionScript, result -> {
            try {
                Object parsed = new JSONTokener(result == null ? "null" : result).nextValue();
                if (parsed instanceof String) legacyStorageJson = (String) parsed;
            } catch (Exception ignored) {
                legacyStorageJson = null;
            }
            legacyMigrationMode = false;
            if (webView != null) {
                webView.getSettings().setAllowFileAccess(false);
                webView.loadUrl(LOCAL_ASSET_URL);
            }
        });
    }

    private void completeLegacyStorageMigration() {
        if (webView == null) return;
        if (legacyStorageJson == null || legacyStorageJson.isEmpty()) {
            webView.setVisibility(View.VISIBLE);
            return;
        }
        String encoded = Base64.encodeToString(
                legacyStorageJson.getBytes(java.nio.charset.StandardCharsets.UTF_8), Base64.NO_WRAP
        );
        String importScript = "(function(){try{"
                + "if(window.hamahangImportLegacyStorage){window.hamahangImportLegacyStorage(atob('" + encoded + "'));}"
                + "}catch(e){}return true;})()";
        webView.evaluateJavascript(importScript, result -> {
            legacyStorageJson = null;
            if (webView != null) webView.setVisibility(View.VISIBLE);
        });
    }

    private WebResourceResponse blockedResponse() {
        return new WebResourceResponse(
                "text/plain", "UTF-8", 403, "Blocked",
                java.util.Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0])
        );
    }

    private boolean isLocalAssetUrl(@Nullable Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && APP_ASSET_HOST.equalsIgnoreCase(uri.getHost())
                && uri.getPath() != null
                && uri.getPath().startsWith("/assets/");
    }

    private void handleWebPermissionRequest(PermissionRequest request) {
        if (request == null) return;

        // Only the bundled app origin may request microphone or camera access.
        Uri origin = request.getOrigin();
        if (origin == null
                || !"https".equalsIgnoreCase(origin.getScheme())
                || !APP_ASSET_HOST.equalsIgnoreCase(origin.getHost())) {
            request.deny();
            return;
        }

        boolean asksForVideo = false;
        boolean asksForAudio = false;
        String[] requestedResources = request.getResources();
        for (String resource : requestedResources) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) {
                asksForVideo = true;
            } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                asksForAudio = true;
            } else {
                request.deny();
                return;
            }
        }

        if (!asksForVideo && !asksForAudio) {
            request.deny();
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            request.grant(requestedResources);
            return;
        }

        java.util.ArrayList<String> runtimePermissions = new java.util.ArrayList<>();
        if (asksForVideo
                && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            runtimePermissions.add(Manifest.permission.CAMERA);
        }
        if (asksForAudio
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            runtimePermissions.add(Manifest.permission.RECORD_AUDIO);
        }

        if (runtimePermissions.isEmpty()) {
            request.grant(requestedResources);
            return;
        }

        if (pendingMediaRequest != null && pendingMediaRequest != request) {
            pendingMediaRequest.deny();
        }
        pendingMediaRequest = request;
        requestPermissions(runtimePermissions.toArray(new String[0]), MEDIA_PERMISSION_REQUEST);
    }

    private void applyImmersiveMode() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions,
                                           @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == MEDIA_PERMISSION_REQUEST && pendingMediaRequest != null) {
            PermissionRequest request = pendingMediaRequest;
            pendingMediaRequest = null;
            boolean allGranted = grantResults.length > 0;
            for (int result : grantResults) {
                if (result != PackageManager.PERMISSION_GRANTED) {
                    allGranted = false;
                    break;
                }
            }
            if (allGranted) {
                request.grant(request.getResources());
            } else {
                request.deny();
            }
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (pendingFileChooserCallback != null) {
                Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                pendingFileChooserCallback.onReceiveValue(results);
                pendingFileChooserCallback = null;
            }
            return;
        }

        if (requestCode == BACKUP_CREATE_REQUEST) {
            saveBackupResult(resultCode, data);
        }
    }

    private void saveBackupResult(int resultCode, @Nullable Intent data) {
        String encoded = pendingBackupBase64;
        pendingBackupBase64 = null;

        if (resultCode != RESULT_OK || data == null || data.getData() == null || encoded == null) {
            if (resultCode != RESULT_CANCELED) {
                Toast.makeText(this, "ذخیره نسخه پشتیبان انجام نشد.", Toast.LENGTH_LONG).show();
            }
            return;
        }

        try {
            byte[] content = Base64.decode(encoded, Base64.DEFAULT);
            try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                if (output == null) throw new IllegalStateException("Output stream unavailable");
                output.write(content);
                output.flush();
            }
            Toast.makeText(this, "فایل پشتیبان ذخیره شد.", Toast.LENGTH_LONG).show();
        } catch (Exception exception) {
            Toast.makeText(this, "ذخیره نسخه پشتیبان ناموفق بود: " + exception.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void handleBackAction() {
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
                "(function(){return window.hamahangHandleBack ? window.hamahangHandleBack() : false;})()",
                value -> {
                    if (!"true".equals(value)) {
                        if (webView != null && webView.canGoBack()) webView.goBack();
                        else finish();
                    }
                }
        );
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) handleBackAction();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backInvokedCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backInvokedCallback);
            backInvokedCallback = null;
        }
        if (pendingMediaRequest != null) {
            pendingMediaRequest.deny();
            pendingMediaRequest = null;
        }
        if (pendingFileChooserCallback != null) {
            pendingFileChooserCallback.onReceiveValue(null);
            pendingFileChooserCallback = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    public final class HamahangNativeBridge {
        @android.webkit.JavascriptInterface
        public void setStudioOrientation(boolean landscape) {
            runOnUiThread(() -> {
                WebView current = webView;
                if (current == null) return;
                String currentUrl = current.getUrl();
                if (currentUrl == null || !isLocalAssetUrl(Uri.parse(currentUrl))) return;
                int requested = landscape
                        ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                        : initialRequestedOrientation;
                setRequestedOrientation(requested);
            });
        }

        @android.webkit.JavascriptInterface
        public void saveBackup(String fileName, String mimeType, String base64Content) {
            runOnUiThread(() -> {
                if (base64Content == null || base64Content.isEmpty()) {
                    Toast.makeText(MainActivity.this, "محتوای نسخه پشتیبان خالی است.", Toast.LENGTH_LONG).show();
                    return;
                }
                pendingBackupBase64 = base64Content;
                String safeName = (fileName == null || fileName.trim().isEmpty())
                        ? "hamahang-backup.hmbak" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");

                Intent createDocument = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                createDocument.addCategory(Intent.CATEGORY_OPENABLE);
                createDocument.setType(mimeType == null || mimeType.isEmpty() ? "application/octet-stream" : mimeType);
                createDocument.putExtra(Intent.EXTRA_TITLE, safeName);
                try {
                    startActivityForResult(createDocument, BACKUP_CREATE_REQUEST);
                } catch (ActivityNotFoundException exception) {
                    pendingBackupBase64 = null;
                    Toast.makeText(MainActivity.this, "امکان ساخت فایل در این دستگاه پیدا نشد.", Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}

