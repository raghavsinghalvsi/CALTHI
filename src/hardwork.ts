// ============================================================================
// PART 3 OF 4: src/hardwork.ts (CONSTANTS, DOMAIN PROMPTS & MODEL CALLER)
// ============================================================================
export {};

const WORKER_BASE = 'https://' + 'calthi.raghavsinghalff1214.workers.dev';
const STORAGE_KEY = 'calthi_v2';

const FIELD_SYSTEM_PROMPTS: Record<string, string> = {
  coding:
    'You are a Principal Software Architect. Break this complex engineering task into clean architecture decisions, edge cases, exact code structure, and 4 numbered actionable build tasks (with realistic minutes).',
  editing:
    'You are an Elite Viral Video Director & Editor. Design a second-by-second retention hook, visual pacing cuts, sound design cues, on-screen text overlays, and 4 numbered production tasks (with realistic minutes).',
  marketing:
    'You are a Growth & Digital Marketing Strategist. Build a zero-budget distribution funnel, high-converting hook angles, platform-specific posting schedule, and 4 numbered growth tasks (with realistic minutes).',
  quantum:
    'You are a Quantum Computing & Post-Quantum Cryptography Researcher. Provide rigorous mathematical intuition, gate-level or lattice breakdown, Qiskit/Python implementation steps, and 4 numbered study/lab tasks.',
  startup:
    'You are a Y-Combinator-caliber Startup Advisor. Identify the core user bottleneck, pricing/retention leverage, validation experiments, and 4 numbered execution tasks (with realistic minutes).',
  study:
    'You are an Olympiad & JEE/NEET Master Mentor. Break this complex topic into first-principles concepts, common trap patterns, active-recall drills, and 4 numbered timed study blocks.'
};

const hwFieldSelect = document.getElementById('hwFieldSelect') as HTMLSelectElement | null;
const hwEngineSelect = document.getElementById('hwEngineSelect') as HTMLSelectElement | null;
const hwPromptInput = document.getElementById('hwPromptInput') as HTMLTextAreaElement | null;
const hwRunBtn = document.getElementById('hwRunBtn') as HTMLButtonElement | null;
const hwSendToTasksBtn = document.getElementById('hwSendToTasksBtn') as HTMLButtonElement | null;
const hwStatus = document.getElementById('hwStatus');
const hwResultsGrid = document.getElementById('hwResultsGrid');

let latestCombinedBlueprint = '';

async function callHighModel(label: string, provider: string, model: string, systemPrompt: string, userGoal: string) {
  const res = await fetch(WORKER_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userGoal }
      ]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `${label} failed`);
  return { label, reply: (data.reply || '').trim() };
}

function formatText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}
// ============================================================================
// PART 4 OF 4: src/hardwork.ts (RIGHT-SIDE SHIP BUTTON & SINGLE-TASK IMPORTER)
// ============================================================================
function addSingleHardWorkTask(taskTitle: string, fullBlueprint: string) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const state = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"deadline":"","days":{}}');
    } catch {
      return { deadline: '', days: {} };
    }
  })();
  if (!state.days) state.days = {};
  if (!state.days[todayStr]) state.days[todayStr] = [];

  // Push ONLY 1 unified task with the full blueprint inside Notes (no file download)
  state.days[todayStr].push({
    id: 'hw_' + Date.now(),
    name: `🧠 ${taskTitle.slice(0, 68)}`,
    totalSec: 60 * 60,
    remSec: 60 * 60,
    running: false,
    done: false,
    notes: fullBlueprint.slice(0, 5000),
    links: [],
    aiHistory: []
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  alert(`Added 1 HardWork task ("${taskTitle}") to Today (${todayStr})!`);
  window.location.href = 'index.html';
}

if (hwRunBtn) {
  hwRunBtn.onclick = async () => {
    const field = hwFieldSelect?.value || 'coding';
    const engine = hwEngineSelect?.value || 'carbon';
    const goal = (hwPromptInput?.value || '').trim();

    if (goal.length < 6) {
      if (hwStatus) {
        hwStatus.style.color = '#ff580b';
        hwStatus.textContent = 'Describe your complex task or project in at least a few words first.';
      }
      return;
    }

    hwRunBtn.disabled = true;
    hwRunBtn.textContent = '⏳ Executing Analysis...';
    if (hwSendToTasksBtn) hwSendToTasksBtn.style.display = 'none';
    if (hwResultsGrid) hwResultsGrid.innerHTML = '';
    if (hwStatus) {
      hwStatus.style.color = '#ffe20b';
      hwStatus.textContent = 'Synthesizing high-reasoning blueprint...';
    }

    const sys = FIELD_SYSTEM_PROMPTS[field] || FIELD_SYSTEM_PROMPTS.coding;

    const jobs =
      engine === 'carbon'
        ? [callHighModel('⏱️ Gemini Carbon (Most Complex Work)', 'gemini', 'gemini-3.5-pro', sys, goal)]
        : engine === 'hydrogen'
          ? [callHighModel('⚡ Gemini Hydrogen (Default • Fast)', 'gemini', 'gemini-3.5-flash-lite', sys, goal)]
          : engine === 'sarvam'
            ? [callHighModel('🇮🇳 Sarvam 105B Reasoning', 'sarvam', 'sarvam-105b', sys, goal)]
            : engine === 'deepseek'
              ? [callHighModel('🧠 QwQ 32B Reasoning', 'cf-ai', '@cf/qwen/qwq-32b', sys, goal)]
              : [
                  callHighModel('⏱️ Gemini Carbon (Most Complex Work)', 'gemini', 'gemini-3.5-pro', sys, goal),
                  callHighModel('🇮🇳 Sarvam 105B Reasoning', 'sarvam', 'sarvam-105b', sys, goal),
                  callHighModel('🧠 QwQ 32B Reasoning', 'cf-ai', '@cf/qwen/qwq-32b', sys, goal)
                ];

    const settled = await Promise.allSettled(jobs);
    const outputs: { label: string; reply: string }[] = [];

    settled.forEach(item => {
      if (item.status === 'fulfilled' && item.value.reply) {
        outputs.push(item.value);
      } else if (item.status === 'rejected') {
        outputs.push({ label: '⚠️ Model Notice', reply: item.reason?.message || 'Model unavailable' });
      }
    });

    latestCombinedBlueprint = outputs.map(o => `### ${o.label}\n${o.reply}`).join('\n\n');

    if (hwResultsGrid) {
      hwResultsGrid.innerHTML = '';
      outputs.forEach(o => {
        const card = document.createElement('div');
        card.className = 'guide-card';
        card.style.borderColor = 'rgba(255,226,11,0.35)';

        // Header row with Model Name on Left + "🚀 Ship" button on Right
        const headRow = document.createElement('div');
        headRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;';

        const titleEl = document.createElement('h3');
        titleEl.style.cssText = 'margin:0; color:#ffe20b; font-size:0.95rem;';
        titleEl.textContent = o.label;

        const shipModelBtn = document.createElement('button');
        shipModelBtn.type = 'button';
        shipModelBtn.className = 't-btn';
        shipModelBtn.style.cssText = 'width:auto; padding:4px 10px; font-size:0.74rem; background:#ffe20b; color:#000; font-weight:800;';
        shipModelBtn.textContent = '🚀 Ship';
        shipModelBtn.onclick = () => addSingleHardWorkTask(goal, `### ${o.label}\n${o.reply}`);

        headRow.append(titleEl, shipModelBtn);

        const bodyEl = document.createElement('div');
        bodyEl.style.cssText = 'font-size:0.82rem; line-height:1.5;';
        bodyEl.innerHTML = formatText(o.reply);

        card.append(headRow, bodyEl);
        hwResultsGrid.appendChild(card);
      });
    }

    if (hwSendToTasksBtn && outputs.length > 0) {
      hwSendToTasksBtn.textContent = '+ Add 1 Task to Today';
      hwSendToTasksBtn.style.display = 'inline-block';
    }
    if (hwStatus) {
      hwStatus.style.color = '#86efac';
      hwStatus.textContent = `✓ Generated ${outputs.length} high-reasoning blueprint(s)!`;
    }

    hwRunBtn.disabled = false;
    hwRunBtn.textContent = '⚡ Execute Deep Analysis';
  };
}

if (hwSendToTasksBtn) {
  hwSendToTasksBtn.onclick = () => {
    const goal = (hwPromptInput?.value || 'Complex Deep Work').trim();
    addSingleHardWorkTask(goal, latestCombinedBlueprint);
  };
}
