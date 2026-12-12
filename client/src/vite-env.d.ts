/// <reference types="vite/client" />

/** True when this build has a service worker (vite.config.ts). */
declare const __OPENFAMILY_PWA__: boolean;

interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_WS_URL: string;
    readonly VITE_DEMO?: string;
    readonly VITE_REGISTRATION_ENABLED?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
