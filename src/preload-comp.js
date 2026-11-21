// Jembatan untuk jendela "teman" (karakter pendamping yang mondar-mandir di desktop)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('compAPI', {
  onInit: (cb) => ipcRenderer.on('comp:init', (_e, d) => cb(d)),      // { char, facing, acc }
  onState: (cb) => ipcRenderer.on('comp:state', (_e, s) => cb(s)),    // { state: idle|walk|sleep|hop|heart, dir }
  onAcc: (cb) => ipcRenderer.on('comp:acc', (_e, a) => cb(a))
});
