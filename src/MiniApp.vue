<template>
  <div class="ball-wrap" @mousedown="onMouseDown">
    <div class="ball" :class="{ active: state.status === 'running' }">
      <svg class="ball-ring" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r="30" fill="none" stroke="var(--track)" stroke-width="5" />
        <circle cx="36" cy="36" r="30" fill="none" stroke="url(#ballGrad)" stroke-width="5"
          stroke-linecap="round" stroke-dasharray="188.5" :stroke-dashoffset="ringOffset"
          style="transition: stroke-dashoffset .3s linear; transform: rotate(-90deg); transform-origin: center;" />
        <defs>
          <linearGradient id="ballGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="var(--ring1)" />
            <stop offset="1" stop-color="var(--ring2)" />
          </linearGradient>
        </defs>
      </svg>
      <div class="ball-time">{{ state.formattedTime }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'

const state = ref({
  formattedTime: '00:00',
  progress: 0,
  status: 'idle'
})

const ringOffset = computed(() => 188.5 * (state.value.progress || 0))

let isDragging = false
let dragStartX = 0
let dragStartY = 0

function onMouseDown(e) {
  isDragging = false
  dragStartX = e.screenX
  dragStartY = e.screenY
  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

function onMouseMove(e) {
  const dx = e.screenX - dragStartX
  const dy = e.screenY - dragStartY
  if (!isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
    isDragging = true
  }
  if (isDragging && window.electronAPI) {
    dragStartX = e.screenX
    dragStartY = e.screenY
    window.electronAPI.moveMiniWindow(dx, dy)
  }
}

function onMouseUp() {
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
  if (!isDragging && window.electronAPI) {
    window.electronAPI.switchToMain()
  }
  isDragging = false
}

onMounted(() => {
  if (window.electronAPI) {
    window.electronAPI.onTimerStateSync((s) => {
      state.value = s
    })
  }
})
</script>

<style scoped>
.ball-wrap {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.ball {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--bg);
  box-shadow: 0 6px 20px -4px rgba(30, 20, 15, .4);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform .15s, box-shadow .3s;
}

.ball:hover {
  transform: scale(1.08);
  box-shadow: 0 8px 24px -4px rgba(30, 20, 15, .5);
}

.ball:active {
  transform: scale(0.95);
}

.ball.active {
  animation: ballGlow 3s ease-in-out infinite;
}

@keyframes ballGlow {
  0%, 100% { box-shadow: 0 6px 20px -4px rgba(6, 182, 164, .4); }
  50% { box-shadow: 0 6px 24px -2px rgba(6, 182, 164, .6), 0 0 0 4px rgba(6, 182, 164, .1); }
}

.ball-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.ball-time {
  font: 500 13px 'Fredoka';
  color: var(--ink);
  z-index: 1;
  letter-spacing: .5px;
}
</style>
