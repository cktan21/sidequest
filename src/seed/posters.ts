import type { CampusEvent } from '@/domain/model'
import { posterManifest } from './poster-manifest'

/** Add shipped artwork to existing demo sessions without resetting personal data or replacing custom art. */
export function refreshEventPosters(events: CampusEvent[]): boolean {
  let changed = false
  for (const event of events) {
    const poster = posterManifest[event.id]
    if (!poster || event.poster.trim() || event.title !== poster.title || event.startAt !== poster.startAt) continue
    event.poster = poster.path
    event.posterAlt = poster.alt
    changed = true
  }
  return changed
}
