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

/**
 * The version of a page fetched from the server, only if it is an OpenFamily
 * page: something else answering in its place (a Wi-Fi sign-in page, a router)
 * is never taken for a new version, even with a module script of its own.
 */
export const openFamilyVersionOf = (html: string): string | null =>
    /<title[^>]*>[^<]*OpenFamily/i.test(html) ? entryScriptFrom(html) : null;

/**
 * Reload only for a known, different version, only after a quiet minute, and
 * never while someone is typing in a field (a reload would lose their text).
 */
export const shouldReload = (o: {
    running: string | null;
    latest: string | null;
    lastTouchAt: number;
    now: number;
    editing: boolean;
}): boolean =>
    o.running !== null && o.latest !== null && o.running !== o.latest
    && !o.editing && o.now - o.lastTouchAt >= IDLE_BEFORE_RELOAD_MS;

const NOT_TYPED_INTO = new Set(['button', 'checkbox', 'radio', 'submit', 'reset', 'image', 'file', 'range', 'color', 'hidden']);

/** Whether the focused element is one someone types into or chooses in. */
export const isEditable = (el: { tagName: string; type?: string; isContentEditable?: boolean } | null): boolean => {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName.toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return tag === 'INPUT' && !NOT_TYPED_INTO.has((el.type ?? 'text').toLowerCase());
};

/**
 * Whether an address serves the OpenFamily screens (not only the data API).
 * 'unknown' when the answer can't be read: a web server in front of the app
 * may not let the app's setup screen look, which is fine.
 */
export const servesScreens = async (
    url: string,
    fetchImpl: (input: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<'yes' | 'no' | 'unknown'> => {
    try {
        const response = await fetchImpl(`${url.replace(/\/+$/, '')}/`, { cache: 'no-store' });
        const html = await response.text();
        return response.ok && openFamilyVersionOf(html) !== null ? 'yes' : 'no';
    } catch {
        return 'unknown';
    }
};
