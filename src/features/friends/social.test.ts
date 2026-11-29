import { describe, expect, it } from 'vitest'
import { defaultPreferences } from '@/domain/model'
import type { Attendance, CampusEvent, DemoData, Person } from '@/domain/model'
import { addDays, addHours } from '@/domain/time'
import { addFriend, areFriends, cancelPlan, circleProgress, confirmedAttendance, createCircle, friendsFor, invitationAvailability, leaveCircle, proposePlan, removeFriend, respondToCircle, respondToInvite, respondToPlan, sendInvite, setSocialPreference, sharedPlanState, sharedProfile, togetherEventIds } from './social'

const NOW = '2026-11-28T04:00:00.000Z'
const LATER = addDays(NOW, 7)

function person(id: string): Person {
  return { id, name: id.toUpperCase(), initials: id.toUpperCase(), colour: '#E1EEE7', bio: 'A demo student', role: 'student', preferences: defaultPreferences() }
}
function event(id = 'event', startAt = LATER): CampusEvent {
  return { id, title: 'A first print', category: 'Arts', organiserId: 'host', summary: '', description: '', firstMinutes: '', preparation: '', accessibility: '', eligibility: '', language: 'English', beginnerFriendly: true, startAt, endAt: addHours(startAt, 2), venue: 'Studio', meetingPoint: 'Studio entrance', cost: 0, capacity: 12, screening: false, checkInCode: 'PRINT', poster: 'media/print.svg', posterAlt: 'Print poster', serviceStatus: 'not-applicable', status: 'published' }
}
function fixture(): DemoData {
  return { version: 1, activePersonId: 'a', clock: { at: NOW, changedAt: 0, frozen: true }, people: ['a', 'b', 'c', 'd', 'e'].map(person), organisers: [{ id: 'host', name: 'Print club', bio: '', contact: '', verified: true }], events: [event(), event('past', addDays(NOW, -2))], registrations: [], attendance: [], saves: [], signals: [], friendships: ['b', 'c', 'd'].map(id => ({ id: `friend-${id}`, personIds: ['a', id], at: addDays(NOW, -10) })), invites: [], sharedPlans: [], circles: [], arrivalPlans: [], goals: [], notices: [], journals: [], recaps: [] }
}
function attendance(personId: string, eventId: string, occurredAt: string, status: Attendance['status'] = 'confirmed', updatedAt = occurredAt): Attendance {
  return { id: `${personId}-${eventId}-${status}`, personId, eventId, occurredAt, status, updatedAt, organiserId: 'host', category: 'Arts', audit: [] }
}
function acceptedInvite(data: DemoData) {
  const invite = sendInvite(data, 'a', 'b', 'event', NOW)
  respondToInvite(data, 'b', invite.id, 'accepted', NOW)
  return invite
}
function acceptedPlan(data: DemoData) {
  const invite = acceptedInvite(data)
  const plan = proposePlan(data, 'a', invite.id, { at: addHours(LATER, -.25), location: 'Beside the studio entrance' }, NOW)
  respondToPlan(data, 'b', plan.id, 'accepted', NOW)
  return plan
}

describe('friend connections and independent profile visibility', () => {
  it('adds once, retains independent preferences, and rejects self friendship', () => {
    const data = fixture()
    const preferences = structuredClone(data.people[0]!.preferences)
    addFriend(data, 'a', 'e', NOW)
    addFriend(data, 'a', 'e', NOW)
    expect(friendsFor(data, 'a')).toHaveLength(4)
    expect(data.notices).toHaveLength(1)
    expect(data.people[0]!.preferences).toEqual(preferences)
    expect(() => addFriend(data, 'a', 'a', NOW)).toThrow('another student')
  })

  it('shares stats independently of event history, patches, competition and journals', () => {
    const data = fixture()
    data.attendance.push(attendance('b', 'past', addDays(NOW, -2)))
    setSocialPreference(data, 'b', 'shareStats', true)
    const profile = sharedProfile(data, 'a', 'b', NOW)!
    expect(profile.stats?.events).toBe(1)
    expect(profile.activity).toEqual([])
    expect(profile.canSeePatches).toBe(false)
    expect(data.people[1]!.preferences.friendsBoard).toBe(false)
    expect(profile).not.toHaveProperty('journals')
    expect(profile.person).not.toHaveProperty('preferences')
    expect(sharedProfile(data, 'e', 'b', NOW)?.stats).toBeNull()
  })

  it('shows confirmed reservations and confirmed attendance only when events are shared', () => {
    const data = fixture()
    setSocialPreference(data, 'b', 'shareEvents', true)
    data.registrations.push({ id: 'reg', personId: 'b', eventId: 'event', status: 'waitlisted', createdAt: NOW, updatedAt: NOW })
    data.attendance.push(attendance('b', 'past', addDays(NOW, -2), 'pending'))
    expect(sharedProfile(data, 'a', 'b', NOW)?.activity).toEqual([])
    data.registrations[0]!.status = 'confirmed'
    data.attendance[0]!.status = 'confirmed'
    expect(sharedProfile(data, 'a', 'b', NOW)?.activity.map(item => item.label).sort()).toEqual(['Attended', 'Registered'])
    expect(sharedProfile(data, 'a', 'b', NOW)?.stats).toBeNull()
    removeFriend(data, 'a', 'b', NOW)
    expect(sharedProfile(data, 'a', 'b', NOW)?.activity).toEqual([])
  })

  it('removes future meeting consent without destroying historical accepted plans', () => {
    const data = fixture()
    const plan = acceptedPlan(data)
    data.sharedPlans.push({ ...plan, id: 'past-plan', eventId: 'past', at: addDays(NOW, -2), status: 'accepted' })
    removeFriend(data, 'a', 'b', NOW)
    expect(areFriends(data, 'a', 'b')).toBe(false)
    expect(plan.status).toBe('cancelled')
    expect(data.sharedPlans[1]!.status).toBe('accepted')
    expect(data.invites[0]!.status).toBe('accepted')
  })
})

describe('invitations are not registrations', () => {
  it('deduplicates repeated writes and notifications', () => {
    const data = fixture()
    const first = sendInvite(data, 'a', 'b', 'event', NOW)
    const second = sendInvite(data, 'a', 'b', 'event', NOW)
    expect(second.id).toBe(first.id)
    expect(data.invites).toHaveLength(1)
    expect(data.notices).toHaveLength(1)
    expect(data.registrations).toEqual([])
  })

  it('only lets the recipient answer and leaves registrations and settings untouched', () => {
    const data = fixture()
    const before = structuredClone(data.people)
    const invite = sendInvite(data, 'a', 'b', 'event', NOW)
    expect(() => respondToInvite(data, 'a', invite.id, 'accepted', NOW)).toThrow('Only the invited')
    respondToInvite(data, 'b', invite.id, 'accepted', NOW)
    respondToInvite(data, 'b', invite.id, 'accepted', NOW)
    expect(data.notices).toHaveLength(2)
    expect(data.people).toEqual(before)
    expect(data.registrations).toEqual([])
  })

  it('honours recipient mute and keeps a declined invitation quiet for a day', () => {
    const data = fixture()
    setSocialPreference(data, 'b', 'muteInvites', true)
    expect(() => sendInvite(data, 'a', 'b', 'event', NOW)).toThrow('paused')
    setSocialPreference(data, 'b', 'muteInvites', false)
    const invite = sendInvite(data, 'a', 'b', 'event', NOW)
    respondToInvite(data, 'b', invite.id, 'declined', NOW)
    expect(invitationAvailability(data, 'a', 'b', 'event', addHours(NOW, 23)).allowed).toBe(false)
    expect(() => sendInvite(data, 'a', 'b', 'event', addHours(NOW, 23))).toThrow('Give your friend a day')
    sendInvite(data, 'a', 'b', 'event', addHours(NOW, 24))
    expect(data.invites).toHaveLength(2)
  })

  it('rejects strangers, past events and cancelled sessions', () => {
    const data = fixture()
    expect(() => sendInvite(data, 'a', 'e', 'event', NOW)).toThrow('friend first')
    expect(() => sendInvite(data, 'a', 'b', 'past', NOW)).toThrow('already started')
    data.events[0]!.status = 'cancelled'
    expect(() => sendInvite(data, 'a', 'b', 'event', NOW)).toThrow('published')
  })
})

describe('two-party shared meeting plans', () => {
  it('requires accepted invitation and then the second person’s explicit agreement', () => {
    const data = fixture()
    const invite = sendInvite(data, 'a', 'b', 'event', NOW)
    const input = { at: addHours(LATER, -.25), location: 'Main studio entrance' }
    expect(() => proposePlan(data, 'a', invite.id, input, NOW)).toThrow('Accept the event invitation')
    respondToInvite(data, 'b', invite.id, 'accepted', NOW)
    const plan = proposePlan(data, 'a', invite.id, input, NOW)
    expect(plan.status).toBe('pending')
    expect(() => respondToPlan(data, 'a', plan.id, 'accepted', NOW)).toThrow('Only the other person')
    respondToPlan(data, 'b', plan.id, 'accepted', NOW)
    expect(sharedPlanState(data, plan, NOW).status).toBe('accepted')
    expect(data.registrations).toEqual([])
    expect(data.attendance).toEqual([])
  })

  it('replaces changed details with a new pending proposal instead of carrying consent forward', () => {
    const data = fixture()
    const original = acceptedPlan(data)
    const replacement = proposePlan(data, 'b', original.inviteId, { at: addHours(LATER, -.5), location: 'The other entrance' }, NOW)
    expect(original.status).toBe('cancelled')
    expect(replacement.creatorId).toBe('b')
    expect(replacement.partnerId).toBe('a')
    expect(replacement.status).toBe('pending')
    expect(() => respondToPlan(data, 'b', original.id, 'accepted', NOW)).toThrow('changed')
    expect(data.notices.at(-1)?.title).toContain('changed')
    respondToPlan(data, 'a', replacement.id, 'accepted', NOW)
    expect(replacement.status).toBe('accepted')
  })

  it('cancels only the meeting, and identifies withdrawn event reservations separately', () => {
    const data = fixture()
    const plan = acceptedPlan(data)
    data.registrations = ['a', 'b'].map(id => ({ id: `r-${id}`, personId: id, eventId: 'event', status: 'confirmed', createdAt: NOW, updatedAt: NOW }))
    data.registrations[1]!.status = 'cancelled'
    expect(sharedPlanState(data, plan, NOW).status).toBe('changed')
    expect(sharedPlanState(data, plan, NOW).detail).toContain('B no longer has a place')
    cancelPlan(data, 'b', plan.id, NOW)
    expect(data.registrations[0]!.status).toBe('confirmed')
    expect(sharedPlanState(data, plan, NOW).label).toBe('Meeting cancelled')
  })

  it('does not count pending plans or check-ins toward Together, but preserves historical consent', () => {
    const data = fixture()
    const invite = acceptedInvite(data)
    const plan = proposePlan(data, 'a', invite.id, { at: LATER, location: 'Studio entrance' }, NOW)
    data.attendance = [attendance('a', 'event', LATER), attendance('b', 'event', LATER, 'pending')]
    expect(togetherEventIds(data, 'a')).toEqual([])
    respondToPlan(data, 'b', plan.id, 'accepted', NOW)
    expect(togetherEventIds(data, 'a')).toEqual([])
    data.attendance[1]!.status = 'confirmed'
    expect(togetherEventIds(data, 'a', 'b', addDays(LATER, 1))).toEqual(['event'])
    removeFriend(data, 'a', 'b', addDays(LATER, 1))
    expect(plan.status).toBe('accepted')
    expect(togetherEventIds(data, 'a', 'b', addDays(LATER, 1))).toEqual(['event'])
    expect(() => cancelPlan(data, 'a', plan.id, addDays(LATER, 1))).toThrow('Past meeting plans')
    data.attendance[1]!.status = 'corrected'
    expect(togetherEventIds(data, 'a')).toEqual([])
  })

  it('counts each shared session once and ignores mismatched invitation evidence', () => {
    const data = fixture()
    const plan = acceptedPlan(data)
    data.sharedPlans.push({ ...plan, id: 'duplicate-plan' })
    data.attendance = [attendance('a', 'event', LATER), attendance('b', 'event', LATER)]
    expect(togetherEventIds(data, 'a')).toEqual(['event'])
    data.invites[0]!.toId = 'c'
    expect(togetherEventIds(data, 'a')).toEqual([])
  })

  it('rejects missing locations, past times and times after the event', () => {
    const data = fixture()
    const invite = acceptedInvite(data)
    expect(() => proposePlan(data, 'a', invite.id, { at: LATER, location: '  ' }, NOW)).toThrow('meeting point')
    expect(() => proposePlan(data, 'a', invite.id, { at: NOW, location: 'Studio entrance' }, NOW)).toThrow('future meeting')
    expect(() => proposePlan(data, 'a', invite.id, { at: addDays(LATER, 1), location: 'Studio entrance' }, NOW)).toThrow('future meeting')
  })
})

describe('circle consent and aggregated progress', () => {
  it('requires exactly three eligible invitees, with only the owner initially accepted', () => {
    const data = fixture()
    expect(() => createCircle(data, 'a', 'Our month', ['b', 'c'], NOW)).toThrow('three different')
    expect(() => createCircle(data, 'a', 'Our month', ['b', 'b', 'c'], NOW)).toThrow('three different')
    const circle = createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)
    expect(circle.members).toHaveLength(4)
    expect(circle.members.filter(member => member.status === 'accepted')).toHaveLength(1)
    expect(circle.endAt).toBe(addDays(NOW, 30))
    expect(data.notices).toHaveLength(3)
    expect(() => createCircle(data, 'a', 'Another name', ['d', 'c', 'b'], NOW)).toThrow('already have an active circle')
  })

  it('respects mute, does not enroll anyone in a board, and does not enable profile sharing', () => {
    const data = fixture()
    setSocialPreference(data, 'd', 'muteInvites', true)
    expect(() => createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)).toThrow('paused')
    setSocialPreference(data, 'd', 'muteInvites', false)
    const before = structuredClone(data.people)
    const circle = createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)
    respondToCircle(data, 'b', circle.id, 'accepted', addDays(NOW, 1))
    expect(data.people).toEqual(before)
    expect(data.registrations).toEqual([])
    expect(data.people.every(person => !person.preferences.shareEvents && !person.preferences.friendsBoard)).toBe(true)
  })

  it('counts distinct consenting members only after both quest start and individual acceptance', () => {
    const data = fixture()
    const circle = createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)
    respondToCircle(data, 'b', circle.id, 'accepted', addDays(NOW, 2))
    respondToCircle(data, 'c', circle.id, 'accepted', addDays(NOW, 1))
    data.attendance = [
      attendance('a', 'old', addDays(NOW, -1)),
      attendance('a', 'one', addDays(NOW, 1)),
      attendance('a', 'two', addDays(NOW, 2)),
      attendance('b', 'too-early', addDays(NOW, 1)),
      attendance('c', 'pending', addDays(NOW, 3), 'pending'),
      attendance('d', 'unaccepted', addDays(NOW, 3)),
    ]
    expect(circleProgress(data, circle, addDays(NOW, 5)).count).toBe(1)
    data.attendance.push(attendance('b', 'after-joining', addDays(NOW, 3), 'confirmed', addDays(NOW, 4)))
    data.attendance.find(row => row.personId === 'c')!.status = 'confirmed'
    const progress = circleProgress(data, circle, addDays(NOW, 5))
    expect(progress.count).toBe(3)
    expect(progress.complete).toBe(true)
    expect(progress).not.toHaveProperty('contributors')
    expect(progress).not.toHaveProperty('events')
    expect(progress).not.toHaveProperty('personIds')
  })

  it('uses occurrence time, excludes the end boundary, and handles attendance correction', () => {
    const data = fixture()
    const circle = createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)
    respondToCircle(data, 'b', circle.id, 'accepted', NOW)
    data.attendance = [attendance('a', 'last-day', addHours(circle.endAt, -1), 'confirmed', addDays(circle.endAt, 2)), attendance('b', 'too-late', circle.endAt)]
    expect(circleProgress(data, circle, addDays(circle.endAt, 3)).count).toBe(1)
    data.attendance.push(attendance('a', 'last-day', addHours(circle.endAt, -1), 'corrected', addDays(circle.endAt, 3)))
    expect(circleProgress(data, circle, addDays(circle.endAt, 4)).count).toBe(0)
    expect(confirmedAttendance(data, 'a')).toEqual([])
  })

  it('permits decline or leaving without changing reservations and disallows joining expired circles', () => {
    const data = fixture()
    const circle = createCircle(data, 'a', 'Our month', ['b', 'c', 'd'], NOW)
    respondToCircle(data, 'b', circle.id, 'accepted', NOW)
    data.registrations.push({ id: 'b-r', personId: 'b', eventId: 'event', status: 'confirmed', createdAt: NOW, updatedAt: NOW })
    data.attendance.push(attendance('b', 'event', LATER))
    expect(circleProgress(data, circle, addDays(LATER, 1)).count).toBe(1)
    leaveCircle(data, 'b', circle.id)
    expect(circleProgress(data, circle, addDays(LATER, 1)).count).toBe(0)
    expect(data.registrations[0]!.status).toBe('confirmed')
    expect(() => respondToCircle(data, 'c', circle.id, 'accepted', circle.endAt)).toThrow('finished')
    respondToCircle(data, 'd', circle.id, 'declined', circle.endAt)
    expect(circle.members.find(member => member.personId === 'd')!.status).toBe('declined')
  })
})
