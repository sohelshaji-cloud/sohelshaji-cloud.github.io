package com.labonnogroup.visa;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import androidx.activity.result.ActivityResult;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

@CapacitorPlugin(name = "HiKorea")
public class HiKoreaPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        Intent i = new Intent(getContext(), HiKoreaActivity.class);
        RunLog.start("hikorea", "hikorea");
        i.putExtra("url", call.getString("url", "https://www.hikorea.go.kr"));
        JSObject data = call.getObject("data", new JSObject());
        i.putExtra("data", data.toString());
        i.putExtra("auto", Boolean.TRUE.equals(call.getBoolean("auto", false)));
        i.putExtra("aiUrl", call.getString("aiUrl", ""));
        i.putExtra("appKey", call.getString("appKey", ""));
        JSObject flow = call.getObject("flow", new JSObject());
        i.putExtra("flow", flow.toString());
        getActivity().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void saveLogin(PluginCall call) {
        String id = call.getString("id", ""), pw = call.getString("pw", "");
        if (id.trim().isEmpty() || pw.isEmpty()) { call.reject("empty"); return; }
        try {
            CredStore.save(getContext(), id.trim(), pw);
            JSObject r = new JSObject(); r.put("has", true); r.put("hint", CredStore.hint(getContext()));
            call.resolve(r);
        } catch (Exception e) { call.reject("save failed: " + e.getMessage()); }
    }

    @PluginMethod
    public void loginStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("has", CredStore.has(getContext()));
        r.put("hint", CredStore.hint(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void clearLogin(PluginCall call) {
        CredStore.clear(getContext());
        call.resolve();
    }

    /** opens HiKorea's official stay-expiry lookup, fills it, and returns the expiry date the site shows */
    @PluginMethod
    public void visaCheck(PluginCall call) {
        Intent i = new Intent(getContext(), HiKoreaActivity.class);
        i.putExtra("mode", "visacheck");
        i.putExtra("url", "https://www.hikorea.go.kr/info/CheckExprYmdByPassNoR.pt");
        i.putExtra("data", call.getObject("data", new JSObject()).toString());
        startActivityForResult(call, i, "vcResult");
    }

    @ActivityCallback
    private void vcResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Intent d = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && d != null && d.getStringExtra("date") != null) {
            r.put("ok", true);
            r.put("date", d.getStringExtra("date"));
            r.put("excerpt", d.getStringExtra("excerpt"));
        } else r.put("ok", false);
        call.resolve(r);
    }

    /** opens a government site in the app; the person issues the certificate there and the app catches the PDF */
    @PluginMethod
    public void fetchDoc(PluginCall call) {
        RunLog.start(call.getString("name", "document"), call.getString("site", "other"));
        Intent i = new Intent(getContext(), FetchActivity.class);
        i.putExtra("mode", "doc");
        i.putExtra("url", call.getString("url", "https://www.hometax.go.kr"));
        i.putExtra("title", call.getString("title", ""));
        i.putExtra("name", call.getString("name", "document"));
        com.getcapacitor.JSArray st = call.getArray("steps", new com.getcapacitor.JSArray());
        i.putExtra("steps", st.toString());
        i.putExtra("phases", call.getArray("phases", new com.getcapacitor.JSArray()).toString());
        i.putExtra("auto", Boolean.TRUE.equals(call.getBoolean("auto", true)));
        i.putExtra("data", call.getObject("data", new JSObject()).toString());
        i.putExtra("aiUrl", call.getString("aiUrl", ""));
        i.putExtra("appKey", call.getString("appKey", ""));
        i.putExtra("goal", call.getString("goal", ""));
        i.putExtra("site", call.getString("site", "other"));
        startActivityForResult(call, i, "fetchResult");
    }

    @ActivityCallback
    private void fetchResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Intent d = result.getData();
        if (result.getResultCode() == Activity.RESULT_OK && d != null && d.getStringExtra("path") != null) {
            java.io.File f = new java.io.File(d.getStringExtra("path"));
            try (java.io.FileInputStream in = new java.io.FileInputStream(f)) {
                byte[] b = new byte[(int) f.length()];
                int n = 0; while (n < b.length) { int k = in.read(b, n, b.length - n); if (k < 0) break; n += k; }
                r.put("ok", true);
                r.put("b64", android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP));
                r.put("mime", d.getStringExtra("mime"));
                r.put("name", d.getStringExtra("name"));
            } catch (Exception e) { r.put("ok", false); }
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        } else r.put("ok", false);
        call.resolve(r);
    }

    /** new HiKorea ID: the password is made (or typed) in Java and stored only in the Keystore, never handed to JS */
    @PluginMethod
    public void signup(PluginCall call) {
        String id = call.getString("id", "");
        if (id == null || id.trim().isEmpty()) { call.reject("no id"); return; }
        RunLog.start("hikorea-signup", "hikorea-signup");
        Intent i = new Intent(getContext(), FetchActivity.class);
        i.putExtra("mode", "signup");
        i.putExtra("url", call.getString("url", "https://www.hikorea.go.kr/memb/MembLoginR.pt"));
        i.putExtra("title", "হাইকোরিয়া · নতুন আইডি");
        i.putExtra("id", id.trim());
        i.putExtra("genPw", Boolean.TRUE.equals(call.getBoolean("genPw", true)));
        com.getcapacitor.JSArray st = call.getArray("steps", new com.getcapacitor.JSArray());
        i.putExtra("steps", st.toString());
        i.putExtra("phases", call.getArray("phases", new com.getcapacitor.JSArray()).toString());
        i.putExtra("auto", Boolean.TRUE.equals(call.getBoolean("auto", true)));
        i.putExtra("data", call.getObject("data", new JSObject()).toString());
        i.putExtra("aiUrl", call.getString("aiUrl", ""));
        i.putExtra("appKey", call.getString("appKey", ""));
        i.putExtra("goal", call.getString("goal", ""));
        i.putExtra("site", call.getString("site", "other"));
        startActivityForResult(call, i, "signupResult");
    }

    @ActivityCallback
    private void signupResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Intent d = result.getData();
        boolean ok = result.getResultCode() == Activity.RESULT_OK && d != null && d.getBooleanExtra("saved", false);
        r.put("ok", ok);
        r.put("has", CredStore.has(getContext()));
        r.put("hint", CredStore.hint(getContext()));
        call.resolve(r);
    }

    /* ---------- 🔑 লগইন ও নাম্বার — the person's own list of logins, encrypted in the Keystore ---------- */

    @PluginMethod
    public void credSave(PluginCall call) {
        JSObject e = call.getObject("entry", new JSObject());
        try {
            String id = CredStore.saveEntry(getContext(), e);
            JSObject r = new JSObject(); r.put("ok", true); r.put("id", id);
            call.resolve(r);
        } catch (Exception ex) { call.reject("save failed: " + ex.getMessage()); }
    }

    @PluginMethod
    public void credList(PluginCall call) {
        try {
            JSObject r = new JSObject(); r.put("ok", true);
            r.put("items", CredStore.listEntries(getContext()));
            call.resolve(r);
        } catch (Exception ex) { call.reject("list failed: " + ex.getMessage()); }
    }

    @PluginMethod
    public void credReveal(PluginCall call) {
        try {
            org.json.JSONObject o = CredStore.reveal(getContext(), call.getString("id", ""));
            if (o == null) { call.reject("not found"); return; }
            JSObject r = new JSObject(); r.put("ok", true);
            r.put("user", o.optString("user", "")); r.put("secret", o.optString("secret", ""));
            call.resolve(r);
        } catch (Exception ex) { call.reject("reveal failed: " + ex.getMessage()); }
    }

    @PluginMethod
    public void credDel(PluginCall call) {
        try {
            CredStore.delEntry(getContext(), call.getString("id", ""));
            JSObject r = new JSObject(); r.put("ok", true);
            call.resolve(r);
        } catch (Exception ex) { call.reject("delete failed: " + ex.getMessage()); }
    }

    @PluginMethod
    public void credClear(PluginCall call) {
        try {
            CredStore.clearEntries(getContext());
            JSObject r = new JSObject(); r.put("ok", true);
            call.resolve(r);
        } catch (Exception ex) { call.reject("clear failed: " + ex.getMessage()); }
    }

    @PluginMethod
    public void credCount(PluginCall call) {
        JSObject r = new JSObject(); r.put("ok", true); r.put("count", CredStore.entryCount(getContext()));
        call.resolve(r);
    }

    /* ---------- 🗺️ ট্র্যাকিং — what the app is doing right now ---------- */

    @PluginMethod
    public void runLog(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", true);
        r.put("log", RunLog.json());
        call.resolve(r);
    }

    @PluginMethod
    public void runClear(PluginCall call) {
        RunLog.clear();
        JSObject r = new JSObject(); r.put("ok", true);
        call.resolve(r);
    }

    private TextRecognizer reader;

    /** Reads text from a photo on the phone itself (no internet). Tries turned photos too, until MRZ lines (<<<) show up. */
    @PluginMethod
    public void readText(PluginCall call) {
        String b64 = call.getString("b64", "");
        Bitmap bm;
        try {
            byte[] b = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            bm = BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (Exception e) { call.reject("bad image"); return; }
        if (bm == null) { call.reject("bad image"); return; }
        if (reader == null) reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        tryRot(call, bm, new int[]{0, 90, 270, 180}, 0, "");
    }

    private void tryRot(PluginCall call, Bitmap bm, int[] rots, int i, String first) {
        reader.process(InputImage.fromBitmap(bm, rots[i]))
            .addOnSuccessListener(t -> {
                String txt = t.getText();
                boolean mrz = txt.replace(" ", "").contains("<<");
                if (mrz || i + 1 >= rots.length) {
                    JSObject r = new JSObject(); r.put("text", mrz ? txt : (first.isEmpty() ? txt : first)); r.put("rot", rots[i]); call.resolve(r);
                } else tryRot(call, bm, rots, i + 1, first.isEmpty() ? txt : first);
            })
            .addOnFailureListener(e -> {
                if (i + 1 < rots.length) tryRot(call, bm, rots, i + 1, first); else call.reject(e.getMessage());
            });
    }
}
