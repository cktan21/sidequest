<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { Send, UserRoundPlus, X } from 'lucide-vue-next'
import type { CampusEvent } from '@/domain/model'
import { useDemoStore } from '@/store/demo'
import { sgDateTime } from '@/domain/time'
import { friendsFor, invitationAvailability, sendInvite } from './social'
import { useSocialAction } from './useSocialAction'

const props = defineProps<{ event: CampusEvent }>()
const demo = useDemoStore()
const open = ref(false)
const selectedId = ref('')
const trigger = ref<HTMLButtonElement>()
const id = useId()
const friends = computed(() => friendsFor(demo.data, demo.person.id))
const upcoming = computed(() => props.event.status === 'published' && Date.parse(props.event.startAt) > Date.parse(demo.now))
const availability = computed(() => selectedId.value ? invitationAvailability(demo.data, demo.person.id, selectedId.value, props.event.id, demo.now) : null)
const { busy, error, message, run } = useSocialAction()
watch([() => demo.person.id, () => props.event.id], () => { open.value = false; selectedId.value = ''; error.value = ''; message.value = '' })

async function closeEditor() {
  open.value = false
  await nextTick()
  trigger.value?.focus()
}

async function invite() {
  const sender = demo.person.id
  const event = props.event.id
  const friend = selectedId.value
  const sent = await run(() => demo.write(draft => sendInvite(draft, sender, friend, event, demo.now)), 'Invitation sent. Each of you still reserves your own place.')
  if (demo.person.id !== sender || props.event.id !== event) { message.value = ''; return }
  if (sent) { selectedId.value = ''; await closeEditor() }
}
</script>

<template>
  <div class="event-invite">
    <button ref="trigger" class="button button--quiet" type="button" :aria-expanded="open" :aria-controls="id" :disabled="!upcoming" @click="open = !open">
      <UserRoundPlus :size="18" aria-hidden="true" /> Invite a friend
    </button>
    <section v-if="open" :id="id" class="invite-editor" aria-label="Invite a friend to this event">
      <div class="split">
        <h3>A little company?</h3>
        <button class="button button--quiet" type="button" aria-label="Close invitation options" @click="closeEditor"><X :size="18" aria-hidden="true" /></button>
      </div>
      <p class="muted">An invitation starts a conversation. It does not reserve a place or share your activity.</p>
      <form v-if="friends.length" class="stack" @submit.prevent="invite">
        <label class="field" :for="`${id}-friend`">Choose a friend
          <select :id="`${id}-friend`" v-model="selectedId" :disabled="busy" required>
            <option value="" disabled>Select a friend</option>
            <option v-for="friend in friends" :key="friend.id" :value="friend.id">{{ friend.name }}</option>
          </select>
        </label>
        <p v-if="availability && !availability.allowed" class="notice">{{ availability.reason }}<span v-if="availability.nextAt"> Try again after {{ sgDateTime(availability.nextAt) }}.</span></p>
        <button class="button button--primary" type="submit" :disabled="busy || !availability?.allowed"><Send :size="17" aria-hidden="true" />{{ busy ? 'Sending…' : 'Send invitation' }}</button>
      </form>
      <div v-else class="empty">
        <p>Add a demo friend to invite them. You can reserve and attend on your own anytime.</p>
        <RouterLink class="button button--quiet" to="/friends">Find friends</RouterLink>
      </div>
      <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    </section>
    <p :class="message ? 'invite-feedback' : 'sr-only'" role="status" aria-live="polite" aria-atomic="true">{{ message }}</p>
  </div>
</template>

<style scoped>
.event-invite { min-width: 0; }
.invite-editor { padding: 1.25rem 0; margin-top: .75rem; border-block: 1px solid var(--line); }
.invite-feedback { color: var(--action); font-weight: 650; margin: .25rem 0 .45rem; }
.invite-editor h3 { margin: 0; }
.invite-editor .stack { margin-top: 1rem; }
.invite-editor .button--primary { justify-self: start; }
</style>
