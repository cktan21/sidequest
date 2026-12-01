<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CalendarCheck, CheckCircle2, ClipboardCheck, Clock3, DoorOpen, Info, ListChecks, MapPin, MessageCircle, Ticket, Users, XCircle } from 'lucide-vue-next'
import type { CampusEvent, DemoData } from '@/domain/model'
import { currentTime, sgDateTime, sgTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import CalendarExport from '../calendar/CalendarExport.vue'
import ArrivalPlanning from '../calendar/ArrivalPlanning.vue'
import HostPreview from '../hosts/HostPreview.vue'
import { cancelRegistration, checkIn, refreshOffers, register } from './commands'
import { isBookingNotice } from './timeline'
import { canUseEventChat } from '../chat/chat'
import { getAttendance, getCapacity, getOverlappingRegistrations, getRegistration, getWaitlistPosition, isCheckInOpen, isLiveOffer } from './selectors'

const props = defineProps<{ event: CampusEvent }>()
const demo = useDemoStore()
const route = useRoute()
const busy = ref(false)
const refreshing = ref(false)
const error = ref('')
const message = ref('')
const cancelling = ref(false)
const code = ref('')
const outcome = ref<HTMLHeadingElement>()
const releaseButton = ref<HTMLButtonElement>()
const keepButton = ref<HTMLButtonElement>()

const registration = computed(() => getRegistration(demo.data, demo.person.id, props.event.id))
const attendance = computed(() => getAttendance(demo.data, demo.person.id, props.event.id))
const capacity = computed(() => getCapacity(demo.data, props.event.id, demo.now))
const host = computed(() => demo.data.organisers.find(row => row.id === props.event.organiserId))
const beforeStart = computed(() => Date.parse(demo.now) < Date.parse(props.event.startAt))
const ended = computed(() => Date.parse(demo.now) > Date.parse(props.event.endAt))
const canRegister = computed(() => props.event.status === 'published' && beforeStart.value)
const liveOffer = computed(() => !!registration.value && isLiveOffer(registration.value, demo.now) && canRegister.value)
const waitlistPosition = computed(() => getWaitlistPosition(demo.data, demo.person.id, props.event.id))
const checkInOpen = computed(() => isCheckInOpen(props.event, demo.now))
const clashes = computed(() => getOverlappingRegistrations(demo.data, demo.person.id, props.event))
const correction = computed(() => attendance.value?.audit.filter(row => row.status === 'corrected').at(-1))
const isHost = computed(() => demo.person.role === 'organiser' && demo.person.organiserId === props.event.organiserId)
const titleId = computed(() => `booking-title-${props.event.id}`)
const heading = computed(() => {
  if (props.event.status === 'cancelled') return 'This session is cancelled'
  if (attendance.value?.status === 'confirmed') return 'You were here'
  if (attendance.value?.status === 'corrected') return 'Attendance corrected'
  if (attendance.value?.status === 'pending') return 'Your check-in is with the host'
  if (registration.value?.status === 'confirmed') return 'Your place is reserved'
  if (registration.value?.status === 'requested') return 'Your request is with the host'
  if (registration.value?.status === 'waitlisted' && beforeStart.value) return 'You are on the waitlist'
  if (liveOffer.value) return 'A place is available for you'
  if (!beforeStart.value) return ended.value ? 'This session has ended' : 'This session has started'
  if (props.event.status === 'draft') return 'Registration is not open yet'
  return 'Make this your next SideQuest'
})
const registerLabel = computed(() => props.event.screening ? 'Request a place' : capacity.value.isFull ? 'Join the waitlist' : 'Reserve my place')
const eventContext = computed(() => ({
  from: route.query.from === 'bookings' ? 'bookings' : 'event',
  host: typeof route.query.host === 'string' ? route.query.host : undefined,
}))
const statusLink = computed(() => ({ name: 'Booking status', params: { id: props.event.id }, query: eventContext.value }))
const chatLink = computed(() => ({ name: 'Event chat', params: { id: props.event.id }, query: eventContext.value }))
const chatAvailable = computed(() => canUseEventChat(demo.data, demo.person.id, props.event.id, demo.now))
const lastBookingNotice = computed(() => [...demo.data.notices].reverse().find(row => row.personId === demo.person.id && row.eventId === props.event.id && isBookingNotice(row)))

watch([() => props.event.id, () => demo.person.id], () => {
  code.value = ''; error.value = ''; message.value = ''; cancelling.value = false
})

// Reconcile offers when the demo clock advances, without a write loop on ordinary renders.
watch(() => [demo.now, props.event.id, demo.data.registrations], async () => {
  if (refreshing.value || !demo.ready) return
  const rows = demo.data.registrations.filter(row => row.eventId === props.event.id)
  const expired = rows.some(row => row.status === 'offered' && (!isLiveOffer(row, demo.now) || !beforeStart.value))
  const vacantWaitlist = canRegister.value && capacity.value.available > 0 && rows.some(row => row.status === 'waitlisted')
  if (!expired && !vacantWaitlist) return
  refreshing.value = true
  try { await demo.write(draft => refreshOffers(draft, demo.now)) }
  catch (reason) { error.value = reason instanceof Error ? reason.message : 'The waitlist could not refresh. Reload to reconnect.' }
  finally { refreshing.value = false }
}, { immediate: true })

async function showOutcome() {
  await nextTick()
  const title = outcome.value
  if (!title) return
  title.focus({ preventScroll: true })
  const bounds = title.getBoundingClientRect()
  if (bounds.top < 12 || bounds.bottom > window.innerHeight - 100) title.scrollIntoView({ block: 'start' })
}

async function changeRelease(open: boolean) {
  cancelling.value = open
  await nextTick()
  if (open) keepButton.value?.focus()
  else releaseButton.value?.focus()
}

async function act(action: (draft: DemoData, personId: string, eventId: string, now: string) => unknown, success: string) {
  if (busy.value) return
  const personId = demo.person.id
  const eventId = props.event.id
  const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  let failed = false
  busy.value = true
  error.value = ''; message.value = ''
  try {
    await demo.write((draft) => {
      if (draft.activePersonId !== personId) throw new Error('Your demo profile changed. Try again from your booking.')
      return action(draft, personId, eventId, currentTime(draft.clock))
    })
    if (personId === demo.person.id && eventId === props.event.id) {
      message.value = success
      cancelling.value = false
      code.value = ''
      await showOutcome()
    }
  } catch (reason) {
    failed = true
    if (personId === demo.person.id && eventId === props.event.id) error.value = reason instanceof Error ? reason.message : 'We could not save that change. Please try again.'
  } finally {
    busy.value = false
    await nextTick()
    // Disabling a submit control can move focus to the document. Restore it after
    // a failed write, but preserve any deliberate move to another control.
    if (failed && personId === demo.person.id && eventId === props.event.id && trigger?.isConnected
      && (document.activeElement === document.body || document.activeElement === trigger)) {
      trigger.focus({ preventScroll: true })
    }
  }
}

function submitRegistration() {
  const success = props.event.screening ? 'Your request was sent to the host.' : capacity.value.isFull ? 'You have joined the waitlist.' : 'Your place is reserved.'
  // Read the committed result: another tab may have reserved the final place first.
  return act((draft, personId, eventId, now) => {
    const row = register(draft, personId, eventId, now)
    return row
  }, success).then(() => {
    if (message.value && registration.value?.status === 'waitlisted') message.value = 'You have joined the waitlist. No place is reserved yet.'
    else if (message.value && registration.value?.status === 'offered') message.value = 'A place is available. Open your booking status to accept the offer.'
  })
}

function submitCheckIn() {
  const entered = code.value
  return act((draft, personId, eventId, now) => checkIn(draft, personId, eventId, entered, now), 'Check-in received. The host will confirm your attendance.')
}
</script>

<template>
  <section class="panel booking-panel stack" :aria-labelledby="titleId">
    <h2 :id="titleId" ref="outcome" tabindex="-1">{{ heading }}</h2>
    <p v-if="error" class="notice booking-error" role="alert">{{ error }}</p>
    <p :class="message ? 'booking-feedback' : 'sr-only'" role="status" aria-live="polite" aria-atomic="true"><CheckCircle2 v-if="message" aria-hidden="true" />{{ message }}</p>

    <div v-if="event.status === 'cancelled'" class="notice booking-error">
      <p class="booking-line"><XCircle aria-hidden="true" /><strong>Cancelled by the organiser</strong></p>
      <p>{{ event.cancelReason || 'The host has cancelled this session.' }}</p>
      <p>Remove any downloaded calendar entry separately.</p>
      <RouterLink class="button button--quiet" to="/discover">Find another event</RouterLink>
    </div>

    <template v-if="attendance">
      <div v-if="attendance.status === 'confirmed'" class="stack">
        <p class="status status--success"><CheckCircle2 aria-hidden="true" />Attendance confirmed by the host</p>
        <p>Your participation on {{ sgDateTime(attendance.occurredAt) }} is recorded in My Activity. Reflection is optional.</p>
        <div class="button-row">
          <RouterLink class="button button--primary" :to="`/recap/${event.id}`">View my event recap</RouterLink>
          <RouterLink class="button button--quiet" to="/activity">My Activity</RouterLink>
        </div>
      </div>
      <div v-else-if="attendance.status === 'pending'" class="stack">
        <p class="status"><ClipboardCheck aria-hidden="true" />Checked in · awaiting confirmation</p>
        <p>Your host will verify who attended. Progress updates after confirmation; you do not need to check in again.</p>
      </div>
      <div v-else class="stack">
        <p class="status status--warning"><Info aria-hidden="true" />This record no longer counts toward progress</p>
        <p v-if="correction?.reason">{{ correction.reason }}</p>
        <p>The original record and its history are kept. Contact your host if the correction needs another look.</p>
      </div>
      <details class="booking-history">
        <summary>Attendance record history</summary>
        <ol>
          <li v-for="(entry, index) in attendance.audit" :key="`${entry.at}-${index}`">
            <strong>{{ entry.status === 'pending' ? 'Check-in submitted' : entry.status === 'confirmed' ? 'Attendance confirmed' : 'Attendance corrected' }}</strong>
            <span>{{ sgDateTime(entry.at) }} SGT · {{ demo.data.people.find(person => person.id === entry.actorId)?.name || 'Host' }}</span>
            <p v-if="entry.reason">{{ entry.reason }}</p>
          </li>
        </ol>
      </details>
    </template>

    <template v-else-if="event.status !== 'cancelled'">
      <template v-if="registration?.status === 'confirmed'">
        <p class="status status--success"><Ticket aria-hidden="true" />Registered · one place reserved</p>
        <div class="button-row">
          <RouterLink class="button" :to="statusLink"><ListChecks aria-hidden="true" />View status</RouterLink>
          <RouterLink v-if="chatAvailable" class="button" :to="chatLink"><MessageCircle aria-hidden="true" />Event chat</RouterLink>
        </div>
        <div class="booking-line"><CalendarCheck aria-hidden="true" /><p><strong>{{ sgDateTime(event.startAt) }}</strong><br />Ends {{ sgTime(event.endAt) }} · Singapore time</p></div>
        <div class="booking-line"><MapPin aria-hidden="true" /><p>{{ event.venue }}</p></div>
        <div class="booking-arrival stack">
          <h3>Your first few minutes</h3>
          <p>{{ event.firstMinutes }}</p>
          <p><strong>Bring / prepare:</strong> {{ event.preparation }}</p>
          <ArrivalPlanning :event="event" />
        </div>
        <CalendarExport :event="event" />
        <form v-if="checkInOpen" class="booking-checkin stack" @submit.prevent="submitCheckIn">
          <h3 class="booking-line"><DoorOpen aria-hidden="true" />At the event?</h3>
          <p :id="`checkin-help-${event.id}`">Ask your host for this session’s check-in code. The host confirms attendance afterward.</p>
          <label class="field">
            <span>Check-in code</span>
            <input v-model="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" required :aria-describedby="`checkin-help-${event.id}`" placeholder="Code from your host" :disabled="busy" />
          </label>
          <button type="submit" class="button button--primary" :disabled="busy || !code.trim()">{{ busy ? 'Saving…' : 'Submit check-in' }}</button>
        </form>
        <p v-else-if="beforeStart" class="muted">Check-in opens 30 minutes before the session. Your reservation is ready.</p>
        <p v-else class="notice">Check-in has closed. If you attended, contact your host to confirm your attendance manually.</p>
      </template>

      <template v-else-if="liveOffer">
        <p class="status status--warning"><Clock3 aria-hidden="true" />Offer awaiting your acceptance</p>
        <p>Accept by <strong>{{ sgDateTime(registration!.offeredUntil!) }} SGT</strong>. The place is held until then and passes to the next student if the offer expires.</p>
        <RouterLink class="button button--primary" :to="statusLink"><ListChecks aria-hidden="true" />View status</RouterLink>
      </template>

      <template v-else-if="registration?.status === 'requested'">
        <p class="status"><Clock3 aria-hidden="true" />{{ beforeStart ? 'Request pending' : 'Request not confirmed' }}</p>
        <p>You don’t have a reserved place yet. {{ beforeStart ? 'No action is needed while the organiser reviews your request.' : 'Registration has closed. Contact the host if you have a question about your request.' }}</p>
      </template>

      <template v-else-if="registration?.status === 'waitlisted' && beforeStart">
        <p class="status status--warning"><Users aria-hidden="true" />Waitlisted<span v-if="waitlistPosition"> · position {{ waitlistPosition }}</span></p>
        <p>You don’t have a reserved place yet. If a seat opens, you can see and accept the offer in your booking status.</p>
      </template>

      <template v-else-if="canRegister">
        <p v-if="registration?.status === 'offered'" class="notice">This offer has expired. Refreshing the waitlist…</p>
        <p v-else-if="registration && ['declined', 'cancelled'].includes(registration.status)" class="notice">{{ lastBookingNotice?.body || 'You do not have a reserved place for this session.' }}</p>
        <dl class="booking-facts">
          <div><dt>Who can join</dt><dd>{{ event.eligibility }}</dd></div>
          <div><dt>Cost</dt><dd v-if="event.cost === 0">Free</dd><dd v-else>S${{ event.cost.toFixed(2) }} example fee · no payment in this demo</dd></div>
          <div><dt>Places</dt><dd>{{ event.screening ? 'Organiser review required' : capacity.isFull ? 'Full · waitlist available' : `${capacity.available} available` }}</dd></div>
        </dl>
        <p v-if="event.screening">The host reviews requests before reserving a place. An approved request joins the waitlist if the session is full.</p>
        <p v-else-if="capacity.isFull">Joining the waitlist does not reserve a place. We will offer you one if it opens up.</p>
        <p v-else><span class="wide-copy">Reserve one place for this session. You can release it here if your plans change.</span><span class="compact-copy">Reserve one place. You can release it here.</span></p>
        <div v-if="clashes.length" class="notice">
          <p class="booking-line"><Clock3 aria-hidden="true" /><strong>You have another event at this time</strong></p>
          <ul><li v-for="clash in clashes" :key="clash.id"><RouterLink :to="`/events/${clash.id}`">{{ clash.title }}</RouterLink> · {{ sgTime(clash.startAt) }}–{{ sgTime(clash.endAt) }}</li></ul>
          <p>You can still register if the timing works for you.</p>
        </div>
        <button class="button button--primary booking-reserve" :disabled="busy || registration?.status === 'offered'" @click="submitRegistration">{{ busy ? 'Saving…' : registerLabel }}</button>
        <p class="muted booking-terms">By {{ event.screening ? 'requesting a place' : capacity.isFull ? 'joining' : 'reserving' }}, you confirm that you meet the requirements above. Unsure? Contact the host.</p>
      </template>

      <template v-else>
        <p>{{ event.status === 'draft' ? 'The host is still preparing this listing.' : 'No new places are available for this session.' }}</p>
        <RouterLink class="button button--quiet" to="/discover">Find another event</RouterLink>
      </template>
    </template>

    <div v-if="(attendance || registration?.status !== 'confirmed' || event.status === 'cancelled') && ((registration && !liveOffer) || chatAvailable)" class="button-row">
      <RouterLink v-if="registration && !liveOffer" class="button" :to="statusLink"><ListChecks aria-hidden="true" />View status</RouterLink>
      <RouterLink v-if="chatAvailable" class="button" :to="chatLink"><MessageCircle aria-hidden="true" />Event chat</RouterLink>
    </div>

    <div v-if="event.status === 'published' && !ended && registration?.status === 'confirmed' && attendance?.status !== 'confirmed'" class="booking-release">
      <div v-if="cancelling" class="stack">
        <p><strong>Release my place?</strong> Your place may be offered to someone else. Any shared meeting plan will be cancelled.</p>
        <div class="button-row">
          <button class="button button--danger" :disabled="busy" @click="act(cancelRegistration, 'Your registration has been released.')">Release my place</button>
          <button ref="keepButton" class="button button--quiet" :disabled="busy" @click="changeRelease(false)">Keep my place</button>
        </div>
      </div>
      <button v-else ref="releaseButton" class="button button--quiet" :disabled="busy" @click="changeRelease(true)">Release my place</button>
    </div>

    <footer v-if="host" class="booking-host">
      <HostPreview :organiser-id="host.id" :event-id="event.id" />
      <RouterLink v-if="isHost" class="button button--quiet" to="/organiser">Manage this session</RouterLink>
    </footer>
  </section>
</template>

<style scoped>
.booking-panel { min-width: 0; }
.booking-panel h2 { scroll-margin-block: 1rem 6rem; margin: 0; font-family: var(--font-display); font-size: clamp(1.5rem, 3vw, 2rem); line-height: 1.15; }
.booking-panel h3 { margin: 0; font-size: 1.125rem; }
.booking-panel p { margin: 0; max-width: 65ch; overflow-wrap: anywhere; }
.booking-line, .booking-feedback { display: flex; gap: .65rem; align-items: flex-start; }
.booking-line > svg, .booking-feedback > svg, .status > svg { width: 1.25rem; height: 1.25rem; flex-shrink: 0; margin-top: .15rem; }
.booking-feedback { color: var(--action); font-weight: 600; }
.booking-error { color: var(--danger-ink); background: var(--danger-bg); }
.booking-facts { display: grid; gap: .8rem; margin: 0; }
.booking-facts > div { display: grid; grid-template-columns: 6.5rem 1fr; gap: .5rem; }
.booking-facts dt { color: var(--muted); }
.booking-facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.booking-arrival, .booking-checkin, .booking-release, .booking-host { padding-top: 1rem; border-top: 1px solid var(--line); }
.booking-arrival { gap: .6rem; }
.booking-reserve { width: 100%; }
.booking-terms { font-size: .9375rem; }
.booking-checkin > .button { align-self: flex-start; }
.booking-history summary { cursor: pointer; min-height: 44px; padding-block: .65rem; text-decoration: underline; text-underline-offset: .2em; }
.booking-history ol { margin: .5rem 0 0; padding-left: 1.3rem; }
.booking-history li { margin-bottom: .9rem; }
.booking-history li > span { display: block; color: var(--muted); }
.booking-host { display: grid; gap: .4rem; overflow-wrap: anywhere; }
.booking-host > .button { justify-self: start; }
.booking-panel :is(button, input, summary, a):focus-visible { outline: 3px solid var(--action); outline-offset: 3px; }
.booking-panel input { min-width: 0; width: 100%; }
.booking-panel .button-row { flex-wrap: wrap; }
@media (max-width: 420px) {
  .booking-facts > div { grid-template-columns: 1fr; gap: .1rem; }
  .booking-panel .button-row > .button { flex: 1 1 100%; }
}
.compact-copy { display: none; }
@media (max-width: 350px) and (max-height: 620px) {
  .wide-copy { display: none; }
  .compact-copy { display: inline; }
}
</style>
