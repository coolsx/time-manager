import { computed, reactive, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { resolveSelectedMinutes } from './timer-policy.mjs'

const FIXED_PRESETS = Object.freeze([20, 60, 120])

export const useTimerStore = defineStore('timer', () => {
  const active = shallowRef(false)
  const durationMinutes = shallowRef(60)
  const deadlineAt = shallowRef(null)
  const remainingMs = shallowRef(60 * 60_000)
  const selectedMinutes = shallowRef(60)
  const customPresets = shallowRef([])
  const openAtLogin = shallowRef(true)
  const busy = shallowRef(false)
  const dryRun = shallowRef(false)
  const errorMessage = shallowRef('')
  const operationState = reactive({ initialized: false })

  let tickTimer = null
  let unsubscribeState = null

  const allPresets = computed(() => [...FIXED_PRESETS, ...customPresets.value])
  const displayRemainingMs = computed(() => active.value ? remainingMs.value : selectedMinutes.value * 60_000)
  const formattedTime = computed(() => {
    const totalSeconds = Math.max(0, Math.ceil(displayRemainingMs.value / 1000))
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    const pad = (value) => String(value).padStart(2, '0')
    return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
  })
  const hasHours = computed(() => displayRemainingMs.value >= 60 * 60_000)
  const progress = computed(() => {
    if (!active.value || durationMinutes.value <= 0) return 0
    return Math.min(1, Math.max(0, 1 - remainingMs.value / (durationMinutes.value * 60_000)))
  })
  const statusText = computed(() => active.value ? '关机倒计时中' : '自动关机已取消')
  const detailText = computed(() => {
    if (errorMessage.value) return errorMessage.value
    if (active.value) return `电脑将在 ${formattedTime.value} 后自动关机`
    return `已选 ${selectedMinutes.value} 分钟，点击下方按钮开始`
  })

  function applyShutdownState(state) {
    active.value = state.active === true
    durationMinutes.value = Number.isInteger(state.durationMinutes) ? state.durationMinutes : selectedMinutes.value
    selectedMinutes.value = resolveSelectedMinutes({ active: active.value, availablePresets: allPresets.value, planMinutes: durationMinutes.value, selectedMinutes: selectedMinutes.value })
    deadlineAt.value = state.deadlineAt ?? null
    remainingMs.value = active.value ? Math.max(0, state.remainingMs ?? deadlineAt.value - Date.now()) : 0
  }

  function tick() {
    if (!active.value || !deadlineAt.value) return
    remainingMs.value = Math.max(0, deadlineAt.value - Date.now())
    if (remainingMs.value === 0) {
      active.value = false
      if (!allPresets.value.includes(selectedMinutes.value)) selectedMinutes.value = 60
    }
  }

  async function initialize() {
    if (operationState.initialized) return
    operationState.initialized = true
    tickTimer = setInterval(tick, 250)

    if (!window.electronAPI) {
      dryRun.value = true
      return
    }

    busy.value = true
    try {
      const appState = await window.electronAPI.getAppState()
      applyShutdownState(appState.shutdown)
      customPresets.value = appState.customPresets
      openAtLogin.value = appState.openAtLogin
      dryRun.value = appState.dryRun
      unsubscribeState = window.electronAPI.onShutdownStateChanged(applyShutdownState)
    } catch (error) {
      errorMessage.value = error.message
    } finally {
      busy.value = false
    }
  }

  function dispose() {
    if (tickTimer) clearInterval(tickTimer)
    if (unsubscribeState) unsubscribeState()
    tickTimer = null
    unsubscribeState = null
    operationState.initialized = false
  }

  async function schedule(minutes) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      errorMessage.value = '关机时长必须是 1 到 1440 之间的整数分钟'
      return false
    }

    busy.value = true
    errorMessage.value = ''
    selectedMinutes.value = minutes
    try {
      if (!window.electronAPI) {
        applyShutdownState({ active: true, durationMinutes: minutes, deadlineAt: Date.now() + minutes * 60_000, remainingMs: minutes * 60_000 })
        return true
      }
      const result = await window.electronAPI.scheduleShutdown(minutes)
      applyShutdownState(result.state)
      if (!result.ok) errorMessage.value = result.error
      return result.ok
    } catch (error) {
      errorMessage.value = error.message
      return false
    } finally {
      busy.value = false
    }
  }

  async function cancel() {
    busy.value = true
    errorMessage.value = ''
    try {
      if (!window.electronAPI) {
        applyShutdownState({ active: false, durationMinutes: selectedMinutes.value, deadlineAt: null, remainingMs: 0 })
        return
      }
      const result = await window.electronAPI.cancelShutdown()
      applyShutdownState(result.state)
      if (!result.ok) errorMessage.value = result.error
    } catch (error) {
      errorMessage.value = error.message
    } finally {
      if (!active.value && !allPresets.value.includes(selectedMinutes.value)) selectedMinutes.value = 60
      busy.value = false
    }
  }

  async function toggleCurrentPlan() {
    if (active.value) await cancel()
    else await schedule(selectedMinutes.value)
  }

  async function setOpenAtLogin(enabled) {
    busy.value = true
    errorMessage.value = ''
    try {
      if (!window.electronAPI) {
        openAtLogin.value = enabled
        return
      }
      const result = await window.electronAPI.setOpenAtLogin(enabled)
      openAtLogin.value = result.openAtLogin
      if (!result.ok) errorMessage.value = result.error
    } catch (error) {
      errorMessage.value = error.message
    } finally {
      busy.value = false
    }
  }

  async function addCustomPreset(minutes) {
    errorMessage.value = ''
    if (!window.electronAPI) {
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440 || allPresets.value.includes(minutes)) {
        errorMessage.value = '请输入 1 到 1440 之间且未重复的整数分钟'
        return false
      }
      customPresets.value = [...customPresets.value, minutes]
      selectedMinutes.value = minutes
      return true
    }

    const result = await window.electronAPI.addCustomPreset(minutes)
    customPresets.value = result.customPresets
    if (result.ok) selectedMinutes.value = minutes
    if (!result.ok) errorMessage.value = result.error
    return result.ok
  }

  function clearError() {
    errorMessage.value = ''
  }

  async function removeCustomPreset(minutes) {
    errorMessage.value = ''
    if (!window.electronAPI) {
      customPresets.value = customPresets.value.filter((value) => value !== minutes)
    } else {
      const result = await window.electronAPI.removeCustomPreset(minutes)
      customPresets.value = result.customPresets
      if (!result.ok) errorMessage.value = result.error
    }

    if (!active.value && selectedMinutes.value === minutes) selectedMinutes.value = 60
  }

  return {
    active,
    addCustomPreset,
    allPresets,
    busy,
    cancel,
    clearError,
    customPresets,
    detailText,
    dispose,
    dryRun,
    errorMessage,
    FIXED_PRESETS,
    formattedTime,
    hasHours,
    initialize,
    openAtLogin,
    progress,
    removeCustomPreset,
    schedule,
    selectedMinutes,
    setOpenAtLogin,
    statusText,
    toggleCurrentPlan
  }
})
