package com.ghassanelgendy.lifeos;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Base64;
import androidx.annotation.Nullable;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Media notification for Quran playback. The audio itself plays in the WebView: this service keeps
 * the process alive while it does, and forwards the lock screen and notification buttons to it.
 */
public class MediaPlaybackService extends Service {
    private static final String CHANNEL_ID = "quran_playback";
    private static final int NOTIFICATION_ID = 7301;
    private static final String EXTRA_TITLE = "title";
    private static final String EXTRA_ARTIST = "artist";
    private static final String EXTRA_PLAYING = "playing";
    private static final String EXTRA_ACTION = "action";
    private static final String EXTRA_SHUTDOWN = "shutdown";
    /** Longest the CPU is held for one stretch of playback; renewed on every ayah. */
    private static final long WAKE_LOCK_MS = 10 * 60 * 1000L;
    /** Cap decoded artwork payloads so IPC/memory stay small; stored in-process, never in Intent extras. */
    private static final int MAX_ARTWORK_BASE64_CHARS = 256 * 1024;

    private static volatile Bitmap currentArtwork;

    private MediaSession session;
    private PowerManager.WakeLock wakeLock;

    static void show(Context context, String title, String artist, boolean playing, @Nullable String artworkBase64) {
        if (artworkBase64 != null && !artworkBase64.isEmpty() && artworkBase64.length() <= MAX_ARTWORK_BASE64_CHARS) {
            try {
                byte[] bytes = Base64.decode(artworkBase64, Base64.DEFAULT);
                Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (decoded != null) currentArtwork = decoded;
            } catch (Exception | OutOfMemoryError ignored) {
                // Bad or oversized artwork must never disrupt playback controls.
            }
        }
        Intent intent = new Intent(context, MediaPlaybackService.class)
                .putExtra(EXTRA_TITLE, title)
                .putExtra(EXTRA_ARTIST, artist)
                .putExtra(EXTRA_PLAYING, playing);
        ContextCompat.startForegroundService(context, intent);
    }

    /**
     * Sent as a command so it can't overtake a start still in flight: Android crashes an app whose
     * foreground service is stopped before it reaches startForeground.
     */
    static void stop(Context context) {
        Intent intent = new Intent(context, MediaPlaybackService.class).putExtra(EXTRA_SHUTDOWN, true);
        try {
            context.startService(intent);
        } catch (IllegalStateException e) {
            context.stopService(intent); // in the background with nothing running
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Quran playback", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        wakeLock = getSystemService(PowerManager.class)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "lifeos:quran");
        wakeLock.setReferenceCounted(false);

        session = new MediaSession(this, "lifeos-quran");
        session.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                LifeOSAndroidBridgePlugin.notifyMediaAction("play");
            }

            @Override
            public void onPause() {
                LifeOSAndroidBridgePlugin.notifyMediaAction("pause");
            }

            @Override
            public void onSkipToNext() {
                LifeOSAndroidBridgePlugin.notifyMediaAction("next");
            }

            @Override
            public void onSkipToPrevious() {
                LifeOSAndroidBridgePlugin.notifyMediaAction("previous");
            }

            @Override
            public void onStop() {
                LifeOSAndroidBridgePlugin.notifyMediaAction("stop");
            }
        });
        session.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getBooleanExtra(EXTRA_SHUTDOWN, false)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        // A notification button.
        String action = intent.getStringExtra(EXTRA_ACTION);
        if (action != null) {
            LifeOSAndroidBridgePlugin.notifyMediaAction(action);
            return START_NOT_STICKY;
        }

        String title = intent.getStringExtra(EXTRA_TITLE);
        String artist = intent.getStringExtra(EXTRA_ARTIST);
        boolean playing = intent.getBooleanExtra(EXTRA_PLAYING, false);

        Bitmap artwork = currentArtwork;
        MediaMetadata.Builder metadata = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist);
        if (artwork != null) {
            metadata.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
        }
        session.setMetadata(metadata.build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                        | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                        PlaybackState.PLAYBACK_POSITION_UNKNOWN, playing ? 1f : 0f)
                .build());

        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(title, artist, playing, artwork),
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0);

        if (playing) wakeLock.acquire(WAKE_LOCK_MS);
        else if (wakeLock.isHeld()) wakeLock.release();
        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private Notification notification(String title, String artist, boolean playing, @Nullable Bitmap artwork) {
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        PendingIntent open = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE);
        if (artwork != null) builder.setLargeIcon(artwork);
        return builder
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(open)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setOngoing(playing)
                .addAction(button(android.R.drawable.ic_media_previous, "Previous", "previous", 1))
                .addAction(playing
                        ? button(android.R.drawable.ic_media_pause, "Pause", "pause", 2)
                        : button(android.R.drawable.ic_media_play, "Play", "play", 3))
                .addAction(button(android.R.drawable.ic_media_next, "Next", "next", 4))
                .addAction(button(android.R.drawable.ic_menu_close_clear_cancel, "Stop", "stop", 5))
                .setStyle(new Notification.MediaStyle()
                        .setMediaSession(session.getSessionToken())
                        .setShowActionsInCompactView(0, 1, 2))
                .build();
    }

    private Notification.Action button(int icon, String label, String action, int requestCode) {
        PendingIntent intent = PendingIntent.getService(this, requestCode,
                new Intent(this, MediaPlaybackService.class).putExtra(EXTRA_ACTION, action),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(icon, label, intent).build();
    }

    /** Swiping the app away ends the WebView, so the controls go with it. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        currentArtwork = null;
        if (wakeLock.isHeld()) wakeLock.release();
        session.release();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
