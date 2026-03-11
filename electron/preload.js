const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Native File Dialogs
  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  saveFileDialog: (options) => ipcRenderer.invoke('dialog:saveFile', options),
  
  // File System Access
  saveBuffer: (filePath, buffer) => ipcRenderer.invoke('fs:saveBuffer', { filePath, buffer }),
  
  // Future: Progress events from main process (e.g. FFMPEG encoding)
  onExportProgress: (callback) => ipcRenderer.on('export-progress', (_event, value) => callback(value)),
});
