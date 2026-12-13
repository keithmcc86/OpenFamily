import React, { useState } from 'react';
import { cn } from '../../lib/utils';
import { avatarBox, initialsColor, initialsOf, photoToShow } from '../../lib/kioskPeople';

export interface MemberAvatarProps {
    name: string;
    color: string;
    photo?: string | null;
    /** Width and height, in px. */
    size: number;
    /** On the kiosk: grow with its text size setting. */
    scaled?: boolean;
    /** The name is already said next to it (or by its button): keep it silent for screen readers. */
    decorative?: boolean;
    className?: string;
}

/**
 * A family member's face: their photo ringed in their colour, or their
 * initials on it, also when the photo cannot be loaded.
 */
export const MemberAvatar: React.FC<MemberAvatarProps> = ({ name, color, photo, size, scaled = false, decorative = false, className }) => {
    const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
    const { fontSize, ...box } = avatarBox(size, scaled);
    const shown = photoToShow(photo, failedPhoto);
    if (shown) {
        return (
            <img
                src={shown}
                alt={decorative ? '' : name}
                onError={() => setFailedPhoto(shown)}
                className={cn('shrink-0 rounded-full object-cover', className)}
                style={{ ...box, boxShadow: `0 0 0 2px ${color}` }}
            />
        );
    }
    const label = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name };
    return (
        <span
            {...label}
            className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold', className)}
            style={{ ...box, backgroundColor: color, color: initialsColor(color), fontSize }}
        >
            {initialsOf(name)}
        </span>
    );
};

export default MemberAvatar;
