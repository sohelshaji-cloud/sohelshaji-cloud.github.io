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
        getActivity().startActivity(i);
        call.resolve();
    }
}
