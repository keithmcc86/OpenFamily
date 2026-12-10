# Family member photos on the kiosk — design

Agreed with the family on 2026-12-10. Second of four UX items (item 1 was the kiosk
event detail panel, `2026-12-09-kiosk-event-detail-design.md`).

## Intent

The family's main screen is a kitchen tablet running OpenFamily's kiosk page in the
Android app. They want to **spot their own things fast**. Today each person appears as
a small coloured dot plus their name; reading names is slow, and the household has
children who don't read quickly. A face is the fastest thing to recognise, so each
family member gets a photo, shown everywhere the kiosk names a person, plus a way to
light up one person's items with a tap.

Recent work makes this worth more: calendar entries are now auto-tagged with the
family members their title names (about 104 of 387 entries are tagged).

## Goals

1. **A photo per family member.** On the Family page, a parent can add, change or remove
   a member's photo. The photo is shrunk on the device to a 256×256 square JPEG (quality
   0.85, centre crop) — exactly how the account photo in Settings is made — and saved
   on the member.
2. **Faces on the kiosk.** Everywhere the kiosk shows a person, it shows their circle:
   the photo with a ring in the member's colour (keeping today's colour coding), or,
   when there is no photo, their initials on their colour. Places:
   - today's schedule rows (replacing today's dot + name: circle + name);
   - "who's where" rows (replacing the stacked dots: stacked circles);
   - the event detail panel's people line;
   - the tasks list (the assignees of each task; today the kiosk shows none).
3. **Tap a face to see only theirs.** A row of every family member's circle at the top
   of the kiosk. Tapping one selects that person: their schedule rows, "who's where"
   rows and tasks stay at full strength; everything else — including untagged events
   and unassigned tasks — fades (stays visible, readable, dimmed). Tapping the selected
   face again clears the selection. The selection clears by itself 30 seconds after the
   last tap on the row, and never persists across reloads.

## Non-goals

- The Calendar page, Today page and phones: a later, separate step once the kiosk is
  right.
- Using a linked account's own photo (Settings) as a member's photo: one place to
  manage photos, the Family page.
- Taking a photo with the camera inside the app beyond what the device's file picker
  offers.
- Any change to which events are tagged to whom.

## Anti-goals

- Photos reachable without signing in (they are photos of children).
- The kiosk getting slower or heavier: photos must not be repeated per event or task.
- The kiosk left stuck in a filtered state.
- Any write action added to the kiosk (it stays read-only apart from today's
  task-done and shopping ticks).

## Constraints

- Photos live in the existing, unused `family_members.avatar_url` column, as a data URL.
  No new table, no files on disk. Already covered by the data export/import
  (`dataTransfer.ts` lists `avatar_url` for `family_members`).
- Server validation mirrors the account photo's (`routes/auth.ts`): `null` removes; a
  string must match `^data:image/(png|jpeg|jpg|webp|gif);base64,` and be at most
  1,500,000 characters; anything else is a 400.
- Only parents can change a member's photo (the family member update route is already
  parent-only).
- `GET /api/family` returns `avatar_url` per member. Appointment and task responses keep
  sending only `id, name, color` per person; the kiosk looks photos up by member id from
  one `/api/family` load (refreshed with its other data).
- Every new UI string in all 8 complete locales (`ca de en es fr pt ru zh`) plus `ja`.
- Icons are lucide line icons; no emoji.
- Client changes reach the tablet only through a new APK build (the app bundles its
  screens).

## Approaches

1. **Photo stored on the member record as a small data URL; kiosk loads the family once
   (chosen).** Reuses the account-photo pattern; private by default (only signed-in
   API responses carry it); five ~25 KB photos per load.
2. Image files on the server with a URL each: an `<img>` can't send the app's bearer
   token, so it needs public URLs (children's photos reachable by anyone with the link)
   or signed-URL machinery. Rejected.
3. Photo embedded in every event's/task's member list: resent with ~100 tagged events on
   every kiosk refresh. Rejected.

## What the family decided

- Faces, for spotting things fast on the kitchen tablet (not names, not a phone feature
  first).
- Photos rather than initials (initials only as the fallback for a member with no photo).
- Approach 1.
- Proposed and not objected to: tap-a-face filter on the kiosk, others fade rather than
  vanish, auto-reset after 30 s; Calendar page as a later step.

## Calls made after the builder check (mine, not the family's)

- **"Theirs"** = the selected person is among the item's people: an event's or
  planning entry's members, a task's `assigned_to_members`. Only the schedule,
  "who's where" and tasks fade; meals, shopping, commute, weather and notes never do.
- **The filter row shows all family members**, photo or not, in `/api/family` order.
  Selecting someone with nothing today simply fades everything: honest feedback.
- **A person not in `/api/family`** (a planning entry without a linked member, whose
  id is made up) shows initials on their colour, and is never selectable; their rows
  fade when someone is selected. Matching is by member id only.
- **Tasks when someone is selected:** the kiosk's 8-task cap applies after putting the
  selected person's tasks first, so their tasks are never hidden behind the cap.
- **Faded rows still open the detail panel.** The 30 s reset restarts on any touch on
  the kiosk, and does not run out while the detail panel is open, so browsing one
  person's events never loses the selection mid-way.
- **Initials circles** are filled with the member's colour (white text); only photos
  get the colour ring.
- **Server:** `mapFamilyMember` adds `avatar_url`; both `POST` and `PUT /api/family`
  accept it with the validation above. A `family` websocket update makes the kiosk
  reload the family list.

## Left to the builder

- The circle's sizes on the kiosk (large enough to recognise from across a kitchen; the
  filter row's circles are touch targets, at least 44 px) and that they scale with the
  kiosk text-size setting where text does.
- Initials: first letter of the first two words of the name, upper-cased; one letter for
  a one-word name.
- The fade level (must stay readable; around 35–40% opacity).
- The filter row's placement in the header and its order (the `/api/family` order).
- The Family page's control layout for add/change/remove photo, matching that page's
  existing edit dialog and the Settings account-photo control.
