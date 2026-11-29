<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, BookOpen, Check, ChevronRight, FileText, ImagePlus, LockKeyhole, Pencil, Plus, Trash2, X } from 'lucide-vue-next'
import { useDemoStore } from '@/store/demo'
import { newId, sgDate, sgDateTime } from '@/domain/time'
import type { JournalEntry, RecapDraft } from '@/domain/model'
import { deleteEntry, deleteRecap, entryRevision, MAX_ENTRY_TEXT, MAX_RECAP_TEXT, MAX_SUMMARY_ENTRIES, privateEntries, privateRecaps, readPhoto, safePhoto, saveEntry, saveRecap } from './journal'
import { localSummaryProvider, summaryProviderKey, summarySources } from './summary'

const demo = useDemoStore()
const route = useRoute()
const provider = inject(summaryProviderKey, localSummaryProvider)
const entries = computed(() => privateEntries(demo.data, demo.person.id))
const keptRecaps = computed(() => privateRecaps(demo.data, demo.person.id))
const selectedId = ref('')
const mode = ref<'view' | 'create' | 'edit'>('view')
const selected = computed(() => entries.value.find(entry => entry.id === selectedId.value))
const form = reactive({ eventId: '', text: '', takeaway: '', nextTime: '', photo: undefined as string | undefined })
const availableEvents = computed(() => demo.data.events.filter(event =>
  (event.status !== 'draft' && event.startAt <= demo.now) || event.id === form.eventId || event.id === selected.value?.eventId)
  .slice().sort((a, b) => b.startAt.localeCompare(a.startAt)))
const search = ref('')
const visibleEntries = computed(() => entries.value.filter(entry => `${eventTitle(entry.eventId)} ${entry.text} ${entry.takeaway} ${entry.nextTime}`.toLocaleLowerCase().includes(search.value.toLocaleLowerCase().trim())))
const busy = ref(false)
const photoBusy = ref(false)
const error = ref('')
const notice = ref('')
const deleteId = ref('')
const discardEditor = ref(false)
const savedForm = ref('')
const editingVersion = ref<string>()
const editor = ref<HTMLElement>()
const editorDirty = computed(() => mode.value !== 'view' && JSON.stringify(form) !== savedForm.value)
let photoRequest = 0
let summaryRequest = 0

const summaryIds = ref<string[]>([])
const recapText = ref('')
const recapId = ref('')
const sourceIds = ref<string[]>([])
const sourceVersion = ref('')
const recapEditing = ref(false)
const summaryBusy = ref(false)
const summaryError = ref('')
const summaryNotice = ref('')
const deleteRecapId = ref('')
const originals = computed(() => sourceIds.value.map(id => entries.value.find(entry => entry.id === id)).filter((entry): entry is JournalEntry => !!entry))
const hasDraft = computed(() => sourceIds.value.length > 0)
const canGenerate = computed(() => summaryIds.value.length > 0 && summaryIds.value.length <= MAX_SUMMARY_ENTRIES && !summaryBusy.value && !hasDraft.value)

function eventTitle(eventId: string) { return demo.data.events.find(event => event.id === eventId)?.title ?? 'Event no longer listed' }
function message(caught: unknown) { return caught instanceof Error ? caught.message : 'That could not be saved. Please try again.' }
function versionOf(ids: string[]) { return JSON.stringify(summarySources(demo.data, demo.person.id, ids)) }
function resetForm(entry?: JournalEntry, eventId = '') {
  photoRequest++
  photoBusy.value = false
  Object.assign(form, { eventId: entry?.eventId ?? eventId, text: entry?.text ?? '', takeaway: entry?.takeaway ?? '', nextTime: entry?.nextTime ?? '', photo: safePhoto(entry?.photo) })
  savedForm.value = JSON.stringify(form)
  editingVersion.value = entry ? entryRevision(entry) : undefined
  error.value = ''
  discardEditor.value = false
}
async function focusEditor() { await nextTick(); editor.value?.focus() }
function newEntry(eventId = '') {
  if (editorDirty.value) { discardEditor.value = true; return }
  resetForm(undefined, eventId)
  mode.value = 'create'
  notice.value = ''
  void focusEditor()
}
function openEntry(entry: JournalEntry) {
  if (editorDirty.value) { discardEditor.value = true; return }
  selectedId.value = entry.id
  mode.value = 'view'
  deleteId.value = ''
  notice.value = ''
  error.value = ''
}
function editEntry() {
  if (!selected.value) return
  resetForm(selected.value)
  mode.value = 'edit'
  void focusEditor()
}
function closeEditor(force = false) {
  if (editorDirty.value && !force) { discardEditor.value = true; return }
  resetForm()
  mode.value = 'view'
}
async function choosePhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const request = ++photoRequest
  photoBusy.value = true
  error.value = ''
  try {
    const photo = await readPhoto(file)
    if (request === photoRequest) form.photo = photo
  } catch (caught) { if (request === photoRequest) error.value = message(caught) }
  finally { if (request === photoRequest) photoBusy.value = false }
}
async function submitEntry() {
  if (busy.value || photoBusy.value) return
  busy.value = true
  error.value = ''
  const ownerId = demo.person.id
  const id = mode.value === 'edit' ? selectedId.value : newId()
  const input = { ...form }
  const version = editingVersion.value
  try {
    await demo.write(draft => saveEntry(draft, ownerId, id, input, demo.now, version))
    if (demo.person.id !== ownerId) return
    selectedId.value = id
    mode.value = 'view'
    savedForm.value = JSON.stringify(form)
    notice.value = 'Memory saved privately.'
  } catch (caught) { if (demo.person.id === ownerId) error.value = message(caught) }
  finally { busy.value = false }
}
async function removeEntry() {
  if (busy.value || !deleteId.value) return
  const ownerId = demo.person.id
  const id = deleteId.value
  busy.value = true
  error.value = ''
  try {
    await demo.write(draft => deleteEntry(draft, ownerId, id))
    if (demo.person.id !== ownerId) return
    deleteId.value = ''
    selectedId.value = entries.value[0]?.id ?? ''
    summaryIds.value = summaryIds.value.filter(value => value !== id)
    if (sourceIds.value.includes(id)) discardRecap()
    notice.value = 'Memory and any saved recaps using it deleted.'
  } catch (caught) { if (demo.person.id === ownerId) error.value = message(caught) }
  finally { busy.value = false }
}
async function generateRecap() {
  if (!canGenerate.value) return
  const ownerId = demo.person.id
  const ids = [...summaryIds.value]
  const request = ++summaryRequest
  summaryBusy.value = true
  summaryError.value = ''
  summaryNotice.value = ''
  try {
    const sources = summarySources(demo.data, ownerId, ids)
    const result = await provider.summarise(sources)
    if (request !== summaryRequest || demo.person.id !== ownerId) return
    if (JSON.stringify(sources) !== versionOf(ids)) throw new Error('A source memory changed. Select it again to make a fresh recap.')
    sourceIds.value = ids
    sourceVersion.value = JSON.stringify(sources)
    recapText.value = result.text
    recapId.value = ''
    recapEditing.value = false
  } catch (caught) { if (request === summaryRequest) summaryError.value = message(caught) }
  finally { if (request === summaryRequest) summaryBusy.value = false }
}
function discardRecap() {
  summaryRequest++
  summaryBusy.value = false
  sourceIds.value = []
  sourceVersion.value = ''
  recapText.value = ''
  recapId.value = ''
  recapEditing.value = false
  summaryError.value = ''
}
function openRecap(recap: RecapDraft) {
  if (hasDraft.value) { summaryError.value = 'Keep or discard the open draft before opening another recap.'; return }
  sourceIds.value = [...recap.entryIds]
  sourceVersion.value = versionOf(recap.entryIds)
  recapText.value = recap.text
  recapId.value = recap.id
  recapEditing.value = false
  summaryNotice.value = 'Saved recap opened. The originals below show their current wording.'
}
async function keepRecap() {
  if (!hasDraft.value || summaryBusy.value) return
  const ownerId = demo.person.id
  const ids = [...sourceIds.value]
  const version = sourceVersion.value
  const text = recapText.value
  const id = recapId.value || newId()
  summaryBusy.value = true
  summaryError.value = ''
  try {
    await demo.write(draft => {
      if (JSON.stringify(summarySources(draft, ownerId, ids)) !== version) throw new Error('A source memory changed. Discard this draft and make a fresh recap.')
      return saveRecap(draft, ownerId, id, ids, text, demo.now)
    })
    if (demo.person.id !== ownerId) return
    discardRecap()
    summaryNotice.value = 'Recap kept privately. Nothing has been shared.'
  } catch (caught) { if (demo.person.id === ownerId) summaryError.value = message(caught) }
  finally { summaryBusy.value = false }
}
async function removeRecap(id: string) {
  const ownerId = demo.person.id
  summaryBusy.value = true
  summaryError.value = ''
  try {
    await demo.write(draft => deleteRecap(draft, ownerId, id))
    if (demo.person.id !== ownerId) return
    deleteRecapId.value = ''
    if (recapId.value === id) discardRecap()
    summaryNotice.value = 'Saved recap deleted. Your original memories remain.'
  } catch (caught) { if (demo.person.id === ownerId) summaryError.value = message(caught) }
  finally { summaryBusy.value = false }
}
function initialise() {
  resetForm()
  discardRecap()
  summaryIds.value = []
  summaryNotice.value = ''
  search.value = ''
  deleteId.value = ''
  deleteRecapId.value = ''
  notice.value = ''
  selectedId.value = entries.value[0]?.id ?? ''
  mode.value = 'view'
  const eventId = typeof route.query.event === 'string' ? route.query.event : ''
  if (eventId && demo.data.events.some(event => event.id === eventId && event.status !== 'draft')) {
    const existing = entries.value.find(entry => entry.eventId === eventId)
    if (existing) selectedId.value = existing.id
    else newEntry(eventId)
  }
}
watch(() => demo.person.id, initialise, { immediate: true })
watch(() => route.query.event, initialise)
watch(entries, () => {
  const ids = new Set(entries.value.map(entry => entry.id))
  summaryIds.value = summaryIds.value.filter(id => ids.has(id))
  if (mode.value === 'view' && !ids.has(selectedId.value)) selectedId.value = entries.value[0]?.id ?? ''
  if (sourceIds.value.some(id => !ids.has(id))) discardRecap()
})
onBeforeRouteLeave(() => {
  if (editorDirty.value || hasDraft.value) return window.confirm('Leave without saving your open memory or recap changes?')
})
onBeforeUnmount(() => { photoRequest++; summaryRequest++ })
</script>

<template>
  <section class="sq-page journal-page">
    <RouterLink class="back-link" to="/activity"><ArrowLeft :size="18" aria-hidden="true" /> My Activity</RouterLink>
    <header class="page-heading journal-heading">
      <div><h1>Your journal</h1><p class="lead">The moments you want to come back to.</p></div>
      <div class="button-row">
        <RouterLink class="button button--quiet" to="/replay">Semester Replay <ChevronRight :size="17" aria-hidden="true" /></RouterLink>
        <button class="button button--primary" type="button" @click="newEntry()"><Plus :size="18" aria-hidden="true" /> Add a memory</button>
      </div>
    </header>
    <div class="privacy-line"><LockKeyhole :size="17" aria-hidden="true" /><p>Private to this demo profile. Writing is optional and never earns points.</p></div>
    <p class="demo-boundary muted">Saved on this browser. Demo profiles share a device; this is not a password-protected journal.</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
    <div v-if="discardEditor" class="notice discard-notice" role="alert">
      <p>Your memory has unsaved changes.</p>
      <div class="button-row"><button type="button" class="button button--danger" @click="closeEditor(true)">Discard changes</button><button type="button" class="button button--quiet" @click="discardEditor = false">Keep writing</button></div>
    </div>

    <div class="journal-board">
      <aside class="memory-index" aria-label="Your saved memories">
        <div class="index-title"><h2>Memories</h2><span class="muted">{{ entries.length }}</span></div>
        <label v-if="entries.length" class="field search-field">Find a memory<input v-model="search" type="search" placeholder="Event or something you wrote" /></label>
        <ol v-if="visibleEntries.length" class="memory-list">
          <li v-for="entry in visibleEntries" :key="entry.id">
            <button type="button" class="memory-tab" :class="{ 'is-selected': selectedId === entry.id && mode === 'view' }" :aria-current="selectedId === entry.id && mode === 'view' ? 'true' : undefined" @click="openEntry(entry)">
              <span class="memory-date">{{ sgDate(entry.createdAt) }}</span>
              <strong>{{ eventTitle(entry.eventId) }}</strong>
              <span class="memory-excerpt">{{ entry.text || entry.takeaway || entry.nextTime || 'A photo to remember' }}</span>
              <span v-if="entry.photo" class="photo-label"><ImagePlus :size="14" aria-hidden="true" /> Photo attached</span>
            </button>
          </li>
        </ol>
        <p v-else class="muted index-empty">{{ entries.length ? 'No memories match this search.' : 'Your memories will live here, in your own words.' }}</p>
      </aside>

      <section ref="editor" class="journal-sheet" tabindex="-1" :aria-label="mode === 'view' ? 'Saved memory' : 'Write a memory'">
        <form v-if="mode !== 'view'" class="stack memory-form" @submit.prevent="submitEntry">
          <div class="sheet-header"><h2>{{ mode === 'edit' ? 'Edit this memory' : 'Keep a moment' }}</h2><BookOpen :size="23" aria-hidden="true" /></div>
          <div class="field"><label for="journal-event">Linked event</label><select id="journal-event" v-model="form.eventId" required><option disabled value="">Choose an event</option><option v-for="event in availableEvents" :key="event.id" :value="event.id">{{ event.title }} · {{ sgDate(event.startAt) }}</option></select></div>
          <p v-if="!availableEvents.length" class="notice">No events have happened yet. Your journal will be here when you have a moment to record.</p>
          <label class="field">What would you like to remember?<textarea v-model="form.text" :maxlength="MAX_ENTRY_TEXT" rows="5" placeholder="A small moment, something unexpected, or how it really felt." /></label>
          <div class="prompt-fields">
            <label class="field">One takeaway <span class="muted">Optional</span><textarea v-model="form.takeaway" :maxlength="MAX_ENTRY_TEXT" rows="3" placeholder="What stayed with you?" /></label>
            <label class="field">A note for next time <span class="muted">Optional</span><textarea v-model="form.nextTime" :maxlength="MAX_ENTRY_TEXT" rows="3" placeholder="What would help you return, or what would you change?" /></label>
          </div>
          <div class="photo-field">
            <label class="field">A photo <span class="muted">Optional · JPEG, PNG or WebP · up to 2 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" :disabled="photoBusy || busy" @change="choosePhoto" /></label>
            <p v-if="photoBusy" role="status" class="muted">Reading your photo…</p>
            <figure v-if="form.photo" class="entry-photo"><img :src="form.photo" alt="Your attached memory photo" /><figcaption><button class="button button--quiet" type="button" @click="form.photo = undefined"><X :size="16" aria-hidden="true" /> Remove photo</button></figcaption></figure>
          </div>
          <div class="button-row"><button type="submit" class="button button--primary" :disabled="busy || photoBusy || !form.eventId"><Check :size="17" aria-hidden="true" /> {{ busy ? 'Saving…' : 'Save privately' }}</button><button type="button" class="button button--quiet" :disabled="busy" @click="closeEditor()">{{ mode === 'create' ? 'Skip for now' : 'Cancel' }}</button></div>
        </form>
        <article v-else-if="selected" class="memory-reading">
          <div class="sheet-header"><p class="muted">{{ sgDate(selected.createdAt) }}</p><LockKeyhole :size="18" aria-label="Private" /></div>
          <h2>{{ eventTitle(selected.eventId) }}</h2>
          <RouterLink :to="`/events/${selected.eventId}`" class="event-link">View linked event <ChevronRight :size="15" aria-hidden="true" /></RouterLink>
          <p v-if="selected.text" class="memory-prose">{{ selected.text }}</p>
          <figure v-if="safePhoto(selected.photo)" class="entry-photo"><img :src="safePhoto(selected.photo)" alt="Your attached memory photo" /></figure>
          <div v-if="selected.takeaway" class="reading-note"><h3>What stayed with me</h3><p>{{ selected.takeaway }}</p></div>
          <div v-if="selected.nextTime" class="reading-note"><h3>Next time</h3><p>{{ selected.nextTime }}</p></div>
          <p v-if="selected.updatedAt !== selected.createdAt" class="muted edited-note">Edited {{ sgDateTime(selected.updatedAt) }}</p>
          <div class="button-row"><button type="button" class="button button--quiet" @click="editEntry"><Pencil :size="16" aria-hidden="true" /> Edit memory</button><button type="button" class="button button--quiet" @click="deleteId = selected.id"><Trash2 :size="16" aria-hidden="true" /> Delete</button></div>
          <div v-if="deleteId === selected.id" class="notice delete-confirm" role="alert"><p>Delete this memory and any saved recaps using it? Downloaded copies cannot be removed.</p><div class="button-row"><button class="button button--danger" type="button" :disabled="busy" @click="removeEntry">Delete memory</button><button class="button button--quiet" type="button" @click="deleteId = ''">Keep memory</button></div></div>
        </article>
        <div v-else class="journal-empty">
          <BookOpen :size="34" aria-hidden="true" /><h2>There’s room for your story.</h2><p>A conversation, a first attempt, a reason to go again. Keep as much or as little as you like.</p><button class="button button--primary" type="button" @click="newEntry()">Write your first memory</button><RouterLink to="/discover">Find an event to try</RouterLink>
        </div>
      </section>
    </div>

    <section class="recap-workspace" aria-labelledby="recap-title">
      <div class="section-heading"><div><h2 id="recap-title">A few moments, together</h2><p class="muted">Make a short recap from the memories you choose.</p></div><FileText :size="26" aria-hidden="true" /></div>
      <div class="notice summary-disclosure"><strong>Local text recap</strong><p>This demo copies short extracts from your selected writing. No external AI or network request is used. It does not read photos, infer feelings, or add experiences. Review what it leaves out.</p></div>
      <p v-if="summaryNotice" role="status" class="notice">{{ summaryNotice }}</p><p v-if="summaryError" role="alert" class="notice notice--error">{{ summaryError }}</p>
      <fieldset v-if="entries.length" class="summary-selection" :disabled="hasDraft || summaryBusy"><legend>Choose memories <span class="muted">{{ summaryIds.length }} / {{ MAX_SUMMARY_ENTRIES }}</span></legend><label v-for="entry in entries" :key="entry.id" class="selection-line"><input v-model="summaryIds" type="checkbox" :value="entry.id" :disabled="!summaryIds.includes(entry.id) && summaryIds.length >= MAX_SUMMARY_ENTRIES" /><span><strong>{{ eventTitle(entry.eventId) }}</strong><span class="muted">{{ sgDate(entry.createdAt) }}</span><span class="selection-excerpt">{{ entry.text || entry.takeaway || entry.nextTime || 'A photo memory' }}</span></span></label></fieldset>
      <p v-else class="muted">Save a written memory first. Your original stays yours.</p>
      <button v-if="!hasDraft" class="button button--primary" type="button" :disabled="!canGenerate" @click="generateRecap">{{ summaryBusy ? 'Making your recap…' : 'Make a recap' }}</button>
      <div v-if="hasDraft" class="draft-comparison">
        <section class="source-writing" aria-labelledby="originals-title"><h3 id="originals-title">Your original writing</h3><article v-for="entry in originals" :key="entry.id"><h4>{{ eventTitle(entry.eventId) }}</h4><p v-if="entry.text">{{ entry.text }}</p><p v-if="entry.takeaway"><strong>Takeaway:</strong> {{ entry.takeaway }}</p><p v-if="entry.nextTime"><strong>Next time:</strong> {{ entry.nextTime }}</p></article></section>
        <section class="draft-writing" aria-labelledby="draft-title"><h3 id="draft-title">{{ recapId ? 'Your kept recap' : 'Your recap draft' }}</h3><label v-if="recapEditing" class="field">Edit the wording<textarea v-model="recapText" :maxlength="MAX_RECAP_TEXT" rows="13" /></label><p v-else class="recap-prose">{{ recapText }}</p><div class="button-row"><button class="button button--primary" type="button" :disabled="summaryBusy || !recapText.trim()" @click="keepRecap">{{ summaryBusy ? 'Keeping…' : 'Keep privately' }}</button><button class="button button--quiet" type="button" @click="recapEditing = !recapEditing">{{ recapEditing ? 'Preview' : 'Edit' }}</button><button class="button button--quiet" type="button" :disabled="summaryBusy" @click="discardRecap">{{ recapId ? 'Close without saving' : 'Discard draft' }}</button></div></section>
      </div>
      <details v-if="keptRecaps.length" class="saved-recaps"><summary>Kept recaps ({{ keptRecaps.length }})</summary><article v-for="recap in keptRecaps" :key="recap.id" class="saved-recap"><div><h3>{{ sgDate(recap.createdAt) }}</h3><p class="muted">{{ recap.entryIds.length }} {{ recap.entryIds.length === 1 ? 'memory' : 'memories' }} · Private</p><p class="saved-excerpt">{{ recap.text }}</p></div><div class="button-row"><button class="button button--quiet" type="button" @click="openRecap(recap)">Open recap</button><button class="button button--quiet" type="button" @click="deleteRecapId = recap.id">Delete</button></div><div v-if="deleteRecapId === recap.id" class="notice" role="alert"><p>Delete this saved recap? Your original memories will stay.</p><div class="button-row"><button class="button button--danger" type="button" :disabled="summaryBusy" @click="removeRecap(recap.id)">Delete recap</button><button class="button button--quiet" type="button" @click="deleteRecapId = ''">Cancel</button></div></div></article></details>
    </section>
  </section>
</template>

<style scoped>
.back-link, .event-link, .privacy-line, .sheet-header, .section-heading, .index-title { display: flex; align-items: center; gap: 8px; }
.back-link { width: fit-content; min-height: 44px; text-underline-offset: 4px; }
.journal-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 24px; }
.journal-heading h1 { margin-bottom: 8px; }
.privacy-line { align-items: flex-start; margin-top: 16px; }
.privacy-line svg { flex: none; margin-top: 4px; }
.privacy-line p, .demo-boundary { margin: 0; }
.demo-boundary { margin: 4px 0 24px 25px; max-width: 76ch; font-size: .94rem; }
.journal-board { display: grid; grid-template-columns: minmax(230px, .7fr) minmax(0, 1.6fr); gap: 24px; align-items: start; margin-block: 24px 48px; }
.memory-index { min-width: 0; }
.index-title, .sheet-header, .section-heading { justify-content: space-between; }
.index-title h2 { font-size: 1.35rem; margin: 0; }
.search-field { margin-block: 16px; }
.memory-list { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--line); }
.memory-list li { border-bottom: 1px solid var(--line); }
.memory-tab { width: 100%; text-align: left; padding: 18px 16px; display: grid; gap: 5px; border: 1px solid transparent; background: transparent; color: var(--ink); font: inherit; cursor: pointer; border-radius: 8px; overflow-wrap: anywhere; }
.memory-tab:hover { background: var(--paper); }
.memory-tab.is-selected { background: var(--rail); border-color: var(--control-line); }
.memory-date, .photo-label { font-size: .85rem; color: var(--muted); }
.photo-label { display: flex; align-items: center; gap: 6px; }
.memory-excerpt { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--muted); line-height: 1.45; }
.journal-sheet { min-width: 0; min-height: 390px; padding: clamp(24px, 4vw, 44px); background: var(--paper); border: 1px solid var(--control-line); border-radius: var(--radius); box-shadow: 0 8px 24px #16272008; }
.journal-sheet:focus { outline: none; }
.journal-sheet:focus-visible { outline: 3px solid var(--action); outline-offset: 4px; }
.sheet-header { margin-bottom: 16px; }
.sheet-header p, .sheet-header h2 { margin: 0; }
.memory-reading h2 { line-height: 1.16; overflow-wrap: anywhere; margin: 0 0 10px; }
.event-link { width: fit-content; min-height: 44px; text-underline-offset: 4px; }
.memory-prose { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 1.1rem; line-height: 1.8; margin: 24px 0; }
.reading-note { border-top: 1px solid var(--line); padding-top: 20px; margin-top: 24px; }
.reading-note h3 { font-size: 1rem; margin: 0 0 8px; }
.reading-note p, .source-writing p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; margin: 0 0 12px; }
.edited-note { font-size: .88rem; }
.memory-reading > .button-row { margin-top: 28px; }
.memory-form { gap: 24px; }
.memory-form textarea { resize: vertical; min-height: 100px; }
.prompt-fields { display: grid; gap: 20px; }
.entry-photo { margin: 16px 0; }
.entry-photo img { display: block; max-width: 100%; max-height: 380px; object-fit: contain; border-radius: 6px; }
.entry-photo figcaption { margin-top: 8px; }
.photo-field input { width: 100%; font-size: .95rem; }
.journal-empty { display: flex; min-height: 315px; flex-direction: column; align-items: flex-start; justify-content: center; gap: 16px; }
.journal-empty h2, .journal-empty p { margin: 0; }
.journal-empty p { max-width: 44ch; color: var(--muted); line-height: 1.6; }
.journal-empty > a { min-height: 44px; display: flex; align-items: center; }
.recap-workspace { padding-top: 32px; border-top: 1px solid var(--control-line); }
.section-heading { gap: 24px; margin-bottom: 20px; }
.section-heading h2 { margin: 0 0 6px; }
.section-heading p { margin: 0; }
.summary-disclosure p { max-width: 78ch; margin: 6px 0 0; }
.summary-selection { border: 0; padding: 0; margin: 24px 0; max-height: 340px; overflow-y: auto; }
.summary-selection legend { margin-bottom: 8px; font-weight: 600; }
.summary-selection legend span { margin-left: 10px; font-weight: 400; }
.selection-line { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 6px; border-bottom: 1px solid var(--line); cursor: pointer; }
.selection-line input { width: 20px; height: 20px; accent-color: var(--action); flex: none; }
.selection-line > span { display: grid; gap: 3px; overflow-wrap: anywhere; }
.selection-line .muted { font-size: .88rem; }
.selection-excerpt { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: .95rem; line-height: 1.4; }
.recap-workspace > .muted { margin-block: 16px; }
.draft-comparison { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 28px; margin-block: 28px; }
.source-writing { min-width: 0; }
.source-writing > h3, .draft-writing > h3 { margin: 0 0 20px; font-size: 1.3rem; }
.source-writing article + article { margin-top: 24px; border-top: 1px solid var(--line); padding-top: 16px; }
.source-writing h4 { margin: 0 0 12px; }
.draft-writing { padding: 24px; background: var(--paper); border: 1px solid var(--control-line); border-radius: var(--radius); min-width: 0; }
.recap-prose { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.7; }
.draft-writing .button-row { margin-top: 24px; }
.saved-recaps { margin-top: 32px; border-top: 1px solid var(--line); }
.saved-recaps > summary { padding-block: 18px; cursor: pointer; font-weight: 600; }
.saved-recap { padding: 20px 0; border-top: 1px solid var(--line); }
.saved-recap h3 { margin: 0; font-size: 1.2rem; }
.saved-recap p { margin: 6px 0 14px; }
.saved-excerpt { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-wrap; }
.delete-confirm { margin-top: 20px; }
@media (max-width: 720px) {
  .journal-board, .draft-comparison { grid-template-columns: 1fr; gap: 20px; }
  .journal-board { margin-block: 20px 36px; }
  .memory-list { max-height: 240px; overflow-y: auto; }
  .journal-sheet { padding: 24px 20px; min-height: 0; }
  .draft-writing { padding: 20px; }
  .journal-heading { align-items: flex-start; }
  .journal-heading .button-row { width: 100%; }
  .journal-heading .button { flex: 1 1 auto; }
  .demo-boundary { margin-left: 0; }
}
</style>
