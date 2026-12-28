package com.sohel.autojoma;

import android.app.Activity;
import android.widget.Toast;

import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

/**
 * Scan a QR code with Google's own scanner (Google Play services opens the camera; the app needs no camera
 * permission and never sees the camera picture). Only a web link (http/https) is taken.
 */
final class QrScan {
    private QrScan() {}

    interface Got { void link(String url); }

    static void scan(Activity a, Got got) {
        try {
            GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
                    .enableAutoZoom()
                    .build();
            GmsBarcodeScanner s = GmsBarcodeScanning.getClient(a, o);
            s.startScan()
                    .addOnSuccessListener(b -> {
                        String v = b.getRawValue();
                        if (b.getUrl() != null && b.getUrl().getUrl() != null) v = b.getUrl().getUrl();
                        v = v == null ? "" : v.trim();
                        if (v.matches("(?i)^https?://\\S+$")) got.link(v);
                        else Toast.makeText(a, "এই QR কোডে কোনো ওয়েব লিংক নেই", Toast.LENGTH_LONG).show();
                    })
                    .addOnFailureListener(e -> Toast.makeText(a,
                            "QR স্ক্যান খোলা যায়নি। Google Play services আপডেট করে আবার চেষ্টা করুন।", Toast.LENGTH_LONG).show());
        } catch (Throwable e) {
            Toast.makeText(a, "এই ফোনে QR স্ক্যান চালু করা যায়নি", Toast.LENGTH_LONG).show();
        }
    }
}
