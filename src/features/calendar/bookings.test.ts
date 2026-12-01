import { describe, expect, it } from 'vitest'
import { defaultPreferences, type CampusEvent, type DemoData, type Registration } from '@/domain/model'
import { acceptOffer, cancelRegistration, decideRequest, register } from '@/features/booking/commands'
import { myBookings } from './bookings'

const student = 'student'
const otherStudent = 'other-student'
const host = 'host'
const now = '2026-09-13T15:30:00.000Z'
const startAt = '2026-09-13T16:30:00.000Z'
const endAt = '2026-09-13T17:30:00.000Z'

function event(id: string, overrides: Partial<CampusEvent> = {}): CampusEvent {
  return {
    id, title: id, category: 'Arts', organiserId: 'club', summary: '', description: '',
    firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English', beginnerFriendly: true,
    startAt, endAt, venue: 'Campus Hall', meetingPoint: '', cost: 0, capacity: 10, screening: false,
    checkInCode: '1234', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
    ...overrides,
  }
}

function registration(eventId: string, status: Registration['status'] = 'confirmed', overrides: Partial<Registration> = {}): Registration {
  return { id: `${eventId}-${status}`, personId: student, eventId, status, createdAt: now, updatedAt: now, ...overrides }
}

function fixture(events: CampusEvent[], registrations: Registration[], saves: DemoData['saves'] = []): DemoData {
  return {
    version: 1, activePersonId: otherStudent, clock: { at: now, changedAt: 0, frozen: true },
    people: [student, otherStudent, host].map((id) => ({
      id, name: id, initials: 'S', colour: '#336699', bio: '', preferences: defaultPreferences(),
      role: id === host ? 'organiser' : 'student', ...(id === host ? { organiserId: 'club' } : {}),
    })),
    organisers: [{ id: 'club', name: 'Campus Club', bio: '', contact: '', verified: true }],
    events, registrations, saves, attendance: [], signals: [], friendships: [], invites: [],
    sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
  }
}

function justBefore(at: string) {
  return new Date(Date.parse(at) - 1).toISOString()
}

describe('myBookings', () => {
  it('uses the selected person’s first registration and excludes saved-only events and drafts', () => {
    const booked = event('booked-and-saved')
    const data = fixture(
      [booked, event('saved-only'), event('draft', { status: 'draft' }), event('other-student-only'), event('unrelated')],
      [
        registration(booked.id, 'requested', { personId: otherStudent }), registration(booked.id),
        registration(booked.id, 'declined'), registration('draft'), registration('missing-event'),
        registration('other-student-only', 'confirmed', { personId: otherStudent }),
      ],
      ['saved-only', booked.id].map((eventId) => ({ eventId, personId: student, at: now })),
    )

    expect(myBookings(data, student, now)).toEqual({
      confirmed: [{ event: booked, status: 'confirmed' }], pending: [], closed: [],
    })
  })

  it('orders confirmed bookings by start then title, including ongoing sessions', () => {
    const ongoing = event('ongoing', { title: 'Zither', startAt: '2026-09-13T15:00:00.000Z' })
    const alpha = event('z-first-title', { title: 'Alpha' })
    const beta = event('a-second-title', { title: 'Beta' })
    const later = event('later', { title: 'Afterparty', startAt: '2026-09-13T17:00:00.000Z' })
    const events = [later, beta, ongoing, alpha]

    expect(myBookings({ events, registrations: events.map(({ id }) => registration(id)) }, student, now).confirmed)
      .toEqual([ongoing, alpha, beta, later].map((event) => ({ event, status: 'confirmed' })))
  })

  it('moves a confirmed booking to closed at the exact event end', () => {
    const booked = event('booked')
    const data = { events: [booked], registrations: [registration(booked.id)] }

    expect(myBookings(data, student, justBefore(endAt))).toEqual({
      confirmed: [{ event: booked, status: 'confirmed' }], pending: [], closed: [],
    })
    expect(myBookings(data, student, endAt)).toEqual({
      confirmed: [], pending: [], closed: [{ event: booked, status: 'ended' }],
    })
  })

  it('sorts live offers by deadline before requests and waitlist entries sorted by event start', () => {
    const earlyRequest = event('early-request', { startAt: '2026-09-13T16:00:00.000Z' })
    const waitlisted = event('waitlisted')
    const lateRequest = event('late-request', { startAt: '2026-09-13T17:00:00.000Z' })
    const urgentOffer = event('urgent-offer', { startAt: '2026-09-13T17:00:00.000Z' })
    const otherOffer = event('other-offer')
    const earlyDeadline = '2026-09-13T15:45:00.000Z'
    const lateDeadline = '2026-09-13T16:15:00.000Z'
    const events = [lateRequest, otherOffer, waitlisted, urgentOffer, earlyRequest]
    const registrations = [
      registration(lateRequest.id, 'requested'), registration(otherOffer.id, 'offered', { offeredUntil: lateDeadline }),
      registration(waitlisted.id, 'waitlisted'), registration(urgentOffer.id, 'offered', { offeredUntil: earlyDeadline }),
      registration(earlyRequest.id, 'requested'),
    ]

    expect(myBookings({ events, registrations }, student, now)).toEqual({
      confirmed: [], closed: [], pending: [
        { event: urgentOffer, status: 'offered', deadline: earlyDeadline },
        { event: otherOffer, status: 'offered', deadline: lateDeadline },
        { event: earlyRequest, status: 'requested' },
        { event: waitlisted, status: 'waitlisted' },
        { event: lateRequest, status: 'requested' },
      ],
    })
  })

  it.each([
    { boundary: 'the stored deadline', offeredUntil: '2026-09-13T16:00:00.000Z', deadline: '2026-09-13T16:00:00.000Z' },
    { boundary: 'the event start', offeredUntil: '2026-09-13T17:00:00.000Z', deadline: startAt },
  ])('expires a seat offer at $boundary, not a millisecond sooner', ({ offeredUntil, deadline }) => {
    const offered = event('offered')
    const data = { events: [offered], registrations: [registration(offered.id, 'offered', { offeredUntil })] }

    expect(myBookings(data, student, justBefore(deadline))).toEqual({
      confirmed: [], pending: [{ event: offered, status: 'offered', deadline }], closed: [],
    })
    expect(myBookings(data, student, deadline)).toMatchObject({
      confirmed: [], pending: [], closed: [{ event: offered, status: 'offer-expired' }],
    })
  })

  it.each([
    { status: 'requested', closedStatus: 'request-closed' },
    { status: 'waitlisted', closedStatus: 'waitlist-closed' },
  ] as const)('closes $status at the exact event start', ({ status, closedStatus }) => {
    const workshop = event('workshop')
    const data = { events: [workshop], registrations: [registration(workshop.id, status)] }

    expect(myBookings(data, student, justBefore(startAt))).toEqual({
      confirmed: [], pending: [{ event: workshop, status }], closed: [],
    })
    expect(myBookings(data, student, startAt)).toEqual({
      confirmed: [], pending: [], closed: [{ event: workshop, status: closedStatus }],
    })
  })

  it('distinguishes a cancelled session, a released registration, and a declined request', () => {
    const cancelledEvent = event('host-cancelled', { status: 'cancelled' })
    const released = event('released')
    const declined = event('declined')
    const events = [cancelledEvent, released, declined]
    const registrations = [registration(cancelledEvent.id, 'declined'), registration(released.id, 'cancelled'), registration(declined.id, 'declined')]
    const { confirmed, pending, closed } = myBookings({ events, registrations }, student, now)

    expect(confirmed).toEqual([])
    expect(pending).toEqual([])
    expect(closed).toHaveLength(3)
    expect(closed).toEqual(expect.arrayContaining([
      { event: cancelledEvent, status: 'event-cancelled' },
      { event: released, status: 'cancelled' },
      { event: declined, status: 'not-booked' },
    ]))
  })

  it('shows one booking as a request is waitlisted, offered a place, and accepted', () => {
    const workshop = event('workshop', { screening: true, capacity: 1 })
    const data = fixture([workshop], [registration(workshop.id, 'confirmed', { personId: otherStudent })])
    const bookings = () => myBookings(data, student, now)

    register(data, student, workshop.id, now)
    expect(bookings()).toEqual({ confirmed: [], pending: [{ event: workshop, status: 'requested' }], closed: [] })

    decideRequest(data, host, student, workshop.id, true, now)
    expect(bookings()).toEqual({ confirmed: [], pending: [{ event: workshop, status: 'waitlisted' }], closed: [] })

    cancelRegistration(data, otherStudent, workshop.id, now)
    expect(bookings()).toEqual({ confirmed: [], pending: [{ event: workshop, status: 'offered', deadline: startAt }], closed: [] })

    acceptOffer(data, student, workshop.id, now)
    expect(bookings()).toEqual({ confirmed: [{ event: workshop, status: 'confirmed' }], pending: [], closed: [] })
  })
})
