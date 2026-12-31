package com.sohel.autojoma;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

/** Test builds only (debuggable): lets the emulator test script drive and inspect the app. Never in the Play release. */
class Debug {
    static void register(AjService s) {
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                String cmd = i.getStringExtra("cmd");
                String id = i.getStringExtra("id");
                try {
                    if ("dump".equals(cmd)) s.dumpPage();
                    else if ("run".equals(cmd)) s.start(id, i.getStringExtra("mode"));
                    else if ("qrfile".equals(cmd)) { // read a QR picture copied into the app's own folder
                        java.io.File f = new java.io.File(c.getFilesDir(), i.getStringExtra("file"));
                        QrScan.fromImage(c, android.net.Uri.fromFile(f), (link, err) -> Log.i("AJ", "qr image: " + link + " / " + err));
                    }
                    else if ("store".equals(cmd)) {
                        if (id == null || id.isEmpty()) Log.i("AJSTORE", Store.load(c).toString());
                        else { // one link, short (a long line is cut by the log): its switch and each step's kind
                            JSONObject t = Store.get(c, id);
                            org.json.JSONArray st = t == null ? new org.json.JSONArray() : t.optJSONArray("steps");
                            org.json.JSONArray small = new org.json.JSONArray();
                            for (int k = 0; st != null && k < st.length(); k++) {
                                JSONObject s = st.optJSONObject(k);
                                small.put(new JSONObject().put("k", s.optString("k")).put("submit", s.optBoolean("submit")));
                            }
                            Log.i("AJSTORE", new JSONObject().put("id", id).put("auto", t != null && t.optBoolean("auto")).put("steps", small).toString());
                        }
                    }
                    else if ("notify".equals(cmd)) AlarmReceiver.notify(c, Store.get(c, id));
                    else if ("set".equals(cmd)) {
                        JSONObject t = Store.get(c, id);
                        t.put("hour", i.getIntExtra("hour", 6));
                        t.put("minute", i.getIntExtra("minute", 45));
                        t.put("enabled", true);
                        Store.put(c, t);
                        Scheduler.schedule(c, t);
                        Log.i("AJ", "scheduled " + id + " at " + Scheduler.nextTime(t));
                    } else if ("corrupt".equals(cmd)) {
                        JSONObject t = Store.get(c, id);
                        JSONArray st = t.getJSONArray("steps");
                        for (int k = 0; k < st.length(); k++) {
                            JSONObject o = st.getJSONObject(k);
                            if (o.has("q")) { o.put("text", "없는버튼"); o.put("ctx", "없는 질문"); break; }
                        }
                        Store.put(c, t);
                        Log.i("AJ", "corrupted " + id);
                    } else if ("reporturl".equals(cmd)) {
                        Report.sp(c).edit().putString("url", i.getStringExtra("url")).apply();
                        Log.i("AJ", "report url = " + Report.url(c));
                    } else if ("reportread".equals(cmd)) {
                        Report.readQuestions(c, r -> {
                            try {
                                org.json.JSONArray qs = r.optJSONArray("questions"), out = new org.json.JSONArray();
                                for (int k = 0; qs != null && k < qs.length(); k++)
                                    out.put(new JSONObject().put("q", qs.getString(k)).put("yes", k != 2));
                                if (out.length() > 0) Report.sp(c).edit().putString("answers", out.toString()).apply();
                            } catch (Exception ignored) {}
                            Log.i("AJ", "report questions: " + r);
                        });
                    } else if ("reportset".equals(cmd)) {
                        Report.sp(c).edit().putBoolean("enabled", true).putInt("hour", i.getIntExtra("hour", 21))
                                .putInt("minute", i.getIntExtra("minute", 0)).apply();
                        Report.schedule(c);
                    } else if ("reportoff".equals(cmd)) {
                        Report.sp(c).edit().putBoolean("enabled", false).apply();
                        Report.schedule(c);
                    } else if ("reportsave".equals(cmd)) {
                        Report.save(c, "debug", null);
                    } else if ("reportcorrupt".equals(cmd)) {
                        org.json.JSONArray a = Report.answers(c);
                        a.getJSONObject(1).put("q", "없는 질문 / নেই এমন প্রশ্ন");
                        Report.sp(c).edit().putString("answers", a.toString()).apply();
                    } else if ("reportfix".equals(cmd)) {
                        Report.sp(c).edit().putString("answers", i.getStringExtra("json")).apply();
                    } else if ("reportlog".equals(cmd)) {
                        Report.runJs(c, Report.JS_LOG, r -> Log.i("AJ", "report log: " + r.optString("raw")));
                    } else if ("reportdump".equals(cmd)) {
                        Log.i("AJ", "report prefs: " + Report.sp(c).getAll());
                    } else if ("recfind".equals(cmd)) {
                        if (RecordActivity.instance != null) RecordActivity.instance.debugFind(i.getStringExtra("text"), i.getIntExtra("nth", 0));
                        else Log.i("AJ", "rec rect none (no activity)");
                    } else if ("alarm".equals(cmd)) {
                        // exactly what the daily alarm does
                        c.sendBroadcast(new android.content.Intent(c, AlarmReceiver.class).putExtra("id", id));
                    } else if ("remove".equals(cmd)) {
                        Scheduler.cancel(c, id); Store.remove(c, id);
                    } else if ("cancelall".equals(cmd)) {
                        ((android.app.NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll();
                        Log.i("AJ", "notifications cleared");
                    } else if ("notifaction".equals(cmd)) {
                        // press a button of the posted notification exactly as SystemUI would
                        android.app.NotificationManager nm = (android.app.NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
                        for (android.service.notification.StatusBarNotification sb : nm.getActiveNotifications()) {
                            android.app.Notification.Action[] acts = sb.getNotification().actions;
                            if (acts == null) continue;
                            for (android.app.Notification.Action a : acts) {
                                if (String.valueOf(a.title).contains(i.getStringExtra("title"))) {
                                    Log.i("AJ", "sending notification action " + a.title);
                                    a.actionIntent.send();
                                    nm.cancel(sb.getId());
                                }
                            }
                        }
                    } else if ("seturl".equals(cmd)) {
                        JSONObject t = Store.get(c, id);
                        t.put("url", i.getStringExtra("url"));
                        Store.put(c, t);
                        Log.i("AJ", "url " + id + " = " + t.optString("url"));
                    } else if ("restore".equals(cmd)) {
                        Store.put(c, new JSONObject(i.getStringExtra("json")));
                    }
                } catch (Exception e) { Log.e("AJ", "debug cmd failed", e); }
            }
        };
        IntentFilter f = new IntentFilter("com.sohel.autojoma.DBG");
        if (Build.VERSION.SDK_INT >= 33) s.registerReceiver(r, f, Context.RECEIVER_EXPORTED);
        else s.registerReceiver(r, f);
        Log.i("AJ", "debug receiver ready");
    }
}
