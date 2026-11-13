<script setup>
import { nextTick, onMounted, shallowRef, useTemplateRef } from 'vue'

defineProps({
  externalError: { type: String, default: '' }
})

const emit = defineEmits(['cancel', 'confirm'])
const minutes = shallowRef(30)
const validationMessage = shallowRef('')
const input = useTemplateRef('minutesInput')

onMounted(async () => {
  await nextTick()
  input.value?.select()
})

function confirm() {
  if (!Number.isInteger(minutes.value) || minutes.value < 1 || minutes.value > 1440) {
    validationMessage.value = '请输入 1 到 1440 之间的整数'
    return
  }
  emit('confirm', minutes.value)
}
</script>

<template>
  <div class="overlay" @mousedown.self="emit('cancel')">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="custom-preset-title">
      <h2 id="custom-preset-title">添加常用时长</h2>
      <p>添加后会选中该时长，不会改动当前关机计划。</p>
      <label class="input-row">
        <input ref="minutesInput" v-model.number="minutes" type="number" min="1" max="1440" step="1" @keydown.enter.prevent.stop="confirm" />
        <span>分钟</span>
      </label>
      <div v-if="validationMessage" class="validation-message">{{ validationMessage }}</div>
      <div v-else-if="externalError" class="validation-message">{{ externalError }}</div>
      <div class="modal-actions">
        <button class="secondary" @click="emit('cancel')">取消</button>
        <button class="confirm" @click="confirm">添加</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.overlay { position: fixed; z-index: 20; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 26px; background: rgba(18, 48, 42, .28); -webkit-app-region: no-drag; }
.modal { width: 282px; padding: 24px; border-radius: 20px; background: var(--bg); box-shadow: 0 22px 50px rgba(31, 43, 40, .2); }
.modal h2 { font: 600 18px/1.2 'Fredoka', sans-serif; }
.modal p { margin-top: 6px; color: var(--muted); font-size: 11px; }
.input-row { display: flex; align-items: center; gap: 9px; margin-top: 18px; }
.input-row input { min-width: 0; flex: 1; padding: 11px 13px; border: 2px solid var(--divider); border-radius: 12px; outline: none; background: transparent; color: var(--ink); font: 600 17px 'Fredoka', sans-serif; user-select: text; }
.input-row input:focus { border-color: var(--accent); }
.input-row span { color: var(--muted); font-size: 13px; font-weight: 800; }
.validation-message { margin-top: 7px; color: var(--danger); font-size: 11px; font-weight: 700; }
.modal-actions { display: flex; gap: 9px; margin-top: 18px; }
.modal-actions button { flex: 1; padding: 10px; border: 0; border-radius: 12px; font-family: inherit; font-size: 13px; font-weight: 800; cursor: pointer; }
.secondary { background: var(--neutral-bg); color: var(--ink); }
.confirm { background: var(--accent); color: #fff; }
</style>
