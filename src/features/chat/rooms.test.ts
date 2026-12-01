import { describe, expect, it } from 'vitest'
import { createSeed } from '@/seed'
import { defaultPreferences, type Attendance, type CampusEvent, type DemoData, type Person, type RegistrationStatus } from '@/domain/model'
import { verifiedAttendance } from '@/features/progress/selectors'
import { canPostEventChat, canUseEventChat, getEventChatMessages, postEventChatMessage, seedDemoChat } from './chat'
import { getEventChatHost, getEventChatParticipants, getEventChatRooms } from './rooms'

const now = '2026-11-12T02:00:00.000Z'
const pastAt = '2026-11-01T02:00:00.000Z'
function person(id: string): Person {
  return { id, name: `Student ${id}`, initials: id, colour: '#005B55', bio: '', role: 'student', preferences: defaultPreferences() }
}
function fixture(): DemoData {
  const event: CampusEvent = {
    id: 'upcoming', title: 'Same print session', category: 'Arts', organiserId: 'club', summary: '', description: '', firstMinutes: 'Meet by the paper table.',
    preparation: '', accessibility: '', eligibility: '', language: 'English', beginnerFriendly: true,
    startAt: '2026-11-15T02:00:00.000Z', endAt: '2026-11-15T04:00:00.000Z', venue: 'Studio', meetingPoint: 'Door A',
    cost: 0, capacity: 10, screening: false, checkInCode: 'PRINT', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
  }
  return {
    version: 1, activePersonId: 'a', clock: { at: now, changedAt: 0, frozen: true },
    people: [person('a'), person('b'), person('c'), { ...person('host'), role: 'organiser', organiserId: 'club' }],
    organisers: [{ id: 'club', name: 'Paper Club', bio: '', contact: '', verified: false }],
    events: [event, { ...event, id: 'past', startAt: pastAt, endAt: '2026-11-01T04:00:00.000Z' }, { ...event, id: 'repeat', repeatOf: 'upcoming' }],
    registrations: [{ id: 'r-a', personId: 'a', eventId: 'upcoming', status: 'confirmed', createdAt: pastAt, updatedAt: pastAt }, { id: 'r-b', personId: 'b', eventId: 'upcoming', status: 'confirmed', createdAt: pastAt, updatedAt: pastAt }],
    attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
    eventChat: [{ id: 'hello', eventId: 'upcoming', authorId: 'b', body: 'See you at Door A.', sentAt: pastAt }, { id: 'thanks', eventId: 'past', authorId: 'b', body: 'Thanks for the session.', sentAt: '2026-11-01T05:00:00.000Z' }],
  }
}
function attended(data: DemoData, id: string, status: Attendance['status'] = 'confirmed', updatedAt = '2026-11-01T04:00:00.000Z') {
  data.attendance.push({ id: `a-${id}-${data.attendance.length}`, personId: id, eventId: 'past', status, occurredAt: pastAt, organiserId: 'club', category: 'Arts', updatedAt, audit: [] })
}

describe('canonical activity chat rosters', () => {
  it('populates upcoming groups from confirmed reservations and keeps the host separate', () => {
    const data = fixture()
    expect(getEventChatParticipants(data, 'upcoming', now).map(member => [member.person.id, member.status])).toEqual([['a', 'going'], ['b', 'going']])
    expect(getEventChatHost(data, 'upcoming')?.id).toBe('host')
    expect(getEventChatRooms(data, 'a', now).upcoming.map(room => room.event.id)).toEqual(['upcoming'])
    expect(getEventChatParticipants(data, 'repeat', now)).toEqual([])
  })

  it.each(['requested', 'waitlisted', 'offered', 'declined', 'cancelled'] as RegistrationStatus[])('does not list %s people as going', status => {
    const data = fixture()
    data.registrations[1]!.status = status
    expect(getEventChatParticipants(data, 'upcoming', now).map(member => member.person.id)).toEqual(['a'])
  })

  it('updates a participant’s name from the canonical profile, without a second chat identity', () => {
    const data = fixture()
    data.people[1]!.name = 'Bree Tan'
    expect(getEventChatParticipants(data, 'upcoming', now).find(member => member.person.id === 'b')?.person.name).toBe('Bree Tan')
    expect(getEventChatMessages(data, 'a', 'upcoming', now)[0]?.authorId).toBe('b')
  })

  it('lists all verified past attendees, including manual attendance without a booking', () => {
    const data = fixture()
    attended(data, 'a')
    attended(data, 'b')
    attended(data, 'c', 'pending')
    expect(getEventChatParticipants(data, 'past', now).map(member => [member.person.id, member.status])).toEqual([['a', 'attended'], ['b', 'attended']])
    const history = getEventChatRooms(data, 'a', now).past
    expect(history.map(room => [room.event.id, room.status])).toEqual([['past', 'attended']])
    expect(canUseEventChat(data, 'a', 'past', now)).toBe(true)
    expect(canPostEventChat(data, 'a', 'past', now)).toBe(false)
    expect(getEventChatMessages(data, 'a', 'past', now)[0]?.body).toBe('Thanks for the session.')
    expect(() => postEventChatMessage(data, 'a', 'past', 'Late message')).toThrow('read-only')
  })

  it('does not infer attendance or past-chat access from an ended booking', () => {
    const data = fixture()
    data.registrations.push({ id: 'past-booking', personId: 'a', eventId: 'past', status: 'confirmed', createdAt: pastAt, updatedAt: pastAt })
    attended(data, 'a', 'pending')
    expect(getEventChatRooms(data, 'a', now).past).toEqual([])
    expect(getEventChatParticipants(data, 'past', now)).toEqual([])
    expect(canUseEventChat(data, 'a', 'past', now)).toBe(false)
  })

  it('honours the latest attendance correction for both roster and access', () => {
    const data = fixture()
    attended(data, 'a')
    attended(data, 'b')
    attended(data, 'a', 'corrected', now)
    expect(getEventChatParticipants(data, 'past', now).map(member => member.person.id)).toEqual(['b'])
    expect(getEventChatRooms(data, 'a', now).past).toEqual([])
    expect(getEventChatMessages(data, 'a', 'past', now)).toEqual([])
    expect(data.eventChat?.find(message => message.id === 'thanks')?.authorId).toBe('b')
  })

  it('removes a released upcoming participant while preserving their historical message identity', () => {
    const data = fixture()
    data.registrations[1]!.status = 'cancelled'
    expect(getEventChatParticipants(data, 'upcoming', now).some(member => member.person.id === 'b')).toBe(false)
    expect(getEventChatMessages(data, 'a', 'upcoming', now)).toEqual(data.eventChat?.filter(message => message.eventId === 'upcoming'))
    expect(canUseEventChat(data, 'b', 'upcoming', now)).toBe(false)
    expect(getEventChatRooms(data, 'b', now)).toEqual({ upcoming: [], past: [] })
  })

  it('allows the actual host to manage their own room without a fake reservation', () => {
    const data = fixture()
    data.activePersonId = 'host'
    expect(canUseEventChat(data, 'host', 'upcoming', now)).toBe(true)
    expect(canPostEventChat(data, 'host', 'upcoming', now)).toBe(true)
    expect(getEventChatRooms(data, 'host', now).past[0]?.status).toBe('host-history')
    expect(getEventChatParticipants(data, 'upcoming', now).some(member => member.person.id === 'host')).toBe(false)
  })
})

describe('fictional conversation canon', () => {
  it('covers the exact attendees shown by activity selectors across the demo', () => {
    const data = createSeed()
    const at = data.clock.at
    for (const person of data.people) for (const attendance of verifiedAttendance(data, person.id, at)) {
      const event = data.events.find(event => event.id === attendance.eventId)
      if (!event || event.status === 'draft') continue
      const roster = getEventChatParticipants(data, event.id, at)
      expect(roster.find(member => member.person.id === person.id)?.status).toBe('attended')
    }
  })

  it('seeds only known participants and hosts, without reading or exposing private memories', () => {
    const data = createSeed()
    const original = structuredClone(data)
    const chat = seedDemoChat(data)
    expect(chat.some(message => message.eventId === 'e-riso-03')).toBe(true)
    expect(chat.some(message => message.eventId === 'e-riso-night')).toBe(true)
    expect(seedDemoChat(data)).toEqual(chat)
    expect(data).toEqual(original)
    for (const entry of data.journals) expect(chat.some(message => message.body.includes(entry.text))).toBe(false)
    for (const message of chat) {
      const event = data.events.find(event => event.id === message.eventId)!
      const roster = getEventChatParticipants(data, event.id, data.clock.at)
      const isHost = getEventChatHost(data, event.id)?.id === message.authorId
      expect(isHost || roster.some(member => member.person.id === message.authorId)).toBe(true)
      if (!isHost && Date.parse(message.sentAt) > Date.parse(event.endAt)) expect(roster.find(member => member.person.id === message.authorId)?.status).toBe('attended')
    }
  })
})
