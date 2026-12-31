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

    interface Read { void done(String link, String err); }

    /** A QR code in a picture (gallery photo, screenshot): read on the phone itself, nothing is uploaded. */
    static void fromImage(android.content.Context c, android.net.Uri uri, Read r) {
        new Thread(() -> {
            String link = null, err;
            try {
                android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                try (java.io.InputStream in = c.getContentResolver().openInputStream(uri)) { android.graphics.BitmapFactory.decodeStream(in, null, o); }
                int scale = 1;
                while (Math.max(o.outWidth, o.outHeight) / scale > 2000) scale *= 2; // big photos: smaller copy is enough
                android.graphics.BitmapFactory.Options o2 = new android.graphics.BitmapFactory.Options();
                o2.inSampleSize = scale;
                android.graphics.Bitmap bm;
                try (java.io.InputStream in = c.getContentResolver().openInputStream(uri)) { bm = android.graphics.BitmapFactory.decodeStream(in, null, o2); }
                if (bm == null) throw new java.io.IOException("not a picture");
                int w = bm.getWidth(), h = bm.getHeight();
                int[] px = new int[w * h];
                bm.getPixels(px, 0, w, 0, 0, w, h);
                java.util.Map<com.google.zxing.DecodeHintType, Object> hints = new java.util.EnumMap<>(com.google.zxing.DecodeHintType.class);
                hints.put(com.google.zxing.DecodeHintType.TRY_HARDER, Boolean.TRUE);
                hints.put(com.google.zxing.DecodeHintType.POSSIBLE_FORMATS, java.util.Collections.singletonList(com.google.zxing.BarcodeFormat.QR_CODE));
                com.google.zxing.LuminanceSource src = new com.google.zxing.RGBLuminanceSource(w, h, px);
                com.google.zxing.Result res;
                try { res = new com.google.zxing.MultiFormatReader().decode(new com.google.zxing.BinaryBitmap(new com.google.zxing.common.HybridBinarizer(src)), hints); }
                catch (com.google.zxing.NotFoundException e) { // a light QR on a dark screen: try the other way round
                    res = new com.google.zxing.MultiFormatReader().decode(new com.google.zxing.BinaryBitmap(new com.google.zxing.common.HybridBinarizer(src.invert())), hints);
                }
                String v = res.getText() == null ? "" : res.getText().trim();
                if (v.matches("(?i)^https?://\\S+$")) { link = v; err = null; }
                else err = "এই QR কোডে কোনো ওয়েব লিংক নেই";
            } catch (com.google.zxing.NotFoundException e) {
                err = "ছবিতে কোনো QR কোড পাওয়া যায়নি";
            } catch (Throwable e) {
                android.util.Log.i("AJ", "qr image: failed: " + e);
                err = "ছবিটা পড়া যায়নি";
            }
            final String l = link, m = err;
            new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> r.done(l, m));
        }).start();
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
