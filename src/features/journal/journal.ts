import type { DemoData, JournalEntry, RecapDraft } from '@/domain/model'

export const MAX_ENTRY_TEXT = 6000
export const MAX_RECAP_TEXT = 18000
export const MAX_SUMMARY_ENTRIES = 12
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface EntryInput {
  eventId: string
  text: string
  takeaway: string
  nextTime: string
  photo?: string
}

function assertOwner(data: DemoData, ownerId: string) {
  if (data.activePersonId !== ownerId || !data.people.some(person => person.id === ownerId)) {
    throw new Error('Your demo profile changed. Reopen the journal before saving.')
  }
}

export function privateEntries(data: DemoData, ownerId: string): JournalEntry[] {
  if (data.activePersonId !== ownerId) return []
  return data.journals.filter(entry => entry.ownerId === ownerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
}

export function privateRecaps(data: DemoData, ownerId: string): RecapDraft[] {
  if (data.activePersonId !== ownerId) return []
  const available = new Set(privateEntries(data, ownerId).map(entry => entry.id))
  return data.recaps.filter(recap => recap.ownerId === ownerId && recap.entryIds.length > 0 && recap.entryIds.every(id => available.has(id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
}

export function selectedEntries(data: DemoData, ownerId: string, ids: readonly string[]): JournalEntry[] {
  assertOwner(data, ownerId)
  const entries = new Map(privateEntries(data, ownerId).map(entry => [entry.id, entry]))
  return [...new Set(ids)].map(id => {
    const entry = entries.get(id)
    if (!entry) throw new Error('A selected memory is no longer available. Select your memories again.')
    return entry
  })
}

function cleanText(value: string, max: number, label: string): string {
  const text = value.trim()
  if (text.length > max) throw new Error(`${label} must be ${max.toLocaleString()} characters or fewer.`)
  return text
}

export function photoError(file: Pick<File, 'type' | 'size'>): string | undefined {
  if (!PHOTO_TYPES.includes(file.type)) return 'Choose a JPEG, PNG, or WebP photo.'
  if (file.size > MAX_PHOTO_BYTES) return 'Choose a photo smaller than 2 MB.'
  if (file.size === 0) return 'This photo is empty. Choose another file.'
  return undefined
}

export function safePhoto(photo: string | undefined): string | undefined {
  if (!photo) return undefined
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo)
  if (!match) return undefined
  const bytes = match[2]!
  const byteCount = bytes.length * 3 / 4 - (bytes.endsWith('==') ? 2 : bytes.endsWith('=') ? 1 : 0)
  if (bytes.length % 4 !== 0 || byteCount > MAX_PHOTO_BYTES) return undefined
  // Only image data URLs are rendered; SVG, external tracking URLs and scripts are rejected.
  if (match[1] === 'image/jpeg' && !bytes.startsWith('/9j/')) return undefined
  if (match[1] === 'image/png' && !bytes.startsWith('iVBORw0KGgo')) return undefined
  if (match[1] === 'image/webp') {
    try {
      const header = atob(bytes.slice(0, 24))
      if (!header.startsWith('RIFF') || header.slice(8, 12) !== 'WEBP') return undefined
    } catch { return undefined }
  }
  return photo
}

export async function readPhoto(file: File): Promise<string> {
  const error = photoError(file)
  if (error) throw new Error(error)
  const photo = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('This photo could not be read.'))
    reader.onerror = () => reject(new Error('This photo could not be read. Try another file.'))
    reader.readAsDataURL(file)
  })
  if (!safePhoto(photo)) throw new Error('This file is not a supported photo. Choose a JPEG, PNG, or WebP image.')
  return photo
}

export function entryRevision(entry: JournalEntry): string {
  return JSON.stringify([entry.eventId, entry.text, entry.takeaway, entry.nextTime, entry.photo ?? null, entry.createdAt, entry.updatedAt])
}

export function saveEntry(data: DemoData, ownerId: string, id: string, input: EntryInput, now: string, expectedRevision?: string): JournalEntry {
  assertOwner(data, ownerId)
  const existing = data.journals.find(entry => entry.id === id)
  if (existing && existing.ownerId !== ownerId) throw new Error('This memory is not available for this demo profile.')
  if (expectedRevision && (!existing || entryRevision(existing) !== expectedRevision)) throw new Error('This memory changed or was deleted in another tab. Keep a copy of your writing, then reopen the memory.')
  if (!data.events.some(event => event.id === input.eventId)) throw new Error('Choose an available event to link this memory to.')
  const text = cleanText(input.text, MAX_ENTRY_TEXT, 'Your memory')
  const takeaway = cleanText(input.takeaway, MAX_ENTRY_TEXT, 'Your takeaway')
  const nextTime = cleanText(input.nextTime, MAX_ENTRY_TEXT, 'Your next-time note')
  const photo = safePhoto(input.photo)
  if (input.photo && !photo) throw new Error('Choose a supported photo smaller than 2 MB.')
  if (!text && !takeaway && !nextTime && !photo) throw new Error('Add a note or photo before saving, or skip for now.')
  const entry: JournalEntry = { id, ownerId, eventId: input.eventId, text, takeaway, nextTime, createdAt: existing?.createdAt ?? now, updatedAt: now }
  if (photo) entry.photo = photo
  if (existing) data.journals[data.journals.indexOf(existing)] = entry
  else data.journals.push(entry)
  return entry
}

export function deleteEntry(data: DemoData, ownerId: string, id: string): void {
  assertOwner(data, ownerId)
  const entry = data.journals.find(item => item.id === id)
  if (!entry || entry.ownerId !== ownerId) throw new Error('This memory is not available for this demo profile.')
  data.journals = data.journals.filter(item => item.id !== id)
  // A kept recap can contain copied private text: remove the copies as well.
  data.recaps = data.recaps.filter(recap => !(recap.ownerId === ownerId && recap.entryIds.includes(id)))
}

export function saveRecap(data: DemoData, ownerId: string, id: string, entryIds: string[], text: string, now: string): RecapDraft {
  assertOwner(data, ownerId)
  if (!entryIds.length || entryIds.length > MAX_SUMMARY_ENTRIES) throw new Error(`Select between 1 and ${MAX_SUMMARY_ENTRIES} memories.`)
  const sources = selectedEntries(data, ownerId, entryIds)
  const cleaned = cleanText(text, MAX_RECAP_TEXT, 'Your recap')
  if (!cleaned) throw new Error('Add some text before keeping this recap.')
  const existing = data.recaps.find(recap => recap.id === id)
  if (existing && existing.ownerId !== ownerId) throw new Error('This recap is not available for this demo profile.')
  const recap: RecapDraft = { id, ownerId, entryIds: sources.map(entry => entry.id), text: cleaned, createdAt: existing?.createdAt ?? now }
  if (existing) data.recaps[data.recaps.indexOf(existing)] = recap
  else data.recaps.push(recap)
  return recap
}

export function deleteRecap(data: DemoData, ownerId: string, id: string): void {
  assertOwner(data, ownerId)
  const recap = data.recaps.find(item => item.id === id)
  if (!recap || recap.ownerId !== ownerId) throw new Error('This recap is not available for this demo profile.')
  data.recaps = data.recaps.filter(item => item.id !== id)
}
