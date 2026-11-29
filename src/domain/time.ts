import type { DemoClock } from './model'

export const TIME_ZONE = 'Asia/Singapore'
const day = 86_400_000
const hour = 3_600_000
const offset = 8 * hour
const formatDate = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' })
const formatTime = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true })

export function newId() { return globalThis.crypto.randomUUID() }
export function sgDate(iso: string) { return formatDate.format(new Date(iso)) }
export function sgTime(iso: string) { return formatTime.format(new Date(iso)).replace(/\u202f/g, ' ') }
export function sgDateTime(iso: string) { return `${sgDate(iso)}, ${sgTime(iso)}` }
export function sgInput(iso: string) { return new Date(Date.parse(iso) + offset).toISOString().slice(0, 16) }
export function fromSgInput(input: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) throw new Error('Enter a date and time in Singapore.')
  const instant = new Date(`${input}:00+08:00`)
  if (!Number.isFinite(instant.getTime()) || sgInput(instant.toISOString()) !== input) throw new Error('Enter a valid date and time.')
  return instant.toISOString()
}
export function addHours(iso: string, hours: number) { return new Date(Date.parse(iso) + hours * hour).toISOString() }
export function addDays(iso: string, days: number) { return new Date(Date.parse(iso) + days * day).toISOString() }
export function sgWeek(iso: string) {
  const local = new Date(Date.parse(iso) + offset)
  local.setUTCHours(0, 0, 0, 0)
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7))
  return new Date(local.getTime() - offset).toISOString()
}
export function currentTime(clock: DemoClock, wallTime = Date.now()) {
  return new Date(Date.parse(clock.at) + (clock.frozen ? 0 : Math.max(0, wallTime - clock.changedAt))).toISOString()
}
export function mediaUrl(path: string) {
  const relative = path.replace(/^\/+/, '')
  return /^(?:media|fonts)\/[a-z\d][a-z\d._/-]*$/i.test(relative) && !relative.split('/').includes('..')
    ? `${import.meta.env.BASE_URL}${relative}`
    : `${import.meta.env.BASE_URL}icon.svg`
}
