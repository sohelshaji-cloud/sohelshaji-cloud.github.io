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
