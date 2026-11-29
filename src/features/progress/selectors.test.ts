import { describe, expect, it } from 'vitest'
import { defaultPreferences } from '@/domain/model'
import type { Attendance, CampusEvent, DemoData, Friendship, Invite, Person, Preferences, Registration, SharedPlan } from '@/domain/model'
import { attendanceHistory, firstTwoProgress, leaderboard, patches, previousSeasons, rankedAttendance, seasonAt, seasonScore, setFirstTwoGoal, streaks, suggestNextEvent, verifiedAttendance } from './selectors'

const student = 'alex'
const partner = 'bea'
const otherPartner = 'cam'
const now = '2026-11-28T12:00:00+08:00'
const seasonOne = { number: 1, startAt: '2026-11-01T16:00:00.000Z', endAt: '2026-11-29T16:00:00.000Z' }
const seasonTwo = { number: 2, startAt: '2026-11-29T16:00:00.000Z', endAt: '2026-12-27T16:00:00.000Z' }
const agreedAt = '2026-11-01T12:00:00+08:00'

function person(id: string, preferences: Partial<Preferences> = {}): Person {
  return { id, name: id, initials: id[0].toUpperCase(), colour: '#123456', bio: '', role: 'student', preferences: { ...defaultPreferences(), ...preferences } }
}

function friendship(a: string, b: string): Friendship {
  return { id: `${a}-${b}`, personIds: [a, b], at: agreedAt }
}

function fixture(overrides: Partial<DemoData> = {}): DemoData {
  return {
    version: 1, activePersonId: student, clock: { at: now, changedAt: 0, frozen: true },
    people: [person(student), person(partner), person(otherPartner)],
    organisers: [], events: [], registrations: [], attendance: [], saves: [], signals: [],
    friendships: [], invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [],
    notices: [], journals: [], recaps: [], ...overrides,
  }
}

function checkIn(eventId: string, occurredAt: string, overrides: Partial<Attendance> = {}): Attendance {
  const personId = overrides.personId ?? student
  const record: Attendance = {
    id: `${personId}-${eventId}`, personId, eventId, occurredAt, updatedAt: occurredAt,
    status: 'confirmed', organiserId: 'arts-club', category: 'Arts', audit: [], ...overrides,
  }
  return { ...record, audit: [{ at: record.updatedAt, actorId: record.organiserId, status: record.status }] }
}

function corrected(record: Attendance, updatedAt = '2026-11-24T09:00:00+08:00'): Attendance {
  return {
    ...record, status: 'corrected', updatedAt,
    audit: [...record.audit, { at: updatedAt, actorId: record.organiserId, status: 'corrected', reason: 'Roster correction' }],
  }
}

const eventIds = (records: Attendance[]) => records.map(({ eventId }) => eventId)
const patchById = (data: DemoData, at = now) => Object.fromEntries(patches(data, student, at).map((patch) => [patch.id, patch]))

describe('verifiedAttendance', () => {
  it('keeps distinct past confirmations for the selected student in occurrence and event ID order', () => {
    const first = checkIn('first', '2026-11-07T14:00:00Z')
    const data = fixture({ attendance: [
      checkIn('tie-z', '2026-11-08T07:00:00+08:00'),
      checkIn('pending', '2026-11-04T10:00:00+08:00', { status: 'pending' }),
      checkIn('future', '2026-11-28T12:00:00.001+08:00'),
      { ...first, id: 'duplicate-first' },
      corrected(checkIn('corrected', '2026-11-04T12:00:00+08:00')),
      checkIn('other-student', '2026-11-04T12:00:00+08:00', { personId: partner }),
      checkIn('tie-a', '2026-11-07T23:00:00Z'),
      first,
    ] })

    expect(eventIds(verifiedAttendance(data, student, now))).toEqual(['first', 'tie-a', 'tie-z'])
  })
})

describe('rankedAttendance', () => {
  it('caps each Singapore week at its first two occurrences, breaking ties by event ID', () => {
    const records = [
      checkIn('tie-z', '2026-11-08T15:59:59.999Z'),
      checkIn('next-week', '2026-11-08T16:00:00.000Z'), // Monday midnight in Singapore, still Sunday UTC
      checkIn('tie-a', '2026-11-08T15:59:59.999Z'),
      checkIn('first', '2026-11-07T10:00:00+08:00', { updatedAt: '2026-11-10T10:00:00+08:00' }),
      checkIn('next-week-second', '2026-11-10T10:00:00+08:00'),
    ]

    expect(eventIds(rankedAttendance(records))).toEqual(['first', 'tie-a', 'next-week', 'next-week-second'])
  })
})

describe('seasons', () => {
  it('anchors season one on 2 November SGT and rolls exactly 28 days later', () => {
    expect(seasonAt('2026-11-02T00:00:00+08:00')).toEqual(seasonOne)
    expect(seasonAt('2026-11-29T15:59:59.999Z')).toEqual(seasonOne)
    expect(seasonAt('2026-11-30T00:00:00+08:00')).toEqual(seasonTwo)
  })

  it('scores at most eight points across four weeks without capping personal attendance', () => {
    const data = fixture({ attendance: ['02', '09', '16', '23'].flatMap((day) =>
      ['10', '11', '12'].map((hour) => checkIn(`${day}-${hour}`, `2026-11-${day}T${hour}:00:00+08:00`)),
    ) })

    expect(verifiedAttendance(data, student, now)).toHaveLength(12)
    expect(seasonScore(data, student, seasonOne, now)).toBe(8)
  })

  it('includes the start, excludes the end, and never scores future occurrences', () => {
    const beforeRollover = '2026-11-29T15:59:59.999Z'
    const afterRollover = '2026-11-30T00:01:00+08:00'
    const data = fixture({ attendance: [
      checkIn('before-season-one', '2026-11-01T15:59:59.999Z'),
      checkIn('season-one-start', '2026-11-02T00:00:00+08:00'),
      checkIn('season-one-last', '2026-11-29T15:59:59.998Z'),
      checkIn('season-two-start', '2026-11-30T00:00:00+08:00'),
      checkIn('future', '2026-11-30T00:02:00+08:00'),
    ] })

    expect(seasonScore(data, student, seasonTwo, beforeRollover)).toBe(0)
    expect(seasonScore(data, student, seasonOne, afterRollover)).toBe(2)
    expect(seasonScore(data, student, seasonTwo, afterRollover)).toBe(1)
  })
})

describe('streaks', () => {
  it('preserves a streak through an open empty week, then resets current but keeps best', () => {
    const records = [
      checkIn('same-week', '2026-11-12T10:00:00+08:00'),
      checkIn('first-week', '2026-11-08T15:59:59.999Z'),
      checkIn('restarted', '2026-11-23T09:00:00+08:00'),
      corrected(checkIn('not-a-streak-week', '2026-11-17T10:00:00+08:00'), '2026-11-18T10:00:00+08:00'),
      checkIn('second-week', '2026-11-08T16:00:00.000Z'),
    ]

    expect(streaks(records, '2026-11-22T15:59:59.999Z')).toEqual({ current: 2, best: 2 })
    expect(streaks(records, '2026-11-22T16:00:00.000Z')).toEqual({ current: 0, best: 2 })
    expect(streaks(records, '2026-11-23T12:00:00+08:00')).toEqual({ current: 1, best: 2 })
  })
})

describe('patches', () => {
  it('tracks distinct sessions, consecutive weeks, primary categories, and repeat organisers', () => {
    const first = checkIn('first-session', '2026-11-03T10:00:00+08:00')
    const otherOrganiser = checkIn('other-organiser', '2026-11-04T10:00:00+08:00', { organiserId: 'student-union' })
    const secondWeek = checkIn('second-week', '2026-11-10T10:00:00+08:00', { category: 'Sports' })
    const thirdWeek = checkIn('third-week', '2026-11-17T10:00:00+08:00', { category: 'Culture' })
    const excluded = corrected(checkIn('invalid-session', '2026-11-02T10:00:00+08:00', { category: 'Skills' }))
    const attendance = [secondWeek, { ...first, id: 'duplicate-first' }, otherOrganiser, excluded, first]

    expect(patchById(fixture({ attendance }), '2026-11-16T14:00:00+08:00')).toMatchObject({
      'first-step': { progress: 1, target: 1, earned: true, earnedEventId: first.eventId },
      rhythm: { progress: 3, target: 3, earned: true, earnedEventId: secondWeek.eventId },
      'three-week': { progress: 2, target: 3, earned: false },
      explorer: { progress: 2, target: 3, earned: false },
      'familiar-face': { progress: 2, target: 3, earned: false },
    })

    const afterGap = '2026-12-02T12:00:00+08:00'
    const withThirdWeek = fixture({ attendance: [thirdWeek, ...attendance] })
    expect(patchById(withThirdWeek, afterGap)).toMatchObject({
      rhythm: { earned: true, earnedEventId: secondWeek.eventId },
      'three-week': { earned: true, earnedEventId: thirdWeek.eventId },
      explorer: { earned: true, earnedEventId: thirdWeek.eventId },
      'familiar-face': { earned: true, earnedEventId: thirdWeek.eventId },
    })
  })
})

function sharedSession(eventId: string, occurredAt: string, fromId: string, toId: string, key = eventId) {
  const invite: Invite = { id: `invite-${key}`, eventId, fromId, toId, status: 'accepted', createdAt: agreedAt, updatedAt: agreedAt }
  const plan: SharedPlan = {
    id: `plan-${key}`, inviteId: invite.id, eventId, creatorId: fromId, partnerId: toId,
    at: occurredAt, location: 'Main entrance', status: 'accepted',
  }
  return {
    invite, plan,
    attendance: [fromId, toId].map((personId) => checkIn(eventId, occurredAt, { personId, id: `${personId}-${key}` })),
  }
}

function sharedFixture(...sessions: ReturnType<typeof sharedSession>[]): DemoData {
  return fixture({
    attendance: sessions.flatMap((session) => session.attendance),
    invites: sessions.map((session) => session.invite),
    sharedPlans: sessions.map((session) => session.plan),
    friendships: [friendship(student, partner), friendship(student, otherPartner)],
  })
}

describe('Together patch', () => {
  const first = sharedSession('first-visit', '2026-11-05T10:00:00+08:00', student, partner)
  const second = sharedSession('second-visit', '2026-11-12T10:00:00+08:00', partner, student)
  const inProgress = { progress: 1, target: 2, earned: false }

  it('earns on the second distinct mutually confirmed session with the same partner', () => {
    expect(patchById(sharedFixture(second, first)).together).toMatchObject({
      progress: 2, target: 2, earned: true, earnedEventId: second.invite.eventId,
    })
  })

  it('does not pool sessions with different partners or count a session twice', () => {
    const other = sharedSession('another-visit', '2026-11-13T10:00:00+08:00', student, otherPartner)
    const duplicate = sharedSession(first.invite.eventId, first.plan.at, partner, student, 'duplicate')

    expect(patchById(sharedFixture(first, other)).together).toMatchObject(inProgress)
    expect(patchById(sharedFixture(first, duplicate)).together).toMatchObject(inProgress)
  })

  const invalidConsent: { reason: string; invite?: Partial<Invite>; plan?: Partial<SharedPlan> }[] = [
    { reason: 'a pending invite', invite: { status: 'pending' } },
    { reason: 'a pending plan', plan: { status: 'pending' } },
    { reason: 'a plan without a linked invite', plan: { inviteId: 'missing-invite' } },
    { reason: 'an invite for another event', invite: { eventId: first.invite.eventId } },
    { reason: 'an invite for another participant', invite: { fromId: otherPartner } },
  ]

  it.each(invalidConsent)('does not credit $reason', ({ invite, plan }) => {
    const data = sharedFixture(first, { ...second, invite: { ...second.invite, ...invite }, plan: { ...second.plan, ...plan } })
    expect(patchById(data).together).toMatchObject(inProgress)
  })

  it('does not substitute a confirmed RSVP for confirmed attendance', () => {
    const data = sharedFixture(first, second)
    data.attendance = data.attendance.filter((row) => !(row.eventId === second.invite.eventId && row.personId === partner))
    data.registrations = [student, partner].map((personId) => ({
      id: `rsvp-${personId}`, personId, eventId: second.invite.eventId, status: 'confirmed', createdAt: agreedAt, updatedAt: agreedAt,
    }))

    expect(patchById(data).together).toMatchObject(inProgress)
  })

  it.each([student, partner])('revokes the award when %s has attendance corrected', (personId) => {
    const data = sharedFixture(first, second)
    expect(patchById(data).together).toMatchObject({ earned: true })

    data.attendance = data.attendance.map((row) =>
      row.eventId === second.invite.eventId && row.personId === personId ? corrected(row) : row,
    )

    const result = patchById(data).together
    expect(result).toMatchObject(inProgress)
    expect(result.earnedEventId).toBeUndefined()
  })
})

describe('leaderboard', () => {
  it('uses current scope-specific opt-ins, restricts Friends, and gives tied scores the same rank', () => {
    const both = { friendsBoard: true, campusBoard: true }
    const tiedFriend = person(partner, both)
    const data = fixture({
      people: [person(student, both), tiedFriend, person(otherPartner, { campusBoard: true }),
        person('dot', { friendsBoard: true }), person('guest', both), person('hidden')],
      friendships: [friendship(partner, student), friendship(student, otherPartner), friendship(student, 'dot'), friendship(student, 'hidden')],
      attendance: [
        ...[student, partner, otherPartner, 'dot', 'guest', 'hidden'].map((personId) =>
          checkIn('week-one', '2026-11-03T10:00:00+08:00', { personId }),
        ),
        ...[student, partner].map((personId) => checkIn('week-two', '2026-11-10T10:00:00+08:00', { personId })),
      ],
    })
    const board = (scope: 'friends' | 'campus') => Object.fromEntries(leaderboard(data, student, scope, seasonOne, now)
      .map(({ person: rowPerson, points, rank }) => [rowPerson.id, { points, rank }]))
    const leaders = { points: 2, rank: 1 }
    const follower = { points: 1, rank: expect.any(Number) }

    const friends = board('friends')
    expect(friends).toEqual({ alex: leaders, bea: leaders, dot: follower })
    expect(friends.dot.rank).toBeGreaterThan(friends.alex.rank)
    const campus = board('campus')
    expect(campus).toEqual({ alex: leaders, bea: leaders, cam: follower, guest: follower })
    expect(campus.cam.rank).toBe(campus.guest.rank)
    expect(campus.cam.rank).toBeGreaterThan(campus.alex.rank)

    tiedFriend.preferences.friendsBoard = false
    expect(board('friends')).not.toHaveProperty(partner)
    expect(board('campus')[partner]).toEqual(leaders)
  })
})

it('uses the latest correction for a duplicated event and shows an early check-in without credit', () => {
  const previous = checkIn('old-proof', '2026-11-24T10:00:00+08:00')
  const revision = corrected(previous, '2026-11-25T09:00:00+08:00')
  const early = checkIn('early', '2026-11-28T12:15:00+08:00', { status: 'pending', updatedAt: '2026-11-28T11:59:00+08:00' })
  const data = fixture({ attendance: [revision, early, previous] })

  expect(attendanceHistory(data, student, now)).toEqual([revision, early])
  expect(verifiedAttendance(data, student, now)).toEqual([])
})

it('keeps closed seasons in chronological results and no history at launch', () => {
  expect(previousSeasons(seasonOne)).toEqual([])
  expect(previousSeasons(seasonAt('2026-12-28T00:00:00+08:00'))).toEqual([seasonTwo, seasonOne])
})

it('starts an optional goal without taking credit from before selection and does not duplicate it', () => {
  const start = '2026-11-22T13:00:00+08:00'
  const data = fixture({ attendance: [
    checkIn('before-selection', '2026-11-22T12:00:00+08:00'),
    checkIn('first-new-event', '2026-11-23T12:00:00+08:00'),
    checkIn('pending', '2026-11-24T12:00:00+08:00', { status: 'pending' }),
  ] })
  setFirstTwoGoal(data, student, true, start)
  setFirstTwoGoal(data, student, true, now)
  expect(data.goals).toEqual([{ personId: student, startedAt: start, active: true }])
  expect(firstTwoProgress(verifiedAttendance(data, student, now), data.goals[0]!)).toBe(1)
  setFirstTwoGoal(data, student, false, now)
  expect(data.goals[0]?.active).toBe(false)
  expect(verifiedAttendance(data, student, now)).toHaveLength(2)
})

function candidate(id: string, startAt: string, overrides: Partial<CampusEvent> = {}): CampusEvent {
  return {
    id, title: id, category: 'Arts', organiserId: 'arts-club', summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English',
    beginnerFriendly: true, startAt, endAt: new Date(Date.parse(startAt) + 3_600_000).toISOString(), venue: 'Studio', meetingPoint: 'Front desk', cost: 0,
    capacity: 4, screening: false, checkInCode: '', poster: '', posterAlt: '', serviceStatus: 'not-applicable', status: 'published', ...overrides,
  }
}

it('suggests an available repeat after filtering conflicts, waitlists, cancellations and Singapore availability', () => {
  const past = candidate('past', '2026-11-24T17:00:00+08:00')
  const studentProfile = person(student, { availability: 'weekdays', interests: ['Skills'] })
  const weekday = '2026-11-30T18:00:00+08:00'
  const repeat = { repeatOf: past.id }
  const booked = candidate('booked', weekday)
  const events = [past, booked, candidate('conflict', weekday, repeat),
    candidate('weekend-in-sg', '2026-11-29T01:00:00+08:00', repeat),
    candidate('cancelled', '2026-12-02T18:00:00+08:00', { ...repeat, status: 'cancelled' }),
    candidate('full-after-offer', '2026-12-02T18:00:00+08:00', { ...repeat, capacity: 1 }),
    candidate('waitlist-has-first-claim', '2026-12-02T18:00:00+08:00', { ...repeat, capacity: 1 }),
    candidate('interest-first', '2026-12-03T18:00:00+08:00', { category: 'Skills' }),
    candidate('repeat', '2026-12-04T18:00:00+08:00', repeat),
  ]
  const reservations: Registration[] = [
    { id: 'r1', personId: student, eventId: booked.id, status: 'confirmed', createdAt: now, updatedAt: now },
    { id: 'r2', personId: partner, eventId: 'full-after-offer', status: 'offered', offeredUntil: '2026-11-28T13:00:00+08:00', createdAt: now, updatedAt: now },
    { id: 'r3', personId: partner, eventId: 'waitlist-has-first-claim', status: 'waitlisted', createdAt: now, updatedAt: now },
  ]
  const data = fixture({ events, people: [studentProfile, person(partner)], registrations: reservations })
  expect(suggestNextEvent(data, studentProfile, now, past)?.id).toBe('repeat')
  data.events = events.filter((event) => event.id !== 'repeat' && event.id !== 'interest-first')
  expect(suggestNextEvent(data, studentProfile, now, past)).toBeUndefined()
})
