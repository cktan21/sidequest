<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Bookmark, Clock3, Link2, MapPin } from 'lucide-vue-next'
import { useDemoStore } from '@/store/demo'
import { mediaUrl } from '@/domain/time'
import ExpandableImage from '@/components/ExpandableImage.vue'
import BookingPanel from '../booking/BookingPanel.vue'
import InviteButton from '../friends/InviteButton.vue'
import EventStrip from './EventStrip.vue'
import PosterImage from './PosterImage.vue'
import { isUpcoming } from './discovery'

const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const event = computed(() => demo.data.events.find(candidate => candidate.id === route.params.id && candidate.status !== 'draft'))
const host = computed(() => demo.data.organisers.find(candidate => candidate.id === event.value?.organiserId))
const hostName = computed(() => host.value?.name || 'Student organiser')
const fromHost = computed(() => typeof route.query.host === 'string' && route.query.host === event.value?.organiserId && !!host.value)
const backTarget = computed(() => fromHost.value ? `/hosts/${host.value!.id}` : '/discover')
const backLabel = computed(() => fromHost.value ? `Back to ${hostName.value}` : 'Back to Discover')
const upcoming = computed(() => Boolean(event.value && isUpcoming(event.value, demo.now)))
const saved = computed(() => demo.data.saves.some(save => save.personId === demo.person.id && save.eventId === event.value?.id))
const saving = ref(false)
const sharing = ref(false)
const feedback = ref('')
const error = ref('')
const copyField = ref<HTMLInputElement | null>(null)
const title = ref<HTMLElement | null>(null)
const manualLink = ref('')

watch(title, element => {
  if (window.history.state?.sidequestFromDiscover || window.history.state?.sidequestFromHost) element?.focus({ preventScroll: true })
})

watch([() => route.params.id, () => demo.person.id], () => {
  feedback.value = ''
  error.value = ''
  manualLink.value = ''
})

function backToSource(click: MouseEvent) {
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return
  const state = window.history.state
  const expectedSource = fromHost.value ? state?.sidequestFromHost : state?.sidequestFromDiscover
  if (expectedSource && typeof state.back === 'string' && state.back.split(/[?#]/)[0] === backTarget.value) {
    click.preventDefault()
    router.back()
  }
}

async function toggleSave() {
  const selected = event.value
  if (!selected || saving.value) return
  const personId = demo.person.id
  const shouldSave = !saved.value
  const at = demo.now
  saving.value = true
  feedback.value = ''
  error.value = ''
  try {
    await demo.write(draft => {
      if (shouldSave) {
        const latest = draft.events.find(candidate => candidate.id === selected.id)
        if (!latest || !isUpcoming(latest, at)) throw new Error('This event is no longer open to save.')
        if (!draft.saves.some(save => save.personId === personId && save.eventId === selected.id)) {
          draft.saves.push({ personId, eventId: selected.id, at })
        }
      } else {
        draft.saves = draft.saves.filter(save => save.personId !== personId || save.eventId !== selected.id)
      }
    })
    if (event.value?.id === selected.id && demo.person.id === personId) {
      feedback.value = shouldSave ? 'Saved for later. This does not reserve a place.' : 'Removed from saved events. Any booking is unchanged.'
    }
  } catch (cause) {
    error.value = cause instanceof Error && cause.message === 'This event is no longer open to save.' ? cause.message : 'Could not update your saved events. Try again.'
  } finally {
    saving.value = false
  }
}

async function shareEvent() {
  const selected = event.value
  if (!selected || sharing.value) return
  const href = new URL(router.resolve(`/events/${encodeURIComponent(selected.id)}`).href, window.location.href).href
  sharing.value = true
  feedback.value = ''
  error.value = ''
  manualLink.value = ''
  try {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: selected.title, url: href })
        return
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(href)
      feedback.value = 'Event link copied.'
    } catch {
      manualLink.value = href
      await nextTick()
      copyField.value?.focus()
      copyField.value?.select()
    }
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <section class="sq-page event-page" aria-labelledby="event-title">
    <RouterLink :to="backTarget" custom v-slot="{ href, navigate }">
      <a class="event-back" :href="href" @click="backToSource($event); !$event.defaultPrevented && navigate($event)">
        <ArrowLeft :size="17" aria-hidden="true" /> {{ backLabel }}
      </a>
    </RouterLink>

    <div v-if="!event" class="empty event-empty">
      <h1 id="event-title" class="page-heading">Event not found</h1>
      <p>This event may not be published, or the link may be out of date.</p>
      <RouterLink class="button button--primary" to="/discover">Browse upcoming events</RouterLink>
    </div>

    <div v-else class="event-layout" :data-event-id="event.id">
      <div class="event-ticket">
        <div v-if="event.status === 'cancelled'" class="notice event-cancel" role="status">
          <strong>Event cancelled</strong>
          <p>{{ event.cancelReason || 'This event is no longer taking place.' }}</p>
        </div>
        <header class="event-header">
          <div>
            <h1 id="event-title" ref="title" class="page-heading" tabindex="-1">{{ event.title }}</h1>
            <p v-if="event.summary" class="lead event-header__summary">{{ event.summary }}</p>
          </div>
          <ExpandableImage v-if="event.poster" :src="mediaUrl(event.poster)" :alt="event.posterAlt" :title="`${event.title} poster`" class="event-thumbnail">
            <PosterImage :event="event" thumbnail class="event-thumbnail__art" />
          </ExpandableImage>
        </header>
        <EventStrip :event="event" :host="hostName" />
        <div class="event-arrival">
          <p v-if="event.meetingPoint"><MapPin :size="17" aria-hidden="true" /><span><strong>Meet at:</strong> {{ event.meetingPoint }}</span></p>
          <p v-if="event.firstMinutes"><Clock3 :size="17" aria-hidden="true" /><span><strong>When you arrive:</strong> {{ event.firstMinutes }}</span></p>
        </div>
        <details v-if="event.meetingPoint || event.firstMinutes" class="event-arrival-short">
          <summary>Where to meet and what to expect</summary>
          <div class="event-arrival-short__notes">
            <p v-if="event.meetingPoint"><strong>Meet at:</strong> {{ event.meetingPoint }}</p>
            <p v-if="event.firstMinutes"><strong>When you arrive:</strong> {{ event.firstMinutes }}</p>
          </div>
        </details>
      </div>

      <section class="event-booking" aria-label="Booking and sharing">
        <BookingPanel :key="event.id" :event="event" />
        <div class="event-other-actions" role="group" aria-label="Save, invite or share without booking">
          <button v-if="saved || upcoming" type="button" class="button button--quiet" :aria-pressed="saved" :disabled="saving" @click="toggleSave">
            <Bookmark :size="17" aria-hidden="true" :fill="saved ? 'currentColor' : 'none'" />{{ saved ? 'Saved' : 'Save for later' }}
          </button>
          <InviteButton v-if="upcoming" :event="event" />
          <button type="button" class="button button--quiet" :disabled="sharing" @click="shareEvent"><Link2 :size="17" aria-hidden="true" /> Share link</button>
        </div>
        <p v-if="feedback" class="event-feedback" role="status">{{ feedback }}</p>
        <p v-if="error" class="notice" role="alert">{{ error }}</p>
        <label v-if="manualLink" class="field event-share-field">Copy this event link
          <input ref="copyField" :value="manualLink" readonly />
        </label>
      </section>

      <div class="event-details">
        <section aria-labelledby="event-about">
          <h2 id="event-about">What you’ll do</h2>
          <p v-if="event.summary && event.description && event.summary !== event.description" class="event-summary-compact">{{ event.summary }}</p>
          <p class="event-prose">{{ event.description || event.summary || 'The host has not added an activity description.' }}</p>
        </section>
        <section aria-labelledby="event-before">
          <h2 id="event-before">Before you go</h2>
          <dl class="event-details__facts">
            <div><dt>Who can join</dt><dd>{{ event.eligibility || 'Check eligibility with the host.' }}</dd></div>
            <div><dt>Experience</dt><dd>{{ event.beginnerFriendly ? 'Beginner-friendly. You can join as a first-time participant if you meet the eligibility above.' : 'Check the host’s preparation and eligibility notes before booking.' }}</dd></div>
            <div><dt>What to bring</dt><dd>{{ event.preparation || 'No preparation details provided. Check with the host if you’re unsure.' }}</dd></div>
            <div><dt>Language</dt><dd>{{ event.language || 'Ask the host about the language used.' }}</dd></div>
            <div><dt>Accessibility</dt><dd>{{ event.accessibility || 'Accessibility details are not listed. Ask the host before booking.' }}</dd></div>
            <div><dt>How booking works</dt><dd>{{ event.screening ? 'Request a place. The organiser reviews your request before a spot is confirmed.' : 'Reserve a confirmed place if you’re eligible and a spot is available. If full, you can join the waitlist.' }} If your plans change, release your spot in SideQuest.</dd></div>
            <div v-if="event.serviceStatus !== 'not-applicable'"><dt>Community service hours</dt><dd>{{ event.serviceStatus === 'illustrative-approved' ? 'Illustrative approval for this demo only. A SideQuest attendance record is not official service accreditation.' : 'No approved service hours are advertised for this event.' }}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.event-page, .event-layout, .event-header > div, .event-booking, .event-details { min-width: 0; }
.event-back { display: inline-flex; align-items: center; gap: .45rem; min-height: 2.75rem; color: var(--action); text-underline-offset: .18em; }
.event-layout { display: grid; gap: .85rem; grid-template-columns: minmax(0, 1fr); grid-template-areas: 'ticket' 'booking' 'details'; }
.event-ticket { grid-area: ticket; }
.event-header { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: .65rem; margin: 0 0 .65rem; }
.event-header h1 { margin: 0 0 .28rem; line-height: 1.01; text-wrap: balance; overflow-wrap: anywhere; }
.event-header p { margin: 0; max-width: 59ch; }
.event-thumbnail { width: clamp(2.85rem, 12vw, 5.1rem); aspect-ratio: 4 / 5; border: 1px solid var(--line); border-radius: calc(var(--radius) / 2); }
.event-thumbnail__art { width: 100%; height: 100%; }
.event-arrival { display: grid; gap: .35rem; padding: .55rem 0 0; }
.event-arrival p { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: .45rem; margin: 0; line-height: 1.4; }
.event-arrival p svg { color: var(--muted); margin-top: .09rem; }
.event-arrival-short { display: none; }
.event-arrival-short summary { min-height: 2.75rem; padding-block: .62rem; color: var(--action); cursor: pointer; font-weight: 650; }
.event-arrival-short__notes { display: grid; gap: .5rem; padding-bottom: .45rem; }
.event-booking { grid-area: booking; }
.event-other-actions { display: flex; flex-wrap: wrap; gap: .15rem .35rem; align-items: center; margin-top: .4rem; }
.event-other-actions .button { padding-inline: .55rem; }
.event-feedback { margin: .35rem 0; color: var(--action); }
.event-share-field { margin-block: .5rem; }
.event-share-field input { min-height: 2.75rem; width: 100%; }
.event-details { grid-area: details; }
.event-summary-compact { display: none; }
.event-details section { border-top: 1px solid var(--line); padding-block: 1rem; }
.event-details h2 { margin: 0 0 .4rem; font: 700 clamp(1.45rem, 4vw, 1.85rem)/1.05 var(--font-display); }
.event-details p { max-width: 65ch; margin-block: .25rem .5rem; }
.event-prose, .event-details__facts dd { white-space: pre-line; overflow-wrap: anywhere; }
.event-details__facts { display: grid; gap: .5rem; margin: 0; }
.event-details__facts div { display: grid; gap: .1rem; grid-template-columns: minmax(0, 1fr); }
.event-details__facts dt { font-weight: 650; }
.event-details__facts dd { margin: 0; }
.event-cancel { margin: 0 0 .6rem; background: var(--danger-bg); color: var(--danger-ink); }
.event-cancel p { margin: .15rem 0 0; }
.event-empty { margin-top: .55rem; }
@media (max-width: 420px) {
  .event-header h1 { font-size: clamp(2rem, 9vw, 2.45rem); }
  .event-header .lead { font-size: 1rem; line-height: 1.28; }
  .event-booking :deep(.booking-panel) { gap: .62rem; line-height: 1.29; }
  .event-booking :deep(.booking-facts) { gap: .32rem; font-size: .95rem; }
  .event-booking :deep(.booking-facts > div) { grid-template-columns: 5.1rem minmax(0, 1fr); gap: .45rem; }
}
@media (max-width: 500px) and (max-height: 720px) {
  .event-page { padding-top: 0; }
  .event-layout { gap: .35rem; }
  .event-header { margin-bottom: .38rem; }
  .event-header h1 { font-size: 2rem; margin-bottom: .15rem; }
  .event-header .lead { font-size: .95rem; line-height: 1.2; }
  .event-ticket :deep(.event-strip) { padding-block: .38rem; row-gap: .25rem; }
  .event-booking :deep(.booking-panel) { padding: .62rem .75rem; gap: .44rem; }
  .event-booking :deep(.booking-panel h2) { font-size: 1.35rem; }
  .event-booking :deep(.booking-facts > div) { grid-template-columns: 4.65rem minmax(0, 1fr); }
}
@media (max-width: 500px) and (max-height: 720px), (min-width: 761px) and (max-width: 829px) {
  .event-arrival { display: none; }
  .event-arrival-short { display: block; }
}
@media (min-width: 761px) and (max-width: 829px) {
  .event-booking :deep(.booking-panel) { gap: .75rem; }
}
@media (max-width: 350px) and (max-height: 620px) {
  .event-header { display: block; margin-bottom: .2rem; }
  .event-header__summary, .event-thumbnail { display: none; }
  .event-summary-compact { display: block; }
  .event-ticket :deep(.event-strip) { padding-block: .25rem; row-gap: .16rem; }
  .event-booking :deep(.booking-panel) { padding: .55rem .65rem; gap: .25rem; }
  .event-booking :deep(.booking-panel:has(.booking-reserve) > h2) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .event-booking :deep(.booking-facts) { grid-template-columns: minmax(0, 1fr) auto; gap: .28rem .55rem; }
  .event-booking :deep(.booking-facts > div) { display: block; }
  .event-booking :deep(.booking-facts > div:first-child) { grid-column: 1 / -1; }
  .event-booking :deep(.booking-facts :is(dt, dd)) { display: inline; }
  .event-booking :deep(.booking-facts dt) { margin-inline-end: .35rem; }
}
@media (min-width: 830px) {
  .event-back { margin-bottom: .35rem; }
  .event-layout { gap: 1.2rem clamp(1rem, 3vw, 2.3rem); grid-template-columns: minmax(0, 1.45fr) minmax(17rem, 1fr); grid-template-areas: 'ticket booking' 'details booking'; }
  .event-booking { align-self: start; }
  .event-header { margin-bottom: .8rem; }
  .event-arrival { padding-top: .8rem; gap: .55rem; }
  .event-details__facts div { grid-template-columns: minmax(6.25rem, 25%) minmax(0, 1fr); gap: .75rem; }
}
</style>
