package com.sohel.autojoma;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

public class MainActivity extends Activity {
    static final int GREEN = Color.rgb(22, 128, 92);
    static final int INK = Color.rgb(28, 32, 30);
    static final int MUTED = Color.rgb(96, 104, 100);
    private LinearLayout list;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(GREEN);
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(Color.rgb(242, 246, 244));
        sv.setFitsSystemWindows(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setBackgroundColor(GREEN);
        int p = Ui.dp(this, 18);
        head.setPadding(p, p, p, p);
        head.addView(text("অটো জমা", 30, Color.WHITE, true));
        head.addView(text("প্রতিদিন সময়মতো মনে করিয়ে দেয়, আপনার এক ট্যাপে Chrome-এ ফর্ম জমা দেয়।", 16, Color.rgb(220, 240, 232), false));
        root.addView(head);

        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        int q = Ui.dp(this, 12);
        list.setPadding(q, q, q, q);
        root.addView(list);

        sv.addView(root);
        setContentView(sv);

        Store.addPresets(this);
        AlarmReceiver.ensureChannel(this);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        }
        A11yGuard.installCrashLog(this);
        Scheduler.scheduleAll(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.1f);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private LinearLayout box(int stroke) {
        LinearLayout c = Ui.card(this);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(Ui.dp(this, 20));
        g.setStroke(Ui.dp(this, stroke == 0 ? 1 : 2), stroke == 0 ? Color.rgb(222, 228, 225) : stroke);
        c.setBackground(g);
        c.setElevation(Ui.dp(this, 2));
        return c;
    }

    /** A button that fills the card's width (for cards that stack things top to bottom). */
    private Button wide(String s, int color) {
        Button b = btn(s, color);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(Ui.dp(this, 4), Ui.dp(this, 8), Ui.dp(this, 4), Ui.dp(this, 2));
        b.setLayoutParams(lp);
        return b;
    }

    private Button btn(String s, int color) {
        Button b = Ui.button(this, s, color);
        b.setTextSize(17);
        b.setMinHeight(Ui.dp(this, 54));
        ((GradientDrawable) b.getBackground()).setCornerRadius(Ui.dp(this, 16));
        return b;
    }

    private void render() {
        list.removeAllViews();
        SharedPreferences sp = getSharedPreferences("autojoma", MODE_PRIVATE);
        boolean svcOn = AjService.enabled(this), svcAlive = AjService.instance != null;
        JSONArray a = Store.load(this);
        boolean anyTaught = false;
        for (int i = 0; i < a.length(); i++) {
            JSONArray st = a.optJSONObject(i).optJSONArray("steps");
            if (st != null && st.length() > 0) anyTaught = true;
        }

        if (!sp.getBoolean("intro3", false)) {
            LinearLayout c = box(GREEN);
            c.addView(text("শুরু করতে ৩টা ধাপ", 21, INK, true));
            c.addView(text((svcOn ? "✅" : "১.") + "  অনুমতি দিন (একবারই)\n"
                    + (anyTaught ? "✅" : "২.") + "  লিংকে \"🎓 শেখান\" চাপুন, অ্যাপ একটা একটা করে জিজ্ঞেস করবে\n"
                    + "৩.  \"⏰ সময়\" ঠিক করুন, প্রতিদিন সেই সময়ে নোটিফিকেশন আসবে", 17, INK, false));
            Button ok = wide("বুঝেছি", GREEN);
            ok.setOnClickListener(v -> { sp.edit().putBoolean("intro3", true).apply(); render(); });
            c.addView(ok);
            list.addView(c);
        }

        if (!svcOn) {
            LinearLayout acc = box(Ui.ORANGE);
            acc.addView(text("🔑 প্রথমে একবার অনুমতি দিন", 20, INK, true));
            acc.addView(text("অটো জমা আপনার Chrome-এর ভেতরে বাটন চাপবে, তাই Chrome-এ আপনার নাম যেমন আছে তেমনই থাকবে।\n\n"
                    + "\"অনুমতি খুলুন\" চেপে \"রাজি\" দিন, তারপর Installed apps / 설치된 앱 → \"অটো জমা (Chrome সহায়ক)\" → চালু করুন।", 16, INK, false));
            Button acs = wide("অনুমতি খুলুন", Ui.ORANGE);
            acs.setOnClickListener(v -> new AlertDialog.Builder(this)
                    .setTitle("Accessibility ব্যবহার সম্পর্কে / 접근성 사용 안내")
                    .setMessage("অটো জমা Android-এর Accessibility সার্ভিস ব্যবহার করে শুধু Chrome-এর পেজ পড়তে আর আপনার শেখানো বাটনগুলো চাপতে।\n\n"
                            + "• শুধু Chrome-এর লেখা পড়ে, অন্য কোনো অ্যাপ নয়।\n"
                            + "• যা পড়ে তা কোথাও পাঠায় না, কোনো সার্ভারে যায় না। শেখানো ধাপগুলো শুধু এই ফোনে থাকে।\n"
                            + "• জমা বাটন চাপে শুধু আপনি নিজে \"জমা দিন\" চাপলে।\n"
                            + "• পাসওয়ার্ড পড়ে না বা রাখে না।\n\n"
                            + "AutoJoma uses the Accessibility service only to read pages in Chrome and tap the buttons you taught it. "
                            + "Nothing is collected or sent anywhere; taught steps stay on this phone.")
                    .setPositiveButton("রাজি / 동의", (d, w) -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)))
                    .setNegativeButton("না / 거부", null).show());
            acc.addView(acs);
            list.addView(acc);
        } else if (!svcAlive) {
            LinearLayout acc = box(Ui.RED);
            acc.addView(text("⚠ অনুমতি চালু আছে, কিন্তু সহায়কটা বন্ধ হয়ে আছে", 19, INK, true));
            acc.addView(text("ফোন অ্যাপটা বন্ধ করে দিলে এমন হয়। নিচের বোতাম চেপে \"অটো জমা (Chrome সহায়ক)\" একবার বন্ধ করে আবার চালু করুন।", 16, INK, false));
            Button acs = wide("সহায়ক চালু করুন", Ui.RED);
            acs.setOnClickListener(v -> startActivity(A11yGuard.settingsIntent(this)));
            acc.addView(acs);
            list.addView(acc);
        }

        // it turned off by itself before: show once how to stop Samsung from doing it again
        android.content.SharedPreferences gs = A11yGuard.sp(this);
        if ((A11yGuard.turnedOff(this) || gs.getLong("offAt", 0) > 0) && !gs.getBoolean("samsungDone", false)) {
            LinearLayout sm = box(Ui.ORANGE);
            sm.addView(text("🛡 Samsung যেন আর সহায়ক বন্ধ না করে", 19, INK, true));
            sm.addView(text("Samsung রাতে বা ব্যাটারি বাঁচাতে অ্যাপ বন্ধ করে দেয়, তখন Android সহায়কটাও বন্ধ করে দেয়। একবার এগুলো করলেই হবে:\n\n"
                    + "১. Settings → Battery → Background usage limits → Never auto sleeping apps → ➕ অটো জমা\n   (배터리 → 백그라운드 사용 제한 → 절전 예외 앱)\n"
                    + "২. Settings → Device care → ⋮ → Automation → Auto optimize daily → বন্ধ\n   (디바이스 케어 → 자동 최적화 → 끄기)\n"
                    + "৩. নিচের \"ব্যাটারি সীমা তুলুন\" চেপে \"Allow / 허용\" দিন\n"
                    + "৪. Recent apps-এ অটো জমার আইকনে চেপে \"Keep open / 앱 잠금\" দিন", 15, INK, false));
            long ca = gs.getLong("crashAt", 0);
            if (ca > 0) sm.addView(text("শেষবার অ্যাপ নিজে বন্ধ হয়েছিল: " + new SimpleDateFormat("dd/MM HH:mm", Locale.US).format(new Date(ca))
                    + " (" + gs.getString("crash", "") + ")", 13, MUTED, false));
            LinearLayout r = Ui.row(this);
            Button bat = btn("ব্যাটারি সীমা তুলুন", Ui.BLUE);
            bat.setOnClickListener(v -> {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                }
            });
            Button info = btn("অ্যাপ তথ্য", Ui.BLUE);
            info.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
            r.addView(bat); r.addView(info);
            sm.addView(r);
            Button done = wide("✅ সব করেছি", GREEN);
            done.setOnClickListener(v -> { gs.edit().putBoolean("samsungDone", true).apply(); render(); });
            sm.addView(done);
            list.addView(sm);
        }

        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (!nm.areNotificationsEnabled()) {
            LinearLayout w = box(Ui.RED);
            w.addView(text("🔕 নোটিফিকেশন বন্ধ আছে, তাই প্রতিদিনের মনে করানো আসবে না", 17, INK, true));
            Button go = wide("চালু করুন", Ui.RED);
            go.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())));
            w.addView(go);
            list.addView(w);
        }

        AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
            LinearLayout warn = box(Ui.ORANGE);
            warn.addView(text("⏰ ঠিক সময়ে নোটিফিকেশনের জন্য \"অ্যালার্ম ও রিমাইন্ডার\" অনুমতি দিন", 17, INK, true));
            Button go = wide("অনুমতি দিন", Ui.ORANGE);
            go.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + getPackageName()))));
            warn.addView(go);
            list.addView(warn);
        }

        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (!pm.isIgnoringBatteryOptimizations(getPackageName()) && !sp.getBoolean("batteryHide", false)) {
            LinearLayout w = box(0);
            w.addView(text("🔋 ব্যাটারি সেটিং", 18, INK, true));
            w.addView(text("Samsung ফোন অনেক সময় অ্যাপ ঘুম পাড়িয়ে দেয়, তখন নোটিফিকেশন দেরিতে আসে বা সহায়ক বন্ধ হয়ে যায়।\n"
                    + "\"অ্যাপ তথ্য\" → Battery → \"Unrestricted / 제한 없음\" বাছুন।", 15, INK, false));
            LinearLayout r = Ui.row(this);
            Button go = btn("অ্যাপ তথ্য", Ui.BLUE);
            go.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName()))));
            Button hide = btn("পরে", Ui.GREY);
            hide.setOnClickListener(v -> { sp.edit().putBoolean("batteryHide", true).apply(); render(); });
            r.addView(go); r.addView(hide);
            w.addView(r);
            list.addView(w);
        }

        List<JSONObject> ordered = new ArrayList<>();
        for (int i = 0; i < a.length(); i++) if (!a.optJSONObject(i).optBoolean("practice")) ordered.add(a.optJSONObject(i));
        for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i).optBoolean("practice")) ordered.add(a.optJSONObject(i));
        boolean practiceTitle = false;
        for (JSONObject t : ordered) {
            if (t.optBoolean("practice") && !practiceTitle) {
                practiceTitle = true;
                TextView h = text("🧪 অনুশীলন (যতবার খুশি, কোম্পানিতে কিছু যায় না)", 17, MUTED, true);
                h.setPadding(Ui.dp(this, 4), Ui.dp(this, 14), 0, Ui.dp(this, 2));
                list.addView(h);
            }
            list.addView(taskCard(t));
        }

        if (ordered.isEmpty()) {
            TextView empty = text("এখনো কোনো লিঙ্ক নেই। নিচের বোতাম চেপে প্রথম লিঙ্ক যোগ করুন।", 16, MUTED, false);
            empty.setPadding(Ui.dp(this, 4), Ui.dp(this, 14), 0, 0);
            list.addView(empty);
        }
        Button add = btn("➕ নতুন লিঙ্ক যোগ করুন", Ui.BLUE);
        add.setOnClickListener(v -> addTask());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 56));
        lp.setMargins(0, Ui.dp(this, 14), 0, Ui.dp(this, 24));
        list.addView(add, lp);
    }

    private static boolean today(long ms) {
        if (ms <= 0) return false;
        SimpleDateFormat f = new SimpleDateFormat("yyyyMMdd", Locale.US);
        return f.format(new Date(ms)).equals(f.format(new Date()));
    }

    private LinearLayout taskCard(JSONObject t) {
        String id = t.optString("id");
        JSONArray steps = t.optJSONArray("steps");
        int n = steps == null ? 0 : steps.length();
        boolean chained = !t.optString("after").isEmpty();
        boolean enabled = t.optBoolean("enabled", true);
        long okAt = t.optLong("okAt", 0), failAt = t.optLong("failAt", 0);

        String status; int sbg, sfg;
        if (n == 0) { status = "⚠ শেখানো দরকার"; sbg = Color.rgb(255, 236, 214); sfg = Color.rgb(170, 80, 0); }
        else if (today(okAt) && okAt >= failAt) {
            status = "✅ আজ জমা হয়েছে " + new SimpleDateFormat("HH:mm", Locale.US).format(new Date(okAt));
            sbg = Color.rgb(222, 244, 233); sfg = GREEN;
        } else if (today(failAt)) { status = "⚠ আজ জমা হয়নি, আবার চেষ্টা করুন"; sbg = Color.rgb(253, 226, 226); sfg = Ui.RED; }
        else if (!enabled) { status = "⏸ বন্ধ আছে"; sbg = Color.rgb(236, 238, 237); sfg = MUTED; }
        else { status = "⏳ আজ বাকি"; sbg = Color.rgb(255, 245, 214); sfg = Color.rgb(150, 100, 0); }

        LinearLayout c = box(0);
        LinearLayout top = Ui.row(this);
        top.addView(text(t.optString("name"), 20, INK, true), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Switch sw = new Switch(this);
        sw.setChecked(enabled);
        sw.setText(enabled ? "চালু " : "বন্ধ ");
        sw.setOnCheckedChangeListener((v, on) -> {
            try { t.put("enabled", on); } catch (Exception ignored) {}
            Store.put(this, t);
            Scheduler.schedule(this, t);
            render();
        });
        top.addView(sw);
        c.addView(top);

        TextView st = text(status, 19, sfg, true);
        GradientDrawable g = new GradientDrawable();
        g.setColor(sbg);
        g.setCornerRadius(Ui.dp(this, 14));
        st.setBackground(g);
        st.setPadding(Ui.dp(this, 14), Ui.dp(this, 10), Ui.dp(this, 14), Ui.dp(this, 10));
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.setMargins(0, Ui.dp(this, 8), 0, Ui.dp(this, 6));
        c.addView(st, slp);

        boolean web = WebRunner.isWeb(t), company = WebRunner.declaration(t);
        c.addView(text(WebRunner.own(t) ? "🏠 আমার নিজের সাইট" : "🌐 অন্যের সাইট", 14, MUTED, false));
        if (company) {
            c.addView(text("🔒 স্বাস্থ্য বা নিরাপত্তা ঘোষণার পেজ: সবসময় আপনার এক ট্যাপে জমা", 15, MUTED, false));
        } else if (web && n > 0) {
            Switch au = new Switch(this);
            au.setText("🔓 লক অবস্থায় নিজে জমা (ট্যাপ ছাড়া)");
            au.setTextSize(16);
            au.setTextColor(INK);
            au.setChecked(t.optBoolean("auto", false));
            au.setOnCheckedChangeListener((v, on) -> {
                try { t.put("auto", on); } catch (Exception ignored) {}
                Store.put(this, t);
                Scheduler.schedule(this, t);
                Toast.makeText(this, on ? "সময় হলে নিজে জমা দেবে, পরে নোটিফিকেশনে জানাবে" : "নোটিফিকেশনে এক ট্যাপে জমা হবে", Toast.LENGTH_LONG).show();
                render();
            });
            c.addView(au);
        } else if (!web && n > 0 && !chained) {
            Switch ou = new Switch(this);
            ou.setText("📱 সময়ের পরে ফোন খুললেই নিজে জমা (Chrome-এ)");
            ou.setTextSize(16);
            ou.setTextColor(INK);
            ou.setChecked(t.optBoolean("onUnlock", false));
            ou.setOnCheckedChangeListener((v, on) -> {
                try { t.put("onUnlock", on); } catch (Exception ignored) {}
                Store.put(this, t);
                Scheduler.schedule(this, t);
                Toast.makeText(this, on ? "সময়ের পরে প্রথমবার ফোন খুললেই আপনার Chrome-এ নিজে জমা দেবে"
                        : "নোটিফিকেশনে এক ট্যাপে জমা হবে", Toast.LENGTH_LONG).show();
                render();
            });
            c.addView(ou);
        }
        if (web && !t.optString("lastMsg").isEmpty() && today(Math.max(okAt, failAt)))
            c.addView(text("শেষ খবর: " + t.optString("lastMsg"), 14, MUTED, false));

        JSONObject before = chained ? Store.get(this, t.optString("after")) : null;
        String when = chained ? "⏰ " + (before != null ? before.optString("name") : "আগের কাজ") + " জমার পরে"
                : (enabled ? "⏰ প্রতিদিন " + Store.two(t.optInt("hour", 6)) + ":" + Store.two(t.optInt("minute", 45)) : "⏰ নোটিফিকেশন বন্ধ");
        if (n > 0) when += "   ·   📋 " + Bn.num(n) + "টি ধাপ";
        c.addView(text(when, 15, MUTED, false));

        if (n == 0) {
            Button teach = wide("🎓 শেখান", Ui.ORANGE);
            teach.setTextSize(19);
            teach.setOnClickListener(v -> run(id, "teach"));
            c.addView(teach);
        } else {
            LinearLayout r2 = Ui.row(this);
            Button submit = btn("✅ এখন জমা", GREEN);
            submit.setOnClickListener(v -> run(id, "submit"));
            Button fill = btn("✏️ দেখে বদলান", Ui.GREY);
            fill.setOnClickListener(v -> run(id, "fill"));
            r2.addView(submit); r2.addView(fill);
            c.addView(r2);
        }
        LinearLayout r1 = Ui.row(this);
        if (n > 0) {
            Button teach = btn("🎓 আবার শেখান", Ui.ORANGE);
            teach.setOnClickListener(v -> run(id, "teach"));
            r1.addView(teach);
        }
        if (!chained) {
            Button time = btn("⏰ সময়", Ui.BLUE);
            time.setOnClickListener(v -> pickTime(t));
            r1.addView(time);
        }
        Button more = btn("⋯ আরও", Ui.GREY);
        more.setOnClickListener(v -> moreMenu(t));
        r1.addView(more);
        c.addView(r1);
        return c;
    }

    private void moreMenu(JSONObject t) {
        String id = t.optString("id");
        JSONArray steps = t.optJSONArray("steps");
        boolean taught = steps != null && steps.length() > 0;
        List<String> items = new ArrayList<>();
        List<Runnable> acts = new ArrayList<>();
        if (taught) {
            items.add("📋 শেখানো ধাপগুলো দেখুন"); acts.add(() -> showSteps(t));
            items.add("🔔 নোটিফিকেশন এখন একবার দেখান"); acts.add(() -> AlarmReceiver.notify(this, t));
        }
        boolean company = WebRunner.declaration(t);
        if (!WebRunner.isWeb(t)) {
            items.add(company ? "📱 অ্যাপের ভেতরে শেখান" : "📱 অ্যাপের ভেতরে শেখান (লক অবস্থায় নিজে জমা করা যাবে)");
            acts.add(() -> run(id, "teachweb"));
            items.add("👆 পুরনো পদ্ধতিতে শেখান (তালিকা থেকে)"); acts.add(() -> run(id, "teachlist"));
        } else {
            items.add("🌐 আবার Chrome-এ শেখান"); acts.add(() -> {
                try { t.put("engine", ""); t.put("auto", false); t.put("steps", new JSONArray()); } catch (Exception ignored) {}
                Store.put(this, t); run(id, "teach");
            });
        }
        final boolean mine = WebRunner.own(t);
        items.add(mine ? "🌐 এটা অন্যের সাইট — বদলান" : "🏠 এটা আমার নিজের সাইট — বদলান");
        acts.add(() -> setOwn(t, !mine));
        items.add("🗑 মুছুন"); acts.add(() -> new AlertDialog.Builder(this).setTitle("\"" + t.optString("name") + "\" মুছবেন?")
                .setPositiveButton("মুছুন", (d, w) -> { Scheduler.cancel(this, id); Store.remove(this, id); render(); })
                .setNegativeButton("না", null).show());
        new AlertDialog.Builder(this).setTitle(t.optString("name"))
                .setItems(items.toArray(new String[0]), (d, w) -> acts.get(w).run())
                .setNegativeButton("বন্ধ", null).show();
    }

    /** 🏠 his own site: no hold at all. 🌐 someone else's: a health or safety declaration there waits for his tap. */
    private void setOwn(JSONObject t, boolean mine) {
        try {
            t.put("own", mine);
            if (!mine && t.optBoolean("declaration", false)) t.put("auto", false);
        } catch (Exception ignored) {}
        Store.put(this, t);
        Scheduler.schedule(this, t);
        Toast.makeText(this, mine ? "🏠 আপনার নিজের সাইট: কোনো বাধা ছাড়া নিজে জমা হতে পারবে"
                : "🌐 অন্যের সাইট: স্বাস্থ্য বা নিরাপত্তা ঘোষণা থাকলে জমা হবে আপনার এক ট্যাপে", Toast.LENGTH_LONG).show();
        render();
    }

    private void run(String id, String mode) {
        startActivity(new Intent(this, Go.class).putExtra("id", id).putExtra("mode", mode));
    }

    static final int REQ_QR_IMAGE = 7301;
    private EditText qrUrl, qrName; // the open "new link" window, waiting for a picture

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_QR_IMAGE || res != RESULT_OK || data == null || data.getData() == null || qrUrl == null) return;
        final EditText u = qrUrl, n = qrName;
        QrScan.fromImage(this, data.getData(), (link, err) -> {
            if (link == null) { Toast.makeText(this, err, Toast.LENGTH_LONG).show(); return; }
            u.setText(link);
            if (n != null && n.getText().toString().trim().isEmpty()) {
                String host = Uri.parse(link).getHost();
                if (host != null) n.setText(host.replaceFirst("^www\\.", ""));
            }
            Toast.makeText(this, "✅ ছবি থেকে লিংক পাওয়া গেছে", Toast.LENGTH_SHORT).show();
        });
    }

    private void addTask() {
        LinearLayout f = new LinearLayout(this);
        f.setOrientation(LinearLayout.VERTICAL);
        int p = Ui.dp(this, 16);
        f.setPadding(p, p / 2, p, 0);
        EditText name = new EditText(this);
        name.setHint("নাম (যেমন: কারখানার চেকলিস্ট)");
        EditText url = new EditText(this);
        url.setHint("লিঙ্ক (https://...)");
        url.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        f.addView(name); f.addView(url);
        Button qr = btn("📷 QR কোড স্ক্যান করে লিংক দিন", Ui.BLUE);
        qr.setOnClickListener(v -> QrScan.scan(this, link -> {
            url.setText(link);
            if (name.getText().toString().trim().isEmpty()) {
                String host = Uri.parse(link).getHost();
                if (host != null) name.setText(host.replaceFirst("^www\\.", ""));
            }
            Toast.makeText(this, "✅ লিংক পাওয়া গেছে", Toast.LENGTH_SHORT).show();
        }));
        // full width: the shared button style is made for rows (width 0 + weight), which in this column shows nothing
        LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        qlp.setMargins(0, Ui.dp(this, 8), 0, Ui.dp(this, 4));
        f.addView(qr, qlp);
        Button pic = btn("🖼 ছবি থেকে QR (গ্যালারি / স্ক্রিনশট)", Ui.BLUE);
        pic.setOnClickListener(v -> {
            qrUrl = url; qrName = name;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
            try { startActivityForResult(Intent.createChooser(pick, "QR কোডের ছবি বাছুন"), REQ_QR_IMAGE); }
            catch (Exception e) { Toast.makeText(this, "ছবি বাছার অ্যাপ পাওয়া যায়নি", Toast.LENGTH_LONG).show(); }
        });
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.setMargins(0, Ui.dp(this, 4), 0, Ui.dp(this, 4));
        f.addView(pic, plp);
        TextView whose = new TextView(this);
        whose.setText("এই সাইটটা কার?");
        whose.setTextSize(16);
        whose.setPadding(0, Ui.dp(this, 12), 0, 0);
        f.addView(whose);
        RadioGroup rg = new RadioGroup(this);
        RadioButton rMine = new RadioButton(this);
        rMine.setId(android.view.View.generateViewId());
        rMine.setText("🏠 আমার নিজের সাইট (কোনো বাধা নেই)");
        RadioButton rOther = new RadioButton(this);
        rOther.setId(android.view.View.generateViewId());
        rOther.setText("🌐 অন্যের সাইট");
        rg.addView(rMine); rg.addView(rOther);
        rg.check(rOther.getId());
        f.addView(rg);
        new AlertDialog.Builder(this).setTitle("নতুন লিঙ্ক").setView(f)
                .setPositiveButton("যোগ করুন", (d, w) -> {
                    String u = url.getText().toString().trim();
                    if (u.isEmpty()) { Toast.makeText(this, "লিঙ্ক দিন", Toast.LENGTH_SHORT).show(); return; }
                    if (!u.startsWith("http")) u = "https://" + u;
                    String nm = name.getText().toString().trim();
                    if (nm.isEmpty()) nm = Uri.parse(u).getHost();
                    try {
                        JSONObject t = new JSONObject();
                        t.put("id", UUID.randomUUID().toString());
                        t.put("name", nm);
                        t.put("url", u);
                        t.put("own", rg.getCheckedRadioButtonId() == rMine.getId());
                        t.put("hour", 6);
                        t.put("minute", 45);
                        t.put("enabled", true);
                        t.put("steps", new JSONArray());
                        Store.put(this, t);
                        render();
                        boolean company = false;
                        String id = t.optString("id");
                        new AlertDialog.Builder(this).setTitle("কীভাবে শেখাবেন?")
                                .setItems(new String[]{
                                        company ? "📱 অ্যাপের ভেতরে (জমা আপনার এক ট্যাপে)" : "📱 অ্যাপের ভেতরে — লক অবস্থায় নিজে জমা করা যাবে",
                                        "🌐 Chrome-এ — নোটিফিকেশনে এক ট্যাপে জমা"}, (d2, which) -> {
                                    if (which == 0) {
                                        try { t.put("engine", "web"); } catch (Exception ignored) {}
                                        Store.put(this, t);
                                    }
                                    run(id, "teach");
                                }).show();
                    } catch (Exception ignored) {}
                })
                .setNegativeButton("বাতিল", null).show();
    }

    private void pickTime(JSONObject t) {
        new TimePickerDialog(this, (v, hh, mm) -> {
            try { t.put("hour", hh); t.put("minute", mm); t.put("enabled", true); } catch (Exception ignored) {}
            Store.put(this, t);
            Scheduler.schedule(this, t);
            Toast.makeText(this, "প্রতিদিন " + Store.two(hh) + ":" + Store.two(mm) + "-এ নোটিফিকেশন আসবে", Toast.LENGTH_LONG).show();
            render();
        }, t.optInt("hour", 6), t.optInt("minute", 45), true).show();
    }

    private void showSteps(JSONObject t) {
        JSONArray s = t.optJSONArray("steps");
        String[] items = new String[s.length()];
        for (int i = 0; i < s.length(); i++) {
            JSONObject st = s.optJSONObject(i);
            String label = st.optString("label", st.optString("text"));
            String bnq = Bn.question(st.optString("q"));
            String ctx = st.optString("ctx");
            if (WebRunner.isWeb(t)) { items[i] = Bn.num(i + 1) + ". " + WebRunner.show(st); continue; }
            items[i] = Bn.num(i + 1) + ". " + (st.optBoolean("submit") ? "[জমা] " : "")
                    + (!bnq.isEmpty() ? bnq + " → " : (!ctx.isEmpty() ? ctx + " → " : ""))
                    + Bn.both(label);
        }
        new AlertDialog.Builder(this).setTitle("শেখানো ধাপগুলো (চাপলে মুছবে)")
                .setItems(items, (d, which) -> new AlertDialog.Builder(this)
                        .setMessage(items[which] + "\n\nএই ধাপটা মুছবেন?")
                        .setPositiveButton("মুছুন", (d2, w2) -> {
                            s.remove(which);
                            Store.put(this, t);
                            render();
                        }).setNegativeButton("না", null).show())
                .setNegativeButton("বন্ধ", null).show();
    }
}
