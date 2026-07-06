const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, Notification, screen } = require('electron')
const path = require('path')
const { exec } = require('child_process')

const isDev = !app.isPackaged

let mainWindow = null
let miniWindow = null
let tray = null
let lastTimerState = null

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

function createAppIcon(size) {
  const buffer = Buffer.alloc(size * size * 4)
  const cx = size / 2, cy = size / 2
  const half = size / 2 - Math.max(1, Math.round(size * 0.03))
  const cornerR = Math.round(size * 0.22)

  const outerR = size * 0.29, innerR = size * 0.12
  const star = []
  for (let i = 0; i < 5; i++) {
    const oa = -Math.PI / 2 + i * 2 * Math.PI / 5
    const ia = oa + Math.PI / 5
    star.push([cx + outerR * Math.cos(oa), cy + outerR * Math.sin(oa)])
    star.push([cx + innerR * Math.cos(ia), cy + innerR * Math.sin(ia)])
  }

  function inStar(px, py) {
    let inside = false
    for (let i = 0, j = star.length - 1; i < star.length; j = i++) {
      const [xi, yi] = star[i], [xj, yj] = star[j]
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }

  function rectDist(px, py) {
    const dx = Math.abs(px - cx), dy = Math.abs(py - cy)
    if (dx <= half - cornerR && dy <= half) return -(half - dy)
    if (dy <= half - cornerR && dx <= half) return -(half - dx)
    if (dx > half - cornerR && dy > half - cornerR)
      return Math.sqrt((dx - half + cornerR) ** 2 + (dy - half + cornerR) ** 2) - cornerR
    return Math.max(dx - half, dy - half)
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const d = rectDist(x, y)
      if (d < 1) {
        const a = d < 0 ? 255 : Math.round(255 * (1 - d))
        if (inStar(x, y)) { buffer[idx] = 255; buffer[idx + 1] = 255; buffer[idx + 2] = 255 }
        else { buffer[idx] = 0x06; buffer[idx + 1] = 0xB6; buffer[idx + 2] = 0xA4 }
        buffer[idx + 3] = a
      }
    }
  }

  return nativeImage.createFromBuffer(buffer, { width: size, height: size })
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 380,
    height: 820,
    icon: createAppIcon(256),
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173/')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => { mainWindow = null })
}

function createMiniWindow() {
  const { width: screenW } = screen.getPrimaryDisplay().workAreaSize
  miniWindow = new BrowserWindow({
    width: 100,
    height: 100,
    x: screenW - 120,
    y: 100,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (isDev) {
    miniWindow.loadURL('http://localhost:5173/mini.html')
  } else {
    miniWindow.loadFile(path.join(__dirname, '../dist/mini.html'))
  }

  miniWindow.webContents.once('did-finish-load', () => {
    if (lastTimerState) {
      miniWindow.webContents.send('timer-state-sync', lastTimerState)
    }
  })

  miniWindow.hide()
  miniWindow.on('closed', () => { miniWindow = null })
}

function createTray() {
  const icon = createAppIcon(32)
  tray = new Tray(icon)
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => switchToMain() },
    { label: '显示悬浮球', click: () => switchToMini() },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ])
  tray.setToolTip('时间管理')
  tray.setContextMenu(contextMenu)
  tray.on('click', () => switchToMain())
}

function switchToMini() {
  if (mainWindow) mainWindow.hide()
  if (!miniWindow || miniWindow.isDestroyed()) {
    createMiniWindow()
    miniWindow.webContents.once('did-finish-load', () => miniWindow.show())
  } else {
    miniWindow.show()
  }
}

function switchToMain() {
  if (miniWindow && !miniWindow.isDestroyed()) miniWindow.hide()
  if (!mainWindow) createMainWindow()
  else {
    mainWindow.show()
    mainWindow.focus()
  }
}

app.whenReady().then(() => {
  createMainWindow()
  createMiniWindow()
  createTray()
})

app.on('window-all-closed', (e) => {
  e.preventDefault()
})

app.on('activate', () => {
  if (!mainWindow) createMainWindow()
})

ipcMain.handle('set-always-on-top', (_, val) => {
  if (mainWindow) mainWindow.setAlwaysOnTop(val)
  return val
})

ipcMain.on('switch-to-mini', () => switchToMini())

ipcMain.on('switch-to-main', () => switchToMain())

ipcMain.on('move-mini-window', (_, { dx, dy }) => {
  if (miniWindow && !miniWindow.isDestroyed()) {
    const [x, y] = miniWindow.getPosition()
    miniWindow.setPosition(x + dx, y + dy)
  }
})

ipcMain.on('close-window', () => {
  if (mainWindow) mainWindow.hide()
})

ipcMain.handle('schedule-shutdown', (_, seconds) => {
  exec(`shutdown /s /t ${seconds}`, (err) => {
    if (err) console.error('Shutdown command failed:', err)
  })
  return true
})

ipcMain.handle('cancel-shutdown', () => {
  exec('shutdown /a', (err) => {
    if (err) console.error('Cancel shutdown failed:', err)
  })
  return true
})

ipcMain.on('show-notification', (_, { title, body }) => {
  new Notification({ title, body }).show()
})

ipcMain.on('timer-state-update', (_, state) => {
  lastTimerState = state
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.webContents.send('timer-state-sync', state)
  }
})

ipcMain.on('mini-action', (_, action) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('mini-action', action)
  }
})
