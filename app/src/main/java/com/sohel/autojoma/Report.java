package com.sohel.autojoma;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Sohel's own personal report page (it saves only on his phone and sends nothing anywhere).
 * Only this page may be saved with no tap: the app opens it inside itself (no Chrome, so it works
 * while the phone is locked), gives the answers he chose once, presses "রিপোর্ট সেভ করুন" and tells him.
 * If the page's questions or buttons don't match exactly, it saves nothing and says so.
 */
public class Report {
    static final String URL = "https://sohelshaji-cloud.github.io/practice/my-report.html";
    static final String CHANNEL = "myreport";
    static final int NOTE_ID = 8101;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("myreport", Context.MODE_PRIVATE); }

    static boolean debuggable(Context c) {
        return (c.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    /** Only his own report page; never the company links. A debug build may also use the local test copy. */
    static String url(Context c) {
        String u = sp(c).getString("url", URL);
        if (URL.equals(u)) return u;
        if (debuggable(c) && u.startsWith("http://localhost:") && u.endsWith("/practice/my-report.html")) return u;
        return URL;
    }

    static boolean enabled(Context c) { return sp(c).getBoolean("enabled", false); }
    static int hour(Context c) { return sp(c).getInt("hour", 21); }
    static int minute(Context c) { return sp(c).getInt("minute", 0); }

    static JSONArray answers(Context c) {
        try { return new JSONArray(sp(c).getString("answers", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    static boolean savedToday(Context c) { return today().equals(sp(c).getString("okDate", "")); }

    // ---------------------------------------------------------------- schedule

    private static PendingIntent alarmPi(Context c) {
        Intent i = new Intent(c, ReportReceiver.class);
        return PendingIntent.getBroadcast(c, NOTE_ID, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static long nextTime(Context c) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour(c));
        cal.set(Calendar.MINUTE, minute(c));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000) cal.add(Calendar.DAY_OF_YEAR, 1);
        return cal.getTimeInMillis();
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(alarmPi(c));
        if (!enabled(c) || answers(c).length() == 0) return;
        long when = nextTime(c);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, alarmPi(c));
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, alarmPi(c));
        Log.i("AJ", "report scheduled at " + new Date(when));
    }

    // ---------------------------------------------------------------- the page

    interface Done { void done(JSONObject r); }

    /** Reads the questions on the page, presses nothing that saves. */
    static final String JS_READ =
            "(function(){try{"
            + "if(document.title.indexOf('ব্যক্তিগত রিপোর্ট')<0)return JSON.stringify({ok:false,err:'এটা আপনার রিপোর্টের পেজ নয়'});"
            + "var go=[].slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim().indexOf('শুরু করুন')==0;});"
            + "if(!document.querySelector('.item')){if(go.length!=1)return JSON.stringify({ok:false,err:'\"শুরু করুন\" বোতাম পাওয়া যায়নি'});go[0].click();}"
            + "var qs=[].slice.call(document.querySelectorAll('.item')).map(function(it){var p=it.querySelector('p');return p?p.textContent.replace(/^[০-৯0-9]+\\.\\s*/,'').trim():'';});"
            + "return JSON.stringify({ok:qs.length>0,questions:qs,err:qs.length?'':'প্রশ্ন পাওয়া যায়নি'});"
            + "}catch(e){return JSON.stringify({ok:false,err:''+e});}})()";

    /** Gives the chosen answers, presses "রিপোর্ট সেভ করুন", reads the result. Stops if anything doesn't match. */
    static String jsSave(JSONArray ans) {
        return "(function(ANS){try{"
                + "if(document.title.indexOf('ব্যক্তিগত রিপোর্ট')<0)return JSON.stringify({ok:false,err:'এটা আপনার রিপোর্টের পেজ নয়'});"
                + "function btn(t){return [].slice.call(document.querySelectorAll('button')).filter(function(b){return b.textContent.trim().indexOf(t)==0;});}"
                + "if(!document.querySelector('.item')){var go=btn('শুরু করুন');if(go.length!=1)return JSON.stringify({ok:false,err:'\"শুরু করুন\" বোতাম পাওয়া যায়নি'});go[0].click();}"
                + "var items=[].slice.call(document.querySelectorAll('.item'));"
                + "if(items.length!=ANS.length)return JSON.stringify({ok:false,err:'পেজে প্রশ্ন '+items.length+'টা, অ্যাপে '+ANS.length+'টা — প্রশ্ন বদলেছে'});"
                + "for(var i=0;i<items.length;i++){var p=items[i].querySelector('p');var q=p?p.textContent.replace(/^[০-৯0-9]+\\.\\s*/,'').trim():'';"
                + "if(q!=ANS[i].q)return JSON.stringify({ok:false,err:'প্রশ্ন '+(i+1)+' মেলেনি: পেজে \"'+q+'\"'});"
                + "var want=ANS[i].yes?'হ্যাঁ':'না';"
                + "var o=[].slice.call(items[i].querySelectorAll('.opt')).filter(function(x){return x.textContent.trim().indexOf(want)==0;});"
                + "if(o.length!=1)return JSON.stringify({ok:false,err:'প্রশ্ন '+(i+1)+'-এ \"'+want+'\" বোতাম মেলেনি'});"
                + "o[0].click();}"
                + "var sv=btn('রিপোর্ট সেভ করুন');if(sv.length!=1)return JSON.stringify({ok:false,err:'\"রিপোর্ট সেভ করুন\" বোতাম পাওয়া যায়নি'});"
                + "sv[0].click();"
                + "var okEl=document.querySelector('.ok');"
                + "if(!okEl||okEl.textContent.indexOf('সেভ হয়েছে')<0)return JSON.stringify({ok:false,err:'পেজ সেভ হওয়ার কথা দেখায়নি'});"
                + "var sc=document.querySelector('.score');var h=document.querySelector('.hist');"
                + "return JSON.stringify({ok:true,score:sc?sc.textContent.trim():'',text:h?h.textContent:''});"
                + "}catch(e){return JSON.stringify({ok:false,err:''+e});}})(" + ans.toString() + ")";
    }

    static final String JS_LOG = "(function(){try{return localStorage.getItem('my-report-log')||'[]';}catch(e){return 'ERR '+e;}})()";

    private static boolean online(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        } catch (Exception e) { return true; }
    }

    @SuppressLint("SetJavaScriptEnabled")
    static void setup(Context c, WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        // no network (or the phone sleeping)? the page is small and kept from the last visit
        s.setCacheMode(online(c) ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
    }

    /** Opens the page inside the app (no screen needed) and runs one script on it. */
    static void runJs(Context c, String js, Done done) {
        Handler h = new Handler(Looper.getMainLooper());
        h.post(() -> {
            final WebView w = new WebView(c.getApplicationContext());
            setup(c, w);
            final boolean[] fin = {false};
            final Runnable[] timeout = new Runnable[1];
            Done once = r -> {
                if (fin[0]) return;
                fin[0] = true;
                h.removeCallbacks(timeout[0]);
                try { w.stopLoading(); w.destroy(); } catch (Exception ignored) {}
                done.done(r);
            };
            timeout[0] = () -> once.done(err("পেজ খুলতে দেরি হচ্ছে (ইন্টারনেট?)"));
            h.postDelayed(timeout[0], 40000);
            w.setWebViewClient(new WebViewClient() {
                boolean ran = false;
                @Override public void onPageFinished(WebView v, String u) {
                    if (ran || fin[0]) return;
                    ran = true;
                    h.postDelayed(() -> v.evaluateJavascript(js, res -> {
                        try {
                            String s = res;
                            if (s != null && s.startsWith("\"")) s = new JSONArray("[" + s + "]").getString(0);
                            once.done(s != null && s.startsWith("{") ? new JSONObject(s)
                                    : new JSONObject().put("ok", true).put("raw", s));
                        } catch (Exception e) { once.done(err("পেজের উত্তর পড়া যায়নি")); }
                    }), 800);
                }
                @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError e) {
                    if (req.isForMainFrame()) once.done(err("পেজ খোলেনি (ইন্টারনেট নেই?)"));
                }
                @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                    once.done(err("পেজটা মাঝপথে বন্ধ হয়ে গেল (ফোনের মেমরি কম?)"));
                    return true; // don't let it close the whole app
                }
            });
            w.loadUrl(url(c));
        });
    }

    static JSONObject err(String m) {
        try { return new JSONObject().put("ok", false).put("err", m); } catch (Exception e) { return new JSONObject(); }
    }

    /** Reads the page's questions so he can choose the daily answers. */
    static void readQuestions(Context c, Done done) { runJs(c, JS_READ, done); }

    /** Saves today's report with the chosen answers and tells him how it went. */
    static void save(Context c, String why, Done done) {
        JSONArray ans = answers(c);
        if (ans.length() == 0) {
            JSONObject r = err("আগে অ্যাপে ৮টা উত্তর ঠিক করে দিন");
            finish(c, r, why);
            if (done != null) done.done(r);
            return;
        }
        Log.i("AJ", "report save (" + why + ")");
        runJs(c, jsSave(ans), r -> {
            finish(c, r, why);
            if (done != null) done.done(r);
        });
    }

    private static void finish(Context c, JSONObject r, String why) {
        String time = new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
        SharedPreferences.Editor e = sp(c).edit();
        if (r.optBoolean("ok")) {
            e.putString("okDate", today()).putString("okTime", time)
                    .putString("score", r.optString("score")).putString("text", r.optString("text"))
                    .putString("lastErr", "");
        } else {
            e.putString("lastErr", r.optString("err")).putString("errTime", today() + " " + time);
        }
        e.apply();
        Log.i("AJ", "report result (" + why + "): " + r);
        notifyResult(c, r, time);
    }

    // ---------------------------------------------------------------- notification

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "আমার রিপোর্ট", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("ব্যক্তিগত রিপোর্ট নিজে সেভ হলে জানায়");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    static void notifyResult(Context c, JSONObject r, String time) {
        ensureChannel(c);
        boolean ok = r.optBoolean("ok");
        Intent open = new Intent(c, ReportActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, 8102, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent edit = new Intent(c, ReportActivity.class).putExtra("page", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent editPi = PendingIntent.getActivity(c, 8103, edit, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        String title = ok ? "📒 আজকের রিপোর্ট সেভ হয়েছে · " + Bn.digits(r.optString("score").replace(" ", ""))
                : "⚠ আজকের রিপোর্ট সেভ হয়নি";
        String body = ok ? "সময় " + Bn.digits(time) + "। কিছু আলাদা হলে \"✏ বদলান\" চাপুন।"
                : r.optString("err") + "\nকিছুই সেভ হয়নি — অ্যাপ খুলে দেখুন।";
        Notification.Builder pub = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        pub.setSmallIcon(ok ? android.R.drawable.checkbox_on_background : android.R.drawable.stat_notify_error)
                .setContentTitle(ok ? "📒 আজকের রিপোর্ট সেভ হয়েছে" : "⚠ আজকের রিপোর্ট সেভ হয়নি");
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(ok ? android.R.drawable.checkbox_on_background : android.R.drawable.stat_notify_error)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                // the answers are private: the lock screen shows only that it was saved
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(pub.build())
                .setContentIntent(openPi)
                .setAutoCancel(true);
        if (ok) {
            b.addAction(new Notification.Action.Builder(null, "✏ বদলান", editPi).build());
            Intent share = Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, r.optString("text")), "রিপোর্ট পাঠান");
            share.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            b.addAction(new Notification.Action.Builder(null, "📤 পাঠান",
                    PendingIntent.getActivity(c, 8104, share, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
        } else {
            b.addAction(new Notification.Action.Builder(null, "অ্যাপ খুলুন", openPi).build());
        }
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(NOTE_ID, b.build());
    }

    static Intent whatsapp(String text) {
        return new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/?text=" + Uri.encode(text)));
    }
}
