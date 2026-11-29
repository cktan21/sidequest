<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { CalendarDays, ChevronRight, CircleCheck, Clock3, Eye, FilePenLine, LockKeyhole, MapPin, Plus, Repeat2, Send, Settings2, Upload, X } from 'lucide-vue-next'
import type { CampusEvent, DemoData } from '@/domain/model'
import { addDays, fromSgInput, sgDateTime, sgInput } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { refreshOffers } from '@/features/booking/commands'
import { cancelEvent, publishEvent, repeatEvent, sendEventUpdate } from './commands'
import EventEditor from './EventEditor.vue'
import EventPreview from './EventPreview.vue'
import RosterPanel from './RosterPanel.vue'

const demo = useDemoStore()
const selectedId = ref('')
const filter = ref('all')
const search = ref('')
const mode = ref<'manage' | 'edit' | 'create'>('manage')
const showPreview = ref(false)
const busy = ref(false)
const error = ref('')
const feedback = ref('')
const updateMessage = ref('')
const cancelReason = ref('')
const repeatStart = ref('')
const repeatCount = ref(1)
const repeatInterval = ref(7)
const repeatOpen = ref(false)
const updateOpen = ref(false)
const cancelOpen = ref(false)
const host = computed(() => demo.person.role === 'organiser' ? demo.data.organisers.find(item => item.id === demo.person.organiserId) : undefined)
const ownedEvents = computed(() => demo.data.events.filter(event => event.organiserId === host.value?.id).sort((a, b) => {
  const pastA = Date.parse(a.endAt) <= Date.parse(demo.now)
  const pastB = Date.parse(b.endAt) <= Date.parse(demo.now)
  return Number(pastA) - Number(pastB) || (pastA ? Date.parse(b.startAt) - Date.parse(a.startAt) : Date.parse(a.startAt) - Date.parse(b.startAt))
}))
const filteredEvents = computed(() => ownedEvents.value.filter(event => {
  const matches = filter.value === 'all' || (filter.value === 'upcoming' && event.status === 'published' && Date.parse(event.endAt) > Date.parse(demo.now))
    || (filter.value === 'past' && event.status === 'published' && Date.parse(event.endAt) <= Date.parse(demo.now)) || event.status === filter.value
  return matches && `${event.title} ${event.venue}`.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())
}))
const selected = computed(() => ownedEvents.value.find(event => event.id === selectedId.value))
const editable = computed(() => Boolean(selected.value && selected.value.status !== 'cancelled' && Date.parse(selected.value.startAt) > Date.parse(demo.now)))
const pending = (event: CampusEvent) => demo.data.registrations.filter(row => row.eventId === event.id && row.status === 'requested').length + demo.data.attendance.filter(row => row.eventId === event.id && row.status === 'pending').length
function stateLabel(event: CampusEvent) {
  if (event.status === 'cancelled') return 'Cancelled'
  if (event.status === 'draft') return 'Draft'
  if (Date.parse(event.endAt) <= Date.parse(demo.now)) return 'Completed'
  if (Date.parse(event.startAt) <= Date.parse(demo.now)) return 'In progress'
  return 'Published'
}
function select(event: CampusEvent) {
  selectedId.value = event.id; mode.value = 'manage'; showPreview.value = false
  error.value = ''; feedback.value = ''; updateMessage.value = ''; cancelReason.value = ''
  repeatStart.value = sgInput(addDays(Date.parse(event.startAt) > Date.parse(demo.now) ? event.startAt : demo.now, 7))
  repeatCount.value = 1; repeatInterval.value = 7; repeatOpen.value = false; updateOpen.value = false; cancelOpen.value = false
}
watch(() => demo.person.id, () => { selectedId.value = ''; mode.value = 'manage'; error.value = ''; feedback.value = '' })
watch(ownedEvents, events => {
  if (events.length && !events.some(event => event.id === selectedId.value) && mode.value !== 'create') select(events[0]!)
}, { immediate: true })

async function act(change: (draft: DemoData) => string | void, success: string) {
  if (busy.value) return undefined
  busy.value = true; error.value = ''; feedback.value = ''
  try { const result = await demo.write(change); feedback.value = success; return result ?? true }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'The change could not be saved. Please try again.'; return undefined }
  finally { busy.value = false }
}
function saved(id: string) {
  selectedId.value = id; mode.value = 'manage'; error.value = ''
  const event = ownedEvents.value.find(item => item.id === id)
  feedback.value = event?.status === 'published' ? 'Changes saved. Participants have been notified of any practical changes.' : 'Session saved. Review it here before publishing.'
  if (event) repeatStart.value = sgInput(addDays(event.startAt, 7))
}
function newEvent() { mode.value = 'create'; error.value = ''; feedback.value = '' }
async function publish() {
  const id = selected.value?.id
  if (!id) return
  await act(draft => { publishEvent(draft, demo.person.id, id, demo.now); refreshOffers(draft, demo.now) }, 'Published. Students can now find this session and choose a place.')
}
async function cancel() {
  const id = selected.value?.id
  if (!id) return
  if (await act(draft => cancelEvent(draft, demo.person.id, id, cancelReason.value, demo.now), 'Session cancelled. Participants have been notified and their places released.')) { cancelOpen.value = false; cancelReason.value = '' }
}
async function repeat() {
  const id = selected.value?.id
  if (!id) return
  let startAt: string
  try { startAt = fromSgInput(repeatStart.value) } catch (cause) { error.value = cause instanceof Error ? cause.message : 'Enter a valid start time.'; return }
  const result = await act(draft => repeatEvent(draft, demo.person.id, id, startAt, Number(repeatCount.value), Number(repeatInterval.value), demo.now)[0], `${repeatCount.value} new draft session${repeatCount.value === 1 ? '' : 's'} created. Each has a separate roster and publication step.`)
  if (typeof result === 'string') {
    selectedId.value = result; repeatOpen.value = false; filter.value = 'all'; search.value = ''
    const event = ownedEvents.value.find(item => item.id === result)
    if (event) repeatStart.value = sgInput(addDays(event.startAt, 7))
  }
}
async function sendUpdate() {
  const id = selected.value?.id
  if (!id) return
  if (await act(draft => { const count = sendEventUpdate(draft, demo.person.id, id, updateMessage.value, demo.now); return `${count}` }, 'Update sent to participants’ SideQuest inboxes.')) { updateMessage.value = ''; updateOpen.value = false }
}
</script>

<template>
  <div class="sq-page organiser-page">
    <header class="page-heading split"><div><h1>Host your next gathering</h1><p class="lead">{{ host ? `${host.name} · Your sessions, people and practical details.` : 'A workspace for student organisers.' }}</p></div><button v-if="host" class="button button--primary" type="button" :disabled="busy || mode !== 'manage'" @click="newEvent"><Plus aria-hidden="true" />Create event</button></header>
    <div v-if="!host" class="panel stack"><LockKeyhole aria-hidden="true" /><h2>Choose an organiser profile</h2><p>This workspace belongs to event hosts. Use the demo profile switcher in Settings to manage your group’s listings and review attendance.</p><div><RouterLink class="button button--primary" to="/settings"><Settings2 aria-hidden="true" />Open settings</RouterLink></div><p class="muted">Demo profiles share fictional data in this browser. They are not university accounts.</p></div>
    <template v-else>
      <p class="workspace-note muted">Manage only {{ host.name }} sessions. Confirmed participation is separate from official service accreditation.</p>
      <div class="organiser-layout">
        <aside class="session-nav" aria-label="Your event sessions">
          <div class="field"><label for="host-search">Find a session</label><input id="host-search" v-model="search" type="search" placeholder="Title or venue" /></div>
          <div class="field"><label for="host-filter">Sessions</label><select id="host-filter" v-model="filter"><option value="all">All sessions ({{ ownedEvents.length }})</option><option value="upcoming">Upcoming and in progress</option><option value="draft">Drafts</option><option value="past">Completed</option><option value="cancelled">Cancelled</option></select></div>
          <ul v-if="filteredEvents.length" class="session-list"><li v-for="event in filteredEvents" :key="event.id"><button type="button" class="session-choice" :class="{ 'is-selected': selectedId === event.id && mode !== 'create' }" :aria-current="selectedId === event.id && mode !== 'create' ? 'true' : undefined" :disabled="busy || mode !== 'manage'" @click="select(event)"><span class="status" :class="{ 'status--error': event.status === 'cancelled', 'status--warning': event.status === 'draft' }">{{ stateLabel(event) }}</span><strong>{{ event.title }}</strong><span class="session-date">{{ sgDateTime(event.startAt) }}</span><span v-if="pending(event)" class="review-count">{{ pending(event) }} to review</span><ChevronRight class="session-arrow" aria-hidden="true" /></button></li></ul>
          <div v-else class="empty"><p>{{ ownedEvents.length ? 'No sessions match these filters.' : 'Your first gathering starts here.' }}</p><button v-if="ownedEvents.length" type="button" class="button button--quiet" @click="filter = 'all'; search = ''">Clear filters</button></div>
        </aside>
        <div class="workspace-content">
          <EventEditor v-if="mode === 'create' || (mode === 'edit' && selected)" :key="mode === 'create' ? 'new-event' : selected?.id" :event="mode === 'edit' ? selected : undefined" @saved="saved" @close="mode = 'manage'" />
          <section v-else-if="selected" :key="selected.id" class="panel stack management" :aria-label="`Manage ${selected.title}`">
            <div class="split"><span class="status" :class="{ 'status--warning': selected.status === 'draft', 'status--error': selected.status === 'cancelled' }"><CircleCheck v-if="selected.status === 'published'" aria-hidden="true" />{{ stateLabel(selected) }}</span><span v-if="selected.repeatOf" class="muted series-marker"><Repeat2 aria-hidden="true" />Recurring session · separate roster</span></div>
            <div class="stack event-heading"><h2>{{ selected.title }}</h2><p>{{ selected.summary }}</p></div>
            <dl class="session-facts"><div><dt><CalendarDays aria-hidden="true" />Starts</dt><dd>{{ sgDateTime(selected.startAt) }}</dd></div><div><dt><Clock3 aria-hidden="true" />Ends</dt><dd>{{ sgDateTime(selected.endAt) }}</dd></div><div><dt><MapPin aria-hidden="true" />Meet at</dt><dd>{{ selected.meetingPoint || selected.venue || 'Add a meeting point before publishing' }}</dd></div></dl>
            <p v-if="selected.cancelReason" class="notice notice--error"><strong>Cancellation reason:</strong> {{ selected.cancelReason }}</p>
            <p v-if="!editable && selected.status !== 'cancelled'" class="notice"><LockKeyhole aria-hidden="true" />This session has started. Listing details are locked to preserve participation history. You can review attendance, send an update or create a new session.</p>
            <div class="button-row"><button v-if="selected.status === 'draft' && editable" class="button button--primary" type="button" :disabled="busy" @click="publish"><Upload aria-hidden="true" />Publish session</button><button v-if="editable" class="button" type="button" :disabled="busy" @click="mode = 'edit'"><FilePenLine aria-hidden="true" />Edit details</button><button class="button" type="button" :aria-expanded="showPreview" @click="showPreview = !showPreview"><Eye aria-hidden="true" />{{ showPreview ? 'Hide preview' : 'Student preview' }}</button><RouterLink v-if="selected.status === 'published'" class="button button--quiet" :to="`/events/${selected.id}`">Open listing<ChevronRight aria-hidden="true" /></RouterLink></div>
            <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p><p v-if="feedback" class="notice" role="status">{{ feedback }}</p>
            <EventPreview v-if="showPreview" :event="selected" :host-name="host.name" class="listing-preview" />
            <hr class="eyeless-rule" />
            <RosterPanel :key="`roster-${selected.id}`" :event="selected" />
            <hr class="eyeless-rule" />
            <div class="session-actions stack">
              <details v-if="selected.status !== 'draft'" :open="updateOpen" @toggle="updateOpen = ($event.target as HTMLDetailsElement).open"><summary><Send aria-hidden="true" />Send a practical update</summary><form class="stack action-form" @submit.prevent="sendUpdate"><p class="muted">Reaches this session’s participants in SideQuest. This sends no email or push notification.</p><div class="field"><label for="host-update">Update for participants</label><textarea id="host-update" v-model="updateMessage" rows="3" required maxlength="1000" placeholder="What changed, and what should they do?" /></div><div><button class="button button--primary" type="submit" :disabled="busy || !updateMessage.trim()"><Send aria-hidden="true" />Send update</button></div></form></details>
              <details :open="repeatOpen" @toggle="repeatOpen = ($event.target as HTMLDetailsElement).open"><summary><Repeat2 aria-hidden="true" />Create recurring sessions</summary><form class="stack action-form" @submit.prevent="repeat"><p class="muted">Copy these details into new drafts with separate places, check-in codes and rosters. Reservations and attendance are never copied.</p><div class="field"><label for="repeat-start">First new session · Singapore time</label><input id="repeat-start" v-model="repeatStart" type="datetime-local" required /></div><div class="repeat-pair"><div class="field"><label for="repeat-count">Number of new sessions</label><input id="repeat-count" v-model.number="repeatCount" type="number" min="1" max="12" step="1" required /></div><div class="field"><label for="repeat-interval">Repeat every</label><select id="repeat-interval" v-model.number="repeatInterval"><option :value="7">1 week</option><option :value="14">2 weeks</option><option :value="28">4 weeks</option></select></div></div><div><button class="button" type="submit" :disabled="busy"><Plus aria-hidden="true" />Create {{ repeatCount }} draft session{{ repeatCount === 1 ? '' : 's' }}</button></div></form></details>
              <details v-if="editable" class="cancel-section" :open="cancelOpen" @toggle="cancelOpen = ($event.target as HTMLDetailsElement).open"><summary><X aria-hidden="true" />Cancel this session</summary><form class="stack action-form" @submit.prevent="cancel"><p>Cancellation closes bookings, releases confirmed and offered places, and notifies participants. A cancelled session cannot be republished.</p><div class="field"><label for="host-cancel">Reason shown to participants</label><textarea id="host-cancel" v-model="cancelReason" rows="2" required minlength="5" maxlength="500" placeholder="Explain the cancellation and any useful next step." /></div><div class="button-row"><button class="button button--danger" type="submit" :disabled="busy || cancelReason.trim().length < 5">Cancel session and notify</button><button class="button" type="button" :disabled="busy" @click="cancelOpen = false">Keep session</button></div></form></details>
            </div>
          </section>
          <section v-else class="panel empty"><h2>Make the first visit feel easy</h2><p>Create a session with a clear meeting point, honest requirements and a welcoming introduction.</p><button class="button button--primary" type="button" @click="newEvent"><Plus aria-hidden="true" />Create your first event</button></section>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.organiser-page { max-width:82rem }
.workspace-note { margin-bottom:1.2rem }
.organiser-layout { display:grid; grid-template-columns:minmax(14rem,18rem) minmax(0,1fr); gap:1.5rem; align-items:start }
.session-nav { display:grid; gap:.8rem; min-width:0 }
.session-list { list-style:none; padding:0; margin:0; display:grid; gap:.65rem; max-height:46rem; overflow:auto; scrollbar-color:var(--control-line) var(--canvas); scrollbar-width:thin }
.session-choice { position:relative; display:grid; gap:.42rem; width:100%; text-align:left; padding:1rem 1.7rem 1rem 1rem; border:1px solid var(--line); border-radius:var(--radius); background:var(--paper); overflow-wrap:anywhere }
.session-choice:hover:not(:disabled) { background:var(--rail) }
.session-choice.is-selected { border-color:var(--action); background:var(--rail); box-shadow:inset 0 0 0 1px var(--action) }
.session-choice strong { font-size:1.15rem; line-height:1.25 }
.session-choice .status { font-size:.85rem }
.session-date { color:var(--muted); font-size:.95rem; font-variant-numeric:tabular-nums }
.session-arrow { position:absolute; right:.35rem; top:50%; transform:translateY(-50%) }
.review-count { font-size:.9rem; font-weight:650; color:var(--action) }
.workspace-content { min-width:0 }
.management { overflow-wrap:anywhere }
.management > .notice > svg { vertical-align:-.2em; margin-right:.35rem }
.event-heading { gap:.4rem }
.event-heading h2 { font-size:2.25rem }
.session-facts { margin:0; display:grid; gap:.6rem }
.session-facts div { display:grid; grid-template-columns:5.1rem minmax(0,1fr); gap:.6rem }
.session-facts dt { display:flex; align-items:center; gap:.4rem; font-weight:650 }
.session-facts dd { margin:0; font-variant-numeric:tabular-nums }
.series-marker { display:inline-flex; align-items:center; gap:.3rem; font-size:.94rem }
.listing-preview { border-block:1px solid var(--line); padding-block:1rem }
.session-actions details { border-top:1px solid var(--line) }
.session-actions summary { cursor:pointer; padding:.7rem 0; min-height:44px; display:flex; align-items:center; gap:.6rem; font-weight:650; text-decoration:underline; text-underline-offset:.25em }
.session-actions summary { display:list-item; list-style-position:inside }
.session-actions summary svg { display:inline; vertical-align:middle; margin-right:.4rem }
.action-form { padding:.5rem 0 1rem }
.repeat-pair { display:grid; grid-template-columns:1fr 1fr; gap:1rem }
.cancel-section summary { color:var(--danger-ink) }
@media(max-width:1000px) { .organiser-layout { grid-template-columns:1fr } .session-nav { grid-template-columns:1fr 1fr } .session-list { grid-column:1/-1; grid-template-columns:repeat(2,minmax(0,1fr)); max-height:18rem } .session-nav .empty { grid-column:1/-1 } }
@media(max-width:560px) { .session-nav { grid-template-columns:1fr } .session-list { grid-template-columns:1fr; max-height:16rem } .repeat-pair { grid-template-columns:1fr } .event-heading h2 { font-size:1.9rem } }
</style>
