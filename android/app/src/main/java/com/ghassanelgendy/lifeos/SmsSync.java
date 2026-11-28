package com.ghassanelgendy.lifeos;

import android.Manifest;
import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Telephony;
import android.util.Log;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Native Android bank SMS filter, deduplicator, uploader, and inbox backfill helper.
 *
 * - Ignores non-financial personal SMS and pure OTP verification codes so personal messages are
 *   never sent off-device.
 * - Deduplicates by stable SHA-256(sender, normalized body, minute bucket) so replays, multipart
 *   broadcasts, and inbox backfills never double-log a transaction.
 * - Persists the latest outcome (`lastStatus`) for the Device Sync Hub UI.
 */
public final class SmsSync {
    private static final String TAG = "LifeOSSmsSync";
    private static final String KEY_LAST_SMS = "lifeos_sms_last_sync";
    private static final String KEY_SEEN_HASHES = "lifeos_sms_seen_hashes";
    private static final int MAX_SEEN_HASHES = 300;
    private static final int MAX_INBOX_SCAN = 250;

    public static final String STATE_SYNCED = "synced";
    public static final String STATE_NO_NEW = "no_new";
    public static final String STATE_QUEUED = "queued";
    public static final String STATE_NO_PERMISSION = "no_permission";
    public static final String STATE_SIGNED_OUT = "signed_out";
    public static final String STATE_ERROR = "error";

    private static final Pattern BANK_OR_WALLET = Pattern.compile(
            "(?i)\\b(cib|nbe|qnb|hsbc|banque\\s*misr|bm|instapay|vodafone\\s*cash|fawry|valu|telda|klara|" +
            "aaib|fab|adib|alexbank|saib|nbk|mashreq|attijari|credit\\s*agricole|suez\\s*canal|al\\s*ahli|" +
            "orange\\s*cash|etisalat\\s*cash|we\\s*pay|paymob|stripe|paypal|visa|mastercard|meeza)\\b|" +
            "(البنك|الأهلي|الاهلي|بنك\\s*مصر|انستاباي|إنستاباي|فوري|فودافون\\s*كاش|محفظة|محفظتك|فيزا|ماستركارد|ميزة)");

    private static final Pattern CURRENCY_AMOUNT = Pattern.compile(
            "(?i)(\\d[\\d,\\.]*\\s*(egp|usd|eur|gbp|sar|aed|kwd|l\\.e\\.?|le|جنيه|ج\\.م|جم|ريال|دولار))|" +
            "((egp|usd|eur|gbp|sar|aed|kwd)\\s*\\d[\\d,\\.]*)");

    private static final Pattern TXN_VERB = Pattern.compile(
            "(?i)\\b(debited|credited|purchase|purchased|withdrawn|withdrawal|transfer|transferred|payment|" +
            "paid|spent|deducted|deposit|deposited|refund|refunded|pos|atm|card\\s+ending|balance)\\b|" +
            "(خصم|سحب|شراء|تحويل|إيداع|ايداع|دفع|سداد|معاملة|رصيدك|بطاقة|تم\\s*دفع|تم\\s*خصم|تم\\s*تحويل|تم\\s*إيداع|تم\\s*ايداع|تم\\s*استلام)");

    private static final Pattern OTP_ONLY = Pattern.compile(
            "(?i)\\b(otp|one[\\s-]?time\\s+password|verification\\s+code|security\\s+code|passcode|do\\s+not\\s+share)\\b|" +
            "(كود\\s*التفعيل|رمز\\s*التحقق|كود\\s*التحقق|الرقم\\s*السري\\s*المتغير|لا\\s*تشارك)");

    public static final class IncomingResult {
        public final boolean ignored;
        public final boolean uploaded;
        public final boolean shouldRetry;
        public final int httpCode;

        IncomingResult(boolean ignored, boolean uploaded, boolean shouldRetry, int httpCode) {
            this.ignored = ignored;
            this.uploaded = uploaded;
            this.shouldRetry = shouldRetry;
            this.httpCode = httpCode;
        }
    }

    private SmsSync() {}

    /** Pure check: true only when the SMS looks like a bank/wallet financial transaction alert. */
    public static boolean looksLikeFinancialSms(String sender, String body) {
        if (body == null) return false;
        String cleanBody = body.trim();
        if (cleanBody.isEmpty()) return false;
        String cleanSender = sender == null ? "" : sender.trim();
        String combined = cleanSender + " " + cleanBody;

        boolean hasCurrency = CURRENCY_AMOUNT.matcher(cleanBody).find();
        boolean hasVerb = TXN_VERB.matcher(cleanBody).find();
        boolean hasBank = BANK_OR_WALLET.matcher(combined).find();

        // Ignore pure OTP messages unless they explicitly contain a currency amount AND a transaction verb
        if (OTP_ONLY.matcher(cleanBody).find() && !(hasCurrency && hasVerb)) {
            return false;
        }

        // Require either (bank/wallet + (currency or txn verb)) OR (currency + txn verb)
        return (hasBank && (hasCurrency || hasVerb)) || (hasCurrency && hasVerb);
    }

    /** Stable SHA-256 dedup key for (sender, normalized body, minute timestamp). */
    public static String dedupKey(String sender, String body, long timestampMs) {
        String s = (sender == null ? "" : sender.trim().toLowerCase(Locale.US));
        String b = (body == null ? "" : body.trim().replaceAll("\\s+", " "));
        long minuteBucket = timestampMs > 0 ? (timestampMs / 60_000L) : 0L;
        String input = s + "|" + b + "|" + minuteBucket;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte x : digest) hex.append(String.format(Locale.US, "%02x", x & 0xff));
            return hex.toString();
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }

    public static IncomingResult handleIncoming(Context context, String sender, String body, long timestampMs) {
        if (!looksLikeFinancialSms(sender, body)) {
            return new IncomingResult(true, false, false, 0);
        }

        String hash = dedupKey(sender, body, timestampMs);
        if (isSeen(context, hash)) {
            Log.i(TAG, "Skipping duplicate SMS from " + sender);
            return new IncomingResult(true, false, false, 0);
        }

        NativeSession.Auth auth = NativeSession.get(context);
        if (auth == null || auth.userId == null) {
            saveStatus(context, status(STATE_SIGNED_OUT, 0, 0, sender, "Sign in to sync bank SMS"));
            return new IncomingResult(false, false, false, 0);
        }

        return postBankSms(context, auth, sender, body, hash, "native_broadcast_receiver");
    }

    public static IncomingResult postBankSms(
            Context context,
            NativeSession.Auth auth,
            String sender,
            String body,
            String hash,
            String source
    ) {
        try {
            JSONObject json = new JSONObject();
            json.put("message", body);
            json.put("user_id", auth.userId);
            json.put("sender", sender == null ? "" : sender);
            json.put("rawSms", body);

            JSONObject deviceInfo = new JSONObject();
            deviceInfo.put("platform", "android");
            deviceInfo.put("source", source);
            json.put("deviceInfo", deviceInfo);

            Http.Response res = Http.postJson(
                    auth.config.supabaseUrl + "/functions/v1/process-sms",
                    auth.headers(),
                    json.toString()
            );
            Log.i(TAG, "Posted SMS (" + source + ") from " + sender + " -> HTTP " + res.code);
            if (res.ok()) {
                markSeen(context, hash);
                saveStatus(context, status(STATE_SYNCED, 1, res.code, sender, null));
                return new IncomingResult(false, true, false, res.code);
            }
            boolean retryable = res.code >= 500 || res.code == 429 || res.code == 408;
            saveStatus(context, status(retryable ? STATE_QUEUED : STATE_ERROR, 0, res.code, sender, "HTTP " + res.code));
            return new IncomingResult(false, false, retryable, res.code);
        } catch (Exception e) {
            Log.w(TAG, "Failed to post SMS (will retry via WorkManager): " + e.getMessage());
            saveStatus(context, status(STATE_QUEUED, 0, 0, sender, "Waiting for network"));
            return new IncomingResult(false, false, true, 0);
        }
    }

    /** Reads the last `days` of Android SMS Inbox, filters bank alerts, and uploads unsent ones. */
    public static synchronized JSONObject syncRecentInbox(Context context, int days) {
        int safeDays = Math.max(1, Math.min(60, days));
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS)
                != PackageManager.PERMISSION_GRANTED) {
            JSONObject st = status(STATE_NO_PERMISSION, 0, 0, null, "SMS permission not granted");
            saveStatus(context, st);
            return st;
        }

        NativeSession.Auth auth = NativeSession.get(context);
        if (auth == null || auth.userId == null) {
            JSONObject st = status(STATE_SIGNED_OUT, 0, 0, null, "Not signed in on this device");
            saveStatus(context, st);
            return st;
        }

        long sinceMs = System.currentTimeMillis() - safeDays * 86_400_000L;
        int scanned = 0;
        int matched = 0;
        int synced = 0;
        int skipped = 0;
        int failed = 0;
        int lastHttp = 0;

        ContentResolver resolver = context.getContentResolver();
        Uri inboxUri = Telephony.Sms.Inbox.CONTENT_URI;
        String[] projection = new String[]{
                Telephony.Sms.ADDRESS,
                Telephony.Sms.BODY,
                Telephony.Sms.DATE
        };
        String selection = Telephony.Sms.DATE + " >= ?";
        String[] selectionArgs = new String[]{String.valueOf(sinceMs)};

        try (Cursor cursor = resolver.query(inboxUri, projection, selection, selectionArgs, Telephony.Sms.DATE + " DESC")) {
            if (cursor != null) {
                int addrIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS);
                int bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY);
                int dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE);

                while (cursor.moveToNext() && scanned < MAX_INBOX_SCAN) {
                    scanned++;
                    String sender = addrIdx >= 0 ? cursor.getString(addrIdx) : "";
                    String body = bodyIdx >= 0 ? cursor.getString(bodyIdx) : "";
                    long ts = dateIdx >= 0 ? cursor.getLong(dateIdx) : 0L;

                    if (!looksLikeFinancialSms(sender, body)) continue;
                    matched++;

                    String hash = dedupKey(sender, body, ts);
                    if (isSeen(context, hash)) {
                        skipped++;
                        continue;
                    }

                    IncomingResult r = postBankSms(context, auth, sender, body, hash, "native_inbox_sync");
                    if (r.httpCode > 0) lastHttp = r.httpCode;
                    if (r.uploaded) synced++;
                    else failed++;
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Inbox SMS scan failed", e);
            JSONObject st = status(STATE_ERROR, 0, 0, null, e.getClass().getSimpleName());
            saveStatus(context, st);
            return st;
        }

        String state = synced > 0 ? STATE_SYNCED : (failed > 0 ? STATE_ERROR : STATE_NO_NEW);
        String msg = failed > 0
                ? (lastHttp > 0 ? "HTTP " + lastHttp : failed + " failed")
                : (synced == 0 ? "Checked " + matched + " bank SMS · up to date" : null);
        JSONObject st = status(state, synced, lastHttp, null, msg);
        try {
            st.put("scanned", scanned);
            st.put("matched", matched);
            st.put("skipped", skipped);
            st.put("failed", failed);
        } catch (Exception ignored) {}
        saveStatus(context, st);
        return st;
    }

    public static JSONObject lastStatus(Context context) {
        String raw = NativeConfig.prefs(context).getString(KEY_LAST_SMS, null);
        if (raw == null) return null;
        try { return new JSONObject(raw); } catch (Exception e) { return null; }
    }

    public static void clear(Context context) {
        NativeConfig.prefs(context).edit().remove(KEY_LAST_SMS).remove(KEY_SEEN_HASHES).apply();
    }

    private static synchronized boolean isSeen(Context context, String hash) {
        return loadSeen(context).contains(hash);
    }

    private static synchronized void markSeen(Context context, String hash) {
        Set<String> set = loadSeen(context);
        set.add(hash);
        // Trim oldest entries beyond MAX_SEEN_HASHES
        while (set.size() > MAX_SEEN_HASHES) {
            String first = set.iterator().next();
            set.remove(first);
        }
        JSONArray arr = new JSONArray();
        for (String s : set) arr.put(s);
        NativeConfig.prefs(context).edit().putString(KEY_SEEN_HASHES, arr.toString()).apply();
    }

    private static Set<String> loadSeen(Context context) {
        Set<String> set = new LinkedHashSet<>();
        SharedPreferences prefs = NativeConfig.prefs(context);
        String raw = prefs.getString(KEY_SEEN_HASHES, null);
        if (raw == null) return set;
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                String v = arr.optString(i, null);
                if (v != null && !v.isEmpty()) set.add(v);
            }
        } catch (Exception ignored) {}
        return set;
    }

    private static void saveStatus(Context context, JSONObject st) {
        NativeConfig.prefs(context).edit().putString(KEY_LAST_SMS, st.toString()).apply();
    }

    private static JSONObject status(String state, int count, int http, String sender, String message) {
        JSONObject o = new JSONObject();
        try {
            o.put("at", System.currentTimeMillis());
            o.put("state", state);
            o.put("ok", STATE_SYNCED.equals(state) || STATE_NO_NEW.equals(state) || STATE_QUEUED.equals(state));
            o.put("syncedCount", count);
            if (http > 0) o.put("httpStatus", http);
            if (sender != null && !sender.isEmpty()) o.put("sender", sender);
            if (message != null) o.put("message", message);
        } catch (Exception ignored) {}
        return o;
    }
}
