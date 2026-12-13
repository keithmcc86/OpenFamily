/**
 * Which icon an event gets on the kiosk, from the words in its title. Events
 * come from Google Calendar with no type, so the title is all there is. Pure,
 * so it can be tested in node; the icons themselves live in EventIcon.tsx.
 */

export type EventIconKey =
    | 'birthday' | 'christmas' | 'dentist' | 'doctor' | 'optician' | 'haircut' | 'vet'
    | 'music' | 'theatre' | 'cinema' | 'swimming' | 'karting' | 'ballSport' | 'training'
    | 'cycling' | 'scouts' | 'holiday' | 'school' | 'flight' | 'train' | 'shopping'
    | 'council' | 'bins' | 'power' | 'church' | 'celebration' | 'car' | 'meal' | 'party' | 'work';

/**
 * In priority order: the first group with a matching keyword wins, so specific
 * groups come first. Two-word keywords ("training day") are tried across all
 * groups before single words, so a phrase beats a word from an earlier group.
 */
const BALL_SPORTS = ['football', 'soccer', 'rugby', 'hockey', 'netball', 'tennis', 'cricket', 'basketball', 'bowling'];

export const EVENT_ICON_GROUPS: ReadonlyArray<{ key: EventIconKey; words: readonly string[] }> = [
    { key: 'birthday', words: ['birthday', 'bday'] },
    { key: 'christmas', words: ['christmas', 'xmas', 'santa'] },
    { key: 'dentist', words: ['dentist', 'orthodontist', 'dental'] },
    // Also "Dr" before a name (DOCTOR_TITLE below): on its own it is as often a street.
    { key: 'doctor', words: ['doctor', 'gp', 'hospital', 'clinic', 'nurse', 'vaccination', 'jab'] },
    { key: 'optician', words: ['optician', 'eye test', 'eye exam'] },
    { key: 'haircut', words: ['haircut', 'hair cut', 'hairdresser', 'barber'] },
    { key: 'vet', words: ['vet'] },
    { key: 'music', words: ['concert', 'rehearsal', 'choir', 'band', 'recital', 'music', 'piano', 'guitar', 'dance', 'ballet'] },
    { key: 'theatre', words: ['panto', 'pantomime', 'theatre', 'theater'] },
    { key: 'cinema', words: ['cinema', 'film', 'movie'] },
    { key: 'swimming', words: ['swimming', 'swim', 'gala'] },
    { key: 'karting', words: ['karting', 'kart', 'go-karting'] },
    // "Netball clinic" is coaching, not a doctor: a sport's clinic is a phrase, so it wins.
    { key: 'ballSport', words: [...BALL_SPORTS, ...BALL_SPORTS.map((sport) => `${sport} clinic`)] },
    { key: 'training', words: ['training', 'gym', 'gymnastics', 'fitness', 'workout', 'work out', 'running club', 'run club', 'parkrun', 'yoga', 'pilates'] },
    { key: 'cycling', words: ['cycling', 'cycle', 'bike', 'biking', 'bikeability'] },
    { key: 'scouts', words: ['scout', 'scouts', 'beaver', 'beavers', 'cub', 'cubs', 'brownie', 'brownies', 'guides', 'rainbows'] },
    { key: 'holiday', words: ['holiday', 'half term', 'break'] },
    { key: 'school', words: ['school', 'academy', 'nursery', 'term', 'inset', 'parent evening', 'report card', 'training day', 'sports day', 'afterschool'] },
    { key: 'flight', words: ['flight', 'airport'] },
    { key: 'train', words: ['train'] },
    { key: 'shopping', words: ['shopping', 'shop', 'supermarket', 'grocery', 'post office', 'garage sale', 'yard sale', 'car boot'] },
    { key: 'council', words: ['council', 'election'] },
    { key: 'bins', words: ['bin', 'bins', 'recycling'] },
    { key: 'power', words: ['power', 'electricity', 'meter'] },
    { key: 'church', words: ['church', 'mass'] },
    { key: 'celebration', words: ['wedding', 'anniversary'] },
    { key: 'car', words: ['mot', 'car service', 'garage'] },
    { key: 'meal', words: ['dinner', 'lunch', 'brunch', 'restaurant', 'lunch break', 'coffee break', 'gala dinner'] },
    { key: 'party', words: ['party'] },
    { key: 'work', words: ['work', 'office', 'meeting', 'conference'] },
];

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Words of a two-word keyword may be joined by spaces, hyphens or dashes (half-term, half–term).
const JOINER = '[\\s\\-\u2010\u2011\u2013\u2014]+';
// "GP" takes no plural: "GPS" is not a doctor.
const NO_PLURAL = new Set(['gp']);
const POSSESSIVE = "(?:['’]s?)?";

// Each word may take a plural or possessive ending (swims, nurseries, parent's, parents').
const wordPattern = (word: string): string => {
    if (NO_PLURAL.has(word)) return escapeRegExp(word) + POSSESSIVE;
    if (/[^aeiou]y$/.test(word)) return `${escapeRegExp(word.slice(0, -1))}(?:y|ies)${POSSESSIVE}`;
    return `${escapeRegExp(word)}(?:e?s)?${POSSESSIVE}`;
};

const keywordPattern = (keyword: string): string =>
    keyword.split(/[\s-]+/).map(wordPattern).join(JOINER);

const BOUNDED = (body: string): string => `(?:^|[^\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`;

const wholeWords = (keywords: readonly string[]): RegExp | null =>
    keywords.length === 0 ? null : new RegExp(BOUNDED(keywords.map(keywordPattern).join('|')), 'iu');

/**
 * Phrases that look like a keyword but are not one, taken out of the title
 * before matching: "Meeting friends" is not work, "Long-term plan" and "Terms
 * and conditions" not school, "Band 5" (a grade) not music.
 */
const NOT_KEYWORDS = new RegExp(
    BOUNDED([
        ...['meeting friends', 'meeting up', 'meet up', 'long term', 'short term'].map(keywordPattern),
        `terms?${JOINER}(?:and|&)${JOINER}conditions`,
        `band${JOINER}?\\d+`,
    ].join('|')),
    'giu',
);

/** "Dr" as a doctor's title: before a capitalised name ("Dr Patel", "Dr. Patel"), never a street ("Oak Dr"). */
const DOCTOR_TITLE = /(?:^|[^\p{L}\p{N}])[Dd][Rr]\.?\s+\p{Lu}/u;

const isPhrase = (keyword: string): boolean => /[\s-]/.test(keyword);

const PHRASES = EVENT_ICON_GROUPS.map(({ key, words }) => {
    const pattern = wholeWords(words.filter(isPhrase));
    return { key, pattern, everywhere: pattern ? new RegExp(pattern.source, 'giu') : null };
});
const WORDS = EVENT_ICON_GROUPS.map(({ key, words }) => {
    const pattern = wholeWords(words.filter((w) => !isPhrase(w)));
    return { key, test: (title: string) => Boolean(pattern?.test(title)) || (key === 'doctor' && DOCTOR_TITLE.test(title)) };
});

const firstWord = (groups: typeof WORDS, title: string): EventIconKey | undefined =>
    groups.find(({ test }) => test(title))?.key;

/**
 * The icon group for an event title, or null when no keyword matches. A row
 * the server made for a birthday (`kind: 'birthday'`) gets the cake whatever
 * language its title is written in.
 */
export const eventIconKey = (title: string, kind?: string): EventIconKey | null => {
    if (kind === 'birthday') return 'birthday';
    const plain = title.replace(NOT_KEYWORDS, ' ');
    // A phrase stands for its own words ("post office" is not work), but a word
    // of an earlier group elsewhere in the title still wins ("Dentist then post office").
    const phrase = PHRASES.findIndex(({ pattern }) => pattern?.test(plain));
    if (phrase >= 0) {
        const rest = plain.replace(PHRASES[phrase].everywhere!, ' ');
        return firstWord(WORDS.slice(0, phrase), rest) ?? PHRASES[phrase].key;
    }
    return firstWord(WORDS, plain) ?? null;
};
