<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { Save, Eye, X } from 'lucide-vue-next'
import { categories, type CampusEvent } from '@/domain/model'
import { sgInput, fromSgInput } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { refreshOffers } from '@/features/booking/commands'
import { emptyEvent, saveEvent, type EventDetails } from './commands'
import EventPreview from './EventPreview.vue'

const props = defineProps<{ event?: CampusEvent }>()
const emit = defineEmits<{ saved: [id: string]; close: [] }>()
const demo = useDemoStore()
const form = reactive<EventDetails>({ ...(props.event || emptyEvent(demo.now)) })
const start = ref(sgInput(form.startAt))
const end = ref(sgInput(form.endAt))
const preview = ref(false)
const busy = ref(false)
const error = ref('')
const errorBox = ref<HTMLElement>()
const hostName = computed(() => demo.data.organisers.find(item => item.id === demo.person.organiserId)?.name || 'Your group')
const previewEvent = computed(() => {
  let startAt = ''; let endAt = ''
  try { startAt = fromSgInput(start.value) } catch { /* Preview also works while dates are incomplete. */ }
  try { endAt = fromSgInput(end.value) } catch { /* Validation explains the missing value on save. */ }
  return { ...form, startAt, endAt }
})
const bookingLocked = computed(() => Boolean(props.event && demo.data.registrations.some(row => row.eventId === props.event?.id && ['confirmed', 'requested', 'waitlisted', 'offered'].includes(row.status))))

async function save() {
  if (busy.value) return
  error.value = ''; busy.value = true
  try {
    const details = { ...form, startAt: fromSgInput(start.value), endAt: fromSgInput(end.value), cost: Number(form.cost), capacity: Number(form.capacity) }
    const id = await demo.write(draft => {
      const result = saveEvent(draft, demo.person.id, details, demo.now, props.event?.id)
      refreshOffers(draft, demo.now)
      return result
    })
    emit('saved', id)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Your event could not be saved. Please try again.'
    await nextTick()
    errorBox.value?.focus()
  } finally { busy.value = false }
}
</script>

<template>
  <section class="panel stack event-editor" aria-labelledby="event-editor-title">
    <div class="split">
      <div><h2 id="event-editor-title">{{ event ? 'Edit this session' : 'Create an event' }}</h2><p class="muted">Hosted by {{ hostName }} · All times are Singapore time.</p></div>
      <button class="button button--quiet" type="button" :disabled="busy" @click="emit('close')"><X aria-hidden="true" />Close editor</button>
    </div>
    <p class="notice">{{ event?.status === 'published' ? 'Saving practical changes notifies current participants in their SideQuest inbox.' : 'Save a draft, review the student preview, then publish when it is ready.' }}</p>
    <p v-if="error" ref="errorBox" class="notice notice--error" role="alert" tabindex="-1">{{ error }}</p>
    <div class="button-row"><button type="button" class="button" :aria-expanded="preview" @click="preview = !preview"><Eye aria-hidden="true" />{{ preview ? 'Hide preview' : 'Preview listing' }}</button></div>
    <EventPreview v-if="preview" :event="previewEvent" :host-name="hostName" class="form-preview" />
    <form class="stack" @submit.prevent="save">
      <fieldset :disabled="busy">
        <legend>The invitation</legend>
        <div class="field"><label for="event-title">Event title</label><input id="event-title" v-model="form.title" maxlength="120" required placeholder="For example, Sketch and stroll at Fort Canning" /></div>
        <div class="form-pair">
          <div class="field"><label for="event-category">Primary category</label><select id="event-category" v-model="form.category"><option v-for="category in categories" :key="category">{{ category }}</option></select></div>
          <div class="field"><label for="event-language">Language</label><input id="event-language" v-model="form.language" maxlength="120" placeholder="English, Mandarin, or multilingual" /></div>
        </div>
        <div class="field"><label for="event-summary">Short invitation</label><textarea id="event-summary" v-model="form.summary" rows="2" maxlength="240" placeholder="A sentence about the experience and who it is for." /><small class="muted">{{ form.summary.length }}/240 characters</small></div>
        <div class="field"><label for="event-description">What participants will do</label><textarea id="event-description" v-model="form.description" rows="4" maxlength="4000" /></div>
        <label class="check"><input v-model="form.beginnerFriendly" type="checkbox" />This session welcomes beginners</label>
      </fieldset>
      <fieldset :disabled="busy">
        <legend>Time, place and commitment</legend>
        <div class="form-pair"><div class="field"><label for="event-start">Starts · Singapore time</label><input id="event-start" v-model="start" type="datetime-local" required /></div><div class="field"><label for="event-end">Ends · Singapore time</label><input id="event-end" v-model="end" type="datetime-local" required /></div></div>
        <div class="field"><label for="event-venue">Venue</label><input id="event-venue" v-model="form.venue" maxlength="200" placeholder="Full building or park name" /></div>
        <div class="field"><label for="event-meeting">Exact meeting point</label><input id="event-meeting" v-model="form.meetingPoint" maxlength="300" placeholder="Include the entrance, level or a visible landmark" /></div>
        <div class="form-pair"><div class="field"><label for="event-cost">Cost per person · S$</label><input id="event-cost" v-model.number="form.cost" type="number" min="0" max="10000" step="0.01" required /><small class="muted">Enter 0 for free. Payments are arranged with the host.</small></div><div class="field"><label for="event-capacity">Capacity</label><input id="event-capacity" v-model.number="form.capacity" type="number" min="1" max="1000" step="1" required /><small class="muted">Includes confirmed and unexpired offered places.</small></div></div>
      </fieldset>
      <fieldset :disabled="busy">
        <legend>A useful first visit</legend>
        <div class="field"><label for="event-welcome">The first few minutes</label><textarea id="event-welcome" v-model="form.firstMinutes" rows="3" maxlength="1000" placeholder="Who greets newcomers, and what happens first?" /></div>
        <div class="field"><label for="event-eligibility">Who can join</label><textarea id="event-eligibility" v-model="form.eligibility" rows="2" maxlength="1000" placeholder="State any experience, membership or age requirements. Say if none apply." /></div>
        <div class="field"><label for="event-preparation">What to bring or prepare</label><textarea id="event-preparation" v-model="form.preparation" rows="2" maxlength="1000" /></div>
        <div class="field"><label for="event-access">Accessibility and comfort</label><textarea id="event-access" v-model="form.accessibility" rows="3" maxlength="1000" placeholder="Step-free access, seating, sensory conditions and who to contact." /></div>
        <label class="check"><input v-model="form.screening" type="checkbox" :disabled="bookingLocked" />Review requests before offering a place</label>
        <p class="muted">{{ bookingLocked ? 'The booking method is locked while there are active registrations.' : 'Without host review, available places are reserved directly. Full sessions use a waitlist.' }}</p>
        <div class="field"><label for="event-service">Service-hours status</label><select id="event-service" v-model="form.serviceStatus"><option value="not-applicable">Not applicable</option><option value="not-approved">Not approved for service hours</option><option value="illustrative-approved">Illustrative approved status · demo only</option></select><small class="muted">SideQuest attendance does not certify official service hours or university endorsement.</small></div>
      </fieldset>
      <fieldset :disabled="busy">
        <legend>Media and arrival</legend>
        <p class="muted">Use assets included in this demo under media/. A clear text-only listing is also supported.</p>
        <div class="field"><label for="event-poster">Poster path · optional</label><input id="event-poster" v-model="form.poster" placeholder="media/your-poster.svg" /></div>
        <div class="field"><label for="event-poster-alt">Poster image description</label><input id="event-poster-alt" v-model="form.posterAlt" maxlength="300" placeholder="Describe the image without repeating every event fact" /></div>
        <div class="form-pair"><div class="field"><label for="event-video">Video path · optional</label><input id="event-video" v-model="form.video" placeholder="media/your-video.mp4" /></div><div class="field"><label for="event-captions">Captions path</label><input id="event-captions" v-model="form.captions" placeholder="media/your-captions.vtt" /></div></div>
        <div class="field"><label for="event-code">Session check-in code</label><input id="event-code" v-model="form.checkInCode" minlength="4" maxlength="24" pattern="[A-Za-z0-9-]{4,24}" autocomplete="off" /><small class="muted">Share it at the meeting point. Student check-in stays pending until you confirm attendance.</small></div>
      </fieldset>
      <div class="button-row form-actions"><button class="button button--primary" type="submit" :disabled="busy"><Save aria-hidden="true" />{{ busy ? 'Saving…' : event ? 'Save changes' : 'Save draft' }}</button><button class="button" type="button" :disabled="busy" @click="emit('close')">Discard edits</button></div>
    </form>
  </section>
</template>

<style scoped>
.event-editor { min-width:0 }
fieldset { border:0; padding:1rem 0 0; margin:0; display:grid; gap:1rem; min-width:0; border-top:1px solid var(--line) }
legend { font:700 1.45rem/1.2 var(--font-display); padding:0 .6rem 0 0 }
.form-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem }
.check { display:flex; gap:.65rem; align-items:center; min-height:44px; cursor:pointer }
.check input { width:1.2rem; height:1.2rem; accent-color:var(--action); flex:none }
.form-preview { padding:1rem; border:1px solid var(--control-line); border-radius:var(--radius); max-width:36rem }
.form-actions { border-top:1px solid var(--line); padding-top:1rem }
@media(max-width:640px) { .form-pair { grid-template-columns:1fr } }
</style>
