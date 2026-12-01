package app.satzflix.player;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.util.Locale;

public final class PlayerActivity extends Activity {
    private static final String ORIGIN = "https://cinejoy.pk";
    private static final String MOVIE = "/movie/1255833-whalefall-2026";
    private static final String EPISODE = "/series/294607-trinity-2026";
    private static final String[] BLOCKED = {"doubleclick.net", "googlesyndication.com",
            "googleadservices.com", "adservice.google.com", "popads.net", "popcash.net", "a.wing.st"};
    private FrameLayout root;
    private LinearLayout page;
    private WebView web;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(12, 16, 20));
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (fullscreen == null) v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            else v.setPadding(0, 0, 0, 0);
            return insets;
        });
        home();
    }

    private int dp(int n) { return Math.round(getResources().getDisplayMetrics().density * n); }

    private Button button(String label, Runnable action) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setOnClickListener(v -> action.run());
        return b;
    }

    private void clearPage() {
        closeFullscreen();
        if (web != null) {
            page.removeView(web);
            web.stopLoading();
            web.destroy();
            web = null;
        }
        root.removeAllViews();
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        root.addView(page);
    }

    private void home() {
        clearPage();
        page.setPadding(dp(20), dp(16), dp(20), dp(8));
        TextView title = new TextView(this);
        title.setText("SaTzFlix");
        title.setTextSize(36);
        title.setTextColor(Color.rgb(255, 186, 128));
        page.addView(title);
        TextView intro = new TextView(this);
        intro.setText("Phone playback test");
        intro.setPadding(0, dp(4), 0, dp(12));
        page.addView(intro);
        page.addView(button("Browse Cinejoy", () -> open("/")));
        page.addView(button("Movie: Whalefall", () -> open(MOVIE)));
        page.addView(button("Series: Trinity", () -> open(EPISODE)));
    }

    private static boolean allowedPage(Uri u) {
        return "https".equalsIgnoreCase(u.getScheme()) && "cinejoy.pk".equalsIgnoreCase(u.getHost())
                && u.getUserInfo() == null && (u.getPort() == -1 || u.getPort() == 443);
    }

    private static boolean blockedHost(Uri u) {
        String host = u.getHost();
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        for (String domain : BLOCKED) if (host.equals(domain) || host.endsWith("." + domain)) return true;
        return false;
    }

    private void open(String path) {
        clearPage();
        page.addView(button("Back to SaTzFlix", this::home));
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        page.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setSupportMultipleWindows(true);
        prefs.setJavaScriptCanOpenWindowsAutomatically(false);
        web.setDownloadListener((url, agent, disposition, mime, size) -> {});
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return req.isForMainFrame() ? !allowedPage(req.getUrl()) : blockedHost(req.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                if (blockedHost(req.getUrl()) || (req.isForMainFrame() && !allowedPage(req.getUrl())))
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null,
                            new ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (!allowedPage(Uri.parse(url))) { v.stopLoading(); home(); }
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) Toast.makeText(PlayerActivity.this,
                        "Page could not load. Return to SaTzFlix to retry.", Toast.LENGTH_LONG).show();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture,
                                                     android.os.Message result) { return false; }
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreen != null) { callback.onCustomViewHidden(); return; }
                fullscreen = view;
                fullscreenCallback = callback;
                page.setVisibility(View.GONE);
                root.addView(view, new FrameLayout.LayoutParams(-1,-1));
                root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
                root.requestApplyInsets();
            }
            @Override public void onHideCustomView() { closeFullscreen(); }
        });
        web.loadUrl(ORIGIN + path);
    }

    private void closeFullscreen() {
        if (fullscreen == null) return;
        root.removeView(fullscreen);
        fullscreen = null;
        WebChromeClient.CustomViewCallback cb = fullscreenCallback;
        fullscreenCallback = null;
        page.setVisibility(View.VISIBLE);
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        root.requestApplyInsets();
        cb.onCustomViewHidden();
    }

    @Override public void onBackPressed() {
        if (fullscreen != null) closeFullscreen();
        else if (web != null && web.canGoBack()) web.goBack();
        else if (web != null) home();
        else super.onBackPressed();
    }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() {
        closeFullscreen();
        if (web != null) { page.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
