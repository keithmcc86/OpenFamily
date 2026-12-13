/**
 * Whether this page should have the offline copy (service worker). In a
 * browser the web build keeps it. Inside the app the pages come straight from
 * the family's server, and an offline copy could keep the tablet on an old
 * version, so one left over from before is removed.
 */
export type ServiceWorkerAction = 'register' | 'unregister' | 'none';

export const serviceWorkerAction = (opts: { pwaBuild: boolean; native: boolean; supported: boolean; dev: boolean }): ServiceWorkerAction => {
    // The development server has no /sw.js: registering would only log an error.
    if (!opts.supported || opts.dev) return 'none';
    if (opts.native) return 'unregister';
    return opts.pwaBuild ? 'register' : 'none';
};
