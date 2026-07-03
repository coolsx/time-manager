const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  setAlwaysOnTop: (val) => ipcRenderer.invoke('set-always-on-top', val),
  closeWindow: () => ipcRenderer.send('close-window'),
  switchToMini: () => ipcRenderer.send('switch-to-mini'),
  switchToMain: () => ipcRenderer.send('switch-to-main'),
  moveMiniWindow: (dx, dy) => ipcRenderer.send('move-mini-window', { dx, dy }),
  scheduleShutdown: (seconds) => ipcRenderer.invoke('schedule-shutdown', seconds),
  cancelShutdown: () => ipcRenderer.invoke('cancel-shutdown'),
  showNotification: (title, body) => ipcRenderer.send('show-notification', { title, body }),
  sendTimerState: (state) => ipcRenderer.send('timer-state-update', state),
  onTimerStateSync: (callback) => ipcRenderer.on('timer-state-sync', (_, state) => callback(state)),
  sendMiniAction: (action) => ipcRenderer.send('mini-action', action),
  onMiniAction: (callback) => ipcRenderer.on('mini-action', (_, action) => callback(action))
})
