const STORAGE_KEY = 'mori-daily-todo-v1';
const weekNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const $ = (selector) => document.querySelector(selector);
const state = loadState();
let selectedDate = todayKey();

function todayKey() {
  const now = new Date();
  return toDateKey(now);
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fromDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed?.tasks && Array.isArray(parsed.tasks)) return parsed;
  } catch (_) {}
  return { tasks: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function dateLabel(key) {
  const date = fromDateKey(key);
  const today = todayKey();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === today) return '今天';
  if (key === toDateKey(yesterday)) return '昨天';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatTime(iso) {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function renderMain() {
  const date = fromDateKey(selectedDate);
  $('#dateTitle').textContent = `${date.getMonth() + 1}月${date.getDate()}日`;
  $('#dateSubtitle').textContent = `${weekNames[date.getDay()]} · ${selectedDate === todayKey() ? '今天' : date.getFullYear() + '年'}`;

  const tasks = state.tasks
    .filter((task) => task.date === selectedDate)
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.createdAt.localeCompare(b.createdAt));
  const done = tasks.filter((task) => task.completed).length;
  const ratio = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  $('#progressText').textContent = `${done} / ${tasks.length}`;
  $('#progressBar').style.width = `${ratio}%`;
  $('#progressMessage').textContent = tasks.length === 0
    ? '轻轻开始，完成第一件事'
    : ratio === 100 ? '今天的清单，漂亮收尾' : ratio >= 50 ? '已经过半，继续保持' : '一步一步，慢慢来';

  const list = $('#taskList');
  list.replaceChildren();
  $('#emptyState').classList.toggle('hidden', tasks.length > 0);

  for (const task of tasks) {
    const item = $('#taskTemplate').content.firstElementChild.cloneNode(true);
    item.classList.toggle('completed', task.completed);
    item.querySelector('p').textContent = task.text;
    item.querySelector('small').textContent = task.completed
      ? `完成于 ${formatTime(task.completedAt)}`
      : `创建于 ${formatTime(task.createdAt)}`;
    item.querySelector('.check-button').addEventListener('click', () => toggleTask(task.id));
    item.querySelector('.delete-button').addEventListener('click', () => deleteTask(task.id));
    list.appendChild(item);
  }
}

function addTask(text) {
  const clean = text.trim();
  if (!clean) return;
  const now = new Date().toISOString();
  state.tasks.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    text: clean,
    date: selectedDate,
    completed: false,
    createdAt: now,
    completedAt: null
  });
  saveState();
  renderMain();
}

function toggleTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  task.completed = !task.completed;
  task.completedAt = task.completed ? new Date().toISOString() : null;
  saveState();
  renderMain();
}

function deleteTask(id) {
  const index = state.tasks.findIndex((item) => item.id === id);
  if (index < 0) return;
  state.tasks.splice(index, 1);
  saveState();
  renderMain();
}

function moveDate(offset) {
  const date = fromDateKey(selectedDate);
  date.setDate(date.getDate() + offset);
  selectedDate = toDateKey(date);
  renderMain();
}

function renderHistory() {
  const query = $('#historySearch').value.trim().toLowerCase();
  const completed = state.tasks.filter((task) => task.completed);
  const matched = completed.filter((task) => task.text.toLowerCase().includes(query));
  const grouped = Object.groupBy
    ? Object.groupBy(matched, (task) => task.date)
    : matched.reduce((groups, task) => ((groups[task.date] ||= []).push(task), groups), {});

  $('#totalDone').textContent = completed.length;
  $('#activeDays').textContent = new Set(completed.map((task) => task.date)).size;
  $('#streakDays').textContent = calculateStreak(completed);

  const list = $('#historyList');
  list.replaceChildren();
  const dates = Object.keys(grouped).sort().reverse();
  if (!dates.length) {
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.textContent = query ? '没有找到相关足迹' : '完成的任务会在这里留下足迹';
    list.appendChild(empty);
    return;
  }

  for (const key of dates) {
    const group = document.createElement('section');
    group.className = 'history-day';
    const heading = document.createElement('h2');
    heading.className = 'history-date';
    const date = fromDateKey(key);
    heading.innerHTML = `<span>${dateLabel(key)} · ${weekNames[date.getDay()]}</span><span>${grouped[key].length} 件</span>`;
    group.appendChild(heading);
    grouped[key]
      .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
      .forEach((task, index) => {
        const row = document.createElement('div');
        row.className = 'history-task';
        const number = document.createElement('span');
        number.className = 'history-number';
        number.textContent = String(index + 1).padStart(2, '0');
        const text = document.createElement('span');
        text.className = 'history-task-text';
        text.textContent = task.text;
        row.append(number, text);
        group.appendChild(row);
      });
    list.appendChild(group);
  }
}

function calculateStreak(completed) {
  const days = new Set(completed.map((task) => task.date));
  let cursor = new Date();
  if (!days.has(toDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(toDateKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function showView(view) {
  const history = view === 'history';
  $('#mainView').classList.toggle('hidden', history);
  $('#historyView').classList.toggle('hidden', !history);
  $('#todayTab').classList.toggle('active', !history);
  $('#historyTab').classList.toggle('active', history);
  if (history) renderHistory();
}

$('#addForm').addEventListener('submit', (event) => {
  event.preventDefault();
  addTask($('#taskInput').value);
  $('#taskInput').value = '';
  $('#taskInput').focus();
});
$('#prevDay').addEventListener('click', () => moveDate(-1));
$('#nextDay').addEventListener('click', () => moveDate(1));
$('#dateButton').addEventListener('click', () => { selectedDate = todayKey(); renderMain(); });
$('#todayTab').addEventListener('click', () => showView('today'));
$('#historyTab').addEventListener('click', () => showView('history'));
$('#backBtn').addEventListener('click', () => showView('today'));
$('#historySearch').addEventListener('input', renderHistory);
$('#minBtn').addEventListener('click', () => window.desktop.minimize());
$('#maxBtn').addEventListener('click', toggleMaximize);
$('#closeBtn').addEventListener('click', () => window.desktop.close());
$('.titlebar').addEventListener('dblclick', (event) => {
  if (!event.target.closest('.window-actions')) toggleMaximize();
});
$('#pinBtn').addEventListener('click', async () => {
  const pinned = await window.desktop.togglePin();
  $('#pinBtn').classList.toggle('active', pinned);
  $('#pinBtn').title = pinned ? '取消置顶' : '置顶窗口';
});

window.desktop.isPinned().then((pinned) => $('#pinBtn').classList.toggle('active', pinned));
window.desktop.isMaximized().then(updateMaximizeButton);
renderMain();

async function toggleMaximize() {
  updateMaximizeButton(await window.desktop.toggleMaximize());
}

function updateMaximizeButton(maximized) {
  $('#maxBtn').classList.toggle('restoring', maximized);
  $('#maxBtn').title = maximized ? '还原' : '最大化';
  $('#maxBtn').setAttribute('aria-label', maximized ? '还原' : '最大化');
}

for (const handle of document.querySelectorAll('.resize-handle')) {
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    window.desktop.startResize(handle.dataset.edge);
  });
  handle.addEventListener('pointermove', (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    window.desktop.updateResize({ x: event.screenX, y: event.screenY });
  });
  handle.addEventListener('pointerup', () => window.desktop.endResize());
  handle.addEventListener('pointercancel', () => window.desktop.endResize());
}
