package com.lingomaster.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * LingoMaster Android shell.
 *
 * The whole app (Next.js static export + offline API shim) is bundled in
 * assets/www and served to the WebView from a virtual https origin so that
 * localStorage, IndexedDB and fetch() behave like on the web. The offline API
 * shim (offline-bundle.js) answers every /api/* call from on-device storage,
 * so the app works with no network and no server.
 */
public class MainActivity extends Activity {
    private static final String TAG = "LingoMaster";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int FILE_CHOOSER_REQUEST = 4101;

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private ValueCallback<Uri[]> filePathCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        root.addView(
            webView,
            new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        );
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new SpeechBridge(), "AndroidSpeech");
        webView.setWebViewClient(new AssetWebViewClient());
        webView.setWebChromeClient(new ChromeClient());

        // Text-to-speech for the "Listen" buttons: the WebView has no
        // window.speechSynthesis, so native-bridge.js routes it here.
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (!ttsReady) Log.w(TAG, "TextToSpeech init failed: " + status);
        });

        webView.loadUrl(START_URL);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    // ------------------------------------------------------------------
    // File chooser (profile photo upload in the Profile tab)
    // ------------------------------------------------------------------
    private class ChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(
            WebView view,
            ValueCallback<Uri[]> callback,
            FileChooserParams params
        ) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            try {
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");
                startActivityForResult(Intent.createChooser(intent, "Choose a photo"), FILE_CHOOSER_REQUEST);
                return true;
            } catch (Exception e) {
                Log.w(TAG, "file chooser failed", e);
                filePathCallback = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                    results = new Uri[] { data.getData() };
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    // ------------------------------------------------------------------
    // Serve bundled assets from https://appassets.androidplatform.net/
    // ------------------------------------------------------------------
    private class AssetWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !HOST.equals(uri.getHost())) return null;
            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
            String assetPath = "www" + path;
            try {
                InputStream stream = getAssets().open(assetPath);
                return new WebResourceResponse(mimeFor(assetPath), "utf-8", 200, "OK", noCacheHeaders(), stream);
            } catch (IOException notFound) {
                // Unknown path: fall back to the single-page app shell.
                try {
                    InputStream fallback = getAssets().open("www/index.html");
                    return new WebResourceResponse("text/html", "utf-8", 200, "OK", noCacheHeaders(), fallback);
                } catch (IOException fatal) {
                    byte[] body = "Not found".getBytes(StandardCharsets.UTF_8);
                    return new WebResourceResponse(
                        "text/plain",
                        "utf-8",
                        404,
                        "Not Found",
                        noCacheHeaders(),
                        new ByteArrayInputStream(body)
                    );
                }
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && HOST.equals(uri.getHost())) return false;
            // Open external links in the system browser.
            return true;
        }
    }

    private static Map<String, String> noCacheHeaders() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        headers.put("Access-Control-Allow-Origin", "*");
        return headers;
    }

    private static String mimeFor(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".txt")) return "text/plain";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------------
    // Native speech bridge (called from native-bridge.js)
    // ------------------------------------------------------------------
    private class SpeechBridge {
        @JavascriptInterface
        public void speak(String text, String lang, float rate) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) return;
            try {
                Locale locale = Locale.forLanguageTag(lang == null ? "en-GB" : lang.replace('_', '-'));
                int available = tts.setLanguage(locale);
                if (available == TextToSpeech.LANG_MISSING_DATA || available == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(Locale.ENGLISH);
                }
                tts.setSpeechRate(rate <= 0f ? 1f : Math.max(0.4f, Math.min(1.6f, rate)));
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "lingomaster");
            } catch (Exception e) {
                Log.w(TAG, "speak failed", e);
            }
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null && ttsReady) {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                    // nothing to stop
                }
            }
        }

        @JavascriptInterface
        public boolean isReady() {
            return ttsReady;
        }
    }
}
