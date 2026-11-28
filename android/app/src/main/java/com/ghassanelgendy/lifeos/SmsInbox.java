package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.database.Cursor;
import android.provider.Telephony;

import java.util.ArrayList;
import java.util.List;

/** Reads the SMS inbox for the explicit backfill (needs READ_SMS). */
final class SmsInbox {
    private SmsInbox() {}

    static List<SmsStore.Message> since(Context context, long sinceMillis) {
        List<SmsStore.Message> out = new ArrayList<>();
        String[] columns = {
                Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.DATE_SENT
        };
        try (Cursor cursor = context.getContentResolver().query(
                Telephony.Sms.Inbox.CONTENT_URI, columns,
                Telephony.Sms.DATE + " >= ?", new String[] { String.valueOf(sinceMillis) },
                Telephony.Sms.DATE + " ASC")) {
            if (cursor == null) throw new IllegalStateException("SMS inbox unavailable");
            while (cursor.moveToNext()) {
                String sender = cursor.getString(0);
                String body = cursor.getString(1);
                if (sender == null || body == null) continue;
                // DATE_SENT is the service-centre time, the same clock the live broadcast reports,
                // so a message seen both ways gets one identity.
                long sent = cursor.getLong(3);
                out.add(new SmsStore.Message(sender, body, sent > 0 ? sent : cursor.getLong(2)));
            }
        }
        return out;
    }
}
