export const categories = ['Arts', 'Sports', 'Volunteering', 'Culture', 'Skills', 'Career'] as const
export type Category = (typeof categories)[number]
export type RegistrationStatus = 'requested' | 'confirmed' | 'waitlisted' | 'offered' | 'declined' | 'cancelled'
export const registrationTimelineKinds = [
  'request-sent', 'waitlist-joined', 'approved', 'reservation-confirmed', 'seat-offered', 'offer-declined',
  'offer-expired', 'request-declined', 'request-withdrawn', 'waitlist-left', 'reservation-released', 'event-cancelled',
] as const
export type RegistrationTimelineKind = (typeof registrationTimelineKinds)[number]
export interface RegistrationTimelineEntry { kind: RegistrationTimelineKind; at: string; deadline?: string }
export const EVENT_CHAT_MESSAGE_LIMIT = 800
export interface EventChatMessage { id: string; eventId: string; authorId: string; body: string; sentAt: string }

export type AttendanceStatus = 'pending' | 'confirmed' | 'corrected'
export type Decision = 'pending' | 'accepted' | 'declined'

export interface Preferences {
  interests: Category[]
  availability: 'any' | 'weekdays' | 'weekends'
  shareStats: boolean
  shareEvents: boolean
  sharePatches: boolean
  friendsBoard: boolean
  campusBoard: boolean
  reminders: boolean
  reminderMinutes: number
  muteInvites: boolean
  mutedMedia: boolean
  reducedMotion: boolean
}

export interface Person {
  id: string
  name: string
  initials: string
  colour: string
  bio: string
  nickname?: string
  avatar?: string
  featuredPatches?: string[]
  role: 'student' | 'organiser'
  organiserId?: string
  preferences: Preferences
}

export interface Organiser {
  id: string
  name: string
  bio: string
  contact: string
  verified: boolean
}

export interface CampusEvent {
  id: string
  title: string
  category: Category
  organiserId: string
  summary: string
  description: string
  firstMinutes: string
  preparation: string
  accessibility: string
  eligibility: string
  language: string
  beginnerFriendly: boolean
  startAt: string
  endAt: string
  venue: string
  meetingPoint: string
  cost: number
  capacity: number
  screening: boolean
  checkInCode: string
  poster: string
  posterAlt: string
  video?: string
  captions?: string
  repeatOf?: string
  serviceStatus: 'not-applicable' | 'not-approved' | 'illustrative-approved'
  status: 'draft' | 'published' | 'cancelled'
  cancelReason?: string
}

export interface Registration {
  id: string
  personId: string
  eventId: string
  status: RegistrationStatus
  createdAt: string
  updatedAt: string
  offeredUntil?: string
  history?: RegistrationTimelineEntry[]
}

export interface AttendanceAudit {
  at: string
  actorId: string
  status: AttendanceStatus
  reason?: string
}

export interface Attendance {
  id: string
  personId: string
  eventId: string
  status: AttendanceStatus
  occurredAt: string
  organiserId: string
  category: Category
  updatedAt: string
  audit: AttendanceAudit[]
}

export interface Save { personId: string; eventId: string; at: string }
export interface FeedSignal { id: string; personId: string; eventId: string; category: Category; at: string }
export interface Friendship { id: string; personIds: [string, string]; at: string }
export interface Invite { id: string; fromId: string; toId: string; eventId: string; status: Decision; createdAt: string; updatedAt: string }
export interface SharedPlan {
  id: string
  inviteId: string
  eventId: string
  creatorId: string
  partnerId: string
  at: string
  location: string
  status: Decision | 'cancelled'
}
export interface CircleMember { personId: string; status: Decision; acceptedAt?: string }
export interface Circle { id: string; name: string; ownerId: string; startAt: string; endAt: string; members: CircleMember[] }
export interface ArrivalPlan { personId: string; eventId: string; leaveAt: string; from: string }
export interface Goal { personId: string; startedAt: string; active: boolean }
export interface AppNotice {
  id: string
  personId: string
  eventId?: string
  kind: 'invite' | 'offer' | 'booking' | 'update' | 'reminder' | 'attendance' | 'plan'
  title: string
  body: string
  createdAt: string
  readAt?: string
  href?: string
}
export interface JournalEntry {
  id: string
  ownerId: string
  eventId: string
  text: string
  takeaway: string
  nextTime: string
  photo?: string
  createdAt: string
  updatedAt: string
}
export interface RecapDraft { id: string; ownerId: string; entryIds: string[]; text: string; createdAt: string }
export interface DemoClock { at: string; changedAt: number; frozen: boolean }

export interface DemoData {
  version: 1
  fixtureRevision?: number
  activePersonId: string
  clock: DemoClock
  people: Person[]
  organisers: Organiser[]
  events: CampusEvent[]
  registrations: Registration[]
  attendance: Attendance[]
  saves: Save[]
  signals: FeedSignal[]
  friendships: Friendship[]
  invites: Invite[]
  sharedPlans: SharedPlan[]
  circles: Circle[]
  arrivalPlans: ArrivalPlan[]
  goals: Goal[]
  notices: AppNotice[]
  journals: JournalEntry[]
  recaps: RecapDraft[]
  eventChat?: EventChatMessage[]
  eventChatSeedRevision?: number
}

export function defaultPreferences(): Preferences {
  return { interests: [], availability: 'any', shareStats: false, shareEvents: false, sharePatches: false, friendsBoard: false, campusBoard: false, reminders: true, reminderMinutes: 120, muteInvites: false, mutedMedia: true, reducedMotion: false }
}
