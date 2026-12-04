package com.labonnogroup.visa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HiKoreaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
