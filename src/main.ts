

declare const puter: any;

interface DocMeta {
  id: string;
  name: string;
  size: number;
}

interface TaskItem {
  id: string;
  name: string;
  done: boolean;
  totalSec: number;
  remSec: number;
  notes: string;
  docs: DocMeta[];
}

interface AppState {
  deadline: string;
  days: Record<string, TaskItem[]>;
}

const STORAGE_KEY = 'calthi_v2';
const ALIAS_KEY = 'calthi_alias';
const DB_NAME = 'calthi_docs_db';
const STORE_NAME = 'files';

const el = (id: string) => document.getElementById(id) as any;

const datePicker = el('datePicker');
const deadlinePicker = el('deadlinePicker');
const openCalBtn = el('openCalBtn');
const calPanel = el('calPanel');
const prevMonthBtn = el('prevMonthBtn');
const nextMonthBtn = el('nextMonthBtn');
const calMonthTitle = el('calMonthTitle');
const calDays = el('calDays');
const taskInput = el('taskInput');
const hrsInput = el('hrsInput');
const minsInput = el('minsInput');
const secsInput = el('secsInput');
const addBtn = el('addBtn');
const missBtn = el('missBtn');
const copyAllBtn = el('copyAllBtn');
const warnBox = el('warnBox');
const listEl = el('list');

function localTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offset);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
function openDocDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putDocFile(record: { id: string; name: string; type: string; size: number; blob: Blob }) {
  const db = await openDocDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getDocFile(id: string): Promise<any> {
  const db = await openDocDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteDocFile(id: string) {
  const db = await openDocDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const AI_MODELS = [
  { id: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
  { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B' },
  { id: 'deepseek/deepseek-chat', label: 'DeepSeek V3' }
];

async function querySingleModel(model: { id: string; label: string }, prompt: string) {
  const start = performance.now();
  if (typeof puter === 'undefined' || !puter?.ai?.chat) {
    throw new Error('AI engine loading — refresh once and try again.');
  }
  const fullPrompt =
    'You are a concise, helpful study assistant for students. Give clear, structured points:\n\n' + prompt;

  const res = await puter.ai.chat(fullPrompt, { model: model.id });
  const ms = Math.round(performance.now() - start);
  const text =
    typeof res === 'string'
      ? res.trim()
      : (res?.message?.content || res?.toString() || '').trim();

  return { text: text || 'No response.', ms };
}
function loadState(): AppState {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      deadline: typeof raw.deadline === 'string' ? raw.deadline : '',
      days: raw.days && typeof raw.days === 'object' ? raw.days : {}
    };
  } catch {
    return { deadline: '', days: {} };
  }
}

const state = loadState();
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

const today = localTodayStr();
if (datePicker) datePicker.value = today;
if (deadlinePicker) deadlinePicker.value = state.deadline;

let calYear = Number(today.slice(0, 4));
let calMonth = Number(today.slice(5, 7)) - 1;

function showWarning(msg: string) {
  if (!warnBox) return;
  warnBox.textContent = msg;
  warnBox.style.display = 'block';
  setTimeout(() => {
    warnBox.style.display = 'none';
  }, 4500);
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    showWarning('Copied ' + label + ' to clipboard!');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showWarning('Copied ' + label + ' to clipboard!');
  }
}

let activeTimer: { id: string; interval: number } | null = null;

function stopActiveTimer() {
  if (activeTimer) {
    clearInterval(activeTimer.interval);
    activeTimer = null;
  }
}

function startTimer(item: TaskItem) {
  stopActiveTimer();
  if (item.remSec <= 0) item.remSec = item.totalSec || 1500;
  activeTimer = {
    id: item.id,
    interval: window.setInterval(() => {
      item.remSec = Math.max(0, item.remSec - 1);
      save();
      render();
      if (item.remSec === 0) {
        stopActiveTimer();
        showWarning('Time up for: ' + item.name);
      }
    }, 1000)
  };
  render();
}
function renderCalendar() {
  if (!calPanel || !calPanel.classList.contains('open')) return;
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  calMonthTitle.textContent = `${monthNames[calMonth]} ${calYear}`;
  calDays.innerHTML = '';

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
  const selected = datePicker.value;
  const todayStr = localTodayStr();

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-day empty-cell';
    calDays.appendChild(empty);
  }

  for (let d = 1; d <= totalDays; d++) {
    const ds = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-day';
    btn.textContent = String(d);

    if (ds === todayStr) btn.classList.add('today');
    if (ds === selected) btn.classList.add('selected');
    if (state.deadline && ds === state.deadline) btn.classList.add('deadline');
    if (state.days[ds] && state.days[ds].length > 0) btn.classList.add('has-tasks');

    btn.onclick = () => {
      stopActiveTimer();
      datePicker.value = ds;
      render();
    };
    calDays.appendChild(btn);
  }
}
function render() {
  if (!listEl || !datePicker) return;
  const date = datePicker.value || localTodayStr();
  if (!state.days[date]) state.days[date] = [];
  const items = state.days[date];

  listEl.innerHTML = '';
  renderCalendar();

  if (items.length === 0) {
    listEl.innerHTML = '<div class="empty">No items for this date. Add one above.</div>';
    return;
  }

  items.forEach((item, idx) => {
    if (!Array.isArray(item.docs)) item.docs = [];
    if (typeof item.notes !== 'string') item.notes = '';

    const li = document.createElement('li');
    if (item.done) li.className = 'done';

    const left = document.createElement('label');
    left.className = 'task-left';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = item.done;
    cb.onchange = () => {
      item.done = cb.checked;
      save();
      render();
    };
    const span = document.createElement('span');
    span.className = 'task-text';
    span.textContent = item.name;
    left.append(cb, span);

    const right = document.createElement('div');
    right.className = 'task-right';

    const isRunning = activeTimer?.id === item.id;
    const hmsGroup = document.createElement('div');
    hmsGroup.className = 't-hms-group';

    const hIn = document.createElement('input');
    const mIn = document.createElement('input');
    const sIn = document.createElement('input');
    [hIn, mIn, sIn].forEach((inp, i) => {
      inp.type = 'number';
      inp.className = 't-unit';
      inp.min = '0';
      inp.max = i === 0 ? '23' : '59';
      inp.disabled = isRunning;
    });
    hIn.value = String(Math.floor(item.totalSec / 3600));
    mIn.value = String(Math.floor((item.totalSec % 3600) / 60));
    sIn.value = String(item.totalSec % 60);

    const updateTotal = () => {
      const total =
        (Math.max(0, Number(hIn.value) || 0) * 3600) +
        (Math.max(0, Number(mIn.value) || 0) * 60) +
        Math.max(0, Number(sIn.value) || 0);
      item.totalSec = total;
      item.remSec = total;
      save();
      render();
    };
    [hIn, mIn, sIn].forEach(inp => (inp.onchange = updateTotal));
    hmsGroup.append(hIn, mIn, sIn);

    const clock = document.createElement('span');
    clock.className = 't-display';
    clock.textContent = formatTime(item.remSec);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 't-btn';
    toggleBtn.textContent = isRunning ? 'Pause' : 'Start';
    toggleBtn.onclick = () => (isRunning ? stopActiveTimer() : startTimer(item));

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 't-btn t-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.onclick = () => {
      if (isRunning) stopActiveTimer();
      item.remSec = item.totalSec;
      save();
      render();
    };

    const hasExtra = Boolean(item.notes.trim() || item.docs.length);
    const noteBtn = document.createElement('button');
    noteBtn.type = 'button';
    noteBtn.className = 't-btn note-btn';
    noteBtn.textContent = item.docs.length
      ? 'Notes (' + item.docs.length + ')'
      : hasExtra
        ? 'Notes •'
        : 'Notes';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 't-btn copy-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.onclick = () => copyText(item.notes.trim() ? item.name + '\n' + item.notes.trim() : item.name, '"' + item.name + '"');

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'del-btn';
    del.textContent = '✕';
    del.onclick = async () => {
      if (isRunning) stopActiveTimer();
      for (const d of item.docs) await deleteDocFile(d.id).catch(() => {});
      items.splice(idx, 1);
      save();
      render();
    };
    const noteDrawer = document.createElement('div');
    noteDrawer.className = 'drawer';

    const editorWrap = document.createElement('div');
    editorWrap.className = 'note-editor-wrap';

    const notesBox = document.createElement('textarea');
    notesBox.className = 'task-notes-box';
    notesBox.placeholder = 'Write notes, formulas, links — or click Ask AI inside...';
    notesBox.value = item.notes;
    notesBox.oninput = () => {
      item.notes = notesBox.value;
      noteBtn.textContent = item.docs.length
        ? 'Notes (' + item.docs.length + ')'
        : notesBox.value.trim()
          ? 'Notes •'
          : 'Notes';
      save();
    };

    const askAiBtn = document.createElement('button');
    askAiBtn.type = 'button';
    askAiBtn.className = 'ask-ai-inside-btn';
    askAiBtn.textContent = '✨ Ask AI';

    editorWrap.append(notesBox, askAiBtn);
    noteDrawer.appendChild(editorWrap);

    const aiWrap = document.createElement('div');
    aiWrap.className = 'ai-compare-wrap';

    const promptRow = document.createElement('div');
    promptRow.className = 'ai-prompt-row';
    const promptInput = document.createElement('input');
    promptInput.placeholder = 'Ask AI about "' + item.name + '"...';
    promptInput.value = 'Explain and give a quick study plan for: ' + item.name;
    const runAiBtn = document.createElement('button');
    runAiBtn.type = 'button';
    runAiBtn.textContent = 'Compare AIs';
    promptRow.append(promptInput, runAiBtn);

    const aiGrid = document.createElement('div');
    aiGrid.className = 'ai-grid';
    aiWrap.append(promptRow, aiGrid);
    noteDrawer.appendChild(aiWrap);

    askAiBtn.onclick = () => aiWrap.classList.toggle('open');

    runAiBtn.onclick = async () => {
      const q = promptInput.value.trim() || item.name;
      runAiBtn.disabled = true;
      runAiBtn.textContent = 'Comparing...';
      aiGrid.innerHTML = '';

      const cards = AI_MODELS.map(m => {
        const col = document.createElement('div');
        col.className = 'ai-col';
        const head = document.createElement('div');
        head.className = 'ai-col-head';
        head.innerHTML = '<span>' + m.label + '</span>';
        const body = document.createElement('div');
        body.className = 'ai-col-text';
        body.textContent = 'Thinking...';
        const foot = document.createElement('div');
        foot.className = 'ai-col-foot';
        col.append(head, body, foot);
        aiGrid.appendChild(col);
        return { model: m, col, head, body, foot, ok: false, text: '', ms: 99999 };
      });

      await Promise.all(
        cards.map(async c => {
          try {
            const res = await querySingleModel(c.model, q);
            c.ok = true;
            c.text = res.text;
            c.ms = res.ms;
            c.body.textContent = res.text;

            const writeBtn = document.createElement('button');
            writeBtn.type = 'button';
            writeBtn.className = 'write-note-btn';
            writeBtn.textContent = 'Write in Note';
            writeBtn.onclick = () => {
              const header = '[' + c.model.label + ']\n';
              item.notes = (item.notes.trim() ? item.notes.trim() + '\n\n' : '') + header + c.text;
              notesBox.value = item.notes;
              noteBtn.textContent = item.docs.length ? 'Notes (' + item.docs.length + ')' : 'Notes •';
              save();
              showWarning('Added ' + c.model.label + ' answer to notes!');
            };
            c.foot.appendChild(writeBtn);
          } catch (err: any) {
            c.body.textContent = 'Error: ' + (err.message || 'Failed');
          }
        })
      );

      const valid = cards.filter(c => c.ok && c.text.length > 20);
      if (valid.length > 0) {
        valid.sort((a, b) => (b.text.length / Math.max(b.ms, 400)) - (a.text.length / Math.max(a.ms, 400)));
        const winner = valid[0];
        winner.col.classList.add('best-pick');
        const tag = document.createElement('span');
        tag.className = 'best-tag';
        tag.textContent = '★ Best Pick';
        winner.head.appendChild(tag);
      }

      runAiBtn.disabled = false;
      runAiBtn.textContent = 'Compare AIs';
    };

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.multiple = true;
    fileInput.className = 'visually-hidden';

    const uploadLabel = document.createElement('label');
    uploadLabel.className = 'doc-upload-label';
    uploadLabel.style.marginTop = '8px';
    uploadLabel.textContent = '+ Attach Files';
    uploadLabel.onclick = () => fileInput.click();
    noteDrawer.append(uploadLabel, fileInput);

    fileInput.onchange = async () => {
      const files = fileInput.files ? Array.from(fileInput.files) : [];
      for (const f of files) {
        const id = Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        await putDocFile({ id, name: f.name, type: f.type, size: f.size, blob: f });
        item.docs.push({ id, name: f.name, size: f.size });
      }
      fileInput.value = '';
      save();
      render();
    };

    if (item.docs.length > 0) {
      const docList = document.createElement('div');
      docList.className = 'doc-list';
      docList.style.marginTop = '8px';

      item.docs.forEach((docMeta: DocMeta, dIdx: number) => {
        const row = document.createElement('div');
        row.className = 'doc-item';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'doc-name';
        nameSpan.textContent = docMeta.name + ' (' + formatBytes(docMeta.size) + ')';

        const actions = document.createElement('div');
        actions.className = 'doc-actions';

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.textContent = 'Open';
        openBtn.onclick = async () => {
          const rec = await getDocFile(docMeta.id);
          if (rec) window.open(URL.createObjectURL(rec.blob), '_blank', 'noopener');
        };

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 't-reset';
        dlBtn.textContent = 'Save';
        dlBtn.onclick = async () => {
          const rec = await getDocFile(docMeta.id);
          if (!rec) return;
          const url = URL.createObjectURL(rec.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = rec.name;
          a.click();
          URL.revokeObjectURL(url);
        };

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'del-btn';
        rmBtn.textContent = '✕';
        rmBtn.onclick = async () => {
          await deleteDocFile(docMeta.id).catch(() => {});
          item.docs.splice(dIdx, 1);
          save();
          render();
        };

        actions.append(openBtn, dlBtn, rmBtn);
        row.append(nameSpan, actions);
        docList.appendChild(row);
      });

      noteDrawer.appendChild(docList);
    }

    noteBtn.onclick = () => noteDrawer.classList.toggle('open');

    right.append(hmsGroup, clock, toggleBtn, resetBtn, noteBtn, copyBtn, del);
    li.append(left, right, noteDrawer);
    listEl.appendChild(li);
  });
}
function addTask() {
  const name = taskInput.value.trim();
  if (!name) return;
  const h = Math.max(0, Number(hrsInput.value) || 0);
  const m = Math.max(0, Number(minsInput.value) || 0);
  const s = Math.max(0, Number(secsInput.value) || 0);
  const totalSec = h * 3600 + m * 60 + s;

  const date = datePicker.value || localTodayStr();
  if (!state.days[date]) state.days[date] = [];
  state.days[date].push({
    id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    name,
    done: false,
    totalSec,
    remSec: totalSec,
    notes: '',
    docs: []
  });

  taskInput.value = '';
  save();
  render();
}

if (addBtn) addBtn.onclick = addTask;
if (taskInput) {
  taskInput.onkeydown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') addTask();
  };
}

if (datePicker) {
  datePicker.onchange = () => {
    stopActiveTimer();
    const v = datePicker.value;
    if (v) {
      calYear = Number(v.slice(0, 4));
      calMonth = Number(v.slice(5, 7)) - 1;
    }
    render();
  };
}

if (deadlinePicker) {
  deadlinePicker.onchange = () => {
    state.deadline = deadlinePicker.value;
    save();
    renderCalendar();
  };
}

if (openCalBtn && calPanel) {
  openCalBtn.onclick = () => {
    calPanel.classList.toggle('open');
    renderCalendar();
  };
}

if (prevMonthBtn) {
  prevMonthBtn.onclick = () => {
    calMonth--;
    if (calMonth < 0) {
      calMonth = 11;
      calYear--;
    }
    renderCalendar();
  };
}

if (nextMonthBtn) {
  nextMonthBtn.onclick = () => {
    calMonth++;
    if (calMonth > 11) {
      calMonth = 0;
      calYear++;
    }
    renderCalendar();
  };
}

if (missBtn) {
  missBtn.onclick = () => {
    stopActiveTimer();
    const cur = datePicker.value || localTodayStr();
    const items = state.days[cur] || [];
    const unfinished = items.filter(t => !t.done);
    if (unfinished.length === 0) {
      showWarning('No unfinished tasks to move!');
      return;
    }

    const nextDate = addDays(cur, 1);
    if (!state.days[nextDate]) state.days[nextDate] = [];
    state.days[nextDate].push(...unfinished);
    state.days[cur] = items.filter(t => t.done);

    datePicker.value = nextDate;
    calYear = Number(nextDate.slice(0, 4));
    calMonth = Number(nextDate.slice(5, 7)) - 1;
    save();
    render();

    if (state.deadline && nextDate > state.deadline) {
      showWarning('Alert: Shifted tasks crossed your deadline (' + state.deadline + ')!');
    } else {
      showWarning('Moved ' + unfinished.length + ' unfinished task(s) to ' + nextDate + '.');
    }
  };
}

if (copyAllBtn) {
  copyAllBtn.onclick = () => {
    const cur = datePicker.value || localTodayStr();
    const items = state.days[cur] || [];
    if (items.length === 0) {
      showWarning('Nothing to copy for ' + cur);
      return;
    }
    const lines = items.map((t, i) => {
      const mark = t.done ? '[x]' : '[ ]';
      const noteLine = t.notes.trim() ? '\n    Notes: ' + t.notes.trim() : '';
      return `${i + 1}. ${mark} ${t.name} (${formatTime(t.remSec)})${noteLine}`;
    });
    copyText(`CALTHI Plan (${cur}):\n` + lines.join('\n'), 'day plan');
  };
}

// Left Slide-Out Menu & Header Nickname
const menuBtn = el('menuBtn');
const sideMenu = el('sideMenu');
const menuBackdrop = el('menuBackdrop');
const closeMenuBtn = el('closeMenuBtn');
const headerUser = el('headerUser');

if (menuBtn && sideMenu && menuBackdrop) {
  menuBtn.onclick = () => {
    sideMenu.classList.add('open');
    menuBackdrop.classList.add('open');
  };
  const closeMenu = () => {
    sideMenu.classList.remove('open');
    menuBackdrop.classList.remove('open');
  };
  if (closeMenuBtn) closeMenuBtn.onclick = closeMenu;
  menuBackdrop.onclick = closeMenu;
}

if (headerUser) {
  const savedAlias = (localStorage.getItem(ALIAS_KEY) || '').trim();
  if (savedAlias) {
    headerUser.textContent = 'Hi, ' + savedAlias;
    headerUser.style.display = 'block';
  }
}

// Top-Right Transparent Wallpaper Picker
const wpClearBtn = el('wpClearBtn');
const wpInput = el('wpInput');
let currentWpUrl: string | null = null;

async function applySavedWallpaper() {
  try {
    const rec = await getDocFile('calthi_wallpaper');
    if (currentWpUrl) URL.revokeObjectURL(currentWpUrl);
    if (!rec || !rec.blob) {
      document.body.style.backgroundImage = '';
      document.body.classList.remove('has-wallpaper');
      if (wpClearBtn) wpClearBtn.style.display = 'none';
      return;
    }
    currentWpUrl = URL.createObjectURL(rec.blob);
    document.body.style.backgroundImage = 'url("' + currentWpUrl + '")';
    document.body.classList.add('has-wallpaper');
    if (wpClearBtn) wpClearBtn.style.display = 'inline-block';
  } catch {}
}

if (wpInput) {
  wpInput.onchange = async () => {
    const file = wpInput.files && wpInput.files[0];
    if (!file) return;
    await putDocFile({ id: 'calthi_wallpaper', name: file.name, type: file.type, size: file.size, blob: file });
    wpInput.value = '';
    await applySavedWallpaper();
    showWarning('Wallpaper updated!');
  };
}

if (wpClearBtn) {
  wpClearBtn.onclick = async () => {
    await deleteDocFile('calthi_wallpaper').catch(() => {});
    await applySavedWallpaper();
    showWarning('Wallpaper reset to default black.');
  };
}

applySavedWallpaper();
render();
