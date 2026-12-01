import { describe, expect, it } from 'vitest'
import type { AppNotice } from '@/domain/model'
import { addHours } from '@/domain/time'
import { createSeed, SEED_NOW } from '@/seed'
import { acceptOffer, getRegistration } from './commands'
import { isBookingNotice, registrationTimeline } from './timeline'

const legacyNotice = (title: string, details: Partial<AppNotice> = {}): AppNotice => ({
  id: title, personId: 'p-aria', eventId: 'e-improv', kind: 'update', title, body: '', createdAt: SEED_NOW, ...details,
})

describe('legacy booking timeline', () => {
  it('shows only the known confirmation for a seeded booking, including one on a screened session', () => {
    const data = createSeed()
    for (const [personId, eventId] of [['p-amira', 'e-riso-night'], ['p-dev', 'e-pantry-shift']] as const) {
      const row = getRegistration(data, personId, eventId)!
      if (eventId === 'e-pantry-shift') row.createdAt = addHours(row.updatedAt, -2)
      expect(registrationTimeline(data, row)).toEqual([{ kind: 'reservation-confirmed', at: row.updatedAt }])
      expect(row.history).toBeUndefined()
    }
  })

  it('uses matching legacy notices across attempts and preserves only the current offer deadline', () => {
    const data = createSeed()
    const row = getRegistration(data, 'p-aria', 'e-improv')!
    const sentAt = addHours(row.updatedAt, -5)
    const withdrawnAt = addHours(row.updatedAt, -4)
    const resentAt = addHours(row.updatedAt, -3)
    const approvedAt = addHours(row.updatedAt, -2)
    data.notices.push(
      legacyNotice('Approved for the waitlist', { createdAt: approvedAt }),
      legacyNotice('Request sent to the organiser', { createdAt: resentAt }),
      legacyNotice('Registration released', { createdAt: withdrawnAt }),
      legacyNotice('Request sent to the organiser', { createdAt: sentAt }),
      legacyNotice('Your request was not approved', { personId: 'p-dev', createdAt: row.updatedAt }),
      legacyNotice('Your place is reserved', { eventId: 'another-event', createdAt: row.updatedAt }),
      legacyNotice('Details updated: Improv', { createdAt: row.updatedAt }),
    )
    expect(registrationTimeline(data, row)).toEqual([
      { kind: 'request-sent', at: sentAt },
      { kind: 'request-withdrawn', at: withdrawnAt },
      { kind: 'request-sent', at: resentAt },
      { kind: 'approved', at: approvedAt },
      { kind: 'waitlist-joined', at: approvedAt },
      { kind: 'seat-offered', at: row.updatedAt, deadline: row.offeredUntil },
    ])
    expect(row.history).toBeUndefined()
  })

  it('persists legacy state, time and deadline before changing the same row', () => {
    const data = createSeed()
    const row = getRegistration(data, 'p-aria', 'e-improv')!
    const timeline = registrationTimeline(data, row)
    acceptOffer(data, row.personId, row.eventId, SEED_NOW)
    expect(row.offeredUntil).toBeUndefined()
    expect(row.history).toEqual([...timeline, { kind: 'reservation-confirmed', at: SEED_NOW }])
    data.notices.push(legacyNotice('Your request is approved', { createdAt: addHours(SEED_NOW, 1) }))
    expect(registrationTimeline(data, row)).toEqual(row.history)
  })

  it('recognises a seeded event cancellation without fabricating reasons for ambiguous terminal states', () => {
    const data = createSeed()
    const cancelled = getRegistration(data, 'p-zara', 'e-rain-walk')!
    const declined = getRegistration(data, 'p-mei', 'e-pantry-shift')!
    expect(registrationTimeline(data, cancelled)).toEqual([{ kind: 'event-cancelled', at: cancelled.updatedAt }])
    expect(registrationTimeline(data, declined)).toEqual([])
  })
})

describe('booking notice classification', () => {
  it('matches booking kinds and exact legacy booking titles without hiding Inbox event news', () => {
    const personal = [
      legacyNotice('Personal status', { kind: 'booking' }),
      legacyNotice('A place opened for this event', { kind: 'offer' }),
      legacyNotice('Approved for the waitlist'),
      legacyNotice('Pantry shift request received'),
      legacyNotice('Registration released'),
    ]
    const eventNews = [
      legacyNotice('Session cancelled'),
      legacyNotice('Session cancelled: Improv'),
      legacyNotice('Details updated: Improv'),
      legacyNotice('Update: Request sent to the organiser'),
      legacyNotice('Your place is reserved', { kind: 'plan' }),
    ]
    expect(personal.every(isBookingNotice)).toBe(true)
    expect(eventNews.some(isBookingNotice)).toBe(false)
  })
})
