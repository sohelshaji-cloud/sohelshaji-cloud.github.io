package com.sohel.autojoma;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Sets one daily alarm per task. Alarms are re-set after each firing and after a reboot. */
public class Scheduler {

    public static void scheduleAll(Context c) {
        JSONArray a = Store.load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null) schedule(c, t);
        }
    }

    private static PendingIntent pi(Context c, String id) {
        Intent i = new Intent(c, AlarmReceiver.class).putExtra("id", id);
        return PendingIntent.getBroadcast(c, id.hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void cancel(Context c, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(pi(c, id));
    }

    public static long nextTime(JSONObject t) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, t.optInt("hour", 6));
        cal.set(Calendar.MINUTE, t.optInt("minute", 45));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000) cal.add(Calendar.DAY_OF_YEAR, 1);
        return cal.getTimeInMillis();
    }

    public static void schedule(Context c, JSONObject t) {
        String id = t.optString("id");
        cancel(c, id);
        if (!t.optString("after").isEmpty()) return; // runs right after another task
        if (!t.optBoolean("enabled", true) || t.optJSONArray("steps") == null
                || t.optJSONArray("steps").length() == 0) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long when = nextTime(t);
        PendingIntent p = pi(c, id);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
    }
}
