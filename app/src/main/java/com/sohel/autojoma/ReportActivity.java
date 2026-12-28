package com.sohel.autojoma;

import android.app.Activity;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

/** "আমার রিপোর্ট": choose the daily answers and the time; the app then saves the report by itself. */
public class ReportActivity extends Activity {
    static final int ROSE = Color.rgb(156, 28, 79);
    static final int ROSE_LIGHT = Color.rgb(252, 236, 243);
    static final int INK = Color.rgb(34, 30, 33);
    static final int MUTED = Color.rgb(110, 100, 106);
    static final int OK = Color.rgb(18, 140, 75);

    private LinearLayout list;
    private boolean loading = false;
    private String loadErr = "";
    private WebView page;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(ROSE);
        if (getIntent().getBooleanExtra("page", false)) { showPage(); return; }
        showMain();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (i.getBooleanExtra("page", false)) showPage(); else showMain();
    }

    @Override
    public void onBackPressed() {
        if (page != null) { if (page.canGoBack()) page.goBack(); else showMain(); return; }
        super.onBackPressed();
    }

    // ---------------------------------------------------------------- main screen

    private void showMain() {
        if (page != null) { page.destroy(); page = null; }
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.rgb(248, 242, 245));
        sv.setFitsSystemWindows(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable hg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{ROSE, Color.rgb(196, 54, 110)});
        head.setBackground(hg);
        int p = Ui.dp(this, 20);
        head.setPadding(p, p, p, p);
        head.addView(t("📒 আমার রিপোর্ট", 28, Color.WHITE, true));
        head.addView(t("প্রতিদিন নিজে নিজে সেভ হয়, ফোন লক থাকলেও।\nশুধু আপনার ফোনে থাকে, কাউকে যায় না।", 15, Color.rgb(255, 224, 236), false));
        root.addView(head);

        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        int q = Ui.dp(this, 12);
        list.setPadding(q, q, q, q);
        root.addView(list);
        sv.addView(root);
        setContentView(sv);
        render();
        if (Report.answers(this).length() == 0 && !loading) fetchQuestions();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (list != null && page == null) render();
    }

    private TextView t(String s, int sp, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(s);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setLineSpacing(0, 1.12f);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        return v;
    }

    private LinearLayout box() {
        LinearLayout c = Ui.card(this);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(Ui.dp(this, 22));
        g.setStroke(Ui.dp(this, 1), Color.rgb(238, 222, 230));
        c.setBackground(g);
        c.setElevation(Ui.dp(this, 2));
        int p = Ui.dp(this, 16);
        c.setPadding(p, p, p, p);
        return c;
    }

    private Button wide(String s, int color) {
        Button b = Ui.button(this, s, color);
        b.setTextSize(17);
        b.setMinHeight(Ui.dp(this, 54));
        ((GradientDrawable) b.getBackground()).setCornerRadius(Ui.dp(this, 18));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, Ui.dp(this, 8), 0, 0);
        b.setLayoutParams(lp);
        return b;
    }

    private String timeText() {
        int h = Report.hour(this), m = Report.minute(this);
        String part = h < 5 ? "রাত" : h < 12 ? "সকাল" : h < 16 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
        int h12 = h % 12 == 0 ? 12 : h % 12;
        return part + " " + Bn.num(h12) + ":" + Bn.digits(Store.two(m));
    }

    private void render() {
        list.removeAllViews();
        SharedPreferences sp = Report.sp(this);
        JSONArray ans = Report.answers(this);

        // --- today
        LinearLayout st = box();
        if (Report.savedToday(this)) {
            st.addView(t("✅ আজকের রিপোর্ট সেভ হয়েছে", 20, OK, true));
            TextView score = t(Bn.digits(sp.getString("score", "")), 46, ROSE, true);
            score.setGravity(Gravity.CENTER);
            st.addView(score);
            st.addView(t("সময় " + Bn.digits(sp.getString("okTime", "")), 15, MUTED, false));
        } else if (Report.enabled(this) && ans.length() > 0) {
            st.addView(t("⏳ আজ " + timeText() + "-এ নিজে সেভ হবে", 20, INK, true));
            st.addView(t("ফোন লক বা পকেটে থাকলেও হবে। শেষে নোটিফিকেশনে জানাব।", 15, MUTED, false));
        } else {
            st.addView(t("⏸ নিজে সেভ এখন বন্ধ", 20, INK, true));
            st.addView(t(ans.length() == 0 ? "নিচে আগে প্রতিদিনের উত্তর ঠিক করুন, তারপর চালু করুন।"
                    : "নিচের সুইচটা চালু করলে প্রতিদিন নিজে সেভ হবে।", 15, MUTED, false));
        }
        String le = sp.getString("lastErr", "");
        if (!le.isEmpty()) {
            TextView e = t("⚠ শেষবার সেভ হয়নি (" + Bn.digits(sp.getString("errTime", "")) + "): " + le, 15, Ui.RED, false);
            e.setPadding(0, Ui.dp(this, 8), 0, 0);
            st.addView(e);
        }
        list.addView(st);

        // --- on/off and time
        LinearLayout on = box();
        Switch sw = new Switch(this);
        sw.setText("প্রতিদিন নিজে সেভ করুন\n(লক থাকলেও, কোনো ট্যাপ ছাড়া)");
        sw.setTextSize(17);
        sw.setTextColor(INK);
        sw.setChecked(Report.enabled(this));
        sw.setOnCheckedChangeListener((v, c) -> {
            if (c && Report.answers(this).length() == 0) {
                Toast.makeText(this, "আগে নিচে উত্তরগুলো ঠিক করুন", Toast.LENGTH_LONG).show();
                v.setChecked(false);
                return;
            }
            sp.edit().putBoolean("enabled", c).apply();
            Report.schedule(this);
            if (c) Toast.makeText(this, "প্রতিদিন " + timeText() + "-এ নিজে সেভ হবে", Toast.LENGTH_LONG).show();
            render();
        });
        on.addView(sw);
        Button time = wide("⏰ সময়: " + timeText(), Color.rgb(120, 70, 160));
        time.setOnClickListener(v -> new TimePickerDialog(this, (tp, hh, mm) -> {
            sp.edit().putInt("hour", hh).putInt("minute", mm).apply();
            Report.schedule(this);
            render();
        }, Report.hour(this), Report.minute(this), false).show());
        on.addView(time);
        list.addView(on);

        // --- daily answers
        LinearLayout qa = box();
        qa.addView(t("প্রতিদিন যে উত্তর যাবে", 20, INK, true));
        qa.addView(t("একবার ঠিক করে দিন। কোনো দিন আলাদা হলে \"✏ আজকেরটা বদলান\" চাপবেন।", 14, MUTED, false));
        if (loading) {
            qa.addView(t("\n⏳ পেজ থেকে প্রশ্ন আনা হচ্ছে…", 16, MUTED, false));
        } else if (ans.length() == 0) {
            qa.addView(t("\n" + (loadErr.isEmpty() ? "এখনো প্রশ্ন আনা হয়নি।" : "⚠ " + loadErr), 16, loadErr.isEmpty() ? MUTED : Ui.RED, false));
        }
        for (int i = 0; i < ans.length(); i++) {
            JSONObject a = ans.optJSONObject(i);
            final int idx = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setPadding(0, Ui.dp(this, 12), 0, 0);
            item.addView(t(Bn.num(i + 1) + ". " + a.optString("q"), 17, INK, false));
            LinearLayout row = Ui.row(this);
            row.addView(chip("হ্যাঁ ✓", a.optBoolean("yes"), OK, () -> setAnswer(idx, true)));
            row.addView(chip("না ✗", !a.optBoolean("yes"), Ui.RED, () -> setAnswer(idx, false)));
            item.addView(row);
            qa.addView(item);
        }
        Button again = wide(ans.length() == 0 ? "📥 পেজ থেকে প্রশ্ন আনুন" : "🔄 পেজের প্রশ্ন আবার মিলিয়ে নিন", Ui.GREY);
        again.setOnClickListener(v -> fetchQuestions());
        qa.addView(again);
        list.addView(qa);

        // --- do it now / look
        LinearLayout act = box();
        Button now = wide("💾 এখনই সেভ করুন", ROSE);
        now.setOnClickListener(v -> {
            now.setEnabled(false);
            now.setText("⏳ সেভ হচ্ছে…");
            Report.save(this, "button", r -> runOnUiThread(() -> {
                Toast.makeText(this, r.optBoolean("ok") ? "✅ সেভ হয়েছে" : "⚠ " + r.optString("err"), Toast.LENGTH_LONG).show();
                render();
            }));
        });
        if (ans.length() == 0) now.setEnabled(false);
        act.addView(now);
        Button look = wide("✏ আজকেরটা দেখুন / বদলান", Color.rgb(120, 70, 160));
        look.setOnClickListener(v -> showPage());
        act.addView(look);
        String text = sp.getString("text", "");
        if (Report.savedToday(this) && !text.isEmpty()) {
            Button wa = wide("📤 WhatsApp-এ পাঠান", Color.rgb(37, 160, 90));
            wa.setOnClickListener(v -> {
                try { startActivity(Report.whatsapp(text)); }
                catch (Exception e) { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "পাঠান")); }
            });
            act.addView(wa);
        }
        list.addView(act);

        // --- battery
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (!pm.isIgnoringBatteryOptimizations(getPackageName())) {
            LinearLayout bt = box();
            bt.addView(t("🔋 ঘুমন্ত ফোনেও যেন সময়মতো হয়", 18, INK, true));
            bt.addView(t("\"অ্যাপ তথ্য\" → Battery → \"Unrestricted / 제한 없음\" বাছুন। না করলে Samsung অনেক সময় দেরি করায়।", 15, INK, false));
            Button go = wide("অ্যাপ তথ্য খুলুন", Ui.BLUE);
            go.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName()))));
            bt.addView(go);
            list.addView(bt);
        }
        Ui.dumpButtons(list, "report");
    }

    private View chip(String s, boolean on, int color, Runnable r) {
        Button b = new Button(this);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(Ui.dp(this, 24));
        if (on) { g.setColor(color); b.setTextColor(Color.WHITE); }
        else { g.setColor(Color.WHITE); g.setStroke(Ui.dp(this, 2), Color.rgb(222, 210, 216)); b.setTextColor(MUTED); }
        b.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, Ui.dp(this, 48), 1);
        lp.setMargins(Ui.dp(this, 4), Ui.dp(this, 6), Ui.dp(this, 4), 0);
        b.setLayoutParams(lp);
        b.setOnClickListener(v -> r.run());
        return b;
    }

    private void setAnswer(int i, boolean yes) {
        try {
            JSONArray a = Report.answers(this);
            a.getJSONObject(i).put("yes", yes);
            Report.sp(this).edit().putString("answers", a.toString()).apply();
        } catch (Exception ignored) {}
        render();
    }

    /** Reads the page's questions; keeps the answer of a question that stayed the same, new ones start as হ্যাঁ. */
    private void fetchQuestions() {
        loading = true;
        loadErr = "";
        if (list != null) render();
        Report.readQuestions(this, r -> runOnUiThread(() -> {
            loading = false;
            if (!r.optBoolean("ok")) {
                loadErr = r.optString("err");
            } else {
                JSONArray old = Report.answers(this);
                JSONArray qs = r.optJSONArray("questions");
                JSONArray out = new JSONArray();
                int changed = 0;
                for (int i = 0; qs != null && i < qs.length(); i++) {
                    String q = qs.optString(i);
                    boolean yes = true, found = false;
                    for (int k = 0; k < old.length(); k++)
                        if (q.equals(old.optJSONObject(k).optString("q"))) { yes = old.optJSONObject(k).optBoolean("yes"); found = true; }
                    if (!found) changed++;
                    try { out.put(new JSONObject().put("q", q).put("yes", yes)); } catch (Exception ignored) {}
                }
                Report.sp(this).edit().putString("answers", out.toString()).apply();
                if (old.length() > 0)
                    Toast.makeText(this, changed == 0 && old.length() == out.length() ? "প্রশ্ন আগের মতোই আছে" : "প্রশ্ন বদলেছে, নতুনগুলো দেখে নিন", Toast.LENGTH_LONG).show();
                Report.schedule(this);
            }
            if (list != null && page == null) render();
        }));
    }

    // ---------------------------------------------------------------- the page itself

    private void showPage() {
        FrameLayout fl = new FrameLayout(this);
        fl.setFitsSystemWindows(true);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout bar = Ui.row(this);
        bar.setBackgroundColor(ROSE);
        int p = Ui.dp(this, 8);
        bar.setPadding(p, p, p, p);
        Button back = Ui.button(this, "← ফিরে যান", Color.rgb(120, 20, 60));
        back.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        back.setOnClickListener(v -> showMain());
        bar.addView(back);
        TextView title = t("  আমার রিপোর্ট (পেজ)", 17, Color.WHITE, true);
        bar.addView(title);
        col.addView(bar);
        page = new WebView(this);
        Report.setup(this, page);
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, android.webkit.WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u.toString().startsWith(Report.url(ReportActivity.this))) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true; // WhatsApp and other links open outside
            }
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                page = null;
                try { v.destroy(); } catch (Exception ignored) {}
                showMain();
                return true;
            }
        });
        col.addView(page, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        fl.addView(col);
        setContentView(fl);
        page.loadUrl(Report.url(this));
    }
}
