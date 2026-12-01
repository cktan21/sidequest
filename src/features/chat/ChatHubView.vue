<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, CalendarDays, Check, History, MessageCircle, Search, UsersRound } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import { sgDate, sgTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { getEventChatMessages } from './chat'
import { getEventChatRooms, type EventChatRoom } from './rooms'

const demo = useDemoStore()
const search = ref('')
const rooms = computed(() => getEventChatRooms(demo.data, demo.person.id, demo.now))
const groups = computed(() => [
  { id: 'upcoming', title: 'Upcoming activities', icon: CalendarDays, rooms: rooms.value.upcoming },
  { id: 'past', title: 'Past activity chats', icon: History, rooms: rooms.value.past },
].map(group => ({ ...group, rooms: group.rooms.filter(room => matches(room)) })))
const roomCount = computed(() => rooms.value.upcoming.length + rooms.value.past.length)
const matchCount = computed(() => groups.value.reduce((count, group) => count + group.rooms.length, 0))
const participantLabel = (room: EventChatRoom) => `${room.participants.length} ${room.participants.length === 1 ? 'participant' : 'participants'}`
function latestMessage(room: EventChatRoom) { return getEventChatMessages(demo.data, demo.person.id, room.event.id, demo.now).at(-1) }
function authorName(id: string) { return demo.data.people.find(person => person.id === id)?.name ?? 'Former participant' }
function statusLabel(room: EventChatRoom) {
  if (room.host?.id === demo.person.id && ['upcoming', 'in-progress'].includes(room.status)) return 'You’re hosting'
  return { upcoming: 'You’re going', 'in-progress': 'Happening now', attended: 'You attended', 'host-history': 'Hosted activity' }[room.status]
}
function matches(room: EventChatRoom) {
  const query = search.value.trim().toLocaleLowerCase()
  if (!query) return true
  const last = latestMessage(room)
  return [room.event.title, room.event.category, room.host?.name ?? '', ...room.participants.map(member => member.person.name), last?.body ?? ''].join(' ').toLocaleLowerCase().includes(query)
}
function jumpToGroup(id: string) {
  search.value = ''
  requestAnimationFrame(() => {
    const heading = document.getElementById(`chat-group-${id}`)
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  })
}
watch(() => demo.person.id, () => { search.value = '' })
</script>

<template>
  <section class="sq-page chat-hub" aria-labelledby="chats-heading">
    <header class="page-heading hub-heading"><div><h1 id="chats-heading">Activity chats</h1><p class="lead">Make a plan before you go. Keep the conversation after.</p></div><MessageCircle :size="30" aria-hidden="true" /></header>
    <p class="hub-disclosure muted">Fictional conversations for this campus demo. Messages you send stay in this browser.</p>
    <nav v-if="roomCount" class="hub-section-links" aria-label="Chat sections"><button class="button button--quiet" type="button" @click="jumpToGroup('upcoming')">Upcoming ({{ rooms.upcoming.length }})</button><button class="button button--quiet" type="button" :disabled="!rooms.past.length" @click="jumpToGroup('past')">History ({{ rooms.past.length }})</button></nav>
    <div v-if="roomCount" class="hub-search field"><label for="activity-chat-search"><Search :size="17" aria-hidden="true" /> Find a chat</label><input id="activity-chat-search" v-model="search" type="search" placeholder="Activity, participant, or latest message" /></div>

    <div v-if="!roomCount" class="empty hub-empty"><MessageCircle :size="32" aria-hidden="true" /><h2>Your next activity starts the conversation.</h2><p>Confirmed bookings appear here automatically. Chats from events you attended stay in your history.</p><RouterLink class="button button--primary" to="/discover">Find an activity <ArrowRight :size="17" aria-hidden="true" /></RouterLink></div>
    <div v-else-if="!matchCount" class="empty hub-empty"><h2>No chats match this search.</h2><p>Try an event title or a participant’s name.</p><button class="button button--quiet" type="button" @click="search = ''">Clear search</button></div>

    <section v-for="group in groups" v-show="group.rooms.length || (!search && group.id === 'upcoming' && roomCount)" :key="group.id" class="chat-room-group" :aria-labelledby="`chat-group-${group.id}`" :data-chat-group="group.id">
      <header class="group-heading"><h2 :id="`chat-group-${group.id}`" tabindex="-1"><component :is="group.icon" :size="20" aria-hidden="true" />{{ group.title }}</h2><span class="muted num">{{ group.rooms.length }}</span></header>
      <p v-if="!group.rooms.length" class="muted group-empty">No upcoming activity chats yet. <RouterLink to="/discover">Find your next activity</RouterLink>.</p>
      <p v-if="group.id === 'past' && group.rooms.length" class="muted history-note">Past conversations are read-only. “You attended” uses organiser-confirmed attendance, not just a booking.</p>
      <ul v-if="group.rooms.length" class="chat-room-list">
        <li v-for="room in group.rooms" :key="room.event.id" :data-chat-event="room.event.id">
          <RouterLink class="chat-room-link" :to="{ name: 'Event chat', params: { id: room.event.id }, query: { from: 'hub' } }">
            <div class="room-date"><span>{{ sgDate(room.event.startAt) }}</span><span class="num">{{ sgTime(room.event.startAt) }}</span></div>
            <div class="room-copy"><div class="room-title-row"><h3>{{ room.event.title }}</h3><span :class="['room-state', { attended: room.status === 'attended' }]"><Check v-if="room.status === 'attended'" :size="14" aria-hidden="true" />{{ statusLabel(room) }}</span></div>
              <p class="room-category muted">{{ room.event.category }} · {{ demo.data.organisers.find(host => host.id === room.event.organiserId)?.name }}</p>
              <div class="room-people"><div class="avatar-stack" aria-hidden="true"><PersonAvatar v-for="member in room.participants.slice(0, 4)" :key="member.person.id" :person="member.person" /></div><p><UsersRound v-if="!room.participants.length" :size="16" aria-hidden="true" /><span>{{ participantLabel(room) }}<template v-if="room.participants.length"> · {{ room.participants.slice(0, 3).map(member => member.person.name).join(', ') }}<template v-if="room.participants.length > 3"> and {{ room.participants.length - 3 }} more</template></template></span></p></div>
              <p v-if="latestMessage(room)" class="latest-message"><strong>{{ authorName(latestMessage(room)!.authorId) }}:</strong> {{ latestMessage(room)!.body }}</p><p v-else class="latest-message muted">{{ group.id === 'past' ? 'No messages were recorded for this activity.' : 'No messages yet. Say hello to the group.' }}</p>
            </div><ArrowRight class="room-arrow" :size="20" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.chat-hub { max-width: 65rem; }
.hub-heading { display:flex; justify-content:space-between; align-items:center; gap:24px; }
.hub-heading .lead { margin-top:8px; }
.hub-disclosure { margin-top:-8px; font-size:.94rem; }
.hub-search { margin-block:24px 32px; max-width:35rem; }
.hub-search label { display:flex; align-items:center; gap:8px; }
.hub-section-links { display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; }
.hub-section-links .button { border-color:var(--line); }
.hub-empty { margin-block:32px; display:grid; gap:16px; padding:28px; }
.hub-empty .button { justify-self:start; }
.chat-room-group { margin-top:36px; }
.group-heading { display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:14px; }
.group-heading h2 { display:flex; align-items:center; gap:10px; font-size:1.65rem; }
.group-heading h2 { scroll-margin-top:20px; }
.group-empty, .history-note { margin-bottom:16px; }
.history-note { font-size:.94rem; }
.chat-room-list { padding:0; margin:0; list-style:none; border-block:1px solid var(--control-line); }
.chat-room-list li + li { border-top:1px solid var(--line); }
.chat-room-link { display:grid; grid-template-columns:7.5rem minmax(0,1fr) auto; align-items:start; gap:20px; padding:24px 12px; color:var(--ink); text-decoration:none; min-height:44px; }
.chat-room-link:hover { background:var(--paper); }
.chat-room-link:focus-visible { outline-offset:-3px; }
.room-date { display:grid; gap:4px; color:var(--muted); font-size:.94rem; }
.room-date span:first-child { font-weight:650; color:var(--ink); }
.room-copy { min-width:0; }
.room-title-row { display:flex; flex-wrap:wrap; align-items:baseline; gap:8px 16px; }
.room-title-row h3 { font-size:1.2rem; font-family:var(--font-body); line-height:1.25; overflow-wrap:anywhere; }
.room-state { font-size:.83rem; color:var(--muted); display:inline-flex; align-items:center; gap:4px; }
.room-state.attended { color:var(--action); }
.room-category { font-size:.88rem; margin-top:4px; }
.room-people { display:flex; align-items:center; gap:10px; margin-top:14px; }
.avatar-stack { display:flex; --person-avatar-size:1.8rem; padding-left:3px; }
.avatar-stack > * { outline:2px solid var(--canvas); margin-left:-3px; }
.room-people p { display:flex; align-items:center; gap:6px; font-size:.88rem; line-height:1.35; overflow-wrap:anywhere; }
.latest-message { margin-top:10px; font-size:.95rem; line-height:1.45; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
.latest-message strong { font-weight:600; }
.room-arrow { color:var(--action); margin-top:3px; }
@media (max-width:600px) {
  .chat-room-link { grid-template-columns:minmax(0,1fr) auto; gap:8px 12px; padding:20px 4px; }
  .room-date { grid-column:1; display:flex; flex-wrap:wrap; gap:8px; font-size:.88rem; }
  .room-copy { grid-column:1; }
  .room-arrow { grid-column:2; grid-row:1 / span 2; align-self:center; }
  .room-people { align-items:flex-start; }
  .hub-heading > svg { display:none; }
}
</style>
