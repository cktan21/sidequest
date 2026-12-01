<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, CalendarDays, Check, ChevronDown, LockKeyhole, Send, UsersRound } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import { EVENT_CHAT_MESSAGE_LIMIT, type EventChatMessage } from '@/domain/model'
import { sgDateTime, sgInput, sgTime, TIME_ZONE } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { attendanceHistory } from '@/features/progress/selectors'
import { canPostEventChat, canUseEventChat, EventChatError, getEventChatMessages, postEventChatMessage } from './chat'
import { getEventChatHost, getEventChatParticipants } from './rooms'

const route = useRoute()
const demo = useDemoStore()
const eventId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const personId = computed(() => demo.data.activePersonId)
const event = computed(() => demo.data.events.find(candidate => candidate.id === eventId.value && candidate.status !== 'draft'))
const ended = computed(() => !!event.value && Date.parse(event.value.endAt) <= Date.parse(demo.now))
const allowed = computed(() => canUseEventChat(demo.data, personId.value, eventId.value, demo.now))
const postable = computed(() => canPostEventChat(demo.data, personId.value, eventId.value, demo.now))
const participants = computed(() => allowed.value ? getEventChatParticipants(demo.data, eventId.value, demo.now) : [])
const host = computed(() => allowed.value ? getEventChatHost(demo.data, eventId.value) : undefined)
const participantLabels = { going: 'Going · confirmed place', attended: 'Attended · confirmed' }
function authorStatus(id: string) {
  if (host.value?.id === id) return 'Host'
  const participant = participants.value.find(member => member.person.id === id)
  if (participant) return participantLabels[participant.status]
  const record = attendanceHistory(demo.data, id, demo.now).find(record => record.eventId === eventId.value)
  if (record?.status === 'corrected') return 'Attendance record corrected'
  if (record?.status === 'pending') return 'Attendance not confirmed'
  return 'Previously in this activity chat'
}
const people = computed(() => new Map(demo.data.people.map(person => [person.id, person])))
const roomKey = computed(() => JSON.stringify([eventId.value, personId.value]))
const dayLabel = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const days = computed(() => {
  const groups = new Map<string, { id: string; label: string; messages: EventChatMessage[] }>()
  for (const message of getEventChatMessages(demo.data, personId.value, eventId.value, demo.now)) {
    const id = sgInput(message.sentAt).slice(0, 10)
    let day = groups.get(id)
    if (!day) {
      day = { id, label: dayLabel.format(new Date(message.sentAt)), messages: [] }
      groups.set(id, day)
    }
    day.messages.push(message)
  }
  return [...groups.values()]
})

const body = ref('')
const sending = ref(false)
const error = ref('')
const confirmation = ref('')
const conversation = ref<HTMLElement>()
const history = ref<HTMLElement>()
const gateHeading = ref<HTMLElement>()
const canSend = computed(() => postable.value && !sending.value && Boolean(body.value.trim()) && body.value.length <= EVENT_CHAT_MESSAGE_LIMIT)
let roomRevision = 0

watch([eventId, personId, allowed, postable], async ([, , canRead]) => {
  const revision = ++roomRevision
  const returnFocus = !canRead && conversation.value?.contains(document.activeElement)
  body.value = ''
  sending.value = false
  error.value = ''
  confirmation.value = ''
  if (returnFocus) {
    await nextTick()
    if (roomRevision === revision) gateHeading.value?.focus({ preventScroll: true })
  } else if (canRead) {
    await nextTick()
    if (roomRevision === revision && history.value) history.value.scrollTop = history.value.scrollHeight
  }
}, { flush: 'sync', immediate: true })

onBeforeUnmount(() => { roomRevision++ })

async function send() {
  if (!canSend.value) return
  const revision = roomRevision
  const authorId = personId.value
  const targetEventId = eventId.value
  const input = body.value
  sending.value = true
  error.value = ''
  confirmation.value = ''
  try {
    await demo.write(draft => {
      if (roomRevision !== revision) throw new EventChatError('The chat changed before the message could be sent.')
      return postEventChatMessage(draft, authorId, targetEventId, input)
    })
    if (roomRevision !== revision) return
    body.value = ''
    confirmation.value = 'Message saved in this browser.'
    await nextTick()
    if (roomRevision === revision && history.value) history.value.scrollTop = history.value.scrollHeight
  } catch (cause) {
    if (roomRevision === revision) {
      error.value = cause instanceof EventChatError ? cause.message : 'Could not save your message in this browser. Try again.'
    }
  } finally {
    if (roomRevision === revision) sending.value = false
  }
}
</script>

<template>
  <section class="sq-page chat-page" aria-labelledby="event-chat-title">
    <RouterLink class="chat-back chat-hub-back" to="/chats"><ArrowLeft aria-hidden="true" /> All activity chats</RouterLink>
    <RouterLink class="chat-back" :to="event ? { name: 'Event', params: { id: event.id }, query: { host: route.query.host } } : '/discover'">
      {{ event ? 'View event details' : 'Back to Discover' }}
    </RouterLink>

    <header class="chat-heading">
      <h1 id="event-chat-title">Event chat</h1>
      <p v-if="event" class="lead chat-event-name">{{ event.title }}</p>
      <p v-if="event" class="chat-event-time muted"><CalendarDays :size="16" aria-hidden="true" /> {{ sgDateTime(event.startAt) }} · {{ event.venue }}</p>
      <p class="muted">Demo only. Messages stay in this browser and aren’t sent to anyone.</p>
    </header>

    <div v-if="!allowed" class="panel chat-gate">
      <LockKeyhole aria-hidden="true" />
      <div>
        <h2 ref="gateHeading" tabindex="-1">{{ !event ? 'Chat not found' : event.status === 'cancelled' ? 'Chat closed' : ended ? 'Confirmed attendance is required' : 'A confirmed place is required' }}</h2>
        <p v-if="!event">This event may not be published, or the link may be out of date.</p>
        <p v-else-if="event.status === 'cancelled'">This event was cancelled. Its chat is no longer available.</p>
        <template v-else>
          <p v-if="ended">Past chats are available after organiser-confirmed attendance. A booking or pending check-in alone does not grant access.</p>
          <p v-else>Confirm a place to join this activity’s chat. Confirmed attendance also keeps past chats in your history.</p>
          <RouterLink :to="{ name: 'Booking status', params: { id: eventId }, query: { from: route.query.from, host: route.query.host } }">View booking status</RouterLink>
        </template>
      </div>
    </div>

    <section v-else :key="roomKey" ref="conversation" class="chat-conversation" aria-labelledby="chat-conversation-title">
      <details class="participant-roster">
        <summary><UsersRound :size="19" aria-hidden="true" /><span><strong>Participants ({{ participants.length }})</strong><span class="roster-preview muted">{{ participants.slice(0, 3).map(member => member.person.name).join(', ') }}<template v-if="participants.length > 3"> and {{ participants.length - 3 }} more</template></span></span><ChevronDown :size="17" aria-hidden="true" /></summary>
        <p class="roster-explanation muted">This list uses the same bookings and confirmed attendance as My Activity. A booking alone does not mean someone attended.</p>
        <div v-if="host" class="roster-host"><PersonAvatar :person="host" /><div><strong>{{ host.name }}<template v-if="host.id === personId"> (you)</template></strong><p class="muted">Activity host</p></div></div>
        <ul class="participants-list"><li v-for="member in participants" :key="member.person.id" :data-chat-person="member.person.id" :data-chat-participant-status="member.status"><PersonAvatar :person="member.person" /><div><strong>{{ member.person.name }}<template v-if="member.person.id === personId"> (you)</template></strong><p :class="{ 'confirmed-attendee': member.status === 'attended', muted: member.status !== 'attended' }"><Check v-if="member.status === 'attended'" :size="13" aria-hidden="true" />{{ participantLabels[member.status] }}</p></div></li></ul>
      </details>
      <header class="chat-toolbar">
        <h2 id="chat-conversation-title">Conversation</h2>
        <span class="muted">Singapore time (SGT)</span>
      </header>

      <div ref="history" class="chat-history" role="log" aria-labelledby="chat-conversation-title" :tabindex="days.length ? 0 : undefined">
        <div v-if="!days.length" class="chat-empty">
          <h3>No messages yet</h3>
          <p class="muted">Say hello, ask a question, or share where you’ll meet.</p>
        </div>
        <section v-for="day in days" :key="day.id" class="chat-day" :aria-labelledby="`chat-day-${day.id}`">
          <h3 :id="`chat-day-${day.id}`" class="chat-day-label"><time :datetime="day.id">{{ day.label }}</time></h3>
          <ol class="chat-messages" role="list">
            <li v-for="message in day.messages" :key="message.id" class="chat-message">
              <PersonAvatar v-if="people.get(message.authorId)" :person="people.get(message.authorId)!" />
              <div class="chat-message-content">
                <div class="chat-message-byline">
                  <strong>{{ people.get(message.authorId)?.name ?? 'Former participant' }}</strong>
                  <span v-if="message.authorId === personId" class="muted">(you)</span>
                  <time class="muted num" :datetime="message.sentAt">{{ sgTime(message.sentAt) }}</time>
                </div>
                <p class="chat-author-status muted">{{ authorStatus(message.authorId) }}</p>
                <p>{{ message.body }}</p>
              </div>
            </li>
          </ol>
        </section>
      </div>

      <div v-if="!postable" class="chat-archive"><strong>Past conversation · read-only</strong><p class="muted">Your messages and participant names stay here for reference. Choose an upcoming activity to make a new plan.</p></div>
      <form v-else class="chat-composer" @submit.prevent="send">
        <div class="field">
          <label for="event-chat-message">Message</label>
          <textarea id="event-chat-message" v-model="body" :maxlength="EVENT_CHAT_MESSAGE_LIMIT" :readonly="sending" rows="2" aria-describedby="event-chat-author event-chat-limit" />
        </div>
        <div class="chat-composer-footer">
          <div class="chat-composer-notes">
            <p id="event-chat-author" class="muted">Posting as <strong>{{ people.get(personId)?.name }}</strong></p>
            <p id="event-chat-limit" class="muted num">{{ body.length }} / {{ EVENT_CHAT_MESSAGE_LIMIT }} characters</p>
          </div>
          <button class="button button--primary chat-send" type="submit" :disabled="!canSend" :aria-disabled="!canSend">
            <Send aria-hidden="true" />{{ sending ? 'Saving…' : 'Send message' }}
          </button>
        </div>
        <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
        <p class="sr-only" role="status">{{ confirmation }}</p>
      </form>
    </section>
  </section>
</template>

<style scoped>
.chat-page { max-width:51rem; padding-block-start:1.25rem; }
.chat-back { display:inline-flex; min-height:44px; align-items:center; gap:.5rem; font-weight:650; }
.chat-hub-back { margin-right:20px; }
.chat-heading { display:grid; gap:.3rem; margin:.65rem 0 1.15rem; }
.chat-event-name { color:var(--ink); font-weight:650; }
.chat-event-time { display:flex; align-items:center; flex-wrap:wrap; gap:6px; font-size:.94rem; margin-block:5px; }
.chat-gate { display:grid; grid-template-columns:auto minmax(0,1fr); gap:.75rem; align-items:start; }
.chat-gate svg { margin-top:.2rem; color:var(--muted); }
.chat-gate p { margin-top:.45rem; }
.chat-conversation { --chat-padding:clamp(.85rem,3vw,1.35rem); border:1px solid var(--line); border-radius:var(--radius); background:var(--paper); }
.participant-roster { border-bottom:1px solid var(--line); }
.participant-roster summary { display:flex; align-items:center; gap:12px; list-style:none; cursor:pointer; padding:16px var(--chat-padding); min-height:60px; }
.participant-roster summary::-webkit-details-marker { display:none; }
.participant-roster summary > span { flex:1; display:grid; gap:4px; }
.roster-preview { font-size:.9rem; line-height:1.35; }
.participant-roster[open] summary > svg:last-child { transform:rotate(180deg); }
.roster-explanation { padding:0 var(--chat-padding) 12px; font-size:.89rem; }
.roster-host { display:flex; align-items:center; gap:12px; padding:8px var(--chat-padding) 12px; --person-avatar-size:2rem; }
.roster-host p { font-size:.86rem; }
.participants-list { display:grid; grid-template-columns:1fr 1fr; gap:16px; list-style:none; padding:12px var(--chat-padding) 20px; margin:0; }
.participants-list li { display:flex; align-items:center; gap:10px; min-width:0; --person-avatar-size:2rem; }
.participants-list li > div { min-width:0; overflow-wrap:anywhere; }
.participants-list p { display:flex; align-items:center; gap:4px; font-size:.85rem; line-height:1.3; margin-top:3px; }
.confirmed-attendee { color:var(--action); }
.chat-author-status { font-size:.78rem; margin-block:2px 4px; }
.chat-archive { padding:20px var(--chat-padding); border-top:1px solid var(--line); }
.chat-archive p { font-size:.94rem; margin-top:6px; }
.chat-toolbar { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:.25rem 1rem; padding:.9rem var(--chat-padding) .8rem; }
.chat-history { max-height:min(40dvh,27rem); overflow:auto; scroll-padding-block:.75rem; }
.chat-history:focus-visible { outline-offset:-3px; }
.chat-empty { padding:.8rem var(--chat-padding) 1.35rem; }
.chat-empty p { margin-top:.3rem; }
.chat-day-label { padding:.35rem var(--chat-padding); background:var(--rail); font-size:1rem; font-weight:700; }
.chat-messages { display:grid; gap:.85rem; list-style:none; margin:0; padding:.85rem var(--chat-padding) 1rem; }
.chat-message { --person-avatar-size:2rem; display:grid; grid-template-columns:2rem minmax(0,1fr); gap:.6rem; align-items:start; }
.chat-message-content { grid-column:2; min-width:0; overflow-wrap:anywhere; }
.chat-message-byline { display:flex; flex-wrap:wrap; gap:0 .35rem; align-items:baseline; }
.chat-message-byline time { margin-inline-start:.2rem; }
.chat-message-content p { white-space:pre-wrap; }
.chat-composer { display:grid; gap:.65rem; padding:.85rem var(--chat-padding) 1rem; border-top:1px solid var(--line); }
.chat-composer-footer { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:.5rem 1rem; }
.chat-composer-notes { display:flex; flex-wrap:wrap; gap:0 .75rem; overflow-wrap:anywhere; }
.chat-conversation .chat-send[aria-disabled='true'] { background:var(--rail); border-color:var(--control-line); color:var(--muted); cursor:not-allowed; }
@media (max-width:420px) {
  .participants-list { grid-template-columns:1fr; }
  .chat-send { width:100%; }
  .chat-history { max-height:clamp(15rem, 42svh, 24rem); }
}
</style>
