package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.database.Cursor;
import android.provider.Telephony;
import android.text.TextUtils;

import java.util.ArrayList;
import java.util.List;

/** Reads the SMS inbox for the explicit backfill (needs READ_SMS). */
final class SmsInbox {
    private SmsInbox() {}

    static final class Page {
        final List<SmsStore.Message> messages;
        final int scanned;
        final long nextCursorDate;
        final long nextCursorId;
        final boolean hasMore;

        Page(
                List<SmsStore.Message> messages,
                int scanned,
                long nextCursorDate,
                long nextCursorId,
                boolean hasMore) {
            this.messages = messages;
            this.scanned = scanned;
            this.nextCursorDate = nextCursorDate;
            this.nextCursorId = nextCursorId;
            this.hasMore = hasMore;
        }
    }

    static List<SmsStore.Message> since(Context context, long sinceMillis) {
        List<SmsStore.Message> out = new ArrayList<>();
        String[] columns = {
                Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.DATE_SENT
        };
        String selection = sinceMillis > 0 ? Telephony.Sms.DATE + " >= ?" : null;
        String[] args = sinceMillis > 0 ? new String[] { String.valueOf(sinceMillis) } : null;
        try (Cursor cursor = context.getContentResolver().query(
                Telephony.Sms.Inbox.CONTENT_URI, columns,
                selection, args,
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

    static int countSince(Context context, long sinceMillis) {
        String selection = sinceMillis > 0 ? Telephony.Sms.DATE + " >= ?" : null;
        String[] args = sinceMillis > 0 ? new String[] { String.valueOf(sinceMillis) } : null;
        try (Cursor cursor = context.getContentResolver().query(
                Telephony.Sms.Inbox.CONTENT_URI,
                new String[] { Telephony.Sms._ID },
                selection,
                args,
                null)) {
            return cursor == null ? 0 : cursor.getCount();
        }
    }

    static Page page(
            Context context,
            long sinceMillis,
            long cursorDate,
            long cursorId,
            int maxScan,
            int maxCandidates) {
        List<SmsStore.Message> messages = new ArrayList<>();
        String[] columns = {
                Telephony.Sms._ID,
                Telephony.Sms.ADDRESS,
                Telephony.Sms.BODY,
                Telephony.Sms.DATE,
                Telephony.Sms.DATE_SENT
        };
        List<String> clauses = new ArrayList<>();
        List<String> args = new ArrayList<>();
        if (sinceMillis > 0) {
            clauses.add(Telephony.Sms.DATE + " >= ?");
            args.add(String.valueOf(sinceMillis));
        }
        if (cursorDate > 0) {
            clauses.add("(" + Telephony.Sms.DATE + " < ? OR ("
                    + Telephony.Sms.DATE + " = ? AND " + Telephony.Sms._ID + " < ?))");
            String d = String.valueOf(cursorDate);
            args.add(d);
            args.add(d);
            args.add(String.valueOf(cursorId));
        }
        String selection = clauses.isEmpty() ? null : TextUtils.join(" AND ", clauses);
        String[] selectionArgs = args.isEmpty() ? null : args.toArray(new String[0]);

        int scanned = 0;
        long lastDate = cursorDate;
        long lastId = cursorId;
        boolean hasMore = false;

        try (Cursor cursor = context.getContentResolver().query(
                Telephony.Sms.Inbox.CONTENT_URI,
                columns,
                selection,
                selectionArgs,
                Telephony.Sms.DATE + " DESC, " + Telephony.Sms._ID + " DESC")) {
            if (cursor == null) throw new IllegalStateException("SMS inbox unavailable");
            while (cursor.moveToNext()) {
                lastId = cursor.getLong(0);
                String sender = cursor.getString(1);
                String body = cursor.getString(2);
                lastDate = cursor.getLong(3);
                long sent = cursor.getLong(4);
                scanned++;
                if (sender != null && body != null && SmsQueue.isCandidate(sender, body)) {
                    messages.add(new SmsStore.Message(sender, body, sent > 0 ? sent : lastDate));
                }
                if (scanned >= maxScan || messages.size() >= maxCandidates) {
                    hasMore = cursor.moveToNext();
                    break;
                }
            }
        }
        return new Page(messages, scanned, lastDate, lastId, hasMore);
    }
}
