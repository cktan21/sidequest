import { describe, expect, it, vi } from 'vitest'
import { defaultPreferences, type CampusEvent, type DemoData, type JournalEntry } from '@/domain/model'
import { deleteEntry, deleteRecap, entryRevision, MAX_PHOTO_BYTES, photoError, privateEntries, privateRecaps, safePhoto, saveEntry, saveRecap, selectedEntries } from './journal'
import { localSummaryProvider, summarySources } from './summary'
import { buildReplay, replayText, semesterRange } from './replay'

const now = '2026-11-26T12:00:00.000Z'
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDRsAAAAASUVORK5CYII='
function event(id: string): CampusEvent {
  return { id, title: `Event ${id}`, category: 'Arts', organiserId: 'host', summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English', beginnerFriendly: true, startAt: '2026-11-20T02:00:00.000Z', endAt: '2026-11-20T04:00:00.000Z', venue: '', meetingPoint: '', cost: 0, capacity: 20, screening: false, checkInCode: '1234', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published' }
}
function memory(id: string, ownerId = 'me'): JournalEntry {
  return { id, ownerId, eventId: id === 'other-secret' ? 'event-2' : 'event-1', text: `Private text for ${id}`, takeaway: `Takeaway for ${id}`, nextTime: `Next time for ${id}`, createdAt: now, updatedAt: now }
}
function fixture(): DemoData {
  return {
    version: 1, activePersonId: 'me', clock: { at: now, changedAt: 0, frozen: true },
    people: ['me', 'other'].map(id => ({ id, name: id, initials: id, colour: '', bio: '', role: 'student', preferences: defaultPreferences() })),
    organisers: [], events: [event('event-1'), event('event-2')], registrations: [], attendance: [], saves: [], signals: [], friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [],
    journals: [memory('mine'), memory('unselected'), memory('other-secret', 'other')],
    recaps: [{ id: 'my-recap', ownerId: 'me', entryIds: ['mine'], text: 'private recap text', createdAt: now }, { id: 'their-recap', ownerId: 'other', entryIds: ['other-secret'], text: 'another profile recap', createdAt: now }],
  }
}
const options = { entryIds: [] as string[], includePhotos: false, includeStats: false, startAt: '2026-10-31T16:00:00.000Z', endAt: '2026-11-30T16:00:00.000Z' }

describe('private journal boundary', () => {
  it('shows only the active owner and refuses a request for another profile', () => {
    const data = fixture()
    expect(privateEntries(data, 'me').map(entry => entry.id)).toEqual(['mine', 'unselected'])
    expect(privateEntries(data, 'other')).toEqual([])
    expect(privateRecaps(data, 'me').map(recap => recap.id)).toEqual(['my-recap'])
    expect(privateRecaps(data, 'other')).toEqual([])
    expect(() => selectedEntries(data, 'me', ['other-secret'])).toThrow('no longer available')
  })

  it('does not show corrupted recaps referencing someone else’s writing', () => {
    const data = fixture()
    data.recaps.push({ id: 'bad', ownerId: 'me', entryIds: ['mine', 'other-secret'], text: 'leaked', createdAt: now })
    expect(privateRecaps(data, 'me').map(item => item.id)).toEqual(['my-recap'])
  })

  it('prevents overwrites/deletes across profiles and stale writes after a persona switch', () => {
    const data = fixture()
    const input = { eventId: 'event-1', text: 'new', takeaway: '', nextTime: '' }
    expect(() => saveEntry(data, 'me', 'other-secret', input, now)).toThrow('not available')
    expect(() => deleteEntry(data, 'me', 'other-secret')).toThrow('not available')
    expect(() => deleteRecap(data, 'me', 'their-recap')).toThrow('not available')
    data.activePersonId = 'other'
    expect(() => saveEntry(data, 'me', 'new', input, now)).toThrow('profile changed')
    expect(() => saveRecap(data, 'me', 'new', ['mine'], 'text', now)).toThrow('profile changed')
    expect(data.journals.find(entry => entry.id === 'other-secret')?.text).toBe('Private text for other-secret')
  })

  it('persists private edits without changing attendance, rewards or visibility settings', () => {
    const data = fixture()
    const originalPreferences = structuredClone(data.people[0]!.preferences)
    const later = '2026-11-27T01:00:00.000Z'
    saveEntry(data, 'me', 'mine', { eventId: 'event-2', text: '  honest update  ', takeaway: '', nextTime: 'try again', photo }, later)
    expect(data.journals.find(entry => entry.id === 'mine')).toMatchObject({ text: 'honest update', createdAt: now, updatedAt: later, eventId: 'event-2', photo })
    expect(data.people[0]!.preferences).toEqual(originalPreferences)
    expect(data.attendance).toEqual([])
    expect(data.notices).toEqual([])
    expect(data.goals).toEqual([])
  })

  it('removes copied text in dependent kept recaps when a memory is deleted', () => {
    const data = fixture()
    data.recaps.push({ id: 'unrelated', ownerId: 'me', entryIds: ['unselected'], text: 'keep this', createdAt: now })
    deleteEntry(data, 'me', 'mine')
    expect(data.journals.map(entry => entry.id)).toEqual(['unselected', 'other-secret'])
    expect(data.recaps.map(recap => recap.id)).toEqual(['their-recap', 'unrelated'])
  })

  it('requires an event and meaningful content, allowing a photo-only memory', () => {
    const data = fixture()
    expect(() => saveEntry(data, 'me', 'new', { eventId: 'missing', text: 'test', takeaway: '', nextTime: '' }, now)).toThrow('available event')
    expect(() => saveEntry(data, 'me', 'new', { eventId: 'event-1', text: ' ', takeaway: '', nextTime: '' }, now)).toThrow('Add a note or photo')
    expect(saveEntry(data, 'me', 'new', { eventId: 'event-1', text: '', takeaway: '', nextTime: '', photo }, now).photo).toBe(photo)
  })

  it('does not resurrect a deleted memory or overwrite a concurrent edit from a stale form', () => {
    const data = fixture()
    const input = { eventId: 'event-1', text: 'stale form', takeaway: '', nextTime: '' }
    const deletedRevision = entryRevision(data.journals[0]!)
    const editedRevision = entryRevision(data.journals[1]!)
    deleteEntry(data, 'me', 'mine')
    expect(() => saveEntry(data, 'me', 'mine', input, now, deletedRevision)).toThrow('another tab')
    // A frozen demo clock can give two edits the same timestamp.
    data.journals.find(entry => entry.id === 'unselected')!.text = 'newer writing'
    expect(() => saveEntry(data, 'me', 'unselected', input, now, editedRevision)).toThrow('another tab')
  })
})

describe('local recap provider', () => {
  it('gets only explicitly selected writing, not metadata, photos, other entries or the database', () => {
    const data = fixture()
    data.journals[0]!.photo = photo
    const sources = summarySources(data, 'me', ['mine'])
    expect(sources).toEqual([{ id: 'mine', text: 'Private text for mine', takeaway: 'Takeaway for mine', nextTime: 'Next time for mine' }])
    expect(JSON.stringify(sources)).not.toContain(photo)
    expect(JSON.stringify(sources)).not.toContain('other-secret')
    expect(() => summarySources(data, 'me', ['mine', 'other-secret'])).toThrow()
  })

  it('makes deterministic grouped extracts with no invented content or requests', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    try {
      const sources = [{ id: 'a', text: 'I tried pottery.\nThis second line is not extracted.', takeaway: 'Wet hands helped.', nextTime: 'Bring an apron.' }, { id: 'b', text: 'I met a friend.', takeaway: '', nextTime: '' }]
      const result = await localSummaryProvider.summarise(sources)
      expect(result).toEqual({ entryIds: ['a', 'b'], text: 'What happened\n• I tried pottery.\n• I met a friend.\n\nTakeaways\n• Wet hands helped.\n\nNext time\n• Bring an apron.' })
      expect(await localSummaryProvider.summarise(sources)).toEqual(result)
      expect(request).not.toHaveBeenCalled()
    } finally { request.mockRestore() }
  })

  it('does not produce a fabricated recap for photos or empty sections', () => {
    expect(() => localSummaryProvider.summarise([{ id: 'photo', text: '', takeaway: '', nextTime: '' }])).toThrow('only contain photos')
    expect(() => summarySources(fixture(), 'me', [])).toThrow('Select between')
  })

  it('keeps edited drafts only by an explicit save and deletes recaps without removing sources', () => {
    const data = fixture()
    const originalCount = data.recaps.length
    localSummaryProvider.summarise(summarySources(data, 'me', ['mine']))
    expect(data.recaps).toHaveLength(originalCount)
    saveRecap(data, 'me', 'new-recap', ['mine'], 'My corrected wording', now)
    expect(data.recaps.at(-1)?.text).toBe('My corrected wording')
    deleteRecap(data, 'me', 'new-recap')
    expect(data.journals.some(entry => entry.id === 'mine')).toBe(true)
  })

  it('rejects private sources and another profile’s recap identifier', () => {
    const data = fixture()
    expect(() => saveRecap(data, 'me', 'new', ['other-secret'], 'text', now)).toThrow()
    expect(() => saveRecap(data, 'me', 'their-recap', ['mine'], 'text', now)).toThrow('not available')
  })
})

describe('explicit replay export', () => {
  it('an unselected replay contains no writing, photos, summaries, identities, or stats', () => {
    const data = fixture()
    data.journals[0]!.photo = photo
    const result = buildReplay(data, 'me', options, now)
    expect(result.memories).toEqual([])
    expect(result.stats).toBeUndefined()
    const serialized = JSON.stringify(result)
    for (const privateValue of ['Private text', 'Takeaway', 'Next time', 'private recap', 'other-secret', photo, 'ownerId', 'people', 'preferences']) expect(serialized).not.toContain(privateValue)
  })

  it('includes exactly the selected memory and independently opts in to its photo', () => {
    const data = fixture()
    data.journals[0]!.photo = photo
    const result = buildReplay(data, 'me', { ...options, entryIds: ['mine'] }, now)
    expect(result.memories).toHaveLength(1)
    expect(result.memories[0]).toEqual({ event: 'Event event-1', eventAt: '2026-11-20T02:00:00.000Z', text: 'Private text for mine', takeaway: 'Takeaway for mine', nextTime: 'Next time for mine' })
    expect(JSON.stringify(result)).not.toContain('unselected')
    expect(JSON.stringify(result)).not.toContain('recap text')
    expect(buildReplay(data, 'me', { ...options, entryIds: ['mine'], includePhotos: true }, now).memories[0]?.photo).toBe(photo)
    expect(replayText(result)).toContain('Private text for mine')
    expect(replayText(result)).toContain('1 Nov 2026 – 30 Nov 2026 (Singapore time)')
  })

  it('rejects a foreign, deleted or stale-profile selection instead of exposing it', () => {
    const data = fixture()
    expect(() => buildReplay(data, 'me', { ...options, entryIds: ['other-secret'] }, now)).toThrow()
    expect(() => buildReplay(data, 'me', { ...options, entryIds: ['deleted'] }, now)).toThrow()
    data.activePersonId = 'other'
    expect(() => buildReplay(data, 'me', { ...options, entryIds: ['mine'] }, now)).toThrow('profile changed')
  })

  it('counts unique confirmed occurrences only, using recorded category and Singapore boundaries', () => {
    const data = fixture()
    const base = { personId: 'me', organiserId: 'host', category: 'Sports' as const, updatedAt: now, audit: [] }
    data.attendance = [
      { ...base, id: 'a', eventId: 'event-1', status: 'confirmed', occurredAt: options.startAt },
      { ...base, id: 'duplicate', eventId: 'event-1', status: 'confirmed', occurredAt: options.startAt },
      { ...base, id: 'pending', eventId: 'pending', status: 'pending', occurredAt: now },
      { ...base, id: 'corrected', eventId: 'corrected', status: 'corrected', occurredAt: now },
      { ...base, id: 'other', personId: 'other', eventId: 'other', status: 'confirmed', occurredAt: now },
      { ...base, id: 'future', eventId: 'future', status: 'confirmed', occurredAt: '2026-11-27T00:00:00.000Z' },
      { ...base, id: 'before', eventId: 'before', status: 'confirmed', occurredAt: '2026-10-31T15:59:59.999Z' },
      { ...base, id: 'end', eventId: 'end', status: 'confirmed', occurredAt: options.endAt },
    ]
    expect(buildReplay(data, 'me', { ...options, includeStats: true }, now).stats).toEqual({ confirmedEvents: 1, categories: [{ category: 'Sports', events: 1 }] })
    expect(buildReplay(data, 'me', { ...options, includeStats: true }, now).memories).toEqual([])
  })

  it('updates stats after an attendance correction without changing the private memory', () => {
    const data = fixture()
    data.attendance.push({ id: 'a', personId: 'me', organiserId: 'host', category: 'Arts', eventId: 'event-1', status: 'confirmed', occurredAt: now, updatedAt: now, audit: [] })
    expect(buildReplay(data, 'me', { ...options, includeStats: true }, now).stats?.confirmedEvents).toBe(1)
    data.attendance[0]!.status = 'corrected'
    expect(buildReplay(data, 'me', { ...options, includeStats: true }, now).stats?.confirmedEvents).toBe(0)
    expect(data.journals[0]!.text).toBe('Private text for mine')
  })

  it('honours a newer correction even when an older duplicate still says confirmed', () => {
    const data = fixture()
    const record = { personId: 'me', organiserId: 'host', category: 'Arts' as const, eventId: 'event-1', occurredAt: '2026-11-20T02:00:00.000Z', audit: [] }
    data.attendance.push({ ...record, id: 'old', status: 'confirmed', updatedAt: '2026-11-20T04:00:00.000Z' }, { ...record, id: 'corrected', status: 'corrected', updatedAt: now })
    expect(buildReplay(data, 'me', { ...options, includeStats: true }, now).stats?.confirmedEvents).toBe(0)
  })

  it('uses the Singapore half-year even across UTC midnight', () => {
    expect(semesterRange('2026-06-30T16:00:00.000Z')).toEqual({ startAt: '2026-06-30T16:00:00.000Z', endAt: '2026-12-31T16:00:00.000Z' })
    expect(semesterRange('2026-06-30T15:59:59.000Z')).toEqual({ startAt: '2025-12-31T16:00:00.000Z', endAt: '2026-06-30T16:00:00.000Z' })
  })
})

describe('photo limits and safe rendering', () => {
  it('allows a small real image and rejects oversized or executable formats', () => {
    expect(photoError({ type: 'image/png', size: MAX_PHOTO_BYTES })).toBeUndefined()
    expect(photoError({ type: 'image/png', size: MAX_PHOTO_BYTES + 1 })).toContain('2 MB')
    expect(photoError({ type: 'image/svg+xml', size: 100 })).toContain('JPEG')
    expect(photoError({ type: 'image/png', size: 0 })).toContain('empty')
    expect(safePhoto(photo)).toBe(photo)
    expect(safePhoto('data:image/svg+xml;base64,PHN2Zz4=')).toBeUndefined()
    expect(safePhoto('data:image/png;base64,PHNjcmlwdD4=')).toBeUndefined()
    expect(safePhoto('https://tracker.example/photo.png')).toBeUndefined()
  })
})
