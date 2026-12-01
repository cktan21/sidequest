import type { Person } from './model'

type ProfileSource = 'friends' | 'challenges'
type ProfileContext = { q?: unknown; board?: unknown; season?: unknown }

export const PARTICIPATION_SHARING_DESCRIPTION = 'Friends can see your confirmed event total, categories explored, and current and best weekly streaks.'

export function directorySearch(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 80) : ''
}

export function boardPeriod(value: unknown): string {
  return typeof value === 'string' && /^\d{1,4}$/.test(value) ? value : 'current'
}

export function studentProfileBack(from: unknown, context: ProfileContext) {
  if (from === 'challenges') {
    const season = boardPeriod(context.season)
    return {
      label: 'Back to Challenges',
      to: { path: '/challenges', query: { board: context.board === 'campus' ? 'campus' : undefined, season: season !== 'current' ? season : undefined } },
    }
  }
  return { label: 'Back to Friends', to: { path: '/friends', query: { q: directorySearch(context.q) || undefined } } }
}

export function studentProfileLink(id: string, from?: ProfileSource, context: ProfileContext = {}) {
  return { name: 'Student profile', params: { id }, query: from ? { from, ...studentProfileBack(from, context).to.query } : undefined }
}

export function organiserProfileLink(id: string, organiserId: string, eventId?: string) {
  return { name: 'Student profile', params: { id }, query: { from: 'host', host: organiserId, ...(eventId ? { event: eventId } : {}) } }
}

export function studentNickname(person: Pick<Person, 'nickname'>): string | undefined {
  return person.nickname?.trim() || undefined
}
