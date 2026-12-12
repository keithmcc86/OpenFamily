package fr.nexaflow.openfamily;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import com.getcapacitor.CapConfig;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The app opens the family's own server and shows its screens, so a server
 * update reaches the tablet without a new app. The address is the one saved on
 * the setup screen (Capacitor Preferences); with none, or one that can't be
 * opened, the app shows its bundled screens (the setup screen).
 */
final class RuntimeConfig {
    static final String PREFS_GROUP = "CapacitorStorage";
    static final String SERVER_KEY = "openfamily.serverUrl";
    /** Shown from the app's own files when the server doesn't answer. */
    static final String ERROR_PATH = "server-unreachable.html";

    private static final String TAG = "OpenFamily";
    private static final String RUNTIME_DIR = "runtime-config";

    private RuntimeConfig() {}

    /** An http(s) address with a host and no spaces. */
    static boolean isUsableServerUrl(String url) {
        if (url == null) return false;
        String trimmed = url.trim();
        if (trimmed.isEmpty() || trimmed.matches(".*\\s.*")) return false;
        try {
            URI uri = new URI(trimmed);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            return scheme != null
                && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
                && host != null && !host.isEmpty();
        } catch (Exception e) {
            return false;
        }
    }

    /** The bundled config with the server's address and the error page added; everything else kept. */
    static String withServer(String assetConfigJson, String serverUrl, String errorPath) throws JSONException {
        JSONObject config = new JSONObject(assetConfigJson);
        JSONObject server = config.optJSONObject("server");
        if (server == null) {
            server = new JSONObject();
            config.put("server", server);
        }
        server.put("url", serverUrl.trim().replaceAll("/+$", ""));
        server.put("errorPath", errorPath);
        return config.toString();
    }

    /** The config that opens the saved server, or null for the bundled screens. */
    static CapConfig forSavedServer(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_GROUP, Context.MODE_PRIVATE);
            String saved = prefs.getString(SERVER_KEY, null);
            if (!isUsableServerUrl(saved)) return null;

            String asset;
            try (InputStream in = context.getAssets().open("capacitor.config.json")) {
                asset = readAll(in);
            }
            File dir = new File(context.getFilesDir(), RUNTIME_DIR);
            if (!dir.isDirectory() && !dir.mkdirs()) return null;
            try (OutputStream out = new FileOutputStream(new File(dir, "capacitor.config.json"))) {
                out.write(withServer(asset, saved, ERROR_PATH).getBytes(StandardCharsets.UTF_8));
            }
            return CapConfig.loadFromFile(context, dir.getAbsolutePath());
        } catch (Exception e) {
            Log.w(TAG, "Could not open the saved server; showing the bundled screens", e);
            return null;
        }
    }

    private static String readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int read;
        while ((read = in.read(chunk)) != -1) buffer.write(chunk, 0, read);
        return buffer.toString(StandardCharsets.UTF_8.name());
    }
}
