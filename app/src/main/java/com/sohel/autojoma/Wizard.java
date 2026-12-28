package com.sohel.autojoma;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Step-by-step teaching: the app reads the page itself and asks one thing at a time on a big card.
 * The person only taps big answer buttons. Nothing is submitted while teaching.
 */
class Wizard {
    static final int GREEN = Color.rgb(22, 128, 92);      // #16805C
    static final int GREEN_LIGHT = Color.rgb(227, 244, 236);
    static final int RED = Color.rgb(198, 40, 40);
    static final int ORANGE = Color.rgb(230, 120, 0);
    static final int INK = Color.rgb(28, 32, 30);
    static final int MUTED = Color.rgb(96, 104, 100);

    private final AjService s;
    private final JSONObject task;
    private JSONArray steps = new JSONArray();
    private final Set<String> answered = new HashSet<>();
    private final Set<String> manualDone = new HashSet<>();
    private View card, frame;
    private boolean top = false, closed = false;
    private int token = 0, offlineTries = 0;
    private Page page;

    static class Unit { AjService.Item click, leaf; String label, key, ctx; int occ, total; }
    static class Question { String ctx; List<Unit> opts = new ArrayList<>(); }
    static class Page {
        List<AjService.Item> all; List<Unit> units = new ArrayList<>(); List<Question> qs = new ArrayList<>();
        boolean editable, signature; String sig = "";
    }

    Wizard(AjService s, JSONObject task) { this.s = s; this.task = task; }

    // ------------------------------------------------------------------ flow

    void begin() {
        s.openChrome();
        showLoading("Chrome-এ পেজ খোলা হচ্ছে…");
        readPage(3000, this::decide);
    }

    void close() {
        closed = true;
        token++;
        removeFrame();
        if (card != null) { try { s.wm.removeView(card); } catch (Exception ignored) {} card = null; }
    }

    /** Read the page, retrying while Chrome is still building it. */
    private void readPage(long delay, Runnable then) {
        final int my = ++token;
        final int[] tries = {0};
        Runnable r = new Runnable() {
            @Override public void run() {
                if (closed || my != token) return;
                AccessibilityNodeInfo root = s.chromeRoot();
                Page p = (root != null && rightHost(root)) ? analyze(root) : null;
                if (p != null && !p.units.isEmpty()) { page = p; then.run(); return; }
                if (s.chromePopup && tries[0] == 4 && !top) { top = true; } // keep Chrome's own pop-up buttons visible
                if (++tries[0] > 20) {
                    if (s.chromePopup) top = true;
                    showError(s.chromePopup
                            ? "Chrome-এর একটা বার্তা পেজ ঢেকে রেখেছে। সেটা বন্ধ করে (যেমন \"No thanks\") \"আবার চেষ্টা\" চাপুন।"
                            : "পেজের বাটন পড়া যাচ্ছে না।\nChrome-এ পেজটা পুরো খুলেছে কিনা দেখুন, তারপর \"আবার চেষ্টা\" চাপুন।");
                    return;
                }
                s.h.postDelayed(this, 700);
            }
        };
        s.h.postDelayed(r, delay);
    }

    private boolean rightHost(AccessibilityNodeInfo root) {
        String host = Uri.parse(task.optString("url")).getHost();
        List<AccessibilityNodeInfo> bars = root.findAccessibilityNodeInfosByViewId("com.android.chrome:id/url_bar");
        if (host == null || bars == null || bars.isEmpty()) return true;
        CharSequence u = bars.get(0).getText();
        return u == null || u.length() == 0 || u.toString().contains(host);
    }

    private void decide() {
        if (closed || page == null) return;
        android.util.Log.i("AJ", "wizard page: units=" + page.units.size() + " questions=" + page.qs.size()
                + " editable=" + page.editable + " signature=" + page.signature + " steps=" + steps.length() + " sig=" + page.sig);
        for (AjService.Item it : page.all) {
            if (it.inWeb && (it.text.startsWith("Dino game") || it.text.startsWith("ERR_") || it.text.equals("No internet"))) {
                if (offlineTries++ < 4) { // mobile data can be slow to wake up: open the page again a few times
                    showLoading("ইন্টারনেটের অপেক্ষা… পেজ আবার খুলছি");
                    s.openChrome();
                    readPage(5000, this::decide);
                    return;
                }
                showError("পেজটা খোলেনি, ইন্টারনেট নেই মনে হচ্ছে। ইন্টারনেট চালু করে \"আবার চেষ্টা\" চাপুন।");
                return;
            }
        }
        Question next = null;
        int remaining = 0, answeredHere = 0;
        for (Question q : page.qs) {
            if (answered.contains(q.ctx)) answeredHere++;
            else { remaining++; if (next == null) next = q; }
        }
        if (next != null) { showQuestion(next, remaining); return; }
        if (page.signature && !manualDone.contains(page.sig)) { showManual(true); return; }
        if (answeredHere > 0) { showSubmit(); return; }
        if (page.editable && !manualDone.contains(page.sig)) { showManual(false); return; }
        showNav();
    }

    // ------------------------------------------------------------------ reading the page

    private static boolean isEdit(AjService.Item it) {
        CharSequence c = it.n.getClassName();
        return c != null && c.toString().equals("android.widget.EditText");
    }

    private boolean subtreeHasText(List<AjService.Item> all, AjService.Item d) {
        for (int k = d.index; k <= d.endIdx; k++) if (!all.get(k).text.isEmpty()) return true;
        return false;
    }

    Page analyze(AccessibilityNodeInfo root) {
        Page p = new Page();
        p.all = s.collect(root);
        List<AjService.Item> all = p.all;
        boolean sigWord = false, savedSig = false, clearBtn = false;
        for (AjService.Item it : all) {
            if (!it.inWeb) continue;
            if (isEdit(it) && it.n.isVisibleToUser()) p.editable = true;
            if (it.text.contains("서명")) sigWord = true;
            if (it.text.contains("저장된 서명")) savedSig = true;
            if (it.text.equals("지우기")) clearBtn = true;
        }
        p.signature = sigWord && !savedSig && clearBtn;

        for (AjService.Item it : all) {
            if (!it.inWeb || !it.n.isClickable() || isEdit(it)) continue;
            CharSequence cls = it.n.getClassName();
            if (cls != null && cls.toString().equals("android.webkit.WebView")) continue;
            boolean innerClickable = false;
            for (int j = it.index + 1; j <= it.endIdx; j++) {
                AjService.Item d = all.get(j);
                if (d.n.isClickable() && subtreeHasText(all, d)) { innerClickable = true; break; }
            }
            if (innerClickable) continue;
            List<AjService.Item> texts = new ArrayList<>();
            for (int j = it.index; j <= it.endIdx; j++) {
                AjService.Item d = all.get(j);
                if (d.text.isEmpty()) continue;
                boolean inner = true;
                for (int k = j + 1; k <= d.endIdx; k++) if (!all.get(k).text.isEmpty()) { inner = false; break; }
                if (inner) texts.add(d);
            }
            if (texts.isEmpty() || texts.size() > 6) continue;
            p.units.add(unit(all, it, texts));
        }
        if (p.units.isEmpty()) {
            // page marks nothing as clickable: fall back to text near a clickable parent
            for (AjService.Item it : all) {
                if (!it.inWeb || it.text.isEmpty() || !it.inClick) continue;
                boolean inner = true;
                for (int k = it.index + 1; k <= it.endIdx; k++) if (!all.get(k).text.isEmpty()) { inner = false; break; }
                if (!inner) continue;
                List<AjService.Item> one = new ArrayList<>();
                one.add(it);
                p.units.add(unit(all, it, one));
            }
        }
        // questions: 2–12 short answers sharing the same question text, side by side
        for (int i = 0; i < p.units.size(); ) {
            Unit u = p.units.get(i);
            int j = i + 1;
            while (j < p.units.size() && !u.ctx.isEmpty() && u.ctx.equals(p.units.get(j).ctx)) j++;
            int n = j - i;
            boolean shortAll = true;
            for (int k = i; k < j; k++) {
                String lb = p.units.get(k).label;
                if (lb.length() > 14) shortAll = false;
                // a list of places to go (지게차 1호기 점검 ▸) is a way to the next page, not an answer
                if (lb.matches(".*[▸▶►›»→>].*")) shortAll = false;
                // a group with the page's submit button (점검 완료, 제출) is never an answer: teaching must not press it
                if (looksSubmit(lb)) shortAll = false;
            }
            if (!u.ctx.isEmpty() && n >= 2 && n <= 12 && shortAll) {
                Question q = new Question();
                q.ctx = u.ctx;
                for (int k = i; k < j; k++) q.opts.add(p.units.get(k));
                p.qs.add(q);
            }
            i = j;
        }
        StringBuilder sig = new StringBuilder();
        for (int i = 0; i < Math.min(6, p.units.size()); i++) sig.append(p.units.get(i).label).append('|');
        p.sig = sig.toString();
        return p;
    }

    private Unit unit(List<AjService.Item> all, AjService.Item click, List<AjService.Item> texts) {
        Unit u = new Unit();
        u.click = click;
        u.leaf = texts.get(0);
        u.key = u.leaf.text;
        StringBuilder b = new StringBuilder();
        List<String> seen = new ArrayList<>();
        for (AjService.Item t : texts) {
            if (seen.contains(t.text)) continue;
            seen.add(t.text);
            if (b.length() > 0) b.append(" · ");
            b.append(t.text);
        }
        u.label = b.toString();
        List<AjService.Item> same = s.leaves(all, u.key);
        u.total = same.size();
        u.occ = -1;
        for (int i = 0; i < same.size(); i++) if (same.get(i) == u.leaf) u.occ = i;
        u.ctx = s.ctxOf(all, u.leaf);
        return u;
    }

    private boolean isAnswerUnit(Unit u) {
        for (Question q : page.qs) if (q.opts.contains(u)) return true;
        return false;
    }

    private static boolean looksSubmit(String label) {
        return label.matches(".*(완료|제출|저장|등록|전송|Submit|submit|Done|done).*");
    }

    // ------------------------------------------------------------------ recording

    private JSONObject stepOf(Unit u, String ctx) throws Exception {
        JSONObject st = new JSONObject();
        st.put("kind", "click");
        st.put("text", u.key);
        st.put("ctx", ctx);
        st.put("occ", u.occ);
        st.put("total", u.total);
        st.put("label", u.label);
        return st;
    }

    private void answer(Question q, Unit opt) {
        haptic();
        try {
            JSONObject st = stepOf(opt, q.ctx);
            st.put("q", q.ctx);
            JSONArray opts = new JSONArray();
            for (Unit o : q.opts) {
                JSONObject oj = new JSONObject();
                oj.put("text", o.key); oj.put("occ", o.occ); oj.put("total", o.total);
                opts.put(oj);
            }
            st.put("opts", opts);
            JSONArray keep = new JSONArray();
            for (int i = 0; i < steps.length(); i++) if (!q.ctx.equals(steps.optJSONObject(i).optString("q"))) keep.put(steps.optJSONObject(i));
            keep.put(st);
            steps = keep;
        } catch (Exception ignored) {}
        answered.add(q.ctx);
        showLoading("উত্তর চাপা হচ্ছে…");
        highlightAndClick(opt.click, GREEN, true, () -> readPage(600, this::decide));
    }

    private void nav(Unit u) {
        haptic();
        try {
            JSONObject st = stepOf(u, u.ctx);
            st.put("nav", true);
            steps.put(st);
        } catch (Exception ignored) {}
        showLoading("পরের পাতা খোলা হচ্ছে…");
        highlightAndClick(u.click, GREEN, true, () -> readPage(1200, this::decide));
    }

    private void markSubmit(Unit u) {
        haptic();
        try {
            JSONObject st = stepOf(u, u.ctx);
            st.put("submit", true);
            JSONArray keep = new JSONArray();
            for (int i = 0; i < steps.length(); i++) if (!steps.optJSONObject(i).optBoolean("submit")) keep.put(steps.optJSONObject(i));
            keep.put(st);
            steps = keep;
        } catch (Exception ignored) {}
        // show where it is, but never press it while teaching
        highlightAndClick(u.click, ORANGE, false, () -> s.h.postDelayed(this::showReview, 900));
    }

    private void back() {
        int n = steps.length();
        if (n == 0) return;
        JSONObject last = steps.optJSONObject(n - 1);
        steps.remove(n - 1);
        haptic();
        if (last.has("q")) { answered.remove(last.optString("q")); readPage(100, this::decide); return; }
        if (last.optBoolean("submit")) { showSubmit(); return; }
        replay(); // a page change can't be undone by itself: open the page again and repeat the steps before it
    }

    private void replay() {
        answered.clear();
        for (int i = 0; i < steps.length(); i++) if (steps.optJSONObject(i).has("q")) answered.add(steps.optJSONObject(i).optString("q"));
        showLoading("আগের ধাপে ফিরছি…");
        s.openChrome();
        replayStep(0, 0, 3000);
    }

    private void replayStep(int i, int tries, long delay) {
        final int my = ++token;
        s.h.postDelayed(() -> {
            if (closed || my != token) return;
            if (i >= steps.length()) { readPage(500, this::decide); return; }
            JSONObject st = steps.optJSONObject(i);
            if (st.optBoolean("submit")) { replayStep(i + 1, 0, 0); return; }
            AccessibilityNodeInfo root = s.chromeRoot();
            AjService.Item it = root == null ? null : s.find(s.collect(root), st);
            if (it == null || it == AjService.AMBIGUOUS) {
                if (tries > 20) { showError("আগের অবস্থায় ফেরা গেল না। \"নতুন করে শুরু\" চাপুন।"); return; }
                replayStep(i, tries + 1, 700);
                return;
            }
            clickNode(it);
            replayStep(i + 1, 0, 900);
        }, delay);
    }

    private void save(boolean thenTest) {
        if (submitStep() == null) {
            Toast.makeText(s, "জমা বাটন এখনো বাছা হয়নি", Toast.LENGTH_LONG).show();
            showSubmit();
            return;
        }
        try {
            JSONArray ordered = new JSONArray();
            JSONObject sub = null;
            for (int i = 0; i < steps.length(); i++) {
                JSONObject st = steps.optJSONObject(i);
                if (st.optBoolean("submit")) sub = st; else ordered.put(st);
            }
            ordered.put(sub);
            JSONObject t = Store.get(s, task.optString("id"));
            t.put("steps", ordered);
            t.put("engine", "chrome");
            t.put("teachVer", 3);
            t.remove("last");
            Store.put(s, t);
            Scheduler.schedule(s, t);
        } catch (Exception e) {
            showError("সেভ হয়নি। আবার চেষ্টা করুন।");
            return;
        }
        haptic();
        String id = task.optString("id");
        if (thenTest) {
            close();
            s.wizard = null;
            Toast.makeText(s, "সেভ হয়েছে ✓ এখন পরীক্ষা চলছে, জমা হবে না", Toast.LENGTH_LONG).show();
            s.start(id, "fill");
            return;
        }
        LinearLayout c = cardBox();
        c.addView(big("✅ সেভ হয়েছে", 24, GREEN, true));
        c.addView(body("মোট " + Bn.num(steps.length()) + "টি ধাপ মনে রাখা হয়েছে। প্রতিদিন ঠিক সময়ে নোটিফিকেশন আসবে, সেখানে এক ট্যাপে জমা হবে।"));
        Button ok = pill("ঠিক আছে", GREEN, Color.WHITE);
        ok.setOnClickListener(v -> { close(); s.wizard = null; s.stop(); });
        c.addView(ok, fullWidth(60));
        present(c);
        final View shown = card;
        s.h.postDelayed(() -> { if (card == shown) { close(); s.wizard = null; } }, 12000);
    }

    private JSONObject submitStep() {
        for (int i = 0; i < steps.length(); i++) if (steps.optJSONObject(i).optBoolean("submit")) return steps.optJSONObject(i);
        return null;
    }

    // ------------------------------------------------------------------ cards

    private void showQuestion(Question q, int remaining) {
        int k = steps.length() + 1, total = steps.length() + remaining + 1;
        LinearLayout c = cardBox();
        c.addView(header(k, total));
        TextView ko = big(Bn.clean(q.ctx), 17, MUTED, false);
        c.addView(ko);
        String bn = Bn.question(q.ctx);
        if (!bn.isEmpty()) c.addView(big(bn, 23, INK, true));
        List<String> labels = new ArrayList<>();
        for (Unit o : q.opts) labels.add(o.key);
        String normal = Bn.normal(q.ctx, labels);
        LinearLayout row = new LinearLayout(s);
        row.setOrientation(q.opts.size() > 2 ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        for (Unit o : q.opts) {
            boolean isNormal = o.key.equals(normal);
            Button b = pill(Bn.both(o.key), isNormal ? GREEN_LIGHT : Color.WHITE, isNormal ? GREEN : INK);
            b.setTextSize(21);
            ((GradientDrawable) b.getBackground()).setStroke(dp(isNormal ? 3 : 2), isNormal ? GREEN : Color.rgb(200, 204, 202));
            b.setOnClickListener(v -> answer(q, o));
            LinearLayout.LayoutParams lp = q.opts.size() > 2
                    ? new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(64))
                    : new LinearLayout.LayoutParams(0, dp(72), 1);
            lp.setMargins(dp(5), dp(6), dp(5), dp(6));
            row.addView(b, lp);
        }
        c.addView(row);
        if (!normal.isEmpty()) c.addView(small("হালকা সবুজটা সাধারণ দিনের উত্তর।"));
        c.addView(footer(true));
        present(c);
    }

    private void showNav() {
        LinearLayout c = cardBox();
        c.addView(header(steps.length() + 1, 0));
        c.addView(big("পরের পাতায় যেতে কোনটা চাপবেন?", 22, INK, true));
        c.addView(small("নিচের যেটা বাছবেন, অ্যাপ নিজে সেটা চেপে দেবে।"));
        LinearLayout list = new LinearLayout(s);
        list.setOrientation(LinearLayout.VERTICAL);
        List<Unit> sorted = new ArrayList<>();
        for (Unit u : page.units) if (u.label.length() > 1) sorted.add(u);
        for (Unit u : page.units) if (u.label.length() <= 1) sorted.add(u);
        int shown = 0;
        for (Unit u : sorted) {
            if (shown++ >= 40) break; // the list scrolls: show every button, the last ones are often 제출/জমা
            list.addView(chip(u, false, v -> nav(u)));
        }
        c.addView(scroll(list, 0.38f));
        LinearLayout r = row();
        Button self = pill("🖐 নিজে কিছু করব", Color.WHITE, INK);
        self.setOnClickListener(v -> showManual(false));
        Button here = pill("🎯 জমা বাটন এখানে", Color.WHITE, ORANGE);
        here.setOnClickListener(v -> showSubmit());
        r.addView(self, weight(54)); r.addView(here, weight(54));
        c.addView(r);
        c.addView(footer(true));
        present(c);
    }

    private void showManual(boolean signature) {
        LinearLayout c = cardBox();
        c.addView(header(steps.length() + 1, 0));
        c.addView(big("✍ এটা আপনি নিজে করুন", 22, INK, true));
        c.addView(body(signature
                ? "পেজে সই করার ঘর আছে। নিজে সই করুন। সই একবার ফোনে সেভ হলে পরের বার আর লাগবে না।\nহয়ে গেলে \"পরের ধাপ\" চাপুন।"
                : "এই পাতার কাজটা নিজে করুন, যেমন নাম খুঁজে নিজের নাম বাছা। এটা মনে রাখা হবে না।\nহয়ে গেলে \"পরের ধাপ\" চাপুন।"));
        Button next = pill("পরের ধাপ ➜", GREEN, Color.WHITE);
        next.setTextSize(20);
        next.setOnClickListener(v -> { manualDone.add(page.sig); haptic(); showLoading("পেজ পড়া হচ্ছে…"); readPage(400, this::decide); });
        c.addView(next, fullWidth(62));
        c.addView(footer(true));
        present(c);
    }

    private void showSubmit() {
        LinearLayout c = cardBox();
        c.addView(header(steps.length() + 1, steps.length() + 1));
        c.addView(big("শেষ ধাপ: কোনটা জমা বাটন?", 22, INK, true));
        c.addView(small("এখন জমা হবে না। শুধু দেখিয়ে দিন।"));
        LinearLayout list = new LinearLayout(s);
        list.setOrientation(LinearLayout.VERTICAL);
        List<Unit> cand = new ArrayList<>();
        for (Unit u : page.units) if (!isAnswerUnit(u) && looksSubmit(u.label)) cand.add(u);
        for (Unit u : page.units) if (!isAnswerUnit(u) && !looksSubmit(u.label) && u.label.length() > 1) cand.add(u);
        boolean first = true;
        int shown = 0;
        for (Unit u : cand) {
            if (shown++ >= 40) break; // the list scrolls: show every button, the last ones are often 제출/জমা
            boolean rec = first && looksSubmit(u.label);
            list.addView(chip(u, rec, v -> markSubmit(u)));
            first = false;
        }
        c.addView(scroll(list, 0.36f));
        Button more = pill("আরও প্রশ্ন বা পরের পাতা আছে", Color.WHITE, INK);
        more.setOnClickListener(v -> showNav());
        c.addView(more, fullWidth(54));
        c.addView(footer(true));
        present(c);
    }

    private void showReview() {
        LinearLayout c = cardBox();
        c.addView(big("সব ঠিক আছে কি?", 23, INK, true));
        c.addView(small("সেভের আগে একবার দেখে নিন। ✏ চাপলে উত্তর বদলাবে, 🗑 চাপলে মুছবে।"));
        LinearLayout list = new LinearLayout(s);
        list.setOrientation(LinearLayout.VERTICAL);
        for (int i = 0; i < steps.length(); i++) {
            final int at = i;
            JSONObject st = steps.optJSONObject(i);
            LinearLayout r = row();
            r.setPadding(0, dp(4), 0, dp(4));
            TextView t = big(Bn.num(i + 1) + ". " + reviewLabel(st), 17, st.optBoolean("submit") ? ORANGE : INK, false);
            r.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            JSONArray opts = st.optJSONArray("opts");
            if (opts != null && opts.length() > 1) {
                Button e = pill("✏", Color.WHITE, INK);
                e.setOnClickListener(v -> editAnswer(at));
                r.addView(e, new LinearLayout.LayoutParams(dp(52), dp(48)));
            }
            Button d = pill("🗑", Color.WHITE, RED);
            d.setOnClickListener(v -> {
                JSONObject gone = steps.optJSONObject(at);
                steps.remove(at);
                if (gone.has("q")) answered.remove(gone.optString("q"));
                showReview();
            });
            r.addView(d, new LinearLayout.LayoutParams(dp(52), dp(48)));
            list.addView(r);
        }
        c.addView(scroll(list, 0.42f));
        Button save = pill("💾 সেভ করুন", GREEN, Color.WHITE);
        save.setTextSize(21);
        save.setOnClickListener(v -> save(false));
        c.addView(save, fullWidth(64));
        Button test = pill("🧪 এখনই পরীক্ষা করুন (জমা হবে না)", Color.WHITE, GREEN);
        ((GradientDrawable) test.getBackground()).setStroke(dp(2), GREEN);
        test.setOnClickListener(v -> save(true));
        c.addView(test, fullWidth(56));
        c.addView(footer(true));
        present(c);
    }

    private String reviewLabel(JSONObject st) {
        String text = st.optString("text");
        if (st.optBoolean("submit")) return "জমা বাটন: " + Bn.both(st.optString("label", text));
        if (st.has("q")) {
            String q = Bn.question(st.optString("q"));
            if (q.isEmpty()) { q = Bn.clean(st.optString("q")); if (q.length() > 22) q = q.substring(0, 22) + "…"; }
            List<String> labels = new ArrayList<>();
            JSONArray o = st.optJSONArray("opts");
            if (o != null) for (int i = 0; i < o.length(); i++) labels.add(o.optJSONObject(i).optString("text"));
            String normal = Bn.normal(st.optString("q"), labels);
            String mark = normal.isEmpty() ? "" : (normal.equals(text) ? " ✅" : " ⚠");
            String bw = Bn.word(text);
            return q + " → " + (bw.isEmpty() ? text : bw) + mark;
        }
        return "চাপবে: " + Bn.both(st.optString("label", text));
    }

    private void editAnswer(int at) {
        JSONObject st = steps.optJSONObject(at);
        JSONArray o = st.optJSONArray("opts");
        String[] names = new String[o.length()];
        for (int i = 0; i < o.length(); i++) names[i] = Bn.both(o.optJSONObject(i).optString("text"));
        AlertDialog d = new AlertDialog.Builder(new ContextThemeWrapper(s, android.R.style.Theme_Material_Light_Dialog_Alert))
                .setTitle("উত্তর বাছুন")
                .setItems(names, (dd, w) -> {
                    try {
                        JSONObject pick = o.optJSONObject(w);
                        st.put("text", pick.optString("text"));
                        st.put("label", pick.optString("text"));
                        st.put("occ", pick.optInt("occ"));
                        st.put("total", pick.optInt("total"));
                    } catch (Exception ignored) {}
                    showReview();
                }).create();
        d.getWindow().setType(WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY);
        d.show();
    }

    private void showLoading(String msg) {
        LinearLayout c = cardBox();
        LinearLayout r = row();
        ProgressBar pb = new ProgressBar(s);
        pb.setIndeterminateTintList(ColorStateList.valueOf(GREEN));
        r.addView(pb, new LinearLayout.LayoutParams(dp(40), dp(40)));
        TextView t = big(msg, 19, INK, true);
        t.setPadding(dp(12), 0, 0, 0);
        r.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        c.addView(r);
        present(c);
    }

    private void showError(String msg) {
        android.util.Log.i("AJ", "wizard error: " + msg);
        LinearLayout c = cardBox();
        ((GradientDrawable) c.getBackground()).setStroke(dp(3), RED);
        c.addView(big("⚠ " + msg, 18, RED, true));
        LinearLayout r = row();
        Button again = pill("🔄 আবার চেষ্টা", GREEN, Color.WHITE);
        again.setOnClickListener(v -> {
            showLoading("পেজ পড়া হচ্ছে…");
            offlineTries = 0;
            if (steps.length() == 0) { s.openChrome(); readPage(2500, this::decide); } else readPage(300, this::decide);
        });
        Button restart = pill("নতুন করে শুরু", Color.WHITE, INK);
        restart.setOnClickListener(v -> { steps = new JSONArray(); answered.clear(); manualDone.clear(); begin(); });
        r.addView(again, weight(56)); r.addView(restart, weight(56));
        c.addView(r);
        Button old = pill("👆 তালিকা থেকে বাছুন (পুরনো পদ্ধতি)", Color.WHITE, Color.rgb(25, 103, 210));
        old.setOnClickListener(v -> { String id = task.optString("id"); close(); s.wizard = null; s.start(id, "teachlist"); });
        c.addView(old, fullWidth(52));
        c.addView(footer(false));
        present(c);
    }

    // ------------------------------------------------------------------ pieces

    private LinearLayout header(int k, int total) {
        LinearLayout box = new LinearLayout(s);
        box.setOrientation(LinearLayout.VERTICAL);
        LinearLayout r = row();
        String title = total > 0 ? "ধাপ " + Bn.num(k) + " / " + Bn.num(total) : "ধাপ " + Bn.num(k);
        TextView t = big("🎓 " + title, 16, GREEN, true);
        r.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        box.addView(r);
        if (total > 0) {
            ProgressBar pb = new ProgressBar(s, null, android.R.attr.progressBarStyleHorizontal);
            pb.setMax(total * 100);
            pb.setProgressTintList(ColorStateList.valueOf(GREEN));
            pb.setProgressBackgroundTintList(ColorStateList.valueOf(Color.rgb(220, 232, 226)));
            pb.setProgress((k - 1) * 100);
            ObjectAnimator.ofInt(pb, "progress", Math.max(0, k - 2) * 100, (k - 1) * 100).setDuration(400).start();
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10));
            lp.setMargins(0, dp(6), 0, dp(10));
            box.addView(pb, lp);
        }
        return box;
    }

    private LinearLayout footer(boolean withBack) {
        LinearLayout r = row();
        r.setPadding(0, dp(8), 0, 0);
        if (withBack && steps.length() > 0) {
            Button b = pill("↩ পিছনে", Color.WHITE, INK);
            b.setTextSize(16);
            b.setOnClickListener(v -> back());
            r.addView(b, weight(50));
        }
        Button move = pill(top ? "⬇ নিচে" : "⬆ ওপরে", Color.WHITE, INK);
        move.setTextSize(16);
        move.setOnClickListener(v -> { top = !top; if (card != null) place(card, true); ((Button) v).setText(top ? "⬇ নিচে" : "⬆ ওপরে"); });
        r.addView(move, weight(50));
        Button x = pill("✖ বাতিল", Color.WHITE, RED);
        x.setTextSize(16);
        x.setOnClickListener(v -> confirm("শেখানো বাতিল করবেন? কিছুই সেভ হবে না।", () -> { close(); s.wizard = null; s.stop(); }));
        r.addView(x, weight(50));
        return r;
    }

    private View chip(Unit u, boolean recommended, View.OnClickListener l) {
        String bn = Bn.word(u.key);
        String text = u.label + (bn.isEmpty() ? "" : "\n" + bn);
        Button b = pill(text, recommended ? GREEN_LIGHT : Color.WHITE, recommended ? GREEN : INK);
        b.setTextSize(18);
        b.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        b.setPadding(dp(18), dp(10), dp(18), dp(10));
        ((GradientDrawable) b.getBackground()).setStroke(dp(recommended ? 3 : 2), recommended ? GREEN : Color.rgb(200, 204, 202));
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(5), 0, dp(5));
        b.setLayoutParams(lp);
        b.setMinHeight(dp(58));
        return b;
    }

    private ScrollView scroll(View inner, float maxFrac) {
        int max = (int) (s.getResources().getDisplayMetrics().heightPixels * maxFrac);
        ScrollView sv = new ScrollView(s) {
            @Override protected void onMeasure(int w, int h) {
                super.onMeasure(w, MeasureSpec.makeMeasureSpec(max, MeasureSpec.AT_MOST));
            }
        };
        sv.addView(inner);
        return sv;
    }

    private LinearLayout cardBox() {
        LinearLayout c = new LinearLayout(s);
        c.setOrientation(LinearLayout.VERTICAL);
        int p = dp(18);
        c.setPadding(p, p, p, dp(12));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(dp(26));
        g.setStroke(dp(2), Color.argb(90, 22, 128, 92));
        c.setBackground(g);
        c.setElevation(dp(10));
        return c;
    }

    private TextView big(String text, int sp, int color, boolean bold) {
        TextView t = new TextView(s);
        t.setText(text);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setLineSpacing(0, 1.12f);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(0, dp(3), 0, dp(3));
        return t;
    }

    private TextView body(String text) { return big(text, 18, INK, false); }

    private TextView small(String text) { return big(text, 15, MUTED, false); }

    private Button pill(String text, int bg, int fg) {
        Button b = new Button(s);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(18);
        b.setTextColor(fg);
        GradientDrawable g = new GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(dp(18));
        if (bg == Color.WHITE) g.setStroke(dp(2), Color.rgb(200, 204, 202));
        b.setBackground(g);
        b.setStateListAnimator(null);
        b.setPadding(dp(10), dp(6), dp(10), dp(6));
        return b;
    }

    private LinearLayout row() {
        LinearLayout r = new LinearLayout(s);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        return r;
    }

    private LinearLayout.LayoutParams weight(int hdp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(hdp), 1);
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        return lp;
    }

    private LinearLayout.LayoutParams fullWidth(int hdp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(hdp));
        lp.setMargins(dp(4), dp(6), dp(4), dp(4));
        return lp;
    }

    private int dp(int v) { return Ui.dp(s, v); }

    private void haptic() {
        if (card != null) card.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING);
    }

    private void confirm(String q, Runnable yes) {
        AlertDialog d = new AlertDialog.Builder(new ContextThemeWrapper(s, android.R.style.Theme_Material_Light_Dialog_Alert))
                .setMessage(q).setPositiveButton("হ্যাঁ", (dd, w) -> yes.run()).setNegativeButton("না", null).create();
        d.getWindow().setType(WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY);
        d.show();
    }

    // ------------------------------------------------------------------ windows

    private void present(LinearLayout c) {
        if (closed || s.wm == null) return;
        FrameLayout wrap = new FrameLayout(s);
        int m = dp(10);
        wrap.setPadding(m, m, m, m);
        wrap.setClipToPadding(false);
        wrap.addView(c, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        if (card != null) { try { s.wm.removeView(card); } catch (Exception ignored) {} }
        card = wrap;
        place(wrap, false);
        c.setAlpha(0f);
        c.setTranslationY(dp(top ? -24 : 24));
        c.animate().alpha(1f).translationY(0).setDuration(220).start();
        Ui.dumpButtons(wrap, "wizard");
    }

    private void place(View v, boolean update) {
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        lp.gravity = top ? Gravity.TOP : Gravity.BOTTOM;
        lp.y = dp(top ? 70 : 40);
        try {
            if (update) { s.wm.updateViewLayout(v, lp); Ui.dumpButtons(v, "wizard-moved"); } else s.wm.addView(v, lp);
        } catch (Exception e) {
            try { s.wm.addView(v, lp); } catch (Exception ignored) {}
        }
    }

    /** Scroll the button into view, ring it on screen, then press it (or only show it). */
    private void highlightAndClick(AjService.Item it, int color, boolean press, Runnable after) {
        AccessibilityNodeInfo t = clickable(it);
        t.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SHOW_ON_SCREEN.getId());
        final int my = token;
        s.h.postDelayed(() -> {
            if (closed) return;
            t.refresh();
            Rect r = new Rect();
            t.getBoundsInScreen(r);
            int sh = s.getResources().getDisplayMetrics().heightPixels;
            if (!r.isEmpty()) {
                boolean lower = r.centerY() > sh / 2;
                if (lower != top) { top = lower; if (card != null) place(card, true); }
                showFrame(r, color);
            }
            if (press) {
                if (!t.performAction(AccessibilityNodeInfo.ACTION_CLICK)) s.tap(t);
            }
            s.h.postDelayed(() -> { removeFrame(); if (!closed) after.run(); }, press ? 700 : 1400);
        }, 350);
    }

    private AccessibilityNodeInfo clickable(AjService.Item it) {
        AccessibilityNodeInfo t = it.n;
        for (int k = 0; k < 5 && t != null && !t.isClickable(); k++) t = t.getParent();
        return t == null ? it.n : t;
    }

    private void clickNode(AjService.Item it) {
        AccessibilityNodeInfo t = clickable(it);
        t.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SHOW_ON_SCREEN.getId());
        t.refresh();
        if (!t.performAction(AccessibilityNodeInfo.ACTION_CLICK)) s.tap(t);
    }

    private void showFrame(Rect r, int color) {
        removeFrame();
        View f = new View(s);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.argb(40, Color.red(color), Color.green(color), Color.blue(color)));
        g.setStroke(dp(4), color);
        g.setCornerRadius(dp(12));
        f.setBackground(g);
        int pad = dp(6);
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                r.width() + pad * 2, r.height() + pad * 2,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = r.left - pad;
        lp.y = r.top - pad;
        try { s.wm.addView(f, lp); frame = f; } catch (Exception ignored) { frame = null; }
        ValueAnimator a = ValueAnimator.ofFloat(1f, 1.06f, 1f);
        a.setDuration(500);
        a.addUpdateListener(an -> { float v = (float) an.getAnimatedValue(); f.setScaleX(v); f.setScaleY(v); });
        a.start();
    }

    private void removeFrame() {
        if (frame != null) { try { s.wm.removeView(frame); } catch (Exception ignored) {} frame = null; }
    }
}
