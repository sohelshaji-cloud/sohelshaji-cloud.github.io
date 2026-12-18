package com.labonnogroup.visa;

import android.annotation.SuppressLint;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.widget.ArrayAdapter;
import android.widget.Spinner;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.util.LinkedHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.SystemClock;
import android.print.PdfPrint;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.text.InputType;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebResourceError;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import org.json.JSONArray;
import org.json.JSONObject;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.ImageView;
import android.webkit.ValueCallback;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;

/**
 * A small in-app browser for two jobs:
 *  - mode "doc": open a government site (홈택스, 정부24, TOPIK …) and catch the certificate the person issues there
 *    (a downloaded file, or the page's print output saved as PDF). The file goes back to the app's "আমার কাগজ".
 *  - mode "signup": open HiKorea so the person can make a new ID; the app types the ID and password into the form.
 *    The password is made or asked here in Java, shown only to the person, and stored only in the Android Keystore.
 * Identity checks (본인인증, SMS codes, Kakao/PASS) are always done by the person.
 */
public class FetchActivity extends AppCompatActivity {
    private static final int PINE = Color.parseColor("#0F3B36");
    private static final int SUN = Color.parseColor("#F2B705");
    private static final int INK = Color.parseColor("#13302C");

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final List<WebView> stack = new ArrayList<>();
    private FrameLayout holder;
    private WebView web;
    private ProgressBar bar;
    private TextView timeTv, hostTv, guideTv;
    private String mode = "doc", outName = "document", sid = "", spw = null;
    private long t0;
    private boolean delivered = false;

    /* ---- autopilot (same idea as the HiKorea one: the site stays hidden, the person sees only a Bengali panel) ---- */
    private boolean auto = false, revealed = false, waiting = false, busy = false;
    private String popJs = "";
    private String data = "{}", aiUrl = "", appKey = "", goal = "", site = "", agentJs = "", assistJs = "";
    private final JSONArray history = new JSONArray();
    private final Map<String, Integer> clicks = new HashMap<>();
    private final Map<String, Integer> textTries = new HashMap<>();

    /** the site keeps refusing what the app typed: read the site's own error line and stop with it (no endless retyping) */
    /** just the page, without the query string, so a changed ?t= does not look like a new attempt */
    private String pathOf(WebView w) {
        String u = w.getUrl() == null ? "" : w.getUrl();
        int q = u.indexOf('?'); if (q >= 0) u = u.substring(0, q);
        int h = u.indexOf('#'); if (h >= 0) u = u.substring(0, h);
        return u;
    }

    /** the app does not have this value — ask the person on the app's own screen instead of looping */
    private void askForValue(WebView w, String key) { askForValue(w, key, null); }

    /**
     * Ask the person for a single value. Used both when the app has nothing for the box and when the
     * site has refused what the app had — the second case is what used to loop for ever.
     */
    private void askForValue(WebView w, String key, String siteSaid) {
        final String what = "email".equals(key) ? "ইমেইল" : "mob".equals(key) ? "মোবাইল নম্বর" : "এই ঘরের তথ্য";
        final EditText ed = new EditText(this);
        ed.setInputType("email".equals(key) ? InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
                : "mob".equals(key) ? InputType.TYPE_CLASS_PHONE : InputType.TYPE_CLASS_TEXT);
        ed.setHint("email".equals(key) ? "apnar@gmail.com" : "01XXXXXXXXX");
        String cur = valueFor(key);
        if (!cur.isEmpty()) ed.setText(cur);
        int pad = (int) (getResources().getDisplayMetrics().density * 16);
        LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad / 2, pad, 0); box.addView(ed);
        String msg = siteSaid == null || siteSaid.isEmpty()
                ? "অ্যাপের কাছে এই তথ্য নেই। আপনি লিখে দিন, অ্যাপ বসিয়ে দেবে।"
                : "সাইট আপনার দেওয়া " + what + " নিচ্ছে না।\n\nসাইট বলছে: " + siteSaid + "\n\nঠিক করে লিখে দিন।";
        new AlertDialog.Builder(this)
                .setTitle(what + " দিন")
                .setMessage(msg).setView(box).setCancelable(false)
                .setPositiveButton("বসাও", (x, y) -> {
                    String v = ed.getText().toString().trim();
                    if (v.isEmpty()) { reveal("খালি রাখলে হবে না।"); return; }
                    if ("email".equals(key)) v = cleanEmail(v); else v = v.replaceAll("\\D", "");
                    putProfile(key, v);
                    /* JSONObject.put throws; this runs inside a lambda, which cannot declare it */
                    JSONObject c = cmd("text");
                    try { c.put("i", 0); c.put("value", v); } catch (Exception e) { reveal("বসাতে গেল না।"); return; }
                    agent(w, c, r -> { logStep("আপনার দেওয়া তথ্য বসানো হলো"); fails = 0; schedule(700); });
                })
                .setNegativeButton("থামাও", (x, y) -> reveal("আপনি থামাতে বললেন।"))
                .show();
    }

    /** remember a value the person typed, so the next page finds it too */
    private void putProfile(String key, String v) {
        try {
            JSONObject d = new JSONObject(data);
            d.put("mob".equals(key) ? "phone" : key, v);
            if ("mob".equals(key)) d.put("mob", v);
            data = d.toString();
        } catch (Exception ignored) { }
    }

    private void siteRefused(WebView w, String key) {
        w.evaluateJavascript("(function(){var t=(document.body.innerText||'').split('\\n').filter(function(l){return /invalid|required|must|incorrect|not valid|error|ভুল|잘못|올바르지/i.test(l)}).slice(0,2).join(' | ');return t.slice(0,240)})()", v -> {
            String msg = unquote(v); if (msg == null || "null".equals(msg)) msg = "";
            history.put("site refused the value for " + key + (msg.isEmpty() ? "" : ": " + msg));
            logStep("সাইট মানছে না — আপনাকে জিজ্ঞেস করছি");
            askForValue(w, key, msg);
        });
    }
    private int steps = 0, fails = 0, token = 0;
    private String idFilledUrl = null, carrierChosen = null, codeKind = null;
    private boolean otpRequested = false, credsFilled = false, triedSignupLink = false, nudged = false;
    private int mailAsked = 0;
    private LinearLayout apPanel, apInputBox, apCarriers, bottomBar;
    private ScrollView guideBox;
    private TextView apMsg, apLog;
    private ImageView apImg;
    private EditText apInput;
    private Button apMain, apPeek;
    private WebView codeWeb;
    private String authApp = null;            /* the identity app the person chose (카카오톡, 통신사PASS …) */
    private int authPhase = 0;                /* 0 none, 1 form sent → waiting for approval in the other app */
    private LinearLayout apAuthBox;

    private int dp(int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    private Button button(String text, int bg, int fg) {
        Button b = new Button(this);
        b.setText(text); b.setAllCaps(false); b.setTextColor(fg); b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable g = new GradientDrawable(); g.setColor(bg); g.setCornerRadius(dp(12));
        if (bg == Color.WHITE) g.setStroke(dp(2), PINE);
        b.setBackground(g); b.setMinHeight(dp(46)); b.setPadding(dp(10), 0, dp(10), 0);
        return b;
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Intent in = getIntent();
        mode = "signup".equals(in.getStringExtra("mode")) ? "signup" : "doc";
        String title = in.getStringExtra("title"); if (title == null) title = "";
        String nm = in.getStringExtra("name"); if (nm != null && !nm.trim().isEmpty()) outName = nm.trim();
        sid = in.getStringExtra("id"); if (sid == null) sid = "";
        auto = in.getBooleanExtra("auto", false);
        String dj = in.getStringExtra("data"); if (dj != null) data = dj;
        aiUrl = in.getStringExtra("aiUrl"); if (aiUrl == null) aiUrl = "";
        appKey = in.getStringExtra("appKey"); if (appKey == null) appKey = "";
        goal = in.getStringExtra("goal"); if (goal == null) goal = title;
        site = in.getStringExtra("site"); if (site == null) site = "other";
        agentJs = asset("hk/agent.js"); assistJs = asset("hk/assist.js"); popJs = asset("hk/popwatch.js");
        try { phases = new JSONArray(in.getStringExtra("phases") == null ? "[]" : in.getStringExtra("phases")); } catch (Exception e) { phases = new JSONArray(); }
        startUrl = in.getStringExtra("url");
        if (aiUrl.isEmpty()) auto = false;
        StringBuilder steps = new StringBuilder();
        try {
            JSONArray a = new JSONArray(in.getStringExtra("steps") == null ? "[]" : in.getStringExtra("steps"));
            for (int i = 0; i < a.length(); i++) steps.append(i + 1).append(". ").append(a.optString(i)).append(i + 1 < a.length() ? "\n" : "");
        } catch (Exception ignored) { }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(PINE);

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setPadding(dp(8), dp(6), dp(8), dp(6));
        Button close = button("✕", PINE, Color.WHITE);
        close.setContentDescription("বন্ধ করুন");
        close.setOnClickListener(v -> finish());
        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        TextView tt = new TextView(this);
        tt.setText(title); tt.setTextColor(Color.WHITE); tt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16); tt.setTypeface(Typeface.DEFAULT_BOLD);
        hostTv = new TextView(this); hostTv.setTextColor(Color.parseColor("#B7D3CC")); hostTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        titles.addView(tt); titles.addView(hostTv);
        timeTv = new TextView(this); timeTv.setTextColor(SUN); timeTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); timeTv.setTypeface(Typeface.DEFAULT_BOLD);
        top.addView(close, new LinearLayout.LayoutParams(dp(48), dp(44)));
        top.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        top.addView(timeTv);
        root.addView(top);

        /* Bengali guide: what to tap on this site. Tap to fold/unfold. */
        guideTv = new TextView(this);
        guideTv.setText(steps.toString());
        guideTv.setTextColor(INK); guideTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        guideTv.setPadding(dp(12), dp(8), dp(12), dp(8));
        ScrollView gs = new ScrollView(this);
        gs.setBackgroundColor(Color.parseColor("#FFF8DB"));
        gs.addView(guideTv);
        final LinearLayout.LayoutParams gp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(130));
        guideTv.setOnClickListener(v -> { gp.height = gp.height == dp(130) ? dp(36) : dp(130); gs.setLayoutParams(gp); });
        guideBox = gs;
        if (steps.length() > 0) root.addView(gs, gp);

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        root.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        holder = new FrameLayout(this);
        holder.setBackgroundColor(Color.WHITE);
        web = newWeb();
        holder.addView(web);
        if (auto) buildPanel();
        root.addView(holder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        LinearLayout bottom = new LinearLayout(this);
        bottom.setPadding(dp(10), dp(8), dp(10), dp(8));
        bottom.setBackgroundColor(Color.parseColor("#EEF3F1"));
        if ("signup".equals(mode)) {
            Button fillB = button("🔑 আইডি-পাসওয়ার্ড বসান", SUN, INK);
            fillB.setOnClickListener(v -> fillCreds());
            Button doneB = button("✓ আইডি বানানো শেষ", PINE, Color.WHITE);
            doneB.setOnClickListener(v -> finishSignup());
            bottom.addView(fillB, new LinearLayout.LayoutParams(0, dp(52), 1));
            LinearLayout.LayoutParams dpm = new LinearLayout.LayoutParams(0, dp(52), 1); dpm.leftMargin = dp(8);
            bottom.addView(doneB, dpm);
        } else {
            Button pdfB = button("📄 এই পাতাটা PDF করে রাখুন", SUN, INK);
            pdfB.setOnClickListener(v -> printToPdf(activeWeb()));
            bottom.addView(pdfB, new LinearLayout.LayoutParams(0, dp(52), 1));
        }
        bottomBar = bottom;
        root.addView(bottom);
        if (auto) { bottom.setVisibility(View.GONE); guideBox.setVisibility(View.GONE); }

        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, insets.getInsets(WindowInsetsCompat.Type.systemBars()).top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        setContentView(root);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                WebView w = activeWeb();
                if (w != web) { closeChild(w); return; }
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });

        t0 = SystemClock.elapsedRealtime();
        tick();
        String url = in.getStringExtra("url");
        if ("signup".equals(mode)) prepareSignup(url); else web.loadUrl(url != null ? url : "https://www.hometax.go.kr");
        if (auto) say("সাইট খুলছি…");
    }

    private String asset(String name) {
        try (InputStream is = getAssets().open(name)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = is.read(b)) > 0) bo.write(b, 0, n);
            return bo.toString("UTF-8");
        } catch (Exception e) { return ""; }
    }

    private static String unquote(String v) {
        try { return new JSONArray("[" + v + "]").getString(0); } catch (Exception e) { return v; }
    }

    private void buildPanel() {
        apPanel = new LinearLayout(this);
        apPanel.setOrientation(LinearLayout.VERTICAL);
        apPanel.setGravity(Gravity.CENTER_HORIZONTAL);
        apPanel.setBackgroundColor(Color.parseColor("#EEF3F1"));
        apPanel.setPadding(dp(20), dp(28), dp(20), dp(20));
        apPanel.setClickable(true);
        TextView robot = new TextView(this); robot.setText("🤖"); robot.setTextSize(TypedValue.COMPLEX_UNIT_SP, 44); robot.setGravity(Gravity.CENTER);
        apPanel.addView(robot);
        apPhase = new TextView(this); apPhase.setTextColor(PINE); apPhase.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); apPhase.setTypeface(Typeface.DEFAULT_BOLD);
        apPhase.setGravity(Gravity.CENTER); apPhase.setPadding(0, dp(6), 0, dp(2));
        apBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); apBar.setMax(100);
        apList = new TextView(this); apList.setTextColor(Color.parseColor("#4A625E")); apList.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13); apList.setPadding(dp(8), dp(4), dp(8), dp(4));
        if (phases.length() > 0) {
            apPanel.addView(apPhase);
            apPanel.addView(apBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10)));
            apPanel.addView(apList);
            setPhase("open");
        }
        apMsg = new RunLog.StatusText(this); apMsg.setTextColor(INK); apMsg.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19); apMsg.setTypeface(Typeface.DEFAULT_BOLD);
        apMsg.setGravity(Gravity.CENTER); apMsg.setPadding(0, dp(10), 0, dp(10)); apMsg.setText("শুরু করছি…");
        apPanel.addView(apMsg);
        apLog = new TextView(this); apLog.setTextColor(Color.parseColor("#4A625E")); apLog.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); apLog.setGravity(Gravity.CENTER);
        apPanel.addView(apLog);

        apInputBox = new LinearLayout(this); apInputBox.setOrientation(LinearLayout.VERTICAL); apInputBox.setVisibility(View.GONE);
        apImg = new ImageView(this); apImg.setAdjustViewBounds(true); apImg.setVisibility(View.GONE);
        apInputBox.addView(apImg, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(80)));
        apInput = new EditText(this); apInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); apInput.setGravity(Gravity.CENTER);
        apInputBox.addView(apInput, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(60)));
        Button send = button("পাঠান", SUN, INK);
        send.setOnClickListener(v -> sendCode());
        apInputBox.addView(send, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); ip.topMargin = dp(14);
        apPanel.addView(apInputBox, ip);

        apCarriers = new LinearLayout(this); apCarriers.setOrientation(LinearLayout.VERTICAL); apCarriers.setVisibility(View.GONE);
        apPanel.addView(apCarriers, ip);
        apAuthBox = new LinearLayout(this); apAuthBox.setOrientation(LinearLayout.VERTICAL); apAuthBox.setVisibility(View.GONE);
        apPanel.addView(apAuthBox, ip);

        apMain = button("▶ চালিয়ে যাও", PINE, Color.WHITE); apMain.setVisibility(View.GONE);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54)); mp.topMargin = dp(16);
        apPanel.addView(apMain, mp);
        apPeek = button("📨 সমস্যা জানান", Color.WHITE, PINE);
        apPeek.setOnClickListener(v -> report(apMsg.getText().toString()));
        LinearLayout.LayoutParams pp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)); pp.topMargin = dp(10);
        apPanel.addView(apPeek, pp);
        TextView note = new TextView(this); note.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12); note.setTextColor(Color.parseColor("#4A625E")); note.setGravity(Gravity.CENTER);
        note.setPadding(0, dp(14), 0, 0);
        note.setText("পরিচয় যাচাই (কাকাও/PASS-এ 확인, SMS কোড) আপনি নিজে করবেন। বাকিটা অ্যাপ করছে।");
        apPanel.addView(note);
        apScroll = new ScrollView(this);
        apScroll.setFillViewport(true);
        apScroll.setBackgroundColor(Color.parseColor("#EEF3F1"));
        apScroll.addView(apPanel, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        holder.addView(apScroll, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }
    private ScrollView apScroll;

    private static String fixBn(String m) { return m == null ? "" : m.replaceAll("\\s+([\\u0981-\\u0983\\u09BE-\\u09CC\\u09CD\\u09D7])", "$1"); }
    private void say(String m) { if (apMsg != null) apMsg.setText(fixBn(m)); }

    private void logStep(String t) {
        history.put(t.length() > 40 ? t.substring(0, 40) : t);
        if (apLog != null) apLog.setText("✓ " + t);
        autoPhase(t);
    }

    /* ======== progress: "ধাপ ৩/৮ · অ্যাকাউন্ট ও সাইন ইন" + bar + the whole list, on the app's own screen ======== */
    private JSONArray phases = new JSONArray();
    private int phaseAt = -1;
    private TextView apPhase, apList;
    private ProgressBar apBar;
    private String startUrl = null;

    private static String bnNum(int n) {
        String d = "০১২৩৪৫৬৭৮৯", s = String.valueOf(n); StringBuilder b = new StringBuilder();
        for (char c : s.toCharArray()) b.append(c >= '0' && c <= '9' ? d.charAt(c - '0') : c);
        return b.toString();
    }

    private void setPhase(String k) {
        if (phases.length() == 0 || apPhase == null) return;
        int idx = -1;
        for (int i = 0; i < phases.length(); i++) { JSONObject p = phases.optJSONObject(i); if (p != null && k.equals(p.optString("k"))) { idx = i; break; } }
        if (idx < 0 || idx <= phaseAt) return;
        phaseAt = idx;
        JSONObject p = phases.optJSONObject(idx);
        apPhase.setText("ধাপ " + bnNum(idx + 1) + "/" + bnNum(phases.length()) + " · " + p.optString("t"));
        apBar.setProgress((int) Math.round(100.0 * (idx + 0.5) / phases.length()));
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < phases.length(); i++) {
            JSONObject q = phases.optJSONObject(i); if (q == null) continue;
            sb.append(i < idx ? "✅ " : i == idx ? "▶️ " : "⬜ ").append(q.optString("t"));
            if (i == idx && !q.optString("bn").isEmpty()) sb.append(" — ").append(q.optString("bn"));
            if (i + 1 < phases.length()) sb.append("\n");
        }
        apList.setText(sb.toString());
        RunLog.push("ধাপ: " + p.optString("t"), "info");
    }

    private void autoPhase(String t) {
        String m = t == null ? "" : t;
        if (m.matches("(?s).*(লগইন|সাইন ?ইন|অ্যাকাউন্ট|পাসওয়ার্ড).*")) setPhase("signin");
        else if (m.matches("(?s).*(ফর্ম|ফরম|ঘর পূরণ|বাছাই|তথ্য বসানো).*")) setPhase("form");
    }

    private void schedule(long ms) {
        final int t = ++token;
        ui.postDelayed(() -> { if (t == token) step(); }, ms);
    }

    /** the owner's rule: the applicant never sees the website. Stuck = a Bengali screen with three ways on. */
    private void reveal(String msg) {
        if (auto && apScroll != null) { stuck(msg); return; }
        revealed = true; waiting = false; token++;
        if (apScroll != null) apScroll.setVisibility(View.GONE);
        if (guideBox != null) guideBox.setVisibility(View.VISIBLE);
        bottomBar.setVisibility(View.VISIBLE);
        if (bottomBar.findViewWithTag("again") == null) {
            Button again = button("🤖 অটো আবার চালু", PINE, Color.WHITE); again.setTag("again");
            again.setOnClickListener(v -> resume());
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(52), 1); lp.leftMargin = dp(8);
            bottomBar.addView(again, lp);
        }
        Toast.makeText(this, msg, Toast.LENGTH_LONG).show();
    }

    private static String firstSentence(String m) {
        if (m == null) return "";
        int i = m.indexOf('।');
        return (i > 0 ? m.substring(0, i + 1) : m).trim();
    }

    private void stuck(String msg) {
        /* Before asking the person anything: if the app has not yet tried the address the recipe knows,
           go there. Many portals hide their real entry behind a JS button the hidden WebView never
           follows, and giving up on the landing page is exactly what happened in the field. */
        if (!nudged) {
            String lu = dataStr("_startUrl"); if (lu.isEmpty()) lu = dataStr("_loginUrl");
            WebView w = activeWeb();
            String cur = (w == null || w.getUrl() == null) ? "" : w.getUrl();
            if (!lu.isEmpty() && !cur.startsWith(lu)) {
                nudged = true;
                logStep("আটকে গেছে — সোজা আবেদন পাতায় যাচ্ছি");
                say("এই পাতা ধরে এগোনো যাচ্ছে না, অ্যাপ সোজা আবেদন পাতায় যাচ্ছে…");
                history.put("stuck here \"" + cur + "\": went straight to " + lu);
                fails = 0; clicks.clear();
                w.loadUrl(lu);
                schedule(4000);
                return;
            }
        }
        waiting = true; token++;
        if (apInputBox != null) apInputBox.setVisibility(View.GONE);
        if (apCarriers != null) apCarriers.setVisibility(View.GONE);
        apMain.setVisibility(View.GONE);
        say("⚠ " + firstSentence(msg));
        /* the 🗺️ tracker screen must show this the moment it happens, with the way out */
        RunLog.problem(firstSentence(msg), fixHint(msg), whereNow());
        sendNote(firstSentence(msg));
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        /* one "report" button only — apPeek already sits at the bottom of the panel */
        if (apPeek != null) apPeek.setVisibility(View.GONE);
        addRow(big("অ্যাপ এখানে থেমে আছে। নিচের যেকোনো একটা চাপুন।", 16, false), 0);
        addRow(big(fixHint(msg), 15, false), 0);
        Button again = bigButton("🔄 আবার চেষ্টা", PINE, Color.WHITE);
        again.setOnClickListener(v -> {
            apAuthBox.setVisibility(View.GONE); waiting = false; fails = 0; clicks.clear(); steps = Math.min(steps, 40);
            RunLog.resume();
            if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            say("আবার চেষ্টা করছি…"); schedule(500);
        });
        addRow(again, 60);
        Button other = bigButton("🧭 অন্যভাবে চেষ্টা", Color.WHITE, PINE);
        other.setOnClickListener(v -> {
            apAuthBox.setVisibility(View.GONE); waiting = false; fails = 0; clicks.clear(); steps = Math.min(steps, 40);
            RunLog.resume();
            if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            history.put("the last route failed: try a different menu or link");
            WebView w = activeWeb(); if (w.canGoBack()) w.goBack();
            say("অন্য পথ খুঁজছি…"); schedule(1800);
        });
        addRow(other, 56);
        /* owner's rule: the real page is never shown — the third way out is a report to the developer */
        Button mine = bigButton("📨 সমস্যা জানান", Color.WHITE, PINE);
        mine.setOnClickListener(v -> report(firstSentence(msg)));
        addRow(mine, 56);
        askWhy(msg);
    }

    /** host + title of the page the app is on — so a stalled report says WHERE, not just what */
    /** one value out of the JSON the app was started with (the recipe and the person's data) */
    private String dataStr(String k) {
        try { return new JSONObject(data == null ? "{}" : data).optString(k, ""); } catch (Exception e) { return ""; }
    }

    /** the sites this app operates are https; their own plain-http links are sent to https instead */
    private static final String[] HTTPS_HOSTS = {"gov.bd", "go.kr"};
    private static String httpToHttps(String u) {
        if (u == null) return "";
        if (!u.startsWith("http://")) return u;
        String rest = u.substring(7);
        int cut = rest.length();
        for (int i = 0; i < rest.length(); i++) { char c = rest.charAt(i); if (c == '/' || c == '?' || c == '#' || c == ':') { cut = i; break; } }
        String host = rest.substring(0, cut).toLowerCase();
        if (host.startsWith("www.")) host = host.substring(4);
        for (String h : HTTPS_HOSTS) if (host.equals(h) || host.endsWith("." + h)) return "https://" + rest;
        return u;
    }

    private String whereNow() {
        try {
            WebView w = activeWeb(); if (w == null) return "";
            String u = w.getUrl() == null ? "" : w.getUrl();
            String h = Uri.parse(u).getHost();
            String t = w.getTitle();
            return (h == null || h.isEmpty() ? u : h) + (t == null || t.isEmpty() ? "" : " — " + t);
        } catch (Exception ignored) { return ""; }
    }

    /** in plain Bengali: what to do about this particular stall */
    private String fixHint(String msg) {
        String m = msg == null ? "" : msg;
        if (m.contains("তথ্য অ্যাপে নেই"))
            return "📁 কাগজপত্রে গিয়ে ওই তথ্যটা হাতে লিখে দিন, তারপর আবার চালান।";
        if (m.contains("আইডি বানানো"))
            return "🔑 আগে অ্যাকাউন্ট (আইডি) বানানো শেষ করুন, তারপর আবার চালান।";
        if (m.contains("যোগাযোগ") || m.contains("ইন্টারনেট"))
            return "📶 ইন্টারনেট দেখে আবার চেষ্টা করুন।";
        if (m.contains("পাতা"))
            return "🧭 সাইটের পাতা বদলে গেছে — \"অন্যভাবে চেষ্টা\" চাপুন। না হলে \"সমস্যা জানান\"।";
        return "🔄 আবার চেষ্টা করুন। দুবারেও না হলে \"📨 সমস্যা জানান\" চাপুন।";
    }

    /** ask the AI to explain, in Bengali, what this hidden page is asking for */
    private void askWhy(String msg) {
        if (aiUrl == null || aiUrl.isEmpty()) return;
        WebView w = activeWeb(); if (w == null) return;
        JSONObject c;
        try { c = cmd("outline"); } catch (Exception e) { return; }
        agent(w, c, r -> {
            final JSONObject o = r == null ? null : r.optJSONObject("outline");
            if (o == null) return;
            new Thread(() -> {
                String ans = null;
                try {
                    JSONObject body = new JSONObject();
                    body.put("site", site); body.put("goal", goal); body.put("failed", msg == null ? "" : msg);
                    body.put("history", history); body.put("outline", o);
                    HttpURLConnection c2 = (HttpURLConnection) new URL(aiUrl.replaceAll("/$", "") + "/why").openConnection();
                    c2.setRequestMethod("POST"); c2.setConnectTimeout(15000); c2.setReadTimeout(45000); c2.setDoOutput(true);
                    c2.setRequestProperty("Content-Type", "application/json");
                    c2.setRequestProperty("X-App-Key", appKey);
                    try (OutputStream os = c2.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    InputStream is = c2.getResponseCode() < 400 ? c2.getInputStream() : c2.getErrorStream();
                    ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[4096]; int n;
                    while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                    ans = bo.toString("UTF-8");
                } catch (Exception e) { ans = null; }
                final String a = ans;
                ui.post(() -> whyDone(a));
            }).start();
        });
    }

    /** show the AI's explanation on both the app panel and the 🗺️ tracker */
    private void whyDone(String ans) {
        if (ans == null || !waiting) return;
        try {
            JSONObject j = new JSONObject(ans);
            String cause = j.optString("cause_bn", ""), fix = j.optString("fix_bn", "");
            if (cause.isEmpty() && fix.isEmpty()) return;
            if (!cause.isEmpty()) say("⚠ " + fixBn(cause));
            RunLog.problem(cause.isEmpty() ? firstSentence(apMsg.getText().toString()) : fixBn(cause),
                    fix.isEmpty() ? fixHint("") : fixBn(fix), whereNow());
            if (apAuthBox != null && apAuthBox.getVisibility() == View.VISIBLE) {
                apAuthBox.removeAllViews();
                addRow(big("অ্যাপ এখানে থেমে আছে। নিচের যেকোনো একটা চাপুন।", 16, false), 0);
                if (!cause.isEmpty()) addRow(big("কারণ: " + fixBn(cause), 15, false), 0);
                if (!fix.isEmpty()) addRow(big("সমাধান: " + fixBn(fix), 15, false), 0);
                recreateStuckButtons();
            }
        } catch (Exception ignored) { }
    }

    /** the three ways on, rebuilt after the AI answer replaces the first draft */
    private void recreateStuckButtons() {
        Button again = bigButton("🔄 আবার চেষ্টা", PINE, Color.WHITE);
        again.setOnClickListener(v -> {
            apAuthBox.setVisibility(View.GONE); waiting = false; fails = 0; clicks.clear(); steps = Math.min(steps, 40);
            RunLog.resume(); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            say("আবার চেষ্টা করছি…"); schedule(500);
        });
        addRow(again, 60);
        Button other = bigButton("🧭 অন্যভাবে চেষ্টা", Color.WHITE, PINE);
        other.setOnClickListener(v -> {
            apAuthBox.setVisibility(View.GONE); waiting = false; fails = 0; clicks.clear(); steps = Math.min(steps, 40);
            RunLog.resume(); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            history.put("the last route failed: try a different menu or link");
            WebView w = activeWeb(); if (w.canGoBack()) w.goBack();
            say("অন্য পথ খুঁজছি…"); schedule(1800);
        });
        addRow(other, 56);
        Button mine = bigButton("📨 সমস্যা জানান", Color.WHITE, PINE);
        mine.setOnClickListener(v -> report("অ্যাপ থেমে আছে"));
        addRow(mine, 56);
    }

    /** a picture of the hidden page + the step list, sent by the person to the developer (the person is not shown the page) */
    /** Whenever the app gets stuck, leave a short note on the server too — then it can be read from the
        Mac at any time (GET /reports) instead of waiting for a hand-sent e-mail. No personal data is added
        here; it is the app's own state: which page, what it saw, what it tried. */
    private void sendNote(String why) {
        if (aiUrl == null || aiUrl.isEmpty()) return;
        String w0 = "";
        WebView w = null;
        try { w = activeWeb(); if (w != null && w.getUrl() != null) w0 = w.getUrl(); } catch (Exception ignored) { }
        /* J4: a report must explain itself. Read the page outline first (field labels + types, button
           texts, the site's own visible error lines) and carry it as `seen`. agent.js never reads a
           typed value or a password, so a report shows the wall without a screenshot. */
        if (w == null) { postNote(why, w0, null); return; }
        final String fw0 = w0;
        try {
            agent(w, cmd("seen"), r -> postNote(why, fw0, r == null ? null : r.optJSONObject("seen")));
        } catch (Exception e) { postNote(why, fw0, null); }
    }

    private void postNote(String why, String w0, JSONObject seen) {
        final String note;
        try {
            JSONObject b = new JSONObject();
            String vn = "";
            try { vn = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Throwable ignored) { }
            b.put("version", vn);
            b.put("site", site == null ? "" : site);
            b.put("goal", goal == null ? "" : goal);
            b.put("why", why == null ? "" : why);
            b.put("where", whereNow());
            b.put("url", w0);
            b.put("history", history == null ? "" : history.toString());
            if (seen != null) b.put("seen", seen);
            note = b.toString();
        } catch (Exception e) { return; }
        final String url = aiUrl.replaceAll("/$", "") + "/report";
        final String key = appKey;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setRequestMethod("POST"); c.setConnectTimeout(12000); c.setReadTimeout(20000); c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setRequestProperty("X-App-Key", key);
                try (OutputStream os = c.getOutputStream()) { os.write(note.getBytes(StandardCharsets.UTF_8)); }
                c.getResponseCode();
                c.disconnect();
            } catch (Exception ignored) { }
        }).start();
    }

    private void report(String why) {
        sendNote(why);
        try {
            WebView w = activeWeb();
            int wd = Math.max(1, w.getWidth()), ht = Math.max(1, w.getHeight());
            Bitmap bm = Bitmap.createBitmap(wd, ht, Bitmap.Config.ARGB_8888);
            w.draw(new Canvas(bm));
            File dir = new File(getCacheDir(), "report"); //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            File png = new File(dir, "page_" + System.currentTimeMillis() + ".png");
            try (FileOutputStream fo = new FileOutputStream(png)) { bm.compress(Bitmap.CompressFormat.PNG, 90, fo); }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", png);
            String text = "ভিসা সহায়ক — সমস্যা রিপোর্ট\nকাজ: " + goal + "\nসাইট: " + (w.getUrl() == null ? "" : Uri.parse(w.getUrl()).getHost())
                    + "\nকী হলো: " + why + "\nধাপগুলো: " + history.toString();
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("image/png");
            i.putExtra(Intent.EXTRA_EMAIL, new String[]{"sohelshaji@gmail.com"});
            i.putExtra(Intent.EXTRA_SUBJECT, "ভিসা সহায়ক সমস্যা: " + site);
            i.putExtra(Intent.EXTRA_TEXT, text);
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "সমস্যা কোথায় পাঠাবেন?"));
        } catch (Exception e) { Toast.makeText(this, "রিপোর্ট বানানো গেল না", Toast.LENGTH_LONG).show(); }
    }

    /* ================= form mirror: the site's questions, asked on the app's own Bengali screen ================= */
    private static final String[][] KO_BN = {
            {"수험\\s*번호", "পরীক্ষার নম্বর"}, {"회차", "কোন বারের পরীক্ষা"}, {"시험\\s*(구분|종류|수준|등급)", "পরীক্ষার ধরন"},
            {"생년\\s*월일", "জন্মতারিখ"}, {"영문\\s*(이름|성명)", "ইংরেজি নাম"}, {"이름|성명", "নাম"},
            {"휴대\\s*(폰|전화)|전화\\s*번호|연락처", "মোবাইল নম্বর"}, {"이메일|e-?mail", "ইমেইল"}, {"아이디|ID", "আইডি"},
            {"외국인\\s*등록\\s*번호", "রেজিস্ট্রেশন কার্ডের নম্বর"}, {"여권\\s*번호", "পাসপোর্ট নম্বর"}, {"국적", "দেশ"},
            {"성별", "লিঙ্গ"}, {"주소", "ঠিকানা"}, {"과세\\s*기간|기간", "সময়কাল"}, {"용도|사용\\s*목적", "কী কাজে লাগবে"},
            {"수령\\s*방법", "কীভাবে নেবেন"}, {"언어", "ভাষা"}, {"사업자\\s*등록\\s*번호", "কোম্পানির নিবন্ধন নম্বর"}, {"회사|상호|직장", "কোম্পানির নাম"}};

    private static String bnLabel(String ko) {
        String k = ko == null ? "" : ko.trim();
        for (String[] p : KO_BN) if (Pattern.compile(p[0], Pattern.CASE_INSENSITIVE).matcher(k).find()) return p[1] + (k.isEmpty() ? "" : "  (" + (k.length() > 24 ? k.substring(0, 24) : k) + ")");
        return k.isEmpty() ? "তথ্য" : k;
    }

    private static String hintFor(String ko) {
        if (ko != null && ko.matches("(?s).*수험\\s*번호.*")) return "পরীক্ষার নম্বর থাকে পরীক্ষার কার্ডে (수험표), ফলাফলের কাগজে বা TOPIK থেকে আসা মেসেজ/ইমেইলে। সেই কাগজের ছবি দিলে অ্যাপ পড়ে নেবে।";
        if (ko != null && ko.matches("(?s).*회차.*")) return "কোন বারের পরীক্ষা (যেমন 제95회) — পরীক্ষার কার্ডে বা ফলাফলের কাগজে লেখা থাকে।";
        return "এই তথ্য ছাড়া সাইট এগোবে না। কাগজে লেখা থাকলে ছবি দিন, না পারলে \"সমস্যা জানান\" চাপুন।";
    }

    private SharedPreferences myInfo() { return getSharedPreferences("my_info", MODE_PRIVATE); }
    private static String infoKey(String host, String label) { return (host == null ? "" : host.replaceFirst("^(www|m|mob)\\.", "")) + "|" + (label == null ? "" : label.replaceAll("\\s+", "")); }
    private static boolean secret(String label) { return label != null && label.matches("(?s).*(비밀번호|password|카드|계좌|보안|인증\\s*번호|OTP).*"); }

    private String known(String label) {
        String l = label == null ? "" : label;
        String e = l.toLowerCase(java.util.Locale.ROOT);
        try {
            JSONObject d = new JSONObject(data);
            if (e.matches("(?s).*father.*")) return d.optString("father");
            if (e.matches("(?s).*mother.*")) return d.optString("mother");
            if (e.matches("(?s).*(spouse|husband|wife).*")) return d.optString("spouse");
            if (e.matches("(?s).*(given\\s*name|first\\s*name).*")) return d.optString("giv");
            if (e.matches("(?s).*(surname|last\\s*name|family\\s*name).*")) return d.optString("sur");
            if (e.matches("(?s).*(national\\s*id|\\bnid\\b).*")) return d.optString("nid");
            if (e.matches("(?s).*birth\\s*reg.*")) return d.optString("brc");
            if (e.matches("(?s).*passport\\s*(no|number).*")) return d.optString("pno");
            if (e.matches("(?s).*(date\\s*of\\s*birth|birth\\s*date|\\bdob\\b).*")) return d.optString("dob");
            if (e.matches("(?s).*permanent\\s*address.*")) return d.optString("addr_bd");
            if (e.matches("(?s).*(present|current|mailing)\\s*address.*")) return d.optString("addr_kr");
            if (e.matches("(?s).*(e-?mail).*")) return valueFor("email");
            if (e.matches("(?s).*(mobile|phone|contact\\s*no).*")) return valueFor("mob");
            if (e.matches("(?s).*(full\\s*name|applicant'?s?\\s*name|^\\s*name\\s*\\*?\\s*$).*")) return valueFor("name");
        } catch (Exception ignored) { }
        if (l.matches("(?s).*생년\\s*월일.*")) return valueFor("dob");
        if (l.matches("(?s).*(휴대\\s*(폰|전화)|전화\\s*번호|연락처).*")) return valueFor("mob");
        if (l.matches("(?s).*외국인\\s*등록\\s*번호.*")) return valueFor("arc");
        if (l.matches("(?s).*(이메일|e-?mail).*")) return valueFor("email");
        if (l.matches("(?s).*(이름|성명).*")) return valueFor("name");
        try { JSONObject d = new JSONObject(data); if (l.matches("(?s).*여권\\s*번호.*")) return d.optString("pno"); } catch (Exception ignored) { }
        return "";
    }

    private final java.util.Set<String> autoFilled = new java.util.HashSet<>();
    private EditText lastFocus;
    private LinearLayout ocrChips;
    private final ActivityResultLauncher<String> pickPhoto = registerForActivityResult(new ActivityResultContracts.GetContent(), this::onPhoto);

    /** looks at the page's empty fields; none → run the fallback (e.g. a plain wait screen) */
    private void checkForm(WebView w, Runnable fallback) {
        agent(w, cmd("formfields"), r -> {
            JSONArray fs = r.optJSONArray("fields"); String host = r.optString("host");
            JSONArray need = new JSONArray();
            if (fs != null) for (int i = 0; i < fs.length(); i++) {
                JSONObject f = fs.optJSONObject(i);
                if (f == null || f.optBoolean("filled") || "radio".equals(f.optString("type")) || "checkbox".equals(f.optString("type"))) continue;
                if (secret(f.optString("label"))) continue;
                need.put(f);
            }
            if (need.length() == 0) { fallback.run(); return; }
            /* second time on this page: every answer is already known → fill without asking */
            boolean all = true; SharedPreferences sp = myInfo();
            for (int i = 0; i < need.length(); i++) {
                JSONObject f = need.optJSONObject(i); String lab = f.optString("label");
                String v = sp.getString(infoKey(host, lab), ""); if (v.isEmpty()) v = known(lab);
                if (v.isEmpty()) { all = false; break; }
            }
            String once = host + "|" + (w.getUrl() == null ? "" : w.getUrl());
            if (all && !autoFilled.contains(once)) { autoFilled.add(once); fillForm(w, host, need, null); return; }
            showFormMirror(w, host, need);
        });
    }

    private void fillForm(WebView w, String host, JSONArray need, View[] inputs) {
        SharedPreferences.Editor ed = myInfo().edit();
        for (int i = 0; i < need.length(); i++) {
            JSONObject f = need.optJSONObject(i); String lab = f.optString("label");
            String v;
            if (inputs == null) { v = myInfo().getString(infoKey(host, lab), ""); if (v.isEmpty()) v = known(lab); }
            else if (inputs[i] instanceof Spinner) { Object o = ((Spinner) inputs[i]).getSelectedItem(); v = o == null ? "" : o.toString(); }
            else v = ((EditText) inputs[i]).getText().toString().trim();
            if (v.isEmpty()) continue;
            try {
                JSONObject c = cmd("select".equals(f.optString("tag")) ? "choose" : "text"); c.put("i", f.optInt("i")); c.put("value", v);
                agent(w, c, x -> { });
            } catch (Exception ignored) { }
            ed.putString(infoKey(host, lab), v);
        }
        ed.apply();
        logStep("ফর্মের তথ্য বসানো হলো"); history.put("form filled by the app: now press the page's search/next button");
        apAuthBox.setVisibility(View.GONE); waiting = false; say("এগোচ্ছি…"); schedule(900);
    }

    private void showFormMirror(WebView w, String host, JSONArray need) {
        waiting = true; token++;
        apMain.setVisibility(View.GONE);
        say("📝 সাইট কিছু তথ্য চাইছে");
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        addRow(big("নিচের ঘরগুলো দিন। একবার দিলে অ্যাপ মনে রাখবে, পরের বার আর জিজ্ঞেস করবে না।", 15, false), 0);
        final View[] inputs = new View[need.length()];
        StringBuilder labels = new StringBuilder();
        for (int i = 0; i < need.length(); i++) {
            JSONObject f = need.optJSONObject(i); String lab = f.optString("label"); labels.append(lab).append(' ');
            addRow(big(bnLabel(lab), 16, true), 0);
            String saved = myInfo().getString(infoKey(host, lab), ""); if (saved.isEmpty()) saved = known(lab);
            JSONArray opts = f.optJSONArray("options");
            if ("select".equals(f.optString("tag")) && opts != null) {
                java.util.List<String> list = new ArrayList<>();
                for (int k = 0; k < opts.length(); k++) { String o = opts.optString(k); if (k == 0 && o.matches("(?s).*(선택|select|--).*")) continue; list.add(o); }
                Spinner sp = new Spinner(this);
                sp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, list));
                int at = list.indexOf(saved); if (at >= 0) sp.setSelection(at);
                sp.setBackgroundColor(Color.WHITE);
                inputs[i] = sp; addRow(sp, 56);
            } else {
                EditText e = field(bnLabel(lab), saved, lab.matches("(?s).*(번호|월일|회차).*") ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS : InputType.TYPE_CLASS_TEXT);
                e.setOnFocusChangeListener((v, has) -> { if (has) lastFocus = (EditText) v; });
                if (lastFocus == null) lastFocus = e;
                inputs[i] = e; addRow(e, 58);
            }
        }
        Button go = bigButton("✓ বসিয়ে এগিয়ে যান", SUN, INK);
        go.setOnClickListener(v -> {
            ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(go.getWindowToken(), 0);
            fillForm(w, host, need, inputs);
        });
        addRow(go, 62);
        Button photo = bigButton("📷 কাগজের ছবি থেকে পড়ুন", PINE, Color.WHITE);
        photo.setOnClickListener(v -> pickPhoto.launch("image/*"));
        addRow(photo, 56);
        ocrChips = new LinearLayout(this); ocrChips.setOrientation(LinearLayout.VERTICAL);
        addRow(ocrChips, 0);
        final String labs = labels.toString();
        Button idk = bigButton("❓ জানি না", Color.WHITE, PINE);
        idk.setOnClickListener(v -> agent(w, cmd("findlink"), r -> {
            if (r.optBoolean("ok")) { apAuthBox.setVisibility(View.GONE); waiting = false; logStep("\"" + r.optString("t") + "\" দিয়ে খোঁজা হচ্ছে"); say("সাইটে খুঁজে বের করছি…"); schedule(1800); return; }
            new AlertDialog.Builder(this).setTitle("কোথায় পাবেন").setMessage(hintFor(labs))
                    .setPositiveButton("ঠিক আছে", null)
                    .setNeutralButton("📨 সমস্যা জানান", (x, y) -> report("তথ্য জানা নেই: " + labs)).show();
        }));
        addRow(idk, 54);
    }

    /** read the photo with the phone's own text reader; numbers/codes become tap-to-fill buttons */
    private void onPhoto(Uri uri) {
        if (uri == null || ocrChips == null) return;
        Toast.makeText(this, "ছবি পড়ছি…", Toast.LENGTH_SHORT).show();
        try {
            InputImage img = InputImage.fromFilePath(this, uri);
            TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(img).addOnSuccessListener(t -> {
                ocrChips.removeAllViews();
                LinkedHashMap<String, Boolean> seen = new LinkedHashMap<>();
                Matcher m = Pattern.compile("[A-Za-z0-9][A-Za-z0-9\\-]{3,19}").matcher(t.getText());
                while (m.find() && seen.size() < 14) { String tok = m.group(); if (tok.matches(".*\\d.*")) seen.put(tok, true); }
                if (seen.isEmpty()) { ocrChips.addView(big("ছবিতে কোনো নম্বর পাওয়া গেল না। আরও কাছ থেকে, আলোতে ছবি তুলুন।", 14, false)); return; }
                ocrChips.addView(big("যে নম্বরটা ঠিক, সেটায় চাপুন — উপরের ঘরে বসে যাবে:", 14, false));
                for (String tok : seen.keySet()) {
                    Button b = button(tok, Color.WHITE, PINE);
                    b.setOnClickListener(v -> { if (lastFocus != null) lastFocus.setText(tok); });
                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)); lp.bottomMargin = dp(6);
                    ocrChips.addView(b, lp);
                }
            }).addOnFailureListener(e -> Toast.makeText(this, "ছবি পড়া গেল না", Toast.LENGTH_LONG).show());
        } catch (Exception e) { Toast.makeText(this, "ছবি খোলা গেল না", Toast.LENGTH_LONG).show(); }
    }

    private void resume() {
        if (!auto) return;
        revealed = false; waiting = false; fails = 0;
        apScroll.setVisibility(View.VISIBLE); bottomBar.setVisibility(View.GONE); guideBox.setVisibility(View.GONE);
        say("চালিয়ে যাচ্ছি…"); schedule(400);
    }

    private void waitUser(String msg, String label) {
        waiting = true; token++;
        say(msg);
        apMain.setText(label); apMain.setVisibility(View.VISIBLE);
        apMain.setOnClickListener(v -> { apMain.setVisibility(View.GONE); waiting = false; say("চালিয়ে যাচ্ছি…"); schedule(600); });
    }

    private static JSONObject cmd(String c) { JSONObject o = new JSONObject(); try { o.put("cmd", c); } catch (Exception ignored) { } return o; }

    private void assist(WebView w, JSONObject c, ValueCallback<JSONObject> cb) {
        w.evaluateJavascript("window.__AS=" + c + ";window.__HK_DATA=" + data + ";" + assistJs, v -> {
            JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
            cb.onReceiveValue(r);
        });
    }

    private void agent(WebView w, JSONObject c, ValueCallback<JSONObject> cb) {
        w.evaluateJavascript("window.__AG=" + c + ";" + agentJs, v -> {
            JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
            cb.onReceiveValue(r);
        });
    }

    /** one autopilot step: identity-check helpers first, then the AI picks the next button */
    private void step() {
        if (!auto || revealed || waiting || busy || delivered || isFinishing()) return;
        if (++steps > 70) { reveal("অনেকগুলো ধাপ হয়ে গেল, তাই অটো থামল।"); return; }
        final WebView w = activeWeb();
        busy = true;
        w.evaluateJavascript("window.__PW={cmd:'sweep'};" + popJs + ";window.__PW={cmd:'scan'};" + popJs, pv -> {
            JSONObject pr; try { pr = new JSONObject(unquote(pv)); } catch (Exception e) { pr = new JSONObject(); }
            if (pr.optBoolean("found") && !"notice".equals(pr.optString("kind"))) {
                busy = false;
                siteSaid(w, pr.optString("text"), "confirm".equals(pr.optString("kind")),
                        () -> w.evaluateJavascript("window.__PW={cmd:'press',role:'ok'};" + popJs, null),
                        () -> w.evaluateJavascript("window.__PW={cmd:'press',role:'cancel'};" + popJs, null));
                return;
            }
            pageStep(w);
        });
    }

    private void pageStep(final WebView w) {
        assist(w, cmd("page_kind"), k -> {
            busy = false;
            if (k.optBoolean("pay")) { setPhase("fee"); reveal("💳 ফি দেওয়ার ধাপে এসেছি। কার্ড/টাকার তথ্য অ্যাপ কখনো দেয় না — ফি আপনি নিজে দেবেন।"); return; }
            existingHint = k.optBoolean("existing");
            if (k.optBoolean("mailverify") && (!k.optBoolean("hasPassword") || k.optBoolean("mailpending")) && mailAsked < 3) { showMailVerify(w); return; }
            if (k.optBoolean("widget") && !k.optBoolean("widgetDone")) { showWidget(w, () -> { waiting = false; schedule(800); }); return; }
            if (k.optBoolean("captcha")) { setPhase("verify"); showCode(w, "captcha"); return; }
            if (k.optBoolean("otp")) {
                if (!otpRequested) {
                    assist(w, cmd("otp_state"), st -> {
                        if (st.optBoolean("request")) assist(w, cmd("otp_request"), r -> { otpRequested = true; logStep("SMS কোড চাওয়া হলো"); showCode(w, "otp"); });
                        else showCode(w, "otp");
                    });
                } else showCode(w, "otp");
                return;
            }
            /* only a page with a real password box is a sign-in / sign-up page ("Sign in" in a page header is not) */
            if (k.optBoolean("hasPassword") || k.optInt("pwCount") > 0) {
                siteStep(w, k.optInt("pwCount") >= 2 || (k.optBoolean("signup") && !k.optBoolean("login")));
                return;
            }
            authStep(w, k);
        });
    }

    /* ============ any site (not just HiKorea): log in with the saved login, or make an account ============ */

    /** the app reached a sign-in or a sign-up page on some other site */
    private void siteStep(WebView w, boolean signup) {
        String host = "";
        try { host = Uri.parse(w.getUrl() == null ? "" : w.getUrl()).getHost(); } catch (Exception ignored) { }
        if (host == null) host = "";
        final String fhost = host;

        String entryId = null;
        try { entryId = CredStore.findFor(this, host); } catch (Exception ignored) { }
        if (entryId != null) {
            String u = null, p = null;
            try {
                JSONObject r = CredStore.reveal(this, entryId);
                if (r != null) { u = r.optString("user"); p = r.optString("secret"); }
            } catch (Exception ignored) { }
            if (u != null && !u.isEmpty()) {
                logStep("রাখা লগইন পাওয়া গেল — বসাচ্ছি");
                say("আপনার রাখা লগইন দিয়ে ঢুকছি…");
                fillCredOnSite(w, u, p == null ? "" : p, false);
                return;
            }
        }
        setPhase("signin");
        if (signup) { makeAccount(w, fhost); return; }

        /* The person came here to apply, so an account has to be made — the app goes ahead and makes one
           instead of stopping to ask "do you have an account?" first. If that e-mail turns out to be taken,
           the site itself says so and we come back here with existingHint = true; only then do we ask for
           the password. Owner: "সাইন আপ করতে হবে সেই ভাবে আগাও." */
        if (existingHint) { askHaveAccount(w, fhost, true); return; }

        /* no login saved: open the site's own "sign up / register" page first, then make the account there */
        if (!triedSignupLink) {
            triedSignupLink = true;
            w.evaluateJavascript("(function(){var re=/^(sign\\s*up|signup|register|registration|create\\s*(an\\s*)?account|new\\s*account|নিবন্ধন|রেজিস্টার|অ্যাকাউন্ট\\s*খুলুন)/i;"
                    + "var els=[].slice.call(document.querySelectorAll('a,button,[role=button]')).filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0&&re.test((e.innerText||'').trim())});"
                    + "if(!els.length)return '';els[0].click();return (els[0].innerText||'').trim().slice(0,30)})()", v -> {
                String t = unquote(v);
                if (t != null && !t.isEmpty() && !"null".equals(t)) {
                    logStep("নতুন অ্যাকাউন্ট খোলার পাতায় যাচ্ছি");
                    say("এই সাইটে আপনার অ্যাকাউন্ট নেই — অ্যাপ নিজেই খুলছে…");
                    history.put("no saved account: the app opened the sign-up page; fill the sign-up form");
                    schedule(2500);
                    return;
                }
                /* no sign-up link on this page: never type a brand-new password into a sign-in form — ask
                   instead, so nothing wrong ever gets submitted */
                askHaveAccount(w, fhost, false);
            });
            return;
        }
        makeAccount(w, fhost);
    }

    private boolean existingHint = false;

    /** login page, nothing saved: does the person already have an account here? Asked on the app's own screen. */
    private void askHaveAccount(WebView w, String host, boolean surely) {
        waiting = true; token++;
        String mail = valueFor("email");
        say("🔑 অ্যাকাউন্ট");
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        if (apPeek != null) apPeek.setVisibility(View.GONE);
        addRow(big(surely
                ? "এই ইমেইলে" + (mail.isEmpty() ? "" : " (" + mail + ")") + " এই সাইটে আগে থেকেই অ্যাকাউন্ট আছে।\nসেই অ্যাকাউন্টের পাসওয়ার্ডটা দিন — অ্যাপ এটা শুধু এই ফোনের তালাবদ্ধ জায়গায় রাখবে।"
                : "এই সাইটে কি আপনার আগের কোনো অ্যাকাউন্ট আছে?", 16, false), 0);
        final EditText pw = new EditText(this);
        pw.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        pw.setHint("পাসওয়ার্ড"); pw.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        addRow(pw, 58);
        Button go = bigButton("🔓 এই পাসওয়ার্ডে ঢুকুন", PINE, Color.WHITE);
        go.setOnClickListener(v -> {
            String p = pw.getText().toString();
            if (p.isEmpty()) { Toast.makeText(this, "পাসওয়ার্ড লিখুন", Toast.LENGTH_SHORT).show(); return; }
            String u = mail.isEmpty() ? valueFor("mob") : mail;
            try {
                JSONObject e = new JSONObject();
                e.put("kind", "site"); e.put("label", host); e.put("user", u); e.put("secret", p);
                e.put("note", "আপনার দেওয়া লগইন · " + host);
                CredStore.saveEntry(this, e);
            } catch (Exception ignored) { }
            apAuthBox.setVisibility(View.GONE); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            waiting = false; RunLog.resume();
            logStep("আপনার দেওয়া লগইন রাখা হলো");
            fillCredOnSite(w, u, p, false);
        });
        addRow(go, 60);
        Button forgot = bigButton("❓ পাসওয়ার্ড মনে নেই", Color.WHITE, PINE);
        forgot.setOnClickListener(v -> {
            apAuthBox.setVisibility(View.GONE); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            waiting = false; RunLog.resume();
            w.evaluateJavascript("(function(){var e=[].slice.call(document.querySelectorAll('a,button')).filter(function(x){return /forgot|reset\\s*password|পাসওয়ার্ড\\s*ভুলে|비밀번호\\s*찾기/i.test(x.innerText||'')})[0];if(e){e.click();return 'ok'}return ''})()", null);
            history.put("the person forgot the password: reset it with the e-mail (key email); the reset link goes to the person's e-mail");
            logStep("পাসওয়ার্ড নতুন করার পথে যাচ্ছি");
            say("পাসওয়ার্ড নতুন করার ব্যবস্থা করছি…"); schedule(2500);
        });
        addRow(forgot, 56);
        if (!surely) {
            Button mk = bigButton("➕ না, নতুন অ্যাকাউন্ট খুলে দাও", Color.WHITE, PINE);
            mk.setOnClickListener(v -> {
                apAuthBox.setVisibility(View.GONE); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
                waiting = false; RunLog.resume(); triedSignupLink = false; existingHint = false;
                openSignupOrMake(w, host);
            });
            addRow(mk, 56);
        }
    }

    private void openSignupOrMake(WebView w, String host) {
        triedSignupLink = true;
        w.evaluateJavascript("(function(){var re=/^(sign\\s*up|signup|register|registration|create\\s*(an\\s*)?account|new\\s*account|নিবন্ধন|রেজিস্টার|অ্যাকাউন্ট\\s*খুলুন)/i;"
                + "var els=[].slice.call(document.querySelectorAll('a,button,[role=button]')).filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0&&re.test((e.innerText||'').trim())});"
                + "if(!els.length)return '';els[0].click();return (els[0].innerText||'').trim().slice(0,30)})()", v -> {
            String t = unquote(v);
            if (t != null && !t.isEmpty() && !"null".equals(t)) {
                logStep("নতুন অ্যাকাউন্ট খোলার পাতায় যাচ্ছি");
                history.put("no account: the app opened the sign-up page; fill the sign-up form");
                schedule(2500);
            } else {
                /* no sign-up link on this page: go back to the start (most portals sign up from "Apply online") */
                history.put("no account yet and no sign-up link here: start again from the beginning; the new account is made on the way");
                if (startUrl != null) w.loadUrl(startUrl);
                schedule(3000);
            }
        });
    }

    /** build an account out of the saved phone / e-mail and put it in the phone vault */
    private void makeAccount(WebView w, String host) {
        String phone = "", email = "";
        try {
            JSONObject j = new JSONObject(data);
            phone = j.optString("phone", j.optString("mob", "")).replaceAll("\\D", "");
            email = cleanEmail(j.optString("email", ""));
        } catch (Exception ignored) { }
        if (phone.isEmpty() && email.isEmpty()) { askForContact(w, host); return; }
        makeAccount2(w, host, phone, email);
    }

    /** nope, the app asks for it right here — a person should never have to go find another screen */
    private void askForContact(WebView w, String host) {
        final EditText ep = new EditText(this), ee = new EditText(this);
        ep.setHint("মোবাইল নম্বর — যেমন 01XXXXXXXXX");
        ep.setInputType(InputType.TYPE_CLASS_PHONE);
        ee.setHint("ইমেইল — যেমন apnar@gmail.com");
        ee.setInputType(InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        int pad = (int) (getResources().getDisplayMetrics().density * 16);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(ep); box.addView(ee);
        new AlertDialog.Builder(this)
                .setTitle("আপনার নম্বর ও ইমেইল দিন")
                .setMessage("সাইটে নতুন অ্যাকাউন্ট খুলতে এগুলো লাগবেই (OTP যাবে এই নম্বরে)।\n\nঅ্যাপ এগুলো শুধু এই ফোনে রাখবে, কোথাও পাঠাবে না।")
                .setView(box).setCancelable(false)
                .setPositiveButton("রাখো, এগিয়ে চলো", (x, y) -> {
                    String p = ep.getText().toString().replaceAll("\\D", "");
                    String m = cleanEmail(ee.getText().toString().replace("'", "").replace("\"", ""));
                    if (p.isEmpty() && m.isEmpty()) { reveal("নম্বর বা ইমেইল ছাড়া অ্যাকাউন্ট খোলা যাবে না।"); return; }
                    saveContact(p, m);
                    makeAccount2(w, host, p, m);
                })
                .setNegativeButton("না", (x, y) -> reveal("আপনি বাতিল করলেন।"))
                .show();
    }

    /** keep the number / e-mail in the phone profile, so the OTP step finds it too */
    private void saveContact(String phone, String email) {
        try {
            JSONObject j = new JSONObject(data);
            if (!phone.isEmpty()) j.put("phone", phone);
            if (!email.isEmpty()) j.put("email", email);
            data = j.toString();
        } catch (Exception ignored) { }
        if (true) return; /* the site's page is not the app: its storage belongs to the site, so nothing is written there */
        try {
            WebView w = activeWeb(); if (w == null) return;
            StringBuilder js = new StringBuilder("(function(){try{var k='visa_e74_v1';var s=JSON.parse(localStorage.getItem(k))||{};s.ef=s.ef||{};");
            if (!phone.isEmpty()) js.append("s.ef.phone='").append(phone).append("';");
            if (!email.isEmpty()) js.append("s.ef.email='").append(email).append("';");
            js.append("localStorage.setItem(k,JSON.stringify(s));return 'ok'}catch(e){return 'err'}})()");
            w.evaluateJavascript(js.toString(), null);
            logStep("নম্বর/ইমেইল প্রোফাইলে রাখা হলো");
        } catch (Exception ignored) { }
    }

    /** the real work: build the account from the number / e-mail and put it in the phone vault */
    private void makeAccount2(WebView w, String host, String phone, String email) {
        final String fphone = phone, femail = email;
        assist(w, cmd("cred_form"), f -> {
            boolean asPhone = f.optBoolean("phoneId", false);
            String id = asPhone && !fphone.isEmpty() ? fphone : (!femail.isEmpty() ? femail : fphone);
            sid = id;
            spw = makePassword();
            final String fid = id, fpw = spw;
            new AlertDialog.Builder(this)
                    .setTitle("নতুন অ্যাকাউন্ট বানাচ্ছি")
                    .setMessage("সাইট: " + host + "\n\nলগইন (আইডি): " + fid + "\nপাসওয়ার্ড: " + fpw
                            + "\n\nঅ্যাপ এটা শুধু এই ফোনের তালাবদ্ধ জায়গায় রাখবে, কোথাও পাঠাবে না।\n\nশেষ \"জমা/সদস্য হন\" বোতামটা চাপার আগে আপনাকে জিজ্ঞেস করা হবে।")
                    .setCancelable(false)
                    .setPositiveButton("ঠিক আছে, এগিয়ে চলো", (x, y) -> {
                        try {
                            JSONObject e = new JSONObject();
                            e.put("kind", "site"); e.put("label", host);
                            e.put("user", fid); e.put("secret", fpw);
                            e.put("note", "অ্যাপ নিজে বানিয়েছে · " + host);
                            CredStore.saveEntry(this, e);
                            logStep("নতুন অ্যাকাউন্ট রাখা হলো: " + host);
                            RunLog.more("নতুন অ্যাকাউন্ট বানানো হলো — " + host + " (লগইন: " + fid + ")");
                        } catch (Exception ex) { }
                        fillCredOnSite(w, fid, fpw, true);
                    })
                    .setNegativeButton("না", (x, y) -> { spw = null; reveal("আপনি বাতিল করলেন।"); })
                    .show();
        });
    }

    /** put the login + password into the hidden page; for a new account the LAST button is only pressed on হ্যাঁ */
    private void fillCredOnSite(WebView w, String id, String pw, boolean signup) {
        JSONObject c = cmd("cred_fill");
        try {
            c.put("id", id); c.put("pw", pw == null ? "" : pw);
            if (signup) {
                c.put("email", valueFor("email")); c.put("phone", valueFor("mob"));
                JSONObject d = new JSONObject(data);
                c.put("giv", d.optString("giv")); c.put("sur", d.optString("sur")); c.put("name", valueFor("name"));
            }
        } catch (Exception ignored) { }
        assist(w, c, r -> {
            if (!r.optBoolean("ok")) { reveal("এই পাতায় লগইন বা পাসওয়ার্ডের ঘর পাওয়া গেল না।"); return; }
            logStep("লগইন-পাসওয়ার্ড বসানো হলো");
            if (!signup) {
                say("লগইন চাপছি…");
                JSONObject s2 = cmd("cred_send");
                try { s2.put("kind", "login"); } catch (Exception ignored) { }
                ui.postDelayed(() -> assist(w, s2, r2 -> { logStep(r2.optBoolean("ok") ? "লগইন চাপা হলো" : "লগইন বোতাম পাওয়া গেল না"); schedule(2500); }), 500);
                return;
            }
            /* a new account: fill everything, then (robot-check box first, if any) let the person give the last word */
            waiting = true; token++;
            assist(w, cmd("page_kind"), k0 -> {
                if (k0.optBoolean("widget") && !k0.optBoolean("widgetDone")) showWidget(w, () -> askSignupSubmit(w));
                else askSignupSubmit(w);
            });
        });
    }

    private void askSignupSubmit(WebView w) {
        {
            waiting = true; token++;
            say("ফরম ভরা হলো — শেষ বোতাম আপনাকে জিজ্ঞেস করে চাপব");
            new AlertDialog.Builder(this)
                    .setTitle("অ্যাকাউন্ট বানানো শেষ করব?")
                    .setMessage("ফরমের সব ঘর ভরা হয়েছে।\n\nএখন \"সদস্য হন / জমা দিন\" বোতামটা চাপব?\n\n(কোনো OTP বা পরিচয় যাচাই এলে সেটা আপনাকেই করতে হবে।)")
                    .setCancelable(false)
                    .setPositiveButton("হ্যাঁ, জমা দাও", (x, y) -> {
                        waiting = false;
                        JSONObject s2 = cmd("cred_send");
                        try { s2.put("kind", "signup"); } catch (Exception ignored) { }
                        assist(w, s2, r2 -> {
                            if (r2.optBoolean("blocked")) { reveal("ঝুঁকির বোতাম ছিল, চাপা হলো না।"); return; }
                            logStep(r2.optBoolean("ok") ? "অ্যাকাউন্ট জমা দেওয়া হলো" : "জমা বোতাম পাওয়া গেল না");
                            say("জমা দেওয়া হলো — সাইটের উত্তরের অপেক্ষা…");
                            schedule(3000);
                        });
                    })
                    .setNegativeButton("না", (x, y) -> { waiting = false; reveal("আপনি না বলেছেন, তাই অটো থামল।"); })
                    .show();
        }
    }

    private static boolean risky(String m) { return m.matches("(?s).*(제출하시|접수하시|결제|삭제|탈퇴|전송하시|가입하시).*"); }

    /** the site said something (alert / confirm / in-page box): show it in Bengali panel; ask only when it matters */
    private void siteSaid(WebView w, String text, boolean confirm, Runnable ok, Runnable cancel) {
        String t = text == null ? "" : text.trim();
        logStep("সাইট: " + (t.length() > 30 ? t.substring(0, 30) + "…" : t));
        if (confirm && risky(t)) {
            waiting = true; token++;
            new AlertDialog.Builder(this).setTitle("সাইট জিজ্ঞেস করছে")
                    .setMessage(t + "\n\nহ্যাঁ বলব?")
                    .setCancelable(false)
                    .setPositiveButton("হ্যাঁ", (x, y) -> { waiting = false; if (ok != null) ok.run(); schedule(1500); })
                    .setNegativeButton("না", (x, y) -> { if (cancel != null) cancel.run(); reveal("আপনি \"না\" বলেছেন, তাই অটো থেমেছে।"); })
                    .show();
            return;
        }
        if (ok != null) ok.run();
        if (t.matches("(?s).*(오류|실패|일치하지|잘못|없습니다|불가).*")) { say("সাইট বলছে: " + t); }
        schedule(1500);
    }

    /** a window the site opened by itself: adverts/notices are closed at once, real pages are kept */
    private void classifyPopup(WebView pw, int tries) {
        ui.postDelayed(() -> {
            if (isFinishing() || holder.indexOfChild(pw) < 0 || stack.contains(pw)) return;
            pw.evaluateJavascript("window.__PW={cmd:'isad'};" + popJs, v -> {
                JSONObject r; try { r = new JSONObject(unquote(v)); } catch (Exception e) { r = new JSONObject(); }
                if (r.optBoolean("ad")) {
                    holder.removeView(pw); try { pw.destroy(); } catch (Exception ignored) { }
                    if (auto && !revealed) { logStep("বিজ্ঞাপন/নোটিশ বন্ধ করা হলো"); schedule(800); }
                    return;
                }
                if (r.optInt("len") == 0 && tries < 6) { classifyPopup(pw, tries + 1); return; }
                stack.add(pw);
                if (apScroll != null) apScroll.bringToFront();
                if (auto && !revealed) schedule(600);
            });
        }, tries == 0 ? 1500 : 1200);
    }

    /* ================= identity check (간편인증), all on the app's own screen ================= */
    private void authStep(WebView w, JSONObject k) {
        agent(w, cmd("authapps"), apps -> {
            JSONArray list = apps.optJSONArray("apps");
            if (apps.optBoolean("ok") && list != null && authPhase == 0) { showAuthApps(w, list); return; }
            agent(w, cmd("authform"), form -> {
                if (form.optBoolean("ok") && authPhase == 0) { showAuthForm(w, form); return; }
                if (authPhase == 1) { showAuthWait(w); return; }
                String u = w.getUrl() == null ? "" : w.getUrl();
                if ((k.optInt("idform") > 0 || k.optBoolean("carrier")) && !u.equals(idFilledUrl) && Uri.parse(u).getHost() != null && Uri.parse(u).getHost().endsWith(".kr")) { idFilledUrl = u; idFill(w); return; }
                aiStep(w);
            });
        });
    }

    private TextView big(String text, int sp, boolean bold) {
        TextView v = new TextView(this); v.setText(text); v.setTextColor(INK); v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD); v.setPadding(0, dp(6), 0, dp(6)); return v;
    }

    private Button bigButton(String text, int bg, int fg) {
        Button b = button(text, bg, fg); b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18); return b;
    }

    private void addRow(View v, int h) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, h > 0 ? dp(h) : ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8); apAuthBox.addView(v, lp);
    }

    private static String appHint(String a) {
        if (a.matches("(?i).*카카오\\s*톡.*|(?i).*kakao\\s*talk.*")) return "কাকাওটকে \"카카오 인증서\" থেকে বার্তা আসে";
        if (a.matches(".*PASS.*")) return "PASS অ্যাপে নোটিফিকেশন আসে";
        if (a.matches("(?i).*네이버.*|(?i).*naver.*")) return "নেভার অ্যাপে নোটিফিকেশন আসে";
        if (a.matches("(?i).*토스.*|(?i).*toss.*")) return "টস অ্যাপে নোটিফিকেশন আসে";
        if (a.matches(".*카카오\\s*뱅크.*")) return "কাকাও ব্যাংক অ্যাপে";
        if (a.matches(".*인증서.*")) return "এই ব্যাংকের অ্যাপে সার্টিফিকেট থাকলে";
        return "ওই অ্যাপে নোটিফিকেশন আসে";
    }

    private static String[] appPackages(String a) {
        if (a.matches(".*카카오\\s*톡.*")) return new String[]{"com.kakao.talk"};
        if (a.matches(".*PASS.*")) return new String[]{"com.sktelecom.tauth", "com.kt.ktauth", "com.lguplus.smartotp"};
        if (a.matches("(?i).*네이버.*|(?i).*naver.*")) return new String[]{"com.nhn.android.search"};
        if (a.matches("(?i).*토스.*|(?i).*toss.*")) return new String[]{"viva.republica.toss"};
        if (a.matches(".*삼성\\s*패스.*")) return new String[]{"com.samsung.android.samsungpass"};
        if (a.matches(".*카카오\\s*뱅크.*")) return new String[]{"com.kakaobank.channel"};
        if (a.matches(".*국민.*|.*KB.*")) return new String[]{"com.kbstar.kbbank", "com.kbstar.liivbank"};
        if (a.matches(".*신한.*")) return new String[]{"com.shinhan.sbanking"};
        if (a.matches(".*하나.*")) return new String[]{"com.kebhana.hanapush"};
        if (a.matches(".*우리.*")) return new String[]{"com.wooribank.smart.npib"};
        if (a.matches(".*NH.*|.*농협.*")) return new String[]{"com.nonghyup.nhallonebank"};
        if (a.matches(".*IBK.*")) return new String[]{"com.ibk.android.ionebank"};
        if (a.matches(".*페이코.*|(?i).*payco.*")) return new String[]{"com.nhnent.payapp"};
        return new String[0];
    }

    private void openApp(String a) {
        for (String p : appPackages(a)) {
            Intent i = getPackageManager().getLaunchIntentForPackage(p);
            if (i != null) { startActivity(i); return; }
        }
        Toast.makeText(this, a + " অ্যাপ এই ফোনে পাওয়া গেল না", Toast.LENGTH_LONG).show();
    }

    /** screen 1: the person picks the identity app themselves */
    private void showAuthApps(WebView w, JSONArray list) {
        waiting = true; token++;
        say("🔐 পরিচয় যাচাই: কোন অ্যাপ দিয়ে করবেন?");
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        addRow(big("আপনার ফোনে যে অ্যাপে সার্টিফিকেট (인증서) বানানো আছে, সেটা বাছুন। না জানলে সাধারণত 카카오톡 বা 통신사PASS।", 16, false), 0);
        for (int i = 0; i < list.length(); i++) {
            final String a = list.optString(i);
            Button b = bigButton(a + "\n" + appHint(a), Color.WHITE, PINE);
            b.setOnClickListener(v -> {
                authApp = a; apAuthBox.setVisibility(View.GONE); waiting = false;
                try { JSONObject c = cmd("pickapp"); c.put("value", a); agent(w, c, r -> { logStep(a + " বাছা হলো"); say("এগোচ্ছি…"); schedule(1800); }); } catch (Exception ignored) { }
            });
            addRow(b, 72);
        }
    }

    /** screen 2: name / birth date / phone, editable, in big letters; then the app presses 인증 요청 */
    private void showAuthForm(WebView w, JSONObject form) {
        waiting = true; token++;
        String nm = "", dob = "", mob = "";
        try { JSONObject d = new JSONObject(data); nm = (d.optString("sur") + " " + d.optString("giv")).trim(); dob = d.optString("dob").replace("-", ""); mob = d.optString("mob").replaceAll("\\D", ""); } catch (Exception ignored) { }
        say("🔐 " + (authApp != null ? authApp : "পরিচয় যাচাই") + ": তথ্য মিলিয়ে নিন");
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        addRow(big("নাম ঠিক যেভাবে " + (authApp != null ? authApp : "ওই অ্যাপে") + "-এ নিবন্ধন করা আছে, সেভাবে লিখুন (বড় হাতের ইংরেজি হলে তেমনই)।", 15, false), 0);
        final EditText eN = field("নাম (이름)", nm, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
        final EditText eD = field("জন্মতারিখ (생년월일) যেমন 19931002", dob, InputType.TYPE_CLASS_NUMBER);
        final EditText eP = field("মোবাইল নম্বর (휴대폰)", mob, InputType.TYPE_CLASS_PHONE);
        if (form.optBoolean("name")) { addRow(big("নাম (이름)", 14, true), 0); addRow(eN, 58); }
        if (form.optBoolean("birth")) { addRow(big("জন্মতারিখ (생년월일)", 14, true), 0); addRow(eD, 58); }
        if (form.optBoolean("phone")) { addRow(big("মোবাইল নম্বর (휴대폰)", 14, true), 0); addRow(eP, 58); }
        Button go = bigButton("📨 অনুমোদনের অনুরোধ পাঠান", SUN, INK);
        go.setOnClickListener(v -> {
            String n = eN.getText().toString().trim(), d = eD.getText().toString().replaceAll("\\D", ""), p = eP.getText().toString().replaceAll("\\D", "");
            if ((form.optBoolean("name") && n.isEmpty()) || (form.optBoolean("birth") && d.length() != 8) || (form.optBoolean("phone") && p.length() < 10)) { Toast.makeText(this, "সব ঘর ঠিকমতো দিন (জন্মতারিখ ৮ সংখ্যা)", Toast.LENGTH_LONG).show(); return; }
            ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(go.getWindowToken(), 0);
            try {
                JSONObject val = new JSONObject(); val.put("name", n); val.put("dob", d); val.put("mob", p);
                JSONObject c = cmd("authsubmit"); c.put("value", val);
                agent(w, c, r -> {
                    if (!r.optBoolean("ok")) { reveal("যাচাইয়ের অনুরোধ পাঠানোর বোতাম পাওয়া গেল না।"); return; }
                    authPhase = 1; waiting = false; apAuthBox.setVisibility(View.GONE);
                    logStep("অনুমোদনের অনুরোধ পাঠানো হলো"); say("অনুরোধ যাচ্ছে…"); schedule(2500);
                });
            } catch (Exception ignored) { }
        });
        addRow(go, 64);
        Button other = bigButton("↩ অন্য অ্যাপ বাছুন", Color.WHITE, PINE);
        other.setOnClickListener(v -> { authApp = null; authPhase = 0; apAuthBox.setVisibility(View.GONE); waiting = false; w.goBack(); schedule(1800); });
        addRow(other, 54);
    }

    private EditText field(String hint, String val, int type) {
        EditText e = new EditText(this); e.setHint(hint); e.setText(val); e.setInputType(type); e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        e.setBackgroundColor(Color.WHITE); e.setPadding(dp(12), 0, dp(12), 0); return e;
    }

    /** screen 3: approve in the other app, come back, the app carries on by itself */
    private void showAuthWait(WebView w) {
        waiting = true; token++;
        String a = authApp != null ? authApp : "যাচাইয়ের অ্যাপ";
        say("📱 এখন " + a + "-এ অনুমোদন দিন");
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        addRow(big("১. নিচের বোতামে " + a + " খুলুন\n২. " + appHint(a) + ", সেখানে \"인증하기\" / \"확인\" চাপুন (পিন বা আঙুলের ছাপ দিন)\n৩. এখানে ফিরে \"✓ অনুমোদন দিয়েছি\" চাপুন", 17, false), 0);
        Button open = bigButton("📱 " + a + " খুলুন", PINE, Color.WHITE);
        open.setOnClickListener(v -> openApp(a));
        addRow(open, 60);
        Button done = bigButton("✓ অনুমোদন দিয়েছি", SUN, INK);
        done.setOnClickListener(v -> {
            agent(w, cmd("authdone"), r -> {
                authPhase = 2; waiting = false; apAuthBox.setVisibility(View.GONE);
                logStep("পরিচয় যাচাই শেষ"); say("যাচাই হয়েছে, কাজ চালিয়ে যাচ্ছি…"); schedule(2500);
            });
        });
        addRow(done, 64);
        Button none = bigButton("✕ অনুরোধ আসেনি", Color.WHITE, PINE);
        none.setOnClickListener(v -> {
            new AlertDialog.Builder(this).setTitle("অনুরোধ আসেনি?")
                    .setMessage("• নাম, জন্মতারিখ বা ফোন নম্বর " + a + "-এ যেভাবে আছে তার সাথে না মিললে অনুরোধ যায় না।\n• " + a + "-এ আগে সার্টিফিকেট (인증서) বানানো না থাকলে অনুরোধ আসে না।\n• নোটিফিকেশন না এলে " + a + " খুলে নিজে দেখুন।")
                    .setPositiveButton("তথ্য ঠিক করে আবার পাঠান", (x, y) -> { authPhase = 0; apAuthBox.setVisibility(View.GONE); waiting = false; w.goBack(); schedule(2000); })
                    .setNeutralButton("অন্য অ্যাপ বাছুন", (x, y) -> { authPhase = 0; authApp = null; apAuthBox.setVisibility(View.GONE); waiting = false; w.goBack(); w.postDelayed(w::goBack, 800); schedule(2600); })
                    .setNegativeButton("ঠিক আছে", null).show();
        });
        addRow(none, 54);
    }

    private void idFill(WebView w) {
        say("নাম, জন্মতারিখ আর ফোন নম্বর বসাচ্ছি…");
        assist(w, cmd("id_fill"), r -> {
            logStep("পরিচয়ের তথ্য বসানো হলো");
            JSONArray cs = r.optJSONArray("carriers");
            if (cs != null && cs.length() > 0 && carrierChosen == null) { showCarriers(w, cs); return; }
            if (carrierChosen != null) setCarrier(w); else schedule(900);
        });
    }

    private void showCarriers(WebView w, JSONArray cs) {
        waiting = true; token++;
        say("আপনার মোবাইল কোম্পানি কোনটা?");
        apCarriers.removeAllViews(); apCarriers.setVisibility(View.VISIBLE);
        for (int i = 0; i < cs.length(); i++) {
            final String c = cs.optString(i);
            Button b = button(c, Color.WHITE, PINE);
            b.setOnClickListener(v -> { carrierChosen = c; apCarriers.setVisibility(View.GONE); waiting = false; setCarrier(w); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)); lp.bottomMargin = dp(6);
            apCarriers.addView(b, lp);
        }
    }

    private void setCarrier(WebView w) {
        try { JSONObject c = cmd("set_carrier"); c.put("value", carrierChosen); assist(w, c, x -> { logStep("মোবাইল কোম্পানি: " + carrierChosen); schedule(900); }); } catch (Exception ignored) { }
    }

    private void showCode(WebView w, String kind) {
        waiting = true; token++; codeKind = kind; codeWeb = w;
        apInput.setText("");
        if (kind.equals("captcha")) {
            assist(w, cmd("captcha"), r -> {
                String u = r.optString("img", ""); Bitmap bm = null;
                if (u.startsWith("data:image")) try { byte[] b = Base64.decode(u.substring(u.indexOf(',') + 1), Base64.DEFAULT); bm = BitmapFactory.decodeByteArray(b, 0, b.length); } catch (Exception ignored) { }
                if (bm == null) { reveal("নিরাপত্তার ছবিটা অ্যাপে আনা গেল না। পাতায় ছবির অক্ষর লিখে \"🤖 অটো আবার চালু\" চাপুন।"); return; }
                apImg.setImageBitmap(bm); apImg.setVisibility(View.VISIBLE);
                apInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
                say("নিরাপত্তার জন্য ছবির অক্ষর বা সংখ্যাগুলো লিখুন (보안문자)");
                openInput();
            });
        } else {
            apImg.setVisibility(View.GONE);
            apInput.setInputType(InputType.TYPE_CLASS_NUMBER);
            say("📩 আপনার ফোনে SMS-এ আসা যাচাই নম্বরটা লিখুন (인증번호)");
            openInput();
        }
    }

    private void openInput() {
        apInputBox.setVisibility(View.VISIBLE);
        apInput.requestFocus();
        android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        ui.postDelayed(() -> im.showSoftInput(apInput, 0), 200);
    }

    private void sendCode() {
        String v = apInput.getText().toString().trim();
        if (v.isEmpty() || codeKind == null) { say("আগে নম্বরটা লিখুন"); return; }
        String kind = codeKind; codeKind = null;
        apInputBox.setVisibility(View.GONE);
        ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(apInput.getWindowToken(), 0);
        say("পাঠানো হচ্ছে…");
        try {
            JSONObject c = cmd(kind.equals("captcha") ? "set_captcha" : "set_otp"); c.put("value", v);
            assist(codeWeb, c, r -> { waiting = false; logStep(kind.equals("captcha") ? "ছবির অক্ষর দেওয়া হলো" : "SMS কোড দেওয়া হলো"); schedule(kind.equals("captcha") ? 600 : 2500); });
        } catch (Exception ignored) { }
    }

    /** e-mail as sites accept it: no spaces, no invisible characters, lower case (epassport.gov.bd refuses capitals) */
    static String cleanEmail(String e) {
        return e == null ? "" : e.replaceAll("[\\s\\u200B-\\u200D\\uFEFF]", "").toLowerCase(java.util.Locale.ROOT);
    }

    private String valueFor(String key) {
        try {
            JSONObject d = new JSONObject(data);
            String dob = d.optString("dob").replace("-", "");
            switch (key) {
                case "name": return (d.optString("sur") + " " + d.optString("giv")).trim();
                case "dob": return dob;
                case "dob6": return dob.length() == 8 ? dob.substring(2) : dob;
                case "mob": case "phone": {
                    String m = d.optString("mob", "");
                    if (m.isEmpty()) m = d.optString("phone", "");
                    return m.replaceAll("\\D", "");
                }
                case "email_id": case "email": return cleanEmail(d.optString("email", ""));
                case "id": return sid;
                case "purpose": return "출입국관리사무소 제출";
                case "father": case "mother": case "spouse": case "nid": case "brc": case "pno":
                case "sur": case "giv": case "addr_bd": case "addr_kr": case "sex": return d.optString(key);
                case "arc": return d.optString("arc").replaceAll("\\D", "");
                case "arc6": { String x = d.optString("arc").replaceAll("\\D", ""); return x.length() >= 6 ? x.substring(0, 6) : x; }
                case "arc7": { String x = d.optString("arc").replaceAll("\\D", ""); return x.length() == 13 ? x.substring(6) : ""; }
            }
        } catch (Exception ignored) { }
        return "";
    }

    private final java.util.Map<String, Integer> planRuns = new java.util.HashMap<>();

    /** the recipe's sure steps for this page, run before the AI (at most 3 times per page) */
    private boolean runPlan(WebView w) {
        String url = w.getUrl() == null ? "" : w.getUrl();
        JSONArray plan = null; int bl = 0;
        try {
            JSONObject ps = new JSONObject(data).optJSONObject("_plans");
            if (ps != null) { java.util.Iterator<String> it = ps.keys(); while (it.hasNext()) { String k = it.next(); if (url.contains(k) && k.length() > bl) { plan = ps.optJSONArray(k); bl = k.length(); } } }
        } catch (Exception ignored) { }
        if (plan == null || plan.length() == 0) return false;
        /* {goto:'_startUrl'} — a page whose next address is known does not need a click that may not move
           the page (the landing page on the real site: clicking the div does nothing, the address works) */
        try {
            String g0 = plan.optJSONObject(0) == null ? "" : plan.optJSONObject(0).optString("goto");
            if (!g0.isEmpty()) {
                String dest = new JSONObject(data).optString(g0, "");
                String here = w.getUrl() == null ? "" : w.getUrl();
                if (dest.isEmpty() || dest.equals(here) || dest.equals(here + "/")) return false;
                logStep("সোজা পরের পাতায় যাচ্ছি");
                history.put("plan went straight to " + dest);
                w.loadUrl(dest);
                return true;
            }
        } catch (Exception ignored) { }
        String key = url.replaceAll("[?#].*$", "");
        int n = planRuns.containsKey(key) ? planRuns.get(key) : 0;
        if (n >= 3) return false;
        planRuns.put(key, n + 1);
        busy = true;
        if (plan.optJSONObject(0) != null && plan.optJSONObject(0).optBoolean("form")) {
            /* a form page: the app fills everything it knows and asks the rest on its own screen; the AI then presses "Save and continue" */
            busy = false; setPhase("form");
            checkForm(w, () -> { busy = true; aiStep2(w); });
            return true;
        }
        JSONArray ops = new JSONArray();
        for (int i = 0; i < plan.length(); i++) {
            JSONObject o = plan.optJSONObject(i); if (o == null) continue;
            try {
                JSONObject c = new JSONObject(o.toString());
                if (c.has("key")) { String v = valueFor(c.optString("key")); if (v.isEmpty()) v = known(c.optString("key")); c.put("value", v); c.remove("key"); }
                ops.put(c);
            } catch (Exception ignored) { }
        }
        JSONObject cm = cmd("plan");
        try { cm.put("ops", ops); } catch (Exception ignored) { }
        agent(w, cm, r -> {
            busy = false;
            if (r.optBoolean("ok")) { logStep("এই পাতার কাজ অ্যাপ নিজেই সারল"); fails = 0; schedule(2500); }
            else {
                /* say WHAT it stopped on and what it had already managed, so one report is enough */
                history.put("plan stopped at step " + r.optInt("at") + " (" + r.optString("why") + ") done=" + r.optString("res"));
                schedule(1200);
            }
        });
        return true;
    }

    private void aiStep(WebView w) {
        if (runPlan(w)) return;
        aiStep2(w);
    }

    private void aiStep2(WebView w) {
        busy = true;
        say("পরের ধাপ খুঁজছি…");
        agent(w, cmd("outline"), o -> {
            JSONObject outline = o.optJSONObject("outline");
            if (outline == null) { busy = false; if (++fails > 3) reveal("পাতা পড়া গেল না।"); else schedule(1500); return; }
            if ("signup".equals(mode) && outline.optBoolean("hasPassword") && !credsFilled) { credsFilled = true; fillCreds(); logStep("আইডি-পাসওয়ার্ড বসানো হলো"); }
            askAi(w, outline);
        });
    }

    private JSONObject lastOutline = null;
    private String lastUrl = "";

    /** what was learned from the internet about this service (one compact block for the AI) */
    private String learnedBlock() {
        try {
            String s = new JSONObject(data).optString("_learn", "");
            if (s.isEmpty()) return "";
            JSONObject o = new JSONObject(s);
            StringBuilder b = new StringBuilder();
            String t = o.optString("title_bn", "");
            if (!t.isEmpty()) b.append("SERVICE: ").append(t).append("\n");
            JSONArray st = o.optJSONArray("steps");
            if (st != null && st.length() > 0) {
                b.append("FLOW LEARNED FROM THE INTERNET: ");
                for (int i = 0; i < st.length() && i < 15; i++) {
                    JSONObject x = st.optJSONObject(i); if (x == null) continue;
                    b.append(x.optInt("n", i + 1)).append(". ").append(x.optString("title_bn")).append(" [").append(x.optString("who", "app")).append("] ");
                }
                b.append("\n");
            }
            String n = o.optString("notes_bn", "");
            if (!n.isEmpty()) b.append("NOTE: ").append(n).append("\n");
            return b.toString();
        } catch (Exception e) { return ""; }
    }

    /** the learned hint for THIS page, if the internet taught us one */
    private String learnedHintFor() {
        try {
            String s = new JSONObject(data).optString("_learn", "");
            if (s.isEmpty()) return "";
            JSONArray hs = new JSONObject(s).optJSONArray("hints"); if (hs == null) return "";
            String u = ((lastUrl == null ? "" : lastUrl) + " " + (lastOutline == null ? "" : lastOutline.optString("title", "")) + " " + (lastOutline == null ? "" : lastOutline.optString("path", ""))).toLowerCase();
            String best = ""; int bl = 0;
            for (int i = 0; i < hs.length(); i++) {
                JSONObject h = hs.optJSONObject(i); if (h == null) continue;
                String m = h.optString("match", "").toLowerCase();
                if (m.isEmpty()) continue;
                boolean hit = u.contains(m);
                if (!hit) { for (String piece : m.split("[^a-z0-9]+")) { if (piece.length() > 3 && u.contains(piece)) { hit = true; break; } } }
                if (hit && m.length() > bl) { best = h.optString("hint", ""); bl = m.length(); }
            }
            return best;
        } catch (Exception e) { return ""; }
    }

    /** the one-line hint for the page the app is on: learned first, then the recipe's own */
    private String pageHint(WebView w) {
        String learned = learnedHintFor();
        String own = "";
        try {
            JSONObject h = new JSONObject(data).optJSONObject("_hints");
            if (h != null) {
                String u = lastUrl == null ? "" : lastUrl;
                int bl = 0;
                java.util.Iterator<String> it = h.keys();
                while (it.hasNext()) { String k = it.next(); if (u.contains(k) && k.length() > bl) { own = h.optString(k); bl = k.length(); } }
            }
        } catch (Exception e) { }
        String out = (learned.isEmpty() ? "" : learned + " ") + (own.isEmpty() ? "" : own);
        return out.isEmpty() ? "" : out + " ";
    }

    /** the button the AI wants is the application's last "submit" */
    private static boolean isSubmit(JSONObject o, int i) {
        try {
            JSONArray ls = o.optJSONArray("links"); if (ls == null) return false;
            for (int j = 0; j < ls.length(); j++) {
                JSONObject l = ls.optJSONObject(j);
                if (l != null && l.optInt("i", -1) == i) {
                    String t = l.optString("t").trim();
                    return t.matches("(?is)^(final\\s*)?(submit|confirm\\s*(and|&)\\s*submit|submit\\s*application|apply\\s*now)\\b.*|.*(জমা\\s*দিন|제출하기|신청하기).*");
                }
            }
        } catch (Exception ignored) { }
        return false;
    }

    private void askFinalSubmit(WebView w, int i) {
        waiting = true; token++;
        setPhase("submit");
        say("📮 আবেদন জমা দেওয়ার জন্য তৈরি");
        RunLog.push("শেষ জমার আগে আপনার অনুমতি চাওয়া হচ্ছে", "you");
        new AlertDialog.Builder(this).setTitle("আবেদন জমা দেব?")
                .setMessage("সব ঘর ভরা হয়েছে।\n\nএখন শেষ \"Submit\" বোতাম চাপলে আবেদনটা সাইটে জমা হয়ে যাবে। পরে আর বদলানো কঠিন।\n\nজমা দেব?")
                .setCancelable(false)
                .setPositiveButton("হ্যাঁ, জমা দিন", (x, y) -> { waiting = false; RunLog.push("আপনি \"হ্যাঁ, জমা দিন\" বললেন", "you"); doClick(w, i); })
                .setNegativeButton("না, এখন না", (x, y) -> { waiting = false; reveal("আপনি না বলেছেন, তাই শেষ জমা দেওয়া হয়নি।"); })
                .show();
    }

    /* ======== the site sent an activation link to the person's e-mail ======== */
    private void showMailVerify(WebView w) {
        mailAsked++;
        waiting = true; token++;
        setPhase("verify");
        String mail = valueFor("email");
        say("📧 ইমেইল যাচাই");
        RunLog.problem("সাইট আপনার ইমেইলে একটা লিংক পাঠিয়েছে।", "ইমেইল খুলে লিংকটা চাপুন, তারপর অ্যাপে \"লিংকে চেপেছি\" চাপুন।", whereNow());
        apAuthBox.removeAllViews(); apAuthBox.setVisibility(View.VISIBLE);
        if (apPeek != null) apPeek.setVisibility(View.GONE);
        addRow(big("অ্যাকাউন্ট চালু করতে সাইট আপনার ইমেইলে" + (mail.isEmpty() ? "" : " (" + mail + ")") + " একটা লিংক পাঠিয়েছে।\n\nএই লিংকটা শুধু আপনিই চাপতে পারবেন।", 16, false), 0);
        Button open = bigButton("📧 ইমেইল অ্যাপ খুলুন", PINE, Color.WHITE);
        open.setOnClickListener(v -> {
            try { startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_EMAIL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch (Exception e) { Toast.makeText(this, "ইমেইল অ্যাপ পাওয়া গেল না — Gmail খুলুন", Toast.LENGTH_LONG).show(); }
        });
        addRow(open, 58);
        addRow(big("লিংকটা চেপে থাকলে নিচের বোতাম চাপুন। অথবা লিংকটা কপি করে নিচের ঘরে দিন — অ্যাপ নিজেই খুলবে।", 14, false), 0);
        final EditText link = new EditText(this); link.setHint("লিংক এখানে (ইচ্ছা হলে)"); link.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); link.setSingleLine(true);
        addRow(link, 56);
        Button done = bigButton("✓ লিংকে চেপেছি / লিংক দিয়েছি — এগিয়ে চলো", Color.WHITE, PINE);
        done.setOnClickListener(v -> {
            String u = link.getText().toString().trim();
            apAuthBox.setVisibility(View.GONE); if (apPeek != null) apPeek.setVisibility(View.VISIBLE);
            waiting = false; RunLog.resume();
            if (!u.isEmpty()) {
                if (!sameSite(u, w.getUrl())) { Toast.makeText(this, "এই লিংকটা এই সাইটের নয় — খোলা হলো না", Toast.LENGTH_LONG).show(); showMailVerify(w); return; }
                logStep("ইমেইলের লিংক খোলা হলো");
                history.put("the person gave the e-mail activation link and the app opened it; after activation, sign in");
                w.loadUrl(u); say("অ্যাকাউন্ট চালু করছি…"); schedule(3500); return;
            }
            logStep("ইমেইল যাচাই হয়েছে — এবার লগইন");
            history.put("the person activated the account from the e-mail link; now sign in with the saved login");
            String lu = "";
            try { lu = new JSONObject(data).optString("_loginUrl", ""); } catch (Exception ignored) { }
            if (!lu.isEmpty() && sameSite(lu, w.getUrl())) w.loadUrl(lu); else if (startUrl != null) w.loadUrl(startUrl);
            say("এবার লগইন করছি…"); schedule(3000);
        });
        addRow(done, 60);
    }

    /** an activation link may only open the same site (e.g. *.epassport.gov.bd), never anything else */
    private static boolean sameSite(String link, String cur) {
        try {
            String a = Uri.parse(link).getHost(), b = Uri.parse(cur == null ? "" : cur).getHost();
            if (a == null || b == null || !link.startsWith("https://")) return false;
            String[] p = b.split("\\.");
            int keep = b.matches(".*\\.(gov|go|com|or|ac|org)\\.[a-z]{2}$") ? 3 : 2;
            StringBuilder root = new StringBuilder();
            for (int i = Math.max(0, p.length - keep); i < p.length; i++) root.append(i > Math.max(0, p.length - keep) ? "." : "").append(p[i]);
            String r = root.toString();
            return a.equals(r) || a.endsWith("." + r);
        } catch (Exception e) { return false; }
    }

    /* ======== "I'm not a robot" box: only the person may tick it. Show just that box, then hide the page again ======== */
    private Runnable widgetThen = null;
    private TextView widgetBanner = null;
    private void showWidget(WebView w, Runnable then) {
        waiting = true; token++; widgetThen = then;
        setPhase("verify");
        logStep("রোবট-যাচাই বাক্স — আপনি টিক দেবেন");
        RunLog.push("\"আমি রোবট নই\" বাক্সে আপনার টিক লাগবে", "you");
        w.evaluateJavascript("(function(){var e=document.querySelector('.g-recaptcha,.h-captcha,.cf-turnstile,iframe[src*=\"recaptcha\"],iframe[src*=\"hcaptcha\"],iframe[src*=\"turnstile\"],iframe[src*=\"challenges.cloudflare.com\"]');if(e)e.scrollIntoView({block:'center'});})()", null);
        if (apScroll != null) apScroll.setVisibility(View.GONE);
        if (widgetBanner == null) {
            widgetBanner = new TextView(this);
            widgetBanner.setBackgroundColor(Color.parseColor("#0F3B36")); widgetBanner.setTextColor(Color.WHITE);
            widgetBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17); widgetBanner.setTypeface(Typeface.DEFAULT_BOLD);
            widgetBanner.setPadding(dp(16), dp(14), dp(16), dp(14)); widgetBanner.setGravity(Gravity.CENTER);
            holder.addView(widgetBanner, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP));
        }
        widgetBanner.setText("🧩 মাঝখানের \"I'm not a robot / আমি রোবট নই\" বাক্সে শুধু একটা টিক দিন।\nছবি চাইলে সেগুলো বেছে দিন। বাকিটা অ্যাপ করবে।");
        widgetBanner.setVisibility(View.VISIBLE);
        pollWidget(w, 0);
    }
    private void pollWidget(WebView w, int n) {
        ui.postDelayed(() -> {
            if (isFinishing()) return;
            assist(w, cmd("page_kind"), k -> {
                if (k.optBoolean("widgetDone") || !k.optBoolean("widget")) {
                    if (widgetBanner != null) widgetBanner.setVisibility(View.GONE);
                    if (apScroll != null) apScroll.setVisibility(View.VISIBLE);
                    logStep("রোবট-যাচাই হয়ে গেছে");
                    Runnable t = widgetThen; widgetThen = null; if (t != null) t.run();
                } else if (n < 400) {
                    /* 400 * 1.5s is ten minutes. Waiting that long without saying anything is how "এখানে
                       আটকিয়েছে" reached a person with no report and no way forward — the loop used to just
                       stop when its count ran out. Speak once at three minutes, and speak again if the
                       count runs out, so a human step that is not being answered leaves evidence. */
                    if (n == 120) {
                        say("টিক পড়েনি মনে হচ্ছে। বাক্সটায় একটা টিক দিন, তারপর অপেক্ষা করুন — বাকিটা অ্যাপ করবে।");
                        RunLog.problem("রোবট-যাচাই বাক্সে টিক লাগে — তিন মিনিট ধরে অপেক্ষা করছি",
                                       "মাঝখানের বাক্সে টিক দিন, তারপর অপেক্ষা করুন।", whereNow());
                        sendNote("রোবট-যাচাই বাক্সে তিন মিনিট ধরে টিক পড়েনি");
                    }
                    pollWidget(w, n + 1);
                } else {
                    stuck("রোবট-যাচাই বাক্সে টিক পড়েনি — অনেকক্ষণ ধরে অপেক্ষা করলাম।");
                }
            });
        }, 1500);
    }

    private void askAi(WebView w, JSONObject outline) {
        lastOutline = outline;
        lastUrl = w.getUrl() == null ? "" : w.getUrl();
        {
            new Thread(() -> {
                String ans;
                try {
                    JSONObject body = new JSONObject();
                    body.put("site", site); body.put("mode", "signup".equals(mode) ? "signup" : "fetch");
                    body.put("goal", pageHint(w) + goal); body.put("history", history); body.put("outline", outline);
                    String lb = learnedBlock(); if (!lb.isEmpty()) body.put("learn", lb);
                    HttpURLConnection c = (HttpURLConnection) new URL(aiUrl.replaceAll("/$", "") + "/act").openConnection();
                    c.setRequestMethod("POST"); c.setConnectTimeout(15000); c.setReadTimeout(45000); c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setRequestProperty("X-App-Key", appKey);
                    try (OutputStream os = c.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    InputStream is = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
                    ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[4096]; int n;
                    while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                    ans = bo.toString("UTF-8");
                } catch (Exception e) { ans = null; }
                final String a = ans;
                ui.post(() -> { busy = false; if (!revealed && !delivered) act(w, a); });
            }).start();
        }
    }

    private void act(WebView w, String ans) {
        JSONObject a;
        try { a = new JSONObject(ans); if (a.has("error")) throw new Exception(); }
        catch (Exception e) { if (++fails > 2) reveal("AI-এর সাথে যোগাযোগ হলো না। ইন্টারনেট দেখে আবার চেষ্টা করুন।"); else schedule(2500); return; }
        String d = a.optString("do");
        /* record what the AI actually answered, so a report from the phone shows why a step failed */
        try {
            StringBuilder hb = new StringBuilder("AI→").append(d);
            if (a.has("i")) hb.append(" i=").append(a.optInt("i"));
            if (a.has("why")) hb.append(" \"").append(a.optString("why")).append("\"");
            String hs = hb.toString(); if (hs.length() > 140) hs = hs.substring(0, 140);
            history.put(hs);
        } catch (Exception ignored) { }
        try {
            switch (d) {
                case "click": {
                    if (a.optBoolean("final") && "signup".equals(mode)) {
                        waiting = true;
                        new AlertDialog.Builder(this).setTitle("আইডি বানানো শেষ করবেন?")
                                .setMessage("হাইকোরিয়ায় \"" + sid + "\" আইডি দিয়ে সদস্য হওয়ার শেষ বোতাম চাপব?")
                                .setCancelable(false)
                                .setPositiveButton("হ্যাঁ", (x, y) -> { waiting = false; doClick(w, a.optInt("i")); })
                                .setNegativeButton("না", (x, y) -> reveal("ঠিক আছে, শেষ বোতাম চাপা হয়নি।")).show();
                        return;
                    }
                    if (a.optBoolean("final") || isSubmit(lastOutline, a.optInt("i"))) { askFinalSubmit(w, a.optInt("i")); return; }
                    doClick(w, a.optInt("i")); return;
                }
                case "choose": {
                    JSONObject c = cmd("choose"); c.put("i", a.optInt("f")); c.put("value", a.optString("value"));
                    agent(w, c, r -> {
                        if (r.optBoolean("ok")) { logStep("বাছাই: " + r.optString("t", a.optString("value"))); fails = 0; schedule(700); }
                        else { history.put("choose \"" + a.optString("value") + "\" failed (" + r.optString("why") + ")"); checkForm(w, () -> { if (++fails > 2) stuck("এই তালিকা থেকে অ্যাপ ঠিক জিনিসটা বাছতে পারছে না।"); else schedule(1500); }); }
                    }); return;
                }
                case "text": {
                    /* the page also refuses a value it *thinks* is invalid; the point is to stop
                       re-typing the same thing for ever and ask the person instead */
                    String v = valueFor(a.optString("key"));
                    if (v.isEmpty()) { checkForm(w, () -> askForValue(w, a.optString("key"))); return; }
                    String tkey = pathOf(w) + "|" + a.optString("key") + "|" + v;
                    int tn = textTries.containsKey(tkey) ? textTries.get(tkey) + 1 : 1; textTries.put(tkey, tn);
                    JSONObject c = cmd("text"); c.put("i", a.optInt("f")); c.put("value", v);
                    agent(w, c, r -> {
                        String got = r.optString("got", v);
                        if (r.optBoolean("ok")) {
                            logStep(r.has("t") ? "বাছাই: " + r.optString("t") : "ঘর পূরণ হলো");
                            /* if the site still says the box is wrong after 3 identical attempts, stop
                               guessing — this is what turned one bad value into 15 silent retries */
                            if (tn >= 3) { siteRefused(w, a.optString("key")); return; }
                            schedule(600);
                        }
                        else checkForm(w, () -> { if (++fails > 2) stuck("এই ঘরটা অ্যাপ পূরণ করতে পারছে না।"); else schedule(1500); });
                    }); return;
                }
                case "wait_user":
                    if (authPhase == 1) { showAuthWait(w); return; }
                    checkForm(w, () -> waitUser(fixBn(a.optString("reason_bn", "এখানে আপনার কাজ আছে।")) + "\n\nশেষ হলে নিচের বোতাম চাপুন।", "✓ হয়েছে, চালিয়ে যাও")); return;
                case "done":
                    setPhase("done");
                    if ("signup".equals(mode)) { finishSignup(); return; }
                    say("সনদ পাওয়া গেছে, PDF বানাচ্ছি…"); printToPdf(w); return;
                default:
                    checkForm(w, () -> { if (++fails > 2) stuck("এই পাতায় অ্যাপ বুঝতে পারছে না কী করতে হবে।"); else schedule(2000); });
            }
        } catch (Exception e) { schedule(2000); }
    }

    private void doClick(WebView w, int i) {
        try {
            JSONObject c = cmd("click"); c.put("i", i);
            agent(w, c, r -> {
                if (!r.optBoolean("ok")) { if (++fails > 2) reveal("বোতাম চাপা গেল না।"); else schedule(1500); return; }
                String t = r.optString("t"); String key = (w.getUrl() == null ? "" : w.getUrl()) + "|" + t;
                int n = clicks.containsKey(key) ? clicks.get(key) + 1 : 1; clicks.put(key, n);
                /* Many government portals wire their big buttons with JavaScript the hidden WebView never
                   follows, so the click lands but the page never moves. Don't press it a third time and
                   don't give up: go straight to the address the recipe already knows. */
                if (n >= 2 && !nudged) {
                    String lu = dataStr("_startUrl"); if (lu.isEmpty()) lu = dataStr("_loginUrl");
                    if (!lu.isEmpty()) {
                        nudged = true;
                        logStep("বোতাম কাজ করছে না — সোজা আবেদন পাতায় যাচ্ছি");
                        say("এই বোতাম কাজ করছে না, অ্যাপ সোজা আবেদন পাতায় যাচ্ছে…");
                        history.put("the page's own button did not move the page: went straight to " + lu);
                        w.loadUrl(lu);
                        schedule(3500);
                        return;
                    }
                }
                if (n >= 3) { reveal("একই জায়গায় ঘুরছে, তাই অটো থামল।"); return; }
                fails = 0; logStep("\"" + t + "\" চাপা হলো"); say("এগোচ্ছি…");
                schedule(2200);
            });
        } catch (Exception ignored) { }
    }

    private void tick() {
        long s = (SystemClock.elapsedRealtime() - t0) / 1000;
        timeTv.setText("⏱ " + bnNum(s / 60) + ":" + (s % 60 < 10 ? "০" : "") + bnNum(s % 60));
        ui.postDelayed(this::tick, 1000);
    }

    private static String bnNum(long n) {
        String d = "০১২৩৪৫৬৭৮৯"; StringBuilder b = new StringBuilder();
        for (char c : String.valueOf(n).toCharArray()) b.append(Character.isDigit(c) ? d.charAt(c - '0') : c);
        return b.toString();
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private WebView newWeb() {
        WebView w = new WebView(this);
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
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
        w.addJavascriptInterface(new Bridge(w), "VSBridge");
        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
        w.setDownloadListener((url, ua, cd, mime, len) -> download(w, url, ua, cd, mime));
        return w;
    }

    private WebView activeWeb() { return stack.isEmpty() ? web : stack.get(stack.size() - 1); }

    private void closeChild(WebView w) {
        stack.remove(w); holder.removeView(w);
        try { w.destroy(); } catch (Exception ignored) { }
    }

    /* the site's own print button → our PDF, without the print dialog */
    private static final String PRINT_HOOK = "(function(){try{if(window.__vsHook)return;window.__vsHook=1;window.print=function(){VSBridge.print()};"
            + "for(var i=0;i<frames.length;i++){try{frames[i].print=function(){VSBridge.print()}}catch(e){}}}catch(e){}})()";

    private class Bridge {
        private final WebView w;
        Bridge(WebView w) { this.w = w; }
        @JavascriptInterface public void print() { ui.post(() -> printToPdf(w)); }
        @JavascriptInterface public void file(String b64, String mime, String name) {
            try { byte[] b = Base64.decode(b64, Base64.DEFAULT); ui.post(() -> deliver(b, mime, name)); } catch (Exception ignored) { }
        }
    }

    private void printToPdf(WebView w) {
        if (!"doc".equals(mode)) return;
        Toast.makeText(this, "PDF বানানো হচ্ছে…", Toast.LENGTH_SHORT).show();
        final File out = new File(getCacheDir(), "fetch/page_" + System.currentTimeMillis() + ".pdf");
        //noinspection ResultOfMethodCallIgnored
        out.getParentFile().mkdirs();
        PrintDocumentAdapter ad = w.createPrintDocumentAdapter(outName);
        PrintAttributes attrs = new PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600))
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS).build();
        PdfPrint.write(ad, attrs, out, new PdfPrint.Done() {
            @Override public void ok(File f) { ui.post(() -> deliverFile(f, "application/pdf", outName + ".pdf")); }
            @Override public void fail(String why) {
                ui.post(() -> {
                    /* fall back to the normal print screen: choose "PDF로 저장", then add the file from the app */
                    try {
                        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        pm.print(outName, w.createPrintDocumentAdapter(outName), attrs);
                        Toast.makeText(FetchActivity.this, "\"PDF হিসেবে রাখুন\" বেছে নিন, তারপর অ্যাপে ফাইলটা দিন।", Toast.LENGTH_LONG).show();
                    } catch (Exception e) { Toast.makeText(FetchActivity.this, "PDF বানানো গেল না", Toast.LENGTH_LONG).show(); }
                });
            }
        });
    }

    private void download(WebView w, String url, String ua, String cd, String mime) {
        final String name = URLUtil.guessFileName(url, cd, mime);
        if (url.startsWith("blob:")) {
            String js = "(function(){fetch(" + org.json.JSONObject.quote(url) + ").then(function(r){return r.blob()}).then(function(b){var f=new FileReader();"
                    + "f.onload=function(){VSBridge.file(String(f.result).split(',')[1]," + org.json.JSONObject.quote(mime == null ? "" : mime) + "," + org.json.JSONObject.quote(name) + ")};f.readAsDataURL(b)})})()";
            w.evaluateJavascript(js, null);
            return;
        }
        if (url.startsWith("data:")) {
            int c = url.indexOf(',');
            try { deliver(Base64.decode(url.substring(c + 1), Base64.DEFAULT), mime, name); } catch (Exception ignored) { }
            return;
        }
        Toast.makeText(this, "ফাইল নামানো হচ্ছে…", Toast.LENGTH_SHORT).show();
        final String cookies = CookieManager.getInstance().getCookie(url);
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                if (cookies != null) c.setRequestProperty("Cookie", cookies);
                if (ua != null) c.setRequestProperty("User-Agent", ua);
                c.setConnectTimeout(20000); c.setReadTimeout(60000);
                InputStream is = c.getInputStream();
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
                while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                byte[] b = bo.toByteArray();
                String m = c.getContentType() != null ? c.getContentType() : mime;
                ui.post(() -> deliver(b, m, name));
            } catch (Exception e) {
                ui.post(() -> Toast.makeText(this, "ফাইল নামানো গেল না। \"📄 এই পাতাটা PDF করে রাখুন\" চাপুন।", Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    private void deliver(byte[] b, String mime, String name) {
        try {
            File out = new File(getCacheDir(), "fetch/dl_" + System.currentTimeMillis() + "_" + name.replaceAll("[^\\w.\\-가-힣]", "_"));
            //noinspection ResultOfMethodCallIgnored
            out.getParentFile().mkdirs();
            try (FileOutputStream fo = new FileOutputStream(out)) { fo.write(b); }
            deliverFile(out, mime, name);
        } catch (Exception e) { Toast.makeText(this, "ফাইল রাখা গেল না", Toast.LENGTH_LONG).show(); }
    }

    private void deliverFile(File f, String mime, String name) {
        if (delivered) return;
        String m = mime == null || mime.isEmpty() ? "application/pdf" : mime.split(";")[0].trim();
        new AlertDialog.Builder(this)
                .setTitle("কাগজ পাওয়া গেছে")
                .setMessage("\"" + name + "\" (" + (f.length() / 1024) + " KB)\n\nএটা কি আসল সনদ (শুধু তালিকা বা খালি পাতা নয়)? হলে \"আমার কাগজ\"-এ রাখুন।")
                .setPositiveButton("✓ রাখুন", (x, y) -> {
                    delivered = true;
                    Intent r = new Intent();
                    r.putExtra("path", f.getAbsolutePath()); r.putExtra("mime", m); r.putExtra("name", name);
                    setResult(RESULT_OK, r); finish();
                })
                .setNegativeButton("না, আবার চেষ্টা", (x, y) -> { if (auto && !revealed) { say("আবার খুঁজছি…"); schedule(1500); } })
                .show();
    }

    /* ================= HiKorea signup ================= */
    private void prepareSignup(String url) {
        boolean gen = getIntent().getBooleanExtra("genPw", true);
        if (gen) {
            spw = makePassword();
            showPassword(() -> web.loadUrl(url));
        } else {
            EditText e = new EditText(this);
            e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            e.setHint("ইংরেজি অক্ষর + সংখ্যা + চিহ্ন, ৯–১৫টা");
            new AlertDialog.Builder(this).setTitle("নতুন পাসওয়ার্ড লিখুন").setView(e).setCancelable(false)
                    .setPositiveButton("ঠিক আছে", (x, y) -> {
                        String p = e.getText().toString();
                        if (p.length() < 9) { Toast.makeText(this, "অন্তত ৯টা অক্ষর দিন", Toast.LENGTH_LONG).show(); prepareSignup(url); return; }
                        spw = p; web.loadUrl(url);
                    })
                    .setNegativeButton("বাতিল", (x, y) -> finish()).show();
        }
    }

    private static String makePassword() {
        SecureRandom r = new SecureRandom();
        String up = "ABCDEFGHJKLMNPQRSTUVWXYZ", lo = "abcdefghijkmnpqrstuvwxyz", di = "23456789", sp = "!@#$";
        StringBuilder b = new StringBuilder();
        b.append(up.charAt(r.nextInt(up.length())));
        for (int i = 0; i < 6; i++) b.append(lo.charAt(r.nextInt(lo.length())));
        b.append(sp.charAt(r.nextInt(sp.length())));
        for (int i = 0; i < 3; i++) b.append(di.charAt(r.nextInt(di.length())));
        return b.toString();
    }

    private void showPassword(Runnable then) {
        new AlertDialog.Builder(this)
                .setTitle("আপনার নতুন হাইকোরিয়া পাসওয়ার্ড")
                .setMessage("আইডি: " + sid + "\nপাসওয়ার্ড: " + spw + "\n\nকোথাও লিখে রাখুন। অ্যাপ এটা শুধু এই ফোনের তালাবদ্ধ জায়গায় রাখবে, কোথাও পাঠাবে না।")
                .setCancelable(false)
                .setPositiveButton("ঠিক আছে", (x, y) -> { if (then != null) then.run(); })
                .setNeutralButton("কপি", (x, y) -> {
                    ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("pw", spw));
                    Toast.makeText(this, "কপি হয়েছে", Toast.LENGTH_SHORT).show();
                    if (then != null) then.run();
                }).show();
    }

    private void fillCreds() {
        if (spw == null) return;
        String js = "(function(){var id=" + org.json.JSONObject.quote(sid) + ",pw=" + org.json.JSONObject.quote(spw) + ",n=0;"
                + "function docs(){var d=[document];Array.prototype.forEach.call(document.querySelectorAll('iframe'),function(f){try{if(f.contentDocument)d.push(f.contentDocument)}catch(e){}});return d}"
                + "function set(el,v){var p=Object.getPrototypeOf(el),s=Object.getOwnPropertyDescriptor(p,'value');if(s&&s.set)s.set.call(el,v);else el.value=v;"
                + "el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.style.background='#fff3c4';n++}"
                + "docs().forEach(function(d){Array.prototype.forEach.call(d.querySelectorAll('input'),function(i){if(i.disabled||i.readOnly||i.offsetParent===null)return;"
                + "var t=(i.type||'').toLowerCase(),k=((i.name||'')+' '+(i.id||'')+' '+(i.placeholder||'')+' '+(i.title||'')).toLowerCase();"
                + "if(t==='password'){set(i,pw);return}"
                + "if((t==='text'||t==='')&&/(^|[^a-z])(user_?id|mem_?id|login_?id|id)([^a-z]|$)|아이디/.test(k)&&!/mail|ymd|birth|tel|phone/.test(k)&&id)set(i,id)})});return n})()";
        activeWeb().evaluateJavascript(js, v -> { if (auto && !revealed) return; Toast.makeText(this, "0".equals(v) ? "এই পাতায় আইডি-পাসওয়ার্ডের ঘর নেই। আইডির পাতায় এসে আবার চাপুন।" : "✓ বসানো হয়েছে (হলুদ ঘর)। \"중복확인\" থাকলে নিজে চাপুন।", Toast.LENGTH_LONG).show(); });
    }

    private void finishSignup() {
        new AlertDialog.Builder(this)
                .setTitle("আইডি বানানো কি শেষ?")
                .setMessage("হাইকোরিয়া \"회원가입 완료\" (সদস্য হওয়া শেষ) দেখালে তবেই \"হ্যাঁ\" চাপুন। অ্যাপ তখন আইডি আর পাসওয়ার্ড ফোনে তালাবদ্ধ করে রাখবে, পরে নিজে লগইন করবে।")
                .setPositiveButton("হ্যাঁ, শেষ", (x, y) -> {
                    try { CredStore.save(this, sid, spw); } catch (Exception e) { Toast.makeText(this, "রাখা গেল না", Toast.LENGTH_LONG).show(); return; }
                    Intent r = new Intent(); r.putExtra("saved", true); r.putExtra("hint", CredStore.hint(this));
                    setResult(RESULT_OK, r); finish();
                })
                .setNegativeButton("না, এখনো না", (x, y) -> { if (auto && !revealed) stuck("আইডি বানানো এখনো শেষ হয়নি।"); })
                .show();
    }

    /* ================= web plumbing ================= */
    private boolean openExternal(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) {
                i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
                i.addCategory(Intent.CATEGORY_BROWSABLE); i.setComponent(null); i.setSelector(null);
                try { startActivity(i); return true; }
                catch (ActivityNotFoundException e) {
                    String fb = i.getStringExtra("browser_fallback_url");
                    if (fb != null) { activeWeb().loadUrl(fb); return true; }
                    if (i.getPackage() != null) { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + i.getPackage()))); return true; }
                    return false;
                }
            }
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            return true;
        } catch (Exception e) {
            Toast.makeText(this, "এই কাজের অ্যাপ ফোনে নেই", Toast.LENGTH_LONG).show();
            return true;
        }
    }

    private class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            String u = req.getUrl().toString();
            /* a few government pages still link to plain http, which Android refuses outright
               (ERR_CLEARTEXT_NOT_PERMITTED). Take the https address instead. */
            String up = httpToHttps(u);
            if (!up.equals(u)) { view.loadUrl(up); return true; }
            if (u.startsWith("http://") || u.startsWith("https://") || u.startsWith("about:") || u.startsWith("javascript:")) return false;
            return openExternal(u);
        }
        @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            try {
                if (req == null || !req.isForMainFrame() || view != activeWeb()) return;
                String d = err == null ? "" : String.valueOf(err.getDescription());
                logStep("সাইট লোড হলো না: " + d);
                history.put("page load failed on " + req.getUrl() + " — " + d);
                sendNote("সাইট লোড হলো না: " + d);
                if (auto && !revealed && !waiting) stuck("সাইটটি লোড হচ্ছে না। " + d);
            } catch (Exception ignored) { }
        }
        @Override public void onPageFinished(WebView view, String url) {
            view.evaluateJavascript(PRINT_HOOK, null);
            if (auto && !revealed && !waiting && view == activeWeb()) schedule(1500);
            if (view == activeWeb()) try { hostTv.setText(Uri.parse(url).getHost()); } catch (Exception ignored) { }
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public void onProgressChanged(WebView view, int p) {
            if (view == activeWeb()) { bar.setProgress(p); bar.setVisibility(p >= 100 ? View.INVISIBLE : View.VISIBLE); }
            if (p >= 60) view.evaluateJavascript(PRINT_HOOK, null);
        }
        @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean user, Message msg) {
            WebView child = newWeb();
            int at = apScroll != null ? holder.indexOfChild(apScroll) : holder.getChildCount();
            holder.addView(child, Math.max(0, at), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (auto) classifyPopup(child, 0); else stack.add(child);
            ((WebView.WebViewTransport) msg.obj).setWebView(child);
            msg.sendToTarget();
            return true;
        }
        @Override public void onCloseWindow(WebView w) { if (holder.indexOfChild(w) < 0) return; closeChild(w); if (auto && !revealed) schedule(800); }
        @Override public boolean onJsAlert(WebView view, String url, String message, android.webkit.JsResult result) {
            if (auto && !revealed) { result.confirm(); siteSaid(view, message, false, null, null); return true; }
            return super.onJsAlert(view, url, message, result);
        }
        @Override public boolean onJsConfirm(WebView view, String url, String message, android.webkit.JsResult result) {
            if (auto && !revealed) { siteSaid(view, message, true, result::confirm, result::cancel); return true; }
            return super.onJsConfirm(view, url, message, result);
        }
    }

    @Override protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        spw = null; token++;
        super.onDestroy();
    }
}
