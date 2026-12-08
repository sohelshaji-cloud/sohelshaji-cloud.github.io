package com.labonnogroup.visa;

import android.content.Context;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayDeque;
import java.util.Deque;

/**
 * A small in-memory diary of what the app is doing right now, so the app's own screens can show the
 * person where the application has reached — like a parcel tracker — and where it stopped, and what to
 * do about it.
 *
 * Nothing is written to disk and nothing leaves the phone: it lives only while the app is running and
 * holds the same short status lines the app already shows on its own robot panel. Secrets are never put
 * here; the native side only ever passes its own status text.
 *
 * StatusText is a TextView that files everything written into it, so both activities are tracked
 * without editing each of their many message lines.
 */
public final class RunLog {
    private static final int MAX = 120;
    private static final Deque<String[]> lines = new ArrayDeque<>();
    private static String runId = "";
    private static String site = "";
    private static long startedAt = 0;
    /* when the app cannot go on, this is the plain-Bengali cause + what to do about it. The 🗺️ tracker
       screen reads it and shows it the moment it happens, so a stall is never silent. */
    private static String pBn = "", pFix = "", pDetail = "", pMore = "";

    public static synchronized void start(String id, String siteName) {
        runId = id == null ? "" : id;
        site = siteName == null ? "" : siteName;
        startedAt = System.currentTimeMillis();
        lines.clear();
        pBn = ""; pFix = ""; pDetail = ""; pMore = "";
        push("কাজ শুরু করা হলো", "start");
    }

    /** the app is stuck: record the cause and the way out, so both the app panel and the 🗺️ tracker show it */
    public static synchronized void problem(String bn, String fix, String detail) {
        pBn = bn == null ? "" : bn;
        pFix = fix == null ? "" : fix;
        pDetail = detail == null ? "" : detail;
        push("⚠ " + pBn, "warn");
    }

    /** a longer explanation that arrived after the first one (e.g. from the AI) */
    public static synchronized void more(String bn) {
        if (bn == null || bn.trim().isEmpty()) return;
        pMore = bn.trim();
        push("ℹ " + pMore, "info");
    }

    public static synchronized void resume() {
        pBn = ""; pFix = ""; pDetail = ""; pMore = "";
        push("▶ আবার চেষ্টা করছি…", "info");
    }

    public static synchronized void push(String msg, String kind) {
        if (msg == null) return;
        String m = msg.replace('\n', ' ').trim();
        if (m.isEmpty() || m.length() > 200) m = m.length() > 200 ? m.substring(0, 200) + "…" : m;
        String[] last = lines.peekLast();
        if (last != null && last[1].equals(m)) return;   /* never the same line twice in a row */
        lines.addLast(new String[]{String.valueOf(System.currentTimeMillis()), m, kind == null ? "info" : kind});
        while (lines.size() > MAX) lines.pollFirst();
    }

    public static synchronized void clear() {
        lines.clear(); runId = ""; site = ""; startedAt = 0;
        pBn = ""; pFix = ""; pDetail = ""; pMore = "";
    }

    public static synchronized String json() {
        JSONObject o = new JSONObject();
        try {
            o.put("runId", runId);
            o.put("site", site);
            o.put("startedAt", startedAt);
            o.put("now", System.currentTimeMillis());
            JSONArray a = new JSONArray();
            for (String[] l : lines) {
                JSONObject e = new JSONObject();
                e.put("t", Long.parseLong(l[0]));
                e.put("m", l[1]);
                e.put("k", l[2]);
                a.put(e);
            }
            o.put("lines", a);
            if (!pBn.isEmpty()) {
                JSONObject pr = new JSONObject();
                pr.put("bn", pBn); pr.put("fix", pFix); pr.put("detail", pDetail); pr.put("more", pMore);
                o.put("problem", pr);
            }
            if (pMore != null && !pMore.isEmpty()) o.put("more", pMore);
        } catch (Exception ignored) { }
        return o.toString();
    }

    /** A TextView that files every line written into it. */
    public static class StatusText extends TextView {
        public StatusText(Context c) { super(c); }

        @Override
        public void setText(CharSequence text, BufferType type) {
            super.setText(text, type);
            try {
                push(text == null ? "" : text.toString(), guessKind(text == null ? "" : text.toString()));
            } catch (Exception ignored) { }
        }
    }

    /** what sort of line is this: good news, a problem, or something the person must do */
    private static String guessKind(String s) {
        if (s.contains("✓") || s.contains("হয়েছে") || s.contains("সেভ") || s.contains("শেষ")) return "ok";
        if (s.contains("⚠") || s.contains("সমস্যা") || s.contains("যোগ হয়নি") || s.contains("পারলাম না")
                || s.contains("পারল না") || s.contains("ব্যর্থ") || s.contains("ভুল") || s.contains("আটকে")
                || s.contains("আবার চেষ্টা") || s.contains("বন্ধ")) return "warn";
        if (s.contains("লিখুন") || s.contains("টাইপ") || s.contains("SMS") || s.contains("আপনি")
                || s.contains("নিজে") || s.contains("ছবির অক্ষর") || s.contains("নম্বরটা")) return "you";
        return "info";
    }
}
