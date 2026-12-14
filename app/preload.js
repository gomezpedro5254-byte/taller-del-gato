// Puente mínimo entre la página y la ventana: mover, agrandar, menú y clics que pasan de largo.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gatoApp', {
  dragStart: () => ipcRenderer.send('drag-start'),
  dragMove: (dx, dy) => ipcRenderer.send('drag-move', dx, dy),
  dragEnd: () => ipcRenderer.send('drag-end'),
  resizeStart: () => ipcRenderer.send('resize-start'),
  resizeMove: dx => ipcRenderer.send('resize-move', dx),
  resizeEnd: () => ipcRenderer.send('resize-end'),
  zoom: k => ipcRenderer.send('zoom', k),
  ignore: on => ipcRenderer.send('ignore', on),
  menu: () => ipcRenderer.send('menu'),
  settings: () => ipcRenderer.send('settings'),
  onClip: fn => ipcRenderer.on('clip', () => fn()),
});
