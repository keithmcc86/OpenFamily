/**
 * What the kiosk celebrates on a given day: birthdays (from the dates of birth
 * on the Family page), Christmas, New Year's Day, Halloween, and the family's
 * own yearly days. Pure, so it can be tested in node.
 *
 * Only one look plays at a time; every greeting that applies is shown. Both
 * follow the same order: family day, birthday, New Year, Halloween, Christmas.
 */

export type Look = 'balloons' | 'snow' | 'confetti' | 'bats' | 'hearts';

/** A family's own yearly day, as the server keeps it (/api/auth/family-days). */
export interface FamilyDay {
    name: string;
    month: number;
    day: number;
    look: 'hearts' | 'balloons' | 'confetti';
}

export interface BirthdayPerson { id: string; name: string; color: string }

export type Banner =
    | { kind: 'familyDay'; name: string; look: Look }
    | { kind: 'birthday'; person: BirthdayPerson }
    | { kind: 'newYear' }
    | { kind: 'halloween' }
    | { kind: 'christmas' };

export interface Celebration { look: Look | null; banners: Banner[] }

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** A family day falls on this date; 29 February is kept on the 28th in other years. */
const fallsOn = (familyDay: FamilyDay, year: number, month: number, day: number): boolean => {
    if (familyDay.month !== month) return false;
    if (familyDay.month === 2 && familyDay.day === 29 && !isLeapYear(year)) return day === 28;
    return familyDay.day === day;
};

export const celebrationsOn = (date: Date, birthdays: BirthdayPerson[], familyDays: FamilyDay[]): Celebration => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    const looks: Look[] = [];
    const banners: Banner[] = [];

    for (const familyDay of familyDays) {
        if (!fallsOn(familyDay, year, month, day)) continue;
        looks.push(familyDay.look);
        banners.push({ kind: 'familyDay', name: familyDay.name, look: familyDay.look });
    }
    if (birthdays.length > 0) {
        looks.push('balloons');
        for (const person of birthdays) banners.push({ kind: 'birthday', person });
    }
    if (month === 1 && day === 1) {
        looks.push('confetti');
        banners.push({ kind: 'newYear' });
    }
    if (month === 10 && day === 31) {
        looks.push('bats');
        banners.push({ kind: 'halloween' });
    }
    if (month === 12 && day <= 26) {
        looks.push('snow');
        if (day === 25) banners.push({ kind: 'christmas' });
    }

    return { look: looks[0] ?? null, banners };
};

/** The people whose birthday the given events are, each once, in the order first seen. */
export const birthdayPeople = (
    events: ReadonlyArray<{ kind?: string; family_members_data?: BirthdayPerson[] }>,
): BirthdayPerson[] => {
    const people: BirthdayPerson[] = [];
    for (const event of events) {
        if (event.kind !== 'birthday') continue;
        for (const person of event.family_members_data ?? []) {
            if (!people.some((known) => known.id === person.id)) people.push(person);
        }
    }
    return people;
};

/** What a banner says: a translation key (with its values), or a family day's own name. */
export const bannerWords = (banner: Banner): { key: string; values?: Record<string, string> } | { text: string } => {
    switch (banner.kind) {
        case 'birthday':
            return { key: 'kiosk:celebration.birthday', values: { name: banner.person.name } };
        case 'familyDay':
            return { text: banner.name };
        default:
            return { key: `kiosk:celebration.${banner.kind}` };
    }
};

/** A tint for the kiosk's page in a season: pale blue through December. */
export const seasonalBackground = (date: Date): 'december' | null => (date.getMonth() === 11 ? 'december' : null);
