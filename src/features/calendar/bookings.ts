import type { CampusEvent, DemoData } from '@/domain/model'
import { isLiveOffer } from '@/features/booking/selectors'

export type BookingRow = { event: CampusEvent } & (
  | { status: 'offered'; deadline: string }
  | {
    status: 'confirmed' | 'requested' | 'waitlisted' | 'event-cancelled' | 'cancelled'
      | 'not-booked' | 'ended' | 'request-closed' | 'waitlist-closed' | 'offer-expired'
    deadline?: never
  }
)

function compareEventDate(a: BookingRow, b: BookingRow) {
  return Date.parse(a.event.startAt) - Date.parse(b.event.startAt) || a.event.title.localeCompare(b.event.title)
}

export function myBookings(data: Pick<DemoData, 'events' | 'registrations'>, personId: string, now: string) {
  const events = new Map(data.events.map((event) => [event.id, event]))
  const seen = new Set<string>()
  const confirmed: BookingRow[] = []
  const pending: BookingRow[] = []
  const closed: BookingRow[] = []
  const time = Date.parse(now)

  for (const row of data.registrations) {
    if (row.personId !== personId || seen.has(row.eventId)) continue
    // Match getRegistration on the status page; saves and attendance are not reservations.
    seen.add(row.eventId)
    const event = events.get(row.eventId)
    if (!event || event.status === 'draft') continue
    const start = Date.parse(event.startAt)

    if (event.status === 'cancelled') closed.push({ event, status: 'event-cancelled' })
    else if (row.status === 'cancelled') closed.push({ event, status: 'cancelled' })
    else if (row.status === 'declined') closed.push({ event, status: 'not-booked' })
    else if (row.status === 'confirmed') {
      if (Date.parse(event.endAt) <= time) closed.push({ event, status: 'ended' })
      else confirmed.push({ event, status: 'confirmed' })
    } else if (row.status === 'offered') {
      if (start > time && row.offeredUntil && isLiveOffer(row, now)) {
        // A seat can never be accepted after the event starts, even if a saved deadline runs longer.
        const deadline = Date.parse(row.offeredUntil) > start ? event.startAt : row.offeredUntil
        pending.push({ event, status: 'offered', deadline })
      } else closed.push({ event, status: 'offer-expired' })
    } else if (start > time) pending.push({ event, status: row.status })
    else closed.push({ event, status: row.status === 'requested' ? 'request-closed' : 'waitlist-closed' })
  }

  confirmed.sort(compareEventDate)
  pending.sort((a, b) => {
    if (a.deadline && b.deadline) return Date.parse(a.deadline) - Date.parse(b.deadline) || compareEventDate(a, b)
    if (a.deadline || b.deadline) return a.deadline ? -1 : 1
    return compareEventDate(a, b)
  })
  closed.sort((a, b) => compareEventDate(b, a))
  return { confirmed, pending, closed }
}
