import { describe, expect, it } from 'vitest'
import { defaultPreferences, type CampusEvent, type DemoData, type RegistrationStatus } from '@/domain/model'
import { refreshOffers, confirmAttendance, correctAttendance } from '@/features/booking/commands'
import { cancelEvent, emptyEvent, publishEvent, repeatEvent, saveEvent, sendEventUpdate, validateEvent, type EventDetails } from './commands'

const now = '2026-11-28T04:00:00.000Z'
function details(): EventDetails {
  return { ...emptyEvent(now), title: 'Open studio', summary: 'An afternoon of drawing.', description: 'Sketch objects and share techniques.',
    firstMinutes: 'Meet the host at the door.', preparation: 'Bring a pencil.', accessibility: 'Step-free entry and seating.', eligibility: 'All students welcome.',
    language: 'English', startAt: '2026-12-01T06:00:00.000Z', endAt: '2026-12-01T08:00:00.000Z', venue: 'Studio 2', meetingPoint: 'Studio entrance', capacity: 2 }
}
function fixture(): DemoData {
  const event: CampusEvent = { ...details(), id: 'event', organiserId: 'host', status: 'published' }
  return { version: 1, activePersonId: 'owner', clock: { at: now, changedAt: 0, frozen: true },
    people: [
      { id: 'owner', name: 'Host', initials: 'H', role: 'organiser', organiserId: 'host', colour: '#fff', bio: '', preferences: defaultPreferences() },
      { id: 'other-owner', name: 'Other host', initials: 'O', role: 'organiser', organiserId: 'other-host', colour: '#fff', bio: '', preferences: defaultPreferences() },
      ...['student-a', 'student-b', 'student-c'].map(id => ({ id, name: id, initials: 'S', role: 'student' as const, colour: '#fff', bio: '', preferences: defaultPreferences() })),
    ], organisers: [{ id: 'host', name: 'Studio group', bio: '', contact: 'demo@example.test', verified: false }, { id: 'other-host', name: 'Another group', bio: '', contact: 'demo@example.test', verified: false }],
    events: [event], registrations: [], attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [] }
}
function registration(data: DemoData, personId: string, status: RegistrationStatus, extra = {}) {
  data.registrations.push({ id: personId, eventId: 'event', personId, status, createdAt: now, updatedAt: now, ...extra })
}

describe('organiser event lifecycle', () => {
  it('creates an unpublished draft owned by the current host and publishes only explicitly', () => {
    const data = fixture()
    const id = saveEvent(data, 'owner', details(), now)
    const created = data.events.find(event => event.id === id)!
    expect(created).toMatchObject({ status: 'draft', organiserId: 'host' })
    expect(id).not.toBe('event')
    publishEvent(data, 'owner', id, now)
    expect(created.status).toBe('published')
    expect(publishEvent(data, 'owner', id, now)).toBe(id)
  })

  it('rejects students and another organiser for event management', () => {
    const data = fixture()
    expect(() => saveEvent(data, 'student-a', details(), now)).toThrow('organiser profile')
    expect(() => saveEvent(data, 'other-owner', details(), now, 'event')).toThrow('your group')
    expect(() => cancelEvent(data, 'other-owner', 'event', 'Venue closed.', now)).toThrow('your group')
    expect(() => sendEventUpdate(data, 'student-a', 'event', 'Hello', now)).toThrow('organiser profile')
  })

  it('prevents extra form properties from changing ownership, status or event identity', () => {
    const data = fixture()
    const input = { ...details(), organiserId: 'other-host', status: 'cancelled', id: 'injected', repeatOf: 'fake-series' }
    saveEvent(data, 'owner', input, now, 'event')
    expect(data.events[0]).toMatchObject({ id: 'event', organiserId: 'host', status: 'published' })
    expect(data.events[0]?.repeatOf).toBeUndefined()
  })

  it('allows incomplete drafts but requires practical details and accessible media before publication', () => {
    const data = fixture()
    const id = saveEvent(data, 'owner', { ...emptyEvent(now), title: 'Work in progress' }, now)
    expect(() => publishEvent(data, 'owner', id, now)).toThrow('short summary')
    expect(() => validateEvent({ ...details(), poster: 'media/poster.svg', posterAlt: '' }, true)).toThrow('image description')
    expect(() => validateEvent({ ...details(), video: 'media/clip.mp4' }, true)).toThrow('captions')
    expect(() => validateEvent({ ...details(), poster: 'https://example.test/image.png' })).toThrow('local media/')
    expect(() => validateEvent({ ...details(), poster: 'media/../private.svg' })).toThrow('local media/')
  })

  it('rejects impossible dates, fractional capacity and negative or invalid costs', () => {
    expect(() => validateEvent({ ...details(), endAt: details().startAt })).toThrow('end time')
    expect(() => validateEvent({ ...details(), startAt: '' })).toThrow('end time')
    expect(() => validateEvent({ ...details(), capacity: 2.5 })).toThrow('whole number')
    expect(() => validateEvent({ ...details(), cost: -1 })).toThrow('cost')
    expect(() => validateEvent({ ...details(), cost: Number.NaN })).toThrow('cost')
    expect(() => validateEvent({ ...details(), cost: 1.005 })).toThrow('decimal places')
  })

  it('preserves valid seeded media paths when editing and repeating a session', () => {
    const data = fixture()
    const mediaDetails = { ...details(), poster: '/media/posters/studio.svg', posterAlt: 'An illustrated studio', video: '/media/clips/studio.mp4', captions: '/media/clips/studio.vtt' }
    saveEvent(data, 'owner', mediaDetails, now, 'event')
    const [id] = repeatEvent(data, 'owner', 'event', '2026-12-08T06:00:00.000Z', 1, 7, now)
    expect(data.events.find(event => event.id === id)).toMatchObject({ poster: '/media/posters/studio.svg', video: '/media/clips/studio.mp4', captions: '/media/clips/studio.vtt' })
  })

  it('does not shrink capacity below confirmed places and unexpired offers', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    registration(data, 'student-b', 'offered', { offeredUntil: '2026-11-28T06:00:00.000Z' })
    expect(() => saveEvent(data, 'owner', { ...details(), capacity: 1 }, now, 'event')).toThrow('2 confirmed or offered')
    expect(data.events[0]?.capacity).toBe(2)
  })

  it('capacity expansion offers a place without silently confirming the waitlisted student', () => {
    const data = fixture()
    data.events[0]!.capacity = 1
    registration(data, 'student-a', 'confirmed')
    registration(data, 'student-b', 'waitlisted')
    saveEvent(data, 'owner', { ...details(), capacity: 2 }, now, 'event')
    refreshOffers(data, now)
    expect(data.registrations[1]?.status).toBe('offered')
    expect(data.registrations[1]?.offeredUntil).toBeDefined()
    expect(data.attendance).toHaveLength(0)
  })

  it('locks booking mode while active registrations exist', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    expect(() => saveEvent(data, 'owner', { ...details(), screening: true }, now, 'event')).toThrow('booking method is locked')
  })

  it('locks started sessions and keeps attendance snapshots unchanged during review', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    const later = '2026-12-02T04:00:00.000Z'
    confirmAttendance(data, 'owner', 'student-a', 'event', later)
    const snapshot = { occurredAt: data.attendance[0]!.occurredAt, category: data.attendance[0]!.category, organiserId: data.attendance[0]!.organiserId }
    expect(() => saveEvent(data, 'owner', { ...details(), category: 'Sports' }, later, 'event')).toThrow('locked')
    expect(() => cancelEvent(data, 'owner', 'event', 'Late cancellation', later)).toThrow('started')
    correctAttendance(data, 'owner', 'student-a', 'event', 'Wrong participant recorded.', later)
    expect(data.attendance[0]).toMatchObject({ ...snapshot, status: 'corrected' })
    expect(data.attendance[0]!.audit).toHaveLength(2)
  })

  it('notifies each participant once of practical changes, excluding private data and check-in codes', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    registration(data, 'student-b', 'cancelled')
    const modified = { ...details(), venue: 'Studio 3', checkInCode: 'SECRET123' }
    saveEvent(data, 'owner', modified, now, 'event')
    expect(data.notices).toHaveLength(1)
    expect(data.notices[0]?.personId).toBe('student-a')
    expect(data.notices[0]?.body).not.toContain('SECRET123')
    saveEvent(data, 'owner', modified, now, 'event')
    expect(data.notices).toHaveLength(1)
  })

  it('cancels all active places and plans, retains attendance history and makes cancellation idempotent', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    registration(data, 'student-b', 'offered', { offeredUntil: '2026-11-28T06:00:00.000Z' })
    data.sharedPlans.push({ id: 'plan', inviteId: 'invite', eventId: 'event', creatorId: 'student-a', partnerId: 'student-c', at: now, location: 'Lobby', status: 'accepted' })
    data.arrivalPlans.push({ personId: 'student-a', eventId: 'event', leaveAt: now, from: 'Home' })
    cancelEvent(data, 'owner', 'event', 'The venue is unavailable.', now)
    expect(data.events[0]).toMatchObject({ status: 'cancelled', cancelReason: 'The venue is unavailable.' })
    expect(data.registrations.every(row => row.status === 'cancelled' && !row.offeredUntil)).toBe(true)
    expect(data.sharedPlans[0]?.status).toBe('cancelled')
    expect(data.arrivalPlans).toHaveLength(0)
    expect(data.notices).toHaveLength(3)
    cancelEvent(data, 'owner', 'event', 'The venue is unavailable.', now)
    expect(data.notices).toHaveLength(3)
    expect(() => publishEvent(data, 'owner', 'event', now)).toThrow('cannot be republished')
  })

  it('requires a visible reason before cancellation without partially mutating state', () => {
    const data = fixture()
    expect(() => cancelEvent(data, 'owner', 'event', '', now)).toThrow('cancellation reason')
    expect(data.events[0]?.status).toBe('published')
    expect(data.notices).toHaveLength(0)
  })

  it('creates independent recurring drafts and never copies registrations or attendance', () => {
    const data = fixture()
    registration(data, 'student-a', 'confirmed')
    const ids = repeatEvent(data, 'owner', 'event', '2026-12-08T06:00:00.000Z', 3, 7, now)
    expect(new Set(ids).size).toBe(3)
    expect(data.events.slice(1).map(row => row.startAt)).toEqual(['2026-12-08T06:00:00.000Z', '2026-12-15T06:00:00.000Z', '2026-12-22T06:00:00.000Z'])
    expect(data.events.slice(1).every(row => row.status === 'draft' && row.repeatOf === 'event')).toBe(true)
    expect(data.events[1]?.endAt).toBe('2026-12-08T08:00:00.000Z')
    expect(new Set(data.events.map(row => row.checkInCode)).size).toBe(4)
    expect(data.registrations).toHaveLength(1)
    expect(data.attendance).toHaveLength(0)
  })

  it('validates recurring sessions as a batch before adding any copies', () => {
    const data = fixture()
    repeatEvent(data, 'owner', 'event', '2026-12-15T06:00:00.000Z', 1, 7, now)
    expect(() => repeatEvent(data, 'owner', 'event', '2026-12-08T06:00:00.000Z', 3, 7, now)).toThrow('already uses')
    expect(data.events).toHaveLength(2)
    expect(() => repeatEvent(data, 'owner', 'event', '2026-12-08T06:00:00.000Z', 100, 7, now)).toThrow('1 and 12')
    expect(() => repeatEvent(data, 'owner', 'event', now, 1, 7, now)).toThrow('future date')
  })

  it('does not duplicate the original session when repeating a later occurrence', () => {
    const data = fixture()
    const [child] = repeatEvent(data, 'owner', 'event', '2026-12-08T06:00:00.000Z', 1, 7, now)
    expect(() => repeatEvent(data, 'owner', child!, details().startAt, 1, 7, now)).toThrow('already uses')
    expect(data.events).toHaveLength(2)
  })

  it('sends plain-text updates once per active participant and rejects empty audiences', () => {
    const data = fixture()
    expect(() => sendEventUpdate(data, 'owner', 'event', 'Bring a jacket.', now)).toThrow('no participants')
    registration(data, 'student-a', 'confirmed')
    registration(data, 'student-b', 'waitlisted')
    registration(data, 'student-c', 'declined')
    expect(sendEventUpdate(data, 'owner', 'event', '<script>example</script>', now)).toBe(2)
    expect(data.notices.map(row => row.personId)).toEqual(['student-a', 'student-b'])
    expect(data.notices[0]?.body).toBe('<script>example</script>')
    expect(() => sendEventUpdate(data, 'owner', 'event', ' ', now)).toThrow('Write an update')
  })
})
