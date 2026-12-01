import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createSeed, SEED_NOW } from '@/seed'
import { addDays, addHours } from '@/domain/time'
import { hostEventStatus, hostIdentity, hostProfile, illustratedHostIds } from './hosts'

describe('public organiser profiles', () => {
  it('groups only this organiser’s public sessions by actual event time', () => {
    const data = createSeed()
    const profile = hostProfile(data, 'o-paper', SEED_NOW)!
    const all = [...profile.upcoming, ...profile.ongoing, ...profile.past, ...profile.cancelled]
    expect(all.length).toBeGreaterThan(5)
    expect(all.every(event => event.organiserId === 'o-paper' && event.status !== 'draft')).toBe(true)
    expect(all.some(event => event.id === 'e-zine-draft')).toBe(false)
    expect(profile.ongoing.map(event => event.id)).toContain('e-lunch-sketch')
    expect(profile.upcoming.every(event => Date.parse(event.startAt) > Date.parse(SEED_NOW))).toBe(true)
    expect(profile.past.every(event => Date.parse(event.endAt) <= Date.parse(SEED_NOW))).toBe(true)
    expect(profile.past.map(event => event.startAt)).toEqual(profile.past.map(event => event.startAt).sort().reverse())
    expect(profile.upcoming.map(event => event.startAt)).toEqual(profile.upcoming.map(event => event.startAt).sort())
    const stories = hostProfile(data, 'o-table', SEED_NOW)!
    expect(stories.cancelled.map(event => event.id)).toEqual(['e-rain-walk'])
    expect(stories.upcoming.some(event => event.id === 'e-rain-walk')).toBe(false)
  })

  it('changes ongoing/ended status at the exact start and end boundaries', () => {
    const data = createSeed()
    const event = data.events.find(event => event.id === 'e-riso-night')!
    expect(hostProfile(data, event.organiserId, event.startAt)!.ongoing.map(event => event.id)).toContain(event.id)
    expect(hostProfile(data, event.organiserId, event.endAt)!.past.map(event => event.id)).toContain(event.id)
    expect(hostProfile(data, event.organiserId, event.endAt)!.ongoing.map(event => event.id)).not.toContain(event.id)
  })

  it('exposes only public host identity, not student histories, journals or contact placeholders', () => {
    const data = createSeed()
    const profile = hostProfile(data, 'o-table', SEED_NOW)!
    expect(profile.team[0]?.name).toBe('Farah Nasir')
    expect(profile.team[0]).not.toHaveProperty('preferences')
    expect(profile.contact.text).toContain('Farah Nasir')
    expect(profile.contact.text).not.toContain('organiser contact option')
    expect(profile).not.toHaveProperty('registrations')
    expect(profile).not.toHaveProperty('journals')
    expect(profile).not.toHaveProperty('attendance')
  })

  it('uses a real contact email when supplied, and keeps non-email contact text inert', () => {
    const data = createSeed()
    const host = data.organisers.find(host => host.id === 'o-table')!
    host.contact = 'hello@example.org'
    expect(hostProfile(data, host.id, SEED_NOW)!.contact.href).toBe('mailto:hello@example.org')
    host.contact = 'javascript:alert(1)'
    expect(hostProfile(data, host.id, SEED_NOW)!.contact).toEqual({ text: host.contact })
  })

  it('supports unknown, empty and custom organisers without borrowing another host’s artwork', () => {
    const data = createSeed()
    expect(hostProfile(data, 'missing', SEED_NOW)).toBeNull()
    const custom = { id: 'custom', name: 'A new collective', bio: 'We make small things.', contact: '', verified: false }
    data.organisers.push(custom)
    expect(hostIdentity(custom)).toMatchObject({ tagline: custom.bio, image: '' })
    expect(hostProfile(data, custom.id, SEED_NOW)).toMatchObject({ upcoming: [], ongoing: [], past: [], cancelled: [], categories: [], venues: [], team: [] })
  })

  it('gives all twelve organisers different present avatar assets with accessible descriptions', () => {
    const data = createSeed()
    expect(illustratedHostIds.sort()).toEqual(data.organisers.map(host => host.id).sort())
    const paths = data.organisers.map(host => hostIdentity(host).image)
    expect(new Set(paths).size).toBe(data.organisers.length)
    for (const host of data.organisers) {
      const identity = hostIdentity(host)
      expect(identity.imageAlt).toContain(host.name)
      const path = resolve('public', identity.image.slice(1))
      expect(existsSync(path), host.name).toBe(true)
      expect(readFileSync(path, 'utf8'), host.name).toContain('<svg')
    }
  })
})

describe('host event status', () => {
  it('distinguishes unavailable sessions, live sessions and screening from ordinary booking', () => {
    const data = createSeed()
    const event = data.events.find(event => event.id === 'e-riso-night')!
    expect(hostEventStatus(data, event, SEED_NOW).label).toBe('Booking open')
    expect(hostEventStatus(data, event, event.startAt).label).toBe('Happening now')
    expect(hostEventStatus(data, event, event.endAt).label).toBe('Ended')
    event.screening = true
    expect(hostEventStatus(data, event, SEED_NOW).label).toBe('Request a place')
    event.status = 'cancelled'
    event.cancelReason = 'The host cannot attend.'
    expect(hostEventStatus(data, event, addDays(event.endAt, 1))).toMatchObject({ label: 'Cancelled', tone: 'error', detail: event.cancelReason })
  })

  it('counts only live offered places when deciding whether a session is full', () => {
    const data = createSeed()
    const event = data.events.find(event => event.id === 'e-riso-night')!
    data.registrations = [{ id: 'one', eventId: event.id, personId: 'p-kai', status: 'offered', createdAt: SEED_NOW, updatedAt: SEED_NOW, offeredUntil: addHours(SEED_NOW, 1) }]
    event.capacity = 1
    expect(hostEventStatus(data, event, SEED_NOW).label).toContain('waitlist')
    expect(hostEventStatus(data, event, addHours(SEED_NOW, 2)).label).toBe('Booking open')
  })
})
