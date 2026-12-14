/**
 * The kiosk's panels and top buttons over the photo background. Over still
 * photos they are frosted; over moving celebration shapes the blur would be
 * redrawn every frame all day, so they are a plain, more opaque card instead.
 */

export const panelSurface = (photoActive: boolean, moving: boolean): string => {
    if (!photoActive) return 'border-border bg-card';
    return moving ? 'border-white/10 bg-card/90' : 'border-white/10 bg-card/80 backdrop-blur-md';
};

export const topButtonSurface = (photoActive: boolean, moving: boolean): string => {
    if (!photoActive) return 'border-border bg-card text-muted-foreground hover:text-foreground hover:border-border-strong';
    return moving
        ? 'border-white/20 bg-black/50 text-white/80 hover:text-white'
        : 'border-white/20 bg-black/30 text-white/80 backdrop-blur-md hover:text-white';
};
