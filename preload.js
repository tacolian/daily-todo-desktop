const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  minimize: () => ipcRenderer.send('window:minimize'),
  close: () => ipcRenderer.send('window:close'),
  startResize: (edge) => ipcRenderer.send('window:resize-start', edge),
  updateResize: (cursor) => ipcRenderer.send('window:resize-update', cursor),
  endResize: () => ipcRenderer.send('window:resize-end'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  togglePin: () => ipcRenderer.invoke('window:toggle-pin'),
  isPinned: () => ipcRenderer.invoke('window:is-pinned')
});
