import { categories, type CampusEvent, type DemoData } from '@/domain/model'
import { addDays, newId } from '@/domain/time'
import { refreshOffers } from '@/features/booking/commands'

export type EventDetails = Omit<CampusEvent, 'id' | 'organiserId' | 'status' | 'cancelReason' | 'repeatOf'>

const activeStatuses = new Set(['requested', 'confirmed', 'waitlisted', 'offered'])
const attendeeFields: (keyof EventDetails)[] = ['title', 'startAt', 'endAt', 'venue', 'meetingPoint', 'cost', 'eligibility', 'accessibility', 'preparation', 'language', 'firstMinutes']

function requireHost(data: DemoData, actorId: string, organiserId?: string) {
  const actor = data.people.find(person => person.id === actorId)
  if (!actor || actor.role !== 'organiser' || !actor.organiserId || !data.organisers.some(host => host.id === actor.organiserId)) {
    throw new Error('Switch to an organiser profile to manage events.')
  }
  if (organiserId && actor.organiserId !== organiserId) throw new Error('You can only manage events hosted by your group.')
  return actor.organiserId
}

export function hostEvent(data: DemoData, actorId: string, eventId: string) {
  const event = data.events.find(item => item.id === eventId)
  if (!event) throw new Error('This event is no longer available. Choose another session.')
  requireHost(data, actorId, event.organiserId)
  return event
}

function validInstant(value: string) {
  return Boolean(value) && Number.isFinite(Date.parse(value))
}

function assetPath(value: string, label: string) {
  if (value && (!/^\/?media\/[a-z\d][a-z\d._/-]*$/i.test(value) || value.split('/').includes('..'))) {
    throw new Error(`${label} must use a local media/ path from this demo.`)
  }
}

export function validateEvent(details: EventDetails, complete = false) {
  if (!details.title.trim()) throw new Error('Add an event title.')
  if (details.title.trim().length > 120) throw new Error('Keep the event title within 120 characters.')
  if (!categories.includes(details.category)) throw new Error('Choose a supported event category.')
  if (!validInstant(details.startAt) || !validInstant(details.endAt) || Date.parse(details.endAt) <= Date.parse(details.startAt)) {
    throw new Error('Set an end time after the start time. All times use Singapore time.')
  }
  if (!Number.isInteger(details.capacity) || details.capacity < 1 || details.capacity > 1000) throw new Error('Capacity must be a whole number from 1 to 1,000.')
  if (!Number.isFinite(details.cost) || details.cost < 0 || details.cost > 10000) throw new Error('Enter a cost between S$0 and S$10,000.')
  if (Math.abs(details.cost * 100 - Math.round(details.cost * 100)) > 0.000001) throw new Error('Use at most two decimal places for cost.')
  if (!['not-applicable', 'not-approved', 'illustrative-approved'].includes(details.serviceStatus)) throw new Error('Choose a valid service status.')
  assetPath(details.poster, 'Poster')
  assetPath(details.video || '', 'Video')
  assetPath(details.captions || '', 'Captions')
  if (details.checkInCode && !/^[A-Za-z0-9-]{4,24}$/.test(details.checkInCode)) throw new Error('Use 4–24 letters, numbers or hyphens for the check-in code.')
  if (complete) {
    const required: [keyof EventDetails, string][] = [
      ['summary', 'a short summary'], ['description', 'what participants will do'], ['firstMinutes', 'the first few minutes'],
      ['preparation', 'what to bring'], ['accessibility', 'accessibility details'], ['eligibility', 'who can join'],
      ['language', 'the event language'], ['venue', 'the venue'], ['meetingPoint', 'the meeting point'], ['checkInCode', 'a check-in code'],
    ]
    for (const [field, label] of required) if (!String(details[field] || '').trim()) throw new Error(`Before publishing, add ${label}.`)
    if (details.poster && !details.posterAlt.trim()) throw new Error('Add an image description for the poster.')
    if (details.video && !details.captions) throw new Error('Add a captions file for the event video, or remove the video.')
  }
}

function normalized(details: EventDetails): EventDetails {
  // Copy an explicit allowlist: a form cannot smuggle in an owner, ID or status.
  return {
    title: details.title.trim(), category: details.category, summary: details.summary.trim(), description: details.description.trim(),
    firstMinutes: details.firstMinutes.trim(), preparation: details.preparation.trim(), accessibility: details.accessibility.trim(),
    eligibility: details.eligibility.trim(), language: details.language.trim(), beginnerFriendly: Boolean(details.beginnerFriendly),
    startAt: details.startAt, endAt: details.endAt, venue: details.venue.trim(), meetingPoint: details.meetingPoint.trim(),
    cost: details.cost, capacity: details.capacity, screening: Boolean(details.screening), checkInCode: details.checkInCode.trim(),
    poster: details.poster.trim(), posterAlt: details.posterAlt.trim(), video: details.video?.trim() || undefined,
    captions: details.captions?.trim() || undefined, serviceStatus: details.serviceStatus,
  }
}

function recipients(data: DemoData, eventId: string) {
  return new Set([
    ...data.registrations.filter(item => item.eventId === eventId && activeStatuses.has(item.status)).map(item => item.personId),
    ...data.attendance.filter(item => item.eventId === eventId && item.status !== 'corrected').map(item => item.personId),
  ])
}

function notify(data: DemoData, personIds: Set<string>, eventId: string, title: string, body: string, now: string) {
  for (const personId of personIds) {
    data.notices.push({ id: newId(), personId, eventId, kind: 'update', title, body, createdAt: now, href: `/events/${eventId}` })
  }
}

/** Create a draft or edit a future session. Publication is an explicit separate action. */
export function saveEvent(data: DemoData, actorId: string, details: EventDetails, now: string, eventId?: string) {
  const organiserId = requireHost(data, actorId)
  const existing = eventId ? hostEvent(data, actorId, eventId) : undefined
  if (existing && (existing.status === 'cancelled' || Date.parse(existing.startAt) <= Date.parse(now))) {
    throw new Error('Started and cancelled sessions are locked. Create a new session or use attendance corrections.')
  }
  const clean = normalized(details)
  validateEvent(clean, existing?.status === 'published')
  if (Date.parse(clean.startAt) <= Date.parse(now)) throw new Error('Choose a future start time for this session.')
  if (existing) {
    const registrations = data.registrations.filter(item => item.eventId === existing.id)
    const held = registrations.filter(item => item.status === 'confirmed' || (item.status === 'offered' && Date.parse(item.offeredUntil || '') > Date.parse(now))).length
    if (clean.capacity < held) throw new Error(`Capacity cannot be lower than the ${held} confirmed or offered places.`)
    if (clean.screening !== existing.screening && registrations.some(item => activeStatuses.has(item.status))) {
      throw new Error('The booking method is locked while this session has active registrations.')
    }
    if (data.attendance.some(item => item.eventId === existing.id) && (clean.startAt !== existing.startAt || clean.endAt !== existing.endAt || clean.category !== existing.category)) {
      throw new Error('Attendance already exists. Its date and category cannot be changed by editing the listing.')
    }
    const practicalChange = attendeeFields.some(field => clean[field] !== existing[field])
    Object.assign(existing, clean)
    if (existing.status === 'published' && practicalChange) notify(data, recipients(data, existing.id), existing.id, `Details updated: ${existing.title}`, 'The host updated this session. Check the time, venue, cost and preparation before attending. Re-download any external calendar file if needed.', now)
    return existing.id
  }
  const event: CampusEvent = { ...clean, id: newId(), organiserId, status: 'draft' }
  data.events.push(event)
  return event.id
}

export function publishEvent(data: DemoData, actorId: string, eventId: string, now: string) {
  const event = hostEvent(data, actorId, eventId)
  if (event.status === 'cancelled') throw new Error('A cancelled session cannot be republished. Create a new session instead.')
  if (event.status === 'published') return event.id
  validateEvent(event, true)
  if (Date.parse(event.startAt) <= Date.parse(now)) throw new Error('Set a future start time before publishing.')
  event.status = 'published'
  return event.id
}

export function cancelEvent(data: DemoData, actorId: string, eventId: string, reason: string, now: string) {
  const event = hostEvent(data, actorId, eventId)
  if (event.status === 'cancelled') return
  if (Date.parse(event.startAt) <= Date.parse(now)) throw new Error('A started session cannot be cancelled here. Review attendance records or send an update.')
  const explanation = reason.trim()
  if (explanation.length < 5 || explanation.length > 500) throw new Error('Give a cancellation reason between 5 and 500 characters.')
  const audience = recipients(data, eventId)
  for (const plan of data.sharedPlans.filter(item => item.eventId === eventId && ['pending', 'accepted'].includes(item.status))) {
    audience.add(plan.creatorId)
    audience.add(plan.partnerId)
  }
  event.status = 'cancelled'
  event.cancelReason = explanation
  // Close the whole session's plans before the booking command runs, so nobody
  // receives the individual-release message that their own booking is unchanged.
  for (const plan of data.sharedPlans.filter(item => item.eventId === eventId && item.status !== 'declined')) plan.status = 'cancelled'
  data.arrivalPlans = data.arrivalPlans.filter(plan => plan.eventId !== eventId)
  const noticesBefore = data.notices.length
  refreshOffers(data, now)
  for (const notice of data.notices.slice(noticesBefore).filter(item => item.eventId === eventId && item.kind === 'update')) audience.delete(notice.personId)
  notify(data, audience, eventId, `Session cancelled: ${event.title}`, `${explanation} This session will not take place. Remove any previously imported calendar entry separately.`, now)
}

/** Copies the listing only: each recurrence has its own ID, roster and publication decision. */
export function repeatEvent(data: DemoData, actorId: string, eventId: string, firstStartAt: string, count: number, intervalDays: number, now: string) {
  const source = hostEvent(data, actorId, eventId)
  if (!validInstant(firstStartAt) || Date.parse(firstStartAt) <= Date.parse(now)) throw new Error('Choose a future date for the first new session.')
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new Error('Create between 1 and 12 sessions at a time.')
  if (![7, 14, 28].includes(intervalDays)) throw new Error('Choose a repeat interval of 1, 2 or 4 weeks.')
  const duration = Date.parse(source.endAt) - Date.parse(source.startAt)
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Fix the original session duration before repeating it.')
  const sessions: CampusEvent[] = []
  for (let index = 0; index < count; index++) {
    const startAt = addDays(firstStartAt, index * intervalDays)
    if (data.events.some(item => item.status !== 'cancelled' && (item.id === (source.repeatOf || source.id) || item.repeatOf === (source.repeatOf || source.id)) && item.startAt === startAt)) {
      throw new Error('A session in this series already uses one of those start times. Choose another date.')
    }
    const copy: CampusEvent = {
      ...normalized(source), id: newId(), organiserId: source.organiserId, status: 'draft', repeatOf: source.repeatOf || source.id,
      startAt, endAt: new Date(Date.parse(startAt) + duration).toISOString(), checkInCode: `SQ-${newId().slice(0, 8).toUpperCase()}`,
    }
    validateEvent(copy)
    sessions.push(copy)
  }
  data.events.push(...sessions)
  return sessions.map(item => item.id)
}

export function sendEventUpdate(data: DemoData, actorId: string, eventId: string, message: string, now: string) {
  const event = hostEvent(data, actorId, eventId)
  const body = message.trim()
  if (!body || body.length > 1000) throw new Error('Write an update between 1 and 1,000 characters.')
  if (event.status === 'draft') throw new Error('Publish the session before sending an update.')
  const audience = recipients(data, eventId)
  // Cancellation closes registrations, but the host can still clarify the cancelled session.
  if (event.status === 'cancelled') for (const row of data.registrations.filter(item => item.eventId === eventId)) audience.add(row.personId)
  if (!audience.size) throw new Error('There are no participants to notify for this session yet.')
  notify(data, audience, eventId, `From your host: ${event.title}`, body, now)
  return audience.size
}

export function emptyEvent(now: string): EventDetails {
  return {
    title: '', category: 'Arts', summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '',
    language: 'English', beginnerFriendly: true, startAt: addDays(now, 7), endAt: new Date(Date.parse(addDays(now, 7)) + 3600000).toISOString(),
    venue: '', meetingPoint: '', cost: 0, capacity: 20, screening: false, checkInCode: `SQ-${newId().slice(0, 8).toUpperCase()}`,
    poster: '', posterAlt: '', serviceStatus: 'not-applicable',
  }
}
