import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SideQuestDatabase } from '@/store/database'
import { defaultPreferences } from '@/domain/model'
import type { CampusEvent, DemoData } from '@/domain/model'
import { addHours, sgWeek } from '@/domain/time'
import { acceptOffer, cancelRegistration, checkIn, confirmAttendance, correctAttendance, decideRequest, declineOffer, getCapacity, getRegistration, getWaitlistPosition, refreshOffers, register } from './commands'
import { getOverlappingRegistrations } from './selectors'

const now = '2026-11-27T02:00:00.000Z'
const start = '2026-11-30T10:00:00.000Z'

function fixture(): DemoData {
  const event: CampusEvent = {
    id: 'event', title: 'First sketch walk', category: 'Arts', organiserId: 'club', summary: 'Draw together', description: 'Walk and draw.',
    firstMinutes: 'Meet the host.', preparation: 'Bring a pencil.', accessibility: 'Step-free meeting point.', eligibility: 'Open to all students.',
    language: 'English', beginnerFriendly: true, startAt: start, endAt: addHours(start, 2), venue: 'Campus green', meetingPoint: 'Beside the bench',
    cost: 0, capacity: 1, screening: false, checkInCode: 'SKETCH', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
  }
  return {
    version: 1, activePersonId: 'a', clock: { at: now, changedAt: 0, frozen: true },
    people: ['a', 'b', 'c', 'd', 'host', 'other-host'].map(id => ({ id, name: id, initials: id, colour: '#005B55', bio: '', role: id.includes('host') ? 'organiser' : 'student', organiserId: id === 'host' ? 'club' : id === 'other-host' ? 'another-club' : undefined, preferences: defaultPreferences() })),
    organisers: [{ id: 'club', name: 'Sketch club', bio: '', contact: 'host@example.test', verified: true }], events: [event],
    registrations: [], attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
  }
}

describe('reservation and capacity', () => {
  it('reserves once without treating saves or invitations as registration or attendance', () => {
    const data = fixture()
    data.saves.push({ personId: 'a', eventId: 'event', at: now })
    const registration = register(data, 'a', 'event', now)
    expect(registration.status).toBe('confirmed')
    expect(register(data, 'a', 'event', now)).toBe(registration)
    expect(data.registrations).toHaveLength(1)
    expect(data.notices).toHaveLength(1)
    expect(data.attendance).toHaveLength(0)
    expect(data.saves).toHaveLength(1)
  })

  it('does not overbook consecutive writes to the latest transaction draft', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    expect(register(data, 'b', 'event', now).status).toBe('waitlisted')
    expect(getCapacity(data, 'event', now)).toMatchObject({ confirmed: 1, offered: 0, available: 0 })
  })

  it('rejects unknown people, drafts, cancelled sessions and events already started', () => {
    const data = fixture()
    expect(() => register(data, 'missing', 'event', now)).toThrow('demo profile')
    data.events[0]!.status = 'draft'
    expect(() => register(data, 'a', 'event', now)).toThrow('not open')
    data.events[0]!.status = 'cancelled'
    expect(() => register(data, 'a', 'event', now)).toThrow('cancelled')
    data.events[0]!.status = 'published'
    expect(() => register(data, 'a', 'event', start)).toThrow('closed')
    expect(data.registrations).toHaveLength(0)
  })

  it('warns about overlapping confirmed places while allowing an informed choice', () => {
    const data = fixture()
    const other = { ...data.events[0]!, id: 'other', startAt: addHours(start, 1), endAt: addHours(start, 3) }
    data.events.push(other)
    register(data, 'a', 'event', now)
    expect(getOverlappingRegistrations(data, 'a', other).map(event => event.id)).toEqual(['event'])
    expect(register(data, 'a', 'other', now).status).toBe('confirmed')
  })
})

describe('waitlist offers', () => {
  it('holds a released place for the first student without silently registering them', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', addHours(now, 1))
    register(data, 'c', 'event', addHours(now, 2))
    expect(getWaitlistPosition(data, 'b', 'event')).toBe(1)
    cancelRegistration(data, 'a', 'event', addHours(now, 3))
    expect(getRegistration(data, 'b', 'event')?.status).toBe('offered')
    expect(getRegistration(data, 'b', 'event')?.offeredUntil).toBe(addHours(now, 27))
    expect(register(data, 'd', 'event', addHours(now, 4)).status).toBe('waitlisted')
    expect(getCapacity(data, 'event', addHours(now, 4))).toMatchObject({ confirmed: 0, offered: 1, available: 0 })
    expect(data.attendance).toHaveLength(0)
    expect(acceptOffer(data, 'b', 'event', addHours(now, 5)).status).toBe('confirmed')
    const count = data.notices.length
    acceptOffer(data, 'b', 'event', addHours(now, 5))
    expect(data.notices).toHaveLength(count)
  })

  it('passes declined and expired offers to the next student exactly once', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', addHours(now, 1))
    register(data, 'c', 'event', addHours(now, 2))
    register(data, 'd', 'event', addHours(now, 3))
    cancelRegistration(data, 'a', 'event', addHours(now, 4))
    declineOffer(data, 'b', 'event', addHours(now, 5))
    expect(getRegistration(data, 'c', 'event')?.status).toBe('offered')
    const expires = getRegistration(data, 'c', 'event')!.offeredUntil!
    expect(() => acceptOffer(data, 'c', 'event', expires)).toThrow('no longer available')
    refreshOffers(data, expires)
    expect(getRegistration(data, 'c', 'event')?.status).toBe('declined')
    expect(getRegistration(data, 'd', 'event')?.status).toBe('offered')
    const count = data.notices.length
    refreshOffers(data, expires)
    expect(data.notices).toHaveLength(count)
  })

  it('offers no later than the start time and does not issue offers after the event starts', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', now)
    cancelRegistration(data, 'a', 'event', addHours(start, -1))
    expect(getRegistration(data, 'b', 'event')!.offeredUntil).toBe(start)
    refreshOffers(data, start)
    expect(getRegistration(data, 'b', 'event')!.status).toBe('declined')
    expect(getCapacity(data, 'event', start).offered).toBe(0)
  })

  it('rejoining after cancellation goes to the back of the queue and retains one record', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', addHours(now, 1))
    register(data, 'c', 'event', addHours(now, 2))
    cancelRegistration(data, 'b', 'event', addHours(now, 3))
    register(data, 'b', 'event', addHours(now, 4))
    expect(getWaitlistPosition(data, 'b', 'event')).toBe(2)
    expect(data.registrations).toHaveLength(3)
  })

  it('does not allow an offer acceptance to overbook after a capacity reduction', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', now)
    cancelRegistration(data, 'a', 'event', now)
    data.events[0]!.capacity = 0
    expect(() => acceptOffer(data, 'b', 'event', now)).toThrow('changed the available places')
  })
})

describe('screening', () => {
  it('keeps requests separate from capacity and only the owning organiser can approve', () => {
    const data = fixture()
    data.events[0]!.screening = true
    expect(register(data, 'a', 'event', now).status).toBe('requested')
    expect(getCapacity(data, 'event', now).available).toBe(1)
    expect(() => decideRequest(data, 'b', 'a', 'event', true, now)).toThrow('Only this event')
    expect(() => decideRequest(data, 'other-host', 'a', 'event', true, now)).toThrow('Only this event')
    expect(decideRequest(data, 'host', 'a', 'event', true, now).status).toBe('confirmed')
    register(data, 'b', 'event', now)
    expect(decideRequest(data, 'host', 'b', 'event', true, now).status).toBe('waitlisted')
    cancelRegistration(data, 'a', 'event', now)
    expect(getRegistration(data, 'b', 'event')?.status).toBe('offered')
  })

  it('declining a screening request produces no place or attendance, and is idempotent', () => {
    const data = fixture()
    data.events[0]!.screening = true
    register(data, 'a', 'event', now)
    decideRequest(data, 'host', 'a', 'event', false, now)
    const count = data.notices.length
    expect(decideRequest(data, 'host', 'a', 'event', false, now).status).toBe('declined')
    expect(data.notices).toHaveLength(count)
    expect(data.attendance).toHaveLength(0)
  })
})

describe('attendance evidence and corrections', () => {
  it('requires a reserved place, the correct code and an open check-in window', () => {
    const data = fixture()
    expect(() => checkIn(data, 'a', 'event', 'SKETCH', start)).toThrow('reserved place')
    register(data, 'a', 'event', now)
    expect(() => checkIn(data, 'a', 'event', 'SKETCH', now)).toThrow('30 minutes')
    expect(() => checkIn(data, 'a', 'event', 'WRONG', start)).toThrow('does not match')
    expect(() => checkIn(data, 'a', 'event', 'SKETCH', addHours(start, 3))).toThrow('closes')
    const row = checkIn(data, 'a', 'event', ' sketch ', addHours(start, -0.5))
    expect(row.status).toBe('pending')
    expect(row.audit).toEqual([{ at: addHours(start, -0.5), actorId: 'a', status: 'pending' }])
    checkIn(data, 'a', 'event', 'SKETCH', start)
    expect(data.attendance).toHaveLength(1)
    expect(row.audit).toHaveLength(1)
  })

  it('only the host can confirm a started event, with manual confirmation supported', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    expect(() => confirmAttendance(data, 'host', 'a', 'event', now)).toThrow('started')
    expect(() => confirmAttendance(data, 'a', 'a', 'event', start)).toThrow('Only this event')
    const row = confirmAttendance(data, 'host', 'a', 'event', addHours(start, 200))
    expect(row.status).toBe('confirmed')
    expect(row.occurredAt).toBe(start)
    expect(sgWeek(row.occurredAt)).not.toBe(sgWeek(row.updatedAt))
    confirmAttendance(data, 'host', 'a', 'event', addHours(start, 201))
    expect(row.audit).toHaveLength(1)
    expect(() => cancelRegistration(data, 'a', 'event', addHours(start, 201))).toThrow('already confirmed')
  })

  it('retains occurrence/category snapshots through delayed confirmation, correction and restoration', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    const row = checkIn(data, 'a', 'event', 'SKETCH', start)
    data.events[0]!.category = 'Sports'
    data.events[0]!.startAt = addHours(start, 24)
    confirmAttendance(data, 'host', 'a', 'event', addHours(start, 200))
    expect(row).toMatchObject({ occurredAt: start, organiserId: 'club', category: 'Arts', status: 'confirmed' })
    expect(() => correctAttendance(data, 'host', 'a', 'event', ' ', addHours(start, 201))).toThrow('reason')
    expect(() => correctAttendance(data, 'other-host', 'a', 'event', 'wrong person', addHours(start, 201))).toThrow('Only this event')
    correctAttendance(data, 'host', 'a', 'event', 'Wrong person marked present', addHours(start, 201))
    expect(row.status).toBe('corrected')
    expect(row.audit.map(entry => entry.status)).toEqual(['pending', 'confirmed', 'corrected'])
    correctAttendance(data, 'host', 'a', 'event', 'Wrong person marked present', addHours(start, 201))
    expect(row.audit).toHaveLength(3)
    confirmAttendance(data, 'host', 'a', 'event', addHours(start, 202))
    expect(row).toMatchObject({ occurredAt: start, category: 'Arts', status: 'confirmed' })
    expect(row.audit.at(-1)?.reason).toContain('restored')
  })

  it('does not let self check-in undo an organiser correction', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    confirmAttendance(data, 'host', 'a', 'event', start)
    correctAttendance(data, 'host', 'a', 'event', 'Mistaken record', start)
    expect(() => checkIn(data, 'a', 'event', 'SKETCH', start)).toThrow('corrected')
  })
})

describe('cancellation side effects', () => {
  it('cancels the shared plan without releasing the friend’s independent booking', () => {
    const data = fixture()
    data.events[0]!.capacity = 2
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', now)
    data.sharedPlans.push({ id: 'plan', inviteId: 'invite', eventId: 'event', creatorId: 'a', partnerId: 'b', at: start, location: 'Bench', status: 'accepted' })
    data.arrivalPlans.push({ personId: 'a', eventId: 'event', leaveAt: start, from: 'Library' })
    cancelRegistration(data, 'a', 'event', now)
    expect(data.sharedPlans[0]!.status).toBe('cancelled')
    expect(getRegistration(data, 'b', 'event')!.status).toBe('confirmed')
    expect(data.arrivalPlans).toHaveLength(0)
    const count = data.notices.length
    cancelRegistration(data, 'a', 'event', now)
    expect(data.notices).toHaveLength(count)
  })

  it('clears active bookings and offers on session cancellation without deleting attendance history', () => {
    const data = fixture()
    register(data, 'a', 'event', now)
    register(data, 'b', 'event', now)
    checkIn(data, 'a', 'event', 'SKETCH', start)
    data.events[0]!.status = 'cancelled'
    data.events[0]!.cancelReason = 'Heavy rain'
    refreshOffers(data, start)
    expect(data.registrations.every(row => row.status === 'cancelled')).toBe(true)
    expect(data.attendance).toHaveLength(1)
    expect(() => confirmAttendance(data, 'host', 'a', 'event', start)).toThrow('published session')
    const count = data.notices.length
    refreshOffers(data, start)
    expect(data.notices).toHaveLength(count)
  })
})

describe('transaction boundary', () => {
  it('serializes two tabs competing for the last place and repeated submissions', async () => {
    const name = `booking-test-${crypto.randomUUID()}`
    const tabA = new SideQuestDatabase(name)
    const tabB = new SideQuestDatabase(name)
    try {
      await tabA.ensure(fixture)
      await Promise.all([
        tabA.write(data => register(data, 'a', 'event', now)),
        tabB.write(data => register(data, 'b', 'event', now)),
      ])
      await Promise.all([
        tabA.write(data => register(data, 'a', 'event', now)),
        tabB.write(data => register(data, 'a', 'event', now)),
      ])
      const saved = (await tabA.snapshots.get('demo'))!.data
      expect(saved.registrations).toHaveLength(2)
      expect(saved.registrations.filter(row => row.status === 'confirmed')).toHaveLength(1)
      expect(saved.registrations.filter(row => row.status === 'waitlisted')).toHaveLength(1)
      expect(saved.notices).toHaveLength(2)
    } finally {
      tabB.close()
      await tabA.delete()
    }
  })

  it('rolls back a failed write together with its notices and capacity changes', async () => {
    const db = new SideQuestDatabase(`booking-test-${crypto.randomUUID()}`)
    try {
      await db.ensure(fixture)
      await expect(db.write(data => {
        register(data, 'a', 'event', now)
        throw new Error('Simulated interrupted operation')
      })).rejects.toThrow('interrupted operation')
      const saved = (await db.snapshots.get('demo'))!.data
      expect(saved.registrations).toHaveLength(0)
      expect(saved.notices).toHaveLength(0)
      expect(getCapacity(saved, 'event', now).available).toBe(1)
    } finally { await db.delete() }
  })
})
