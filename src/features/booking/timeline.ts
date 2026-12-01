import type { AppNotice, DemoData, Registration, RegistrationTimelineEntry, RegistrationTimelineKind } from '@/domain/model'

const legacyNoticeTransitions = new Map<string, RegistrationTimelineKind[]>([
  ['Request sent to the organiser', ['request-sent']],
  ['Pantry shift request received', ['request-sent']],
  ['You are on the waitlist', ['waitlist-joined']],
  ['Your request is approved', ['approved', 'reservation-confirmed']],
  ['Approved for the waitlist', ['approved', 'waitlist-joined']],
  ['Your place is reserved', ['reservation-confirmed']],
  ['A place is available', ['seat-offered']],
  ['Offer declined', ['offer-declined']],
  ['Your waitlist offer expired', ['offer-expired']],
  ['Your request was not approved', ['request-declined']],
])

const legacyReleaseTitle = 'Registration released'

/** Personal booking changes belong on the event status page, not in Inbox. */
export function isBookingNotice(item: AppNotice): boolean {
  return item.kind === 'booking' || item.kind === 'offer' ||
    (item.kind === 'update' && (legacyNoticeTransitions.has(item.title) || item.title === legacyReleaseTitle))
}

function releasedFrom(kind?: RegistrationTimelineKind): RegistrationTimelineKind | undefined {
  switch (kind) {
    case 'request-sent': return 'request-withdrawn'
    case 'waitlist-joined': return 'waitlist-left'
    case 'reservation-confirmed': return 'reservation-released'
    case 'seat-offered': return 'offer-declined'
  }
}

/** Old snapshots have no history; recover only what the row and its own notices establish. */
export function registrationTimeline(data: DemoData, registration: Registration): RegistrationTimelineEntry[] {
  if (registration.history) return registration.history

  const history: RegistrationTimelineEntry[] = []
  function append(kind: RegistrationTimelineKind, at: string, deadline?: string) {
    const prior = history.at(-1)
    if (prior?.kind === kind && prior.at === at) {
      if (deadline) prior.deadline = deadline
      return
    }
    history.push({ kind, at, ...(deadline ? { deadline } : {}) })
  }

  const event = data.events.find(item => item.id === registration.eventId)
  const notices = data.notices.filter(item => item.eventId === registration.eventId && item.personId === registration.personId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  for (const notice of notices) {
    if (isBookingNotice(notice)) {
      if (notice.title === legacyReleaseTitle) {
        const kind = releasedFrom(history.at(-1)?.kind)
        if (kind) append(kind, notice.createdAt)
      } else {
        const kinds = legacyNoticeTransitions.get(notice.title) ??
          (notice.kind === 'offer' && notice.title.startsWith('A place opened for ') ? ['seat-offered'] : [])
        for (const kind of kinds) append(kind, notice.createdAt)
      }
    } else if (notice.kind === 'update' && (notice.title === 'Session cancelled' ||
      (event?.status === 'cancelled' && registration.status === 'cancelled' && notice.createdAt === registration.updatedAt && notice.title === `${event.title} was cancelled`))) {
      append('event-cancelled', notice.createdAt)
    }
  }

  // A terminal status alone does not distinguish a declined request from a lapsed
  // offer, or an organiser cancellation from a voluntary release.
  const at = registration.updatedAt
  switch (registration.status) {
    case 'requested': append('request-sent', at); break
    case 'confirmed': append('reservation-confirmed', at); break
    case 'waitlisted': append('waitlist-joined', at); break
    case 'offered': append('seat-offered', at, registration.offeredUntil); break
  }
  return history.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}
