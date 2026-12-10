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
