import { createRouter, createWebHashHistory } from 'vue-router'

const ProfileView = () => import('./features/profile/ProfileView.vue')

export const router = createRouter({
  history:createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, position) {
    if (position) {
      const id = from.params.id
      const source = to.name === 'Friends' ? 'friends' : to.name === 'Challenges' ? 'challenges' : undefined
      if (from.name === 'Student profile' && typeof id === 'string' && source && from.query.from === source) {
        const link = [...document.querySelectorAll<HTMLAnchorElement>('a[data-profile-target]')]
          .find((candidate) => candidate.dataset.profileTarget === id)
        const target = link ?? document.getElementById('main-content')
        target?.focus({ preventScroll: true })
      }
      return position
    }
    if (to.path === from.path && to.hash === from.hash) return false
    return /^#[\w-]+$/.test(to.hash) ? { el: to.hash, top: 16 } : { top: 0 }
  },
  routes:[
    {path:'/',redirect:'/discover'},
    {path:'/discover',name:'Discover',component:()=>import('./features/discover/DiscoverView.vue')},
    {path:'/events/:id',name:'Event',component:()=>import('./features/discover/EventView.vue')},
    {path:'/events/:id/status',name:'Booking status',component:()=>import('./features/booking/BookingStatusView.vue')},
    {path:'/events/:id/chat',name:'Event chat',component:()=>import('./features/chat/EventChatView.vue')},
    {path:'/chats',name:'Chat hub',component:()=>import('./features/chat/ChatHubView.vue')},
    {path:'/hosts/:id',name:'Host profile',component:()=>import('./features/hosts/HostView.vue')},
    {path:'/calendar',name:'Calendar',component:()=>import('./features/calendar/CalendarView.vue')},
    {path:'/inbox',name:'Inbox',component:()=>import('./features/calendar/InboxView.vue')},
    {path:'/friends',name:'Friends',component:()=>import('./features/friends/FriendsView.vue')},
    {path:'/friends/:id',name:'Friend',redirect:to=>({name:'Student profile',params:{id:to.params.id},query:{...to.query,from:'friends'}})},
    {path:'/challenges',name:'Challenges',component:()=>import('./features/progress/ChallengesView.vue')},
    {path:'/activity',name:'My Activity',component:()=>import('./features/progress/ActivityView.vue')},
    {path:'/profile',name:'My Profile',component:ProfileView},
    {path:'/profiles/:id',name:'Student profile',component:ProfileView},
    {path:'/recap/:id',name:'Event recap',component:()=>import('./features/progress/RecapView.vue')},
    {path:'/journal',name:'Journal',component:()=>import('./features/journal/JournalView.vue')},
    {path:'/replay',name:'Semester Replay',component:()=>import('./features/journal/ReplayView.vue')},
    {path:'/organiser',name:'Organiser workspace',component:()=>import('./features/organiser/OrganiserView.vue')},
    {path:'/settings',name:'Settings',component:()=>import('./features/settings/SettingsView.vue')},
    {path:'/:pathMatch(.*)*',name:'Not found',component:()=>import('./components/NotFound.vue')},
  ],
})

router.afterEach((to) => { document.title = `${String(to.name ?? 'Campus events')} · SideQuest` })
