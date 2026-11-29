<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { MapPin } from 'lucide-vue-next'
import type { CampusEvent, SharedPlan } from '@/domain/model'
import { useDemoStore } from '@/store/demo'
import { addHours, fromSgInput, sgInput } from '@/domain/time'
import { proposePlan } from './social'
import { useSocialAction } from './useSocialAction'

const props = defineProps<{ inviteId: string; event: CampusEvent; plan?: SharedPlan }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()
const demo = useDemoStore()
const id = useId()
const defaultAt = computed(() => {
  const suggested = addHours(props.event.startAt, -.25)
  return Date.parse(suggested) > Date.parse(demo.now) ? suggested : props.event.startAt
})
const at = ref(sgInput(props.plan?.at ?? defaultAt.value))
const location = ref(props.plan?.location ?? props.event.meetingPoint)
const { busy, error, run } = useSocialAction()
async function save() {
  const saved = await run(async () => {
    const meetingAt = fromSgInput(at.value)
    await demo.write(draft => proposePlan(draft, demo.person.id, props.inviteId, { at: meetingAt, location: location.value }, demo.now))
  })
  if (saved) emit('saved')
}
</script>

<template>
  <form class="plan-editor stack" @submit.prevent="save">
    <h4>{{ plan ? 'Suggest a new arrangement' : 'Suggest where to meet' }}</h4>
    <label class="field" :for="`${id}-where`">Meeting point
      <input :id="`${id}-where`" v-model="location" type="text" minlength="3" maxlength="160" autocomplete="off" placeholder="For example, beside the main entrance" required :disabled="busy" />
    </label>
    <label class="field" :for="`${id}-when`">Date and time · Singapore
      <input :id="`${id}-when`" v-model="at" type="datetime-local" :max="sgInput(event.endAt)" :min="sgInput(demo.now)" required :disabled="busy" />
    </label>
    <p class="muted">{{ plan ? 'Changing the details replaces the previous arrangement.' : 'Sending this is your agreement to the details.' }} Your friend must accept before the meeting is agreed.</p>
    <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    <div class="button-row">
      <button class="button button--primary" type="submit" :disabled="busy"><MapPin :size="17" aria-hidden="true" />{{ busy ? 'Saving…' : 'Send meeting proposal' }}</button>
      <button class="button button--quiet" type="button" :disabled="busy" @click="emit('cancel')">Keep current plans</button>
    </div>
  </form>
</template>

<style scoped>
.plan-editor { padding-block: 1.25rem; margin-top: 1rem; border-top: 1px solid var(--line); }
.plan-editor h4 { margin: 0; font-size: 1.15rem; }
.plan-editor p { margin: 0; }
</style>
