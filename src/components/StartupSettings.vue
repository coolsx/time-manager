<script setup>
defineProps({
  busy: { type: Boolean, required: true },
  openAtLogin: { type: Boolean, required: true }
})

const emit = defineEmits(['change'])
</script>

<template>
  <section class="settings-card">
    <div class="setting-icon">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></svg>
    </div>
    <div class="setting-copy">
      <strong>开机自动运行</strong>
      <span>静默启动，默认 60 分钟后关机</span>
    </div>
    <button class="switch" :class="{ enabled: openAtLogin }" type="button" role="switch" :aria-checked="openAtLogin" :disabled="busy" @click="emit('change', !openAtLogin)">
      <span></span>
    </button>
  </section>
</template>

<style scoped>
.settings-card { display: flex; align-items: center; gap: 11px; margin-top: 18px; padding: 14px; border-radius: 16px; background: var(--neutral-bg3); }
.setting-icon { display: flex; width: 34px; height: 34px; flex: none; align-items: center; justify-content: center; border-radius: 11px; background: var(--accent-soft); color: var(--accent-dark); }
.setting-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 2px; }
.setting-copy strong { font-size: 13px; }
.setting-copy span { color: var(--muted); font-size: 10.5px; line-height: 1.35; }
.switch { position: relative; width: 38px; height: 22px; flex: none; border: 0; border-radius: 12px; background: var(--switch-off); cursor: pointer; transition: background .2s; }
.switch.enabled { background: var(--accent); }
.switch span { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, .2); transition: transform .2s; }
.switch.enabled span { transform: translateX(16px); }
.switch:disabled { cursor: wait; opacity: .55; }
</style>
