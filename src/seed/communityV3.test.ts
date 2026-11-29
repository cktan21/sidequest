import { describe, expect, it, vi } from 'vitest'
import { categories, defaultPreferences, type DemoData } from '@/domain/model'
import { privateEntries, privateRecaps } from '@/features/journal/journal'
import { leaderboard, patches, seasonAt } from '@/features/progress/selectors'
import { makeBackup, parseBackup } from '@/store/backup'
import { enrichCommunity } from './communityV3'

const NOW = '2026-11-12T02:00:00.000Z'
const earliestUpcoming = Date.parse('2026-11-14T00:00:00+08:00')
const legacyPerson = 'p-legacy-example'
const legacyEvent = 'e-legacy-example'
const legacyOrganiser = 'o-legacy-example'
const instant = Date.parse
const now = instant(NOW)

// Test the enricher independently of createSeed and the other fixture additions.
function baseData(): DemoData {
  return {
    version: 1, fixtureRevision: 1, activePersonId: legacyPerson,
    clock: { at: NOW, changedAt: 123, frozen: true },
    people: [{ id: legacyPerson, role: 'student', name: 'Existing student', initials: 'ES', colour: '#005b55', bio: '', preferences: defaultPreferences() }],
    organisers: [{ id: legacyOrganiser, name: 'Existing organiser', bio: '', contact: '', verified: true }],
    events: [{
      id: legacyEvent, organiserId: legacyOrganiser, category: 'Arts', title: 'Existing session',
      summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English',
      startAt: '2026-11-12T10:00:00.000Z', endAt: '2026-11-12T12:00:00.000Z', venue: 'Studio', meetingPoint: 'Entrance',
      cost: 0, capacity: 1, screening: false, beginnerFriendly: true, checkInCode: 'EXISTING',
      poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published',
    }],
    registrations: [{ id: 'r-legacy-example', personId: legacyPerson, eventId: legacyEvent, status: 'confirmed', createdAt: NOW, updatedAt: NOW }],
    saves: [{ personId: legacyPerson, eventId: legacyEvent, at: NOW }],
    attendance: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [],
    goals: [], notices: [], journals: [], recaps: [],
  }
}

function community() {
  const data = baseData()
  enrichCommunity(data)
  const people = data.people.filter(person => person.id !== legacyPerson)
  const students = new Set(people.filter(person => person.role === 'student').map(person => person.id))
  const hosts = new Map(people.filter(person => person.role === 'organiser').map(person => [person.id, person]))
  const events = new Map(data.events.filter(event => event.id !== legacyEvent).map(event => [event.id, event]))
  return { data, students, hosts, events }
}

const pair = (row: { personId: string; eventId: string }) => `${row.personId}/${row.eventId}`

describe('community revision 3 fixtures', () => {
  it('appends namespaced records without replacing or changing the existing data and is independent of wall time', () => {
    const data = baseData()
    const original = (Object.keys(data) as (keyof DemoData)[]).map(key => {
      const value = data[key]
      return { key, value, rows: Array.isArray(value) ? [...value] : null }
    })
    const snapshot = structuredClone(data)
    const repeated = baseData()
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2025-01-01T00:00:00.000Z'))
      enrichCommunity(data)
      vi.setSystemTime(new Date('2028-01-01T00:00:00.000Z'))
      enrichCommunity(repeated)
    } finally {
      vi.useRealTimers()
    }

    expect(data).toEqual(repeated)
    expect(Object.keys(data)).toEqual(Object.keys(snapshot))
    for (const { key, value: originalValue, rows } of original) {
      const value = data[key]
      expect(value, key).toBe(originalValue)
      if (!rows || !Array.isArray(value)) {
        expect(value, key).toEqual(snapshot[key])
        continue
      }
      expect(value.slice(0, rows.length), key).toEqual(snapshot[key])
      for (const [index, row] of rows.entries()) expect(value[index], `${key}[${index}]`).toBe(row)
      const ids = value.flatMap(row => 'id' in row ? [row.id] : [])
      expect(new Set(ids).size, key).toBe(ids.length)
      for (const row of value.slice(rows.length)) {
        if ('id' in row) expect(row.id, key).toMatch(/^demo-v3-campus-/)
      }
    }
  })

  it('adds student and host profiles and published events in every category on both sides of the fixture clock', () => {
    const { data, students, hosts, events } = community()
    const groups = new Set(data.organisers.filter(group => group.id !== legacyOrganiser).map(group => group.id))
    expect(students.size).toBeGreaterThan(35)
    expect(events.size).toBeGreaterThan(45)
    expect(new Set([...hosts.values()].map(host => host.organiserId))).toEqual(groups)

    const past = new Set<string>()
    const upcoming = new Set<string>()
    for (const event of events.values()) {
      const start = instant(event.startAt)
      const end = instant(event.endAt)
      expect(end, event.id).toBeGreaterThan(start)
      expect(groups.has(event.organiserId), event.id).toBe(true)
      expect(Number.isInteger(event.capacity) && event.capacity > 0, event.id).toBe(true)
      if (start > now) expect(start, event.id).toBeGreaterThanOrEqual(earliestUpcoming)
      if (event.repeatOf) {
        const earlier = events.get(event.repeatOf)
        expect(earlier, event.id).toBeDefined()
        expect(instant(earlier!.startAt), event.id).toBeLessThan(start)
      }
      if (event.status !== 'published') continue
      if (end <= now) past.add(event.category)
      if (start > now) upcoming.add(event.category)
    }
    expect(past).toEqual(new Set(categories))
    expect(upcoming).toEqual(new Set(categories))
  })

  it('keeps reservations and attendance on new sessions, with no overbooking and correctly attributed audits', () => {
    const { data, students, hosts, events } = community()
    const registrations = data.registrations.slice(1)
    expect(registrations).not.toHaveLength(0)
    expect(data.attendance).not.toHaveLength(0)
    expect(registrations.length + data.attendance.length).toBeGreaterThanOrEqual(200)
    expect(new Set(registrations.map(pair)).size).toBe(registrations.length)
    expect(new Set(data.attendance.map(pair)).size).toBe(data.attendance.length)

    const seats = new Map<string, number>()
    for (const row of registrations) {
      const event = events.get(row.eventId)
      expect(event, row.id).toBeDefined()
      expect(students.has(row.personId), row.id).toBe(true)
      expect(instant(row.createdAt), row.id).toBeLessThanOrEqual(instant(row.updatedAt))
      expect(instant(row.createdAt), row.id).toBeLessThan(instant(event!.startAt))
      expect(instant(row.updatedAt), row.id).toBeLessThanOrEqual(now)
      if (row.status === 'offered') {
        expect(row.offeredUntil, row.id).toBeDefined()
        expect(instant(row.offeredUntil!), row.id).toBeGreaterThan(instant(row.updatedAt))
      }
      if (row.status === 'confirmed' || row.status === 'offered') seats.set(row.eventId, (seats.get(row.eventId) ?? 0) + 1)
    }
    for (const event of events.values()) expect(seats.get(event.id) ?? 0, event.id).toBeLessThanOrEqual(event.capacity)
    for (const student of students) {
      const schedule = registrations.filter(row => row.personId === student && (row.status === 'confirmed' || row.status === 'offered'))
        .map(row => events.get(row.eventId)!).sort((a, b) => a.startAt.localeCompare(b.startAt))
      expect(schedule.some(event => event.startAt > NOW), student).toBe(true)
      for (const [i, event] of schedule.entries()) {
        if (i > 0) expect(instant(schedule[i - 1]!.endAt), `${student} / ${event.id}`).toBeLessThanOrEqual(instant(event.startAt))
      }
    }
    expect(new Set(data.attendance.filter(row => row.status === 'confirmed').map(row => row.personId))).toEqual(students)

    for (const row of data.attendance) {
      const event = events.get(row.eventId)
      expect(event, row.id).toBeDefined()
      expect(students.has(row.personId), row.id).toBe(true)
      expect(row, row.id).toMatchObject({ category: event!.category, organiserId: event!.organiserId, occurredAt: event!.startAt })
      expect(instant(row.occurredAt), row.id).toBeLessThanOrEqual(now)
      expect(instant(row.updatedAt), row.id).toBeLessThanOrEqual(now)
      expect(row.audit.at(-1), row.id).toMatchObject({ status: row.status, at: row.updatedAt })
      let previousAudit = -Infinity
      for (const audit of row.audit) {
        const audited = instant(audit.at)
        expect(audited, row.id).toBeGreaterThanOrEqual(previousAudit)
        if (audit.status === 'pending') {
          expect(audit.actorId, row.id).toBe(row.personId)
        } else {
          expect(audited, row.id).toBeGreaterThanOrEqual(instant(row.occurredAt))
          expect(hosts.get(audit.actorId)?.organiserId, row.id).toBe(event!.organiserId)
        }
        previousAudit = audited
      }
    }
  })

  it('links social records and event activity without using legacy profiles or sessions', () => {
    const { data, students, events } = community()
    expect(data.friendships).not.toHaveLength(0)
    expect(data.circles).not.toHaveLength(0)
    expect(data.sharedPlans).not.toHaveLength(0)
    const friendships = new Set<string>()
    const friendshipKey = (a: string, b: string) => [a, b].sort().join('/')
    for (const friendship of data.friendships) {
      const [a, b] = friendship.personIds
      const key = friendshipKey(a, b)
      expect(a, friendship.id).not.toBe(b)
      expect(students.has(a) && students.has(b), friendship.id).toBe(true)
      expect(friendships.has(key), friendship.id).toBe(false)
      expect(instant(friendship.at), friendship.id).toBeLessThanOrEqual(now)
      friendships.add(key)
    }
    const invites = new Map(data.invites.map(invite => [invite.id, invite]))
    for (const invite of invites.values()) {
      expect(friendships.has(friendshipKey(invite.fromId, invite.toId)), invite.id).toBe(true)
      expect(events.has(invite.eventId), invite.id).toBe(true)
      expect(instant(invite.createdAt), invite.id).toBeLessThanOrEqual(instant(invite.updatedAt))
      expect(instant(invite.updatedAt), invite.id).toBeLessThanOrEqual(now)
    }
    for (const plan of data.sharedPlans) {
      const invite = invites.get(plan.inviteId)
      expect(invite, plan.id).toMatchObject({ eventId: plan.eventId, status: 'accepted' })
      expect(friendshipKey(plan.creatorId, plan.partnerId), plan.id).toBe(friendshipKey(invite!.fromId, invite!.toId))
      expect(instant(plan.at), plan.id).toBeGreaterThanOrEqual(instant(invite!.updatedAt))
      expect(instant(plan.at), plan.id).toBeLessThanOrEqual(instant(events.get(plan.eventId)!.endAt))
    }
    for (const circle of data.circles) {
      expect(circle.members, circle.id).toContainEqual(expect.objectContaining({ personId: circle.ownerId, status: 'accepted' }))
      expect(new Set(circle.members.map(member => member.personId)).size, circle.id).toBe(circle.members.length)
      expect(circle.members.length, circle.id).toBeLessThanOrEqual(4)
      expect(instant(circle.endAt), circle.id).toBeGreaterThan(instant(circle.startAt))
      for (const member of circle.members) {
        expect(students.has(member.personId), circle.id).toBe(true)
        if (member.status !== 'accepted') continue
        expect(instant(member.acceptedAt ?? ''), circle.id).toBeGreaterThanOrEqual(instant(circle.startAt))
        expect(instant(member.acceptedAt ?? ''), circle.id).toBeLessThanOrEqual(Math.min(now, instant(circle.endAt)))
      }
    }
    for (const row of [...data.saves.slice(1), ...data.signals, ...data.arrivalPlans]) {
      const event = events.get(row.eventId)
      expect(event, pair(row)).toBeDefined()
      expect(students.has(row.personId), pair(row)).toBe(true)
      if ('category' in row) expect(row.category, pair(row)).toBe(event!.category)
      if ('leaveAt' in row) expect(instant(row.leaveAt), pair(row)).toBeLessThan(instant(event!.startAt))
      else expect(instant(row.at), pair(row)).toBeLessThanOrEqual(now)
    }
  })

  it('offers varied campus-board scores without enrolling everyone or featuring unearned patches', () => {
    const { data, students } = community()
    const board = leaderboard(data, legacyPerson, 'campus', seasonAt(NOW), NOW)
    expect(board.length).toBeGreaterThan(10)
    expect(board.length).toBeLessThan(students.size)
    expect(new Set(board.map(row => row.points)).size).toBeGreaterThanOrEqual(3)
    expect(board.every(row => row.person.preferences.campusBoard)).toBe(true)
    const featured = data.people.filter(person => person.featuredPatches?.length)
    expect(featured.length).toBeGreaterThan(0)
    for (const person of featured) {
      const earned = new Set<string>(patches(data, person.id, NOW).filter(patch => patch.earned).map(patch => patch.id))
      expect(person.preferences.sharePatches, person.id).toBe(true)
      expect(person.featuredPatches?.every(id => earned.has(id)), person.id).toBe(true)
    }
  })

  it('gives students access to their own journal, never another viewer, and excludes private writing from the default backup', () => {
    const { data, students, events } = community()
    const confirmed = new Set(data.attendance.filter(row => row.status === 'confirmed').map(pair))
    expect(data.journals).not.toHaveLength(0)
    for (const entry of data.journals) {
      const event = events.get(entry.eventId)
      expect(event, entry.id).toBeDefined()
      expect(students.has(entry.ownerId), entry.id).toBe(true)
      expect(confirmed.has(pair({ personId: entry.ownerId, eventId: entry.eventId })), entry.id).toBe(true)
      expect(instant(entry.createdAt), entry.id).toBeGreaterThanOrEqual(instant(event!.endAt))
      expect(instant(entry.updatedAt), entry.id).toBeGreaterThanOrEqual(instant(entry.createdAt))
      expect(instant(entry.updatedAt), entry.id).toBeLessThanOrEqual(now)
      const ownerView = { ...data, activePersonId: entry.ownerId }
      expect(privateEntries(ownerView, entry.ownerId), entry.id).toContain(entry)
      const friend = data.friendships.find(row => row.personIds.includes(entry.ownerId))
      const otherId = friend?.personIds.find(id => id !== entry.ownerId) ?? legacyPerson
      const otherView = { ...data, activePersonId: otherId }
      expect(privateEntries(otherView, entry.ownerId), entry.id).toEqual([])
      expect(privateEntries(otherView, otherId), entry.id).not.toContain(entry)
      expect(privateRecaps(otherView, entry.ownerId), entry.id).toEqual([])
    }
    const publicBackup = makeBackup(data)
    expect(parseBackup(publicBackup)).toEqual({ ...data, journals: [], recaps: [] })
    expect(parseBackup(makeBackup(data, true))).toEqual(data)
    for (const entry of data.journals) {
      if (entry.text) expect(publicBackup, entry.id).not.toContain(JSON.stringify(entry.text))
    }
  })
})
