package com.ghassanelgendy.lifeos;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Pure logic of the on-device bank SMS queue (persisted by {@link SmsStore}). Entries have the
 * shape of `PendingSms` in src/lib/androidSms/ingest.ts. The real classification happens in the
 * JS parser; {@link #isCandidate} only keeps personal messages out of the queue.
 */
public final class SmsQueue {
    static final int MAX_ENTRIES = 2000;

    // \p{Nd}: any decimal digit, so Arabic-Indic digits count too.
    private static final Pattern PHONE_SENDER = Pattern.compile("\\+?\\p{Nd}{8,}");
    /**
     * Wider than the parser on purpose: supabase/functions/_shared/money.ts decides what is a currency.
     * Egyptian pound, then Arabic words and dotted abbreviations (ر.س, د.ك...), then symbols.
     */
    private static final Pattern AMOUNT_CURRENCY = Pattern.compile(
            "EGP|\\bL\\.?E\\b|جنيه|جنية|جنيهات|جم|USD|SAR|AED|EUR"
                    + "|ريال|درهم|دراهم|دينار|دنانير|دولار|يورو"
                    + "|(?<![ء-ي])[جردل]\\s?\\.\\s?[مسقعيإأاكبلتج](?![ء-ي])"
                    + "|\\$|€|£|₺|₹|﷼",
            Pattern.CASE_INSENSITIVE);
    /** Other codes, in capitals and not inside a word ("tomorrow" holds "omr"). */
    private static final Pattern OTHER_CODE = Pattern.compile(
            "(?<![A-Za-z])(?:GBP|QAR|KWD|BHD|OMR|JOD|IQD|LYD|TND|DZD|MAD|SDG|YER|LBP|SYP|TRY|INR|PKR|CHF"
                    + "|CAD|AUD|NZD|JPY|CNY|HKD|SGD|SEK|NOK|DKK|ZAR|NGN|KES|RUB|BRL|MXN|MYR|IDR|THB|PHP|KRW"
                    + "|PLN|CZK|HUF|RON|ILS|BDT|LKR|NPR|GHS|UGX|TZS|ETB|SR|Dhs?|DHS|KD|QR|BD|RO|Rs)(?![A-Za-z])"
                    + "|(?i:(?<![A-Za-z])(?:gbp|qar|kwd|bhd|omr|jod|dollars?|euros?|dirhams?|riyals?|dinars?)(?![A-Za-z]))");
    private static final Pattern DIGIT = Pattern.compile("\\p{Nd}");

    private SmsQueue() {}

    /** From a bank/wallet-style sender (not a phone number) and mentions money. */
    public static boolean isCandidate(String sender, String body) {
        if (sender == null || body == null) return false;
        if (PHONE_SENDER.matcher(sender.replaceAll("[\\s()-]", "")).matches()) return false;
        return DIGIT.matcher(body).find()
                && (AMOUNT_CURRENCY.matcher(body).find() || OTHER_CODE.matcher(body).find());
    }

    /** Same message (live broadcast or inbox backfill) → same id. */
    static String idFor(String sender, long timestamp, String body) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest((sender + "\n" + (timestamp / 60000) + "\n" + body.trim())
                    .getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < 16; i++) hex.append(String.format(Locale.US, "%02x", hash[i] & 0xff));
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Appends the message unless already queued; the oldest entries fall off past the cap. */
    public static boolean add(JSONArray queue, String userId, String sender, String body, long timestamp)
            throws JSONException {
        return add(queue, userId, sender, body, timestamp, "android_live");
    }

    /** Appends the message with its capture source unless already queued. */
    public static boolean add(
            JSONArray queue, String userId, String sender, String body, long timestamp, String source)
            throws JSONException {
        String id = idFor(sender, timestamp, body);
        for (int i = 0; i < queue.length(); i++) {
            if (id.equals(queue.getJSONObject(i).optString("id"))) return false;
        }
        queue.put(new JSONObject()
                .put("id", id)
                .put("userId", userId)
                .put("sender", sender)
                .put("body", body.trim())
                .put("timestamp", timestamp)
                .put("source", source != null && !source.isEmpty() ? source : "android_live"));
        while (queue.length() > MAX_ENTRIES) queue.remove(0);
        return true;
    }

    public static JSONArray head(JSONArray queue, int limit) throws JSONException {
        JSONArray out = new JSONArray();
        for (int i = 0; i < queue.length() && i < limit; i++) out.put(queue.getJSONObject(i));
        return out;
    }

    public static JSONArray without(JSONArray queue, Set<String> ids) throws JSONException {
        JSONArray out = new JSONArray();
        Set<String> remove = new HashSet<>(ids);
        for (int i = 0; i < queue.length(); i++) {
            JSONObject entry = queue.getJSONObject(i);
            if (!remove.contains(entry.optString("id"))) out.put(entry);
        }
        return out;
    }
}
