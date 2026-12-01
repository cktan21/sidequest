import type { DemoData } from '@/domain/model'
import { seedDemoChat } from '@/features/chat/chat'

export const EVENT_CHAT_SEED_REVISION = 1

/** Add only missing demo posts. Stable IDs preserve earlier editions and all user-written messages. */
export function refreshDemoChat(data: DemoData): boolean {
  if ((data.eventChatSeedRevision ?? 0) >= EVENT_CHAT_SEED_REVISION) return false
  const messages = data.eventChat ?? []
  const existing = new Set(messages.map((message) => message.id))
  const added = seedDemoChat(data).filter((message) => !existing.has(message.id))
  data.eventChat = [...messages, ...added]
  data.eventChatSeedRevision = EVENT_CHAT_SEED_REVISION
  return true
}
