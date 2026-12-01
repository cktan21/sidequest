<script setup lang="ts">
import { Clock3, MapPin, Tag, Ticket, UsersRound } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import type { CampusEvent } from '@/domain/model'
import { costLabel, durationLabel, eventTimeLabel } from './discovery'

defineProps<{ event: CampusEvent; host: string }>()
const route = useRoute()
</script>

<template>
  <dl class="event-strip">
    <div class="event-strip__category">
      <dt><Tag :size="16" aria-hidden="true" /><span class="sr-only">Category</span></dt>
      <dd>{{ event.category }}<span v-if="event.beginnerFriendly" class="event-strip__welcome">Beginner-friendly</span></dd>
    </div>
    <div class="event-strip__time">
      <dt><Clock3 :size="16" aria-hidden="true" /><span class="sr-only">Time and duration</span></dt>
      <dd><time :datetime="event.startAt">{{ eventTimeLabel(event) }}</time><span class="event-strip__duration">{{ durationLabel(event) }}</span></dd>
    </div>
    <div class="event-strip__venue">
      <dt><MapPin :size="16" aria-hidden="true" /><span class="sr-only">Venue</span></dt>
      <dd>{{ event.venue }}</dd>
    </div>
    <div class="event-strip__host">
      <dt><UsersRound :size="16" aria-hidden="true" /><span class="sr-only">Host</span></dt>
      <dd><RouterLink :to="{ path: `/hosts/${event.organiserId}`, query: route.name === 'Event' ? { event: event.id } : {} }" :aria-label="`View ${host} host profile`">{{ host }}</RouterLink></dd>
    </div>
    <div class="event-strip__cost">
      <dt><Ticket :size="16" aria-hidden="true" /><span class="sr-only">Cost</span></dt>
      <dd><span v-if="event.cost > 0" class="event-strip__fee">Demo fee</span> <span>{{ costLabel(event.cost) }}</span></dd>
    </div>
  </dl>
</template>

<style scoped>
.event-strip {
  display: grid;
  gap: .34rem .9rem;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'category category' 'time time' 'venue venue' 'host cost';
  margin: 0;
  padding: .6rem 0;
  color: var(--ink);
  border-block: 1px solid var(--line);
  font-size: .98rem;
  line-height: 1.25;
}
.event-strip > div { display: flex; align-items: baseline; gap: .45rem; min-width: 0; }
.event-strip dt { display: grid; color: var(--muted); flex: none; align-self: start; padding-top: .1rem; }
.event-strip dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.event-strip__category { grid-area: category; font-weight: 650; }
.event-strip__time { grid-area: time; font-variant-numeric: tabular-nums; }
.event-strip__venue { grid-area: venue; }
.event-strip__host { grid-area: host; }
.event-strip__host a { display: inline-flex; align-items: center; min-height: 44px; color: var(--action); text-underline-offset: .2em; }
.event-strip__cost { grid-area: cost; font-weight: 650; }
.event-strip__fee { margin-inline-end: .28rem; font-weight: 450; color: var(--muted); }
.event-strip__welcome, .event-strip__duration { display: inline-block; margin-inline-start: .55rem; color: var(--muted); font-weight: 450; }
.event-strip__welcome::before, .event-strip__duration::before { content: '·'; margin-inline-end: .55rem; }
@media (max-width: 350px) {
  .event-strip__duration { margin-inline-start: .3rem; }
  .event-strip__duration::before { margin-inline-end: .3rem; }
}
@media (min-width: 640px) {
  .event-strip { gap: .55rem 1.1rem; padding-block: .8rem; }
}
</style>
