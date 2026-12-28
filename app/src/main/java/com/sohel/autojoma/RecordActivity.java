package com.sohel.autojoma;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Teaching a link inside the app: he answers the page the way he does every day, the app writes down each
 * tap, choice and text (never a password), and at the end he points at the submit button, which is NOT pressed.
 * Also "✏ দেখে বদলান": fills the taught answers and leaves the submit button to him.
 */
public class RecordActivity extends Activity {
    static RecordActivity instance;
    static final int ROSE = ReportActivity.ROSE;

    private WebView web;
    private TextView status, last;
    private LinearLayout buttons;
    private final List<JSONObject> steps = new ArrayList<>();
    private boolean submitMode = false, fill = false, declSeen = false;
    private JSONObject task;
    private final Handler h = new Handler(Looper.getMainLooper());

    /** Watches his taps; in "point at submit" mode the tap is caught and the page never sees it. */
    static final String REC = WebRunner.LIB
            + "if(!window.__ajrec){window.__ajrec=1;var A=window.__aj,lastT=0;"
            + "function target(e){for(var i=0;i<8&&e&&e!=document.body;i++){if(A.clickable(e)||A.isField(e))return e;e=e.parentElement;}return null;}"
            + "document.addEventListener('click',function(ev){var e=target(ev.target);if(!e)return;"
            + "if(A.isField(e)&&!window.__ajSubmit)return;"
            + "if(e.tagName=='INPUT'&&ev.target==e&&e.closest('label')&&Date.now()-lastT<400)return;"
            + "var now=Date.now();if(now-lastT<150&&!window.__ajSubmit)return;lastT=now;"
            + "var d=A.desc(e);if(A.isField(e))d.k='click';"
            + "if(window.__ajSubmit){ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();d.submit=true;window.__ajSubmit=false;}"
            + "AJREC.step(JSON.stringify(d));},true);"
            + "var onField=function(ev){var e=ev.target;if(!A.isField(e))return;if(ev.type=='input'&&e.tagName=='SELECT')return;"
            + "if((e.type||'').toLowerCase()=='password')return;"
            + "var d=A.desc(e);d.value=e.tagName=='SELECT'?A.clean(e.options[e.selectedIndex]?e.options[e.selectedIndex].text:''):e.value;"
            + "AJREC.step(JSON.stringify(d));};"
            + "document.addEventListener('change',onField,true);document.addEventListener('input',onField,true);"
            + "}";

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        instance = this;
        getWindow().setStatusBarColor(ROSE);
        task = Store.get(this, getIntent().getStringExtra("id"));
        if (task == null) { finish(); return; }
        fill = "fill".equals(getIntent().getStringExtra("mode"));

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setFitsSystemWindows(true);
        TextView head = new TextView(this);
        head.setText((fill ? "✏ দেখে বদলান: " : "🎓 শেখানো: ") + task.optString("name"));
        head.setTextColor(Color.WHITE);
        head.setTextSize(18);
        head.setTypeface(Typeface.DEFAULT_BOLD);
        head.setBackgroundColor(ROSE);
        int p = Ui.dp(this, 12);
        head.setPadding(p, p, p, p);
        col.addView(head);

        web = new WebView(this);
        Report.setup(this, web);
        col.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(p, p, p, p);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.rgb(255, 248, 251));
        g.setStroke(Ui.dp(this, 2), Color.rgb(240, 200, 218));
        panel.setBackground(g);
        status = new TextView(this);
        status.setTextSize(16);
        status.setTextColor(Color.rgb(40, 30, 35));
        status.setTypeface(Typeface.DEFAULT_BOLD);
        last = new TextView(this);
        last.setTextSize(14);
        last.setTextColor(Color.rgb(110, 100, 106));
        buttons = Ui.row(this);
        panel.addView(status);
        panel.addView(last);
        panel.addView(buttons);
        col.addView(panel);
        setContentView(col);

        if (fill) {
            status.setText("⏳ উত্তরগুলো ভরা হচ্ছে…");
            setButtons((Object) new Object[]{"✖ বন্ধ", Color.GRAY, (Runnable) this::finish});
            WebRunner.run(this, task, web, true, (ok, msg) -> runOnUiThread(() -> {
                status.setText(ok ? "✏ সব ভরা হয়েছে। দেখে নিন, দরকার হলে বদলান,\nতারপর পেজের জমা বাটন নিজে চাপুন।" : "⚠ " + msg);
                Ui.dumpButtons(panel, "fill");
            }));
            return;
        }

        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void step(String json) { runOnUiThread(() -> onStep(json)); }
        }, "AJREC");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) {
                Toast.makeText(RecordActivity.this, m, Toast.LENGTH_LONG).show();
                r.confirm();
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String u) {
                v.evaluateJavascript(REC + ";window.__ajSubmit=" + submitMode + ";", null);
                v.evaluateJavascript(WebRunner.DECL_JS, r -> { if ("true".equals(r)) declSeen = true; });
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                String s = req.getUrl().getScheme();
                return !("http".equals(s) || "https".equals(s));
            }
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                Toast.makeText(RecordActivity.this, "পেজটা বন্ধ হয়ে গেল, আবার শেখান", Toast.LENGTH_LONG).show();
                try { ((ViewGroup) v.getParent()).removeView(v); } catch (Exception ignored) {}
                try { v.destroy(); } catch (Exception ignored) {}
                web = null;
                finish();
                return true;
            }
        });
        web.loadUrl(task.optString("url"));
        refresh();
    }

    @Override
    protected void onDestroy() {
        if (instance == this) instance = null;
        if (web != null) { try { web.destroy(); } catch (Exception ignored) {} }
        super.onDestroy();
    }

    private void setButtons(Object... spec) {
        buttons.removeAllViews();
        for (Object o : spec) {
            Object[] a = (Object[]) o;
            Button b = Ui.button(this, (String) a[0], (Integer) a[1]);
            b.setTextSize(16);
            b.setMinHeight(Ui.dp(this, 52));
            ((GradientDrawable) b.getBackground()).setCornerRadius(Ui.dp(this, 16));
            Runnable r = (Runnable) a[2];
            b.setOnClickListener(v -> r.run());
            buttons.addView(b);
        }
    }

    private void onStep(String json) {
        try {
            JSONObject s = new JSONObject(json);
            Log.i("AJ", "rec step: " + s);
            if ("text".equals(s.optString("k")) || "select".equals(s.optString("k"))) {
                // the same box changed again: keep only the last answer
                for (int i = steps.size() - 1; i >= 0; i--) {
                    JSONObject o = steps.get(i);
                    if (o.optString("k").equals(s.optString("k")) && o.optString("text").equals(s.optString("text"))
                            && o.optString("ctx").equals(s.optString("ctx")) && o.optInt("occ") == s.optInt("occ")) { steps.remove(i); break; }
                }
            }
            steps.add(s);
            if (s.optBoolean("submit")) { submitMode = false; review(); }
        } catch (Exception e) { Log.e("AJ", "rec", e); }
        refresh();
    }

    private void refresh() {
        if (submitMode) {
            status.setText("🎯 এবার পেজের জমা বাটনটা চাপুন।\nজমা হবে না, অ্যাপ শুধু চিনে রাখবে।");
            status.setTextColor(Color.rgb(190, 90, 0));
            setButtons((Object) new Object[]{"বাতিল", Color.GRAY, (Runnable) () -> {
                submitMode = false;
                web.evaluateJavascript("window.__ajSubmit=false;", null);
                refresh();
            }});
        } else {
            status.setTextColor(Color.rgb(40, 30, 35));
            status.setText("যেমন প্রতিদিন উত্তর দেন, তেমন চাপুন বা লিখুন।\nলেখা হয়েছে: " + Bn.num(steps.size()) + "টি ধাপ");
            setButtons(new Object[]{"↩ শেষটা বাদ", Color.GRAY, (Runnable) () -> {
                        if (!steps.isEmpty()) steps.remove(steps.size() - 1);
                        refresh();
                    }},
                    new Object[]{"🎯 জমা বাটন দেখাব", ROSE, (Runnable) () -> {
                        submitMode = true;
                        web.evaluateJavascript("window.__ajSubmit=true;", null);
                        refresh();
                    }});
        }
        last.setText(steps.isEmpty() ? "পাসওয়ার্ড কখনো লেখা হয় না।" : "শেষ ধাপ: " + WebRunner.show(steps.get(steps.size() - 1)));
        Ui.dumpButtons((ViewGroup) buttons.getParent(), "rec");
    }

    private void review() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < steps.size(); i++) sb.append(Bn.num(i + 1)).append(". ").append(WebRunner.show(steps.get(i))).append("\n\n");
        ScrollView sv = new ScrollView(this);
        TextView tv = new TextView(this);
        tv.setText(sb.toString().trim());
        tv.setTextSize(16);
        tv.setTextColor(Color.rgb(40, 30, 35));
        int p = Ui.dp(this, 20);
        tv.setPadding(p, p / 2, p, 0);
        sv.addView(tv);
        new AlertDialog.Builder(this).setTitle("সব ঠিক আছে কি?").setView(sv).setCancelable(false)
                .setPositiveButton("💾 সেভ করুন", (d, w) -> save())
                .setNeutralButton("আরও ধাপ যোগ", (d, w) -> { steps.remove(steps.size() - 1); refresh(); })
                .setNegativeButton("আবার শুরু", (d, w) -> { steps.clear(); web.reload(); refresh(); })
                .show();
        Ui.dumpButtons(tv.getRootView(), "review");
    }

    private void save() {
        try {
            JSONArray a = new JSONArray();
            for (JSONObject s : steps) a.put(s);
            task.put("engine", "web");
            task.put("steps", a);
            task.put("after", "");
            task.put("enabled", true);
            Store.put(this, task);
            Scheduler.schedule(this, task);
        } catch (Exception ignored) {}
        if (!declSeen) web.evaluateJavascript(WebRunner.DECL_JS, r -> { if ("true".equals(r)) declSeen = true; afterSave(); });
        else afterSave();
    }

    private void afterSave() {
        if (WebRunner.own(task)) declSeen = false; // a link he marked as his own site (🏠)
        try { task.put("declaration", declSeen); if (declSeen) task.put("auto", false); Store.put(this, task); } catch (Exception ignored) {}
        if (declSeen) {
            Toast.makeText(this, "সেভ হয়েছে। এটা স্বাস্থ্য বা নিরাপত্তা ঘোষণার পেজ, তাই জমা হবে আপনার এক ট্যাপে।", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        new AlertDialog.Builder(this).setTitle("সেভ হয়েছে ✅")
                .setMessage("সময় হলে লক অবস্থায়, কোনো ট্যাপ ছাড়া নিজে জমা দেবে?\nনা দিলে আগের মতো নোটিফিকেশনে এক ট্যাপে জমা হবে।")
                .setPositiveButton("🔓 হ্যাঁ, নিজে জমা", (d, w) -> setAuto(true))
                .setNegativeButton("না, এক ট্যাপে", (d, w) -> setAuto(false))
                .setCancelable(false).show();
    }

    private void setAuto(boolean on) {
        try { task.put("auto", on); Store.put(this, task); Scheduler.schedule(this, task); } catch (Exception ignored) {}
        finish();
    }

    // ---------------------------------------------------------------- debug: where on screen is a thing?

    void debugFind(String text, int nth) {
        String js = WebRunner.LIB + "(function(){var T=" + JSONObject.quote(text) + ";var m=T.indexOf('css:')==0?[document.querySelector(T.substring(4))]:[].slice.call(document.querySelectorAll('*')).filter(function(e){"
                + "return (window.__aj.clickable(e)||window.__aj.isField(e))&&window.__aj.label(e)==T;});"
                + "var e=m[" + nth + "];if(!e)return 'none '+m.length;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();"
                + "return (r.left+r.width/2)+','+(r.top+r.height/2);})()";
        web.evaluateJavascript(js, res -> h.postDelayed(() -> web.evaluateJavascript(js, res2 -> {
            String r = res2 == null ? "" : res2.replace("\"", "");
            if (!r.contains(",")) { Log.i("AJ", "rec rect none " + r); return; }
            int[] loc = new int[2];
            web.getLocationOnScreen(loc);
            float d = getResources().getDisplayMetrics().density;
            String[] xy = r.split(",");
            int x = loc[0] + Math.round(Float.parseFloat(xy[0]) * d), y = loc[1] + Math.round(Float.parseFloat(xy[1]) * d);
            Log.i("AJ", "rec rect " + x + " " + y);
        }), 600));
    }
}
