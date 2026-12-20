
import './Theme';
import './bg3d';
const AI_WORKER_URL = 'https://' + 'calthi.raghavsinghalff1214.workers.dev/';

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
const PASS_KEY = 'calthi_alias_pass';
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

const fsTimerOverlay = el('fsTimerOverlay');
const fsTaskTitle = el('fsTaskTitle');
const fsClock = el('fsClock');
const fsQuote = el('fsQuote');
const fsNotesWrap = el('fsNotesWrap');
const fsNotesText = el('fsNotesText');
const fsStopBtn = el('fsStopBtn');

const MOTIVATION_QUOTES = [
  'You can do it! Stay locked in.',
  'Never lose hope — every second counts.',
  'You can do it easily, one step at a time!',
  'Keep going — you are stronger than distractions.',
  'Almost done! Finish strong.'
];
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
  { id: 'sarvam-105b', label: 'Sarvam 105B 🇮🇳', provider: 'sarvam' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', provider: 'gemini' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 lite', provider: 'gemini' },
  { id: 'meta/llama-3.3-70b-instruct', label: 'Llama 3.3 70B', provider: 'nvidia' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Groq)', provider: 'groq' },
  { id: 'kyutai/helium-1-preview-2b', label: 'hugging face', provider: 'huggingface.co' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b', label: 'Nemotron 3 Ultra (NVIDIA)', provider: 'nvidia' },
  { id: 'command-a-03-2025', label: 'cohere ai ', provider: 'Cohere' },
  { id: 'google‑vertex‑ai', label: 'google cloud AI  ', provider: 'Google Cloud' },
   { id: 'stability-ai/sdxl', label: 'Replicate ai', provider: 'Replicate' },
    { id: ' stable-diffusion-xl-base-1.0', label: ' Stability AI', provider: ' Stability AI' },
];

async function querySingleModel(model: { id: string; label: string; provider: string }, prompt: string) {
  const start = performance.now();
  const sysPrompt =
    'You are a helpful study assistant. Give a direct, simple, plain-text answer without markdown ** stars or grammar critiques so the student can save it directly into notes.';

  const payload =
    model.provider === 'gemini'
      ? { provider: 'gemini', model: model.id, prompt: sysPrompt + '\n\n' + prompt }
      : {
          provider: model.provider,
          model: model.id,
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: prompt }
          ]
        };

  const res = await fetch(AI_WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  const ms = Math.round(performance.now() - start);
  if (!res.ok) throw new Error(data?.error?.message || model.label + ' request failed');
  const text = (data?.reply || '').trim();
  if (!text) throw new Error('Empty reply from ' + model.label);
  return { text, ms };
}

async function generateTaskImage(prompt: string): Promise<{ dataUrl: string; mimeType: string }> {
  const res = await fetch(AI_WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'gemini-image',
      prompt:
        'High-resolution, sharp, clean 3D educational illustration, clear lighting, minimalist dark studio background, no distorted text: ' +
        prompt
    })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Image generation failed');
  if (!data?.base64) throw new Error('Empty image response');

  const mimeType = data.mimeType || 'image/png';
  return {
    dataUrl: `data:${mimeType};base64,${data.base64}`,
    mimeType
  };
}

async function syncLeaderboardLive() {
  const name = (localStorage.getItem(ALIAS_KEY) || '').trim();
  const password = (localStorage.getItem(PASS_KEY) || '').trim();
  if (!name || password.length < 4) return;

  try {
    let totalSec = 0;
    let tasks = 0;
    for (const dateKey of Object.keys(state.days)) {
      for (const t of state.days[dateKey] || []) {
        totalSec += Math.max(0, (Number(t.totalSec) || 0) - (Number(t.remSec) || 0));
        if (t.done) tasks++;
      }
    }
    await fetch(AI_WORKER_URL + '/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password, mins: Math.round(totalSec / 60), tasks })
    });
  } catch {}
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

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.46);
    });
  } catch {}
}
let activeTimer: { id: string; interval: number } | null = null;

function updateFullScreenTimerUI(item: TaskItem) {
  if (!fsTimerOverlay) return;
  if (fsTaskTitle) fsTaskTitle.textContent = item.name;
  if (fsClock) fsClock.textContent = formatTime(item.remSec);

  const ratio = item.totalSec > 0 ? item.remSec / item.totalSec : 0;
  if (fsQuote) {
    if (ratio <= 0.25) {
      fsQuote.textContent = 'Almost done! Just a final push — you got this!';
    } else {
      const idx = Math.floor((item.totalSec - item.remSec) / 15) % (MOTIVATION_QUOTES.length - 1);
      fsQuote.textContent = MOTIVATION_QUOTES[Math.max(0, idx)];
    }
  }

  const trimmedNotes = (item.notes || '').trim();
  if (fsNotesWrap && fsNotesText) {
    if (trimmedNotes) {
      fsNotesWrap.style.display = 'block';
      fsNotesText.textContent = trimmedNotes;
    } else {
      fsNotesWrap.style.display = 'none';
    }
  }
}

function stopActiveTimer(shouldSync = true) {
  if (activeTimer) {
    clearInterval(activeTimer.interval);
    activeTimer = null;
  }
  if (fsTimerOverlay) {
    fsTimerOverlay.classList.remove('open');
  }
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  if (shouldSync) syncLeaderboardLive();
  render();
}

function startTimer(item: TaskItem) {
  if (activeTimer) return;
  if (item.remSec <= 0) item.remSec = item.totalSec || 1500;

  if (fsTimerOverlay) {
    fsTimerOverlay.classList.add('open');
    updateFullScreenTimerUI(item);
    if (fsTimerOverlay.requestFullscreen) {
      fsTimerOverlay.requestFullscreen().catch(() => {});
    }
  }

  activeTimer = {
    id: item.id,
    interval: window.setInterval(() => {
      item.remSec = Math.max(0, item.remSec - 1);
      save();
      updateFullScreenTimerUI(item);
      if (item.remSec === 0) {
        playCompletionChime();
        stopActiveTimer(true);
        showWarning('Time up! Great job completing: ' + item.name);
      }
    }, 1000)
  };
  render();
}

if (fsStopBtn) {
  fsStopBtn.onclick = () => {
    stopActiveTimer(true);
    showWarning('Timer stopped & progress synced.');
  };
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
      stopActiveTimer(false);
      datePicker.value = ds;
      render();
    };
    calDays.appendChild(btn);
  }
}
const SKIP_DEL_WARN_KEY = 'calthi_skip_del_warn';
const delModalOverlay = el('delModalOverlay');
const delModalMsg = el('delModalMsg');
const delDontRemindChk = el('delDontRemindChk');
const delCancelBtn = el('delCancelBtn');
const delConfirmBtn = el('delConfirmBtn');

function confirmTaskDelete(taskName: string): Promise<boolean> {
  if (localStorage.getItem(SKIP_DEL_WARN_KEY) === '1' || !delModalOverlay) {
    return Promise.resolve(true);
  }
  return new Promise(resolve => {
    if (delModalMsg) delModalMsg.textContent = `Do you want to delete "${taskName}"?`;
    if (delDontRemindChk) delDontRemindChk.checked = false;
    delModalOverlay.classList.add('open');

    const cleanup = (result: boolean) => {
      delModalOverlay.classList.remove('open');
      if (result && delDontRemindChk && delDontRemindChk.checked) {
        localStorage.setItem(SKIP_DEL_WARN_KEY, '1');
      }
      resolve(result);
    };

    if (delCancelBtn) delCancelBtn.onclick = () => cleanup(false);
    if (delConfirmBtn) delConfirmBtn.onclick = () => cleanup(true);
    delModalOverlay.onclick = (e: MouseEvent) => {
      if (e.target === delModalOverlay) cleanup(false);
    };
  });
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
      syncLeaderboardLive();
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
    toggleBtn.textContent = isRunning ? 'Stop' : 'Start';
    toggleBtn.onclick = () => (isRunning ? stopActiveTimer(true) : startTimer(item));

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 't-btn t-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.disabled = isRunning;
    resetBtn.onclick = () => {
      if (isRunning) return;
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
      const ok = await confirmTaskDelete(item.name);
      if (!ok) return;
      if (isRunning) stopActiveTimer(false);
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
    notesBox.placeholder = 'Write notes, formulas, or a question — then click Ask AI inside...';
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
    promptInput.placeholder = 'Ask AI or describe a study diagram for "' + item.name + '"...';
    promptInput.value = item.notes.trim()
      ? 'Answer clearly based on my notes'
      : 'Explain clearly with simple study notes for: ' + item.name;

    const runAiBtn = document.createElement('button');
    runAiBtn.type = 'button';
    runAiBtn.textContent = 'Compare 10+ AIs';

    const makeImgBtn = document.createElement('button');
    makeImgBtn.type = 'button';
    makeImgBtn.className = 't-btn note-btn';
    makeImgBtn.textContent = '🎨 Create Photo';

    promptRow.append(promptInput, runAiBtn, makeImgBtn);

    const aiImgBox = document.createElement('div');
    aiImgBox.style.marginBottom = '10px';

    const aiGrid = document.createElement('div');
    aiGrid.className = 'ai-grid';
    aiWrap.append(promptRow, aiImgBox, aiGrid);
    noteDrawer.appendChild(aiWrap);

    askAiBtn.onclick = () => {
      aiWrap.classList.toggle('open');
      if (aiWrap.classList.contains('open')) {
        promptInput.value = notesBox.value.trim()
          ? 'Answer clearly based on my notes'
          : 'Explain clearly with simple study notes for: ' + item.name;
      }
    };

    makeImgBtn.onclick = async () => {
      const q = promptInput.value.trim() || item.name;
      makeImgBtn.disabled = true;
      makeImgBtn.textContent = 'Creating...';
      aiImgBox.innerHTML =
        '<div style="color:#aaa;font-size:0.8rem;">Generating study photo / diagram...</div>';

      try {
        const { dataUrl, mimeType } = await generateTaskImage(q);

        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = q;
        img.style.maxWidth = '100%';
        img.style.maxHeight = '320px';
        img.style.borderRadius = '8px';
        img.style.border = '1px solid #333';
        img.style.display = 'block';

        const saveToTaskBtn = document.createElement('button');
        saveToTaskBtn.type = 'button';
        saveToTaskBtn.className = 'write-note-btn';
        saveToTaskBtn.style.marginTop = '8px';
        saveToTaskBtn.textContent = '+ Save Photo to Task Files';
        saveToTaskBtn.onclick = async () => {
          const byteStr = atob(dataUrl.split(',')[1]);
          const bytes = new Uint8Array(byteStr.length);
          for (let i = 0; i < byteStr.length; i++) bytes[i] = byteStr.charCodeAt(i);
          const blob = new Blob([bytes], { type: mimeType });

          const id = Date.now() + '_' + Math.random().toString(36).slice(2, 8);
          const fileName = 'AI_' + item.name.slice(0, 15).replace(/\s+/g, '_') + '.png';
          await putDocFile({ id, name: fileName, type: mimeType, size: blob.size, blob });
          item.docs.push({ id, name: fileName, size: blob.size });
          save();
          render();
          showWarning('Saved AI photo to task files!');
        };

        aiImgBox.innerHTML = '';
        aiImgBox.append(img, saveToTaskBtn);
      } catch (err: any) {
        aiImgBox.innerHTML =
          '<div style="color:#ff580b;font-size:0.8rem;">Error: ' + (err.message || 'Image failed') + '</div>';
      } finally {
        makeImgBtn.disabled = false;
        makeImgBtn.textContent = '🎨 Create Photo';
      }
    };
    runAiBtn.onclick = async () => {
      const userQuestion = promptInput.value.trim() || ('Explain clearly for: ' + item.name);
      const savedNotes = notesBox.value.trim();
      const q = savedNotes
        ? `Topic: ${item.name}\nNotes / Question written by student:\n${savedNotes}\n\nRequest: ${userQuestion}\n\nRule: Do NOT grade or critique grammar/spelling. Directly answer the student's question or expand the topic in simple, clean, plain-text study notes ready to save into a notebook.`
        : `Topic: ${item.name}\nRequest: ${userQuestion}\n\nRule: Give a direct, simple, plain-text answer ready to save as study notes.`;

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
      runAiBtn.textContent = 'Compare 10+ AIs';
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
    stopActiveTimer(false);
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
    stopActiveTimer(false);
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
syncLeaderboardLive();
render();

