package io.periodictable.offline;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.ViewConfiguration;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String ASSET_ROOT = "site/";
    private static final String LOCAL_HOST = "appassets.androidplatform.net";
    private static final String HOME_URL = "https://appassets.androidplatform.net/assets/site/index.html";
    private static final String NOT_FOUND_URL = "https://appassets.androidplatform.net/assets/site/404.html";

    private static final String IMAGE_PREVIEW_SCRIPT =
            "(function(){"
                    + "if(window.__ptaImagePreview)return;"
                    + "window.__ptaImagePreview=true;"
                    + "function closePreview(){"
                    + "var el=document.getElementById('pta-image-preview');"
                    + "if(el)el.remove();"
                    + "if(window.NativeImagePreview)NativeImagePreview.setImagePreviewOpen(false);"
                    + "}"
                    + "document.addEventListener('click',function(e){"
                    + "var img=e.target&&e.target.closest?e.target.closest('img#elementPic,img[data-toggle=\"modal\"]'):null;"
                    + "if(!img)return;"
                    + "e.preventDefault();"
                    + "e.stopPropagation();"
                    + "closePreview();"
                    + "var wrap=document.createElement('div');"
                    + "wrap.id='pta-image-preview';"
                    + "wrap.setAttribute('role','dialog');"
                    + "wrap.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.9);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';"
                    + "var pic=document.createElement('img');"
                    + "pic.src=img.currentSrc||img.src;"
                    + "pic.alt=img.alt||'';"
                    + "pic.style.cssText='max-width:100%;max-height:100%;object-fit:contain;';"
                    + "wrap.appendChild(pic);"
                    + "wrap.addEventListener('click',closePreview);"
                    + "document.body.appendChild(wrap);"
                    + "if(window.NativeImagePreview)NativeImagePreview.setImagePreviewOpen(true);"
                    + "},true);"
                    + "document.addEventListener('click',function(e){"
                    + "var link=e.target&&e.target.closest?e.target.closest('a[target=\"_blank\"]'):null;"
                    + "if(!link||!link.href)return;"
                    + "e.preventDefault();"
                    + "e.stopPropagation();"
                    + "if(window.NativeImagePreview)NativeImagePreview.openExternal(link.href);"
                    + "},true);"
                    + "})();";

    private FrameLayout root;
    private DrawerAwareWebView webView;
    private WebViewAssetLoader assetLoader;
    private volatile boolean imagePreviewOpen;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureWindow();
        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(0, 60, 108));
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(
                        android.view.WindowInsets.Type.systemBars());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return android.view.WindowInsets.CONSUMED;
            }
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        webView = createWebView();
        root.addView(webView, matchParent());
        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(HOME_URL);
        }
    }

    private void configureWindow() {
        Window window = getWindow();
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private DrawerAwareWebView createWebView() {
        DrawerAwareWebView view = new DrawerAwareWebView();
        view.setBackgroundColor(Color.rgb(0, 60, 108));
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setBlockNetworkLoads(true);
        settings.setBlockNetworkImage(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setDatabaseEnabled(false);
        settings.setGeolocationEnabled(false);
        view.setWebViewClient(new AppWebViewClient());
        view.setWebChromeClient(new AppChromeClient());
        view.setDownloadListener(new IgnoreDownloadListener());
        view.setOnLongClickListener(v -> consumeImageLongPress(view));
        view.addJavascriptInterface(new DrawerLockBridge(), "NativeDrawerLock");
        view.addJavascriptInterface(new ImagePreviewBridge(), "NativeImagePreview");
        return view;
    }

    private final class DrawerAwareWebView extends WebView {
        private volatile boolean drawerOpen;
        private volatile float drawerLeftFraction = 1f;
        private boolean touchStartedInDrawer;
        private boolean blockedGesture;
        private float downX;
        private float downY;

        DrawerAwareWebView() {
            super(MainActivity.this);
        }

        void setDrawerState(boolean open, float leftFraction) {
            drawerLeftFraction = Math.max(0f, Math.min(1f, leftFraction));
            drawerOpen = open;
        }

        @Override
        public boolean onTouchEvent(MotionEvent event) {
            int action = event.getActionMasked();
            if (!drawerOpen) {
                blockedGesture = false;
                return super.onTouchEvent(event);
            }
            if (action == MotionEvent.ACTION_DOWN) {
                downX = event.getX();
                downY = event.getY();
                touchStartedInDrawer = downX >= getWidth() * drawerLeftFraction;
                blockedGesture = false;
                return super.onTouchEvent(event);
            }
            if (!touchStartedInDrawer && action == MotionEvent.ACTION_MOVE) {
                float slop = ViewConfiguration.get(getContext()).getScaledTouchSlop();
                if (Math.abs(event.getX() - downX) > slop
                        || Math.abs(event.getY() - downY) > slop) {
                    if (!blockedGesture) {
                        MotionEvent cancel = MotionEvent.obtain(event);
                        cancel.setAction(MotionEvent.ACTION_CANCEL);
                        super.onTouchEvent(cancel);
                        cancel.recycle();
                        blockedGesture = true;
                    }
                    return true;
                }
            }
            if (blockedGesture) {
                if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                    blockedGesture = false;
                }
                return true;
            }
            return super.onTouchEvent(event);
        }
    }

    private final class DrawerLockBridge {
        @JavascriptInterface
        public void setDrawerState(boolean open, float leftFraction) {
            DrawerAwareWebView current = webView;
            if (current != null) {
                current.setDrawerState(open, leftFraction);
            }
        }
    }

    private final class ImagePreviewBridge {
        @JavascriptInterface
        public void setImagePreviewOpen(boolean open) {
            imagePreviewOpen = open;
        }

        @JavascriptInterface
        public void openExternal(String url) {
            if (url == null || url.isEmpty()) {
                return;
            }
            runOnUiThread(() -> {
                DrawerAwareWebView current = webView;
                if (current != null) {
                    handleNavigation(current, Uri.parse(url));
                }
            });
        }
    }

    private final class AppChromeClient extends WebChromeClient {
        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture,
                                      Message resultMsg) {
            WebView.HitTestResult hit = view.getHitTestResult();
            String extra = hit == null ? null : hit.getExtra();
            if (extra != null && !extra.isEmpty()) {
                handleNavigation(view, Uri.parse(extra));
                return false;
            }
            WebView popup = new WebView(MainActivity.this);
            popup.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView popupView,
                                                         WebResourceRequest request) {
                    handleNavigation(view, request.getUrl());
                    popupView.destroy();
                    return true;
                }
            });
            WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
            transport.setWebView(popup);
            resultMsg.sendToTarget();
            return true;
        }
    }

    private final class AppWebViewClient extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            view.evaluateJavascript(IMAGE_PREVIEW_SCRIPT, null);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view,
                                                           WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isPeriodicTableHost(uri.getHost())) {
                Uri localUri = localPageUri(uri);
                WebResourceResponse local = assetLoader.shouldInterceptRequest(localUri);
                return local == null ? notFoundResponse() : local;
            }
            WebResourceResponse local = assetLoader.shouldInterceptRequest(uri);
            if (local != null) {
                return local;
            }
            return isLocalOrigin(uri) ? notFoundResponse() : blockedResponse();
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return handleNavigation(view, request.getUrl());
        }

        @SuppressWarnings("deprecation")
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return handleNavigation(view, Uri.parse(url));
        }

        @Override
        public boolean onRenderProcessGone(WebView view,
                                           android.webkit.RenderProcessGoneDetail detail) {
            String url = view.getUrl();
            ViewGroup parent = (ViewGroup) view.getParent();
            if (parent != null) {
                parent.removeView(view);
            }
            view.destroy();
            webView = createWebView();
            root.addView(webView, matchParent());
            webView.loadUrl(isLocalOrigin(Uri.parse(url == null ? HOME_URL : url))
                    ? (url == null ? HOME_URL : url) : HOME_URL);
            imagePreviewOpen = false;
            return true;
        }
    }

    private boolean handleNavigation(WebView view, Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) {
            return true;
        }
        if ("https".equalsIgnoreCase(scheme) && isLocalOrigin(uri)) {
            return isImageUri(uri);
        }
        if (("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                && isPeriodicTableHost(uri.getHost())) {
            Uri local = localPageUri(uri);
            view.loadUrl(local.toString());
            return true;
        }
        if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
            if (isImageUri(uri)) {
                return true;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
                // Keep the WebView in place when the device has no browser for this URL.
            }
            return true;
        }
        return !"about".equalsIgnoreCase(scheme) && !"data".equalsIgnoreCase(scheme);
    }

    private Uri localPageUri(Uri source) {
        String path = safeAssetPath(source.getPath());
        if (path == null) {
            return Uri.parse(NOT_FOUND_URL);
        }
        if (path.isEmpty() || path.endsWith("/")) {
            path += "index.html";
        } else if (!path.substring(path.lastIndexOf('/') + 1).contains(".")) {
            path += ".html";
        }
        if (!assetExists(path)) {
            return Uri.parse(NOT_FOUND_URL);
        }
        Uri.Builder builder = new Uri.Builder().scheme("https").authority(LOCAL_HOST)
                .appendPath("assets").appendPath("site");
        for (String segment : path.split("/")) {
            builder.appendPath(segment);
        }
        if (source.getEncodedQuery() != null) {
            builder.encodedQuery(source.getEncodedQuery());
        }
        if (source.getEncodedFragment() != null) {
            builder.encodedFragment(source.getEncodedFragment());
        }
        return builder.build();
    }

    private String safeAssetPath(String path) {
        if (path == null) {
            return null;
        }
        String normalized = path.startsWith("/") ? path.substring(1) : path;
        if (normalized.contains("\\")) {
            return null;
        }
        for (String segment : normalized.split("/")) {
            if (".".equals(segment) || "..".equals(segment)) {
                return null;
            }
        }
        return normalized;
    }

    private boolean assetExists(String path) {
        try (InputStream ignored = getAssets().open(ASSET_ROOT + path)) {
            return true;
        } catch (IOException ignored) {
            return false;
        }
    }

    private boolean consumeImageLongPress(WebView view) {
        WebView.HitTestResult hit = view.getHitTestResult();
        if (hit == null) {
            return false;
        }
        int type = hit.getType();
        return type == WebView.HitTestResult.IMAGE_TYPE
                || type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE
                || type == WebView.HitTestResult.IMAGE_ANCHOR_TYPE;
    }

    private boolean isImageUri(Uri uri) {
        String path = uri.getPath();
        if (path == null) {
            return false;
        }
        String lower = path.toLowerCase(Locale.ROOT);
        return lower.endsWith(".jpg")
                || lower.endsWith(".jpeg")
                || lower.endsWith(".png")
                || lower.endsWith(".gif")
                || lower.endsWith(".webp")
                || lower.endsWith(".bmp")
                || lower.endsWith(".svg");
    }

    private boolean isLocalOrigin(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme())
                && LOCAL_HOST.equalsIgnoreCase(uri.getHost());
    }

    private boolean isPeriodicTableHost(String host) {
        return host != null && ("periodic-table.io".equalsIgnoreCase(host)
                || host.toLowerCase(Locale.ROOT).endsWith(".periodic-table.io"));
    }

    private WebResourceResponse notFoundResponse() {
        return response(404, "Not Found");
    }

    private WebResourceResponse blockedResponse() {
        return response(403, "Blocked");
    }

    private WebResourceResponse response(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason,
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private FrameLayout.LayoutParams matchParent() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) {
            webView.saveState(outState);
        }
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            root.removeView(webView);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private static final class IgnoreDownloadListener implements DownloadListener {
        @Override
        public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                    String mimeType, long contentLength) {
            // Keep element photos and other bundled images inside the app.
        }
    }

    private void handleBack() {
        if (imagePreviewOpen && webView != null) {
            webView.evaluateJavascript(
                    "(function(){var el=document.getElementById('pta-image-preview');"
                            + "if(el)el.remove();"
                            + "if(window.NativeImagePreview)NativeImagePreview.setImagePreviewOpen(false);"
                            + "})();",
                    null);
            imagePreviewOpen = false;
            return;
        }
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleBack();
    }
}


