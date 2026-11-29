import { categories, type Category, type DemoData } from '@/domain/model'
import { verifiedAttendance } from '@/features/progress/selectors'
import { safePhoto, selectedEntries } from './journal'

export interface ReplayOptions {
  entryIds: string[]
  includePhotos: boolean
  includeStats: boolean
  startAt: string
  endAt: string
}
export interface ReplayArtifact {
  format: 'sidequest-selected-replay'
  version: 1
  title: string
  generatedAt: string
  period: { startAt: string; endAt: string }
  stats?: { confirmedEvents: number; categories: { category: Category; events: number }[] }
  memories: { event: string; eventAt: string | null; text: string; takeaway: string; nextTime: string; photo?: string }[]
}

export function replayDate(iso: string): string {
  return new Intl.DateTimeFormat('en-SG', { timeZone: 'Asia/Singapore', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(iso))
}

export function semesterRange(now: string): { startAt: string; endAt: string } {
  const local = new Date(new Date(now).getTime() + 8 * 60 * 60 * 1000)
  const year = local.getUTCFullYear()
  const secondHalf = local.getUTCMonth() >= 6
  return {
    startAt: new Date(`${year}-${secondHalf ? '07' : '01'}-01T00:00:00+08:00`).toISOString(),
    endAt: new Date(`${secondHalf ? year + 1 : year}-${secondHalf ? '01' : '07'}-01T00:00:00+08:00`).toISOString(),
  }
}

export function buildReplay(data: DemoData, ownerId: string, options: ReplayOptions, now: string): ReplayArtifact {
  const start = Date.parse(options.startAt)
  const end = Date.parse(options.endAt)
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) throw new Error('Choose an end date after the start date.')
  const entries = selectedEntries(data, ownerId, options.entryIds)
  const result: ReplayArtifact = {
    format: 'sidequest-selected-replay', version: 1, title: 'My SideQuest replay', generatedAt: now,
    period: { startAt: options.startAt, endAt: options.endAt },
    memories: entries.map(entry => {
      const event = data.events.find(item => item.id === entry.eventId)
      const memory: ReplayArtifact['memories'][number] = {
        event: event?.title ?? 'Event no longer listed', eventAt: event?.startAt ?? null,
        text: entry.text, takeaway: entry.takeaway, nextTime: entry.nextTime,
      }
      const photo = options.includePhotos ? safePhoto(entry.photo) : undefined
      if (photo) memory.photo = photo
      return memory
    }),
  }
  if (options.includeStats) {
    const unique = verifiedAttendance(data, ownerId, now)
      .filter(item => Date.parse(item.occurredAt) >= start && Date.parse(item.occurredAt) < end)
    result.stats = {
      confirmedEvents: unique.length,
      categories: categories.map(category => ({ category, events: unique.filter(item => item.category === category).length })).filter(item => item.events > 0),
    }
  }
  return result
}

export function replayText(replay: ReplayArtifact): string {
  const through = new Date(Date.parse(replay.period.endAt) - 1).toISOString()
  const lines = [replay.title, `${replayDate(replay.period.startAt)} – ${replayDate(through)} (Singapore time)`, `As of ${replay.generatedAt}`, 'Selected by me. Other journal entries and saved recaps are not included.', '']
  if (replay.stats) {
    lines.push(`Confirmed events: ${replay.stats.confirmedEvents}`, ...replay.stats.categories.map(item => `${item.category}: ${item.events}`), '')
  }
  for (const memory of replay.memories) {
    lines.push(memory.event)
    if (memory.eventAt) lines.push(replayDate(memory.eventAt))
    if (memory.text) lines.push(memory.text)
    if (memory.takeaway) lines.push(`Takeaway: ${memory.takeaway}`)
    if (memory.nextTime) lines.push(`Next time: ${memory.nextTime}`)
    lines.push('')
  }
  return lines.join('\n')
}

export function downloadReplay(replay: ReplayArtifact, format: 'json' | 'text'): void {
  const body = format === 'json' ? JSON.stringify(replay, null, 2) : replayText(replay)
  const blob = new Blob([body], { type: format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `sidequest-replay-${replay.generatedAt.slice(0, 10)}.${format === 'json' ? 'json' : 'txt'}`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
