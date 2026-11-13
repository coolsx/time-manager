const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getAppState: () => ipcRenderer.invoke('get-app-state'),
  scheduleShutdown: (minutes) => ipcRenderer.invoke('schedule-shutdown', minutes),
  cancelShutdown: () => ipcRenderer.invoke('cancel-shutdown'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('set-open-at-login', enabled),
  addCustomPreset: (minutes) => ipcRenderer.invoke('add-custom-preset', minutes),
  removeCustomPreset: (minutes) => ipcRenderer.invoke('remove-custom-preset', minutes),
  closeWindow: () => ipcRenderer.send('close-window'),
  onShutdownStateChanged: (callback) => {
    const listener = (_, state) => callback(state)
    ipcRenderer.on('shutdown-state-changed', listener)
    return () => ipcRenderer.removeListener('shutdown-state-changed', listener)
  }
})
