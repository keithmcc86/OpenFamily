import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MemberAvatar, type MemberAvatarProps } from './MemberAvatar';

const html = (props: Partial<MemberAvatarProps>) =>
    renderToStaticMarkup(createElement(MemberAvatar, { name: 'Sam Lee', color: '#16A34A', size: 32, ...props }));

describe('MemberAvatar', () => {
    it('names the person to screen readers by default', () => {
        expect(html({ photo: 'data:image/png;base64,AA' })).toContain('alt="Sam Lee"');
        expect(html({})).toContain('aria-label="Sam Lee"');
    });

    it('stays silent when the name is already said next to it', () => {
        const photo = html({ photo: 'data:image/png;base64,AA', decorative: true });
        expect(photo).toContain('alt=""');
        expect(photo).not.toContain('Sam Lee');
        const initials = html({ decorative: true });
        expect(initials).toContain('aria-hidden="true"');
        expect(initials).not.toContain('aria-label');
        expect(initials).not.toContain('role="img"');
    });

    it('writes dark initials on a light colour', () => {
        expect(html({ color: '#EAB308' })).toContain('color:#111827');
        expect(html({ color: '#16A34A' })).toContain('color:#ffffff');
    });
});
