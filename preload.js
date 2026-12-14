const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  listDir: (p) => ipcRenderer.invoke('list-dir', p),
  getDrives: () => ipcRenderer.invoke('get-drives'),
  getHome: () => ipcRenderer.invoke('get-home'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  showInFolder: (p) => ipcRenderer.invoke('show-in-folder', p),
  moveItems: (paths, destDir) => ipcRenderer.invoke('move-items', { paths, destDir }),
  copyItems: (paths, destDir) => ipcRenderer.invoke('copy-items', { paths, destDir }),
  deleteItems: (paths) => ipcRenderer.invoke('delete-items', paths),
  renameItem: (oldPath, newName) => ipcRenderer.invoke('rename-item', { oldPath, newName }),
  newFolder: (dir, name) => ipcRenderer.invoke('new-folder', { dir, name }),
  pathExists: (p) => ipcRenderer.invoke('path-exists', p),
});
