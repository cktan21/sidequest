import type { CampusEvent, Category, DemoData, Organiser, Person } from '@/domain/model'
import { getCapacity } from '@/features/booking/selectors'

export interface HostIdentity {
  tagline: string
  welcome: string
  image: string
  imageAlt: string
}

type IdentityCopy = [tagline: string, welcome: string, imageDescription: string]
const identities: Record<string, IdentityCopy> = {
  'o-paper': ['Small prints. Everyday pictures. A table to try things.', 'Look for the host at the studio entrance. Sessions begin with a small demonstration before you choose what to make.', 'Overlapping printed shapes and an ink roller'],
  'o-motion': ['Friendly movement, with room to find your pace.', 'Check the route or court listed for your session. Loan equipment, walking options and rest stops are described on each event.', 'Two running shoes following an open loop'],
  'o-hands': ['Small, practical tasks with a neighbourhood purpose.', 'Read the task and preparation notes before reserving. Some shifts require the host to review your request; service hours are not automatically accredited.', 'Two hands supporting a small plant'],
  'o-table': ['Words, recipes and the stories people bring to a table.', 'Come with a story, a question, or just a little curiosity. You can listen first; the event page explains the language and meeting point.', 'A round table with cups and speech bubbles'],
  'o-lab': ['Mend it, make it, learn it beside someone.', 'Read the materials list before you come. Repair sessions offer a practice piece if you are not ready to work on your own garment.', 'A spool of thread and a stitched fabric patch'],
  'o-career': ['A place to practise before the real conversation.', 'Bring only the experience you are comfortable discussing. These are peer practice sessions; you can remove personal or confidential details from your examples.', 'Open conversation cards beside a pencil'],
  'demo-v3-campus-o-offcut': ['Give a scrap of paper somewhere new to go.', 'Look at the samples before picking a tool. Each session lists what is supplied and how to carry your work home.', 'Layered cut-paper shapes and scissors'],
  'demo-v3-campus-o-half-court': ['A little practice, a few resets, another go.', 'Equipment and experience requirements vary by activity. Check your event for loan kit, shorter turns and places to pause.', 'A half-court line and a ball in motion'],
  'demo-v3-campus-o-mutual-shelf': ['Useful things, ready for their next person.', 'Choose a task with the station lead. Each event explains the handling, lifting and preparation involved before you commit.', 'A shared shelf with books, a cup and a plant'],
  'demo-v3-campus-o-field-table': ['The places, objects and words we notice together.', 'The host sets out prompts to get things started. Bring a story if you like; writing, listening or passing on a prompt are welcome where noted.', 'A folded field map with a cup and location marker'],
  'demo-v3-campus-o-workbench': ['Learn one useful technique. Try it for yourself.', 'Start on the supplied practice materials, then choose whether to work on your own belongings. Your event lists any tools or preparation needed.', 'An interlocking joint with a ruler and pencil'],
  'demo-v3-campus-o-peer-route': ['Clearer questions for the next step.', 'Sessions use short turns and specific feedback. Read the event for preparation; this student group is not a recruiter or university career office.', 'Two route cards meeting at a shared direction arrow'],
}

export const illustratedHostIds = Object.keys(identities)

export function hostIdentity(organiser: Organiser): HostIdentity {
  const copy = identities[organiser.id]
  return copy ? {
    tagline: copy[0], welcome: copy[1], image: `/media/hosts/${organiser.id}.svg`, imageAlt: `${organiser.name}: ${copy[2].toLocaleLowerCase()}.`,
  } : {
    tagline: organiser.bio || 'Student-run events and a place to get involved.',
    welcome: 'Check the chosen event for its meeting point, preparation and accessibility details.',
    image: '', imageAlt: '',
  }
}

export type PublicHostPerson = Pick<Person, 'id' | 'name' | 'initials' | 'colour' | 'bio' | 'avatar'>
export interface HostProfile {
  organiser: Organiser
  identity: HostIdentity
  team: PublicHostPerson[]
  categories: Category[]
  venues: string[]
  upcoming: CampusEvent[]
  ongoing: CampusEvent[]
  past: CampusEvent[]
  cancelled: CampusEvent[]
  contact: { text: string; href?: string }
}

export function hostProfile(data: DemoData, id: string, now: string): HostProfile | null {
  const organiser = data.organisers.find(host => host.id === id)
  if (!organiser) return null
  const sessions = data.events.filter(event => event.organiserId === id && event.status !== 'draft')
  const published = sessions.filter(event => event.status === 'published')
  const time = Date.parse(now)
  const byTime = (a: CampusEvent, b: CampusEvent) => Date.parse(a.startAt) - Date.parse(b.startAt) || a.id.localeCompare(b.id)
  const upcoming = published.filter(event => Date.parse(event.startAt) > time).sort(byTime)
  const ongoing = published.filter(event => Date.parse(event.startAt) <= time && Date.parse(event.endAt) > time).sort(byTime)
  const past = published.filter(event => Date.parse(event.endAt) <= time).sort((a, b) => byTime(b, a))
  const cancelled = sessions.filter(event => event.status === 'cancelled').sort((a, b) => byTime(b, a))
  const team = data.people.filter(person => person.role === 'organiser' && person.organiserId === id)
    .map(({ id, name, initials, colour, bio, avatar }) => ({ id, name, initials, colour, bio, ...(avatar ? { avatar } : {}) }))
  const rawContact = organiser.contact.trim()
  const email = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(rawContact) ? rawContact : undefined
  const genericContact = !rawContact || rawContact === 'Use the organiser contact option in this local demo.' || rawContact === 'Ask Sam in the organiser demo workspace.'
  const contact = email ? { text: email, href: `mailto:${email}` } : {
    text: genericContact ? (team.length ? `Find ${team.map(person => person.name).join(' or ')} at the meeting point on your chosen event. Check the event’s arrival notes before you go.` : 'Find the organiser at the meeting point shown on your chosen event.') : rawContact,
  }
  return {
    organiser, identity: hostIdentity(organiser), team,
    categories: [...new Set(published.map(event => event.category))],
    venues: [...new Set([...upcoming, ...ongoing, ...past].map(event => event.venue).filter(Boolean))],
    upcoming, ongoing, past, cancelled, contact,
  }
}

export interface HostEventStatus { label: string; tone: 'neutral' | 'warning' | 'error'; detail?: string }
export function hostEventStatus(data: DemoData, event: CampusEvent, now: string): HostEventStatus {
  if (event.status === 'cancelled') return { label: 'Cancelled', tone: 'error', detail: event.cancelReason }
  if (Date.parse(event.endAt) <= Date.parse(now)) return { label: 'Ended', tone: 'neutral' }
  if (Date.parse(event.startAt) <= Date.parse(now)) return { label: 'Happening now', tone: 'neutral' }
  if (event.screening) return { label: 'Request a place', tone: 'neutral' }
  if (getCapacity(data, event.id, now).isFull) return { label: 'Full · waitlist available', tone: 'warning' }
  return { label: 'Booking open', tone: 'neutral' }
}
