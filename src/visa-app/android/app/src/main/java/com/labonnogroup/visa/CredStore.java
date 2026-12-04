package com.labonnogroup.visa;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** HiKorea ID and password, encrypted with a key that lives in the phone's Android Keystore. Never sent anywhere. */
public final class CredStore {
    private static final String ALIAS = "visa_hikorea_login";
    private static final String PREFS = "visa_secure";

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

    public static void save(Context c, String id, String pw) throws Exception {
        JSONObject o = new JSONObject();
        o.put("id", id); o.put("pw", pw);
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, key());
        byte[] ct = ci.doFinal(o.toString().getBytes(StandardCharsets.UTF_8));
        String v = Base64.encodeToString(ci.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
        prefs(c).edit().putString("login", v).putString("hint", mask(id)).apply();
    }

    /** returns {id, pw} or null */
    public static String[] load(Context c) {
        try {
            String v = prefs(c).getString("login", null);
            if (v == null) return null;
            String[] p = v.split(":");
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            JSONObject o = new JSONObject(new String(ci.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
            return new String[]{o.getString("id"), o.getString("pw")};
        } catch (Exception e) {
            return null;
        }
    }

    public static boolean has(Context c) { return prefs(c).contains("login"); }
    public static String hint(Context c) { return prefs(c).getString("hint", ""); }
    public static void clear(Context c) { prefs(c).edit().clear().apply(); }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    private static String mask(String id) {
        if (id == null || id.length() < 3) return "***";
        return id.substring(0, 2) + "***" + id.substring(id.length() - 1);
    }
}
