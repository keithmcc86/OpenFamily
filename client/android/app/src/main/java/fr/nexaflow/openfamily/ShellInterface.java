package fr.nexaflow.openfamily;

import android.app.Activity;
import android.webkit.JavascriptInterface;

/**
 * The app's own handle for its pages, as window.OpenFamilyShell. The "can't
 * reach the server" page needs it: Capacitor shows that page at
 * http://localhost/, where its bridge is not injected. Only the server's pages
 * and the app's own pages load in this WebView, and the methods only reread
 * or forget the address the family typed.
 */
final class ShellInterface {
    private final Activity activity;

    ShellInterface(Activity activity) {
        this.activity = activity;
    }

    /** The saved server address, for the page to check whether it answers. */
    @JavascriptInterface
    public String serverUrl() {
        return RuntimeConfig.savedServerUrl(activity);
    }

    /** Start over with the saved address. */
    @JavascriptInterface
    public void retry() {
        RuntimeConfig.restart(activity);
    }

    /** Forget the saved address and start over on the setup screen. */
    @JavascriptInterface
    public void forget() {
        RuntimeConfig.forgetServer(activity);
        RuntimeConfig.restart(activity);
    }
}
