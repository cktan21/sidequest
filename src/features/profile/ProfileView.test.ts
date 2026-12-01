import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import type { Preferences } from '@/domain/model'
import { SEED_IDS } from '@/seed'
import { useDemoStore } from '@/store/demo'
import ProfileView from './ProfileView.vue'

const canonical = `/profiles/${SEED_IDS.student}`
const memoryEvent = 'demo-v2-e-pantry-evening'
const allSharing = { shareStats: true, sharePatches: true, shareEvents: true }
const noSharing = { shareStats: false, sharePatches: false, shareEvents: false, friendsBoard: false, campusBoard: false }
const sharedLists = ['stats-list', 'patch-list', 'pinned-list', 'activity-list']
const linkTargets = ['/friends', '/challenges', '/discover', '/activity', '/events/:id', '/hosts/:id', '/journal', '/replay']
const EmptyView = { render: () => null }

async function renderProfile(path: string, viewerId: string, preferences: Partial<Preferences>, subjectId: string = SEED_IDS.student) {
  const pinia = createPinia()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/profile', component: ProfileView },
      { path: '/profiles/:id', component: ProfileView },
      ...linkTargets.map(path => ({ path, component: EmptyView })),
    ],
  })
  const app = createSSRApp(RouterView).use(pinia).use(router)
  const { data } = useDemoStore(pinia)
  // Arrange the fresh in-memory seed before the view reads from the store; no storage connection is needed.
  data.activePersonId = viewerId
  data.clock.frozen = true
  const subject = data.people.find(person => person.id === subjectId)!
  Object.assign(subject.preferences, preferences)
  const recentMemory = data.journals.find(entry => entry.ownerId === subject.id && entry.eventId === memoryEvent) ?? data.journals[0]!

  await router.push(path)
  const html = await renderToString(app)
  const body = html.match(/<div\b[^>]*class="profile-content"[^>]*>([\s\S]*)<\/div>\s*<\/section>$/)?.[1]
  expect(body).toBeDefined()
  return { html, body: body!, subject, recentMemory }
}

function countClass(html: string, name: string) {
  return [...html.matchAll(/\bclass="([^"]*)"/g)].filter(([, classes]) => classes!.split(/\s+/).includes(name)).length
}

function expectSharedLists(body: string, visible: readonly string[]) {
  expect(sharedLists.filter(name => countClass(body, name))).toEqual(visible)
}

function expectVisitorPrivacy(body: string, privateExcerpt: string) {
  expect(body).not.toMatch(/href="\/(?:journal|replay)(?:[?#][^"]*)?"/)
  expect(body).not.toContain('Private memories')
  expect(body).not.toContain(privateExcerpt)
  expect(body).not.toContain('Edit profile')
  expect(countClass(body, 'recent-memories')).toBe(0)
  expect(countClass(body, 'badge-options')).toBe(0)
}

function expectBackLink(html: string, target: string, label: string) {
  const link = html.match(/<a\b[^>]*class="back-link"[^>]*>[\s\S]*?<\/a>/)?.[0]
  expect(countClass(html, 'back-link')).toBe(1)
  expect(link).toContain(`href="${target}"`)
  expect(link).toContain(label)
}

describe('ProfileView', () => {
  it('shows named organisers with their organisation badge and host return link, without private data', async () => {
    const hostId = 'demo-v3-campus-host-offcut'
    const path = `/profiles/${hostId}?from=host&host=demo-v3-campus-o-offcut`
    const { html, body, subject, recentMemory } = await renderProfile(path, SEED_IDS.primary, allSharing, hostId)
    expect(body).toContain(subject.name)
    expect(body).toContain('Organiser of')
    expect(body).toContain('Offcut Studio')
    expect(body).toContain('href="/hosts/demo-v3-campus-o-offcut"')
    expect(body).toContain('Explore Offcut Studio events')
    expectBackLink(html, '/hosts/demo-v3-campus-o-offcut', 'Back to Offcut Studio')
    expectSharedLists(body, [])
    expectVisitorPrivacy(body, recentMemory.takeaway)
    expect(body).not.toContain('Add friend')
  })

  it('does not trust a mismatched organisation return context', async () => {
    const hostId = 'demo-v3-campus-host-offcut'
    const { html, body } = await renderProfile(`/profiles/${hostId}?from=host&host=o-table`, SEED_IDS.primary, noSharing, hostId)
    expectBackLink(html, '/friends', 'Back to Friends')
    expect(body).toContain('Offcut Studio')
    expect(body).not.toContain('Organiser of <strong>Table Stories')
  })
  it('renders the same student profile body regardless of entry source, changing only the Back link', async () => {
    const direct = await renderProfile(canonical, SEED_IDS.friend, allSharing)
    const friends = await renderProfile(`${canonical}?from=friends`, SEED_IDS.friend, allSharing)
    const challenges = await renderProfile(`${canonical}?from=challenges`, SEED_IDS.friend, allSharing)

    expect(direct.body).toContain(direct.subject.name)
    expectSharedLists(direct.body, sharedLists)
    expect(friends.body).toBe(direct.body)
    expect(challenges.body).toBe(direct.body)
    expect(countClass(direct.body, 'back-link')).toBe(0)
    expectBackLink(direct.html, '/friends', 'Back to Friends')
    expectBackLink(friends.html, '/friends', 'Back to Friends')
    expectBackLink(challenges.html, '/challenges', 'Back to Challenges')
  })

  it('keeps an opted-out student findable and addable without exposing friend-only data', async () => {
    const { body, subject, recentMemory } = await renderProfile(`${canonical}?from=challenges`, SEED_IDS.newcomer, {
      ...noSharing, ...allSharing,
    })

    expect(body).toContain(`>${subject.name}</h1>`)
    expect(body).toContain(subject.nickname)
    expect(body).toContain(subject.bio)
    expect(countClass(body, 'cover-avatar')).toBe(1)
    expect(body).toMatch(/<button\b[^>]*>[\s\S]*?Add friend\s*<\/button>/)
    expect(body).not.toContain('Remove friend')
    expect(body).not.toContain('Find an event to invite them')
    for (const heading of ['Participation', 'Earned patches', 'Shared event activity']) {
      expect(body).toContain(`>${heading}</h2>`)
    }
    expect(countClass(body, 'private-state')).toBe(3)
    expectSharedLists(body, [])
    expect(body).not.toMatch(/<(?:dd|strong)\b[^>]*>\s*0(?:\s+weeks?)?\s*<\//)
    expect(body).not.toContain('href="/events/')
    expectVisitorPrivacy(body, recentMemory.takeaway)
  })

  it.each([
    { preference: 'shareStats', visible: ['stats-list'], content: 'Confirmed events' },
    { preference: 'sharePatches', visible: ['patch-list', 'pinned-list'], content: 'First Step' },
    { preference: 'shareEvents', visible: ['activity-list'], content: `href="/events/${SEED_IDS.primaryEvent}"` },
  ])('shows friends only the sections enabled by $preference', async ({ preference, visible, content }) => {
    const { body, recentMemory } = await renderProfile(canonical, SEED_IDS.friend, { ...noSharing, [preference]: true })

    expect(body).toContain('Your friend')
    expect(body).toMatch(/<a\b[^>]*href="\/discover"[^>]*>Find an event to invite them<\/a>/)
    expect(body).toMatch(/<button\b[^>]*>[\s\S]*?Remove friend\s*<\/button>/)
    expect(body).not.toContain('Add friend')
    expectSharedLists(body, visible)
    expect(body).toContain(content)
    expect(countClass(body, 'private-state')).toBe(2)
    expectVisitorPrivacy(body, recentMemory.takeaway)
  })

  it.each(['/profile', `${canonical}?from=challenges`])('keeps editing, patch controls and private memories available to the owner at %s', async (path) => {
    const { html, body, subject, recentMemory } = await renderProfile(path, SEED_IDS.student, noSharing)

    expect(body).toContain(`>${subject.name}</h1>`)
    expect(body).toMatch(/<button\b[^>]*>[\s\S]*?Edit profile\s*<\/button>/)
    expect(countClass(body, 'badge-options')).toBe(1)
    expect(body).toMatch(/<button\b[^>]*aria-pressed="true"/)
    expect(body).toMatch(/<button\b[^>]*aria-pressed="false"/)
    expectSharedLists(body, sharedLists)
    expect(body).toContain('>Event activity</h2>')
    expect(body).not.toContain('Shared event activity')
    expect(body).toContain('Private memories')
    expect(body).toContain('href="/journal"')
    expect(body).toContain('href="/replay"')
    expect(body).toContain('Semester Replay')
    expect(countClass(body, 'recent-memories')).toBe(1)
    expect(body).toContain(`href="/journal?event=${recentMemory.eventId}"`)
    expect(body).toContain(recentMemory.takeaway)
    if (path === '/profile') expect(countClass(html, 'back-link')).toBe(0)
    else expectBackLink(html, '/challenges', 'Back to Challenges')
  })
})
