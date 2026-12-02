package com.arqueiro.muralha;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.InputStream;

/** O jogo inteiro roda numa WebView; os arquivos vêm de assets/www (funciona sem internet, menos o online). */
public class MainActivity extends Activity {
    private static final String ORIGEM = "https://appassets.androidplatform.net/";
    private WebView web;

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        web = new WebView(this);
        web.setBackgroundColor(0xFF1B1712);
        setContentView(web);
        telaCheia();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (!url.startsWith(ORIGEM)) return null;          // internet (fontes, servidor de salas)
                String caminho = req.getUrl().getPath();
                if (caminho == null || caminho.equals("/") || caminho.isEmpty()) caminho = "/index.html";
                if (caminho.contains("..")) return null;
                try {
                    InputStream in = getAssets().open("www" + caminho);
                    WebResourceResponse r = new WebResourceResponse(tipo(caminho), tipo(caminho).startsWith("text/") || caminho.endsWith(".js") || caminho.endsWith(".json") ? "utf-8" : null, in);
                    java.util.HashMap<String, String> cab = new java.util.HashMap<>();
                    cab.put("Access-Control-Allow-Origin", "*");
                    cab.put("Cache-Control", "no-cache");
                    r.setResponseHeaders(cab);
                    return r;
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(ORIGEM)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { /* sem navegador */ }
                return true;
            }
        });
        if (salvo != null) web.restoreState(salvo);
        else web.loadUrl(ORIGEM + "index.html");
    }

    private static String tipo(String c) {
        c = c.toLowerCase();
        if (c.endsWith(".html")) return "text/html";
        if (c.endsWith(".js")) return "application/javascript";
        if (c.endsWith(".json")) return "application/json";
        if (c.endsWith(".png")) return "image/png";
        if (c.endsWith(".jpg") || c.endsWith(".jpeg")) return "image/jpeg";
        if (c.endsWith(".glb")) return "model/gltf-binary";
        if (c.endsWith(".gltf")) return "model/gltf+json";
        if (c.endsWith(".bin")) return "application/octet-stream";
        if (c.endsWith(".txt")) return "text/plain";
        if (c.endsWith(".css")) return "text/css";
        return "application/octet-stream";
    }

    private void telaCheia() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) telaCheia();
    }

    /** Voltar: no meio da partida abre a pausa; no menu fecha o app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function(){var p=document.getElementById('btnPausa');"
                + "if(window.arqueiro&&arqueiro.jogo&&arqueiro.jogo.estado==='jogando'&&p){p.click();return 'pausa';}return 'sair';})()",
                new android.webkit.ValueCallback<String>() {
                    @Override public void onReceiveValue(String r) { if (r == null || r.contains("sair")) finish(); }
                });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); telaCheia(); }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
