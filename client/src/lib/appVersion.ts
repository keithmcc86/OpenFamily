/** Fired on window each time the live connection to the server opens (a server restart drops it). */
export const WS_OPEN_EVENT = 'openfamily:ws-open';

/** How often an open page asks the server whether it has a new version. */
export const VERSION_CHECK_MS = 5 * 60_000;
/** A new version is only loaded once nobody has touched the screen for this long. */
export const IDLE_BEFORE_RELOAD_MS = 60_000;

const SCRIPT_TAG = /<script\b[^>]*>/gi;

/** The main bundle a page loads: the `src` of its first module script, or null. */
export const entryScriptFrom = (html: string): string | null => {
    for (const tag of html.match(SCRIPT_TAG) ?? []) {
        if (!/\btype\s*=\s*["']module["']/i.test(tag)) continue;
        const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag);
        if (src) return src[1];
    }
    return null;
};

/** Reload only for a known, different version, and only after a quiet minute. */
export const shouldReload = (o: { running: string | null; latest: string | null; lastTouchAt: number; now: number }): boolean =>
    o.running !== null && o.latest !== null && o.running !== o.latest && o.now - o.lastTouchAt >= IDLE_BEFORE_RELOAD_MS;
