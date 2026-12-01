// The artwork generator reads the actual fixture, so printed dates and titles stay in sync.
import { createSeed } from '../index'

const data = createSeed()
process.stdout.write(JSON.stringify(data.events.map(event => ({
  id: event.id,
  title: event.title,
  summary: event.summary,
  category: event.category,
  startAt: event.startAt,
  host: data.organisers.find(organiser => organiser.id === event.organiserId)!.name,
  poster: event.poster || `/media/posters/${event.id}.svg`,
}))))
