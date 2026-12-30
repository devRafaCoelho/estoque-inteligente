package br.com.estoqueinteligente.app;

import android.content.Context;
import android.os.Environment;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.Locale;

/** Recursos que os plugins do Capacitor não cobrem. */
@CapacitorPlugin(name = "DeviceSupport")
public class DeviceSupportPlugin extends Plugin {

    @Override
    public void load() {
        // Sobras de uma captura interrompida.
        clearImages(getContext());
    }

    /** Sem `google-services.json`, registrar o push derrubaria o app. */
    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("firebase", BuildConfig.FIREBASE_ENABLED);
        call.resolve(result);
    }

    /** A foto do cupom não fica guardada no aparelho (ADR-0009). */
    @PluginMethod
    public void clearCapturedImages(PluginCall call) {
        clearImages(getContext());
        call.resolve();
    }

    private static void clearImages(Context context) {
        // Só pastas privadas do app: a galeria nunca é tocada.
        sweep(context.getCacheDir());
        sweep(context.getFilesDir());
        sweep(context.getExternalCacheDir());
        sweep(context.getExternalFilesDir(Environment.DIRECTORY_PICTURES));
    }

    private static void sweep(File dir) {
        File[] children = dir == null ? null : dir.listFiles();
        if (children == null) return;
        for (File child : children) {
            String name = child.getName().toLowerCase(Locale.ROOT);
            if (child.isDirectory()) {
                if (!name.contains("webview") && !name.contains("chromium")) sweep(child);
            } else if (name.matches(".*\\.(jpe?g|png|webp|heic|heif|gif|bmp)")) {
                child.delete();
            }
        }
    }
}
