const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openPdfDialog: () => ipcRenderer.invoke('dialog:openPdf'),
  openMultiplePdfsDialog: () => ipcRenderer.invoke('dialog:openMultiplePdfs'),
  openPdfByPath: (filePath) => ipcRenderer.invoke('file:openPdfByPath', filePath),
  savePdfDialog: (data) => ipcRenderer.invoke('dialog:savePdf', data),
  saveBinaryDialog: (data) => ipcRenderer.invoke('dialog:saveBinary', data),
  saveMultipleToFolder: (data) => ipcRenderer.invoke('dialog:saveMultipleToFolder', data),
  quickSavePdf: (data) => ipcRenderer.invoke('file:quickSavePdf', data),
  openFileInSystem: (filePath) => ipcRenderer.invoke('shell:openFile', filePath),
  showInFolder: (filePath) => ipcRenderer.invoke('shell:showInFolder', filePath)
});
