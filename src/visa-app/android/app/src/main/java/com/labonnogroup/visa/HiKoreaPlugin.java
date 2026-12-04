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
}
