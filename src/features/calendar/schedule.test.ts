import { describe, expect, it } from 'vitest'
import { defaultPreferences, type Attendance, type CampusEvent, type DemoData, type Registration } from '@/domain/model'
import { addDays, currentTime, fromSgInput } from '@/domain/time'
import {
  calendarDateKey, calendarEntries, calendarMonthDays, entriesOnDay, removeArrivalPlan, saveArrivalPlan, shiftCalendarMonth, statusLabel,
} from './schedule'

const student = 'student'
const otherStudent = 'other-student'
const clockAt = '2026-09-13T15:30:00.000Z'

function event(id: string, overrides: Partial<CampusEvent> = {}): CampusEvent {
  return {
    id, title: id, category: 'Arts', organiserId: 'club', summary: '', description: '',
    firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English', beginnerFriendly: true,
    startAt: '2026-09-13T16:30:00.000Z', endAt: '2026-09-13T17:30:00.000Z',
    venue: 'Campus Hall', meetingPoint: '', cost: 0, capacity: 10, screening: false,
    checkInCode: '1234', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
    ...overrides,
  }
}

function registration(eventId: string, status: Registration['status'] = 'confirmed', personId = student): Registration {
  return { id: `${personId}-${eventId}`, personId, eventId, status, createdAt: clockAt, updatedAt: clockAt }
}

function save(eventId: string, personId = student): DemoData['saves'][number] {
  return { personId, eventId, at: clockAt }
}

function pastEvent(id: string, overrides: Partial<CampusEvent> = {}): CampusEvent {
  return event(id, { startAt: '2026-09-13T13:30:00.000Z', endAt: '2026-09-13T14:30:00.000Z', ...overrides })
}

function attendance(eventId: string, status: Attendance['status'], updatedAt = clockAt, personId = student): Attendance {
  return {
    id: `${personId}-${eventId}-${status}`, personId, eventId, status, occurredAt: '2026-09-13T13:45:00.000Z',
    organiserId: 'club', category: 'Arts', updatedAt, audit: [],
  }
}

function fixture(overrides: Partial<Pick<DemoData, 'events' | 'registrations' | 'attendance' | 'saves' | 'arrivalPlans'>>): DemoData {
  return {
    version: 1, activePersonId: student, clock: { at: clockAt, changedAt: 0, frozen: true },
    people: [student, otherStudent].map((id) => ({
      id, name: id, initials: 'S', colour: '#336699', bio: '', role: 'student', preferences: defaultPreferences(),
    })),
    organisers: [{ id: 'club', name: 'Campus Club', bio: '', contact: '', verified: true }],
    events: [], registrations: [], attendance: [], saves: [], signals: [], friendships: [], invites: [],
    sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
    ...overrides,
  }
}

describe('calendarEntries', () => {
  it('keeps the saved flag independent of registration labels and excludes drafts and unrelated events', () => {
    const data = fixture({
      events: [event('saved-only'), event('registered'), event('registered-and-saved'), event('waitlisted'),
        event('draft', { status: 'draft' }), event('other-student-only'), event('unrelated')],
      registrations: [registration('registered'), registration('registered-and-saved'), registration('waitlisted', 'waitlisted'),
        registration('draft'), registration('other-student-only', 'confirmed', otherStudent)],
      saves: [save('saved-only'), save('registered-and-saved'), save('waitlisted'), save('draft'), save('other-student-only', otherStudent)],
    })

    const entries = calendarEntries(data, student)
    expect(entries).toHaveLength(4)
    const labels = Object.fromEntries(entries.map(({ event, status, saved }) => [event.id, { label: statusLabel[status], saved }]))
    expect(labels).toEqual({
      'saved-only': { label: 'Saved', saved: true },
      registered: { label: 'Registered', saved: false },
      'registered-and-saved': { label: 'Registered', saved: true },
      waitlisted: { label: 'Waitlisted', saved: true },
    })
  })

  it('does not restore an unsaved, previously declined application when the host cancels', () => {
    const data = fixture({
      events: [event('declined', { status: 'cancelled' }), event('declined-and-saved', { status: 'cancelled' })],
      registrations: [registration('declined', 'declined'), registration('declined-and-saved', 'declined')],
      saves: [save('declined-and-saved')],
    })
    expect(calendarEntries(data, student).map(({ event, status }) => [event.id, status])).toEqual([['declined-and-saved', 'cancelled']])
  })

  it('shows verified attendance without a booking or save but excludes drafts and other students’ attendance', () => {
    const data = fixture({
      events: [pastEvent('verified'), pastEvent('draft', { status: 'draft' }), pastEvent('other-student-only')],
      attendance: [
        attendance('verified', 'confirmed'), attendance('draft', 'confirmed'),
        attendance('other-student-only', 'confirmed', clockAt, otherStudent),
      ],
    })

    expect(calendarEntries(data, student).map(({ event, status, saved }) => [event.id, status, statusLabel[status], saved]))
      .toEqual([['verified', 'attended', 'Attended', false]])
  })

  it('uses the latest matching attendance record and distinguishes corrected from pending check-ins', () => {
    const data = fixture({
      events: [pastEvent('corrected'), pastEvent('pending')],
      registrations: [registration('corrected'), registration('pending')],
      attendance: [
        attendance('corrected', 'corrected', '2026-09-13T15:15:00.000Z'),
        attendance('corrected', 'confirmed', '2026-09-13T15:20:00.000Z', otherStudent),
        attendance('pending', 'pending', '2026-09-13T15:10:00.000Z'),
        attendance('corrected', 'confirmed', '2026-09-13T14:00:00.000Z'),
      ],
    })

    const statuses = Object.fromEntries(calendarEntries(data, student).map(({ event, status }) => [event.id, [status, statusLabel[status]]]))
    expect(statuses).toEqual({
      corrected: ['attendance-corrected', 'Attendance corrected'],
      pending: ['attendance-pending', 'Check-in pending'],
    })
  })

  it('keeps ended registrations and saves as plain past events without active conflicts', () => {
    const data = fixture({
      events: [pastEvent('registered', { endAt: clockAt }), pastEvent('overlap'), pastEvent('saved')],
      registrations: [registration('registered'), registration('overlap')],
      saves: [save('saved')],
    })

    const history = Object.fromEntries(calendarEntries(data, student).map(({ event, status, conflicts }) => [
      event.id, { status, label: statusLabel[status], conflicts },
    ]))
    expect(history).toEqual({
      registered: { status: 'past', label: 'Past event', conflicts: [] },
      overlap: { status: 'past', label: 'Past event', conflicts: [] },
      saved: { status: 'past', label: 'Past event', conflicts: [] },
    })
  })

  it('keeps a cancelled event cancelled despite verified attendance', () => {
    const data = fixture({
      events: [pastEvent('cancelled', { status: 'cancelled' })],
      registrations: [registration('cancelled')],
      attendance: [attendance('cancelled', 'confirmed')],
    })

    expect(calendarEntries(data, student)).toMatchObject([{ event: { id: 'cancelled' }, status: 'cancelled', conflicts: [] }])
  })

  it('does not mark a host-confirmed check-in as attended before the event starts', () => {
    const workshop = event('workshop')
    const data = fixture({
      events: [workshop], registrations: [registration(workshop.id)], attendance: [attendance(workshop.id, 'confirmed')],
    })

    expect(calendarEntries(data, student)).toMatchObject([{ status: 'confirmed' }])
    expect(calendarEntries(data, student, workshop.endAt)).toMatchObject([{ status: 'attended' }])
  })

  it('flags overlaps only between active confirmed reservations and not at an abutting edge', () => {
    const data = fixture({
      events: [
        event('first', { startAt: '2026-09-13T16:00:00.000Z', endAt: '2026-09-13T17:00:00.000Z' }),
        event('overlapping', { endAt: '2026-09-13T17:00:00.000Z' }),
        event('abutting', { startAt: '2026-09-13T17:00:00.000Z', endAt: '2026-09-13T18:00:00.000Z' }),
        event('saved'), event('waitlisted'), event('offered'), event('requested'), event('cancelled-registration'),
        event('cancelled-event', { status: 'cancelled' }),
      ],
      registrations: [registration('first'), registration('overlapping'), registration('abutting'), registration('cancelled-event'),
        registration('waitlisted', 'waitlisted'), registration('offered', 'offered'), registration('requested', 'requested'),
        registration('cancelled-registration', 'cancelled')],
      saves: [save('saved'), save('cancelled-registration')],
    })

    const conflicts = Object.fromEntries(calendarEntries(data, student).map(({ event, conflicts }) => [event.id, conflicts.map(({ id }) => id)]))
    expect(conflicts).toEqual({
      first: ['overlapping'], overlapping: ['first'], abutting: [], saved: [], waitlisted: [], offered: [], requested: [],
      'cancelled-registration': [], 'cancelled-event': [],
    })
  })
})

describe('Singapore calendar dates', () => {
  it('changes date keys at Singapore midnight, including the local year rollover', () => {
    expect(calendarDateKey('2026-12-31T15:59:59.999Z')).toBe('2026-12-31')
    expect(calendarDateKey('2026-12-31T16:00:00.000Z')).toBe('2027-01-01')
    expect(calendarDateKey('2027-01-01T00:00:00+08:00')).toBe('2027-01-01')
  })

  it.each([
    { month: '2027-02', at: '2027-01-31T16:00:00.000Z', firstMonday: '2027-02-01', weeks: 4 },
    { month: '2026-09', at: '2026-09-15T04:00:00.000Z', firstMonday: '2026-08-31', weeks: 5 },
    { month: '2026-08', at: '2026-08-15T04:00:00.000Z', firstMonday: '2026-07-27', weeks: 6 },
  ])('builds $weeks complete Monday–Sunday weeks for $month', ({ month, at, firstMonday, weeks }) => {
    const expected = Array.from({ length: weeks * 7 }, (_, offset) => {
      const key = addDays(firstMonday, offset).slice(0, 10)
      return { key, at: fromSgInput(`${key}T00:00`), inMonth: key.startsWith(`${month}-`) }
    })

    expect(calendarMonthDays(at)).toEqual(expected)
  })

  it.each([
    { at: '2024-01-30T16:00:00.000Z', amount: 1, date: '2024-02-29' },
    { at: '2026-03-31T05:00:00.000Z', amount: -1, date: '2026-02-28' },
    { at: '2026-12-31T09:00:00.000Z', amount: 1, date: '2027-01-31' },
    { at: '2027-03-08T16:00:00.000Z', amount: -3, date: '2026-12-09' },
  ])('shifts $at by $amount months to $date at Singapore midnight', ({ at, amount, date }) => {
    expect(shiftCalendarMonth(at, amount)).toBe(fromSgInput(`${date}T00:00`))
  })
})

describe('entriesOnDay', () => {
  it('splits days at Singapore midnight and includes a crossing event on both days', () => {
    const events = [
      event('ending-at-midnight', { startAt: '2026-09-13T15:30:00.000Z', endAt: '2026-09-13T16:00:00.000Z' }),
      event('crossing-midnight', { startAt: '2026-09-13T15:50:00.000Z', endAt: '2026-09-13T16:10:00.000Z' }),
      event('starting-at-midnight', { startAt: '2026-09-13T16:00:00.000Z', endAt: '2026-09-13T16:30:00.000Z' }),
    ]
    const entries = calendarEntries(fixture({ events, saves: events.map(({ id }) => save(id)) }), student)

    expect(entriesOnDay(entries, fromSgInput('2026-09-13T00:00')).map(({ event }) => event.id))
      .toEqual(['ending-at-midnight', 'crossing-midnight'])
    expect(entriesOnDay(entries, fromSgInput('2026-09-14T00:00')).map(({ event }) => event.id))
      .toEqual(['crossing-midnight', 'starting-at-midnight'])
    expect(entriesOnDay(entries, '2026-09-13T16:15:00.000Z').map(({ event }) => event.id))
      .toEqual(['crossing-midnight', 'starting-at-midnight'])
  })
})

describe('arrival plans', () => {
  it.each([
    { scenario: 'the reservation is waitlisted', events: [event('workshop')], booking: registration('workshop', 'waitlisted') },
    { scenario: 'the reservation belongs to someone else', events: [event('workshop')], booking: registration('workshop', 'confirmed', otherStudent) },
    { scenario: 'the event was cancelled', events: [event('workshop', { status: 'cancelled' })], booking: registration('workshop') },
    { scenario: 'the event has started', events: [event('workshop', { startAt: clockAt })], booking: registration('workshop') },
  ])('rejects a plan when $scenario', ({ events, booking }) => {
    const data = fixture({ events, registrations: [booking] })

    expect(() => saveArrivalPlan(data, student, 'workshop', currentTime(data.clock), '2026-09-13T23:30', 'Campus Gate'))
      .toThrow('Arrival planning is available for upcoming registered events.')
    expect(data.arrivalPlans).toEqual([])
  })

  it.each([
    { scenario: 'an invalid Singapore date', leave: '2026-09-31T00:00', origin: 'Campus Gate', error: 'Enter a valid date and time.' },
    { scenario: 'before now', leave: '2026-09-13T23:29', origin: 'Campus Gate', error: 'Choose a departure time between now and the event start.' },
    { scenario: 'after the event starts', leave: '2026-09-14T00:31', origin: 'Campus Gate', error: 'Choose a departure time between now and the event start.' },
    { scenario: 'a blank origin', leave: '2026-09-14T00:00', origin: ' \t ', error: 'Enter where you plan to leave from.' },
    { scenario: 'an origin over 120 characters', leave: '2026-09-14T00:00', origin: 'x'.repeat(121), error: 'Use 120 characters or fewer for the departure point.' },
  ])('rejects $scenario without saving a plan', ({ leave, origin, error }) => {
    const data = fixture({ events: [event('workshop')], registrations: [registration('workshop')] })

    expect(() => saveArrivalPlan(data, student, 'workshop', currentTime(data.clock), leave, origin)).toThrow(error)
    expect(data.arrivalPlans).toEqual([])
  })

  it('stores a trimmed origin and Singapore time as UTC, updating and removing only the matching plan', () => {
    const retained = [
      { personId: otherStudent, eventId: 'workshop', leaveAt: clockAt, from: 'Station' },
      { personId: student, eventId: 'another-workshop', leaveAt: clockAt, from: 'Courtyard' },
    ]
    const data = fixture({
      events: [event('workshop'), event('another-workshop')],
      registrations: [registration('workshop'), registration('workshop', 'confirmed', otherStudent), registration('another-workshop')],
      arrivalPlans: retained.map((plan) => ({ ...plan })),
    })
    const now = currentTime(data.clock)

    saveArrivalPlan(data, student, 'workshop', now, '2026-09-13T23:30', '  Campus Gate  ')
    expect(data.arrivalPlans).toEqual([...retained, { personId: student, eventId: 'workshop', leaveAt: now, from: 'Campus Gate' }])

    saveArrivalPlan(data, student, 'workshop', now, '2026-09-14T00:00', 'Library Lobby')
    saveArrivalPlan(data, student, 'workshop', now, '2026-09-14T00:30', 'Library Gate')
    expect(data.arrivalPlans).toEqual([
      ...retained, { personId: student, eventId: 'workshop', leaveAt: '2026-09-13T16:30:00.000Z', from: 'Library Gate' },
    ])

    removeArrivalPlan(data, student, 'workshop')
    expect(data.arrivalPlans).toEqual(retained)
    removeArrivalPlan(data, student, 'workshop')
    expect(data.arrivalPlans).toEqual(retained)
  })
})
