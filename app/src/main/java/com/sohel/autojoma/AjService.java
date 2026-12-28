package com.sohel.autojoma;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.Browser;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Works inside the person's own Chrome (their existing sign-in / "this phone" connection stays).
 * TEACH: records the web buttons the person taps in Chrome.
 * RUN:   opens the link in Chrome and taps the same buttons; the submit button only after the person's own tap.
 */
public class AjService extends AccessibilityService {
    static AjService instance;

    static final String CHROME = "com.android.chrome";
    final Handler h = new Handler(Looper.getMainLooper());
    Wizard wizard;
    WindowManager wm;
    private View overlay;
    private boolean overlayTop = false;

    // state
    String mode = "idle"; // idle | teach | fill | submit
    JSONObject task;
    private JSONArray steps = new JSONArray();
    private boolean paused = false, picking = false;
    private int idx, end, tries, token;
    private long startedAt, submitAt;

    /** What a button looked like just before it was tapped (text, question, which one). */
    static class Snap { String text, ctx; int occ, total; Rect r; }
    private List<Snap> lastSnap = new ArrayList<>();
    private long lastSnapAt = 0;
    private long ignoreClicksUntil = 0;

    @Override
    protected void onServiceConnected() {
        instance = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) Debug.register(this);
        android.util.Log.i("AJ", "service connected");
        A11yGuard.markOn(this);
        try {
            unlockRx = new android.content.BroadcastReceiver() {
                @Override public void onReceive(android.content.Context c, android.content.Intent i) {
                    h.postDelayed(() -> Unlock.onUnlocked(AjService.this), 1500); // let the home screen settle
                }
            };
            registerReceiver(unlockRx, new android.content.IntentFilter(android.content.Intent.ACTION_USER_PRESENT));
        } catch (Exception e) { android.util.Log.w("AJ", "unlock receiver: " + e); }
    }

    private android.content.BroadcastReceiver unlockRx;

    /** Test builds: what the service sees on the Chrome page. */
    void dumpPage() {
        List<Item> all = collect(chromeRoot());
        android.util.Log.i("AJPAGE", "---- mode=" + mode + " items=" + all.size());
        for (Item it : all) {
            if (!it.inWeb || it.text.isEmpty()) continue;
            android.util.Log.i("AJPAGE", (it.n.isClickable() ? "C" : "-") + "\t" + it.text + "\t" + it.r.centerX() + "\t" + it.r.centerY()
                    + "\t" + it.r.left + "," + it.r.top + "," + it.r.right + "," + it.r.bottom + "\t" + it.n.getClassName());
        }
        for (Item it : all) {
            if (!it.inWeb) continue;
            CharSequence c = it.n.getClassName();
            if (c != null && (c.toString().contains("EditText") || c.toString().contains("Canvas") || c.toString().contains("Image")))
                android.util.Log.i("AJPAGE", "E\t" + c + "\t" + it.r.centerX() + "\t" + it.r.centerY() + "\t" + it.r.left + "," + it.r.top + "," + it.r.right + "," + it.r.bottom);
        }
        android.util.Log.i("AJPAGE", "---- end");
    }

    @Override
    public void onDestroy() {
        instance = null;
        try { if (unlockRx != null) unregisterReceiver(unlockRx); } catch (Exception ignored) {}
        removeOverlay();
        super.onDestroy();
    }

    @Override public void onInterrupt() {}

    // ------------------------------------------------------------------ entry points

    /** mode: teach | fill | submit */
    /** Started by the person's one tap on the notification's "জমা দিন": finish both links, then report by notification. */
    boolean fromNotification = false;
    private final List<String> chainDone = new ArrayList<>();

    /** Started by "ফোন খুললেই নিজে জমা": when this run ends, the next link that is due goes next. */
    boolean unlockRun;

    boolean busy() { return mode != null && !"idle".equals(mode) && !"".equals(mode); }

    private void nextUnlock() {
        if (!unlockRun) return;
        unlockRun = false;
        h.postDelayed(() -> Unlock.onUnlocked(this), 1200); // the next link right away
    }

    void startFromNotification(String id, String m) {
        fromNotification = "submit".equals(m);
        chainDone.clear();
        chainIds.clear();
        start(id, m);
    }

    private final List<String> chainIds = new ArrayList<>();

    /**
     * Another Chrome link whose time came at the same alarm today (or that is due on unlock now),
     * not yet submitted today and not already in this round.
     */
    private JSONObject sameTimeNext() {
        String today = AlarmReceiver.today();
        JSONArray a = Store.load(this);
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t == null || WebRunner.isWeb(t) || !t.optBoolean("enabled", true) || !t.optString("after").isEmpty()) continue;
            String id = t.optString("id");
            if (chainIds.contains(id) || id.equals(task.optString("id"))) continue;
            JSONArray st = t.optJSONArray("steps");
            if (st == null || st.length() == 0) continue;
            if (!today.equals(t.optString("alarmDay"))) continue;            // its time hasn't come today
            if (t.optBoolean("onUnlock", false)) continue;                    // the unlock round handles those
            if (WebRunner.declaration(t)) continue;                          // those wait for their own tap
            long ok = t.optLong("okAt", 0);
            if (ok > 0 && new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date(ok)).equals(today)) continue;
            return t;
        }
        return null;
    }

    void start(String id, String m) {
        h.removeCallbacksAndMessages(null);
        if (wizard != null) { wizard.close(); wizard = null; }
        task = Store.get(this, id);
        if (task == null) return;
        mode = m;
        paused = false; picking = false;
        if ("teach".equals(m)) {
            // new step-by-step teaching wizard
            removeOverlay();
            mode = "wizard";
            wizard = new Wizard(this, task);
            wizard.begin();
            return;
        }
        if ("teachlist".equals(m)) {
            mode = "teach";
            steps = new JSONArray();
            lastSnap = new ArrayList<>();
            openChrome();
            teachOverlay();
            h.postDelayed(this::snapshot, 2500);
            return;
        }
        steps = task.optJSONArray("steps");
        if (steps == null) steps = new JSONArray();
        if (steps.length() == 0) { start(id, "teach"); return; } // nothing taught yet: teach first
        int sub = submitIndex();
        idx = 0; tries = 0;
        end = ("submit".equals(m) || sub < 0) ? steps.length() : sub;
        startedAt = System.currentTimeMillis();
        submitAt = 0;
        openChrome();
        statusOverlay("⏳ Chrome-এ পেজ খোলা হচ্ছে…", Color.rgb(232, 245, 233), false, null);
        tick(2500);
    }

    void openChrome() {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(task.optString("url")))
                .setPackage(CHROME)
                .putExtra(Browser.EXTRA_APPLICATION_ID, getPackageName())
                .putExtra(Browser.EXTRA_CREATE_NEW_TAB, true) // a fresh tab, so yesterday's result page is never reused
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); }
        catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Chrome পাওয়া যায়নি", Toast.LENGTH_LONG).show();
            stop();
        }
    }

    void stop() {
        if (wizard != null) { wizard.close(); wizard = null; }
        mode = "idle";
        h.removeCallbacksAndMessages(null);
        removeOverlay();
    }

    private int submitIndex() {
        for (int i = 0; i < steps.length(); i++) if (steps.optJSONObject(i).optBoolean("submit")) return i;
        return -1;
    }

    // ------------------------------------------------------------------ reading Chrome's page

    static class Item {
        AccessibilityNodeInfo n;
        String text;
        boolean inWeb, inClick;
        int index, endIdx; // preorder index and last descendant index
        Rect r = new Rect();
    }

    static String norm(CharSequence c) {
        if (c == null) return "";
        String s = c.toString().replaceAll("\\s+", " ").trim();
        return s.length() > 60 ? s.substring(0, 60) : s;
    }

    /** True while one of Chrome's own pop-ups (not the web page) is in front, e.g. a "notifications" offer. */
    boolean chromePopup = false;

    AccessibilityNodeInfo chromeRoot() {
        chromePopup = false;
        try {
            AccessibilityNodeInfo first = null;
            for (AccessibilityWindowInfo w : getWindows()) {
                AccessibilityNodeInfo r = w.getRoot();
                if (r == null || r.getPackageName() == null || !r.getPackageName().toString().startsWith("com.android.chrome")) continue;
                if (hasWebView(r, 0)) return r; // the window that holds the page
                if (first == null && w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) first = r;
                chromePopup = true;
            }
            if (first != null) return first;
        } catch (Exception ignored) {}
        AccessibilityNodeInfo r = getRootInActiveWindow();
        if (r != null && r.getPackageName() != null && r.getPackageName().toString().startsWith("com.android.chrome")) return r;
        return null;
    }

    private static boolean hasWebView(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 25) return false;
        CharSequence c = n.getClassName();
        if (c != null && c.toString().equals("android.webkit.WebView")) return true;
        for (int i = 0; i < n.getChildCount(); i++) if (hasWebView(n.getChild(i), depth + 1)) return true;
        return false;
    }

    List<Item> collect(AccessibilityNodeInfo root) {
        List<Item> out = new ArrayList<>();
        if (root != null) walk(root, out, false, 99, 0);
        return out;
    }

    private void walk(AccessibilityNodeInfo n, List<Item> out, boolean inWeb, int clickDist, int depth) {
        if (n == null || depth > 60) return;
        Item it = new Item();
        it.n = n;
        CharSequence cls = n.getClassName();
        boolean web = inWeb || (cls != null && cls.toString().equals("android.webkit.WebView"));
        int cd = n.isClickable() ? 0 : clickDist + 1;
        it.inWeb = web;
        it.inClick = cd <= 3;
        String t = norm(n.getText());
        if (t.isEmpty()) t = norm(n.getContentDescription());
        it.text = t;
        it.index = out.size();
        n.getBoundsInScreen(it.r);
        out.add(it);
        for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), out, web, cd, depth + 1);
        it.endIdx = out.size() - 1;
    }

    /** innermost web nodes whose text == text */
    List<Item> leaves(List<Item> all, String text) {
        List<Item> hits = new ArrayList<>();
        for (Item it : all) if (it.inWeb && text.equals(it.text)) hits.add(it);
        List<Item> res = new ArrayList<>();
        for (Item a : hits) {
            boolean hasInner = false;
            for (Item b : hits) if (b != a && b.index > a.index && b.index <= a.endIdx) { hasInner = true; break; }
            if (!hasInner) res.add(a);
        }
        return res;
    }

    /** nearest question text before this button, e.g. "발열" for its "아니오" */
    String ctxOf(List<Item> all, Item leaf) {
        for (int j = leaf.index - 1; j >= 0; j--) {
            Item it = all.get(j);
            if (!it.inWeb || it.text.isEmpty() || it.inClick) continue;
            if (it.endIdx >= leaf.index) continue; // ancestor
            if (it.text.equals(leaf.text)) continue;
            return it.text;
        }
        return "";
    }

    Item find(List<Item> all, JSONObject s) {
        String text = s.optString("text");
        List<Item> cand = leaves(all, text);
        if (cand.isEmpty()) return null;
        String ctx = s.optString("ctx");
        if (!ctx.isEmpty()) {
            List<Item> f = new ArrayList<>();
            for (Item c : cand) if (ctx.equals(ctxOf(all, c))) f.add(c);
            if (f.size() == 1) return f.get(0);
        }
        int total = s.optInt("total", 0), occ = s.optInt("occ", -1);
        if (cand.size() == 1 && total <= 1) return cand.get(0);
        if (cand.size() > 1 && cand.size() == total && occ >= 0 && occ < total) return cand.get(occ);
        return AMBIGUOUS;
    }

    static final Item AMBIGUOUS = new Item();

    // ------------------------------------------------------------------ teaching

    private void snapshot() {
        List<Item> all = collect(chromeRoot());
        List<Snap> out = new ArrayList<>();
        java.util.Map<String, List<Item>> byText = new java.util.HashMap<>();
        for (Item it : all) if (it.inWeb && !it.text.isEmpty()) {
            if (!byText.containsKey(it.text)) byText.put(it.text, leaves(all, it.text));
        }
        for (java.util.Map.Entry<String, List<Item>> en : byText.entrySet()) {
            List<Item> ls = en.getValue();
            for (int i = 0; i < ls.size(); i++) {
                Snap sn = new Snap();
                sn.text = en.getKey(); sn.occ = i; sn.total = ls.size();
                sn.ctx = ctxOf(all, ls.get(i)); sn.r = new Rect(ls.get(i).r);
                out.add(sn);
            }
        }
        if (!out.isEmpty()) { lastSnap = out; lastSnapAt = System.currentTimeMillis(); }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (!"teach".equals(mode) || paused || picking) return;
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
                || e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            if (System.currentTimeMillis() - lastSnapAt > 400) snapshot();
            return;
        }
        if (e.getEventType() != AccessibilityEvent.TYPE_VIEW_CLICKED) return;
        if (System.currentTimeMillis() < ignoreClicksUntil) return;
        if (e.getPackageName() == null || !e.getPackageName().toString().startsWith("com.android.chrome")) return;
        // the tapped button's own text, reported by Android at the moment of the tap
        StringBuilder sb = new StringBuilder();
        for (CharSequence c : e.getText()) if (c != null) sb.append(c).append(' ');
        String evText = norm(sb.toString());
        if (evText.isEmpty()) evText = norm(e.getContentDescription());
        AccessibilityNodeInfo srcNode = e.getSource();
        Rect er = new Rect();
        if (srcNode != null) srcNode.getBoundsInScreen(er);
        if (!evText.isEmpty()) {
            Snap best = null;
            for (Snap sn : lastSnap) {
                if (!sn.text.equals(evText) && !(evText.contains(sn.text) && sn.text.length() > 1)) continue;
                boolean hit = !er.isEmpty() && Rect.intersects(er, sn.r);
                if (best == null || hit) { best = sn; if (hit && sn.text.equals(evText)) break; }
            }
            if (best != null) { addSnapStep(best); snapshot(); return; }
        }
        // no text from Android: use the page as it was BEFORE the tap (never the page after it)
        Snap byRect = null;
        if (!er.isEmpty()) {
            for (Snap sn : lastSnap) {
                if (er.contains(sn.r) || sn.r.contains(er.centerX(), er.centerY())) {
                    if (byRect == null || area(sn.r) < area(byRect.r)) byRect = sn;
                }
            }
        }
        snapshot();
        if (byRect != null) { addSnapStep(byRect); return; }
        Toast.makeText(this, "এই চাপটা চেনা যায়নি — \"👆 তালিকা থেকে\" দিয়ে যোগ করুন", Toast.LENGTH_LONG).show();
    }

    private static long area(Rect r) { return (long) r.width() * r.height(); }

    private void addStep(List<Item> all, Item it, boolean submit) {
        try {
            List<Item> same = leaves(all, it.text);
            Item leaf = it;
            for (Item s : same) if (s.index >= it.index && s.index <= it.endIdx) { leaf = s; break; }
            int occ = -1;
            for (int i = 0; i < same.size(); i++) if (same.get(i) == leaf) occ = i;
            JSONObject st = new JSONObject();
            st.put("kind", "click");
            st.put("text", leaf.text);
            st.put("ctx", ctxOf(all, leaf));
            st.put("occ", occ);
            st.put("total", same.size());
            if (submit) st.put("submit", true);
            int n = steps.length();
            if (n > 0) {
                JSONObject last = steps.optJSONObject(n - 1);
                if (last.optString("text").equals(st.optString("text")) && last.optString("ctx").equals(st.optString("ctx"))
                        && last.optInt("occ") == occ && !submit) return; // same tap reported twice
            }
            if (submit) {
                JSONArray keep = new JSONArray();
                for (int i = 0; i < steps.length(); i++) if (!steps.optJSONObject(i).optBoolean("submit")) keep.put(steps.optJSONObject(i));
                steps = keep;
            }
            steps.put(st);
        } catch (Exception ignored) {}
        teachOverlay();
    }

    private void addSnapStep(Snap sn) {
        try {
            JSONObject st = new JSONObject();
            st.put("kind", "click"); st.put("text", sn.text); st.put("ctx", sn.ctx);
            st.put("occ", sn.occ); st.put("total", sn.total);
            int n = steps.length();
            if (n > 0) {
                JSONObject last = steps.optJSONObject(n - 1);
                if (last.optString("text").equals(sn.text) && last.optString("ctx").equals(sn.ctx)
                        && last.optInt("occ") == sn.occ && !last.optBoolean("submit")) { teachOverlay(); return; }
            }
            steps.put(st);
        } catch (Exception ignored) {}
        teachOverlay();
    }

    private String label(JSONObject s) {
        String c = s.optString("ctx");
        return (s.optBoolean("submit") ? "[জমা] " : "") + (c.isEmpty() ? "" : c + " → ") + s.optString("text");
    }

    private void teachOverlay() {
        int n = steps.length();
        boolean hasSub = false;
        for (int i = 0; i < n; i++) if (steps.optJSONObject(i).optBoolean("submit")) hasSub = true;
        String s;
        if (paused) s = "⏸ রেকর্ড বন্ধ — এখন যা চাপবেন মনে রাখা হবে না।";
        else if (n == 0) s = "🎓 শেখানো চলছে।\n\"👆 তালিকা থেকে\" চেপে ক্রমমতো প্রতিটা বাটন/উত্তর বাছুন — অ্যাপ নিজে চেপে দেবে।\nশেষে \"🎯 জমা বাটন\" (তখন জমা হবে না), তারপর 💾 সেভ।";
        else s = "ধাপ " + n + "টি · শেষ: " + label(steps.optJSONObject(n - 1))
                + (hasSub ? "\n✅ জমা বাটন বাছা হয়েছে — এবার 💾 সেভ" : "\nশেষে \"🎯 জমা বাটন\" চাপুন");
        LinearLayout box = panel(s, Color.rgb(255, 248, 225));
        LinearLayout r1 = Ui.row(this);
        Button pause = Ui.button(this, paused ? "▶ রেকর্ড" : "⏸ রেকর্ড", Ui.BLUE);
        pause.setOnClickListener(v -> { paused = !paused; teachOverlay(); });
        Button add = Ui.button(this, "👆 তালিকা থেকে", Ui.GREEN);
        add.setOnClickListener(v -> pick(false));
        Button undo = Ui.button(this, "↩ বাদ", Ui.GREY);
        undo.setOnClickListener(v -> { if (steps.length() > 0) steps.remove(steps.length() - 1); teachOverlay(); });
        r1.addView(pause); r1.addView(add); r1.addView(undo);
        LinearLayout r2 = Ui.row(this);
        Button mark = Ui.button(this, "🎯 জমা বাটন", Ui.ORANGE);
        mark.setOnClickListener(v -> pick(true));
        Button save = Ui.button(this, "💾 সেভ", Ui.GREEN);
        save.setOnClickListener(v -> saveTeach());
        Button close = Ui.button(this, "✖", Ui.RED);
        close.setOnClickListener(v -> confirm("সেভ না করে বন্ধ করবেন?", this::stop));
        r2.addView(mark); r2.addView(save); r2.addView(close);
        box.addView(r1); box.addView(r2);
        show(box);
    }

    /** List the buttons on the current Chrome screen; picking one adds it WITHOUT tapping it. */
    private void pick(boolean submit) { pick(submit, 0); }

    private void pick(boolean submit, int attempt) {
        List<Item> all = collect(chromeRoot());
        boolean anyWeb = false;
        for (Item it : all) if (it.inWeb && !it.text.isEmpty()) { anyWeb = true; break; }
        if (!anyWeb && attempt < 6) { h.postDelayed(() -> pick(submit, attempt + 1), 600); return; }
        List<Item> opts = new ArrayList<>();
        List<String> names = new ArrayList<>();
        for (Item it : all) {
            if (!it.inWeb || it.text.isEmpty() || !it.inClick) continue; // off-screen buttons too
            boolean inner = true;
            for (int j = it.index + 1; j <= it.endIdx; j++) if (!all.get(j).text.isEmpty()) { inner = false; break; }
            if (!inner) continue;
            opts.add(it);
            String c = ctxOf(all, it);
            names.add((c.isEmpty() ? "" : c + " → ") + it.text);
        }
        if (opts.isEmpty()) { Toast.makeText(this, "এই স্ক্রিনে কোনো বাটন পাওয়া যায়নি। পেজটা একটু স্ক্রল করে আবার চেষ্টা করুন।", Toast.LENGTH_LONG).show(); return; }
        picking = true;
        AlertDialog d = new AlertDialog.Builder(new ContextThemeWrapper(this, android.R.style.Theme_Material_Light_Dialog_Alert))
                .setTitle(submit ? "কোনটা জমা বাটন?" : "কোন বাটন যোগ করবেন?")
                .setItems(names.toArray(new String[0]), (dd, w) -> {
                    picking = false;
                    Item chosen = opts.get(w);
                    addStep(all, chosen, submit);
                    if (!submit) {
                        // press it for the person, so the page moves on exactly as when tapped by hand
                        ignoreClicksUntil = System.currentTimeMillis() + 2000;
                        AccessibilityNodeInfo t = chosen.n;
                        for (int k = 0; k < 5 && t != null && !t.isClickable(); k++) t = t.getParent();
                        if (t == null) t = chosen.n;
                        final AccessibilityNodeInfo target = t;
                        target.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SHOW_ON_SCREEN.getId());
                        h.postDelayed(() -> { target.refresh(); if (!target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) tap(target); }, 300);
                    }
                })
                .setOnDismissListener(dd -> picking = false)
                .create();
        d.getWindow().setType(WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY);
        d.show();
    }

    private void saveTeach() {
        if (steps.length() == 0) { Toast.makeText(this, "এখনো কোনো ধাপ নেই", Toast.LENGTH_LONG).show(); return; }
        try {
            JSONArray ordered = new JSONArray();
            JSONObject sub = null;
            for (int i = 0; i < steps.length(); i++) {
                JSONObject s = steps.optJSONObject(i);
                if (s.optBoolean("submit")) sub = s; else ordered.put(s);
            }
            if (sub != null) ordered.put(sub);
            JSONObject t = Store.get(this, task.optString("id"));
            t.put("steps", ordered);
            t.put("engine", "chrome");
            Store.put(this, t);
            Scheduler.schedule(this, t);
            Toast.makeText(this, "সেভ হয়েছে ✓  (" + ordered.length() + "টি ধাপ)", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "সেভ হয়নি", Toast.LENGTH_LONG).show();
        }
        stop();
    }

    // ------------------------------------------------------------------ running

    private void tick(long delay) {
        final int my = ++token;
        h.postDelayed(() -> { if (my == token) runStep(); }, delay);
    }

    private void runStep() {
        if (!"fill".equals(mode) && !"submit".equals(mode)) return;
        AccessibilityNodeInfo root = chromeRoot();
        if (submitAt > 0) { afterSubmit(root); return; }
        if (idx >= end) { done(); return; }
        JSONObject s = steps.optJSONObject(idx);
        int limit = idx == 0 ? 35 : 15; // first step: give the page time to load
        if (root == null || !onRightPage(root)) {
            if (++tries > limit) { fail("Chrome-এ পেজটা খোলেনি।"); return; }
            tick(700); return;
        }
        List<Item> all = collect(root);
        Item it = find(all, s);
        if (it == AMBIGUOUS) {
            fail("ধাপ " + Bn.num(idx + 1) + " (" + label(s) + ") পেজে মিলছে না — অ্যাপ অনুমান করবে না।\nপেজ বদলে গেলে আবার শেখান।");
            return;
        }
        if (it == null) {
            if (++tries > limit) { fail(chromePopup ? "Chrome-এর একটা বার্তা পেজ ঢেকে রেখেছে। সেটা বন্ধ করে আবার চেষ্টা করুন।"
                    : "ধাপ " + Bn.num(idx + 1) + " (" + label(s) + ") পেজে পাওয়া যায়নি।"); return; }
            tick(700); return;
        }
        statusOverlay("⏳ ধাপ " + Bn.num(idx + 1) + " / " + Bn.num(end) + "\n" + label(s), Color.rgb(232, 245, 233), false, null);
        AccessibilityNodeInfo target = it.n;
        for (int k = 0; k < 5 && target != null && !target.isClickable(); k++) target = target.getParent();
        if (target == null) target = it.n;
        final AccessibilityNodeInfo t = target;
        t.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SHOW_ON_SCREEN.getId());
        h.postDelayed(() -> {
            t.refresh();
            boolean ok = t.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            if (!ok) tap(t);
            boolean wasSubmit = s.optBoolean("submit") && "submit".equals(mode);
            idx++; tries = 0;
            if (wasSubmit) { submitAt = System.currentTimeMillis(); submitText = s.optString("text"); dialogsAnswered = 0; }
            tick(800);
        }, 350);
    }

    private boolean onRightPage(AccessibilityNodeInfo root) {
        if (System.currentTimeMillis() - startedAt < 2500) return false;
        String host = Uri.parse(task.optString("url")).getHost();
        List<AccessibilityNodeInfo> bars = root.findAccessibilityNodeInfosByViewId("com.android.chrome:id/url_bar");
        if (bars == null || bars.isEmpty()) return true; // toolbar hidden while scrolling
        CharSequence u = bars.get(0).getText();
        if (host == null || u == null || u.length() == 0) return true;
        if (bars.get(0).isFocused()) return true; // address bar being edited: the page under it is still the same
        return u.toString().contains(host);
    }

    void tap(AccessibilityNodeInfo n) {
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        if (r.isEmpty()) return;
        Path p = new Path();
        p.moveTo(r.centerX(), r.centerY());
        dispatchGesture(new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p, 0, 60)).build(), null, null);
    }

    /** After the submit tap: answer the page's own "제출하시겠습니까?" with OK/확인, then check the form is really gone. */
    private int dialogsAnswered = 0;
    private String submitText = "";

    private AccessibilityNodeInfo findDialogOk() {
        try {
            for (AccessibilityWindowInfo w : getWindows()) {
                AccessibilityNodeInfo r = w.getRoot();
                if (r == null || r.getPackageName() == null || !r.getPackageName().toString().startsWith("com.android.chrome")) continue;
                for (String id : new String[]{"com.android.chrome:id/positive_button", "android:id/button1"}) {
                    List<AccessibilityNodeInfo> l = r.findAccessibilityNodeInfosByViewId(id);
                    if (l != null && !l.isEmpty()) return l.get(0);
                }
                // fallback: a native (not web page) button called OK / 확인
                for (Item it : collect(r)) {
                    if (it.inWeb) continue;
                    String t = it.text;
                    if ((t.equals("OK") || t.equals("확인") || t.equals("예")) && it.n.isClickable()) return it.n;
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private void afterSubmit(AccessibilityNodeInfo root) {
        AccessibilityNodeInfo ok = findDialogOk();
        if (ok != null) {
            // a page "alert" (only OK, no Cancel) means the page refused, e.g. "서명을 해주세요"
            String alertText = dialogAlertText();
            ok.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            dialogsAnswered++;
            if (alertText != null && !alertText.matches(".*(완료|되었|됐습니다|감사|저장했|정상).*")
                    && alertText.matches(".*(주세요|해주|하세요|선택|입력|필수|실패|오류|없습니다|안 됩니다).*")) {
                submitAt = 0;
                fail("পেজ জমা নেয়নি, পেজ বলছে: \"" + alertText + "\"" + alertHint(alertText));
                return;
            }
            tick(1500);
            return;
        }
        long since = System.currentTimeMillis() - submitAt;
        if (since > 2500 && root != null) {
            // success = the submit button is no longer on the page
            boolean stillThere = !leaves(collect(root), submitText).isEmpty();
            if (!stillThere) { submitAt = 0; done(); return; }
        }
        if (since > 15000) {
            submitAt = 0;
            fail("জমা বাটন চাপা হয়েছে, কিন্তু পেজ জমা নেয়নি মনে হচ্ছে (ফর্মটা এখনো আছে)।\nChrome-এ দেখে নিজে জমা দিন।");
            return;
        }
        tick(700);
    }

    /** Text of a Chrome page dialog that has only an OK button (an alert, not a yes/no question). */
    private String dialogAlertText() {
        try {
            for (AccessibilityWindowInfo w : getWindows()) {
                AccessibilityNodeInfo r = w.getRoot();
                if (r == null || r.getPackageName() == null || !r.getPackageName().toString().startsWith("com.android.chrome")) continue;
                boolean hasOk = false, hasCancel = false;
                AccessibilityNodeInfo okNode = null;
                for (String id : new String[]{"com.android.chrome:id/positive_button", "android:id/button1"}) {
                    List<AccessibilityNodeInfo> l = r.findAccessibilityNodeInfosByViewId(id);
                    if (l != null && !l.isEmpty()) { hasOk = true; okNode = l.get(0); }
                }
                for (String id : new String[]{"com.android.chrome:id/negative_button", "android:id/button2"}) {
                    List<AccessibilityNodeInfo> l = r.findAccessibilityNodeInfosByViewId(id);
                    if (l != null && !l.isEmpty()) hasCancel = true;
                }
                if (!hasOk || hasCancel) continue;
                // read only the dialog itself: climb from its OK button to the box that also holds the message
                AccessibilityNodeInfo box = okNode;
                for (int k = 0; k < 6 && box != null; k++) {
                    AccessibilityNodeInfo pnt = box.getParent();
                    if (pnt == null) break;
                    box = pnt;
                    boolean hasMsg = false;
                    for (Item it : collect(box)) if (!it.text.isEmpty() && !it.n.isClickable() && !it.inWeb) { hasMsg = true; break; }
                    if (hasMsg) break;
                }
                StringBuilder sb = new StringBuilder();
                for (Item it : collect(box == null ? r : box)) {
                    if (it.inWeb || it.text.isEmpty() || it.n.isClickable()) continue;
                    if (it.text.equals("OK") || it.text.equals("확인")) continue;
                    if (it.text.matches("^[\\w.-]+\\.[a-zA-Z]{2,}(/\\S*)?$") || it.text.contains("says") || it.text.contains("내용")) continue; // "<site> says" header
                    if (sb.length() > 0) sb.append(' ');
                    sb.append(it.text);
                }
                return sb.length() == 0 ? "" : sb.toString();
            }
        } catch (Exception ignored) {}
        return null;
    }

    private static String alertHint(String t) {
        if (t.contains("서명")) return "\nমানে: সই করা হয়নি। একবার নিজে সই করে জমা দিন, তারপর সই ফোনে সেভ থাকবে।";
        if (t.contains("답해") || t.contains("선택")) return "\nমানে: কোনো প্রশ্নের উত্তর বাদ পড়েছে। আবার শেখান।";
        if (t.contains("이상 내용")) return "\nমানে: সমস্যার কথা লিখতে হবে। Chrome-এ নিজে লিখে জমা দিন।";
        return "";
    }

    private void done() {
        String time = new SimpleDateFormat("dd/MM HH:mm", Locale.US).format(new Date());
        boolean hasSub = submitIndex() >= 0;
        if ("submit".equals(mode) && hasSub) {
            final boolean autoRun = fromNotification; // started by the notification or by unlocking: nobody needs to read the card
            saveLast("জমা হয়েছে " + time);
            try { JSONObject t = Store.get(this, task.optString("id")); if (t != null) { t.put("okAt", System.currentTimeMillis()); Store.put(this, t); } } catch (Exception ignored) {}
            JSONObject nx = Store.nextAfter(this, task.optString("id"));
            String nid = nx == null ? null : nx.optString("id");
            boolean taught = nx != null && nx.optJSONArray("steps") != null && nx.optJSONArray("steps").length() > 0;
            mode = "idle";
            if (fromNotification) {
                chainDone.add(task.optString("name"));
                chainIds.add(task.optString("id"));
                JSONObject same = (nx != null && taught) || unlockRun ? null : sameTimeNext(); // his tap: other links due at the same time today (unlock runs pick their own next one)
                if ((nx != null && taught) || same != null) { // the same tap covers the next link too, right away
                    JSONObject go = (nx != null && taught) ? nx : same;
                    String gid = go.optString("id");
                    statusOverlay("✅ " + task.optString("name") + " জমা হয়েছে।\n➡ এবার " + go.optString("name") + "…", Color.rgb(200, 230, 201), false, null);
                    ((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(gid.hashCode());
                    h.postDelayed(() -> start(gid, "submit"), 1200);
                    return;
                }
                fromNotification = false;
                AlarmReceiver.result(this, true, (chainDone.size() > 2 ? "✅ সবগুলো জমা হয়েছে " : chainDone.size() > 1 ? "✅ দুটোই জমা হয়েছে " : "✅ জমা হয়েছে ")
                        + new SimpleDateFormat("HH:mm", Locale.US).format(new Date()), android.text.TextUtils.join(" · ", chainDone));
                nextUnlock();
            }
            if (autoRun) {
                // submitted by itself: a short "✅" and the card goes away by itself; the notification keeps the result
                statusOverlay("✅ জমা হয়েছে (" + time + ")", Color.rgb(200, 230, 201), false, null);
                final View shown = overlay;
                h.postDelayed(() -> { if (overlay == shown && "idle".equals(mode)) removeOverlay(); }, 2500);
                return;
            }
            statusOverlay("✅ জমা হয়েছে (" + time + ") — পেজ জমা নিয়েছে। নিচে ফলাফল দেখে নিন।",
                    Color.rgb(200, 230, 201), true,
                    nx == null ? null : new Object[]{"➡ এবার: " + nx.optString("name"), (Runnable) () -> start(nid, taught ? "fill" : "teach")});
            final View shown = overlay;
            h.postDelayed(() -> { if (overlay == shown && "idle".equals(mode)) removeOverlay(); }, nx == null ? 8000 : 20000);
        } else {
            saveLast("ভরা হয়েছে " + time);
            String id = task.optString("id");
            mode = "idle";
            statusOverlay(hasSub ? "✏️ সব ভরা হয়েছে। Chrome-এ দেখে নিন, দরকার হলে বদলান, তারপর \"✅ জমা দিন\"।"
                            : "✏️ সব ভরা হয়েছে। পেজের জমা বাটন নিজে চাপুন।",
                    Color.rgb(255, 248, 225), true,
                    hasSub ? new Object[]{"✅ জমা দিন", (Runnable) () -> submitOnly(id)} : null);
        }
    }

    private void submitOnly(String id) {
        task = Store.get(this, id);
        steps = task.optJSONArray("steps");
        int sub = submitIndex();
        if (sub < 0) return;
        mode = "submit";
        idx = sub; end = sub + 1; tries = 0; submitAt = 0;
        startedAt = 0; // page is already open
        tick(100);
    }

    private void fail(String msg) {
        final boolean autoRun = fromNotification;
        if (fromNotification) {
            fromNotification = false;
            AlarmReceiver.result(this, false, "⚠ " + task.optString("name") + " জমা হয়নি",
                    (chainDone.isEmpty() ? "" : "✅ " + android.text.TextUtils.join(" · ", chainDone) + " জমা হয়েছে। ") + msg);
            nextUnlock();
        }
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) dumpPage();
        try { JSONObject t = Store.get(this, task.optString("id")); if (t != null) { t.put("failAt", System.currentTimeMillis()); Store.put(this, t); } } catch (Exception ignored) {}
        saveLast("সমস্যা " + new SimpleDateFormat("dd/MM HH:mm", Locale.US).format(new Date()));
        mode = "idle";
        statusOverlay("⚠️ " + msg + "\nকিছু জমা হয়নি — Chrome-এ নিজে দেখে জমা দিন।", Color.rgb(255, 205, 210), true, null);
        if (autoRun) { // the notification says what happened; don't leave the card over his screen
            final View shown = overlay;
            h.postDelayed(() -> { if (overlay == shown && "idle".equals(mode)) removeOverlay(); }, 20000);
        }
    }

    private void saveLast(String s) {
        try {
            JSONObject t = Store.get(this, task.optString("id"));
            if (t != null) { t.put("last", s); Store.put(this, t); }
        } catch (Exception ignored) {}
    }

    // ------------------------------------------------------------------ overlay

    private LinearLayout panel(String text, int bg) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(Ui.dp(this, 24));
        g.setStroke(Ui.dp(this, 2), Color.argb(70, 0, 0, 0));
        box.setBackground(g);
        box.setElevation(Ui.dp(this, 10));
        int p = Ui.dp(this, 16);
        box.setPadding(p, p, p, Ui.dp(this, 10));
        LinearLayout top = Ui.row(this);
        TextView t = Ui.text(this, text, 18, true);
        t.setLineSpacing(0, 1.1f);
        top.addView(t, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        Button move = Ui.button(this, overlayTop ? "⬇" : "⬆", Ui.GREY);
        move.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 48)));
        move.setOnClickListener(v -> { overlayTop = !overlayTop; ((Button) v).setText(overlayTop ? "⬇" : "⬆"); if (overlay != null) show(overlay); });
        top.addView(move);
        box.addView(top);
        return box;
    }

    private void statusOverlay(String text, int bg, boolean closable, Object[] action) {
        LinearLayout box = panel(text, bg);
        if (closable || action != null) {
            LinearLayout r = Ui.row(this);
            if (action != null) {
                Button a = Ui.button(this, (String) action[0], Ui.GREEN);
                a.setTextSize(19);
                a.setMinHeight(Ui.dp(this, 58));
                a.setOnClickListener(v -> ((Runnable) action[1]).run());
                r.addView(a);
            }
            Button c = Ui.button(this, "✖ বন্ধ", Ui.RED);
            c.setOnClickListener(v -> stop());
            r.addView(c);
            box.addView(r);
        } else {
            LinearLayout r = Ui.row(this);
            Button c = Ui.button(this, "✖ থামান", Ui.RED);
            c.setOnClickListener(v -> stop());
            r.addView(c);
            box.addView(r);
        }
        show(box);
    }

    private void show(View v) {
        if (wm == null) return;
        if (!"wrap".equals(v.getTag())) {
            android.widget.FrameLayout wrap = new android.widget.FrameLayout(this);
            wrap.setTag("wrap");
            int m = Ui.dp(this, 10);
            wrap.setPadding(m, m, m, m);
            wrap.setClipToPadding(false);
            wrap.addView(v, new android.widget.FrameLayout.LayoutParams(-1, -2));
            v = wrap;
        }
        if (overlay != null && overlay != v) { try { wm.removeView(overlay); } catch (Exception ignored) {} }
        else if (overlay == v) { try { wm.removeView(v); } catch (Exception ignored) {} }
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        if ("fill".equals(mode) || "submit".equals(mode)) lp.flags |= WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON; // don't let the screen lock mid-run
        lp.gravity = overlayTop ? Gravity.TOP : Gravity.BOTTOM;
        lp.y = Ui.dp(this, overlayTop ? 70 : 40);
        try { wm.addView(v, lp); overlay = v; Ui.dumpButtons(v, "status"); } catch (Exception ignored) { overlay = null; }
    }

    private void removeOverlay() {
        if (overlay != null && wm != null) { try { wm.removeView(overlay); } catch (Exception ignored) {} }
        overlay = null;
    }

    private void confirm(String q, Runnable yes) {
        AlertDialog d = new AlertDialog.Builder(new ContextThemeWrapper(this, android.R.style.Theme_Material_Light_Dialog_Alert))
                .setMessage(q).setPositiveButton("হ্যাঁ", (dd, w) -> yes.run()).setNegativeButton("না", null).create();
        d.getWindow().setType(WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY);
        d.show();
    }

    static boolean enabled(Context c) {
        String s = android.provider.Settings.Secure.getString(c.getContentResolver(),
                android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return s != null && s.contains(c.getPackageName() + "/");
    }
}
