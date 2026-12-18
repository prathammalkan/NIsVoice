package com.nisvoice.app;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SensitiveClipboard")
public class SensitiveClipboardPlugin extends Plugin {

    private static final String EXTRA_IS_SENSITIVE_COMPAT = "android.content.extra.IS_SENSITIVE";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable pendingClearRunnable = null;

    @PluginMethod
    public void copy(PluginCall call) {
        String text = call.getString("text", null);
        if (text == null) {
            call.reject("Missing clipboard text.");
            return;
        }

        int clearAfterSeconds = call.getInt("clearAfterSeconds", 0);
        int boundedClearSeconds = Math.max(0, Math.min(300, clearAfterSeconds));

        Context ctx = getContext();
        ClipboardManager clipboard = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard == null) {
            call.reject("Clipboard service unavailable.");
            return;
        }

        ClipData clip = ClipData.newPlainText("NisVoice Secret", text);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            PersistableBundle extras = new PersistableBundle();
            String sensitiveKey = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? ClipDescription.EXTRA_IS_SENSITIVE
                : EXTRA_IS_SENSITIVE_COMPAT;
            extras.putBoolean(sensitiveKey, true);
            clip.getDescription().setExtras(extras);
        }

        clipboard.setPrimaryClip(clip);

        if (pendingClearRunnable != null) {
            mainHandler.removeCallbacks(pendingClearRunnable);
            pendingClearRunnable = null;
        }

        if (boundedClearSeconds > 0) {
            final String copiedSnapshot = text;
            pendingClearRunnable = () -> {
                try {
                    ClipData current = clipboard.getPrimaryClip();
                    if (current != null && current.getItemCount() > 0) {
                        CharSequence curText = current.getItemAt(0).getText();
                        if (curText != null && copiedSnapshot.contentEquals(curText)) {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                                clipboard.clearPrimaryClip();
                            } else {
                                clipboard.setPrimaryClip(ClipData.newPlainText("", ""));
                            }
                        }
                    }
                } catch (RuntimeException ignored) {
                    // Graceful skip if OS restricts background clipboard access
                }
            };
            mainHandler.postDelayed(pendingClearRunnable, boundedClearSeconds * 1000L);
        }

        JSObject ret = new JSObject();
        ret.put("copied", true);
        ret.put("sensitiveMasked", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N);
        ret.put("clearAfterSeconds", boundedClearSeconds);
        call.resolve(ret);
    }
}
