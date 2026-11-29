import type { DemoData } from '@/domain/model'
import { getCapacity, getWaitlist, isLiveOffer, refreshOffers } from '@/features/booking/commands'
import { hasDueReminders, syncReminders } from './reminders'

export function needsInboxSync(data: DemoData, now: string) {
  if (hasDueReminders(data, now)) return true
  return data.events.some((event) => {
    const registrations = data.registrations.filter((item) => item.eventId === event.id)
    if (event.status === 'cancelled') return registrations.some(({ status }) => ['confirmed', 'requested', 'waitlisted', 'offered'].includes(status))
    const started = Date.parse(event.startAt) <= Date.parse(now)
    return registrations.some((item) => item.status === 'offered' && (started || !isLiveOffer(item, now))) ||
      (event.status === 'published' && !started && getWaitlist(data, event.id).length > 0 && getCapacity(data, event.id, now).available > 0)
  })
}

export function syncInbox(draft: DemoData, now: string) {
  refreshOffers(draft, now)
  syncReminders(draft, now)
}
