package com.ghassanelgendy.lifeos;

import android.content.Context;
import android.os.Build;

import androidx.annotation.RequiresApi;

import com.getcapacitor.JSObject;

import java.util.Locale;

/**
 * The Android 12+ system tonal palettes (Material You, derived from the wallpaper) as
 * {accent1: {"0": "#rrggbb", ... "1000": ...}, accent2, accent3, neutral1, neutral2}.
 * Mapped to M3 color roles in src/lib/m3/dynamicColor.ts.
 */
@RequiresApi(Build.VERSION_CODES.S)
final class SystemPalettes {
    private static final String[] SHADES =
            {"0", "10", "50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "1000"};

    private SystemPalettes() {}

    static JSObject read(Context context) {
        JSObject ret = new JSObject();
        ret.put("accent1", palette(context,
                android.R.color.system_accent1_0, android.R.color.system_accent1_10,
                android.R.color.system_accent1_50, android.R.color.system_accent1_100,
                android.R.color.system_accent1_200, android.R.color.system_accent1_300,
                android.R.color.system_accent1_400, android.R.color.system_accent1_500,
                android.R.color.system_accent1_600, android.R.color.system_accent1_700,
                android.R.color.system_accent1_800, android.R.color.system_accent1_900,
                android.R.color.system_accent1_1000));
        ret.put("accent2", palette(context,
                android.R.color.system_accent2_0, android.R.color.system_accent2_10,
                android.R.color.system_accent2_50, android.R.color.system_accent2_100,
                android.R.color.system_accent2_200, android.R.color.system_accent2_300,
                android.R.color.system_accent2_400, android.R.color.system_accent2_500,
                android.R.color.system_accent2_600, android.R.color.system_accent2_700,
                android.R.color.system_accent2_800, android.R.color.system_accent2_900,
                android.R.color.system_accent2_1000));
        ret.put("accent3", palette(context,
                android.R.color.system_accent3_0, android.R.color.system_accent3_10,
                android.R.color.system_accent3_50, android.R.color.system_accent3_100,
                android.R.color.system_accent3_200, android.R.color.system_accent3_300,
                android.R.color.system_accent3_400, android.R.color.system_accent3_500,
                android.R.color.system_accent3_600, android.R.color.system_accent3_700,
                android.R.color.system_accent3_800, android.R.color.system_accent3_900,
                android.R.color.system_accent3_1000));
        ret.put("neutral1", palette(context,
                android.R.color.system_neutral1_0, android.R.color.system_neutral1_10,
                android.R.color.system_neutral1_50, android.R.color.system_neutral1_100,
                android.R.color.system_neutral1_200, android.R.color.system_neutral1_300,
                android.R.color.system_neutral1_400, android.R.color.system_neutral1_500,
                android.R.color.system_neutral1_600, android.R.color.system_neutral1_700,
                android.R.color.system_neutral1_800, android.R.color.system_neutral1_900,
                android.R.color.system_neutral1_1000));
        ret.put("neutral2", palette(context,
                android.R.color.system_neutral2_0, android.R.color.system_neutral2_10,
                android.R.color.system_neutral2_50, android.R.color.system_neutral2_100,
                android.R.color.system_neutral2_200, android.R.color.system_neutral2_300,
                android.R.color.system_neutral2_400, android.R.color.system_neutral2_500,
                android.R.color.system_neutral2_600, android.R.color.system_neutral2_700,
                android.R.color.system_neutral2_800, android.R.color.system_neutral2_900,
                android.R.color.system_neutral2_1000));
        return ret;
    }

    /** {@code ids} is in {@link #SHADES} order. */
    private static JSObject palette(Context context, int... ids) {
        JSObject shades = new JSObject();
        for (int i = 0; i < SHADES.length; i++) {
            shades.put(SHADES[i], String.format(Locale.ROOT, "#%06x", context.getColor(ids[i]) & 0xFFFFFF));
        }
        return shades;
    }
}
