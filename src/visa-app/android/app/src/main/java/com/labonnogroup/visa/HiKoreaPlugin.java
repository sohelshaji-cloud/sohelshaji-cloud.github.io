package com.labonnogroup.visa;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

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
}
