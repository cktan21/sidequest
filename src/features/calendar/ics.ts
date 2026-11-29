import type { CampusEvent } from '@/domain/model'

type CalendarEvent = Pick<CampusEvent, 'id' | 'title' | 'summary' | 'startAt' | 'endAt' | 'venue'>

const CRLF = '\r\n'
const encoder = new TextEncoder()

function utcDateTime(value: string): string {
  return new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '')
}

function escapeText(value: string): string {
  return value
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&')
}

function foldLine(line: string): string {
  const lines: string[] = []
  let chunk = ''
  let octets = 0
  // Count UTF-8 octets, including the continuation space, without splitting characters.
  for (const character of line) {
    const width = encoder.encode(character).length
    if (octets + width > 75) {
      lines.push(chunk)
      chunk = ' '
      octets = 1
    }
    chunk += character
    octets += width
  }
  lines.push(chunk)
  return lines.join(CRLF)
}

export function createEventIcs(
  event: CalendarEvent,
  { now, pageUrl, base }: { now: string; pageUrl: string; base: string },
): string {
  const id = encodeURIComponent(event.id)
  const url = new URL(base, pageUrl)
  url.search = ''
  url.hash = `/events/${id}`

  // Some calendar apps show the description but omit the separate URL field.
  const description = [event.summary, `View in SideQuest: ${url.href}`].filter(Boolean).join('\n\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SideQuest//Campus Events//EN',
    'BEGIN:VEVENT',
    `UID:${id}@sidequest-campus.example`,
    `DTSTAMP:${utcDateTime(now)}`,
    `DTSTART:${utcDateTime(event.startAt)}`,
    `DTEND:${utcDateTime(event.endAt)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(event.venue)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${url.href}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(foldLine).join(CRLF) + CRLF
}
