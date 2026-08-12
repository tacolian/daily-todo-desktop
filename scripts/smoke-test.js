const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const outputDir = path.join(projectRoot, 'test-output');
app.setPath('userData', path.join(outputDir, '.smoke-user-data'));

const waitForPaint = (window) => window.webContents.executeJavaScript(`new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
})`);

async function run() {
  fs.mkdirSync(outputDir, { recursive: true });

  ipcMain.on('window:minimize', () => {});
  ipcMain.on('window:close', () => {});
  ipcMain.handle('window:toggle-maximize', () => false);
  ipcMain.handle('window:is-maximized', () => false);
  ipcMain.handle('window:toggle-pin', () => true);
  ipcMain.handle('window:is-pinned', () => true);

  const window = new BrowserWindow({
    width: 348,
    height: 540,
    show: false,
    webPreferences: {
      preload: path.join(projectRoot, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  await window.loadFile(path.join(projectRoot, 'index.html'));
  await window.webContents.executeJavaScript('localStorage.clear()');
  await window.reload();

  const initial = await window.webContents.executeJavaScript(`({
    title: document.querySelector('#dateTitle').textContent,
    taskCount: document.querySelectorAll('.task-item').length,
    emptyVisible: !document.querySelector('#emptyState').classList.contains('hidden')
  })`);

  const afterAdd = await window.webContents.executeJavaScript(`(() => {
    const input = document.querySelector('#taskInput');
    input.value = '完成今日清单的第一次测试';
    document.querySelector('#addForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return {
      taskCount: document.querySelectorAll('.task-item').length,
      taskText: document.querySelector('.task-content p')?.textContent,
      progress: document.querySelector('#progressText').textContent
    };
  })()`);

  await window.webContents.executeJavaScript(`document.querySelector('.check-button').click()`);
  await waitForPaint(window);
  const completed = await window.webContents.executeJavaScript(`({
    completed: document.querySelector('.task-item').classList.contains('completed'),
    progress: document.querySelector('#progressText').textContent,
    message: document.querySelector('#progressMessage').textContent
  })`);

  const todayImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDir, 'today.png'), todayImage.toPNG());

  await window.webContents.executeJavaScript(`document.querySelector('#historyTab').click()`);
  await waitForPaint(window);
  const history = await window.webContents.executeJavaScript(`({
    visible: !document.querySelector('#historyView').classList.contains('hidden'),
    totalDone: document.querySelector('#totalDone').textContent,
    historyNumber: document.querySelector('.history-number')?.textContent,
    historyTask: document.querySelector('.history-task-text')?.textContent
  })`);

  const historyImage = await window.webContents.capturePage();
  fs.writeFileSync(path.join(outputDir, 'history.png'), historyImage.toPNG());

  const result = { initial, afterAdd, completed, history };
  const passed = initial.taskCount === 0
    && initial.emptyVisible
    && afterAdd.taskCount === 1
    && afterAdd.taskText === '完成今日清单的第一次测试'
    && afterAdd.progress === '0 / 1'
    && completed.completed
    && completed.progress === '1 / 1'
    && history.visible
    && history.totalDone === '1'
    && history.historyNumber === '01'
    && history.historyTask === '完成今日清单的第一次测试';

  console.log(JSON.stringify({ passed, ...result }, null, 2));
  window.destroy();
  app.exit(passed ? 0 : 1);
}

app.whenReady().then(run).catch((error) => {
  console.error(error);
  app.exit(1);
});
