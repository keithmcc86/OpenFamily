import { useEffect } from 'react';
import { VERSION_CHECK_MS, WS_OPEN_EVENT, entryScriptFrom, isEditable, openFamilyVersionOf, shouldReload } from '../lib/appVersion';

const IDLE_POLL_MS = 10_000;
const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'input', 'touchstart'] as const;

/**
 * When the server that served this page is updated, load the new version by
 * itself, but never under someone's finger: only after a quiet minute, and
 * never while someone is typing in a field. Only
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
                const found = openFamilyVersionOf(await response.text());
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
            const editing = isEditable(document.activeElement as HTMLInputElement | null);
            if (!reloading && shouldReload({ running, latest, lastTouchAt, now: Date.now(), editing })) {
                reloading = true;
                window.location.reload();
            }
        }, IDLE_POLL_MS);
        // Anything a person does counts, reading included (scrolling, moving the mouse).
        for (const type of ACTIVITY) window.addEventListener(type, touched, { capture: true, passive: true });
        window.addEventListener(WS_OPEN_EVENT, onWsOpen);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.clearInterval(checkTimer);
            window.clearInterval(idleTimer);
            for (const type of ACTIVITY) window.removeEventListener(type, touched, { capture: true });
            window.removeEventListener(WS_OPEN_EVENT, onWsOpen);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);
}
