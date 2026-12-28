package com.sohel.autojoma;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** At the set time: shows a notification. One tap on "জমা দিন" fills and submits. */
public class AlarmReceiver extends BroadcastReceiver {
    static final String CHANNEL = "daily";

    @Override
    public void onReceive(Context c, Intent intent) {
        String id = intent.getStringExtra("id");
        if (id == null) return;
        JSONObject t = Store.get(c, id);
        if (t == null) return;
        Scheduler.schedule(c, t); // tomorrow
        A11yGuard.checkAtAlarm(c);
        android.util.Log.i("AJ", "alarm: " + id + " day=" + t.optString("alarmDay") + " auto=" + WebRunner.autoOn(t));
        if (!t.optBoolean("enabled", true)) return;
        if (today().equals(t.optString("alarmDay"))) return; // an earlier alarm already took care of it today
        // Android may deliver alarms of the same minute several minutes apart while the phone sleeps,
        // so every link due now is handled together, right away, one after another.
        List<JSONObject> dueNow = new ArrayList<>();
        dueNow.add(t);
        JSONArray all = Store.load(c);
        for (int i = 0; i < all.length(); i++) {
            JSONObject o = all.optJSONObject(i);
            if (o == null || o.optString("id").equals(id)) continue;
            if (dueSoon(o)) dueNow.add(o);
        }
        List<JSONObject> webQueue = new ArrayList<>();
        boolean unlockWaiting = false;
        for (JSONObject o : dueNow) {
            try { o.put("alarmDay", today()); Store.put(c, o); } catch (Exception ignored) {}
            if (WebRunner.autoOn(o)) { webQueue.add(o); continue; }
            if (Unlock.due(o) && AjService.instance != null) { unlockWaiting = true; continue; }
            notify(c, o);
        }
        if (unlockWaiting && Unlock.inUse(c)) Unlock.onUnlocked(c); // phone in use: go now, one link after another
        if (!webQueue.isEmpty()) {
            final PendingResult pr = goAsync();
            final boolean[] let = {false};
            Runnable release = () -> { if (!let[0]) { let[0] = true; try { pr.finish(); } catch (Exception ignored) {} } };
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(release, 40_000);
            runWebQueue(c, webQueue, release);
        }
    }

    static String today() { return new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date()); }

    /** Another link whose set time is now (from 20 minutes ago to 2 minutes ahead) and not handled yet today. */
    static boolean dueSoon(JSONObject o) {
        if (!o.optBoolean("enabled", true) || !o.optString("after").isEmpty()) return false;
        JSONArray st = o.optJSONArray("steps");
        if (st == null || st.length() == 0) return false;
        if (today().equals(o.optString("alarmDay"))) return false;
        Calendar at = Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY, o.optInt("hour", 6));
        at.set(Calendar.MINUTE, o.optInt("minute", 45));
        at.set(Calendar.SECOND, 0);
        long d = System.currentTimeMillis() - at.getTimeInMillis();
        return d >= -2 * 60_000L && d <= 20 * 60_000L;
    }

    /**
     * Links that submit by themselves run one after another. The broadcast is let go within 40 seconds
     * (a longer hold makes Android close the whole app, and that also turns off the helper); the work
     * itself carries on under a wake lock.
     */
    static void runWebQueue(Context c, List<JSONObject> q, Runnable allDone) {
        android.os.PowerManager pm = (android.os.PowerManager) c.getSystemService(Context.POWER_SERVICE);
        final android.os.PowerManager.WakeLock wl = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "autojoma:web");
        wl.acquire(q.size() * 100_000L + 10_000L);
        final Context app = c.getApplicationContext();
        final int[] i = {0};
        final Runnable[] next = new Runnable[1];
        next[0] = () -> {
            if (i[0] >= q.size()) { try { if (wl.isHeld()) wl.release(); } catch (Exception ignored) {} allDone.run(); return; }
            JSONObject o = q.get(i[0]++);
            android.util.Log.i("AJ", "web queue: " + o.optString("id"));
            WebRunner.submit(app, o, "alarm", () -> new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(next[0], 500));
        };
        next[0].run();
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "প্রতিদিনের জমা",
                    NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("প্রতিদিনের ফর্ম জমার মনে করানো");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    static PendingIntent runIntent(Context c, String id, String mode) {
        Intent i = new Intent(c, Go.class)
                .putExtra("id", id).putExtra("mode", mode).putExtra("notif", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, (id + mode).hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static final String RESULT = "result";

    /** After a run that the notification started: tell how it went, also on the lock screen. */
    static void result(Context c, boolean ok, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(RESULT, "জমার ফলাফল", NotificationManager.IMPORTANCE_DEFAULT);
            nm.createNotificationChannel(ch);
        }
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, RESULT) : new Notification.Builder(c);
        b.setSmallIcon(ok ? android.R.drawable.checkbox_on_background : android.R.drawable.stat_notify_error)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, 7, new Intent(c, MainActivity.class),
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        nm.notify(ok ? 7001 : 7002, b.build());
    }

    static void notify(Context c, JSONObject t) {
        ensureChannel(c);
        String id = t.optString("id");
        String name = t.optString("name");
        JSONObject next = Store.nextAfter(c, id);
        boolean both = next != null && next.optJSONArray("steps") != null && next.optJSONArray("steps").length() > 0;
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.ic_menu_edit)
                .setContentTitle(name + " — আজকের জমা")
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentText(both
                        ? "সব ঠিক থাকলে \"জমা দিন\" চাপুন — দুটো লিংকই জমা হবে।"
                        : "আজ সব ঠিক থাকলে \"জমা দিন\" চাপুন — Chrome-এ সব ভরে জমা হবে।")
                .setStyle(new Notification.BigTextStyle().bigText(
                        (both ? "সব ঠিক থাকলে \"জমা দিন\" চাপুন। লক থাকলে আঙুলের ছাপ বা PIN দিন, তারপর ফোন রেখে দিন।\n"
                                + "অ্যাপ " + name + " আর " + next.optString("name") + " দুটোই জমা দিয়ে আপনাকে জানাবে।\n"
                              : "আজ সব ঠিক থাকলে \"জমা দিন\" চাপুন — অ্যাপ আপনার Chrome-এ সব ভরে জমা দেবে।\n")
                                + "অসুস্থ বা কিছু আলাদা হলে \"দেখে বদলান\" চাপুন।"))
                .setContentIntent(runIntent(c, id, "fill"))
                .setAutoCancel(true)
                .addAction(new Notification.Action.Builder(null, "✅ জমা দিন", runIntent(c, id, "submit")).build())
                .addAction(new Notification.Action.Builder(null, "✏️ দেখে বদলান", runIntent(c, id, "fill")).build());
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.notify(id.hashCode(), b.build());
    }
}
