<script setup>
import { computed } from 'vue'

const props = defineProps({
  active: { type: Boolean, required: true },
  busy: { type: Boolean, required: true },
  customPresets: { type: Array, required: true },
  detailText: { type: String, required: true },
  fixedPresets: { type: Array, required: true },
  formattedTime: { type: String, required: true },
  hasHours: { type: Boolean, required: true },
  progress: { type: Number, required: true },
  selectedMinutes: { type: Number, required: true },
  statusText: { type: String, required: true }
})

const emit = defineEmits(['openCustom', 'removePreset', 'selectPreset', 'togglePlan'])
const ringOffset = computed(() => 326.7 * (1 - props.progress))
</script>

<template>
  <section class="timer-panel">
    <div class="ring-wrap">
      <svg class="ring-svg" viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="var(--ring1)" />
            <stop offset="1" stop-color="var(--ring2)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--track)" stroke-width="11" />
        <circle class="progress-ring" cx="60" cy="60" r="52" fill="none" stroke="url(#ring-gradient)" stroke-width="11" stroke-linecap="round" stroke-dasharray="326.7" :stroke-dashoffset="ringOffset" />
      </svg>
      <div class="ring-content">
        <div class="digits" :class="{ compact: hasHours }">{{ formattedTime }}</div>
        <div class="status" :class="{ inactive: !active }">{{ statusText }}</div>
      </div>
    </div>

    <p class="detail" :class="{ error: detailText.includes('必须') || detailText.includes('失败') || detailText.includes('重复') }">{{ detailText }}</p>

    <div class="preset-grid">
      <button v-for="minutes in fixedPresets" :key="minutes" class="preset" :class="{ selected: selectedMinutes === minutes }" :disabled="busy" @click="emit('selectPreset', minutes)">
        <strong>{{ minutes }}</strong>
        <span>分钟</span>
      </button>
      <div v-for="minutes in customPresets" :key="minutes" class="custom-preset-wrap">
        <button class="preset" :class="{ selected: selectedMinutes === minutes }" :disabled="busy" @click="emit('selectPreset', minutes)">
          <strong>{{ minutes }}</strong>
          <span>分钟</span>
        </button>
        <button class="remove-preset" :aria-label="`删除 ${minutes} 分钟`" :disabled="busy" @click="emit('removePreset', minutes)">×</button>
      </div>
      <button class="preset add-preset" :disabled="busy" @click="emit('openCustom')">
        <strong>+</strong>
        <span>自定义</span>
      </button>
    </div>

    <button class="primary-action" :class="{ cancel: active }" :disabled="busy" @click="emit('togglePlan')">
      <svg v-if="active" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8V4z" /></svg>
      {{ active ? '取消自动关机' : `开始 ${selectedMinutes} 分钟倒计时` }}
    </button>
  </section>
</template>

<style scoped>
.timer-panel { display: flex; flex-direction: column; align-items: stretch; }
.ring-wrap { position: relative; width: 220px; height: 220px; margin: 4px auto 8px; }
.ring-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.progress-ring { transition: stroke-dashoffset .25s linear; }
.ring-content { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; }
.digits { font: 500 50px/1 'Fredoka', sans-serif; letter-spacing: 1px; }
.digits.compact { font-size: 37px; }
.status { color: var(--accent-dark); font-size: 12px; font-weight: 800; letter-spacing: .12em; }
.status.inactive { color: var(--muted); }
.detail { min-height: 20px; margin-bottom: 18px; color: var(--muted); font-size: 12px; font-weight: 700; text-align: center; }
.detail.error { color: var(--danger); }
.preset-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; max-height: 142px; margin: -4px -4px 14px; padding: 4px; overflow-x: hidden; overflow-y: auto; scrollbar-color: var(--switch-off) transparent; scrollbar-width: thin; }
.preset, .primary-action, .remove-preset { border: 0; font-family: inherit; cursor: pointer; }
.preset { min-height: 62px; padding: 9px 4px; border-radius: 14px; background: var(--neutral-bg); color: var(--ink); transition: transform .15s, background .15s, box-shadow .15s; }
.preset:hover:not(:disabled) { transform: translateY(-1px); background: var(--neutral-hover); }
.preset.selected { background: var(--accent); color: #fff; box-shadow: 0 8px 18px -8px var(--accent); }
.preset strong, .preset span { display: block; }
.preset strong { font: 600 19px/1.1 'Fredoka', sans-serif; }
.preset span { margin-top: 3px; font-size: 10px; font-weight: 800; opacity: .68; }
.custom-preset-wrap { position: relative; min-width: 0; }
.custom-preset-wrap .preset { width: 100%; }
.remove-preset { position: absolute; top: -5px; right: -5px; width: 19px; height: 19px; border-radius: 50%; background: var(--danger); color: #fff; font-size: 14px; line-height: 18px; box-shadow: 0 3px 8px rgba(206, 60, 74, .28); }
.add-preset strong { font-size: 24px; }
.primary-action { display: flex; min-height: 48px; align-items: center; justify-content: center; gap: 8px; border-radius: 15px; background: var(--accent); color: #fff; font-size: 14px; font-weight: 800; box-shadow: 0 10px 24px -12px var(--accent); transition: transform .15s, filter .15s; }
.primary-action.cancel { background: var(--danger-soft); color: var(--danger); box-shadow: none; }
.primary-action:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.02); }
.primary-action:disabled, .preset:disabled, .remove-preset:disabled { cursor: wait; opacity: .55; }
</style>
