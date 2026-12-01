import type { CampusEvent, DemoData, Person } from '@/domain/model'
import { currentTime } from '@/domain/time'
import { getRegistration } from '@/features/booking/selectors'
import { verifiedAttendance } from '@/features/progress/selectors'

export type ChatParticipantStatus = 'going' | 'attended'
export interface ChatParticipant { person: Person; status: ChatParticipantStatus }
export interface EventChatRoom {
  event: CampusEvent
  participants: ChatParticipant[]
  host?: Person
  status: 'upcoming' | 'in-progress' | 'attended' | 'host-history'
}

export type ChatAttendanceIndex = ReadonlyMap<string, ReadonlySet<string>>
export function chatAttendanceIndex(data: DemoData, now: string): ChatAttendanceIndex {
  return new Map(data.people.map(person => [person.id, new Set(verifiedAttendance(data, person.id, now).map(record => record.eventId))]))
}

export function getEventChatHost(data: DemoData, eventId: string): Person | undefined {
  const event = data.events.find(candidate => candidate.id === eventId)
  return event ? data.people.find(person => person.role === 'organiser' && person.organiserId === event.organiserId) : undefined
}

export function hasConfirmedAttendance(data: DemoData, personId: string, eventId: string, now = currentTime(data.clock)): boolean {
  return verifiedAttendance(data, personId, now).some(record => record.eventId === eventId)
}

/** A room roster is a projection of the same registrations and attendance used by the rest of the app. */
export function getEventChatParticipants(data: DemoData, eventId: string, now = currentTime(data.clock), attendance = chatAttendanceIndex(data, now)): ChatParticipant[] {
  const event = data.events.find(candidate => candidate.id === eventId && candidate.status !== 'draft')
  if (!event) return []
  const ended = Date.parse(event.endAt) <= Date.parse(now)
  return data.people.flatMap<ChatParticipant>(person => {
    const attended = attendance.get(person.id)?.has(eventId)
    const booked = getRegistration(data, person.id, eventId)?.status === 'confirmed'
    if (attended) return [{ person, status: 'attended' as const }]
    if (booked && !ended && event.status === 'published') return [{ person, status: 'going' as const }]
    return []
  }).sort((a, b) => a.person.name.localeCompare(b.person.name) || a.person.id.localeCompare(b.person.id))
}

export function hasEventChatAccess(data: DemoData, personId: string, eventId: string, now = currentTime(data.clock), attendance?: ChatAttendanceIndex): boolean {
  const event = data.events.find(candidate => candidate.id === eventId && candidate.status !== 'draft')
  if (!event || !data.people.some(person => person.id === personId)) return false
  if (getEventChatHost(data, eventId)?.id === personId) return true
  if (event.status === 'published' && Date.parse(event.endAt) > Date.parse(now) && getRegistration(data, personId, eventId)?.status === 'confirmed') return true
  return attendance ? !!attendance.get(personId)?.has(eventId) : hasConfirmedAttendance(data, personId, eventId, now)
}

export function getEventChatRooms(data: DemoData, personId: string, now = currentTime(data.clock)): { upcoming: EventChatRoom[]; past: EventChatRoom[] } {
  if (data.activePersonId !== personId) return { upcoming: [], past: [] }
  const upcoming: EventChatRoom[] = []
  const past: EventChatRoom[] = []
  const attendance = chatAttendanceIndex(data, now)
  for (const event of data.events) {
    if (!hasEventChatAccess(data, personId, event.id, now, attendance)) continue
    const participants = getEventChatParticipants(data, event.id, now, attendance)
    const host = getEventChatHost(data, event.id)
    const ended = Date.parse(event.endAt) <= Date.parse(now) || event.status === 'cancelled'
    const status = ended
      ? attendance.get(personId)?.has(event.id) ? 'attended' : 'host-history'
      : Date.parse(event.startAt) <= Date.parse(now) ? 'in-progress' : 'upcoming'
    const room: EventChatRoom = { event, participants, status }
    if (host) room.host = host
    ;(ended ? past : upcoming).push(room)
  }
  upcoming.sort((a, b) => Date.parse(a.event.startAt) - Date.parse(b.event.startAt) || a.event.id.localeCompare(b.event.id))
  past.sort((a, b) => Date.parse(b.event.startAt) - Date.parse(a.event.startAt) || a.event.id.localeCompare(b.event.id))
  return { upcoming, past }
}
