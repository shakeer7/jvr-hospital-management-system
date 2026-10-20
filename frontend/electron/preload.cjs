const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronDesktop', {
  isElectron: true,
  getConfig: () => ipcRenderer.invoke('get-desktop-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-desktop-config', config),
  print: () => window.print()
});
