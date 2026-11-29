import Dexie, { type Table } from 'dexie'
import type { DemoData } from '@/domain/model'

interface Snapshot { id: 'demo'; data: DemoData }

export class SideQuestDatabase extends Dexie {
  snapshots!: Table<Snapshot, Snapshot['id']>

  constructor(name = 'sidequest-campus-v1') {
    super(name)
    this.version(1).stores({ snapshots: 'id' })
  }

  async ensure(seed: () => DemoData, upgrade?: (data: DemoData) => boolean) {
    return this.transaction('rw', this.snapshots, async () => {
      const existing = await this.snapshots.get('demo')
      if (existing) {
        if (upgrade?.(existing.data)) await this.snapshots.put(existing)
        return existing.data
      }
      const data = seed()
      await this.snapshots.add({ id: 'demo', data })
      return data
    })
  }

  async write<T>(change: (draft: DemoData) => T) {
    return this.transaction('rw', this.snapshots, async () => {
      const existing = await this.snapshots.get('demo')
      if (!existing) throw new Error('Local data was not found. Reload the demo and try again.')
      const value = change(existing.data)
      await this.snapshots.put(existing)
      return { value, data: existing.data }
    })
  }

  async replace(data: DemoData) {
    await this.transaction('rw', this.snapshots, () => this.snapshots.put({ id: 'demo', data }))
  }
}

export const database = new SideQuestDatabase()
