<script setup>
import KanbanPage from './pages/KanbanPage.vue';
const workspace = ref(false);

import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useAuthStore } from './stores/auth.js';
import AuthPage from './pages/AuthPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';
const auth = useAuthStore();
const error = ref('');
const expired = ref(false);
watch(() => auth.authenticated, active => { workspace.value = false; if (active) expired.value = false; });
const unauthorized = () => { expired.value = true; auth.reset(); };
onMounted(() => {
  window.addEventListener('taskflow:unauthorized', unauthorized);
  restore();
});
async function restore() {
  error.value = '';
  try { await auth.restore(); }
  catch (e) { error.value = e.message; }
}
onUnmounted(() => window.removeEventListener('taskflow:unauthorized', unauthorized));
</script>
<template>
  <f7-app name="TaskFlow" theme="auto">
    <f7-view main>
      <f7-page>
        <f7-navbar title="TaskFlow" />
        <f7-block v-if="!auth.ready">Перевірка сесії…</f7-block>
        <f7-block v-else-if="error">
          {{ error }}. <f7-button @click="restore">Повторити</f7-button>
        </f7-block>
        <template v-else-if="auth.authenticated">
          <f7-button @click="workspace = !workspace">{{ workspace ? 'До дошки' : 'Завдання і проєкти' }}</f7-button>
          <SecureWorkspace v-if="workspace" :key="auth.user.id" />
          <KanbanPage v-else :owner="auth.user.id" :key="auth.user.id" />
        </template>
        <template v-else><f7-block v-if="expired">Сесія завершилась. Увійдіть повторно.</f7-block><AuthPage /></template>
      </f7-page>
    </f7-view>
  </f7-app>
</template>
