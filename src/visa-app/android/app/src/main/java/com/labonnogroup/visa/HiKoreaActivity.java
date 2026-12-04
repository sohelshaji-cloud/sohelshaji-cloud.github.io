package com.labonnogroup.visa;

import android.annotation.SuppressLint;
import android.app.Dialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * HiKorea inside the app. The applicant logs in, does 본인인증, pays and presses 신청하기 personally.
 * The app only fills ordinary form fields with the applicant's own data when the applicant taps the yellow button,
 * and only on hikorea.go.kr pages.
 */
public class HiKoreaActivity extends AppCompatActivity {
    private static final int PINE = Color.parseColor("#0F3B36");
    private static final int SUN = Color.parseColor("#F2B705");
    private static final int INK = Color.parseColor("#13302C");
    private static final int REQ_FILE = 4711;
    private static final String DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    private WebView web;
    private ProgressBar bar;
    private TextView host;
    private Button fillBtn, pcBtn;
    private String data = "{}";
    private String fillJs = "", reportJs = "";
    private String mobileUa;
    private boolean desktop = false;
    private ValueCallback<Uri[]> fileCb;
    private WebChromeClient.FileChooserParams fileParams;
    private final List<Dialog> popups = new ArrayList<>();

    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    private String asset(String name) {
        try (InputStream in = getAssets().open(name)) {
            byte[] b = new byte[in.available()];
            int n = 0; while (n < b.length) { int r = in.read(b, n, b.length - n); if (r < 0) break; n += r; }
            return new String(b, 0, n, StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    private Button button(String text, int bg, int fg, int radius) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextColor(fg); b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable g = new GradientDrawable(); g.setColor(bg); g.setCornerRadius(dp(radius));
        b.setBackground(g); b.setMinHeight(dp(44)); b.setPadding(dp(12), 0, dp(12), 0);
        return b;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setupWeb(WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        if (mobileUa == null) mobileUa = s.getUserAgentString();
        s.setUserAgentString(desktop ? DESKTOP_UA : mobileUa);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
        w.setDownloadListener((url, ua, cd, mime, len) -> download(url, ua, cd, mime));
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        String d = getIntent().getStringExtra("data");
        if (d != null) data = d;
        fillJs = asset("hk/fill.js");
        reportJs = asset("hk/report.js");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PINE);

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setPadding(dp(8), dp(6), dp(8), dp(6));
        Button close = button("✕", PINE, Color.WHITE, 10);
        close.setContentDescription("বন্ধ করুন");
        close.setOnClickListener(v -> finish());
        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        TextView title = new TextView(this);
        title.setText("হাইকোরিয়া · অ্যাপের ভেতরে");
        title.setTextColor(Color.WHITE); title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16); title.setTypeface(Typeface.DEFAULT_BOLD);
        host = new TextView(this);
        host.setTextColor(Color.parseColor("#B7D3CC")); host.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titles.addView(title); titles.addView(host);
        pcBtn = button("🖥 PC", PINE, Color.WHITE, 10);
        pcBtn.setContentDescription("কম্পিউটারের মতো পাতা দেখান");
        pcBtn.setOnClickListener(v -> toggleDesktop());
        top.addView(close, new LinearLayout.LayoutParams(dp(48), dp(44)));
        top.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        top.addView(pcBtn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)));
        root.addView(top);

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        root.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        web = new WebView(this);
        setupWeb(web);
        FrameLayout holder = new FrameLayout(this);
        holder.setBackgroundColor(Color.WHITE);
        holder.addView(web);
        root.addView(holder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        LinearLayout bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setPadding(dp(10), dp(8), dp(10), dp(8));
        bottom.setBackgroundColor(Color.parseColor("#EEF3F1"));
        fillBtn = button("✓ আমার তথ্য দিয়ে ঘর পূরণ করুন", SUN, INK, 14);
        fillBtn.setOnClickListener(v -> fill());
        Button more = button("⋯", Color.WHITE, PINE, 14);
        more.setContentDescription("আরও");
        more.setOnClickListener(v -> moreMenu());
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(0, dp(52), 1);
        bottom.addView(fillBtn, fp);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(dp(56), dp(52));
        mp.leftMargin = dp(8);
        bottom.addView(more, mp);
        root.addView(bottom);

        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, insets.getInsets(WindowInsetsCompat.Type.systemBars()).top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        setContentView(root);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });

        String url = getIntent().getStringExtra("url");
        web.loadUrl(url != null ? url : "https://www.hikorea.go.kr");

        if (saved == null) {
            new AlertDialog.Builder(this)
                    .setTitle("কীভাবে কাজ করে")
                    .setMessage("১. হাইকোরিয়ায় নিজে লগইন করুন।\n২. 전자민원 → 체류자격 변경허가 খুলুন, 동의 দিয়ে 다음 চাপুন।\n৩. তথ্যের পাতায় এসে নিচের হলুদ বোতাম চাপুন। অ্যাপ ঘরগুলো পূরণ করবে, পূরণ হওয়া ঘর হলুদ দেখাবে।\n৪. সব মিলিয়ে দেখুন। ফাইল যোগ করতে 파일첨부 চাপলে অ্যাপের বানানো PDF তালিকায় পাবেন।\n\nপাসওয়ার্ড, 본인인증, কার্ড আর শেষ \"신청하기\" সবসময় আপনি নিজে করবেন। অ্যাপ এগুলো দেখে না, ছোঁয় না।")
                    .setPositiveButton("বুঝেছি", null).show();
        }
    }

    private boolean onHiKorea(String url) {
        try {
            Uri u = Uri.parse(url);
            String h = u.getHost();
            return "https".equals(u.getScheme()) && h != null && (h.equals("hikorea.go.kr") || h.endsWith(".hikorea.go.kr"));
        } catch (Exception e) { return false; }
    }

    private void updateHost(String url) {
        try { host.setText(Uri.parse(url).getHost()); } catch (Exception e) { host.setText(""); }
        boolean ok = onHiKorea(url);
        fillBtn.setEnabled(ok);
        fillBtn.setAlpha(ok ? 1f : 0.45f);
        fillBtn.setText(ok ? "✓ আমার তথ্য দিয়ে ঘর পূরণ করুন" : "এই পাতায় পূরণ চলে না");
    }

    private static String unquote(String v) {
        try { return new JSONArray("[" + v + "]").getString(0); } catch (Exception e) { return v; }
    }

    private static final String[][] NAMES = {
            {"name", "নাম"}, {"sur", "পদবি"}, {"giv", "নামের বাকি অংশ"}, {"dob", "জন্মতারিখ"}, {"sex", "লিঙ্গ"}, {"nat", "জাতীয়তা"},
            {"arc", "ARC নম্বর"}, {"pno", "পাসপোর্ট নম্বর"}, {"piss", "পাসপোর্ট ইস্যুর তারিখ"}, {"pexp", "পাসপোর্টের মেয়াদ"},
            {"addr", "কোরিয়ার ঠিকানা"}, {"addrDetail", "বিস্তারিত ঠিকানা"}, {"mob", "মোবাইল"}, {"tel", "ফোন"}, {"email", "ইমেইল"},
            {"home", "দেশের ঠিকানা"}, {"hometel", "দেশের ফোন"}, {"comp", "কোম্পানি"}, {"bizno", "ব্যবসা নিবন্ধন নম্বর"},
            {"ctel", "কোম্পানির ফোন"}, {"inc", "বছরের আয়"}, {"job", "পেশা"}, {"want", "নতুন ভিসা (E-7-4)"}};

    private static String bn(String k) {
        for (String[] n : NAMES) if (n[0].equals(k)) return n[1];
        return k;
    }

    private void fill() {
        if (!onHiKorea(web.getUrl())) return;
        String js = "window.__HK_DATA=" + data + ";" + fillJs;
        web.evaluateJavascript(js, value -> {
            String res = unquote(value);
            try {
                JSONObject o = new JSONObject(res);
                JSONArray f = o.getJSONArray("filled"), m = o.getJSONArray("missing");
                JSONObject d = new JSONObject(data);
                StringBuilder sb = new StringBuilder();
                if (f.length() == 0) {
                    sb.append("এই পাতায় পূরণ করার মতো ঘর পাওয়া যায়নি।\n\nআবেদনের তথ্যের পাতায় (체류자격 변경허가 → 동의 → 다음) এসে আবার চাপুন। ঘর তবু না পেলে \"⋯\" থেকে \"পাতার গঠন পাঠান\" চেপে আমাদের পাঠান, আমরা ঠিক করে দেব।");
                } else {
                    sb.append("✓ ").append(f.length()).append("টা ঘর পূরণ হয়েছে (হলুদ দাগ দেওয়া):\n");
                    for (int i = 0; i < f.length(); i++) sb.append("• ").append(bn(f.getString(i))).append('\n');
                    if (m.length() > 0) {
                        sb.append("\nএগুলো নিজে দিন:\n");
                        for (int i = 0; i < m.length(); i++) {
                            String k = m.getString(i);
                            sb.append("• ").append(bn(k)).append(": ").append(k.equals("name") ? (d.optString("sur") + " " + d.optString("giv")).trim() : d.optString(k)).append('\n');
                        }
                        if (hasKey(m, "addr")) sb.append("\nঠিকানা: 주소검색 বোতাম চেপে নিজের ঠিকানা খুঁজে বাছুন। নিচের বোতামে ঠিকানা কপি করে খোঁজার ঘরে পেস্ট করুন।");
                    }
                    sb.append("\n\nপাঠানোর আগে প্রতিটা ঘর পাসপোর্ট আর ARC-এর সাথে মিলিয়ে নিন।");
                }
                AlertDialog.Builder b = new AlertDialog.Builder(this).setTitle("ঘর পূরণের ফল").setMessage(sb.toString()).setPositiveButton("ঠিক আছে", null);
                if (hasKey(m, "addr")) b.setNeutralButton("ঠিকানা কপি", (x, y) -> copy(d.optString("addr")));
                b.show();
            } catch (Exception e) {
                Toast.makeText(this, "পূরণ করা গেল না। পাতা পুরো খোলার পর আবার চাপুন।", Toast.LENGTH_LONG).show();
            }
        });
    }

    private static boolean hasKey(JSONArray a, String k) {
        for (int i = 0; i < a.length(); i++) if (k.equals(a.optString(i))) return true;
        return false;
    }

    private void copy(String t) {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        cm.setPrimaryClip(ClipData.newPlainText("text", t));
        Toast.makeText(this, "কপি হয়েছে", Toast.LENGTH_SHORT).show();
    }

    private void moreMenu() {
        String[] items = {"📋 আমার তথ্য একে একে কপি করুন", "🧭 পাতার গঠন পাঠান (আপনার তথ্য ছাড়া)", "🔄 পাতা আবার লোড করুন", desktop ? "📱 মোবাইল পাতা দেখান" : "🖥 কম্পিউটারের পাতা দেখান"};
        new AlertDialog.Builder(this).setItems(items, (dlg, which) -> {
            if (which == 0) copyList();
            else if (which == 1) report();
            else if (which == 2) web.reload();
            else toggleDesktop();
        }).show();
    }

    private void copyList() {
        try {
            JSONObject d = new JSONObject(data);
            List<String> labels = new ArrayList<>(), values = new ArrayList<>();
            for (String[] n : NAMES) {
                String v = n[0].equals("name") ? (d.optString("sur") + " " + d.optString("giv")).trim() : n[0].equals("want") ? "E-7-4" : d.optString(n[0]);
                if (v.isEmpty() || n[0].equals("sur") || n[0].equals("giv")) continue;
                labels.add(n[1] + ": " + v); values.add(v);
            }
            new AlertDialog.Builder(this).setTitle("চাপলে কপি হবে").setItems(labels.toArray(new String[0]), (x, i) -> copy(values.get(i))).show();
        } catch (Exception ignored) { }
    }

    private void report() {
        if (!onHiKorea(web.getUrl())) { Toast.makeText(this, "শুধু হাইকোরিয়ার পাতায় চলে", Toast.LENGTH_SHORT).show(); return; }
        web.evaluateJavascript(reportJs, value -> {
            String text = unquote(value);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(send, "পাতার গঠন পাঠান"));
        });
    }

    private void toggleDesktop() {
        desktop = !desktop;
        web.getSettings().setUserAgentString(desktop ? DESKTOP_UA : mobileUa);
        pcBtn.setText(desktop ? "📱 মোবাইল" : "🖥 PC");
        web.reload();
    }

    private void download(String url, String ua, String cd, String mime) {
        try {
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) r.addRequestHeader("Cookie", cookies);
            r.addRequestHeader("User-Agent", ua);
            String name = URLUtil.guessFileName(url, cd, mime);
            r.setMimeType(mime);
            r.setTitle(name);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            Toast.makeText(this, "নামানো হচ্ছে: " + name, Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            openExternal(url);
        }
    }

    private boolean openExternal(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) {
                i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                i.setSelector(null);
                try { startActivity(i); return true; }
                catch (ActivityNotFoundException e) {
                    String fb = i.getStringExtra("browser_fallback_url");
                    if (fb != null) { web.loadUrl(fb); return true; }
                    if (i.getPackage() != null) {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + i.getPackage())));
                        return true;
                    }
                    return false;
                }
            }
            i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            startActivity(i);
            return true;
        } catch (URISyntaxException | ActivityNotFoundException e) {
            Toast.makeText(this, "এই কাজের অ্যাপ ফোনে নেই", Toast.LENGTH_LONG).show();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            String u = req.getUrl().toString();
            if (u.startsWith("http://") || u.startsWith("https://")) return false;
            if (u.startsWith("about:") || u.startsWith("javascript:") || u.startsWith("blob:") || u.startsWith("data:")) return false;
            return openExternal(u);
        }
        @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) { if (view == web) updateHost(url); }
        @Override public void onPageFinished(WebView view, String url) {
            if (view == web) updateHost(url);
            CookieManager.getInstance().flush();
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public void onProgressChanged(WebView view, int p) {
            bar.setProgress(p);
            bar.setVisibility(p >= 100 ? View.INVISIBLE : View.VISIBLE);
        }

        @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message resultMsg) {
            WebView pw = new WebView(HiKoreaActivity.this);
            setupWeb(pw);
            Dialog d = new Dialog(HiKoreaActivity.this, android.R.style.Theme_Material_Light_NoActionBar);
            LinearLayout box = new LinearLayout(HiKoreaActivity.this);
            box.setOrientation(LinearLayout.VERTICAL);
            Button close = button("✕ এই পাতা বন্ধ করুন", PINE, Color.WHITE, 0);
            close.setOnClickListener(v -> { d.dismiss(); });
            box.addView(close, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
            box.addView(pw, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
            d.setContentView(box);
            d.setOnDismissListener(x -> { popups.remove(d); pw.destroy(); });
            pw.setWebChromeClient(new Chrome() {
                @Override public void onCloseWindow(WebView w) { d.dismiss(); }
            });
            popups.add(d);
            d.show();
            WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
            t.setWebView(pw);
            resultMsg.sendToTarget();
            return true;
        }

        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = cb; fileParams = params;
            List<File> list = new ArrayList<>();
            for (File dir : new File[]{new File(getFilesDir(), "docs"), new File(getCacheDir(), "docs")}) {
                File[] files = dir.listFiles();
                if (files != null) for (File f : files) if (f.isFile()) list.add(f);
            }
            list.sort((a, b) -> a.getName().compareTo(b.getName()));
            List<String> labels = new ArrayList<>();
            for (File f : list) labels.add("📄 " + f.getName());
            labels.add("📁 ফোনের অন্য ফাইল বা ছবি");
            new AlertDialog.Builder(HiKoreaActivity.this)
                    .setTitle("কোন ফাইল যোগ করবেন?")
                    .setItems(labels.toArray(new String[0]), (dlg, which) -> {
                        if (which < list.size()) {
                            Uri u = FileProvider.getUriForFile(HiKoreaActivity.this, getPackageName() + ".fileprovider", list.get(which));
                            fileCb.onReceiveValue(new Uri[]{u});
                            fileCb = null;
                        } else pickFromPhone();
                    })
                    .setOnCancelListener(x -> { if (fileCb != null) { fileCb.onReceiveValue(null); fileCb = null; } })
                    .show();
            return true;
        }
    }

    private void pickFromPhone() {
        try {
            Intent i = fileParams != null ? fileParams.createIntent() : new Intent(Intent.ACTION_GET_CONTENT).setType("*/*");
            i.addCategory(Intent.CATEGORY_OPENABLE);
            if (fileParams != null && fileParams.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            startActivityForResult(i, REQ_FILE);
        } catch (Exception e) {
            if (fileCb != null) { fileCb.onReceiveValue(null); fileCb = null; }
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent intent) {
        super.onActivityResult(req, res, intent);
        if (req != REQ_FILE || fileCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK && intent != null) {
            if (intent.getClipData() != null) {
                ClipData c = intent.getClipData();
                out = new Uri[c.getItemCount()];
                for (int i = 0; i < c.getItemCount(); i++) out[i] = c.getItemAt(i).getUri();
            } else if (intent.getData() != null) out = new Uri[]{intent.getData()};
        }
        fileCb.onReceiveValue(out);
        fileCb = null;
    }

    @Override
    protected void onDestroy() {
        for (Dialog d : new ArrayList<>(popups)) d.dismiss();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
