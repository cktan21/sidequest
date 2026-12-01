import { computed, shallowRef, ref } from 'vue'
import { defineStore } from 'pinia'
import { liveQuery } from 'dexie'
import type { DemoData } from '@/domain/model'
import { addHours, currentTime } from '@/domain/time'
import { createSeed } from '@/seed'
import { database } from './database'
import { makeBackup, parseBackup } from './backup'
import { FIXTURE_REVISION } from '@/seed/revision'
import { refreshDemoFixtures, refreshPrimaryDemoName } from './fixtures'
import { refreshEventPosters } from '@/seed/posters'
import { EVENT_CHAT_SEED_REVISION, refreshDemoChat } from '@/seed/chatFixtures'

function createAppSeed() {
  const data = createSeed()
  refreshDemoChat(data)
  return data
}

export const useDemoStore = defineStore('demo', () => {
  const state = shallowRef<DemoData>(createAppSeed())
  const ready = ref(false)
  const storageError = ref('')
  const wallTime = ref(Date.now())
  const data = computed(() => state.value)
  const person = computed(() => data.value.people.find((candidate) => candidate.id === data.value.activePersonId) ?? data.value.people[0]!)
  const now = computed(() => currentTime(data.value.clock, wallTime.value))
  let initialising: Promise<void> | undefined
  let watching = false

  function initialise() {
    if (ready.value) return Promise.resolve()
    if (initialising) return initialising
    storageError.value = ''
    initialising = (async () => {
      try {
        state.value = await database.ensure(createAppSeed, (existing) => {
          const fixturesChanged = (existing.fixtureRevision ?? 1) < FIXTURE_REVISION && refreshDemoFixtures(existing, createSeed())
          const artworkChanged = refreshEventPosters(existing.events)
          const chatInitialised = refreshDemoChat(existing)
          return fixturesChanged || artworkChanged || chatInitialised
        })
        wallTime.value = Date.now()
        if (!watching) {
          liveQuery(() => database.snapshots.get('demo')).subscribe({
            next: (stored) => { if (stored) { state.value = stored.data; wallTime.value = Date.now() } },
            error: () => { storageError.value = 'SideQuest lost access to local storage. Reload the page to reconnect.' },
          })
          window.setInterval(() => { if (!data.value.clock.frozen) wallTime.value = Date.now() }, 15_000)
          watching = true
        }
        ready.value = true
      } catch {
        storageError.value = 'SideQuest could not open local storage. Check that your browser allows site data, then retry.'
      } finally { initialising = undefined }
    })()
    return initialising
  }

  async function write<T>(change: (draft: DemoData) => T): Promise<T> {
    if (!ready.value) throw new Error('SideQuest is not connected to local storage.')
    const committed = await database.write(change)
    state.value = committed.data
    wallTime.value = Date.now()
    return committed.value
  }

  async function switchPerson(id: string) {
    await write((draft) => {
      if (!draft.people.some((candidate) => candidate.id === id)) throw new Error('That demo profile no longer exists.')
      draft.activePersonId = id
    })
  }

  async function changeClock(options: { at?: string; stepHours?: number; frozen?: boolean }) {
    await write((draft) => {
      const current = options.at ?? currentTime(draft.clock)
      draft.clock = { at: options.stepHours ? addHours(current, options.stepHours) : current, changedAt: Date.now(), frozen: options.frozen ?? draft.clock.frozen }
    })
  }

  async function importBackup(raw: string) {
    const imported = parseBackup(raw)
    // Restoring a backup should not re-create notes or demo participation that were deliberately left out.
    refreshPrimaryDemoName(imported)
    refreshEventPosters(imported.events)
    imported.eventChat ??= []
    imported.eventChatSeedRevision = EVENT_CHAT_SEED_REVISION
    imported.fixtureRevision = FIXTURE_REVISION
    await database.replace(imported)
    state.value = imported
    wallTime.value = Date.now()
  }

  async function reset() {
    const fresh = createAppSeed()
    await database.replace(fresh)
    state.value = fresh
    wallTime.value = Date.now()
  }

  function exportBackup(includePrivate = false) { return makeBackup(data.value, includePrivate) }

  return { data, person, now, ready, storageError, initialise, write, switchPerson, changeClock, importBackup, exportBackup, reset }
})
