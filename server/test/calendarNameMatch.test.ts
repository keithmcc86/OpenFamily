import { describe, expect, it } from 'vitest';
import { matchFamilyMemberIds } from '../src/lib/calendarNameMatch';

const members = [
    { id: 'dan-id', name: 'Dan' },
    { id: 'morag-id', name: 'Morag' },
    { id: 'tom-id', name: 'Tom' },
    { id: 'leo-id', name: 'Leo' },
    { id: 'ann-id', name: 'Ann' },
];

describe('matchFamilyMemberIds', () => {
    it('matches a name at the start of the title', () => {
        expect(matchFamilyMemberIds('Dan - Dentist', members)).toEqual(['dan-id']);
    });

    it('is case-insensitive', () => {
        expect(matchFamilyMemberIds('dan - DENTIST', members)).toEqual(['dan-id']);
    });

    it('matches a name followed by more letters (possessive form)', () => {
        expect(matchFamilyMemberIds('Leos Birthday', members)).toEqual(['leo-id']);
    });

    it('does not match a name embedded mid-word', () => {
        expect(matchFamilyMemberIds('Jordanhill Swifts - Colts', members)).toEqual([]);
    });

    it('matches every family member named in the title', () => {
        expect(matchFamilyMemberIds('Dan, Ann, Leo & Tom @ Dentist', members).sort())
            .toEqual(['leo-id', 'ann-id', 'dan-id', 'tom-id'].sort());
    });

    it('returns nothing when no name appears', () => {
        expect(matchFamilyMemberIds('Lochford Academy: Parent Council', members)).toEqual([]);
    });

    it('ignores a family member with a blank name', () => {
        expect(matchFamilyMemberIds('Dan - Dentist', [...members, { id: 'blank-id', name: '  ' }]))
            .toEqual(['dan-id']);
    });
});
