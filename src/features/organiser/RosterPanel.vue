<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ClipboardCheck, RotateCcw, Search, Users, X, History } from 'lucide-vue-next'
import type { CampusEvent, DemoData } from '@/domain/model'
import { sgDateTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { decideRequest, confirmAttendance, correctAttendance, refreshOffers } from '@/features/booking/commands'
import { getCapacity, getWaitlistPosition } from '@/features/booking/selectors'
import { hostEvent } from './commands'

const props = defineProps<{ event: CampusEvent }>()
const demo = useDemoStore()
const filter = ref('all')
const query = ref('')
const busy = ref(false)
const error = ref('')
const feedback = ref('')
const correcting = ref('')
const reason = ref('')
const manualPerson = ref('')
const capacity = computed(() => getCapacity(demo.data, props.event.id, demo.now))
const started = computed(() => Date.parse(props.event.startAt) <= Date.parse(demo.now))
const canConfirm = computed(() => started.value && props.event.status === 'published')
const registrations = computed(() => demo.data.registrations.filter(row => row.eventId === props.event.id))
const records = computed(() => demo.data.attendance.filter(row => row.eventId === props.event.id))
const people = computed(() => {
  const ids = new Set([...registrations.value.map(row => row.personId), ...records.value.map(row => row.personId)])
  return [...ids].map(id => ({
    id, name: demo.data.people.find(person => person.id === id)?.name || 'Unavailable profile',
    registration: registrations.value.find(row => row.personId === id),
    attendance: records.value.find(row => row.personId === id),
    position: getWaitlistPosition(demo.data, id, props.event.id),
  })).sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name))
})
const visiblePeople = computed(() => people.value.filter(person => {
  const matches = filter.value === 'all' || (filter.value === 'review' && (person.registration?.status === 'requested' || person.attendance?.status === 'pending'))
    || (filter.value === 'waitlist' && ['offered', 'waitlisted'].includes(person.registration?.status || ''))
    || (filter.value === 'attendance' && Boolean(person.attendance))
  return matches && person.name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())
}))
const manualChoices = computed(() => people.value.filter(person => person.registration?.status === 'confirmed' && !person.attendance))
const reviewCount = computed(() => people.value.filter(person => person.registration?.status === 'requested' || person.attendance?.status === 'pending').length)
const attendanceCount = computed(() => records.value.filter(row => row.status === 'confirmed').length)

async function act(change: (draft: DemoData) => unknown, success: string) {
  if (busy.value) return false
  error.value = ''; feedback.value = ''; busy.value = true
  try {
    await demo.write(draft => { hostEvent(draft, demo.person.id, props.event.id); return change(draft) })
    feedback.value = success
    return true
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'This change could not be saved. Please try again.'
    return false
  } finally { busy.value = false }
}
function decide(personId: string, approved: boolean) {
  return act(draft => decideRequest(draft, demo.person.id, personId, props.event.id, approved, demo.now), approved ? 'Request approved. The student has a place, or joins the waitlist if the session is full.' : 'Request declined. The student has been notified.')
}
async function confirm(personId: string) {
  if (await act(draft => confirmAttendance(draft, demo.person.id, personId, props.event.id, demo.now), 'Attendance confirmed. The student’s activity and progress now include this session.')) manualPerson.value = ''
}
async function correct(personId: string) {
  if (await act(draft => correctAttendance(draft, demo.person.id, personId, props.event.id, reason.value, demo.now), 'Attendance corrected. The record is retained for review and no longer counts toward progress.')) {
    correcting.value = ''; reason.value = ''
  }
}
function startCorrection(personId: string) { correcting.value = personId; reason.value = '' }
function actorName(id: string) { return demo.data.people.find(person => person.id === id)?.name || 'Former profile' }
const bookingLabel: Record<string, string> = { requested: 'Request pending', confirmed: 'Place reserved', waitlisted: 'Waitlisted', offered: 'Place offered', declined: 'Declined', cancelled: 'Cancelled' }
</script>

<template>
  <section class="stack roster" aria-labelledby="roster-heading">
    <div class="split"><div><h3 id="roster-heading">Roster and attendance</h3><p class="muted">{{ capacity.confirmed }} reserved · {{ capacity.offered }} offered · {{ capacity.available }} available of {{ capacity.capacity }}</p></div><span class="status"><ClipboardCheck aria-hidden="true" />{{ attendanceCount }} attended</span></div>
    <p v-if="event.status === 'draft'" class="notice">Publish this session to open registrations. No students can book a draft.</p>
    <p v-else-if="!started && event.status === 'published'" class="notice">Review requests now. Attendance confirmation becomes available when the session starts.</p>
    <p v-else-if="canConfirm" class="notice">Only confirm people who participated. Check-ins are pending evidence; corrections keep an audit trail. Attendance does not certify official service hours.</p>
    <div v-if="event.status === 'published'" class="check-in-strip"><div><strong>Meeting-point check-in code</strong><p class="check-in-code">{{ event.checkInCode }}</p></div><p class="muted">Share this with participants at arrival. Check-in opens 30 minutes before the session and closes when it ends.</p></div>
    <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>
    <p v-if="feedback" class="notice" role="status">{{ feedback }}</p>
    <div class="roster-tools">
      <div class="field"><label for="roster-search"><Search aria-hidden="true" />Find a participant</label><input id="roster-search" v-model="query" type="search" placeholder="Search by name" /></div>
      <div class="field"><label for="roster-filter">Show</label><select id="roster-filter" v-model="filter"><option value="all">All participants</option><option value="review">Needs review ({{ reviewCount }})</option><option value="waitlist">Waitlist and offers</option><option value="attendance">Attendance records</option></select></div>
    </div>
    <div v-if="event.status === 'published' && !started" class="split"><p class="muted">Waitlist offers follow join order and require explicit acceptance.</p><button type="button" class="button" :disabled="busy" @click="act(draft => refreshOffers(draft, demo.now), 'Waitlist offers refreshed. Available places have been offered in order.')"><RotateCcw aria-hidden="true" />Refresh offers</button></div>
    <div v-if="!visiblePeople.length" class="empty"><Users aria-hidden="true" /><h4>{{ people.length ? 'No participants match this view' : 'Your roster is ready' }}</h4><p>{{ people.length ? 'Try another name or choose All participants.' : 'Reservations, requests and check-ins will appear here.' }}</p></div>
    <ul v-else class="roster-list">
      <li v-for="person in visiblePeople" :key="person.id" class="roster-row">
        <div class="split person-row">
          <div class="stack person-info"><strong>{{ person.name }}</strong><div class="cluster"><span v-if="person.registration" class="status" :class="{ 'status--warning': ['requested', 'waitlisted', 'offered'].includes(person.registration.status), 'status--error': person.registration.status === 'cancelled' }">{{ bookingLabel[person.registration.status] }}<template v-if="person.position"> · {{ person.position }} in queue</template></span><span v-if="person.attendance" class="status" :class="{ 'status--success': person.attendance.status === 'confirmed', 'status--warning': person.attendance.status !== 'confirmed' }">{{ person.attendance.status === 'confirmed' ? 'Attendance confirmed' : person.attendance.status === 'pending' ? 'Check-in pending review' : 'Attendance corrected' }}</span></div><small v-if="person.registration?.status === 'offered' && person.registration.offeredUntil" class="muted">Offer expires {{ sgDateTime(person.registration.offeredUntil) }}</small></div>
          <div class="button-row">
            <template v-if="person.registration?.status === 'requested' && !started && event.status === 'published'"><button class="button button--primary" type="button" :disabled="busy" :aria-label="`Approve request from ${person.name}`" @click="decide(person.id, true)"><Check aria-hidden="true" />Approve</button><button class="button" type="button" :disabled="busy" :aria-label="`Decline request from ${person.name}`" @click="decide(person.id, false)"><X aria-hidden="true" />Decline</button></template>
            <button v-if="canConfirm && person.registration?.status === 'confirmed' && person.attendance?.status !== 'confirmed'" class="button button--primary" type="button" :disabled="busy" :aria-label="`${person.attendance?.status === 'corrected' ? 'Restore attendance after review for' : 'Confirm attendance for'} ${person.name}`" @click="confirm(person.id)"><Check aria-hidden="true" />{{ person.attendance?.status === 'corrected' ? 'Restore after review' : 'Confirm attendance' }}</button>
            <button v-if="person.attendance && person.attendance.status !== 'corrected'" class="button" type="button" :disabled="busy" :aria-expanded="correcting === person.id" @click="startCorrection(person.id)">Correct record</button>
          </div>
        </div>
        <form v-if="correcting === person.id" class="correction stack" @submit.prevent="correct(person.id)">
          <div class="field"><label :for="`correction-${person.id}`">Why should this attendance stop counting?</label><textarea :id="`correction-${person.id}`" v-model="reason" rows="2" required maxlength="500" placeholder="For example, the check-in was recorded for the wrong session." /></div>
          <p class="muted">The student sees this explanation. Their legitimate other attendance remains unchanged.</p>
          <div class="button-row"><button class="button button--danger" type="submit" :disabled="busy || !reason.trim()">Save attendance correction</button><button class="button" type="button" :disabled="busy" @click="correcting = ''">Keep record</button></div>
        </form>
        <details v-if="person.attendance" class="audit"><summary><History aria-hidden="true" />Review attendance history</summary><ol><li v-for="(entry, index) in person.attendance.audit" :key="`${entry.at}-${index}`"><strong>{{ entry.status === 'pending' ? 'Check-in submitted' : entry.status === 'corrected' ? 'Record corrected' : 'Attendance confirmed' }}</strong><span>{{ sgDateTime(entry.at) }} · {{ actorName(entry.actorId) }}</span><p v-if="entry.reason">{{ entry.reason }}</p></li></ol><p class="muted">Recorded for {{ sgDateTime(person.attendance.occurredAt) }} · {{ person.attendance.category }}</p></details>
      </li>
    </ul>
    <form v-if="canConfirm && manualChoices.length" class="manual stack" @submit.prevent="confirm(manualPerson)">
      <h4>Confirm someone who could not check in</h4><p class="muted">Choose a registered participant you saw attend. A check-in code or camera is not required for manual confirmation.</p>
      <div class="field"><label for="manual-person">Registered participant</label><select id="manual-person" v-model="manualPerson" required><option value="" disabled>Choose a participant</option><option v-for="person in manualChoices" :key="person.id" :value="person.id">{{ person.name }}</option></select></div>
      <div><button class="button" type="submit" :disabled="busy || !manualPerson"><ClipboardCheck aria-hidden="true" />Confirm selected attendance</button></div>
    </form>
  </section>
</template>

<style scoped>
.roster { min-width:0 }
.roster-tools { display:grid; grid-template-columns:minmax(0,1fr) minmax(10rem,.75fr); gap:.8rem }
.field label { display:flex; align-items:center; gap:.4rem }
.check-in-strip { display:flex; align-items:center; gap:1.3rem; padding:1rem; border:1px solid var(--control-line); border-radius:var(--radius); background:var(--rail) }
.check-in-strip > div { flex:none }
.check-in-code { font-size:1.35rem; font-weight:700; letter-spacing:.04em }
.roster-list { list-style:none; margin:0; padding:0 }
.roster-row { border-top:1px solid var(--line); padding:1rem 0; overflow-wrap:anywhere }
.roster-row:last-child { border-bottom:1px solid var(--line) }
.person-info { gap:.35rem }
.person-row { align-items:flex-start }
.person-row > div:first-child { min-width:0 }
.correction { background:var(--warning-bg); border:1px solid var(--control-line); border-radius:var(--radius); padding:1rem; margin-top:1rem }
.audit { margin-top:.65rem }
.audit summary { cursor:pointer; min-height:44px; display:flex; align-items:center; gap:.45rem; text-decoration:underline; text-underline-offset:.2em }
.audit ol { padding-left:1.5rem; display:grid; gap:.7rem }
.audit li span { display:block; color:var(--muted); font-size:.93rem }
.manual { padding-top:.5rem }
@media(max-width:640px) { .roster-tools { grid-template-columns:1fr } .check-in-strip { align-items:flex-start; flex-direction:column; gap:.6rem } .person-row { gap:.8rem } }
</style>
