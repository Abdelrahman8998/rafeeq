package com.abdelrahmanmohrag.rafeeq;

import android.Manifest;
import android.content.Context;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * الشاشة الرئيسية: بتفتح نسخة الموقع المدمجة جوه التطبيق نفسه،
 * فكل الشاشات شغالة من غير إنترنت.
 */
public class MainActivity extends Activity {

    /** أصل وهمي آمن (https) بيخدم ملفات assets/site، عشان التخزين المحلي يشتغل عادي. */
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String ASSET_ORIGIN = "https://" + ASSET_HOST + "/";
    private static final String ASSET_ROOT = "site";
    /** مسار اختياري لتحديث المحتوى من الموقع المنشور، لو المستخدم فتحه بنفسه. */
    private static final String REMOTE_HOME = "https://abdelrahman8998.github.io/rafeeq/";

    private static final int REQ_GEO = 10;
    private static final int REQ_NOTIF = 11;

    /** آخر صفحة كان فيها المستخدم: عشان لما يرجع للتطبيق يلاقي مكانه، مش الرئيسية. */
    private static final String PREFS = "rafeeq";
    private static final String KEY_LAST_URL = "lastUrl";
    /** رقم المهمة (task) اللي اتحفظت فيه آخر صفحة. */
    /**
     * الحواف: الصفحة بتمتد تحت شريط الحالة وشريط التنقل، والشريطين نفسهم شفافين
     * تماما. مفيش أي لون بنحطه في طبقة النظام: الأخضر بتاع الهيدر بيوصل لأول
     * الشاشة، وسطح شريط التنقل بيوصل لآخرها، لأن الصفحة بتحجز مساحتهم من
     * --sat-safe و --sab-safe.
     */
    private void setupEdgeToEdge() {
        try {
            Window w = getWindow();
            if (Build.VERSION.SDK_INT >= 30) {
                w.setDecorFitsSystemWindows(false);
            } else {
                w.getDecorView().setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
            }
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 29) {
                w.setStatusBarContrastEnforced(false);
                w.setNavigationBarContrastEnforced(false);
            }
        } catch (Throwable ignored) {}
        applyBarIconTone(false);
    }

    /** الهيدر غامق دايمًا فنحتاج أيقونات فاتحة فوقه؛ شريط التنقل بيتبع وضع التطبيق. */
    private void applyBarIconTone(boolean darkTheme) {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController c = getWindow().getInsetsController();
                if (c == null) return;
                int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                int value = darkTheme ? 0 : android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(value, mask);
            } else if (Build.VERSION.SDK_INT >= 26) {
                int vis = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                if (!darkTheme) vis |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(vis);
            }
        } catch (Throwable ignored) {}
    }

    private static final String KEY_LAST_TASK = "lastTask";

    private WebView web;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    private FrameLayout root;

    @Override
    protected void onResume() {
        super.onResume();
        try { AdhanAlarm.scheduleAll(this); } catch (Throwable ignored) {}
        try { PrayerWidget.refreshAll(this); } catch (Throwable ignored) {}
        // مفيش أي طلب إذن عند الرجوع للتطبيق. الأذونات بتتطلب بس لما المستخدم
        // نفسه يشغّل الحاجة اللي محتاجاها (زرار الأذان، سطر البطارية، المنبهات).
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // خدمة صغيرة بتسمع بس لحدث «المستخدم شال التطبيق من الأخيرة»، عشان نمسح
        // الصفحة المحفوظة في الحالة دي بس.
        try { startService(new Intent(this, TaskWatchService.class)); } catch (Throwable ignored) {}
        // ننشئ قنوات الإشعارات بدري، عشان القنوات القديمة تتمسح والقنوات الجديدة
        // تبان في إعدادات الإشعارات من أول فتحة بعد التحديث.
        try { Notifier.ensureChannels(this); } catch (Throwable ignored) {}

        setupEdgeToEdge();

        web = new WebView(this);
        root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request == null ? null : request.getUrl();
                if (u != null && ASSET_HOST.equals(u.getHost())) return serveAsset(u, request);
                return null;
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                rememberUrl(url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                rememberUrl(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request == null ? null : request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url == null ? null : Uri.parse(url));
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                geoCallback = callback;
                geoOrigin = origin;
                if (Build.VERSION.SDK_INT < 23
                        || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                        || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                    return;
                }
                // أندرويد قفل شاشة السماح؟ نفتح إعدادات الموقع على طول بدل ما الصفحة تفشل في صمت.
                if (PermissionAudit.state(MainActivity.this, PermissionAudit.LOCATION) == PermissionAudit.BLOCKED) {
                    geoCallback = null;
                    callback.invoke(origin, false, false);
                    PermissionAudit.openSettings(MainActivity.this, PermissionAudit.LOCATION);
                    return;
                }
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_GEO);
            }
        });

        web.addJavascriptInterface(new Bridge(), "RafiqNative");
        // نفس الاسم لكن كائن مخصص لقياس شريط الحالة (safe-area-1.0.js بيقرأ منه).
        web.addJavascriptInterface(new StatusBarBridge(), "RafeeqNative");

        if (state == null || web.restoreState(state) == null) web.loadUrl(startUrl(getIntent()));

        AdhanAlarm.scheduleAll(this);

        PermissionAudit.startSession();
    }

    /** اللينك اللي جه مع الـ intent نفسه (ودجت أو لينك خارجي)، وإلا null. */
    private String explicitUrl(Intent intent) {
        if (intent == null) return null;
        if (intent.getData() != null && intent.getData().toString().startsWith("http")) {
            return intent.getData().toString();
        }
        String extra = intent.getStringExtra("url");
        if (extra != null && extra.startsWith("http")) return extra;
        return null;
    }

    private String startUrl(Intent intent) {
        String explicit = explicitUrl(intent);
        if (explicit != null) return explicit;
        String rel = StartPage.pick(savedRel(), savedTask(), safeTaskId(), new StartPage.Exists() {
            public boolean has(String r) { return assetExists(r); }
        });
        return ASSET_ORIGIN + rel;
    }

    /** بيحفظ آخر صفحة من صفحات التطبيق (مش أي صفحة خارجية). */
    private void rememberUrl(String url) {
        if (url == null || !url.startsWith(ASSET_ORIGIN)) return;
        String rel = url.substring(ASSET_ORIGIN.length());
        if (rel.length() == 0) rel = "index.html";
        if (!assetExists(rel)) return;
        try {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString(KEY_LAST_URL, rel)
                    .putInt(KEY_LAST_TASK, safeTaskId())
                    .apply();
        } catch (Throwable ignored) {}
    }

    /** رقم المهمة الحالية، أو ٠ لو مش معروف. */
    private int safeTaskId() {
        try { return getTaskId(); } catch (Throwable e) { return 0; }
    }

    /** رقم المهمة اللي اتحفظت مع آخر صفحة. */
    private int savedTask() {
        try {
            return getSharedPreferences(PREFS, MODE_PRIVATE).getInt(KEY_LAST_TASK, 0);
        } catch (Throwable ignored) {
            return 0;
        }
    }

    /** المستخدم شال التطبيق من قائمة التطبيقات الأخيرة: مفيش صفحة محفوظة تاني. */
    static void clearSavedPage(Context ctx) {
        try {
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .remove(KEY_LAST_URL)
                    .remove(KEY_LAST_TASK)
                    .apply();
        } catch (Throwable ignored) {}
    }

    /** آخر صفحة محفوظة (اسم نسبي)، من غير أي فحص. */
    private String savedRel() {
        try {
            return getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_LAST_URL, null);
        } catch (Throwable ignored) {
            return null;
        }
    }

    /** الملف موجود في assets/site؟ (بيتجاهل ?query و#hash) */
    private boolean assetExists(String rel) {
        String p = rel;
        int cut = p.indexOf('?');
        if (cut >= 0) p = p.substring(0, cut);
        cut = p.indexOf('#');
        if (cut >= 0) p = p.substring(0, cut);
        if (p.length() == 0) p = "index.html";
        if (p.contains("..")) return false;
        try {
            getAssets().open(ASSET_ROOT + "/" + p).close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** يفتح لينكات الموقع جوّه التطبيق، وأي لينك خارجي في المتصفح. */
    private boolean handleUrl(Uri u) {
        if (u == null) return true;
        String scheme = u.getScheme() == null ? "" : u.getScheme();
        if (ASSET_HOST.equals(u.getHost())) return false;
        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (u.toString().startsWith(REMOTE_HOME)) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
            return true;
        }
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".txt")) return "text/plain";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".otf")) return "font/otf";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".m4a")) return "audio/mp4";
        if (p.endsWith(".webmanifest") || p.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    private static boolean textual(String mime) {
        return mime.startsWith("text/") || mime.equals("application/javascript")
                || mime.equals("application/json") || mime.equals("image/svg+xml");
    }

    private static WebResourceResponse notFound() {
        Map<String, String> h = new HashMap<String, String>();
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", h,
                new ByteArrayInputStream(new byte[0]));
    }

    /** يخدم ملف من assets/site، ويدعم طلبات Range اللي بيستخدمها نص القرآن. */
    private WebResourceResponse serveAsset(Uri u, WebResourceRequest request) {
        String path = u.getPath();
        if (path == null || path.length() == 0 || path.equals("/")) path = "/index.html";
        if (path.endsWith("/")) path = path + "index.html";
        if (path.startsWith("/")) path = path.substring(1);
        if (path.contains("..")) return notFound();
        String assetPath = ASSET_ROOT + "/" + path;
        String mime = mimeOf(path);

        InputStream in = null;
        long total = -1;
        try {
            AssetManager am = getAssets();
            in = am.open(assetPath, AssetManager.ACCESS_STREAMING);
            total = sizeOf(am, assetPath);
        } catch (IOException e) {
            if (in != null) { try { in.close(); } catch (IOException ignored) {} }
            return notFound();
        }

        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", "no-cache");

        String range = null;
        try { range = request.getRequestHeaders().get("Range"); } catch (Throwable ignored) {}
        if (range == null) {
            try { range = request.getRequestHeaders().get("range"); } catch (Throwable ignored) {}
        }
        long start = 0, end = -1;
        boolean ranged = false;
        if (range != null && range.startsWith("bytes=") && total > 0) {
            String spec = range.substring(6).trim();
            int dash = spec.indexOf('-');
            if (dash > 0) {
                try {
                    start = Long.parseLong(spec.substring(0, dash).trim());
                    String tail = spec.substring(dash + 1).trim();
                    end = tail.length() == 0 ? total - 1 : Long.parseLong(tail);
                } catch (NumberFormatException e) { start = 0; end = -1; }
                if (end >= total) end = total - 1;
                if (start < 0) start = 0;
                if (end >= start) ranged = true;
            }
        }

        if (!ranged) {
            return new WebResourceResponse(mime, textual(mime) ? "UTF-8" : null, 200, "OK", headers, in);
        }

        try {
            long skipped = 0;
            while (skipped < start) {
                long n = in.skip(start - skipped);
                if (n <= 0) break;
                skipped += n;
            }
        } catch (IOException e) {
            try { in.close(); } catch (IOException ignored) {}
            return notFound();
        }
        headers.put("Content-Range", "bytes " + start + "-" + end + "/" + total);
        headers.put("Accept-Ranges", "bytes");
        InputStream body = new RangeStream(in, end - start + 1);
        return new WebResourceResponse(mime, textual(mime) ? "UTF-8" : null, 206, "Partial Content", headers, body);
    }

    private static long sizeOf(AssetManager am, String assetPath) {
        try {
            android.content.res.AssetFileDescriptor fd = am.openFd(assetPath);
            long len = fd.getLength();
            fd.close();
            return len;
        } catch (IOException e) {
            return -1;
        }
    }

    /** قراءة أول n بايت بس من الملف. */
    private static class RangeStream extends InputStream {
        private final InputStream in;
        private long left;

        RangeStream(InputStream in, long length) {
            this.in = in;
            this.left = length;
        }

        @Override
        public int read() throws IOException {
            if (left <= 0) return -1;
            int b = in.read();
            if (b >= 0) left--;
            return b;
        }

        @Override
        public int read(byte[] buf, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int want = (int) Math.min((long) len, left);
            int n = in.read(buf, off, want);
            if (n > 0) left -= n;
            return n;
        }

        @Override
        public void close() throws IOException {
            in.close();
        }
    }

    /**
     * الرجوع للتطبيق من الأيقونة: مفيش إعادة تحميل. المستخدم يلاقي مكانه زي ما سابه،
     * سواء كان في الراديو أو المصحف أو أي صفحة. اللينك الصريح بس هو اللي بيفتح صفحة.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String explicit = explicitUrl(intent);
        if (web != null && explicit != null) web.loadUrl(explicit);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) rememberUrl(web.getUrl());
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        PermissionAudit.noteAsked(this, permissions);
        if (code == REQ_GEO && geoCallback != null) {
            boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin, granted, false);
            geoCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    /** الجسر اللي بيستخدمه التطبيق عشان يضبط منبهات الأذان. */
    /** جسر صغير: ارتفاع شريط الحالة الحقيقي بالـ dp (وهو نفسه CSS px جوه الويب فيو). */
    private class StatusBarBridge {
        @JavascriptInterface
        public float getStatusBarHeight() {
            return insetDp(true);
        }

        @JavascriptInterface
        public float getNavBarHeight() {
            return insetDp(false);
        }

        /** القياس الحقيقي من نوافذ النظام، ومصدر الموارد احتياطي. */
        private float insetDp(boolean top) {
            int px = 0;
            try {
                if (root != null) {
                    WindowInsets wi = root.getRootWindowInsets();
                    if (wi != null) {
                        if (Build.VERSION.SDK_INT >= 30) {
                            px = top
                                    ? wi.getInsets(WindowInsets.Type.statusBars() | WindowInsets.Type.displayCutout()).top
                                    : wi.getInsets(WindowInsets.Type.navigationBars()).bottom;
                        } else {
                            px = top ? wi.getSystemWindowInsetTop() : wi.getSystemWindowInsetBottom();
                        }
                    }
                }
            } catch (Throwable ignored) {}
            if (px <= 0) {
                try {
                    String name = top ? "status_bar_height" : "navigation_bar_height";
                    int id = getResources().getIdentifier(name, "dimen", "android");
                    if (id > 0) px = getResources().getDimensionPixelSize(id);
                } catch (Throwable ignored) {}
            }
            if (px <= 0 && top) px = Math.round(24 * getResources().getDisplayMetrics().density);
            return px / getResources().getDisplayMetrics().density;
        }
    }

    private class Bridge {
        /** النسخة الحقيقية من الحزمة. صفحة «المزيد» كانت بتكتب رقم ثابت قديم. */
        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Throwable t) {
                return "";
            }
        }

        @JavascriptInterface
        public void setAdhanPlan(String json) {
            AdhanAlarm.savePlan(MainActivity.this, json);
        }

        @JavascriptInterface
        public void stopAdhan() {
            Intent stop = new Intent(MainActivity.this, AdhanService.class);
            stop.setAction("stop");
            startService(stop);
        }

        @JavascriptInterface
        public void setPrayerDays(String json) {
            try {
                org.json.JSONObject obj = new org.json.JSONObject(json);
                getSharedPreferences(PrayerWidget.PREFS, MODE_PRIVATE).edit()
                        .putString(PrayerWidget.KEY_DATA, obj.optJSONArray("days") == null ? "[]" : obj.getJSONArray("days").toString())
                        .putString("city", obj.optString("city", ""))
                        .putString("hijri", obj.optString("hijri", ""))
                        .apply();
                PrayerWidget.refreshAll(MainActivity.this);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String requestNotifications() {
            return PermissionAudit.ensure(MainActivity.this, PermissionAudit.NOTIFICATIONS);
        }

        /** يفتح صفحة أذونات التطبيق في إعدادات النظام (سطر «الأذونات» في صفحة المزيد). */
        @JavascriptInterface
        public void openPermissions() {
            runOnUiThread(new Runnable() {
                public void run() {
                    PermissionAudit.openSettings(MainActivity.this, PermissionAudit.NOTIFICATIONS);
                }
            });
        }

        /** حالة الأذونات زي ما الصفحات شايفاها. */
        @JavascriptInterface
        public String permissionState() {
            try { return PermissionAudit.stateJson(MainActivity.this); } catch (Throwable t) { return "{}"; }
        }

        @JavascriptInterface
        public String requestExactAlarm() {
            return PermissionAudit.ensure(MainActivity.this, PermissionAudit.EXACT_ALARM);
        }

        @JavascriptInterface
        public String requestBatteryExemption() {
            try { return PermissionAudit.requestBatteryExemption(MainActivity.this); }
            catch (Throwable t) { return "settings"; }
        }

        @JavascriptInterface
        public String silentAllowed() {
            return QuietDuringPrayer.allowed(MainActivity.this) ? "1" : "0";
        }

        /** بيفتح شاشة النظام اللي المستخدم بيدّي منها صلاحية عدم الإزعاج. */
        @JavascriptInterface
        public String requestSilentPolicy() {
            try {
                Intent i = new Intent(android.provider.Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return "opened";
            } catch (Throwable t) {
                return "failed";
            }
        }

        @JavascriptInterface
        public String requestLocation() {
            return PermissionAudit.ensure(MainActivity.this, PermissionAudit.LOCATION);
        }

        @JavascriptInterface
        public void setReminders(String json) {
            AdhanAlarm.saveReminders(MainActivity.this, json);
        }

        /** إعدادات الإشعارات من صفحة الإعدادات: قفل التبديل بيلغي المحجوز فورًا. */
        @JavascriptInterface
        public void setNotificationSettings(String json) {
            AdhanAlarm.saveSettings(MainActivity.this, json);
        }

        /** زر «إيقاف كل التنبيهات»: إلغاء كل منبه محجوز. */
        @JavascriptInterface
        public void cancelAllNotifications() {
            AdhanAlarm.cancelAll(MainActivity.this);
        }

        /** وضع الواجهة (فاتح/غامق) عشان الويدجت يلبس نفس اللون. */
        @JavascriptInterface
        public void setTheme(String mode) {
            applyBarIconTone("dark".equals(mode));
            try {
                getSharedPreferences(PrayerWidget.PREFS, MODE_PRIVATE).edit()
                        .putString("theme", "dark".equals(mode) ? "dark" : "light").apply();
                PrayerWidget.refreshAll(MainActivity.this);
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public boolean isNative() { return true; }
    }
}
