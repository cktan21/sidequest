<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Bell, CircleAlert, Clock3, Mail, MailOpen, MapPin } from 'lucide-vue-next'
import type { AppNotice, ArrivalPlan, CampusEvent } from '@/domain/model'
import { currentTime, sgDate, sgDateTime, sgInput } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { eventNewsNotices } from './eventNews'
import { eventPath } from './schedule'

interface NewsRow { item: AppNotice; event?: CampusEvent; arrivalPlan?: ArrivalPlan }

const demo = useDemoStore()
const unreadOnly = ref(false)
const busy = ref(false)
const failure = ref('')
const update = ref('')
const directionsFor = ref('')
const page = ref<HTMLElement>()
const allFilter = ref<HTMLButtonElement>()
const unreadFilter = ref<HTMLButtonElement>()
const emptyHeading = ref<HTMLHeadingElement>()
const events = computed(() => new Map(demo.data.events.map((event) => [event.id, event])))
const arrivalPlans = computed(() => new Map(demo.data.arrivalPlans.filter((plan) => plan.personId === demo.person.id).map((plan) => [plan.eventId, plan])))
const notices = computed(() => eventNewsNotices(demo.data, demo.person.id, demo.now))
const unread = computed(() => notices.value.filter((item) => !item.readAt).length)
const groups = computed(() => {
  const days = new Map<string, { date: string; rows: NewsRow[] }>()
  for (const item of notices.value) {
    if (unreadOnly.value && item.readAt) continue
    const key = sgInput(item.createdAt).slice(0, 10)
    const row = {
      item,
      event: events.value.get(item.eventId ?? ''),
      arrivalPlan: item.kind === 'reminder' ? arrivalPlans.value.get(item.eventId ?? '') : undefined,
    }
    const day = days.get(key)
    if (day) day.rows.push(row)
    else days.set(key, { date: item.createdAt, rows: [row] })
  }
  return [...days.entries()]
})

watch(() => demo.person.id, () => {
  directionsFor.value = ''; unreadOnly.value = false; failure.value = ''; update.value = ''
})

function showAllFromEmpty() {
  unreadOnly.value = false
  allFilter.value?.focus()
}

async function markRead(event: Event, itemId?: string) {
  if (busy.value) return
  const personId = demo.person.id
  const selected = new Set(notices.value.filter((item) => !item.readAt && (itemId === undefined || item.id === itemId)).map((item) => item.id))
  const button = event.currentTarget as HTMLButtonElement
  const focused = document.activeElement === button
  const row = focused ? button.closest<HTMLElement>('.notice-content') : null
  const rows = row ? Array.from(page.value?.querySelectorAll<HTMLElement>('.notice-content') ?? []) : []
  const index = row ? rows.indexOf(row) : -1
  busy.value = true
  failure.value = ''
  update.value = ''
  try {
    const count = await demo.write((draft) => {
      const now = currentTime(draft.clock)
      const marked = eventNewsNotices(draft, personId, now).filter((notice) => !notice.readAt && selected.has(notice.id))
      for (const notice of marked) notice.readAt = now
      return marked.length
    })
    if (demo.person.id !== personId) return
    update.value = !count ? 'No new notices to mark as read.' : itemId === undefined
      ? `${count} ${count === 1 ? 'notice' : 'notices'} marked as read.` : 'Notice marked as read.'
    if (focused) {
      await nextTick()
      if (demo.person.id === personId && !button.isConnected && document.activeElement === document.body) {
        const nearby = row ? [row, rows[index + 1], rows[index - 1], emptyHeading.value].find((element) => element?.isConnected) : undefined
        const target = nearby ?? unreadFilter.value
        target?.focus({ preventScroll: true })
      }
    }
  } catch (reason) {
    if (demo.person.id === personId) failure.value = reason instanceof Error ? reason.message : 'The inbox could not be updated. Try again.'
  } finally { busy.value = false }
}
</script>

<template>
  <section ref="page" class="sq-page inbox-page" aria-labelledby="inbox-heading">
    <header class="page-heading">
      <h1 id="inbox-heading">Inbox</h1>
      <p class="lead">Organiser announcements, session changes and cancellations, and reminders for your events.</p>
      <p class="muted">
        Manage bookings in <RouterLink to="/calendar?view=bookings">Calendar: My bookings</RouterLink>.
        Find invitations in <RouterLink to="/friends#invitations">Friends</RouterLink>.
      </p>
    </header>

    <div class="split inbox-toolbar">
      <div class="button-row" role="group" aria-label="Show inbox notices">
        <button ref="allFilter" class="button button--quiet inbox-filter" type="button" :aria-pressed="!unreadOnly" @click="unreadOnly = false">All notices</button>
        <button ref="unreadFilter" class="button button--quiet inbox-filter" type="button" :aria-pressed="unreadOnly" @click="unreadOnly = true">Unread <span class="num">({{ unread }})</span></button>
      </div>
      <div class="button-row">
        <button v-if="unread" class="button button--quiet" type="button" :disabled="busy" @click="markRead($event)"><MailOpen aria-hidden="true" />Mark all read</button>
        <RouterLink class="button button--quiet" to="/settings">Reminder settings</RouterLink>
      </div>
    </div>
    <p class="inbox-clock muted"><Clock3 aria-hidden="true" /> In-app only. As of {{ sgDateTime(demo.now) }} SGT.</p>
    <p v-if="failure" class="notice notice--error inbox-feedback" role="alert">{{ failure }}</p>
    <p v-if="update" class="notice inbox-feedback" role="status">{{ update }}</p>

    <div v-if="!groups.length" class="empty inbox-empty">
      <Mail aria-hidden="true" />
      <h2 ref="emptyHeading" tabindex="-1">{{ unreadOnly ? 'No unread notices' : 'No notices yet' }}</h2>
      <p class="muted">{{ unreadOnly ? 'Read notices are still available in All notices.' : 'Event updates and reminders will appear here when you have plans.' }}</p>
      <button v-if="unreadOnly" class="button" type="button" @click="showAllFromEmpty">Show all notices</button>
      <RouterLink v-else to="/discover" class="button button--primary">Discover events</RouterLink>
    </div>

    <section v-for="[day, group] in groups" v-else :key="day" class="inbox-day">
      <h2><time :datetime="day">{{ sgDate(group.date) }}</time></h2>
      <ul class="notice-list">
        <li v-for="{ item, event, arrivalPlan } in group.rows" :key="item.id" class="notice-item">
          <component :is="item.kind === 'reminder' ? Bell : CircleAlert" class="notice-icon" aria-hidden="true" />
          <article class="notice-content" tabindex="-1">
            <div class="split notice-meta">
              <div class="cluster"><strong>{{ item.kind === 'reminder' ? 'Reminder' : 'Update' }}</strong><span v-if="!item.readAt" class="status">Unread</span></div>
              <time :datetime="item.createdAt" class="num">{{ sgDateTime(item.createdAt) }} SGT</time>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
            <template v-if="item.kind === 'reminder' && event">
              <div class="button-row notice-actions">
                <button class="button" type="button" :aria-expanded="directionsFor === item.id" @click="directionsFor = directionsFor === item.id ? '' : item.id"><MapPin aria-hidden="true" />Directions</button>
              </div>
              <div v-if="directionsFor === item.id" class="notice notice-details">
                <p><strong>Venue:</strong> {{ event.venue }}</p>
                <p v-if="event.meetingPoint"><strong>Meeting point:</strong> {{ event.meetingPoint }}</p>
                <p v-if="event.accessibility"><strong>Access:</strong> {{ event.accessibility }}</p>
                <p v-if="arrivalPlan"><strong>Your private plan:</strong> Leave {{ arrivalPlan.from }} at {{ sgDateTime(arrivalPlan.leaveAt) }} SGT.</p>
              </div>
            </template>
            <div v-if="event || !item.readAt" class="button-row notice-actions">
              <RouterLink v-if="event" class="button button--quiet" :to="eventPath(event.id)">View event details</RouterLink>
              <button v-if="!item.readAt" class="button button--quiet" type="button" :disabled="busy" @click="markRead($event, item.id)">Mark read</button>
            </div>
          </article>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.inbox-page { max-width:63rem; }
.inbox-toolbar { border-block:1px solid var(--line); padding-block:.35rem; }
.inbox-filter[aria-pressed='true'] { background:var(--rail); color:var(--action); text-decoration:underline; text-underline-offset:.2em; }
.inbox-clock { display:flex; gap:.42rem; align-items:center; margin-block:.65rem 1.25rem; }
.inbox-feedback { margin-block:.7rem; }
.inbox-day { margin-top:1.35rem; }
.inbox-day > h2 { color:var(--muted); font-size:1.35rem; margin-bottom:.5rem; }
.notice-list { list-style:none; padding:0; margin:0; border:1px solid var(--line); border-radius:var(--radius); background:var(--paper); }
.notice-item { display:grid; grid-template-columns:1.4rem minmax(0,1fr); gap:.65rem; padding:clamp(.8rem,3vw,1.3rem); }
.notice-item + .notice-item { border-top:1px solid var(--line); }
.notice-item .notice-icon { color:var(--action); margin-top:.24rem; }
.notice-content { overflow-wrap:anywhere; }
.notice-meta { color:var(--muted); font-size:.9rem; margin-bottom:.4rem; }
.notice-meta .status { font-size:.8rem; }
.notice-content h3 { margin-bottom:.3rem; }
.notice-actions { gap:.3rem; margin-top:.55rem; }
.notice-details { margin-top:.55rem; }
.notice-details > p + p { margin-top:.25rem; }
.inbox-empty { background:var(--paper); }
.inbox-empty > svg { color:var(--action); }
@media (max-width:380px) {
  .notice-item { gap:.45rem; }
  .notice-actions { align-items:stretch; }
}
</style>
