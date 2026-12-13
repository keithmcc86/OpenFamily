// Starting the app over after the server address changes. In the app,
// MainActivity reads the saved address at start-up and opens that server's own
// screens, so a new (or forgotten) address needs a fresh start to take effect.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './serverConfig';

interface ServerShellPlugin {
    reload(): Promise<void>;
    forget(): Promise<void>;
}

const ServerShell = registerPlugin<ServerShellPlugin>('ServerShell');

/** Open the saved server (in the app); reload the page on the web. */
export async function reloadShell(): Promise<void> {
    if (isNative()) await ServerShell.reload();
    else window.location.reload();
}

declare global {
    interface Window {
        /** The app's own handle, present in every page it shows (ShellInterface.java). */
        OpenFamilyShell?: { forget(): void };
    }
}

/** Forget through the plugin; if that fails, through the app's own handle; else fail. */
export async function forgetVia(plugin: { forget(): Promise<void> }, shell: { forget(): void } | undefined): Promise<void> {
    try {
        await plugin.forget();
    } catch (error) {
        if (!shell) throw error;
        shell.forget();
    }
}

/** Forget the saved server and start over on the setup screen (in the app only). */
export async function forgetServer(): Promise<void> {
    if (isNative()) await forgetVia(ServerShell, window.OpenFamilyShell);
}
