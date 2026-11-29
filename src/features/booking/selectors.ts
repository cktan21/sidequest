import type { CampusEvent, DemoData, Registration } from '@/domain/model'

export function getRegistration(data: DemoData, personId: string, eventId: string) {
  return data.registrations.find(row => row.personId === personId && row.eventId === eventId)
}

export function getAttendance(data: DemoData, personId: string, eventId: string) {
  return data.attendance.find(row => row.personId === personId && row.eventId === eventId)
}

export function isLiveOffer(row: Registration, now: string) {
  return row.status === 'offered' && !!row.offeredUntil && Date.parse(row.offeredUntil) > Date.parse(now)
}

export function getCapacity(data: DemoData, eventId: string, now: string) {
  const event = data.events.find(row => row.id === eventId)
  const registrations = data.registrations.filter(row => row.eventId === eventId)
  const confirmed = registrations.filter(row => row.status === 'confirmed').length
  const offered = registrations.filter(row => isLiveOffer(row, now)).length
  const capacity = Math.max(0, event?.capacity ?? 0)
  const available = Math.max(0, capacity - confirmed - offered)
  return { capacity, confirmed, offered, available, isFull: available === 0 }
}

export function getWaitlist(data: DemoData, eventId: string) {
  return data.registrations
    .filter(row => row.eventId === eventId && row.status === 'waitlisted' && data.people.some(person => person.id === row.personId))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))
}

export function getWaitlistPosition(data: DemoData, personId: string, eventId: string) {
  const index = getWaitlist(data, eventId).findIndex(row => row.personId === personId)
  return index < 0 ? null : index + 1
}

export function isCheckInOpen(event: CampusEvent, now: string) {
  const time = Date.parse(now)
  return event.status === 'published' && time >= Date.parse(event.startAt) - 30 * 60_000 && time <= Date.parse(event.endAt)
}

export function getOverlappingRegistrations(data: DemoData, personId: string, event: CampusEvent) {
  const registered = new Set(data.registrations.filter(row => row.personId === personId && row.status === 'confirmed').map(row => row.eventId))
  return data.events.filter(other => other.id !== event.id && other.status === 'published' && registered.has(other.id)
    && Date.parse(other.startAt) < Date.parse(event.endAt) && Date.parse(other.endAt) > Date.parse(event.startAt))
}
