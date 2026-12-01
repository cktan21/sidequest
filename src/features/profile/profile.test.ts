import { describe, expect, it } from 'vitest'
import { createSeed } from '@/seed'
import { safeAvatar } from '@/domain/avatar'
import { featuredPatches, profileAccess, profileDetails, toggleFeaturedPatch, updateProfile } from './profile'

describe('demo profile access', () => {
  it('keeps directory identity available to nonfriends independently of either board', () => {
    const data = createSeed()
    data.friendships = []
    const amira = data.people.find((person) => person.id === 'p-amira')!
    Object.assign(amira.preferences, { campusBoard: false, friendsBoard: false, shareStats: true, shareEvents: true, sharePatches: true })
    expect(profileAccess(data, 'p-kai', amira)).toEqual({ own: false, identity: true, friend: false, stats: false, events: false, patches: false })
    expect(profileDetails(data, 'p-kai', amira, data.clock.at)).toMatchObject({ participation: null, activity: null, collected: null, pinned: null })
    const organiser = data.people.find((person) => person.role === 'organiser')!
    expect(profileAccess(data, 'p-jules', organiser)).toEqual({ own: false, identity: true, friend: false, stats: false, events: false, patches: false })
    expect(profileAccess(data, organiser.id, organiser).identity).toBe(true)
  })

  it('exposes organiser identity without granting personal sharing or showing unassigned hosts', () => {
    const data = createSeed()
    const organiser = data.people.find(person => person.role === 'organiser')!
    Object.assign(organiser.preferences, { shareStats: true, shareEvents: true, sharePatches: true })
    data.friendships.push({ id: 'imported-host-friend', personIds: ['p-kai', organiser.id], at: data.clock.at })
    const publicProfile = profileDetails(data, 'p-kai', organiser, data.clock.at)
    expect(publicProfile.access.identity).toBe(true)
    expect(publicProfile.participation).toBeNull()
    expect(publicProfile.activity).toBeNull()
    expect(publicProfile.collected).toBeNull()
    organiser.organiserId = 'missing-group'
    expect(profileAccess(data, 'p-kai', organiser).identity).toBe(false)
  })

  it('gates participation, event activity and patches independently for friends, not the owner', () => {
    const data = createSeed()
    const amira = data.people.find((person) => person.id === 'p-amira')!
    const details = (viewer: string) => profileDetails(data, viewer, amira, data.clock.at)
    Object.assign(amira.preferences, { shareStats: false, shareEvents: true, sharePatches: false })
    expect(details('p-jules')).toMatchObject({ access: { friend: true }, participation: null, collected: null, pinned: null })
    expect(details('p-jules').activity).toEqual(expect.arrayContaining([expect.objectContaining({ label: 'Attended' }), expect.objectContaining({ label: 'Registered' })]))
    Object.assign(amira.preferences, { shareStats: true, shareEvents: false, sharePatches: true })
    expect(details('p-jules')).toMatchObject({ participation: details(amira.id).participation, activity: null, collected: details(amira.id).collected, pinned: details(amira.id).pinned })
    Object.assign(amira.preferences, { shareStats: false, sharePatches: false })
    expect(details(amira.id)).toMatchObject({ access: { stats: true, events: true, patches: true }, participation: expect.any(Object), activity: expect.any(Array), collected: expect.any(Array) })
  })

  it('counts and lists only verified attendance, breaking tied activity times by event ID', () => {
    const data = createSeed()
    const amira = data.people.find((person) => person.id === 'p-amira')!
    const occurredAt = '2026-11-06T10:00:00.000Z'
    const attended = ['e-run-01', 'e-riso-01', 'e-pantry-01'].map((id) => {
      const event = data.events.find((candidate) => candidate.id === id)!
      return { id, personId: amira.id, eventId: id, category: event.category, organiserId: event.organiserId, occurredAt, updatedAt: occurredAt, status: 'confirmed' as const, audit: [] }
    })
    data.attendance = [...attended, { ...attended[2]!, id: 'correction', status: 'corrected' }]
    data.registrations = []
    const profile = profileDetails(data, amira.id, amira, data.clock.at)
    expect(profile.participation).toEqual({ events: 2, categories: 2, current: 1, best: 1 })
    expect(profile.activity?.map(({ event, label }) => [event.id, label])).toEqual([['e-riso-01', 'Attended'], ['e-run-01', 'Attended']])
  })
})

describe('editable demo profiles', () => {
  it('changes local identity and limits editing to the selected persona', () => {
    const state = createSeed()
    state.activePersonId = 'p-amira'
    updateProfile(state, 'p-amira', { name:'  Asha Lotus ', nickname:' Ink Trail ', bio:'  Hello. ' })
    expect(state.people.find((person) => person.id === 'p-amira')).toMatchObject({ name:'Asha Lotus', initials:'AL', nickname:'Ink Trail', bio:'Hello.' })
    expect(() => updateProfile(state, 'p-jules', { name:'Other', nickname:'', bio:'' })).toThrow(/switch back/i)
  })

  it('pins only earned badges and enforces the three-badge limit', () => {
    const state = createSeed()
    state.activePersonId = 'p-amira'
    const person = state.people.find((candidate) => candidate.id === 'p-amira')!
    expect(featuredPatches(state, person, state.clock.at)).toHaveLength(3)
    expect(() => toggleFeaturedPatch(state, person.id, 'first-step', state.clock.at)).toThrow(/unpin/i)
    expect(toggleFeaturedPatch(state, person.id, 'three-week', state.clock.at)).toBe(false)
    expect(toggleFeaturedPatch(state, person.id, 'first-step', state.clock.at)).toBe(true)
    expect(featuredPatches(state, person, state.clock.at).some((badge) => badge.id === 'first-step')).toBe(true)
  })

  it('accepts only bounded local raster images as profile pictures', () => {
    expect(safeAvatar('data:image/png;base64,aGVsbG8=')).toBeTruthy()
    expect(safeAvatar('data:image/svg+xml;base64,aGVsbG8=')).toBeUndefined()
    expect(safeAvatar('https://example.test/picture.jpg')).toBeUndefined()
  })
})
