import type { DemoData, RegistrationStatus } from '@/domain/model'
import { FIXTURE_REVISION, PRIMARY_DEMO_ID, PRIMARY_DEMO_NAME } from '@/seed/revision'

const oldKaiBio = 'New here. Curious about making things and finding a first campus event.'
const personEvent = (item: { personId: string; eventId: string }) => `${item.personId}/${item.eventId}`
const friendsKey = (item: { personIds: [string, string] }) => [...item.personIds].sort().join('/')
const inviteKey = (item: { fromId: string; toId: string; eventId: string }) => `${item.fromId}/${item.toId}/${item.eventId}`
const usesPlace = (status: RegistrationStatus) => status === 'confirmed' || status === 'offered'

function appendNew<T>(target: T[], source: T[], key: (item: T) => string, allows: (item: T) => boolean) {
  const seen = new Set(target.map(key))
  for (const item of source) {
    const value = key(item)
    if (seen.has(value) || !allows(item)) continue
    seen.add(value)
    target.push(item)
  }
}

export function refreshPrimaryDemoName(data: DemoData) {
  if ((data.fixtureRevision ?? 1) >= 4) return
  const person = data.people.find(({ id }) => id === PRIMARY_DEMO_ID)
  if (person?.name === 'Kai Tan') person.name = PRIMARY_DEMO_NAME
}

/** Append only records introduced since the saved fixture revision, not deleted older samples. */
export function refreshDemoFixtures(data: DemoData, seed: DemoData) {
  const previous = data.fixtureRevision ?? 1
  if (previous >= FIXTURE_REVISION || seed.fixtureRevision !== FIXTURE_REVISION) return false
  refreshPrimaryDemoName(data)
  data.fixtureRevision = FIXTURE_REVISION
  // Revision 4 changes only the display name; do not restore deleted revision 3 records.
  if (previous >= 3 || !data.people.some(({ id }) => id === PRIMARY_DEMO_ID) || !data.events.some(({ id }) => id === 'e-riso-night')) return true

  const introduced = (id: string) => {
    const revision = Number(/^demo-v(\d+)-/.exec(id)?.[1])
    return revision > previous && revision <= FIXTURE_REVISION
  }
  const byId = <T extends { id: string }>(item: T) => item.id
  appendNew(data.organisers, seed.organisers, byId, (item) => introduced(item.id))
  const organisers = new Set(data.organisers.map(byId))
  appendNew(data.people, seed.people, byId, (item) => introduced(item.id) && (!item.organiserId || organisers.has(item.organiserId)))
  const people = new Set(data.people.map(byId))
  const events = new Map(data.events.map((event) => [event.id, event]))
  const seedEvents = new Map(seed.events.map((event) => [event.id, event]))
  const pendingEvents = seed.events.filter((event) => introduced(event.id) && !events.has(event.id) && organisers.has(event.organiserId))
  for (const event of pendingEvents) {
    if (event.repeatOf && !events.has(event.repeatOf)) continue
    data.events.push(event)
    events.set(event.id, event)
  }
  const eventMatches = (id: string) => {
    const event = events.get(id)
    const sample = seedEvents.get(id)
    return !!event && !!sample && event.status === 'published' && event.startAt === sample.startAt && event.organiserId === sample.organiserId
  }
  const slots = new Map<string, number>()
  for (const item of data.registrations) if (usesPlace(item.status)) slots.set(item.eventId, (slots.get(item.eventId) ?? 0) + 1)
  const addedBookings = new Set<string>()
  const existingRegistrationIds = new Set(data.registrations.map(byId))
  appendNew(data.registrations, seed.registrations, personEvent, (item) => {
    if (!introduced(item.id) || existingRegistrationIds.has(item.id) || !people.has(item.personId) || !eventMatches(item.eventId)) return false
    if (usesPlace(item.status)) {
      const used = slots.get(item.eventId) ?? 0
      if (used >= events.get(item.eventId)!.capacity) return false
      slots.set(item.eventId, used + 1)
    }
    addedBookings.add(personEvent(item))
    return true
  })
  const attendanceIds = new Set(data.attendance.map(byId))
  appendNew(data.attendance, seed.attendance, personEvent, (item) => introduced(item.id) && !attendanceIds.has(item.id) && eventMatches(item.eventId) &&
    people.has(item.personId) && item.occurredAt === events.get(item.eventId)?.startAt && organisers.has(item.organiserId) && item.audit.every((entry) => people.has(entry.actorId)))
  const attended = new Set(data.attendance.filter((item) => item.status === 'confirmed').map(personEvent))
  const journalIds = new Set(data.journals.map(byId))
  const memoryKey = (item: DemoData['journals'][number]) => personEvent({ personId: item.ownerId, eventId: item.eventId })
  appendNew(data.journals, seed.journals, memoryKey, (item) => introduced(item.id) && !journalIds.has(item.id) && attended.has(memoryKey(item)))
  const memories = new Map(data.journals.map((item) => [item.id, item.ownerId]))
  appendNew(data.recaps, seed.recaps, byId, (item) => introduced(item.id) && people.has(item.ownerId) && item.entryIds.length > 0 && item.entryIds.every((id) => memories.get(id) === item.ownerId))

  appendNew(data.friendships, seed.friendships, friendsKey, (item) => introduced(item.id) && item.personIds.every((id) => people.has(id)))
  appendNew(data.invites, seed.invites, inviteKey, (item) => introduced(item.id) && eventMatches(item.eventId) && people.has(item.fromId) && people.has(item.toId))
  const invites = new Map(data.invites.map((item) => [item.id, item]))
  appendNew(data.sharedPlans, seed.sharedPlans, (item) => item.inviteId, (item) => introduced(item.id) && eventMatches(item.eventId) &&
    invites.get(item.inviteId)?.eventId === item.eventId && people.has(item.creatorId) && people.has(item.partnerId))
  appendNew(data.circles, seed.circles, byId, (item) => introduced(item.id) && people.has(item.ownerId) && item.members.every((member) => people.has(member.personId)))
  appendNew(data.notices, seed.notices, byId, (item) => introduced(item.id) && people.has(item.personId) && (!item.eventId || events.has(item.eventId)))
  appendNew(data.saves, seed.saves, personEvent, (item) => (item.personId === 'p-kai' || introduced(item.eventId) || introduced(item.personId)) && people.has(item.personId) && eventMatches(item.eventId))
  appendNew(data.arrivalPlans, seed.arrivalPlans, personEvent, (item) => addedBookings.has(personEvent(item)) &&
    data.registrations.some((record) => personEvent(record) === personEvent(item) && record.status === 'confirmed'))
  appendNew(data.goals, seed.goals, (item) => item.personId, (item) => people.has(item.personId) && (item.personId === 'p-kai' || introduced(item.personId)))

  for (const person of data.people) {
    const sample = seed.people.find((item) => item.id === person.id)
    if (!sample || (person.id !== 'p-kai' && previous >= 2)) continue
    if (person.id === 'p-kai' && person.bio === oldKaiBio) person.bio = sample.bio
    if (person.nickname === undefined && sample.nickname) person.nickname = sample.nickname
    if (person.featuredPatches === undefined && sample.featuredPatches) person.featuredPatches = [...sample.featuredPatches]
  }
  return true
}
