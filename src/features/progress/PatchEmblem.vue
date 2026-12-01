<script setup lang="ts">
import type { Patch } from './selectors'

withDefaults(defineProps<{
  patch: Pick<Patch, 'id' | 'rarity'>
  compact?: boolean
  earned?: boolean
}>(), {
  compact: false,
  earned: true,
})

const glyphs = {
  'first-step': 'M7 14c-2 0-3-1.5-3-3.5C4 7.5 5.5 5 7.5 5c1.8 0 2.5 1.6 2.5 3.5 0 2.4-1 5.5-3 5.5Zm-1 3.5-.5 2.5M17 12c-2 0-3-2.6-3-5 0-1.9.8-3.5 2.5-3.5C18.5 3.5 20 6 20 8.7c0 2-1 3.3-3 3.3Zm1 3.5.5 2.5',
  rhythm: 'M4 10v4m4-7v10m4-13v16m4-13v10m4-7v4',
  'three-week': 'M4 6h16v14H4zM8 4v4m8-4v4M4 10h16M8 15v1m4-1v1m4-1v1',
  explorer: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-2 6-6 2 2-6z',
  'familiar-face': 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 10v.5m6-.5v.5m-6 4c1.5 2 4.5 2 6 0',
  together: 'm10 8 3-3a4.2 4.2 0 0 1 6 6l-3 3m-2 2-3 3a4.2 4.2 0 0 1-6-6l3-3m1 5 6-6',
  'lantern-shadows': 'M12 2v3m0 14v3M8 5h8M8 19h8M8 5C2 7 2 17 8 19m8-14c6 2 6 12 0 14M12 8v8',
  'rooftop-premiere': 'M4 10h16v10H4zM4 10 3 6l16-4 1 4-16 4Zm6 3v4l4-2z',
  'nowhere-postcard': 'M3 6h18v12H3zM15 8h3v3h-3zM6 14l3-3 3 3m3 1h3',
  'field-notes': 'M7 4h12v16H7zM5 7h4m-4 5h4m-4 5h4m3-8h4m-4 4h4',
  'community-pitch': 'M3 10h5l9-4v12l-9-4H3zM7 14l2 6h3m8-10 2-1m-2 5 2 1',
  'event-maker': 'M9 13v-2L8 7a4 4 0 0 1 8 0l-1 4v2M7 13h10l3 3v3H4v-3zM6 22h12',
  'sidequest-creator': 'M12 3 4 10l3 7h10l3-7-8-7Zm0 0v8m-3 9h6m-3-9v2',
} satisfies Record<Patch['id'], string>
</script>

<template>
  <span
    class="patch-emblem"
    :class="{ 'patch-emblem--compact': compact, 'patch-emblem--unearned': !earned }"
    :data-rarity="patch.rarity"
    aria-hidden="true"
  >
    <svg viewBox="0 0 60 60" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false">
      <template v-if="patch.rarity === 'rare'">
        <path class="emblem-face" d="M30 4 54 12v14c0 14-10 24-24 30C16 50 6 40 6 26V12Z" />
        <path class="emblem-detail" d="m10 15 20-7 20 7v11c0 11.5-8.5 20-20 25.5C18.5 46 10 37.5 10 26Z" />
        <path class="emblem-detail emblem-fine" d="m24 14 6-2 6 2" />
      </template>
      <template v-else-if="patch.rarity === 'limited'">
        <path class="emblem-face" d="M16 6h28l10 10v8a6 6 0 0 0 0 12v8L44 54H16L6 44v-8a6 6 0 0 0 0-12v-8Z" />
        <path class="emblem-detail" d="m12 18 7-7h22l7 7m0 24-7 7H19l-7-7" />
        <path class="emblem-detail emblem-fine" d="m14 22 6-6m26 6-6-6M14 38l6 6m26-6-6 6" />
      </template>
      <template v-else-if="patch.rarity === 'signature'">
        <rect class="emblem-face" x="5" y="5" width="50" height="50" rx="5" />
        <rect class="emblem-detail" x="9.5" y="9.5" width="41" height="41" rx="2" />
        <path class="emblem-rivets" d="M14 14h.01M46 14h.01M14 46h.01M46 46h.01" />
        <path class="emblem-detail emblem-fine" d="M24 13h12m-12 34h12" />
      </template>
      <template v-else>
        <circle class="emblem-face" cx="30" cy="30" r="25" />
        <circle class="emblem-detail" cx="30" cy="30" r="20.5" stroke-dasharray="2 3.6" />
      </template>
      <path class="emblem-glyph" :d="glyphs[patch.id]" transform="translate(15 15) scale(1.25)" />
    </svg>
  </span>
</template>

<style scoped>
.patch-emblem {
  --emblem-size: 60px;
  --emblem-field: var(--coral);
  --emblem-rim: #793c32;
  --emblem-thread: #793c32;
  --emblem-glyph: var(--ink);
  display: inline-block;
  width: var(--emblem-size);
  height: var(--emblem-size);
  flex: none;
  vertical-align: middle;
}
.patch-emblem--compact { --emblem-size: 24px; }
.patch-emblem[data-rarity='rare'] {
  --emblem-field: #285e59;
  --emblem-rim: #263655;
  --emblem-thread: #b7dcd0;
  --emblem-glyph: var(--paper);
}
.patch-emblem[data-rarity='limited'] {
  --emblem-field: #f4cb70;
  --emblem-rim: #76501c;
  --emblem-thread: #946421;
  --emblem-glyph: #4c3016;
}
.patch-emblem[data-rarity='signature'] {
  --emblem-field: var(--ink);
  --emblem-rim: #9a6630;
  --emblem-thread: #f8de90;
  --emblem-glyph: var(--paper);
}
.patch-emblem.patch-emblem--unearned {
  --emblem-field: var(--paper);
  --emblem-rim: var(--muted);
  --emblem-glyph: var(--muted);
}
.patch-emblem svg { display: block; width: 100%; height: 100%; }
.emblem-face { fill: var(--emblem-field); stroke: var(--emblem-rim); stroke-width: 2.25; }
.emblem-detail { stroke: var(--emblem-thread); stroke-width: 1.5; }
.emblem-rivets { stroke: var(--coral); stroke-width: 3.2; }
.emblem-glyph { stroke: var(--emblem-glyph); stroke-width: 1.9; }
.patch-emblem--compact .emblem-fine { display: none; }
.patch-emblem--compact .emblem-glyph { stroke-width: 2.15; }
.patch-emblem--unearned .emblem-face { stroke-dasharray: 3.5 2.5; }
.patch-emblem--unearned :is(.emblem-detail, .emblem-rivets) { display: none; }

@media (forced-colors: active) {
  .patch-emblem svg { forced-color-adjust: none; }
  .emblem-face { fill: Canvas; stroke: CanvasText; }
  .emblem-detail, .emblem-rivets, .emblem-glyph { stroke: CanvasText; }
}
</style>
