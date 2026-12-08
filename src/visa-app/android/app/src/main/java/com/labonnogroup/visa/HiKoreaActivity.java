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
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.os.Message;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JsResult;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.text.InputType;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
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
import java.io.FileOutputStream;
import android.graphics.Canvas;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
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

    /* ---- autopilot ---- */
    private boolean auto = false, autoRunning = false, busy = false;
    private String pilotJs = "", cfgJson = "{}", aiUrl = "", appKey = "";
    private JSONObject pstate = new JSONObject();
    private final JSONArray history = new JSONArray();
    private String pendingAck = null;
    private String startUrlOverride = null;
    private boolean vcMode = false;
    private String vcJs = "";
    private int vcRetries = 0;
    private String popJs = "";
    private boolean popBusy = false;
    private long msgAt = 0, startAt = 0, stepAt = 0;
    private TextView apTime, vcTime;
    private boolean vcEnded = false;
    private int vcPolls = 0;
    private LinearLayout vcPanel;
    private ImageView vcImg;
    private EditText vcInput;
    private TextView vcMsg;
    private Button vcBtn, vcPeek;
    private boolean vcWaitingCode = false, vcSubmitted = false;
    private FrameLayout holderRef;
    private LinearLayout apPanel, apStepsBox, apInputBox;
    private TextView apMsg;
    private TextView[] apStepViews;
    private ImageView apImg;
    private EditText apInput;
    private Button apSend, apAlt;
    private String apKind = null, armLabel = null, carrierChosen = null;
    private boolean revealed = false, otpRequested = false;
    private int assistTries = 0, attachIdx = 0;
    private JSONArray attachItems = null;
    private final List<String> attachMissing = new ArrayList<>();
    private String assistJs = "";
    private final List<WebView> stack = new ArrayList<>();
    private static final String[] AP_STEPS = {"লগইন", "আবেদনের পাতা", "সম্মতি", "পরিচয় যাচাই", "তথ্য পূরণ", "কাগজ যোগ", "জমার আগে দেখা", "ফি", "শেষ"};
    private final Handler ui = new Handler(Looper.getMainLooper());
    private int stepToken = 0;
    private LinearLayout banner;
    private TextView bannerText;
    private Button goBtn, stopBtn;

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
        pilotJs = asset("hk/pilot.js");
        vcJs = asset("hk/vc.js");
        assistJs = asset("hk/assist.js");
        popJs = asset("hk/popwatch.js");
        vcMode = "visacheck".equals(getIntent().getStringExtra("mode"));
        if (vcMode) desktop = true;
        auto = getIntent().getBooleanExtra("auto", false);
        aiUrl = getIntent().getStringExtra("aiUrl"); if (aiUrl == null) aiUrl = "";
        appKey = getIntent().getStringExtra("appKey"); if (appKey == null) appKey = "";
        try {
            JSONObject flow = new JSONObject(getIntent().getStringExtra("flow") == null ? "{}" : getIntent().getStringExtra("flow"));
            JSONObject cfg = new JSONObject();
            cfg.put("nav", flow.optJSONArray("nav") != null ? flow.optJSONArray("nav") : new JSONArray("[\"체류자격\\\\s*변경\\\\s*허가\",\"전자\\\\s*민원\",\"민원\\\\s*신청\"]"));
            cfg.put("goal", flow.optString("goal", "Open the 전자민원 application form for 체류자격 변경허가 (E-7-4)."));
            cfg.put("desktop", flow.optBoolean("desktop", false));
            if (flow.has("startUrl")) cfg.put("startUrl", flow.optString("startUrl"));
            if (flow.has("reach")) cfg.put("reach", flow.optString("reach"));
            cfgJson = cfg.toString();
            if (auto && flow.optBoolean("desktop", false)) desktop = true;
            if (auto) startUrlOverride = CredStore.has(this) && flow.has("loginUrl") ? flow.optString("loginUrl") : null;
        } catch (Exception e) { cfgJson = "{\"nav\":[\"체류자격\\\\s*변경\\\\s*허가\",\"전자\\\\s*민원\"]}"; }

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
        holderRef = holder;
        if (vcMode) buildVcPanel(holder);
        if (auto) buildApPanel(holder);
        if (auto || vcMode) { startAt = stepAt = SystemClock.elapsedRealtime(); ui.postDelayed(this::tick, 1000); ui.postDelayed(this::popTick, 1500); }
        root.addView(holder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        banner = new LinearLayout(this);
        banner.setOrientation(LinearLayout.VERTICAL);
        banner.setPadding(dp(12), dp(10), dp(12), dp(10));
        banner.setBackgroundColor(Color.parseColor("#FFF8DB"));
        bannerText = new TextView(this);
        bannerText.setTextColor(INK); bannerText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        banner.addView(bannerText);
        LinearLayout brow = new LinearLayout(this);
        brow.setPadding(0, dp(8), 0, 0);
        goBtn = button("▶ চালিয়ে যাও", PINE, Color.WHITE, 12);
        goBtn.setOnClickListener(v -> continueAuto());
        stopBtn = button("■ থামুন", Color.WHITE, PINE, 12);
        stopBtn.setOnClickListener(v -> stopAuto("অটো-পাইলট থামানো হয়েছে। চাইলে আবার চালু করুন।"));
        LinearLayout.LayoutParams gp = new LinearLayout.LayoutParams(0, dp(46), 1);
        brow.addView(goBtn, gp);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(0, dp(46), 1); sp.leftMargin = dp(8);
        brow.addView(stopBtn, sp);
        banner.addView(brow);
        banner.setVisibility(auto || vcMode ? View.VISIBLE : View.GONE);
        root.addView(banner);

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

        String url = startUrlOverride != null ? startUrlOverride : getIntent().getStringExtra("url");
        if (desktop) pcBtn.setText("📱 মোবাইল");
        web.loadUrl(url != null ? url : "https://www.hikorea.go.kr");

        if (vcMode) {
            banner.setVisibility(View.GONE);
            ((View) fillBtn.getParent()).setVisibility(View.GONE);
            pcBtn.setVisibility(View.GONE);
            title.setText("ভিসা চেক");
        } else if (auto) {
            banner.setVisibility(View.GONE); ((View) fillBtn.getParent()).setVisibility(View.GONE); pcBtn.setVisibility(View.GONE); title.setText("অটো আবেদন");
        }
        if (saved == null && auto) {
            autoRunning = true;
            showBanner("🤖 অটো-পাইলট চালু। অ্যাপ নিজে লগইন করে আবেদনের পাতায় যাবে। পরিচয় যাচাই, ছবির অক্ষর আর ফি-র সময় আপনাকে ডাকবে। জমার আগে আপনার \"হ্যাঁ\" লাগবে।", false);
        } else if (saved == null && !auto && !vcMode) {
            new AlertDialog.Builder(this)
                    .setTitle("কীভাবে কাজ করে")
                    .setMessage("১. হাইকোরিয়ায় নিজে লগইন করুন।\n২. 전자민원 → 체류자격 변경허가 খুলুন, 동의 দিয়ে 다음 চাপুন।\n৩. তথ্যের পাতায় এসে নিচের হলুদ বোতাম চাপুন। অ্যাপ ঘরগুলো পূরণ করবে, পূরণ হওয়া ঘর হলুদ দেখাবে।\n৪. সব মিলিয়ে দেখুন। ফাইল যোগ করতে 파일첨부 চাপলে অ্যাপের কাগজের তালিকা পাবেন।\n\nপাসওয়ার্ড, 본인인증, কার্ড আর শেষ \"신청하기\" সবসময় আপনি নিজে করবেন।")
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

    private void buildVcPanel(FrameLayout holder) {
        vcPanel = new LinearLayout(this);
        vcPanel.setOrientation(LinearLayout.VERTICAL);
        vcPanel.setGravity(Gravity.CENTER_HORIZONTAL);
        vcPanel.setBackgroundColor(Color.parseColor("#EEF3F1"));
        vcPanel.setPadding(dp(24), dp(40), dp(24), dp(24));
        vcPanel.setClickable(true);
        TextView h = new TextView(this);
        h.setText("🛂 ভিসা চেক হচ্ছে");
        h.setTextColor(INK); h.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); h.setTypeface(Typeface.DEFAULT_BOLD);
        h.setGravity(Gravity.CENTER);
        vcPanel.addView(h);
        vcMsg = new TextView(this);
        vcMsg.setText("একটু অপেক্ষা করুন…");
        vcMsg.setTextColor(Color.parseColor("#4A625E")); vcMsg.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        vcMsg.setGravity(Gravity.CENTER); vcMsg.setPadding(0, dp(12), 0, dp(20));
        vcPanel.addView(vcMsg);
        vcTime = new TextView(this); vcTime.setTextColor(Color.parseColor("#6B7F7B")); vcTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); vcTime.setGravity(Gravity.CENTER);
        vcPanel.addView(vcTime);
        vcImg = new ImageView(this);
        vcImg.setVisibility(View.GONE);
        vcImg.setAdjustViewBounds(true);
        vcImg.setBackgroundColor(Color.WHITE);
        vcImg.setPadding(dp(8), dp(8), dp(8), dp(8));
        vcPanel.addView(vcImg, new LinearLayout.LayoutParams(dp(240), dp(84)));
        vcInput = new EditText(this);
        vcInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        vcInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 28);
        vcInput.setGravity(Gravity.CENTER);
        vcInput.setHint("____");
        vcInput.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(4)});
        vcInput.setVisibility(View.GONE);
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(240), ViewGroup.LayoutParams.WRAP_CONTENT); ip.topMargin = dp(12);
        vcPanel.addView(vcInput, ip);
        vcBtn = button("চেক করুন", SUN, INK, 14);
        vcBtn.setVisibility(View.GONE);
        vcBtn.setOnClickListener(v -> vcSubmit());
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(dp(240), dp(52)); bp.topMargin = dp(14);
        vcPanel.addView(vcBtn, bp);
        vcPeek = new Button(this);
        vcPeek.setText("সমস্যা হলে আসল পাতা দেখুন"); vcPeek.setAllCaps(false);
        vcPeek.setTextColor(Color.parseColor("#4A625E")); vcPeek.setBackgroundColor(Color.TRANSPARENT); vcPeek.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        vcPeek.setOnClickListener(v -> vcPanel.setVisibility(View.GONE));
        LinearLayout.LayoutParams pp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); pp.topMargin = dp(28);
        vcPanel.addView(vcPeek, pp);
        holder.addView(vcPanel, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private static final String CAPTURE_JS = "(function(){var cf=document.getElementById('confNum');if(!cf)return '';var row=cf.closest('td')||cf.parentElement;var imgs=[].slice.call(row.querySelectorAll('img')).filter(function(i){return i.complete&&i.naturalWidth>0});if(!imgs.length)return '';var w=0,h=0;imgs.forEach(function(i){w+=i.naturalWidth;h=Math.max(h,i.naturalHeight)});var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);var o=0;imgs.forEach(function(i){x.drawImage(i,o,0);o+=i.naturalWidth});try{return c.toDataURL('image/png')}catch(e){return ''}})()";

    private void vcShowCode() {
        web.evaluateJavascript(CAPTURE_JS, v -> {
            String u = unquote(v);
            if (u == null || !u.startsWith("data:image")) { if (++vcPolls < 6) vcSchedule(1500); else vcPanel.setVisibility(View.GONE); return; }
            try {
                byte[] b = android.util.Base64.decode(u.substring(u.indexOf(',') + 1), android.util.Base64.DEFAULT);
                Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length);
                vcImg.setImageBitmap(Bitmap.createScaledBitmap(bm, bm.getWidth() * 4, bm.getHeight() * 4, false));
            } catch (Exception e) { vcPanel.setVisibility(View.GONE); return; }
            vcWaitingCode = true;
            vcImg.setVisibility(View.VISIBLE); vcInput.setVisibility(View.VISIBLE); vcBtn.setVisibility(View.VISIBLE); vcInput.setText("");
            vcMsg.setText(vcRetries > 0 ? "আগের সংখ্যা মেলেনি। নতুন ছবির ৪টা সংখ্যা লিখুন" : "নিরাপত্তার জন্য ছবির ৪টা সংখ্যা লিখুন");
            vcImg.setVisibility(View.VISIBLE); vcInput.setVisibility(View.VISIBLE); vcBtn.setVisibility(View.VISIBLE);
            vcInput.setText(""); vcInput.requestFocus();
            android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            ui.postDelayed(() -> im.showSoftInput(vcInput, 0), 200);
        });
    }

    private void vcSubmit() {
        String code = vcInput.getText().toString().replaceAll("\\D", "");
        if (code.length() != 4) { vcMsg.setText("৪টা সংখ্যাই লিখুন"); return; }
        vcWaitingCode = false; vcSubmitted = true;
        vcImg.setVisibility(View.GONE); vcInput.setVisibility(View.GONE); vcBtn.setVisibility(View.GONE);
        vcMsg.setText("চেক হচ্ছে…");
        ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(vcInput.getWindowToken(), 0);
        String js = "(function(){var c=document.getElementById('confNum');if(!c)return 'no';var st=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;st.call(c," + JSONObject.quote(code) + ");c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('keyup',{bubbles:true}));"
                + "var a=document.querySelector('a[onclick*=fncConfIdnt]')||[].slice.call(document.querySelectorAll('a,button,input[type=button]')).filter(function(e){return /^\\s*확인\\s*$/.test(e.innerText||e.value||'')})[0];if(a){a.click();return 'click'}if(typeof fncConfIdnt==='function'){fncConfIdnt();return 'fn'}return 'none'})()";
        web.evaluateJavascript(js, v -> { vcPolls = 1; vcSchedule(1500); });
    }

    private void vcFail(String msg) {
        vcWaitingCode = false; vcEnded = true;
        vcImg.setVisibility(View.GONE); vcInput.setVisibility(View.GONE);
        vcMsg.setText(msg);
        vcBtn.setText("বন্ধ করুন"); vcBtn.setVisibility(View.VISIBLE);
        vcBtn.setOnClickListener(v -> finish());
        stepToken++;
    }

    /* ================= visa check (체류만료일조회) ================= */
    private static String isoDate(String s) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("((?:19|20)\\d{2})\\s*[.\\-/년]\\s*(\\d{1,2})\\s*[.\\-/월]\\s*(\\d{1,2})").matcher(s == null ? "" : s);
        if (!m.find()) return null;
        return m.group(1) + "-" + (m.group(2).length() < 2 ? "0" : "") + m.group(2) + "-" + (m.group(3).length() < 2 ? "0" : "") + m.group(3);
    }

    private void vcSchedule(long ms) {
        final int t = ++stepToken;
        ui.postDelayed(() -> { if (t == stepToken && vcMode) vcStep(); }, ms);
    }

    private void vcStep() {
        if (!onHiKorea(web.getUrl())) return;
        web.evaluateJavascript("window.__HK_DATA=" + data + ";" + vcJs, v -> {
            JSONObject r;
            try { r = new JSONObject(unquote(v)); } catch (Exception e) { vcSchedule(2000); return; }
            String type = r.optString("type");
            if (type.equals("result")) { vcDone(r.optString("date"), r.optString("excerpt")); return; }
            if (type.equals("error")) { vcMessage(r.optString("msg")); return; }
            if (false) {
                String k = r.optString("kind");
                if (k.equals("badcode") && vcRetries++ < 3) {
                    vcSubmitted = false; vcPolls = 0;
                    vcMsg.setText("ছবির সংখ্যা মেলেনি। নতুন ছবি আনছি…");
                    web.loadUrl("https://www.hikorea.go.kr/info/CheckExprYmdByPassNoR.pt");
                    return;
                }
                if (k.equals("badpno")) { vcFail("হাইকোরিয়া বলছে পাসপোর্ট নম্বরটা ঠিক নেই। অ্যাপে পাসপোর্টের ছবি আবার দিন বা নম্বর ঠিক করুন।"); return; }
                if (k.equals("baddob")) { vcFail("হাইকোরিয়া বলছে জন্মতারিখটা ঠিক নেই। অ্যাপে জন্মতারিখ ঠিক করে আবার চেষ্টা করুন।"); return; }
                if (k.equals("badnat")) { vcFail("দেশ (국적) বাছাই হয়নি। অ্যাপে আপনার দেশ ঠিক আছে কিনা দেখুন।"); return; }
                vcFail("হাইকোরিয়ার বার্তা: " + r.optString("msg") + "\n(এটার স্ক্রিনশট আমাকে পাঠান)");
                return;
            }
            if (type.equals("filled")) {
                if (!r.optBoolean("pno") || !r.optBoolean("dob") || !r.optBoolean("nat")) { vcFail("পাসপোর্টের তথ্য পুরো নেই। অ্যাপে আবার পাসপোর্টের ছবি দিন।"); return; }
                vcShowCode(); return;
            } else if (type.equals("notfound")) {
                vcFail("হাইকোরিয়ায় এই পাসপোর্টের তথ্য মেলেনি। পাসপোর্ট নম্বর আর জন্মতারিখ ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।"); return;
            } else if (type.equals("waiting") && !vcWaitingCode && vcPolls == 0) {
                vcShowCode(); return;
            } else if (type.equals("other") && vcSubmitted) {
                vcPanel.setVisibility(View.GONE);
                Toast.makeText(this, "ফলাফলের পাতা খুলেছে, কিন্তু তারিখটা অ্যাপ নিজে পড়তে পারেনি। পাতা দেখে অ্যাপে তারিখ লিখুন, আর এই পাতার স্ক্রিনশট পাঠান।", Toast.LENGTH_LONG).show();
                return;
            } else if (type.equals("other") && vcPolls == 0) {
                web.loadUrl("https://www.hikorea.go.kr/info/CheckExprYmdByPassNoR.pt");
                vcPolls++;
                return;
            }
            if (vcWaitingCode) return;
            if (++vcPolls < 40) vcSchedule(1500); else if (vcMsg != null) vcFail("হাইকোরিয়া থেকে উত্তর আসেনি। একটু পরে আবার চেষ্টা করুন।");
        });
    }

    private void vcDone(String date, String excerpt) {
        if (date == null || date.isEmpty()) return;
        vcMode = false; stepToken++;
        Intent out = new Intent();
        out.putExtra("date", date);
        out.putExtra("excerpt", excerpt == null ? "" : excerpt);
        setResult(RESULT_OK, out);
        if (vcMsg != null) vcMsg.setText("✓ পাওয়া গেছে");
        ui.postDelayed(this::finish, 500);
    }

    /* ================= pop-ups on any website, shown on the app's own screen ================= */
    private static String bnNum(long n) {
        String d = "০১২৩৪৫৬৭৮৯", s = Long.toString(n); StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) b.append(Character.isDigit(c) ? d.charAt(c - '0') : c);
        return b.toString();
    }
    private static String dur(long ms) {
        long s = ms / 1000;
        return s < 60 ? bnNum(s) + " সেকেন্ড" : bnNum(s / 60) + " মিনিট " + bnNum(s % 60) + " সেকেন্ড";
    }

    private void tick() {
        if (isFinishing()) return;
        long now = SystemClock.elapsedRealtime();
        String line = "⏱ মোট " + dur(now - startAt) + (now - stepAt > 3000 ? "  ·  এই ধাপে " + dur(now - stepAt) : "");
        if (now - stepAt > 90000) line += "\nএকটু বেশি সময় লাগছে। চাইলে \"পাতা দেখুন\" চাপুন।";
        if (apTime != null) apTime.setText(line);
        if (vcTime != null) vcTime.setText(vcMode && !vcEnded ? line : "");
        ui.postDelayed(this::tick, 1000);
    }

    /** looks for an in-page pop-up box about once a second */
    private void popTick() {
        if (isFinishing()) return;
        boolean on = (vcMode && !vcEnded) || (autoRunning && !revealed);
        WebView w = activeWeb();
        if (!on || popBusy || w == null) { ui.postDelayed(this::popTick, 1000); return; }
        popBusy = true;
        w.evaluateJavascript("window.__PW={cmd:'sweep'};" + popJs + ";window.__PW={cmd:'scan'};" + popJs, v -> {
            JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
            if (!r.optBoolean("found")) { popBusy = false; ui.postDelayed(this::popTick, 900); return; }
            String text = r.optString("text"), kind = r.optString("kind");
            if (kind.equals("notice")) { popBusy = false; ui.postDelayed(this::popTick, 900); return; }
            if (vcMode) { press(w, "ok"); vcMessage(text); popBusy = false; ui.postDelayed(this::popTick, 1500); return; }
            siteSaid(w, text, kind.equals("confirm"), () -> press(w, "ok"), () -> press(w, "cancel"));
        });
    }

    /** a window the site opened by itself: an advert/notice is closed at once, a real page (identity check …) is kept */
    private void classifyPopup(WebView pw, int tries) {
        ui.postDelayed(() -> {
            if (isFinishing() || holderRef.indexOfChild(pw) < 0 || stack.contains(pw)) return;
            pw.evaluateJavascript("window.__PW={cmd:'isad'};" + popJs, v -> {
                JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
                if (r.optBoolean("ad")) {
                    holderRef.removeView(pw); try { pw.destroy(); } catch (Exception ignored) { }
                    if (apMsg != null && !revealed) apMsg.setText("একটা বিজ্ঞাপন/নোটিশ বন্ধ করলাম");
                    if (autoRunning && !revealed) schedule(800);
                    return;
                }
                if (r.optInt("len") == 0 && tries < 6) { classifyPopup(pw, tries + 1); return; }
                stack.add(pw);
                if (autoRunning && !revealed) schedule(600);
            });
        }, tries == 0 ? 1500 : 1200);
    }

    private void press(WebView w, String role) {
        w.evaluateJavascript("window.__PW={cmd:'press',role:'" + role + "'};" + popJs, v -> { });
    }

    private static boolean risky(String m) { return m.matches("(?s).*(신청하시|제출하시|접수하시|결제|삭제|탈퇴|취소하시|전송하시|등록하시).*"); }

    /** Korean site message -> short Bengali meaning */
    private static String gist(String m) {
        String[][] T = {
            {"입력\\s*번호|보안\\s*문자|자동\\s*입력", "ছবির নিরাপত্তা-সংখ্যা মেলেনি"},
            {"아이디|비밀번호", "আইডি বা পাসওয়ার্ড নিয়ে সমস্যা"},
            {"여권", "পাসপোর্ট নম্বর ঠিক আছে কিনা দেখতে বলছে"},
            {"생년월일", "জন্মতারিখ ঠিক আছে কিনা দেখতে বলছে"},
            {"국가|국적", "দেশ বাছাই করতে বলছে"},
            {"세션|로그아웃|시간이\\s*(초과|경과|만료)|재\\s*로그인|다시\\s*로그인", "সময় শেষ হয়ে গেছে, আবার লগইন লাগবে"},
            {"일치하는|조회된?\\s*(결과|정보|내역)가?\\s*없|존재하지", "তথ্য মেলেনি"},
            {"업무\\s*시간|운영\\s*시간|이용\\s*시간|이용\\s*가능\\s*시간|신청\\s*가능\\s*시간", "এখন সাইটে এই কাজের সময় না"},
            {"점검", "সাইটে রক্ষণাবেক্ষণ চলছে"},
            {"신청하시|제출하시|접수하시", "আবেদন জমা দিতে চান কিনা জানতে চাইছে"},
            {"결제", "ফি দেওয়া নিয়ে জানতে চাইছে"},
            {"삭제", "কিছু মুছে ফেলতে চান কিনা জানতে চাইছে"},
            {"첨부|파일|용량", "ফাইল যোগ করা নিয়ে বার্তা"},
            {"필수|입력하여|입력해|입력하십시오|입력하세요", "একটা দরকারি ঘর খালি আছে"},
            {"선택하여|선택해|선택하십시오|선택하세요", "একটা জিনিস বাছাই করা বাকি"},
            {"이동하시|다음\\s*단계", "পরের ধাপে যেতে চান কিনা জানতে চাইছে"},
            {"저장|완료|되었습니다|성공", "কাজটা হয়ে গেছে"},
            {"오류|에러|실패|error", "সাইটে একটা ভুল হয়েছে"}};
        for (String[] t : T) if (java.util.regex.Pattern.compile(t[0], java.util.regex.Pattern.CASE_INSENSITIVE).matcher(m).find()) return t[1];
        return "সাইট একটা বার্তা দিয়েছে";
    }

    /** a pop-up (in-page box or browser dialog) during auto apply: show it in the app, answer it, carry on */
    private void siteSaid(WebView w, String text, boolean confirm, Runnable ok, Runnable cancel) {
        String g = gist(text);
        history.put("msg:" + (text.length() > 40 ? text.substring(0, 40) : text));
        if (confirm && risky(text)) {
            new AlertDialog.Builder(this).setCancelable(false)
                .setTitle(g)
                .setMessage("সাইটের কোরিয়ান লেখা:\n" + text + "\n\nহ্যাঁ চাপলে অ্যাপ এগিয়ে যাবে।")
                .setPositiveButton("হ্যাঁ", (d, x) -> { if (ok != null) ok.run(); popBusy = false; schedule(1500); ui.postDelayed(this::popTick, 1500); })
                .setNegativeButton("না", (d, x) -> { if (cancel != null) cancel.run(); popBusy = false; ui.postDelayed(this::popTick, 1500); stopAuto("আপনি \"না\" বলেছেন, তাই অটো থেমেছে।"); })
                .show();
            return;
        }
        if (ok != null) ok.run();
        if (apMsg != null) apMsg.setText("💬 " + g + "\n(" + (text.length() > 80 ? text.substring(0, 80) + "…" : text) + ")");
        msgAt = SystemClock.elapsedRealtime();
        popBusy = false;
        if (g.startsWith("ছবির নিরাপত্তা")) { try { JSONObject ack = pstate.optJSONObject("ack"); if (ack != null) { java.util.Iterator<String> it = ack.keys(); List<String> rm = new ArrayList<>(); while (it.hasNext()) { String k = it.next(); if (k.endsWith("#captcha")) rm.add(k); } for (String k : rm) ack.remove(k); } } catch (Exception ignored) { } }
        if (g.startsWith("এখন সাইটে এই কাজের সময় না") || g.startsWith("সাইটে রক্ষণাবেক্ষণ")) { stopAuto(g + "। পরে আবার চেষ্টা করুন।\n(" + text + ")"); ui.postDelayed(this::popTick, 1500); return; }
        schedule(1500);
        ui.postDelayed(this::popTick, 1500);
    }

    /** any message during visa check, from a browser dialog or an in-page box */
    private void vcMessage(String m) {
        if (m == null) return;
        long now = SystemClock.elapsedRealtime();
        if (now - msgAt < 2500) return;
        msgAt = now; stepAt = now;
        String d = isoDate(m);
        if (d != null && m.contains("만료")) { vcDone(d, m); return; }
        String g = gist(m);
        if (g.startsWith("ছবির নিরাপত্তা")) {
            if (vcRetries++ >= 3) { vcFail("ছবির সংখ্যা ৩ বার মেলেনি। একটু পরে আবার চেষ্টা করুন।"); return; }
            vcWaitingCode = false; vcSubmitted = false; vcPolls = 0;
            vcMsg.setText("ছবির সংখ্যা মেলেনি। নতুন ছবি আনছি…");
            web.loadUrl("https://www.hikorea.go.kr/info/CheckExprYmdByPassNoR.pt");
            return;
        }
        if (g.equals("তথ্য মেলেনি")) { vcFail("হাইকোরিয়ায় এই পাসপোর্টের তথ্য মেলেনি। পাসপোর্ট নম্বর আর জন্মতারিখ ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।"); return; }
        if (g.startsWith("পাসপোর্ট")) { vcFail("হাইকোরিয়া বলছে পাসপোর্ট নম্বরটা ঠিক নেই। অ্যাপে পাসপোর্টের ছবি আবার দিন বা নম্বর নিজে লিখুন।"); return; }
        if (g.startsWith("জন্মতারিখ")) { vcFail("হাইকোরিয়া বলছে জন্মতারিখটা ঠিক নেই। অ্যাপে জন্মতারিখ ঠিক করে আবার চেষ্টা করুন।"); return; }
        if (g.startsWith("দেশ")) { vcFail("দেশ (국적) বাছাই হয়নি। অ্যাপে আপনার দেশ ঠিক আছে কিনা দেখুন।"); return; }
        vcFail(g + "।\n\nসাইটের কোরিয়ান লেখা: " + m + "\n\n(এটার স্ক্রিনশট পাঠালে ঠিক করে দেব)");
    }

    /* ================= hidden-page assistant (every website stays behind the app screen) ================= */
    private void buildApPanel(FrameLayout holder) {
        apPanel = new LinearLayout(this);
        apPanel.setOrientation(LinearLayout.VERTICAL);
        apPanel.setBackgroundColor(Color.parseColor("#EEF3F1"));
        apPanel.setPadding(dp(22), dp(22), dp(22), dp(18));
        apPanel.setClickable(true);
        TextView h = new TextView(this);
        h.setText("🤖 আপনার আবেদন চলছে");
        h.setTextColor(INK); h.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21); h.setTypeface(Typeface.DEFAULT_BOLD);
        apPanel.addView(h);
        apStepsBox = new LinearLayout(this); apStepsBox.setOrientation(LinearLayout.VERTICAL); apStepsBox.setPadding(0, dp(12), 0, dp(8));
        apStepViews = new TextView[AP_STEPS.length];
        for (int i = 0; i < AP_STEPS.length; i++) {
            TextView t = new TextView(this); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16); t.setPadding(0, dp(3), 0, dp(3));
            t.setText("○  " + AP_STEPS[i]); t.setTextColor(Color.parseColor("#8FA29E"));
            apStepViews[i] = t; apStepsBox.addView(t);
        }
        apPanel.addView(apStepsBox);
        apMsg = new RunLog.StatusText(this);
        apMsg.setTextColor(INK); apMsg.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16); apMsg.setPadding(0, dp(8), 0, dp(8));
        apMsg.setText("শুরু হচ্ছে…");
        apPanel.addView(apMsg);
        apTime = new TextView(this); apTime.setTextColor(Color.parseColor("#6B7F7B")); apTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        apPanel.addView(apTime);
        apInputBox = new LinearLayout(this); apInputBox.setOrientation(LinearLayout.VERTICAL); apInputBox.setGravity(Gravity.CENTER_HORIZONTAL);
        apInputBox.setVisibility(View.GONE);
        apImg = new ImageView(this); apImg.setAdjustViewBounds(true); apImg.setBackgroundColor(Color.WHITE); apImg.setPadding(dp(8), dp(8), dp(8), dp(8));
        apInputBox.addView(apImg, new LinearLayout.LayoutParams(dp(240), dp(84)));
        apInput = new EditText(this);
        apInput.setInputType(InputType.TYPE_CLASS_NUMBER); apInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26); apInput.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(240), ViewGroup.LayoutParams.WRAP_CONTENT); ip.topMargin = dp(10);
        apInputBox.addView(apInput, ip);
        apSend = button("পাঠান", SUN, INK, 14);
        apSend.setOnClickListener(v -> sendCode());
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(dp(240), dp(52)); bp.topMargin = dp(10);
        apInputBox.addView(apSend, bp);
        apPanel.addView(apInputBox);
        apAlt = button("", Color.WHITE, PINE, 14); apAlt.setVisibility(View.GONE);
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)); ap.topMargin = dp(8);
        apPanel.addView(apAlt, ap);
        apPanel.addView(new View(this), new LinearLayout.LayoutParams(1, 0, 1));
        LinearLayout row = new LinearLayout(this);
        Button stop = button("■ থামুন", Color.WHITE, PINE, 12);
        stop.setOnClickListener(v -> stopAuto("অটো আবেদন থামানো হয়েছে। চাইলে নিজে এগোতে পারেন, বা নিচের বোতামে আবার চালু করুন।"));
        Button peek = button("📨 সমস্যা জানান", Color.WHITE, Color.parseColor("#4A625E"), 12);
        peek.setOnClickListener(v -> report(apMsg.getText().toString()));
        row.addView(stop, new LinearLayout.LayoutParams(0, dp(46), 1));
        LinearLayout.LayoutParams pp = new LinearLayout.LayoutParams(0, dp(46), 1); pp.leftMargin = dp(8);
        row.addView(peek, pp);
        apPanel.addView(row);
        holder.addView(apPanel, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private int stage = -1;
    private void markStep(int idx) {
        if (apStepViews == null || idx < 0) return;
        if (idx > stage) { stage = idx; stepAt = SystemClock.elapsedRealtime(); } else idx = stage;
        for (int i = 0; i < apStepViews.length; i++) {
            if (i < idx) { apStepViews[i].setText("✓  " + AP_STEPS[i]); apStepViews[i].setTextColor(Color.parseColor("#1E7A5F")); apStepViews[i].setTypeface(Typeface.DEFAULT); }
            else if (i == idx) { apStepViews[i].setText("⏳  " + AP_STEPS[i]); apStepViews[i].setTextColor(INK); apStepViews[i].setTypeface(Typeface.DEFAULT_BOLD); }
        }
    }

    private void markStage(String type, String msg, String ack) {
        int s = -1;
        if (type.equals("need_login")) s = 0;
        else if (ack.endsWith("#verify")) s = 3;
        else if (msg.contains("동의")) s = 2;
        else if (type.equals("run_fill")) s = 4;
        else if (type.equals("attach_hint")) s = 5;
        else if (type.equals("review")) s = 6;
        else if (ack.endsWith("#pay")) s = 7;
        else if (type.equals("done")) s = AP_STEPS.length;
        else if (type.equals("clicked") && stage < 1 && !msg.contains("로그인")) s = 1;
        if (s >= 0) markStep(s);
    }

    /** the owner's rule: the applicant never sees the website — stuck = Bengali message + "try again" */
    private void reveal(String msg) {
        if (auto && apPanel != null && autoRunning) {
            apKind = null; closeInput();
            int cut = msg.indexOf('।');
            String first = cut > 0 ? msg.substring(0, cut + 1) : msg;
            /* the 🗺️ tracker must show this the moment it happens, with the way out */
            RunLog.problem(first, "🌐 নিজে সাইটে গিয়ে হাতে করুন — অ্যাপ তথ্য কপি করে দেবে।", "");
            askButton("⚠ " + first + "\nআবার চেষ্টা করুন। না হলে নিচে \"📨 সমস্যা জানান\" চাপুন।", "🔄 আবার চেষ্টা", () -> { RunLog.resume(); apMsg.setText("আবার চেষ্টা করছি…"); schedule(800); });
            return;
        }
        showPage(msg);
    }

    /** a picture of the hidden page + what happened, sent by the person to the developer */
    private void report(String why) {
        try {
            WebView w = activeWeb();
            Bitmap bm = Bitmap.createBitmap(Math.max(1, w.getWidth()), Math.max(1, w.getHeight()), Bitmap.Config.ARGB_8888);
            w.draw(new Canvas(bm));
            File dir = new File(getCacheDir(), "report"); //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            File png = new File(dir, "page_" + System.currentTimeMillis() + ".png");
            try (FileOutputStream fo = new FileOutputStream(png)) { bm.compress(Bitmap.CompressFormat.PNG, 90, fo); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", png);
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("image/png");
            i.putExtra(Intent.EXTRA_EMAIL, new String[]{"sohelshaji@gmail.com"});
            i.putExtra(Intent.EXTRA_SUBJECT, "ভিসা সহায়ক সমস্যা: হাইকোরিয়া");
            i.putExtra(Intent.EXTRA_TEXT, "ভিসা সহায়ক — সমস্যা রিপোর্ট\nপাতা: " + (w.getUrl() == null ? "" : Uri.parse(w.getUrl()).getPath()) + "\nকী হলো: " + why);
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "সমস্যা কোথায় পাঠাবেন?"));
        } catch (Exception e) { Toast.makeText(this, "রিপোর্ট বানানো গেল না", Toast.LENGTH_LONG).show(); }
    }

    /** only for paying the fee: card details are typed by the person on the payment screen itself */
    private void showPage(String msg) {
        revealed = true; apKind = null;
        if (apPanel != null) { apPanel.setVisibility(View.GONE); closeInput(); }
        banner.setVisibility(View.VISIBLE);
        bannerText.setText(msg);
        goBtn.setVisibility(View.VISIBLE); goBtn.setText("▶ হয়েছে, চালিয়ে যাও");
        stopBtn.setVisibility(autoRunning ? View.VISIBLE : View.GONE);
    }

    private void assist(WebView w, JSONObject c, ValueCallback<JSONObject> cb) {
        w.evaluateJavascript("window.__AS=" + c + ";window.__HK_DATA=" + data + ";" + assistJs, v -> {
            JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
            cb.onReceiveValue(r);
        });
    }
    private static JSONObject cmd(String c) { JSONObject o = new JSONObject(); try { o.put("cmd", c); } catch (Exception ignored) { } return o; }

    /** any page that is not HiKorea's own (identity-check popups, other sites) */
    private void assistStep(WebView aw) {
        if (!autoRunning || revealed || apKind != null || busy) return;
        busy = true;
        assist(aw, cmd("page_kind"), k -> {
            busy = false;
            if (k.optBoolean("captcha")) { showCode(aw, "captcha"); return; }
            if (k.optBoolean("otp")) { showCode(aw, "otp"); return; }
            if (k.optBoolean("pay")) { markStep(7); showPage("💳 এখন ফি দেওয়ার পাতা। কার্ডের তথ্য আপনাকে নিজে দিতে হবে, তাই শুধু এই পাতাটা দেখানো হলো। শেষ হলে নিচের বোতাম চাপুন।"); return; }
            if (k.optBoolean("push")) { askButton("📱 ফোনের PASS অ্যাপে আসা অনুরোধে অনুমোদন দিন, তারপর নিচের বোতাম চাপুন।", "অনুমোদন দিয়েছি", () -> schedule(800)); return; }
            if (k.optBoolean("done")) { if (pendingAck != null && pendingAck.endsWith("#verify")) continueAuto(); else schedule(1500); return; }
            if (k.optInt("idform") > 0 || k.optBoolean("carrier")) { idFill(aw); return; }
            if (++assistTries < 4) { apMsg.setText("পাতা পড়ছি…"); schedule(1500); return; }
            reveal("এই পাতায় অ্যাপ নিজে বুঝতে পারছে না কী করতে হবে। পাতাটা দেখানো হলো, নিজে করে নিচের বোতাম চাপুন।");
        });
    }

    private void verifyFlow() {
        markStep(3);
        apMsg.setText("পরিচয় যাচাই শুরু করছি…");
        assist(web, cmd("page_kind"), k -> {
            if (k.optBoolean("otp") || k.optInt("idform") > 0) { assistStep(web); return; }
            assist(web, cmd("click_verify"), r -> {
                if (r.optBoolean("ok")) { apMsg.setText("যাচাইয়ের পাতা খুলছে…"); schedule(2500); }
                else reveal("পরিচয় যাচাইয়ের ধাপটা অ্যাপ নিজে চালু করতে পারেনি। পাতাটা দেখানো হলো, যাচাই শেষ করে নিচের বোতাম চাপুন।");
            });
        });
    }

    private void idFill(WebView aw) {
        apMsg.setText("নাম, জন্মতারিখ আর ফোন নম্বর বসাচ্ছি…");
        assist(aw, cmd("id_fill"), r -> {
            JSONArray cs = r.optJSONArray("carriers");
            if (cs != null && cs.length() > 0) {
                if (carrierChosen != null) { setCarrier(aw); return; }
                String[] items = new String[cs.length()];
                for (int i = 0; i < cs.length(); i++) items[i] = cs.optString(i);
                new AlertDialog.Builder(this).setTitle("আপনার মোবাইল কোম্পানি কোনটা?").setCancelable(false)
                        .setItems(items, (d, w) -> { carrierChosen = items[w]; setCarrier(aw); }).show();
                return;
            }
            requestOtp(aw);
        });
    }

    private void setCarrier(WebView aw) {
        try { JSONObject c = cmd("set_carrier"); c.put("value", carrierChosen); assist(aw, c, x -> requestOtp(aw)); } catch (Exception ignored) { }
    }

    private void requestOtp(WebView aw) {
        if (otpRequested) { schedule(2000); return; }
        assist(aw, cmd("otp_request"), r -> {
            if (r.optBoolean("ok")) { otpRequested = true; apMsg.setText("আপনার ফোনে SMS পাঠানো হচ্ছে…"); schedule(2500); }
            else if (++assistTries < 4) schedule(1500);
            else reveal("যাচাইয়ের পাতায় অ্যাপ আটকে গেছে। পাতাটা দেখানো হলো, যাচাই শেষ করে নিচের বোতাম চাপুন।");
        });
    }

    private WebView codeWeb;
    private void showCode(WebView aw, String kind) {
        apKind = kind; codeWeb = aw;
        apInput.setText("");
        if (kind.equals("captcha")) {
            assist(aw, cmd("captcha"), r -> {
                String u = r.optString("img", "");
                Bitmap bm = null;
                if (u.startsWith("data:image")) {
                    try { byte[] b = android.util.Base64.decode(u.substring(u.indexOf(',') + 1), android.util.Base64.DEFAULT); bm = BitmapFactory.decodeByteArray(b, 0, b.length); } catch (Exception ignored) { }
                }
                if (bm == null) { reveal("নিরাপত্তার ছবিটা অ্যাপে আনা গেল না। পাতা দেখানো হলো, ছবির অক্ষর লিখে নিচের বোতাম চাপুন।"); return; }
                apImg.setImageBitmap(bm);
                apImg.setVisibility(View.VISIBLE);
                apInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
                apMsg.setText("নিরাপত্তার জন্য ছবির অক্ষর বা সংখ্যাগুলো লিখুন");
                openInput();
            });
        } else {
            apImg.setVisibility(View.GONE);
            apInput.setInputType(InputType.TYPE_CLASS_NUMBER);
            apMsg.setText("📩 আপনার ফোনে SMS-এ আসা যাচাই নম্বরটা লিখুন");
            openInput();
        }
    }

    private void openInput() {
        apInputBox.setVisibility(View.VISIBLE); apStepsBox.setVisibility(View.GONE);
        apInput.requestFocus();
        android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        ui.postDelayed(() -> im.showSoftInput(apInput, 0), 200);
    }

    private void closeInput() {
        if (apInputBox == null) return;
        apInputBox.setVisibility(View.GONE); apStepsBox.setVisibility(View.VISIBLE);
        ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(apInput.getWindowToken(), 0);
    }

    private void sendCode() {
        String v = apInput.getText().toString().trim();
        if (v.isEmpty() || apKind == null) { apMsg.setText("আগে নম্বরটা লিখুন"); return; }
        String kind = apKind; WebView aw = codeWeb;
        apKind = null; closeInput();
        apMsg.setText("পাঠানো হচ্ছে…");
        try {
            JSONObject c = cmd(kind.equals("captcha") ? "set_captcha" : "set_otp"); c.put("value", v);
            assist(aw, c, r -> {
                if (aw == web && pendingAck != null && (pendingAck.endsWith("#captcha") || pendingAck.endsWith("#verify"))) { continueAuto(); return; }
                schedule(2500);
            });
        } catch (Exception ignored) { }
    }

    private void askButton(String msg, String label, Runnable then) {
        apMsg.setText(msg);
        apAlt.setText(label); apAlt.setVisibility(View.VISIBLE);
        apAlt.setOnClickListener(v -> { apAlt.setVisibility(View.GONE); then.run(); });
    }

    /* attach every document without showing the page */
    private void startAttach() {
        markStep(5);
        apMsg.setText("কাগজ যোগ করছি…");
        attachMissing.clear(); attachIdx = 0;
        assist(web, cmd("attach_list"), r -> { attachItems = r.optJSONArray("items"); attachNext(false); });
    }

    private void attachNext(boolean afterPick) {
        if (afterPick) { assist(web, cmd("attach_reset"), x -> { }); attachIdx++; }
        if (attachItems == null || attachIdx >= attachItems.length()) {
            armLabel = null;
            apMsg.setText(attachMissing.isEmpty() ? "✓ সব কাগজ যোগ হয়েছে" : "যোগ হয়নি (কাগজের ব্যাগে নেই): " + android.text.TextUtils.join(", ", attachMissing));
            ui.postDelayed(this::continueAuto, 1500);
            return;
        }
        JSONObject it = attachItems.optJSONObject(attachIdx);
        if (it != null && it.optBoolean("has")) { attachIdx++; attachNext(false); return; }
        try {
            JSONObject c = cmd("attach_arm"); c.put("i", attachIdx);
            assist(web, c, r -> {
                if (!r.optBoolean("ok")) { attachIdx++; attachNext(false); return; }
                armLabel = r.optString("label", "");
                apMsg.setText("যোগ করছি: " + shortLabel(armLabel));
                ui.postDelayed(this::tapCenter, 250);
                final int myIdx = attachIdx;
                ui.postDelayed(() -> { if (armLabel != null && attachIdx == myIdx) { attachMissing.add(shortLabel(armLabel)); armLabel = null; attachNext(true); } }, 5000);
            });
        } catch (Exception ignored) { }
    }

    private void tapCenter() {
        long t = SystemClock.uptimeMillis();
        float x = web.getWidth() / 2f, y = web.getHeight() / 2f;
        MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x, y, 0);
        MotionEvent up = MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, x, y, 0);
        web.dispatchTouchEvent(down); web.dispatchTouchEvent(up);
        down.recycle(); up.recycle();
    }

    private static String shortLabel(String l) {
        if (l == null) return "";
        String s = l.trim().replaceAll("\\s+", " ");
        return s.length() > 22 ? s.substring(0, 22) + "…" : s;
    }

    private File bestFile(List<File> list, String label) {
        File best = null; int bs = 0, second = 0;
        for (File f : list) {
            String nm = f.getName().replaceAll("^\\d+_", "").replaceAll("\\.[a-z]+$", "").replace('_', ' ');
            int sc = score(nm, label);
            if (sc > bs) { second = bs; bs = sc; best = f; } else if (sc > second) second = sc;
        }
        return best != null && bs >= 2 && bs > second ? best : null;
    }

    /* ================= autopilot ================= */
    private void showBanner(String msg, boolean needUser) {
        if (auto && apPanel != null && !revealed) {
            if (needUser) { reveal(msg); return; }
            apMsg.setText(msg);
            return;
        }
        banner.setVisibility(View.VISIBLE);
        bannerText.setText(msg);
        goBtn.setVisibility(needUser || !autoRunning ? View.VISIBLE : View.GONE);
        goBtn.setText(autoRunning ? "▶ শেষ করেছি, চালিয়ে যাও" : "▶ অটো-পাইলট আবার চালু");
        stopBtn.setVisibility(autoRunning ? View.VISIBLE : View.GONE);
    }

    private void schedule(long ms) {
        final int t = ++stepToken;
        ui.postDelayed(() -> { if (t == stepToken) step(); }, ms);
    }

    private void continueAuto() {
        if (revealed) { revealed = false; if (apPanel != null) apPanel.setVisibility(View.VISIBLE); banner.setVisibility(View.GONE); }
        if (!autoRunning) { autoRunning = true; pendingAck = null; try { pstate.put("steps", 0); } catch (Exception ignored) { } }
        if (pendingAck != null) {
            try { JSONObject ack = pstate.optJSONObject("ack"); if (ack == null) { ack = new JSONObject(); pstate.put("ack", ack); } ack.put(pendingAck, true); } catch (Exception ignored) { }
            pendingAck = null;
        }
        showBanner("চালিয়ে যাচ্ছি…", false);
        schedule(300);
    }

    private void stopAuto(String msg) {
        autoRunning = false; busy = false; stepToken++; pendingAck = null; apKind = null; armLabel = null;
        if (auto && apPanel != null) { revealed = true; apPanel.setVisibility(View.GONE); }
        showBanner(msg, false);
    }

    private String pilotCall(Object cmd) {
        return "window.__PILOT_IN={state:" + pstate.toString() + ",cmd:" + (cmd instanceof String ? JSONObject.quote((String) cmd) : cmd.toString()) + "};"
                + "window.__PILOT_CFG=" + cfgWithCreds() + ";window.__HK_DATA=" + data + ";" + pilotJs;
    }

    private String cfgWithCreds() {
        try { JSONObject c = new JSONObject(cfgJson); c.put("hasCreds", CredStore.has(this)); return c.toString(); } catch (Exception e) { return cfgJson; }
    }

    private WebView activeWeb() { return stack.isEmpty() ? web : stack.get(stack.size() - 1); }

    private void step() {
        if (!autoRunning || busy) return;
        WebView aw = activeWeb();
        if (auto && apPanel != null && !revealed && (aw != web || !onHiKorea(aw.getUrl()))) { assistStep(aw); return; }
        run("step");
    }

    private void run(Object cmd) {
        if (!autoRunning || busy) return;
        if (!onHiKorea(web.getUrl()) && auto && apPanel != null && !revealed) { assistStep(activeWeb()); return; }
        if (!onHiKorea(web.getUrl())) { pendingAck = null; showBanner("এই পাতাটা হাইকোরিয়ার বাইরের। এখানে যা করার নিজে করুন, তারপর \"চালিয়ে যাও\" চাপুন।", true); return; }
        busy = true;
        web.evaluateJavascript(pilotCall(cmd), v -> { busy = false; handle(unquote(v)); });
    }

    private void handle(String res) {
        JSONObject r;
        try { r = new JSONObject(res); } catch (Exception e) { schedule(1500); return; }
        JSONObject st = r.optJSONObject("state"); if (st != null) pstate = st;
        String type = r.optString("type"), msg = r.optString("msg_bn");
        if (!msg.isEmpty() && !type.equals("wait")) history.put(msg.length() > 40 ? msg.substring(0, 40) : msg);
        markStage(type, msg, r.optString("ack", ""));
        switch (type) {
            case "need_login": {
                String[] c = CredStore.load(this);
                if (c == null) { pendingAck = null; showBanner("অ্যাপে আইডি রাখা নেই। নিজে লগইন করে \"চালিয়ে যাও\" চাপুন।", true); return; }
                showBanner(msg, false);
                try { JSONObject cmd = new JSONObject(); cmd.put("type", "login"); cmd.put("id", c[0]); cmd.put("pw", c[1]); run(cmd); } catch (Exception ignored) { }
                return;
            }
            case "run_fill":
                showBanner(msg, false);
                web.evaluateJavascript("window.__HK_DATA=" + data + ";" + fillJs, v -> schedule(900));
                return;
            case "clicked": case "acted": case "wait": case "noop":
                showBanner(msg, false); schedule(type.equals("acted") ? 700 : 2200); return;
            case "attach_hint": case "wait_user": {
                String ack = r.optString("ack", "");
                pendingAck = ack.isEmpty() ? null : ack;
                if (auto && apPanel != null && !revealed && !r.optBoolean("badLogin")) {
                    if (type.equals("attach_hint")) { startAttach(); return; }
                    if (ack.endsWith("#captcha")) { showCode(web, "captcha"); return; }
                    if (ack.endsWith("#verify")) { verifyFlow(); return; }
                    if (ack.endsWith("#pay")) { markStep(7); showPage("💳 এখন ফি দেওয়ার পাতা। কার্ডের তথ্য আপনাকে নিজে দিতে হবে, তাই শুধু এই পাতাটা দেখানো হলো। টাকা দেওয়া শেষ হলে নিচের বোতাম চাপুন।"); return; }
                }
                showBanner(msg, true); return;
            }
            case "need_ai": showBanner(msg, false); askAi(); return;
            case "need_desktop":
                showBanner(msg, false);
                if (!desktop) { desktop = true; web.getSettings().setUserAgentString(DESKTOP_UA); pcBtn.setText("📱 মোবাইল"); }
                try { String su = new JSONObject(cfgJson).optString("startUrl", "https://www.hikorea.go.kr/Main.pt"); web.loadUrl(su); } catch (Exception e) { web.loadUrl("https://www.hikorea.go.kr/Main.pt"); }
                return;
            case "review": review(r.optString("label", "신청하기")); return;
            case "done": autoRunning = false; showBanner(msg, false); goBtn.setVisibility(View.GONE); return;
            case "stop": stopAuto(msg); return;
            default: schedule(2000);
        }
    }

    private void askAi() {
        if (aiUrl.isEmpty()) { showBanner("পরের ধাপ বুঝতে পারছি না, আর AI সংযোগ নেই। নিজে এগিয়ে \"চালিয়ে যাও\" চাপুন।", true); return; }
        busy = true;
        web.evaluateJavascript(pilotCall(new JSONObject() {{ try { put("type", "outline"); } catch (Exception ignored) { } }}), v -> {
            busy = false;
            final String outline;
            try { outline = new JSONObject(unquote(v)).getJSONObject("outline").toString(); }
            catch (Exception e) { showBanner("পাতা পড়া গেল না। নিজে এগিয়ে \"চালিয়ে যাও\" চাপুন।", true); return; }
            new Thread(() -> {
                String ans;
                try {
                    JSONObject body = new JSONObject();
                    body.put("goal", new JSONObject(cfgJson).optString("goal"));
                    body.put("history", history);
                    body.put("outline", new JSONObject(outline));
                    HttpURLConnection c = (HttpURLConnection) new URL(aiUrl.replaceAll("/$", "") + "/act").openConnection();
                    c.setRequestMethod("POST"); c.setConnectTimeout(15000); c.setReadTimeout(45000); c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setRequestProperty("X-App-Key", appKey);
                    c.setRequestProperty("User-Agent", web.getSettings().getUserAgentString());
                    try (OutputStream os = c.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
                    java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[4096]; int n;
                    while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                    ans = bo.toString("UTF-8");
                } catch (Exception e) { ans = null; }
                final String a = ans;
                ui.post(() -> {
                    if (!autoRunning) return;
                    try {
                        JSONObject act = new JSONObject(a);
                        if (act.has("error")) throw new Exception();
                        JSONObject cmd = new JSONObject(); cmd.put("type", "ai"); cmd.put("action", act);
                        run(cmd);
                    } catch (Exception e) { pendingAck = null; showBanner("AI-এর সাথে যোগাযোগ হলো না। নিজে এগিয়ে \"চালিয়ে যাও\" চাপুন।", true); }
                });
            }).start();
        });
    }

    private void review(String label) {
        StringBuilder sb = new StringBuilder("জমার আগে মিলিয়ে নিন:\n\n");
        try {
            JSONObject d = new JSONObject(data);
            for (String[] n : NAMES) {
                if (n[0].equals("sur") || n[0].equals("giv")) continue;
                String v = n[0].equals("name") ? (d.optString("sur") + " " + d.optString("giv")).trim() : n[0].equals("want") ? "E-7-4" : d.optString(n[0]);
                if (!v.isEmpty()) sb.append("• ").append(n[1]).append(": ").append(v).append('\n');
            }
        } catch (Exception ignored) { }
        sb.append("\nহাইকোরিয়ার পাতায় হলুদ ঘর আর যোগ করা ফাইলগুলোও একবার দেখে নিন।\n\n\"হ্যাঁ, জমা দিন\" চাপলে অ্যাপ \"").append(label).append("\" চাপবে।");
        new AlertDialog.Builder(this)
                .setTitle("আবেদন জমা দেবেন?")
                .setMessage(sb.toString())
                .setCancelable(false)
                .setPositiveButton("হ্যাঁ, জমা দিন", (x, y) -> {
                    try { JSONObject cmd = new JSONObject(); cmd.put("type", "submit"); run(cmd); } catch (Exception ignored) { }
                })
                .setNegativeButton("না, আগে দেখি", (x, y) -> { pendingAck = null; autoRunning = false; showBanner("ঠিক আছে, জমা দেওয়া হয়নি। দেখে নিয়ে \"অটো-পাইলট আবার চালু\" চাপুন, অথবা নিজে \"" + label + "\" চাপুন।", true); })
                .show();
    }

    /** pick the bag file whose Korean name best matches the label next to the 파일첨부 button */
    private static int score(String a, String b) {
        int s = 0;
        a = a.replaceAll("\\s+", ""); b = b.replaceAll("\\s+", "");
        for (int i = 0; i + 1 < a.length(); i++) if (b.contains(a.substring(i, i + 2))) s++;
        return s;
    }

    private static final String[][] NAMES = {
            {"name", "নাম"}, {"sur", "পদবি"}, {"giv", "নামের বাকি অংশ"}, {"dob", "জন্মতারিখ"}, {"sex", "লিঙ্গ"}, {"nat", "জাতীয়তা"},
            {"arc", "রেজিস্ট্রেশন কার্ডের নম্বর"}, {"pno", "পাসপোর্ট নম্বর"}, {"piss", "পাসপোর্ট ইস্যুর তারিখ"}, {"pexp", "পাসপোর্টের মেয়াদ"},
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
                    sb.append("\n\nপাঠানোর আগে প্রতিটা ঘর পাসপোর্ট আর রেজিস্ট্রেশন কার্ডের সাথে মিলিয়ে নিন।");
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
            if (view == web) { updateHost(url); if (vcMode) { vcPolls = 0; vcSchedule(900); } }
            if (autoRunning && !revealed && view == activeWeb() && apKind == null && armLabel == null && (pendingAck == null || view != web || apPanel != null)) schedule(1200);
            CookieManager.getInstance().flush();
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
            if (vcMode) { result.confirm(); vcMessage(message); return true; }
            if (auto && apPanel != null && !revealed) { result.confirm(); siteSaid(view, message, false, null, null); return true; }
            return super.onJsAlert(view, url, message, result);
        }

        @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
            if (vcMode) { result.confirm(); return true; }
            if (auto && apPanel != null && !revealed) { siteSaid(view, message, true, result::confirm, result::cancel); return true; }
            return super.onJsConfirm(view, url, message, result);
        }

        @Override public void onProgressChanged(WebView view, int p) {
            bar.setProgress(p);
            bar.setVisibility(p >= 100 ? View.INVISIBLE : View.VISIBLE);
        }

        @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message resultMsg) {
            WebView pw = new WebView(HiKoreaActivity.this);
            setupWeb(pw);
            if ((auto || vcMode) && holderRef != null) {
                View cover = apPanel != null ? apPanel : vcPanel;
                int at = cover != null ? holderRef.indexOfChild(cover) : holderRef.getChildCount();
                holderRef.addView(pw, Math.max(0, at), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                classifyPopup(pw, 0);
                pw.setWebChromeClient(new Chrome() {
                    @Override public void onCloseWindow(WebView w) {
                        if (!stack.contains(w) && holderRef.indexOfChild(w) < 0) return;
                        stack.remove(w); holderRef.removeView(w); w.destroy();
                        if (autoRunning && !revealed) { if (pendingAck != null && pendingAck.endsWith("#verify")) continueAuto(); else schedule(1200); }
                    }
                });
                assistTries = 0; otpRequested = false;
                WebView.WebViewTransport t0 = (WebView.WebViewTransport) resultMsg.obj;
                t0.setWebView(pw);
                resultMsg.sendToTarget();
                return true;
            }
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
            if (armLabel != null) {
                File best = bestFile(list, armLabel);
                if (best != null) fileCb.onReceiveValue(new Uri[]{FileProvider.getUriForFile(HiKoreaActivity.this, getPackageName() + ".fileprovider", best)});
                else { fileCb.onReceiveValue(null); attachMissing.add(shortLabel(armLabel)); }
                fileCb = null; armLabel = null;
                ui.post(() -> attachNext(true));
                return true;
            }
            if (autoRunning && !list.isEmpty()) {
                web.evaluateJavascript("(function(){var d=document,e=d.activeElement;while(e&&(e.tagName==='IFRAME'||e.tagName==='FRAME')){try{d=e.contentDocument;e=d.activeElement}catch(x){break}}if(!e)return '';var t=[];var tr=e.closest('tr');if(tr)t.push(tr.textContent);var td=e.closest('td,li,div');if(td){var p=td.previousElementSibling;if(p)t.push(p.textContent)}t.push(e.title||'',e.name||'');return t.join(' ').replace(/\\s+/g,' ').slice(0,200)})()", v -> {
                    String lab = unquote(v);
                    File best = null; int bs = 0, second = 0;
                    for (File f : list) {
                        String nm = f.getName().replaceAll("^\\d+_", "").replaceAll("\\.[a-z]+$", "").replace('_', ' ');
                        int sc = score(nm, lab);
                        if (sc > bs) { second = bs; bs = sc; best = f; } else if (sc > second) second = sc;
                    }
                    if (best != null && bs >= 2 && bs > second && fileCb != null) {
                        Uri u = FileProvider.getUriForFile(HiKoreaActivity.this, getPackageName() + ".fileprovider", best);
                        fileCb.onReceiveValue(new Uri[]{u}); fileCb = null;
                        Toast.makeText(HiKoreaActivity.this, "যোগ হলো: " + best.getName(), Toast.LENGTH_LONG).show();
                    } else showChooser(list);
                });
                return true;
            }
            showChooser(list);
            return true;
        }
    }

    private void showChooser(List<File> list) {
        {
            List<String> labels = new ArrayList<>();
            for (File f : list) labels.add("📄 " + f.getName());
            labels.add("📁 ফোনের অন্য ফাইল বা ছবি");
            new AlertDialog.Builder(HiKoreaActivity.this)
                    .setTitle("কোন ফাইল যোগ করবেন?")
                    .setItems(labels.toArray(new String[0]), (dlg, which) -> {
                        if (which < list.size()) {
                            Uri u = FileProvider.getUriForFile(HiKoreaActivity.this, getPackageName() + ".fileprovider", list.get(which));
                            if (fileCb != null) fileCb.onReceiveValue(new Uri[]{u});
                            fileCb = null;
                        } else pickFromPhone();
                    })
                    .setOnCancelListener(x -> { if (fileCb != null) { fileCb.onReceiveValue(null); fileCb = null; } })
                    .show();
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
