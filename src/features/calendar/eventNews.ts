import type { AppNotice, DemoData } from '@/domain/model'
import { isBookingNotice } from '@/features/booking/timeline'

export function isEventNewsNotice(item: AppNotice): boolean {
  return Boolean(item.eventId) && (item.kind === 'update' || item.kind === 'reminder') && !isBookingNotice(item)
}

export function eventNewsNotices(data: DemoData, personId: string, now: string): AppNotice[] {
  const cutoff = Date.parse(now)
  return data.notices.filter((item) => item.personId === personId && Date.parse(item.createdAt) <= cutoff && isEventNewsNotice(item))
    .reverse().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}
