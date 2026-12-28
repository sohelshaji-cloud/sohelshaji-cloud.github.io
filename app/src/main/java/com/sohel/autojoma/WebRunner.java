package com.sohel.autojoma;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Links taught inside the app ("engine":"web") run in the app's own page view, so they work with the
 * phone locked and the screen off. Each step must match exactly one thing on the page (same words, same
 * question); otherwise it stops and saves/submits nothing. Health or safety declaration pages are never
 * run without his tap: see {@link #DECL_JS}.
 */
public class WebRunner {
    static final String CHANNEL = "webauto";

    /**
     * Pages where a person declares their health or signs off a safety check stay on his own tap:
     * on a sick day nobody should be declared healthy without knowing. Found by the page's words,
     * while teaching and again before every run with no tap.
     */
    static final String DECL_JS = "(function(){var t=(document.body&&document.body.innerText)||'';"
            + "return /(발열|증상|체온|기침|설사|건강\\s*상태|지게차|안전\\s*점검|일상\\s*점검|health\\s*declaration|symptom|safety\\s*check)/i.test(t);})()";

    static final String DECL_MSG = "স্বাস্থ্য বা নিরাপত্তা ঘোষণার পেজ";

    /** His own site (GitHub Pages: static, it can't receive anything): his personal health pages there may run by themselves. */
    static boolean ownSite(String url) {
        try {
            String h = Uri.parse(url).getHost();
            return h != null && h.toLowerCase(Locale.US).equals("sohelshaji-cloud.github.io");
        } catch (Exception e) { return false; }
    }

    /**
     * Did he mark this link as his own site (🏠)? He chooses it per link when adding it, and can change it
     * under ⋯ আরও. Links saved before this choice existed: his github.io counts as his own.
     */
    static boolean own(JSONObject t) {
        if (t == null) return false;
        if (t.has("own")) return t.optBoolean("own", false);
        return ownSite(t.optString("url"));
    }

    static boolean declaration(JSONObject t) {
        return t != null && t.optBoolean("declaration", false) && !own(t);
    }

    static boolean isWeb(JSONObject t) { return t != null && "web".equals(t.optString("engine")); }

    /** May this link be submitted by itself (locked, no tap)? */
    static boolean autoAllowed(JSONObject t) {
        return isWeb(t) && !declaration(t) && t.optJSONArray("steps") != null && t.optJSONArray("steps").length() > 0;
    }

    static boolean autoOn(JSONObject t) { return autoAllowed(t) && t.optBoolean("auto", false); }

    // ------------------------------------------------------------------ page helpers (shared with teaching)

    /** The same words and question rules for teaching and for running, so they always agree. */
    static final String LIB =
            "window.__aj=window.__aj||(function(){"
            + "function clean(s){return (s||'').replace(/\\s+/g,' ').trim();}"
            + "function isField(e){var t=e.tagName;if(t=='TEXTAREA'||t=='SELECT')return true;if(t!='INPUT')return false;"
            + "var ty=(e.type||'text').toLowerCase();return ['checkbox','radio','button','submit','reset','image','hidden','file'].indexOf(ty)<0;}"
            + "function clickable(e){if(!e||e.nodeType!=1)return false;var t=e.tagName;"
            + "if(t=='BUTTON'||t=='A'||t=='LABEL'||t=='SUMMARY')return true;"
            + "if(t=='INPUT'&&!isField(e)&&(e.type||'').toLowerCase()!='hidden')return true;"
            + "if(e.getAttribute('role')=='button'||e.getAttribute('role')=='radio'||e.getAttribute('role')=='checkbox'||e.getAttribute('role')=='option'||e.hasAttribute('onclick'))return true;"
            + "try{if(getComputedStyle(e).cursor=='pointer'&&(!e.parentElement||getComputedStyle(e.parentElement).cursor!='pointer'))return true;}catch(x){}"
            + "return false;}"
            + "function visible(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0;}"
            + "function label(e){if(isField(e)){var l='';if(e.id){var lb=document.querySelector('label[for=\"'+e.id+'\"]');if(lb)l=lb.innerText;}"
            + "return clean(l||e.getAttribute('aria-label')||e.placeholder||e.name||e.id||e.tagName).slice(0,80);}"
            + "if(e.tagName=='INPUT')return clean(e.value||e.getAttribute('aria-label')||e.name||e.type).slice(0,80);"
            + "return clean(e.innerText||e.getAttribute('aria-label')||e.title||e.alt||'').slice(0,80);}"
            + "function ctx(e){var own=label(e);var p=e.parentElement;for(var i=0;i<7&&p&&p!=document.body;i++){"
            + "var c=[].slice.call(p.querySelectorAll('h1,h2,h3,h4,h5,h6,p,legend,label,span,div,td,th,dt,strong,b')).filter(function(x){"
            + "return !x.contains(e)&&!e.contains(x)&&!clickable(x)&&!x.querySelector('button,input,select,textarea,a')&&clean(x.innerText).length>1;});"
            + "if(c.length){return clean(c[0].innerText).slice(0,80);}p=p.parentElement;}return '';}"
            + "function kind(e){return isField(e)?(e.tagName=='SELECT'?'select':'text'):'click';}"
            + "function all(k){return [].slice.call(document.querySelectorAll('*')).filter(function(e){"
            + "return (k=='click'?clickable(e)&&!isField(e):isField(e)&&kind(e)==k)&&visible(e);});}"
            + "function desc(e){var k=kind(e),t=label(e),c=ctx(e);var m=all(k).filter(function(x){return label(x)==t&&ctx(x)==c;});"
            + "return {k:k,text:t,ctx:c,occ:Math.max(0,m.indexOf(e)),total:m.length,tag:e.tagName};}"
            + "function find(s){var m=all(s.k).filter(function(x){return label(x)==s.text&&ctx(x)==s.ctx;});"
            + "if(m.length==0)return {err:'notfound'};if(m.length==1)return {el:m[0]};"
            + "if(m.length==s.total&&s.occ<m.length)return {el:m[s.occ]};return {err:'ambiguous',n:m.length};}"
            + "function setVal(e,v){var pr=e.tagName=='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;"
            + "var d=Object.getOwnPropertyDescriptor(pr,'value');if(d&&d.set)d.set.call(e,v);else e.value=v;"
            + "e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}"
            + "function act(s){var f=find(s);if(f.err)return f.err+(f.n?':'+f.n:'');var e=f.el;"
            + "try{e.scrollIntoView({block:'center'});}catch(x){}"
            + "if(s.k=='text'){setVal(e,s.value||'');return 'ok';}"
            + "if(s.k=='select'){var o=[].slice.call(e.options).filter(function(o){return clean(o.text)==s.value;});"
            + "if(o.length!=1)return 'nooption';e.value=o[0].value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 'ok';}"
            + "e.click();return 'ok';}"
            + "return {clean:clean,clickable:clickable,isField:isField,label:label,ctx:ctx,kind:kind,desc:desc,find:find,act:act};"
            + "})();";

    static String jsAct(JSONObject step) { return LIB + "window.__aj.act(" + step.toString() + ")"; }

    // ------------------------------------------------------------------ running

    interface Done { void done(boolean ok, String msg); }

    static final String[] REFUSE = {"서명", "답해", "선택해", "입력해", "필수", "오류", "실패", "required", "error", "failed", "ভুল", "হয়নি"};

    /**
     * Runs the taught steps in the given page view (or a hidden one when w is null).
     * stopBeforeSubmit: fill everything and leave the submit button to him.
     */
    static void run(Context c, JSONObject t, WebView given, boolean stopBeforeSubmit, Done done) {
        run(c, t, given, stopBeforeSubmit, false, done);
    }

    static void run(Context c, JSONObject t, WebView given, boolean stopBeforeSubmit, boolean noTap, Done done) {
        Handler h = new Handler(Looper.getMainLooper());
        h.post(() -> {
            final WebView w = given != null ? given : new WebView(c.getApplicationContext());
            Report.setup(c, w);
            final JSONArray steps = t.optJSONArray("steps");
            final List<String> alerts = new ArrayList<>();
            final boolean[] fin = {false}, submitting = {false}, started = {false};
            final int[] idx = {0};
            final long[] stepStart = {0};
            final Runnable[] timeout = new Runnable[1];
            Done once = (ok, msg) -> {
                if (fin[0]) return;
                fin[0] = true;
                h.removeCallbacksAndMessages(null);
                if (given == null) { try { w.stopLoading(); w.destroy(); } catch (Exception ignored) {} }
                Log.i("AJ", "web run " + t.optString("id") + ": " + ok + " " + msg);
                done.done(ok, msg);
            };
            timeout[0] = () -> once.done(false, "অনেক সময় লাগছে, পেজ সাড়া দিচ্ছে না (ইন্টারনেট?)");
            h.postDelayed(timeout[0], 90_000);

            w.setWebChromeClient(new WebChromeClient() {
                @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) {
                    alerts.add(m == null ? "" : m);
                    r.confirm();
                    if (!submitting[0]) h.post(() -> once.done(false, "পেজ অপ্রত্যাশিত বার্তা দিল: " + m));
                    return true;
                }
                @Override public boolean onJsConfirm(WebView v, String u, String m, JsResult r) {
                    if (submitting[0] && !stopBeforeSubmit) { alerts.add(m == null ? "" : m); r.confirm(); return true; }
                    r.cancel();
                    h.post(() -> once.done(false, "পেজ অপ্রত্যাশিত প্রশ্ন করল: " + m));
                    return true;
                }
            });

            final Runnable[] next = new Runnable[1];
            next[0] = () -> {
                if (fin[0]) return;
                if (steps == null || idx[0] >= steps.length()) {
                    if (stopBeforeSubmit) { once.done(true, "সব ভরা হয়েছে"); return; }
                    h.postDelayed(() -> {
                        for (String a : alerts) for (String bad : REFUSE)
                            if (a.contains(bad) && !a.contains("완료") && !a.contains("সেভ হয়েছে")) {
                                once.done(false, "পেজ জমা নেয়নি: " + a); return;
                            }
                        once.done(true, alerts.isEmpty() ? "জমা হয়েছে" : "জমা হয়েছে · " + alerts.get(alerts.size() - 1));
                    }, 3500);
                    return;
                }
                JSONObject s = steps.optJSONObject(idx[0]);
                if (s.optBoolean("submit") && stopBeforeSubmit) { once.done(true, "সব ভরা হয়েছে, জমা বাটন আপনি চাপুন"); return; }
                if (s.optBoolean("submit")) submitting[0] = true;
                if (stepStart[0] == 0) stepStart[0] = System.currentTimeMillis();
                w.evaluateJavascript(noTap ? DECL_JS : "false", isDecl -> {
                if (fin[0]) return;
                if ("true".equals(isDecl)) { once.done(false, DECL_MSG); return; }
                w.evaluateJavascript(jsAct(s), res -> {
                    String r = res == null ? "" : res.replace("\"", "");
                    if ("ok".equals(r)) {
                        idx[0]++;
                        stepStart[0] = 0;
                        h.postDelayed(next[0], s.optBoolean("submit") ? 300 : 450);
                    } else if (r.startsWith("ambiguous")) {
                        once.done(false, "ধাপ " + Bn.num(idx[0] + 1) + " (" + show(s) + ") পেজে একাধিক জায়গায় মিলেছে — অ্যাপ অনুমান করে চাপবে না");
                    } else if (r.equals("nooption")) {
                        once.done(false, "ধাপ " + Bn.num(idx[0] + 1) + "-এ \"" + s.optString("value") + "\" বাছাই আর নেই");
                    } else if (System.currentTimeMillis() - stepStart[0] < 15_000) {
                        h.postDelayed(next[0], 700); // the next page may still be loading
                    } else {
                        once.done(false, "ধাপ " + Bn.num(idx[0] + 1) + " (" + show(s) + ") পেজে পাওয়া যায়নি");
                    }
                });
                });
            };

            w.setWebViewClient(new WebViewClient() {
                @Override public void onPageFinished(WebView v, String u) {
                    if (started[0] || fin[0]) return;
                    started[0] = true;
                    h.postDelayed(next[0], 800);
                }
                @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError e) {
                    if (req.isForMainFrame() && !started[0]) once.done(false, "পেজ খোলেনি (ইন্টারনেট নেই?)");
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                    String s = req.getUrl().getScheme();
                    return !("http".equals(s) || "https".equals(s)); // stay inside; ignore app links
                }
                @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                    // the page's engine was closed by Android (low memory): stop cleanly instead of closing the whole app
                    if (given != null) {
                        try { ((android.view.ViewGroup) v.getParent()).removeView(v); } catch (Exception ignored) {}
                        try { v.destroy(); } catch (Exception ignored) {}
                    }
                    once.done(false, "পেজটা মাঝপথে বন্ধ হয়ে গেল (ফোনের মেমরি কম?) — কিছু জমা হয়নি");
                    return true;
                }
            });
            String url = t.optString("url");
            w.loadUrl(url);
        });
    }

    /** One step in his words. */
    static String show(JSONObject s) {
        String ctx = s.optString("ctx");
        String what;
        switch (s.optString("k")) {
            case "text": what = "লিখবে: \"" + s.optString("value") + "\" → " + Bn.both(s.optString("text")); break;
            case "select": what = "বাছবে: " + Bn.both(s.optString("value")) + " (" + Bn.both(s.optString("text")) + ")"; break;
            default: what = (s.optBoolean("submit") ? "জমা বাটন: " : "চাপবে: ") + Bn.both(s.optString("text"));
        }
        if (!ctx.isEmpty() && !s.optBoolean("submit")) what += "\n    প্রশ্ন: " + Bn.both(ctx);
        return what;
    }

    // ------------------------------------------------------------------ by itself, and telling him

    /** Submit with no tap (alarm or "এখন জমা"). Saves the time and posts the result. */
    static void submit(Context c, JSONObject t, String why, Runnable after) {
        if (!isWeb(t)) { if (after != null) after.run(); return; }
        boolean noTap = "alarm".equals(why) && !own(t);
        run(c, t, null, false, noTap, (ok, msg) -> {
            if (!ok && DECL_MSG.equals(msg) && !own(t)) {
                // a declaration page: never without his tap. Remember it and ask for the tap as usual.
                try {
                    JSONObject cur = Store.get(c, t.optString("id"));
                    if (cur != null) { cur.put("declaration", true); cur.put("auto", false); Store.put(c, cur); }
                } catch (Exception ignored) {}
                Log.i("AJ", "declaration page, tap only: " + t.optString("id"));
                AlarmReceiver.notify(c, t);
                if (after != null) after.run();
                return;
            }
            try {
                JSONObject cur = Store.get(c, t.optString("id"));
                if (cur != null) { cur.put(ok ? "okAt" : "failAt", System.currentTimeMillis()); cur.put("lastMsg", msg); Store.put(c, cur); }
            } catch (Exception ignored) {}
            notifyResult(c, t, ok, msg);
            if (after != null) after.run();
        });
    }

    static void notifyResult(Context c, JSONObject t, boolean ok, String msg) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26)
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "নিজে নিজে জমা", NotificationManager.IMPORTANCE_DEFAULT));
        String time = new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
        String name = t.optString("name");
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 9100, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title = ok ? "✅ " + name + " জমা হয়েছে " + Bn.digits(time) : "⚠ " + name + " জমা হয়নি";
        String body = ok ? msg : msg + "\nকিছু জমা হয়নি — অ্যাপ খুলে দেখুন।";
        Notification.Builder pub = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        pub.setSmallIcon(ok ? android.R.drawable.checkbox_on_background : android.R.drawable.stat_notify_error).setContentTitle(title);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(ok ? android.R.drawable.checkbox_on_background : android.R.drawable.stat_notify_error)
                .setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(pub.build())
                .setContentIntent(pi).setAutoCancel(true);
        nm.notify(9000 + Math.abs(t.optString("id").hashCode() % 900), b.build());
    }
}
