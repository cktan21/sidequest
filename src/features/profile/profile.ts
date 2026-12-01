import { safeAvatar } from '@/domain/avatar'
import type { CampusEvent, DemoData, Person } from '@/domain/model'
import { areFriends, type SharedActivity } from '@/features/friends/social'
import { patches, showcasePatches, streaks, verifiedAttendance, type Patch, type PatchId } from '@/features/progress/selectors'

export const FEATURED_PATCH_LIMIT = 3
export const PROFILE_NAME_LIMIT = 48
export const PROFILE_NICKNAME_LIMIT = 24
export const PROFILE_BIO_LIMIT = 220

export function profileAccess(data: DemoData, viewerId: string, subject: Person) {
  const own = viewerId === subject.id
  // Named team members have public identity; this does not expose their private participation or memories.
  const publicOrganiser = subject.role === 'organiser' && data.organisers.some(organiser => organiser.id === subject.organiserId)
  const identity = own || subject.role === 'student' || publicOrganiser
  const friend = identity && !own && subject.role === 'student' && areFriends(data, viewerId, subject.id)
  return {
    own,
    identity,
    friend,
    stats: own || (friend && subject.preferences.shareStats),
    patches: own || (friend && subject.preferences.sharePatches),
    events: own || (friend && subject.preferences.shareEvents),
  }
}

type ProfilePatch = Pick<Patch, 'id' | 'name' | 'criteria' | 'rarity' | 'kind'>
type ProfileActivity = Omit<SharedActivity, 'event'> & { event: Pick<CampusEvent, 'id' | 'title' | 'venue'> }

function earnedPatches(data: DemoData, personId: string, now: string): ProfilePatch[] {
  return showcasePatches(patches(data, personId, now).filter((patch) => patch.earned))
    .map(({ id, name, criteria, rarity, kind }) => ({ id, name, criteria, rarity, kind }))
}

function selectPinned(person: Person, collected: ProfilePatch[]) {
  const earned = new Map<string, ProfilePatch>(collected.map((patch) => [patch.id, patch]))
  return [...new Set(person.featuredPatches ?? [])].slice(0, FEATURED_PATCH_LIMIT).flatMap((id) => {
    const patch = earned.get(id)
    return patch ? [patch] : []
  })
}

export function featuredPatches(data: DemoData, person: Person, now: string) {
  return selectPinned(person, earnedPatches(data, person.id, now))
}

function visibleEventActivity(data: DemoData, personId: string, now: string, attendance: ReturnType<typeof verifiedAttendance>) {
  const events = new Map(data.events.map((event) => [event.id, event]))
  const activity = new Map<string, ProfileActivity>()
  const add = ({ id, title, venue }: CampusEvent, label: ProfileActivity['label'], occurredAt: string) => {
    activity.set(id, { event: { id, title, venue }, label, occurredAt })
  }
  for (const record of attendance) {
    const event = events.get(record.eventId)
    if (event && event.status !== 'draft') add(event, 'Attended', record.occurredAt)
  }
  const time = Date.parse(now)
  for (const registration of data.registrations) {
    if (registration.personId !== personId || registration.status !== 'confirmed' || activity.has(registration.eventId)) continue
    const event = events.get(registration.eventId)
    if (event?.status === 'published' && Date.parse(event.endAt) > time) add(event, 'Registered', event.startAt)
  }
  return [...activity.values()].sort((a, b) => {
    if (a.label !== b.label) return a.label === 'Registered' ? -1 : 1
    const elapsed = Date.parse(a.occurredAt) - Date.parse(b.occurredAt)
    return (a.label === 'Registered' ? elapsed : -elapsed) || a.event.id.localeCompare(b.event.id)
  })
}

export function profileDetails(data: DemoData, viewerId: string, subject: Person, now: string) {
  const access = profileAccess(data, viewerId, subject)
  const records = access.stats || access.events ? verifiedAttendance(data, subject.id, now) : []
  const collected = access.patches ? earnedPatches(data, subject.id, now) : null
  return {
    access,
    participation: access.stats ? {
      events: records.length,
      categories: new Set(records.map((record) => record.category)).size,
      ...streaks(records, now),
    } : null,
    collected,
    pinned: collected ? selectPinned(subject, collected) : null,
    activity: access.events ? visibleEventActivity(data, subject.id, now, records) : null,
  }
}

export function updateProfile(data: DemoData, personId: string, input: { name: string; nickname: string; bio: string; avatar?: string }) {
  const person = data.people.find((candidate) => candidate.id === personId && data.activePersonId === personId)
  if (!person) throw new Error('Switch back to your profile before saving changes.')
  const name = input.name.trim()
  const nickname = input.nickname.trim()
  const bio = input.bio.trim()
  if (!name || name.length > PROFILE_NAME_LIMIT) throw new Error(`Use a name between 1 and ${PROFILE_NAME_LIMIT} characters.`)
  if (nickname.length > PROFILE_NICKNAME_LIMIT) throw new Error(`Keep your nickname to ${PROFILE_NICKNAME_LIMIT} characters.`)
  if (bio.length > PROFILE_BIO_LIMIT) throw new Error(`Keep your bio to ${PROFILE_BIO_LIMIT} characters.`)
  if (input.avatar && !safeAvatar(input.avatar)) throw new Error('Choose a supported profile picture.')
  person.name = name
  person.initials = name.split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase()
  person.bio = bio
  if (nickname) person.nickname = nickname
  else delete person.nickname
  if (input.avatar) person.avatar = input.avatar
  else delete person.avatar
}

export function toggleFeaturedPatch(data: DemoData, personId: string, patchId: PatchId, now: string) {
  const person = data.people.find((candidate) => candidate.id === personId && data.activePersonId === personId)
  if (!person) throw new Error('Switch back to your profile before changing pinned badges.')
  const collected = earnedPatches(data, personId, now)
  const selected = selectPinned(person, collected).map(({ id }) => id)
  if (selected.includes(patchId)) {
    person.featuredPatches = selected.filter((id) => id !== patchId)
    return false
  }
  if (!collected.some((patch) => patch.id === patchId)) throw new Error('Earn this badge before pinning it.')
  if (selected.length >= FEATURED_PATCH_LIMIT) throw new Error('Unpin one badge before adding another.')
  person.featuredPatches = [...selected, patchId]
  return true
}
