<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import ImageViewer from './ImageViewer.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ src: string; alt: string; title: string; label?: string }>()
const open = ref(false)
const trigger = ref<HTMLButtonElement>()
watch([() => props.src, () => props.title], () => { open.value = false })

function close() { open.value = false }

async function restoreFocus() {
  await nextTick()
  trigger.value?.focus({ preventScroll: true })
}
</script>

<template>
  <span class="expandable-image" v-bind="$attrs">
    <button ref="trigger" class="expandable-image__trigger" type="button" :aria-label="label || `Enlarge ${title}`" aria-haspopup="dialog" :disabled="!src" @click="open = true">
      <slot><img :src="src" :alt="alt" decoding="async" draggable="false" /></slot>
    </button>
    <ImageViewer :open="open" :src="src" :alt="alt" :title="title" @close="close" @closed="restoreFocus" />
  </span>
</template>

<style scoped>
.expandable-image { display: inline-grid; min-width: 0; }
.expandable-image__trigger { display: grid; place-items: center; width: 100%; height: 100%; min-width: 44px; min-height: 44px; margin: 0; padding: 0; border: 0; border-radius: inherit; background: transparent; color: inherit; cursor: zoom-in; overflow: hidden; }
.expandable-image__trigger:hover { box-shadow: inset 0 0 0 2px var(--action); }
.expandable-image__trigger:focus-visible { outline-offset: -3px; }
.expandable-image__trigger > :deep(img) { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
