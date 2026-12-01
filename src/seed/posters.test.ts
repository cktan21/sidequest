import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createSeed } from './index'
import { refreshEventPosters } from './posters'
import { posterManifest } from './poster-manifest'

describe('event-specific poster coverage', () => {
  it('gives every seeded session a separate, present, illustrated SVG', () => {
    const data = createSeed()
    expect(new Set(data.events.map(event => event.poster)).size).toBe(data.events.length)
    for (const event of data.events) {
      expect(event.poster, event.id).toMatch(/^\/media\/posters\/[\w-]+\.svg$/)
      const path = resolve('public', event.poster.slice(1))
      expect(existsSync(path), event.id).toBe(true)
      const svg = readFileSync(path, 'utf8')
      expect(svg, event.id).toContain('<svg')
      expect(svg, event.id).toContain('<desc')
      expect(event.posterAlt, event.id).toContain(event.title)
      expect(posterManifest[event.id]?.startAt).toBe(event.startAt)
    }
  })

  it('fills old blank image fields without changing personal data or unrelated event facts', () => {
    const data = createSeed()
    for (const event of data.events.filter(event => event.id.startsWith('demo-'))) { event.poster = ''; event.posterAlt = '' }
    const original = structuredClone(data)
    expect(refreshEventPosters(data.events)).toBe(true)
    expect(data.events.every(event => event.poster)).toBe(true)
    const withoutArtwork = (events: typeof data.events) => events.map(({ poster, posterAlt, ...event }) => event)
    expect(withoutArtwork(data.events)).toEqual(withoutArtwork(original.events))
    expect({ ...data, events: [] }).toEqual({ ...original, events: [] })
    expect(refreshEventPosters(data.events)).toBe(false)
  })

  it('preserves a custom poster and avoids attaching printed facts to an edited session', () => {
    const data = createSeed()
    const custom = data.events[0]!
    custom.poster = '/media/my-poster.svg'
    custom.posterAlt = 'My own artwork'
    const rescheduled = data.events[1]!
    rescheduled.poster = ''
    rescheduled.startAt = '2026-12-01T10:00:00.000Z'
    const renamed = data.events[2]!
    renamed.poster = ''
    renamed.title = 'My renamed session'
    refreshEventPosters(data.events)
    expect(custom.poster).toBe('/media/my-poster.svg')
    expect(custom.posterAlt).toBe('My own artwork')
    expect(rescheduled.poster).toBe('')
    expect(renamed.poster).toBe('')
  })
})
