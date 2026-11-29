import type { AppNotice, DemoData } from '@/domain/model'
import { sgTime } from '@/domain/time'
import { eventPath } from './schedule'

function reminderId(personId: string, eventId: string, start: number) {
  // A deterministic, compact ID also passes the backup validator for long source IDs.
  let hash = 0xcbf29ce484222325n
  for (const byte of new TextEncoder().encode(JSON.stringify([personId, eventId, start]))) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
  }
  return `reminder-${hash.toString(36)}`
}

function dueReminders(data: DemoData, now: string): AppNotice[] {
  const at = Date.parse(now)
  const events = new Map(data.events.map((event) => [event.id, event]))
  const people = new Map(data.people.map((person) => [person.id, person]))
  const used = new Set(data.notices.map((notice) => notice.id))

  return data.registrations.flatMap((registration): AppNotice[] => {
    const person = people.get(registration.personId)
    const event = events.get(registration.eventId)
    if (registration.status !== 'confirmed' || !person?.preferences.reminders || event?.status !== 'published') return []
    const start = Date.parse(event.startAt)
    const minutes = person.preferences.reminderMinutes
    if (!Number.isFinite(start) || !Number.isFinite(at) || !Number.isFinite(minutes) || minutes < 0 || at < start - minutes * 60_000 || at >= start) return []
    const id = reminderId(person.id, event.id, start)
    if (used.has(id)) return []
    used.add(id)
    return [{
      id, personId: person.id, eventId: event.id, kind: 'reminder',
      title: `Coming up: ${event.title}`,
      body: `Starts at ${sgTime(event.startAt)} at ${event.venue}.`,
      createdAt: now, href: eventPath(event.id),
    }]
  })
}

export function hasDueReminders(data: DemoData, now: string) { return dueReminders(data, now).length > 0 }

export function syncReminders(draft: DemoData, now: string) {
  const due = dueReminders(draft, now)
  draft.notices.push(...due)
  return due.length
}
