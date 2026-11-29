import { describe, expect, it } from 'vitest'
import type { CampusEvent, FeedSignal } from '@/domain/model'
import { createSeed, SEED_IDS, SEED_NOW } from '@/seed'
import { costLabel, defaultFilters, durationLabel, eventTimeLabel, filterEvents, fitsAvailability, isPast, isUpcoming, listEventGroups, posterKeyAction, rankEvents, recordSignal, swipeDirection, swipeIntent, undoSignal } from './discovery'

function setup() {
  const data = createSeed()
  const person = data.people.find(candidate => candidate.id === SEED_IDS.newcomer)!
  const primary = data.events.find(event => event.id === SEED_IDS.primaryEvent)!
  return { data, person, primary }
}

function signal(id: string, personId: string, event: CampusEvent): FeedSignal {
  return { id, personId, eventId: event.id, category: event.category, at: SEED_NOW }
}

describe('discover ranking and filters', () => {
  it('leads the newcomer seed with the primary promo and omits unavailable sessions', () => {
    const { data, person, primary } = setup()
    const result = rankEvents(data.events, person, [], SEED_NOW)
    expect(result[0]?.id).toBe(primary.id)
    expect(result.map(event => event.id)).not.toContain('e-rain-walk')
    expect(result.map(event => event.id)).not.toContain('e-zine-draft')
    expect(result.map(event => event.id)).not.toContain(SEED_IDS.pendingCheckInEvent)
    expect(isUpcoming(primary, primary.startAt)).toBe(false)
    expect(rankEvents([...data.events].reverse(), person, [], SEED_NOW)).toEqual(result)
  })

  it('uses Singapore dates and diversifies close candidates without dropping them', () => {
    const { person, primary } = setup()
    const friday: CampusEvent = { ...primary, id: 'friday', startAt: '2026-11-13T15:59:00.000Z' }
    const saturday: CampusEvent = { ...primary, id: 'saturday', startAt: '2026-11-13T16:00:00.000Z' }
    expect(fitsAvailability(friday, 'weekdays')).toBe(true)
    expect(fitsAvailability(saturday, 'weekends')).toBe(true)
    person.preferences.availability = 'weekends'
    expect(rankEvents([friday, saturday], person, [], SEED_NOW)[0]?.id).toBe(saturday.id)

    person.preferences.availability = 'any'
    const alternative: CampusEvent = { ...saturday, id: 'culture', category: 'Culture' }
    expect(rankEvents([primary, friday, saturday, alternative], person, [], SEED_NOW).map(event => event.id))
      .toEqual([primary.id, friday.id, alternative.id, saturday.id])
  })

  it('boosts explicit open eligibility without excluding restricted or unclear events', () => {
    const { person, primary } = setup()
    const restricted: CampusEvent = { ...primary, id: 'aged-18', startAt: '2026-11-12T03:00:00.000Z', eligibility: 'Students aged 18 or above.' }
    expect(rankEvents([restricted, primary], person, [], SEED_NOW).map(event => event.id)).toEqual([primary.id, restricted.id])
  })

  it('matches query terms across event, host and venue, then applies filters together', () => {
    const { data, primary } = setup()
    const hostMap = new Map(data.organisers.map(organiser => [organiser.id, organiser]))
    const accent = { ...primary, title: 'Café after hours' }
    const only = filterEvents([accent, { ...primary, id: 'advanced', beginnerFriendly: false }], hostMap, {
      query: 'CAFE Paper level', category: 'Arts', availability: 'weekdays', beginners: true,
    })
    expect(only.map(event => event.title)).toEqual(['Café after hours'])
    expect(filterEvents([accent], hostMap, { ...defaultFilters, category: 'Sports' })).toEqual([])
    expect(filterEvents([accent], hostMap, { ...defaultFilters, availability: 'weekends' })).toEqual([])
  })
})

describe('Discover List periods', () => {
  const at = '2026-11-12T02:00:00.000Z'
  const eventAt = (event: CampusEvent, id: string, startAt: string, endAt: string): CampusEvent => ({ ...event, id, startAt, endAt })

  it('shows ended published events most recent first and future events soonest first', () => {
    const { primary } = setup()
    const older = eventAt(primary, 'older', '2026-11-08T00:00:00.000Z', '2026-11-08T01:00:00.000Z')
    const endedNow = eventAt(primary, 'ended-now', '2026-11-12T01:00:00.000Z', at)
    const underway = eventAt(primary, 'underway', at, '2026-11-12T03:00:00.000Z')
    const later = eventAt(primary, 'later', '2026-11-20T01:00:00.000Z', '2026-11-20T03:00:00.000Z')
    const cancelled = { ...older, id: 'cancelled', status: 'cancelled' } as const
    const draft = { ...older, id: 'draft', status: 'draft' } as const
    expect(isPast(endedNow, at)).toBe(true)
    expect(isUpcoming(underway, at)).toBe(false)
    expect(isPast(underway, at)).toBe(false)
    expect(listEventGroups([older, cancelled, later, draft, primary, endedNow, underway], new Map(), defaultFilters, at)
      .map(group => [group.title, group.events.map(event => event.id)])).toEqual([
      ['Upcoming events', [primary.id, later.id]], ['Past events', ['ended-now', 'older']],
    ])
  })

  it('keeps a past venue and host match when the same filters leave upcoming empty', () => {
    const { data, primary } = setup()
    const past = { ...eventAt(primary, 'past', '2026-11-05T01:00:00.000Z', '2026-11-05T03:00:00.000Z'), venue: 'North studio' }
    const hosts = new Map(data.organisers.map(host => [host.id, host]))
    const groups = listEventGroups([primary, past], hosts, { ...defaultFilters, query: 'north Paper Room', beginners: true }, at)
    expect(groups[0].events).toEqual([])
    expect(groups[1].events).toEqual([past])
    expect(rankEvents([primary, past], setup().person, [], at)).toEqual([primary])
  })
})

describe('suggestion feedback', () => {
  it('persists one explicit signal per student and event, and Undoes only that signal', () => {
    const { data, person, primary } = setup()
    const foreign = signal('theirs', SEED_IDS.student, primary)
    const yours = signal('mine', person.id, primary)
    const signals = [foreign]
    expect(recordSignal(signals, yours)).toBe(true)
    expect(recordSignal(signals, { ...yours, id: 'duplicate' })).toBe(false)
    expect(rankEvents(data.events, person, signals, SEED_NOW)[0]?.id).not.toBe(primary.id)
    expect(rankEvents(data.events, person, signals, SEED_NOW)).toContain(primary)
    undoSignal(signals, person.id, foreign.id)
    expect(signals).toEqual([foreign, yours])
    undoSignal(signals, person.id, yours.id)
    expect(signals).toEqual([foreign])
    expect(rankEvents(data.events, person, signals, SEED_NOW)[0]?.id).toBe(primary.id)
  })
})

describe('promo interactions and facts', () => {
  it('maps route shortcuts to their visible poster actions', () => {
    expect(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].map(posterKeyAction))
      .toEqual(['next', 'previous', 'less', 'detail', null])
  })

  it('waits for intentional motion and leaves downward touch movement to page scroll', () => {
    expect(swipeIntent(3, -7, true)).toBeNull()
    expect(swipeIntent(6, 10, true)).toBe('page')
    expect(swipeIntent(6, 10, false)).toBe('sheet')
    expect(swipeIntent(1, -8, true)).toBe('sheet')
    expect(swipeIntent(-8, 2, true)).toBe('sheet')
    expect(swipeIntent(8, 2, true)).toBe('sheet')
  })

  it('recognizes only deliberate left, right, or upward motion', () => {
    const origin = { x: 140, y: 200 }
    expect(swipeDirection(origin, { x: 224, y: 193 })).toBe('detail')
    expect(swipeDirection(origin, { x: 62, y: 199 })).toBe('less')
    expect(swipeDirection(origin, { x: 154, y: 110 })).toBe('next')
    expect(swipeDirection(origin, { x: 92, y: 200 })).toBeNull()
    expect(swipeDirection(origin, { x: 80, y: 135 })).toBeNull()
    expect(swipeDirection(origin, { x: 140, y: 290 })).toBeNull()
  })

  it('labels time in Singapore, duration in hours and minutes, and cost in dollars', () => {
    const { primary } = setup()
    expect(eventTimeLabel(primary)).toMatch(/6:00 pm/i)
    expect(durationLabel(primary)).toBe('2 hr')
    const overnight = { ...primary, startAt: '2026-11-12T15:30:00.000Z', endAt: '2026-11-12T16:45:00.000Z' }
    expect(eventTimeLabel(overnight)).toMatch(/11:30 pm–.*12:45 am/i)
    expect(durationLabel(overnight)).toBe('1 hr 15 min')
    expect(costLabel(0)).toBe('Free')
    expect(costLabel(4.5)).toBe('S$4.50')
  })
})
