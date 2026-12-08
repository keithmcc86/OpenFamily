# Calendar name match — design

## Intent and why

OpenFamily's "Family members (optional)" checkboxes on an appointment exist
so each person's agenda view only shows what's theirs. Every appointment in
this family comes from one synced calendar subscription ("Family Calendar",
387 events); nobody ticks those checkboxes by hand on sync, so 383 of 387
have nobody ticked. The family's own naming convention already says who an
event is for ("Dan - Dentist", "Tom - Football"); this reads that
convention instead of asking a person to re-enter it.

## Goals

- When a new appointment is created by a calendar sync (subscription sync,
  one-off .ics import), automatically tick any family member whose first
  name appears in its title.
- Backfill the family's existing appointments once, with the same rule.
- Never remove a family-member tag that is already there, however it got
  there (by hand, or by a past run of this logic).

## Non-goals

- Editing an existing appointment's title never re-evaluates its tags. Tags
  are additive-only, applied once at creation (forward) and once in the
  backfill (past data); this change does not re-touch an appointment every
  time it syncs.
- No per-event "don't match this" opt-out. Not needed: tested against this
  family's 387 real titles, the rule below produces zero false positives.
- No UI, no setting to turn this off. It's one rule, always on.

## Anti-goals

- A title that only coincidentally contains a name as a sub-word (e.g.
  "Jordanhill Swifts" containing "dan") must not tag that person.

## Constraints

- Matching is case-insensitive, and matches at word start only (the name
  can be followed by more letters — "Leos Birthday" still matches
  "Leo" — but must not be preceded by one, which is what rules
  "Jordanhill" out for "Dan").
- A title can name more than one family member ("Dan, Ann, Leo &
  Tom @ Dentist") and must tag all of them.
- Matching uses each family member's first name as stored in
  `family_members.name`, scoped to that family (`user_id`).

## Approaches considered

- **A one-off script run by hand.** Fast, but leaves no trace in the
  codebase and isn't reproducible.
- **A UI-triggered backfill button.** Overkill for a fix nobody but this
  family's owner will ever run.
- **A database migration + a small code change** (chosen). The project
  already has this exact shape of change (`migrations/registry.ts`,
  `core/0001-budget-recurrence`: a one-time `UPDATE` backfilling a column
  for existing rows). Runs automatically on next boot, no manual step,
  and is the form a real upstream contribution would take.

## The how

- New pure function `matchFamilyMemberIds(title, members)` in
  `server/src/lib/calendarNameMatch.ts`, used by the forward-looking path.
  Regex-escapes member names (robustness for names this family doesn't
  have, e.g. ones with punctuation) since this function is general-purpose
  code, not a one-time fix.
- `storeEvents` (`server/src/lib/calendarSources.ts`) calls it when
  inserting a brand-new synced appointment, unioning the matched ids into
  the subscription's configured default `family_member_ids`. The existing
  `UPDATE` branch (an already-known appointment whose event changed) is
  untouched — it already never writes `family_member_ids`, so a manual
  correction survives a later resync. This is deliberately not disturbed.
- New migration `core/0019-calendar-name-match-backfill`: one `UPDATE`
  unioning matches (by the same word-start, case-insensitive rule) into
  each appointment's existing `family_member_ids`, scoped to the
  appointment's own family. This is a one-time fix for this family's
  current data; unlike the function above, it does not escape regex
  metacharacters in names — proportionate for a migration whose job is
  this family's five plain-word names, not the general case.

## What's left to the builder

- The exact SQL for the migration's name-matching subquery (word-start,
  case-insensitive, per the constraints above) — proven correct against
  this family's real `appointments` data in a test that runs the
  migration's own statements directly.
- The exact regex construction in `calendarNameMatch.ts`.
- Rollout: rebuild `openfamily:dan-weather-commute` from
  `feat/weather-and-commute` (`docker build -f docker/all-in-one/Dockerfile
  -t openfamily:dan-weather-commute .`), recreate the running container
  (same volume, same env — the migration runs automatically on boot), then
  verify against today's real data.
