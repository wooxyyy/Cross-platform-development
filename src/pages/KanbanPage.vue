<script setup>
import { isStatusConflict } from '../services/statusConflict.js'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { readBoard, enqueue, settle } from '../services/boardDb.js'
import { syncBoard } from '../services/syncBoard.js'
import { session } from '../services/secureApi.js'
import { useAuthStore } from '../stores/auth.js'

const { owner } = defineProps({ owner: {type: String, required: true} })
const auth = useAuthStore()
const columns = { todo: 'Нові', in_progress: 'У роботі', done: 'Виконано' }
const cards = ref([])
const pending = ref([])
const online = ref(navigator.onLine)
const busy = ref(false)
const error = ref('')
const conflictCount = computed(() => pending.value.filter(isStatusConflict).length)
const issues = computed(() => pending.value.filter(e => e.issue))
const waiting = computed(() => new Map(pending.value.filter(e => !e.issue).map(e => [e.taskId, e.status])))
const channel = new BroadcastChannel('taskflow-board-' + owner)
async function refresh() {
  const state = await readBoard(owner)
  cards.value = state.cards
  pending.value = state.pending
}
channel.onmessage = refresh
async function sync() {
  if (busy.value || !online.value) return
  busy.value = true
  error.value = ''
  try {
    await syncBoard(owner, session.get())
    await refresh()
    channel.postMessage('refresh')
  } catch (e) {
    error.value = 'Синхронізація призупинена. ' + e.message
  } finally { busy.value = false }
}
async function move(card, event) {
  const status = event.target.value
  event.target.value = card.status
  if (status === card.status) return
  try {
    await enqueue(owner, card, status)
    await refresh()
    channel.postMessage('refresh')
    await sync()
  } catch (e) { error.value = e.name === 'ConstraintError' ? 'Зміна вже в черзі' : e.message }
}
async function accept(edit) {
  await settle(owner, [{edit}])
  await refresh()
  channel.postMessage('refresh')
}
function connection() {
  online.value = navigator.onLine
  if (online.value) sync()
}
onMounted(async () => {
  window.addEventListener('online', connection)
  window.addEventListener('offline', connection)
  await refresh()
  await sync()
})
onUnmounted(() => {
  window.removeEventListener('online', connection)
  window.removeEventListener('offline', connection)
  channel.close()
})
</script>
<template>
  <main class="board">
    <header><h1>Дошка завдань</h1><button @click="auth.logout().catch(e => error = e.message)">Вийти</button></header>
    <p>{{ auth.user.email }}</p>
    <header><strong>{{ online ? 'Онлайн' : 'Офлайн' }} · У черзі: {{ pending.length }} · Конфліктів: {{ conflictCount }}</strong>
      <button :disabled="busy || !online" @click="sync">Синхронізувати</button></header>
    <p v-if="error" role="alert">{{ error }}</p>
    <article v-for="edit in issues" :key="edit.key" role="alert">
      <b>{{ edit.title }}</b> · {{ edit.issue }} Ваш вибір: {{ columns[edit.status] }}
      <button @click="accept(edit)">{{ cards.some(c => c.id === edit.taskId) ? 'Прийняти стан сервера' : 'Прибрати намір' }}</button>
    </article>
    <p v-if="!cards.length && !busy">Немає записів</p>
    <div class="columns">
      <section v-for="(label, status) in columns" :key="status">
        <h2>{{ label }}</h2>
        <article v-for="card in cards.filter(c => (waiting.get(c.id) || c.status) === status)" :key="card.id">
          <strong>{{ card.title }}</strong>
          <p>Версія {{ card.status_version }} <b v-if="waiting.has(card.id)">· Очікує</b></p>
          <label>Статус
            <select :value="status" :disabled="pending.some(e => e.taskId === card.id)" @change="move(card, $event)">
              <option v-for="(name, value) in columns" :key="value" :value="value">{{ name }}</option>
            </select>
          </label>
        </article>
      </section>
    </div>
  </main>
</template>
<style scoped>
.board {max-width:1100px;margin:auto;padding:18px;color:#20314b}
header {display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
h1 {font-size:26px;margin:0}
h2 {font-size:18px;margin:0 0 12px}
.columns {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:16px;margin-top:24px}
section {background:#e7edf5;border-radius:14px;padding:16px}
article {background:white;border:1px solid #cbd5e1;border-radius:10px;padding:16px;margin:12px 0;overflow-wrap:anywhere}
button,select {background:#315c99;color:white;border:0;border-radius:8px;padding:10px;cursor:pointer;font:inherit}
select {display:block;width:100%;margin-top:5px}
button:disabled,select:disabled {opacity:.65}
[role=alert] {background:#fff3db;color:#753900;padding:14px}
@media(prefers-color-scheme:dark){.board{color:#edf4ff}section{background:#20314b}article{background:#142236}}
</style>
