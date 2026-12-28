package com.sohel.autojoma;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * The Chrome helper (Accessibility) turning off by itself.
 * Android turns an accessibility helper OFF when its app is force-stopped (Samsung's "Auto optimize daily",
 * "Sleeping apps", or "Optimize now" in Device care) and stops it when the app crashes. The app can't turn it
 * back on by itself (only the person can), so it: avoids its own crashes, notices at once that the helper is off,
 * tells him with a one-tap way back, and shows the Samsung settings that stop it happening.
 */
final class A11yGuard {
    private A11yGuard() {}

    static final String CHANNEL = "helper";
    static final int NOTE_ID = 6100;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("a11y", Context.MODE_PRIVATE); }

    /** The helper just came on (service connected). */
    static void markOn(Context c) {
        sp(c).edit().putBoolean("wasOn", true).putLong("onAt", System.currentTimeMillis()).putString("offSeen", "").apply();
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(NOTE_ID);
        installCrashLog(c);
    }

    /** Was on before and is off now: something turned it off. */
    static boolean turnedOff(Context c) { return sp(c).getBoolean("wasOn", false) && !AjService.enabled(c); }

    /** Any link that needs the helper (taught in Chrome)? Links taught inside the app don't. */
    static boolean needed(Context c) {
        JSONArray a = Store.load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t == null || WebRunner.isWeb(t) || !t.optBoolean("enabled", true)) continue;
            JSONArray st = t.optJSONArray("steps");
            if (st != null && st.length() > 0) return true;
        }
        return false;
    }

    /** At every alarm and after a restart: if the helper is off, say so right away (once a day). */
    static void checkAtAlarm(Context c) {
        if (!turnedOff(c) || !needed(c)) return;
        String day = new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date());
        if (day.equals(sp(c).getString("offSeen", ""))) return;
        sp(c).edit().putString("offSeen", day).putLong("offAt", System.currentTimeMillis()).apply();
        Log.i("AJ", "helper found off");
        notifyOff(c);
    }

    static Intent settingsIntent(Context c) {
        // straight to this app's own switch where the phone supports it, else the Accessibility list
        Intent i = new Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                .putExtra(Intent.EXTRA_COMPONENT_NAME, new ComponentName(c, AjService.class).flattenToString())
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (i.resolveActivity(c.getPackageManager()) != null) return i;
        return new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static void notifyOff(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26)
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "সহায়ক বন্ধ হলে", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent pi = PendingIntent.getActivity(c, NOTE_ID, settingsIntent(c), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent app = PendingIntent.getActivity(c, NOTE_ID + 1, new Intent(c, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String body = "ফোন অ্যাপটাকে বন্ধ করে দিয়েছিল, তাই সহায়কও বন্ধ হয়ে গেছে। \"চালু করুন\" চেপে \"অটো জমা (Chrome সহায়ক)\" আবার চালু করুন।\n"
                + "যেন আর না হয়: অ্যাপ খুলে \"Samsung যেন বন্ধ না করে\" অংশটা একবার দেখুন।";
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.stat_notify_error)
                .setContentTitle("⚠ অটো জমার সহায়ক বন্ধ হয়ে গেছে")
                .setContentText("চালু না করলে আজ জমা হবে না — চালু করতে চাপুন")
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .addAction(new Notification.Action.Builder(null, "চালু করুন", pi).build())
                .addAction(new Notification.Action.Builder(null, "অ্যাপ খুলুন", app).build());
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
        nm.notify(NOTE_ID, b.build());
    }

    /** Write down the last crash (time and first line) so the app can show it; Android still closes the app. */
    static void installCrashLog(Context c) {
        final Context app = c.getApplicationContext();
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        if (prev instanceof Logger) return;
        Thread.setDefaultUncaughtExceptionHandler(new Logger(app, prev));
    }

    static final class Logger implements Thread.UncaughtExceptionHandler {
        final Context app; final Thread.UncaughtExceptionHandler prev;
        Logger(Context app, Thread.UncaughtExceptionHandler prev) { this.app = app; this.prev = prev; }
        @Override public void uncaughtException(Thread t, Throwable e) {
            try {
                StackTraceElement[] st = e.getStackTrace();
                String where = st.length > 0 ? st[0].getClassName().replace("com.sohel.autojoma.", "") + ":" + st[0].getLineNumber() : "";
                sp(app).edit().putLong("crashAt", System.currentTimeMillis())
                        .putString("crash", e.getClass().getSimpleName() + " " + where).commit();
            } catch (Throwable ignored) {}
            if (prev != null) prev.uncaughtException(t, e);
        }
    }
}
