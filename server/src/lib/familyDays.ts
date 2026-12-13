// The family's own yearly days (an anniversary, a moving-in day), which the
// kiosk celebrates with a look of their own. Family-wide, kept as JSON text on
// the owner's row (users.family_days).

export const FAMILY_DAY_LOOKS = ['hearts', 'balloons', 'confetti'] as const;
export type FamilyDayLook = typeof FAMILY_DAY_LOOKS[number];

export interface FamilyDay {
    name: string;
    month: number;
    day: number;
    look: FamilyDayLook;
}

export const MAX_FAMILY_DAYS = 20;
export const MAX_FAMILY_DAY_NAME = 60;

// February has 29: a day on the 29th is celebrated on the 28th in other years.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** One entry as it should be stored, or null when anything about it is wrong. */
const familyDayOf = (value: unknown): FamilyDay | null => {
    if (typeof value !== 'object' || value === null) return null;
    const { name, month, day, look } = value as Record<string, unknown>;
    if (typeof name !== 'string') return null;
    const trimmed = name.trim();
    // Counted in characters, so an emoji is one, not two.
    const length = [...trimmed].length;
    if (length === 0 || length > MAX_FAMILY_DAY_NAME) return null;
    if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null;
    if (typeof look !== 'string' || !(FAMILY_DAY_LOOKS as readonly string[]).includes(look)) return null;
    return { name: trimmed, month, day, look: look as FamilyDayLook };
};

const inDateOrder = (days: FamilyDay[]): FamilyDay[] =>
    [...days].sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name));

/** A list sent to be saved: the clean, sorted list, or null if any part of it is wrong. */
export const validFamilyDays = (input: unknown): FamilyDay[] | null => {
    if (!Array.isArray(input) || input.length > MAX_FAMILY_DAYS) return null;
    const days: FamilyDay[] = [];
    for (const value of input) {
        const day = familyDayOf(value);
        if (!day) return null;
        days.push(day);
    }
    return inDateOrder(days);
};

/** The stored text: damaged or older values give what is still good in them, never an error. */
export const parseFamilyDays = (raw: unknown): FamilyDay[] => {
    if (typeof raw !== 'string' || raw.trim() === '') return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return inDateOrder(
            parsed
                .map(familyDayOf)
                .filter((day): day is FamilyDay => day !== null)
                .slice(0, MAX_FAMILY_DAYS),
        );
    } catch {
        return [];
    }
};
