import { openDB } from 'idb'

const database = openDB('taskflow-board-v12', 1, {
  upgrade(db) {
    db.createObjectStore('snapshots', { keyPath: 'owner' })
    const queue = db.createObjectStore('outbox', { keyPath: ['owner', 'taskId'] })
    queue.createIndex('owner', 'owner')
  },
})

export async function readBoard(owner) {
  const tx = (await database).transaction(['snapshots', 'outbox'])
  const [snapshot, pending] = await Promise.all([
    tx.objectStore('snapshots').get(owner),
    tx.objectStore('outbox').index('owner').getAll(owner),
  ])
  return { cards: snapshot?.cards ?? [], pending }
}

export async function enqueue(owner, card, status) {
  const db = await database
  await db.add('outbox', {
    owner, taskId: card.id, title: card.title, version: card.status_version,
    status, key: crypto.randomUUID(),
  })
}

export async function settle(owner, decisions, cards) {
  const tx = (await database).transaction(['snapshots', 'outbox'], 'readwrite')
  if (cards) await tx.objectStore('snapshots').put({ owner, cards })
  const queue = tx.objectStore('outbox')
  for (const { edit, issue, issueStatus } of decisions) {
    const id = [owner, edit.taskId]
    const current = await queue.get(id)
    if (current?.key !== edit.key) continue
    if (issue) await queue.put({ ...current, issue, issueStatus })
    else await queue.delete(id)
  }
  await tx.done
}
