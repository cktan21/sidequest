<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Organiser } from '@/domain/model'
import { mediaUrl } from '@/domain/time'
import { hostIdentity } from './hosts'
import ExpandableImage from '@/components/ExpandableImage.vue'

const props = defineProps<{ organiser: Organiser }>()
const identity = computed(() => hostIdentity(props.organiser))
const source = computed(() => identity.value.image ? mediaUrl(identity.value.image) : '')
const failed = ref(false)
const initials = computed(() => props.organiser.name.trim().split(/\s+/).slice(0, 2).map(word => [...word][0] ?? '').join('').toLocaleUpperCase() || 'SQ')
watch(source, () => { failed.value = false })
</script>

<template>
  <span class="host-avatar">
    <ExpandableImage v-if="source && !failed" :src="source" :alt="identity.imageAlt" :title="`${organiser.name} picture`" class="host-avatar__image">
      <img :src="source" alt="" decoding="async" draggable="false" @error="failed = true" />
    </ExpandableImage>
    <span v-else class="host-avatar__initials" role="img" :aria-label="`${organiser.name} group picture`">{{ initials }}</span>
  </span>
</template>

<style scoped>
.host-avatar { display:inline-grid; place-items:center; flex:none; width:var(--host-avatar-size, 56px); aspect-ratio:1; overflow:hidden; border:1px solid var(--line); border-radius:50%; background:var(--rail); color:var(--action); vertical-align:middle; }
.host-avatar img { display:block; width:100%; height:100%; object-fit:cover; }
.host-avatar__image { width: 100%; height: 100%; border-radius: inherit; }
.host-avatar__initials { display:grid; place-items:center; width:100%; height:100%; font:700 calc(var(--host-avatar-size, 56px) * .34)/1 var(--font-display); }
</style>
