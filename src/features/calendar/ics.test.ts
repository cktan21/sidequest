import { describe, expect, it } from 'vitest'
import { createEventIcs } from './ics'

const event = {
  id: 'print-session-1',
  title: 'Campus printmaking',
  summary: 'Try block printing with the studio team.',
  startAt: '2026-11-28T07:15:30+08:00',
  endAt: '2026-11-28T08:45:15+08:00',
  venue: 'Arts Studio, Level 2',
}
const options = {
  now: '2026-11-26T02:03:04Z',
  pageUrl: 'https://campus.github.io/sidequest/?demo=1#/calendar',
  base: '/sidequest/',
}

function unfold(ics: string) {
  return ics.replace(/\r\n[ \t]/g, '')
}

function getUid(ics: string) {
  return unfold(ics).split('\r\n').find(line => line.startsWith('UID:'))
}

describe('createEventIcs', () => {
  it('exports exact UTC instants, including a Singapore morning that spans UTC midnight', () => {
    const ics = unfold(createEventIcs(event, options))

    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/)
    expect(ics).toContain('\r\nDTSTAMP:20261126T020304Z\r\n')
    expect(ics).toContain('\r\nDTSTART:20261127T231530Z\r\n')
    expect(ics).toContain('\r\nDTEND:20261128T004515Z\r\n')
    expect(ics).toContain('\r\nLOCATION:Arts Studio\\, Level 2\r\n')
    expect(ics).toMatch(/\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n$/)
  })

  it('keeps the UID across edits and downloads, but separates event sessions', () => {
    const original = createEventIcs(event, options)
    const updated = createEventIcs({ ...event, title: 'New name', startAt: event.endAt, endAt: '2026-11-28T09:45:15+08:00' }, {
      ...options, now: '2026-11-27T02:03:04Z', pageUrl: 'https://sidequest.example/#/discover', base: '/',
    })
    const repeat = createEventIcs({ ...event, id: 'print-session-2' }, options)

    expect(getUid(original)).toMatch(/^UID:.+/)
    expect(getUid(updated)).toBe(getUid(original))
    expect(updated).toContain('\r\nDTSTAMP:20261127T020304Z\r\n')
    expect(getUid(repeat)).not.toBe(getUid(original))
  })

  it.each([
    [options.pageUrl, '/sidequest/', 'https://campus.github.io/sidequest/'],
    ['https://calendar.example/?demo=1#/discover', '/', 'https://calendar.example/'],
    ['https://calendar.example/nested/index.html#/inbox', './', 'https://calendar.example/nested/'],
  ])('links the event hash route from %s with base %s', (pageUrl, base, root) => {
    const ics = unfold(createEventIcs({ ...event, id: 'print/block?1' }, { ...options, pageUrl, base }))
    const link = `${root}#/events/print%2Fblock%3F1`

    expect(ics).toContain(`\r\nURL:${link}\r\n`)
    expect(ics).toContain(`View in SideQuest: ${link}\r\n`)
  })

  it('escapes iCalendar text and prevents embedded newlines from creating properties', () => {
    const ics = unfold(createEventIcs({
      ...event,
      title: 'Print, ink; paper\\tools\r\nBEGIN:VEVENT',
      venue: 'Studio\tA, Level 2\rSouth\x00\nWing\x7f',
      summary: 'Backslash \\n stays literal\nHands-on',
    }, options))

    expect(ics).toContain('\r\nSUMMARY:Print\\, ink\\; paper\\\\tools\\nBEGIN:VEVENT\r\n')
    expect(ics).toContain('\r\nLOCATION:Studio\tA\\, Level 2\\nSouth\\nWing\r\n')
    expect(ics).toContain('\r\nDESCRIPTION:Backslash \\\\n stays literal\\nHands-on\\n\\nView in SideQuest: ')
    expect(ics.split('\r\n').filter(line => line === 'BEGIN:VEVENT')).toHaveLength(1)
  })

  it('folds long lines at UTF-8 byte limits without splitting a character', () => {
    const prefix = 'x'.repeat(65)
    const title = `${prefix}${'🎨'.repeat(24)} café`
    const ics = createEventIcs({ ...event, title }, options)

    expect(ics).toContain(`\r\nSUMMARY:${prefix}\r\n 🎨`)
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    }
    expect(unfold(ics)).toContain(`\r\nSUMMARY:${title}\r\n`)
  })
})
