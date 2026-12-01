<script setup lang="ts">
import { computed } from 'vue'
import { Check, ChevronDown, ChevronRight, CircleAlert, Clock3, History, MapPin, Ticket } from 'lucide-vue-next'
import { sgDate, sgTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { myBookings, type BookingRow } from './bookings'
import { calendarDateKey, eventPath } from './schedule'

const demo = useDemoStore()
const bookings = computed(() => myBookings(demo.data, demo.person.id, demo.now))
const offers = computed(() => bookings.value.pending.filter(({ status }) => status === 'offered').length)
function jumpToPending() {
  const heading = document.getElementById('bookings-pending-heading')
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}
const year = computed(() => calendarDateKey(demo.now).slice(0, 4))
const sections = computed(() => [
  { id: 'confirmed', heading: 'Confirmed bookings', items: bookings.value.confirmed },
  { id: 'pending', heading: 'Not booked yet', items: bookings.value.pending },
  ...(bookings.value.closed.length ? [{ id: 'closed', heading: 'Past and closed bookings', items: bookings.value.closed }] : []),
])
const status = {
  confirmed: { label: 'Confirmed', icon: Check, tone: 'status--success' },
  requested: { label: 'Request pending', icon: Clock3, tone: 'status--warning' },
  waitlisted: { label: 'Waitlisted', icon: Clock3, tone: 'status--warning' },
  offered: { label: 'Seat offered', icon: Ticket, tone: 'status--warning' },
  'event-cancelled': { label: 'Event cancelled', icon: CircleAlert, tone: 'status--error' },
  cancelled: { label: 'Booking cancelled', icon: CircleAlert, tone: 'status--error' },
  'not-booked': { label: 'Not booked', icon: History, tone: '' },
  ended: { label: 'Session ended', icon: History, tone: '' },
  'request-closed': { label: 'Request not confirmed', icon: History, tone: '' },
  'waitlist-closed': { label: 'Waitlist closed', icon: History, tone: '' },
  'offer-expired': { label: 'Offer expired', icon: History, tone: '' },
} satisfies Record<BookingRow['status'], { label: string; icon: typeof Ticket; tone: string }>

function dateLabel(at: string) {
  const eventYear = calendarDateKey(at).slice(0, 4)
  return `${sgDate(at)}${eventYear === year.value ? '' : ` ${eventYear}`}`
}
</script>

<template>
  <section class="bookings" aria-labelledby="my-bookings-heading">
    <header class="bookings-heading">
      <h2 id="my-bookings-heading">My bookings</h2>
      <p v-if="bookings.confirmed.length || bookings.pending.length || bookings.closed.length" class="muted">Singapore time (SGT)</p>
    </header>
    <div v-if="bookings.pending.length" class="bookings-pending-jump">
      <button class="button" type="button" @click="jumpToPending">
        <ChevronDown aria-hidden="true" />
        {{ offers ? `Review seat ${offers === 1 ? 'offer' : 'offers'} (${offers})` : `View pending bookings (${bookings.pending.length})` }}
      </button>
    </div>

    <component :is="group.id === 'closed' ? 'details' : 'section'" v-for="group in sections" :key="group.id"
      :class="['bookings-group', `bookings-group--${group.id}`]" :data-bookings-group="group.id"
      :aria-labelledby="group.id === 'closed' ? undefined : `bookings-${group.id}-heading`">
      <summary v-if="group.id === 'closed'">{{ group.heading }} ({{ group.items.length }})</summary>
      <h3 v-else :id="`bookings-${group.id}-heading`" :tabindex="group.id === 'pending' ? -1 : undefined">{{ group.heading }}</h3>

      <p v-if="group.id === 'pending' && group.items.length" class="bookings-note muted">Requests, waitlist entries and offers do not reserve a place.</p>
      <div v-if="!group.items.length && group.id === 'confirmed'" class="empty bookings-empty">
        <p><strong>No confirmed bookings yet.</strong></p>
        <p class="muted">Your reserved places will appear here. Saved events stay in your calendar.</p>
        <RouterLink v-if="!bookings.pending.length" to="/discover" class="button">Discover events</RouterLink>
      </div>
      <p v-else-if="!group.items.length" class="bookings-note muted">No pending requests, waitlist entries or offers.</p>

      <ul v-else class="bookings-list" role="list">
        <li v-for="item in group.items" :key="item.event.id" :data-event-id="item.event.id" :data-booking-status="item.status">
          <RouterLink :to="`${eventPath(item.event.id)}/status?from=bookings`" class="booking-link">
            <span class="booking-event">
              <strong class="booking-title">{{ item.event.title }}</strong>
              <span class="booking-date muted num">
                <time :datetime="item.event.startAt">{{ dateLabel(item.event.startAt) }}, {{ sgTime(item.event.startAt) }}</time> –
                <time :datetime="item.event.endAt"><template v-if="calendarDateKey(item.event.startAt) !== calendarDateKey(item.event.endAt)">{{ dateLabel(item.event.endAt) }}, </template>{{ sgTime(item.event.endAt) }}</time>
              </span>
              <span class="booking-venue muted"><MapPin aria-hidden="true" />{{ item.event.venue }}</span>
            </span>
            <span class="booking-state">
              <span :class="['status', status[item.status].tone]"><component :is="status[item.status].icon" aria-hidden="true" />{{ status[item.status].label }}</span>
              <span v-if="item.deadline" class="booking-deadline num">Accept by <time :datetime="item.deadline">{{ dateLabel(item.deadline) }}, {{ sgTime(item.deadline) }} SGT</time></span>
            </span>
            <ChevronRight class="booking-arrow" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </component>
  </section>
</template>

<style scoped>
.bookings { display:grid; gap:1.2rem; padding:clamp(.75rem,2.5vw,1.25rem); border-top:1px solid var(--line); }
.bookings-heading { display:flex; align-items:baseline; flex-wrap:wrap; justify-content:space-between; gap:.25rem 1rem; }
.bookings-group > h3 { margin-bottom:.35rem; scroll-margin-block-start:1rem; }
.bookings-pending-jump { margin-block:-.75rem -.35rem; }
.bookings-pending-jump .button { color:var(--action); }
.bookings-note:has(+ .bookings-list) { margin-bottom:.6rem; }
.bookings-empty { padding:.8rem 1rem; }
.bookings-empty > * + * { margin-block-start:.3rem; }
.bookings-empty > .button { margin-block-start:.7rem; }
.bookings-list { list-style:none; margin:0; padding:0; border-block:1px solid var(--line); }
.bookings-list li + li { border-top:1px solid var(--line); }
.booking-link { display:grid; grid-template-areas:'event state arrow'; grid-template-columns:minmax(0,1fr) minmax(9rem,max-content) auto; align-items:center; gap:.45rem 1rem; min-height:44px; padding:.65rem .45rem; color:var(--ink); line-height:1.3; text-decoration:none; overflow-wrap:anywhere; }
.booking-link:hover { background:var(--rail); }
.booking-link:focus-visible { outline-offset:-3px; }
.booking-event { grid-area:event; display:grid; gap:.15rem; }
.booking-title { width:fit-content; color:var(--action); text-decoration:underline; text-underline-offset:.16em; }
.booking-venue { display:flex; align-items:start; gap:.28rem; }
.booking-venue svg { width:1em; height:1em; margin-block-start:.15em; }
.booking-state { grid-area:state; display:grid; gap:.3rem; }
.booking-deadline { max-width:18ch; color:var(--warning-ink); }
.booking-arrow { grid-area:arrow; color:var(--action); }
.bookings-group--closed > summary { width:fit-content; min-height:44px; padding:.65rem .2rem .65rem 0; color:var(--action); font-weight:650; cursor:pointer; }
@container (max-width:31rem) {
  .booking-link { grid-template-areas:'event arrow' 'state arrow'; grid-template-columns:minmax(0,1fr) auto; }
  .booking-state { display:flex; align-items:baseline; flex-wrap:wrap; gap:.35rem .55rem; }
  .booking-deadline { max-width:none; }
}
</style>
