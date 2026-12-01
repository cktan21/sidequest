import { z } from 'zod'
import { categories, EVENT_CHAT_MESSAGE_LIMIT, registrationTimelineKinds, type DemoData } from '@/domain/model'
import { AVATAR_DATA_LIMIT, safeAvatar } from '@/domain/avatar'
import { FIXTURE_REVISION } from '@/seed/revision'
import { EVENT_CHAT_SEED_REVISION } from '@/seed/chatFixtures'

const id = z.string().regex(/^[\w-]{1,100}$/)
const instant = z.iso.datetime()
const text = z.string().max(30_000)
const optionalText = text.optional()
const category = z.enum(categories)
const eventStatus = z.enum(['draft', 'published', 'cancelled'])
const registrationStatus = z.enum(['requested', 'confirmed', 'waitlisted', 'offered', 'declined', 'cancelled'])
const attendanceStatus = z.enum(['pending', 'confirmed', 'corrected'])
const decision = z.enum(['pending', 'accepted', 'declined'])
const list = <T extends z.ZodType>(type: T) => z.array(type).max(5000)
const media = z.string().max(500).refine((v) => !v || (/^\/?media\/[a-z\d][a-z\d._/-]*$/i.test(v) && !v.split('/').includes('..')))
const photo = z.string().max(3_000_000).regex(/^data:image\/(?:jpeg|png|webp|gif);base64,[a-z\d+/]+={0,2}$/i)
const route = z.string().max(500).regex(/^\/(?:[\w-]+(?:\/[\w-]+)*)?(?:\?[\w%=&-]+)?(?:#[\w-]+)?$/)

const preferences = z.strictObject({
  interests: z.array(category).max(categories.length), availability: z.enum(['any', 'weekdays', 'weekends']),
  shareStats: z.boolean(), shareEvents: z.boolean(), sharePatches: z.boolean(), friendsBoard: z.boolean(), campusBoard: z.boolean(),
  reminders: z.boolean(), reminderMinutes: z.number().int().min(0).max(10080), muteInvites: z.boolean(), mutedMedia: z.boolean(), reducedMotion: z.boolean(),
})
const dataSchema = z.strictObject({
  version: z.literal(1), fixtureRevision: z.number().int().min(1).max(FIXTURE_REVISION).optional(), activePersonId: id,
  clock: z.strictObject({ at: instant, changedAt: z.number().int().nonnegative(), frozen: z.boolean() }),
  people: list(z.strictObject({ id, name: text, initials: text, colour: z.string().regex(/^#[\da-f]{6}$/i), bio: text,
    nickname: z.string().max(24).optional(), avatar: z.string().max(AVATAR_DATA_LIMIT).refine((value) => !!safeAvatar(value)).optional(),
    featuredPatches: z.array(id).max(3).optional(), role: z.enum(['student', 'organiser']), organiserId: id.optional(), preferences })).min(1),
  organisers: list(z.strictObject({ id, name: text, bio: text, contact: text, verified: z.boolean() })),
  events: list(z.strictObject({ id, title: text, category, organiserId: id, summary: text, description: text, firstMinutes: text, preparation: text,
    accessibility: text, eligibility: text, language: text, beginnerFriendly: z.boolean(), startAt: instant, endAt: instant, venue: text, meetingPoint: text,
    cost: z.number().min(0).max(999_999), capacity: z.number().int().min(1).max(999_999), screening: z.boolean(), checkInCode: text,
    poster: media, posterAlt: text, video: media.optional(), captions: media.optional(), repeatOf: id.optional(),
    serviceStatus: z.enum(['not-applicable', 'not-approved', 'illustrative-approved']), status: eventStatus, cancelReason: optionalText })),
  registrations: list(z.strictObject({ id, personId: id, eventId: id, status: registrationStatus, createdAt: instant, updatedAt: instant, offeredUntil: instant.optional(),
    history: list(z.strictObject({ kind: z.enum(registrationTimelineKinds), at: instant, deadline: instant.optional() })).optional() })),
  attendance: list(z.strictObject({ id, personId: id, eventId: id, status: attendanceStatus, occurredAt: instant, organiserId: id, category, updatedAt: instant,
    audit: list(z.strictObject({ at: instant, actorId: id, status: attendanceStatus, reason: optionalText })) })),
  saves: list(z.strictObject({ personId: id, eventId: id, at: instant })),
  signals: list(z.strictObject({ id, personId: id, eventId: id, category, at: instant })),
  friendships: list(z.strictObject({ id, personIds: z.tuple([id, id]), at: instant })),
  invites: list(z.strictObject({ id, fromId: id, toId: id, eventId: id, status: decision, createdAt: instant, updatedAt: instant })),
  sharedPlans: list(z.strictObject({ id, inviteId: id, eventId: id, creatorId: id, partnerId: id, at: instant, location: text, status: z.enum(['pending', 'accepted', 'declined', 'cancelled']) })),
  circles: list(z.strictObject({ id, name: text, ownerId: id, startAt: instant, endAt: instant, members: z.array(z.strictObject({ personId: id, status: decision, acceptedAt: instant.optional() })).min(1).max(4) })),
  arrivalPlans: list(z.strictObject({ personId: id, eventId: id, leaveAt: instant, from: text })),
  goals: list(z.strictObject({ personId: id, startedAt: instant, active: z.boolean() })),
  notices: list(z.strictObject({ id, personId: id, eventId: id.optional(), kind: z.enum(['invite', 'offer', 'booking', 'update', 'reminder', 'attendance', 'plan']), title: text, body: text, createdAt: instant, readAt: instant.optional(), href: route.optional() })),
  journals: list(z.strictObject({ id, ownerId: id, eventId: id, text, takeaway: text, nextTime: text, photo: photo.optional(), createdAt: instant, updatedAt: instant })),
  recaps: list(z.strictObject({ id, ownerId: id, entryIds: list(id), text, createdAt: instant })),
  eventChatSeedRevision: z.number().int().min(1).max(EVENT_CHAT_SEED_REVISION).optional(),
  eventChat: list(z.strictObject({ id, eventId: id, authorId: id, body: z.string().min(1).max(EVENT_CHAT_MESSAGE_LIMIT).refine((value) => !!value.trim()), sentAt: instant })).optional(),
}) satisfies z.ZodType<DemoData>
const fileSchema = z.strictObject({ format: z.literal('sidequest-backup'), version: z.literal(1), includesJournals: z.boolean(), data: dataSchema })

export function makeBackup(state: DemoData, includePrivate = false) {
  const common = { ...state, ...(includePrivate ? {} : { journals: [], recaps: [], ...(state.eventChat ? { eventChat: [] } : {}) }) }
  return JSON.stringify({ format: 'sidequest-backup', version: 1, includesJournals: includePrivate, data: common }, null, 2)
}

export function parseBackup(raw: string): DemoData {
  if (raw.length > 30_000_000) throw new Error('Choose a SideQuest backup under 30 MB.')
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new Error('This is not a valid JSON backup.') }
  const parsed = fileSchema.safeParse(value)
  if (!parsed.success) throw new Error(`This SideQuest backup has an unsupported version or invalid data (${parsed.error.issues[0]?.path.join('.') || 'file'}).`)
  const { data, includesJournals } = parsed.data
  const keys = <T>(rows: T[], key: (row: T) => string) => new Set(rows.map(key)).size === rows.length
  const event = new Map(data.events.map((row) => [row.id, row]))
  const people = new Set(data.people.map((row) => row.id))
  const organisers = new Set(data.organisers.map((row) => row.id))
  const invite = new Set(data.invites.map((row) => row.id))
  const journal = new Map(data.journals.map((row) => [row.id, row.ownerId]))
  const pair = (row: { personId: string; eventId: string }) => `${row.personId}/${row.eventId}`
  const scheduled = [...data.registrations, ...data.attendance, ...data.saves, ...data.signals, ...data.arrivalPlans]
  const capacityUsed = new Map<string, number>()
  for (const row of data.registrations) if (row.status === 'confirmed' || row.status === 'offered') capacityUsed.set(row.eventId, (capacityUsed.get(row.eventId) ?? 0) + 1)
  const entities = [data.people, data.organisers, data.events, data.registrations, data.attendance, data.signals, data.friendships, data.invites, data.sharedPlans, data.circles, data.notices, data.journals, data.recaps, data.eventChat ?? []]
  if (!people.has(data.activePersonId) || entities.some((rows) => !keys<{ id: string }>(rows, (row) => row.id)) ||
    data.people.some((row) => row.organiserId && !organisers.has(row.organiserId)) ||
    data.events.some((row) => row.endAt <= row.startAt || !organisers.has(row.organiserId) || (row.repeatOf && !event.has(row.repeatOf)) || (capacityUsed.get(row.id) ?? 0) > row.capacity) ||
    scheduled.some((row) => !event.has(row.eventId) || !people.has(row.personId)) ||
    [data.registrations, data.attendance, data.saves, data.arrivalPlans].some((rows) => !keys(rows, pair)) ||
    data.registrations.some((row) => row.status === 'offered' && !row.offeredUntil) ||
    data.attendance.some((row) => !organisers.has(row.organiserId) || row.audit.some((entry) => !people.has(entry.actorId))) ||
    data.friendships.some((row) => row.personIds[0] === row.personIds[1] || row.personIds.some((v) => !people.has(v))) ||
    data.invites.some((row) => row.fromId === row.toId || !people.has(row.fromId) || !people.has(row.toId) || !event.has(row.eventId)) ||
    data.sharedPlans.some((row) => !invite.has(row.inviteId) || !event.has(row.eventId) || !people.has(row.creatorId) || !people.has(row.partnerId)) ||
    data.circles.some((row) => !people.has(row.ownerId) || row.endAt < row.startAt || !keys(row.members, (m) => m.personId) || row.members.some((member) => !people.has(member.personId) || (member.status === 'accepted' && !member.acceptedAt))) ||
    data.goals.some((row) => !people.has(row.personId)) ||
    data.notices.some((row) => !people.has(row.personId) || (row.eventId && !event.has(row.eventId))) ||
    (!includesJournals && (data.journals.length > 0 || data.recaps.length > 0 || !!data.eventChat?.length)) ||
    data.eventChat?.some((message) => !event.has(message.eventId) || !people.has(message.authorId)) ||
    data.journals.some((row) => !people.has(row.ownerId) || !event.has(row.eventId)) ||
    data.recaps.some((row) => !people.has(row.ownerId) || row.entryIds.some((entry) => journal.get(entry) !== row.ownerId))) {
    throw new Error('This backup contains inconsistent records. Your current demo was not changed.')
  }
  return data
}
