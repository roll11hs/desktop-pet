const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  setIgnore: (on) => ipcRenderer.send('pet:ignore', !!on),   // true = klik menembus (area transparan)
  press: () => ipcRenderer.send('pet:press'),
  release: () => ipcRenderer.send('pet:release'),
  contextMenu: () => ipcRenderer.send('pet:context-menu'),
  onSize: (cb) => ipcRenderer.on('pet:size', (_e, size) => cb(size)),
  onWalk: (cb) => ipcRenderer.on('pet:walk', (_e, info) => cb(info)),   // { walking, dir }
  onHop: (cb) => ipcRenderer.on('pet:hop', () => cb()),
  onMood: (cb) => ipcRenderer.on('pet:mood', (_e, m) => cb(m)),          // 'angry' | 'stretch' | null
  onSleep: (cb) => ipcRenderer.on('pet:sleep', (_e, on) => cb(on)),
  onFace: (cb) => ipcRenderer.on('pet:face', (_e, dir) => cb(dir)),         // arah hadap saat diam
  getCharacter: () => ipcRenderer.invoke('char:get'),
  onCharacter: (cb) => ipcRenderer.on('pet:character', (_e, c) => cb(c)),   // ganti karakter
  onAcc: (cb) => ipcRenderer.on('pet:acc', (_e, a) => cb(a)),                // ganti aksesori { id, data }
  onControl: (cb) => ipcRenderer.on('pet:control', (_e, on) => cb(on)),   // mode kontrol keyboard
  onExpr: (cb) => ipcRenderer.on('pet:expr', (_e, k) => cb(k))            // 0-9 atau 'hop'
});
