import { describe, expect, it } from 'vitest';
import { withoutUnchangedPhoto } from './memberPayload';

describe('withoutUnchangedPhoto', () => {
    const photo = 'data:image/jpeg;base64,AAAA';

    it('leaves the photo out when it is the one already saved', () => {
        expect(withoutUnchangedPhoto({ name: 'Sam', avatar_url: photo }, { avatar_url: photo })).toEqual({ name: 'Sam' });
    });
    it('treats no photo and an empty one as the same', () => {
        expect(withoutUnchangedPhoto({ name: 'Sam', avatar_url: null }, { avatar_url: undefined })).toEqual({ name: 'Sam' });
    });
    it('sends a new photo', () => {
        expect(withoutUnchangedPhoto({ name: 'Sam', avatar_url: 'data:image/jpeg;base64,BBBB' }, { avatar_url: photo }))
            .toEqual({ name: 'Sam', avatar_url: 'data:image/jpeg;base64,BBBB' });
    });
    it('sends a removed photo as null', () => {
        expect(withoutUnchangedPhoto({ name: 'Sam', avatar_url: null }, { avatar_url: photo })).toEqual({ name: 'Sam', avatar_url: null });
    });
    it('sends everything for a new member', () => {
        expect(withoutUnchangedPhoto({ name: 'Sam', avatar_url: photo }, null)).toEqual({ name: 'Sam', avatar_url: photo });
    });
});
