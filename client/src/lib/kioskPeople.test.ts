import { describe, expect, it } from 'vitest';
import { avatarBox, initialsColor, initialsOf, isTheirs, photoToShow, selectionStillValid } from './kioskPeople';

describe('initialsOf', () => {
    it('takes the first letter of a one-word name', () => {
        expect(initialsOf('Dan')).toBe('D');
    });

    it('takes the first letters of the first two words, upper-cased', () => {
        expect(initialsOf('mary anne smith')).toBe('MA');
    });

    it('ignores surrounding spaces', () => {
        expect(initialsOf('  Leo  ')).toBe('L');
    });

    it('gives a question mark for an empty name', () => {
        expect(initialsOf('')).toBe('?');
    });
});

describe('isTheirs', () => {
    it('is true for everything when nobody is selected', () => {
        expect(isTheirs([{ id: 'b' }], null)).toBe(true);
        expect(isTheirs([], null)).toBe(true);
        expect(isTheirs(undefined, null)).toBe(true);
    });

    it('is true when the selected person is one of several', () => {
        expect(isTheirs([{ id: 'b' }, { id: 'a' }], 'a')).toBe(true);
    });

    it('is false for someone else, and for nobody', () => {
        expect(isTheirs([{ id: 'b' }], 'a')).toBe(false);
        expect(isTheirs([], 'a')).toBe(false);
        expect(isTheirs(undefined, 'a')).toBe(false);
    });
});

describe('avatarBox', () => {
    it('gives fixed pixel sizes outside the kiosk', () => {
        expect(avatarBox(40, false)).toEqual({ width: 40, height: 40, fontSize: 16 });
    });

    it('grows with the kiosk text size setting on the kiosk', () => {
        expect(avatarBox(40, true)).toEqual({
            width: 'calc(40px * var(--kiosk-text-scale, 1))',
            height: 'calc(40px * var(--kiosk-text-scale, 1))',
            fontSize: 'calc(16px * var(--kiosk-text-scale, 1))',
        });
    });
});

describe('initialsColor', () => {
    it('keeps white initials on a colour dark enough for them', () => {
        expect(initialsColor('#16A34A')).toBe('#ffffff');
        expect(initialsColor('#2563eb')).toBe('#ffffff');
        expect(initialsColor('#000000')).toBe('#ffffff');
    });
    it('uses dark initials on a light colour', () => {
        expect(initialsColor('#EAB308')).toBe('#111827');
        expect(initialsColor('#ffffff')).toBe('#111827');
        expect(initialsColor('#a3e635')).toBe('#111827');
    });
    it('reads three-digit colours and keeps white for anything it cannot read', () => {
        expect(initialsColor('#ff0')).toBe('#111827');
        expect(initialsColor('teal')).toBe('#ffffff');
        expect(initialsColor('')).toBe('#ffffff');
    });
});

describe('photoToShow', () => {
    it('shows a photo that has not failed to load', () => {
        expect(photoToShow('data:image/png;base64,AA', null)).toBe('data:image/png;base64,AA');
    });
    it('falls back to initials for the photo that failed', () => {
        expect(photoToShow('https://x.example/broken.jpg', 'https://x.example/broken.jpg')).toBeNull();
    });
    it('tries a new photo even after an old one failed', () => {
        expect(photoToShow('https://x.example/new.jpg', 'https://x.example/broken.jpg')).toBe('https://x.example/new.jpg');
    });
    it('has nothing to show without a photo', () => {
        expect(photoToShow(null, null)).toBeNull();
        expect(photoToShow('', null)).toBeNull();
    });
});

describe('selectionStillValid', () => {
    const family = [{ id: 'a' }, { id: 'b' }];
    it('keeps a selected member who is still in the family', () => {
        expect(selectionStillValid('a', family)).toBe('a');
    });
    it('drops a selected member who was removed', () => {
        expect(selectionStillValid('gone', family)).toBeNull();
    });
    it('keeps "nobody selected" as it is', () => {
        expect(selectionStillValid(null, family)).toBeNull();
    });
});
