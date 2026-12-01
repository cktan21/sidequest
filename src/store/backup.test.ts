import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { defaultPreferences, type DemoData } from '@/domain/model'
import { fromSgInput, sgInput, sgWeek } from '@/domain/time'
import { createSeed } from '@/seed'
import { makeBackup, parseBackup } from './backup'
import { SideQuestDatabase } from './database'

const at = '2026-11-12T02:00:00.000Z'
function blank(): DemoData {
  return {
    version: 1, activePersonId: 'kai', clock: { at, changedAt: 1, frozen: true },
    people: [{ id: 'kai', name: 'Kai', initials: 'K', colour: '#005b55', bio: '', role: 'student', preferences: defaultPreferences() }],
    organisers: [], events: [], registrations: [], attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [],
  }
}

const databases: SideQuestDatabase[] = []
const open = (name: string) => { const db = new SideQuestDatabase(name); databases.push(db); return db }
afterEach(async () => { for (const db of databases) db.close(); for (const name of new Set(databases.map((db) => db.name))) await open(name).delete(); databases.length = 0 })

describe('demo backup', () => {
  it('round-trips a valid snapshot and omits private writing by default', () => {
    const state = blank()
    expect(parseBackup(makeBackup(state))).toEqual(state)
    state.journals.push({ id: 'note', ownerId: 'kai', eventId: 'event', text: 'Private memory', takeaway: '', nextTime: '', createdAt: at, updatedAt: at })
    state.recaps.push({ id: 'recap', ownerId: 'kai', entryIds: ['note'], text: 'Private draft', createdAt: at })
    expect(makeBackup(state)).not.toMatch(/Private memory|Private draft/)
    expect(makeBackup(state, true)).toMatch(/Private memory/)
  })
  it('preserves booking history but includes event chat only in private backups', () => {
    const state = createSeed()
    const booking = state.registrations.find((row) => row.personId === 'p-amira' && row.eventId === 'e-riso-night')!
    booking.history = [{ kind: 'reservation-confirmed', at: booking.updatedAt }]
    state.eventChat = [{ id: 'test-chat', eventId: booking.eventId, authorId: booking.personId, body: 'Private note for attendees', sentAt: at }]

    const publicBackup = parseBackup(makeBackup(state))
    expect(publicBackup.eventChat).toEqual([])
    expect(publicBackup.registrations.find(({ id }) => id === booking.id)?.history).toEqual(booking.history)
    expect(parseBackup(makeBackup(state, true))).toEqual(state)

    state.eventChat[0]!.authorId = 'unknown-person'
    expect(() => parseBackup(makeBackup(state, true))).toThrow(/inconsistent records/)
  })
  it('round-trips the full seed and allows internal notification anchors but not external URLs', () => {
    const state = createSeed()
    state.notices.push({ id: 'anchor', personId: state.activePersonId, kind: 'plan', title: 'Plan ready', body: '', createdAt: at, href: '/friends#plans' })
    expect(parseBackup(makeBackup(state, true))).toEqual(state)
    state.notices.at(-1)!.href = '//example.org'
    expect(() => parseBackup(makeBackup(state, true))).toThrow(/invalid data/)
  })
  it('rejects unknown versions, injected URLs and orphaned records', () => {
    expect(() => parseBackup(makeBackup(blank()).replace('"version": 1', '"version": 20'))).toThrow(/unsupported version/)
    const state = blank()
    state.notices.push({ id: 'a', personId: 'kai', kind: 'update', title: 'Hi', body: '', createdAt: at, href: 'javascript:example()' })
    expect(() => parseBackup(makeBackup(state))).toThrow(/invalid data/)
    state.notices[0]!.href = '/inbox'
    state.notices[0]!.personId = 'nobody'
    expect(() => parseBackup(makeBackup(state))).toThrow(/inconsistent records/)
  })
})

describe('local database', () => {
  it('serialises writes from separate connections against the latest state', async () => {
    const one = open('sq-test-multi')
    const two = open('sq-test-multi')
    await one.ensure(blank)
    await Promise.all([one.write((draft) => { draft.people[0]!.preferences.friendsBoard = true }), two.write((draft) => { draft.people[0]!.preferences.shareEvents = true })])
    expect((await one.ensure(blank)).people[0]!.preferences).toMatchObject({ friendsBoard: true, shareEvents: true, campusBoard: false })
  })
  it('keeps the stored snapshot if a write fails midway', async () => {
    const db = open('sq-test-rollback')
    await db.ensure(blank)
    await expect(db.write((draft) => { draft.people[0]!.name = 'Edits'; throw new Error('Conflict') })).rejects.toThrow('Conflict')
    expect((await db.ensure(blank)).people[0]!.name).toBe('Kai')
  })
})

describe('Singapore time', () => {
  it('does not use the browser day for week starts', () => {
    expect(sgWeek('2026-11-15T15:59:59Z')).toBe('2026-11-08T16:00:00.000Z')
    expect(sgWeek('2026-11-15T16:00:00Z')).toBe('2026-11-15T16:00:00.000Z')
    expect(sgInput(fromSgInput('2026-11-16T00:00'))).toBe('2026-11-16T00:00')
    expect(() => fromSgInput('2026-02-30T10:00')).toThrow(/valid date/)
  })
})
