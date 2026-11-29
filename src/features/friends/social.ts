import type { AppNotice, Attendance, CampusEvent, Circle, DemoData, Invite, Person, SharedPlan } from '@/domain/model'
import { addDays, newId } from '@/domain/time'

export const INVITE_COOLDOWN_MS = 24 * 60 * 60 * 1000
const instant = (value: string) => Date.parse(value)
const samePair = (ids: string[], a: string, b: string) => a !== b && ids.includes(a) && ids.includes(b)

function personIn(data: DemoData, id: string) {
  const person = data.people.find(person => person.id === id)
  if (!person) throw new Error('This demo profile is no longer available. Refresh and try again.')
  return person
}

function eventIn(data: DemoData, id: string) {
  const event = data.events.find(event => event.id === id)
  if (!event) throw new Error('This event is no longer available.')
  return event
}

function upcomingEvent(data: DemoData, id: string, now: string) {
  const event = eventIn(data, id)
  if (event.status !== 'published') throw new Error('Invitations and new meeting plans need a published, available event.')
  if (instant(event.startAt) <= instant(now)) throw new Error('This event has already started. Choose an upcoming event.')
  return event
}

function notice(data: DemoData, personId: string, now: string, entry: Pick<AppNotice, 'kind' | 'title' | 'body'> & Partial<Pick<AppNotice, 'eventId' | 'href'>>) {
  data.notices.push({ id: newId(), personId, createdAt: now, ...entry })
}

export function areFriends(data: DemoData, a: string, b: string): boolean {
  return data.friendships.some(friendship => samePair(friendship.personIds, a, b))
}

export function friendsFor(data: DemoData, personId: string): Person[] {
  return data.people.filter(person => areFriends(data, personId, person.id)).sort((a, b) => a.name.localeCompare(b.name))
}

export function addFriend(data: DemoData, actorId: string, friendId: string, now: string) {
  const actor = personIn(data, actorId)
  const friend = personIn(data, friendId)
  if (actorId === friendId) throw new Error('Choose another student to add as a friend.')
  if (friend.role !== 'student' || actor.role !== 'student') throw new Error('Use a student demo profile to add friends.')
  const existing = data.friendships.find(friendship => samePair(friendship.personIds, actorId, friendId))
  if (existing) return existing
  const friendship = { id: newId(), personIds: [actorId, friendId] as [string, string], at: now }
  data.friendships.push(friendship)
  notice(data, friendId, now, { kind: 'update', title: 'A new demo friend', body: `${actor.name} added you. Your sharing choices stay the same.`, href: `/profiles/${encodeURIComponent(actorId)}?from=friends` })
  return friendship
}

function hasOccurred(data: DemoData, plan: SharedPlan, now: string) {
  const event = data.events.find(event => event.id === plan.eventId)
  return (event && instant(event.startAt) <= instant(now)) || data.attendance.some(row => row.eventId === plan.eventId && row.status === 'confirmed' && instant(row.occurredAt) <= instant(now))
}

export function removeFriend(data: DemoData, actorId: string, friendId: string, now: string) {
  personIn(data, actorId)
  if (!areFriends(data, actorId, friendId)) return
  data.friendships = data.friendships.filter(friendship => !samePair(friendship.personIds, actorId, friendId))
  for (const invite of data.invites) {
    if (samePair([invite.fromId, invite.toId], actorId, friendId) && invite.status === 'pending') {
      invite.status = 'declined'
      invite.updatedAt = now
    }
  }
  // Past accepted plans are evidence of consent at the time, including for late attendance confirmation.
  for (const plan of data.sharedPlans) {
    if (samePair([plan.creatorId, plan.partnerId], actorId, friendId) && !hasOccurred(data, plan, now) && ['accepted', 'pending'].includes(plan.status)) plan.status = 'cancelled'
  }
  notice(data, friendId, now, { kind: 'plan', title: 'Friend connection removed', body: 'Upcoming meeting plans with this friend have ended. Your own event reservations are unchanged.', href: '/friends#plans' })
}

export type SocialPreference = 'shareStats' | 'shareEvents' | 'sharePatches' | 'muteInvites'
export function setSocialPreference(data: DemoData, actorId: string, key: SocialPreference, value: boolean) {
  personIn(data, actorId).preferences[key] = value
}

export function confirmedAttendance(data: DemoData, personId: string, now?: string): Attendance[] {
  const byEvent = new Map<string, Attendance>()
  const statusOrder = { pending: 0, confirmed: 1, corrected: 2 }
  for (const row of data.attendance) {
    if (row.personId !== personId || (now && instant(row.occurredAt) > instant(now))) continue
    const previous = byEvent.get(row.eventId)
    if (!previous || instant(row.updatedAt) > instant(previous.updatedAt) || (instant(row.updatedAt) === instant(previous.updatedAt) && statusOrder[row.status] > statusOrder[previous.status])) byEvent.set(row.eventId, row)
  }
  return [...byEvent.values()].filter(row => row.status === 'confirmed').sort((a, b) => instant(b.occurredAt) - instant(a.occurredAt) || a.eventId.localeCompare(b.eventId))
}

export interface SharedActivity { event: CampusEvent; label: 'Registered' | 'Attended'; occurredAt: string }
export function sharedProfile(data: DemoData, viewerId: string, personId: string, now: string) {
  const person = data.people.find(person => person.id === personId)
  if (!person) return null
  const allowed = viewerId === personId || areFriends(data, viewerId, personId)
  const attendance = confirmedAttendance(data, personId, now)
  const activity: SharedActivity[] = []
  if (allowed && person.preferences.shareEvents) {
    for (const record of attendance) {
      const event = data.events.find(event => event.id === record.eventId)
      if (event && event.status !== 'draft') activity.push({ event, label: 'Attended', occurredAt: record.occurredAt })
    }
    for (const registration of data.registrations) {
      const event = data.events.find(event => event.id === registration.eventId)
      if (registration.personId === personId && registration.status === 'confirmed' && event?.status === 'published' && instant(event.endAt) > instant(now) && !activity.some(item => item.event.id === event.id)) activity.push({ event, label: 'Registered', occurredAt: event.startAt })
    }
    activity.sort((a, b) => instant(b.occurredAt) - instant(a.occurredAt))
  }
  return {
    person: { id: person.id, name: person.name, initials: person.initials, bio: person.bio },
    isFriend: areFriends(data, viewerId, personId),
    canSeeStats: allowed && person.preferences.shareStats,
    canSeeEvents: allowed && person.preferences.shareEvents,
    canSeePatches: allowed && person.preferences.sharePatches,
    stats: allowed && person.preferences.shareStats ? { events: attendance.length, categories: new Set(attendance.map(row => row.category)).size, organisers: new Set(attendance.map(row => row.organiserId)).size } : null,
    activity,
  }
}

export function latestInvite(data: DemoData, fromId: string, toId: string, eventId: string) {
  return data.invites.filter(invite => invite.fromId === fromId && invite.toId === toId && invite.eventId === eventId).sort((a, b) => instant(b.createdAt) - instant(a.createdAt))[0]
}

export function invitationAvailability(data: DemoData, fromId: string, toId: string, eventId: string, now: string): { allowed: boolean; reason?: string; nextAt?: string } {
  if (!areFriends(data, fromId, toId)) return { allowed: false, reason: 'Add this person as a friend first.' }
  const recipient = data.people.find(person => person.id === toId)
  const event = data.events.find(event => event.id === eventId)
  if (!recipient || !event || event.status !== 'published' || instant(event.startAt) <= instant(now)) return { allowed: false, reason: 'Choose an upcoming event.' }
  if (recipient.preferences.muteInvites) return { allowed: false, reason: 'This friend has paused invitations.' }
  const previous = latestInvite(data, fromId, toId, eventId)
  if (previous?.status === 'pending') return { allowed: false, reason: 'Invitation already sent.' }
  if (previous?.status === 'accepted') return { allowed: false, reason: 'Invitation accepted. You can arrange a meeting in Friends.' }
  if (previous && instant(now) - instant(previous.updatedAt) < INVITE_COOLDOWN_MS) return { allowed: false, reason: 'Give your friend a day before inviting them to this event again.', nextAt: new Date(instant(previous.updatedAt) + INVITE_COOLDOWN_MS).toISOString() }
  return { allowed: true }
}

export function sendInvite(data: DemoData, fromId: string, toId: string, eventId: string, now: string) {
  const sender = personIn(data, fromId)
  upcomingEvent(data, eventId, now)
  const previous = latestInvite(data, fromId, toId, eventId)
  // Concurrent clicks return the same record and never deliver another notice.
  if (previous?.status === 'pending' && areFriends(data, fromId, toId)) return previous
  const availability = invitationAvailability(data, fromId, toId, eventId, now)
  if (!availability.allowed) throw new Error(availability.reason)
  const invite: Invite = { id: newId(), fromId, toId, eventId, status: 'pending', createdAt: now, updatedAt: now }
  data.invites.push(invite)
  notice(data, toId, now, { kind: 'invite', eventId, title: `${sender.name} invited you`, body: `Take a look at ${eventIn(data, eventId).title}. An invitation does not reserve a place.`, href: '/friends#invitations' })
  return invite
}

export function respondToInvite(data: DemoData, actorId: string, inviteId: string, response: 'accepted' | 'declined', now: string) {
  const actor = personIn(data, actorId)
  const invite = data.invites.find(invite => invite.id === inviteId)
  if (!invite || invite.toId !== actorId) throw new Error('Only the invited student can respond.')
  if (invite.status === response) return invite
  if (invite.status !== 'pending') throw new Error('This invitation has already been answered.')
  if (response === 'accepted') {
    upcomingEvent(data, invite.eventId, now)
    if (!areFriends(data, actorId, invite.fromId)) throw new Error('This friend connection has ended.')
  }
  invite.status = response
  invite.updatedAt = now
  notice(data, invite.fromId, now, { kind: 'invite', eventId: invite.eventId, title: `${actor.name} ${response === 'accepted' ? 'accepted your invitation' : 'declined your invitation'}`, body: response === 'accepted' ? 'You can now suggest where to meet. Each person still reserves their own place.' : 'Your own event reservation is unchanged.', href: '/friends#invitations' })
  return invite
}

export function latestPlan(data: DemoData, invite: Invite) {
  return data.sharedPlans.filter(plan => plan.eventId === invite.eventId && samePair([plan.creatorId, plan.partnerId], invite.fromId, invite.toId)).at(-1)
}

export function proposePlan(data: DemoData, actorId: string, inviteId: string, input: { at: string; location: string }, now: string) {
  const actor = personIn(data, actorId)
  const invite = data.invites.find(invite => invite.id === inviteId)
  if (!invite || ![invite.fromId, invite.toId].includes(actorId) || invite.status !== 'accepted') throw new Error('Accept the event invitation before making a meeting plan.')
  const partnerId = invite.fromId === actorId ? invite.toId : invite.fromId
  if (!areFriends(data, actorId, partnerId)) throw new Error('Meeting plans are available between current friends.')
  const event = upcomingEvent(data, invite.eventId, now)
  const location = input.location.trim()
  if (location.length < 3 || location.length > 160) throw new Error('Use a clear meeting point between 3 and 160 characters.')
  if (!Number.isFinite(instant(input.at)) || instant(input.at) <= instant(now) || instant(input.at) > instant(event.endAt) || instant(input.at) < instant(event.startAt) - 24 * 60 * 60 * 1000) throw new Error('Choose a future meeting time, within the day before this event and before it ends.')
  const existing = latestPlan(data, invite)
  if (existing && ['pending', 'accepted'].includes(existing.status) && existing.at === input.at && existing.location === location) return existing
  for (const plan of data.sharedPlans) {
    if (plan.eventId === invite.eventId && samePair([plan.creatorId, plan.partnerId], actorId, partnerId) && ['pending', 'accepted'].includes(plan.status)) {
      if (hasOccurred(data, plan, now)) throw new Error('Past meeting plans are kept with your activity and cannot be changed.')
      plan.status = 'cancelled'
    }
  }
  const plan: SharedPlan = { id: newId(), inviteId, eventId: invite.eventId, creatorId: actorId, partnerId, at: input.at, location, status: 'pending' }
  data.sharedPlans.push(plan)
  notice(data, partnerId, now, { kind: 'plan', eventId: invite.eventId, title: existing ? 'Meeting plan changed — review it again' : `${actor.name} suggested a meeting`, body: `${location}. The plan is only agreed when you accept. Your reservation is separate.`, href: '/friends#plans' })
  return plan
}

export function respondToPlan(data: DemoData, actorId: string, planId: string, response: 'accepted' | 'declined', now: string) {
  const actor = personIn(data, actorId)
  const plan = data.sharedPlans.find(plan => plan.id === planId)
  if (!plan || plan.partnerId !== actorId) throw new Error('Only the other person can accept this meeting plan.')
  if (plan.status === response) return plan
  if (plan.status !== 'pending') throw new Error('This plan has changed. Review the latest proposal.')
  if (response === 'accepted') {
    upcomingEvent(data, plan.eventId, now)
    if (!areFriends(data, actorId, plan.creatorId)) throw new Error('This friend connection has ended.')
    if (instant(plan.at) <= instant(now)) throw new Error('The meeting time has passed. Ask for a new proposal.')
    if (sharedPlanState(data, plan, now).status === 'changed') throw new Error('The event or a reservation changed. Review the event before making a new plan.')
  }
  plan.status = response
  notice(data, plan.creatorId, now, { kind: 'plan', eventId: plan.eventId, title: response === 'accepted' ? 'Meeting plan agreed' : 'Meeting suggestion declined', body: `${actor.name} ${response === 'accepted' ? 'accepted the meeting point and time' : 'declined this meeting suggestion'}. Event reservations are unchanged.`, href: '/friends#plans' })
  return plan
}

export function cancelPlan(data: DemoData, actorId: string, planId: string, now: string) {
  const plan = data.sharedPlans.find(plan => plan.id === planId)
  if (!plan || ![plan.creatorId, plan.partnerId].includes(actorId)) throw new Error('This meeting plan belongs to two other students.')
  if (plan.status === 'cancelled') return
  if (hasOccurred(data, plan, now)) throw new Error('Past meeting plans are retained with your activity.')
  plan.status = 'cancelled'
  const recipient = actorId === plan.creatorId ? plan.partnerId : plan.creatorId
  notice(data, recipient, now, { kind: 'plan', eventId: plan.eventId, title: 'Meeting plan cancelled', body: `${personIn(data, actorId).name} cancelled the meeting. Your individual event reservation is unchanged.`, href: '/friends#plans' })
}

export interface PlanState { status: SharedPlan['status'] | 'changed' | 'past'; label: string; detail: string }
export function sharedPlanState(data: DemoData, plan: SharedPlan, now: string): PlanState {
  if (plan.status === 'cancelled') return { status: 'cancelled', label: 'Meeting cancelled', detail: 'Your individual event reservation is unchanged.' }
  if (plan.status === 'declined') return { status: 'declined', label: 'Meeting declined', detail: 'You can still attend on your own.' }
  const event = data.events.find(event => event.id === plan.eventId)
  if (hasOccurred(data, plan, now) && plan.status === 'accepted') return { status: 'past', label: 'Past agreed plan', detail: 'Attendance is recorded separately by the organiser.' }
  if (!event || event.status !== 'published') return { status: 'changed', label: 'Event unavailable', detail: 'This meeting needs a new arrangement. Check the event before travelling.' }
  if (!areFriends(data, plan.creatorId, plan.partnerId)) return { status: 'changed', label: 'Friend connection ended', detail: 'Your own reservation stays as it is.' }
  const withdrawn = data.registrations.find(row => row.eventId === plan.eventId && [plan.creatorId, plan.partnerId].includes(row.personId) && ['cancelled', 'declined'].includes(row.status))
  if (withdrawn) return { status: 'changed', label: 'A reservation changed', detail: `${data.people.find(person => person.id === withdrawn.personId)?.name ?? 'One person'} no longer has a place. Your own reservation is unchanged.` }
  if (instant(plan.at) <= instant(now) || instant(plan.at) > instant(event.endAt) || instant(plan.at) < instant(event.startAt) - 24 * 60 * 60 * 1000) return { status: 'changed', label: 'Check the meeting time', detail: 'The meeting time has passed or no longer fits this session.' }
  const bothRegistered = [plan.creatorId, plan.partnerId].every(personId => data.registrations.some(row => row.personId === personId && row.eventId === plan.eventId && row.status === 'confirmed'))
  return { status: plan.status, label: plan.status === 'accepted' ? 'Meeting agreed' : 'Waiting for agreement', detail: bothRegistered ? 'Both people have separately confirmed event places.' : 'Each person still needs their own confirmed event place.' }
}

export function togetherEventIds(data: DemoData, personId: string, partnerId?: string, now?: string): string[] {
  const own = new Set(confirmedAttendance(data, personId, now).map(row => row.eventId))
  const events = new Set<string>()
  for (const plan of data.sharedPlans) {
    if (plan.status !== 'accepted' || plan.creatorId === plan.partnerId || ![plan.creatorId, plan.partnerId].includes(personId)) continue
    const otherId = plan.creatorId === personId ? plan.partnerId : plan.creatorId
    if (partnerId && otherId !== partnerId) continue
    const invite = data.invites.find(invite => invite.id === plan.inviteId)
    if (!invite || invite.status !== 'accepted' || invite.eventId !== plan.eventId || !samePair([invite.fromId, invite.toId], personId, otherId)) continue
    if (own.has(plan.eventId) && confirmedAttendance(data, otherId, now).some(row => row.eventId === plan.eventId)) events.add(plan.eventId)
  }
  return [...events].sort()
}

export function createCircle(data: DemoData, actorId: string, name: string, friendIds: string[], now: string) {
  const owner = personIn(data, actorId)
  if (owner.role !== 'student') throw new Error('Use a student demo profile to start a circle.')
  const invitees = [...new Set(friendIds)]
  if (invitees.length !== 3 || invitees.includes(actorId)) throw new Error('Choose three different friends. With you, that makes four.')
  if (invitees.some(id => !areFriends(data, actorId, id))) throw new Error('Choose people from your current friends.')
  if (invitees.some(id => personIn(data, id).preferences.muteInvites)) throw new Error('One of these friends has paused invitations. Choose another friend.')
  const title = name.trim()
  if (title.length < 3 || title.length > 60) throw new Error('Name your circle using 3–60 characters.')
  if (data.circles.some(circle => circle.ownerId === actorId && instant(circle.endAt) > instant(now) && circle.name === title)) throw new Error('You already have an active circle with this name.')
  if (data.circles.some(circle => instant(circle.endAt) > instant(now) && circle.members.length === 4 && circle.members.every(member => [actorId, ...invitees].includes(member.personId)))) throw new Error('These four friends already have an active circle. Give them time to respond.')
  const circle: Circle = { id: newId(), name: title, ownerId: actorId, startAt: now, endAt: addDays(now, 30), members: [{ personId: actorId, status: 'accepted', acceptedAt: now }, ...invitees.map(personId => ({ personId, status: 'pending' as const }))] }
  data.circles.push(circle)
  for (const personId of invitees) notice(data, personId, now, { kind: 'invite', title: `${owner.name} invited you to a circle`, body: `Join ${title}: three of four friends attend within 30 days. Only group progress is shared.`, href: '/challenges#circles' })
  return circle
}

export function respondToCircle(data: DemoData, actorId: string, circleId: string, response: 'accepted' | 'declined', now: string) {
  const circle = data.circles.find(circle => circle.id === circleId)
  const membership = circle?.members.find(member => member.personId === actorId)
  if (!circle || !membership) throw new Error('This circle invitation is not addressed to you.')
  if (membership.status === response) return
  if (membership.status !== 'pending') throw new Error('This circle invitation has already been answered.')
  if (response === 'accepted') {
    if (instant(circle.endAt) <= instant(now)) throw new Error('This circle has finished. You can start a new one.')
    if (!areFriends(data, actorId, circle.ownerId)) throw new Error('Add the circle owner as a friend before joining.')
    membership.acceptedAt = now
  }
  membership.status = response
  notice(data, circle.ownerId, now, { kind: 'plan', title: 'Circle invitation answered', body: `${personIn(data, actorId).name} ${response === 'accepted' ? 'joined' : 'declined'} ${circle.name}. Personal histories remain private.`, href: '/challenges#circles' })
}

export function leaveCircle(data: DemoData, actorId: string, circleId: string) {
  const circle = data.circles.find(circle => circle.id === circleId)
  const membership = circle?.members.find(member => member.personId === actorId)
  if (!membership) throw new Error('You are not a member of this circle.')
  membership.status = 'declined'
  // All profile visibility and competitive enrollment preferences are deliberately untouched.
}

export function circleProgress(data: DemoData, circle: Circle, now: string) {
  const members = [...new Map(circle.members.map(member => [member.personId, member])).values()]
  const accepted = members.filter(member => member.status === 'accepted' && member.acceptedAt)
  const count = accepted.filter(member => confirmedAttendance(data, member.personId, now).some(row => instant(row.occurredAt) >= Math.max(instant(circle.startAt), instant(member.acceptedAt!)) && instant(row.occurredAt) < instant(circle.endAt))).length
  return { count, target: 3, total: 4, acceptedCount: accepted.length, pendingCount: members.filter(member => member.status === 'pending').length, complete: count >= 3, ended: instant(circle.endAt) <= instant(now), startAt: circle.startAt, endAt: circle.endAt }
}
