import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { categories } from '@/domain/model'
import { currentTime, sgInput, TIME_ZONE } from '@/domain/time'
import { register } from '@/features/booking/commands'
import { getCapacity, getOverlappingRegistrations, getRegistration, getWaitlist, getWaitlistPosition } from '@/features/booking/selectors'
import { isUpcoming, rankEvents } from '@/features/discover/discovery'
import { circleProgress, friendsFor, sharedPlanState, sharedProfile } from '@/features/friends/social'
import { privateEntries, privateRecaps } from '@/features/journal/journal'
import { firstTwoProgress, leaderboard, patches, seasonAt, verifiedAttendance, WEEKLY_LIMIT, type BoardScope } from '@/features/progress/selectors'
import { createSeed, FIXTURE_V3_PREFIX, SEED_IDS, SEED_NOW } from './index'

describe('the complete fictional campus fixture', () => {
  it('opens revision 4 as Kevin with an advancing clock and keeps Robin a true newcomer', () => {
    const wallStart = Date.now()
    const data = createSeed()
    expect(data.fixtureRevision).toBe(4)
    expect(data.events.length).toBeGreaterThan(36)
    expect(data.people.length).toBeGreaterThan(10)
    expect(data.activePersonId).toBe('p-kai')
    expect(data.people.find((person) => person.id === data.activePersonId)?.name).toBe('Kevin Tan')
    expect(data.activePersonId).toBe(SEED_IDS.primary)
    expect(SEED_IDS.student).toBe('p-amira')
    expect(data.clock.at).toBe(SEED_NOW)
    expect(data.clock.changedAt).toBeGreaterThanOrEqual(wallStart)
    expect(data.clock.frozen).toBe(false)
    expect(Date.parse(currentTime(data.clock, data.clock.changedAt + 60_000))).toBe(Date.parse(SEED_NOW) + 60_000)

    const robin = SEED_IDS.newcomer
    expect(data.people.find(p => p.id === robin)).toMatchObject({ id: 'demo-v3-p-robin', name: 'Robin Lim', role: 'student' })
    const personRows = [...data.registrations, ...data.attendance, ...data.saves, ...data.signals, ...data.arrivalPlans, ...data.goals, ...data.notices]
    expect(personRows.filter(row => row.personId === robin)).toEqual([])
    expect(data.friendships.filter(f => f.personIds.includes(robin))).toEqual([])
    expect(data.invites.filter(i => i.fromId === robin || i.toId === robin)).toEqual([])
    expect(data.sharedPlans.filter(p => p.creatorId === robin || p.partnerId === robin)).toEqual([])
    expect(data.circles.filter(c => c.ownerId === robin || c.members.some(m => m.personId === robin))).toEqual([])
    expect([...data.journals, ...data.recaps].filter(j => j.ownerId === robin)).toEqual([])

    const second = createSeed()
    data.people.find(p => p.id === robin)!.preferences.interests.push('Sports')
    expect(second.people.find(p => p.id === robin)?.preferences.interests).toEqual(['Arts', 'Skills'])
  })

  it('leads Discover with the same two promos for Kevin, Amira, and Robin', () => {
    const data = createSeed()
    expect(data.events.filter(e => isUpcoming(e, SEED_NOW)).length).toBeGreaterThan(17)
    for (const id of [SEED_IDS.primary, SEED_IDS.student, SEED_IDS.newcomer]) {
      const person = data.people.find(p => p.id === id)!
      const ranked = rankEvents(data.events, person, data.signals, SEED_NOW)
      expect(ranked.slice(0, 2).map(e => e.id), id).toEqual([SEED_IDS.primaryEvent, SEED_IDS.fullEvent])
    }
  })

  it('maintains event, person, organiser, social and memory references', () => {
    const data = createSeed()
    const people = new Set(data.people.map(p => p.id))
    const events = new Map(data.events.map(e => [e.id, e]))
    const organisers = new Set(data.organisers.map(o => o.id))
    for (const rows of [data.people, data.events, data.organisers, data.registrations, data.attendance,
      data.friendships, data.invites, data.sharedPlans, data.circles, data.notices, data.journals, data.recaps]) {
      expect(new Set(rows.map(row => row.id)).size).toBe(rows.length)
    }
    for (const person of data.people) {
      if (person.role === 'organiser') expect(organisers.has(person.organiserId ?? ''), person.id).toBe(true)
    }
    for (const e of data.events) {
      expect(organisers.has(e.organiserId), e.id).toBe(true)
      expect(Date.parse(e.endAt), e.id).toBeGreaterThan(Date.parse(e.startAt))
      expect(e.capacity, e.id).toBeGreaterThan(0)
      if (e.repeatOf) {
        const original = events.get(e.repeatOf)
        expect(original, e.id).toBeDefined()
        expect(Date.parse(original!.startAt), e.id).toBeLessThan(Date.parse(e.startAt))
      }
    }
    for (const r of [...data.registrations, ...data.attendance, ...data.saves, ...data.arrivalPlans]) {
      expect(people.has(r.personId), r.personId).toBe(true)
      expect(events.has(r.eventId), r.eventId).toBe(true)
    }
    for (const notice of data.notices) {
      expect(people.has(notice.personId), notice.id).toBe(true)
      if (notice.eventId) expect(events.has(notice.eventId), notice.id).toBe(true)
      if (notice.readAt) expect(Date.parse(notice.readAt), notice.id).toBeGreaterThanOrEqual(Date.parse(notice.createdAt))
    }
    for (const goal of data.goals) expect(people.has(goal.personId), goal.personId).toBe(true)
    for (const row of data.attendance) {
      const e = events.get(row.eventId)!
      expect([row.occurredAt, row.organiserId, row.category], row.id).toEqual([e.startAt, e.organiserId, e.category])
      expect(row.audit.at(-1)?.status, row.id).toBe(row.status)
      expect(row.audit.every(a => people.has(a.actorId)), row.id).toBe(true)
    }
    for (const { id, personIds } of data.friendships) {
      expect(personIds.every(personId => people.has(personId)), id).toBe(true)
      expect(new Set(personIds).size, id).toBe(2)
    }
    for (const invite of data.invites) {
      expect(people.has(invite.fromId) && people.has(invite.toId) && events.has(invite.eventId), invite.id).toBe(true)
    }
    for (const plan of data.sharedPlans) {
      const invite = data.invites.find(i => i.id === plan.inviteId)
      expect(invite?.eventId, plan.id).toBe(plan.eventId)
      expect([plan.creatorId, plan.partnerId].sort(), plan.id).toEqual([invite?.fromId, invite?.toId].sort())
    }
    for (const j of data.journals) {
      expect(people.has(j.ownerId), j.id).toBe(true)
      expect(events.has(j.eventId), j.id).toBe(true)
      expect(data.attendance.some(a => a.personId === j.ownerId && a.eventId === j.eventId && a.status === 'confirmed'), j.id).toBe(true)
    }
    for (const recap of data.recaps) {
      expect(recap.entryIds.every(id => data.journals.some(j => j.id === id && j.ownerId === recap.ownerId)), recap.id).toBe(true)
    }
    for (const circle of data.circles) {
      expect(circle.members.length, circle.id).toBeLessThanOrEqual(4)
      expect(circle.members.some(m => m.personId === circle.ownerId && m.status === 'accepted'), circle.id).toBe(true)
      expect(Date.parse(circle.endAt) - Date.parse(circle.startAt), circle.id).toBe(30 * 86_400_000)
      circle.members.forEach(m => expect(people.has(m.personId), circle.id).toBe(true))
    }
  })

  it('keeps six confirmed upcoming bookings and the existing booking states without overbooking', () => {
    const data = createSeed()
    const upcoming = new Map(data.events.filter(e => isUpcoming(e, SEED_NOW)).map(e => [e.id, e]))
    const confirmed = data.registrations.filter(r => r.personId === SEED_IDS.student && r.status === 'confirmed' && upcoming.has(r.eventId))
    const booked = confirmed.map(r => r.eventId)
    expect(booked).toHaveLength(6)
    expect(booked).toContain(SEED_IDS.primaryEvent)
    const arrivalPlans = data.arrivalPlans.filter(p => p.personId === SEED_IDS.student)
    expect(arrivalPlans).toHaveLength(3)
    for (const plan of arrivalPlans) {
      expect(booked).toContain(plan.eventId)
      expect(Date.parse(plan.leaveAt)).toBeGreaterThan(Date.parse(SEED_NOW))
      expect(Date.parse(plan.leaveAt)).toBeLessThan(Date.parse(upcoming.get(plan.eventId)!.startAt))
    }
    for (const e of data.events) {
      const { confirmed, offered } = getCapacity(data, e.id, SEED_NOW)
      expect(confirmed + offered, e.id).toBeLessThanOrEqual(e.capacity)
    }
    const film = data.events.find(e => e.id === SEED_IDS.fullEvent)!
    expect(getCapacity(data, film.id, SEED_NOW)).toMatchObject({ confirmed: film.capacity, available: 0 })
    expect(getRegistration(data, SEED_IDS.student, film.id)?.status).toBe('waitlisted')
    expect(getWaitlistPosition(data, SEED_IDS.student, film.id)).toBe(1)

    expect(data.events.find(e => e.id === SEED_IDS.screeningEvent)?.screening).toBe(true)
    expect(getRegistration(data, 'p-zara', SEED_IDS.screeningEvent)?.status).toBe('requested')
    expect(getRegistration(data, 'p-dev', SEED_IDS.screeningEvent)?.status).toBe('confirmed')
    expect(getRegistration(data, 'p-mei', SEED_IDS.screeningEvent)?.status).toBe('declined')
    expect(data.events.find(e => e.id === 'e-rain-walk')?.status).toBe('cancelled')
    expect(getRegistration(data, 'p-zara', 'e-rain-walk')?.status).toBe('cancelled')
    expect(data.events.find(e => e.id === 'e-zine-draft')?.status).toBe('draft')
    expect(getRegistration(data, 'p-aria', 'e-improv')?.status).toBe('offered')
    expect(getCapacity(data, 'e-improv', SEED_NOW).offered).toBe(1)
    expect(getRegistration(data, 'p-mei', 'e-badminton-02')?.status).toBe('offered')
    expect(getCapacity(data, 'e-badminton-02', SEED_NOW).offered).toBe(0)

    for (const rows of [data.registrations, data.attendance, data.saves, data.arrivalPlans]) {
      const pairs = rows.map(r => `${r.personId}:${r.eventId}`)
      expect(new Set(pairs).size).toBe(pairs.length)
    }
    const friends = data.friendships.map(f => [...f.personIds].sort().join(':'))
    expect(new Set(friends).size).toBe(friends.length)
  })

  it('leaves the flagship bookable for Kevin and Robin without changing the film waitlist', () => {
    const data = createSeed()
    for (const personId of [SEED_IDS.primary, SEED_IDS.newcomer]) {
      expect(getRegistration(data, personId, SEED_IDS.primaryEvent)).toBeUndefined()
      expect(getRegistration(data, personId, SEED_IDS.fullEvent)).toBeUndefined()
      expect(register(createSeed(), personId, SEED_IDS.primaryEvent, SEED_NOW).status).toBe('confirmed')
    }
    expect(getWaitlist(data, SEED_IDS.fullEvent).map(row => row.personId)).toEqual([SEED_IDS.student, 'p-dev'])
    expect(data.registrations.filter(row => row.eventId === SEED_IDS.fullEvent && row.status === 'confirmed').map(row => row.personId))
      .toEqual([SEED_IDS.friend, 'p-wei', 'p-nisha'])
  })

  it('gives Kevin a completed history in every category, verified by the right hosts, with private writings and earned pins', () => {
    const data = createSeed()
    const kai = SEED_IDS.primary
    const history = verifiedAttendance(data, kai, SEED_NOW)
    const events = new Map(data.events.map(e => [e.id, e]))
    expect(history.length).toBeGreaterThanOrEqual(20)
    expect(new Set(history.map(a => sgInput(a.occurredAt).slice(0, 10))).size).toBeGreaterThanOrEqual(18)
    expect(new Set(history.map(a => a.category))).toEqual(new Set(categories))
    expect(history.some(a => !getRegistration(data, kai, a.eventId))).toBe(true)
    let lastEnd = 0
    for (const row of history) {
      expect(row.id.startsWith(FIXTURE_V3_PREFIX), row.id).toBe(true)
      const event = events.get(row.eventId)!
      expect(Date.parse(event.startAt), row.id).toBeGreaterThanOrEqual(lastEnd)
      lastEnd = Date.parse(event.endAt)
      expect(lastEnd, row.id).toBeLessThanOrEqual(Date.parse(SEED_NOW))
      const host = data.people.find(person => person.id === row.audit.at(-1)?.actorId)
      expect(host, row.id).toMatchObject({ role: 'organiser', organiserId: event.organiserId })
    }
    const entries = privateEntries(data, kai)
    expect(entries).toHaveLength(12)
    expect(new Set(entries.map(j => j.eventId)).size).toBe(12)
    expect(new Set(entries.map(j => events.get(j.eventId)?.category))).toEqual(new Set(categories))
    const recaps = privateRecaps(data, kai)
    expect(recaps).toHaveLength(2)
    for (const recap of recaps) {
      const sources = entries.filter(j => recap.entryIds.includes(j.id))
      expect(sources.length, recap.id).toBe(recap.entryIds.length)
      expect(sources.every(j => j.updatedAt < recap.createdAt), recap.id).toBe(true)
    }
    const asAmira = { ...data, activePersonId: SEED_IDS.student }
    expect(privateEntries(asAmira, kai)).toEqual([])
    expect(privateRecaps(asAmira, kai)).toEqual([])
    expect(data.people.find(p => p.id === kai)?.featuredPatches).toEqual(['explorer', 'familiar-face', 'together'])
    expect(patches(data, kai, SEED_NOW).find(p => p.id === 'together')?.earned).toBe(true)
  })

  it('gives Kevin upcoming reservations and useful plans without mixing them with saves or approvals', () => {
    const data = createSeed()
    const kai = SEED_IDS.primary
    const upcoming = new Map(data.events.filter(e => isUpcoming(e, SEED_NOW)).map(e => [e.id, e]))
    const reservations = data.registrations.filter(r => r.personId === kai && upcoming.has(r.eventId))
    const booked = reservations.filter(r => r.status === 'confirmed')
    expect(booked.length).toBeGreaterThanOrEqual(4)
    expect(reservations).toContainEqual(expect.objectContaining({ eventId: SEED_IDS.screeningEvent, status: 'requested' }))
    for (const row of reservations) {
      expect(row.id.startsWith(FIXTURE_V3_PREFIX), row.id).toBe(true)
      expect(getOverlappingRegistrations(data, kai, upcoming.get(row.eventId)!), row.id).toEqual([])
    }
    const arrival = data.arrivalPlans.filter(p => p.personId === kai)
    expect(arrival.length).toBeGreaterThanOrEqual(2)
    for (const plan of arrival) {
      expect(booked.some(r => r.eventId === plan.eventId)).toBe(true)
      expect(Date.parse(plan.leaveAt)).toBeGreaterThan(Date.parse(SEED_NOW))
      expect(Date.parse(plan.leaveAt)).toBeLessThan(Date.parse(upcoming.get(plan.eventId)!.startAt))
    }
    const saves = data.saves.filter(s => s.personId === kai)
    expect(saves.length).toBeGreaterThanOrEqual(3)
    expect(saves.every(s => upcoming.has(s.eventId) && !reservations.some(r => r.eventId === s.eventId))).toBe(true)

    const friendIds = friendsFor(data, kai).map(p => p.id)
    expect(friendIds.length).toBeGreaterThanOrEqual(8)
    expect(friendIds).toEqual(expect.arrayContaining([SEED_IDS.student, SEED_IDS.friend]))
    expect(friendIds.filter(id => id.startsWith(FIXTURE_V3_PREFIX)).length).toBeGreaterThanOrEqual(2)
    const kaiPlans = data.sharedPlans.filter(p => p.creatorId === kai || p.partnerId === kai)
    expect(kaiPlans.map(p => sharedPlanState(data, p, SEED_NOW).status)).toEqual(expect.arrayContaining(['past', 'accepted', 'pending']))
    const kaiNotices = data.notices.filter(n => n.personId === kai)
    expect(kaiNotices.map(n => n.kind)).toEqual(expect.arrayContaining(['plan', 'invite', 'update', 'attendance']))
    expect(kaiNotices.some(n => n.readAt) && kaiNotices.some(n => !n.readAt)).toBe(true)
    const goal = data.goals.find(g => g.personId === kai && g.active)!
    expect(firstTwoProgress(verifiedAttendance(data, kai, SEED_NOW), goal)).toBe(1)
    const circle = data.circles.find(c => c.ownerId === kai)!
    expect(circleProgress(data, circle, SEED_NOW)).toMatchObject({ ended: false, complete: false, count: 2, pendingCount: 1 })
    const syntheticRows = [circle, ...kaiPlans, ...kaiNotices,
      ...data.friendships.filter(f => f.personIds.includes(kai)), ...data.invites.filter(i => [i.fromId, i.toId].includes(kai)),
      ...privateEntries(data, kai), ...privateRecaps(data, kai)]
    expect(syntheticRows.every(row => row.id.startsWith(FIXTURE_V3_PREFIX))).toBe(true)
  })

  it('gives Amira a verified history with walk-ins, a pending lunch check-in, and private memories', () => {
    const data = createSeed()
    const student = SEED_IDS.student
    const events = new Map(data.events.map(e => [e.id, e]))
    const history = data.attendance.filter(a => a.personId === student)
    const confirmed = history.filter(a => a.status === 'confirmed')
    expect(confirmed).toHaveLength(16)
    expect(new Set(confirmed.map(a => a.eventId)).size).toBe(16)
    expect(new Set(confirmed.map(a => sgInput(a.occurredAt).slice(0, 10))).size).toBe(16)
    for (const row of confirmed) {
      expect(Date.parse(events.get(row.eventId)!.endAt), row.id).toBeLessThanOrEqual(Date.parse(SEED_NOW))
    }
    expect(confirmed.some(a => !getRegistration(data, student, a.eventId))).toBe(true)
    expect(history.filter(a => a.status === 'pending')).toMatchObject([
      { id: SEED_IDS.pendingAttendance, eventId: SEED_IDS.pendingCheckInEvent, status: 'pending' },
    ])

    expect(privateEntries({ ...data, activePersonId: student }, student)).toHaveLength(8)
    expect(privateEntries(data, student)).toEqual([])
    for (const entry of data.journals) {
      expect(Date.parse(entry.createdAt), entry.id).toBeGreaterThan(Date.parse(events.get(entry.eventId)!.endAt))
      expect(Date.parse(entry.updatedAt), entry.id).toBeGreaterThanOrEqual(Date.parse(entry.createdAt))
      expect(Date.parse(entry.updatedAt), entry.id).toBeLessThan(Date.parse(SEED_NOW))
    }
  })

  it('keeps boards and shared statistics opt-in and features only earned patches', () => {
    const data = createSeed()
    const season = seasonAt(SEED_NOW)
    const board = (scope: BoardScope) => leaderboard(data, SEED_IDS.student, scope, season, SEED_NOW)
    const legacyScores = [
      [SEED_IDS.student, 4], [SEED_IDS.friend, 3], ['p-dev', 2], ['p-nisha', 2], ['p-wei', 2], ['p-mei', 1],
    ]
    const campus = board('campus')
    const friends = board('friends')
    expect(campus.length).toBeGreaterThan(legacyScores.length)
    const legacyIds = new Set(legacyScores.map(([id]) => id))
    expect(campus.filter(row => legacyIds.has(row.person.id)).map(row => [row.person.id, row.points])).toEqual(legacyScores)
    expect(new Set(friends.map(row => row.person.id))).toEqual(new Set([SEED_IDS.primary, SEED_IDS.student, SEED_IDS.friend, 'p-nisha', 'p-wei']))
    for (const rows of [campus, friends]) {
      expect(rows.find(row => row.person.id === SEED_IDS.primary)?.points).toBe(4)
      for (const row of rows) {
        expect(row.points).toBeLessThanOrEqual(WEEKLY_LIMIT * 2)
        expect(row.rank).toBe(rows.findIndex(r => r.points === row.points) + 1)
      }
    }
    for (const id of [SEED_IDS.newcomer, 'p-aria', 'p-zara']) {
      expect(data.people.find(p => p.id === id)?.preferences, id).toMatchObject({
        shareStats: false, shareEvents: false, sharePatches: false, friendsBoard: false, campusBoard: false,
      })
    }
    expect(sharedProfile(data, SEED_IDS.student, 'p-wei', SEED_NOW)).toMatchObject({
      canSeeStats: true, canSeeEvents: false, canSeePatches: false,
    })
    expect(sharedProfile(data, SEED_IDS.newcomer, 'p-wei', SEED_NOW)).toMatchObject({ canSeeStats: false, stats: null })
    expect(sharedProfile(data, SEED_IDS.student, SEED_IDS.primary, SEED_NOW)).toMatchObject({ canSeeStats: true, canSeeEvents: true, canSeePatches: true })
    expect(sharedProfile(data, SEED_IDS.newcomer, SEED_IDS.primary, SEED_NOW)).toMatchObject({ canSeeStats: false, canSeeEvents: false, canSeePatches: false, stats: null, activity: [] })

    const featured = data.people.filter(p => p.featuredPatches?.length)
    expect(featured.length).toBeGreaterThan(0)
    for (const person of featured) {
      const earned = patches(data, person.id, SEED_NOW).filter(p => p.earned).map(p => p.id)
      for (const patch of person.featuredPatches ?? []) expect(earned, person.id).toContain(patch)
    }
  })

  it('uses text-only promos for V2 repeats and validates local posters and captions', () => {
    const { events } = createSeed()
    const isNewRepeat = (id: string) => id.startsWith('demo-v2-e-')
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, day: '2-digit', month: 'short', year: 'numeric' })
    expect(events.filter(e => isNewRepeat(e.id))).toHaveLength(10)
    expect(events.filter(e => e.video).map(e => e.id).sort()).toEqual([SEED_IDS.primaryEvent, SEED_IDS.fullEvent].sort())
    for (const e of events) {
      if (isNewRepeat(e.id)) {
        expect(e.repeatOf, e.id).toBeTruthy()
        expect(e.poster, e.id).toBe('')
        expect(e.video, e.id).toBeFalsy()
        expect(e.captions, e.id).toBeFalsy()
      } else if (!e.id.startsWith(FIXTURE_V3_PREFIX) || e.poster) {
        expect(e.poster, e.id).toMatch(/^\/media\/posters\/[a-z\d-]+\.svg$/)
      } else {
        expect(e.posterAlt, e.id).toBe('')
        expect(e.summary.trim().length, e.id).toBeGreaterThan(0)
      }
      if (e.poster) {
        const path = resolve('public', e.poster.replace(/^\//, ''))
        expect(existsSync(path), e.poster).toBe(true)
        const poster = readFileSync(path, 'utf8')
        expect(poster, e.poster).toContain('<svg')
        expect(poster, e.poster).toContain(e.title)
        expect(poster, e.poster).toContain(date.format(new Date(e.startAt)).toUpperCase())
      }
      if (e.video) {
        expect(e.video, e.id).toMatch(/^\/media\/clips\/[a-z\d-]+\.mp4$/)
        expect(existsSync(resolve('public', e.video.replace(/^\//, ''))), e.video).toBe(true)
        expect(e.captions, e.id).toBeTruthy()
      }
      if (e.captions) {
        expect(e.captions, e.id).toMatch(/^\/media\/clips\/[a-z\d-]+\.vtt$/)
        const captions = readFileSync(resolve('public', e.captions.replace(/^\//, '')), 'utf8')
        expect(captions, e.captions).toContain('WEBVTT')
        expect(captions, e.captions).toContain(e.title)
      }
    }
  })
})
