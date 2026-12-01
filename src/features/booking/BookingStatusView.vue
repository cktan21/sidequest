<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, CalendarDays, CircleAlert, CircleCheck, CircleX, Clock3, MapPin, MessageCircle, Ticket } from 'lucide-vue-next'
import type { CampusEvent, DemoData, Registration, RegistrationTimelineEntry, RegistrationTimelineKind } from '@/domain/model'
import { currentTime, sgDate, sgDateTime, sgTime } from '@/domain/time'
import { canUseEventChat } from '@/features/chat/chat'
import { useDemoStore } from '@/store/demo'
import { acceptOffer, cancelRegistration, declineOffer } from './commands'
import { getAttendance, getOverlappingRegistrations, getRegistration, isLiveOffer } from './selectors'
import { registrationTimeline } from './timeline'

const route = useRoute()
const demo = useDemoStore()
const eventId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const personId = computed(() => demo.person.id)
const event = computed(() => demo.data.events.find(row => row.id === eventId.value))
const visibleEvent = computed(() => event.value?.status !== 'draft' ? event.value : undefined)
const booking = computed(() => visibleEvent.value && getRegistration(demo.data, personId.value, visibleEvent.value.id))
const history = computed(() => booking.value
  ? [...registrationTimeline(demo.data, booking.value)].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  : [])
const fromBookings = computed(() => route.query.from === 'bookings')
const calendarTarget = { name: 'Calendar', query: { view: 'bookings' } }
const eventTarget = computed(() => ({
  name: 'Event', params: { id: eventId.value }, query: {
    from: fromBookings.value ? 'bookings' : undefined,
    host: typeof route.query.host === 'string' ? route.query.host : undefined,
  },
}))
const fromEvent = computed(() => route.query.from === 'event' && Boolean(visibleEvent.value))
const chatAvailable = computed(() => canUseEventChat(demo.data, personId.value, eventId.value, demo.now))

const steps = {
  'request-sent': 'Request sent',
  'waitlist-joined': 'Waitlist joined',
  approved: 'Request approved',
  'reservation-confirmed': 'Seat confirmed',
  'seat-offered': 'Seat offered',
  'offer-declined': 'Offer declined',
  'offer-expired': 'Offer expired',
  'request-declined': 'Request declined',
  'request-withdrawn': 'Request withdrawn',
  'waitlist-left': 'Left the waitlist',
  'reservation-released': 'Seat released',
  'event-cancelled': 'Event cancelled',
  'waiting-for-review': 'Waiting for organiser review',
  'waiting-for-seat': 'Waiting for a seat to open',
  'awaiting-offer-response': 'Respond to your seat offer',
} satisfies Record<RegistrationTimelineKind | 'waiting-for-review' | 'waiting-for-seat' | 'awaiting-offer-response', string>

type TimelineStep = { kind: keyof typeof steps; at?: string; deadline?: string; live?: boolean; waiting?: boolean }

const actions = {
  accept: { expected: 'offered', label: 'Accept seat', success: 'Seat accepted.' },
  decline: { expected: 'offered', label: 'Decline offer', success: 'Seat offer declined.' },
  withdraw: { expected: 'requested', label: 'Withdraw request', success: 'Booking request withdrawn.' },
  leave: { expected: 'waitlisted', label: 'Leave waitlist', success: 'You left the waitlist.' },
  release: { expected: 'confirmed', label: 'Release seat', success: 'Reservation released.' },
} as const

type BookingAction = keyof typeof actions
type RevokeAction = 'withdraw' | 'leave' | 'release'

const confirmations = {
  withdraw: { keep: 'Keep my request', consequence: 'The organiser will no longer review your request.' },
  leave: { keep: 'Stay on the waitlist', consequence: 'You’ll lose your position and won’t receive a seat offer from this waitlist.' },
  release: { keep: 'Keep my seat', consequence: 'This removes your reservation and cancels any shared meeting plan for this event.' },
} satisfies Record<RevokeAction, { keep: string; consequence: string }>

function actionAllowed(data: DemoData, session: CampusEvent | undefined, row: Registration | undefined, action: BookingAction, now: string) {
  if (session?.status !== 'published' || row?.status !== actions[action].expected) return false
  const at = Date.parse(now)
  if (action === 'release') {
    return at <= Date.parse(session.endAt) && getAttendance(data, row.personId, session.id)?.status !== 'confirmed'
  }
  if (at >= Date.parse(session.startAt)) return false
  return action === 'accept' || action === 'decline' ? isLiveOffer(row, now) : true
}

const offerDeadline = computed(() => actionAllowed(demo.data, event.value, booking.value, 'accept', demo.now)
  ? booking.value?.offeredUntil
  : undefined)
const offerConflicts = computed(() => visibleEvent.value && offerDeadline.value
  ? getOverlappingRegistrations(demo.data, personId.value, visibleEvent.value)
  : [])
const revokeAction = computed(() => {
  const action = { requested: 'withdraw', waitlisted: 'leave', confirmed: 'release' } as const
  const status = booking.value?.status
  const candidate = status === 'requested' || status === 'waitlisted' || status === 'confirmed' ? action[status] : undefined
  return candidate && actionAllowed(demo.data, event.value, booking.value, candidate, demo.now) ? candidate : undefined
})

const endLabel = computed(() => {
  const session = visibleEvent.value
  if (!session) return ''
  return sgDate(session.startAt) === sgDate(session.endAt) ? sgTime(session.endAt) : sgDateTime(session.endAt)
})
const bookingOpen = computed(() => event.value?.status === 'published' && Date.parse(demo.now) < Date.parse(event.value.startAt))

const current = computed(() => {
  const session = event.value
  const row = booking.value
  if (!session) return { title: 'Event not found', text: 'This link may be out of date. Find an upcoming event in Discover.', icon: CircleAlert, tone: 'neutral' }
  if (session.status === 'draft') return { title: 'Event not published', text: 'There’s no public listing or open booking for this event yet.', icon: Clock3, tone: 'neutral' }
  if (session.status === 'cancelled') return { title: 'Event cancelled', text: session.cancelReason || 'The organiser cancelled this event. No seat is available.', icon: CircleX, tone: 'closed' }
  if (Date.parse(demo.now) > Date.parse(session.endAt)) {
    return {
      title: 'Event ended',
      text: row?.status === 'confirmed' ? 'You had a confirmed seat. Visit the event page for your attendance status.' : 'Registration is closed for this event.',
      icon: CalendarDays, tone: 'neutral',
    }
  }
  if (!bookingOpen.value && row?.status !== 'confirmed') {
    return { title: 'Event started', text: 'Registration is closed. You don’t have a reserved seat.', icon: Clock3, tone: 'neutral' }
  }
  switch (row?.status) {
    case 'confirmed':
      return { title: 'Seat confirmed', text: 'You have a reserved seat. Check the event page for arrival and check-in details.', icon: CircleCheck, tone: 'confirmed' }
    case 'requested':
      return { title: 'Request pending', text: 'The organiser is reviewing your request. You don’t have a reserved seat yet.', icon: Clock3, tone: 'waiting' }
    case 'waitlisted':
      return { title: 'On the waitlist', text: 'If a seat opens for you, accept the offer here to reserve it.', icon: Clock3, tone: 'waiting' }
    case 'offered':
      return offerDeadline.value
        ? { title: 'Seat offered', text: 'You need to accept the offer to reserve your seat.', icon: Ticket, tone: 'waiting' }
        : { title: 'Offer no longer available', text: 'The acceptance window has closed. No seat was reserved.', icon: CircleAlert, tone: 'closed' }
    case 'declined':
    case 'cancelled': {
      const terminal = row.status === 'declined'
        ? ['request-declined', 'offer-declined', 'offer-expired']
        : ['request-withdrawn', 'waitlist-left', 'reservation-released']
      const known = history.value.filter(entry => entry.at === row.updatedAt && terminal.includes(entry.kind)).at(-1)
      return { title: known ? steps[known.kind] : 'No seat reserved', text: 'You don’t have a reserved seat. View the event for available booking options.', icon: CircleX, tone: 'closed' }
    }
    default:
      return { title: 'No booking yet', text: 'View the event to see how to book and who can join.', icon: Ticket, tone: 'neutral' }
  }
})

const timeline = computed<TimelineStep[]>(() => {
  const result: TimelineStep[] = history.value.map((entry: RegistrationTimelineEntry) => ({ ...entry }))
  if (offerDeadline.value) {
    const offer = result.filter(entry => entry.kind === 'seat-offered' && entry.at === booking.value?.updatedAt).at(-1)
    if (offer) {
      offer.live = true
      offer.deadline = offerDeadline.value
    } else {
      result.push({ kind: 'awaiting-offer-response', live: true, deadline: offerDeadline.value })
    }
  } else if (bookingOpen.value) {
    if (booking.value?.status === 'requested') result.push({ kind: 'waiting-for-review', waiting: true })
    if (booking.value?.status === 'waitlisted') result.push({ kind: 'waiting-for-seat', waiting: true })
  }
  return result
})

const busy = ref<BookingAction>()
const error = ref('')
const feedback = ref('')
const confirming = ref<RevokeAction>()
const heading = ref<HTMLHeadingElement>()
const outcome = ref<HTMLHeadingElement>()
const errorNotice = ref<HTMLParagraphElement>()
const revokeRegion = ref<HTMLElement>()
const revokeButton = ref<HTMLButtonElement>()
const keepButton = ref<HTMLButtonElement>()
const offerJump = ref<HTMLButtonElement>()
const offerRegion = ref<HTMLElement>()

onMounted(() => heading.value?.focus({ preventScroll: true }))
watch(eventId, () => heading.value?.focus({ preventScroll: true }), { flush: 'post' })
watch([eventId, personId], () => {
  confirming.value = undefined
  error.value = ''
  feedback.value = ''
})
watch([offerDeadline, revokeAction], ([deadline, revoke], [previousDeadline, previousRevoke]) => {
  const focused = document.activeElement
  const lostFocus = (previousDeadline && !deadline && (offerRegion.value?.contains(focused) || focused === offerJump.value)) ||
    (previousRevoke && revoke !== previousRevoke && revokeRegion.value?.contains(focused))
  if (confirming.value !== revoke) confirming.value = undefined
  if (lostFocus && !busy.value) void focusVisible(outcome)
})

async function focusVisible(target: { value?: HTMLElement }) {
  await nextTick()
  const element = target.value
  if (!element) return
  element.focus({ preventScroll: true })
  const { top, bottom } = element.getBoundingClientRect()
  const navHeight = window.matchMedia('(max-width: 760px)').matches ? 86 : 12
  if (top < 12 || bottom > window.innerHeight - navHeight) element.scrollIntoView({ block: 'center' })
}

function jumpToOffer() {
  void focusVisible({ value: offerRegion.value?.querySelector<HTMLElement>('[data-live] h3') ?? undefined })
}

async function changeConfirmation(action?: RevokeAction) {
  if (busy.value) return
  confirming.value = action
  await focusVisible(action ? keepButton : revokeButton)
}

async function runAction(action: BookingAction) {
  if (busy.value || !booking.value) return
  const previous = booking.value
  const owner = personId.value
  const id = eventId.value
  if (!actionAllowed(demo.data, event.value, previous, action, demo.now)) return
  busy.value = action
  error.value = ''
  feedback.value = ''
  try {
    await demo.write(draft => {
      if (draft.activePersonId !== owner || personId.value !== owner || eventId.value !== id) {
        throw new Error('The event or demo profile changed. Check your current booking before trying again.')
      }
      const latestEvent = draft.events.find(item => item.id === id)
      const latest = getRegistration(draft, owner, id)
      const now = currentTime(draft.clock)
      if (!latest || latest.id !== previous.id || latest.createdAt !== previous.createdAt || latest.updatedAt !== previous.updatedAt ||
          latest.offeredUntil !== previous.offeredUntil || latest.history?.length !== previous.history?.length ||
          !actionAllowed(draft, latestEvent, latest, action, now)) {
        throw new Error('Your booking changed or the action is no longer available. Check your current status before trying again.')
      }
      if (action === 'accept') return acceptOffer(draft, owner, id, now)
      if (action === 'decline') return declineOffer(draft, owner, id, now)
      return cancelRegistration(draft, owner, id, now)
    })
    if (personId.value === owner && eventId.value === id) {
      confirming.value = undefined
      feedback.value = actions[action].success
      await focusVisible(outcome)
    }
  } catch (reason) {
    if (personId.value === owner && eventId.value === id) {
      error.value = reason instanceof Error && reason.name === 'Error' ? reason.message : 'Could not update your booking. Reload SideQuest and try again.'
      await focusVisible(errorNotice)
    }
  } finally {
    busy.value = undefined
  }
}
</script>

<template>
  <section class="sq-page booking-status-page" aria-labelledby="booking-status-title" data-testid="booking-status">
    <RouterLink class="booking-status-back" :to="fromEvent ? eventTarget : calendarTarget">
      <ArrowLeft aria-hidden="true" />{{ fromEvent ? 'Back to event' : 'Back to My bookings' }}
    </RouterLink>
    <h1 id="booking-status-title" ref="heading" tabindex="-1">Booking status</h1>

    <div class="booking-status-layout" :class="{ 'booking-status-layout--ticket': visibleEvent }">
      <section v-if="visibleEvent" class="panel booking-status-ticket" aria-labelledby="booking-status-event">
        <h2 id="booking-status-event">{{ visibleEvent.title }}</h2>
        <p class="booking-status-fact">
          <CalendarDays aria-hidden="true" />
          <span class="num"><time :datetime="visibleEvent.startAt">{{ sgDateTime(visibleEvent.startAt) }}</time>–<time :datetime="visibleEvent.endAt">{{ endLabel }}</time> SGT</span>
        </p>
        <p class="booking-status-fact"><MapPin aria-hidden="true" /><span>{{ visibleEvent.venue || 'Venue not listed' }}</span></p>
        <div v-if="booking || !bookingOpen" class="booking-status-ticket-links">
          <RouterLink class="booking-status-link" :to="eventTarget">View event</RouterLink>
          <RouterLink v-if="chatAvailable" class="booking-status-link" :to="{ name: 'Event chat', params: { id: eventId }, query: eventTarget.query }">
            <MessageCircle aria-hidden="true" />Event chat
          </RouterLink>
        </div>
      </section>

      <div class="booking-status-record">
        <section class="booking-status-current" :data-tone="current.tone" aria-label="Current status">
          <component :is="current.icon" aria-hidden="true" />
          <div>
            <h2 ref="outcome" tabindex="-1" data-testid="booking-current-status">{{ current.title }}</h2>
            <p>{{ current.text }}</p>
            <RouterLink v-if="visibleEvent && !booking && bookingOpen" class="button button--primary booking-status-empty-action" :to="eventTarget">View event</RouterLink>
            <RouterLink v-else-if="!visibleEvent" class="button button--primary booking-status-empty-action" :to="{ name: 'Discover' }">Browse events</RouterLink>
            <button v-if="offerDeadline" ref="offerJump" class="button button--quiet booking-status-offer-jump" type="button" @click="jumpToOffer">Go to offer</button>
          </div>
        </section>
        <p v-if="error" ref="errorNotice" class="notice notice--error booking-status-flash" role="alert" tabindex="-1">{{ error }}</p>
        <p :class="feedback ? 'booking-status-flash' : 'sr-only'" role="status" aria-live="polite" aria-atomic="true">{{ feedback }}</p>

        <section v-if="booking" class="booking-status-history" aria-labelledby="booking-timeline-title">
          <div class="booking-status-history-head">
            <h2 id="booking-timeline-title">Booking timeline</h2>
            <p v-if="history.length" class="muted">Singapore time (SGT)</p>
          </div>
          <ol v-if="timeline.length" ref="offerRegion" class="booking-status-spine" data-testid="booking-timeline" role="list">
            <li v-for="(step, index) in timeline" :key="`${step.kind}-${step.at}-${index}`" class="booking-status-step"
                :data-booking-step="step.kind" :data-live="step.live || undefined" :data-waiting="step.waiting || undefined"
                :aria-current="step.live || step.waiting ? 'step' : undefined">
              <div class="booking-status-step-line">
                <h3 :tabindex="step.live ? -1 : undefined">{{ steps[step.kind] }}</h3>
                <time v-if="step.at" class="num booking-status-step-time" :datetime="step.at">{{ sgDateTime(step.at) }} SGT</time>
              </div>
              <template v-if="step.live && step.deadline">
                <p class="booking-status-deadline">Accept by <strong><time class="num" :datetime="step.deadline" data-testid="booking-offer-deadline">{{ sgDateTime(step.deadline) }} SGT</time></strong>.</p>
                <p v-if="offerConflicts.length" class="muted"><strong>Time conflict:</strong> overlaps with {{ offerConflicts.map(session => session.title).join(', ') }}.</p>
                <div class="button-row booking-status-offer-actions">
                  <button class="button button--primary" type="button" :disabled="!!busy" data-booking-action="accept" @click="runAction('accept')">{{ busy === 'accept' ? 'Accepting…' : actions.accept.label }}</button>
                  <button class="button" type="button" :disabled="!!busy" data-booking-action="decline" @click="runAction('decline')">{{ busy === 'decline' ? 'Declining…' : actions.decline.label }}</button>
                </div>
              </template>
              <p v-else-if="step.deadline" class="booking-status-step-time booking-status-deadline">Offer deadline: <time class="num" :datetime="step.deadline">{{ sgDateTime(step.deadline) }} SGT</time></p>
            </li>
          </ol>
          <p v-else class="muted">No dated booking steps are available for this record.</p>
        </section>

        <section v-if="revokeAction" ref="revokeRegion" class="booking-status-manage" aria-label="Manage this booking" @keydown.esc="confirming && changeConfirmation()">
          <div v-if="confirming" class="booking-status-confirm" role="group" aria-labelledby="booking-confirm-title">
            <h3 id="booking-confirm-title">{{ actions[confirming].label }}?</h3>
            <p>{{ confirmations[confirming].consequence }}</p>
            <div class="button-row">
              <button ref="keepButton" class="button" type="button" :disabled="!!busy" @click="changeConfirmation()">{{ confirmations[confirming].keep }}</button>
              <button class="button button--danger" type="button" :disabled="!!busy" :data-booking-action="confirming" @click="runAction(confirming)">
                {{ busy ? 'Saving…' : actions[confirming].label }}
              </button>
            </div>
          </div>
          <button v-else ref="revokeButton" class="button" type="button" :data-booking-action="`open-${revokeAction}`" :disabled="!!busy" @click="changeConfirmation(revokeAction)">
            {{ actions[revokeAction].label }}
          </button>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.booking-status-page { max-width: 64rem; }
.booking-status-page h1 { margin: .15rem 0 1.2rem; width: fit-content; }
.booking-status-back, .booking-status-link { display: inline-flex; align-items: center; gap: .45rem; min-height: 44px; width: fit-content; }
.booking-status-link { font-weight: 650; }
.booking-status-layout { display: grid; gap: 1rem; align-items: start; max-width: 39rem; }
.booking-status-layout--ticket { max-width: none; }
.booking-status-ticket, .booking-status-record { min-width: 0; overflow-wrap: anywhere; }
.booking-status-ticket { padding: .85rem 1rem; }
.booking-status-ticket h2 { margin-block-end: .65rem; }
.booking-status-fact { display: flex; align-items: flex-start; gap: .48rem; margin-block-start: .25rem; line-height: 1.35; }
.booking-status-fact svg { margin-top: .08em; color: var(--muted); }
.booking-status-ticket-links { display: flex; flex-wrap: wrap; gap: 0 .9rem; margin-top: .65rem; border-top: 1px dashed var(--line); }
.booking-status-current { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .65rem; padding: .85rem 1rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--rail); }
.booking-status-current[data-tone='waiting'] { background: var(--warning-bg); color: var(--warning-ink); }
.booking-status-current[data-tone='closed'] { background: var(--danger-bg); color: var(--danger-ink); }
.booking-status-current[data-tone='confirmed'] { color: var(--action); }
.booking-status-current > svg { margin-top: .22em; }
.booking-status-current h2 { font-weight: 800; }
.booking-status-current p { margin-top: .28rem; line-height: 1.34; }
.booking-status-empty-action { margin-top: .7rem; }
.booking-status-offer-jump { display: none; }
@media (max-width: 760px) and (max-height: 720px) {
  .booking-status-offer-jump { display: inline-flex; padding-inline: .38rem; margin-inline-start: -.38rem; color: inherit; text-decoration: underline; }
}
.booking-status-flash { margin-top: .65rem; }
.booking-status-flash[role='status'] { color: var(--action); font-weight: 650; }
.booking-status-history { margin-top: 1.25rem; }
.booking-status-history-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: .15rem .65rem; padding-bottom: .55rem; border-bottom: 1px solid var(--line); }
.booking-status-history > p { margin-top: .6rem; }
.booking-status-spine { list-style: none; margin: .25rem 0 0; padding: 0; }
.booking-status-step { --marker: .61rem; --centre: .46rem; position: relative; padding: .62rem 0 .62rem 1.55rem; }
.booking-status-step::before { position: absolute; z-index: 1; inset: 1rem auto auto calc(var(--centre) - var(--marker) / 2); width: var(--marker); height: var(--marker); border: 1px solid var(--action); border-radius: 50%; background: var(--action); content: ''; }
.booking-status-step:not(:last-child)::after { position: absolute; inset: 1rem auto -1rem var(--centre); width: 1px; background: var(--control-line); content: ''; }
.booking-status-step[data-waiting]::before { background: var(--canvas); }
.booking-status-step[data-live]::before { background: var(--warning-bg); border: 2px solid var(--warning-ink); }
.booking-status-step-line { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: .15rem .75rem; }
.booking-status-step-line h3, .booking-status-confirm h3 { font-size: 1rem; }
.booking-status-step-time { color: var(--muted); }
.booking-status-deadline { margin-top: .28rem; }
.booking-status-offer-actions { margin-top: .6rem; }
.booking-status-manage { margin-top: .55rem; padding-top: .85rem; border-top: 1px solid var(--line); }
.booking-status-confirm p { margin-block: .35rem .65rem; }
@media (min-width: 1050px) {
  .booking-status-layout--ticket { grid-template-columns: minmax(15rem, .72fr) minmax(0, 1.28fr); gap: 1.5rem; }
}
@media (max-width: 420px) {
  .booking-status-page { padding-top: .25rem; }
  .booking-status-page h1 { margin-bottom: .8rem; }
  .booking-status-layout { gap: .8rem; }
  .booking-status-ticket, .booking-status-current { padding: .7rem .72rem; }
  .booking-status-ticket h2 { margin-block-end: .4rem; }
  .booking-status-ticket-links { margin-top: .4rem; }
  .booking-status-ticket:has(.booking-status-ticket-links) { padding-bottom: 0; }
  .booking-status-history { margin-top: 1rem; }
  .booking-status-step { padding-inline-start: 1.35rem; }
}
@media (max-width: 350px) {
  .booking-status-step-line { display: grid; }
  .booking-status-offer-actions > .button, .booking-status-confirm .button { flex: 1 1 auto; }
}
</style>
