package com.ghassanelgendy.lifeos;

import android.app.ActivityManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Install Android 12+ SplashScreen API before super.onCreate so the clean launch
        // surface hands off immediately into AppTheme.NoActionBar -> WebView loading spinner.
        SplashScreen.installSplashScreen(this);
        registerPlugin(LifeOSAndroidBridgePlugin.class);
        super.onCreate(savedInstanceState);

        // Disable native WebView stretch/glow overscroll so sticky Material 3 headers
        // and Navigation Bar never warp when pulling past scroll edges.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        }

        // Explicitly bind a real raster PNG icon + app title to Android's Recents App Switcher.
        // Passing R.mipmap.ic_launcher fails on API 26+ because TaskDescription uses BitmapFactory
        // which cannot decode <adaptive-icon> XML files.
        applyRecentsTaskDescription();

        // Edge-to-edge on every API level (Android 15+ enforces it for targetSdk 36 anyway).
        EdgeToEdge.enable(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        applyRecentsTaskDescription();
    }

    private void applyRecentsTaskDescription() {
        try {
            String label = getString(R.string.app_name);
            int uiMode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            int barColor = uiMode == Configuration.UI_MODE_NIGHT_YES ? 0xFF111318 : 0xFFF9F9FF;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                setTaskDescription(
                        new ActivityManager.TaskDescription.Builder()
                                .setLabel(label)
                                .setIcon(R.drawable.ic_recents_icon)
                                .setPrimaryColor(barColor)
                                .build()
                );
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                @SuppressWarnings("deprecation")
                ActivityManager.TaskDescription td =
                        new ActivityManager.TaskDescription(label, R.drawable.ic_recents_icon, barColor);
                setTaskDescription(td);
            } else {
                Bitmap icon = BitmapFactory.decodeResource(getResources(), R.drawable.ic_recents_icon);
                if (icon != null) {
                    @SuppressWarnings("deprecation")
                    ActivityManager.TaskDescription td =
                            new ActivityManager.TaskDescription(label, icon, barColor);
                    setTaskDescription(td);
                }
            }
        } catch (Exception ignored) {
            // Non-fatal on devices that restrict TaskDescription
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        // Keep the activity's latest intent updated so home-screen shortcut taps and deep links
        // delivered to our singleTask activity are always visible to Capacitor App listeners.
        setIntent(intent);
        super.onNewIntent(intent);
    }
}
