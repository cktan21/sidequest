import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup } from '@/store/backup'
import { createSeed } from '.'
import { EVENT_CHAT_SEED_REVISION, refreshDemoChat } from './chatFixtures'

describe('demo chat fixtures', () => {
  it('adds sample conversations without replacing earlier starters or user messages', () => {
    const data = createSeed()
    data.eventChat = [
      { id: 'chat-demo-riso-1', eventId: 'e-riso-night', authorId: 'p-amira', body: 'Existing starter', sentAt: data.clock.at },
      { id: 'user-message', eventId: 'e-riso-night', authorId: 'p-amira', body: 'My unscripted chat', sentAt: data.clock.at },
    ]
    const original = structuredClone(data.eventChat)
    expect(refreshDemoChat(data)).toBe(true)
    expect(data.eventChatSeedRevision).toBe(EVENT_CHAT_SEED_REVISION)
    expect(data.eventChat.slice(0, 2)).toEqual(original)
    expect(data.eventChat.some(({ id }) => id.startsWith('chat-hub-demo-'))).toBe(true)
    expect(new Set(data.eventChat.map(({ id }) => id)).size).toBe(data.eventChat.length)
    const count = data.eventChat.length
    expect(refreshDemoChat(data)).toBe(false)
    expect(data.eventChat).toHaveLength(count)
  })

  it('preserves the seed marker in a backup without restoring omitted messages', () => {
    const data = createSeed()
    refreshDemoChat(data)
    const ordinary = parseBackup(makeBackup(data))
    expect(ordinary.eventChat).toEqual([])
    expect(refreshDemoChat(ordinary)).toBe(false)
    expect(ordinary.eventChat).toEqual([])
    expect(parseBackup(makeBackup(data, true)).eventChat).toEqual(data.eventChat)
  })
})
