const DEFAULT_PRESETS = Object.freeze([20, 60, 120])

function isValidMinutes(minutes) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440
}

function sanitizeCustomPresets(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(values.filter((value) => isValidMinutes(value) && !DEFAULT_PRESETS.includes(value)))]
}

function addCustomPreset(values, minutes) {
  if (!isValidMinutes(minutes)) {
    throw new RangeError('常用时长必须是 1 到 1440 之间的整数分钟')
  }
  if (DEFAULT_PRESETS.includes(minutes)) {
    throw new RangeError('20、60、120 分钟已是内置常用时长')
  }
  if (sanitizeCustomPresets(values).includes(minutes)) {
    throw new RangeError('该常用时长已存在')
  }
  return sanitizeCustomPresets([...sanitizeCustomPresets(values), minutes])
}

function removeCustomPreset(values, minutes) {
  return sanitizeCustomPresets(values).filter((value) => value !== minutes)
}

function getOpenAtLogin(store) {
  if (!store.has('openAtLogin')) return true
  return store.get('openAtLogin') !== false
}

module.exports = { DEFAULT_PRESETS, addCustomPreset, getOpenAtLogin, removeCustomPreset, sanitizeCustomPresets }
