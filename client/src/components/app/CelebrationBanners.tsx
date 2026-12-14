import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../lib/utils';
import { bannerWords, type Banner } from '../../lib/celebrations';
import { MemberAvatar } from './MemberAvatar';

const EMOJI: Record<Banner['kind'], string> = {
    birthday: '🎂',
    christmas: '🎄',
    newYear: '🎆',
    halloween: '🎃',
    familyDay: '🎉',
};

const FAMILY_DAY_EMOJI: Record<string, string> = { hearts: '💕', balloons: '🎈', confetti: '🎉' };

/** The greetings of the day, side by side, at the top of the kiosk's page. */
export const CelebrationBanners: React.FC<{
    banners: Banner[];
    photoOf: (id: string) => string | null;
    className?: string;
}> = ({ banners, photoOf, className }) => {
    const { t } = useTranslation('kiosk');
    if (banners.length === 0) return null;
    return (
        <div className={cn('flex flex-wrap gap-4', className)}>
            {banners.map((banner, index) => {
                const words = bannerWords(banner);
                const text = 'text' in words ? words.text : t(words.key, words.values);
                const emoji = banner.kind === 'familyDay' ? FAMILY_DAY_EMOJI[banner.look] ?? EMOJI.familyDay : EMOJI[banner.kind];
                return (
                    <div
                        key={banner.kind === 'birthday' ? `birthday-${banner.person.id}` : `${banner.kind}-${index}`}
                        className="flex min-w-[15rem] flex-1 items-center gap-4 rounded-card bg-primary-soft px-5 py-4"
                    >
                        {banner.kind === 'birthday' ? (
                            <MemberAvatar
                                name={banner.person.name}
                                color={banner.person.color}
                                photo={photoOf(banner.person.id)}
                                size={44}
                                scaled
                                decorative
                            />
                        ) : null}
                        <p className="min-w-0 flex-1 truncate font-serif text-h2 font-semibold">{text}</p>
                        <span aria-hidden="true" className="shrink-0 text-h1">{emoji}</span>
                    </div>
                );
            })}
        </div>
    );
};
