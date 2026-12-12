import { useEffect } from 'react';
import { VERSION_CHECK_MS, WS_OPEN_EVENT, entryScriptFrom, shouldReload } from '../lib/appVersion';

const IDLE_POLL_MS = 10_000;

/**
 * When the server that served this page is updated, load the new version by
 * itself, but never under someone's finger: only after a quiet minute. Only
 * pages served by the server take part (not the app's bundled setup screens,
 * not the static demo).
 */
export function useReloadOnNewVersion(): void {
    useEffect(() => {
        if (import.meta.env.MODE === 'native' || import.meta.env.VITE_DEMO) return;
        const running = entryScriptFrom(document.documentElement.outerHTML);
        if (running === null) return;

        let latest: string | null = null;
        let lastTouchAt = Date.now();
        let reloading = false;
        const touched = () => { lastTouchAt = Date.now(); };

        const check = async () => {
            try {
                const response = await fetch('/', { cache: 'no-store' });
                if (!response.ok) return;
                const found = entryScriptFrom(await response.text());
                if (found !== null) latest = found;
            } catch {
                /* Server unreachable or restarting: try again later. */
            }
        };
        const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
        const onWsOpen = () => { void check(); };

        void check();
        const checkTimer = window.setInterval(() => void check(), VERSION_CHECK_MS);
        const idleTimer = window.setInterval(() => {
            if (!reloading && shouldReload({ running, latest, lastTouchAt, now: Date.now() })) {
                reloading = true;
                window.location.reload();
            }
        }, IDLE_POLL_MS);
        window.addEventListener('pointerdown', touched, { capture: true, passive: true });
        window.addEventListener('keydown', touched, { capture: true, passive: true });
        window.addEventListener(WS_OPEN_EVENT, onWsOpen);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.clearInterval(checkTimer);
            window.clearInterval(idleTimer);
            window.removeEventListener('pointerdown', touched, { capture: true });
            window.removeEventListener('keydown', touched, { capture: true });
            window.removeEventListener(WS_OPEN_EVENT, onWsOpen);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);
}
