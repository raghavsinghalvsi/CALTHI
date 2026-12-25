export {};
import { getCurrentStreak } from './streak';

const WORKER_BASE = 'https://' + 'calthi.raghavsinghalff1214.workers.dev';
const STORAGE_KEY = 'calthi_v2';
const ALIAS_KEY = 'calthi_alias';
const PASS_KEY = 'calthi_alias_pass';
const REGION_KEY = 'calthi_user_region';

let latestBoard: any[] = [];

function getLocalStats() {
  const name = (localStorage.getItem(ALIAS_KEY) || '').trim();
  const password = (localStorage.getItem(PASS_KEY) || '').trim();
  const region = (localStorage.getItem(REGION_KEY) || 'India').trim();

  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const days = raw.days || {};
    let totalSec = 0;
    let doneTasks = 0;
    for (const dateKey of Object.keys(days)) {
      for (const t of days[dateKey] || []) {
        const studied = Math.max(0, (Number(t.totalSec) || 0) - (Number(t.remSec) || 0));
        totalSec += studied;
        if (t.done) doneTasks++;
      }
    }
    return { name, password, region, mins: Math.round(totalSec / 60), tasks: doneTasks };
  } catch {
    return { name, password, region, mins: 0, tasks: 0 };
  }
}

function formatMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function getFilteredBoard(): any[] {
  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  const scope = scopeSelect?.value || 'global';
  if (scope === 'global') return latestBoard;
  return latestBoard.filter(u => (u.region || 'India').toLowerCase() === scope.toLowerCase());
}

function renderTable() {
  const tbody = document.getElementById('lbBody');
  if (!tbody) return;

  const myStats = getLocalStats();
  const board = getFilteredBoard();

  if (board.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="color:#aaa; padding:16px;">No ranked users in this view yet — claim your Nickname + Password in Menu → Account!</td></tr>';
    return;
  }

  tbody.innerHTML = board
    .map((u, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
      const isMe = myStats.name && u.name.toLowerCase() === myStats.name.toLowerCase();
      const regionTag = u.region ? ` <small style="opacity:0.65;">(${u.region})</small>` : '';
      return `<tr class="${isMe ? 'col-super' : ''}">
        <td><strong>${medal}</strong></td>
        <td>${u.name}${regionTag}${isMe ? ' <small style="color:#ffe20b;">(You)</small>' : ''}</td>
        <td><strong>${formatMins(u.mins)}</strong></td>
        <td>${u.tasks}</td>
      </tr>`;
    })
    .join('');
}

async function generateAndShareRankCard() {
  const myStats = getLocalStats();
  if (!myStats.name) {
    alert('Please claim or log in to your Nickname in Menu → Account first!');
    return;
  }

  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  const scopeLabel = scopeSelect?.value === 'India' ? 'INDIA REGION RANK' : 'GLOBAL RANK';
  const board = getFilteredBoard();

  const rankIdx = board.findIndex(u => u.name.toLowerCase() === myStats.name.toLowerCase());
  const rankNum = rankIdx >= 0 ? rankIdx + 1 : board.length + 1;
  const entry = rankIdx >= 0 ? board[rankIdx] : myStats;
  const medal = rankNum === 1 ? '🥇' : rankNum === 2 ? '🥈' : rankNum === 3 ? '🥉' : '🏆';
  const streak = getCurrentStreak();

  const seedStr = `${entry.name}-${rankNum}-${entry.mins}-${entry.tasks}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Obsidian & Gold Backdrop
  const bg = ctx.createRadialGradient(540, 380, 60, 540, 675, 980);
  bg.addColorStop(0, '#292107');
  bg.addColorStop(0.55, '#0b0b0b');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  // 2. Seeded Orbital Rings
  ctx.save();
  ctx.translate(540, 540);
  for (let r = 0; r < 5; r++) {
    const angle = ((hash >> (r * 3)) & 31) * 0.14 + r * 0.5;
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = `rgba(255, 226, 11, ${0.08 + r * 0.025})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 270 + r * 46, 92 + r * 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 3. Outer Gold Frame
  ctx.strokeStyle = 'rgba(255, 226, 11, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 992, 1262);

  // 4. Header
  ctx.fillStyle = '#ffe20b';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('CALTHI™', 90, 135);

  ctx.fillStyle = '#a3a3a3';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`LIVE LEADERBOARD • ${scopeLabel}`, 90, 175);

  // 5. Center Rank & Streak
  ctx.textAlign = 'center';
  ctx.font = '96px system-ui, -apple-system, sans-serif';
  ctx.fillText(medal, 540, 330);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '900 132px system-ui, -apple-system, sans-serif';
  ctx.fillText(`#${rankNum}`, 540, 475);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(entry.name, 540, 548);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`🔥 ${streak}-Day Streak`, 540, 592);

  // 6. 3-Step Visual Podium
  const drawPodiumStep = (px: number, py: number, pw: number, ph: number, label: string, active: boolean) => {
    ctx.fillStyle = active ? 'rgba(255, 226, 11, 0.24)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = active ? '#ffe20b' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = active ? '#ffe20b' : '#888888';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, px + pw / 2, py + 48);
  };

  drawPodiumStep(210, 680, 210, 120, '#2', rankNum === 2);
  drawPodiumStep(435, 630, 210, 170, '#1', rankNum === 1);
  drawPodiumStep(660, 710, 210, 90, '#3', rankNum === 3);

  ctx.textAlign = 'left';

  // 7. Stat Boxes
  const drawStatBox = (bx: number, by: number, bw: number, bh: number, label: string, val: string) => {
    ctx.fillStyle = 'rgba(255, 226, 11, 0.08)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255, 226, 11, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#ffe20b';
    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(val, bx + 28, by + 76);

    ctx.fillStyle = '#cccccc';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, bx + 28, by + 116);
  };

  drawStatBox(90, 865, 430, 145, 'TOTAL FOCUS TIME', formatMins(entry.mins));
  drawStatBox(560, 865, 430, 145, 'TASKS COMPLETED', `${entry.tasks}`);

  // 8. Footer CTA
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('Can you beat my focus rank on CALTHI™?', 90, 1115);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('Join the Live Leaderboard → calthi.review', 90, 1235);

  const shareText = `I'm ranked #${rankNum} ${medal} (${scopeLabel}) on CALTHI™ with ${formatMins(entry.mins)} focus time & a ${streak}-day streak 🔥! Join at https://calthi.review`;

  canvas.toBlob(async blob => {
    if (!blob) return;
    const file = new File([blob], `CALTHI_Rank_${rankNum}.png`, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: `CALTHI™ Rank #${rankNum}`, text: shareText, files: [file] });
        return;
      } catch {}
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CALTHI_Rank_${rankNum}.png`;
    a.click();
    URL.revokeObjectURL(url);
    try {
      await navigator.clipboard.writeText(shareText);
      alert('Rank card downloaded & share caption copied to clipboard!');
    } catch {}
  }, 'image/png');
}

async function syncAndRenderLeaderboard() {
  const pulse = document.getElementById('livePulse');

  try {
    const myStats = getLocalStats();
    const hasAuth = Boolean(myStats.name && myStats.password.length >= 4);

    const res = await fetch(
      WORKER_BASE + '/leaderboard',
      hasAuth
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(myStats)
          }
        : { method: 'GET' }
    );

    const data = await res.json();
    latestBoard = data.board || [];
    renderTable();

    if (pulse) {
      pulse.textContent =
        '● LIVE • Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  } catch {
    if (pulse) pulse.textContent = '● OFFLINE';
  }
}

const scopeSelect = document.getElementById('lbScopeSelect');
if (scopeSelect) scopeSelect.onchange = () => renderTable();

const shareRankBtn = document.getElementById('shareRankBtn');
if (shareRankBtn) shareRankBtn.onclick = () => generateAndShareRankCard();

syncAndRenderLeaderboard();
setInterval(syncAndRenderLeaderboard, 15000);
