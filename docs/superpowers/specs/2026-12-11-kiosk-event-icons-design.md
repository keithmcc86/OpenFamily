# Kiosk event icons — design (short)

## Intent

The kitchen tablet (kiosk) is for spotting things fast. Every event on it comes
from Google Calendar, and a family's events repeat a handful of kinds
(training, school, holidays, appointments). A small icon before each title,
chosen from the title's words, lets someone see the shape of the day at a
glance.

## Goals, non-goals, anti-goals

- Goal: an icon before an event's title on the kiosk — today's schedule, "who's
  where", and the event detail panel — picked from a fixed keyword list.
- Non-goals: icons for shopping or task categories (the family keeps everything
  in Google Calendar; those lists are empty); icons on the phone/desktop pages
  (later, as with the faces); a keyword list the family edits in Settings.
- Anti-goals: a wrong icon on a common title (a near-miss word like
  "Restraining" must not match "training"); titles no longer lining up;
  any of the family's own event titles or place names in code, tests or docs
  (the fork is public).

## Constraints

- Client-only: the Android app bundles the client, so a new APK is needed.
- Icons come from the app's icon set, lucide-react 0.460 (no emoji: they render
  differently per Android version and clash with the line-icon style).
- Icons scale with the kiosk text-size setting (`--kiosk-text-scale`).

## Approaches

1. **Match titles in the client at display time (chosen).** A pure function maps
   a title to an icon; nothing stored, no server change.
2. Tag events on the server during sync and store the tag — needs a migration
   and re-tagging, and the client still has to map tags to icons. No gain.
3. A family-edited keyword list in Settings — more work (storage, settings
   screen, translations); declined by the family in favour of a fixed list.

## Decided

- Matching: whole words, case ignored, an optional plural/possessive ending
  (`s`, `es`, `'s`); a two-word keyword matches with a space or hyphen between.
  The first group in list order that matches wins, so specific groups come
  before general ones. Two-word keywords are tried across all groups before
  single words, so "training day" (school) beats "training".
  (Revised after review: see the table's party row and row 18.)
- No match: no icon, but the icon's space is kept so titles stay aligned.
- Fixed list, in priority order (builder may add synonyms in the same spirit):

| # | Keywords | Icon |
|---|----------|------|
| 1 | birthday, bday | Cake |
| 2 | christmas, xmas, santa | TreePine |
| 3 | dentist, orthodontist | Smile (lucide has no tooth) |
| 4 | doctor, gp, hospital, clinic, nurse, vaccination, jab | Stethoscope |
| 5 | optician, eye test | Glasses |
| 6 | haircut, hairdresser, barber | Scissors |
| 7 | vet | PawPrint |
| 8 | concert, rehearsal, choir, band, recital, music, piano, guitar, dance, ballet | Music |
| 9 | panto, pantomime, theatre, theater | Drama |
| 10 | cinema, film, movie | Film |
| 11 | swimming, swim, gala | Waves |
| 12 | karting, kart, go-karting | Flag |
| 13 | football, rugby, hockey, netball, tennis, cricket, basketball | Volleyball |
| 14 | training, gym, fitness, workout, parkrun, yoga, pilates | Dumbbell |
| 15 | cycling, bike, bikeability | Bike |
| 16 | scout(s), beaver(s), cub(s), brownie(s), guides, rainbows | Tent |
| 17 | holiday, half term, break | TreePalm |
| 18 | school, academy, nursery, term, inset, parents evening, report card, training day | School |
| 19 | flight, airport | Plane |
| 20 | train | TrainFront |
| 21 | shopping, shop, supermarket, groceries | ShoppingBag |
| 22 | council, election | Landmark |
| 23 | bin, bins, recycling | Trash2 |
| 24 | power, electricity, meter | Zap |
| 25 | church, mass | Church |
| 26 | wedding, anniversary | Gift |
| 27 | mot, car service, garage | Wrench |
| 28 | dinner, lunch, brunch, restaurant | Utensils |
| 29 | party | PartyPopper |
| 30 | work, office, meeting, conference | Briefcase |

- Placement: before the title in today's schedule rows, in "who's where"
  rows, and beside the detail panel's title; muted colour, sized to the title
  text, decorative (`aria-hidden`), so screen readers read the title alone.
- Tests use generic made-up titles only.

## Left to the builder

The exact module/file names, how the icon slot keeps alignment, and synonyms
beyond the table that fit a group without creating near-miss matches.
