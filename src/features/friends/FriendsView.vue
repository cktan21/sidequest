<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, BellOff, Search, ShieldCheck, UserRoundPlus, Users, X } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import type { Person } from '@/domain/model'
import { directorySearch, PARTICIPATION_SHARING_DESCRIPTION, studentNickname, studentProfileLink } from '@/domain/profileLinks'
import { useDemoStore } from '@/store/demo'
import { addFriend, friendsFor, removeFriend, setSocialPreference } from './social'
import type { SocialPreference } from './social'
import InvitationCard from './InvitationCard.vue'
import MeetingPlanCard from './MeetingPlanCard.vue'
import { useSocialAction } from './useSocialAction'

const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const search = ref(directorySearch(route.query.q))
const removing = ref<string | null>(null)
const { busy, error, message, run } = useSocialAction()
const friends = computed(() => friendsFor(demo.data, demo.person.id))
const searchTerm = computed(() => search.value.trim().toLocaleLowerCase())
function matchesSearch(person: Person) {
  const term = searchTerm.value
  return !term || person.name.toLocaleLowerCase().includes(term) || !!studentNickname(person)?.toLocaleLowerCase().includes(term)
}
const filteredFriends = computed(() => friends.value.filter(matchesSearch))
const suggestions = computed(() => demo.data.people.filter(person => person.id !== demo.person.id && person.role === 'student' && !friends.value.some(friend => friend.id === person.id) && matchesSearch(person)).slice(0, 8))
const invitations = computed(() => demo.data.invites.filter(invite => [invite.fromId, invite.toId].includes(demo.person.id)).sort((a, b) => {
  const incoming = (invite: typeof a) => invite.status === 'pending' && invite.toId === demo.person.id ? 0 : 1
  return incoming(a) - incoming(b) || Date.parse(b.createdAt) - Date.parse(a.createdAt)
}))
const currentInvites = computed(() => invitations.value.filter(invite => invite.status !== 'declined' && demo.data.events.some(event => event.id === invite.eventId && event.status === 'published' && Date.parse(event.startAt) > Date.parse(demo.now))))
const earlierInvites = computed(() => invitations.value.filter(invite => !currentInvites.value.includes(invite)))
const latestPlans = computed(() => {
  const plans = new Map<string, typeof demo.data.sharedPlans[number]>()
  for (const plan of demo.data.sharedPlans) {
    if ([plan.creatorId, plan.partnerId].includes(demo.person.id)) plans.set(`${plan.eventId}:${[plan.creatorId, plan.partnerId].sort().join(':')}`, plan)
  }
  return [...plans.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
})
const activePlans = computed(() => latestPlans.value.filter(plan => !['cancelled', 'declined'].includes(plan.status) && Date.parse(plan.at) >= Date.parse(demo.now)))
const earlierPlans = computed(() => latestPlans.value.filter(plan => !activePlans.value.includes(plan)))
const sharingOptions: { key: SocialPreference; label: string; description: string }[] = [
  { key: 'shareStats', label: 'Participation stats', description: PARTICIPATION_SHARING_DESCRIPTION },
  { key: 'shareEvents', label: 'Event activity', description: 'Your confirmed reservations and attended events.' },
  { key: 'sharePatches', label: 'Earned patches', description: 'The patches earned through confirmed attendance.' },
]
watch(search, (value) => {
  const q = directorySearch(value) || undefined
  if (route.path === '/friends' && q !== route.query.q) void router.replace({ path: '/friends', query: { ...route.query, q }, hash: route.hash })
})
watch(() => demo.person.id, () => { search.value = ''; removing.value = null; error.value = ''; message.value = '' })
async function add(id: string) {
  await run(() => demo.write(draft => addFriend(draft, demo.person.id, id, demo.now)), 'Friend added. Your sharing choices have not changed.')
}
async function remove(id: string) {
  if (await run(() => demo.write(draft => removeFriend(draft, demo.person.id, id, demo.now)), 'Friend removed. Your event reservations and past attendance are unchanged.')) removing.value = null
}
async function preference(key: SocialPreference, event: Event) {
  const value = (event.target as HTMLInputElement).checked
  await run(() => demo.write(draft => setSocialPreference(draft, demo.person.id, key, value)), 'Preference saved.')
}
</script>

<template>
  <section class="sq-page friends-page">
    <header class="page-heading">
      <h1>Friends</h1>
      <p class="lead">Good company. Plans that work for each of you.</p>
    </header>
    <nav class="section-links" aria-label="Friends page sections">
      <RouterLink to="/friends#friend-list">Your people</RouterLink><RouterLink to="/friends#invitations">Invitations</RouterLink><RouterLink to="/friends#plans">Meeting plans</RouterLink>
      <RouterLink to="/challenges#circles">Circle quests <ArrowUpRight :size="15" aria-hidden="true" /></RouterLink>
    </nav>
    <p v-if="error" class="notice status--error" role="alert">{{ error }}</p>
    <p v-if="message" class="notice status--success" role="status">{{ message }}</p>

    <div class="friends-layout">
      <section id="friend-list" aria-labelledby="people-heading">
        <div class="section-heading"><h2 id="people-heading">Your people</h2><span class="muted">{{ friends.length }} {{ friends.length === 1 ? 'friend' : 'friends' }}</span></div>
        <label class="field search-field" for="friend-search"><span><Search :size="17" aria-hidden="true" /> Find a demo student</span><input id="friend-search" v-model="search" maxlength="80" type="search" placeholder="Search by name or nickname" autocomplete="off" /></label>
        <p v-if="demo.person.role !== 'student'" class="notice">Friend connections are for student profiles. Switch to a student in the demo controls to try them.</p>
        <ul v-if="filteredFriends.length" class="people-list">
          <li v-for="friend in filteredFriends" :key="friend.id">
            <div class="person-row">
              <div class="person-copy">
                <RouterLink class="person-profile-link" :data-profile-target="friend.id" :to="studentProfileLink(friend.id, 'friends', { q: search })">
                  <PersonAvatar :person="friend" />
                  <span class="person-identity">
                    <span class="person-name">{{ friend.name }}</span>
                    <span v-if="studentNickname(friend)" class="person-nickname">{{ studentNickname(friend) }}</span>
                  </span>
                </RouterLink>
                <p v-if="friend.bio">{{ friend.bio }}</p>
              </div>
              <button class="button button--quiet remove-button" type="button" :disabled="busy" :aria-label="`Remove ${friend.name} from friends`" @click="removing = removing === friend.id ? null : friend.id"><X :size="18" aria-hidden="true" /></button>
            </div>
            <div v-if="removing === friend.id" class="remove-confirm notice">
              <p>Remove {{ friend.name }}? Upcoming meeting plans with them will end. Individual event places stay reserved.</p>
              <div class="button-row"><button class="button button--danger" :disabled="busy" type="button" @click="remove(friend.id)">Remove friend</button><button class="button button--quiet" type="button" @click="removing = null">Keep friend</button></div>
            </div>
          </li>
        </ul>
        <div v-else class="empty friends-empty"><Users :size="28" aria-hidden="true" /><h3>{{ friends.length ? 'No friends match your search' : 'Make room for good company' }}</h3><p>{{ friends.length ? 'Try a different name or nickname, or clear the search.' : 'Add someone below to invite them to an event. Every activity is still open to you on your own.' }}</p><button v-if="search" class="button button--quiet" type="button" @click="search = ''">Clear search</button></div>
        <template v-if="demo.person.role === 'student'">
          <h3 class="suggestions-heading">{{ search ? 'More matching students' : 'Meet the demo community' }}</h3>
          <p class="muted">These are fictional profiles. Adding a friend does not turn on sharing.</p>
          <ul v-if="suggestions.length" class="people-list">
            <li v-for="person in suggestions" :key="person.id" class="person-row">
              <div class="person-copy">
                <RouterLink class="person-profile-link" :data-profile-target="person.id" :to="studentProfileLink(person.id, 'friends', { q: search })">
                  <PersonAvatar :person="person" />
                  <span class="person-identity">
                    <span class="person-name">{{ person.name }}</span>
                    <span v-if="studentNickname(person)" class="person-nickname">{{ studentNickname(person) }}</span>
                  </span>
                </RouterLink>
                <p v-if="person.bio">{{ person.bio }}</p>
              </div>
              <button class="button button--quiet" type="button" :disabled="busy" :aria-label="`Add ${person.name} as a friend`" @click="add(person.id)"><UserRoundPlus :size="18" aria-hidden="true" /><span>Add</span></button>
            </li>
          </ul>
          <p v-else class="muted">{{ search ? 'No other students match this search.' : 'You are connected with everyone in this demo.' }}</p>
        </template>
      </section>

      <aside class="sharing-panel panel" aria-labelledby="sharing-heading">
        <ShieldCheck :size="24" aria-hidden="true" />
        <h2 id="sharing-heading">Your sharing, your choice</h2>
        <p class="muted">Choose what your friends can see. Each setting works on its own.</p>
        <label v-for="option in sharingOptions" :key="option.key" class="sharing-option"><input type="checkbox" :checked="demo.person.preferences[option.key]" :disabled="busy" @change="preference(option.key, $event)" /><span><strong>{{ option.label }}</strong><small>{{ option.description }}</small></span></label>
        <div class="sharing-divider"></div>
        <label class="sharing-option"><input type="checkbox" :checked="demo.person.preferences.muteInvites" :disabled="busy" @change="preference('muteInvites', $event)" /><span><strong><BellOff :size="16" aria-hidden="true" /> Pause new invitations</strong><small>Pause event and circle invites. Existing invitations stay below.</small></span></label>
        <p class="sharing-footnote">Journals and reflection summaries stay private. None of these choices joins a leaderboard.</p>
      </aside>
    </div>

    <section id="invitations" class="social-section" aria-labelledby="invitation-heading">
      <h2 id="invitation-heading">Invitations</h2>
      <p class="muted">Say you are interested, then reserve your own place on the event page.</p>
      <InvitationCard v-for="invite in currentInvites" :key="`${demo.person.id}-${invite.id}`" :invite="invite" />
      <div v-if="!currentInvites.length" class="empty"><p>No upcoming invitations. Open an event and choose <strong>Invite a friend</strong> to make a plan together.</p><RouterLink class="button button--quiet" to="/discover">Find an event</RouterLink></div>
      <details v-if="earlierInvites.length" class="history"><summary>Earlier invitations ({{ earlierInvites.length }})</summary><InvitationCard v-for="invite in earlierInvites" :key="`${demo.person.id}-${invite.id}`" :invite="invite" /></details>
    </section>

    <section id="plans" class="social-section" aria-labelledby="plans-heading">
      <h2 id="plans-heading">Meeting plans</h2>
      <p class="muted">A time and place you both agree to. Your event reservations stay independent.</p>
      <MeetingPlanCard v-for="plan in activePlans" :key="`${demo.person.id}-${plan.id}`" :plan="plan" />
      <div v-if="!activePlans.length" class="empty"><p>No upcoming meetings yet. After an invitation is accepted, either friend can suggest a meeting point.</p></div>
      <details v-if="earlierPlans.length" class="history"><summary>Past and changed plans ({{ earlierPlans.length }})</summary><MeetingPlanCard v-for="plan in earlierPlans" :key="`${demo.person.id}-${plan.id}`" :plan="plan" /></details>
    </section>
  </section>
</template>

<style scoped>
.section-links { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; padding-bottom: 1.5rem; margin-bottom: 1.5rem; border-bottom: 1px solid var(--line); }
.section-links a { display: inline-flex; align-items: center; min-height: 44px; gap: .25rem; color: var(--action); font-weight: 600; }
.friends-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 330px); gap: 2.5rem; align-items: start; }
.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
.section-heading h2 { margin: 0; }
.search-field { margin-block: 1.25rem; }
.search-field > span { display: flex; align-items: center; gap: .5rem; }
.people-list { list-style: none; padding: 0; margin: 0; }
.people-list > li { border-bottom: 1px solid var(--line); }
.person-row { --person-avatar-size: 3rem; --person-gap: .85rem; display: flex; gap: var(--person-gap); align-items: center; padding-block: 1.15rem; }
.person-copy { flex: 1; min-width: 0; }
.person-profile-link { display: grid; grid-template-columns: var(--person-avatar-size) minmax(0, 1fr); align-items: center; gap: var(--person-gap); width: fit-content; max-width: 100%; min-height: 44px; border-radius: 5px; color: var(--ink); text-decoration: none; line-height: 1.16; }
.person-identity { overflow-wrap: anywhere; }
.person-name { font-size: 1.15rem; font-weight: 700; text-decoration: underline; text-decoration-color: var(--action); text-underline-offset: 3px; }
.person-profile-link:is(:hover, :focus-visible) .person-name { text-decoration-thickness: 2px; }
.person-nickname { display: block; margin-top: .15rem; color: var(--muted); font-size: .92rem; font-weight: 600; }
.person-copy p { color: var(--muted); margin: .2rem 0 0; margin-inline-start: calc(var(--person-avatar-size) + var(--person-gap)); font-size: .95rem; overflow-wrap: anywhere; }
.person-row .button { flex-shrink: 0; }
.remove-confirm { margin-bottom: 1rem; }
.remove-confirm p { margin-top: 0; }
.suggestions-heading { margin-top: 2rem; margin-bottom: .35rem; }
.friends-empty { margin-block: 1rem; text-align: left; }
.sharing-panel { background: var(--rail); padding: 1.5rem; }
.sharing-panel h2 { margin: .8rem 0 .5rem; font-size: 1.6rem; }
.sharing-option { display: flex; align-items: flex-start; gap: .75rem; padding-block: .75rem; cursor: pointer; min-height: 44px; }
.sharing-option input { width: 20px; height: 20px; accent-color: var(--action); margin: .2rem 0 0; flex-shrink: 0; }
.sharing-option strong { display: flex; gap: .4rem; align-items: center; }
.sharing-option small { display: block; margin-top: .25rem; color: var(--muted); font-size: .95rem; line-height: 1.4; }
.sharing-divider { border-top: 1px solid var(--control-line); margin-block: .75rem; }
.sharing-footnote { color: var(--muted); font-size: .9rem; margin-top: 1.25rem; }
.social-section { margin-top: 3rem; scroll-margin-top: 1rem; }
.social-section > h2 { margin-bottom: .4rem; }
.social-section > .muted { margin-bottom: 1.5rem; }
.history { margin-top: 1.25rem; }
.history summary { min-height: 44px; padding-block: .75rem; cursor: pointer; font-weight: 600; color: var(--action); }
@media (max-width: 800px) { .friends-layout { grid-template-columns: 1fr; gap: 2rem; } .sharing-panel { max-width: none; } }
@media (max-width: 420px) { .person-row { --person-avatar-size: 2.5rem; --person-gap: .6rem; } .person-row .button { padding-inline: .65rem; } }
</style>
