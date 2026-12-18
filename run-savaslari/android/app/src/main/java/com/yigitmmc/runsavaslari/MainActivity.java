package com.yigitmmc.runsavaslari;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** All game code, art and sound are local. No remote navigation has bridge access. */
public final class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    private WebView web;
    private NativeCommerce commerce;
    private boolean destroyed;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return !isLocal(request.getUrl().toString()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (isLocal(request.getUrl().toString())) return loader.shouldInterceptRequest(request.getUrl());
                if ("data".equals(request.getUrl().getScheme())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        commerce = new NativeCommerce(this);
        web.addJavascriptInterface(new Bridge(), "RuneNative");
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            // Insets are kept outside the web area, including Android 16's enforced edge-to-edge.
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(web);
        if (android.os.Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        web.loadUrl(ORIGIN + "/assets/game/index.html");
    }
    private boolean isLocal(String url) { return url.startsWith(ORIGIN + "/assets/game/"); }
    final class Bridge {
        @JavascriptInterface public void request(String raw) {
            if (raw == null || raw.length() > 8192) return;
            runOnUiThread(() -> {
                if (destroyed || !isLocal(web.getUrl() == null ? "" : web.getUrl())) return;
                String id = "";
                try {
                    JSONObject request = new JSONObject(raw);
                    id = request.getString("id");
                    if (id.length() > 100) return;
                    JSONObject payload = request.optJSONObject("payload");
                    commerce.handle(id, request.getString("method"), payload == null ? new JSONObject() : payload);
                } catch (Exception e) { error(id, "BAD_REQUEST", "İstek işlenemedi."); }
            });
        }
    }
    void reply(String id, JSONObject result) {
        try { dispatch(new JSONObject().put("id", id).put("result", result)); } catch (Exception ignored) {}
    }
    void replyArray(String id, org.json.JSONArray result) {
        try { dispatch(new JSONObject().put("id", id).put("result", result)); } catch (Exception ignored) {}
    }
    void error(String id, String code, String message) {
        try { dispatch(new JSONObject().put("id", id).put("error", new JSONObject().put("code", code).put("message", message))); } catch (Exception ignored) {}
    }
    private void dispatch(JSONObject response) {
        if (destroyed) return;
        runOnUiThread(() -> { if (!destroyed) web.evaluateJavascript("window.RuneCommerce&&window.RuneCommerce.receive(" + response + ")", null); });
    }
    @Override protected void onPause() {
        web.evaluateJavascript("if(typeof playing!=='undefined'&&playing&&typeof paused!=='undefined'&&!paused&&typeof pauseGame==='function')pauseGame()", null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override public void onBackPressed() {
        handleBack();
    }
    private void handleBack() {
        web.evaluateJavascript("(function(){if(typeof playing!=='undefined'&&playing){if(typeof run!=='undefined'&&run&&run.finished)leaveRun();else pauseGame();return 'handled';}var modal=document.getElementById('modal');if(modal&&!modal.hidden&&typeof hideModal==='function'){hideModal();return 'handled';}if(typeof currentPage!=='undefined'&&currentPage!=='home'&&typeof renderPage==='function'){renderPage('home');return 'handled';}return 'exit';})()", result -> { if ("\"exit\"".equals(result)) finish(); });
    }
    @Override protected void onDestroy() { destroyed = true; if (commerce != null) commerce.close(); if (web != null) { web.removeJavascriptInterface("RuneNative"); web.destroy(); } super.onDestroy(); }
}
