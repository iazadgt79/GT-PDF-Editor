const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;

let mainWindow;
let pendingExternalPdfPath = null;

// Security: track file paths explicitly authorized by user dialogs, CLI args, saves, or persisted recents
const authorizedPaths = new Set();

function getRecentsStorePath() {
  return path.join(app.getPath('userData'), 'authorized-recents.json');
}

function loadAuthorizedRecents() {
  try {
    const storePath = getRecentsStorePath();
    if (fs.existsSync(storePath)) {
      const list = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (Array.isArray(list)) {
        list.forEach((p) => {
          if (typeof p === 'string') authorizedPaths.add(path.resolve(p));
        });
      }
    }
  } catch {
    // ignore corrupt recents store
  }
}

function persistAuthorizedPdf(filePath) {
  try {
    const resolved = path.resolve(filePath);
    if (!resolved.toLowerCase().endsWith('.pdf')) return;
    const storePath = getRecentsStorePath();
    let existing = [];
    if (fs.existsSync(storePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        if (Array.isArray(parsed)) existing = parsed;
      } catch {
        existing = [];
      }
    }
    const next = [resolved, ...existing.filter((p) => p !== resolved)].slice(0, 20);
    fs.writeFileSync(storePath, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

function authorizePath(filePath, persistIfPdf = true) {
  if (filePath && typeof filePath === 'string') {
    const resolved = path.resolve(filePath);
    authorizedPaths.add(resolved);
    if (persistIfPdf) persistAuthorizedPdf(resolved);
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

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedDev = url.startsWith('http://localhost:5173');
    const allowedFile = url.startsWith('file://');
    if (!allowedDev && !allowedFile) {
      event.preventDefault();
    }
  });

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
      event.preventDefault();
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

// Single instance lock: if lock fails, quit immediately and NEVER call app.whenReady/createWindow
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

  app.whenReady().then(() => {
    loadAuthorizedRecents();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

function toNodeBuffer(data) {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof Uint8Array) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (Array.isArray(data)) return Buffer.from(data);
  throw new Error('Invalid binary buffer');
}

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

// STRICT security: ONLY opens paths previously authorized via user dialog, CLI/open-file, save, or persisted recents
ipcMain.handle('file:openPdfByPath', async (event, rawPath) => {
  try {
    if (!rawPath || typeof rawPath !== 'string') {
      return { error: 'ফাইল পাথ সঠিক নয়।' };
    }
    const resolved = path.resolve(rawPath);
    if (!isPathAuthorized(resolved) || !resolved.toLowerCase().endsWith('.pdf')) {
      return { error: 'অননুমোদিত ফাইল পাথ। অনুগ্রহ করে Open ডায়ালগ দিয়ে ফাইলটি খুলুন।' };
    }
    if (!fs.existsSync(resolved)) {
      return { error: 'ফাইলটি আর ওই লোকেশনে পাওয়া যায়নি।' };
    }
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

ipcMain.handle('file:saveInPlace', async (event, { buffer, filePath }) => {
  try {
    if (!isPathAuthorized(filePath) || !filePath.toLowerCase().endsWith('.pdf')) {
      return { success: false, error: 'অননুমোদিত ফাইল পাথ। Save As ব্যবহার করুন।' };
    }
    const resolved = path.resolve(filePath);
    await fsp.writeFile(resolved, toNodeBuffer(buffer));
    return { success: true, filePath: resolved };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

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
    authorizePath(resolved, false);
    return { success: true, filePath: resolved };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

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

ipcMain.handle('shell:openFile', async (event, filePath) => {
  try {
    if (!isPathAuthorized(filePath)) {
      return { success: false, error: 'অননুমোদিত ফাইল পাথ।' };
    }
    const resolved = path.resolve(filePath);
    const ext = path.extname(resolved).toLowerCase();
    if (!['.pdf', '.zip', '.docx', '.xlsx'].includes(ext)) {
      return { success: false, error: 'শুধুমাত্র PDF, ZIP, DOCX বা XLSX ফাইল ওপেন করা যাবে।' };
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
