<script setup lang="ts">
import { computed, ref } from 'vue'
import { Award, Check, ChevronDown, History, LockKeyhole, Ticket } from 'lucide-vue-next'
import { sgDate } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import PatchEmblem from './PatchEmblem.vue'
import { attendanceHistory, categoryBreakdown, firstTwoProgress, FIRST_TWO_TARGET, patches, patchRarityLabel, repeatAttendance, seasonAt, SEASON_LIMIT, seasonScore, setFirstTwoGoal, showcasePatches, streaks, verifiedAttendance } from './selectors'

const demo = useDemoStore()
const records = computed(() => verifiedAttendance(demo.data, demo.person.id, demo.now))
const categories = computed(() => categoryBreakdown(records.value))
const repeats = computed(() => repeatAttendance(records.value))
const runs = computed(() => streaks(records.value, demo.now))
const season = computed(() => seasonAt(demo.now))
const points = computed(() => seasonScore(demo.data, demo.person.id, season.value, demo.now))
const collection = computed(() => showcasePatches(patches(demo.data, demo.person.id, demo.now)).sort((a, b) => Number(b.earned) - Number(a.earned)))
const earned = computed(() => collection.value.filter((patch) => patch.earned).length)
const editionEvents = computed(() => new Map(demo.data.events.filter(({ status }) => status === 'published').map((event) => [event.id, event])))
const editionState = (eventId: string) => {
  const event = editionEvents.value.get(eventId)
  if (!event) return 'Edition unavailable'
  return Date.parse(event.endAt) <= Date.parse(demo.now) ? 'Past edition' : 'Event edition'
}
const goal = computed(() => demo.data.goals.find((entry) => entry.personId === demo.person.id && entry.active))
const goalProgress = computed(() => goal.value ? firstTwoProgress(records.value, goal.value) : 0)
const busy = ref(false)
const error = ref('')
const feedback = ref('')

const statusLabels = { confirmed: 'Attendance confirmed', pending: 'Awaiting confirmation', corrected: 'Attendance corrected' }
const timeline = computed(() => attendanceHistory(demo.data, demo.person.id, demo.now).reverse().map((record) => ({
  record,
  event: demo.data.events.find((event) => event.id === record.eventId),
  host: demo.data.organisers.find((host) => host.id === record.organiserId)?.name,
  journal: demo.data.journals.some((entry) => entry.ownerId === demo.person.id && entry.eventId === record.eventId),
  reason: record.status === 'corrected' ? [...record.audit].reverse().find((entry) => entry.status === 'corrected')?.reason : undefined,
})))

async function updateGoal(active: boolean) {
  if (busy.value) return
  const personId = demo.person.id
  const now = demo.now
  busy.value = true
  error.value = ''
  feedback.value = ''
  try {
    await demo.write((draft) => setFirstTwoGoal(draft, personId, active, now))
    feedback.value = active ? 'First Two is now your goal.' : 'Goal removed. Your attendance and patches are unchanged.'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Your goal was not saved. Try again.'
  } finally { busy.value = false }
}

async function changePatchSharing(event: Event) {
  if (busy.value) return
  const input = event.currentTarget as HTMLInputElement
  const enabled = input.checked
  const personId = demo.person.id
  busy.value = true
  error.value = ''
  feedback.value = ''
  try {
    await demo.write((draft) => {
      const person = draft.people.find((entry) => entry.id === personId)
      if (!person) throw new Error('This profile is no longer available.')
      person.preferences.sharePatches = enabled
    })
    feedback.value = enabled ? 'Friends can now see earned patches.' : 'Your patches are private.'
  } catch (cause) {
    input.checked = demo.person.preferences.sharePatches
    error.value = cause instanceof Error ? cause.message : 'Your sharing choice was not saved. Try again.'
  } finally { busy.value = false }
}
</script>

<template>
  <section class="sq-page stack" aria-labelledby="activity-title">
    <header class="page-heading">
      <h1 id="activity-title">My Activity</h1>
      <p class="lead">Your attendance, goals and event history. Only organiser-confirmed attendance counts toward progress.</p>
    </header>

    <section class="passport panel" aria-labelledby="passport-title">
      <div class="passport-record">
        <h2 id="passport-title"><Ticket aria-hidden="true" /> Your attendance record</h2>
        <p class="muted record-date">As of {{ sgDate(demo.now) }} · Singapore time</p>
        <dl class="attendance-facts">
          <div><dt>Verified events</dt><dd>{{ records.length }}</dd></div>
          <div><dt>Return visits to an organiser</dt><dd>{{ repeats }}</dd></div>
          <div><dt>Current weekly streak</dt><dd>{{ runs.current }} {{ runs.current === 1 ? 'week' : 'weeks' }}</dd></div>
          <div><dt>Best weekly streak</dt><dd>{{ runs.best }} {{ runs.best === 1 ? 'week' : 'weeks' }}</dd></div>
          <div v-if="season.number > 0"><dt>Season {{ season.number }} points</dt><dd>{{ points }} / {{ SEASON_LIMIT }}</dd></div>
        </dl>
        <p class="muted record-guide" v-if="!runs.current && runs.best">Your best run is still on record. Attend again whenever it fits.</p>
        <p class="muted record-guide" v-else>A week counts after one confirmed event. The current week stays open until Monday.</p>
        <div class="stub-links">
          <RouterLink v-if="records.length && !runs.current" to="/discover" class="text-link">Find an event that fits</RouterLink>
          <RouterLink to="/challenges" class="text-link">See season boards and rules</RouterLink>
          <RouterLink to="/profile" class="text-link">Go to My Profile</RouterLink>
        </div>
      </div>
      <div class="passport-categories">
        <h3>Events by category</h3>
        <dl class="category-facts">
          <div v-for="item in categories" :key="item.category"><dt>{{ item.category }}</dt><dd>{{ item.count }}</dd></div>
        </dl>
      </div>
    </section>

    <div class="activity-columns">
      <section class="activity-timeline" aria-labelledby="timeline-title">
        <div class="section-head">
          <h2 id="timeline-title"><History aria-hidden="true" /> Event timeline</h2>
          <p class="muted">A record of check-ins, confirmations and corrections.</p>
        </div>
        <div v-if="!timeline.length" class="empty">
          <Ticket :size="24" aria-hidden="true" />
          <p>No attendance records yet. Find something you’d like to try.</p>
          <RouterLink class="button button--primary" to="/discover">Explore events</RouterLink>
        </div>
        <ol v-else class="timeline-list">
          <li v-for="item in timeline" :key="item.record.id" class="event-stub panel">
            <time :datetime="item.record.occurredAt" class="event-stub__date">{{ sgDate(item.record.occurredAt) }}</time>
            <div class="event-stub__main">
              <h3>{{ item.event?.title ?? 'Past campus event' }}</h3>
              <p class="muted">{{ item.record.category }}<template v-if="item.host"> · {{ item.host }}</template></p>
              <p :class="['status', { 'status--success': item.record.status === 'confirmed', 'status--warning': item.record.status === 'pending', 'status--error': item.record.status === 'corrected' }]">
                {{ statusLabels[item.record.status] }}
              </p>
              <p v-if="item.reason" class="muted correction">{{ item.reason }}</p>
              <div v-if="item.event" class="stub-links">
                <RouterLink :to="`/recap/${encodeURIComponent(item.record.eventId)}`" class="text-link">{{ item.record.status === 'confirmed' ? 'Event recap' : 'Attendance details' }}</RouterLink>
                <RouterLink v-if="item.journal || item.record.status === 'confirmed'" :to="{ path: '/journal', query: { event: item.record.eventId } }" class="text-link">{{ item.journal ? 'Open private journal' : 'Add a journal note' }}</RouterLink>
              </div>
            </div>
          </li>
        </ol>
      </section>

      <div class="activity-side stack">
        <section class="patch-section" aria-labelledby="patch-title">
          <div class="section-head">
            <h2 id="patch-title"><Award aria-hidden="true" /> Patch collection</h2>
            <p class="muted">{{ earned }} collected. Rarity describes the patch, not its value. Patches don’t change points or event access.</p>
          </div>
          <div class="patch-sheet panel" :class="{ 'motion-off': demo.person.preferences.reducedMotion }">
            <details v-for="patch in collection" :key="patch.id" class="patch" :class="{ 'patch--earned': patch.earned }">
              <summary>
                <PatchEmblem class="patch-pin" :patch="patch" :earned="patch.earned" />
                <span class="patch-name">
                  <strong>{{ patch.name }}</strong>
                  <small>{{ patchRarityLabel[patch.rarity] }} · {{ patch.earned ? (patch.kind === 'Creator credit' ? 'Credited' : 'Earned') : patch.editionEventId ? editionState(patch.editionEventId) : `${patch.progress} of ${patch.target} ${patch.unit}` }}</small>
                </span>
                <ChevronDown :size="16" class="patch-chevron" aria-hidden="true" />
              </summary>
              <p>{{ patch.criteria }}</p>
              <RouterLink v-if="patch.editionEventId && editionEvents.has(patch.editionEventId)" :to="`/events/${encodeURIComponent(patch.editionEventId)}`" class="text-link edition-link">View edition event</RouterLink>
            </details>
          </div>
          <label class="share-patches">
            <input type="checkbox" :checked="demo.person.preferences.sharePatches" :disabled="busy" @change="changePatchSharing" />
            <span>Share earned patches with friends</span>
          </label>
          <p class="muted share-note"><LockKeyhole aria-hidden="true" :size="15" /> This does not share your journal, attendance or stats.</p>
        </section>

        <section class="personal-goal panel" aria-labelledby="goal-title">
          <h2 id="goal-title">A goal of your own</h2>
          <p><strong>First Two</strong> · Attend two different events after starting this optional goal.</p>
          <template v-if="goal">
            <p class="goal-progress"><Check v-if="goalProgress === FIRST_TWO_TARGET" :size="18" aria-hidden="true" />{{ goalProgress === FIRST_TWO_TARGET ? 'Goal completed' : `${goalProgress} of ${FIRST_TWO_TARGET} events confirmed` }}</p>
            <div class="button-row">
              <RouterLink v-if="goalProgress < FIRST_TWO_TARGET" class="button button--primary" to="/discover">Find an event</RouterLink>
              <button type="button" class="button button--quiet" :disabled="busy" @click="updateGoal(false)">Remove goal</button>
            </div>
          </template>
          <button v-else class="button" type="button" :disabled="busy" @click="updateGoal(true)">Choose First Two</button>
        </section>
        <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
        <p v-if="feedback" class="muted" role="status">{{ feedback }}</p>

      </div>
    </div>
  </section>
</template>

<style scoped>
.passport { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); padding: 0; }
.passport-record, .passport-categories { padding: clamp(1rem, 3vw, 1.55rem); }
.passport h2, .section-head h2 { display: flex; gap: .55rem; align-items: center; margin-bottom: .3rem; }
.passport h2 svg, .section-head svg { width: 1.2rem; height: 1.2rem; color: var(--action); flex: none; }
.record-date, .section-head p { margin: 0; }
.passport-categories { background: var(--rail); border-inline-start: 1px dashed var(--control-line); border-radius: 0 var(--radius) var(--radius) 0; }
.passport-categories h3 { margin: 0 0 .35rem; }
.attendance-facts, .category-facts { margin-block: .6rem; }
.attendance-facts > div, .category-facts > div { display: flex; justify-content: space-between; gap: .8rem; padding: .37rem 0; border-bottom: 1px solid var(--line); }
.attendance-facts dd, .category-facts dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.record-guide { margin: .7rem 0 0; }
.text-link { display: inline-flex; align-items: center; min-height: 44px; font-weight: 650; }
.activity-columns { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); align-items: start; gap: clamp(1rem, 3vw, 2rem); }
.section-head { margin-bottom: .7rem; }
.timeline-list { list-style: none; padding: 0; margin: 0; display: grid; gap: .65rem; }
.event-stub { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); padding: 0; overflow: clip; }
.event-stub__date { align-self: stretch; padding: .85rem .65rem; border-inline-end: 1px dashed var(--control-line); font-weight: 740; background: var(--rail); line-height: 1.15; }
.event-stub__main { padding: .8rem .9rem .35rem; }
.event-stub__main h3, .event-stub__main p { margin: 0 0 .27rem; overflow-wrap: anywhere; }
.event-stub__main .status { width: fit-content; }
.event-stub__main .correction { margin-top: .4rem; }
.stub-links { display: flex; flex-wrap: wrap; column-gap: .85rem; }
.patch-sheet { padding: 0 .7rem; }
.patch:not(:last-child) { border-bottom: 1px solid var(--line); }
.patch summary { display: grid; grid-template-columns: auto minmax(0,1fr) 1rem; align-items: center; min-height: 70px; gap: .55rem; padding: .3rem .15rem; cursor: pointer; list-style: none; }
.patch summary::-webkit-details-marker { display: none; }
.patch summary:hover .patch-name strong { text-decoration: underline; }
.patch-name, .patch-name small { display: block; }
.patch-name small { color: var(--muted); }
.patch[open] .patch-chevron { transform: rotate(180deg); }
.patch p { margin: 0; padding: 0 .2rem .65rem 4.45rem; }
.edition-link { display:inline-flex; align-items:center; min-height:44px; margin-inline-start:4.45rem; }
.patch--earned[open] .patch-pin { animation: pin-reveal 180ms ease-out; }
@keyframes pin-reveal { from { transform: rotate(-6deg) scale(.93); } }
.motion-off .patch--earned[open] .patch-pin { animation: none; }
@media(prefers-reduced-motion: reduce) { .patch--earned[open] .patch-pin { animation: none; } }
.share-patches { display: flex; gap: .5rem; align-items: center; min-height: 44px; cursor: pointer; margin-top: .3rem; }
.share-patches input { accent-color: var(--action); min-width: 1rem; min-height: 1rem; }
.share-note { display: flex; align-items: start; gap: .45rem; margin: 0; }
.share-note svg { margin-top: .25rem; flex-shrink: 0; }
.personal-goal { padding: 1rem; }
.personal-goal p p { margin: .42rem 0 .7rem; }
.goal-progress { display: flex; gap: .38rem; align-items: center; color: var(--action); font-weight: 700; }
@media (max-width: 730px) { .activity-columns { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 520px) {
  .passport { grid-template-columns: minmax(0, 1fr); }
  .passport-categories { border-inline-start: 0; border-top: 1px dashed var(--control-line); border-radius: 0 0 var(--radius) var(--radius); }
  .event-stub { grid-template-columns: 4.5rem minmax(0, 1fr); }
  .event-stub__date { font-size: .93rem; }
}
</style>
