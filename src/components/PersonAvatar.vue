<script setup lang="ts">
import { computed } from 'vue'
import { safeAvatar } from '@/domain/avatar'
import type { Person } from '@/domain/model'

const props = defineProps<{ person: Pick<Person, 'id' | 'colour' | 'avatar'> }>()
const tone = computed(() => [...props.person.id].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0))
const colours = [
  ['#f1cfaa', '#3f292b', '#efac85'], ['#bd805f', '#1f3331', '#f2ca75'], ['#d79d73', '#33292e', '#a9c9bb'],
  ['#8e583f', '#272e38', '#f0b48e'], ['#edc5a7', '#51322a', '#a7b8d1'], ['#c48d64', '#382c39', '#eedbbc'],
]
const palette = computed(() => colours[tone.value % colours.length]!)
const hair = computed(() => tone.value % 3)
const photo = computed(() => safeAvatar(props.person.avatar))
</script>

<template>
  <span class="person-avatar" aria-hidden="true" :style="{ backgroundColor: person.colour }">
    <img v-if="photo" :src="photo" alt="" />
    <svg v-else viewBox="0 0 72 72" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 21C12 8 27 17 35 9c8-7 24-7 37 4v32C53 54 14 44 0 35Z" :fill="palette[2]" opacity=".44" />
      <path d="M9 67c1-14 13-20 22-21h10c10 1 21 7 23 21v5H9Z" :fill="palette[2]" />
      <path d="M30 42h12v9c-1 5-11 5-12 0v-9Z" :fill="palette[0]" />
      <path d="M19 25c0-12 7-19 17-19s17 7 17 19v11c-3 9-10 15-17 15s-14-6-17-15Z" :fill="palette[0]" />
      <path v-if="hair === 0" d="M18 30C12 14 23 6 34 6c12-2 22 5 21 19-5-1-11-3-14-9-4 5-13 9-23 9Z" :fill="palette[1]" />
      <path v-else-if="hair === 1" d="M16 29C13 12 22 5 35 5s22 9 20 23l-5 2-3-12c-7 5-17 7-24 4l-2 11Z" :fill="palette[1]" />
      <path v-else d="M17 32C13 24 15 10 26 7 42-1 56 8 55 24l-4 9-1-12c-10-1-13-5-15-9-4 9-9 11-13 13l-2 8Z" :fill="palette[1]" />
      <path d="M27 32h2m14 0h2m-13 8c2 2 6 2 8 0" fill="none" :stroke="palette[1]" stroke-width="1.7" stroke-linecap="round" />
      <path v-if="tone % 4 === 0" d="M22 31h11v5H22zm17 0h11v5H39zm-6 2h6" fill="none" :stroke="palette[1]" stroke-width="1.25" stroke-linejoin="round" />
    </svg>
  </span>
</template>

<style scoped>
.person-avatar { display:inline-grid; place-items:center; flex:none; width:var(--person-avatar-size, 2.5rem); aspect-ratio:1; overflow:hidden; border-radius:50%; vertical-align:middle; }
.person-avatar :is(svg, img) { display:block; width:100%; height:100%; object-fit:cover; }
</style>
