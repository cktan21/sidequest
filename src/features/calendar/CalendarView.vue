<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BadgeCheck, Bookmark, CalendarDays, CalendarRange, Check, ChevronLeft, ChevronRight, CircleAlert, Clock3, History, List, MapPin, Ticket, TriangleAlert } from 'lucide-vue-next'
import { addDays, fromSgInput, sgDate, sgTime, sgWeek, TIME_ZONE } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import ArrivalPlanning from './ArrivalPlanning.vue'
import CalendarExport from './CalendarExport.vue'
import MyBookings from './MyBookings.vue'
import { calendarDateKey, calendarEntries, calendarMonthDays, entriesOnDay, eventDuration, eventPath, eventTimeRange, shiftCalendarMonth, statusLabel, type CalendarEntry } from './schedule'

const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const layouts = [
  { id: 'month', label: 'Month', icon: CalendarDays },
  { id: 'week', label: 'Week', icon: CalendarRange },
  { id: 'agenda', label: 'Agenda', icon: List },
  { id: 'bookings', label: 'My bookings', icon: Ticket },
] as const
type Layout = (typeof layouts)[number]['id']
const mode = ref<Exclude<Layout, 'bookings'>>('month')
const showBookings = computed(() => route.query.view === 'bookings')
const dateAnchor = ref<string>()
const singleDay = ref(false)
const monthGrid = ref<HTMLElement>()
const minDate = '1900-01-01'
const maxDate = '2099-12-31'
const today = computed(() => calendarDateKey(demo.now))
const anchorKey = computed(() => dateAnchor.value ?? today.value)
const anchor = computed(() => fromSgInput(`${anchorKey.value}T00:00`))
const weekStart = computed(() => sgWeek(anchor.value))
const selectedDay = computed(() => mode.value === 'month' || singleDay.value ? anchorKey.value : undefined)
const unit = computed(() => mode.value === 'month' ? 'month' : 'week')
const entries = computed(() => calendarEntries(demo.data, demo.person.id, demo.now))
const fullDate = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const monthTitle = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, month: 'long', year: 'numeric' })
const shortWeekday = new Intl.DateTimeFormat('en-SG', { timeZone: TIME_ZONE, weekday: 'short' })
const statusIcons = {
  confirmed: Check, offered: Ticket, waitlisted: Clock3, requested: Clock3, cancelled: CircleAlert, saved: Bookmark,
  attended: BadgeCheck, past: History, 'attendance-pending': Clock3, 'attendance-corrected': CircleAlert,
}
const statusStyles = {
  confirmed: 'status--success', offered: 'status--warning', waitlisted: 'status--warning', requested: 'status--warning', cancelled: 'status--error', saved: '',
  attended: '', past: '', 'attendance-pending': 'status--warning', 'attendance-corrected': 'status--warning',
}

const weekDays = computed(() => Array.from({ length: 7 }, (_, index) => {
  const at = addDays(weekStart.value, index)
  return { at, key: calendarDateKey(at), entries: entriesOnDay(entries.value, at) }
}))
const monthDays = computed(() => calendarMonthDays(anchor.value).map((day) => ({
  ...day, entries: day.inMonth ? entriesOnDay(entries.value, day.at) : [],
})))
const shownDays = computed(() => (selectedDay.value
  ? [{ at: anchor.value, key: anchorKey.value, entries: entriesOnDay(entries.value, anchor.value) }]
  : weekDays.value).filter((day) => day.entries.length))
const range = computed(() => {
  if (mode.value === 'month') return monthTitle.format(new Date(anchor.value))
  const end = addDays(weekStart.value, 6)
  const startYear = calendarDateKey(weekStart.value).slice(0, 4)
  const endYear = calendarDateKey(end).slice(0, 4)
  return `${sgDate(weekStart.value)}${startYear === endYear ? '' : ` ${startYear}`} – ${sgDate(end)} ${endYear}`
})
const nextEvent = computed(() => {
  const after = Math.max(Date.parse(demo.now), Date.parse(selectedDay.value ? addDays(anchor.value, 1) : addDays(weekStart.value, 7)))
  return entries.value.find(({ event, status }) => status !== 'cancelled' && Date.parse(event.startAt) >= after)
})

watch(() => demo.person.id, () => { dateAnchor.value = undefined; singleDay.value = false })

function chooseLayout(layout: Layout) {
  if (layout !== 'bookings') mode.value = layout
  const bookings = layout === 'bookings'
  if (bookings === showBookings.value) return
  const query = { ...route.query }
  if (bookings) query.view = 'bookings'
  else delete query.view
  void router.push({ path: route.path, query, hash: route.hash })
}

function isAllowed(key: string) { return key >= minDate && key <= maxDate }
function goTo(at: string, filterDay: boolean) {
  const key = calendarDateKey(at)
  if (!isAllowed(key)) return false
  dateAnchor.value = key
  singleDay.value = filterDay
  return true
}
function goToday() { dateAnchor.value = undefined; singleDay.value = true }
function shiftedDate(amount: number) {
  return unit.value === 'month' ? shiftCalendarMonth(anchor.value, amount) : addDays(anchor.value, amount * 7)
}
function move(amount: number) { goTo(shiftedDate(amount), singleDay.value) }
function jump(event: Event) {
  const target = event.target as HTMLInputElement
  if (!target.value || !target.validity.valid) { target.value = anchorKey.value; return }
  goTo(fromSgInput(`${target.value}T00:00`), true)
}
function selectMonthDay(at: string, inMonth: boolean) {
  if (goTo(at, true) && !inMonth) focusMonthDate()
}
function focusMonthDate() {
  void nextTick(() => monthGrid.value?.querySelector<HTMLButtonElement>(`[data-calendar-date="${anchorKey.value}"]`)?.focus())
}
function monthKeydown(event: KeyboardEvent, at: string) {
  let destination: string
  switch (event.key) {
    case 'ArrowLeft': destination = addDays(at, -1); break
    case 'ArrowRight': destination = addDays(at, 1); break
    case 'ArrowUp': destination = addDays(at, -7); break
    case 'ArrowDown': destination = addDays(at, 7); break
    case 'Home': destination = sgWeek(at); break
    case 'End': destination = addDays(sgWeek(at), 6); break
    case 'PageUp': destination = shiftCalendarMonth(at, -1); break
    case 'PageDown': destination = shiftCalendarMonth(at, 1); break
    default: return
  }
  event.preventDefault()
  if (goTo(destination, true)) focusMonthDate()
}
function readableDay(at: string) { return fullDate.format(new Date(at)) }
function dayLabel(at: string, key: string, length: number, inMonth = true) {
  return `${readableDay(at)}${key === today.value ? ', today' : ''}${inMonth ? `, ${length} ${length === 1 ? 'event' : 'events'}` : ', outside this month'}`
}
function detailKey(day: string, item: CalendarEntry) { return `${demo.person.id}:${day}:${item.event.id}` }
</script>

<template>
  <section class="sq-page calendar-page" aria-labelledby="calendar-heading">
    <header class="page-heading">
      <h1 id="calendar-heading">Calendar</h1>
      <p class="lead">See what you’ve saved, booked, and attended.</p>
    </header>

    <section class="panel calendar-board" :aria-labelledby="showBookings ? undefined : 'calendar-period-heading'" :data-calendar-mode="showBookings ? 'bookings' : mode">
      <div class="calendar-toolbar">
        <div class="button-row calendar-modes" role="group" aria-label="Calendar layout">
          <button v-for="layout in layouts" :key="layout.id" class="button button--quiet mode-button" type="button"
            :aria-pressed="(showBookings ? 'bookings' : mode) === layout.id" @click="chooseLayout(layout.id)">
            <component :is="layout.icon" aria-hidden="true" />{{ layout.label }}
          </button>
        </div>
        <div v-show="!showBookings" class="split calendar-period">
          <div>
            <h2 id="calendar-period-heading" aria-live="polite">{{ range }}</h2>
            <p class="muted">Singapore time (SGT)</p>
          </div>
          <div class="button-row date-controls" role="group" aria-label="Choose a date">
            <button class="button button--icon" type="button" :aria-label="`Previous ${unit}`" :disabled="!isAllowed(calendarDateKey(shiftedDate(-1)))" @click="move(-1)"><ChevronLeft aria-hidden="true" /></button>
            <button class="button" type="button" @click="goToday">Today</button>
            <button class="button button--icon" type="button" :aria-label="`Next ${unit}`" :disabled="!isAllowed(calendarDateKey(shiftedDate(1)))" @click="move(1)"><ChevronRight aria-hidden="true" /></button>
            <label class="field jump-date">
              <span class="sr-only">Jump to a date</span>
              <input :value="anchorKey" type="date" :min="minDate" :max="maxDate" @change="jump" />
            </label>
          </div>
        </div>
      </div>

      <MyBookings v-if="showBookings" />
      <template v-if="mode === 'month'">
        <p v-show="!showBookings" id="calendar-month-keyboard" class="sr-only">Use arrow keys to select a day, Home or End to move within a week, and Page Up or Page Down to change months.</p>
        <div v-show="!showBookings" ref="monthGrid" class="month-grid" role="group" aria-label="Days this month" aria-describedby="calendar-month-keyboard">
          <div v-for="day in weekDays" :key="day.key" class="weekday" aria-hidden="true">{{ shortWeekday.format(new Date(day.at)) }}</div>
          <button v-for="day in monthDays" :key="day.key" type="button" class="month-day"
            :class="{ 'month-day--outside': !day.inMonth }" :data-calendar-date="day.key"
            :aria-current="day.key === today ? 'date' : undefined" :aria-pressed="day.key === selectedDay"
            :aria-label="dayLabel(day.at, day.key, day.entries.length, day.inMonth)"
            :tabindex="day.key === selectedDay ? 0 : -1" :disabled="!isAllowed(day.key)"
            @click="selectMonthDay(day.at, day.inMonth)" @keydown="monthKeydown($event, day.at)">
            <time class="day-number num" :datetime="day.key" aria-hidden="true">{{ Number(day.key.slice(8)) }}</time>
            <span v-if="day.entries.length" class="month-previews" aria-hidden="true">
              <span v-for="item in day.entries.slice(0, 2)" :key="item.event.id" class="month-event"
                :class="{ 'month-event--past': item.past }" :title="`${item.event.title} • ${statusLabel[item.status]}`">
                <component :is="statusIcons[item.status]" /><span>{{ item.event.title }}</span>
              </span>
              <span v-if="day.entries.length > 2" class="month-overflow num">+{{ day.entries.length - 2 }} more</span>
            </span>
            <span v-if="day.entries.length" class="month-compact" aria-hidden="true">
              <span v-for="item in day.entries.slice(0, 2)" :key="item.event.id" class="event-dot" :class="{ 'event-dot--past': item.past }"></span>
              <span v-if="day.entries.length > 2" class="num">{{ day.entries.length }}</span>
            </span>
          </button>
        </div>
      </template>

      <div v-else v-show="!showBookings" :class="['day-strip', { 'day-strip--week': mode === 'week' }]" aria-label="Days this week" role="group">
        <div v-for="day in weekDays" :key="day.key" class="day-slot" :class="{ 'day-slot--selected': selectedDay === day.key }">
          <button class="day-button" type="button" :aria-current="day.key === today ? 'date' : undefined" :aria-pressed="selectedDay === day.key"
            :aria-label="dayLabel(day.at, day.key, day.entries.length)" :data-calendar-date="day.key" :disabled="!isAllowed(day.key)"
            @click="goTo(day.at, selectedDay !== day.key)">
            <span>{{ shortWeekday.format(new Date(day.at)) }}</span>
            <time class="day-number num" :datetime="day.key">{{ Number(day.key.slice(8)) }}</time>
            <span class="day-count num" :class="{ 'day-count--empty': !day.entries.length }">{{ day.entries.length || '0' }}</span>
          </button>
          <ul v-if="mode === 'week' && day.entries.length" class="day-events">
            <li v-for="item in day.entries" :key="item.event.id">
              <RouterLink :to="eventPath(item.event.id)" class="day-event" :class="{ 'day-event--past': item.past }">
                <span class="muted num">{{ sgTime(item.event.startAt) }}</span>
                <strong>{{ item.event.title }}</strong>
                <span class="day-status"><component :is="statusIcons[item.status]" aria-hidden="true" />{{ statusLabel[item.status] }}</span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section v-show="!showBookings" class="agenda" aria-labelledby="agenda-heading">
      <div class="split agenda-heading-row">
        <h2 id="agenda-heading" aria-live="polite">{{ selectedDay ? readableDay(anchor) : 'This week’s plans' }}</h2>
        <button v-if="mode !== 'month' && selectedDay" class="button button--quiet" type="button" @click="singleDay = false"><CalendarRange aria-hidden="true" />Show whole week</button>
      </div>
      <div v-if="!shownDays.length" class="empty">
        <p><strong>{{ selectedDay ? 'No events on this day.' : 'No events this week.' }}</strong></p>
        <p class="muted">Your saved events, reservations, and check-ins appear here.</p>
        <div class="button-row">
          <RouterLink to="/discover" class="button">Discover events</RouterLink>
          <button v-if="nextEvent" type="button" class="button button--primary" @click="goTo(nextEvent.event.startAt, true)">Jump to next event<ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
      <section v-for="day in shownDays" :key="day.key" class="agenda-day" :data-agenda-date="day.key">
        <h3 v-if="!selectedDay" class="agenda-date"><time :datetime="day.key">{{ sgDate(day.at) }}</time><span v-if="day.key === today">Today</span></h3>
        <ul class="agenda-list">
          <li v-for="item in day.entries" :key="detailKey(day.key, item)">
            <article class="agenda-ticket" :class="{ 'agenda-ticket--past': item.past }" :data-event-id="item.event.id" :data-event-status="item.status">
              <div class="ticket-time num"><Clock3 aria-hidden="true" /><div>{{ eventTimeRange(item.event) }}<small class="muted">{{ eventDuration(item.event) }}</small></div></div>
              <div class="ticket-body">
                <h3 v-if="selectedDay" class="ticket-title"><RouterLink :to="eventPath(item.event.id)">{{ item.event.title }}</RouterLink></h3>
                <h4 v-else class="ticket-title"><RouterLink :to="eventPath(item.event.id)">{{ item.event.title }}</RouterLink></h4>
                <p class="ticket-venue muted"><MapPin aria-hidden="true" />{{ item.event.venue }}</p>
                <p v-if="item.conflicts.length" class="notice ticket-conflict">
                  <TriangleAlert aria-hidden="true" /><span><strong>Time conflict:</strong> overlaps with {{ item.conflicts.map((event) => event.title).join(', ') }}.</span>
                </p>
                <p v-if="item.status === 'cancelled' && item.event.cancelReason" class="muted">{{ item.event.cancelReason }}</p>
              </div>
              <div class="ticket-status">
                <span :class="['status', statusStyles[item.status]]"><component :is="statusIcons[item.status]" aria-hidden="true" />{{ statusLabel[item.status] }}</span>
                <span v-if="item.saved && item.status !== 'saved'" class="saved-mark muted"><Bookmark aria-hidden="true" />Saved</span>
              </div>
              <details v-if="item.registered && !item.past" class="ticket-details">
                <summary><CalendarRange aria-hidden="true" />Arrival and calendar export</summary>
                <div class="ticket-tools">
                  <ArrivalPlanning :event="item.event" />
                  <CalendarExport :event="item.event" />
                </div>
              </details>
            </article>
          </li>
        </ul>
      </section>
    </section>
  </section>
</template>

<style scoped>
.calendar-page { --calendar-type-compact:.875rem; --calendar-type-dense:.75rem; }
.calendar-board { padding:0; container-type:inline-size; }
.calendar-toolbar { padding:clamp(.75rem,2.5vw,1.25rem); }
.calendar-period .muted { margin-top:.15rem; font-size:var(--calendar-type-compact); }
.date-controls { gap:.35rem; }
.jump-date { width:9.6rem; }
.calendar-modes { gap:.25rem; margin-bottom:.9rem; }
[data-calendar-mode='bookings'] .calendar-modes { margin-bottom:0; }
.mode-button { padding-inline:.64rem; }
.mode-button[aria-pressed='true'] { color:var(--action); background:var(--rail); text-decoration:underline; text-underline-offset:.2em; }
.month-grid,.day-strip { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); border-top:1px solid var(--line); }
.weekday { padding:.45rem 0; color:var(--muted); text-align:center; font-size:var(--calendar-type-compact); font-weight:650; }
.month-day { min-width:0; min-height:3.2rem; display:grid; justify-items:center; align-content:start; gap:.18rem; padding:.23rem .12rem; border:0; border-top:1px solid var(--line); background:transparent; text-align:left; }
.month-day:not(:nth-child(7n + 1)),.day-slot + .day-slot { border-inline-start:1px solid var(--line); }
.month-day:nth-last-child(7) { border-end-start-radius:calc(var(--radius) - 1px); }
.month-day:last-child { border-end-end-radius:calc(var(--radius) - 1px); }
.month-day--outside { background:var(--canvas); color:var(--muted); }
.month-day:not(:disabled):hover,.day-button:not(:disabled):hover,.day-slot--selected { background:var(--rail); }
.month-day[aria-pressed='true'] { background:var(--rail); box-shadow:inset 0 0 0 2px var(--action); }
.month-day:focus-visible,.day-button:focus-visible { position:relative; z-index:1; outline-offset:-4px; }
.day-number { display:grid; place-items:center; width:1.65rem; height:1.65rem; border-radius:5px; font-size:1rem; font-weight:700; line-height:1; }
[aria-current='date'] > .day-number { color:var(--paper); background:var(--action); }
.month-previews,.day-events { display:none; }
.month-compact { display:flex; align-items:center; justify-content:center; gap:.16rem; color:var(--muted); font-size:var(--calendar-type-dense); line-height:1; }
.event-dot { flex:none; width:.34rem; height:.34rem; border:1px solid var(--action); border-radius:50%; background:var(--action); }
.event-dot--past { background:transparent; border-color:var(--muted); }
.day-slot { min-width:0; }
.day-button { display:grid; justify-items:center; align-content:center; gap:.12rem; width:100%; min-height:4.1rem; border:0; background:transparent; color:var(--muted); padding:.35rem .1rem; font-size:var(--calendar-type-compact); line-height:1.2; }
.day-button .day-number { color:var(--ink); }
.day-button[aria-current='date'] .day-number { color:var(--paper); }
.day-button[aria-pressed='true'] { box-shadow:inset 0 0 0 2px var(--action); }
.day-count { font-size:var(--calendar-type-dense); }
.day-count--empty { visibility:hidden; }
@container (min-width:42rem) {
  .weekday { text-align:left; padding-inline:.65rem; }
  .month-day { min-height:4.65rem; justify-items:start; padding:.27rem .35rem; }
  .month-previews { display:grid; width:100%; min-width:0; gap:.16rem; }
  .month-event { display:flex; align-items:center; gap:.24rem; min-width:0; padding:.1rem .24rem; border-radius:5px; background:var(--rail); color:var(--action); font-size:var(--calendar-type-dense); font-weight:650; line-height:1.13; }
  .month-day[aria-pressed='true'] .month-event:not(.month-event--past) { background:var(--paper); }
  .month-event--past { background:var(--canvas); color:var(--muted); }
  .month-event > span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .month-event svg { width:1em; height:1em; }
  .month-overflow { padding-inline:.24rem; color:var(--muted); font-size:var(--calendar-type-dense); line-height:1.1; }
  .month-compact { display:none; }
  .day-strip--week .day-button { justify-items:start; align-content:start; min-height:3.5rem; padding-inline:.65rem; }
  .day-strip--week .day-count { display:none; }
  .day-events { display:grid; list-style:none; margin:0; padding:0 .4rem .4rem; }
  .day-event { display:grid; gap:.18rem; min-height:44px; padding:.45rem .25rem; border-top:1px solid var(--line); color:var(--ink); text-decoration:none; overflow-wrap:anywhere; font-size:var(--calendar-type-compact); line-height:1.2; }
  .day-event--past { color:var(--muted); }
  .day-event:hover strong { text-decoration:underline; }
  .day-event:focus-visible { outline-offset:-2px; }
  .day-status { display:flex; align-items:start; gap:.25rem; color:var(--muted); font-weight:650; }
}
.agenda { margin-top:1.6rem; }
.agenda-heading-row { margin-bottom:.75rem; }
.agenda-day + .agenda-day { margin-top:1.15rem; }
.agenda-date { display:flex; align-items:baseline; gap:.6rem; color:var(--muted); margin-bottom:.45rem; }
.agenda-date span { font-size:var(--calendar-type-compact); color:var(--action); }
.agenda-list { list-style:none; margin:0; padding:0; border:1px solid var(--line); border-radius:var(--radius); background:var(--paper); }
.agenda-list li + li { border-top:1px solid var(--line); }
.agenda-ticket { display:grid; grid-template-columns:minmax(8rem,.7fr) minmax(0,2fr) max-content; align-items:start; padding:clamp(.8rem,2vw,1.15rem); column-gap:1rem; row-gap:.35rem; overflow-wrap:anywhere; }
.agenda-ticket--past,.agenda-ticket--past .ticket-title > a { color:var(--muted); }
.ticket-time,.ticket-venue,.saved-mark { display:flex; align-items:baseline; gap:.35rem; }
.ticket-time svg,.ticket-venue svg,.saved-mark svg { align-self:flex-start; margin-top:.13rem; }
.ticket-time { font-weight:650; }
.ticket-time small { display:block; font-weight:500; font-size:var(--calendar-type-compact); }
.ticket-title { font-size:1.23rem; line-height:1.18; }
.ticket-title > a { color:var(--ink); }
.ticket-venue { margin-top:.22rem; }
.ticket-status { display:grid; gap:.3rem; }
.ticket-conflict { display:flex; align-items:start; gap:.5rem; background:var(--warning-bg); color:var(--warning-ink); border-color:var(--warning-ink); margin-top:.55rem; }
.ticket-conflict svg { margin-top:.15rem; }
.ticket-details { grid-column:2 / -1; }
.ticket-details summary { min-height:44px; display:list-item; width:fit-content; padding:.65rem .25rem .65rem 0; cursor:pointer; color:var(--action); font-weight:650; }
.ticket-details summary svg { margin:0 .25rem 0 .15rem; vertical-align:middle; }
.ticket-tools { display:grid; gap:1rem; border-top:1px dashed var(--line); padding-top:.75rem; }
@media (max-width:680px) {
  .agenda-ticket { grid-template-columns:minmax(0,1fr); gap:.48rem; }
  .ticket-time,.ticket-details { grid-column:1 / -1; }
  .ticket-status { display:flex; flex-wrap:wrap; align-items:center; gap:.45rem; }
}
@container (max-width:25rem) {
  .calendar-modes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container (max-width:22rem) {
  .date-controls { width:100%; }
  .jump-date { flex:1 1 7.9rem; }
}
</style>
