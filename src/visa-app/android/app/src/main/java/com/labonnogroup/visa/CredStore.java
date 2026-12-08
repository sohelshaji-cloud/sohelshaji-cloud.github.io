package com.labonnogroup.visa;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Everything secret this phone keeps, encrypted with an AES-256 key that lives inside the Android
 * Keystore and can never leave the device. Nothing here is ever sent anywhere.
 *
 *  - one HiKorea ID/password (the original single slot, kept exactly as it was: save/load/has/hint/clear)
 *  - a list of "লগইন ও নাম্বার" entries (phone, e-mail, website, bank, ...): kind, label, user, secret.
 *    listEntries() never returns a real secret; only reveal() does, and only for the one entry the
 *    person is looking at right now.
 */
public final class CredStore {
    private static final String ALIAS = "visa_hikorea_login";
    private static final String PREFS = "visa_secure";
    private static final String K_LOGIN = "login";
    private static final String K_HINT = "hint";
    private static final String K_ENTRIES = "entries";

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).build());
        return g.generateKey();
    }

    /** AES-GCM -> "iv:ciphertext", both base64. */
    private static String enc(String plain) throws Exception {
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, key());
        byte[] ct = ci.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(ci.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
    }

    private static String dec(String v) throws Exception {
        String[] p = v.split(":");
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
        return new String(ci.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
    }

    /* ------------- the original single HiKorea slot: same behaviour, same stored format ------------- */

    public static void save(Context c, String id, String pw) throws Exception {
        JSONObject o = new JSONObject();
        o.put("id", id); o.put("pw", pw);
        prefs(c).edit().putString(K_LOGIN, enc(o.toString())).putString(K_HINT, mask(id)).apply();
    }

    /** returns {id, pw} or null */
    public static String[] load(Context c) {
        try {
            String v = prefs(c).getString(K_LOGIN, null);
            if (v == null) return null;
            JSONObject o = new JSONObject(dec(v));
            return new String[]{o.getString("id"), o.getString("pw")};
        } catch (Exception e) {
            return null;
        }
    }

    public static boolean has(Context c) { return prefs(c).contains(K_LOGIN); }
    public static String hint(Context c) { return prefs(c).getString(K_HINT, ""); }

    /** wipes the HiKorea slot and every entry */
    public static void clear(Context c) { prefs(c).edit().clear().apply(); }

    /* ------------------------------- লগইন ও নাম্বার (a list) ------------------------------- */

    private static JSONArray entries(Context c) {
        try {
            String v = prefs(c).getString(K_ENTRIES, null);
            return v == null ? new JSONArray() : new JSONArray(dec(v));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static void putEntries(Context c, JSONArray a) throws Exception {
        prefs(c).edit().putString(K_ENTRIES, enc(a.toString())).apply();
    }

    /**
     * Adds or updates one entry: {id, kind, label, user, secret, note}. A blank id creates a new one.
     * Returns the id.
     */
    public static String saveEntry(Context c, JSONObject e) throws Exception {
        JSONArray a = entries(c);
        String id = e.optString("id", "").trim();
        long now = System.currentTimeMillis();
        long created = now;
        if (id.isEmpty()) id = "c" + Long.toString(now, 36) + UUID.randomUUID().toString().substring(0, 4);
        boolean found = false;
        for (int i = 0; i < a.length(); i++) {
            JSONObject old = a.optJSONObject(i);
            if (old != null && id.equals(old.optString("id"))) {
                created = old.optLong("added", now);
                a.put(i, e);
                found = true;
                break;
            }
        }
        e.put("id", id);
        e.put("added", created);
        e.put("at", now);
        if (!found) a.put(e);
        putEntries(c, a);
        return id;
    }

    /** Every entry with the user and the secret MASKED — safe to show on screen. */
    public static String listEntries(Context c) throws Exception {
        JSONArray a = entries(c), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e == null) continue;
            String user = e.optString("user", ""), secret = e.optString("secret", "");
            JSONObject o = new JSONObject();
            o.put("id", e.optString("id"));
            o.put("kind", e.optString("kind", "other"));
            o.put("label", e.optString("label", ""));
            o.put("userMask", mask(user));
            o.put("secretMask", dots(secret.length()));
            o.put("hasSecret", !secret.isEmpty());
            o.put("note", e.optString("note", ""));
            o.put("added", e.optLong("added", 0));
            out.put(o);
        }
        return out.toString();
    }

    /** the entry saved for this host, if any — used to log in without asking the person again */
    public static String findFor(Context c, String host) throws Exception {
        if (host == null) return null;
        String h = host.toLowerCase().replaceFirst("^www\\.", "").trim();
        if (h.isEmpty()) return null;
        String bare = h.contains(".") ? h.substring(0, h.indexOf('.')) : h;
        JSONArray a = entries(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e == null) continue;
            String hay = (e.optString("label", "") + " " + e.optString("note", "") + " " + e.optString("user", "")).toLowerCase();
            if (hay.contains(h) || (bare.length() > 3 && hay.contains(bare))) return e.optString("id");
        }
        return null;
    }

    /** the real user + secret for one entry — only when the person asks to see it */
    public static JSONObject reveal(Context c, String id) throws Exception {
        JSONArray a = entries(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e != null && id.equals(e.optString("id"))) {
                JSONObject o = new JSONObject();
                o.put("user", e.optString("user", ""));
                o.put("secret", e.optString("secret", ""));
                return o;
            }
        }
        return null;
    }

    public static void delEntry(Context c, String id) throws Exception {
        JSONArray a = entries(c), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e != null && !id.equals(e.optString("id"))) out.put(e);
        }
        putEntries(c, out);
    }

    public static void clearEntries(Context c) throws Exception { putEntries(c, new JSONArray()); }

    public static int entryCount(Context c) { return entries(c).length(); }

    /* ------------------------------------ helpers ------------------------------------ */

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static String mask(String id) {
        if (id == null || id.isEmpty()) return "";
        if (id.length() < 3) return "***";
        return id.substring(0, 2) + "***" + id.substring(id.length() - 1);
    }

    private static String dots(int n) {
        if (n <= 0) return "";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < Math.min(n, 12); i++) b.append('•');
        return b.toString();
    }
}
