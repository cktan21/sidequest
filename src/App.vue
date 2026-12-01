<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, CalendarDays, ChevronDown, Compass, LayoutGrid, MessagesSquare, Settings, Ticket, Trophy, UserRound, UsersRound } from 'lucide-vue-next'
import { useDemoStore } from '@/store/demo'
import { currentTime } from '@/domain/time'
import { eventNewsNotices } from '@/features/calendar/eventNews'
import { needsInboxSync, syncInbox } from '@/features/calendar/inboxSync'
import PersonAvatar from '@/components/PersonAvatar.vue'

const brandIcon = `${import.meta.env.BASE_URL}icon.svg`
const demo = useDemoStore()
const route = useRoute()
const router = useRouter()
const menu = ref<HTMLDetailsElement>()
const shellError = ref('')
const nav = [
  { path: '/discover', title: 'Discover', short: 'Discover', icon: Compass, also: ['/events/', '/hosts/'] },
  { path: '/calendar', title: 'Calendar', short: 'Calendar', icon: CalendarDays, also: [] },
  { path: '/friends', title: 'Friends', short: 'Friends', icon: UsersRound, also: ['/friends/'] },
  { path: '/challenges', title: 'Challenges', short: 'Challenges', icon: Trophy, also: [] },
  { path: '/activity', title: 'My Activity', short: 'Activity', icon: Ticket, also: ['/recap/'] },
  { path: '/profile', title: 'My Profile', short: 'Profile', icon: UserRound, also: ['/journal', '/replay'] },
]
const chatHubActive = computed(() => route.name === 'Chat hub' || (route.name === 'Event chat' && route.query.from === 'hub'))
const active = (item: (typeof nav)[number]) => {
  if (chatHubActive.value) return false
  if ((route.name === 'Booking status' || route.name === 'Event chat') && route.query.from === 'bookings') return item.path === '/calendar'
  return route.path === item.path || item.also.some((path) => route.path.startsWith(path))
}
const mobileNav = nav.filter((item) => item.path !== '/activity')
const mobileActive = (item: (typeof nav)[number]) => active(item) || (item.path === '/profile' && (route.path === '/activity' || route.path.startsWith('/recap/')))
const unread = computed(() => eventNewsNotices(demo.data, demo.person.id, demo.now).filter((entry) => !entry.readAt).length)

onMounted(() => { void demo.initialise() })
watch(() => route.fullPath, async () => {
  if (!menu.value?.open) return
  menu.value.open = false
  await nextTick()
  focusContent()
})
let updating = false
watch(() => [demo.ready, demo.now, demo.data] as const, async ([ready, now, data]) => {
  if (!ready || updating || !needsInboxSync(data, now)) return
  updating = true
  try { await demo.write((draft) => syncInbox(draft, currentTime(draft.clock))) }
  catch { shellError.value = 'Could not refresh local offers or reminders. Try reloading the page.' }
  finally { updating = false }
})

function focusContent() { document.getElementById('main-content')?.focus() }

function dismissProfileMenu() {
  if (!menu.value?.open) return
  menu.value.open = false
  menu.value.querySelector('summary')?.focus()
}

async function changeProfile(event: Event) {
  const id = (event.target as HTMLSelectElement).value
  shellError.value = ''
  try {
    await demo.switchPerson(id)
    if (menu.value) menu.value.open = false
    if (route.path === '/organiser' && demo.person.role !== 'organiser') await router.replace('/discover')
  } catch (error) { shellError.value = error instanceof Error ? error.message : 'Could not switch profiles.' }
}
</script>

<template>
  <a class="skip" href="#main-content" @click.prevent="focusContent">Skip to content</a>
  <div class="shell" :data-motion="demo.person.preferences.reducedMotion ? 'reduced' : 'default'">
    <aside class="rail">
      <RouterLink to="/discover" class="wordmark" aria-label="SideQuest home"><img :src="brandIcon" alt="" width="38" height="38" /><span>SideQuest</span></RouterLink>
      <nav aria-label="Main navigation" class="main-nav">
        <RouterLink v-for="item in nav" :key="item.path" :to="item.path" :class="{ current:active(item) }" :aria-current="active(item) ? 'page' : undefined">
          <component :is="item.icon" aria-hidden="true" /><span>{{ item.title }}</span>
        </RouterLink>
      </nav>
    </aside>
    <div class="desk">
      <header class="topbar">
        <RouterLink to="/discover" class="wordmark wordmark--mobile" aria-label="SideQuest home"><img :src="brandIcon" alt="" width="32" height="32" /><span>SideQuest</span></RouterLink>
        <div v-if="demo.ready && route.matched.length" class="top-tools">
          <RouterLink to="/chats" class="button button--quiet chat-shortcut" aria-label="Activity chats" :aria-current="chatHubActive ? 'page' : undefined">
            <MessagesSquare aria-hidden="true" /><span>Chats</span>
          </RouterLink>
          <RouterLink to="/inbox" class="bell button button--quiet button--icon" :aria-label="unread ? `Inbox, ${unread} unread` : 'Inbox'"><Bell aria-hidden="true" /><span v-if="unread" class="unread" aria-hidden="true"></span></RouterLink>
          <details ref="menu" class="profile-menu" @keydown.esc.stop="dismissProfileMenu">
            <summary :aria-label="`Profile menu: ${demo.person.name}`">
              <PersonAvatar :person="demo.person" class="shell-avatar" />
              <span class="profile-name">{{ demo.person.name }}</span><ChevronDown aria-hidden="true" />
            </summary>
            <div class="profile-pop stack">
              <label class="field"><span>Demo profile</span><select :value="demo.person.id" @change="changeProfile"><option v-for="candidate in demo.data.people" :key="candidate.id" :value="candidate.id">{{ candidate.name }}{{ candidate.role === 'organiser' ? ' (organiser)' : '' }}</option></select></label>
              <p class="muted">Switch between demo students and hosts. Choose Robin Lim for a first visit.</p>
              <RouterLink class="profile-link" to="/profile"><UserRound aria-hidden="true" /> My Profile</RouterLink>
              <RouterLink class="profile-link" to="/settings"><Settings aria-hidden="true" /> Settings</RouterLink>
              <RouterLink v-if="demo.person.role === 'organiser'" class="profile-link" to="/organiser"><LayoutGrid aria-hidden="true" /> Organiser workspace</RouterLink>
              <RouterLink v-else class="profile-link" to="/activity"><Ticket aria-hidden="true" /> My Activity</RouterLink>
            </div>
          </details>
        </div>
      </header>
      <main id="main-content" tabindex="-1">
        <div v-if="shellError" class="sq-page"><p class="notice notice--error" role="alert">{{ shellError }}</p></div>
        <RouterView v-if="demo.ready" />
        <section v-else class="sq-page stack" aria-live="polite">
          <h1>{{ demo.storageError ? 'Local data unavailable' : 'Opening SideQuest' }}</h1>
          <template v-if="demo.storageError"><p>{{ demo.storageError }}</p><button class="button button--primary" type="button" @click="demo.initialise">Retry</button></template>
          <p v-else class="muted">Getting the campus pinboard ready.</p>
        </section>
      </main>
    </div>
    <nav aria-label="Main navigation" class="bottom-nav">
      <RouterLink v-for="item in mobileNav" :key="item.path" :to="item.path" :class="{ current:mobileActive(item) }" :aria-current="mobileActive(item) ? 'page' : undefined">
        <component :is="item.icon" aria-hidden="true" /><span>{{ item.short }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.shell { display:grid; min-height:100dvh; grid-template-columns:13rem minmax(0,1fr) }
.rail { position:sticky; top:0; height:100dvh; padding:1.36rem .88rem .9rem; display:flex; flex-direction:column; gap:2rem; background:var(--rail); border-right:1px solid var(--line) }
.wordmark { display:inline-flex; align-items:center; gap:.55rem; width:max-content; color:var(--ink); font:800 1.88rem/1 var(--font-display); letter-spacing:-.025em; text-decoration:none }
.rail .wordmark { margin-inline:.31rem }
.main-nav { display:grid; gap:.3rem }
.main-nav a,.bottom-nav a { display:flex; align-items:center; gap:.65rem; min-height:46px; padding:.47rem .72rem; border-radius:8px; text-decoration:none; color:var(--muted); font-weight:680 }
.main-nav a:hover { background:var(--paper); color:var(--ink) }
.main-nav a.current { background:var(--action); color:white }
.rail-note { margin-top:auto; padding:.8rem .35rem .18rem; border-top:1px solid #9fb2a4; font-size:.86rem; color:var(--muted) }
.rail-note span { font-weight:740; color:var(--ink) }
.desk { min-width:0 }
.topbar { position:relative; display:flex; justify-content:space-between; align-items:center; gap:.5rem; padding:.42rem clamp(1rem,4vw,2.5rem); min-height:3.75rem; border-bottom:1px solid var(--line); background:var(--paper); z-index:5 }
.top-tools { display:flex; align-items:center; gap:.45rem; margin-inline-start:auto }
.demo-marker { color:var(--muted); display:inline-flex; align-items:center; gap:.42rem; font-weight:620; font-size:.82rem; white-space:nowrap }
.demo-marker span { width:.51rem; height:.51rem; background:var(--action); border-radius:50% }
.bell { position:relative; color:var(--ink) }
.chat-shortcut[aria-current='page'] { background:var(--rail); color:var(--action) }
.unread { position:absolute; width:.55rem; height:.55rem; border-radius:50%; background:var(--coral); outline:1px solid var(--paper); inset:9px 9px auto auto }
.profile-menu { position:relative }
.profile-menu summary { list-style:none; display:flex; align-items:center; gap:.42rem; min-height:44px; padding:.18rem .32rem; border-radius:8px; cursor:pointer; font-weight:680 }
.profile-menu summary:hover,.profile-menu[open] summary { background:var(--rail) }
.profile-menu summary::-webkit-details-marker { display:none }
.shell-avatar { --person-avatar-size:32px; border:1px solid #1627203d }
.profile-pop { position:absolute; inset:calc(100% + 8px) 0 auto auto; width:min(19rem,calc(100vw - 2rem)); gap:.45rem; border:1px solid var(--control-line); background:var(--paper); border-radius:10px; padding:.83rem; box-shadow:0 10px 24px #16272020 }
.profile-pop p { font-size:.87rem }
.profile-link { display:flex; align-items:center; min-height:40px; gap:.5rem; text-decoration:none; font-weight:680 }
.profile-link:hover { text-decoration:underline }
#main-content:focus { outline:none }
.skip { position:fixed; z-index:99; inset:.5rem auto auto .5rem; transform:translateY(-180%); padding:.65rem .9rem; background:var(--paper); border-radius:8px }
.skip:focus { transform:none }
.wordmark--mobile,.bottom-nav { display:none }
@media(max-width:760px) {
  .shell { display:block; padding-bottom:calc(var(--nav-h) + env(safe-area-inset-bottom)) }
  .rail { display:none }
  .topbar { min-height:3.4rem; padding:.22rem .7rem }
  .wordmark--mobile { display:flex; font-size:1.6rem; gap:.35rem }
  .profile-name { display:none }
  .top-tools { gap:.07rem }
  .chat-shortcut { width:44px; padding:0 }
  .chat-shortcut span { display:none }
  .bottom-nav { position:fixed; display:grid; grid-template-columns:repeat(5,1fr); inset:auto 0 0; z-index:10; min-height:var(--nav-h); padding:.24rem .3rem calc(.24rem + env(safe-area-inset-bottom)); border-top:1px solid var(--line); background:var(--paper) }
  .bottom-nav a { min-width:0; min-height:52px; padding:.13rem 0; gap:.13rem; justify-content:center; flex-direction:column; font-size:.72rem }
  .bottom-nav svg { width:20px; height:20px }
  .bottom-nav a.current { color:var(--action); background:var(--rail); font-weight:800 }
}
@media(max-width:340px) {
  .wordmark--mobile { font-size:1.45rem }
  .demo-marker { position:absolute; clip-path:inset(50%); overflow:hidden; width:1px; height:1px }
  .profile-menu summary > svg { display:none }
}
</style>
