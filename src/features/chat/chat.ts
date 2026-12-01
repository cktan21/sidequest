import { EVENT_CHAT_MESSAGE_LIMIT, type Category, type DemoData, type EventChatMessage } from '@/domain/model'
import { currentTime, newId } from '@/domain/time'
import { getRegistration } from '@/features/booking/selectors'
import { chatAttendanceIndex, getEventChatHost, getEventChatParticipants, hasEventChatAccess } from './rooms'

export class EventChatError extends Error {}

export function canUseEventChat(data: DemoData, personId: string, eventId: string, now = currentTime(data.clock)): boolean {
  return hasEventChatAccess(data, personId, eventId, now)
}

export function canPostEventChat(data: DemoData, personId: string, eventId: string, now = currentTime(data.clock)): boolean {
  const event = data.events.find(candidate => candidate.id === eventId)
  return !!event && event.status === 'published' && Date.parse(event.endAt) > Date.parse(now)
    && canUseEventChat(data, personId, eventId, now)
    && (getRegistration(data, personId, eventId)?.status === 'confirmed' || getEventChatHost(data, eventId)?.id === personId)
}

export function getEventChatMessages(data: DemoData, personId: string, eventId: string, now = currentTime(data.clock)): EventChatMessage[] {
  if (data.activePersonId !== personId || !canUseEventChat(data, personId, eventId, now)) return []
  return (data.eventChat ?? [])
    .filter(message => message.eventId === eventId && Date.parse(message.sentAt) <= Date.parse(now))
    .sort((first, second) => Date.parse(first.sentAt) - Date.parse(second.sentAt) || first.id.localeCompare(second.id))
}

export function postEventChatMessage(data: DemoData, personId: string, eventId: string, input: string): EventChatMessage {
  if (data.activePersonId !== personId) throw new EventChatError('The demo profile changed. Check who you are posting as and try again.')
  if (!canPostEventChat(data, personId, eventId)) throw new EventChatError('Messages can be sent by confirmed participants or the host while the event is open. Past chats are read-only.')
  const body = input.trim()
  if (!body) throw new EventChatError('Write a message before sending.')
  if (body.length > EVENT_CHAT_MESSAGE_LIMIT) throw new EventChatError(`Keep your message to ${EVENT_CHAT_MESSAGE_LIMIT} characters or fewer.`)

  const message = { id: newId(), eventId, authorId: personId, body, sentAt: currentTime(data.clock) }
  ;(data.eventChat ??= []).push(message)
  return message
}

const starterMessages: readonly EventChatMessage[] = [
  { id: 'chat-demo-riso-1', eventId: 'e-riso-night', authorId: 'p-amira', body: 'I’m bringing two cut-paper shapes for my first layer. Anyone else trying riso for the first time?', sentAt: '2026-11-11T12:10:00.000Z' },
  { id: 'chat-demo-riso-2', eventId: 'e-riso-night', authorId: 'p-jules', body: 'First time for me too. I’ll head for the coral banner at the studio door around 17:50.', sentAt: '2026-11-11T12:26:00.000Z' },
  { id: 'chat-demo-riso-3', eventId: 'e-riso-night', authorId: 'p-nisha', body: 'See you by the banner! I’m wearing an old blue shirt in case the ink gets everywhere.', sentAt: '2026-11-12T01:05:00.000Z' },
  { id: 'chat-demo-food-1', eventId: 'e-food-stories', authorId: 'p-nisha', body: 'I’m bringing a photo of my gran’s handwritten rasam recipe. Anyone else have notes in the margins of theirs?', sentAt: '2026-11-12T01:20:00.000Z' },
]

const questions: Record<Category, readonly string[]> = {
  Arts: ['Is there anything extra I should bring for this session?', 'I’ll be there a few minutes early. Looking forward to trying this.', 'Anyone trying something new this session? I’m keeping my plan simple.'],
  Sports: ['I’ll take it at an easy pace this session.', 'I’ll bring water and be there a few minutes early.', 'Is the meeting point easy to spot? I’ll aim to arrive early.'],
  Volunteering: ['Happy to take a task that needs another pair of hands.', 'I’ll bring my water bottle. See you at the meeting point.', 'Looking forward to helping out. Thanks for the prep notes.'],
  Culture: ['Looking forward to hearing everyone’s stories.', 'Can I listen for a bit before joining in?', 'I’ll aim to be there a little early. See you at the meeting point.'],
  Skills: ['I’ll start with a small task and see how it goes.', 'Thanks for listing what to bring. I’m looking forward to learning.', 'I’ll be there a little early. Is it okay to ask questions as we go?'],
  Career: ['I’m still figuring things out, so this sounds useful.', 'Thanks for making this a practice session. Looking forward to it.', 'I’ll bring a notebook and a few questions.'],
}
const memories: Record<Category, readonly string[]> = {
  Arts: ['Thanks for today! Nice to make something without rushing.', 'Really enjoyed the session. Glad I tried it.', 'Good meeting everyone. I’d be up for another session.'],
  Sports: ['Thanks everyone — the easy pace helped me settle in.', 'Good session. I’m glad I made time for it.', 'Nice meeting the group today. See you at another one.'],
  Volunteering: ['Thanks for showing me the ropes today. Happy to help again.', 'Good working with everyone. The time went quickly.', 'Thanks for organising the shift and making the tasks clear.'],
  Culture: ['Thanks for the conversation today. Lovely hearing different perspectives.', 'Glad I joined. Nice meeting everyone.', 'Thanks for making room for people joining for the first time.'],
  Skills: ['Thanks for explaining the small steps today. I’ll keep practising.', 'Glad I gave it a go. Thanks for the patient help.', 'Good session. I’d like to try another one.'],
  Career: ['Thanks for the practice today. I have a clearer next step now.', 'Helpful session. Good hearing other people’s questions too.', 'Glad I came along. Thanks for keeping it low-pressure.'],
}

function variant(id: string) { return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3 }

/** Build fixtures once from actual event membership; no journals, invented participants, or read-time mutation. */
export function seedDemoChat(data: DemoData): EventChatMessage[] {
  const now = data.clock.at
  const attendance = chatAttendanceIndex(data, now)
  const result = starterMessages
    .filter(({ authorId, eventId, sentAt }) => canUseEventChat(data, authorId, eventId, now) && Date.parse(sentAt) <= Date.parse(now))
    .map(message => ({ ...message }))
  for (const event of data.events) {
    if (event.status !== 'published') continue
    const participants = getEventChatParticipants(data, event.id, now, attendance)
    if (!participants.length) continue
    const host = getEventChatHost(data, event.id)
    const ended = Date.parse(event.endAt) <= Date.parse(now)
    const prefix = `chat-hub-demo-${event.id}`
    const before = Math.min(Date.parse(event.startAt) - 24 * 60 * 60_000, Date.parse(now) - 3 * 60 * 60_000)
    if (host) {
      const content = `Hi everyone — our meeting point is ${event.meetingPoint}\n${event.firstMinutes}`
      result.push({ id: `${prefix}-host`, eventId: event.id, authorId: host.id, body: content.slice(0, EVENT_CHAT_MESSAGE_LIMIT), sentAt: new Date(before).toISOString() })
    }
    // A few people speak; the roster still includes everyone who is genuinely part of the activity.
    const speakers = [...participants].sort((a, b) => variant(`${event.id}-${a.person.id}`) - variant(`${event.id}-${b.person.id}`) || a.person.id.localeCompare(b.person.id)).slice(0, 3)
    speakers.forEach(({ person, status }, index) => {
      const registration = getRegistration(data, person.id, event.id)
      const time = ended
        ? Date.parse(event.endAt) + (15 + index * 7) * 60_000
        : Math.max(before + (20 + index * 7) * 60_000, Date.parse(registration?.createdAt ?? now) + 5 * 60_000)
      if (time > Date.parse(now)) return
      const lines = ended ? memories[event.category] : questions[event.category]
      if (ended && status !== 'attended') return
      result.push({ id: `${prefix}-${person.id}`, eventId: event.id, authorId: person.id, body: lines[(variant(event.id) + index) % lines.length]!, sentAt: new Date(time).toISOString() })
    })
    if (host) {
      const participantMessages = result.filter(message => message.eventId === event.id && message.authorId !== host.id)
      const last = participantMessages.at(-1)
      const replyAt = last ? Date.parse(last.sentAt) + 8 * 60_000 : Number.POSITIVE_INFINITY
      if (replyAt <= Date.parse(now)) {
        const body = ended
          ? 'Thanks for coming along, everyone. Good to spend the session together — see you at another one when it fits.'
          : `Thanks, everyone. For what to bring: ${event.preparation || 'The event details have the preparation notes.'}\nWe’ll meet at ${event.meetingPoint}`
        result.push({ id: `${prefix}-host-reply`, eventId: event.id, authorId: host.id, body: body.slice(0, EVENT_CHAT_MESSAGE_LIMIT), sentAt: new Date(replyAt).toISOString() })
      }
    }
  }
  return result.sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt) || a.id.localeCompare(b.id))
}
