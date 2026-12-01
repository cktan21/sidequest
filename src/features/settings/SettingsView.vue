<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarClock, CircleHelp, Download, LockKeyhole, RotateCcw, Upload } from 'lucide-vue-next'
import { categories, type Preferences } from '@/domain/model'
import { PARTICIPATION_SHARING_DESCRIPTION } from '@/domain/profileLinks'
import { fromSgInput, sgDateTime, sgInput } from '@/domain/time'
import { useDemoStore } from '@/store/demo'

const demo = useDemoStore()
const message = ref('')
const failure = ref(false)
const busy = ref(false)
const clockField = ref('')
const operation = ref<'import' | 'reset' | 'export' | undefined>()
const file = ref<File>()
const dialog = ref<HTMLDialogElement>()
const confirmationTitle = computed(() => ({ import: 'Replace local demo data?', reset: 'Reset this demo?', export: 'Include journals and chat messages?' })[operation.value ?? 'reset'])

const options = [
  { key: 'shareStats', label: 'Share statistics with friends', hint: PARTICIPATION_SHARING_DESCRIPTION },
  { key: 'shareEvents', label: 'Share event activity with friends', hint: 'Friends can see the events you reserved or attended. Private journals stay hidden.' },
  { key: 'sharePatches', label: 'Show earned patches to friends', hint: 'This does not share your event activity or notes.' },
  { key: 'friendsBoard', label: 'Join the Friends leaderboard', hint: 'Friends who join this board can see your seasonal points.' },
  { key: 'campusBoard', label: 'Join the Campus leaderboard', hint: 'Campus board participants can see your seasonal score and name.' },
] as const
const experience = [
  { key: 'reminders', label: 'Send in-app event reminders', hint: 'Only for confirmed reservations. No device notifications.' },
  { key: 'muteInvites', label: 'Mute incoming event invitations', hint: 'You can still view or manage existing invitations.' },
  { key: 'mutedMedia', label: 'Start promos muted', hint: 'You can enable audio on an individual clip.' },
  { key: 'reducedMotion', label: 'Reduce motion in SideQuest', hint: 'This also respects your browser or device setting.' },
] as const

async function run(action: () => Promise<unknown>, success: string) {
  if (busy.value) return
  message.value = ''
  failure.value = false
  busy.value = true
  try { await action(); message.value = success }
  catch (error) { failure.value = true; message.value = error instanceof Error ? error.message : 'Could not complete that action.' }
  finally { busy.value = false }
}

function preference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  const id = demo.person.id
  return run(() => demo.write((draft) => {
    const person = draft.people.find((item) => item.id === id)
    if (!person) throw new Error('This demo profile is no longer available.')
    person.preferences[key] = value
  }), 'Preference saved.')
}

function download(includePrivate = false) {
  const url = URL.createObjectURL(new Blob([demo.exportBackup(includePrivate)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = includePrivate ? 'sidequest-private-backup.json' : 'sidequest-demo-backup.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  failure.value = false
  message.value = includePrivate ? 'Private backup exported. Keep the file somewhere safe.' : 'Demo backup exported without journals or chat messages.'
}

function confirmAction(kind: NonNullable<typeof operation.value>) {
  operation.value = kind
  dialog.value?.showModal()
}

function pickFile(event: Event) {
  const input = event.target as HTMLInputElement
  file.value = input.files?.[0]
  input.value = ''
  if (file.value) confirmAction('import')
}

async function acceptAction() {
  const chosen = operation.value
  dialog.value?.close()
  if (chosen === 'export') download(true)
  if (chosen === 'reset') { await run(demo.reset, 'Demo data and clock reset.'); clockField.value = '' }
  if (chosen === 'import' && file.value) {
    const selected = file.value
    await run(async () => {
      if (selected.size > 30_000_000) throw new Error('Choose a SideQuest backup under 30 MB.')
      await demo.importBackup(await selected.text())
    }, 'Backup imported.')
    file.value = undefined
  }
}
</script>

<template>
  <section class="sq-page settings-page">
    <header class="page-heading"><h1>Settings</h1><p class="lead">Choose how SideQuest works for {{ demo.person.name }}.</p></header>
    <p v-if="message" class="notice settings-feedback" :class="{ 'notice--error': failure }" :role="failure ? 'alert' : 'status'">{{ message }}</p>
    <div class="settings-grid">
      <section class="panel stack">
        <h2>Discovery</h2>
        <fieldset>
          <legend>Interests</legend>
          <div class="interest-list">
            <label v-for="category in categories" :key="category" class="choice-row"><input type="checkbox" :disabled="busy" :checked="demo.person.preferences.interests.includes(category)" @change="preference('interests', ($event.target as HTMLInputElement).checked ? [...demo.person.preferences.interests, category] : demo.person.preferences.interests.filter(item => item !== category))" />{{ category }}</label>
          </div>
        </fieldset>
        <label class="field"><span>When do you usually have time?</span><select :value="demo.person.preferences.availability" :disabled="busy" @change="preference('availability', ($event.target as HTMLSelectElement).value as Preferences['availability'])"><option value="any">Any day</option><option value="weekdays">Weekdays</option><option value="weekends">Weekends</option></select></label>
        <button type="button" class="button" :disabled="busy" @click="run(() => demo.write(draft => { draft.signals = draft.signals.filter(signal => signal.personId !== demo.person.id) }), 'Discovery feedback cleared.')">Clear “Fewer like this” feedback</button>
      </section>
      <section class="panel stack">
        <h2 class="cluster"><LockKeyhole aria-hidden="true" /> Friends and privacy</h2>
        <p class="muted">Each choice is separate. Joining a board does not share your journals or your upcoming plans.</p>
        <label v-for="option in options" :key="option.key" class="choice-row"><input type="checkbox" :checked="demo.person.preferences[option.key]" :disabled="busy" @change="preference(option.key, ($event.target as HTMLInputElement).checked)" /><span><strong>{{ option.label }}</strong><small>{{ option.hint }}</small></span></label>
      </section>
      <section class="panel stack">
        <h2>Reminders and playback</h2>
        <label v-for="option in experience" :key="option.key" class="choice-row"><input type="checkbox" :checked="demo.person.preferences[option.key]" :disabled="busy" @change="preference(option.key, ($event.target as HTMLInputElement).checked)" /><span><strong>{{ option.label }}</strong><small>{{ option.hint }}</small></span></label>
        <label class="field"><span>Remind me before an event</span><select :disabled="busy || !demo.person.preferences.reminders" :value="demo.person.preferences.reminderMinutes" @change="preference('reminderMinutes', Number(($event.target as HTMLSelectElement).value))"><option :value="30">30 minutes before</option><option :value="120">2 hours before</option><option :value="1440">1 day before</option></select></label>
      </section>
      <section class="panel stack">
        <h2 class="cluster"><CalendarClock aria-hidden="true" /> Demo clock</h2>
        <p><strong>{{ sgDateTime(demo.now) }} SGT</strong> <span class="status">{{ demo.data.clock.frozen ? 'Frozen' : 'Running' }}</span></p>
        <p class="muted">Change time to try reminders, waitlist expiry or attendance. Dates in the demo use Singapore time.</p>
        <div class="cluster"><button class="button" type="button" :disabled="busy" @click="run(() => demo.changeClock({ frozen: !demo.data.clock.frozen }), 'Demo clock updated.')">{{ demo.data.clock.frozen ? 'Resume clock' : 'Freeze clock' }}</button><button class="button" type="button" :disabled="busy" @click="run(() => demo.changeClock({ stepHours: 24 }), 'Advanced one day.')">Advance one day</button></div>
        <form class="stack" @submit.prevent="run(() => demo.changeClock({ at: fromSgInput(clockField), frozen: true }), 'Demo date set and frozen.')">
          <label class="field"><span>Set date and time (SGT)</span><input type="datetime-local" :value="clockField || sgInput(demo.now)" required @input="clockField = ($event.target as HTMLInputElement).value" /></label>
          <button class="button" type="submit" :disabled="busy || !clockField">Set demo time</button>
        </form>
      </section>
      <section class="panel stack settings-data">
        <h2>Local demo data</h2>
        <p class="muted">SideQuest stores fictional accounts, registrations and notes in this browser. It does not sync across devices or connect to Singapore Management University.</p>
        <div class="button-row">
          <button class="button" type="button" :disabled="busy" @click="download()"><Download aria-hidden="true" /> Export demo data</button>
          <button class="button" type="button" :disabled="busy" @click="confirmAction('export')"><LockKeyhole aria-hidden="true" /> Export private backup</button>
          <label class="button file-button"><Upload aria-hidden="true" /> Import backup<input type="file" accept=".json,application/json" :disabled="busy" @change="pickFile" /></label>
          <button class="button button--danger" type="button" :disabled="busy" @click="confirmAction('reset')"><RotateCcw aria-hidden="true" /> Reset demo</button>
        </div>
      </section>
    </div>
    <p class="settings-foot muted cluster"><CircleHelp aria-hidden="true" /> This site is a working, fictional product showcase. No university approvals, real check-ins or appointments are issued.</p>
    <dialog ref="dialog" aria-labelledby="confirm-settings-title">
      <form method="dialog" class="stack">
        <h2 id="confirm-settings-title">{{ confirmationTitle }}</h2>
        <p v-if="operation === 'import'">Replace this browser’s whole demo with <strong>{{ file?.name }}</strong> if the backup passes validation. Export first to keep your current changes.</p>
        <p v-else-if="operation === 'reset'">This removes your local edits, including journal entries and chat messages, and restores the fictional profiles and starting clock.</p>
        <p v-else>This file includes local journals, photos, recap drafts and event chat messages for all demo profiles. Store it privately; only share the ordinary export or a selected Replay.</p>
        <div class="button-row"><button class="button" value="cancel" autofocus>Go back</button><button class="button" :class="operation === 'export' ? 'button--primary' : 'button--danger'" type="button" @click="acceptAction">{{ operation === 'import' ? 'Replace demo data' : operation === 'reset' ? 'Reset local demo' : 'Download private backup' }}</button></div>
      </form>
    </dialog>
  </section>
</template>

<style scoped>
.settings-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; align-items:start }
.settings-data { grid-column:1/-1 }
.settings-feedback { margin-bottom:1rem }
.settings-foot { margin-top:1.2rem; font-size:.93rem }
fieldset { min-width:0; margin:0; padding:0; border:0 }
legend { font-weight:710; margin:0 0 .27rem; padding:0 }
.interest-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)) }
.choice-row { display:flex; align-items:center; min-height:44px; gap:.6rem; width:fit-content; cursor:pointer }
.choice-row input { width:1.1rem; height:1.1rem; flex-shrink:0; accent-color:var(--action) }
.choice-row small { display:block; color:var(--muted); line-height:1.25 }
.file-button { position:relative; cursor:pointer }
.file-button input { position:absolute; inset:0; opacity:0; width:100%; cursor:pointer }
.file-button:focus-within { outline:3px solid var(--action); outline-offset:3px }
dialog { width:min(33rem,calc(100% - 2rem)); padding:1.4rem; border:1px solid var(--control-line); border-radius:12px; color:var(--ink); background:var(--paper) }
dialog::backdrop { background:#1627206b }
@media(max-width:820px) { .settings-grid { grid-template-columns:1fr } }
</style>
