import type { Attendance, CampusEvent, DemoData, RegistrationStatus } from '@/domain/model'
import { addDays, currentTime, fromSgInput, sgDate, sgInput, sgTime, sgWeek } from '@/domain/time'
import { getOverlappingRegistrations } from '@/features/booking/selectors'

type CalendarStatus = Exclude<RegistrationStatus, 'declined'> | 'saved' | 'attended' | 'past' | 'attendance-pending' | 'attendance-corrected'

export interface CalendarEntry {
  event: CampusEvent
  status: CalendarStatus
  past: boolean
  registered: boolean
  saved: boolean
  conflicts: CampusEvent[]
}

export const statusLabel: Record<CalendarStatus, string> = {
  confirmed: 'Registered',
  offered: 'Place offered',
  waitlisted: 'Waitlisted',
  requested: 'Request pending',
  cancelled: 'Event cancelled',
  saved: 'Saved',
  attended: 'Attended',
  past: 'Past event',
  'attendance-pending': 'Check-in pending',
  'attendance-corrected': 'Attendance corrected',
}

export function calendarEntries(data: DemoData, personId: string, now = currentTime(data.clock)): CalendarEntry[] {
  const time = Date.parse(now)
  const registrations = new Map(data.registrations.filter((item) => item.personId === personId).map((item) => [item.eventId, item.status]))
  const saved = new Set(data.saves.filter((item) => item.personId === personId).map((item) => item.eventId))
  const attendance = new Map<string, Attendance>()
  for (const record of data.attendance) {
    if (record.personId !== personId) continue
    const previous = attendance.get(record.eventId)
    if (!previous || Date.parse(record.updatedAt) >= Date.parse(previous.updatedAt)) attendance.set(record.eventId, record)
  }

  const entries = data.events.flatMap((event): CalendarEntry[] => {
    if (event.status === 'draft') return []
    const registration = registrations.get(event.id)
    const isSaved = saved.has(event.id)
    const record = attendance.get(event.id)
    const past = Date.parse(event.endAt) <= time
    const registered = registration === 'confirmed'
    if (event.status === 'cancelled') {
      return isSaved || record || (registration && registration !== 'declined')
        ? [{ event, status: 'cancelled', past, registered: false, saved: isSaved, conflicts: [] }]
        : []
    }

    let status: CalendarStatus | undefined
    // A submitted check-in can predate the start, but a verified attendance cannot.
    if (record?.status === 'confirmed' && Date.parse(event.startAt) <= time && Date.parse(record.occurredAt) <= time) status = 'attended'
    else if (record?.status === 'pending' && (past || Date.parse(record.updatedAt) <= time)) status = 'attendance-pending'
    else if (record?.status === 'corrected' && (past || Date.parse(record.updatedAt) <= time)) status = 'attendance-corrected'
    else if (registration && registration !== 'declined' && registration !== 'cancelled') status = past ? 'past' : registration
    else if (isSaved) status = past ? 'past' : 'saved'
    if (!status) return []

    const conflicts = registered && !past ? getOverlappingRegistrations(data, personId, event) : []
    return [{ event, status, past, registered, saved: isSaved, conflicts }]
  })
  return entries.sort((a, b) => Date.parse(a.event.startAt) - Date.parse(b.event.startAt) || a.event.title.localeCompare(b.event.title))
}

export function calendarDateKey(at: string) { return sgInput(at).slice(0, 10) }

export function calendarMonthDays(at: string) {
  const first = fromSgInput(`${calendarDateKey(at).slice(0, 7)}-01T00:00`)
  const last = addDays(shiftCalendarMonth(first, 1), -1)
  const days = []
  const limit = addDays(sgWeek(last), 7)
  for (let day = sgWeek(first); day < limit; day = addDays(day, 1)) {
    days.push({ at: day, key: calendarDateKey(day), inMonth: day >= first && day <= last })
  }
  return days
}

export function shiftCalendarMonth(at: string, amount: number) {
  const key = calendarDateKey(at)
  const month = new Date(`${key.slice(0, 7)}-01T00:00:00Z`)
  month.setUTCMonth(month.getUTCMonth() + amount)
  const destination = month.toISOString().slice(0, 7)
  month.setUTCMonth(month.getUTCMonth() + 1, 0)
  const date = String(Math.min(Number(key.slice(8)), month.getUTCDate())).padStart(2, '0')
  return fromSgInput(`${destination}-${date}T00:00`)
}

export function entriesOnDay(entries: CalendarEntry[], day: string) {
  const midnight = fromSgInput(`${calendarDateKey(day)}T00:00`)
  const start = Date.parse(midnight)
  const end = Date.parse(addDays(midnight, 1))
  return entries.filter(({ event }) => Date.parse(event.startAt) < end && Date.parse(event.endAt) > start)
}

export function eventTimeRange(event: CampusEvent) {
  if (sgInput(event.startAt).slice(0, 10) !== sgInput(event.endAt).slice(0, 10)) {
    return `${sgDate(event.startAt)}, ${sgTime(event.startAt)} – ${sgDate(event.endAt)}, ${sgTime(event.endAt)}`
  }
  return `${sgTime(event.startAt)}–${sgTime(event.endAt)}`
}

export function eventDuration(event: CampusEvent) {
  const minutes = Math.max(1, Math.round((Date.parse(event.endAt) - Date.parse(event.startAt)) / 60_000))
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return [hours && `${hours} hr`, remainder && `${remainder} min`].filter(Boolean).join(' ')
}

export function eventPath(eventId: string) { return `/events/${encodeURIComponent(eventId)}` }

export function saveArrivalPlan(data: DemoData, personId: string, eventId: string, now: string, leaveInput: string, originInput: string) {
  const event = data.events.find((candidate) => candidate.id === eventId)
  const booked = data.registrations.some((item) => item.eventId === eventId && item.personId === personId && item.status === 'confirmed')
  if (!event || event.status !== 'published' || !booked || Date.parse(event.startAt) <= Date.parse(now)) {
    throw new Error('Arrival planning is available for upcoming registered events.')
  }
  const leaveAt = fromSgInput(leaveInput)
  if (Date.parse(leaveAt) < Date.parse(now) || Date.parse(leaveAt) > Date.parse(event.startAt)) {
    throw new Error('Choose a departure time between now and the event start.')
  }
  const from = originInput.trim()
  if (!from) throw new Error('Enter where you plan to leave from.')
  if (from.length > 120) throw new Error('Use 120 characters or fewer for the departure point.')
  const plan = data.arrivalPlans.find((item) => item.personId === personId && item.eventId === eventId)
  if (plan) Object.assign(plan, { leaveAt, from })
  else data.arrivalPlans.push({ personId, eventId, leaveAt, from })
}

export function removeArrivalPlan(data: DemoData, personId: string, eventId: string) {
  data.arrivalPlans = data.arrivalPlans.filter((item) => item.personId !== personId || item.eventId !== eventId)
}
