<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight, CalendarDays, Clock3, MapPin, Ticket, XCircle } from 'lucide-vue-next'
import ExpandableImage from '@/components/ExpandableImage.vue'
import type { CampusEvent } from '@/domain/model'
import { mediaUrl } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import PosterImage from '@/features/discover/PosterImage.vue'
import { costLabel, eventTimeLabel } from '@/features/discover/discovery'
import { hostEventStatus } from './hosts'

const props = defineProps<{ events: CampusEvent[]; organiserId: string }>()
const demo = useDemoStore()
const rows = computed(() => props.events.map(event => ({ event, status: hostEventStatus(demo.data, event, demo.now) })))
</script>

<template>
  <ul class="host-events">
    <li v-for="{ event, status } in rows" :key="event.id" class="host-event">
      <ExpandableImage :src="event.poster ? mediaUrl(event.poster) : ''" :alt="event.posterAlt" :title="`${event.title} poster`" class="host-event__poster">
        <PosterImage :event="event" thumbnail class="host-event__poster-image" />
      </ExpandableImage>
      <RouterLink
        class="host-event__link"
        :to="{ path: `/events/${encodeURIComponent(event.id)}`, query: { host: organiserId }, state: { sidequestFromHost: true } }"
        :data-host-event="event.id"
        :aria-label="`View ${event.title}`"
      >
        <div class="host-event__body">
          <h3>{{ event.title }} <ArrowUpRight aria-hidden="true" /></h3>
          <p class="host-event__fact host-event__date"><CalendarDays aria-hidden="true" /><time :datetime="event.startAt">{{ eventTimeLabel(event) }} SGT</time></p>
          <p class="host-event__fact"><MapPin aria-hidden="true" /><span>{{ event.venue }}</span></p>
          <p class="host-event__fact"><Ticket aria-hidden="true" /><span>{{ costLabel(event.cost) }}<span v-if="event.cost > 0"> demo fee · no payment</span><span class="host-event__category"> · {{ event.category }}</span></span></p>
          <p class="status" :class="{ 'status--warning': status.tone === 'warning', 'status--error': status.tone === 'error' }">
            <XCircle v-if="status.tone === 'error'" aria-hidden="true" />
            <Clock3 v-else-if="status.tone === 'warning' || status.label === 'Happening now'" aria-hidden="true" />
            {{ status.label }}
          </p>
          <p v-if="status.detail" class="host-event__reason">{{ status.detail }}</p>
        </div>
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.host-events { list-style:none; padding:0; margin:0; }
.host-events li + li { border-top:1px solid var(--line); }
.host-event { display:grid; grid-template-columns:6rem minmax(0,1fr); gap:1rem; padding:1rem .1rem; border-radius:4px; }
.host-event:hover { background:var(--paper); }
.host-event__link { display:block; min-width:0; color:var(--ink); text-decoration:none; border-radius:4px; }
.host-event__link:hover h3 { color:var(--action); text-decoration:underline; text-underline-offset:.18em; }
.host-event__poster { align-self:start; width:100%; aspect-ratio:3/4; border:1px solid var(--line); border-radius:6px; }
.host-event__poster-image { width:100%; height:100%; border-radius:inherit; }
.host-event__body { min-width:0; }
.host-event h3 { margin-bottom:.48rem; font-size:1.24rem; line-height:1.2; text-wrap:initial; overflow-wrap:anywhere; }
.host-event h3 > svg { display:inline; width:.9em; height:.9em; vertical-align:-.07em; color:var(--action); }
.host-event__fact { display:flex; align-items:flex-start; gap:.4rem; line-height:1.35; margin-top:.28rem; font-size:.9375rem; overflow-wrap:anywhere; }
.host-event__fact > svg { width:1rem; height:1rem; margin-top:.1rem; color:var(--muted); }
.host-event__date { font-variant-numeric:tabular-nums; }
.host-event__category { color:var(--muted); }
.host-event .status { margin-top:.6rem; font-size:.84rem; }
.host-event__reason { margin-top:.45rem; color:var(--danger-ink); font-size:.9375rem; line-height:1.35; overflow-wrap:anywhere; }
@media(max-width:480px) { .host-event { grid-template-columns:4.5rem minmax(0,1fr); gap:.75rem; } .host-event h3 { font-size:1.15rem; } }
@media(max-width:350px) { .host-event { grid-template-columns:3.5rem minmax(0,1fr); gap:.65rem; } }
</style>
