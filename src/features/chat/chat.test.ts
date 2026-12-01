import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { defaultPreferences, EVENT_CHAT_MESSAGE_LIMIT, type CampusEvent, type DemoData, type EventChatMessage, type Registration, type RegistrationStatus } from '@/domain/model'
import { addHours } from '@/domain/time'
import { cancelRegistration } from '@/features/booking/commands'
import { createSeed } from '@/seed'
import { SideQuestDatabase } from '@/store/database'
import { canUseEventChat, getEventChatMessages, postEventChatMessage, seedDemoChat } from './chat'
import { getEventChatHost } from './rooms'

const now = '2026-11-12T02:00:00.000Z'
const later = addHours(now, 1)
const eventId = 'print-night'
const repeatId = 'print-night-repeat'
const message: EventChatMessage = { id: 'welcome', eventId, authorId: 'b', body: 'Meet by the studio door.', sentAt: now }

function registration(personId: string, eventId: string, status: RegistrationStatus = 'confirmed'): Registration {
  return { id: `${personId}-${eventId}`, personId, eventId, status, createdAt: now, updatedAt: now }
}

function fixture(): DemoData {
  const event: CampusEvent = {
    id: eventId, title: 'Print night', category: 'Arts', organiserId: 'club', summary: 'Make a print.', description: 'Print together.',
    firstMinutes: 'Meet the host.', preparation: 'Bring paper.', accessibility: 'Step-free.', eligibility: 'Open to all students.',
    language: 'English', beginnerFriendly: true, startAt: addHours(now, 8), endAt: addHours(now, 10), venue: 'Studio', meetingPoint: 'Studio door',
    cost: 0, capacity: 4, screening: false, checkInCode: 'PRINT', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
  }
  return {
    version: 1, activePersonId: 'a', clock: { at: now, changedAt: 0, frozen: true },
    people: ['a', 'b'].map(id => ({ id, name: id, initials: id, colour: '#005b55', bio: '', role: 'student', preferences: defaultPreferences() })),
    organisers: [{ id: 'club', name: 'Print club', bio: '', contact: '', verified: true }],
    events: [event, { ...event, id: repeatId, repeatOf: eventId }],
    registrations: [registration('a', eventId), registration('b', eventId), registration('a', repeatId)],
    attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
  }
}

function expectChatDenied(data: DemoData) {
  data.eventChat = [{ ...message }]
  expect(canUseEventChat(data, 'a', eventId)).toBe(false)
  expect(getEventChatMessages(data, 'a', eventId)).toEqual([])
  expect(() => postEventChatMessage(data, 'a', eventId, 'Hello')).toThrow()
  expect(data.eventChat).toEqual([message])
}

const unconfirmedStatuses: RegistrationStatus[] = ['requested', 'waitlisted', 'offered', 'declined', 'cancelled']

describe('event chat access', () => {
  it('lets a confirmed active attendee read and keeps general eligibility independent of the active persona', () => {
    const data = fixture()
    data.eventChat = [message]
    expect(canUseEventChat(data, 'a', eventId)).toBe(true)
    expect(canUseEventChat(data, 'b', eventId)).toBe(true)
    expect(getEventChatMessages(data, 'a', eventId)).toEqual([message])
    expect(getEventChatMessages(data, 'b', eventId)).toEqual([])
  })

  it.each(unconfirmedStatuses)('denies a %s registration', (status) => {
    const data = fixture()
    data.registrations[0]!.status = status
    if (status === 'offered') data.registrations[0]!.offeredUntil = later
    expectChatDenied(data)
  })

  it.each(['only saved', 'no registration'])('denies chat for %s even with a confirmed place at the repeat session', (state) => {
    const data = fixture()
    data.registrations = data.registrations.filter(row => row.personId !== 'a' || row.eventId !== eventId)
    if (state === 'only saved') data.saves.push({ personId: 'a', eventId, at: now })
    expectChatDenied(data)
  })

  it.each(['draft', 'cancelled'] as const)('denies a confirmed attendee access to a %s event', (status) => {
    const data = fixture()
    data.events[0]!.status = status
    expectChatDenied(data)
  })

  it('denies access when the attendee no longer exists even if a registration remains', () => {
    const data = fixture()
    data.people = data.people.filter(person => person.id !== 'a')
    expectChatDenied(data)
  })

  it('denies access when the event no longer exists even if a registration remains', () => {
    const data = fixture()
    data.events = data.events.filter(event => event.id !== eventId)
    expectChatDenied(data)
  })
})

describe('event chat messages', () => {
  it('lists only the exact event thread in chronological order without reordering stored messages', () => {
    const data = fixture()
    const last = { ...message, id: 'last', sentAt: later }
    const repeat = { ...message, id: 'repeat', eventId: repeatId, authorId: 'a' }
    data.eventChat = [last, repeat, message]
    expect(getEventChatMessages(data, 'a', eventId, now)).toEqual([message])
    expect(getEventChatMessages(data, 'a', eventId, later)).toEqual([message, last])
    expect(getEventChatMessages(data, 'a', repeatId)).toEqual([repeat])
    expect(data.eventChat).toEqual([last, repeat, message])
  })

  it('rejects blank and overlong bodies and accepts the shared limit after trimming', () => {
    const data = fixture()
    const maxBody = 'a'.repeat(EVENT_CHAT_MESSAGE_LIMIT)
    expect(() => postEventChatMessage(data, 'a', eventId, ' \t\n ')).toThrow()
    expect(() => postEventChatMessage(data, 'a', eventId, `${maxBody}b`)).toThrow()
    expect(getEventChatMessages(data, 'a', eventId)).toEqual([])
    expect(postEventChatMessage(data, 'a', eventId, ` ${maxBody} `).body).toBe(maxBody)
  })

  it('seeds fixed authors only while they are confirmed for a published event', () => {
    const data = createSeed()
    const starters = seedDemoChat(data)
    expect(new Set(starters.map(row => row.eventId))).toContain('e-riso-night')
    expect(new Set(starters.map(row => row.eventId))).toContain('e-food-stories')
    expect(new Set(starters.map(row => row.eventId))).toContain('e-riso-01')
    expect(seedDemoChat(data)).toEqual(starters)
    for (const row of starters) {
      expect(data.people.some(person => person.id === row.authorId)).toBe(true)
      expect(canUseEventChat(data, row.authorId, row.eventId, data.clock.at)).toBe(true)
      expect(Date.parse(row.sentAt)).toBeLessThanOrEqual(Date.parse(data.clock.at))
      expect(row.body.length).toBeLessThanOrEqual(EVENT_CHAT_MESSAGE_LIMIT)
    }
    expect(starters).toContainEqual(expect.objectContaining({ eventId: 'e-food-stories', authorId: 'p-nisha' }))
    data.registrations.find(row => row.personId === 'p-nisha' && row.eventId === 'e-food-stories')!.status = 'cancelled'
    data.registrations.push(registration('p-jules', 'e-food-stories'))
    data.activePersonId = 'p-jules'
    expect(seedDemoChat(data).some(row => row.id === 'chat-demo-food-1')).toBe(false)
    expect(seedDemoChat(data).find(row => row.id === 'chat-demo-riso-1')?.authorId).toBe('p-amira')
    data.events.find(event => event.id === 'e-riso-night')!.status = 'draft'
    expect(seedDemoChat(data).filter(row => row.eventId === 'e-riso-night')).toEqual([])
    expect(getEventChatHost(data, 'e-food-stories')?.organiserId).toBe('o-table')
  })
})

describe('event chat transactions', () => {
  it('persists the trimmed literal and draft time across reopening and keeps the original author after a persona switch', async () => {
    const writer = new SideQuestDatabase(`chat-test-${crypto.randomUUID()}`)
    const reopened = new SideQuestDatabase(writer.name)
    const body = 'See you at <b>the studio</b> & bring paper.\nI’ll have spare ink.'
    try {
      await writer.ensure(fixture)
      const { value: posted } = await writer.write(draft => {
        draft.clock.at = later
        return postEventChatMessage(draft, 'a', eventId, ` \n ${body} \t`)
      })
      expect(posted).toMatchObject({ eventId, authorId: 'a', body, sentAt: later })
      writer.close()
      expect(getEventChatMessages(await reopened.ensure(fixture), 'a', eventId)).toEqual([posted])
      const { data } = await reopened.write(draft => { draft.activePersonId = 'b' })
      expect(getEventChatMessages(data, 'a', eventId)).toEqual([])
      expect(getEventChatMessages(data, 'b', eventId)).toEqual([posted])
    } finally {
      writer.close()
      await reopened.delete()
    }
  })

  it.each(['persona switch', 'registration release'])('rejects a stale send after another connection commits a %s', async (change) => {
    const first = new SideQuestDatabase(`chat-test-${crypto.randomUUID()}`)
    const second = new SideQuestDatabase(first.name)
    try {
      const cached = await first.ensure(() => ({ ...fixture(), eventChat: [message] }))
      await second.write(draft => {
        if (change === 'persona switch') draft.activePersonId = 'b'
        else cancelRegistration(draft, 'a', eventId, later)
      })
      expect(getEventChatMessages(cached, cached.activePersonId, eventId)).toEqual([message])
      await expect(first.write(draft => postEventChatMessage(draft, cached.activePersonId, eventId, 'Stale send'))).rejects.toThrow()
      const stored = await second.ensure(fixture)
      expect(getEventChatMessages(stored, cached.activePersonId, eventId)).toEqual([])
      expect(stored.eventChat).toEqual([message])
    } finally {
      second.close()
      await first.delete()
    }
  })
})
