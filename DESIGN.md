---
name: SideQuest
description: Campus Pinboard for finding, planning and remembering student-run events.
colors:
  canvas: "#F7F4EA"
  paper: "#FFFCF5"
  rail: "#E1EEE7"
  ink: "#162720"
  muted: "#4A5E53"
  primary: "#005B55"
  primary-hover: "#004943"
  on-primary: "#FFFFFF"
  patch: "#EB8C76"
  passport-cover: "#17483D"
  standing-gold: "#F8DE90"
  standing-silver: "#E6EAEB"
  standing-bronze: "#F2D9C7"
  line: "#C3CEC2"
  control-line: "#6F8275"
  confirmed: "#D4EBE0"
  confirmed-ink: "#08473B"
  waiting: "#FFF0CB"
  waiting-ink: "#69450E"
  cancelled: "#FDEBE9"
  cancelled-ink: "#982F37"
typography:
  headline:
    fontFamily: "Barlow Semi Condensed, sans-serif"
    fontSize: "3.15rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-.015em"
  title:
    fontFamily: "Barlow Semi Condensed, sans-serif"
    fontSize: "1.8rem"
    fontWeight: 700
    lineHeight: 1.1
  body:
    fontFamily: "Source Sans 3 Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.48
rounded:
  label: "5px"
  field: "8px"
  button: "10px"
  panel: "12px"
spacing:
  control-gap: ".5rem"
  stack: "1rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.button}"
    height: "44px"
    padding: ".49rem .86rem"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "44px"
  label-waiting:
    backgroundColor: "{colors.waiting}"
    textColor: "{colors.waiting-ink}"
    rounded: "{rounded.label}"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
---

# Design System: SideQuest

## Overview

**Creative North Star: "Campus Pinboard"**

Student-run poster artwork earns attention; the ticket beside it makes the commitment legible. The wider app is quieter: an agenda, a list of friends, a participation record and a private notebook, not a grid of interchangeable cards.

**Key Characteristics:**
- Student poster art, paired with useful details rather than competing with them.
- Warm paper with a sage navigation field and teal actions.
- The same language for an event and its states, from discovery to attendance.

## Colors

Teal identifies the active navigation, commitment button and keyboard focus. Sage separates navigation and neutral feedback from the ticket surface. Coral is reserved for earned art and a small unread indicator, never a warning or flag of event quality. Warm waiting and error colours are always accompanied by a stated status and an icon. The forest passport cover marks personal identity. Medal tints fill their entire standings row; they always accompany written medal labels and numeric rank, and ties share the same treatment. Decorative separators are not used as the only outline of a control. White on primary teal has approximately 8:1 contrast.

**The No Colour Alone Rule.** Colour can draw attention and help group facts, but it must not imply access, eligibility, an official endorsement or a reservation. Those are stated in words.

## Typography

Self-hosted Barlow Semi Condensed is for headings and the wordmark; Source Sans 3 is for actions, facts, and body copy. Body measure is capped at 72ch in ordinary prose. Numeric content such as times and standings can use tabular figures. Poster lettering belongs to the art and does not replace event title or timing text.

## Layout

A sticky rail on desktop gives way to a labelled bottom bar at 760px. Main content is capped at 71rem with a structured reading order on phones. Details can become two columns from 830px. Short screens show compact booking copy and a disclosure for longer arrival context rather than shrinking tap targets. Desktop calendar and phone agenda present the same reservation states in different layouts.

## Elevation & Depth

Use tonal surfaces and dividers for resting depth. The profile popover is lifted with a small, soft shadow; event facts and ordinary panels do not need floating chrome.

## Shapes

Panels use a gently rounded 12px outline. Buttons, field corners and compact state labels step down with density. The ticket silhouette and earned patches distinguish personal history from utility controls; they are not general page decoration.

## Components

- **Primary button:** Use only for the decisive current action. Forward to details does not imply reservation. Booking success moves focus to the new outcome while preserving a polite status message.
- **Event strip:** Category and newcomer cue, time/duration, venue, then host and demo fee. Use the same information order on discovery and details, and name each state in calendar and attendance views.
- **Promo media:** The poster is the resting frame. Playback is user-triggered, with captions above a separate control shelf. The whole ticket follows a drag and exits in the chosen direction; controls stay put. Reduced motion keeps the same action without translation or tilt.
- **Navigation:** The desktop rail shows My Profile and My Activity separately. On phones, Profile is in the five-item bar and includes a route to My Activity. The profile menu returns focus when dismissed from the keyboard.
- **Calendar:** Use a Monday-first month grid for overview, a date-focused agenda for details, and a weekly grid for near-term plans. An attended event stays readable and selectable; the selected day distinguishes it from a past reservation.
- **Profiles:** Pinned earned badges sit on the cover. Identity is separate from the optional friend sharing of attendance counts and badges; the private reading area stays out of all other people’s profiles.
- **Status label:** Name the exact state: saved, registered, waitlisted, pending, confirmed or corrected as relevant. Distinguish caution with icon and text as well as colour.

## Do's and Don'ts

- **Do** pair a practical date, time, venue and access note with the first-visit promise.
- **Do** keep a visible, labelled alternative for each gesture.
- **Do** keep the fee’s demo status next to the amount and mark fictional examples where they appear.
- **Don't** colour-code eligibility, safety or approval without naming the actual status.
- **Don't** give a competition cue more weight than the booking facts, or make social sharing part of a reservation.
