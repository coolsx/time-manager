<template>
  <div class="win">
    <!-- 标题栏 -->
    <div class="tbar">
      <div class="logo"><svg width="13" height="13" viewBox="0 0 24 24" fill="white"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg></div>
      <div class="appn">时间管理</div>
      <div class="wcs">
        <div class="wc" :class="{ pin: timer.pinnedOnTop }" title="置顶" @click="togglePin" @mousedown.stop>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 17V3M12 3l-4 4M12 3l4 4M5 21h14"/></svg>
        </div>
        <div class="wc" title="悬浮球" @click="switchToMini" @mousedown.stop>
          <svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="currentColor"/></svg>
        </div>
      </div>
    </div>

    <!-- 模式切换 -->
    <div class="seg">
      <div class="tab" :class="{ on: timer.mode === 'countdown' }" @click="timer.toggleMode('countdown')">倒计时</div>
      <div class="tab" :class="{ on: timer.mode === 'targetTime' }" @click="timer.toggleMode('targetTime')">指定时间</div>
    </div>

    <!-- 进度环 -->
    <div class="ringwrap">
      <svg class="ringsvg" viewBox="0 0 120 120">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" :stop-color="'var(--ring1)'" />
            <stop offset="1" :stop-color="'var(--ring2)'" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--track)" stroke-width="11" />
        <circle cx="60" cy="60" r="52" fill="none" stroke="url(#ringGrad)" stroke-width="11"
          stroke-linecap="round" stroke-dasharray="326.7" :stroke-dashoffset="ringOffset"
          style="transition: stroke-dashoffset .3s linear" />
      </svg>
      <div class="tcenter">
        <div class="digits" :class="{ sm: timer.hasHours }">{{ timer.formattedTime }}</div>
        <div class="state">{{ timer.statusLabel }}</div>
      </div>
    </div>

    <!-- 说明行 -->
    <div class="mlabel">{{ timer.modeLabel }}</div>

    <!-- 快捷选项 -->
    <div class="chips">
      <template v-if="timer.mode === 'countdown'">
        <div v-for="(p, i) in timer.countdownPresets" :key="i"
          class="chip" :class="{ on: timer.selectedPreset === i }"
          @click="timer.setCountdown(p.ms, i)">
          {{ p.label }}<span class="u">{{ p.unit }}</span>
        </div>
      </template>
      <template v-else>
        <div v-for="(p, i) in timer.targetPresets" :key="i"
          class="chip" :class="{ on: timer.selectedPreset === i }"
          @click="timer.setTarget(p.time, i)">
          {{ p.label }}<span class="u">{{ p.unit }}</span>
        </div>
      </template>
      <div class="chip" :class="{ on: timer.selectedPreset === -1 }" @click="showCustom = true">
        ＋<span class="u">自定义</span>
      </div>
    </div>

    <!-- 控制按钮 -->
    <div class="ctrls">
      <div class="cbtn" @click="timer.reset()" title="重置">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 3"/><path d="M3 3v5h5"/></svg>
      </div>
      <div class="play" :class="{ paused: timer.status !== 'running' }" @click="timer.togglePlayPause()">
        <svg v-if="timer.status === 'running'" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8V4z"/></svg>
      </div>
    </div>

    <!-- 分隔线 -->
    <div class="divider"></div>

    <!-- 统计 -->
    <div class="stats">
      <div class="stat">
        <div class="snum">{{ timer.formatDuration(timer.todayFocusMs) }}</div>
        <div class="slbl">今日专注</div>
      </div>
      <div class="stat">
        <div class="snum">{{ timer.formatDuration(timer.totalFocusMs) }}</div>
        <div class="slbl">累计专注</div>
      </div>
    </div>

    <!-- 设置 -->
    <div class="sets">
      <div class="setrow">
        <div class="sicon" :class="{ on: timer.autoShutdown }">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 3v5M6.3 6.3a8 8 0 1 0 11.4 0"/></svg>
        </div>
        <div class="sinfo">
          <div class="stl">时间到自动关机</div>
          <div class="ssub">倒计时结束后自动关闭电脑</div>
        </div>
        <div class="sw2" :class="{ on: timer.autoShutdown }" @click="timer.toggleAutoShutdown()">
          <i></i>
        </div>
      </div>
    </div>

    <!-- 自定义输入弹窗 -->
    <div v-if="showCustom" class="overlay" @mousedown.stop>
      <div class="custom-modal">
        <div class="cm-title">{{ timer.mode === 'countdown' ? '自定义倒计时' : '自定义目标时间' }}</div>
        <template v-if="timer.mode === 'countdown'">
          <div class="cm-row">
            <input type="number" v-model.number="customMinutes" min="1" max="999"
              placeholder="分钟数" class="cm-input" @keyup.enter="applyCustom" />
            <span class="cm-unit">分钟</span>
          </div>
        </template>
        <template v-else>
          <input type="time" v-model="customTime" class="cm-input cm-time" />
        </template>
        <div class="cm-btns">
          <div class="cm-btn cancel" @click="showCustom = false">取消</div>
          <div class="cm-btn confirm" @click="applyCustom">确定</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useTimerStore } from './stores/timer'

const timer = useTimerStore()

const showCustom = ref(false)
const customMinutes = ref(30)
const customTime = ref('15:00')
const ringOffset = computed(() => {
  return 326.7 * timer.progress
})

function applyCustom() {
  if (timer.mode === 'countdown') {
    if (customMinutes.value > 0) {
      timer.setCustomCountdown(customMinutes.value)
    }
  } else {
    if (customTime.value) {
      timer.setCustomTarget(customTime.value)
    }
  }
  showCustom.value = false
}

function togglePin() {
  timer.pinnedOnTop = !timer.pinnedOnTop
  if (window.electronAPI) {
    window.electronAPI.setAlwaysOnTop(timer.pinnedOnTop)
  }
}

function switchToMini() {
  if (window.electronAPI) {
    timer.syncToMini()
    window.electronAPI.switchToMini()
  }
}

onMounted(() => {
  timer.listenMiniActions()
})
</script>

<style scoped>
.win {
  width: 340px;
  background: var(--bg);
  border-radius: 28px;
  padding: 16px 20px 22px;
  color: var(--ink);
  box-shadow: 0 30px 60px -22px rgba(60, 40, 30, .34), 0 4px 14px -6px rgba(0, 0, 0, .14);
  -webkit-app-region: drag;
}

.win > * { -webkit-app-region: no-drag; }

/* 标题栏 */
.tbar { display: flex; align-items: center; gap: 9px; margin-bottom: 14px; -webkit-app-region: drag; }
.logo { width: 26px; height: 26px; border-radius: 9px; background: var(--accent); display: flex; align-items: center; justify-content: center; color: #fff; font: 700 13px 'Fredoka'; }
.appn { font: 600 15px 'Fredoka'; }
.wcs { margin-left: auto; display: flex; gap: 7px; align-items: center; -webkit-app-region: no-drag; }
.wc { width: 24px; height: 24px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 13px; color: var(--ink); background: rgba(0, 0, 0, .05); cursor: pointer; transition: all .15s; }
.wc:hover { background: rgba(0, 0, 0, .1); }
.wc.pin { background: var(--accent); color: #fff; box-shadow: 0 5px 12px -3px var(--accent); }

/* 模式切换 */
.seg { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: rgba(0, 0, 0, .045); margin-bottom: 16px; }
.tab { flex: 1; text-align: center; padding: 9px 0; border-radius: 10px; font: 700 13px 'Nunito'; color: var(--ink); opacity: .55; cursor: pointer; transition: all .2s; }
.tab.on { background: var(--bg); opacity: 1; color: var(--accent); box-shadow: 0 4px 10px -4px rgba(0, 0, 0, .2); }

/* 进度环 */
.ringwrap { position: relative; width: 214px; height: 214px; margin: 2px auto 6px; }
.ringsvg { width: 100%; height: 100%; transform: rotate(-90deg); }
.tcenter { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; }
.digits { font: 500 52px 'Fredoka'; letter-spacing: 1px; line-height: 1; }
.digits.sm { font-size: 38px; }
.state { font: 800 12px 'Nunito'; letter-spacing: .14em; text-transform: uppercase; color: var(--accent); }

/* 说明行 */
.mlabel { text-align: center; font-size: 12.5px; font-weight: 700; color: var(--muted); margin: 2px 0 14px; }

/* 快捷选项 */
.chips { display: flex; gap: 8px; justify-content: center; margin-bottom: 16px; }
.chip { flex: 1; text-align: center; padding: 10px 0; border-radius: 13px; font: 700 14px 'Nunito'; background: rgba(0, 0, 0, .05); color: var(--ink); cursor: pointer; transition: all .2s; }
.chip .u { display: block; font-size: 10px; font-weight: 700; opacity: .6; margin-top: 1px; }
.chip.on { background: var(--accent); color: #fff; box-shadow: 0 8px 18px -6px var(--accent); }
.chip.on .u { opacity: .85; }
.chip:hover:not(.on) { background: rgba(0, 0, 0, .08); }

/* 控制按钮 */
.ctrls { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 18px; }
.cbtn { width: 44px; height: 44px; border-radius: 50%; background: rgba(0, 0, 0, .05); display: flex; align-items: center; justify-content: center; font-size: 16px; color: var(--ink); cursor: pointer; transition: all .15s; }
.cbtn:hover { background: rgba(0, 0, 0, .1); }
.play { width: 66px; height: 66px; border-radius: 50%; background: var(--accent); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 24px; cursor: pointer; box-shadow: 0 12px 26px -8px var(--accent); animation: pulse 3s ease-in-out infinite; transition: transform .1s; }
.play:hover { transform: scale(1.04); }
.play:active { transform: scale(0.96); }
.play.paused { animation: none; }

/* 分隔线 */
.divider { height: 1px; background: rgba(0, 0, 0, .07); margin: 2px 0 16px; }

/* 统计 */
.stats { display: flex; gap: 12px; margin-bottom: 16px; }
.stat { flex: 1; background: rgba(0, 0, 0, .04); border-radius: 15px; padding: 12px 14px; }
.snum { font: 600 22px 'Fredoka'; color: var(--accent); }
.slbl { font-size: 11.5px; color: var(--muted); font-weight: 700; margin-top: 2px; }

/* 设置 */
.sets { display: flex; flex-direction: column; gap: 13px; }
.setrow { display: flex; align-items: center; gap: 11px; }
.sicon { width: 32px; height: 32px; border-radius: 10px; background: rgba(0, 0, 0, .05); display: flex; align-items: center; justify-content: center; font-size: 15px; color: var(--accent); flex: none; transition: all .2s; }
.sicon.on { background: var(--accent); color: #fff; }
.sinfo { flex: 1; }
.stl { font-size: 13.5px; font-weight: 700; color: var(--ink); }
.ssub { font-size: 11px; color: var(--muted); margin-top: 1px; }
.sw2 { width: 34px; height: 20px; border-radius: 12px; background: var(--switch-off); position: relative; cursor: pointer; transition: background .2s; flex-shrink: 0; }
.sw2.on { background: var(--accent); }
.sw2 i { position: absolute; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); left: 2px; transition: left .2s; display: block; font-style: normal; }
.sw2.on i { left: 16px; }

/* 自定义弹窗 */
.overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, .3); display: flex; align-items: center; justify-content: center; z-index: 100; border-radius: 28px; }
.custom-modal { background: var(--bg); border-radius: 20px; padding: 24px; width: 280px; box-shadow: 0 20px 40px rgba(0, 0, 0, .2); }
.cm-title { font: 600 17px 'Fredoka'; margin-bottom: 16px; text-align: center; }
.cm-row { display: flex; align-items: center; gap: 8px; }
.cm-input { flex: 1; padding: 10px 14px; border: 2px solid rgba(0, 0, 0, .1); border-radius: 12px; font: 600 16px 'Fredoka'; color: var(--ink); outline: none; background: transparent; width: 100%; }
.cm-input:focus { border-color: var(--accent); }
.cm-time { text-align: center; }
.cm-unit { font: 700 14px 'Nunito'; color: var(--muted); }
.cm-btns { display: flex; gap: 10px; margin-top: 16px; }
.cm-btn { flex: 1; text-align: center; padding: 10px; border-radius: 12px; font: 700 14px 'Nunito'; cursor: pointer; transition: all .15s; }
.cm-btn.cancel { background: rgba(0, 0, 0, .05); color: var(--ink); }
.cm-btn.cancel:hover { background: rgba(0, 0, 0, .1); }
.cm-btn.confirm { background: var(--accent); color: #fff; box-shadow: 0 6px 16px -4px var(--accent); }
.cm-btn.confirm:hover { filter: brightness(1.05); }
</style>
