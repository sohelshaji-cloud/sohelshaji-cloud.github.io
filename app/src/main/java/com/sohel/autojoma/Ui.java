package com.sohel.autojoma;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class Ui {
    /** Test builds only: write every button's label and screen centre to the log, so a test script can tap it. */
    public static void dumpButtons(android.view.View root, String tag) {
        if (root == null) return;
        if ((root.getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) return;
        root.postDelayed(() -> {
            android.util.Log.i("AJUI", "==UI== " + tag);
            walkButtons(root);
        }, 450);
    }

    private static void walkButtons(android.view.View v) {
        if (v instanceof TextView) {
            int[] xy = new int[2];
            v.getLocationOnScreen(xy);
            String t = String.valueOf(((TextView) v).getText()).replace('\n', ' ');
            android.util.Log.i("AJUI", (v instanceof Button ? "B" : "T") + "\t" + t + "\t" + (xy[0] + v.getWidth() / 2) + "\t" + (xy[1] + v.getHeight() / 2));
        }
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) walkButtons(g.getChildAt(i));
        }
    }

    public static final int GREEN = Color.rgb(22, 128, 92);
    public static final int BLUE = Color.rgb(25, 103, 210);
    public static final int ORANGE = Color.rgb(230, 120, 0);
    public static final int RED = Color.rgb(200, 40, 40);
    public static final int GREY = Color.rgb(100, 100, 100);

    public static int dp(Context c, int v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    public static TextView text(Context c, String s, int sp, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(Color.rgb(30, 30, 30));
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    public static Button button(Context c, String s, int color) {
        Button b = new Button(c);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTextColor(Color.WHITE);
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(c, 10));
        b.setBackground(g);
        b.setPadding(dp(c, 12), dp(c, 8), dp(c, 12), dp(c, 8));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        lp.setMargins(dp(c, 4), dp(c, 4), dp(c, 4), dp(c, 4));
        b.setLayoutParams(lp);
        return b;
    }

    public static LinearLayout row(Context c) {
        LinearLayout r = new LinearLayout(c);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        return r;
    }

    public static LinearLayout card(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        int p = dp(c, 14);
        l.setPadding(p, p, p, p);
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(dp(c, 14));
        g.setStroke(dp(c, 1), Color.rgb(220, 220, 220));
        l.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(c, 8), 0, dp(c, 8));
        l.setLayoutParams(lp);
        return l;
    }

    /** Same settings for teaching and running, so logins (cookies) carry over. */
    @SuppressLint("SetJavaScriptEnabled")
    public static void setupWeb(WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        // look like the phone's normal Chrome
        s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")"));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
    }
}
