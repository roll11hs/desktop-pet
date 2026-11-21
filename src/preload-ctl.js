// Jendela overlay mode kontrol
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ctl', {
  keys: (arr) => ipcRenderer.send('ctl:keys', arr),
  expr: (k) => ipcRenderer.send('ctl:expr', k),
  exit: () => ipcRenderer.send('ctl:exit')
});
