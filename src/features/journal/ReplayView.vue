<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, Download, FileText, Image, LockKeyhole, NotebookPen } from 'lucide-vue-next'
import { useDemoStore } from '@/store/demo'
import { addDays, fromSgInput, sgDate, sgDateTime, sgInput } from '@/domain/time'
import { privateEntries, safePhoto } from './journal'
import { buildReplay, downloadReplay, replayDate, semesterRange, type ReplayArtifact } from './replay'

const demo = useDemoStore()
const startDate = ref('')
const endDate = ref('')
const selectedIds = ref<string[]>([])
const includeStats = ref(false)
const includePhotos = ref(false)
const preview = ref<ReplayArtifact | null>(null)
const error = ref('')
const notice = ref('')
const allEntries = computed(() => privateEntries(demo.data, demo.person.id))
const range = computed(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate.value) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate.value)) return null
  try {
    const startAt = fromSgInput(`${startDate.value}T00:00`)
    const endAt = addDays(fromSgInput(`${endDate.value}T00:00`), 1)
    return Date.parse(startAt) < Date.parse(endAt) ? { startAt, endAt } : null
  } catch { return null }
})
const availableEntries = computed(() => allEntries.value.filter(entry => {
  if (!range.value) return false
  const occurredAt = demo.data.events.find(event => event.id === entry.eventId)?.startAt ?? entry.createdAt
  return occurredAt >= range.value.startAt && occurredAt < range.value.endAt && occurredAt <= demo.now
}))
const photoCount = computed(() => availableEntries.value.filter(entry => selectedIds.value.includes(entry.id) && safePhoto(entry.photo)).length)
const canPreview = computed(() => !!range.value && (selectedIds.value.length > 0 || includeStats.value))
function eventTitle(id: string) { return demo.data.events.find(event => event.id === id)?.title ?? 'Event no longer listed' }
function invalidatePreview() { preview.value = null; notice.value = ''; error.value = '' }
function resetPeriod() {
  const period = semesterRange(demo.now)
  startDate.value = sgInput(period.startAt).slice(0, 10)
  endDate.value = sgInput(addDays(period.endAt, -1)).slice(0, 10)
}
function reset() {
  selectedIds.value = []
  includeStats.value = false
  includePhotos.value = false
  resetPeriod()
  invalidatePreview()
}
function makePreview() {
  error.value = ''
  notice.value = ''
  if (!canPreview.value || !range.value) return
  try {
    preview.value = buildReplay(demo.data, demo.person.id, {
      entryIds: [...selectedIds.value], includeStats: includeStats.value, includePhotos: includePhotos.value, ...range.value,
    }, demo.now)
    notice.value = 'Preview ready. Review the exact memories and statistics below before downloading.'
  } catch (caught) { error.value = caught instanceof Error ? caught.message : 'The preview could not be made. Try again.' }
}
function download(format: 'json' | 'text') {
  if (!preview.value) return
  try {
    downloadReplay(preview.value, format)
    notice.value = format === 'json' ? 'Replay download started. Only the previewed content is included.' : 'Text download started. Photos are not included in the text file.'
  } catch { error.value = 'Your browser could not start the download. Please try again.' }
}
watch(() => demo.person.id, reset, { immediate: true })
watch([startDate, endDate, selectedIds, includeStats, includePhotos], invalidatePreview, { deep: true })
watch(() => demo.data, invalidatePreview, { deep: true })
watch(availableEntries, entries => {
  const available = new Set(entries.map(entry => entry.id))
  const remaining = selectedIds.value.filter(id => available.has(id))
  if (remaining.length !== selectedIds.value.length) selectedIds.value = remaining
})
</script>

<template>
  <section class="sq-page replay-page">
    <RouterLink to="/journal" class="back-link"><ArrowLeft :size="18" aria-hidden="true" /> Your journal</RouterLink>
    <header class="page-heading"><div><h1>Semester Replay</h1><p class="lead">A little record of where you showed up, and what you want to keep.</p></div></header>
    <div class="replay-privacy"><LockKeyhole :size="18" aria-hidden="true" /><p>Nothing is selected or shared automatically. Your saved recaps stay private.</p></div>
    <p class="muted demo-note">A download is yours to keep or send. It does not change your profile’s sharing settings.</p>

    <div class="replay-layout">
      <section class="replay-choices" aria-labelledby="choose-title">
        <h2 id="choose-title">Choose what goes in</h2>
        <fieldset class="period-fields"><legend>Your date range <span class="muted">Singapore time</span></legend><div class="date-row"><label class="field">From<input v-model="startDate" type="date" required /></label><label class="field">Through<input v-model="endDate" type="date" required /></label></div><button class="button button--quiet" type="button" @click="resetPeriod">Use current half-year</button><p v-if="!range" role="alert" class="range-error">Choose a valid range with the end on or after the start.</p></fieldset>
        <div class="stats-choice"><label class="choice-label"><input v-model="includeStats" type="checkbox" /><span><strong>Include recorded stats</strong><span class="muted">Confirmed event count and category totals within these dates. No event list, rankings, points, or friend data.</span></span></label><p class="muted small-note">Pending and corrected attendance do not count. Stats are as of {{ sgDateTime(demo.now) }}.</p></div>
        <fieldset class="memory-choices"><legend>Memories <span class="muted">{{ selectedIds.length }} selected</span></legend><p class="muted">Each selected memory includes all three written fields and its linked event title and date.</p>
          <label v-for="entry in availableEntries" :key="entry.id" class="memory-choice"><input v-model="selectedIds" type="checkbox" :value="entry.id" /><span class="memory-choice-body"><strong>{{ eventTitle(entry.eventId) }}</strong><span class="muted choice-date">{{ sgDate(demo.data.events.find(event => event.id === entry.eventId)?.startAt ?? entry.createdAt) }}</span><span class="choice-excerpt">{{ entry.text || entry.takeaway || entry.nextTime || 'A photo memory' }}</span><span v-if="safePhoto(entry.photo)" class="photo-indicator"><Image :size="14" aria-hidden="true" /> Photo available</span></span></label>
          <div v-if="!availableEntries.length" class="no-memories"><NotebookPen :size="26" aria-hidden="true" /><p>{{ allEntries.length ? 'No memories fall within these dates. Try a different range.' : 'No memories yet. You can still make a replay from recorded stats.' }}</p><RouterLink v-if="!allEntries.length" to="/journal">Add a memory</RouterLink></div>
        </fieldset>
        <div class="photo-choice"><label class="choice-label"><input v-model="includePhotos" type="checkbox" :disabled="photoCount === 0" /><span><strong>Include selected memories’ photos</strong><span class="muted">{{ photoCount }} {{ photoCount === 1 ? 'photo' : 'photos' }} available. Photos are included only in the JSON download.</span></span></label><p v-if="includePhotos && photoCount" class="muted small-note">Photos may contain camera metadata. Only include images you are comfortable sharing.</p></div>
        <div class="button-row preview-actions"><button type="button" class="button button--primary" :disabled="!canPreview" @click="makePreview">Preview my replay <ArrowRight :size="17" aria-hidden="true" /></button><button v-if="selectedIds.length" type="button" class="button button--quiet" @click="selectedIds = []">Clear memories</button></div>
      </section>

      <section class="replay-preview" aria-labelledby="preview-title">
        <div class="preview-heading"><h2 id="preview-title">Your preview</h2><FileText :size="24" aria-hidden="true" /></div>
        <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p><p v-if="notice" class="notice" role="status">{{ notice }}</p>
        <article v-if="preview" class="replay-paper">
          <header class="paper-title"><h3>My SideQuest replay</h3><p>{{ replayDate(preview.period.startAt) }} – {{ replayDate(addDays(preview.period.endAt, -1)) }}</p><p class="muted">As of {{ sgDateTime(preview.generatedAt) }}</p></header>
          <section v-if="preview.stats" class="recorded-stats" aria-label="Selected recorded statistics"><h4>Where I showed up</h4><p><strong>{{ preview.stats.confirmedEvents }}</strong> {{ preview.stats.confirmedEvents === 1 ? 'confirmed event' : 'confirmed events' }}</p><dl v-if="preview.stats.categories.length"><template v-for="item in preview.stats.categories" :key="item.category"><dt>{{ item.category }}</dt><dd>{{ item.events }}</dd></template></dl><p v-else class="muted">No confirmed attendance in this date range.</p></section>
          <section v-if="preview.memories.length" class="replay-memories" aria-label="Selected memories"><h4>What I’m taking with me</h4><article v-for="(memory, index) in preview.memories" :key="index" class="replay-memory"><h5>{{ memory.event }}</h5><p v-if="memory.eventAt" class="muted memory-date">{{ sgDate(memory.eventAt) }}</p><p v-if="memory.text" class="memory-text">{{ memory.text }}</p><p v-if="memory.takeaway" class="memory-text"><strong>Takeaway</strong><br />{{ memory.takeaway }}</p><p v-if="memory.nextTime" class="memory-text"><strong>Next time</strong><br />{{ memory.nextTime }}</p><img v-if="memory.photo" :src="memory.photo" alt="Photo explicitly selected for this replay" class="replay-photo" /></article></section>
          <p v-else class="stats-only-note muted">A stats-only replay. No private memories or photos included.</p>
          <footer class="paper-footer"><Check :size="16" aria-hidden="true" /> Selected by me. Nothing published.</footer>
        </article>
        <div v-else class="preview-placeholder"><FileText :size="36" aria-hidden="true" /><h3>A page that’s yours to shape.</h3><p>Choose memories or recorded stats, then preview exactly what your download will contain.</p></div>
        <div v-if="preview" class="download-area"><p>{{ preview.memories.length }} {{ preview.memories.length === 1 ? 'memory' : 'memories' }}{{ preview.stats ? ' and recorded stats' : '' }} selected. Unselected entries and kept recaps are excluded.</p><div class="button-row"><button type="button" class="button button--primary" @click="download('text')"><Download :size="17" aria-hidden="true" /> Download text</button><button type="button" class="button button--quiet" @click="download('json')">Download JSON{{ preview.memories.some(memory => memory.photo) ? ' + photos' : '' }}</button></div><p class="muted">Text is easy to read and send. JSON preserves selected photos and structured data. A downloaded copy can be shared outside SideQuest.</p></div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.back-link { display: flex; align-items: center; gap: 8px; width: fit-content; min-height: 44px; text-underline-offset: 4px; }
.replay-privacy { display: flex; align-items: flex-start; gap: 8px; margin-top: 20px; }
.replay-privacy svg { margin-top: 4px; flex: none; }
.replay-privacy p, .demo-note { margin: 0; }
.demo-note { margin-top: 5px; font-size: .94rem; }
.replay-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 40px; margin-top: 36px; align-items: start; }
.replay-choices, .replay-preview { min-width: 0; }
.replay-choices > h2, .preview-heading h2 { font-size: 1.6rem; margin: 0 0 20px; }
.period-fields { padding: 0 0 20px; margin: 0; border: 0; border-bottom: 1px solid var(--line); }
.period-fields legend, .memory-choices legend { font-weight: 600; padding: 0; margin-bottom: 12px; }
.period-fields legend .muted, .memory-choices legend .muted { font-size: .9rem; font-weight: 400; margin-left: 8px; }
.date-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 12px; }
.date-row label, .date-row input { min-width: 0; }
.range-error { color: var(--danger-ink); margin-bottom: 0; }
.stats-choice, .photo-choice { padding-block: 22px; border-bottom: 1px solid var(--line); }
.choice-label, .memory-choice { display: flex; align-items: flex-start; gap: 12px; cursor: pointer; }
.choice-label > span { display: grid; gap: 6px; }
.choice-label input, .memory-choice input { width: 20px; height: 20px; flex: none; accent-color: var(--action); margin-top: 4px; }
.choice-label .muted { font-size: .95rem; line-height: 1.5; }
.small-note { font-size: .85rem; margin: 10px 0 0 32px; }
.memory-choices { border: 0; padding: 0; margin: 24px 0 0; }
.memory-choices > p { margin: 0 0 12px; }
.memory-choice { padding: 16px 0; border-bottom: 1px solid var(--line); min-height: 60px; }
.memory-choice-body { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.choice-date { font-size: .85rem; }
.choice-excerpt { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.5; }
.photo-indicator { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: .85rem; }
.no-memories { padding: 20px 0; color: var(--muted); }
.no-memories p { margin-block: 12px; }
.no-memories a { display: flex; align-items: center; min-height: 44px; width: fit-content; }
.preview-actions { margin-top: 24px; }
.preview-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.replay-preview > .notice { margin-bottom: 12px; }
.replay-paper { padding: clamp(24px, 3vw, 36px); background: var(--paper); border: 1px solid var(--control-line); border-radius: var(--radius); box-shadow: 0 8px 24px #16272008; }
.paper-title { border-bottom: 1px solid var(--control-line); padding-bottom: 24px; }
.paper-title h3 { font-family: var(--font-display); font-size: 2rem; line-height: 1.05; margin: 0 0 16px; }
.paper-title p { margin: 4px 0; }
.paper-title .muted { font-size: .85rem; }
.recorded-stats { margin-block: 24px; }
.recorded-stats h4, .replay-memories > h4 { font-size: 1.1rem; margin: 0 0 12px; }
.recorded-stats > p { margin: 0; }
.recorded-stats dl { display: grid; grid-template-columns: 1fr auto; row-gap: 8px; max-width: 280px; margin-bottom: 0; }
.recorded-stats dd { margin: 0; font-variant-numeric: tabular-nums; }
.replay-memories { border-top: 1px solid var(--line); padding-top: 24px; margin-top: 24px; }
.replay-memory { padding-top: 16px; }
.replay-memory + .replay-memory { border-top: 1px solid var(--line); margin-top: 24px; }
.replay-memory h5 { font-size: 1.1rem; margin: 0 0 4px; overflow-wrap: anywhere; }
.memory-date { font-size: .85rem; margin: 4px 0 16px; }
.memory-text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.7; }
.replay-photo { max-width: 100%; max-height: 320px; object-fit: contain; border-radius: 6px; display: block; margin-top: 16px; }
.paper-footer { border-top: 1px solid var(--line); padding-top: 16px; margin-top: 28px; display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: .85rem; }
.stats-only-note { margin-block: 24px; }
.preview-placeholder { background: var(--rail); border: 1px dashed var(--control-line); border-radius: var(--radius); padding: 44px 28px; min-height: 300px; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 16px; }
.preview-placeholder h3 { font-size: 1.6rem; line-height: 1.15; margin: 0; }
.preview-placeholder p { margin: 0; color: var(--muted); max-width: 37ch; line-height: 1.6; }
.download-area { margin-top: 24px; }
.download-area > p:first-child { font-weight: 600; }
.download-area .muted { font-size: .88rem; margin-top: 14px; line-height: 1.5; }
@media (max-width: 860px) {
  .replay-layout { grid-template-columns: 1fr; gap: 36px; }
  .replay-choices { max-width: none; }
  .replay-preview { border-top: 1px solid var(--control-line); padding-top: 28px; }
  .preview-placeholder { min-height: 240px; }
}
@media (max-width: 420px) {
  .date-row { gap: 10px; }
  .replay-paper { padding: 24px 20px; }
  .period-fields legend .muted { display: block; margin: 4px 0 0; }
}
</style>
