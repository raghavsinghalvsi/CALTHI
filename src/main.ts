interface DocMeta {
  id: string;
  name: string;
  size: number;
}

const STORAGE_KEY = 'calthi_v2';
const MIN_DATE = '2020-01-01';
const MAX_DATE = '2099-12-31';
const DB_NAME = 'calthi_docs_db';

function openDocsDB(): any {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putDocFile(record: any) {
  const db = await openDocsDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(record);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function getDocFile(id: string): Promise<any> {
  const db = await openDocsDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const req = tx.objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteDocFile(id: string) {
  const db = await openDocsDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function localDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function nextDateStr(dateStr: string): string {
  const p = dateStr.split('-').map(Number);
  const dt = new Date(p.at(0) || 2026, (p.at(1) || 1) - 1, p.at(2) || 1);
  dt.setDate(dt.getDate() + 1);
  return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
}

function isValidDateStr(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val) && val >= MIN_DATE && val <= MAX_DATE;
}

function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function copyText(text: string, label: string) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showWarning('Copied ' + label + '!')).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text: string, label: string) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showWarning('Copied ' + label + '!');
}

const state: any = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      deadline: typeof parsed.deadline === 'string' ? parsed.deadline : '',
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {}
    };
  } catch {
    return { deadline: '', days: {} };
  }
})();

const el = (id: string): any => document.getElementById(id);
const datePicker = el('datePicker');
const openCalBtn = el('openCalBtn');
const calPanel = el('calPanel');
const calMonthTitle = el('calMonthTitle');
const calDays = el('calDays');
const prevMonthBtn = el('prevMonthBtn');
const nextMonthBtn = el('nextMonthBtn');
const deadlinePicker = el('deadlinePicker');
const taskInput = el('taskInput');
const hrsInput = el('hrsInput');
const minsInput = el('minsInput');
const secsInput = el('secsInput');
const addBtn = el('addBtn');
const missBtn = el('missBtn');
const copyAllBtn = el('copyAllBtn');
const listEl = el('list');
const warnBox = el('warnBox');

datePicker.value = localDateStr(0);
deadlinePicker.value = isValidDateStr(state.deadline) ? state.deadline : '';

let calViewYear = Number(datePicker.value.slice(0, 4));
let calViewMonth = Number(datePicker.value.slice(5, 7)) - 1;
let activeTimer: any = null;

function stopActiveTimer() {
  if (activeTimer) {
    window.clearInterval(activeTimer.intervalId);
    activeTimer = null;
  }
}

function showWarning(msg: string) {
  warnBox.textContent = msg;
  warnBox.style.display = msg ? 'block' : 'none';
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (calPanel.classList.contains('open')) renderCalendar();
}
function renderCalendar() {
  const months = new Array('January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December');
  calMonthTitle.textContent = months.at(calViewMonth) + ' ' + calViewYear;
  calDays.innerHTML = '';
  const firstDay = new Date(calViewYear, calViewMonth, 1).getDay();
  const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
  const todayStr = localDateStr(0);

  for (let i = 0; i < firstDay; i++) {
    const blank = document.createElement('div');
    blank.className = 'cal-day empty-cell';
    calDays.appendChild(blank);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = calViewYear + '-' + pad2(calViewMonth + 1) + '-' + pad2(d);
    const cell = document.createElement('button');
    cell.type = 'button'; cell.className = 'cal-day'; cell.textContent = String(d);
    if (dateStr === todayStr) cell.classList.add('today');
    if (dateStr === datePicker.value) cell.classList.add('selected');
    if (state.deadline && dateStr === state.deadline) cell.classList.add('deadline');
    if (Array.isArray(state.days[dateStr]) && state.days[dateStr].length > 0) cell.classList.add('has-tasks');
    cell.onclick = () => {
      stopActiveTimer(); datePicker.value = dateStr;
      calPanel.classList.remove('open'); openCalBtn.textContent = 'Open Calendar'; render();
    };
    calDays.appendChild(cell);
  }
}

openCalBtn.onclick = () => {
  const isOpen = calPanel.classList.toggle('open');
  openCalBtn.textContent = isOpen ? 'Close Calendar' : 'Open Calendar';
  if (isOpen) { calViewYear = Number(datePicker.value.slice(0, 4)); calViewMonth = Number(datePicker.value.slice(5, 7)) - 1; renderCalendar(); }
};
prevMonthBtn.onclick = () => { calViewMonth--; if (calViewMonth < 0) { calViewMonth = 11; calViewYear = Math.max(2020, calViewYear - 1); } renderCalendar(); };
nextMonthBtn.onclick = () => { calViewMonth++; if (calViewMonth > 11) { calViewMonth = 0; calViewYear = Math.min(2099, calViewYear + 1); } renderCalendar(); };

function render() {
  const cur = datePicker.value;
  const items: any[] = Array.isArray(state.days[cur]) ? state.days[cur] : new Array();
  listEl.innerHTML = '';
  if (state.deadline && cur > state.deadline && items.some(i => !i.done)) {
    showWarning('Overload: You have unfinished items past your deadline (' + state.deadline + ').');
  } else {
    showWarning('');
  }
  if (items.length === 0) { listEl.innerHTML = '<div class="empty">Nothing saved for this date yet.</div>'; return; }

  items.forEach((item, idx) => {
    if (typeof item.totalSec !== 'number') item.totalSec = (typeof item.mins === 'number' ? item.mins : 25) * 60;
    if (typeof item.remSec !== 'number') item.remSec = item.totalSec;
    if (typeof item.notes !== 'string') item.notes = '';
    if (!Array.isArray(item.docs)) item.docs = new Array();

    const isRunning = activeTimer && activeTimer.date === cur && activeTimer.idx === idx;
    const li = document.createElement('li');
    if (item.done) li.classList.add('done');

    const left = document.createElement('label'); left.className = 'task-left';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = item.done;
    cb.onchange = () => { if (isRunning) stopActiveTimer(); item.done = cb.checked; save(); render(); };
    const span = document.createElement('span'); span.className = 'task-text'; span.textContent = item.name;
    left.append(cb, span);

    const right = document.createElement('div'); right.className = 'task-right';
    const hmsGroup = document.createElement('div'); hmsGroup.className = 't-hms-group';
    const makeUnit = (val: number, max: number, title: string) => {
      const b = document.createElement('input'); b.type = 'number'; b.className = 't-unit'; b.min = '0'; b.max = String(max);
      b.value = String(val); b.title = title; b.disabled = Boolean(isRunning); return b;
    };
    const hBox = makeUnit(Math.floor(item.totalSec / 3600), 23, 'Hours');
    const mBox = makeUnit(Math.floor((item.totalSec % 3600) / 60), 59, 'Minutes');
    const sBox = makeUnit(item.totalSec % 60, 59, 'Seconds');
    const syncHMS = () => {
      const tot = Math.min(23, Math.max(0, parseInt(hBox.value, 10) || 0)) * 3600
        + Math.min(59, Math.max(0, parseInt(mBox.value, 10) || 0)) * 60
        + Math.min(59, Math.max(0, parseInt(sBox.value, 10) || 0));
      item.totalSec = tot > 0 ? tot : 60; item.remSec = item.totalSec; save(); render();
    };
    hBox.onchange = syncHMS; mBox.onchange = syncHMS; sBox.onchange = syncHMS;
    hmsGroup.append(hBox, mBox, sBox);

    const clock = document.createElement('span'); clock.className = 't-display'; clock.id = 'clock-' + idx; clock.textContent = formatClock(item.remSec);
    const toggleBtn = document.createElement('button'); toggleBtn.className = 't-btn'; toggleBtn.textContent = isRunning ? 'Pause' : 'Start';
    toggleBtn.onclick = () => {
      if (isRunning) { stopActiveTimer(); save(); render(); return; }
      stopActiveTimer();
      if (item.remSec <= 0) item.remSec = item.totalSec;
      const intervalId = window.setInterval(() => {
        if (item.remSec <= 0) { stopActiveTimer(); save(); render(); showWarning('Time up for "' + item.name + '"!'); return; }
        item.remSec--; save();
        const cEl = document.getElementById('clock-' + idx);
        if (cEl) cEl.textContent = formatClock(item.remSec);
      }, 1000);
      activeTimer = { date: cur, idx, intervalId }; render();
    };

    const resetBtn = document.createElement('button'); resetBtn.className = 't-btn t-reset'; resetBtn.textContent = '↺';
    resetBtn.onclick = () => { if (isRunning) stopActiveTimer(); item.remSec = item.totalSec; save(); render(); };

    right.append(hmsGroup, clock, toggleBtn, resetBtn);

    item.docs.forEach((docMeta: DocMeta, dIdx: number) => {
      const row = document.createElement('div'); row.className = 'doc-item';
      const nameSpan = document.createElement('span'); nameSpan.className = 'doc-name'; nameSpan.textContent = docMeta.name + ' (' + formatBytes(docMeta.size) + ')';
      const actions = document.createElement('div'); actions.className = 'doc-actions';
      const openBtn = document.createElement('button'); openBtn.type = 'button'; openBtn.textContent = 'Open';
      openBtn.onclick = async () => { const rec = await getDocFile(docMeta.id); if (rec) window.open(URL.createObjectURL(rec.blob), '_blank', 'noopener'); };
      const dlBtn = document.createElement('button'); dlBtn.type = 'button'; dlBtn.className = 't-reset'; dlBtn.textContent = 'Save';
      dlBtn.onclick = async () => { const rec = await getDocFile(docMeta.id); if (!rec) return; const url = URL.createObjectURL(rec.blob); const a = document.createElement('a'); a.href = url; a.download = rec.name; a.click(); URL.revokeObjectURL(url); };
      const rmBtn = document.createElement('button'); rmBtn.type = 'button'; rmBtn.className = 'del-btn'; rmBtn.textContent = '✕';
      rmBtn.onclick = async () => { await deleteDocFile(docMeta.id).catch(() => {}); item.docs.splice(dIdx, 1); save(); render(); };
      actions.append(openBtn, dlBtn, rmBtn);
      row.append(nameSpan, actions);
      li.append(row);
    });

    li.append(left, right);
    listEl.appendChild(li);
  });
}
function addItem() {
  const text = taskInput.value.trim();
  if (!text) return;
  const h = hrsInput ? Math.min(23, Math.max(0, parseInt(hrsInput.value, 10) || 0)) : 0;
  const m = minsInput ? Math.min(59, Math.max(0, parseInt(minsInput.value, 10) || 0)) : 25;
  const s = secsInput ? Math.min(59, Math.max(0, parseInt(secsInput.value, 10) || 0)) : 0;
  const totalSec = h * 3600 + m * 60 + s > 0 ? h * 3600 + m * 60 + s : 1500;
  const cur = isValidDateStr(datePicker.value) ? datePicker.value : localDateStr(0);
  datePicker.value = cur;
  if (!Array.isArray(state.days[cur])) state.days[cur] = [];
  state.days[cur].push({ name: text, done: false, totalSec, remSec: totalSec, notes: '', docs: [] });
  taskInput.value = '';
  save();
  render();
}

addBtn.onclick = addItem;
taskInput.onkeydown = (e: KeyboardEvent) => { if (e.key === 'Enter') addItem(); };

copyAllBtn.onclick = () => {
  const cur = datePicker.value;
  const items: any[] = Array.isArray(state.days[cur]) ? state.days[cur] : new Array();
  if (items.length === 0) { showWarning('Nothing on ' + cur + ' to copy.'); return; }
  const lines = items.map(i => (i.done ? '[Done] ' : '[ ] ') + i.name + ' (' + formatClock(i.totalSec || 1500) + ')' + (i.notes?.trim() ? '\n   ' + i.notes.trim().replace(/\n/g, '\n   ') : ''));
  copyText('CALTHI — ' + cur + '\n' + lines.join('\n'), 'full day plan');
};

datePicker.onchange = () => {
  stopActiveTimer();
  if (!isValidDateStr(datePicker.value)) datePicker.value = localDateStr(0);
  if (calPanel.classList.contains('open')) {
    calViewYear = Number(datePicker.value.slice(0, 4));
    calViewMonth = Number(datePicker.value.slice(5, 7)) - 1;
    renderCalendar();
  }
  render();
};

deadlinePicker.onchange = () => {
  if (deadlinePicker.value && !isValidDateStr(deadlinePicker.value)) {
    deadlinePicker.value = state.deadline || '';
    return;
  }
  state.deadline = deadlinePicker.value;
  save();
  render();
};

missBtn.onclick = () => {
  stopActiveTimer();
  const cur = datePicker.value;
  if (!isValidDateStr(cur)) return;
  const items: any[] = Array.isArray(state.days[cur]) ? state.days[cur] : new Array();
  const unfinished = items.filter(i => !i.done);
  if (unfinished.length === 0) { showWarning('No unfinished items on this date to shift.'); return; }
  const tomorrow = nextDateStr(cur);
  if (!isValidDateStr(tomorrow)) { showWarning('Cannot shift past max supported date (2099-12-31).'); return; }
  state.days[cur] = items.filter(i => i.done);
  if (!Array.isArray(state.days[tomorrow])) state.days[tomorrow] = new Array();
  state.days[tomorrow].push(...unfinished);
  datePicker.value = tomorrow;
  save();
  render();
  if (state.deadline && tomorrow > state.deadline) {
    showWarning('Shifted ' + unfinished.length + ' item(s) to ' + tomorrow + ' — crosses your ' + state.deadline + ' deadline!');
  }
};

const menuBtn = el('menuBtn');
const sideMenu = el('sideMenu');
const menuBackdrop = el('menuBackdrop');
const closeMenuBtn = el('closeMenuBtn');
const aliasInput = el('aliasInput');
const saveAliasBtn = el('saveAliasBtn');
const aliasStatus = el('aliasStatus');

const pageSlides = Array.from(document.querySelectorAll('.page-slide')) as HTMLElement[];

function closeAllSlides() {
  sideMenu.classList.remove('open');
  pageSlides.forEach(s => s.classList.remove('open'));
  menuBackdrop.classList.remove('open');
}

menuBtn.onclick = () => {
  closeAllSlides();
  sideMenu.classList.add('open');
  menuBackdrop.classList.add('open');
};

closeMenuBtn.onclick = closeAllSlides;
menuBackdrop.onclick = closeAllSlides;

document.querySelectorAll('[data-close-all]').forEach((btn: any) => {
  btn.onclick = closeAllSlides;
});

document.querySelectorAll('[data-back]').forEach((btn: any) => {
  btn.onclick = () => {
    pageSlides.forEach(s => s.classList.remove('open'));
    sideMenu.classList.add('open');
  };
});

document.querySelectorAll('.side-nav button').forEach((btn: any) => {
  btn.onclick = () => {
    const target = btn.getAttribute('data-slide');
    if (!target || target === 'home') {
      closeAllSlides();
      return;
    }
    sideMenu.classList.remove('open');
    pageSlides.forEach(s => s.classList.remove('open'));
    const slide = el('slide-' + target);
    if (slide) {
      slide.classList.add('open');
      menuBackdrop.classList.add('open');
    }
  };
});

const ALIAS_KEY = 'calthi_alias';
function syncHeaderAlias() {
  const val = localStorage.getItem(ALIAS_KEY) || '';
  const headerAlias = el('headerAlias');
  if (headerAlias) headerAlias.textContent = val;
}

aliasInput.value = localStorage.getItem(ALIAS_KEY) || '';
syncHeaderAlias();
saveAliasBtn.onclick = () => {
  const val = aliasInput.value.trim();
  if (val.includes('@')) {
    aliasStatus.style.color = '#ff9e75';
    aliasStatus.textContent = 'Please remove "@" — do not enter an email address.';
    return;
  }
  localStorage.setItem(ALIAS_KEY, val);
  syncHeaderAlias();
  aliasStatus.style.color = '#86efac';
  aliasStatus.textContent = val ? 'Saved nickname: ' + val : 'Nickname cleared.';
};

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

    const aiGrid = el('aiGrid');
    const promptInput = el('promptInput');
    const runAiBtn = el('runAiBtn');
    const notesBox = el('notesBox');
    const noteBtn = el('noteBtn');

    function getCurrentAIItem() {
      const curItems: any[] = Array.isArray(state.days[datePicker.value]) ? state.days[datePicker.value] : [];
      return curItems.find((currentItem: any) => !currentItem.done) || curItems[0] || null;
    }

    runAiBtn.onclick = async () => {
      const currentItem = getCurrentAIItem();
      const q = promptInput.value.trim() || currentItem?.name || '';
      if (!q) {
        showWarning('Add a task or enter a prompt to compare AIs.');
        return;
      }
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
              const currentItem = getCurrentAIItem();
              if (!currentItem) {
                showWarning('Add a task before saving AI notes.');
                return;
              }
              const header = '[' + c.model.label + ']\n';
              currentItem.notes = (currentItem.notes.trim() ? currentItem.notes.trim() + '\n\n' : '') + header + c.text;
              notesBox.value = currentItem.notes;
              noteBtn.textContent = currentItem.notes.trim() ? 'Notes •' : 'Notes';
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

declare const puter: any;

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


render();
