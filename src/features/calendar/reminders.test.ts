import { describe, expect, it } from 'vitest'
import { defaultPreferences, type DemoData, type RegistrationStatus } from '@/domain/model'
import { currentTime, sgTime } from '@/domain/time'
import { needsInboxSync, syncInbox } from './inboxSync'
import { hasDueReminders, syncReminders } from './reminders'

// Match the shared demo clock's initial ISO without depending on seed data.
const dueAt = '2026-11-12T02:00:00.000Z'
const startAt = '2026-11-12T02:30:00.000Z'

function registeredData(at = dueAt): DemoData {
  const personId = 'mina'
  const eventId = 'print-workshop'
  const organiserId = 'arts-club'
  const bookedAt = '2026-11-11T02:00:00.000Z'

  return {
    version: 1,
    activePersonId: personId,
    clock: { at, changedAt: 0, frozen: true },
    people: [{
      id: personId, name: 'Mina', initials: 'M', colour: '#225588', bio: '', role: 'student',
      preferences: { ...defaultPreferences(), reminders: true, reminderMinutes: 30 },
    }],
    organisers: [{ id: organiserId, name: 'Arts Club', bio: '', contact: '', verified: true }],
    events: [{
      id: eventId, organiserId, title: 'Print workshop', category: 'Arts', status: 'published',
      startAt, endAt: '2026-11-12T03:30:00.000Z', venue: 'Arts Studio',
      summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '',
      language: 'English', beginnerFriendly: true, meetingPoint: '', cost: 0, capacity: 10, screening: false,
      checkInCode: 'PRINT', poster: '', posterAlt: '', serviceStatus: 'not-applicable',
    }],
    registrations: [{ id: 'booking', personId, eventId, status: 'confirmed', createdAt: bookedAt, updatedAt: bookedAt }],
    attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [],
    arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
  }
}

function expectNoReminders(data: DemoData) {
  const now = currentTime(data.clock)
  expect(hasDueReminders(data, now)).toBe(false)
  expect(syncReminders(data, now)).toBe(0)
  expect(data.notices).toEqual([])
}

const nonConfirmedStatuses: RegistrationStatus[] = ['requested', 'waitlisted', 'offered', 'declined', 'cancelled']

describe('inbox synchronization', () => {
  it('expires a held offer and only offers, rather than registering, the next student', () => {
    const data = registeredData()
    data.events[0].capacity = 1
    data.registrations[0].status = 'offered'
    data.registrations[0].offeredUntil = dueAt
    data.people.push({ ...data.people[0], id: 'ian' })
    data.registrations.push({ ...data.registrations[0], id: 'next-booking', personId: 'ian', status: 'waitlisted', offeredUntil: undefined })
    expect(needsInboxSync(data, dueAt)).toBe(true)
    syncInbox(data, dueAt)
    expect(data.registrations.map(({ status }) => status)).toEqual(['declined', 'offered'])
    expect(data.notices.map(({ personId, kind }) => [personId, kind])).toEqual([['mina', 'booking'], ['ian', 'booking']])
    expect(needsInboxSync(data, dueAt)).toBe(false)
  })

  it('updates a cancelled reservation before delivering any reminder', () => {
    const data = registeredData()
    data.events[0].status = 'cancelled'
    expect(needsInboxSync(data, dueAt)).toBe(true)
    syncInbox(data, dueAt)
    expect(data.registrations[0].status).toBe('cancelled')
    expect(data.notices.map(({ kind }) => kind)).toEqual(['update'])
    expect(needsInboxSync(data, dueAt)).toBe(false)
  })
})

describe('event reminders', () => {
  it.each([
    { boundary: 'one millisecond before the reminder is due', at: '2026-11-12T01:59:59.999Z' },
    { boundary: 'exactly at the event start', at: startAt },
    { boundary: 'one millisecond after the event start', at: '2026-11-12T02:30:00.001Z' },
  ])('does not send $boundary', ({ at }) => {
    expectNoReminders(registeredData(at))
  })

  it('detects a reminder at the exact due time without mutating data, then writes the event notice', () => {
    const data = registeredData(dueAt)
    const before = structuredClone(data)
    const now = currentTime(data.clock)

    expect(hasDueReminders(data, now)).toBe(true)
    expect(data).toEqual(before)
    expect(syncReminders(data, now)).toBe(1)
    expect(data.notices).toEqual([{
      id: expect.any(String),
      personId: 'mina',
      eventId: 'print-workshop',
      kind: 'reminder',
      title: 'Coming up: Print workshop',
      body: `Starts at ${sgTime(startAt)} at Arts Studio.`,
      createdAt: dueAt,
      href: '/events/print-workshop',
    }])
  })

  it('still sends one millisecond before the event start', () => {
    const data = registeredData('2026-11-12T02:29:59.999Z')
    const now = currentTime(data.clock)

    expect(hasDueReminders(data, now)).toBe(true)
    expect(syncReminders(data, now)).toBe(1)
    expect(data.notices).toHaveLength(1)
  })

  it('does not send when reminders are disabled', () => {
    const data = registeredData()
    data.people[0].preferences.reminders = false
    expectNoReminders(data)
  })

  it.each(nonConfirmedStatuses)('does not send for a %s registration', (status) => {
    const data = registeredData()
    data.registrations[0].status = status
    expectNoReminders(data)
  })

  it.each(['cancelled', 'draft'] as const)('does not send for a %s event', (status) => {
    const data = registeredData()
    data.events[0].status = status
    expectNoReminders(data)
  })

  it('does not send again on a later refresh for the same start time', () => {
    const data = registeredData()
    expect(syncReminders(data, currentTime(data.clock))).toBe(1)
    const notices = structuredClone(data.notices)

    data.clock.at = '2026-11-12T02:15:00.000Z'
    const now = currentTime(data.clock)
    expect(hasDueReminders(data, now)).toBe(false)
    expect(syncReminders(data, now)).toBe(0)
    expect(data.notices).toEqual(notices)
  })

  it('sends a distinct reminder only after the rescheduled start enters its reminder window', () => {
    const data = registeredData()
    expect(syncReminders(data, currentTime(data.clock))).toBe(1)
    const original = structuredClone(data.notices[0])

    const newStartAt = '2026-11-12T04:30:00.000Z'
    data.events[0].startAt = newStartAt
    data.events[0].endAt = '2026-11-12T05:30:00.000Z'
    data.clock.at = '2026-11-12T03:59:59.999Z'
    expect(hasDueReminders(data, currentTime(data.clock))).toBe(false)
    expect(syncReminders(data, currentTime(data.clock))).toBe(0)

    data.clock.at = '2026-11-12T04:00:00.000Z'
    const now = currentTime(data.clock)
    expect(hasDueReminders(data, now)).toBe(true)
    expect(syncReminders(data, now)).toBe(1)
    expect(data.notices).toHaveLength(2)
    expect(data.notices[0]).toEqual(original)
    expect(data.notices[1].id).not.toBe(original.id)
    expect(data.notices[1]).toMatchObject({
      body: `Starts at ${sgTime(newStartAt)} at Arts Studio.`,
      createdAt: '2026-11-12T04:00:00.000Z',
    })
  })
})
