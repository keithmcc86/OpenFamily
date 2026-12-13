/**
 * Which screen the app opens on. Inside the app, starting over (after the
 * can't-reach page, or a restart) loads the server's start page; a tablet
 * that was showing the kiosk should go back to it. Browsers keep their own
 * addresses and history, so they are left alone. Pure, for tests.
 */
export type RememberedScreen = 'kiosk' | 'other';

export const START_SCREEN_KEY = 'openfamily.lastScreen';

export const screenToRemember = (path: string): RememberedScreen => (path === '/kiosk' ? 'kiosk' : 'other');

/** Where to go instead of the start page, or null to stay. */
export const restoredStartPath = (opts: { native: boolean; path: string; remembered: string | null }): string | null =>
    opts.native && opts.path === '/' && opts.remembered === 'kiosk' ? '/kiosk' : null;
