import { describe, expect, it } from 'vitest'
import { createSeed } from '@/seed'
import { makeBackup, parseBackup } from './backup'
import { refreshDemoFixtures } from './fixtures'

function previousData(revision: 1 | 2, activePersonId = 'p-kai') {
  const legacy = createSeed()
  const isNew = (id: string) => Number(/^demo-v(\d+)-/.exec(id)?.[1]) > revision
  const earlier = ({ id }: { id: string }) => !isNew(id)
  const earlierPersonEvent = ({ personId, eventId }: { personId: string; eventId: string }) => !isNew(personId) && !isNew(eventId) && personId !== 'p-kai'
  legacy.fixtureRevision = revision
  legacy.activePersonId = activePersonId
  legacy.people = legacy.people.filter(earlier)
  legacy.organisers = legacy.organisers.filter(earlier)
  legacy.events = legacy.events.filter(earlier)
  legacy.registrations = legacy.registrations.filter(earlier)
  legacy.attendance = legacy.attendance.filter(earlier)
  legacy.journals = legacy.journals.filter(earlier)
  legacy.recaps = legacy.recaps.filter(earlier)
  legacy.friendships = legacy.friendships.filter(earlier)
  legacy.invites = legacy.invites.filter(earlier)
  legacy.sharedPlans = legacy.sharedPlans.filter(earlier)
  legacy.circles = legacy.circles.filter(earlier)
  legacy.notices = legacy.notices.filter(earlier)
  legacy.saves = legacy.saves.filter(earlierPersonEvent)
  legacy.arrivalPlans = legacy.arrivalPlans.filter(earlierPersonEvent)
  legacy.goals = legacy.goals.filter(({ personId }) => !isNew(personId) && personId !== 'p-kai')
  const kai = legacy.people.find((person) => person.id === 'p-kai')!
  kai.name = 'Kai Tan'
  kai.bio = 'New here. Curious about making things and finding a first campus event.'
  delete kai.nickname
  delete kai.featuredPatches
  return legacy
}

describe('upgrading a previous campus demo', () => {
  it.each([1, 2] as const)('populates the selected Kai persona from revision %s without resetting the clock', (revision) => {
    const legacy = previousData(revision)
    const clock = { ...legacy.clock }
    const fresh = createSeed()
    expect(refreshDemoFixtures(legacy, fresh)).toBe(true)
    expect(legacy.activePersonId).toBe('p-kai')
    expect(legacy.clock).toEqual(clock)
    expect(legacy.events).toHaveLength(fresh.events.length)
    expect(legacy.people).toHaveLength(fresh.people.length)
    expect(legacy.attendance.filter(({ personId, status }) => personId === 'p-kai' && status === 'confirmed').length).toBeGreaterThanOrEqual(20)
    expect(legacy.journals.filter(({ ownerId }) => ownerId === 'p-kai').length).toBeGreaterThanOrEqual(10)
    expect(legacy.people.find(({ id }) => id === 'p-kai')?.featuredPatches).toHaveLength(3)
    expect(refreshDemoFixtures(legacy, fresh)).toBe(false)
    expect(parseBackup(makeBackup(legacy, true))).toEqual(legacy)
  })

  it('renames the old default without resetting booking history, notes, pins, or removed saves', () => {
    const legacy = createSeed()
    legacy.fixtureRevision = 3
    const person = legacy.people.find(({ id }) => id === 'p-kai')!
    person.name = 'Kai Tan'
    legacy.saves = legacy.saves.filter(({ personId }) => personId !== person.id)
    const expected = structuredClone(legacy)
    expected.fixtureRevision = 4
    expected.people.find(({ id }) => id === person.id)!.name = 'Kevin Tan'

    expect(refreshDemoFixtures(legacy, createSeed())).toBe(true)
    expect(legacy).toEqual(expected)
    person.name = 'Kai Tan'
    expect(refreshDemoFixtures(legacy, createSeed())).toBe(false)
    expect(person.name).toBe('Kai Tan')
  })

  it('preserves the active persona, custom profile, privacy choices, saves, and deleted older samples', () => {
    const legacy = previousData(2, 'p-amira')
    const kai = legacy.people.find((person) => person.id === 'p-kai')!
    kai.name = 'My Demo Name'
    kai.bio = 'My own words.'
    kai.featuredPatches = []
    kai.preferences.friendsBoard = false
    legacy.saves.push({ personId: kai.id, eventId: 'e-riso-night', at: legacy.clock.at })
    const removed = legacy.journals.find(({ id }) => id.startsWith('demo-v2-'))!
    legacy.journals = legacy.journals.filter(({ id }) => id !== removed.id && id !== 'j-amira-photo')
    expect(refreshDemoFixtures(legacy, createSeed())).toBe(true)
    expect(legacy.activePersonId).toBe('p-amira')
    expect(kai).toMatchObject({ name:'My Demo Name', bio:'My own words.', featuredPatches:[], preferences:{ friendsBoard:false } })
    expect(legacy.saves.filter(({ personId, eventId }) => personId === kai.id && eventId === 'e-riso-night')).toHaveLength(1)
    expect(legacy.journals.some(({ id }) => id === removed.id || id === 'j-amira-photo')).toBe(false)
  })
})
