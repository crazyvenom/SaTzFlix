package app.satzflix.player;

import android.app.Activity;
import android.graphics.Color;
import android.content.res.Configuration;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.Locale;

public final class PlayerActivity extends Activity {
    private static final String ORIGIN = "https://cinejoy.pk";
    private final Set<String> blockedDomains = new HashSet<>();
    private String enhancements;
    private LinearLayout errorPanel;
    private ProgressBar loading;
    private boolean pageFailed;
    private String retryUrl = ORIGIN + "/";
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
        loadAssets();
        open();
        if (state == null || web.restoreState(state) == null) web.loadUrl(ORIGIN + "/");
    }

    private void loadAssets() {
        try (BufferedReader rules = reader("adaway-hosts.txt"); BufferedReader ui = reader("satzflix.js"); BufferedReader subtitles = reader("english-subtitles.js")) {
            String line;
            while ((line = rules.readLine()) != null) {
                if (line.startsWith("127.0.0.1 ") || line.startsWith("0.0.0.0 ")) {
                    int start = line.indexOf(' ') + 1;
                    while (start < line.length() && Character.isWhitespace(line.charAt(start))) start++;
                    int end = start;
                    while (end < line.length() && !Character.isWhitespace(line.charAt(end))) end++;
                    if (end > start) blockedDomains.add(line.substring(start, end));
                }
            }
            blockedDomains.add("a.wing.st");
            blockedDomains.add("doubleclick.net");
            blockedDomains.add("googlesyndication.com");
            StringBuilder script = new StringBuilder();
            boolean tv = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK)
                    == Configuration.UI_MODE_TYPE_TELEVISION;
            script.append("window.__satzflixTV=").append(tv).append(";\n");
            while ((line = ui.readLine()) != null) script.append(line).append('\n');
            while ((line = subtitles.readLine()) != null) script.append(line).append('\n');
            enhancements = script.toString();
        } catch (IOException e) { throw new IllegalStateException("Missing bundled assets", e); }
    }

    private BufferedReader reader(String asset) throws IOException {
        return new BufferedReader(new InputStreamReader(getAssets().open(asset), StandardCharsets.UTF_8));
    }

    private int dp(int n) { return Math.round(getResources().getDisplayMetrics().density * n); }

    private Button button(String label, Runnable action) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setOnClickListener(v -> action.run());
        return b;
    }

    private static boolean allowedPage(Uri u) {
        return "https".equalsIgnoreCase(u.getScheme()) && "cinejoy.pk".equalsIgnoreCase(u.getHost())
                && u.getUserInfo() == null && (u.getPort() == -1 || u.getPort() == 443);
    }

    private boolean blockedHost(Uri u) {
        String host = u.getHost();
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        while (true) {
            if (blockedDomains.contains(host)) return true;
            int dot = host.indexOf('.');
            if (dot < 0) return false;
            host = host.substring(dot + 1);
        }
    }

    private WebResourceResponse filter(WebResourceRequest req) {
        if (blockedHost(req.getUrl()) || (req.isForMainFrame() && !allowedPage(req.getUrl())))
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null,
                    new ByteArrayInputStream(new byte[0]));
        return null;
    }

    private void open() {
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        root.addView(page);
        loading = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        page.addView(loading, new LinearLayout.LayoutParams(-1, dp(3)));
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        page.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        // The title-page Play tap opens a watch page that starts its video asynchronously.
        prefs.setMediaPlaybackRequiresUserGesture(false);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setSupportMultipleWindows(true);
        prefs.setJavaScriptCanOpenWindowsAutomatically(false);
        web.setDownloadListener((url, agent, disposition, mime, size) -> {});
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri destination = req.getUrl();
                if (req.isForMainFrame() || req.hasGesture()) return !allowedPage(destination);
                return !"https".equalsIgnoreCase(destination.getScheme()) || blockedHost(destination);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return filter(req);
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                if (!allowedPage(Uri.parse(url))) { v.stopLoading(); showFailure(); return; }
                retryUrl = url;
                pageFailed = false;
                if (errorPanel != null) errorPanel.setVisibility(View.GONE);
                v.setVisibility(View.VISIBLE);
                loading.setVisibility(View.VISIBLE);
            }
            @Override public void onPageFinished(WebView v, String url) {
                loading.setVisibility(View.GONE);
                if (!pageFailed && allowedPage(Uri.parse(url))) v.evaluateJavascript(enhancements, null);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showFailure();
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest req, WebResourceResponse res) {
                if (req.isForMainFrame() && res.getStatusCode() >= 400) showFailure();
            }
        });
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest req) { return filter(req); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView v, int progress) { loading.setProgress(progress); }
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
        web.requestFocus();
    }

    private void showFailure() {
        pageFailed = true;
        closeFullscreen();
        web.setVisibility(View.GONE);
        loading.setVisibility(View.GONE);
        if (errorPanel == null) {
            errorPanel = new LinearLayout(this);
            errorPanel.setOrientation(LinearLayout.VERTICAL);
            errorPanel.setGravity(Gravity.CENTER);
            errorPanel.setPadding(dp(24), dp(16), dp(24), dp(16));
            TextView message = new TextView(this);
            message.setText("SaTzFlix couldn?t load this page. Check your connection and try again.");
            errorPanel.addView(message);
            errorPanel.addView(button("Retry", () -> web.loadUrl(retryUrl)));
            errorPanel.addView(button("Home", () -> web.loadUrl(ORIGIN + "/")));
            page.addView(errorPanel, new LinearLayout.LayoutParams(-1,-1));
        }
        errorPanel.setVisibility(View.VISIBLE);
        errorPanel.getChildAt(1).requestFocus();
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

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (web != null && !pageFailed && web.getUrl() != null
                && web.getUrl().startsWith(ORIGIN + "/watch/")
                && (getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK)
                    == Configuration.UI_MODE_TYPE_TELEVISION) {
            String key;
            switch (event.getKeyCode()) {
                case KeyEvent.KEYCODE_DPAD_LEFT: key = "Left"; break;
                case KeyEvent.KEYCODE_DPAD_RIGHT: key = "Right"; break;
                case KeyEvent.KEYCODE_DPAD_UP: key = "Up"; break;
                case KeyEvent.KEYCODE_DPAD_DOWN: key = "Down"; break;
                case KeyEvent.KEYCODE_DPAD_CENTER:
                case KeyEvent.KEYCODE_ENTER: key = "Select"; break;
                default: return super.dispatchKeyEvent(event);
            }
            if (event.getAction() == KeyEvent.ACTION_DOWN
                    && (!key.equals("Select") || event.getRepeatCount() == 0)) {
                web.evaluateJavascript("window.satzflixUI?.remote('" + key + "'," + event.getRepeatCount() + ")", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override public void onBackPressed() {
        if (pageFailed) navigateBack();
        else web.evaluateJavascript("Boolean(window.satzflixUI && window.satzflixUI.back())", handled -> {
            if (isFinishing() || isDestroyed() || "true".equals(handled)) return;
            if (fullscreen != null) closeFullscreen(); else navigateBack();
        });
    }

    private void navigateBack() {
        if (web.canGoBack()) { web.goBack(); return; }
        Uri current = Uri.parse(web.getUrl() == null ? ORIGIN : web.getUrl());
        String path = current.getPath();
        if (path != null && !path.isEmpty() && !path.equals("/")) {
            // A player opened directly or via replaceState may have no WebView history.
            java.util.List<String> parts = current.getPathSegments();
            String target = "/";
            if (parts.size() >= 3 && "watch".equals(parts.get(0)) && parts.get(2).matches("[0-9]+")) {
                if ("movie".equals(parts.get(1))) target = "/movie/" + parts.get(2);
                if ("tv".equals(parts.get(1))) target = "/series/" + parts.get(2);
            }
            web.evaluateJavascript("location.replace('" + ORIGIN + target + "')", null);
            return;
        }
        new android.app.AlertDialog.Builder(this)
                .setMessage("Exit SaTzFlix?")
                .setNegativeButton("Stay", null)
                .setPositiveButton("Exit", (dialog, which) -> finish())
                .show();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (web != null && !pageFailed) web.saveState(state);
    }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() {
        closeFullscreen();
        if (web != null) { page.removeView(web); web.destroy(); web = null; }
        ServiceWorkerController.getInstance().setServiceWorkerClient(null);
        super.onDestroy();
    }
}
