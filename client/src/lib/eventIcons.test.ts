import { describe, expect, it } from 'vitest';
import { EVENT_ICON_GROUPS, eventIconKey } from './eventIcons';

describe('eventIconKey', () => {
    it.each([
        ['Fitness Training', 'training'],
        ['Birthday party', 'birthday'],
        ['Dentist check-up', 'dentist'],
        ['School trip', 'school'],
        ['Summer holiday', 'holiday'],
        ['Christmas fair', 'christmas'],
        ['Swimming lesson', 'swimming'],
        ['Bin day', 'bins'],
        ['Lunch with Sam', 'meal'],
        ['Team meeting', 'work'],
    ])('gives %s the %s icon', (title, key) => {
        expect(eventIconKey(title)).toBe(key);
    });

    it('ignores capitals and allows plurals and possessives', () => {
        expect(eventIconKey('CHRISTMAS CONCERT')).toBe('christmas');
        expect(eventIconKey('Birthdays this week')).toBe('birthday');
        expect(eventIconKey("Sam's swim")).toBe('swimming');
        expect(eventIconKey('Rehearsals')).toBe('music');
    });

    it('does not match a keyword hidden inside a longer word', () => {
        expect(eventIconKey('Massage')).toBeNull();
        expect(eventIconKey('Restraining order')).toBeNull();
        expect(eventIconKey('Binoculars')).toBeNull();
        expect(eventIconKey('Vetting forms')).toBeNull();
        expect(eventIconKey('Schooling options')).toBeNull();
    });

    it('lets the earlier group win when a title hits two', () => {
        expect(eventIconKey('Football training')).toBe('ballSport');
        expect(eventIconKey('School holiday')).toBe('holiday');
        expect(eventIconKey('Dentist at the hospital')).toBe('dentist');
    });

    it('matches two-word keywords across hyphens, apostrophes and capitals', () => {
        expect(eventIconKey('Half-term')).toBe('holiday');
        expect(eventIconKey('half term')).toBe('holiday');
        expect(eventIconKey("Parents' Evening")).toBe('school');
        expect(eventIconKey("Parent's evening")).toBe('school');
        expect(eventIconKey('EYE TEST')).toBe('optician');
    });

    it('gives no icon to titles with no keyword, or no words at all', () => {
        expect(eventIconKey('Call the plumber')).toBeNull();
        expect(eventIconKey('')).toBeNull();
        expect(eventIconKey('   ')).toBeNull();
        expect(eventIconKey('🎉')).toBeNull();
    });

    it('keeps one group per row of the design, in its order', () => {
        expect(EVENT_ICON_GROUPS).toHaveLength(29);
        expect(EVENT_ICON_GROUPS[0].key).toBe('birthday');
        expect(EVENT_ICON_GROUPS[28].key).toBe('work');
        expect(new Set(EVENT_ICON_GROUPS.map((g) => g.key)).size).toBe(29);
    });
});
