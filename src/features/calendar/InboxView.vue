<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bell, CalendarClock, Check, CircleAlert, Clock3, Mail, MailOpen, MapPin, Ticket, TriangleAlert, UsersRound } from 'lucide-vue-next'
import type { AppNotice, CampusEvent } from '@/domain/model'
import { currentTime, sgDate, sgDateTime, sgInput } from '@/domain/time'
import { acceptOffer, cancelRegistration, declineOffer, getOverlappingRegistrations, getRegistration, isLiveOffer } from '@/features/booking/commands'
import { useDemoStore } from '@/store/demo'
import { eventPath, eventTimeRange } from './schedule'

const demo = useDemoStore()
const unreadOnly = ref(false)
const busy = ref(false)
const failure = ref('')
const update = ref('')
const releaseFor = ref('')
const directionsFor = ref('')
const noticeIcons = { invite: UsersRound, offer: Ticket, update: CircleAlert, reminder: Bell, attendance: Check, plan: CalendarClock }
const noticeLabels = { invite: 'Invitation', offer: 'Waitlist', update: 'Update', reminder: 'Reminder', attendance: 'Attendance', plan: 'Meeting plan' }
const events = computed(() => new Map(demo.data.events.map((event) => [event.id, event])))
const notices = computed(() => demo.data.notices.filter((item) => item.personId === demo.person.id && Date.parse(item.createdAt) <= Date.parse(demo.now))
  .reverse().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
const unread = computed(() => notices.value.filter((item) => !item.readAt).length)
const groups = computed(() => {
  const days = new Map<string, { date: string; items: AppNotice[] }>()
  for (const item of notices.value) {
    if (unreadOnly.value && item.readAt) continue
    const key = sgInput(item.createdAt).slice(0, 10)
    const day = days.get(key)
    if (day) day.items.push(item)
    else days.set(key, { date: item.createdAt, items: [item] })
  }
  return [...days.entries()]
})

watch(() => demo.person.id, () => {
  releaseFor.value = ''; directionsFor.value = ''; unreadOnly.value = false; failure.value = ''; update.value = ''
})

function showEvent(item: AppNotice) { return item.eventId ? events.value.get(item.eventId) : undefined }
function noticeTarget(item: AppNotice) {
  if (item.href && /^\/(?:events|friends|challenges|calendar|inbox|activity|recap|discover|settings|journal)(?:[/?#]|$)/.test(item.href)) return item.href
  return item.eventId && showEvent(item) ? eventPath(item.eventId) : undefined
}
function targetLabel(item: AppNotice) {
  if (item.href?.startsWith('/friends#invitations')) return 'View invitations'
  if (item.href?.startsWith('/friends#plans')) return 'View meeting plans'
  if (item.href?.startsWith('/challenges')) return 'View circle quests'
  if (item.href?.startsWith('/friends')) return 'View friend'
  return item.eventId ? 'View event details' : 'Open update'
}
function liveOffer(item: AppNotice) {
  if (item.kind !== 'offer' || !item.eventId) return []
  const event = showEvent(item)
  const registration = getRegistration(demo.data, demo.person.id, item.eventId)
  if (event?.status !== 'published' || !registration?.offeredUntil || !isLiveOffer(registration, demo.now) ||
    Date.parse(event.startAt) <= Date.parse(demo.now) || notices.value.find((notice) => notice.kind === 'offer' && notice.eventId === item.eventId)?.id !== item.id) return []
  return [{ event, deadline: registration.offeredUntil, conflicts: getOverlappingRegistrations(demo.data, demo.person.id, event) }]
}
function canRelease(event: CampusEvent) {
  return event.status === 'published' && Date.parse(event.startAt) > Date.parse(demo.now) &&
    getRegistration(demo.data, demo.person.id, event.id)?.status === 'confirmed'
}
function leavePlan(item: AppNotice) {
  return demo.data.arrivalPlans.find((plan) => plan.eventId === item.eventId && plan.personId === demo.person.id)
}

async function change(action: 'read' | 'read-all' | 'accept' | 'decline' | 'release', item?: AppNotice) {
  if (busy.value) return
  const personId = demo.person.id
  busy.value = true
  failure.value = ''
  update.value = ''
  try {
    const count = await demo.write((draft) => {
      const now = currentTime(draft.clock)
      if (item?.eventId && (action === 'accept' || action === 'decline' || action === 'release')) {
        if (action === 'accept') acceptOffer(draft, personId, item.eventId, now)
        if (action === 'decline') declineOffer(draft, personId, item.eventId, now)
        if (action === 'release') {
          const event = draft.events.find((candidate) => candidate.id === item.eventId)
          if (!event || event.status !== 'published' || Date.parse(event.startAt) <= Date.parse(now) ||
            getRegistration(draft, personId, event.id)?.status !== 'confirmed') throw new Error('You no longer have an upcoming spot to release.')
          cancelRegistration(draft, personId, item.eventId, now)
        }
      }
      const marked = draft.notices.filter((notice) => notice.personId === personId && !notice.readAt &&
        (notice.id === item?.id || (action === 'read-all' && Date.parse(notice.createdAt) <= Date.parse(now))))
      for (const notice of marked) notice.readAt = now
      return marked.length
    })
    if (demo.person.id !== personId) return
    releaseFor.value = ''
    update.value = action === 'accept' ? 'Place accepted. Your booking is in Calendar.' : action === 'decline' ? 'Offer declined.' :
      action === 'release' ? 'Spot released. Remove any external calendar copy separately.' :
      action === 'read-all' ? `${count} ${count === 1 ? 'notice' : 'notices'} marked as read.` : 'Notice marked as read.'
  } catch (reason) {
    if (demo.person.id === personId) failure.value = reason instanceof Error ? reason.message : 'The inbox could not be updated. Try again.'
  } finally { busy.value = false }
}
</script>

<template>
  <section class="sq-page inbox-page" aria-labelledby="inbox-heading">
    <header class="page-heading">
      <h1 id="inbox-heading">Inbox</h1>
      <p class="lead">Invitations, waitlist offers, and updates about your campus plans.</p>
    </header>

    <div class="split inbox-toolbar">
      <div class="button-row" role="group" aria-label="Show inbox notices">
        <button class="button button--quiet inbox-filter" type="button" :aria-pressed="!unreadOnly" @click="unreadOnly = false">All notices</button>
        <button class="button button--quiet inbox-filter" type="button" :aria-pressed="unreadOnly" @click="unreadOnly = true">Unread <span class="num">({{ unread }})</span></button>
      </div>
      <div class="button-row">
        <button v-if="unread" class="button button--quiet" type="button" :disabled="busy" @click="change('read-all')"><MailOpen aria-hidden="true" />Mark all read</button>
        <RouterLink class="button button--quiet" to="/settings">Reminder settings</RouterLink>
      </div>
    </div>
    <p class="inbox-clock muted"><Clock3 aria-hidden="true" /> In-app only. As of {{ sgDateTime(demo.now) }} SGT.</p>
    <p v-if="failure" class="notice notice--error inbox-feedback" role="alert">{{ failure }}</p>
    <p v-if="update" class="notice inbox-feedback" role="status">{{ update }}</p>

    <div v-if="!groups.length" class="empty inbox-empty">
      <Mail aria-hidden="true" />
      <h2>{{ unreadOnly ? 'No unread notices' : 'No notices yet' }}</h2>
      <p class="muted">{{ unreadOnly ? 'Read notices are still available in All notices.' : 'Event updates and reminders will appear here when you have plans.' }}</p>
      <button v-if="unreadOnly" class="button" type="button" @click="unreadOnly = false">Show all notices</button>
      <RouterLink v-else to="/discover" class="button button--primary">Discover events</RouterLink>
    </div>

    <section v-for="[day, group] in groups" v-else :key="day" class="inbox-day">
      <h2><time :datetime="day">{{ sgDate(group.date) }}</time></h2>
      <ul class="notice-list">
        <li v-for="item in group.items" :key="item.id" class="notice-item">
          <component :is="noticeIcons[item.kind]" class="notice-icon" aria-hidden="true" />
          <article class="notice-content">
            <div class="split notice-meta">
              <div class="cluster"><strong>{{ noticeLabels[item.kind] }}</strong><span v-if="!item.readAt" class="status">Unread</span></div>
              <time :datetime="item.createdAt" class="num">{{ sgDateTime(item.createdAt) }} SGT</time>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
            <template v-for="offer in liveOffer(item)" :key="offer.event.id">
              <div class="offer-facts">
                <p><strong>{{ offer.event.title }}</strong></p>
                <p>{{ sgDate(offer.event.startAt) }}, {{ eventTimeRange(offer.event) }} SGT</p>
                <p>{{ offer.event.venue }}. Respond by {{ sgDateTime(offer.deadline) }} SGT.</p>
              </div>
              <p v-if="offer.conflicts.length" class="notice notice-release notice-details">
                <TriangleAlert aria-hidden="true" /> <strong>Time conflict:</strong> overlaps with {{ offer.conflicts.map((event) => event.title).join(', ') }}.
              </p>
              <div class="button-row notice-actions">
                <button class="button button--primary" type="button" :disabled="busy" @click="change('accept', item)">Accept place</button>
                <button class="button" type="button" :disabled="busy" @click="change('decline', item)">Decline offer</button>
              </div>
            </template>
            <template v-for="event in item.kind === 'reminder' && showEvent(item) ? [showEvent(item)!] : []" :key="event.id">
              <div class="button-row notice-actions">
                <button class="button" type="button" :aria-expanded="directionsFor === item.id" @click="directionsFor = directionsFor === item.id ? '' : item.id"><MapPin aria-hidden="true" />Directions</button>
                <button v-if="canRelease(event) && releaseFor !== item.id" class="button button--quiet" type="button" @click="releaseFor = item.id">Release spot</button>
              </div>
              <div v-if="directionsFor === item.id" class="notice notice-details">
                <p><strong>Venue:</strong> {{ event.venue }}</p>
                <p v-if="event.meetingPoint"><strong>Meeting point:</strong> {{ event.meetingPoint }}</p>
                <p v-if="event.accessibility"><strong>Access:</strong> {{ event.accessibility }}</p>
                <p v-if="leavePlan(item)"><strong>Your private plan:</strong> Leave {{ leavePlan(item)?.from }} at {{ sgDateTime(leavePlan(item)!.leaveAt) }} SGT.</p>
              </div>
              <div v-if="canRelease(event) && releaseFor === item.id" class="notice notice-details notice-release">
                <p><strong>Release your spot for {{ event.title }}?</strong></p>
                <p>Your registration will end. Any external calendar copy stays until you remove it.</p>
                <div class="button-row notice-actions">
                  <button class="button button--danger" type="button" :disabled="busy" @click="change('release', item)">Confirm release</button>
                  <button class="button button--quiet" type="button" :disabled="busy" @click="releaseFor = ''">Keep my spot</button>
                </div>
              </div>
            </template>
            <div class="button-row notice-actions notice-secondary">
              <RouterLink v-if="noticeTarget(item)" class="button button--quiet" :to="noticeTarget(item)!">{{ targetLabel(item) }}</RouterLink>
              <button v-if="!item.readAt" class="button button--quiet" type="button" :disabled="busy" @click="change('read', item)">Mark read</button>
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
.offer-facts { margin-top:.64rem; color:var(--muted); }
.offer-facts strong { color:var(--ink); }
.notice-actions { gap:.3rem; margin-top:.55rem; }
.notice-secondary:empty { display:none; }
.notice-details { margin-top:.55rem; }
.notice-details > p + p { margin-top:.25rem; }
.notice-release { background:var(--warning-bg); border-color:var(--warning-ink); }
.inbox-empty { background:var(--paper); }
.inbox-empty > svg { color:var(--action); }
@media (max-width:380px) {
  .notice-item { gap:.45rem; }
  .notice-actions { align-items:stretch; }
}
</style>
