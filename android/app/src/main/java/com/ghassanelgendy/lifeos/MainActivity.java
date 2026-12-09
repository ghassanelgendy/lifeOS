package com.ghassanelgendy.lifeos;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must run before super.onCreate: applies postSplashScreenTheme and, below Android 12, hands
        // over from the compat splash. The splash leaves with the activity's first frame.
        SplashScreen.installSplashScreen(this);
        registerPlugin(LifeOSAndroidBridgePlugin.class);
        super.onCreate(savedInstanceState);
        // Edge-to-edge on every API level (Android 15+ enforces it for targetSdk 37 anyway).
        // Capacitor 9 core SystemBars (insetsHandling "css") then passes the bar insets to the WebView
        // as env(safe-area-inset-*) and --safe-area-inset-* (or pads the window on WebView < 140).
        // Called after super.onCreate so it also resets anything the legacy StatusBar plugin's load()
        // did (overlaysWebView / backgroundColor). Icon colours are set from JS via SystemBars.setStyle.
        EdgeToEdge.enable(this);
    }
}
