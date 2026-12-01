# SideQuest demo media and fixture provenance

All events, organisers, people, registrations, histories and journal entries in this seed are fictional. They illustrate application states, not real Singapore Management University activity, research results, endorsements or attendance. No restricted course files or personal records are included in the app.

## Original poster artwork

All 90 seeded event sessions have their own portrait SVG in `public/media/posters/`. The 26 original compositions are retained; 64 additional event-specific illustrations use the same limited ink palette, flat cut-paper shapes, portrait layout, and typography. No stock images, external logos, photographs, AI image-service outputs, traced illustrations or third-party SVG paths were used. The editable reproducible source is `src/seed/media/create-posters.py` with the three `artwork_*.py` modules beside it. Each poster contains its own title, event date, organiser name, an accessible SVG description and the line “Student-run • Fictional demo event”. The same practical facts are available as ordinary text in the event model.

| Poster files | Original visual composition |
|---|---|
| `riso-night.svg`, `riso-01.svg`, `riso-03.svg` | Cut-paper circle and rectangle, an overprint overlap, an ink roller and registration marks |
| `riso-02.svg` | Overprint composition with a postcard stamp |
| `rooftop-film.svg` | Film reel, projection cone, small screen and a night sky |
| `pantry-shift.svg`, `pantry-01.svg` | An open packing box, food cartons and folded flaps |
| `repair-02.svg`, `repair-01.svg` | A shirt silhouette, visible stitched patch, needle and thread |
| `run-02.svg`, `run-01.svg` | Three curved routes and two simplified running shoes |
| `badminton-02.svg`, `badminton-01.svg` | Racket, court grid and a shuttlecock |
| `garden-02.svg`, `garden-01.svg` | Three pots and differently branching seedlings |
| `food-stories.svg` | A shared table, plates and an illustrated recipe card |
| `language-01.svg` | A table with word plates and a welcome speech bubble |
| `photo-02.svg`, `photo-01.svg` | A viewfinder, hard-edged light and layered campus-like geometry |
| `walk-01.svg`, `rain-walk.svg` | A walking route across architectural outlines |
| `first-cv.svg`, `interview-01.svg` | Overlapping sheets and an abstract experience/story layout |
| `lunch-sketch.svg` | A loose sketchbook, pencil and continuous drawn line |
| `improv.svg` | Two overlapping “Yes” / “And” speech bubbles |
| `zine-draft.svg` | A folded one-sheet zine with simple paper geometry |

Every session, including past, recurring, cancelled, and draft events, has a date- and title-specific file. Added sessions have individual scenes: table-tennis paddles and a ball for returning serves; interlocking corrugated panels for cardboard joinery; a stitched tote strap; a first-week question list; a lantern and shadow; seed envelopes; and other objects and actions matched to each event. Recurring sessions have separately authored artwork and their actual session dates, rather than reusing a poster with an incorrect printed date. SVGs use generic Arial/Helvetica/sans-serif font references; no font software is embedded in or copied with these assets. Application font files, if present elsewhere, have their own licences managed with the app shell.

The generator reads current event facts through `src/seed/media/export-posters.ts` and produces `src/seed/poster-manifest.ts` alongside the artwork. It fails if an event lacks an authored illustration or shares another event's poster path. New SVG metadata records the event ID and original source. On startup and backup import, `refreshEventPosters` fills empty image fields for unchanged seeded sessions. Existing custom posters, edited event facts, profiles, bookings, attendance, notes, and summaries are preserved; no demo reset or fixture version change is needed.

Regenerate from the application directory:

```sh
python3 src/seed/media/create-posters.py
```

## Original local motion posters

| Files under `public/media/clips/` | Properties and authored content |
|---|---|
| `riso-night.mp4`, `riso-night.vtt` | H.264/avc1, 540 × 810, 24 fps, 7 seconds, 791,020 bytes. Moving cyan/coral ink rollers, overprint swatches and registration marks. |
| `rooftop-film.mp4`, `rooftop-film.vtt` | H.264/avc1, 540 × 810, 24 fps, 7 seconds, 643,021 bytes. Rotating aperture, projection beam, film perforations and roof silhouette. |

The clips were rendered locally from original CoreGraphics geometry and CoreText typography with AVFoundation. There is no downloaded footage, music, speech or other soundtrack; both files have zero audio tracks. The matching WebVTT tracks repeat the event title, date, Singapore time and fictional organiser. Event information remains visible in the motion poster and available outside it as text. The clips are promotional illustrations, not recordings of real events or evidence of prior attendance. They are not previews of the fictional short films described in the Roof / frame listing.

The native renderer is retained at `src/seed/media/render-promos.swift`. It uses the preinstalled Helvetica Neue system face to rasterise words; it does not distribute font binaries. The rendered video metadata precedes the media payload for progressive web playback. Poster SVGs provide a static alternative when motion is disabled or video cannot play.

Rebuild on macOS with the installed Swift toolchain:

```sh
swiftc -parse-as-library src/seed/media/render-promos.swift -o /tmp/sidequest-render-promos
/tmp/sidequest-render-promos public/media/clips
/tmp/sidequest-render-promos public/media/clips --verify-only
```

The macOS 27 SDK currently reports deprecation warnings for older AVFoundation writer calls; the generator compiles and renders successfully. No encoder package was added. All artwork and animation source is original project material; no third-party artwork licence is needed for these files. This statement does not relicense operating-system fonts or app dependencies.

Profile portraits are authored inline vector illustrations in `src/components/PersonAvatar.vue`. A profile picture chosen by the user is cropped on-device and is not included in the app’s seed or shipped media.

## Organiser profile pictures

All 12 fictional organiser groups have a distinct original square SVG avatar in `public/media/hosts/`, reproducible with `python3 src/seed/media/create-host-avatars.py`. The images use the same flat print palette as the event posters and retain their important forms inside the circular profile crop. They are group illustrations, not photographs or official university marks: Paper Room uses printed shapes and a roller; Table Stories uses a table, cups and conversation; Open Lab uses thread and a stitched patch; the other groups have their own activity-specific composition. Each file has an accessible title, description, and original-artwork provenance metadata. No external artwork, embedded fonts, logos, or photographs are used. Named student hosts retain their individual profile portraits beside these group identities.

## Stable demo entry points

`createSeed()` in `src/seed/index.ts` exports a fresh `DemoData` snapshot. `SEED_NOW` and `SEED_IDS` are also exported for integration tests. Reset anchors the data clock to **12 November 2026, 10:00 Singapore time** (`2026-11-12T02:00:00.000Z`), sets `changedAt` to `Date.now()`, and leaves `frozen: false`. The shared clock advances from that chosen instant; event dates do not shift with the machine's real calendar date.

| Scenario | Stable IDs and expected state |
|---|---|
| Default active student | `p-kai` / Kevin Tan; 21 confirmed attendances across all six categories, 12 private notes, 10 friends, three earned pins and five upcoming confirmed bookings. |
| First-time student | `demo-v3-p-robin` / Robin Lim; available in the profile switcher with no friends, saves, registrations, attendance, circles or journal. |
| Established student | `p-amira` / Amira Rahman; another active student, with 16 verified attendances, six upcoming reservations, eight private memories, a pending check-in, consenting friends and independent sharing settings. |
| Friend | `p-jules` / Jules Lim; accepted friend of Amira, their own reservations and private journal. |
| Organiser | `p-host` / Sam Lee; organiser profile for `o-paper` / Paper Room. |
| Primary reservation | `e-riso-night`; 12 Nov, 18:00–20:00 SGT, capacity 12 with 3 reservations, cost S$4. Check-in code `INK12`. Poster and captioned video. |
| Full session / waitlist | `e-rooftop-film`; 13 Nov, 19:00–21:00 SGT, capacity 3. Confirmed: `p-jules`, `p-wei`, `p-nisha`. Waitlisted in order: `p-amira`, `p-dev`. Cancelling one confirmed booking should produce a timed offer, not an automatic reservation. |
| Pending attendance | `e-lunch-sketch`; 12 Nov, 09:00–11:00 SGT. `a-amira-lunch-sketch` is pending at reset. Check-in code `PAGE12`; `p-host` can confirm it. |
| Screening | `e-pantry-shift`; 14 Nov, 09:00–11:00 SGT. `p-zara` requested, `p-dev` confirmed, `p-mei` declined. No approved service-hour claim. |
| Timed and expired offers | `p-aria` has an offer for `e-improv` until 12 Nov 12:00 SGT. `p-mei` has an expired offer for `e-badminton-02` ending at 09:00. |
| Draft and cancellation | `e-zine-draft` is an unpublished Paper Room draft. `e-rain-walk` is cancelled, with a cancelled Zara booking and explanatory notice. |
| Cap and permanent progress | Amira has three confirmed events in the week beginning 2 Nov; ranking must cap at two while personal history retains all three. Amira/Jules have repeated shared sessions and multiple Paper Room sessions. Aria has a gap after October; Zara has one event and an active First Two goal. |
| Correction | `a-wei-badminton-01` retains confirmed → corrected audit history and must not contribute to progress. |
| Circle quest | `c-small-adventures`: Amira and Jules have qualifying post-acceptance attendance. Wei accepted on 6 Nov, after his latest valid attendance; Nisha is pending. Prior activity must not count for either of them. `c-weekend-window` offers Amira a pending circle invitation. |
| Invitation / shared plan | `i-riso-amira-jules` is accepted with separate reservations and `sp-riso` at the library entrance, 12 Nov 17:45. `i-food-nisha-amira` and `i-repair-amira-wei` remain pending. |
| Private memory | `j-amira-riso`, `j-amira-photo`, `j-jules-garden`; `recap-amira-print` selects only Amira's print entry. Routine public exports must exclude journal text and recap drafts. No private photos are seeded. |

All confirmed historical records are synthetic imported demo records. Their audit actor is the demonstration host `p-host`; current organiser mutations must still enforce the event's actual organiser ownership. No real event history was imported.

## Checks performed

- Scoped TypeScript check against `src/domain/model.ts` passed.
- Four focused Vitest cases cover the advancing clock and fresh reset, newcomer state, relationship integrity, attendance snapshots, capacity and waitlist fixtures, and local media/caption existence.
- Key SVG posters were rendered in Chromium and visually inspected at a 300 × 400 display size.
- Both videos were verified for codec, duration, dimensions, audio absence and progressive playback layout; extracted frames at 0, 3.5 and 6.5 seconds were inspected.
- No external URLs are needed to display the media. All paths are suitable for the shared `mediaUrl()` base-path resolver.
