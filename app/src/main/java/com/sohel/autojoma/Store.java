package com.sohel.autojoma;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/** Tasks are kept on the phone only, as JSON in SharedPreferences. */
public class Store {
    private static final String PREF = "autojoma";
    private static final String KEY = "tasks";

    public static JSONArray load(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        try { return new JSONArray(p.getString(KEY, "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    public static void save(Context c, JSONArray tasks) {
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY, tasks.toString()).apply();
    }

    public static JSONObject get(Context c, String id) {
        JSONArray a = load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null && id.equals(t.optString("id"))) return t;
        }
        return null;
    }

    public static void put(Context c, JSONObject task) {
        JSONArray a = load(c), out = new JSONArray();
        boolean found = false;
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t == null) continue;
            if (t.optString("id").equals(task.optString("id"))) { out.put(task); found = true; }
            else out.put(t);
        }
        if (!found) out.put(task);
        save(c, out);
    }

    public static void remove(Context c, String id) {
        JSONArray a = load(c), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null && !id.equals(t.optString("id"))) out.put(t);
        }
        save(c, out);
    }

    public static String asset(Context c, String name) {
        try (InputStream in = c.getAssets().open(name)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            return bo.toString("UTF-8");
        } catch (Exception e) { return ""; }
    }

    /** First launch: put in the two factory links. */
    public static void addPresets(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        if (!p.getBoolean("chrome2", false)) {
            // old in-app-browser steps don't work in Chrome: teach again
            JSONArray a = load(c);
            for (int i = 0; i < a.length(); i++) {
                JSONObject t = a.optJSONObject(i);
                if (t != null && !"chrome".equals(t.optString("engine"))) {
                    try { t.put("steps", new JSONArray()); t.remove("last"); } catch (JSONException ignored) {}
                }
            }
            save(c, a);
            p.edit().putBoolean("chrome2", true).apply();
        }
        if (!p.getBoolean("practice3", false)) {
            // practice copies of both links: teach and test as often as you like, nothing goes to the company
            try {
                if (get(c, "practice-entry") == null) {
                    JSONObject a = new JSONObject();
                    a.put("id", "practice-entry");
                    a.put("name", "অনুশীলন ১ — প্রবেশ চেকলিস্ট");
                    a.put("url", "https://sohelshaji-cloud.github.io/practice/entry.html");
                    a.put("hour", 6); a.put("minute", 40); a.put("enabled", false);
                    a.put("practice", true);
                    a.put("steps", new JSONArray());
                    put(c, a);
                }
                if (get(c, "practice-fl") == null) {
                    JSONObject b = new JSONObject();
                    b.put("id", "practice-fl");
                    b.put("name", "অনুশীলন ২ — ফর্কলিফট চেক");
                    b.put("url", "https://sohelshaji-cloud.github.io/practice/fl-check.html");
                    b.put("hour", 6); b.put("minute", 40); b.put("enabled", true);
                    b.put("practice", true);
                    b.put("after", "practice-entry");
                    b.put("steps", new JSONArray());
                    put(c, b);
                }
            } catch (JSONException ignored) {}
            p.edit().putBoolean("practice3", true).apply();
        }
        if (!p.getBoolean("noreport5", false)) {
            // 3.5: the personal report is gone from the app; stop its daily save (links stay as they were)
            Report.sp(c).edit().clear().apply();
            Report.schedule(c); // nothing enabled any more: this only cancels its alarm
            p.edit().putBoolean("noreport5", true).apply();
        }
        if (p.getBoolean("clean4", false) && !p.getBoolean("restore5", false)) {
            // 3.4 removed every link by mistake: put the two practice links back as they were
            try {
                if (get(c, "practice-entry") == null) {
                    JSONObject a = new JSONObject();
                    a.put("id", "practice-entry");
                    a.put("name", "অনুশীলন ১ — প্রবেশ চেকলিস্ট");
                    a.put("url", "https://sohelshaji-cloud.github.io/practice/entry.html");
                    a.put("hour", 6); a.put("minute", 40); a.put("enabled", false);
                    a.put("practice", true);
                    a.put("steps", new JSONArray());
                    put(c, a);
                }
                if (get(c, "practice-fl") == null) {
                    JSONObject b = new JSONObject();
                    b.put("id", "practice-fl");
                    b.put("name", "অনুশীলন ২ — ফর্কলিফট চেক");
                    b.put("url", "https://sohelshaji-cloud.github.io/practice/fl-check.html");
                    b.put("hour", 6); b.put("minute", 40); b.put("enabled", true);
                    b.put("practice", true);
                    b.put("after", "practice-entry");
                    b.put("steps", new JSONArray());
                    put(c, b);
                }
            } catch (JSONException ignored) {}
            p.edit().putBoolean("restore5", true).apply();
        }
        // the company links are no longer built into the app; he adds his own links himself
    }

    /** The task that should run right after this one, if any. */
    public static JSONObject nextAfter(Context c, String id) {
        JSONArray a = load(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null && id.equals(t.optString("after")) && t.optBoolean("enabled", true)) return t;
        }
        return null;
    }

    public static String two(int n) { return n < 10 ? "0" + n : String.valueOf(n); }
}
