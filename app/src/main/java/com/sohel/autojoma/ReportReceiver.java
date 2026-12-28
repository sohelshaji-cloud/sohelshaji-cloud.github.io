package com.sohel.autojoma;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

/** At the chosen time: saves the personal report by itself, even with the phone locked. */
public class ReportReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Report.schedule(c); // tomorrow
        if (!Report.enabled(c)) return;
        final PendingResult pr = goAsync();
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        final PowerManager.WakeLock wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "autojoma:report");
        wl.acquire(55_000);
        // let the broadcast go within 40 seconds: a longer hold makes Android close the app (and the helper with it)
        final boolean[] let = {false};
        Runnable release = () -> { if (!let[0]) { let[0] = true; try { pr.finish(); } catch (Exception ignored) {} } };
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(release, 40_000);
        Report.save(c, "alarm", r -> {
            try { if (wl.isHeld()) wl.release(); } catch (Exception ignored) {}
            release.run();
        });
    }
}
