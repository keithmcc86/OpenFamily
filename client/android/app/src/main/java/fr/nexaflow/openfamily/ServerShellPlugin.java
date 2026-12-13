package fr.nexaflow.openfamily;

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

    /** Start over with the saved address. */
    @PluginMethod
    public void reload(PluginCall call) {
        call.resolve();
        RuntimeConfig.restart(getActivity());
    }

    /** Forget the saved address and start over on the setup screen. */
    @PluginMethod
    public void forget(PluginCall call) {
        RuntimeConfig.forgetServer(getContext());
        call.resolve();
        RuntimeConfig.restart(getActivity());
    }
}
