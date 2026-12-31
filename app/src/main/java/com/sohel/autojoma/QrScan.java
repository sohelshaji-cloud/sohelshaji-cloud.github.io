package com.sohel.autojoma;

import android.app.Activity;
import android.widget.Toast;

import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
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

    interface Read { void done(String link, String err); }

    /** A QR code in a picture (gallery photo, screenshot): read on the phone itself, nothing is uploaded. */
    static void fromImage(android.content.Context c, android.net.Uri uri, Read r) {
        try {
            InputImage img;
            try { img = InputImage.fromFilePath(c, uri); }
            catch (Throwable e) {
                android.util.Log.i("AJ", "qr image: fromFilePath failed: " + e);
                java.io.InputStream in = c.getContentResolver().openInputStream(uri);
                android.graphics.Bitmap bm = android.graphics.BitmapFactory.decodeStream(in);
                if (in != null) in.close();
                if (bm == null) { r.done(null, "ছবিটা খোলা যায়নি"); return; }
                img = InputImage.fromBitmap(bm, 0);
            }
            BarcodeScanner sc = BarcodeScanning.getClient(new BarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_QR_CODE).build());
            sc.process(img)
                    .addOnSuccessListener(list -> {
                        for (Barcode b : list) {
                            String v = b.getUrl() != null && b.getUrl().getUrl() != null ? b.getUrl().getUrl() : b.getRawValue();
                            v = v == null ? "" : v.trim();
                            if (v.matches("(?i)^https?://\\S+$")) { r.done(v, null); return; }
                        }
                        r.done(null, list.isEmpty() ? "ছবিতে কোনো QR কোড পাওয়া যায়নি" : "এই QR কোডে কোনো ওয়েব লিংক নেই");
                    })
                    .addOnFailureListener(e -> r.done(null, "ছবিটা পড়া যায়নি"));
        } catch (Throwable e) {
            android.util.Log.i("AJ", "qr image: failed: " + e);
            r.done(null, "ছবিটা খোলা যায়নি");
        }
    }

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
