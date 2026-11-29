<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Mail, MapPin, X } from 'lucide-vue-next'
import type { Invite } from '@/domain/model'
import { sgDateTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { areFriends, latestPlan, respondToInvite } from './social'
import PlanEditor from './PlanEditor.vue'
import { useSocialAction } from './useSocialAction'

const props = defineProps<{ invite: Invite }>()
const demo = useDemoStore()
const editing = ref(false)
const incoming = computed(() => props.invite.toId === demo.person.id)
const other = computed(() => demo.data.people.find(person => person.id === (incoming.value ? props.invite.fromId : props.invite.toId)))
const event = computed(() => demo.data.events.find(event => event.id === props.invite.eventId))
const plan = computed(() => latestPlan(demo.data, props.invite))
const available = computed(() => event.value?.status === 'published' && Date.parse(event.value.startAt) > Date.parse(demo.now) && areFriends(demo.data, props.invite.fromId, props.invite.toId))
const { busy, error, message, run } = useSocialAction()
const status = computed(() => props.invite.status === 'pending' ? 'Awaiting reply' : props.invite.status === 'accepted' ? 'Invitation accepted' : 'Invitation declined')
async function respond(value: 'accepted' | 'declined') {
  await run(() => demo.write(draft => respondToInvite(draft, demo.person.id, props.invite.id, value, demo.now)), value === 'accepted' ? 'Invitation accepted. Reserve your own place on the event page.' : 'Invitation declined. Your reservations are unchanged.')
}
</script>

<template>
  <article class="invite-row">
    <div class="invite-topline"><Mail :size="18" aria-hidden="true" /><span>{{ incoming ? `${other?.name ?? 'A friend'} invited you` : `You invited ${other?.name ?? 'a friend'}` }}</span><span class="status">{{ status }}</span></div>
    <h3><RouterLink :to="`/events/${invite.eventId}`">{{ event?.title ?? 'Event unavailable' }}</RouterLink></h3>
    <p v-if="event" class="muted">{{ sgDateTime(event.startAt) }} · {{ event.venue }}</p>
    <p v-if="!available && invite.status === 'pending'" class="notice">This invitation is no longer available. The event may have started or changed.</p>
    <div class="button-row">
      <template v-if="incoming && invite.status === 'pending'">
        <button class="button button--primary" type="button" :disabled="busy || !available" @click="respond('accepted')"><Check :size="17" aria-hidden="true" /> Accept invitation</button>
        <button class="button button--quiet" type="button" :disabled="busy" @click="respond('declined')"><X :size="17" aria-hidden="true" /> Decline</button>
      </template>
      <button v-if="invite.status === 'accepted' && available && (!plan || plan.status === 'cancelled' || plan.status === 'declined')" class="button button--quiet" type="button" :aria-expanded="editing" @click="editing = !editing"><MapPin :size="17" aria-hidden="true" /> Suggest a meeting</button>
      <RouterLink v-if="event" class="button button--quiet" :to="`/events/${event.id}`">View event &amp; reservation</RouterLink>
    </div>
    <p v-if="invite.status === 'accepted'" class="muted booking-note">An accepted invitation is not an event reservation.</p>
    <PlanEditor v-if="editing && event" :invite-id="invite.id" :event="event" @saved="editing = false" @cancel="editing = false" />
    <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    <p v-if="message" class="notice status--success" role="status">{{ message }}</p>
  </article>
</template>

<style scoped>
.invite-row { padding-block: 1.5rem; border-top: 1px solid var(--line); min-width: 0; }
.invite-topline { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; color: var(--muted); }
.invite-topline .status { margin-left: auto; }
.invite-row h3 { margin: .6rem 0 .25rem; font-size: 1.3rem; overflow-wrap: anywhere; }
.invite-row h3 a { color: var(--ink); text-decoration-thickness: 1px; text-underline-offset: 4px; }
.invite-row .button-row { margin-top: 1rem; }
.booking-note { font-size: .95rem; }
@media (max-width: 520px) { .invite-topline .status { margin-left: 0; } }
</style>
