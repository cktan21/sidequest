<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Check, Clock3, MapPin } from 'lucide-vue-next'
import type { CampusEvent } from '@/domain/model'
import { addHours, currentTime, sgDateTime, sgInput } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { removeArrivalPlan, saveArrivalPlan } from './schedule'

const props = defineProps<{ event: CampusEvent }>()
const demo = useDemoStore()
const plan = computed(() => demo.data.arrivalPlans.find((item) => item.personId === demo.person.id && item.eventId === props.event.id))
const canPlan = computed(() => props.event.status === 'published' && Date.parse(props.event.startAt) > Date.parse(demo.now) &&
  demo.data.registrations.some((item) => item.eventId === props.event.id && item.personId === demo.person.id && item.status === 'confirmed'))
const editing = ref(false)
const busy = ref(false)
const leaveAt = ref('')
const origin = ref('')
const error = ref('')
const status = ref('')
const originField = ref<HTMLInputElement>()
const editButton = ref<HTMLButtonElement>()

watch(() => [demo.person.id, props.event.id], () => { editing.value = false; error.value = ''; status.value = '' })

async function edit() {
  const suggested = addHours(props.event.startAt, -.5)
  leaveAt.value = plan.value ? sgInput(plan.value.leaveAt) : Date.parse(suggested) > Date.parse(demo.now) ? sgInput(suggested) : ''
  origin.value = plan.value?.from ?? ''
  status.value = ''
  error.value = ''
  editing.value = true
  await nextTick()
  originField.value?.focus()
}

async function closeEditor() {
  editing.value = false
  error.value = ''
  await nextTick()
  editButton.value?.focus()
}

async function changePlan(remove = false) {
  if (busy.value) return
  const personId = demo.person.id
  const eventId = props.event.id
  const leaveInput = leaveAt.value
  const originInput = origin.value
  busy.value = true
  status.value = ''
  error.value = ''
  try {
    await demo.write((draft) => remove
      ? removeArrivalPlan(draft, personId, eventId)
      : saveArrivalPlan(draft, personId, eventId, currentTime(draft.clock), leaveInput, originInput))
    if (demo.person.id === personId && props.event.id === eventId) {
      status.value = remove ? 'Arrival plan removed.' : 'Arrival plan saved.'
      busy.value = false
      await closeEditor()
    }
  } catch (reason) {
    if (demo.person.id === personId && props.event.id === eventId) error.value = reason instanceof Error ? reason.message : 'The arrival plan could not be updated. Try again.'
  } finally { busy.value = false }
}
</script>

<template>
  <div class="arrival-plan stack">
    <div class="arrival-place">
      <MapPin aria-hidden="true" />
      <div>
        <strong>Where to meet</strong>
        <p>{{ event.meetingPoint || event.venue }}</p>
      </div>
    </div>
    <div v-if="plan && !editing" class="arrival-place">
      <Clock3 aria-hidden="true" />
      <div>
        <strong>Leave {{ plan.from }}</strong>
        <p>{{ sgDateTime(plan.leaveAt) }} SGT</p>
      </div>
    </div>
    <form v-if="editing && canPlan" class="stack" @submit.prevent="changePlan()">
      <div class="arrival-fields">
        <label class="field">
          <span>Leaving from</span>
          <input ref="originField" v-model="origin" required maxlength="120" placeholder="e.g. School of Economics lobby" />
        </label>
        <label class="field">
          <span>Leave at (Singapore time)</span>
          <input v-model="leaveAt" required type="datetime-local" :max="sgInput(event.startAt)" />
        </label>
      </div>
      <p class="muted">This plan is private and does not change your event reservation.</p>
      <div class="button-row">
        <button class="button button--primary" type="submit" :disabled="busy">Save arrival plan</button>
        <button class="button button--quiet" type="button" :disabled="busy" @click="closeEditor">Cancel edit</button>
      </div>
    </form>
    <div v-else-if="canPlan || plan" class="button-row">
      <button v-if="canPlan" ref="editButton" class="button button--quiet" type="button" :disabled="busy" @click="edit">{{ plan ? 'Edit arrival plan' : 'Plan my arrival' }}</button>
      <button v-if="plan" class="button button--quiet" type="button" :disabled="busy" @click="changePlan(true)">Remove arrival plan</button>
    </div>
    <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
    <p v-if="status" class="arrival-place" role="status"><Check aria-hidden="true" />{{ status }}</p>
  </div>
</template>

<style scoped>
.arrival-place { display:flex; gap:.55rem; align-items:baseline; overflow-wrap:anywhere; }
.arrival-place svg { align-self:flex-start; margin-top:.15rem; color:var(--action); }
.arrival-fields { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap:.75rem; }
.arrival-fields input { min-width:0; }
</style>
