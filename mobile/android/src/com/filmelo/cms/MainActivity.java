package com.filmelo.cms;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** Filmelo in its own full-screen window. The site is the app, so updates arrive without reinstalling. */
public class MainActivity extends Activity {
    private static final String HOST = "filmelo-cms-1.vercel.app";
    private static final String HOME = "https://" + HOST + "/";
    private WebView web;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenDone;
    private WebView printer;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT); // the splash shows until the first page paints
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " FilmeloApp/1.0");
        web.addJavascriptInterface(new Bridge(), "FilmeloApp");

        web.setWebViewClient(new WebViewClient() {
            // Android 7+. No @Override because the build uses the Android 6 library, where this doesn't exist yet.
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return r.isForMainFrame() && openOutside(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) { // Android 6
                return openOutside(Uri.parse(url));
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /** Links that open a new tab go to the phone's browser or the matching app. */
            @Override
            public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message result) {
                final WebView probe = new WebView(MainActivity.this);
                probe.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView p, String url) {
                        Uri u = Uri.parse(url);
                        if (!openOutside(u)) web.loadUrl(url);
                        p.destroy();
                        return true;
                    }
                });
                ((WebView.WebViewTransport) result.obj).setWebView(probe);
                result.sendToTarget();
                return true;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback done) { // full-screen video
                if (fullscreen != null) { done.onCustomViewHidden(); return; }
                fullscreen = view;
                fullscreenDone = done;
                ((FrameLayout) getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            }

            @Override
            public void onHideCustomView() { leaveFullscreen(); }
        });

        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    /** True when the address is not Filmelo and was handed to another app. */
    private boolean openOutside(Uri u) {
        String scheme = u.getScheme();
        if (HOST.equals(u.getHost()) && "https".equals(scheme) && !u.getPath().endsWith(".apk")) return false;
        if ("https".equals(scheme) || "http".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme)) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException ignored) { /* nothing on this phone can open it */ }
        }
        return true;
    }

    private void leaveFullscreen() {
        if (fullscreen == null) return;
        ((ViewGroup) fullscreen.getParent()).removeView(fullscreen);
        fullscreen = null;
        fullscreenDone.onCustomViewHidden();
    }

    @Override
    public void onBackPressed() {
        if (fullscreen != null) leaveFullscreen();
        else if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** The only two things the site can ask the phone to do. */
    private class Bridge {
        @JavascriptInterface
        public void theme(final boolean dark) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    int color = Color.parseColor(dark ? "#020F11" : "#EBF1F1");
                    getWindow().setStatusBarColor(color);
                    getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
                }
            });
        }

        @JavascriptInterface
        public void print(final String html, final String name) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    printer = new WebView(MainActivity.this);
                    printer.setWebViewClient(new WebViewClient() {
                        @Override public void onPageFinished(WebView v, String url) {
                            PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                            pm.print(name, v.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
                        }
                    });
                    printer.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
                }
            });
        }
    }

    private static final String OFFLINE = "<!doctype html><meta name=viewport content='width=device-width'>"
            + "<body style='margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:28px;background:#052226;color:#fff;font:17px/1.5 sans-serif'>"
            + "<h1 style='font-size:42px;line-height:1;margin:0'>You’re offline.</h1><p style='margin:0;color:#BED0D1'>Filmelo needs a connection. Your work is safe.</p>"
            + "<a href='" + HOME + "' style='justify-self:start;background:#D4E800;color:#052226;padding:14px 24px;border-radius:99px;font-weight:700;text-decoration:none'>Try again</a>";
}
