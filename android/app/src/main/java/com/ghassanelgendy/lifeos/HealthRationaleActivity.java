package com.ghassanelgendy.lifeos;

import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

/**
 * "Why does this app want health data?" screen that Health Connect links to. Android silently denies
 * health permission requests from apps that don't declare one.
 */
public class HealthRationaleActivity extends AppCompatActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int padding = Math.round(24 * getResources().getDisplayMetrics().density);

        TextView text = new TextView(this);
        text.setText(R.string.health_rationale);
        android.text.util.Linkify.addLinks(text, android.text.util.Linkify.WEB_URLS);
        text.setTextSize(16);
        text.setPadding(padding, padding, padding, padding);

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.addView(text);
        setContentView(scroll);
    }
}
