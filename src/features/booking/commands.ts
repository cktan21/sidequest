import type { AppNotice, Attendance, CampusEvent, DemoData, Registration, RegistrationStatus, RegistrationTimelineKind } from '@/domain/model'
import { newId, sgDateTime } from '@/domain/time'
import { getAttendance, getCapacity, getRegistration, getWaitlist, isCheckInOpen, isLiveOffer } from './selectors'
import { registrationTimeline } from './timeline'

export { getAttendance, getCapacity, getRegistration, getWaitlist, getWaitlistPosition, isCheckInOpen, isLiveOffer, getOverlappingRegistrations } from './selectors'
export const OFFER_HOURS = 24

const startingTransitions = {
  requested: 'request-sent',
  confirmed: 'reservation-confirmed',
  waitlisted: 'waitlist-joined',
} as const

function eventFor(data: DemoData, eventId: string): CampusEvent {
  const event = data.events.find(row => row.id === eventId)
  if (!event) throw new Error('This event could not be found. Return to Discover and choose another event.')
  return event
}

function personFor(data: DemoData, personId: string) {
  const person = data.people.find(row => row.id === personId)
  if (!person) throw new Error('Choose a demo profile before registering.')
  return person
}

function requireOpen(event: CampusEvent, now: string) {
  if (event.status === 'cancelled') throw new Error('This session has been cancelled. Choose another event.')
  if (event.status !== 'published') throw new Error('This event is not open for registration yet.')
  if (Date.parse(now) >= Date.parse(event.startAt)) throw new Error('Registration has closed because this event has started.')
}

function requireHost(data: DemoData, actorId: string, event: CampusEvent) {
  const actor = personFor(data, actorId)
  if (actor.role !== 'organiser' || actor.organiserId !== event.organiserId) {
    throw new Error('Only this event’s organiser can change its requests or attendance.')
  }
}

function isExpiredOffer(row: Registration, event: CampusEvent, now: string) {
  return row.status === 'offered' && (!isLiveOffer(row, now) || Date.parse(event.startAt) <= Date.parse(now))
}

function notify(data: DemoData, personId: string, event: CampusEvent, kind: AppNotice['kind'], title: string, body: string, now: string) {
  data.notices.push({ id: newId(), personId, eventId: event.id, kind, title, body, createdAt: now, href: `/events/${event.id}${kind === 'booking' ? '/status' : ''}` })
}

function setStatus(data: DemoData, row: Registration, status: RegistrationStatus, now: string, transition: RegistrationTimelineKind | RegistrationTimelineKind[], deadline?: string) {
  // Read the previous state (including any offer deadline) before overwriting it.
  const history = row.history ??= registrationTimeline(data, row)
  for (const kind of typeof transition === 'string' ? [transition] : transition) {
    history.push({ kind, at: now, ...(kind === 'seat-offered' && deadline ? { deadline } : {}) })
  }
  row.status = status
  row.updatedAt = now
  if (deadline) row.offeredUntil = deadline
  else delete row.offeredUntil
}

function releaseSharedPlans(data: DemoData, personId: string, event: CampusEvent, now: string) {
  for (const plan of data.sharedPlans) {
    if (plan.eventId !== event.id || ![plan.creatorId, plan.partnerId].includes(personId) || !['pending', 'accepted'].includes(plan.status)) continue
    plan.status = 'cancelled'
    const partnerId = plan.creatorId === personId ? plan.partnerId : plan.creatorId
    notify(data, partnerId, event, 'plan', 'Your meeting plan has changed', `${personFor(data, personId).name} released their place for ${event.title}. Your own registration is unchanged. Choose a new arrival plan if you need one.`, now)
  }
}

/** Run inside demo.write. Live offers hold capacity; nobody becomes registered automatically. */
export function refreshOffers(draft: DemoData, now: string) {
  for (const event of draft.events) {
    const rows = draft.registrations.filter(row => row.eventId === event.id)
    if (event.status === 'cancelled') {
      for (const row of rows.filter(row => ['requested', 'confirmed', 'waitlisted', 'offered'].includes(row.status))) {
        setStatus(draft, row, 'cancelled', now, 'event-cancelled')
        notify(draft, row.personId, event, 'update', 'Session cancelled', `${event.title}: ${event.cancelReason || 'The organiser has cancelled this session.'}`, now)
        if (draft.people.some(person => person.id === row.personId)) releaseSharedPlans(draft, row.personId, event, now)
      }
      continue
    }
    for (const row of rows) {
      if (isExpiredOffer(row, event, now)) {
        setStatus(draft, row, 'declined', now, 'offer-expired')
        notify(draft, row.personId, event, 'booking', 'Your waitlist offer expired', `The acceptance window for ${event.title} has closed. No place was reserved.`, now)
      }
    }
    if (event.status !== 'published' || Date.parse(now) >= Date.parse(event.startAt)) continue
    const available = getCapacity(draft, event.id, now).available
    for (const row of getWaitlist(draft, event.id).slice(0, available)) {
      const deadline = new Date(Math.min(Date.parse(now) + OFFER_HOURS * 3_600_000, Date.parse(event.startAt))).toISOString()
      setStatus(draft, row, 'offered', now, 'seat-offered', deadline)
      notify(draft, row.personId, event, 'booking', 'A place is available', `Accept your place for ${event.title} by ${sgDateTime(deadline)} (Singapore time). It is only reserved after you accept.`, now)
    }
  }
}

/** Eligibility is self-declared in the student UI; screening requests are reviewed by the host. */
export function register(draft: DemoData, personId: string, eventId: string, now: string): Registration {
  personFor(draft, personId)
  const event = eventFor(draft, eventId)
  requireOpen(event, now)
  refreshOffers(draft, now)
  let row = getRegistration(draft, personId, eventId)
  if (row && ['requested', 'confirmed', 'waitlisted', 'offered'].includes(row.status)) return row
  const status = event.screening ? 'requested' : getCapacity(draft, eventId, now).available > 0 ? 'confirmed' : 'waitlisted'
  if (!row) {
    row = { id: newId(), personId, eventId, status, createdAt: now, updatedAt: now, history: [] }
    draft.registrations.push(row)
  }
  setStatus(draft, row, status, now, startingTransitions[status])
  row.createdAt = now // A new attempt joins the back of the queue without losing its history.
  const copy = status === 'confirmed'
    ? ['Your place is reserved', `You are registered for ${event.title}. Check the meeting point and add it to your calendar.`]
    : status === 'requested'
      ? ['Request sent to the organiser', `Your request for ${event.title} is awaiting review. You do not have a reserved place yet.`]
      : ['You are on the waitlist', `We will offer you a place for ${event.title} if one opens. You must accept the offer to reserve it.`]
  notify(draft, personId, event, 'booking', copy[0]!, copy[1]!, now)
  return row
}

export function cancelRegistration(draft: DemoData, personId: string, eventId: string, now: string) {
  personFor(draft, personId)
  const event = eventFor(draft, eventId)
  const row = getRegistration(draft, personId, eventId)
  if (!row || row.status === 'cancelled' || row.status === 'declined') return row
  if (event.status === 'cancelled' || isExpiredOffer(row, event, now)) {
    refreshOffers(draft, now)
    return row
  }
  if (getAttendance(draft, personId, eventId)?.status === 'confirmed') throw new Error('Your attendance is already confirmed. Ask the organiser if it needs correcting.')
  const transition = row.status === 'requested' ? 'request-withdrawn'
    : row.status === 'waitlisted' ? 'waitlist-left'
      : row.status === 'offered' ? 'offer-declined' : 'reservation-released'
  setStatus(draft, row, 'cancelled', now, transition)
  draft.arrivalPlans = draft.arrivalPlans.filter(plan => plan.personId !== personId || plan.eventId !== eventId)
  releaseSharedPlans(draft, personId, event, now)
  notify(draft, personId, event, 'booking', 'Registration released', `Your place or request for ${event.title} is cancelled. Remove any downloaded calendar entry separately.`, now)
  refreshOffers(draft, now)
  return row
}

export function acceptOffer(draft: DemoData, personId: string, eventId: string, now: string): Registration {
  personFor(draft, personId)
  const event = eventFor(draft, eventId)
  const row = getRegistration(draft, personId, eventId)
  requireOpen(event, now)
  if (row?.status === 'confirmed') return row
  if (!row || !isLiveOffer(row, now)) throw new Error('This offer is no longer available. Check your current waitlist status before trying again.')
  const capacity = getCapacity(draft, eventId, now)
  if (capacity.confirmed + capacity.offered > capacity.capacity) throw new Error('The organiser changed the available places. Contact the host before accepting.')
  setStatus(draft, row, 'confirmed', now, 'reservation-confirmed')
  notify(draft, personId, event, 'booking', 'Your place is reserved', `You accepted the offer for ${event.title}. Check your arrival details and add it to your calendar.`, now)
  refreshOffers(draft, now)
  return row
}

export function declineOffer(draft: DemoData, personId: string, eventId: string, now: string) {
  personFor(draft, personId)
  const event = eventFor(draft, eventId)
  const row = getRegistration(draft, personId, eventId)
  if (!row || ['declined', 'cancelled'].includes(row.status)) return row
  if (row.status !== 'offered') throw new Error('There is no waitlist offer to decline.')
  if (event.status === 'cancelled' || isExpiredOffer(row, event, now)) {
    refreshOffers(draft, now)
    return row
  }
  setStatus(draft, row, 'declined', now, 'offer-declined')
  notify(draft, personId, event, 'booking', 'Offer declined', `You declined your place for ${event.title}. The next student can now receive an offer.`, now)
  refreshOffers(draft, now)
  return row
}

export function decideRequest(draft: DemoData, actorId: string, personId: string, eventId: string, approved: boolean, now: string): Registration {
  const event = eventFor(draft, eventId)
  requireHost(draft, actorId, event)
  personFor(draft, personId)
  requireOpen(event, now)
  const row = getRegistration(draft, personId, eventId)
  if (!row) throw new Error('This student has not submitted a request.')
  if (row.status !== 'requested') {
    if (approved && ['confirmed', 'waitlisted', 'offered'].includes(row.status) || !approved && row.status === 'declined') return row
    throw new Error('This request has already been resolved. Refresh the roster.')
  }
  refreshOffers(draft, now)
  const status = approved ? getCapacity(draft, eventId, now).available > 0 ? 'confirmed' : 'waitlisted' : 'declined'
  setStatus(draft, row, status, now, status === 'declined' ? 'request-declined' : ['approved', startingTransitions[status]])
  notify(draft, personId, event, 'booking', approved ? status === 'confirmed' ? 'Your request is approved' : 'Approved for the waitlist' : 'Your request was not approved',
    approved ? status === 'confirmed' ? `Your place for ${event.title} is reserved.` : `You meet the requirements for ${event.title}. The session is full, so you will receive an offer if a place opens.` : `The organiser could not approve your request for ${event.title}. Contact the host if you need more information.`, now)
  return row
}

function makeAttendance(draft: DemoData, personId: string, event: CampusEvent, status: 'pending' | 'confirmed', actorId: string, now: string) {
  const attendance: Attendance = { id: newId(), personId, eventId: event.id, status, occurredAt: event.startAt, organiserId: event.organiserId, category: event.category, updatedAt: now, audit: [{ at: now, actorId, status }] }
  draft.attendance.push(attendance)
  return attendance
}

export function checkIn(draft: DemoData, personId: string, eventId: string, code: string, now: string): Attendance {
  personFor(draft, personId)
  const event = eventFor(draft, eventId)
  if (getRegistration(draft, personId, eventId)?.status !== 'confirmed') throw new Error('You need a reserved place before you can check in.')
  const existing = getAttendance(draft, personId, eventId)
  if (existing?.status === 'confirmed' || existing?.status === 'pending') return existing
  if (existing?.status === 'corrected') throw new Error('The organiser corrected this attendance record. Contact the host to review it.')
  if (!isCheckInOpen(event, now)) throw new Error('Check-in opens 30 minutes before the event and closes when it ends.')
  if (!code.trim() || code.trim().toLocaleUpperCase() !== event.checkInCode.trim().toLocaleUpperCase()) throw new Error('That code does not match. Ask the host for this session’s check-in code.')
  const row = makeAttendance(draft, personId, event, 'pending', personId, now)
  notify(draft, personId, event, 'attendance', 'Check-in received', `The host will confirm attendance for ${event.title}. Check-in alone does not add progress.`, now)
  return row
}

export function confirmAttendance(draft: DemoData, actorId: string, personId: string, eventId: string, now: string): Attendance {
  const event = eventFor(draft, eventId)
  requireHost(draft, actorId, event)
  personFor(draft, personId)
  const existing = getAttendance(draft, personId, eventId)
  if (existing?.status === 'confirmed') return existing
  if (event.status !== 'published') throw new Error('Attendance can only be confirmed for a published session that took place.')
  if (Date.parse(now) < Date.parse(event.startAt)) throw new Error('Wait until the event has started before confirming attendance.')
  if (getRegistration(draft, personId, eventId)?.status !== 'confirmed') throw new Error('Confirm the student’s reserved place before recording attendance.')
  const row = existing ?? makeAttendance(draft, personId, event, 'confirmed', actorId, now)
  if (existing) {
    row.status = 'confirmed'
    row.updatedAt = now
    row.audit.push({ at: now, actorId, status: 'confirmed', ...(existing.audit.some(entry => entry.status === 'corrected') ? { reason: 'Attendance restored after organiser review.' } : {}) })
    // Keep the original occurrence/category/organiser snapshot on late confirmation or restoration.
  }
  notify(draft, personId, event, 'attendance', 'Attendance confirmed', `Your participation in ${event.title} is recorded. View your activity and optional reflection.`, now)
  return row
}

export function correctAttendance(draft: DemoData, actorId: string, personId: string, eventId: string, reason: string, now: string): Attendance {
  const event = eventFor(draft, eventId)
  requireHost(draft, actorId, event)
  const row = getAttendance(draft, personId, eventId)
  if (!row) throw new Error('There is no attendance record to correct.')
  if (!reason.trim()) throw new Error('Add a reason so the student can understand the correction.')
  if (row.status === 'corrected' && row.audit.at(-1)?.reason === reason.trim()) return row
  row.status = 'corrected'
  row.updatedAt = now
  row.audit.push({ at: now, actorId, status: 'corrected', reason: reason.trim() })
  notify(draft, personId, event, 'attendance', 'Attendance corrected', `${event.title}: ${reason.trim()} This record is kept for review and no longer counts toward progress.`, now)
  return row
}
