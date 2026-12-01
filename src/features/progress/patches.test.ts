import { describe, expect, it } from 'vitest'
import type { Attendance, DemoData } from '@/domain/model'
import { confirmAttendance, correctAttendance } from '@/features/booking/commands'
import { profileDetails, updateProfile } from '@/features/profile/profile'
import { createSeed, SEED_IDS } from '@/seed'
import { patches, type PatchId } from './selectors'

const kevinId = 'p-kai'
const senId = 'demo-v3-campus-p-sen'
const lanternId = 'demo-v3-campus-e-lantern-shadows'
const fieldNotesId = 'demo-v3-campus-e-underpass-fieldnotes'
const communityPitchId = 'demo-v3-campus-e-community-in-90'
const locked = { earned: false, progress: 0 }

function patch(data: DemoData, personId: string, id: PatchId, now = data.clock.at) {
  return patches(data, personId, now).find((entry) => entry.id === id)
}

function attendance(data: DemoData, personId: string, eventId: string) {
  return data.attendance.find((row) => row.personId === personId && row.eventId === eventId)!
}

const offsetMs = (at: string, ms: number) => new Date(Date.parse(at) + ms).toISOString()

describe('creator and event patches', () => {
  it('gives seeded Kevin the Signature creator credit and three attendance editions', () => {
    const data = createSeed()
    const creator = patch(data, kevinId, 'sidequest-creator')
    expect(creator).toMatchObject({ name: 'SideQuest Creator', rarity: 'signature', kind: 'Creator credit', earned: true })
    expect(creator).not.toHaveProperty('earnedEventId')
    expect(patch(data, kevinId, 'lantern-shadows')).toMatchObject({
      name: 'Lantern Keeper', rarity: 'limited', kind: 'Special event', earned: true, earnedEventId: lanternId,
    })
    expect(patch(data, kevinId, 'field-notes')).toMatchObject({
      rarity: 'rare', kind: 'Unique opportunity', earned: true, earnedEventId: fieldNotesId,
    })
    expect(patch(data, kevinId, 'community-pitch')).toMatchObject({
      rarity: 'rare', kind: 'Unique opportunity', earned: true, earnedEventId: communityPitchId,
    })
  })

  it('shows seeded Sen’s Lantern Keeper patch to Kevin without granting creator credit', () => {
    const data = createSeed()
    const sen = data.people.find((person) => person.id === senId)!
    const details = profileDetails(data, kevinId, sen, data.clock.at)

    expect(details.access.friend).toBe(true)
    expect(details.collected?.map(({ id }) => id)).toContain('lantern-shadows')
    expect(details.collected?.map(({ id }) => id)).not.toContain('sidequest-creator')
    expect(patch(data, senId, 'sidequest-creator')).toBeUndefined()
  })

  it('gives Amira and Jules an earned postcard edition that Kevin did not attend', () => {
    const data = createSeed()
    for (const personId of ['p-amira', 'p-jules']) {
      expect(patch(data, personId, 'nowhere-postcard')).toMatchObject({ rarity: 'limited', earned: true, earnedEventId: 'e-riso-02' })
    }
    expect(patch(data, kevinId, 'nowhere-postcard')).toMatchObject(locked)
  })

  it('does not transfer creator credit through a display name or persona switch', () => {
    const data = createSeed()
    const originalName = data.people.find((person) => person.id === kevinId)!.name
    data.attendance = []
    updateProfile(data, kevinId, { name: 'Window Seat', nickname: '', bio: '' })
    data.activePersonId = senId
    updateProfile(data, senId, { name: originalName, nickname: '', bio: '' })

    expect(patches(data, kevinId, data.clock.at).filter(({ earned }) => earned).map(({ id }) => id)).toEqual(['sidequest-creator'])
    expect(patch(data, senId, 'sidequest-creator')).toBeUndefined()
  })

  it('hides earned and pinned editions when sharing is off or the viewer is not a friend', () => {
    const data = createSeed()
    const sen = data.people.find((person) => person.id === senId)!
    const detailsFor = (viewer: string) => profileDetails(data, viewer, sen, data.clock.at)
    sen.featuredPatches = ['lantern-shadows']
    sen.preferences.shareEvents = false
    sen.preferences.sharePatches = true
    expect(detailsFor(kevinId)).toMatchObject({
      access: { friend: true, patches: true }, activity: null, pinned: [{ id: 'lantern-shadows' }],
    })
    expect(detailsFor(SEED_IDS.newcomer)).toMatchObject({
      access: { identity: true, friend: false, patches: false }, collected: null, pinned: null,
    })

    sen.preferences.sharePatches = false
    expect(detailsFor(kevinId)).toMatchObject({
      access: { friend: true, patches: false }, collected: null, pinned: null,
    })
    expect(detailsFor(senId)).toMatchObject({ access: { own: true, patches: true }, pinned: [{ id: 'lantern-shadows' }] })
  })

  it('ignores unrelated attendance, pending check-ins, and superseded confirmations', () => {
    const data = createSeed()
    const lantern = attendance(data, kevinId, lanternId)
    const fieldNotes = attendance(data, kevinId, fieldNotesId)
    const unrelated = attendance(data, kevinId, 'e-riso-01')
    data.attendance = [unrelated, attendance(data, senId, lanternId)]
    expect(patch(data, kevinId, 'lantern-shadows')).toMatchObject(locked)

    const correctedAt = data.clock.at
    data.attendance.push(
      { ...lantern, status: 'pending', audit: [{ at: lantern.updatedAt, actorId: kevinId, status: 'pending' }] },
      fieldNotes,
      {
        ...fieldNotes, id: 'field-notes-correction', status: 'corrected', updatedAt: correctedAt,
        audit: [...fieldNotes.audit, { at: correctedAt, actorId: fieldNotes.audit[0]!.actorId, status: 'corrected' }],
      },
    )
    expect(patch(data, kevinId, 'lantern-shadows')).toMatchObject(locked)
    expect(patch(data, kevinId, 'field-notes')).toMatchObject(locked)
  })

  it('unlocks an edition at the confirmation time, not when attendance occurred', () => {
    const data = createSeed()
    const lantern = attendance(data, kevinId, lanternId)
    const beforeConfirmation = offsetMs(lantern.updatedAt, -1)

    expect(Date.parse(lantern.occurredAt)).toBeLessThan(Date.parse(beforeConfirmation))
    expect(patch(data, kevinId, 'lantern-shadows', beforeConfirmation)).toMatchObject(locked)
    expect(patch(data, kevinId, 'lantern-shadows', lantern.updatedAt)).toMatchObject({ earned: true, earnedEventId: lanternId })
  })
})

describe('Host’s Mark', () => {
  it('credits a real host’s confirmation only after the session ends and revokes it when corrected', () => {
    const data = createSeed()
    const { organiser: hostId, student: attendeeId, pendingCheckInEvent: eventId } = SEED_IDS
    const session = data.events.find((event) => event.id === eventId)!
    data.attendance = [attendance(data, attendeeId, eventId)]
    expect(patch(data, hostId, 'event-maker', session.endAt)).toMatchObject(locked)

    confirmAttendance(data, hostId, attendeeId, eventId, data.clock.at)
    expect(patch(data, hostId, 'event-maker', data.clock.at)).toMatchObject(locked)
    expect(patch(data, hostId, 'event-maker', session.endAt)).toMatchObject({
      name: 'Host’s Mark', rarity: 'rare', kind: 'Organiser', earned: true, earnedEventId: eventId,
    })

    const correctedAt = offsetMs(session.endAt, 1)
    correctAttendance(data, hostId, attendeeId, eventId, 'Roster correction', correctedAt)
    expect(patch(data, hostId, 'event-maker', correctedAt)).toMatchObject(locked)
  })

  it('rejects attendance with no qualifying host audit and never grants the patch to a student', () => {
    const data = createSeed()
    const hostId = SEED_IDS.organiser
    const student = data.people.find((person) => person.id === SEED_IDS.friend)!
    const confirmed = attendance(data, kevinId, 'e-riso-01')
    const session = data.events.find((event) => event.id === confirmed.eventId)!
    // A student audit is not valid even if their profile carries a matching group ID.
    student.organiserId = session.organiserId
    const otherGroup = attendance(data, kevinId, 'e-run-01')
    const withAudit = (record: Attendance, actorId: string, status: Attendance['status'] = 'confirmed'): Attendance => ({
      ...record, audit: [{ at: record.updatedAt, actorId, status }],
    })
    const cases = [
      { label: 'no audit', record: { ...confirmed, audit: [] } },
      { label: 'a student audit', record: withAudit(confirmed, student.id) },
      { label: 'a pending audit', record: withAudit(confirmed, hostId, 'pending') },
      { label: 'audit on another group’s session', record: withAudit(otherGroup, hostId) },
    ]
    for (const { label, record } of cases) {
      data.attendance = [record]
      expect(patch(data, hostId, 'event-maker'), label).toMatchObject(locked)
      expect(patch(data, student.id, 'event-maker'), label).toBeUndefined()
    }
  })
})
