<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = defineProps<{ open: boolean; src: string; alt: string; title: string }>()
const emit = defineEmits<{ close: []; closed: [] }>()
const dialog = ref<HTMLDialogElement>()
const closeButton = ref<HTMLButtonElement>()
const failed = ref(false)
const titleId = useId()
let previousOverflow: string | undefined
let startedOutside = false

function unlockScroll() {
  if (previousOverflow === undefined) return
  document.body.style.overflow = previousOverflow
  previousOverflow = undefined
}

watch(() => props.open, async open => {
  await nextTick()
  if (!dialog.value) return
  if (open && props.open && !dialog.value.open) {
    failed.value = false
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.value.showModal()
    closeButton.value?.focus()
  } else if (!open && dialog.value.open) {
    dialog.value.close()
    unlockScroll()
  }
}, { immediate: true })

function isOutside(event: MouseEvent | PointerEvent) {
  if (!dialog.value || event.target !== dialog.value) return false
  const bounds = dialog.value.getBoundingClientRect()
  return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom
}

function closed() {
  unlockScroll()
  emit('close')
  emit('closed')
}

function startBackdrop(event: PointerEvent) { startedOutside = isOutside(event) }
function clickBackdrop(event: MouseEvent) {
  if (startedOutside && isOutside(event)) emit('close')
}

onBeforeUnmount(() => {
  dialog.value?.close()
  unlockScroll()
})
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="image-viewer"
      :aria-labelledby="titleId"
      @cancel.prevent="emit('close')"
      @close="closed"
      @pointerdown="startBackdrop"
      @click="clickBackdrop"
    >
      <header class="image-viewer__header">
        <h2 :id="titleId">{{ title }}</h2>
        <button ref="closeButton" class="button button--quiet button--icon" type="button" aria-label="Close image" @click="emit('close')"><X :size="22" aria-hidden="true" /></button>
      </header>
      <figure class="image-viewer__picture">
        <img v-if="open && !failed" :src="src" :alt="alt" @error="failed = true" />
        <p v-else-if="failed" class="notice" role="alert">This image could not be loaded. Close the viewer and try again.</p>
      </figure>
    </dialog>
  </Teleport>
</template>

<style scoped>
.image-viewer { width: min(48rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); margin: auto; padding: 0; overflow: auto; border: 1px solid var(--control-line); border-radius: var(--radius); background: var(--paper); color: var(--ink); box-shadow: 0 12px 48px #16272040; }
.image-viewer::backdrop { background: #162720b3; }
.image-viewer__header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .65rem 1rem; border-bottom: 1px solid var(--line); }
.image-viewer__header h2 { margin: 0; font-size: clamp(1.25rem, 4vw, 1.7rem); line-height: 1.2; overflow-wrap: anywhere; }
.image-viewer__header button { flex-shrink: 0; }
.image-viewer__picture { margin: 0; padding: 1rem; display: flex; align-items: center; justify-content: center; background: var(--canvas); }
.image-viewer__picture img { display: block; width: 100%; max-height: calc(100dvh - 10rem); object-fit: contain; }
@media (max-width: 480px) { .image-viewer { width: calc(100vw - 1rem); max-height: calc(100dvh - 1rem); }.image-viewer__header { padding: .5rem .75rem; }.image-viewer__picture { padding: .75rem; } }
</style>
