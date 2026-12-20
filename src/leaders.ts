export {};

const WORKER_BASE = 'https://' + 'YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev';
const STORAGE_KEY = 'calthi_v2';
const ALIAS_KEY = 'calthi_alias';
const PASS_KEY = 'calthi_alias_pass';

function getLocalStats() {
  const name = (localStorage.getItem(ALIAS_KEY) || '').trim();
  const password = (localStorage.getItem(PASS_KEY) || '').trim();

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
    return { name, password, mins: Math.round(totalSec / 60), tasks: doneTasks };
  } catch {
    return { name, password, mins: 0, tasks: 0 };
  }
}

function formatMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

async function syncAndRenderLeaderboard() {
  const tbody = document.getElementById('lbBody');
  const pulse = document.getElementById('livePulse');
  if (!tbody) return;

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
    const board: any[] = data.board || [];

    if (board.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="4" style="color:#aaa; padding:16px;">No verified users yet — claim your Nickname + Password in Menu → Account!</td></tr>';
      return;
    }

    tbody.innerHTML = board
      .map((u, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const isMe = myStats.name && u.name.toLowerCase() === myStats.name.toLowerCase();
        return `<tr class="${isMe ? 'col-super' : ''}">
          <td><strong>${medal}</strong></td>
          <td>${u.name}${isMe ? ' <small style="color:#ffe20b;">(You)</small>' : ''}</td>
          <td><strong>${formatMins(u.mins)}</strong></td>
          <td>${u.tasks}</td>
        </tr>`;
      })
      .join('');

    if (pulse) {
      pulse.textContent =
        '● LIVE • Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  } catch {
    if (pulse) pulse.textContent = '● OFFLINE';
  }
}

syncAndRenderLeaderboard();
setInterval(syncAndRenderLeaderboard, 15000);
