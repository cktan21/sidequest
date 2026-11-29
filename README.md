# SideQuest

A working campus-events demo: find a student-run event, make a plan, show up, and keep a record of what you tried. All people, clubs, event listings, and participation histories are fictional. This site is not affiliated with or endorsed by Singapore Management University.

## Run it

Requires [Bun](https://bun.sh/) 1.4.3 and a current Node.js version (22+ LTS works). The web app can run without a service account, database server or API key.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local address Vite prints. A new browser starts as Kevin Tan, with 21 confirmed attendances, 12 private journal entries, 10 friends and upcoming plans. The top-right profile menu also offers Robin Lim for a first-time booking, Amira Rahman for another active perspective, and Sam Lee for the organiser workflow. Open **Settings → Demo clock** to advance or freeze time; **Reset demo** replaces this browser’s state with the fictional seed after confirmation. Older built-in demo data gets an additive upgrade without replacing existing notes or preferences; importing a backup does not add omitted entries.

### A short walkthrough

1. In **Discover**, drag or swipe a promo: up goes to the next event, right opens details, and left requests fewer like it with Undo. On the Posters view, use ↑ / ↓ for next / previous, ← for fewer, and → for details. Use **List → Jump to past events** for the readable archive. Viewing or saving is not reserving.
2. Start with **Calendar → Month** to see both attended events and upcoming plans. Pick any day, or switch to Week or Agenda. To test a first reservation, switch to Robin, open the printmaking promo, then reserve and download its `.ics` file. The full rooftop film event has a waitlist. Switch to a booked profile and release a place to offer it to the next waitlisted student; that person still has to accept.
3. Switch to Sam Lee (organiser), open their workspace, and find *A page before lunch*. Confirm Amira’s pending check-in. A host can correct an attendance entry; rankings and personal progress follow the corrected record, not the original RSVP.
4. As Kevin, try the Friends and Campus **Challenges** boards. A student’s portrait opens the same profile from Friends or Challenges, showing their independently shared participation, badges, and event activity. **My Profile** is where you edit your nickname, picture and bio, pin earned badges, and open your private journal or **Semester Replay**. **My Activity** remains the attendance, goals and progress record.

## Data and integrations

All mutable state lives in IndexedDB, with Dexie transactions and a reactive Pinia read layer. Browser tabs on this origin share the same demo state; other devices and browser profiles do not. Persona switching demonstrates role-dependent screens, not authentication or multi-user security. The app does not send real notifications, emails, or AI requests. Calendar exports are files for manual import, not two-way sync. Journal text is excluded from an ordinary backup; a separate, explicitly confirmed private backup includes it. Do not enter sensitive personal information in a shared demo browser.

Media details are in `MEDIA.md`; bundled typeface licences are in `public/licenses/`. The visual system is in `DESIGN.md`.

## Verify

```sh
bun run typecheck
bun run test
bunx playwright install chromium webkit
bun run test:e2e
bun run build
```

The E2E configuration serves the app under a GitHub Pages-style `/sidequest/` prefix. It uses Chromium desktop and a phone-sized WebKit profile. Test data is isolated in fresh browser contexts.

## Publish the app only

The standalone app root is the repository boundary. Keep coursework, the PowerPoint, screenshots for grading, private drafts and any personal information out of this repository. In GitHub repository settings, choose **Pages → Build and deployment → GitHub Actions**. The included workflow builds on `main` (or via manual dispatch), detects the configured base and deploys `dist/` only. Vue Router uses hash URLs so page refreshes do not need a custom rewrite. Local preview of the same base-path behavior:

```sh
SIDEQUEST_BASE=/sidequest/ bun run build
SIDEQUEST_BASE=/sidequest/ bun run preview
```

Open `/sidequest/#/events/e-riso-night` on the localhost preview URL.
