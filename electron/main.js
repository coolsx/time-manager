const { app, BrowserWindow, ipcMain, Menu, nativeImage, Tray } = require('electron')
const Store = require('electron-store')
const path = require('path')
const os = require('os')
const { execFile } = require('child_process')
const { addCustomPreset, getOpenAtLogin, removeCustomPreset, sanitizeCustomPresets } = require('./app-settings')
const { ShutdownService } = require('./shutdown-service')

const isDev = !app.isPackaged
const isBackgroundLaunch = process.argv.includes('--background')
const canControlWindowsShutdown = app.isPackaged && process.platform === 'win32'

let mainWindow = null
let tray = null
let settingsStore = null
let shutdownService = null
let stateBroadcastTimer = null

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()

function createAppIcon(size) {
  const buffer = Buffer.alloc(size * size * 4)
  const centerX = size / 2
  const centerY = size / 2
  const half = size / 2 - Math.max(1, Math.round(size * 0.03))
  const cornerRadius = Math.round(size * 0.22)
  const outerRadius = size * 0.29
  const innerRadius = size * 0.12
  const star = []

  for (let index = 0; index < 5; index++) {
    const outerAngle = -Math.PI / 2 + index * 2 * Math.PI / 5
    const innerAngle = outerAngle + Math.PI / 5
    star.push([centerX + outerRadius * Math.cos(outerAngle), centerY + outerRadius * Math.sin(outerAngle)])
    star.push([centerX + innerRadius * Math.cos(innerAngle), centerY + innerRadius * Math.sin(innerAngle)])
  }

  function isInsideStar(pixelX, pixelY) {
    let inside = false
    for (let index = 0, previous = star.length - 1; index < star.length; previous = index++) {
      const [currentX, currentY] = star[index]
      const [previousX, previousY] = star[previous]
      if ((currentY > pixelY) !== (previousY > pixelY) && pixelX < (previousX - currentX) * (pixelY - currentY) / (previousY - currentY) + currentX) inside = !inside
    }
    return inside
  }

  function roundedRectDistance(pixelX, pixelY) {
    const distanceX = Math.abs(pixelX - centerX)
    const distanceY = Math.abs(pixelY - centerY)
    if (distanceX <= half - cornerRadius && distanceY <= half) return -(half - distanceY)
    if (distanceY <= half - cornerRadius && distanceX <= half) return -(half - distanceX)
    if (distanceX > half - cornerRadius && distanceY > half - cornerRadius) {
      return Math.sqrt((distanceX - half + cornerRadius) ** 2 + (distanceY - half + cornerRadius) ** 2) - cornerRadius
    }
    return Math.max(distanceX - half, distanceY - half)
  }

  for (let pixelY = 0; pixelY < size; pixelY++) {
    for (let pixelX = 0; pixelX < size; pixelX++) {
      const bufferIndex = (pixelY * size + pixelX) * 4
      const distance = roundedRectDistance(pixelX, pixelY)
      if (distance >= 1) continue

      const alpha = distance < 0 ? 255 : Math.round(255 * (1 - distance))
      if (isInsideStar(pixelX, pixelY)) {
        buffer[bufferIndex] = 255
        buffer[bufferIndex + 1] = 255
        buffer[bufferIndex + 2] = 255
      } else {
        buffer[bufferIndex] = 0x06
        buffer[bufferIndex + 1] = 0xB6
        buffer[bufferIndex + 2] = 0xA4
      }
      buffer[bufferIndex + 3] = alpha
    }
  }

  return nativeImage.createFromBuffer(buffer, { width: size, height: size })
}

function executeShutdownCommand(file, args) {
  if (!canControlWindowsShutdown) return Promise.resolve()
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true }, (error) => {
      if (error) reject(error)
      else resolve()
    })
  })
}

function getCustomPresets() {
  const presets = sanitizeCustomPresets(settingsStore.get('customPresets', []))
  settingsStore.set('customPresets', presets)
  return presets
}

function getSystemBootMarker() {
  return Math.round((Date.now() - os.uptime() * 1000) / 60_000) * 60_000
}

function loadInitialShutdownState() {
  const saved = settingsStore.get('shutdownPlan')
  if (!saved || Math.abs(saved.systemBootAt - getSystemBootMarker()) > 5 * 60_000) return null
  return saved.state
}

function persistShutdownState(state) {
  settingsStore.set('shutdownPlan', {
    systemBootAt: getSystemBootMarker(),
    state: {
      active: state.active,
      durationMinutes: state.durationMinutes,
      deadlineAt: state.deadlineAt
    }
  })
}

function getLoginItemOptions() {
  return { path: process.execPath, args: ['--background'] }
}

function readOpenAtLogin() {
  if (!app.isPackaged || process.platform !== 'win32') return getOpenAtLogin(settingsStore)
  const actual = app.getLoginItemSettings(getLoginItemOptions())
  return actual.openAtLogin && actual.executableWillLaunchAtLogin
}

function applyOpenAtLogin(enabled) {
  const value = enabled === true
  if (app.isPackaged && process.platform === 'win32') {
    const options = getLoginItemOptions()
    app.setLoginItemSettings({ ...options, openAtLogin: value })
    const actual = readOpenAtLogin()
    settingsStore.set('openAtLogin', actual)
    if (actual !== value) throw new Error('无法更新 Windows 开机自启状态')
    return actual
  }
  settingsStore.set('openAtLogin', value)
  return value
}

function initializeOpenAtLogin() {
  if (!settingsStore.has('openAtLogin')) return applyOpenAtLogin(true)
  const actual = readOpenAtLogin()
  settingsStore.set('openAtLogin', actual)
  return actual
}

function getAppState() {
  const shutdown = shutdownService.getState()
  persistShutdownState(shutdown)
  return {
    shutdown,
    openAtLogin: readOpenAtLogin(),
    customPresets: getCustomPresets(),
    dryRun: !canControlWindowsShutdown
  }
}

function sendShutdownState() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return
  mainWindow.webContents.send('shutdown-state-changed', shutdownService.getState())
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow(true)
    return
  }
  mainWindow.setSkipTaskbar(false)
  mainWindow.show()
  mainWindow.focus()
}

function hideMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.hide()
  mainWindow.setSkipTaskbar(true)
}

function createMainWindow(showWhenReady) {
  mainWindow = new BrowserWindow({
    width: 390,
    height: 700,
    show: false,
    icon: createAppIcon(256),
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: false,
    skipTaskbar: !showWhenReady,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  if (isDev) mainWindow.loadURL('http://127.0.0.1:5173/')
  else mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))

  mainWindow.once('ready-to-show', () => {
    if (showWhenReady) showMainWindow()
  })
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault()
      hideMainWindow()
    }
  })
  mainWindow.on('closed', () => { mainWindow = null })
}

function createTray() {
  tray = new Tray(createAppIcon(32))
  tray.setToolTip('自动关机')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '打开设置', click: showMainWindow },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]))
  tray.on('click', showMainWindow)
}

function registerIpcHandlers() {
  ipcMain.handle('get-app-state', () => getAppState())

  ipcMain.handle('schedule-shutdown', async (_, minutes) => {
    try {
      const state = await shutdownService.schedule(minutes)
      persistShutdownState(state)
      sendShutdownState()
      return { ok: true, state }
    } catch (error) {
      const state = shutdownService.getState()
      persistShutdownState(state)
      return { ok: false, error: error.message, state }
    }
  })

  ipcMain.handle('cancel-shutdown', async () => {
    try {
      const state = await shutdownService.cancel()
      persistShutdownState(state)
      sendShutdownState()
      return { ok: true, state }
    } catch (error) {
      const state = shutdownService.getState()
      persistShutdownState(state)
      return { ok: false, error: error.message, state }
    }
  })

  ipcMain.handle('set-open-at-login', (_, enabled) => {
    try {
      return { ok: true, openAtLogin: applyOpenAtLogin(enabled) }
    } catch (error) {
      return { ok: false, error: error.message, openAtLogin: readOpenAtLogin() }
    }
  })

  ipcMain.handle('add-custom-preset', (_, minutes) => {
    try {
      const customPresets = addCustomPreset(getCustomPresets(), minutes)
      settingsStore.set('customPresets', customPresets)
      return { ok: true, customPresets }
    } catch (error) {
      return { ok: false, error: error.message, customPresets: getCustomPresets() }
    }
  })

  ipcMain.handle('remove-custom-preset', (_, minutes) => {
    const customPresets = removeCustomPreset(getCustomPresets(), minutes)
    settingsStore.set('customPresets', customPresets)
    return { ok: true, customPresets }
  })

  ipcMain.on('close-window', hideMainWindow)
}

app.on('second-instance', (_, commandLine) => {
  if (!commandLine.includes('--background')) showMainWindow()
})
app.on('before-quit', () => { app.isQuitting = true })
app.on('window-all-closed', () => {})
app.on('activate', showMainWindow)

app.whenReady().then(async () => {
  settingsStore = new Store({ name: 'settings' })
  shutdownService = new ShutdownService({ execute: executeShutdownCommand, initialState: loadInitialShutdownState(), isNoPlanError: (error) => error.code === 1116 })
  try {
    initializeOpenAtLogin()
  } catch (error) {
    console.error('开机自启状态初始化失败:', error)
  }
  registerIpcHandlers()
  createMainWindow(!isBackgroundLaunch)
  createTray()

  stateBroadcastTimer = setInterval(sendShutdownState, 1000)
  if (isBackgroundLaunch) {
    const result = await shutdownService.schedule(60).catch((error) => {
      console.error('开机自启关机计划设置失败:', error)
      return null
    })
    if (result) {
      persistShutdownState(result)
      sendShutdownState()
    }
  }
})

app.on('will-quit', () => {
  if (stateBroadcastTimer) clearInterval(stateBroadcastTimer)
  if (settingsStore && shutdownService) persistShutdownState(shutdownService.getState())
})
