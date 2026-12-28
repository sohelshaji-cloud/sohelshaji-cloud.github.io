package com.sohel.autojoma;

import android.app.KeyguardManager;
import android.content.Context;
import android.os.PowerManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * "📱 সময়ের পরে ফোন খুললেই নিজে জমা": a Chrome link with this switch is submitted in his own Chrome
 * the first time he unlocks the phone after its set time (or right at the time if the phone is in use).
 * Once a day. A health or safety declaration on someone else's site still only gets the one-tap notification.
 */
final class Unlock {
    private Unlock() {}

    static String today() { return new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date()); }

    static boolean due(JSONObject t) {
        if (t == null || WebRunner.isWeb(t) || !t.optBoolean("onUnlock", false)) return false;
        if (!t.optBoolean("enabled", true) || !t.optString("after").isEmpty()) return false;
        JSONArray st = t.optJSONArray("steps");
        if (st == null || st.length() == 0) return false;
        if (today().equals(t.optString("unlockDay"))) return false;               // already done or tried today
        long ok = t.optLong("okAt", 0);
        if (ok > 0 && new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date(ok)).equals(today())) return false;
        Calendar now = Calendar.getInstance(), at = Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY, t.optInt("hour", 6));
        at.set(Calendar.MINUTE, t.optInt("minute", 45));
        at.set(Calendar.SECOND, 0);
        return !now.before(at);
    }

    /** Phone in use and unlocked right now? */
    static boolean inUse(Context c) {
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
        return pm != null && pm.isInteractive() && km != null && !km.isKeyguardLocked();
    }

    static void onUnlocked(Context c) {
        JSONArray a = Store.load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (due(t) && !WebRunner.declaration(t)) { run(c, t); return; } // one at a time; the next goes when this one ends
        }
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (due(t)) run(c, t); // declarations on someone else's site: only the one-tap notification
        }
    }

    static void run(Context c, JSONObject t) {
        AjService busy = AjService.instance;
        if (!WebRunner.declaration(t) && busy != null && busy.busy()) return; // another link is running now; this one goes right after it
        try { t.put("unlockDay", today()); Store.put(c, t); } catch (Exception ignored) {}
        String id = t.optString("id");
        ((android.app.NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(id.hashCode());
        if (WebRunner.declaration(t)) { AlarmReceiver.notify(c, t); return; }
        AjService s = AjService.instance;
        if (s == null) { AlarmReceiver.notify(c, t); return; }
        android.util.Log.i("AJ", "unlock: submitting " + id);
        s.unlockRun = true;
        s.startFromNotification(id, "submit");
    }
}
