<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Clock3, MapPin, Pencil, X } from 'lucide-vue-next'
import type { SharedPlan } from '@/domain/model'
import { useDemoStore } from '@/store/demo'
import { sgDateTime } from '@/domain/time'
import { areFriends, cancelPlan, respondToPlan, sharedPlanState } from './social'
import PlanEditor from './PlanEditor.vue'
import { useSocialAction } from './useSocialAction'

const props = defineProps<{ plan: SharedPlan }>()
const demo = useDemoStore()
const editing = ref(false)
const event = computed(() => demo.data.events.find(event => event.id === props.plan.eventId))
const partner = computed(() => demo.data.people.find(person => person.id === (props.plan.creatorId === demo.person.id ? props.plan.partnerId : props.plan.creatorId)))
const state = computed(() => sharedPlanState(demo.data, props.plan, demo.now))
const upcoming = computed(() => event.value?.status === 'published' && Date.parse(event.value.startAt) > Date.parse(demo.now))
const editable = computed(() => upcoming.value && areFriends(demo.data, props.plan.creatorId, props.plan.partnerId) && !['cancelled', 'declined'].includes(props.plan.status))
const isRecipient = computed(() => props.plan.partnerId === demo.person.id)
const { busy, error, message, run } = useSocialAction()
async function respond(response: 'accepted' | 'declined') {
  await run(() => demo.write(draft => respondToPlan(draft, demo.person.id, props.plan.id, response, demo.now)), response === 'accepted' ? 'You both agreed to this meeting. Your event places are separate.' : 'Meeting declined. Your own event place is unchanged.')
}
async function cancel() {
  await run(() => demo.write(draft => cancelPlan(draft, demo.person.id, props.plan.id, demo.now)), 'Meeting cancelled. Your own event reservation stays as it is.')
}
</script>

<template>
  <article class="meeting-row">
    <div class="split"><h3>Meet {{ partner?.name ?? 'your friend' }}</h3><span class="status" :class="{ 'status--warning': state.status === 'changed', 'status--success': state.status === 'accepted' }">{{ state.label }}</span></div>
    <RouterLink class="event-link" :to="`/events/${plan.eventId}`">{{ event?.title ?? 'Event unavailable' }}</RouterLink>
    <dl class="meeting-facts">
      <div><dt><MapPin :size="17" aria-hidden="true" />Where</dt><dd>{{ plan.location }}</dd></div>
      <div><dt><Clock3 :size="17" aria-hidden="true" />When</dt><dd>{{ sgDateTime(plan.at) }} <span class="muted">SGT</span></dd></div>
    </dl>
    <p class="notice" :class="{ 'status--warning': state.status === 'changed' }">{{ state.detail }}</p>
    <p v-if="plan.status === 'pending' && !isRecipient" class="muted">Your proposal is your agreement. {{ partner?.name ?? 'Your friend' }} still needs to accept.</p>
    <div v-if="editable" class="button-row">
      <template v-if="plan.status === 'pending' && isRecipient">
        <button class="button button--primary" type="button" :disabled="busy || state.status === 'changed'" @click="respond('accepted')"><Check :size="17" aria-hidden="true" /> Agree to meeting</button>
        <button class="button button--quiet" type="button" :disabled="busy" @click="respond('declined')">Decline meeting</button>
      </template>
      <button class="button button--quiet" type="button" :aria-expanded="editing" :disabled="busy" @click="editing = !editing"><Pencil :size="16" aria-hidden="true" /> Change details</button>
      <button class="button button--quiet" type="button" :disabled="busy" @click="cancel"><X :size="17" aria-hidden="true" /> Cancel meeting</button>
    </div>
    <PlanEditor v-if="editing && event && editable" :invite-id="plan.inviteId" :event="event" :plan="plan" @saved="editing = false" @cancel="editing = false" />
    <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    <p v-if="message" class="notice status--success" role="status">{{ message }}</p>
  </article>
</template>

<style scoped>
.meeting-row { padding-block: 1.5rem; border-top: 1px solid var(--line); min-width: 0; }
.meeting-row h3 { font-size: 1.3rem; margin: 0; }
.meeting-row .split { gap: .75rem; flex-wrap: wrap; }
.event-link { display: inline-block; margin: .5rem 0 .75rem; color: var(--action); }
.meeting-facts { display: grid; gap: .75rem; margin: 0 0 1rem; }
.meeting-facts div { display: grid; grid-template-columns: 4.5rem 1fr; gap: .75rem; }
.meeting-facts dt { display: flex; align-items: center; gap: .4rem; color: var(--muted); }
.meeting-facts dd { margin: 0; overflow-wrap: anywhere; }
</style>
