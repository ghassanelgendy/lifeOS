package com.ghassanelgendy.lifeos;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

public class SmsSyncTest {
    @Test
    public void acceptsEgyptianAndEnglishBankAlerts() {
        assertTrue(SmsSync.looksLikeFinancialSms("CIB", "Your card ending 1234 was debited by EGP 450.00 at Talabat."));
        assertTrue(SmsSync.looksLikeFinancialSms("NBE", "تم خصم مبلغ 1,250.50 جنيه من بطاقتك لدى كارفور"));
        assertTrue(SmsSync.looksLikeFinancialSms("InstaPay", "You received EGP 2000 via InstaPay transfer from Ahmed"));
        assertTrue(SmsSync.looksLikeFinancialSms("VF-Cash", "تم تحويل 350 جنيه من محفظتك فودافون كاش"));
        assertTrue(SmsSync.looksLikeFinancialSms("QNB", "Purchase of 99.00 EGP approved at Amazon EG"));
    }

    @Test
    public void rejectsPersonalMessagesAndPureOtps() {
        assertFalse(SmsSync.looksLikeFinancialSms("+201001234567", "Hey are we meeting for dinner at 8?"));
        assertFalse(SmsSync.looksLikeFinancialSms("CIB", "Your OTP verification code is 482910. Do not share it."));
        assertFalse(SmsSync.looksLikeFinancialSms("NBE", "كود التفعيل الخاص بك هو 918273 لا تشاركه مع أحد"));
        assertFalse(SmsSync.looksLikeFinancialSms("", ""));
    }

    @Test
    public void dedupKeyIsStableWithinSameMinuteAndDistinctAcrossMessages() {
        long t1 = 1_764_320_410_000L;
        long t2 = t1 + 15_000L; // same minute bucket
        assertEquals(
                SmsSync.dedupKey("CIB", "Debited  EGP 100", t1),
                SmsSync.dedupKey("cib", "Debited EGP 100", t2)
        );
        assertNotEquals(
                SmsSync.dedupKey("CIB", "Debited EGP 100", t1),
                SmsSync.dedupKey("CIB", "Debited EGP 200", t1)
        );
    }
}
