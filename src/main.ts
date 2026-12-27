// ============================================================================
// PART 1 OF 10: IMPORTS, WORKER URL, TYPES, STORAGE KEYS & DOM REFERENCES
// ============================================================================
import './Theme';
import { getCurrentStreak } from './streak';
const AI_WORKER_URL = 'https://' + 'calthi.raghavsinghalff1214.workers.dev/';
interface TaskLink {
  id: string;
  title: string;
  url: string;
}

interface TaskItem {
  id: string;
  name: string;
  done: boolean;
  totalSec: number;
  remSec: number;
  notes: string;
  docs: DocMeta[];
  links?: TaskLink[];
}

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
const SKIP_DEL_WARN_KEY = 'calthi_skip_del_warn';
const DEL_HISTORY_KEY = 'calthi_deleted_history';

function recordDeletedTask(task: TaskItem, originalDate: string) {
  try {
    const list = JSON.parse(localStorage.getItem(DEL_HISTORY_KEY) || '[]');
    list.unshift({
      deletedAt: new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
      originalDate,
      task
    });
    localStorage.setItem(DEL_HISTORY_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {}
}
function formatRichNotes(rawText: string): string {
  // 1. Escape raw HTML first so user notes stay 100% XSS-safe
  let html = (rawText || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 2. Apply custom markdown rules:
  // **text** -> Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // _text_ -> Italic
  html = html.replace(/(^|[^a-zA-Z0-9_])_(.+?)_(?=[^a-zA-Z0-9_]|$)/g, '$1<em>$2</em>');
  // ~~text~~ -> Strikethrough
  html = html.replace(/~~(.+?)~~/g, '<s>$1</s>');
  // ##text## -> Gold Highlight
  html = html.replace(
    /##(.+?)##/g,
    '<mark style="background:#ffe20b; color:#000; padding:1px 5px; border-radius:4px; font-weight:700;">$1</mark>'
  );

  // 3. Preserve line breaks
  return html.replace(/\n/g, '<br>');
}

const PLAN_KEY = 'calthi_user_plan';
const AD_UNLOCK_KEY = 'calthi_ad_unlocked_models';
const DB_NAME = 'calthi_docs_db';
const STORE_NAME = 'files';

const el = (id: string) => document.getElementById(id) as any;

const datePicker = el('datePicker');
const deadlinePicker = el('deadlinePicker');
const pastTasksBtn = el('pastTasksBtn');
const pastTasksPanel = el('pastTasksPanel');
const pastTasksList = el('pastTasksList');
const moveAllPastBtn = el('moveAllPastBtn');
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

const delModalOverlay = el('delModalOverlay');
const delModalMsg = el('delModalMsg');
const delDontRemindChk = el('delDontRemindChk');
const delCancelBtn = el('delCancelBtn');
const delConfirmBtn = el('delConfirmBtn');

const MOTIVATION_QUOTES = [
  'You can do it! Stay locked in.',
  'Never lose hope — every second counts.',
  'You can do it easily, one step at a time!',
  'Keep going — you are stronger than distractions.',
  'Almost done! Finish strong.'
];
// ============================================================================
// PART 2 OF 10: DATE, TIME, FILE SIZE, INDEXEDDB & ATTACHED IMAGE READER
// ============================================================================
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

async function getFirstAttachedFileContent(
  docs: DocMeta[]
): Promise<{ fileName: string; text: string; error?: string } | null> {
  for (const d of docs) {
    // 1. Plain text files (.txt, .md) -> read instantly offline
    if (/\.(txt|md)$/i.test(d.name)) {
      const rec = await getDocFile(d.id).catch(() => null);
      if (rec && rec.blob) {
        const txt = (await rec.blob.text()).slice(0, 12000);
        return txt ? { fileName: rec.name, text: txt } : null;
      }
    }

    // 2. Photos AND PDFs -> read natively in 2 seconds via Gemini 3.5 Flash!
    if (/\.(png|jpe?g|webp|gif|pdf)$/i.test(d.name)) {
      const rec = await getDocFile(d.id).catch(() => null);
      if (rec && rec.blob) {
        try {
          const buf = await rec.blob.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = '';
          for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);

          const isPdf = /\.pdf$/i.test(d.name);
          const mimeType = isPdf ? 'application/pdf' : rec.type || 'image/png';

          const visionRes = await querySingleModel(
            { id: 'gemini-3.5-flash', label: 'Gemini Reader', provider: 'gemini' },
            isPdf
              ? 'Extract all key text, headings, formulas, and questions from this PDF document clearly in plain text.'
              : 'Read and transcribe all text, numbers, equations, labels, and visual details shown in this image accurately in plain text.',
            { mimeType, base64: btoa(bin) }
          );
          return { fileName: rec.name, text: visionRes.text };
        } catch (err: any) {
          return { fileName: rec.name, text: '', error: err?.message || 'File reading failed' };
        }
      }
    }
  }
  return null;
}

// ============================================================================
// PART 3 OF 10: 25-AI REGISTRY (FREE 1-5, ₹49 PRO 6-15, ₹99 SUPER 16-25)
// ============================================================================
const AI_MODELS = [
  // --- 1 to 5: FREE TIER (Unlocked for Everyone) ---
  { id: 'sarvam-105b', label: '1. Sarvam 105B 🇮🇳', provider: 'sarvam' },
  { id: 'gemini-3.5-flash', label: '2. Gemini 3.5 Flash', provider: 'gemini' },
  { id: 'gemini-3.5-flash-lite', label: '3. Gemini 3.5 Flash-Lite', provider: 'gemini' },
  { id: 'google‑vertex‑ai', label: '4. Google Cloud AI  ', provider: 'Google Cloud' },
  { id: 'openai/gpt-oss-120b', label: '5. OpenAI GPT-OSS 120B', provider: 'groq' },

  // --- 6 to 15: ₹49 PRO TIER (Or Watch Ad Free) ---
  { id: 'sarvam-105b-conversations', label: '6. sarvam-105b-conversations 🇮🇳', provider: 'sarvam' },
  { id: 'sarvam-105b-conversations', label: '7. Sarvam 105B Chat 🇮🇳', provider: 'sarvam' },
  { id: 'Krutrim-spectre-v2', label: '8. Ola Krutrim Spectre v2 🇮🇳', provider: 'krutrim' },
  { id: 'Krutrim-2', label: '9. Ola Krutrim 2 🇮🇳', provider: 'krutrim' },
  { id: 'sarvamai/sarvam-1', label: '10. Sarvam-1 Indic 🇮🇳', provider: 'huggingface' },
  { id: 'ai4bharat/Airavata', label: '11. AI4Bharat Airavata (IIT-M) 🇮🇳', provider: 'huggingface' },
  { id: 'meta/llama-3.3-70b-instruct', label: '12. Meta Llama 3.3 70B', provider: 'nvidia' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b', label: '13. NVIDIA Nemotron 3 Ultra', provider: 'nvidia' },
  { id: 'llama-3.1-8b-instant', label: '14. Llama 3.1 8B Instant', provider: 'groq' },
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: '15. Llama 3.3 70B Fast (CF)', provider: 'cf-ai' },

  // --- 16 to 25: ₹99 AI SUPER TIER (Or Watch Ad Free) ---
  { id: 'ai4bharat/indic-bert', label: '16. AI4Bharat Indic 🇮🇳', provider: 'huggingface' },
  { id: 'Sutradhar/BharatGPT-3B-Indic', label: '17. BharatGPT Indic 🇮🇳', provider: 'huggingface' },
  { id: 'NxtGen/Odia-Llama-3-8B', label: '18. Indian Indic Llama 🇮🇳', provider: 'huggingface' },
  { id: 'nvidia/llama-3.1-nemotron-70b-instruct', label: '19. NVIDIA Nemotron 70B', provider: 'nvidia' },
  { id: 'meta/llama-3.1-405b-instruct', label: '20. Meta Llama 3.1 405B', provider: 'nvidia' },
  { id: 'deepseek-ai/deepseek-r1-distill-llama-70b', label: '21. DeepSeek R1 70B', provider: 'nvidia' },
  { id: 'mistralai/mistral-large-2-instruct', label: '22. Mistral Large 2', provider: 'nvidia' },
  { id: 'qwen/qwen2.5-72b-instruct', label: '23. Qwen 2.5 72B', provider: 'nvidia' },
  { id: 'microsoft/phi-4', label: '24. Microsoft Phi-4', provider: 'nvidia' },
  { id: '@cf/qwen/qwen2.5-coder-32b-instruct', label: '25. Qwen 2.5 Coder 32B (CF)', provider: 'cf-ai' }
];

const PLAN_EXPIRY_KEY = 'calthi_plan_expires_at';
const TOKEN_BOOSTER_KEY = 'calthi_token_boosters';
const IMG_BOOSTER_KEY = 'calthi_img_boosters';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export type PlanType = 'free' | 'pro299' | 'super499';

function getUserPlan(): PlanType {
  const p = localStorage.getItem(PLAN_KEY);
  if (p !== 'pro299' && p !== 'super499') return 'free';
  const exp = Number(localStorage.getItem(PLAN_EXPIRY_KEY) || 0);
  if (exp > 0 && Date.now() > exp) {
    localStorage.setItem(PLAN_KEY, 'free');
    localStorage.removeItem(PLAN_EXPIRY_KEY);
    return 'free';
  }
  return p;
}

function setUserPlan(plan: PlanType) {
  localStorage.setItem(PLAN_KEY, plan);
  if (plan === 'pro299' || plan === 'super499') {
    localStorage.setItem(PLAN_EXPIRY_KEY, String(Date.now() + THIRTY_DAYS_MS));
  } else {
    localStorage.removeItem(PLAN_EXPIRY_KEY);
  }
}

function getPlanDaysLeft(): number {
  const plan = getUserPlan();
  if (plan === 'free') return 0;

  const exp = Number(localStorage.getItem(PLAN_EXPIRY_KEY) || 0);
  if (!exp) return 0;

  return Math.max(0, Math.ceil((exp - Date.now()) / (24 * 60 * 60 * 1000)));
}

function getTokenBoosters(): number {
  return Math.max(0, Number(localStorage.getItem(TOKEN_BOOSTER_KEY) || 0));
}

function addTokenBoosters(count = 25) {
  localStorage.setItem(TOKEN_BOOSTER_KEY, String(getTokenBoosters() + count));
}

function getImageBoosters(): number {
  return Math.max(0, Number(localStorage.getItem(IMG_BOOSTER_KEY) || 0));
}

function addImageBoosters(count = 10) {
  localStorage.setItem(IMG_BOOSTER_KEY, String(getImageBoosters() + count));
}

function getOneTimeAdCredits(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(AD_UNLOCK_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function unlockModelViaAd(modelId: string) {
  const credits = getOneTimeAdCredits();
  credits[modelId] = Math.max(0, Number(credits[modelId]) || 0) + 1;
  localStorage.setItem(AD_UNLOCK_KEY, JSON.stringify(credits));
}

function consumeOneTimeAdCredit(modelId: string) {
  const credits = getOneTimeAdCredits();
  const remaining = Math.max(0, (Number(credits[modelId]) || 0) - 1);
  if (remaining > 0) {
    credits[modelId] = remaining;
  } else {
    delete credits[modelId];
  }
  localStorage.setItem(AD_UNLOCK_KEY, JSON.stringify(credits));
}

function getModelAccess(
  indexZeroBased: number,
  modelId: string
): { unlocked: boolean; viaOneTimeAd: boolean; tierLabel: string; requiredPlan: PlanType } {
  const rank = indexZeroBased + 1;
  const plan = getUserPlan();
  const hasOneTimeAd = (getOneTimeAdCredits()[modelId] || 0) > 0;
  const hasTokenBooster = getTokenBoosters() > 0;

  if (rank <= 5) {
    return { unlocked: true, viaOneTimeAd: false, tierLabel: 'FREE', requiredPlan: 'free' };
  }
  if (rank <= 15) {
    if (plan === 'pro299' || plan === 'super499') {
      return { unlocked: true, viaOneTimeAd: false, tierLabel: '₹299 Pro', requiredPlan: 'pro299' };
    }
    return {
      unlocked: hasOneTimeAd || hasTokenBooster,
      viaOneTimeAd: hasOneTimeAd,
      tierLabel: '₹299 Pro',
      requiredPlan: 'pro299'
    };
  }
  if (plan === 'super499') {
    return { unlocked: true, viaOneTimeAd: false, tierLabel: '₹499 Super', requiredPlan: 'super499' };
  }
  return {
    unlocked: hasOneTimeAd || hasTokenBooster,
    viaOneTimeAd: hasOneTimeAd,
    tierLabel: '₹499 Super',
    requiredPlan: 'super499'
  };
}



async function querySingleModel(
  model: { id: string; label: string; provider: string },
  prompt: string,
  image: { mimeType: string; base64: string } | null = null
) {
  const start = performance.now();
  const sysPrompt =
    'You are a helpful productivity and study assistant. Give a direct, thorough, simple, plain-text answer without markdown ** stars or grammar critiques so the user can save it directly into notes. Never repeat the user question.';

  const payload =
    model.provider === 'gemini'
      ? { provider: 'gemini', model: model.id, prompt: sysPrompt + '\n\n' + prompt, image }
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
        'High-resolution, sharp, clean 3D visual illustration or diagram, clear lighting, minimalist dark studio background, no distorted text: ' +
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
// ============================================================================
// PART 4 OF 10: AI SUBSCRIPTION POPUP, REWARDED AD POPUP, CHIME & DELETE MODAL
// ============================================================================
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

function confirmTaskComplete(taskName: string): Promise<boolean> {
  let overlay = document.getElementById('calthiCompleteModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'calthiCompleteModal';
    overlay.className = 'del-modal-overlay';
    overlay.innerHTML = `
      <div class="del-modal-box" style="max-width:360px; text-align:center;">
        <div style="font-size:1.6rem; margin-bottom:6px;">✅</div>
        <h3 class="del-modal-title" style="margin-bottom:6px;">Check Your Work</h3>
        <p id="calthiCompleteMsg" class="del-modal-msg" style="margin-bottom:16px;">
          Did you complete it properly?
        </p>
        <div class="del-modal-actions" style="justify-content:center; gap:10px;">
          <button type="button" id="calthiCompNoBtn" class="t-btn t-reset" style="width:auto; padding:8px 16px;">Not Yet</button>
          <button type="button" id="calthiCompYesBtn" class="t-btn" style="width:auto; padding:8px 16px; background:#ffe20b; color:#000; font-weight:800;">Yes, Properly!</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  const msgEl = document.getElementById('calthiCompleteMsg');
  const noBtn = document.getElementById('calthiCompNoBtn');
  const yesBtn = document.getElementById('calthiCompYesBtn');

  return new Promise(resolve => {
    if (msgEl) msgEl.textContent = `Did you complete "${taskName}" properly?`;
    overlay!.classList.add('open');

    const cleanup = (confirmed: boolean) => {
      overlay!.classList.remove('open');
      resolve(confirmed);
    };

    if (noBtn) noBtn.onclick = () => cleanup(false);
    if (yesBtn) yesBtn.onclick = () => cleanup(true);
    overlay!.onclick = (e: MouseEvent) => {
      if (e.target === overlay) cleanup(false);
    };
  });
}

// Self-injecting Subscription & Rewarded Ad Modals (works even without manual HTML edits)
function ensureMonetizationModals() {
  if (!document.getElementById('calthiSubModal')) {
    const subWrap = document.createElement('div');
    subWrap.id = 'calthiSubModal';
    subWrap.className = 'del-modal-overlay';
    subWrap.innerHTML = `
      <div class="del-modal-box" style="max-width:420px; text-align:left;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span style="font-size:0.72rem; font-weight:800; letter-spacing:0.12em; color:#ffe20b;">CALTHI™ AI PLANS</span>
          <button type="button" id="subCloseX" class="del-btn" style="font-size:1rem;">✕</button>
        </div>
        <h3 id="subModalTitle" class="del-modal-title" style="margin-bottom:4px;">Unlock Premium AI Models</h3>
        <p id="subModalSub" class="del-modal-msg" style="margin-bottom:12px;">
          Models 1–5 are Free forever. Upgrade to unlock Models 6–15 (₹49) or all 25 AIs (₹99) — or watch a quick ad per AI!
        </p>

        <div style="display:grid; gap:8px; margin-bottom:12px;">
          <div style="border:1px solid #444; border-radius:8px; padding:10px; background:rgba(255,226,11,0.05);">
            <div style="display:flex; justify-content:space-between; font-weight:800; color:#ffe20b;">
              <span>CALTHI Pro (Models 1–15)</span>
              <span>₹49 / mo</span>
            </div>
            <div style="font-size:0.76rem; color:#ccc; margin:4px 0 8px;">
              Unlocks Sarvam 30B, Ola Krutrim, AI4Bharat Airavata, Llama 3.3 70B &amp; Nemotron 3 Ultra.
            </div>
            <button type="button" id="buyPro49Btn" class="t-btn" style="width:100%;">Activate ₹49 Pro Plan</button>
          </div>

          <div style="border:1px solid #5e550e; border-radius:8px; padding:10px; background:rgba(255,226,11,0.12);">
            <div style="display:flex; justify-content:space-between; font-weight:800; color:#ffe20b;">
              <span>CALTHI AI Super (All 25 AIs)</span>
              <span>₹99 / mo</span>
            </div>
            <div style="font-size:0.76rem; color:#ccc; margin:4px 0 8px;">
              Unlocks all 25 Indian &amp; Global AIs including Llama 405B, DeepSeek R1, Mistral Large 2 &amp; Qwen 72B.
            </div>
            <button type="button" id="buySuper99Btn" class="t-btn" style="width:100%; background:#ffe20b; color:#000; font-weight:800;">Activate ₹99 AI Super Plan</button>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <a href="plans.html" class="ext-link" style="font-size:0.75rem; padding:6px 10px;">Full Pricing Page</a>
          <button type="button" id="subWatchAdInsteadBtn" class="write-note-btn">🎬 Watch Ad for This AI Free</button>
        </div>
      </div>
    `;
    document.body.appendChild(subWrap);
  }

  if (!document.getElementById('calthiAdModal')) {
    const adWrap = document.createElement('div');
    adWrap.id = 'calthiAdModal';
    adWrap.className = 'del-modal-overlay';
    adWrap.innerHTML = `
      <div class="del-modal-box" style="max-width:360px; text-align:center;">
        <div style="font-size:0.7rem; letter-spacing:0.14em; color:#ffe20b; font-weight:800; margin-bottom:6px;">
          SPONSORED • CALTHI REWARDED AD
        </div>
        <h3 id="calthiAdTitle" class="del-modal-title">Unlock AI Model Free</h3>
        <p class="del-modal-msg">Watch this 5-second sponsor message to unlock this specific AI model for free.</p>
        <div style="background:#1c1c1c; border:1px solid #333; border-radius:8px; padding:12px; margin-bottom:12px;">
          <div style="font-weight:800; color:#ffe20b; margin-bottom:3px;">CALTHI™ Focus &amp; 25-AI Hub</div>
          <div style="font-size:0.76rem; color:#ccc;">10 Made-in-India 🇮🇳 + 15 Global AIs inside every task!</div>
        </div>
        <div id="calthiAdTimerText" style="font-weight:800; color:#86efac; margin-bottom:12px;">Reward ready in 5s...</div>
        <div class="del-modal-actions" style="justify-content:center;">
          <button type="button" id="calthiAdCancelBtn" class="t-btn t-reset">Cancel</button>
          <button type="button" id="calthiAdClaimBtn" class="t-btn" disabled>Wait 5s</button>
        </div>
      </div>
    `;
    document.body.appendChild(adWrap);
  }
}

function openSubscriptionPopup(modelLabel: string, modelId: string): Promise<'upgraded' | 'ad' | 'cancel'> {
  ensureMonetizationModals();
  const modal = el('calthiSubModal');
  const titleEl = el('subModalTitle');
  const subEl = el('subModalSub');
  const closeX = el('subCloseX');
  const proBtn = el('buyPro49Btn');
  const superBtn = el('buySuper99Btn');
  const adInsteadBtn = el('subWatchAdInsteadBtn');

  return new Promise(resolve => {
    if (titleEl) titleEl.textContent = `Unlock ${modelLabel}`;
    if (subEl) subEl.textContent = `Current Plan: ${getUserPlan().toUpperCase()}. Upgrade below to unlock permanently or watch a 5-second ad for free access.`;
    modal.classList.add('open');

    const close = (res: 'upgraded' | 'ad' | 'cancel') => {
      modal.classList.remove('open');
      resolve(res);
    };

    if (closeX) closeX.onclick = () => close('cancel');
    modal.onclick = (e: MouseEvent) => {
      if (e.target === modal) close('cancel');
    };
    if (proBtn) {
      proBtn.onclick = () => {
        setUserPlan('pro299');
        showWarning('CALTHI Pro (₹299) activated! Models 1–15 unlocked.');
        close('upgraded');
      };
    }
    if (superBtn) {
      superBtn.onclick = () => {
        setUserPlan('super499');
        showWarning('CALTHI AI Super (₹499) activated! All 25 AIs unlocked.');
        close('upgraded');
      };
    }
    if (adInsteadBtn) {
      adInsteadBtn.onclick = () => close('ad');
    }
  });
}

function watchAdToUnlock(modelLabel: string, modelId: string): Promise<boolean> {
  ensureMonetizationModals();
  const overlay = el('calthiAdModal');
  const titleEl = el('calthiAdTitle');
  const countEl = el('calthiAdTimerText');
  const claimBtn = el('calthiAdClaimBtn');
  const closeBtn = el('calthiAdCancelBtn');

  return new Promise(resolve => {
    let secLeft = 5;
    if (titleEl) titleEl.textContent = `Unlock ${modelLabel} Free`;
    if (countEl) countEl.textContent = `Reward ready in ${secLeft}s...`;
    claimBtn.disabled = true;
    claimBtn.textContent = `Wait ${secLeft}s`;
    overlay.classList.add('open');

    const timer = window.setInterval(() => {
      secLeft--;
      if (secLeft > 0) {
        if (countEl) countEl.textContent = `Reward ready in ${secLeft}s...`;
        claimBtn.textContent = `Wait ${secLeft}s`;
      } else {
        clearInterval(timer);
        if (countEl) countEl.textContent = 'Ad finished! Tap below to unlock.';
        claimBtn.disabled = false;
        claimBtn.textContent = '✓ Unlock AI Now';
      }
    }, 1000);

    const finish = (ok: boolean) => {
      clearInterval(timer);
      overlay.classList.remove('open');
      if (ok) unlockModelViaAd(modelId);
      resolve(ok);
    };

    claimBtn.onclick = () => finish(true);
    if (closeBtn) closeBtn.onclick = () => finish(false);
  });
}


// ============================================================================
// PART 5 OF 10: FULL-SCREEN CALTHI TIMER OVERLAY CONTROLLER
// ============================================================================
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
// ============================================================================
// PART 6 OF 10: INTERACTIVE CALENDAR & TASK ROW RENDERING
// ============================================================================
function updateStreakBadge() {
  const badge = el('streakBadge');
  if (!badge) return;
  const streak = getCurrentStreak();
  badge.textContent = `🔥 ${streak}-Day Streak`;
}
function renderPastTasks() {
  if (!pastTasksList) return;
  const currentSel = datePicker?.value || localTodayStr();
  const pastDates = Object.keys(state.days)
    .filter(d => d < currentSel && Array.isArray(state.days[d]) && state.days[d].length > 0)
    .sort((a, b) => b.localeCompare(a)); // Most recent past dates first

  let totalPastCount = 0;
  for (const d of pastDates) totalPastCount += state.days[d].length;

  if (pastTasksBtn) {
    pastTasksBtn.textContent = totalPastCount > 0 ? `📜 Past Tasks (${totalPastCount})` : '📜 Past Tasks';
  }

  if (pastDates.length === 0) {
    pastTasksList.innerHTML = '<div class="empty">No past tasks before ' + currentSel + '.</div>';
    return;
  }

  pastTasksList.innerHTML = '';
  for (const d of pastDates) {
    state.days[d].forEach((t, idx) => {
      const row = document.createElement('div');
      row.style.cssText =
        'border:1px solid #333; border-radius:8px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';

      const info = document.createElement('div');
      info.innerHTML = `<span style="${t.done ? 'text-decoration:line-through; opacity:0.6;' : 'font-weight:700;'}">${t.name}</span>
        <small style="opacity:0.7; margin-left:6px;">(${d})</small>
        ${t.done ? '<small style="color:#86efac; margin-left:6px;">✓ Done</small>' : ''}`;

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex; gap:6px;';

      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = 't-btn';
      moveBtn.style.cssText = 'width:auto; padding:4px 9px; font-size:0.74rem;';
      moveBtn.textContent = '→ Move Here';
      moveBtn.onclick = () => {
        if (!state.days[currentSel]) state.days[currentSel] = [];
        state.days[currentSel].push(t);
        state.days[d].splice(idx, 1);
        save();
        render();
        showWarning(`Moved "${t.name}" from ${d} to ${currentSel}.`);
      };
 const delPastBtn = document.createElement('button');
      delPastBtn.type = 'button';
      delPastBtn.className = 'del-btn';
      delPastBtn.textContent = '✕';
      delPastBtn.title = 'Delete past task';
      delPastBtn.onclick = async () => {
        const ok = await confirmTaskDelete(t.name);
        if (!ok) return;
        recordDeletedTask({ ...t }, d);
        state.days[d].splice(idx, 1);
        save();
        render();
        showWarning(`Moved "${t.name}" to Deleted History.`);
      };

      actions.appendChild(moveBtn);
      actions.appendChild(delPastBtn);
      row.append(info, actions);
      pastTasksList.appendChild(row);
    });
  }
}


function render() {
  if (!listEl || !datePicker) return;
  const date = datePicker.value || localTodayStr();
  if (!state.days[date]) state.days[date] = [];
  const items = state.days[date];

  listEl.innerHTML = '';
  renderPastTasks();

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
     cb.onchange = async () => {
      if (cb.checked) {
        const ok = await confirmTaskComplete(item.name);
        if (!ok) {
          cb.checked = false;
          return;
        }
        playCompletionChime();
        showWarning('Awesome! Completed "' + item.name + '" properly.');
      }
      item.done = cb.checked;
      save();
      syncLeaderboardLive();
      render();
    };

    const span = document.createElement('span');
    span.className = 'task-text';
    span.textContent = item.name;

    const dateTag = document.createElement('small');
    dateTag.className = 'task-date-tag';
    dateTag.textContent = ' (' + date + ')';
    dateTag.style.opacity = '0.65';
    dateTag.style.fontSize = '0.75em';
    dateTag.style.marginLeft = '4px';

    left.append(cb, span, dateTag);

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
      recordDeletedTask({ ...item }, date);
      items.splice(idx, 1);
      save();
      render();
      showWarning('Moved "' + item.name + '" to Deleted History (Menu → Account).');
    };

// ============================================================================
// PART 7 OF 10: NOTES EDITOR, ASK AI BAR, PLAN PILL & CREATE PHOTO GENERATOR
// ============================================================================
    const noteDrawer = document.createElement('div');
    noteDrawer.className = 'drawer';

    const editorWrap = document.createElement('div');
    editorWrap.className = 'note-editor-wrap';

    const notesBox = document.createElement('textarea');
    notesBox.className = 'task-notes-box';
    notesBox.placeholder = 'Write notes, ideas, or a question — then click Ask AI inside...';
    notesBox.value = item.notes;
    notesBox.oninput = () => {
      item.notes = notesBox.value;
      noteBtn.textContent = item.docs.length
        ? 'Notes (' + item.docs.length + ')'
        : notesBox.value.trim()
          ? 'Notes •'
          : 'Notes';
      notePreview.innerHTML = notesBox.value.trim()
        ? formatRichNotes(notesBox.value)
        : '<span style="opacity:0.55;">Tip: Use **bold**, _italic_, ~~strike~~, or ##highlight##</span>';
      save();
    };
    const notePreview = document.createElement('div');
    notePreview.style.cssText =
      'font-size:0.82rem; line-height:1.45; padding:8px 10px; border-radius:8px; border:1px dashed rgba(255,226,11,0.35); background:rgba(255,226,11,0.04); margin-top:6px;';
    notePreview.innerHTML = item.notes
      ? formatRichNotes(item.notes)
      : '<span style="opacity:0.55;">Tip: Use **bold**, _italic_, ~~strike~~, or ##highlight##</span>';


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
    promptInput.value = item.docs.length
      ? 'Analyze the attached photo and answer clearly'
      : item.notes.trim()
        ? 'Answer clearly based on my notes'
        : 'Explain clearly with simple notes for: ' + item.name;

    const runAiBtn = document.createElement('button');
    runAiBtn.type = 'button';
    runAiBtn.textContent = 'Compare 25 AIs';

    const planBadgeBtn = document.createElement('button');
    planBadgeBtn.type = 'button';
    planBadgeBtn.className = 't-btn t-reset';

    const refreshPlanBadge = () => {
      const p = getUserPlan();
      const daysLeft = getPlanDaysLeft();
      planBadgeBtn.textContent =
        p === 'super499'
          ? `★ ₹499 Super (${daysLeft}d)`
          : p === 'pro299'
            ? `★ ₹299 Pro (${daysLeft}d)`
            : '⚡ Upgrade AI';
    };

    const makeImgBtn = document.createElement('button');
    makeImgBtn.type = 'button';
    makeImgBtn.className = 't-btn note-btn';
    makeImgBtn.textContent = '🎨 Create Photo';

    promptRow.append(promptInput, runAiBtn, planBadgeBtn, makeImgBtn);

    const aiParsedBox = document.createElement('div');
    aiParsedBox.style.display = 'none';
    aiParsedBox.style.marginBottom = '10px';
    aiParsedBox.style.padding = '8px 10px';
    aiParsedBox.style.borderRadius = '8px';
    aiParsedBox.style.border = '1px solid rgba(255, 226, 11, 0.35)';
    aiParsedBox.style.background = 'rgba(255, 226, 11, 0.06)';
    aiParsedBox.style.fontSize = '0.78rem';
    aiParsedBox.style.maxHeight = '120px';
    aiParsedBox.style.overflowY = 'auto';
    aiParsedBox.style.whiteSpace = 'pre-wrap';

    const aiImgBox = document.createElement('div');
    aiImgBox.style.marginBottom = '10px';

    const aiGrid = document.createElement('div');
    aiGrid.className = 'ai-grid';
    aiWrap.append(promptRow, aiImgBox, aiGrid);
    noteDrawer.appendChild(aiWrap);

    askAiBtn.onclick = () => {
      aiWrap.classList.toggle('open');
      if (aiWrap.classList.contains('open')) {
        refreshPlanBadge();
        promptInput.value = item.docs.length
          ? 'Analyze the attached photo and answer clearly'
          : notesBox.value.trim()
            ? 'Answer clearly based on my notes'
            : 'Explain clearly with simple notes for: ' + item.name;
      }
    };

    makeImgBtn.onclick = async () => {
      const q = promptInput.value.trim() || item.name;
      makeImgBtn.disabled = true;
      makeImgBtn.textContent = 'Creating...';
      aiImgBox.innerHTML =
        '<div style="color:#aaa;font-size:0.8rem;">Generating visual illustration...</div>';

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
// ============================================================================
// PART 8 OF 10: CONDITIONAL PHOTO ANALYSIS, 25-AI TIERS & AD UNLOCK EXECUTION
// ============================================================================
        runAiBtn.onclick = async () => {
      const userQuestion = promptInput.value.trim() || ('Explain clearly for: ' + item.name);
      const savedNotes = notesBox.value.trim();

          runAiBtn.disabled = true;
      runAiBtn.textContent = item.docs.length ? 'Reading File...' : 'Comparing...';
      aiGrid.innerHTML = '';

      const parsedFile = await getFirstAttachedFileContent(item.docs);

      if (parsedFile && parsedFile.text) {
        aiParsedBox.style.display = 'block';
        aiParsedBox.style.color = '';
        aiParsedBox.textContent = `📄 File Content Read (${parsedFile.fileName}):\n${parsedFile.text}`;
      } else if (parsedFile && parsedFile.error) {
        aiParsedBox.style.display = 'block';
        aiParsedBox.style.color = '#ff580b';
        aiParsedBox.textContent = `⚠ Could not read (${parsedFile.fileName}): ${parsedFile.error}`;
      } else {
        aiParsedBox.style.display = 'none';
        aiParsedBox.textContent = '';
      }


      let q = '';
      if (parsedFile?.text) {
        q = `Topic: ${item.name}${savedNotes ? `\nNotes:\n${savedNotes}` : ''}\nExtracted Content from Attached File (${parsedFile.fileName}):\n${parsedFile.text}\n\nRequest: ${userQuestion}\n\nAnswer the request directly and thoroughly using the attached file content and notes above. Do not repeat the question.`;
      } else if (savedNotes) {
        q = `Topic: ${item.name}\nNotes:\n${savedNotes}\n\nRequest: ${userQuestion}\n\nAnswer directly and thoroughly in clear, plain-text points. Do not repeat the question and do not mention any file or image.`;
      } else {
        q = `${userQuestion} (Topic: ${item.name})\n\nGive a direct, thorough, well-structured plain-text answer. Do not repeat the question and do not mention any file or image.`;
      }


            const cards = AI_MODELS.slice(0, 25).map((m, idx) => {
        const access = getModelAccess(idx, m.id);
        const col = document.createElement('div');
        col.className = 'ai-col';
        const head = document.createElement('div');
        head.className = 'ai-col-head';
        head.innerHTML = `<span>${m.label}</span><small style="opacity:0.75;">${access.tierLabel}</small>`;
        const body = document.createElement('div');
        body.className = 'ai-col-text';
        const foot = document.createElement('div');
        foot.className = 'ai-col-foot';
        col.append(head, body, foot);
        aiGrid.appendChild(col);

        const cardObj = {
          model: m,
          col,
          head,
          body,
          foot,
          unlocked: access.unlocked,
          runSingleCard: async () => {},
          ok: false,
          text: '',
          ms: 99999
        };

        cardObj.runSingleCard = async () => {
          body.textContent = 'Thinking...';
          foot.innerHTML = '';
          try {
            const res = await querySingleModel(m, q, null,);
            // Consume 1-time ad credit after generating this single answer
            consumeOneTimeAdCredit(m.id);

            cardObj.ok = true;
            cardObj.text = res.text;
            cardObj.ms = res.ms;
            body.textContent = res.text;

            const writeBtn = document.createElement('button');
            writeBtn.type = 'button';
            writeBtn.className = 'write-note-btn';
            writeBtn.textContent = 'Write in Note';
            writeBtn.onclick = () => {
              const header = '[' + m.label + ']\n';
              item.notes = (item.notes.trim() ? item.notes.trim() + '\n\n' : '') + header + res.text;
              notesBox.value = item.notes;
              noteBtn.textContent = item.docs.length ? 'Notes (' + item.docs.length + ')' : 'Notes •';
              save();
              showWarning('Added ' + m.label + ' answer to notes!');
            };
            foot.appendChild(writeBtn);
          } catch (err: any) {
            body.textContent = 'Error: ' + (err.message || 'Failed');
          }
        };

        if (!access.unlocked) {
          body.textContent = `Locked (${access.tierLabel}). Watch a 5s ad for 1 free answer view, or get the 30-day plan.`;

          const adBtn = document.createElement('button');
          adBtn.type = 'button';
          adBtn.className = 'write-note-btn';
          adBtn.textContent = '🎬 Watch Ad (1 View)';
          adBtn.onclick = async () => {
            const rewarded = await watchAdToUnlock(m.label, m.id);
            if (rewarded) {
              head.innerHTML = `<span>${m.label}</span><small style="color:#86efac;">1-Time Ad View</small>`;
              await cardObj.runSingleCard();
            }
          };

          const subBtn = document.createElement('button');
          subBtn.type = 'button';
          subBtn.className = 't-btn t-reset';
          subBtn.style.marginLeft = '6px';
          subBtn.textContent = access.tierLabel;
          subBtn.onclick = async () => {
            const res = await openSubscriptionPopup(m.label, m.id);
            if (res === 'upgraded') {
              refreshPlanBadge();
              runAiBtn.click();
            } else if (res === 'ad') {
              const rewarded = await watchAdToUnlock(m.label, m.id);
              if (rewarded) {
                head.innerHTML = `<span>${m.label}</span><small style="color:#86efac;">1-Time Ad View</small>`;
                await cardObj.runSingleCard();
              }
            }
          };

          foot.append(adBtn, subBtn);
        } else {
          body.textContent = 'Queued...';
        }

        return cardObj;
      });

      const unlockedCards = cards.filter(c => c.unlocked);
      const BATCH_SIZE = 5;
      for (let i = 0; i < unlockedCards.length; i += BATCH_SIZE) {
        const slice = unlockedCards.slice(i, i + BATCH_SIZE);
        runAiBtn.textContent = `Comparing (${Math.min(i + BATCH_SIZE, unlockedCards.length)}/${unlockedCards.length})...`;
        await Promise.all(slice.map(c => c.runSingleCard()));
      }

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
      runAiBtn.textContent = 'Compare 25 AIs';
    };
// ============================================================================
// PART 9 OF 10: OFFLINE FILE ATTACHMENTS & ADD TASK HANDLER
// ============================================================================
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
    // ========================================================================
    // ATTACH VIDEO / HYPERLINKS (YOUTUBE, INSTAGRAM, FACEBOOK, WEB LINKS)
    // ========================================================================
    if (!Array.isArray(item.links)) item.links = [];

    const linkBar = document.createElement('div');
    linkBar.style.cssText = 'display:flex; gap:6px; flex-wrap:wrap; margin-top:10px;';

    const linkUrlIn = document.createElement('input');
    linkUrlIn.type = 'url';
    linkUrlIn.placeholder = 'Paste YouTube, Instagram, Facebook, or web link...';
    linkUrlIn.style.cssText = 'flex:2; min-width:170px;';

    const linkTitleIn = document.createElement('input');
    linkTitleIn.type = 'text';
    linkTitleIn.placeholder = 'Label (optional)';
    linkTitleIn.style.cssText = 'flex:1; min-width:100px;';

    const addLinkBtn = document.createElement('button');
    addLinkBtn.type = 'button';
    addLinkBtn.className = 't-btn note-btn';
    addLinkBtn.style.cssText = 'width:auto; padding:6px 12px;';
    addLinkBtn.textContent = '🔗 Add Link';

    const saveLink = () => {
      let rawUrl = linkUrlIn.value.trim();
      if (!rawUrl) return;
      if (!/^https?:\/\//i.test(rawUrl)) rawUrl = 'https://' + rawUrl;

      let validUrl: URL;
      try {
        validUrl = new URL(rawUrl);
      } catch {
        showWarning('Please enter a valid URL (e.g., https://youtube.com...)');
        return;
      }

      const host = validUrl.hostname.toLowerCase();
      const autoLabel =
        host.includes('youtube.com') || host.includes('youtu.be')
          ? '▶️ YouTube Video'
          : host.includes('instagram.com')
            ? '📸 Instagram Reel/Post'
            : host.includes('facebook.com') || host.includes('fb.watch')
              ? '📘 Facebook Video'
              : validUrl.hostname.replace(/^www\./, '');

      item.links!.push({
        id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title: linkTitleIn.value.trim() || autoLabel,
        url: validUrl.href
      });

      linkUrlIn.value = '';
      linkTitleIn.value = '';
      save();
      render();
      showWarning('Link attached to task!');
    };

    addLinkBtn.onclick = saveLink;
    linkUrlIn.onkeydown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveLink();
      }
    };

    linkBar.append(linkUrlIn, linkTitleIn, addLinkBtn);
    noteDrawer.appendChild(linkBar);

    if (item.links.length > 0) {
      const linkList = document.createElement('div');
      linkList.className = 'doc-list';
      linkList.style.marginTop = '8px';

      item.links.forEach((lnk: TaskLink, lIdx: number) => {
        const row = document.createElement('div');
        row.className = 'doc-item';

        const anchor = document.createElement('a');
        anchor.href = lnk.url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.className = 'doc-name';
        anchor.style.cssText = 'color:#ffe20b; text-decoration:underline; font-weight:700;';
        anchor.textContent = lnk.title;
        anchor.title = lnk.url;

        const actions = document.createElement('div');
        actions.className = 'doc-actions';

        const openLinkBtn = document.createElement('button');
        openLinkBtn.type = 'button';
        openLinkBtn.textContent = 'Watch / Open';
        openLinkBtn.onclick = () => window.open(lnk.url, '_blank', 'noopener,noreferrer');

        const copyLinkBtn = document.createElement('button');
        copyLinkBtn.type = 'button';
        copyLinkBtn.className = 't-reset';
        copyLinkBtn.textContent = 'Copy';
        copyLinkBtn.onclick = () => copyText(lnk.url, 'video link');

        const rmLinkBtn = document.createElement('button');
        rmLinkBtn.type = 'button';
        rmLinkBtn.className = 'del-btn';
        rmLinkBtn.textContent = '✕';
        rmLinkBtn.onclick = () => {
          item.links!.splice(lIdx, 1);
          save();
          render();
        };

        actions.append(openLinkBtn, copyLinkBtn, rmLinkBtn);
        row.append(anchor, actions);
        linkList.appendChild(row);
      });

      noteDrawer.appendChild(linkList);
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
// ============================================================================
// PART 10 OF 10: EVENT LISTENERS, ROLLOVER, SIDE MENU & INITIAL RENDER
// ============================================================================
// ============================================================================
// USER MONTH-TO-MONTH & YEAR-TO-YEAR TIMELINE PLANNER (WITH AI NOTES & DEADLINE)
// ============================================================================
const USER_TL_KEY = 'calthi_user_timelines_v1';
interface TimelineGoal {
  id: string;
  mode: 'month' | 'year';
  period: string;
  text: string;
  deadline?: string;
  notes?: string;
  done: boolean;
}

let activeTlMode: 'day' | 'month' | 'year' = 'day';

const viewDayBtn = el('viewDayBtn');
const viewMonthBtn = el('viewMonthBtn');
const viewYearBtn = el('viewYearBtn');
const timelineBoard = el('timelineBoard');
const timelineHeading = el('timelineHeading');
const tlPeriodInput = el('tlPeriodInput') as HTMLInputElement | null;
const tlGoalInput = el('tlGoalInput') as HTMLInputElement | null;
const tlDeadlineInput = el('tlDeadlineInput') as HTMLInputElement | null;
const tlAddBtn = el('tlAddBtn');
const tlGoalList = el('tlGoalList');
const shareUserTimelineBtn = el('shareUserTimelineBtn');

function loadUserTimelines(): TimelineGoal[] {
  try {
    return JSON.parse(localStorage.getItem(USER_TL_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveUserTimelines(goals: TimelineGoal[]) {
  localStorage.setItem(USER_TL_KEY, JSON.stringify(goals));
}

function renderUserTimeline() {
  if (!tlGoalList) return;
  const goals = loadUserTimelines().filter(g => g.mode === activeTlMode);
  goals.sort((a, b) => a.period.localeCompare(b.period));

  if (goals.length === 0) {
    tlGoalList.innerHTML = `<div class="empty">No ${activeTlMode === 'month' ? 'monthly' : 'yearly'} goals saved yet. Add one above!</div>`;
    return;
  }

  tlGoalList.innerHTML = '';
  goals.forEach(g => {
    const row = document.createElement('div');
    row.style.cssText =
      'border:1px solid #333; border-radius:8px; padding:10px; display:flex; flex-direction:column; gap:8px;';

    const topLine = document.createElement('div');
    topLine.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;';

    const left = document.createElement('label');
    left.style.cssText = 'display:flex; align-items:center; gap:8px; cursor:pointer; flex:1; flex-wrap:wrap;';

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = g.done;
    chk.onchange = () => {
      const all = loadUserTimelines();
      const target = all.find(x => x.id === g.id);
      if (target) {
        target.done = chk.checked;
        saveUserTimelines(all);
        renderUserTimeline();
      }
    };

    const deadlineBadge = g.deadline
      ? `<small style="color:#ff9e66; margin-left:6px; font-weight:700;">⏰ Due: ${g.deadline}</small>`
      : '';

    const txt = document.createElement('span');
    txt.innerHTML = `<strong style="color:#ffe20b;">[${g.period}]</strong> <span style="${g.done ? 'text-decoration:line-through; opacity:0.6;' : 'font-weight:700;'}">${g.text}</span>${deadlineBadge}`;

    left.append(chk, txt);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex; gap:6px; align-items:center;';

    const noteToggleBtn = document.createElement('button');
    noteToggleBtn.type = 'button';
    noteToggleBtn.className = 't-btn note-btn';
    noteToggleBtn.style.cssText = 'width:auto; padding:4px 9px; font-size:0.74rem;';
    noteToggleBtn.textContent = (g.notes || '').trim() ? 'Notes •' : 'Notes';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'del-btn';
    delBtn.textContent = '✕';
    delBtn.onclick = () => {
      const next = loadUserTimelines().filter(x => x.id !== g.id);
      saveUserTimelines(next);
      renderUserTimeline();
    };

    actions.append(noteToggleBtn, delBtn);
    topLine.append(left, actions);

    // Expandable AI Notes & Deadline Editor Drawer for this Milestone
    const subDrawer = document.createElement('div');
    subDrawer.className = 'drawer';
    subDrawer.style.marginTop = '4px';

    const metaRow = document.createElement('div');
    metaRow.style.cssText = 'display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px;';

    const editDueIn = document.createElement('input');
    editDueIn.type = 'date';
    editDueIn.value = g.deadline || '';
    editDueIn.style.cssText = 'width:auto; flex:1; min-width:140px;';
    editDueIn.onchange = () => {
      const all = loadUserTimelines();
      const target = all.find(x => x.id === g.id);
      if (target) {
        target.deadline = editDueIn.value;
        saveUserTimelines(all);
        renderUserTimeline();
      }
    };

    const aiPlanBtn = document.createElement('button');
    aiPlanBtn.type = 'button';
    aiPlanBtn.className = 't-btn';
    aiPlanBtn.style.cssText = 'width:auto; padding:5px 11px; font-size:0.75rem;';
    aiPlanBtn.textContent = '✨ Generate AI Action Plan';

    metaRow.append(editDueIn, aiPlanBtn);

    const noteArea = document.createElement('textarea');
    noteArea.className = 'task-notes-box';
    noteArea.rows = 3;
    noteArea.placeholder = 'Write milestone notes or click "Generate AI Action Plan"...';
    noteArea.value = g.notes || '';
    noteArea.oninput = () => {
      const all = loadUserTimelines();
      const target = all.find(x => x.id === g.id);
      if (target) {
        target.notes = noteArea.value;
        saveUserTimelines(all);
        noteToggleBtn.textContent = noteArea.value.trim() ? 'Notes •' : 'Notes';
      }
    };

    aiPlanBtn.onclick = async () => {
      aiPlanBtn.disabled = true;
      aiPlanBtn.textContent = 'Thinking...';
      try {
        const prompt = `Create a concise, practical step-by-step action plan for this ${g.mode === 'month' ? 'monthly' : 'yearly'} goal (${g.period}${g.deadline ? ', Target Deadline: ' + g.deadline : ''}): "${g.text}". Use plain-text bullet points only.`;
        const res = await querySingleModel(
          { id: 'sarvam-105b', label: 'Sarvam 105B 🇮🇳', provider: 'sarvam' },
          prompt,
          null
        );
        const all = loadUserTimelines();
        const target = all.find(x => x.id === g.id);
        if (target) {
          target.notes = (target.notes?.trim() ? target.notes.trim() + '\n\n' : '') + '[AI Action Plan]\n' + res.text;
          saveUserTimelines(all);
          noteArea.value = target.notes;
          noteToggleBtn.textContent = 'Notes •';
          showWarning('AI action plan added to milestone notes!');
        }
      } catch (err: any) {
        showWarning('AI Error: ' + (err?.message || 'Could not generate plan'));
      } finally {
        aiPlanBtn.disabled = false;
        aiPlanBtn.textContent = '✨ Generate AI Action Plan';
      }
    };

    subDrawer.append(metaRow, noteArea);
    noteToggleBtn.onclick = () => subDrawer.classList.toggle('open');

    row.append(topLine, subDrawer);
    tlGoalList.appendChild(row);
  });
}

function setTimelineMode(mode: 'day' | 'month' | 'year') {
  activeTlMode = mode;
  [viewDayBtn, viewMonthBtn, viewYearBtn].forEach(b => b && b.classList.add('t-reset'));

  if (mode === 'day') {
    if (viewDayBtn) viewDayBtn.classList.remove('t-reset');
    if (timelineBoard) timelineBoard.classList.remove('open');
    return;
  }

  if (timelineBoard) timelineBoard.classList.add('open');
  if (mode === 'month') {
    if (viewMonthBtn) viewMonthBtn.classList.remove('t-reset');
    if (timelineHeading) timelineHeading.textContent = '🗓️ Month-to-Month Goals Timeline';
    if (tlPeriodInput) {
      tlPeriodInput.type = 'month';
      tlPeriodInput.value = localTodayStr().slice(0, 7);
    }
  } else {
    if (viewYearBtn) viewYearBtn.classList.remove('t-reset');
    if (timelineHeading) timelineHeading.textContent = '🎯 Year-to-Year Vision Timeline';
    if (tlPeriodInput) {
      tlPeriodInput.type = 'number';
      tlPeriodInput.min = '2026';
      tlPeriodInput.max = '2040';
      tlPeriodInput.value = localTodayStr().slice(0, 4);
    }
  }
  renderUserTimeline();
}

if (viewDayBtn) viewDayBtn.onclick = () => setTimelineMode('day');
if (viewMonthBtn) viewMonthBtn.onclick = () => setTimelineMode('month');
if (viewYearBtn) viewYearBtn.onclick = () => setTimelineMode('year');

if (tlAddBtn) {
  tlAddBtn.onclick = () => {
    if (activeTlMode === 'day') return;
    const period = (tlPeriodInput?.value || '').trim();
    const text = (tlGoalInput?.value || '').trim();
    const deadline = (tlDeadlineInput?.value || '').trim();
    if (!period || !text) {
      showWarning('Enter both a period and a goal first!');
      return;
    }
    const all = loadUserTimelines();
    all.push({
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      mode: activeTlMode,
      period,
      text,
      deadline,
      notes: '',
      done: false
    });
    saveUserTimelines(all);
    if (tlGoalInput) tlGoalInput.value = '';
    if (tlDeadlineInput) tlDeadlineInput.value = '';
    renderUserTimeline();
    showWarning('Saved to your ' + (activeTlMode === 'month' ? 'Month-to-Month' : 'Year-to-Year') + ' timeline!');
  };
}

if (shareUserTimelineBtn) {
  shareUserTimelineBtn.onclick = () => {
    const mode = activeTlMode === 'year' ? 'year' : 'month';
    const items = loadUserTimelines()
      .filter(g => g.mode === mode)
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(0, 7);

    if (items.length === 0) {
      showWarning('Add at least 1 goal to your timeline before sharing!');
      return;
    }

    const nickname = (localStorage.getItem(ALIAS_KEY) || '').trim() || 'Young Builder';
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createRadialGradient(540, 320, 60, 540, 675, 980);
    bg.addColorStop(0, '#261f06');
    bg.addColorStop(0.6, '#0b0b0b');
    bg.addColorStop(1, '#000000');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = 'rgba(129, 117, 24, 0.5)';
    ctx.lineWidth = 4;
    ctx.strokeRect(44, 44, 992, 1262);
    ctx.fillStyle = '#595111';
    ctx.font = '900 52px system-ui, -apple-system, sans-serif';
    ctx.fillText(mode === 'month' ? 'MONTH-TO-MONTH TIMELINE' : 'YEAR-TO-YEAR TIMELINE', 90, 135);
    ctx.fillStyle = '#cccccc';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Planned by ${nickname} • CALTHI™`, 90, 178);

    let y = 260;
    items.forEach(item => {
      ctx.strokeStyle = 'rgba(255, 226, 11, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(115, y);
      ctx.lineTo(115, y + 115);
      ctx.stroke();
      ctx.fillStyle = item.done ? '#86efac' : '#5b5213';
      ctx.beginPath();
      ctx.arc(115, y + 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      const dueStr = item.deadline ? ` • Due ${item.deadline}` : '';
      ctx.fillText(`${item.period}${dueStr}${item.done ? ' ✓' : ''}`, 150, y + 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(item.text.slice(0, 46), 150, y + 58);
      y += 135;
    });

    ctx.fillStyle = '#47400c';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Build your timeline free → calthi.review', 90, 1245);

    const caption = `My ${mode === 'month' ? 'Month-to-Month' : 'Year-to-Year'} Timeline on CALTHI™ 🚀 Plan yours at https://calthi.review`;
    canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], `CALTHI_${mode}_Timeline.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: 'My CALTHI™ Timeline', text: caption, files: [file] });
          return;
        } catch {}
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CALTHI_${mode}_Timeline.png`;
      a.click();
      URL.revokeObjectURL(url);
      await copyText(caption, 'timeline image & caption');
    }, 'image/png');
  };
}

async function updateMenuReviewBar() {
  const scoreEl = el('navReviewScore');
  const barEl = el('navReviewBar');
  if (!scoreEl || !barEl) return;

  const applyRating = (avg: number, count: number) => {
    const clamped = Math.max(0, Math.min(5, avg));
    const pct = Math.round((clamped / 5) * 100);
    scoreEl.textContent = count > 0 ? `${clamped.toFixed(1)} / 5` : '0.0 / 5';
    barEl.style.width = `${pct}%`;

    if (count > 0 && clamped > 3.9) {
      scoreEl.style.color = '#554e17';
      scoreEl.style.background = 'rgba(255, 226, 11, 0.16)';
      scoreEl.style.padding = '2px 7px';
      scoreEl.style.borderRadius = '6px';
      scoreEl.style.border = '1px solid rgba(255, 226, 11, 0.45)';
      barEl.style.background = '#534b0d';
    } else {
      scoreEl.style.color = '#cccccc';
      scoreEl.style.background = 'transparent';
      scoreEl.style.padding = '0';
      scoreEl.style.border = 'none';
      barEl.style.background = '#888888';
    }
  };

  applyRating(0, 0);

  try {
    const res = await fetch(AI_WORKER_URL + '/feedback');
    const data = await res.json();
    const avg = Number(data.avgRating) || 0;
    const count = Number(data.totalReviews) || 0;
    applyRating(avg, count);
  } catch {}
}

updateMenuReviewBar();

const shareProgressBtn = el('shareProgressBtn');

async function generateAndShareUniqueProgressCard() {
  const curDate = datePicker?.value || localTodayStr();
  const items = state.days[curDate] || [];
  const doneCount = items.filter(t => t.done).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  let dayStudiedSec = 0;
  for (const t of items) {
    dayStudiedSec += Math.max(0, (Number(t.totalSec) || 0) - (Number(t.remSec) || 0));
  }
  const focusMins = Math.round(dayStudiedSec / 60);
  const nickname = (localStorage.getItem(ALIAS_KEY) || '').trim() || 'Young Builder';

  // Unique seed per user + date + stats so every shared card has a distinct geometric pattern & quote
  const seedStr = `${nickname}-${curDate}-${doneCount}-${focusMins}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const cardQuotes = [
    'Small daily wins build unstoppable momentum.',
    'Focused execution beats endless planning.',
    'Zero excuses. One locked-in session at a time.',
    'Consistency is my unfair advantage.',
    'Built today. Ready for tomorrow.'
  ];
  const chosenQuote = cardQuotes[hash % cardQuotes.length];

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep Obsidian & Gold Radial Backdrop
  const bg = ctx.createRadialGradient(540, 340, 60, 540, 675, 980);
  bg.addColorStop(0, '#241e08');
  bg.addColorStop(0.55, '#0b0b0b');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // 2. Unique Seeded 3D Orbital Rings (Distinct per post!)
  ctx.save();
  ctx.translate(540, 560);
  for (let r = 0; r < 6; r++) {
    const angle = ((hash >> (r * 3)) & 31) * 0.12 + r * 0.45;
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(255, 226, 11, ${0.07 + r * 0.025})`;
    ctx.lineWidth = 2 + (r % 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 260 + r * 48, 95 + r * 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
 // 3. Outer Gold Frame
  ctx.strokeStyle = 'rgba(255, 226, 11, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 992, 1262);

  // 4. Header Branding
  ctx.fillStyle = '#655c15';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('CALTHI™', 90, 135);

  ctx.fillStyle = '#a3a3a3';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('DAILY EXECUTION RECEIPT • ' + curDate, 90, 175);

    const streak = getCurrentStreak();

  // 5. User Badge + Streak Pill
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 42px system-ui, -apple-system, sans-serif';
  ctx.fillText(nickname, 90, 275);

  ctx.fillStyle = '#61580f';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`🔥 ${streak}-Day Streak`, 90, 322);

  // 6. Progress Ring
  const ringX = 540;
  const ringY = 560;
  const radius = 195;
  ctx.beginPath();
  ctx.arc(ringX, ringY, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 26;
  ctx.stroke();

  if (pct > 0) {
    ctx.beginPath();
    ctx.arc(ringX, ringY, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * pct) / 100);
    ctx.strokeStyle = '#655c15';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.fillStyle = '#655c15';
  ctx.font = '900 92px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${pct}%`, ringX, ringY + 22);

  ctx.fillStyle = '#d4d4d4';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('DAILY GOAL COMPLETE', ringX, ringY + 64);
  ctx.textAlign = 'left';

  // 7. Two Stat Boxes (Tasks Done & Focus Minutes)
  const drawStatBox = (bx: number, by: number, bw: number, bh: number, label: string, val: string) => {
    ctx.fillStyle = 'rgba(255, 226, 11, 0.08)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255, 226, 11, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#655c15';
    ctx.font = '900 52px system-ui, -apple-system, sans-serif';
    ctx.fillText(val, bx + 28, by + 76);

    ctx.fillStyle = '#cccccc';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, bx + 28, by + 116);
  };

  drawStatBox(90, 830, 430, 145, 'TASKS COMPLETED', `${doneCount} / ${totalCount}`);
  drawStatBox(560, 830, 430, 145, 'FOCUS TIME LOGGED', `${focusMins} mins`);

  // 8. Unique Motivational Footer & Live App Link
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`"${chosenQuote}"`, 90, 1075);

  ctx.fillStyle = '#655c15';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('Track your focus & compare 25 AIs → calthi.review', 90, 1235);

  const shareText = `My CALTHI™ Progress (${curDate}): ${doneCount}/${totalCount} tasks done (${pct}%) & ${focusMins} mins focused! 🚀 Try it free: https://calthi.review`;

  canvas.toBlob(async blob => {
    if (!blob) return;
    const file = new File([blob], `CALTHI_Progress_${curDate}.png`, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'My CALTHI™ Daily Progress',
          text: shareText,
          files: [file]
        });
        return;
      } catch {}
    }

    // Desktop fallback: download PNG card + copy caption
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CALTHI_Progress_${curDate}.png`;
    a.click();
    URL.revokeObjectURL(url);
    await copyText(shareText, 'progress card & caption');
  }, 'image/png');
}

if (shareProgressBtn) {
  shareProgressBtn.onclick = () => {
    generateAndShareUniqueProgressCard();
  };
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
    render();
  };
}

if (pastTasksBtn && pastTasksPanel) {
  pastTasksBtn.onclick = () => {
    pastTasksPanel.classList.toggle('open');
    renderPastTasks();
  };
}

if (moveAllPastBtn) {
  moveAllPastBtn.onclick = () => {
    const currentSel = datePicker?.value || localTodayStr();
    const pastDates = Object.keys(state.days).filter(d => d < currentSel);
    let moved = 0;

    if (!state.days[currentSel]) state.days[currentSel] = [];
    for (const d of pastDates) {
      const list = state.days[d] || [];
      const unfinished = list.filter(t => !t.done);
      if (unfinished.length > 0) {
        state.days[currentSel].push(...unfinished);
        state.days[d] = list.filter(t => t.done);
        moved += unfinished.length;
      }
    }

    if (moved === 0) {
      showWarning('No unfinished past tasks to move!');
      return;
    }
    save();
    render();
    showWarning(`Moved ${moved} unfinished past task(s) to ${currentSel}!`);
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

ensureMonetizationModals();
syncLeaderboardLive();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
