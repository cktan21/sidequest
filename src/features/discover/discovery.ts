import type { CampusEvent, Category, FeedSignal, Organiser, Person } from '@/domain/model'
import { sgDate, sgInput, sgTime } from '@/domain/time'

export type Availability = Person['preferences']['availability']
export interface Filters {
  category: Category | 'all'
  availability: Availability
  beginners: boolean
  query: string
}

export const defaultFilters: Filters = { category: 'all', availability: 'any', beginners: false, query: '' }

export function isUpcoming(event: CampusEvent, now: string) {
  return event.status === 'published' && Date.parse(event.startAt) > Date.parse(now)
}

export function fitsAvailability(event: CampusEvent, availability: Availability) {
  if (availability === 'any') return true
  const localDay = new Date(`${sgInput(event.startAt).slice(0, 10)}T00:00:00Z`).getUTCDay()
  const weekend = localDay === 0 || localDay === 6
  return availability === (weekend ? 'weekends' : 'weekdays')
}

function explicitlyOpen(event: CampusEvent) {
  const eligibility = event.eligibility.trim().replace(/\s+No club membership required[.!]?$/i, '')
  return /^(?:all students(?: welcome)?|open to (?:all )?(?:smu |university )?students(?:, including exchange students)?)[.!]?$/i.test(eligibility)
}

export function isPast(event: CampusEvent, now: string) {
  return event.status === 'published' && Date.parse(event.endAt) <= Date.parse(now)
}

export function rankEvents(events: CampusEvent[], person: Person, signals: FeedSignal[], now: string) {
  const ownSignals = new Map(signals.filter(signal => signal.personId === person.id).map(signal => [signal.eventId, signal]))
  const categorySignals = new Map<Category, number>()
  for (const signal of ownSignals.values()) {
    categorySignals.set(signal.category, (categorySignals.get(signal.category) ?? 0) + 1)
  }
  const { interests, availability } = person.preferences
  const candidates = events.filter(event => isUpcoming(event, now)).map(event => ({
    event,
    score: (interests.includes(event.category) ? 4 : 0)
      + (fitsAvailability(event, availability) ? 2 : 0)
      + (explicitlyOpen(event) ? 1 : 0)
      - (ownSignals.has(event.id) ? 6 : 0)
      - Math.min(categorySignals.get(event.category) ?? 0, 3),
  })).sort((a, b) => b.score - a.score || Date.parse(a.event.startAt) - Date.parse(b.event.startAt) || a.event.id.localeCompare(b.event.id))

  const ranked: CampusEvent[] = []
  while (candidates.length > 0) {
    const previous = ranked.at(-1)?.category
    const leader = candidates[0]!
    const variety = previous === ranked.at(-2)?.category && previous === leader.event.category
      ? candidates.findIndex(candidate => candidate.event.category !== previous && candidate.score >= leader.score - 4)
      : -1
    ranked.push(candidates.splice(Math.max(variety, 0), 1)[0]!.event)
  }
  return ranked
}

function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('en-SG')
}

export function filterEvents(events: CampusEvent[], organisers: Map<string, Organiser>, filters: Filters) {
  const terms = searchText(filters.query).trim().split(/\s+/).filter(Boolean)
  return events.filter(event => {
    if (filters.category !== 'all' && event.category !== filters.category) return false
    if (!fitsAvailability(event, filters.availability) || (filters.beginners && !event.beginnerFriendly)) return false
    if (!terms.length) return true
    const haystack = searchText([event.title, event.category, event.venue, event.summary, organisers.get(event.organiserId)?.name].join(' '))
    return terms.every(term => haystack.includes(term))
  })
}

export function listEventGroups(events: CampusEvent[], organisers: Map<string, Organiser>, filters: Filters, now: string) {
  const visible = filterEvents(events, organisers, filters)
  const byStart = (a: CampusEvent, b: CampusEvent) => Date.parse(a.startAt) - Date.parse(b.startAt)
  const byId = (a: CampusEvent, b: CampusEvent) => a.id.localeCompare(b.id)
  return [
    { id: 'upcoming', title: 'Upcoming events', events: visible.filter(event => isUpcoming(event, now)).sort((a, b) => byStart(a, b) || byId(a, b)) },
    { id: 'past', title: 'Past events', events: visible.filter(event => isPast(event, now)).sort((a, b) => byStart(b, a) || byId(a, b)) },
  ] as const
}

export function recordSignal(signals: FeedSignal[], signal: FeedSignal) {
  if (signals.some(previous => previous.personId === signal.personId && previous.eventId === signal.eventId)) return false
  signals.push(signal)
  return true
}

export function undoSignal(signals: FeedSignal[], personId: string, signalId: string) {
  const index = signals.findIndex(signal => signal.personId === personId && signal.id === signalId)
  if (index >= 0) signals.splice(index, 1)
}

export type PosterAction = 'next' | 'previous' | 'detail' | 'less'
export type SwipePoint = { x: number; y: number }

export function posterKeyAction(key: string): PosterAction | null {
  switch (key) {
    case 'ArrowUp': return 'next'
    case 'ArrowDown': return 'previous'
    case 'ArrowRight': return 'detail'
    case 'ArrowLeft': return 'less'
    default: return null
  }
}

export function swipeIntent(dx: number, dy: number, nativeScroll: boolean) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return null
  if (nativeScroll && dy > 0 && dy >= Math.abs(dx)) return 'page'
  return 'sheet'
}

export function swipeDirection(start: SwipePoint, end: SwipePoint): Exclude<PosterAction, 'previous'> | null {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.35) return dx > 0 ? 'detail' : 'less'
  if (dy <= -52 && Math.abs(dy) > Math.abs(dx) * 1.35) return 'next'
  return null
}

export function durationLabel(event: CampusEvent) {
  const minutes = Math.max(0, Math.round((Date.parse(event.endAt) - Date.parse(event.startAt)) / 60_000))
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`
}

export function eventTimeLabel(event: CampusEvent) {
  const startDate = sgDate(event.startAt)
  const endDate = sgDate(event.endAt)
  const ends = startDate === endDate ? sgTime(event.endAt) : `${endDate}, ${sgTime(event.endAt)}`
  return `${startDate}, ${sgTime(event.startAt)}–${ends}`
}

const wholeDollars = new Intl.NumberFormat('en-SG', { maximumFractionDigits: 0 })
const dollarsAndCents = new Intl.NumberFormat('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function costLabel(cost: number) {
  const formatter = Number.isInteger(cost) ? wholeDollars : dollarsAndCents
  return cost === 0 ? 'Free' : `S$${formatter.format(cost)}`
}
