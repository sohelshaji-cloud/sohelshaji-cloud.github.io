package com.sohel.autojoma;

import android.app.Activity;
import android.app.KeyguardManager;
import android.os.Build;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONObject;

/** Invisible step between a button / notification and the Chrome helper. */
public class Go extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        String id = getIntent().getStringExtra("id");
        String mode = getIntent().getStringExtra("mode");
        if (id != null) {
            ((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(id.hashCode());
        }
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        this.id = id; this.mode = mode;
        KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        locked = Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked();
        android.util.Log.i("AJ", "go: id=" + id + " mode=" + mode + " locked=" + locked);
        if (!locked) go(id, mode);
    }

    private String id, mode;
    private boolean locked, asked;

    @Override
    protected void onResume() {
        super.onResume();
        if (!locked || asked) return;
        asked = true;
        askUnlock();
    }

    private int unlockTries = 0;

    /** Tapped on the lock screen: ask for the fingerprint / PIN once, then carry on by itself. */
    private void askUnlock() {
        KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (km == null || !km.isKeyguardLocked()) { go(id, mode); return; }
        unlockTries++;
        km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override public void onDismissSucceeded() { android.util.Log.i("AJ", "go: unlocked"); go(id, mode); }
            @Override public void onDismissCancelled() { retryOrStop("cancelled"); }
            @Override public void onDismissError() { retryOrStop("error"); }
        });
    }

    private void retryOrStop(String why) {
        android.util.Log.i("AJ", "go: unlock " + why + " (try " + unlockTries + ")");
        // the screen may still be waking up; ask again a few times before giving up
        if (unlockTries < 4 && !isFinishing()) new Handler(Looper.getMainLooper()).postDelayed(this::askUnlock, 1200);
        else finish();
    }

    private void go(String id, String mode) {
        JSONObject t = id == null ? null : Store.get(this, id);
        if (WebRunner.isWeb(t)) {
            // taught inside the app: no Chrome and no helper permission needed
            if ("submit".equals(mode)) {
                Toast.makeText(this, "⏳ " + t.optString("name") + " জমা হচ্ছে…", Toast.LENGTH_SHORT).show();
                WebRunner.submit(getApplicationContext(), t, "tap", null);
            } else {
                startActivity(new Intent(this, RecordActivity.class).putExtra("id", id)
                        .putExtra("mode", "fill".equals(mode) ? "fill" : "teach").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            finish();
            return;
        }
        if ("teachweb".equals(mode)) {
            startActivity(new Intent(this, RecordActivity.class).putExtra("id", id).putExtra("mode", "teach").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        if (!AjService.enabled(this) || AjService.instance == null) {
            Toast.makeText(this, AjService.enabled(this)
                    ? "অটো জমার সহায়ক বন্ধ হয়ে আছে। Accessibility-তে একবার বন্ধ করে আবার চালু করুন।"
                    : "আগে \"অটো জমা\"-কে Chrome চালানোর অনুমতি দিন (Accessibility)", Toast.LENGTH_LONG).show();
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        if (getIntent().getBooleanExtra("notif", false)) AjService.instance.startFromNotification(id, mode == null ? "fill" : mode);
        else AjService.instance.start(id, mode == null ? "fill" : mode);
        new Handler(Looper.getMainLooper()).postDelayed(this::finish, 300);
    }
}
