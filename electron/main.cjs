const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;

let mainWindow;
let pendingExternalPdfPath = null;

// Security: track file paths explicitly authorized by user dialogs, CLI args, or app saves
const authorizedPaths = new Set();

function authorizePath(filePath) {
  if (filePath && typeof filePath === 'string') {
    authorizedPaths.add(path.resolve(filePath));
  }
}

function isPathAuthorized(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  return authorizedPaths.has(path.resolve(filePath));
}

function extractPdfArg(argv) {
  for (const arg of argv || []) {
    if (typeof arg === 'string' && arg.toLowerCase().endsWith('.pdf') && fs.existsSync(arg)) {
      return path.resolve(arg);
    }
  }
  return null;
}

// Single instance lock so double-clicking a PDF opens in the existing window
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const pdfArg = extractPdfArg(commandLine);
      if (pdfArg) {
        authorizePath(pdfArg);
        mainWindow.webContents.send('app:openExternalPdf', pdfArg);
      }
    }
  });
}

// macOS open-file support
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (filePath && filePath.toLowerCase().endsWith('.pdf') && fs.existsSync(filePath)) {
    const resolved = path.resolve(filePath);
    authorizePath(resolved);
    if (mainWindow && !mainWindow.webContents.isLoading()) {
      mainWindow.webContents.send('app:openExternalPdf', resolved);
    } else {
      pendingExternalPdfPath = resolved;
    }
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    center: true,
    show: true,
    title: 'GT PDF Editor',
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Security: prevent unexpected navigation or popup windows
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedDev = url.startsWith('http://localhost:5173');
    const allowedFile = url.startsWith('file://');
    if (!allowedDev && !allowedFile) {
      event.preventDefault();
    }
  });

  // Properly handle beforeunload when renderer has unsaved changes
  mainWindow.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['বন্ধ করুন (Discard & Close)', 'ফিরে যান (Cancel)'],
      defaultId: 1,
      cancelId: 1,
      title: 'আনসেভড পরিবর্তন রয়েছে',
      message: 'আপনার কিছু পরিবর্তন এখনো সংরক্ষণ করা হয়নি। তবুও কি GT PDF Editor বন্ধ করতে চান?'
    });
    if (choice === 0) {
      event.preventDefault(); // Allow unload/close
    }
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error(`[MAIN] did-fail-load: ${errorCode} ${errorDescription}`);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const cliPdf = pendingExternalPdfPath || extractPdfArg(process.argv.slice(1));
    if (cliPdf) {
      pendingExternalPdfPath = null;
      authorizePath(cliPdf);
      mainWindow.webContents.send('app:openExternalPdf', cliPdf);
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Helper: normalize incoming IPC binary payload (Uint8Array / ArrayBuffer / Array)
function toNodeBuffer(data) {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof Uint8Array) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (Array.isArray(data)) return Buffer.from(data);
  throw new Error('Invalid binary buffer');
}

// IPC: Open single PDF (returns Uint8Array directly, no Array.from blowup!)
ipcMain.handle('dialog:openPdf', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'পিডিএফ ফাইল সিলেক্ট করুন (Open PDF)',
      properties: ['openFile'],
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || result.filePaths.length === 0) return null;

    const filePath = path.resolve(result.filePaths[0]);
    authorizePath(filePath);
    const fileBuffer = await fsp.readFile(filePath);
    return {
      filePath,
      fileName: path.basename(filePath),
      buffer: new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength)
    };
  } catch (err) {
    console.error('Error opening PDF:', err);
    return null;
  }
});

// IPC: Open multiple PDFs
ipcMain.handle('dialog:openMultiplePdfs', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'একাধিক পিডিএফ ফাইল সিলেক্ট করুন (Select PDFs to Merge)',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || result.filePaths.length === 0) return [];

    return await Promise.all(
      result.filePaths.map(async (rawPath) => {
        const filePath = path.resolve(rawPath);
        authorizePath(filePath);
        const fileBuffer = await fsp.readFile(filePath);
        return {
          filePath,
          fileName: path.basename(filePath),
          size: fileBuffer.length,
          buffer: new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength)
        };
      })
    );
  } catch (err) {
    console.error('Error opening multiple PDFs:', err);
    return [];
  }
});

// IPC: Open PDF by path (restricted strictly to existing .pdf files)
ipcMain.handle('file:openPdfByPath', async (event, rawPath) => {
  try {
    if (!rawPath || typeof rawPath !== 'string') {
      return { error: 'ফাইল পাথ সঠিক নয়।' };
    }
    const resolved = path.resolve(rawPath);
    if (!resolved.toLowerCase().endsWith('.pdf')) {
      return { error: 'শুধুমাত্র .pdf ফাইল ওপেন করা যাবে।' };
    }
    if (!fs.existsSync(resolved)) {
      return { error: 'ফাইলটি আর ওই লোকেশনে পাওয়া যায়নি।' };
    }
    authorizePath(resolved);
    const fileBuffer = await fsp.readFile(resolved);
    return {
      filePath: resolved,
      fileName: path.basename(resolved),
      buffer: new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength)
    };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC: Save PDF in-place (restricted to previously authorized .pdf path)
ipcMain.handle('file:saveInPlace', async (event, { buffer, filePath }) => {
  try {
    if (!isPathAuthorized(filePath) || !filePath.toLowerCase().endsWith('.pdf')) {
      return { success: false, error: 'অননুমোদিত ফাইল পাথ। Save As ব্যবহার করুন।' };
    }
    const nodeBuf = toNodeBuffer(buffer);
    await fsp.writeFile(path.resolve(filePath), nodeBuf);
    return { success: true, filePath: path.resolve(filePath) };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Save PDF with dialog
ipcMain.handle('dialog:savePdf', async (event, { buffer, defaultName }) => {
  try {
    if (mainWindow) mainWindow.focus();
    const downloadsDir = app.getPath('downloads');
    const safeName = (defaultName || 'document.pdf').replace(/[\\/:*?"<>|]/g, '_');
    const defaultPath = path.join(downloadsDir, safeName);

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'পিডিএফ সংরক্ষণ করুন (Save PDF)',
      defaultPath,
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    const resolved = path.resolve(result.filePath);
    await fsp.writeFile(resolved, toNodeBuffer(buffer));
    authorizePath(resolved);
    return { success: true, filePath: resolved };
  } catch (err) {
    console.error('Error saving PDF file:', err);
    return { success: false, error: err.message };
  }
});

// IPC: Save binary file (e.g. ZIP) with dialog
ipcMain.handle('dialog:saveBinary', async (event, { buffer, defaultName, filterName = 'ZIP Archive', extensions = ['zip'] }) => {
  try {
    if (mainWindow) mainWindow.focus();
    const downloadsDir = app.getPath('downloads');
    const safeName = (defaultName || 'export.zip').replace(/[\\/:*?"<>|]/g, '_');
    const defaultPath = path.join(downloadsDir, safeName);

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'ফাইল সংরক্ষণ করুন (Save File)',
      defaultPath,
      filters: [{ name: filterName, extensions }]
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    const resolved = path.resolve(result.filePath);
    await fsp.writeFile(resolved, toNodeBuffer(buffer));
    authorizePath(resolved);
    return { success: true, filePath: resolved };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Quick Save PDF directly to Downloads (avoids edited_edited_ prefix duplication)
ipcMain.handle('file:quickSavePdf', async (event, { buffer, defaultName }) => {
  try {
    const downloadsDir = app.getPath('downloads');
    let safeName = (defaultName || 'document.pdf').replace(/[\\/:*?"<>|]/g, '_');
    let targetPath = path.join(downloadsDir, safeName);

    if (fs.existsSync(targetPath)) {
      const parsed = path.parse(safeName);
      safeName = `${parsed.name}_${Date.now()}${parsed.ext}`;
      targetPath = path.join(downloadsDir, safeName);
    }

    const resolved = path.resolve(targetPath);
    await fsp.writeFile(resolved, toNodeBuffer(buffer));
    authorizePath(resolved);
    return { success: true, filePath: resolved };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Open file in default system app (restricted strictly to authorized PDF/ZIP paths)
ipcMain.handle('shell:openFile', async (event, filePath) => {
  try {
    if (!isPathAuthorized(filePath)) {
      return { success: false, error: 'অননুমোদিত ফাইল পাথ।' };
    }
    const resolved = path.resolve(filePath);
    const ext = path.extname(resolved).toLowerCase();
    if (!['.pdf', '.zip'].includes(ext)) {
      return { success: false, error: 'শুধুমাত্র PDF বা ZIP ফাইল ওপেন করা যাবে।' };
    }
    if (fs.existsSync(resolved)) {
      await shell.openPath(resolved);
      return { success: true };
    }
    return { success: false, error: 'File not found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Show file in Explorer (restricted strictly to authorized paths)
ipcMain.handle('shell:showInFolder', async (event, filePath) => {
  try {
    if (!isPathAuthorized(filePath)) {
      return { success: false, error: 'অননুমোদিত ফাইল পাথ।' };
    }
    const resolved = path.resolve(filePath);
    if (fs.existsSync(resolved)) {
      shell.showItemInFolder(resolved);
      return { success: true };
    }
    return { success: false, error: 'File not found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
