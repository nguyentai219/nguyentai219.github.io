package io.github.nguyentai219.anhcuoi;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * App Ảnh Cưới: mở trang trình chiếu https://nguyentai219.github.io/anhcuoi/ trong WebView toàn màn hình
 * (sửa trang web là app tự có bản mới, không cần cài lại APK).
 * Cầu nối "AnhCuoiApp" cho trang web đọc trực tiếp danh sách thư mục Google Drive (trình duyệt thường bị chặn
 * do CORS) → app quét lại thư mục ngay mỗi lần mở.
 */
public class MainActivity extends Activity {
    static final String HOME = "https://nguyentai219.github.io/anhcuoi/";
    static final String HOST = "nguyentai219.github.io";
    WebView web;
    final Handler ui = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            // Tràn màn hình cả vùng "tai thỏ" (LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES = 1, Android 9+)
            try {
                WindowManager.LayoutParams lp = w.getAttributes();
                WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(lp, 1);
                w.setAttributes(lp);
            } catch (Exception e) { }
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#1a1014"));
        setContentView(web);
        hideBars();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " AnhCuoiApp/1.1");
        web.addJavascriptInterface(new Bridge(), "AnhCuoiApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return openOutside(Uri.parse(url));
            }

            @SuppressWarnings("deprecation")
            @Override
            public void onReceivedError(WebView v, int code, String desc, String failingUrl) {
                if (failingUrl != null && failingUrl.startsWith(HOME)) showOffline();
            }
        });
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        if (b != null) web.restoreState(b);
        else web.loadUrl(HOME);
    }

    boolean openOutside(Uri u) {
        if (u != null && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith("/anhcuoi/")) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
        return true;
    }

    void showOffline() {
        String html = "<html><head><meta name=viewport content='width=device-width,initial-scale=1'></head>"
            + "<body style='background:#1a1014;color:#f6eef0;font-family:sans-serif;text-align:center;padding-top:30vh'>"
            + "<h2>Không có kết nối mạng</h2><p>Hãy bật Wi-Fi hoặc dữ liệu di động.</p>"
            + "<button onclick=\"location.href='" + HOME + "'\" style='font-size:18px;padding:12px 26px;border:0;border-radius:12px;background:#c9476b;color:#fff'>Thử lại</button>"
            + "</body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) hideBars();
    }

    @Override
    protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        web.saveState(o);
    }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); hideBars(); }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__acBack&&window.__acBack())?'1':'0'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (v != null && v.contains("1")) return;
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });
    }

    /** Cầu nối cho trang web. Chỉ cho đọc trang xem thư mục công khai của Google Drive. */
    class Bridge {
        @JavascriptInterface
        public String version() { return "1.1.1"; }

        /** true nếu đang chạy trên Android TV / TV Box → trang web dùng giao diện TV (chữ to, điều khiển bằng remote) */
        @JavascriptInterface
        public boolean isTv() {
            try {
                UiModeManager m = (UiModeManager) getSystemService(UI_MODE_SERVICE);
                if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
                return getPackageManager().hasSystemFeature("android.software.leanback")
                    && !getPackageManager().hasSystemFeature("android.hardware.touchscreen");
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void fetchText(final String url, final String cb) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    boolean ok = false;
                    String text;
                    try {
                        URL u = new URL(url);
                        if (!"https".equals(u.getProtocol()) || !"drive.google.com".equals(u.getHost())
                            || !"/embeddedfolderview".equals(u.getPath())) throw new Exception("Địa chỉ không được phép");
                        HttpURLConnection c = (HttpURLConnection) u.openConnection();
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(30000);
                        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) AnhCuoiApp/1.1");
                        c.setRequestProperty("Accept-Language", "vi,en");
                        int code = c.getResponseCode();
                        if (code != 200) throw new Exception("Google Drive trả lỗi " + code + " (thư mục đã chia sẻ công khai chưa?)");
                        InputStream in = c.getInputStream();
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                        in.close();
                        text = bo.toString("UTF-8");
                        ok = true;
                    } catch (Exception e) {
                        text = e.getMessage() == null ? "Lỗi mạng" : e.getMessage();
                    }
                    final String js = "window.__acCb(" + JSONObject.quote(cb) + "," + ok + "," + JSONObject.quote(text) + ")";
                    ui.post(new Runnable() {
                        @Override
                        public void run() { web.evaluateJavascript(js, null); }
                    });
                }
            }).start();
        }
    }
}
