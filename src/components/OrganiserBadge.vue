<script setup lang="ts">
import { UsersRound } from 'lucide-vue-next'
import type { Organiser } from '@/domain/model'

defineProps<{ organiser: Pick<Organiser, 'id' | 'name'>; linked?: boolean }>()
</script>

<template>
  <component
    :is="linked ? 'RouterLink' : 'span'"
    class="organiser-badge"
    :class="{ 'organiser-badge--linked': linked }"
    v-bind="linked ? { to: `/hosts/${organiser.id}` } : {}"
  ><UsersRound :size="16" aria-hidden="true" /><span>Organiser of <strong>{{ organiser.name }}</strong></span></component>
</template>

<style scoped>
.organiser-badge { display: inline-flex; align-items: center; gap: .4rem; max-width: 100%; padding: .35rem .55rem; border: 1px solid var(--line); border-radius: 5px; background: var(--paper); color: var(--ink); font-size: .86rem; line-height: 1.35; overflow-wrap: anywhere; }
.organiser-badge > svg { flex-shrink: 0; }
.organiser-badge--linked { min-height: 44px; text-decoration: none; }
.organiser-badge--linked:hover { text-decoration: underline; text-underline-offset: .2em; background: var(--rail); }
.organiser-badge--linked:focus-visible { outline-color: var(--paper); }
</style>
