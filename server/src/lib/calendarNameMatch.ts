/**
 * Which family members a calendar entry's title names (#commute-tab follow-up):
 * the family already writes "Dan - Dentist" or "Tom & Leo Sports Day"
 * into their synced calendar: this reads that convention instead of asking
 * someone to re-tick a checkbox a synced entry never shows.
 */

export interface NamedFamilyMember {
    id: string;
    name: string;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Ids of every member whose name appears as a whole word, or with a
 * possessive "'s"/"s" tail, in `title` (case-insensitive) — "Leos
 * Birthday" and "Tom's Sports Day" still match, but the name must
 * never be preceded by a letter ("Jordanhill" does not match "Dan")
 * nor followed by one ("Annual Day Trip" does not match "Ann").
 */
export const matchFamilyMemberIds = (title: string, members: NamedFamilyMember[]): string[] =>
    members
        .filter((member) => {
            const name = member.name.trim();
            if (!name) return false;
            const pattern = new RegExp(`(^|[^\\p{L}])${escapeRegExp(name)}(?:['’]?s)?(?![\\p{L}])`, 'iu');
            return pattern.test(title);
        })
        .map((member) => member.id);
