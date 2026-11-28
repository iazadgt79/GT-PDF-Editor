const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    center: true,
    show: true,
    title: 'PDF Pro Desktop',
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error(`[MAIN] did-fail-load: ${errorCode} ${errorDescription}`);
  });

  // Forward renderer console logs to stdout so we can see all actions and errors
  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log(`[RENDERER] ${message}`);
  });

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html');
    mainWindow.loadFile(indexPath);
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC: Open single PDF
ipcMain.handle('dialog:openPdf', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'পিডিএফ ফাইল সিলেক্ট করুন (Open PDF)',
      properties: ['openFile'],
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const filePath = result.filePaths[0];
    const fileBuffer = fs.readFileSync(filePath);
    return {
      filePath,
      fileName: path.basename(filePath),
      buffer: Array.from(new Uint8Array(fileBuffer))
    };
  } catch (err) {
    console.error('Error opening PDF:', err);
    return null;
  }
});

// IPC: Open multiple PDFs (for Multi-Merge)
ipcMain.handle('dialog:openMultiplePdfs', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'একাধিক পিডিএফ ফাইল সিলেক্ট করুন (Select PDFs to Merge)',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return [];
    }

    return result.filePaths.map((filePath) => {
      const fileBuffer = fs.readFileSync(filePath);
      return {
        filePath,
        fileName: path.basename(filePath),
        size: fileBuffer.length,
        buffer: Array.from(new Uint8Array(fileBuffer))
      };
    });
  } catch (err) {
    console.error('Error opening multiple PDFs:', err);
    return [];
  }
});

// IPC: Open PDF directly by path (for Recent Files)
ipcMain.handle('file:openPdfByPath', async (event, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { error: 'ফাইলটি আর ওই লোকেশনে পাওয়া যায়নি।' };
    }
    const fileBuffer = fs.readFileSync(filePath);
    return {
      filePath,
      fileName: path.basename(filePath),
      buffer: Array.from(new Uint8Array(fileBuffer))
    };
  } catch (err) {
    return { error: err.message };
  }
});

// IPC: Save PDF with dialog
ipcMain.handle('dialog:savePdf', async (event, { buffer, defaultName }) => {
  try {
    if (mainWindow) mainWindow.focus();

    const downloadsDir = app.getPath('downloads');
    const safeName = (defaultName || 'edited-document.pdf').replace(/[\\/:*?"<>|]/g, '_');
    const defaultPath = path.join(downloadsDir, safeName);

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'পিডিএফ সংরক্ষণ করুন (Save PDF)',
      defaultPath,
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    const uint8 = new Uint8Array(buffer);
    fs.writeFileSync(result.filePath, Buffer.from(uint8));
    console.log('[MAIN] Saved PDF successfully to:', result.filePath);
    return { success: true, filePath: result.filePath };
  } catch (err) {
    console.error('Error saving PDF file:', err);
    return { success: false, error: err.message };
  }
});

// IPC: Save any binary file (e.g. ZIP) with dialog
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

    fs.writeFileSync(result.filePath, Buffer.from(new Uint8Array(buffer)));
    return { success: true, filePath: result.filePath };
  } catch (err) {
    console.error('Error saving binary file:', err);
    return { success: false, error: err.message };
  }
});

// IPC: Save multiple files to a user-selected folder
ipcMain.handle('dialog:saveMultipleToFolder', async (event, { files }) => {
  try {
    if (mainWindow) mainWindow.focus();
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'ফাইলগুলো সেভ করার ফোল্ডার সিলেক্ট করুন',
      properties: ['openDirectory', 'createDirectory']
    });

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true };
    }

    const folderPath = result.filePaths[0];
    let savedCount = 0;

    for (const file of files) {
      const safeName = (file.name || `file_${savedCount + 1}`).replace(/[\\/:*?"<>|]/g, '_');
      const targetPath = path.join(folderPath, safeName);
      fs.writeFileSync(targetPath, Buffer.from(new Uint8Array(file.buffer)));
      savedCount++;
    }

    return { success: true, folderPath, count: savedCount };
  } catch (err) {
    console.error('Error saving multiple files:', err);
    return { success: false, error: err.message };
  }
});

// IPC: Quick Save PDF directly to Downloads
ipcMain.handle('file:quickSavePdf', async (event, { buffer, defaultName }) => {
  try {
    const downloadsDir = app.getPath('downloads');
    let safeName = (defaultName || 'edited-document.pdf').replace(/[\\/:*?"<>|]/g, '_');
    let targetPath = path.join(downloadsDir, safeName);

    if (fs.existsSync(targetPath)) {
      const parsed = path.parse(safeName);
      safeName = `${parsed.name}_${Date.now()}${parsed.ext}`;
      targetPath = path.join(downloadsDir, safeName);
    }

    const uint8 = new Uint8Array(buffer);
    fs.writeFileSync(targetPath, Buffer.from(uint8));
    console.log('[MAIN] Quick-saved PDF to:', targetPath);
    return { success: true, filePath: targetPath };
  } catch (err) {
    console.error('Error quick-saving PDF file:', err);
    return { success: false, error: err.message };
  }
});

// IPC: Open file in default system app
ipcMain.handle('shell:openFile', async (event, filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      await shell.openPath(filePath);
      return { success: true };
    }
    return { success: false, error: 'File not found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Show file or folder in Explorer
ipcMain.handle('shell:showInFolder', async (event, filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        await shell.openPath(filePath);
      } else {
        shell.showItemInFolder(filePath);
      }
      return { success: true };
    }
    return { success: false, error: 'File not found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
