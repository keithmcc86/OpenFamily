package fr.nexaflow.openfamily;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the web code start the app over, so a newly saved (or forgotten)
 * server address takes effect: MainActivity reads it at start-up.
 */
@CapacitorPlugin(name = "ServerShell")
public class ServerShellPlugin extends Plugin {

    /** Start over with the saved address (also the "try again" of the unreachable page). */
    @PluginMethod
    public void reload(PluginCall call) {
        call.resolve();
        restart();
    }

    /** Forget the saved address and start over on the setup screen. */
    @PluginMethod
    public void forget(PluginCall call) {
        getContext()
            .getSharedPreferences(RuntimeConfig.PREFS_GROUP, Context.MODE_PRIVATE)
            .edit()
            .remove(RuntimeConfig.SERVER_KEY)
            .commit();
        call.resolve();
        restart();
    }

    private void restart() {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            Intent intent = new Intent(activity, MainActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            activity.startActivity(intent);
            activity.overridePendingTransition(0, 0);
        });
    }
}
