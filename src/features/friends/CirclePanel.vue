<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Flag, Plus, Users, X } from 'lucide-vue-next'
import { useDemoStore } from '@/store/demo'
import { sgDate } from '@/domain/time'
import { circleProgress, createCircle, friendsFor, leaveCircle, respondToCircle } from './social'
import { useSocialAction } from './useSocialAction'

const demo = useDemoStore()
const creating = ref(false)
const name = ref('A month of good company')
const selected = ref<string[]>([])
const leavingId = ref<string | null>(null)
const friends = computed(() => friendsFor(demo.data, demo.person.id))
const availableFriends = computed(() => friends.value.filter(friend => !friend.preferences.muteInvites))
const circles = computed(() => demo.data.circles.filter(circle => circle.members.some(member => member.personId === demo.person.id && member.status !== 'declined')).map(circle => ({ circle, membership: circle.members.find(member => member.personId === demo.person.id)!, progress: circleProgress(demo.data, circle, demo.now), owner: demo.data.people.find(person => person.id === circle.ownerId) })).sort((a, b) => Number(a.progress.ended) - Number(b.progress.ended) || Date.parse(b.circle.startAt) - Date.parse(a.circle.startAt)))
const currentCircles = computed(() => circles.value.filter(entry => !entry.progress.ended))
const pastCircles = computed(() => circles.value.filter(entry => entry.progress.ended && entry.membership.status === 'accepted'))
const { busy, error, message, run } = useSocialAction()
watch(() => demo.person.id, () => { creating.value = false; selected.value = []; leavingId.value = null; error.value = ''; message.value = '' })
async function create() {
  if (await run(() => demo.write(draft => createCircle(draft, demo.person.id, name.value, selected.value, demo.now)), 'Circle created. Your three friends can choose whether to join.')) { creating.value = false; selected.value = [] }
}
async function respond(id: string, response: 'accepted' | 'declined') {
  await run(() => demo.write(draft => respondToCircle(draft, demo.person.id, id, response, demo.now)), response === 'accepted' ? 'You joined the circle. Only attendance from now can contribute; your sharing settings are unchanged.' : 'Circle invitation declined. Your events and sharing choices stay the same.')
}
async function leave(id: string) {
  if (await run(() => demo.write(draft => leaveCircle(draft, demo.person.id, id)), 'You left the circle. Your personal activity and event places are unchanged.')) leavingId.value = null
}
</script>

<template>
  <section id="circles" class="circle-section" aria-labelledby="circles-heading">
    <div class="circle-heading"><div><h2 id="circles-heading">Circle quests</h2><p class="muted">Four friends. Three people taking part. Thirty days to make it happen.</p></div><button v-if="demo.person.role === 'student'" class="button button--quiet" type="button" :aria-expanded="creating" @click="creating = !creating"><Plus :size="18" aria-hidden="true" /> Start a circle</button></div>
    <p class="circle-rule">Accepting a circle invitation shares group progress only. Each person contributes once, from organiser-confirmed attendance after joining. Event histories and leaderboard choices stay private.</p>
    <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    <p v-if="message" class="notice status--success" role="status">{{ message }}</p>

    <form v-if="creating" class="circle-form panel stack" @submit.prevent="create">
      <h3>Bring your circle together</h3>
      <label class="field" for="circle-name">Circle name<input id="circle-name" v-model="name" type="text" minlength="3" maxlength="60" required :disabled="busy" /></label>
      <fieldset :disabled="busy"><legend>Invite three friends · {{ selected.length }} of 3 selected</legend><p class="muted">You are the fourth member. Friends join only when they accept.</p>
        <label v-for="friend in availableFriends" :key="friend.id" class="circle-friend"><input v-model="selected" type="checkbox" :value="friend.id" :disabled="selected.length >= 3 && !selected.includes(friend.id)" /><span>{{ friend.name }}</span></label>
        <p v-if="availableFriends.length < 3" class="notice">You need three friends who are accepting invitations. <RouterLink to="/friends">Find friends</RouterLink> or try later.</p>
      </fieldset>
      <p class="muted">The 30-day window starts when you create this circle. Nobody is added to an event or a leaderboard.</p>
      <div class="button-row"><button class="button button--primary" type="submit" :disabled="busy || selected.length !== 3"><Users :size="18" aria-hidden="true" />{{ busy ? 'Creating…' : 'Create and invite' }}</button><button class="button button--quiet" type="button" :disabled="busy" @click="creating = false">Cancel</button></div>
    </form>

    <div v-if="!currentCircles.length" class="empty circle-empty"><Users :size="28" aria-hidden="true" /><p>No active circle yet. Invite three friends or keep exploring at your own pace.</p><RouterLink class="button button--quiet" to="/discover">Find your next event</RouterLink></div>
    <article v-for="{ circle, membership, progress, owner } in currentCircles" :key="circle.id" class="circle-row">
      <div class="split"><h3>{{ circle.name }}</h3><span class="status" :class="{ 'status--success': progress.complete && membership.status === 'accepted' }">{{ membership.status === 'pending' ? 'You are invited' : progress.complete ? 'Quest complete' : 'In progress' }}</span></div>
      <p class="muted">{{ circle.ownerId === demo.person.id ? 'Started by you' : `Started by ${owner?.name ?? 'a friend'}` }} · {{ sgDate(circle.startAt) }} – {{ sgDate(circle.endAt) }}</p>
      <template v-if="membership.status === 'pending'">
        <p>{{ owner?.name ?? 'A friend' }} invited you to join this four-person circle. Attendance before you accept will not count.</p>
        <div class="button-row"><button class="button button--primary" type="button" :disabled="busy" @click="respond(circle.id, 'accepted')"><Check :size="17" aria-hidden="true" /> Join circle</button><button class="button button--quiet" type="button" :disabled="busy" @click="respond(circle.id, 'declined')"><X :size="17" aria-hidden="true" /> Decline</button></div>
      </template>
      <template v-else>
        <div class="quest-progress"><span :id="`circle-progress-${circle.id}`">{{ Math.min(progress.count, progress.target) }} of {{ progress.target }} members have attended</span><progress :aria-labelledby="`circle-progress-${circle.id}`" :value="Math.min(progress.count, progress.target)" :max="progress.target"></progress></div>
        <p class="muted">{{ progress.acceptedCount }} of 4 joined<span v-if="progress.pendingCount"> · {{ progress.pendingCount }} {{ progress.pendingCount === 1 ? 'invitation' : 'invitations' }} pending</span>. Individual contributions are not displayed.</p>
        <p v-if="progress.complete" class="circle-complete"><Flag :size="18" aria-hidden="true" /> Your circle made time to take part. Keep going at a pace that suits you.</p>
        <div class="button-row"><RouterLink class="button button--quiet" to="/discover">Explore events</RouterLink><button class="button button--quiet" type="button" :disabled="busy" @click="leavingId = leavingId === circle.id ? null : circle.id">Leave circle</button></div>
        <div v-if="leavingId === circle.id" class="notice"><p>Leave this circle? Your contribution will be removed from its group total. Your personal progress stays.</p><div class="button-row"><button class="button button--danger" type="button" :disabled="busy" @click="leave(circle.id)">Confirm leave</button><button class="button button--quiet" type="button" @click="leavingId = null">Stay in circle</button></div></div>
      </template>
    </article>
    <details v-if="pastCircles.length" class="past-circles"><summary>Past circles ({{ pastCircles.length }})</summary><article v-for="{ circle, progress } in pastCircles" :key="circle.id" class="circle-row"><h3>{{ circle.name }}</h3><p>{{ progress.complete ? 'Quest complete' : 'Window finished' }} · {{ Math.min(progress.count, progress.target) }} of 3 members attended by {{ sgDate(circle.endAt) }}.</p><p class="muted">Every confirmed attendance still counts toward personal activity.</p></article></details>
  </section>
</template>

<style scoped>
.circle-section { scroll-margin-top: 1rem; }
.circle-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; }
.circle-heading h2 { margin: 0 0 .5rem; }.circle-heading p { margin: 0; }
.circle-heading > .button { flex-shrink: 0; }
.circle-rule { max-width: 72ch; line-height: 1.55; }
.circle-form { margin-block: 1.5rem; background: var(--rail); padding: 1.5rem; }
.circle-form h3 { margin: 0; }.circle-form fieldset { padding: 0; border: 0; min-width: 0; }
.circle-form legend { font-weight: 700; }
.circle-friend { display: flex; gap: .75rem; align-items: center; min-height: 44px; padding-block: .4rem; cursor: pointer; }
.circle-friend input { width: 20px; height: 20px; accent-color: var(--action); }
.circle-row { border-top: 1px solid var(--line); padding-block: 1.5rem; }
.circle-row h3 { margin: 0; font-size: 1.35rem; overflow-wrap: anywhere; }
.circle-row .split { gap: .75rem; flex-wrap: wrap; }
.quest-progress { display: grid; gap: .6rem; margin-block: 1.25rem .5rem; max-width: 34rem; }
.quest-progress > span { font-weight: 700; }
.quest-progress progress { width: 100%; height: 12px; accent-color: var(--action); border-radius: 4px; overflow: hidden; border: 1px solid var(--control-line); background: var(--rail); }
.quest-progress progress::-webkit-progress-bar { background: var(--rail); }.quest-progress progress::-webkit-progress-value { background: var(--action); }.quest-progress progress::-moz-progress-bar { background: var(--action); }
.circle-complete { display: flex; gap: .6rem; align-items: center; }
.circle-empty { text-align: left; margin-block: 1.25rem; }
.past-circles summary { cursor: pointer; color: var(--action); font-weight: 600; min-height: 44px; padding-block: .75rem; }
@media (max-width: 520px) { .circle-form { padding: 1rem; }.circle-heading { gap: .75rem; }.circle-row .button-row { gap: .5rem; } }
</style>
