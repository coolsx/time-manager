import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

export const useTimerStore = defineStore('timer', () => {
  const mode = ref('countdown') // 'countdown' | 'targetTime'
  const status = ref('idle') // 'idle' | 'running' | 'paused' | 'finished'
  const durationMs = ref(25 * 60 * 1000) // 倒计时模式设定时长
  const targetTime = ref('') // 指定时间模式目标时刻 HH:MM
  const remainingMs = ref(25 * 60 * 1000)
  const pinnedOnTop = ref(true)
  const autoShutdown = ref(false)
  const todayFocusMs = ref(0)
  const totalFocusMs = ref(0)

  let intervalId = null
  let lastTick = 0

  const countdownPresets = [
    { label: '25', unit: '分钟', ms: 25 * 60 * 1000 },
    { label: '45', unit: '分钟', ms: 45 * 60 * 1000 },
    { label: '60', unit: '分钟', ms: 60 * 60 * 1000 }
  ]

  const targetPresets = [
    { label: '12:00', unit: '午休', time: '12:00' },
    { label: '18:00', unit: '下班', time: '18:00' }
  ]

  const selectedPreset = ref(0)

  const formattedTime = computed(() => {
    const ms = Math.max(0, remainingMs.value)
    const totalSec = Math.floor(ms / 1000)
    const h = Math.floor(totalSec / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    const pad = (n) => String(n).padStart(2, '0')
    if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`
    return `${pad(m)}:${pad(s)}`
  })

  const hasHours = computed(() => {
    return Math.floor(Math.max(0, remainingMs.value) / 1000 / 3600) > 0
  })

  const progress = computed(() => {
    if (mode.value === 'countdown') {
      if (durationMs.value === 0) return 0
      return 1 - (remainingMs.value / durationMs.value)
    } else {
      const target = getTargetMs()
      const now = Date.now()
      const total = target - (target - getRemainingForTarget())
      if (total <= 0) return 1
      return 1 - (remainingMs.value / total)
    }
  })

  const statusLabel = computed(() => {
    if (status.value === 'finished') return '已完成'
    if (mode.value === 'countdown') return '倒计时中'
    return `距 ${targetTime.value}`
  })

  const modeLabel = computed(() => {
    if (mode.value === 'countdown') {
      const totalMin = Math.round(durationMs.value / 60000)
      const remainMin = Math.ceil(remainingMs.value / 60000)
      return `已设 ${totalMin} 分钟 · 剩 ${remainMin} 分`
    } else {
      const ms = remainingMs.value
      const totalMin = Math.floor(ms / 60000)
      const h = Math.floor(totalMin / 60)
      const m = totalMin % 60
      const timeStr = h > 0 ? `${h} 小时 ${m} 分` : `${m} 分`
      return `目标 ${targetTime.value} · 还剩 ${timeStr}`
    }
  })

  const miniTimeLabel = computed(() => {
    const ms = remainingMs.value
    const totalMin = Math.floor(ms / 60000)
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60
    if (h > 0) return `还剩 ${h}h${m}m`
    return `还剩 ${m} 分钟`
  })

  function getTargetMs() {
    if (!targetTime.value) return Date.now()
    const [h, m] = targetTime.value.split(':').map(Number)
    const now = new Date()
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0)
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1)
    return target.getTime()
  }

  function getRemainingForTarget() {
    return Math.max(0, getTargetMs() - Date.now())
  }

  function setCountdown(ms, presetIdx) {
    durationMs.value = ms
    remainingMs.value = ms
    selectedPreset.value = presetIdx
    status.value = 'idle'
    stopInterval()
  }

  function setTarget(time, presetIdx) {
    targetTime.value = time
    remainingMs.value = getRemainingForTarget()
    selectedPreset.value = presetIdx
    status.value = 'idle'
    stopInterval()
  }

  function setCustomCountdown(minutes) {
    const ms = minutes * 60 * 1000
    durationMs.value = ms
    remainingMs.value = ms
    selectedPreset.value = -1
    status.value = 'idle'
    stopInterval()
  }

  function setCustomTarget(time) {
    targetTime.value = time
    remainingMs.value = getRemainingForTarget()
    selectedPreset.value = -1
    status.value = 'idle'
    stopInterval()
  }

  function toggleMode(m) {
    mode.value = m
    status.value = 'idle'
    selectedPreset.value = 0
    stopInterval()
    if (m === 'countdown') {
      durationMs.value = countdownPresets[0].ms
      remainingMs.value = countdownPresets[0].ms
    } else {
      targetTime.value = targetPresets[0].time
      remainingMs.value = getRemainingForTarget()
    }
  }

  function start() {
    if (status.value === 'finished') return
    status.value = 'running'
    lastTick = Date.now()
    startInterval()
    if (autoShutdown.value) scheduleShutdownNow()
  }

  function pause() {
    status.value = 'paused'
    stopInterval()
    if (autoShutdown.value) cancelShutdownNow()
  }

  function togglePlayPause() {
    if (status.value === 'running') pause()
    else if (status.value === 'finished') reset()
    else start()
  }

  function reset() {
    stopInterval()
    status.value = 'idle'
    if (autoShutdown.value) cancelShutdownNow()
    if (mode.value === 'countdown') {
      remainingMs.value = durationMs.value
    } else {
      remainingMs.value = getRemainingForTarget()
    }
  }

  function tick() {
    const now = Date.now()
    const delta = now - lastTick
    lastTick = now

    if (mode.value === 'targetTime') {
      remainingMs.value = getRemainingForTarget()
    } else {
      remainingMs.value = Math.max(0, remainingMs.value - delta)
    }

    // 累计专注时间
    if (status.value === 'running') {
      todayFocusMs.value += delta
      totalFocusMs.value += delta
    }

    if (remainingMs.value <= 0) {
      onFinish()
    }

    syncToMini()
  }

  function onFinish() {
    status.value = 'finished'
    stopInterval()
    if (window.electronAPI) {
      window.electronAPI.showNotification('时间管理', '时间到！休息一下吧 🎉')
    }
  }

  function scheduleShutdownNow() {
    const seconds = Math.ceil(remainingMs.value / 1000)
    if (seconds > 0 && window.electronAPI) {
      window.electronAPI.scheduleShutdown(seconds)
    }
  }

  function cancelShutdownNow() {
    if (window.electronAPI) window.electronAPI.cancelShutdown()
  }

  function toggleAutoShutdown() {
    autoShutdown.value = !autoShutdown.value
    if (autoShutdown.value) {
      if (status.value === 'running') scheduleShutdownNow()
    } else {
      cancelShutdownNow()
    }
  }

  function startInterval() {
    stopInterval()
    intervalId = setInterval(tick, 200)
  }

  function stopInterval() {
    if (intervalId) {
      clearInterval(intervalId)
      intervalId = null
    }
  }

  function syncToMini() {
    if (window.electronAPI) {
      window.electronAPI.sendTimerState({
        mode: mode.value,
        status: status.value,
        remainingMs: remainingMs.value,
        durationMs: durationMs.value,
        formattedTime: formattedTime.value,
        hasHours: hasHours.value,
        statusLabel: statusLabel.value,
        miniTimeLabel: miniTimeLabel.value,
        progress: progress.value
      })
    }
  }

  function loadStats() {
    try {
      const saved = localStorage.getItem('focuspop-stats')
      if (saved) {
        const data = JSON.parse(saved)
        const today = new Date().toDateString()
        if (data.date === today) {
          todayFocusMs.value = data.todayFocusMs || 0
        }
        totalFocusMs.value = data.totalFocusMs || 0
      }
    } catch {}
  }

  function saveStats() {
    localStorage.setItem('focuspop-stats', JSON.stringify({
      date: new Date().toDateString(),
      todayFocusMs: todayFocusMs.value,
      totalFocusMs: totalFocusMs.value
    }))
  }

  watch([todayFocusMs, totalFocusMs], saveStats, { deep: true })

  function formatDuration(ms) {
    const totalMin = Math.floor(ms / 60000)
    const h = Math.floor(totalMin / 60)
    const m = totalMin % 60
    if (h > 0) return `${h}h ${m}m`
    return `${m}m`
  }

  function listenMiniActions() {
    if (window.electronAPI) {
      window.electronAPI.onMiniAction((action) => {
        if (action === 'togglePlayPause') togglePlayPause()
      })
    }
  }

  loadStats()

  return {
    mode, status, durationMs, targetTime, remainingMs,
    pinnedOnTop, autoShutdown,
    todayFocusMs, totalFocusMs,
    countdownPresets, targetPresets, selectedPreset,
    formattedTime, hasHours, progress, statusLabel, modeLabel, miniTimeLabel,
    setCountdown, setTarget, setCustomCountdown, setCustomTarget,
    toggleMode, start, pause, togglePlayPause, reset, toggleAutoShutdown,
    formatDuration, syncToMini, listenMiniActions
  }
})
