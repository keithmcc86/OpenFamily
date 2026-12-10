import React from 'react';
import { cn } from '../../lib/utils';
import { initialsOf } from '../../lib/kioskPeople';

export interface MemberAvatarProps {
    name: string;
    color: string;
    photo?: string | null;
    /** Width and height, in px. */
    size: number;
    className?: string;
}

/** A family member's face: their photo ringed in their colour, or their initials on it. */
export const MemberAvatar: React.FC<MemberAvatarProps> = ({ name, color, photo, size, className }) => {
    const box = { width: size, height: size };
    if (photo) {
        return (
            <img
                src={photo}
                alt={name}
                className={cn('shrink-0 rounded-full object-cover', className)}
                style={{ ...box, boxShadow: `0 0 0 2px ${color}` }}
            />
        );
    }
    return (
        <span
            role="img"
            aria-label={name}
            className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white', className)}
            style={{ ...box, backgroundColor: color, fontSize: Math.round(size * 0.4) }}
        >
            {initialsOf(name)}
        </span>
    );
};

export default MemberAvatar;
