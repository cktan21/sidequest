<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, Clapperboard, Compass, Footprints, ImagePlus, LockKeyhole, MapPin, Pencil, Pin, PinOff, Ticket, UserRoundCheck, UserRoundPlus, UsersRound } from 'lucide-vue-next'
import PersonAvatar from '@/components/PersonAvatar.vue'
import OrganiserBadge from '@/components/OrganiserBadge.vue'
import { prepareAvatar } from '@/domain/avatar'
import { studentNickname, studentProfileBack } from '@/domain/profileLinks'
import { sgDate, sgDateTime } from '@/domain/time'
import { useDemoStore } from '@/store/demo'
import { addFriend, removeFriend } from '@/features/friends/social'
import { useSocialAction } from '@/features/friends/useSocialAction'
import { privateEntries } from '@/features/journal/journal'
import type { PatchId } from '@/features/progress/selectors'
import { FEATURED_PATCH_LIMIT, PROFILE_BIO_LIMIT, PROFILE_NAME_LIMIT, PROFILE_NICKNAME_LIMIT, profileDetails, toggleFeaturedPatch, updateProfile } from './profile'

const route = useRoute()
const router = useRouter()
const demo = useDemoStore()
const profileId = computed(() => typeof route.params.id === 'string' ? route.params.id : undefined)
const subject = computed(() => profileId.value === undefined ? demo.person : demo.data.people.find((person) => person.id === profileId.value))
const organiser = computed(() => subject.value?.role === 'organiser' ? demo.data.organisers.find(organiser => organiser.id === subject.value?.organiserId) : undefined)
const details = computed(() => subject.value ? profileDetails(demo.data, demo.person.id, subject.value, demo.now) : undefined)
const access = computed(() => details.value?.access)
const nickname = computed(() => subject.value ? studentNickname(subject.value) : undefined)
const pinned = computed(() => details.value?.pinned ?? [])
const pinnedIds = computed(() => new Set(pinned.value.map(({ id }) => id)))
const entries = computed(() => subject.value && access.value?.own ? privateEntries(demo.data, subject.value.id) : [])
const back = computed(() => {
  if (route.query.from === 'host' && organiser.value && route.query.host === organiser.value.id) {
    const eventId = typeof route.query.event === 'string' && demo.data.events.some(event => event.id === route.query.event && event.organiserId === organiser.value!.id && event.status !== 'draft') ? route.query.event : undefined
    return { label: `Back to ${organiser.value.name}`, to: { path: `/hosts/${organiser.value.id}`, query: eventId ? { event: eventId } : {} } }
  }
  return studentProfileBack(route.query.from, route.query)
})
const title = ref<HTMLHeadingElement>()
const activityGroups = computed(() => {
  const rows = details.value?.activity ?? []
  const registrations = rows.filter((row) => row.label === 'Registered')
  const underway = registrations.some((row) => row.occurredAt <= demo.now)
  return [
    { label: underway ? 'Upcoming and in-progress registrations' : 'Upcoming registrations', rows: registrations },
    { label: 'Recent attendance', rows: rows.filter((row) => row.label === 'Attended') },
  ].filter((group) => group.rows.length)
})

function focusProfile() { title.value?.focus({ preventScroll: true }) }
onMounted(focusProfile)
watch(profileId, focusProfile, { flush: 'post' })

function returnToDirectory(event: MouseEvent, navigate: (event: MouseEvent) => unknown) {
  const target = router.resolve(back.value.to).fullPath
  if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey && window.history.state?.back === target) {
    event.preventDefault()
    router.back()
  } else {
    void navigate(event)
  }
}
const canManageFriendship = computed(() => !access.value?.own && demo.person.role === 'student' && subject.value?.role === 'student')
const socialControls = ref<HTMLElement>()
const removeButton = ref<HTMLButtonElement>()
const keepButton = ref<HTMLButtonElement>()
const confirmingRemoval = ref(false)
const { busy: socialBusy, error: socialError, message: socialMessage, run } = useSocialAction()
const icons = { 'first-step': Footprints, rhythm: Ticket, 'three-week': CalendarDays, explorer: Compass, 'familiar-face': MapPin, together: UsersRound }
const editing = ref(false)
const editButton = ref<HTMLButtonElement>()
const nameField = ref<HTMLInputElement>()
const photoBusy = ref(false)
const saving = ref(false)
const formError = ref('')
const message = ref('')
const form = reactive({ name: '', nickname: '', bio: '', avatar: undefined as string | undefined })
const portrait = computed(() => subject.value && editing.value ? { ...subject.value, avatar: form.avatar } : subject.value)

watch([() => subject.value?.id, () => demo.person.id], () => {
  editing.value = false
  formError.value = ''
  message.value = ''
  confirmingRemoval.value = false
  socialError.value = ''
  socialMessage.value = ''
})

async function openRemoval() {
  confirmingRemoval.value = true
  await nextTick()
  keepButton.value?.focus()
}

async function cancelRemoval() {
  if (socialBusy.value) return
  confirmingRemoval.value = false
  await nextTick()
  removeButton.value?.focus()
}

async function changeFriendship(removing: boolean) {
  if (!canManageFriendship.value || !subject.value) return
  const viewerId = demo.person.id
  const subjectId = subject.value.id
  const now = demo.now
  const command = removing ? removeFriend : addFriend
  const changed = await run(() => demo.write((draft) => command(draft, viewerId, subjectId, now)), removing
    ? 'Friend removed. Your own event places are unchanged.'
    : 'Friend added. Each person controls what they share.')
  if (demo.person.id !== viewerId || subject.value?.id !== subjectId) {
    socialError.value = ''
    socialMessage.value = ''
    return
  }
  if (changed) {
    confirmingRemoval.value = false
    await nextTick()
    socialControls.value?.querySelector<HTMLElement>('a, button')?.focus()
  }
}

async function startEditing() {
  if (!subject.value || !access.value?.own) return
  const { name, nickname, bio, avatar } = subject.value
  Object.assign(form, { name, nickname: nickname ?? '', bio, avatar })
  formError.value = ''
  message.value = ''
  editing.value = true
  await nextTick()
  nameField.value?.focus()
}

async function stopEditing() {
  editing.value = false
  formError.value = ''
  await nextTick()
  editButton.value?.focus()
}

async function selectPhoto(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const personId = demo.person.id
  photoBusy.value = true
  formError.value = ''
  try {
    const result = await prepareAvatar(file)
    if (editing.value && demo.person.id === personId) form.avatar = result
  } catch (error) { if (editing.value && demo.person.id === personId) formError.value = (error as Error).message }
  finally { photoBusy.value = false }
}

async function saveProfile() {
  if (!access.value?.own || saving.value || photoBusy.value) return
  saving.value = true
  const personId = demo.person.id
  const input = { ...form }
  try {
    await demo.write((draft) => updateProfile(draft, personId, input))
    if (demo.person.id !== personId) return
    await stopEditing()
    message.value = 'Profile saved.'
  } catch (error) { formError.value = (error as Error).message }
  finally { saving.value = false }
}

async function pinBadge(id: PatchId) {
  if (!access.value?.own || saving.value) return
  const personId = demo.person.id
  saving.value = true
  formError.value = ''
  message.value = ''
  try {
    const added = await demo.write((draft) => toggleFeaturedPatch(draft, personId, id, demo.now))
    if (demo.person.id === personId) message.value = added ? 'Badge pinned to your profile.' : 'Badge unpinned.'
  } catch (error) { formError.value = (error as Error).message }
  finally { saving.value = false }
}

const entryEvent = (id: string) => demo.data.events.find((event) => event.id === id)
</script>

<template>
  <section class="sq-page profile-page" aria-labelledby="profile-title">
    <RouterLink v-if="profileId !== undefined" v-slot="{ href, navigate }" :to="back.to" custom>
      <a class="back-link" :href="href" @click="returnToDirectory($event, navigate)"><ArrowLeft aria-hidden="true" /> {{ back.label }}</a>
    </RouterLink>
    <div v-if="subject && details && access?.identity" class="profile-content">
      <div class="profile-grid">
        <header class="passport-cover">
          <div class="cover-main">
            <PersonAvatar v-if="portrait" :person="portrait" class="cover-avatar" />
            <div class="identity">
              <h1 id="profile-title" ref="title" tabindex="-1">{{ subject.name }}</h1>
              <p v-if="nickname" class="nickname">{{ nickname }}</p>
              <p v-if="subject.bio" class="bio">{{ subject.bio }}</p>
              <OrganiserBadge v-if="organiser" :organiser="organiser" linked class="profile-organiser-badge" />
              <span v-else class="status relationship-badge"><UserRoundCheck v-if="access.friend" aria-hidden="true" />{{ access.own ? 'Your profile' : access.friend ? 'Your friend' : 'Demo student' }}</span>
            </div>
            <button v-if="access.own && !editing" ref="editButton" class="button cover-edit" type="button" @click="startEditing"><Pencil aria-hidden="true" /> Edit profile</button>
          </div>
          <div v-if="access.patches" class="cover-badges">
            <h2>Pinned badges</h2>
            <ul v-if="pinned.length" class="pinned-list">
              <li v-for="badge in pinned" :key="badge.id"><component :is="icons[badge.id]" aria-hidden="true" />{{ badge.name }}</li>
            </ul>
            <p v-else>{{ access.own ? 'Choose an earned badge below to pin it to your profile.' : 'No badges pinned yet.' }}</p>
          </div>
        </header>
        <section v-if="access.own" class="memory-desk" aria-labelledby="memory-desk-title">
          <header>
            <h2 id="memory-desk-title">Private memories</h2>
            <p class="memory-privacy"><LockKeyhole aria-hidden="true" /> Only you can see your journal.</p>
          </header>
          <div class="button-row profile-links">
            <RouterLink to="/journal" class="button button--primary"><BookOpen aria-hidden="true" /> Open journal</RouterLink>
            <RouterLink to="/replay" class="button"><Clapperboard aria-hidden="true" /> Semester Replay</RouterLink>
          </div>
          <ol v-if="entries.length" class="recent-memories">
            <li v-for="entry in entries.slice(0, 2)" :key="entry.id">
              <RouterLink :to="{ path: '/journal', query: { event: entry.eventId } }">
                <span class="memory-icon"><BookOpen aria-hidden="true" /></span>
                <span class="memory-preview">
                  <span class="memory-date">{{ sgDate(entryEvent(entry.eventId)?.startAt ?? entry.createdAt) }}</span>
                  <strong>{{ entryEvent(entry.eventId)?.title ?? 'Event memory' }}</strong>
                  <span v-if="entry.takeaway || entry.text" class="memory-excerpt">{{ entry.takeaway || entry.text }}</span>
                </span>
                <ArrowUpRight aria-hidden="true" />
              </RouterLink>
            </li>
          </ol>
          <p v-else class="empty-memory">Nothing written yet. Save a moment you’d like to come back to.</p>
        </section>
        <section v-else class="visitor-desk" aria-labelledby="connection-title">
          <h2 id="connection-title">{{ organiser ? `Hosting with ${organiser.name}` : access.friend ? 'Make a plan together' : 'Connect on SideQuest' }}</h2>
          <template v-if="organiser">
            <p class="organiser-introduction">{{ organiser.bio }}</p>
            <RouterLink class="button button--primary organiser-events-link" :to="`/hosts/${organiser.id}`">Explore {{ organiser.name }} events</RouterLink>
          </template>
          <div v-if="canManageFriendship" ref="socialControls" class="button-row profile-links">
            <button v-if="!access.friend" class="button button--primary" type="button" :disabled="socialBusy" @click="changeFriendship(false)"><UserRoundPlus aria-hidden="true" /> Add friend</button>
            <template v-else>
              <RouterLink class="button button--primary" to="/discover">Find an event to invite them</RouterLink>
              <button ref="removeButton" class="button button--quiet" type="button" :disabled="socialBusy" :aria-expanded="confirmingRemoval" :aria-controls="confirmingRemoval ? 'remove-friend-confirm' : undefined" @click="confirmingRemoval ? cancelRemoval() : openRemoval()">Remove friend</button>
            </template>
          </div>
          <div v-if="canManageFriendship && access.friend && confirmingRemoval" id="remove-friend-confirm" class="notice remove-confirm" @keydown.esc.stop.prevent="cancelRemoval">
            <p>Remove {{ subject.name }}? Upcoming meetings together will end. Individual reservations and past activity remain.</p>
            <div class="button-row">
              <button class="button button--danger" type="button" :disabled="socialBusy" @click="changeFriendship(true)">Confirm removal</button>
              <button ref="keepButton" class="button button--quiet" type="button" :disabled="socialBusy" @click="cancelRemoval">Keep friend</button>
            </div>
          </div>
          <p v-if="socialError" class="notice status--error" role="alert">{{ socialError }}</p>
          <p v-if="socialMessage" class="notice status--success" role="status">{{ socialMessage }}</p>
          <p class="memory-privacy"><LockKeyhole aria-hidden="true" /> <span>Friends see only the activity this person chooses to share. Journals and private booking details stay private.</span></p>
        </section>
      </div>

      <form v-if="access.own && editing" class="profile-editor panel stack" @submit.prevent="saveProfile">
        <div class="split"><h2>Edit profile</h2><p class="muted">Changes apply to this demo profile.</p></div>
        <div class="profile-fields">
          <label class="field">Name<input ref="nameField" v-model="form.name" required :maxlength="PROFILE_NAME_LIMIT" autocomplete="off" /></label>
          <label class="field">Nickname<input v-model="form.nickname" :maxlength="PROFILE_NICKNAME_LIMIT" autocomplete="off" placeholder="Optional" /></label>
          <label class="field profile-bio">Bio<textarea v-model="form.bio" :maxlength="PROFILE_BIO_LIMIT" rows="3" /></label>
        </div>
        <div class="button-row"><label class="button avatar-file"><ImagePlus aria-hidden="true" /> Choose a profile picture<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" :disabled="photoBusy || saving" @change="selectPhoto" /></label><button v-if="form.avatar" class="button button--quiet" type="button" @click="form.avatar = undefined">Remove picture</button></div>
        <p v-if="photoBusy" role="status">Preparing the picture…</p>
        <p class="muted"><template v-if="subject.role === 'student'">Other demo students can find your profile in Friends and see your name, nickname, bio and picture, even if you’re not on a leaderboard. </template>Pictures stay in this browser. Don’t add personal information to a shared demo.</p>
        <p v-if="formError" class="notice notice--error" role="alert">{{ formError }}</p>
        <div class="button-row"><button class="button button--primary" type="submit" :disabled="saving || photoBusy">Save profile</button><button class="button button--quiet" type="button" :disabled="saving" @click="stopEditing">Cancel</button></div>
      </form>

      <section class="profile-section participation-section" aria-labelledby="stats-heading">
        <h2 id="stats-heading">Participation</h2>
        <dl v-if="details.participation" class="stats-list">
          <div><dt>Confirmed events</dt><dd>{{ details.participation.events }}</dd></div>
          <div><dt>Categories explored</dt><dd>{{ details.participation.categories }}</dd></div>
          <div><dt>Current weekly streak</dt><dd>{{ details.participation.current }} {{ details.participation.current === 1 ? 'week' : 'weeks' }}</dd></div>
          <div><dt>Best weekly streak</dt><dd>{{ details.participation.best }} {{ details.participation.best === 1 ? 'week' : 'weeks' }}</dd></div>
        </dl>
        <p v-else class="private-state"><LockKeyhole aria-hidden="true" /> Participation stats are not shared with you.</p>
      </section>

      <section class="profile-section profile-badge-section" aria-labelledby="badge-title">
        <div class="split badge-title-row">
          <div>
            <h2 id="badge-title">Earned patches</h2>
            <p v-if="access.own" class="muted">Choose what to pin. {{ pinned.length }} of {{ FEATURED_PATCH_LIMIT }} pinned. Friends only see them if badge sharing is on.<template v-if="pinned.length === FEATURED_PATCH_LIMIT"> Unpin one to make room.</template></p>
          </div>
          <RouterLink v-if="access.own" to="/activity" class="button"><Ticket aria-hidden="true" /> My Activity</RouterLink>
        </div>
        <template v-if="access.own">
          <p v-if="!editing && formError" class="notice notice--error" role="alert">{{ formError }}</p>
          <p class="sr-only" role="status" aria-live="polite">{{ message }}</p>
          <p v-if="message" class="profile-status" aria-hidden="true">{{ message }}</p>
        </template>
        <template v-if="details.collected">
          <ul v-if="details.collected.length" class="patch-list" :class="{ 'badge-options': access.own }">
            <li v-for="badge in details.collected" :key="badge.id">
              <button v-if="access.own" class="patch-row" type="button" :disabled="saving" :aria-pressed="pinnedIds.has(badge.id)" @click="pinBadge(badge.id)">
                <span class="badge-mark"><component :is="icons[badge.id]" aria-hidden="true" /></span>
                <span><strong>{{ badge.name }}</strong><small class="patch-criteria">{{ badge.criteria }}</small><small class="pin-label">{{ pinnedIds.has(badge.id) ? 'Pinned' : 'Pin badge' }}</small></span>
                <component :is="pinnedIds.has(badge.id) ? PinOff : Pin" class="pin-action" aria-hidden="true" />
              </button>
              <div v-else class="patch-row">
                <span class="badge-mark"><component :is="icons[badge.id]" aria-hidden="true" /></span>
                <div><strong>{{ badge.name }}</strong><p class="patch-criteria">{{ badge.criteria }}</p></div>
              </div>
            </li>
          </ul>
          <p v-else-if="access.own" class="empty">Organiser-confirmed attendance earns your first badge. <RouterLink to="/discover">Find an event</RouterLink>.</p>
          <p v-else class="muted">No patches earned yet. They will appear after qualifying attendance is confirmed.</p>
        </template>
        <p v-else class="private-state"><LockKeyhole aria-hidden="true" /> Earned patches are not shared with you.</p>
      </section>

      <section class="profile-section event-activity-section" aria-labelledby="activity-heading">
        <h2 id="activity-heading">{{ access.own ? 'Event activity' : 'Shared event activity' }}</h2>
        <template v-if="details.activity">
          <div v-if="activityGroups.length" class="activity-list">
            <section v-for="group in activityGroups" :key="group.label" class="activity-group">
              <h3>{{ group.label }}</h3>
              <ul>
                <li v-for="item in group.rows" :key="item.event.id">
                  <CalendarDays aria-hidden="true" />
                  <div class="activity-copy">
                    <RouterLink :to="`/events/${item.event.id}`">{{ item.event.title }}</RouterLink>
                    <p><time :datetime="item.occurredAt">{{ sgDateTime(item.occurredAt) }}</time> · {{ item.event.venue }}</p>
                  </div>
                  <span class="status">{{ item.label }}</span>
                </li>
              </ul>
            </section>
          </div>
          <p v-else class="muted">No confirmed reservations or attended events to show yet.</p>
        </template>
        <p v-else class="private-state"><LockKeyhole aria-hidden="true" /> Event history and upcoming reservations are not shared with you.</p>
      </section>
    </div>
    <div v-else class="profile-content empty"><h1 id="profile-title" ref="title" tabindex="-1">Profile not available</h1><p>This demo profile couldn’t be found or isn’t available to view.</p></div>
  </section>
</template>

<style scoped>
.profile-page { padding-block-start:clamp(1.3rem, 4vw, 2.6rem); }
.profile-grid { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); gap:clamp(1rem,3vw,2rem); align-items:start; }
.back-link { display:inline-flex; align-items:center; gap:.4rem; min-height:44px; margin-bottom:.75rem; font-weight:650; }
.passport-cover { min-width:0; border:1px solid #15463b; border-radius:var(--radius); background:#17483d; color:var(--paper); padding:clamp(1.05rem,3vw,2rem); box-shadow:0 10px 24px #16272019; }
.cover-main { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:1rem; }
.cover-avatar { --person-avatar-size:clamp(3.8rem,8vw,5.75rem); border:2px solid #a5c7b8; }
.identity h1 { font-size:clamp(2.35rem,5vw,3.6rem); line-height:1; overflow-wrap:anywhere; text-wrap:initial; }
.identity .nickname { color:#f3cdab; font-weight:700; font-size:1.15rem; margin-top:.35rem; overflow-wrap:anywhere; }
.bio { max-width:48ch; color:#e3f0e7; margin-top:.38rem; overflow-wrap:anywhere; }
.relationship-badge { margin-top:.65rem; color:var(--ink); }
.profile-organiser-badge { margin-top: .75rem; }
.organiser-introduction { margin-block: .75rem; color: var(--muted); }
.organiser-events-link { margin-bottom: 1rem; }
.relationship-badge svg { width:1rem; height:1rem; }
.cover-edit { grid-column:1/-1; width:max-content; }
.cover-edit:focus-visible { outline-color:var(--paper); }
.cover-badges { padding-top:1.1rem; border-top:1px dashed #9abdac; margin-top:1.35rem; }
.cover-badges h2 { font-size:1.36rem; margin-bottom:.62rem; }
.cover-badges p { color:#e3f0e7; }
.pinned-list { display:flex; flex-wrap:wrap; gap:.46rem; list-style:none; margin:0; padding:0; }
.pinned-list li { display:flex; align-items:center; gap:.35rem; font-weight:700; font-size:.86rem; padding:.4rem .55rem; background:#f6e8ce; color:#173b30; border-radius:5px; }
.pinned-list li:nth-child(2n) { background:#f3baaa; color:#4d2b25; }
.memory-desk,.visitor-desk { padding:.27rem 0 0; min-width:0; }
.memory-privacy,.private-state { display:flex; align-items:flex-start; gap:.45rem; color:var(--muted); }
.memory-privacy { max-width:52ch; margin:.65rem 0 .95rem; }
.memory-privacy svg,.private-state svg { color:var(--action); flex-shrink:0; margin-top:.12rem; }
.profile-links { margin-bottom:1rem; }
.visitor-desk .profile-links { margin-top:.85rem; }
.visitor-desk .notice { margin-bottom:1rem; }
.remove-confirm p { margin-bottom:.72rem; overflow-wrap:anywhere; }
.recent-memories { padding:0; margin:0 0 .9rem; list-style:none; border-top:1px solid var(--line); }
.recent-memories li { border-bottom:1px solid var(--line); }
.recent-memories a { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:.72rem; color:var(--ink); padding:.75rem .25rem; text-decoration:none; }
.recent-memories a:hover strong { color:var(--action); text-decoration:underline; text-underline-offset:.18rem; }
.memory-icon { display:grid; place-items:center; width:2.5rem; aspect-ratio:1; border-radius:6px; color:var(--action); background:var(--rail); }
.memory-preview > * { display:block; }
.memory-date { font-size:.82rem; color:var(--muted); }
.memory-excerpt { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; color:var(--muted); line-height:1.3; }
.empty-memory { margin-block:.8rem; }
.profile-editor,.profile-section { margin-top:clamp(1.6rem,4vw,2.6rem); }
.profile-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; }
.profile-bio { grid-column:1/-1; }
.avatar-file { position:relative; cursor:pointer; }
.avatar-file input { position:absolute; inset:0; width:100%; opacity:0; cursor:pointer; }
.avatar-file:focus-within { outline:3px solid var(--action); outline-offset:3px; }
.profile-section { padding-top:clamp(1rem,3vw,1.45rem); border-top:1px solid var(--line); }
.profile-section > p { margin-top:.72rem; }
.stats-list { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.85rem 1.25rem; margin:.85rem 0 0; }
.stats-list dt { color:var(--muted); }
.stats-list dd { margin:0; font-size:1.25rem; font-weight:700; font-variant-numeric:tabular-nums; }
.badge-title-row { align-items:center; }
.badge-title-row h2 + p { margin-top:.3rem; }
.patch-list,.activity-list ul { list-style:none; padding:0; margin:.6rem 0 0; }
.patch-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 1.25rem; }
.patch-list li,.activity-list li { border-bottom:1px solid var(--line); }
.patch-row { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:start; gap:.7rem; padding:.75rem .2rem; text-align:left; }
button.patch-row { grid-template-columns:auto minmax(0,1fr) auto; align-items:center; width:100%; min-height:64px; border:0; background:none; }
button.patch-row:hover:not(:disabled) { color:var(--action); }
.patch-criteria,.pin-label { display:block; color:var(--muted); line-height:1.35; }
.pin-label { color:var(--action); margin-top:.28rem; font-weight:700; }
.badge-mark { display:grid; place-items:center; width:2.25rem; aspect-ratio:1; border-radius:50%; background:#f6dece; color:#66382b; }
.badge-options [aria-pressed=true] .badge-mark { background:var(--coral); color:var(--ink); }
.pin-action,.profile-status { color:var(--action); }
.activity-group { margin-top:1.05rem; }
.activity-group + .activity-group { margin-top:1.65rem; }
.identity h1:focus-visible { outline-color:var(--paper); }
.activity-list li { display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:.25rem .8rem; align-items:center; padding:.7rem .2rem; }
.activity-list li > svg { color:var(--action); }
.activity-copy { overflow-wrap:anywhere; }
.activity-copy a { color:var(--ink); font-weight:700; text-underline-offset:.17em; }
.activity-copy a:hover { color:var(--action); }
.activity-copy p { color:var(--muted); }
@media (max-width:760px) { .profile-grid { grid-template-columns:minmax(0,1fr); gap:1.6rem; } }
@media (max-width:560px) { .stats-list { grid-template-columns:repeat(2,minmax(0,1fr)); } .patch-list { grid-template-columns:minmax(0,1fr); } }
@media (max-width:440px) {
  .profile-fields { grid-template-columns:minmax(0,1fr); }
  .activity-list li { grid-template-columns:auto minmax(0,1fr); align-items:start; }
  .activity-list li > svg { margin-top:.17rem; }
  .activity-list .status { grid-column:2; }
}
</style>
