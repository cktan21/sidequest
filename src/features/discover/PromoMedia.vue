<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Captions, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-vue-next'
import type { CampusEvent } from '@/domain/model'
import { mediaUrl } from '@/domain/time'
import PosterImage from './PosterImage.vue'

const props = defineProps<{ event: CampusEvent; muted: boolean; soundPending: boolean; reducedMotion: boolean }>()
const emit = defineEmits<{ mute: [value: boolean] }>()
const stage = ref<HTMLElement | null>(null)
const player = ref<HTMLVideoElement | null>(null)
const playing = ref(false)
const seenFrame = ref(false)
const ended = ref(false)
const failed = ref(false)
const captionsOn = ref(true)
let observer: IntersectionObserver | undefined
let motionQuery: MediaQueryList | undefined

async function play(replay = false) {
  const video = player.value
  if (!video) return
  if (replay) video.currentTime = 0
  try {
    await video.play()
  } catch {
    // The poster remains usable if the browser cannot play the clip.
  }
}

function applyCaptions() {
  const track = player.value?.textTracks[0]
  if (track) track.mode = captionsOn.value ? 'showing' : 'hidden'
}

function togglePlayback() {
  if (playing.value) player.value?.pause()
  else void play(ended.value)
}

function toggleSound() {
  const muted = !props.muted
  if (player.value) player.value.muted = muted
  emit('mute', muted)
}

function onPlay() {
  playing.value = true
  seenFrame.value = true
  ended.value = false
}

function onEnd() {
  ended.value = true
  playing.value = false
  seenFrame.value = false
}

function pauseIfHidden() {
  if (document.hidden) player.value?.pause()
}

function pauseIfReduced() {
  if (props.reducedMotion || motionQuery?.matches) player.value?.pause()
}

watch(captionsOn, applyCaptions)
watch(() => props.reducedMotion, pauseIfReduced)

onMounted(async () => {
  if (!props.event.video) return
  await nextTick()
  if (!stage.value) return
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  motionQuery.addEventListener('change', pauseIfReduced)
  document.addEventListener('visibilitychange', pauseIfHidden)
  applyCaptions()
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || entry.intersectionRatio < .45) player.value?.pause()
    }, { threshold: .45 })
    observer.observe(stage.value)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  motionQuery?.removeEventListener('change', pauseIfReduced)
  document.removeEventListener('visibilitychange', pauseIfHidden)
  player.value?.pause()
})
</script>

<template>
  <div ref="stage" class="promo-media" :class="{ 'promo-media--clip': seenFrame && !failed }">
    <PosterImage :event="event" :aria-hidden="seenFrame && !failed ? true : undefined" class="promo-media__poster" />
    <template v-if="event.video && !failed">
      <video
        ref="player"
        :src="mediaUrl(event.video)"
        :poster="event.poster ? mediaUrl(event.poster) : undefined"
        :muted.prop="muted"
        :aria-label="`Video for ${event.title}`"
        :aria-hidden="seenFrame ? undefined : true"
        playsinline
        preload="metadata"
        @playing="onPlay"
        @pause="playing = false"
        @ended="onEnd"
        @error="failed = true"
      >
        <track v-if="event.captions" :src="mediaUrl(event.captions)" kind="captions" srclang="en" label="English" :default="captionsOn" @load="applyCaptions" />
      </video>
      <div class="promo-media__controls" role="group" aria-label="Video controls" data-no-swipe>
        <button type="button" :aria-label="playing ? 'Pause video' : ended ? 'Replay video' : 'Play video'" @click="togglePlayback">
          <Pause v-if="playing" :size="18" aria-hidden="true" />
          <RotateCcw v-else-if="ended" :size="18" aria-hidden="true" />
          <Play v-else :size="18" aria-hidden="true" />
        </button>
        <button type="button" :aria-label="muted ? 'Unmute video' : 'Mute video'" :disabled="soundPending" @click="toggleSound">
          <VolumeX v-if="muted" :size="18" aria-hidden="true" />
          <Volume2 v-else :size="18" aria-hidden="true" />
        </button>
        <button v-if="event.captions" type="button" aria-label="Captions" :aria-pressed="captionsOn" @click="captionsOn = !captionsOn">
          <Captions :size="19" aria-hidden="true" />
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.promo-media { --promo-controls-space: 3.375rem; position: relative; display: grid; min-width: 0; min-height: 0; isolation: isolate; background: var(--rail); overflow: hidden; }
.promo-media__poster { min-height: 0; height: 100%; width: 100%; }
.promo-media video { position: absolute; inset: 0; height: 100%; width: 100%; object-fit: contain; opacity: 0; }
.promo-media video::cue { font-size: .875rem; }
.promo-media__controls { position: absolute; inset: auto .5rem .5rem auto; display: flex; gap: .25rem; }
.promo-media--clip video { height: calc(100% - var(--promo-controls-space)); opacity: 1; background: var(--rail); }
.promo-media--clip .promo-media__controls { inset: auto 0 0; min-height: var(--promo-controls-space); align-items: center; justify-content: flex-end; padding: .25rem .4rem; border-top: 1px solid var(--line); background: var(--rail); }
.promo-media__controls button { display: grid; place-items: center; width: 2.75rem; min-height: 2.75rem; padding: 0; border: 1px solid var(--control-line); border-radius: var(--radius); background: var(--paper); color: var(--ink); cursor: pointer; }
.promo-media__controls button:hover, .promo-media__controls button[aria-pressed='true'] { background: var(--rail); color: var(--action); }
@media (max-width: 350px) and (max-height: 620px) {
  .promo-media { --promo-controls-width: 9.375rem; }
  .promo-media:has(video) .promo-media__poster { width: calc(100% - var(--promo-controls-width)); justify-self: start; }
  .promo-media--clip video { inset-inline-end: auto; width: calc(100% - var(--promo-controls-width)); height: 100%; }
  .promo-media video::cue { font-size: .8rem; }
  .promo-media .promo-media__controls { inset: 0 0 0 auto; width: var(--promo-controls-width); min-height: 0; align-items: center; justify-content: center; padding: 0; border-top: 0; border-inline-start: 1px solid var(--line); }
}
</style>
