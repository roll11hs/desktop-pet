// Dipakai bersama oleh jendela panel, bubble, dan catatan tempel
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  get: () => ipcRenderer.invoke('state:get'),
  act: (type, payload) => ipcRenderer.invoke('act', type, payload),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  onOpen: (cb) => ipcRenderer.on('panel:open', (_e, d) => cb(d)),
  closePanel: () => ipcRenderer.send('panel:close'),
  onBubble: (cb) => ipcRenderer.on('bubble:show', (_e, r) => cb(r)),
  closeBubble: (action) => ipcRenderer.send('bubble:close', action || null),
  bubbleSize: (h) => ipcRenderer.send('bubble:size', h),
  // catatan tempel
  onSticky: (cb) => ipcRenderer.on('sticky:data', (_e, d) => cb(d)),
  stickyEdit: (id, text) => ipcRenderer.send('sticky:edit', id, text),
  stickyColor: (id) => ipcRenderer.send('sticky:color', id),
  stickyUnpin: (id) => ipcRenderer.send('sticky:unpin', id)
});
