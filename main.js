const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { calculateResizeBounds } = require('./resize-geometry');

let mainWindow;
let resizeSession = null;
let resizeTimer = null;

// Keep all app data in the project/dist directory instead of AppData.
// Portable and unpacked builds intentionally share the same data folder.
const executableDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
const unpackedParentDir = path.dirname(executableDir);
const isUnpackedBuild = /^win-unpacked(?:[-.].*)?$/i.test(path.basename(executableDir));
const isVersionedBuildDir = /^(?:fast|build|release)-/i.test(path.basename(unpackedParentDir));
const packagedDataDir = isUnpackedBuild
  ? (isVersionedBuildDir ? path.dirname(unpackedParentDir) : unpackedParentDir)
  : executableDir;
const dataRoot = process.env.TODO_TEST_DATA_DIR
  || (app.isPackaged ? path.join(packagedDataDir, 'data') : path.join(__dirname, 'data'));
const legacyDataRoot = path.join(app.getPath('appData'), 'mori-daily-todo');
const legacyLocalStorage = path.join(legacyDataRoot, 'Local Storage');
const localStorageRoot = path.join(dataRoot, 'Local Storage');
const sessionDataRoot = path.join(dataRoot, 'Session Data');

// Preserve existing tasks on the first launch after changing the storage location.
if (!fs.existsSync(localStorageRoot) && fs.existsSync(legacyLocalStorage)) {
  try {
    fs.mkdirSync(dataRoot, { recursive: true });
    fs.cpSync(legacyLocalStorage, localStorageRoot, {
      recursive: true,
      filter: (source) => path.basename(source) !== 'LOCK'
    });
  } catch (error) {
    console.warn('旧数据迁移失败，将使用新的项目内数据目录。', error);
  }
}

fs.mkdirSync(dataRoot, { recursive: true });
fs.mkdirSync(sessionDataRoot, { recursive: true });
app.setPath('userData', dataRoot);
app.setPath('sessionData', sessionDataRoot);

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 348,
    height: 540,
    minWidth: 300,
    minHeight: 420,
    x: Math.max(0, width - 376),
    y: 28,
    frame: false,
    transparent: false,
    resizable: true,
    thickFrame: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    backgroundColor: '#f9faf5',
    title: process.env.TODO_TEST_TITLE || '今日清单',
    icon: path.join(__dirname, 'assets', 'app-icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
  if (process.env.TODO_RESIZE_AUDIT === '1') {
    const updateAuditTitle = () => {
      const [windowWidth, windowHeight] = mainWindow.getSize();
      mainWindow.setTitle(`缩放验收-${windowWidth}x${windowHeight}`);
    };
    mainWindow.webContents.once('did-finish-load', updateAuditTitle);
    mainWindow.on('resize', updateAuditTitle);
  }
  mainWindow.once('ready-to-show', () => mainWindow.show());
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

ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:close', () => mainWindow?.close());
ipcMain.on('window:resize-start', (_event, edge) => {
  if (!mainWindow || mainWindow.isMaximized()) return;
  if (!['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].includes(edge)) return;
  if (resizeTimer) clearInterval(resizeTimer);
  resizeSession = { edge, cursor: screen.getCursorScreenPoint(), bounds: mainWindow.getBounds() };
  resizeTimer = setInterval(() => {
    if (!mainWindow || !resizeSession || mainWindow.isMaximized()) return;
    const [minWidth, minHeight] = mainWindow.getMinimumSize();
    mainWindow.setBounds(calculateResizeBounds(
      resizeSession.edge,
      resizeSession.bounds,
      resizeSession.cursor,
      screen.getCursorScreenPoint(),
      { width: minWidth, height: minHeight }
    ), false);
  }, 16);
});
ipcMain.on('window:resize-update', (_event, cursor) => {
  if (!mainWindow || !resizeSession || mainWindow.isMaximized()) return;
  const [minWidth, minHeight] = mainWindow.getMinimumSize();
  mainWindow.setBounds(calculateResizeBounds(
    resizeSession.edge,
    resizeSession.bounds,
    resizeSession.cursor,
    cursor,
    { width: minWidth, height: minHeight }
  ), false);
});
ipcMain.on('window:resize-end', () => {
  if (resizeTimer) clearInterval(resizeTimer);
  resizeTimer = null;
  resizeSession = null;
});
ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() ?? false);
ipcMain.handle('window:toggle-pin', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  return next;
});
ipcMain.handle('window:is-pinned', () => mainWindow?.isAlwaysOnTop() ?? false);
