<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useDemoStore } from '@/store/demo'
import HostAvatar from './HostAvatar.vue'
import { hostProfile } from './hosts'

const props = defineProps<{ organiserId: string; eventId?: string }>()
const demo = useDemoStore()
const profile = computed(() => hostProfile(demo.data, props.organiserId, demo.now))
const destination = computed(() => ({ path: `/hosts/${encodeURIComponent(props.organiserId)}`, query: props.eventId ? { event: props.eventId } : {} }))
</script>

<template>
  <div v-if="profile" class="host-preview" :data-host-preview="profile.organiser.id">
    <HostAvatar :organiser="profile.organiser" />
    <div class="host-preview__identity">
      <p class="host-preview__name">Hosted by <RouterLink :to="destination">{{ profile.organiser.name }}</RouterLink></p>
      <p class="host-preview__tagline">{{ profile.identity.tagline }}</p>
    </div>
    <div class="host-preview__links">
      <span class="host-preview__count">{{ profile.upcoming.length }} upcoming {{ profile.upcoming.length === 1 ? 'event' : 'events' }}</span>
    </div>
  </div>
  <p v-else class="muted">Host information is not available.</p>
</template>

<style scoped>
.host-preview { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:.3rem .75rem; min-width:0; }
.host-preview__identity { min-width:0; }
.host-preview__name { line-height:1.3; }
.host-preview__name a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 750; color: var(--action); text-underline-offset: .2em; }
.host-preview__name a:hover { color: var(--ink); }
.host-preview__tagline { margin-top:.2rem; color:var(--muted); font-size:.9375rem; line-height:1.32; }
.host-preview__links { grid-column:1/-1; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0 .65rem; }
.host-preview__count { color:var(--muted); font-size:.9375rem; }
</style>
