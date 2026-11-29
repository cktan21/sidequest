import type { InjectionKey } from 'vue'
import type { DemoData } from '@/domain/model'
import { MAX_SUMMARY_ENTRIES, selectedEntries } from './journal'

export interface SummarySource { id: string; text: string; takeaway: string; nextTime: string }
export interface SummaryResult { text: string; entryIds: string[] }
export interface SummaryProvider { summarise(sources: readonly SummarySource[]): SummaryResult | Promise<SummaryResult> }
export const summaryProviderKey: InjectionKey<SummaryProvider> = Symbol('journal-summary-provider')

export function summarySources(data: DemoData, ownerId: string, ids: readonly string[]): SummarySource[] {
  if (!ids.length || ids.length > MAX_SUMMARY_ENTRIES) throw new Error(`Select between 1 and ${MAX_SUMMARY_ENTRIES} memories.`)
  // Pass only deliberately selected writing to the provider, never photos or the whole database.
  return selectedEntries(data, ownerId, ids).map(({ id, text, takeaway, nextTime }) => ({ id, text, takeaway, nextTime }))
}

function excerpt(text: string): string {
  const firstLine = text.trim().split(/\r?\n/).find(line => line.trim())?.trim() ?? ''
  if (firstLine.length <= 280) return firstLine
  const cut = firstLine.slice(0, 280)
  const space = cut.lastIndexOf(' ')
  return `${cut.slice(0, space > 200 ? space : 280)}…`
}

export const localSummaryProvider: SummaryProvider = {
  summarise(sources) {
    const sections = [
      ['What happened', 'text'],
      ['Takeaways', 'takeaway'],
      ['Next time', 'nextTime'],
    ] as const
    const text = sections.map(([title, field]) => {
      const bullets = sources.map(source => excerpt(source[field])).filter(Boolean)
      return bullets.length ? `${title}\n${bullets.map(line => `• ${line}`).join('\n')}` : ''
    }).filter(Boolean).join('\n\n')
    if (!text) throw new Error('These memories only contain photos. Add a written note to make a text recap.')
    return { text, entryIds: sources.map(source => source.id) }
  },
}
