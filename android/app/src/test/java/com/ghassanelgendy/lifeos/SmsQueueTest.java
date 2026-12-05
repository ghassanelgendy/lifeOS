package com.ghassanelgendy.lifeos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.junit.Test;

import java.util.Collections;

public class SmsQueueTest {
    private static final String BODY = "Your CIB card was charged for EGP 450.00";

    @Test
    public void keepsOnlyBankLikeMessagesThatMentionMoney() {
        assertTrue(SmsQueue.isCandidate("CIB", BODY));
        assertTrue(SmsQueue.isCandidate("NBE", "تم خصم 250.00 جم من بطاقة رقم 7788"));
        assertTrue(SmsQueue.isCandidate("19700", "تم خصم مبلغ 80 جنيه"));
        assertFalse(SmsQueue.isCandidate("+201001234567", BODY));
        assertFalse(SmsQueue.isCandidate("01001234567", BODY));
        assertFalse(SmsQueue.isCandidate("CIB", "Your OTP is 123456"));
        assertFalse(SmsQueue.isCandidate("Friend", "See you at 7"));
        assertFalse(SmsQueue.isCandidate(null, BODY));
    }

    @Test
    public void everySyntheticMoneyMessageReachesTheParser() {
        for (String[] sms : SyntheticSms.MONEY) {
            assertTrue(sms[1], SmsQueue.isCandidate(sms[0], sms[1]));
        }
        assertEquals(46, SyntheticSms.MONEY.length);
    }

    @Test
    public void readsOtherCurrenciesAndArabicDigits() {
        assertTrue(SmsQueue.isCandidate("BANK", "مبلغ ٤٥٠ ر.س"));
        assertTrue(SmsQueue.isCandidate("BANK", "رسوم ١٢ ج.م"));
        assertTrue(SmsQueue.isCandidate("BANK", "صرف 5 د. ك"));
        assertTrue(SmsQueue.isCandidate("BANK", "Paid KWD12.500"));
        assertTrue(SmsQueue.isCandidate("BANK", "You spent 20 dirhams"));
        assertFalse(SmsQueue.isCandidate("BANK", "See you tomorrow at 7"));
        assertFalse(SmsQueue.isCandidate("BANK", "Please try again in 5 minutes"));
        assertFalse(SmsQueue.isCandidate("BANK", "Your OTP is ١٢٣٤٥٦"));
        assertFalse(SmsQueue.isCandidate("+٢٠١٠٠١٢٣٤٥٦٧", "مبلغ ٤٥٠ ر.س"));
    }

    @Test
    public void replaysAreQueuedOnce() throws Exception {
        JSONArray queue = new JSONArray();
        assertTrue(SmsQueue.add(queue, "user-1", "CIB", BODY, 60_000L));
        assertFalse(SmsQueue.add(queue, "user-1", "CIB", BODY + " ", 60_500L));
        assertTrue(SmsQueue.add(queue, "user-1", "CIB", BODY, 120_000L));
        assertEquals(2, queue.length());
        assertEquals("user-1", queue.getJSONObject(0).getString("userId"));
        assertEquals(60_000L, queue.getJSONObject(0).getLong("timestamp"));
    }

    @Test
    public void acknowledgedMessagesAreRemoved() throws Exception {
        JSONArray queue = new JSONArray();
        SmsQueue.add(queue, "u", "CIB", BODY, 60_000L);
        SmsQueue.add(queue, "u", "CIB", BODY, 120_000L);
        assertEquals(1, SmsQueue.head(queue, 1).length());
        String first = queue.getJSONObject(0).getString("id");
        JSONArray rest = SmsQueue.without(queue, Collections.singleton(first));
        assertEquals(1, rest.length());
        assertEquals(120_000L, rest.getJSONObject(0).getLong("timestamp"));
    }

    @Test
    public void dropsTheOldestPastTheCap() throws Exception {
        JSONArray queue = new JSONArray();
        for (int i = 0; i < SmsQueue.MAX_ENTRIES + 2; i++) {
            SmsQueue.add(queue, "u", "CIB", BODY, i * 60_000L);
        }
        assertEquals(SmsQueue.MAX_ENTRIES, queue.length());
        assertEquals(120_000L, queue.getJSONObject(0).getLong("timestamp"));
    }
}
