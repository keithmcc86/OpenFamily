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
export const EVENT_ICON_GROUPS: ReadonlyArray<{ key: EventIconKey; words: readonly string[] }> = [
    { key: 'birthday', words: ['birthday', 'bday'] },
    { key: 'christmas', words: ['christmas', 'xmas', 'santa'] },
    { key: 'dentist', words: ['dentist', 'orthodontist'] },
    { key: 'doctor', words: ['doctor', 'gp', 'hospital', 'clinic', 'nurse', 'vaccination', 'jab'] },
    { key: 'optician', words: ['optician', 'eye test'] },
    { key: 'haircut', words: ['haircut', 'hairdresser', 'barber'] },
    { key: 'vet', words: ['vet'] },
    { key: 'music', words: ['concert', 'rehearsal', 'choir', 'band', 'recital', 'music', 'piano', 'guitar', 'dance', 'ballet'] },
    { key: 'theatre', words: ['panto', 'pantomime', 'theatre', 'theater'] },
    { key: 'cinema', words: ['cinema', 'film', 'movie'] },
    { key: 'swimming', words: ['swimming', 'swim', 'gala'] },
    { key: 'karting', words: ['karting', 'kart', 'go-karting'] },
    { key: 'ballSport', words: ['football', 'rugby', 'hockey', 'netball', 'tennis', 'cricket', 'basketball'] },
    { key: 'training', words: ['training', 'gym', 'fitness', 'workout', 'parkrun', 'yoga', 'pilates'] },
    { key: 'cycling', words: ['cycling', 'bike', 'bikeability'] },
    { key: 'scouts', words: ['scout', 'scouts', 'beaver', 'beavers', 'cub', 'cubs', 'brownie', 'brownies', 'guides', 'rainbows'] },
    { key: 'holiday', words: ['holiday', 'half term', 'break'] },
    { key: 'school', words: ['school', 'academy', 'nursery', 'term', 'inset', 'parent evening', 'report card', 'training day'] },
    { key: 'flight', words: ['flight', 'airport'] },
    { key: 'train', words: ['train'] },
    { key: 'shopping', words: ['shopping', 'shop', 'supermarket', 'groceries'] },
    { key: 'council', words: ['council', 'election'] },
    { key: 'bins', words: ['bin', 'bins', 'recycling'] },
    { key: 'power', words: ['power', 'electricity', 'meter'] },
    { key: 'church', words: ['church', 'mass'] },
    { key: 'celebration', words: ['wedding', 'anniversary'] },
    { key: 'car', words: ['mot', 'car service', 'garage'] },
    { key: 'meal', words: ['dinner', 'lunch', 'brunch', 'restaurant'] },
    { key: 'party', words: ['party'] },
    { key: 'work', words: ['work', 'office', 'meeting', 'conference'] },
];

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Each word may take a plural or possessive ending (swims, parent's, parents');
// words of a two-word keyword may be joined by spaces or hyphens (half-term).
const ENDING = "(?:e?s)?(?:['’]s?)?";

const keywordPattern = (keyword: string): string =>
    keyword
        .split(/[\s-]+/)
        .map((word) => escapeRegExp(word) + ENDING)
        .join('[\\s-]+');

const wholeWords = (keywords: readonly string[]): RegExp | null =>
    keywords.length === 0
        ? null
        : new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${keywords.map(keywordPattern).join('|')})(?![\\p{L}\\p{N}])`, 'iu');

const isPhrase = (keyword: string): boolean => /[\s-]/.test(keyword);

const PHRASES = EVENT_ICON_GROUPS.map(({ key, words }) => ({ key, pattern: wholeWords(words.filter(isPhrase)) }));
const WORDS = EVENT_ICON_GROUPS.map(({ key, words }) => ({ key, pattern: wholeWords(words.filter((w) => !isPhrase(w))) }));

const firstMatch = (passes: typeof PHRASES, title: string): EventIconKey | undefined =>
    passes.find(({ pattern }) => pattern?.test(title))?.key;

/** The icon group for an event title, or null when no keyword matches. */
export const eventIconKey = (title: string): EventIconKey | null =>
    firstMatch(PHRASES, title) ?? firstMatch(WORDS, title) ?? null;
