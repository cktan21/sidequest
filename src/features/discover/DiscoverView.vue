<script lang="ts">
interface BrowsePosition {
  filters: import('./discovery').Filters
  order: string[]
  currentId: string | null
  mode: 'posters' | 'list'
  undo: { id: string; category: string } | null
  returnFocus: 'stage' | 'details'
}

const browsePositions = new Map<string, BrowsePosition>()
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, Clock3, Images, List, Search, SlidersHorizontal, Undo2, X } from 'lucide-vue-next'
import { categories, type CampusEvent } from '@/domain/model'
import { mediaUrl, newId } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import ExpandableImage from '@/components/ExpandableImage.vue'
import EventStrip from './EventStrip.vue'
import PosterImage from './PosterImage.vue'
import PromoMedia from './PromoMedia.vue'
import { costLabel, defaultFilters, eventTimeLabel, filterEvents, isUpcoming, listEventGroups, rankEvents, recordSignal, undoSignal, type Filters, type PosterAction } from './discovery'
import { usePosterSwipe } from './usePosterSwipe'

const demo = useDemoStore()
const router = useRouter()
const makeOrder = () => rankEvents(demo.data.events, demo.person, demo.data.signals, demo.now).map(event => event.id)
const previous = browsePositions.get(demo.person.id)
const page = ref<HTMLElement | null>(null)
const filters = reactive<Filters>({ ...(previous?.filters ?? defaultFilters) })
const order = ref(previous?.order ?? makeOrder())
const currentId = ref<string | null>(previous?.currentId ?? null)
const mode = ref<'posters' | 'list'>(previous?.mode ?? 'posters')
const filtersOpen = ref(false)
const undo = ref<BrowsePosition['undo']>(previous?.undo ?? null)
const feedback = ref('')
const error = ref('')
const pending = ref(false)
const optimisticMute = ref<boolean | null>(null)
let returnFocus: BrowsePosition['returnFocus'] = 'details'
const systemReduced = ref(false)
let motionPreference: MediaQueryList | undefined
const cueLabels: Record<PosterAction, string> = { next: 'Next poster', previous: 'Previous poster', detail: 'Event details', less: 'Fewer like this' }
const organisers = computed(() => new Map(demo.data.organisers.map(organiser => [organiser.id, organiser])))
const ownSignals = computed(() => demo.data.signals.filter(signal => signal.personId === demo.person.id))
const hasSignals = computed(() => ownSignals.value.length > 0)
const availableUndo = computed(() => ownSignals.value.some(signal => signal.id === undo.value?.id) ? undo.value : null)
const filtered = computed(() => filters.category !== 'all' || filters.availability !== 'any' || filters.beginners || Boolean(filters.query.trim()))
const upcoming = computed(() => {
  const events = new Map(demo.data.events.filter(event => isUpcoming(event, demo.now)).map(event => [event.id, event]))
  const ranked: CampusEvent[] = []
  for (const id of order.value) {
    const event = events.get(id)
    if (event) { ranked.push(event); events.delete(id) }
  }
  return [...ranked, ...[...events.values()].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))]
})
const visible = computed(() => filterEvents(upcoming.value, organisers.value, filters))
const listGroups = computed(() => mode.value === 'list' ? listEventGroups(demo.data.events, organisers.value, filters, demo.now) : [])
const currentIndex = computed(() => Math.max(0, visible.value.findIndex(event => event.id === currentId.value)))
const current = computed(() => visible.value[currentIndex.value])
const clipMuted = computed(() => optimisticMute.value ?? demo.person.preferences.mutedMedia)
const reducedMotion = computed(() => demo.person.preferences.reducedMotion || systemReduced.value)
const { stage, sheet, phase, cue, perform, reset: resetSwipe, startPointer, startTouch, endTouch, cancelTouch, cancelDrag } = usePosterSwipe({
  active: () => mode.value === 'posters' && router.currentRoute.value.path === '/discover',
  key: () => current.value?.id,
  reduced: () => reducedMotion.value,
  canAct: action => Boolean(current.value) && (action === 'detail' || (action === 'less' ? !pending.value : visible.value.length > 1)),
  canReplace: () => visible.value.length > 1,
  act: actOnPoster,
})

const revealedPoster = computed(() => {
  if (reducedMotion.value || phase.value === 'idle' || !cue.value || cue.value === 'detail' || visible.value.length < 2) return undefined
  const offset = cue.value === 'previous' ? -1 : 1
  const index = (currentIndex.value + offset + visible.value.length) % visible.value.length
  const event = visible.value[index]
  return event ? { event, index } : undefined
})

watch([mode, () => demo.person.id], resetSwipe, { flush: 'sync' })
watch(filters, resetSwipe, { flush: 'sync' })

function hostName(event: CampusEvent) {
  return organisers.value.get(event.organiserId)?.name || 'Student organiser'
}

function remember(personId: string) {
  browsePositions.set(personId, { filters: { ...filters }, order: [...order.value], currentId: currentId.value, mode: mode.value, undo: undo.value, returnFocus })
}

watch(() => demo.person.id, (personId, previousId) => {
  remember(previousId)
  const next = browsePositions.get(personId)
  Object.assign(filters, next?.filters ?? defaultFilters)
  order.value = next?.order ?? makeOrder()
  currentId.value = next?.currentId ?? null
  mode.value = next?.mode ?? 'posters'
  undo.value = next?.undo ?? null
  feedback.value = ''
  error.value = ''
  filtersOpen.value = false
})
function syncSystemMotion() { systemReduced.value = Boolean(motionPreference?.matches) }

onBeforeUnmount(() => {
  remember(demo.person.id)
  motionPreference?.removeEventListener('change', syncSystemMotion)
})

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncSystemMotion()
  motionPreference.addEventListener('change', syncSystemMotion)
  const forward = window.history.state?.forward
  if (typeof forward !== 'string' || !forward.startsWith('/events/')) return
  const id = router.resolve(forward).params.id
  const target = mode.value === 'posters'
    ? previous?.returnFocus === 'stage' ? stage.value : page.value?.querySelector<HTMLElement>('[data-view-event]')
    : Array.from(page.value?.querySelectorAll<HTMLElement>('[data-discover-row]') ?? []).find(row => row.dataset.discoverRow === id)?.querySelector<HTMLAnchorElement>('a.discover-list__link')
  target?.focus({ preventScroll: true })
})

async function jumpToPastEvents() {
  mode.value = 'list'
  await nextTick()
  const heading = document.getElementById('discover-past')
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}

function detailLocation(event: CampusEvent) {
  return { path: `/events/${encodeURIComponent(event.id)}`, state: { sidequestFromDiscover: true } }
}

async function actOnPoster(action: PosterAction) {
  const event = current.value
  if (!event) return false
  if (action === 'detail') {
    returnFocus = 'stage'
    await router.push(detailLocation(event))
    return false
  }
  const personId = demo.person.id
  if (action === 'less' && !(await lessLikeThis(event))) return false
  if (personId !== demo.person.id || mode.value !== 'posters' || current.value?.id !== event.id || visible.value.length < 2) return false
  const delta = action === 'previous' ? -1 : 1
  const nextIndex = (currentIndex.value + delta + visible.value.length) % visible.value.length
  currentId.value = visible.value[nextIndex]?.id ?? null
  return true
}

async function lessLikeThis(event: CampusEvent) {
  if (pending.value) return false
  const personId = demo.person.id
  pending.value = true
  error.value = ''
  try {
    const signal = { id: newId(), personId, eventId: event.id, category: event.category, at: demo.now }
    const added = await demo.write(draft => recordSignal(draft.signals, signal))
    if (demo.person.id !== personId) return false
    if (added) undo.value = { id: signal.id, category: event.category }
    feedback.value = added ? `Fewer ${event.category.toLowerCase()} suggestions next time.` : 'You already asked for fewer like this.'
    return true
  } catch {
    error.value = 'Could not update your suggestions. Try again.'
    return false
  } finally {
    pending.value = false
  }
}

async function undoFeedback() {
  const item = availableUndo.value
  if (!item || pending.value) return
  const personId = demo.person.id
  pending.value = true
  error.value = ''
  try {
    await demo.write(draft => undoSignal(draft.signals, personId, item.id))
    if (demo.person.id !== personId) return
    undo.value = null
    feedback.value = `Restored ${item.category.toLowerCase()} suggestions.`
  } catch {
    error.value = 'Could not undo your preference. Try again.'
  } finally {
    pending.value = false
  }
}

function refreshSuggestions() {
  resetSwipe()
  order.value = makeOrder()
  currentId.value = null
  feedback.value = 'Suggestions refreshed.'
}

async function resetSignals() {
  if (!hasSignals.value || pending.value) return
  const personId = demo.person.id
  pending.value = true
  error.value = ''
  try {
    await demo.write(draft => { draft.signals = draft.signals.filter(signal => signal.personId !== personId) })
    if (demo.person.id !== personId) return
    undo.value = null
    refreshSuggestions()
    feedback.value = 'Suggestion feedback cleared. Your saved events are unchanged.'
  } catch {
    error.value = 'Could not clear your suggestion feedback. Try again.'
  } finally {
    pending.value = false
  }
}

async function toggleMute(muted: boolean) {
  if (optimisticMute.value !== null) return
  const personId = demo.person.id
  optimisticMute.value = muted
  error.value = ''
  try {
    await demo.write(draft => {
      const person = draft.people.find(candidate => candidate.id === personId)
      if (!person) throw new Error('No current person.')
      person.preferences.mutedMedia = muted
    })
  } catch {
    if (demo.person.id === personId) error.value = 'Could not change the sound setting. Try again.'
  } finally {
    optimisticMute.value = null
  }
}

function clearFilters() {
  Object.assign(filters, defaultFilters)
}

</script>

<template>
  <section ref="page" class="sq-page discover-page" aria-labelledby="discover-title">
    <header class="discover-heading">
      <h1 id="discover-title" class="page-heading">Discover</h1>
      <p class="lead">Find a student-run event that fits.</p>
    </header>

    <div class="discover-tools">
      <div class="discover-switch" role="group" aria-label="Browse view">
        <button type="button" :aria-pressed="mode === 'posters'" @click="mode = 'posters'"><Images :size="17" aria-hidden="true" /> Posters</button>
        <button type="button" :aria-pressed="mode === 'list'" @click="mode = 'list'"><List :size="18" aria-hidden="true" /> List</button>
      </div>
      <button type="button" class="button button--quiet discover-filter-toggle" aria-controls="discover-filters" :aria-expanded="filtersOpen" :aria-label="filtered ? 'Filters on' : 'Search & filters'" @click="filtersOpen = !filtersOpen">
        <SlidersHorizontal :size="17" aria-hidden="true" />
        <span class="discover-filter-label">{{ filtered ? 'Filters on' : 'Search & filters' }}</span>
        <span class="discover-filter-compact" aria-hidden="true">{{ filtered ? 'Filters on' : 'Filters' }}</span>
      </button>
    </div>

    <div v-show="filtersOpen" id="discover-filters" class="panel discover-filters">
      <label class="field discover-search">Search events
        <span class="discover-search__field">
          <Search :size="17" aria-hidden="true" />
          <input v-model="filters.query" type="search" placeholder="Search events, venues or hosts" />
        </span>
      </label>
      <div class="discover-filter-fields">
        <label class="field">Category
          <select v-model="filters.category">
            <option value="all">All categories</option>
            <option v-for="category in categories" :key="category" :value="category">{{ category }}</option>
          </select>
        </label>
        <label class="field">Availability
          <select v-model="filters.availability">
            <option value="any">Any day</option>
            <option value="weekdays">Weekdays</option>
            <option value="weekends">Weekends</option>
          </select>
        </label>
        <label class="discover-check"><input v-model="filters.beginners" type="checkbox" /> Beginner-friendly only</label>
      </div>
      <div class="button-row">
        <button v-if="filtered" type="button" class="button button--quiet" @click="clearFilters"><X :size="16" aria-hidden="true" /> Clear filters</button>
        <button type="button" class="button button--quiet" @click="refreshSuggestions">Refresh suggestions</button>
        <button v-if="hasSignals" type="button" class="button button--quiet" :disabled="pending" @click="resetSignals">Clear suggestion feedback</button>
      </div>
      <p class="muted discover-filter-note">Suggestions consider your interests, preferred days and “Fewer like this” feedback. Skipping a poster doesn’t change your preferences.</p>
    </div>

    <div v-if="mode === 'posters' && current" class="discover-board">
      <div
        ref="stage"
        class="discover-deck"
        tabindex="0"
        role="group"
        aria-label="Browse event posters"
        aria-describedby="promo-instructions"
        data-swipe-stage
        :data-swipe-phase="phase"
        @pointerdown="startPointer"
        @touchstart.passive="startTouch"
        @touchend="endTouch"
        @touchcancel="cancelTouch"
        @dragstart.prevent="cancelDrag"
      >
        <div v-if="revealedPoster" class="discover-promo discover-underlay" aria-hidden="true">
          <div class="discover-promo-stage"><PosterImage :event="revealedPoster.event" /></div>
          <div class="discover-ticket">
            <p class="discover-position">{{ revealedPoster.index + 1 }} <span>of</span> {{ visible.length }}</p>
            <p class="underlay-title">{{ revealedPoster.event.title }}</p>
            <EventStrip :event="revealedPoster.event" :host="hostName(revealedPoster.event)" />
            <p v-if="revealedPoster.event.summary" class="discover-summary">{{ revealedPoster.event.summary }}</p>
            <span class="button button--primary discover-view-event">View event details <ArrowRight :size="18" aria-hidden="true" /></span>
          </div>
        </div>
        <div v-else-if="cue === 'detail' && phase === 'leaving'" class="discover-opening" aria-hidden="true">
          <span><ArrowRight aria-hidden="true" /> Opening event details</span>
        </div>
        <article ref="sheet" :key="current.id" class="discover-promo" data-discover-promo :data-event-id="current.id" aria-labelledby="current-event-title">
          <div class="discover-promo-stage">
            <PromoMedia :event="current" :muted="clipMuted" :sound-pending="optimisticMute !== null" :reduced-motion="reducedMotion" @mute="toggleMute" />
          </div>
          <div class="discover-ticket">
            <p class="discover-position" aria-label="Poster position">{{ currentIndex + 1 }} <span>of</span> {{ visible.length }}</p>
            <h2 id="current-event-title">{{ current.title }}</h2>
            <EventStrip :event="current" :host="hostName(current)" />
            <p v-if="current.summary" class="discover-summary">{{ current.summary }}</p>
            <RouterLink class="button button--primary discover-view-event" :to="detailLocation(current)" data-view-event aria-keyshortcuts="ArrowRight">
              View event details <ArrowRight :size="18" aria-hidden="true" />
            </RouterLink>
          </div>
          <span v-if="cue" class="discover-swipe-cue" aria-hidden="true" :data-swipe-cue="cue">{{ cueLabels[cue] }}</span>
        </article>
      </div>
      <p class="sr-only" aria-live="polite">Poster {{ currentIndex + 1 }} of {{ visible.length }}: {{ current.title }}</p>
      <div class="discover-browse-actions" role="group" aria-label="Poster actions">
        <button type="button" class="button button--quiet" data-poster-action="previous" aria-keyshortcuts="ArrowDown" :disabled="visible.length < 2" @click="perform('previous')"><ArrowDown :size="17" aria-hidden="true" /> Previous</button>
        <button type="button" class="button button--quiet" data-poster-action="next" aria-keyshortcuts="ArrowUp" :disabled="visible.length < 2" @click="perform('next')"><ArrowUp :size="17" aria-hidden="true" /> Next</button>
        <button type="button" class="button button--quiet" data-poster-action="less" aria-keyshortcuts="ArrowLeft" :disabled="pending" @click="perform('less')"><ArrowLeft :size="17" aria-hidden="true" /> Fewer like this</button>
      </div>
      <p id="promo-instructions" class="muted discover-instructions">
        <span>Swipe up for next, left for fewer, or right for details.</span>
        <span>Arrow keys: <kbd>↑</kbd> Next · <kbd>↓</kbd> Previous · <kbd>←</kbd> Fewer like this · <kbd>→</kbd> Details</span>
      </p>
    </div>
    <div v-else-if="mode === 'posters'" class="empty discover-empty">
      <h2>{{ filtered ? 'No upcoming events match your filters' : 'No upcoming events' }}</h2>
      <p>{{ filtered ? 'Try a different search or clear your filters.' : 'New student-run events will show up here when organisers publish them.' }}</p>
      <button v-if="filtered" type="button" class="button button--primary" @click="clearFilters">Clear filters</button>
      <button v-else type="button" class="button button--quiet" @click="mode = 'list'">Browse past events</button>
    </div>

    <p v-if="error" class="notice notice--error discover-error" role="alert">{{ error }}</p>
    <div v-if="feedback || availableUndo" class="discover-feedback" :class="{ 'discover-feedback--quiet': !feedback }">
      <p role="status">{{ feedback || 'Your last suggestion preference can be undone.' }}</p>
      <button v-if="availableUndo" type="button" class="button button--quiet" :disabled="pending" @click="undoFeedback"><Undo2 :size="17" aria-hidden="true" /> Undo</button>
    </div>

    <div v-if="mode === 'list'" class="discover-list">
      <div class="list-jump"><button class="button button--quiet" type="button" @click="jumpToPastEvents"><Clock3 aria-hidden="true" /> Jump to past events</button></div>
      <section v-for="group in listGroups" :key="group.id" :aria-labelledby="`discover-${group.id}`" :data-discover-group="group.id">
        <div class="discover-list__heading">
          <h2 :id="`discover-${group.id}`" tabindex="-1">{{ group.title }}</h2>
          <p role="status">{{ group.events.length }} {{ group.events.length === 1 ? 'event' : 'events' }}</p>
        </div>
        <ul v-if="group.events.length">
          <li v-for="event in group.events" :key="event.id" class="discover-list__row" :data-discover-row="event.id">
            <ExpandableImage :src="event.poster ? mediaUrl(event.poster) : ''" :alt="event.posterAlt" :title="`${event.title} poster`" class="discover-list__thumb">
              <PosterImage :event="event" thumbnail class="discover-list__thumb-image" />
            </ExpandableImage>
            <RouterLink :to="detailLocation(event)" class="discover-list__link">
              <div class="discover-list__info">
                <h3>{{ event.title }}</h3>
                <p><time :datetime="event.startAt">{{ eventTimeLabel(event) }}</time></p>
                <p>{{ event.venue }}</p>
                <p class="discover-list__labels"><span>{{ event.category }}</span><span>{{ event.cost > 0 ? 'Demo fee ' : '' }}{{ costLabel(event.cost) }}</span><span v-if="event.beginnerFriendly">Beginner-friendly</span><span v-if="group.id === 'past'" class="discover-past-label"><Clock3 :size="14" aria-hidden="true" /> Ended</span></p>
              </div>
              <ChevronRight :size="20" aria-hidden="true" />
            </RouterLink>
          </li>
        </ul>
        <div v-else-if="group.id === 'upcoming'" class="empty discover-empty">
          <h3>{{ filtered ? 'No upcoming events match your filters' : 'No upcoming events' }}</h3>
          <p>{{ filtered ? 'Try a different search or clear your filters.' : 'New student-run events will show up here when organisers publish them.' }}</p>
          <button v-if="filtered" type="button" class="button button--quiet" @click="clearFilters">Clear filters</button>
        </div>
        <p v-else class="muted">{{ filtered ? 'No past events match your filters.' : 'Ended events will appear here.' }}</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.discover-page { min-width: 0; overflow-x: clip; overflow-clip-margin: .5rem; }
.discover-heading { margin-bottom: .5rem; }
.discover-heading h1 { margin-bottom: .05rem; }
.discover-heading p { margin: 0; }
.discover-tools { display: flex; gap: .4rem 1rem; justify-content: space-between; align-items: center; margin-bottom: .6rem; border-bottom: 1px solid var(--line); }
.discover-switch { display: flex; align-self: stretch; }
.discover-switch button { display: inline-flex; align-items: center; justify-content: center; gap: .35rem; min-height: 2.75rem; border: 0; border-bottom: 3px solid transparent; background: transparent; padding: .3rem clamp(.4rem, 2vw, .7rem) .2rem; color: var(--muted); font: inherit; font-weight: 600; cursor: pointer; }
.discover-switch button[aria-pressed='true'] { border-bottom-color: var(--action); color: var(--action); }
.discover-switch button:hover, .discover-filter-toggle:hover { color: var(--action); }
.discover-filter-toggle { gap: .35rem; padding-inline: .4rem; white-space: nowrap; }
.discover-filter-compact { display: none; }
.discover-filters { display: grid; gap: .7rem; margin-bottom: .75rem; padding: .85rem; }
.discover-filter-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
.discover-filters input:not([type='checkbox']), .discover-filters select { min-height: 2.75rem; width: 100%; }
.discover-search__field { display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; }
.discover-search__field > svg, .discover-search__field > input { grid-area: 1 / 1; }
.discover-search__field svg { z-index: 1; margin-inline-start: .65rem; pointer-events: none; color: var(--muted); }
.discover-search .discover-search__field > input[type='search'] { padding-inline-start: 2rem; }
.discover-check { display: inline-flex; min-height: 2.75rem; grid-column: 1/-1; align-items: center; gap: .5rem; }
.discover-check input { accent-color: var(--action); }
.discover-filter-note { margin: 0; }
.discover-feedback { display: flex; align-items: center; justify-content: space-between; min-height: 2.75rem; gap: .4rem; padding-inline: .75rem .25rem; margin-block: .4rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--rail); }
.discover-feedback p { margin: .2rem 0; }
.discover-feedback--quiet { background: transparent; }
.discover-error { margin-block: .5rem; }
.discover-deck { position: relative; isolation: isolate; overflow: clip; border-radius: var(--radius); touch-action: auto; user-select: none; -webkit-user-select: none; }
.discover-deck[data-swipe-phase='leaving'] .discover-promo { pointer-events: none; }
.discover-promo { position: relative; z-index: 1; display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); overflow: clip; }
.discover-deck .discover-underlay, .discover-opening { position: absolute; z-index: 0; inset: 0; pointer-events: none; }
.discover-opening { display: grid; place-items: center; background: var(--rail); color: var(--action); font-weight: 700; }
.discover-opening span { display: flex; align-items: center; gap: .45rem; }
.discover-promo-stage { position: relative; display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: clamp(10.25rem, 29svh, 15rem); padding: .35rem; border-bottom: 1px solid var(--line); background: var(--rail); }
.discover-promo-stage > * { grid-area: 1 / 1; }
.discover-ticket { display: grid; align-content: center; gap: .45rem; padding: .65rem .8rem .75rem; min-width: 0; }
.discover-position { margin: 0; font-size: .85rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.discover-position span { font-weight: 400; }
.discover-ticket :is(h2, .underlay-title) { margin: 0; font: 800 clamp(1.8rem, 6.5vw, 3.25rem)/1.01 var(--font-display); letter-spacing: -.014em; text-wrap: balance; overflow-wrap: anywhere; }
.discover-summary { display: none; margin: .15rem 0; max-width: 52ch; }
.discover-view-event { width: 100%; min-height: 2.75rem; gap: .6rem; justify-content: space-between; margin-top: .15rem; }
.discover-browse-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 .25rem; margin-top: .25rem; }
.discover-browse-actions .button { padding-inline: .3rem; gap: .3rem; }
.discover-browse-actions .button:last-child { margin-left: auto; }
.discover-instructions { display: flex; flex-wrap: wrap; gap: .12rem 1rem; margin: .25rem 0 0; font-size: .9rem; }
.discover-instructions kbd { color: var(--ink); font: inherit; font-weight: 700; }
.discover-swipe-cue { position: absolute; z-index: 2; inset: .85rem auto auto .85rem; background: var(--paper); border: 1px solid var(--action); border-radius: 5px; padding: .25rem .55rem; color: var(--action); font-weight: 700; pointer-events: none; }
.discover-swipe-cue[data-swipe-cue='less'] { inset-inline: auto .85rem; }
.discover-list { display: grid; gap: 1.35rem; padding-top: .35rem; }
.list-jump { display:flex; justify-content:flex-end; }
.list-jump .button { color:var(--action); }
#discover-past { scroll-margin-block-start:1rem; }
.discover-list__heading { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .25rem 1rem; margin-bottom: .4rem; }
.discover-list__heading h2 { margin: 0; font: 700 1.65rem/1.1 var(--font-display); }
.discover-list__heading p { margin: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
.discover-list ul { padding: 0; margin: 0; list-style: none; border-block: 1px solid var(--line); }
.discover-list li + li { border-top: 1px solid var(--line); }
.discover-list__row { display: grid; grid-template-columns: 3.5rem minmax(0, 1fr); align-items: center; gap: .75rem; padding: .65rem .25rem; }
.discover-list__row:hover { background: var(--paper); }
.discover-list__link { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-self: stretch; align-items: center; gap: .75rem; min-width: 0; color: var(--ink); text-decoration: none; }
.discover-list__link:hover { color: var(--action); }
.discover-list__thumb { width: 3.5rem; height: 4.25rem; border-radius: calc(var(--radius) / 2); }
.discover-list__thumb-image { width: 100%; height: 100%; border-radius: inherit; }
[data-discover-group='past'] .discover-list__thumb-image { filter: grayscale(1); }
.discover-list__info h3 { margin: 0 0 .15rem; font: 700 1.3rem/1.05 var(--font-display); overflow-wrap: anywhere; }
.discover-list__info p { margin: 0; font-size: .92rem; color: var(--muted); line-height: 1.25; }
.discover-list__info .discover-list__labels { display: flex; flex-wrap: wrap; align-items: baseline; gap: .18rem .45rem; margin-top: .12rem; }
.discover-past-label { display: inline-flex; align-items: center; gap: .22rem; padding: .05rem .35rem; background: var(--rail); border-radius: 5px; }
.discover-empty { padding: 1.25rem; }
.discover-empty :is(h2, h3) { margin: 0; }

@media (any-pointer: fine) {
  .discover-promo { cursor: grab; }
  .discover-deck[data-swipe-phase='dragging'] { cursor: grabbing; }
  .discover-deck[data-swipe-phase='dragging'] .discover-promo { cursor: inherit; }
}
@media (prefers-reduced-motion: reduce) {
  .discover-promo { transform: none !important; }
}
@media (max-width: 360px) {
  .discover-browse-actions .button { gap: .2rem; padding-inline: .13rem; }
  .discover-browse-actions .button svg { width: 15px; height: 15px; }
}
@media (max-width: 340px) {
  .discover-tools { flex-wrap: wrap; column-gap: .2rem; }
}
@media (max-width: 779px) and (max-height: 720px) {
  .discover-page { padding-top: .7rem; }
  .discover-heading { margin-bottom: .2rem; }
  .discover-heading h1 { font-size: 2.15rem; }
  .discover-heading .lead { font-size: 1rem; }
  .discover-promo-stage { height: clamp(7.5rem, 21svh, 10.5rem); }
  .discover-ticket { gap: .35rem; }
}
@media (max-width: 350px) and (max-height: 620px) {
  .discover-page { padding-top: .4rem; }
  .discover-heading .lead { display: none; }
  .discover-tools { flex-wrap: nowrap; }
  .discover-filter-label { display: none; }
  .discover-filter-compact { display: inline; }
  .discover-promo { position: relative; }
  .discover-promo-stage { height: clamp(5.75rem, 17svh, 7.5rem); }
  .discover-ticket { gap: .25rem; padding-block: .45rem .6rem; }
  .discover-position { position: absolute; inset: .4rem .55rem auto auto; z-index: 1; pointer-events: none; }
  .discover-ticket :deep(.event-strip) { padding-block: .35rem; row-gap: .2rem; }
}
@media (min-width: 780px) {
  .discover-heading { margin-bottom: .8rem; }
  .discover-tools { margin-bottom: .85rem; }
  .discover-filter-fields { grid-template-columns: 1fr 1fr auto; align-items: end; }
  .discover-check { grid-column: auto; }
  .discover-promo { grid-template-columns: minmax(14rem, 36%) minmax(0, 1fr); }
  .discover-promo-stage { height: clamp(23rem, 57svh, 32rem); border-bottom: 0; border-inline-end: 1px solid var(--line); padding: .65rem; }
  .discover-ticket { padding: clamp(1.2rem, 4vw, 3rem); gap: .8rem; }
  .discover-summary { display: block; }
  .discover-view-event { width: fit-content; justify-content: center; }
  .discover-browse-actions { justify-content: flex-start; gap: 1rem; }
  .discover-browse-actions .button:last-child { margin-left: 0; }
  .discover-list__row { padding: .75rem; }
}
</style>
