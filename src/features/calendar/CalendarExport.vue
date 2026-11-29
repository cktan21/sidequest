<script setup lang="ts">
import { ref, useId } from 'vue'
import { Download } from 'lucide-vue-next'
import type { CampusEvent } from '@/domain/model'
import { useDemoStore } from '@/store/demo'
import { createEventIcs } from './ics'

const props = defineProps<{ event: CampusEvent }>()
const demo = useDemoStore()
const noteId = useId()
const failedEventId = ref<string>()

function download() {
  const event = props.event
  failedEventId.value = undefined
  try {
    const data = createEventIcs(event, {
      now: demo.now,
      pageUrl: window.location.href,
      base: import.meta.env.BASE_URL,
    })
    const link = document.createElement('a')
    const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }))
    link.href = url
    link.download = `sidequest-${event.id.replace(/[^\w-]/g, '_')}.ics`
    document.body.append(link)
    try {
      link.click()
    } finally {
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  } catch {
    failedEventId.value = event.id
  }
}
</script>

<template>
  <div v-if="event.status === 'published'">
    <button class="button button--quiet" type="button" :aria-describedby="noteId" @click="download">
      <Download aria-hidden="true" />
      Download calendar file (.ics)
    </button>
    <p :id="noteId" class="muted">
      Import this file into your calendar app. Download again after changes; your app may keep the old entry.
      If you cancel in SideQuest, remove the entry from your calendar app.
    </p>
    <p v-if="failedEventId === event.id" class="notice notice--error" role="alert">
      Couldn’t create a calendar file. Try downloading again.
    </p>
  </div>
  <p v-else-if="event.status === 'cancelled'" class="muted">
    This event was cancelled. If you imported it, remove it from your calendar app.
  </p>
</template>
