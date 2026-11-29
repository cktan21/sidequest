<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CalendarDays } from 'lucide-vue-next'
import type { CampusEvent } from '@/domain/model'
import { mediaUrl } from '@/domain/time'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ event: CampusEvent; thumbnail?: boolean }>()
const failed = ref(false)
const source = computed(() => props.event.poster && mediaUrl(props.event.poster))
watch(source, () => { failed.value = false })
</script>

<template>
  <span class="poster-image" :class="{ 'poster-image--thumbnail': thumbnail }" v-bind="$attrs">
    <img
      v-if="source && !failed"
      :src="source"
      :alt="thumbnail ? '' : event.posterAlt || `Event poster for ${event.title}`"
      :loading="thumbnail ? 'lazy' : 'eager'"
      decoding="async"
      draggable="false"
      @error="failed = true"
    />
    <span v-else class="poster-image__fallback" aria-hidden="true">
      <CalendarDays :size="thumbnail ? 22 : 36" />
      <strong v-if="!thumbnail">{{ event.title }}</strong>
    </span>
  </span>
</template>

<style scoped>
.poster-image { display: grid; place-items: center; overflow: hidden; background: var(--rail); }
.poster-image > img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
.poster-image--thumbnail > img { object-fit: cover; }
.poster-image__fallback { display: grid; justify-items: center; text-align: center; gap: .5rem; padding: .75rem; color: var(--action); }
.poster-image__fallback strong { font: 700 clamp(1.35rem, 3vw, 2rem)/1.04 var(--font-display); text-wrap: balance; }
</style>
