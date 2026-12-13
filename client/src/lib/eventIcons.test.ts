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

    it('keeps one group per row of the design, in its order, plus a late party group', () => {
        expect(EVENT_ICON_GROUPS).toHaveLength(30);
        expect(EVENT_ICON_GROUPS[0].key).toBe('birthday');
        expect(EVENT_ICON_GROUPS[28].key).toBe('party');
        expect(EVENT_ICON_GROUPS[29].key).toBe('work');
        expect(new Set(EVENT_ICON_GROUPS.map((g) => g.key)).size).toBe(30);
    });

    it('gives a Christmas or dinner party its own icon, not a birthday cake', () => {
        expect(eventIconKey('Christmas party')).toBe('christmas');
        expect(eventIconKey('Xmas party')).toBe('christmas');
        expect(eventIconKey('Dinner party')).toBe('meal');
        expect(eventIconKey('Birthday party')).toBe('birthday');
        expect(eventIconKey('Leaving party')).toBe('party');
        expect(eventIconKey('Office party')).toBe('party');
    });

    it('knows a single scout, beaver, cub or brownie', () => {
        expect(eventIconKey('Scout meeting')).toBe('scouts');
        expect(eventIconKey('Beaver meeting')).toBe('scouts');
        expect(eventIconKey('Cub camp')).toBe('scouts');
        expect(eventIconKey('Brownie sleepover')).toBe('scouts');
    });

    it('treats a school training day as school, ahead of single words', () => {
        expect(eventIconKey('Teacher training day')).toBe('school');
        expect(eventIconKey('Training day - school closed')).toBe('school');
        expect(eventIconKey('Fitness training')).toBe('training');
    });
    it('does not mistake everyday phrases for a keyword', () => {
        expect(eventIconKey('Lunch break')).toBe('meal');
        expect(eventIconKey('Coffee break')).toBe('meal');
        expect(eventIconKey('Gala dinner')).toBe('meal');
        expect(eventIconKey('Netball clinic')).toBe('ballSport');
        expect(eventIconKey('Tennis clinic')).toBe('ballSport');
        expect(eventIconKey('Asthma clinic')).toBe('doctor');
        expect(eventIconKey('Post office')).toBe('shopping');
        expect(eventIconKey('Garage sale')).toBe('shopping');
        expect(eventIconKey('Car boot sale')).toBe('shopping');
        expect(eventIconKey('Meeting friends')).toBeNull();
        expect(eventIconKey('Band 5 interview')).toBeNull();
        expect(eventIconKey('Swimming band 3')).toBe('swimming');
        expect(eventIconKey('Band practice')).toBe('music');
    });

    it('keeps plural endings to real plurals', () => {
        expect(eventIconKey('Check the GPS')).toBeNull();
        expect(eventIconKey('Terms and conditions')).toBeNull();
        expect(eventIconKey('GP appointment')).toBe('doctor');
        expect(eventIconKey("GP's surgery")).toBe('doctor');
        expect(eventIconKey('Nurseries open day')).toBe('school');
        expect(eventIconKey('Two parties')).toBe('party');
        expect(eventIconKey('Academies trust')).toBe('school');
    });

    it('joins two-word keywords across en and em dashes, and knows a work-out and a long-term plan', () => {
        expect(eventIconKey('Half–term')).toBe('holiday');
        expect(eventIconKey('Half—term')).toBe('holiday');
        expect(eventIconKey('Work-out')).toBe('training');
        expect(eventIconKey('Long-term plan')).toBeNull();
        expect(eventIconKey('Short term let')).toBeNull();
        expect(eventIconKey('End of term')).toBe('school');
    });

    it.each([
        ['Dr Patel', 'doctor'],
        ['Dr. Patel', 'doctor'],
        ['Dental check', 'dentist'],
        ['Gymnastics', 'training'],
        ['Soccer', 'ballSport'],
        ['Cycle to school', 'cycling'],
        ['Biking', 'cycling'],
        ['Hair cut', 'haircut'],
        ['Eye exam', 'optician'],
        ['Grocery delivery', 'shopping'],
        ['Sports day', 'school'],
        ['Running club', 'training'],
        ['Afterschool club', 'school'],
        ['After school club', 'school'],
        ['Bowling', 'ballSport'],
    ])('knows the synonym in %s (%s)', (title, key) => {
        expect(eventIconKey(title)).toBe(key);
    });

    it('gives a birthday the cake from its kind, whatever the language of its title', () => {
        expect(eventIconKey('Anniversaire de Sam', 'birthday')).toBe('birthday');
        expect(eventIconKey('Cumpleaños de Sam', 'birthday')).toBe('birthday');
        expect(eventIconKey('Anniversaire de Sam')).toBeNull();
    });
    it('lets a phrase stand only for its own words: an earlier word elsewhere in the title still wins', () => {
        expect(eventIconKey('Dentist then post office')).toBe('dentist');
        expect(eventIconKey('GP then post office')).toBe('doctor');
        expect(eventIconKey('Swimming gala dinner')).toBe('swimming');
        expect(eventIconKey('Post office')).toBe('shopping');
        expect(eventIconKey('Teacher training day')).toBe('school');
    });

    it('reads "Dr" as a doctor only before a name, not as a street', () => {
        expect(eventIconKey('Party at 12 Oak Dr')).toBe('party');
        expect(eventIconKey('Oak Dr, then lunch')).toBe('meal');
        expect(eventIconKey('Dr Patel')).toBe('doctor');
        expect(eventIconKey('Dr. Patel')).toBe('doctor');
    });

    it('keeps plural terms, and leaves only "terms and conditions" out', () => {
        expect(eventIconKey('Half-terms')).toBe('holiday');
        expect(eventIconKey('Terms start')).toBe('school');
        expect(eventIconKey('Terms and conditions')).toBeNull();
        expect(eventIconKey('Read the terms & conditions')).toBeNull();
    });
});
