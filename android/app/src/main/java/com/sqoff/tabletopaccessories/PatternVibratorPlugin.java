package com.sqoff.tabletopaccessories;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/**
 * Android WebView ignores navigator.vibrate(), so the vibration player drives the
 * native Vibrator through this plugin. The waveform repeats natively until stop().
 */
@CapacitorPlugin(name = "PatternVibrator")
public class PatternVibratorPlugin extends Plugin {

    private Vibrator vibrator;

    @Override
    public void load() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = manager.getDefaultVibrator();
        } else {
            vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        }
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("hasVibrator", vibrator != null && vibrator.hasVibrator());
        ret.put("hasAmplitudeControl", vibrator != null && vibrator.hasAmplitudeControl());
        call.resolve(ret);
    }

    /** timings: alternating on/off ms. amplitudes: 0-255 per timing entry. */
    @PluginMethod
    public void play(PluginCall call) {
        JSArray timingsArg = call.getArray("timings");
        JSArray amplitudesArg = call.getArray("amplitudes");
        if (vibrator == null || timingsArg == null || amplitudesArg == null || timingsArg.length() != amplitudesArg.length()) {
            call.reject("Invalid pattern");
            return;
        }
        try {
            long[] timings = new long[timingsArg.length()];
            int[] amplitudes = new int[amplitudesArg.length()];
            for (int i = 0; i < timings.length; i++) {
                timings[i] = timingsArg.getLong(i);
                amplitudes[i] = Math.max(0, Math.min(255, amplitudesArg.getInt(i)));
            }
            VibrationEffect effect = VibrationEffect.createWaveform(timings, amplitudes, 0);
            // Media usage so the pattern is treated as user-started playback, not a notification.
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            vibrator.cancel();
            vibrator.vibrate(effect, attrs);
            call.resolve();
        } catch (JSONException | IllegalArgumentException e) {
            call.reject("Invalid pattern", e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (vibrator != null) vibrator.cancel();
        call.resolve();
    }

    @Override
    protected void handleOnPause() {
        // Matches the web behaviour: leaving the app stops playback.
        if (vibrator != null) vibrator.cancel();
    }
}
