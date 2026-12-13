/**
 * Who a kiosk item belongs to, for the tap-a-face filter. Pure, so it can be
 * tested in node.
 */

export const initialsOf = (name: string): string => {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    return words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
};

/** With nobody selected everything is "theirs"; otherwise the selected person must be among the item's people. */
export const isTheirs = (people: ReadonlyArray<{ id: string }> | undefined, selectedId: string | null): boolean =>
    selectedId === null || (people ?? []).some((person) => person.id === selectedId);

/** Pending tasks, the selected person's first (each group keeping its order), then capped. */
export const orderTasksForKiosk = <T extends { is_completed: boolean; assigned_to_members?: ReadonlyArray<{ id: string }> }>(
    tasks: readonly T[],
    selectedId: string | null,
    cap: number,
): T[] => {
    const pending = tasks.filter((task) => !task.is_completed);
    if (selectedId === null) return pending.slice(0, cap);
    const theirs = pending.filter((task) => isTheirs(task.assigned_to_members, selectedId));
    const others = pending.filter((task) => !isTheirs(task.assigned_to_members, selectedId));
    return [...theirs, ...others].slice(0, cap);
};

/** An avatar's box and initials size: fixed px, or (on the kiosk) grown by its text size setting. */
export const avatarBox = (size: number, scaled: boolean) => {
    const fontPx = Math.round(size * 0.4);
    if (!scaled) return { width: size, height: size, fontSize: fontPx };
    const grow = (px: number) => `calc(${px}px * var(--kiosk-text-scale, 1))`;
    return { width: grow(size), height: grow(size), fontSize: grow(fontPx) };
};

const channel = (hex: string): number => {
    const c = parseInt(hex, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/**
 * The initials' colour on a member's colour: white, as before, unless the
 * colour is so light that white falls below a 3:1 contrast (the bar for large,
 * bold text); then near-black. A colour it cannot read keeps white.
 */
export const initialsColor = (background: string): string => {
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(background.trim());
    if (!match) return '#ffffff';
    const hex = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1];
    const luminance = 0.2126 * channel(hex.slice(0, 2)) + 0.7152 * channel(hex.slice(2, 4)) + 0.0722 * channel(hex.slice(4, 6));
    return 1.05 / (luminance + 0.05) >= 3 ? '#ffffff' : '#111827';
};

/** The photo to draw, or null for initials: none, or the very photo that failed to load. */
export const photoToShow = (photo: string | null | undefined, failedPhoto: string | null): string | null =>
    photo && photo !== failedPhoto ? photo : null;

/** The tap-a-face selection after the family reloads: dropped if that member was removed. */
export const selectionStillValid = (selectedId: string | null, family: ReadonlyArray<{ id: string }>): string | null =>
    selectedId !== null && family.some((member) => member.id === selectedId) ? selectedId : null;
