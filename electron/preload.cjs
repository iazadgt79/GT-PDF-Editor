const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openPdfDialog: () => ipcRenderer.invoke('dialog:openPdf'),
  openMultiplePdfsDialog: () => ipcRenderer.invoke('dialog:openMultiplePdfs'),
  openPdfByPath: (filePath) => ipcRenderer.invoke('file:openPdfByPath', filePath),
  saveInPlace: (data) => ipcRenderer.invoke('file:saveInPlace', data),
  savePdfDialog: (data) => ipcRenderer.invoke('dialog:savePdf', data),
  saveBinaryDialog: (data) => ipcRenderer.invoke('dialog:saveBinary', data),
  quickSavePdf: (data) => ipcRenderer.invoke('file:quickSavePdf', data),
  openFileInSystem: (filePath) => ipcRenderer.invoke('shell:openFile', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('shell:showInFolder', filePath),
  onOpenExternalPdf: (callback) => {
    const handler = (_event, filePath) => callback(filePath);
    ipcRenderer.on('app:openExternalPdf', handler);
    return () => ipcRenderer.removeListener('app:openExternalPdf', handler);
  }
});
