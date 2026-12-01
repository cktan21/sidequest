import { describe, expect, it } from 'vitest'
import type { AppNotice } from '@/domain/model'
import { createSeed } from '@/seed'
import { eventNewsNotices, isEventNewsNotice } from './eventNews'

const now = '2026-11-12T02:00:00.000Z'

function notice(id: string, changes: Partial<AppNotice> = {}): AppNotice {
  return { id, personId: 'mina', eventId: 'print-workshop', kind: 'update', title: id, body: '', createdAt: now, ...changes }
}

describe('isEventNewsNotice', () => {
  it('keeps announcements, venue changes, cancellations and reminders', () => {
    const entries = [
      notice('Bring a sketchbook'),
      notice('Session venue changed'),
      notice('Session cancelled'),
      notice('Session cancelled: Print workshop'),
      notice('Coming up: Print workshop', { kind: 'reminder' }),
      notice('Your place is reserved outdoors'),
    ]
    expect(entries.filter(isEventNewsNotice)).toEqual(entries)
  })

  it('excludes current and legacy booking notices, social activity and attendance', () => {
    const entries = [
      notice('Seat held', { kind: 'booking' }),
      notice('A place is available', { kind: 'offer' }),
      notice('Your place is reserved'),
      notice('Your request is approved'),
      notice('Registration released'),
      notice('Pantry shift request received'),
      notice('New invitation', { kind: 'invite' }),
      notice('Meeting plan changed', { kind: 'plan' }),
      notice('Attendance confirmed', { kind: 'attendance' }),
      notice('A new demo friend', { eventId: undefined }),
      notice('Reminder without an event', { eventId: undefined, kind: 'reminder' }),
    ]
    expect(entries.filter(isEventNewsNotice).map(({ id }) => id)).toEqual([])
  })
})

describe('eventNewsNotices', () => {
  it('selects only this person’s delivered event news, newest first, without changing storage order', () => {
    const data = createSeed()
    const entries = [
      notice('older-read', { createdAt: '2026-11-11T12:00:00Z', readAt: '2026-11-11T14:00:00Z' }),
      notice('boundary-update'),
      notice('not delivered', { createdAt: '2026-11-12T02:00:00.001Z' }),
      notice('different account', { personId: 'ian' }),
      notice('personal booking state', { kind: 'booking' }),
      notice('boundary-reminder', { kind: 'reminder', createdAt: '2026-11-12T10:00:00+08:00' }),
    ]
    data.notices = [...entries]

    expect(eventNewsNotices(data, 'mina', now).map(({ id }) => id)).toEqual(['boundary-reminder', 'boundary-update', 'older-read'])
    expect(data.notices).toEqual(entries)
  })
})
