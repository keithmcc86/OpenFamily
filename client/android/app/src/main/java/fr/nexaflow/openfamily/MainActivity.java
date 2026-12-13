package fr.nexaflow.openfamily;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ServerShellPlugin.class);
        // The saved server's own screens, or (null) the bundled ones.
        config = RuntimeConfig.forSavedServer(this);
        super.onCreate(savedInstanceState);
        // For the "can't reach the server" page, which Capacitor shows without
        // its bridge; it is always a later page load, so it gets this handle.
        bridge.getWebView().addJavascriptInterface(new ShellInterface(this), RuntimeConfig.JS_INTERFACE);
    }
}
