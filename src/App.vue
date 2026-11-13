<script setup>
import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import CustomPresetModal from './components/CustomPresetModal.vue'
import ShutdownTimerPanel from './components/ShutdownTimerPanel.vue'
import StartupSettings from './components/StartupSettings.vue'
import { useTimerStore } from './stores/timer'

const timer = useTimerStore()
const showCustomPreset = shallowRef(false)

onMounted(() => timer.initialize())
onBeforeUnmount(() => timer.dispose())

function closeWindow() {
  if (window.electronAPI) window.electronAPI.closeWindow()
}

async function addCustomPreset(minutes) {
  const added = await timer.addCustomPreset(minutes)
  if (!added) return
  closeCustomPreset()
}

function openCustomPreset() {
  timer.clearError()
  showCustomPreset.value = true
}

function closeCustomPreset() {
  timer.clearError()
  showCustomPreset.value = false
}
</script>

<template>
  <main class="window-shell">
    <header class="title-bar">
      <div class="logo" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="white"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" /></svg>
      </div>
      <div class="app-name">自动关机</div>
      <button class="close-button" title="关闭到托盘" aria-label="关闭到托盘" @click="closeWindow">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </header>

    <ShutdownTimerPanel
      :active="timer.active"
      :busy="timer.busy"
      :custom-presets="timer.customPresets"
      :detail-text="timer.detailText"
      :fixed-presets="timer.FIXED_PRESETS"
      :formatted-time="timer.formattedTime"
      :has-hours="timer.hasHours"
      :progress="timer.progress"
      :selected-minutes="timer.selectedMinutes"
      :status-text="timer.statusText"
      @open-custom="openCustomPreset"
      @remove-preset="timer.removeCustomPreset"
      @select-preset="timer.schedule"
      @toggle-plan="timer.toggleCurrentPlan"
    />

    <StartupSettings :busy="timer.busy" :open-at-login="timer.openAtLogin" @change="timer.setOpenAtLogin" />
    <p v-if="timer.dryRun" class="development-note">开发预览模式：不会执行真实关机</p>

    <CustomPresetModal v-if="showCustomPreset" :external-error="timer.errorMessage" @cancel="closeCustomPreset" @confirm="addCustomPreset" />
  </main>
</template>

<style scoped>
.window-shell { position: relative; width: 350px; padding: 16px 20px 20px; border: 1px solid rgba(255, 255, 255, .9); border-radius: 26px; background: var(--bg); color: var(--ink); box-shadow: 0 30px 60px -22px rgba(60, 40, 30, .34), 0 4px 14px -6px rgba(0, 0, 0, .14); }
.window-shell button, .window-shell input { -webkit-app-region: no-drag; }
.title-bar { display: flex; align-items: center; gap: 9px; margin-bottom: 8px; -webkit-app-region: drag; }
.logo { display: flex; width: 27px; height: 27px; align-items: center; justify-content: center; border-radius: 9px; background: var(--accent); }
.app-name { font: 600 15px 'Fredoka', sans-serif; }
.close-button { display: flex; width: 27px; height: 27px; margin-left: auto; align-items: center; justify-content: center; border: 0; border-radius: 9px; background: var(--neutral-bg); color: var(--ink); cursor: pointer; -webkit-app-region: no-drag; }
.close-button:hover { background: var(--danger-soft); color: var(--danger); }
.development-note { margin-top: 10px; color: var(--muted); font-size: 10px; text-align: center; }
</style>
