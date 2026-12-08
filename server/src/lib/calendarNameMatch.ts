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
 * Ids of every member whose name appears at the start of a word in `title`
 * (case-insensitive). The name may be followed by more letters — "Leos
 * Birthday" still matches "Leo" — but never preceded by one, so
 * "Jordanhill" does not match "Dan".
 */
export const matchFamilyMemberIds = (title: string, members: NamedFamilyMember[]): string[] =>
    members
        .filter((member) => {
            const name = member.name.trim();
            if (!name) return false;
            const pattern = new RegExp(`(^|[^\\p{L}])${escapeRegExp(name)}`, 'iu');
            return pattern.test(title);
        })
        .map((member) => member.id);
