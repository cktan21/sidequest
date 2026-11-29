<script setup lang="ts">
import { ref, watch } from 'vue'
import { CalendarDays, MapPin, Clock3, ImageOff, Users } from 'lucide-vue-next'
import { sgDateTime, sgTime, mediaUrl } from '@/domain/time'
import type { EventDetails } from './commands'

const props = defineProps<{ event: EventDetails; hostName: string }>()
const imageFailed = ref(false)
const videoFailed = ref(false)
watch(() => props.event.poster, () => { imageFailed.value = false })
watch(() => props.event.video, () => { videoFailed.value = false })
function date(value: string) { return Number.isFinite(Date.parse(value)) ? sgDateTime(value) : 'Start time to be added' }
function time(value: string) { return Number.isFinite(Date.parse(value)) ? sgTime(value) : 'End time to be added' }
</script>

<template>
  <article class="preview stack" aria-label="Student-facing event preview">
    <div class="preview-art">
      <img v-if="event.poster && !imageFailed" :src="mediaUrl(event.poster)" :alt="event.posterAlt || 'Event poster preview'" @error="imageFailed = true" />
      <div v-else class="art-placeholder"><ImageOff aria-hidden="true" /><span>{{ event.poster ? 'Poster unavailable — check its media path' : 'Text-only event listing' }}</span></div>
    </div>
    <video v-if="event.video && !videoFailed" class="preview-video" controls muted playsinline preload="metadata" :aria-label="`${event.title || 'Event'} video preview`" @error="videoFailed = true">
      <source :src="mediaUrl(event.video)" />
      <track v-if="event.captions" kind="captions" :src="mediaUrl(event.captions)" srclang="en" label="Captions" default />
    </video>
    <p v-else-if="event.video" class="notice">Video unavailable. Check its local media path.</p>
    <div class="cluster"><span class="status">{{ event.category }}</span><span v-if="event.beginnerFriendly" class="status">Beginners welcome</span></div>
    <div class="stack preview-title"><h3>{{ event.title || 'Your event title' }}</h3><p class="muted">Hosted by {{ hostName }}</p><p>{{ event.summary || 'A short invitation will appear here.' }}</p></div>
    <dl class="facts">
      <div><dt><CalendarDays aria-hidden="true" />When</dt><dd>{{ date(event.startAt) }} – {{ time(event.endAt) }}<small>Singapore time</small></dd></div>
      <div><dt><MapPin aria-hidden="true" />Where</dt><dd>{{ event.venue || 'Venue to be added' }}<small>{{ event.meetingPoint || 'Meeting point to be added' }}</small></dd></div>
      <div><dt><Clock3 aria-hidden="true" />Cost</dt><dd>{{ event.cost === 0 ? 'Free' : `S$${Number(event.cost).toFixed(2)}` }}</dd></div>
      <div><dt><Users aria-hidden="true" />Joining</dt><dd>{{ event.screening ? 'Request a place · host review required' : 'Reserve a place · waitlist when full' }}<small>{{ event.capacity }} places · {{ event.language || 'Language to be added' }}</small></dd></div>
    </dl>
    <section><h4>What you’ll do</h4><p>{{ event.description || 'Describe the activity.' }}</p></section>
    <section><h4>Your first few minutes</h4><p>{{ event.firstMinutes || 'Tell a newcomer how to arrive and get started.' }}</p></section>
    <section><h4>Who can join</h4><p>{{ event.eligibility || 'Add any age, experience or membership requirements.' }}</p></section>
    <section><h4>What to bring</h4><p>{{ event.preparation || 'Add preparation details, or say that nothing is needed.' }}</p></section>
    <section><h4>Access and comfort</h4><p>{{ event.accessibility || 'Describe access, facilities and who to contact with questions.' }}</p></section>
    <p v-if="event.serviceStatus !== 'not-applicable'" class="notice">{{ event.serviceStatus === 'illustrative-approved' ? 'Illustrative service status only. This demo does not certify official service hours.' : 'Participation is not approved for official service hours.' }}</p>
    <p class="muted preview-disclaimer">Preview only. This panel does not create a reservation.</p>
  </article>
</template>

<style scoped>
.preview { overflow-wrap:anywhere; min-width:0 }
.preview-art { overflow:hidden; border-radius:var(--radius); background:var(--rail) }
.preview-art img { width:100%; max-height:18rem; object-fit:contain }
.preview-video { width:100%; max-height:22rem; border-radius:var(--radius); background:var(--ink) }
.art-placeholder { min-height:7rem; display:flex; align-items:center; justify-content:center; gap:.75rem; padding:1.2rem; color:var(--muted) }
.preview-title { gap:.35rem }
.preview-title h3 { font:700 1.9rem/1.12 var(--font-display) }
.facts { margin:0; display:grid; gap:.8rem; padding-block:1rem; border-block:1px solid var(--line) }
.facts div { display:grid; grid-template-columns:5.4rem 1fr; gap:.6rem }
dt { display:flex; align-items:flex-start; gap:.4rem; font-weight:650 }
dd { margin:0; font-variant-numeric:tabular-nums }
dd small { display:block; color:var(--muted); font-size:.92rem; margin-top:.15rem }
h4 { margin-bottom:.3rem; font-size:1rem }
section p { white-space:pre-line }
.preview-disclaimer { font-size:.94rem }
</style>
