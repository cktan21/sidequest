<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, MapPin, MessageCircle } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import OrganiserBadge from '@/components/OrganiserBadge.vue'
import { organiserProfileLink } from '@/domain/profileLinks'
import { useDemoStore } from '@/store/demo'
import HostAvatar from './HostAvatar.vue'
import HostEventList from './HostEventList.vue'
import { hostProfile } from './hosts'

const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const hostId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const profile = computed(() => hostProfile(demo.data, hostId.value, demo.now))
const sourceEvent = computed(() => typeof route.query.event === 'string'
  ? demo.data.events.find(event => event.id === route.query.event && event.organiserId === hostId.value && event.status !== 'draft')
  : undefined)
const back = computed(() => sourceEvent.value
  ? { to: `/events/${encodeURIComponent(sourceEvent.value.id)}`, label: `Back to ${sourceEvent.value.title}` }
  : { to: '/discover', label: 'Back to Discover' })
const title = ref<HTMLElement | null>(null)
const page = ref<HTMLElement | null>(null)
const cancelledOpen = ref(false)

async function focusProfile() {
  await nextTick()
  const forward = window.history.state?.forward
  if (typeof forward === 'string' && forward.startsWith('/profiles/')) {
    const destination = router.resolve(forward)
    const personId = destination.params.id
    if (destination.query.host === hostId.value && profile.value?.team.some(person => person.id === personId)) {
      const personLink = [...page.value?.querySelectorAll<HTMLAnchorElement>('a[data-host-person]') ?? []].find(link => link.dataset.hostPerson === personId)
      if (personLink) { personLink.focus({ preventScroll: true }); return }
    }
  }
  if (typeof forward === 'string' && forward.startsWith('/events/')) {
    const destination = router.resolve(forward)
    const eventId = destination.params.id
    const belongsToHost = destination.query.host === hostId.value && demo.data.events.some(event => event.id === eventId && event.organiserId === hostId.value && event.status !== 'draft')
    if (belongsToHost && typeof eventId === 'string') {
      if (profile.value?.cancelled.some(event => event.id === eventId)) {
        cancelledOpen.value = true
        await nextTick()
      }
      const eventLink = [...page.value?.querySelectorAll<HTMLAnchorElement>('a[data-host-event]') ?? []].find(link => link.dataset.hostEvent === eventId)
      if (eventLink) {
        eventLink.focus({ preventScroll: true })
        return
      }
    }
  }
  title.value?.focus({ preventScroll: true })
}

function returnToSource(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && window.history.state?.back === router.resolve(back.value.to).fullPath) {
    event.preventDefault()
    router.back()
    return
  }
  navigate(event)
}

onMounted(focusProfile)
watch(hostId, () => {
  cancelledOpen.value = false
  void focusProfile()
}, { flush: 'post' })
</script>

<template>
  <section ref="page" class="sq-page host-page" :data-host-id="hostId" aria-labelledby="host-title">
    <RouterLink :to="back.to" custom v-slot="{ href, navigate }">
      <a class="host-back" :href="href" @click="returnToSource($event, navigate)"><ArrowLeft aria-hidden="true" /><span>{{ back.label }}</span></a>
    </RouterLink>

    <template v-if="profile">
      <header class="host-header">
        <HostAvatar class="host-header__picture" :organiser="profile.organiser" />
        <div class="host-header__identity">
          <h1 id="host-title" ref="title" tabindex="-1">{{ profile.organiser.name }}</h1>
          <p class="lead">{{ profile.identity.tagline }}</p>
          <p v-if="profile.categories.length" class="host-categories">{{ profile.categories.join(' · ') }} events</p>
        </div>
        <p v-if="profile.organiser.bio" class="host-about">{{ profile.organiser.bio }}</p>
      </header>

      <div class="host-layout">
        <section v-if="profile.ongoing.length" class="host-event-section" aria-labelledby="host-ongoing-title">
          <div class="host-section-heading"><h2 id="host-ongoing-title">Happening now</h2><span>{{ profile.ongoing.length }}</span></div>
          <HostEventList :events="profile.ongoing" :organiser-id="profile.organiser.id" />
        </section>

        <section class="host-event-section" aria-labelledby="host-upcoming-title">
          <div class="host-section-heading"><h2 id="host-upcoming-title">Upcoming events</h2><span>{{ profile.upcoming.length }}</span></div>
          <HostEventList v-if="profile.upcoming.length" :events="profile.upcoming" :organiser-id="profile.organiser.id" />
          <div v-else class="host-empty">
            <p>No upcoming events are listed right now.</p>
            <RouterLink class="button button--quiet" to="/discover">Explore other events</RouterLink>
          </div>
        </section>

        <aside class="host-guide" aria-label="About the host and your first visit">
          <section class="host-guide__welcome" aria-labelledby="host-welcome-title">
            <h2 id="host-welcome-title">Your first visit</h2>
            <p>{{ profile.identity.welcome }}</p>
          </section>

          <section v-if="profile.team.length" class="host-guide__section" aria-labelledby="host-team-title">
            <h2 id="host-team-title">Meet the team</h2>
            <ul class="host-team">
              <li v-for="person in profile.team" :key="person.id">
                <RouterLink class="host-team__profile" :to="organiserProfileLink(person.id, profile.organiser.id, sourceEvent?.id)" :data-host-person="person.id" :aria-label="`View ${person.name} profile`">
                  <PersonAvatar :person="person" />
                  <div><h3>{{ person.name }}</h3><OrganiserBadge :organiser="profile.organiser" /><p v-if="person.bio">{{ person.bio }}</p></div>
                </RouterLink>
              </li>
            </ul>
          </section>

          <section class="host-guide__section" aria-labelledby="host-contact-title">
            <h2 id="host-contact-title"><MessageCircle aria-hidden="true" /> Get in touch</h2>
            <a v-if="profile.contact.href" class="host-contact" :href="profile.contact.href">{{ profile.contact.text }}</a>
            <p v-else>{{ profile.contact.text }}</p>
          </section>

          <details v-if="profile.venues.length" class="host-venues">
            <summary><span><MapPin aria-hidden="true" /> Where they host</span></summary>
            <ul><li v-for="venue in profile.venues" :key="venue">{{ venue }}</li></ul>
            <p class="muted">Check each event for its exact meeting point and access notes.</p>
          </details>
        </aside>

        <section class="host-event-section" aria-labelledby="host-past-title">
          <div class="host-section-heading"><h2 id="host-past-title">Past events</h2><span>{{ profile.past.length }}</span></div>
          <HostEventList v-if="profile.past.length" :events="profile.past" :organiser-id="profile.organiser.id" />
          <p v-else class="host-empty muted">No past events are listed yet.</p>
        </section>

        <details v-if="profile.cancelled.length" class="host-cancelled" :open="cancelledOpen" @toggle="cancelledOpen = ($event.target as HTMLDetailsElement).open">
          <summary>Cancelled events <span>({{ profile.cancelled.length }})</span></summary>
          <HostEventList :events="profile.cancelled" :organiser-id="profile.organiser.id" />
        </details>
      </div>
    </template>

    <div v-else class="empty host-not-found">
      <h1 id="host-title" ref="title" tabindex="-1">Host not found</h1>
      <p>This organiser could not be found. Browse events to find another student host.</p>
      <RouterLink class="button button--primary" to="/discover">Browse events</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.host-page { min-width:0; }
.host-back { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; margin-bottom:1rem; font-weight:650; line-height:1.3; }
.host-back span { overflow-wrap:anywhere; }
.host-header { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:.8rem 1.25rem; padding-bottom:1.55rem; border-bottom:1px solid var(--line); }
.host-header__picture { --host-avatar-size:6.5rem; }
.host-header__identity { min-width:0; }
.host-header h1 { overflow-wrap:anywhere; text-wrap:initial; }
.host-header .lead { margin-top:.35rem; max-width:48ch; }
.host-categories { margin-top:.4rem; color:var(--action); font-size:.9375rem; font-weight:650; }
.host-about { grid-column:1/-1; max-width:66ch; overflow-wrap:anywhere; }
.host-layout { display:grid; grid-template-columns:minmax(0,1.75fr) minmax(15rem,1fr); align-items:start; gap:1.8rem 2rem; padding-top:1.6rem; }
.host-event-section,.host-cancelled { grid-column:1; min-width:0; }
.host-section-heading { display:flex; align-items:baseline; gap:.65rem; padding-bottom:.45rem; border-bottom:1px solid var(--line); }
.host-section-heading > span { color:var(--muted); font-size:1rem; font-variant-numeric:tabular-nums; }
.host-empty { padding-block:1rem; }
.host-empty .button { margin-top:.55rem; }
.host-guide { grid-column:2; grid-row:1/span 4; min-width:0; padding:1.2rem; border-radius:var(--radius); background:var(--rail); }
.host-guide h2 { font-size:1.45rem; }
.host-guide p { margin-top:.5rem; overflow-wrap:anywhere; }
.host-guide__section { margin-top:1.3rem; padding-top:1.15rem; border-top:1px solid var(--control-line); }
.host-guide__section h2 > svg { width:1rem; height:1rem; vertical-align:-.05em; margin-right:.15rem; }
.host-team { padding:0; margin:.8rem 0 0; list-style:none; }
.host-team__profile { display: flex; align-items: flex-start; gap: .65rem; min-height: 44px; color: var(--ink); text-decoration: none; border-radius: 6px; }
.host-team__profile > div { min-width: 0; }
.host-team__profile:hover h3 { color: var(--action); text-decoration: underline; text-underline-offset: .2em; }
.host-team__profile .organiser-badge { margin-top: .4rem; }
.host-team li + li { margin-top:1rem; }
.host-team .person-avatar { --person-avatar-size:2.75rem; }
.host-team h3 { font-size:1rem; line-height:1.3; }
.host-team p { margin-top:.2rem; font-size:.9375rem; line-height:1.35; }
.host-contact { display:inline-flex; align-items:center; min-height:44px; overflow-wrap:anywhere; }
.host-venues { margin-top:1.15rem; border-top:1px solid var(--control-line); }
.host-venues summary { padding-block:.7rem; min-height:44px; cursor:pointer; font-weight:650; }
.host-venues summary > span { display:inline; }
.host-venues summary svg { width:1rem; height:1rem; display:inline; vertical-align:-.13em; margin-right:.15rem; }
.host-venues ul { margin:.2rem 0 .5rem; padding-left:1.2rem; }
.host-venues li + li { margin-top:.4rem; }
.host-venues p { font-size:.9375rem; }
.host-cancelled { border-block:1px solid var(--line); }
.host-cancelled > summary { min-height:44px; padding:.75rem .1rem; cursor:pointer; font-weight:650; }
.host-cancelled > summary span { color:var(--muted); }
.host-cancelled > summary:hover,.host-venues summary:hover { color:var(--action); }
.host-not-found > p { margin-block:1rem; }
@media(max-width:1050px) { .host-layout { gap:1.7rem 1.35rem; grid-template-columns:minmax(0,1.6fr) minmax(14rem,1fr); } }
@media(max-width:900px) {
  .host-layout { grid-template-columns:minmax(0,1fr); gap:1.65rem; }
  .host-guide { grid-column:auto; grid-row:auto; }
}
@media(max-width:480px) {
  .host-back { margin-bottom:.75rem; }
  .host-header { gap:.85rem; padding-bottom:1.2rem; }
  .host-header__picture { --host-avatar-size:4.5rem; align-self:start; }
  .host-header h1 { font-size:2.15rem; }
  .host-header .lead { font-size:1rem; line-height:1.35; }
  .host-about { font-size:.9375rem; }
  .host-layout { padding-top:1.25rem; }
}
</style>
