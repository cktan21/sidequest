<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bookmark, BookOpen, Check, CircleCheck, Clock3, Ticket } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import { sgDate, sgDateTime, sgWeek } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import EventStrip from '../discover/EventStrip.vue'
import PatchEmblem from './PatchEmblem.vue'
import { attendanceHistory, firstTwoProgress, FIRST_TWO_TARGET, patches, patchRarityLabel, rankedAttendance, seasonAt, showcasePatches, suggestNextEvent, verifiedAttendance } from './selectors'

const demo = useDemoStore()
const route = useRoute()
const error = ref('')
const feedback = ref('')
const saving = ref(false)
const eventId = computed(() => String(route.params.id ?? ''))
const event = computed(() => demo.data.events.find((entry) => entry.id === eventId.value))
const records = computed(() => verifiedAttendance(demo.data, demo.person.id, demo.now))
const confirmed = computed(() => records.value.find((record) => record.eventId === eventId.value))
const attendance = computed(() => confirmed.value ?? attendanceHistory(demo.data, demo.person.id, demo.now).find((record) => record.eventId === eventId.value))
const host = computed(() => demo.data.organisers.find((entry) => entry.id === attendance.value?.organiserId)?.name)
const correction = computed(() => attendance.value?.status === 'corrected' ? [...attendance.value.audit].reverse().find((entry) => entry.status === 'corrected')?.reason : undefined)
const scored = computed(() => Boolean(confirmed.value && seasonAt(confirmed.value.occurredAt).number > 0 && rankedAttendance(records.value).some((record) => record.eventId === eventId.value)))
const newPatches = computed(() => confirmed.value ? showcasePatches(patches(demo.data, demo.person.id, demo.now).filter((patch) => patch.earnedEventId === eventId.value)) : [])
const firstTwo = computed(() => {
  if (!confirmed.value) return
  const goal = demo.data.goals.find((entry) => entry.personId === demo.person.id && entry.active)
  if (!goal || Date.parse(confirmed.value.occurredAt) < Date.parse(goal.startedAt)) return
  return firstTwoProgress(records.value, goal)
})
const next = computed(() => confirmed.value && event.value ? suggestNextEvent(demo.data, demo.person, demo.now, event.value) : undefined)
const nextHost = computed(() => demo.data.organisers.find((entry) => entry.id === next.value?.organiserId)?.name ?? 'Student organiser')
const nextSaved = computed(() => demo.data.saves.some((entry) => entry.personId === demo.person.id && entry.eventId === next.value?.id))

watch([eventId, () => demo.person.id], () => { error.value = ''; feedback.value = '' })

async function toggleSave() {
  const nextEvent = next.value
  if (!nextEvent || saving.value) return
  const personId = demo.person.id
  const now = demo.now
  error.value = ''
  feedback.value = ''
  saving.value = true
  const shouldSave = !nextSaved.value
  try {
    await demo.write((draft) => {
      const index = draft.saves.findIndex((item) => item.personId === personId && item.eventId === nextEvent.id)
      if (!shouldSave) {
        if (index >= 0) draft.saves.splice(index, 1)
        return
      }
      const freshEvent = draft.events.find((item) => item.id === nextEvent.id)
      if (freshEvent?.status !== 'published' || Date.parse(freshEvent.startAt) <= Date.parse(now)) throw new Error('This event is no longer available to save.')
      if (index < 0) draft.saves.push({ personId, eventId: nextEvent.id, at: now })
    })
    feedback.value = shouldSave ? 'Saved to Calendar. This does not reserve a place.' : 'Removed from your saved events.'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'That change was not saved. Try again.'
  } finally { saving.value = false }
}
</script>

<template>
  <section class="sq-page stack recap" aria-labelledby="recap-title">
    <header class="page-heading">
      <h1 id="recap-title">Event recap</h1>
      <p class="lead">{{ event?.title ?? 'No event found for this recap.' }}</p>
    </header>

    <div v-if="!event || !attendance" class="empty stack">
      <p>{{ event ? 'This event has no attendance record for your current profile.' : 'The event may have been removed. Your other records are still in My Activity.' }}</p>
      <div class="button-row"><RouterLink class="button button--primary" to="/activity">Back to My Activity</RouterLink></div>
    </div>
    <template v-else>
      <section class="recap-ticket panel" aria-labelledby="receipt-title">
        <div class="receipt-data">
          <h2 id="receipt-title"><Ticket aria-hidden="true" /> Attendance record</h2>
          <dl class="receipt-facts">
            <div><dt>Event</dt><dd>{{ event.title }}</dd></div>
            <div><dt>When</dt><dd><time :datetime="attendance.occurredAt">{{ sgDateTime(attendance.occurredAt) }} SGT</time></dd></div>
            <div><dt>Category</dt><dd>{{ attendance.category }}</dd></div>
            <div v-if="host"><dt>Organiser</dt><dd>{{ host }}</dd></div>
          </dl>
        </div>
        <div class="receipt-status">
          <p v-if="confirmed" class="status status--success"><CircleCheck aria-hidden="true" /> Attendance confirmed</p>
          <p v-else-if="attendance.status === 'pending'" class="status status--warning"><Clock3 aria-hidden="true" /> Awaiting confirmation</p>
          <p v-else class="status status--error">Attendance corrected</p>
          <template v-if="confirmed">
            <p>Included in your verified event total.</p>
            <p v-if="scored">1 ranked point for the week of {{ sgDate(sgWeek(confirmed.occurredAt)) }}.</p>
            <p v-else-if="seasonAt(confirmed.occurredAt).number > 0">You reached the two-point cap that week. This event still counts toward your personal record.</p>
            <p v-else>This event was before Season 1, so it does not add a ranked point.</p>
            <p v-if="firstTwo !== undefined"><strong>First Two:</strong> {{ firstTwo }} of {{ FIRST_TWO_TARGET }} confirmed.</p>
          </template>
          <p v-else-if="attendance.status === 'pending'">Your organiser still needs to confirm this check-in. Pending attendance does not earn progress.</p>
          <template v-else><p>This record no longer counts toward activity or points.</p><p v-if="correction">{{ correction }}</p></template>
        </div>
      </section>

      <section v-if="newPatches.length" class="unlocks" aria-labelledby="unlocks-title">
        <h2 id="unlocks-title">Patches earned here</h2>
        <ul>
          <li v-for="patch in newPatches" :key="patch.id"><PatchEmblem :patch="patch" compact /><span>{{ patch.name }}<small>{{ patchRarityLabel[patch.rarity] }}</small></span></li>
        </ul>
      </section>

      <section v-if="confirmed" class="panel next-event" aria-labelledby="next-title">
        <h2 id="next-title">An event to try next</h2>
        <template v-if="next">
          <h3>{{ next.title }}</h3>
          <p v-if="next.summary" class="muted">{{ next.summary }}</p>
          <EventStrip :event="next" :host="nextHost" />
          <div class="button-row">
            <RouterLink class="button button--primary" :to="`/events/${encodeURIComponent(next.id)}`">{{ next.screening ? 'Review and request a place' : 'Review and reserve' }}</RouterLink>
            <button class="button" type="button" :disabled="saving" @click="toggleSave">
              <Check v-if="nextSaved" aria-hidden="true" /><Bookmark v-else aria-hidden="true" />
              {{ nextSaved ? 'Remove from saved' : 'Save for later' }}
            </button>
            <RouterLink class="button button--quiet" to="/activity">Done</RouterLink>
          </div>
          <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
          <p v-if="feedback" class="muted" role="status">{{ feedback }}</p>
        </template>
        <template v-else>
          <p class="muted">No available event fits your current preferences. You can browse on your own schedule.</p>
          <div class="button-row"><RouterLink class="button" to="/discover">Browse events</RouterLink><RouterLink class="button button--quiet" to="/activity">Done</RouterLink></div>
        </template>
      </section>

      <div class="button-row recap-foot">
        <RouterLink v-if="confirmed" class="button button--quiet" :to="{ path: '/journal', query: { event: event.id } }"><BookOpen aria-hidden="true" /> Write a private note</RouterLink>
        <RouterLink v-else class="button" to="/activity">Back to My Activity</RouterLink>
      </div>
    </template>
  </section>
</template>

<style scoped>
.recap { max-width: 59rem; }
.recap-ticket { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); padding: 0; }
.receipt-data, .receipt-status { padding: clamp(1rem, 3vw, 1.55rem); }
.receipt-data h2 { display: flex; align-items: center; gap: .55rem; }
.receipt-data h2 svg { width: 1.2rem; color: var(--action); }
.receipt-facts { margin-block: .65rem 0; }
.receipt-facts > div { display: grid; grid-template-columns: 5rem minmax(0, 1fr); gap: .45rem; padding: .36rem 0; border-bottom: 1px solid var(--line); }
.receipt-facts > div:last-child { border-bottom: 0; }
.receipt-facts dt { color: var(--muted); }
.receipt-facts dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
.receipt-status { background: var(--rail); border-inline-start: 1px dashed var(--control-line); border-radius: 0 var(--radius) var(--radius) 0; }
.receipt-status p + p { margin-top: .45rem; }
.unlocks ul { display: flex; flex-wrap: wrap; list-style: none; gap: .6rem; padding: 0; margin: .6rem 0 0; }
.unlocks li { display:flex; align-items:center; gap:.55rem; color:var(--ink); background:var(--paper); border:1px dashed var(--control-line); border-radius:var(--radius); padding:.45rem .65rem; font-weight:750; }
.unlocks li small { display:block; color:var(--muted); font-weight:550; line-height:1.2; }
.next-event { display: grid; gap: .68rem; }
.next-event .button-row { margin-top: .15rem; }
.recap-foot { margin-top: -.15rem; }
@media (max-width: 580px) {
  .recap-ticket { grid-template-columns: minmax(0, 1fr); }
  .receipt-status { border-inline-start: 0; border-top: 1px dashed var(--control-line); border-radius: 0 0 var(--radius) var(--radius); }
  .next-event .button--primary { width: 100%; }
}
</style>
