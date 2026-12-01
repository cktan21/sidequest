import { categories } from '@/domain/model'
import type { Attendance, CampusEvent, Category, DemoData, Goal, Person } from '@/domain/model'
import { addDays, sgWeek } from '@/domain/time'
import { getCapacity, getOverlappingRegistrations, getWaitlist, isLiveOffer } from '../booking/selectors'
import { fitsAvailability, isUpcoming } from '../discover/discovery'
import { PRIMARY_DEMO_ID } from '@/seed/revision'

const WEEK = 7 * 86_400_000
const SEASON_WEEKS = 4
export const WEEKLY_LIMIT = 2
export const SEASON_LIMIT = WEEKLY_LIMIT * SEASON_WEEKS
export const SEASON_ANCHOR = '2026-11-01T16:00:00.000Z' // Monday midnight in Singapore
export const FIRST_TWO_TARGET = 2

export interface Season { number: number; startAt: string; endAt: string }
export type BoardScope = 'friends' | 'campus'
export interface BoardRow { person: Person; points: number; rank: number }

function compareAttendance(a: Attendance, b: Attendance) {
  return Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.eventId.localeCompare(b.eventId) || a.id.localeCompare(b.id)
}

const attendanceStatusOrder = { pending: 0, confirmed: 1, corrected: 2 }

export function attendanceHistory(data: DemoData, personId: string, now: string) {
  const end = Date.parse(now)
  const byEvent = new Map<string, Attendance>()
  for (const record of data.attendance) {
    const started = Date.parse(record.occurredAt) <= end
    const earlyCheckIn = record.status === 'pending' && Date.parse(record.updatedAt) <= end
    if (record.personId !== personId || (!started && !earlyCheckIn)) continue
    const previous = byEvent.get(record.eventId)
    const newer = previous && (Date.parse(record.updatedAt) - Date.parse(previous.updatedAt) || attendanceStatusOrder[record.status] - attendanceStatusOrder[previous.status])
    if (!previous || (newer ?? 0) > 0) byEvent.set(record.eventId, record)
  }
  return [...byEvent.values()].sort(compareAttendance)
}

export function verifiedAttendance(data: DemoData, personId: string, now: string) {
  return attendanceHistory(data, personId, now).filter((record) => record.status === 'confirmed')
}

export function rankedAttendance(records: Attendance[]) {
  const counts = new Map<string, number>()
  const seen = new Set<string>()
  return [...records].sort(compareAttendance).filter((record) => {
    if (record.status !== 'confirmed' || seen.has(record.eventId)) return false
    seen.add(record.eventId)
    const week = sgWeek(record.occurredAt)
    const count = counts.get(week) ?? 0
    if (count >= WEEKLY_LIMIT) return false
    counts.set(week, count + 1)
    return true
  })
}

export function seasonAt(now: string): Season {
  const index = Math.floor((Date.parse(now) - Date.parse(SEASON_ANCHOR)) / (WEEK * SEASON_WEEKS))
  const startAt = addDays(SEASON_ANCHOR, index * SEASON_WEEKS * 7)
  return { number: index + 1, startAt, endAt: addDays(startAt, SEASON_WEEKS * 7) }
}

export function previousSeasons(current: Season): Season[] {
  return Array.from({ length: Math.max(0, current.number - 1) }, (_, index) =>
    seasonAt(addDays(current.startAt, -(index + 1) * SEASON_WEEKS * 7)),
  )
}

export function seasonScore(data: DemoData, personId: string, season: Season, now: string) {
  if (season.number < 1) return 0
  const start = Date.parse(season.startAt)
  const end = Date.parse(season.endAt)
  return rankedAttendance(verifiedAttendance(data, personId, now)).filter((record) => {
    const at = Date.parse(record.occurredAt)
    return at >= start && at < end
  }).length
}

export function boardPreference(scope: BoardScope): 'friendsBoard' | 'campusBoard' {
  return scope === 'friends' ? 'friendsBoard' : 'campusBoard'
}

export function leaderboard(data: DemoData, personId: string, scope: BoardScope, season: Season, now: string): BoardRow[] {
  const allowed = new Set([personId])
  if (scope === 'friends') {
    for (const { personIds } of data.friendships) {
      if (personIds.includes(personId)) for (const id of personIds) allowed.add(id)
    }
  }
  const entries = data.people
    .filter((person) => person.role === 'student' && person.preferences[boardPreference(scope)] && (scope === 'campus' || allowed.has(person.id)))
    .map((person) => ({ person, points: seasonScore(data, person.id, season, now) }))
    .sort((a, b) => b.points - a.points || a.person.name.localeCompare(b.person.name) || a.person.id.localeCompare(b.person.id))
  let rank = 1
  return entries.map((entry, index) => {
    if (index > 0 && entry.points !== entries[index - 1]?.points) rank = index + 1
    return { ...entry, rank }
  })
}

export function streaks(records: Attendance[], now: string): { current: number; best: number } {
  const thisWeek = Date.parse(sgWeek(now))
  let previous: number | undefined
  let run = 0
  let best = 0
  for (const record of [...records].sort(compareAttendance)) {
    if (record.status !== 'confirmed' || Date.parse(record.occurredAt) > Date.parse(now)) continue
    const week = Date.parse(sgWeek(record.occurredAt))
    if (week === previous) continue
    run = previous !== undefined && week - previous === WEEK ? run + 1 : 1
    best = Math.max(best, run)
    previous = week
  }
  return { current: previous !== undefined && thisWeek - previous <= WEEK ? run : 0, best }
}

export function categoryBreakdown(records: Attendance[]) {
  return categories.map((category) => ({ category, count: records.filter((record) => record.category === category).length }))
}

export function repeatAttendance(records: Attendance[]) {
  const seen = new Set<string>()
  let repeats = 0
  for (const record of records) {
    if (seen.has(record.organiserId)) repeats += 1
    seen.add(record.organiserId)
  }
  return repeats
}

export type PatchId = 'first-step' | 'rhythm' | 'three-week' | 'explorer' | 'familiar-face' | 'together'
  | 'lantern-shadows' | 'rooftop-premiere' | 'nowhere-postcard' | 'field-notes' | 'community-pitch' | 'event-maker' | 'sidequest-creator'
export type PatchRarity = 'common' | 'rare' | 'limited' | 'signature'
export type PatchKind = 'Milestone' | 'Special event' | 'Unique opportunity' | 'Organiser' | 'Creator credit'

export const patchRarityLabel: Record<PatchRarity, string> = { common: 'Common', rare: 'Rare', limited: 'Limited edition', signature: 'Signature' }
const rarityOrder: Record<PatchRarity, number> = { common: 0, rare: 1, limited: 2, signature: 3 }

export interface Patch {
  id: PatchId
  name: string
  criteria: string
  rarity: PatchRarity
  kind: PatchKind
  unit: string
  progress: number
  target: number
  earned: boolean
  earnedEventId?: string
  editionEventId?: string
}

type PatchDefinition = Omit<Patch, 'progress' | 'earned' | 'earnedEventId'>
const patchDefinitions: PatchDefinition[] = [
  { id: 'first-step', name: 'First Step', criteria: 'Attend one event with organiser confirmation.', rarity: 'common', kind: 'Milestone', unit: 'event', target: 1 },
  { id: 'rhythm', name: 'Finding Your Rhythm', criteria: 'Attend three different event sessions.', rarity: 'common', kind: 'Milestone', unit: 'events', target: 3 },
  { id: 'three-week', name: 'Three-Week Run', criteria: 'Attend at least once in each of three consecutive Singapore weeks.', rarity: 'rare', kind: 'Milestone', unit: 'weeks', target: 3 },
  { id: 'explorer', name: 'Campus Explorer', criteria: 'Attend events in three different primary categories.', rarity: 'rare', kind: 'Milestone', unit: 'categories', target: 3 },
  { id: 'familiar-face', name: 'Familiar Face', criteria: 'Attend three different event sessions run by the same organiser.', rarity: 'rare', kind: 'Milestone', unit: 'sessions', target: 3 },
  { id: 'together', name: 'Together', criteria: 'Make accepted plans with the same friend and both attend two different sessions.', rarity: 'rare', kind: 'Milestone', unit: 'shared sessions', target: 2 },
  { id: 'lantern-shadows', name: 'Lantern Keeper', criteria: 'Have your attendance confirmed at Lantern shadows.', rarity: 'limited', kind: 'Special event', unit: 'session', target: 1, editionEventId:'demo-v3-campus-e-lantern-shadows' },
  { id: 'rooftop-premiere', name: 'After the Credits', criteria: 'Have your attendance confirmed at the Roof / frame student film screening.', rarity: 'limited', kind: 'Special event', unit: 'session', target: 1, editionEventId:'e-rooftop-film' },
  { id: 'nowhere-postcard', name: 'Postmark: Nowhere', criteria: 'Have your attendance confirmed at A postcard for nowhere.', rarity: 'limited', kind: 'Special event', unit: 'session', target: 1, editionEventId:'e-riso-02' },
  { id: 'field-notes', name: 'Field Notes', criteria: 'Have your attendance confirmed at Underpass field notes.', rarity: 'rare', kind: 'Unique opportunity', unit: 'session', target: 1, editionEventId:'demo-v3-campus-e-underpass-fieldnotes' },
  { id: 'community-pitch', name: 'Ninety Seconds', criteria: 'Have your attendance confirmed at Your project in ninety seconds.', rarity: 'rare', kind: 'Unique opportunity', unit: 'session', target: 1, editionEventId:'demo-v3-campus-e-community-in-90' },
  { id: 'event-maker', name: 'Host’s Mark', criteria: 'As a demo organiser, confirm a participant’s attendance at one of your group’s completed events.', rarity: 'rare', kind: 'Organiser', unit: 'session hosted', target: 1 },
  { id: 'sidequest-creator', name: 'SideQuest Creator', criteria: 'Credits the creator of this SideQuest demo. This is not an attendance award.', rarity: 'signature', kind: 'Creator credit', unit: 'credit', target: 1 },
]

export function showcasePatches(collection: Patch[]): Patch[] {
  return [...collection].sort((a, b) => rarityOrder[b.rarity] - rarityOrder[a.rarity])
}

export function patches(data: DemoData, personId: string, now: string): Patch[] {
  const records = verifiedAttendance(data, personId, now)
  const person = data.people.find((candidate) => candidate.id === personId)
  const definitions = patchDefinitions.filter(({ id }) => id === 'sidequest-creator' ? person?.id === PRIMARY_DEMO_ID
    : id === 'event-maker' ? person?.role === 'organiser' : true)
  const results = new Map<PatchId, Patch>(definitions.map((patch) => [patch.id, { ...patch, progress: 0, earned: false }]))
  const editionByEvent = new Map(definitions.flatMap(({ id, editionEventId }) => editionEventId ? [[editionEventId, id] as const] : []))
  const asOf = Date.parse(now)
  function update(id: PatchId, progress: number, eventId?: string) {
    const patch = results.get(id)!
    if (patch.earned) return
    patch.progress = Math.min(Math.max(patch.progress, progress), patch.target)
    if (patch.progress >= patch.target) {
      patch.earned = true
      if (eventId) patch.earnedEventId = eventId
    }
  }

  if (results.has('sidequest-creator')) update('sidequest-creator', 1)
  if (person?.role === 'organiser' && person.organiserId) {
    const eligibleSessions = new Set(data.events.filter((event) => event.organiserId === person.organiserId &&
      event.status === 'published' && Date.parse(event.endAt) <= asOf).map(({ id }) => id))
    const confirmations = data.attendance.filter((record) => record.personId !== personId && eligibleSessions.has(record.eventId) &&
      record.status === 'confirmed' && Date.parse(record.updatedAt) <= asOf &&
      record.audit.some((entry) => entry.actorId === personId && entry.status === 'confirmed' && Date.parse(entry.at) <= asOf))
    const first = confirmations.sort(compareAttendance).find((record) =>
      verifiedAttendance(data, record.personId, now).some(({ id }) => id === record.id))
    if (first) update('event-maker', 1, first.eventId)
  }

  // Collect actual joint attendance only after an invitation and its matching shared plan are accepted.
  const partnersByEvent = new Map<string, Set<string>>()
  const partnerAttendance = new Map<string, Set<string>>()
  for (const plan of data.sharedPlans) {
    if (plan.status !== 'accepted' || (plan.creatorId !== personId && plan.partnerId !== personId)) continue
    const partnerId = plan.creatorId === personId ? plan.partnerId : plan.creatorId
    if (partnerId === personId) continue
    const invite = data.invites.find((entry) => entry.id === plan.inviteId)
    if (!invite || invite.status !== 'accepted' || invite.eventId !== plan.eventId) continue
    if (!((invite.fromId === personId && invite.toId === partnerId) || (invite.toId === personId && invite.fromId === partnerId))) continue
    let partnerSessions = partnerAttendance.get(partnerId)
    if (!partnerSessions) {
      partnerSessions = new Set(verifiedAttendance(data, partnerId, now).map((record) => record.eventId))
      partnerAttendance.set(partnerId, partnerSessions)
    }
    if (!partnerSessions.has(plan.eventId)) continue
    const partners = partnersByEvent.get(plan.eventId) ?? new Set<string>()
    partners.add(partnerId)
    partnersByEvent.set(plan.eventId, partners)
  }

  const byCategory = new Set<Category>()
  const byOrganiser = new Map<string, number>()
  const byPartner = new Map<string, number>()
  let lastWeek: number | undefined
  let run = 0
  records.forEach((record, index) => {
    update('first-step', index + 1, record.eventId)
    update('rhythm', index + 1, record.eventId)
    byCategory.add(record.category)
    update('explorer', byCategory.size, record.eventId)
    const organiserCount = (byOrganiser.get(record.organiserId) ?? 0) + 1
    byOrganiser.set(record.organiserId, organiserCount)
    update('familiar-face', organiserCount, record.eventId)
    const edition = editionByEvent.get(record.eventId)
    if (edition && Date.parse(record.updatedAt) <= asOf) update(edition, 1, record.eventId)
    const week = Date.parse(sgWeek(record.occurredAt))
    if (week !== lastWeek) {
      run = lastWeek !== undefined && week - lastWeek === WEEK ? run + 1 : 1
      lastWeek = week
    }
    update('three-week', run, record.eventId)
    for (const partner of partnersByEvent.get(record.eventId) ?? []) {
      const sharedCount = (byPartner.get(partner) ?? 0) + 1
      byPartner.set(partner, sharedCount)
      update('together', sharedCount, record.eventId)
    }
  })
  const streakPatch = results.get('three-week')!
  if (!streakPatch.earned) streakPatch.progress = streaks(records, now).current
  return [...results.values()]
}

export function firstTwoProgress(records: Attendance[], goal: Goal) {
  return Math.min(FIRST_TWO_TARGET, records.filter((record) => Date.parse(record.occurredAt) >= Date.parse(goal.startedAt)).length)
}

export function setFirstTwoGoal(data: DemoData, personId: string, active: boolean, now: string) {
  const previous = data.goals.find((goal) => goal.personId === personId)
  if (previous?.active === active) return
  if (previous) {
    previous.active = active
    if (active) previous.startedAt = now
  } else if (active) data.goals.push({ personId, active, startedAt: now })
}

export function suggestNextEvent(data: DemoData, person: Person, now: string, previous?: CampusEvent) {
  const registrations = new Set(data.registrations.filter((item) => item.personId === person.id && (
    item.status === 'confirmed' || item.status === 'requested' || item.status === 'waitlisted' || isLiveOffer(item, now)
  )).map((item) => item.eventId))
  const attended = new Set(verifiedAttendance(data, person.id, now).map((record) => record.eventId))
  const preferenceScore = (event: CampusEvent) => {
    const sameSeries = previous && (event.repeatOf ?? event.id) === (previous.repeatOf ?? previous.id)
    return (sameSeries ? 8 : 0) + (event.category === previous?.category ? 4 : 0) + (person.preferences.interests.includes(event.category) ? 2 : 0) + Number(event.beginnerFriendly)
  }
  return data.events
    .filter((event) => event.id !== previous?.id && isUpcoming(event, now) && !registrations.has(event.id) && !attended.has(event.id)
      && fitsAvailability(event, person.preferences.availability)
      && getCapacity(data, event.id, now).available > getWaitlist(data, event.id).length
      && getOverlappingRegistrations(data, person.id, event).length === 0)
    .sort((a, b) => preferenceScore(b) - preferenceScore(a) || Date.parse(a.startAt) - Date.parse(b.startAt) || a.id.localeCompare(b.id))[0]
}
