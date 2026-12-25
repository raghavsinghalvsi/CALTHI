// ============================================================================
// PART 1 OF 3: CONSTANTS, 195+ COUNTRY FLAGS RESOLVER & LOCAL STUDY STATS
// ============================================================================
export {};
import { getCurrentStreak } from './streak';

const WORKER_BASE = 'https://' + 'calthi.raghavsinghalff1214.workers.dev';
const STORAGE_KEY = 'calthi_v2';
const ALIAS_KEY = 'calthi_alias';
const PASS_KEY = 'calthi_alias_pass';
const REGION_KEY = 'calthi_user_region';

let latestBoard: any[] = [];

const ISO_CODES = [
  'AF','AL','DZ','AD','AO','AG','AR','AM','AU','AT','AZ','BS','BH','BD','BB','BY','BE','BZ','BJ','BT',
  'BO','BA','BW','BR','BN','BG','BF','BI','CV','KH','CM','CA','CF','TD','CL','CN','CO','KM','CG','CD',
  'CR','CI','HR','CU','CY','CZ','DK','DJ','DM','DO','EC','EG','SV','GQ','ER','EE','SZ','ET','FJ','FI',
  'FR','GA','GM','GE','DE','GH','GR','GD','GT','GN','GW','GY','HT','HN','HU','IS','IN','ID','IR','IQ',
  'IE','IL','IT','JM','JP','JO','KZ','KE','KI','KP','KR','KW','KG','LA','LV','LB','LS','LR','LY','LI',
  'LT','LU','MG','MW','MY','MV','ML','MT','MH','MR','MU','MX','FM','MD','MC','MN','ME','MA','MZ','MM',
  'NA','NR','NP','NL','NZ','NI','NE','NG','MK','NO','OM','PK','PW','PS','PA','PG','PY','PE','PH','PL',
  'PT','QA','RO','RU','RW','KN','LC','VC','WS','SM','ST','SA','SN','RS','SC','SL','SG','SK','SI','SB',
  'SO','ZA','SS','ES','LK','SD','SR','SE','CH','SY','TW','TJ','TZ','TH','TL','TG','TO','TT','TN','TR',
  'TM','TV','UG','UA','AE','GB','US','UY','UZ','VU','VA','VE','VN','YE','ZM','ZW'
];

const COUNTRY_FLAG_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = { global: '🌍' };
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (const code of ISO_CODES) {
      const name = (dn.of(code) || '').toLowerCase();
      const flag = code.replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)));
      if (name) map[name] = flag;
    }
  } catch {}
  return map;
})();

function countryToFlag(countryName?: string): string {
  const key = (countryName || 'India').trim().toLowerCase();
  return COUNTRY_FLAG_MAP[key] || '🌍';
}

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
// ============================================================================
// PART 2 OF 3: COUNTRY FILTER DROPDOWN & LEADERBOARD TABLE RENDERER
// ============================================================================
function populateCountryOptions() {
  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  if (!scopeSelect) return;

  const currentVal = scopeSelect.value || 'global';
  const myCountry = (localStorage.getItem(REGION_KEY) || 'India').trim();

  const countries = Array.from(
    new Set([myCountry, ...latestBoard.map(u => (u.region || 'India').trim())].filter(Boolean))
  ).sort();

  scopeSelect.innerHTML =
    `<option value="global">🌍 Global Rank</option>` +
    countries.map(c => `<option value="${c}">${countryToFlag(c)} ${c}</option>`).join('') +
    `<option value="clans">⚔️ Clan Rank</option>`;

  if (Array.from(scopeSelect.options).some(o => o.value === currentVal)) {
    scopeSelect.value = currentVal;
  }
}

function getFilteredBoard(): any[] {
  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  const scope = scopeSelect?.value || 'global';
  if (scope === 'global' || scope === 'clans') return latestBoard;
  return latestBoard.filter(u => (u.region || 'India').toLowerCase() === scope.toLowerCase());
}

async function renderTable() {
  const tbody = document.getElementById('lbBody');
  if (!tbody) return;

  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  const scope = scopeSelect?.value || 'global';

  // Display-only Clan Standings (no Join/View buttons on Leaderboard)
  if (scope === 'clans') {
    try {
      const res = await fetch(WORKER_BASE + '/clan-rankings');
      const data = await res.json();
      const clans: any[] = data.clans || [];
      tbody.innerHTML =
        clans.length === 0
          ? '<tr><td colspan="4" style="color:#aaa; padding:16px;">No clans ranked yet. Create or join one in Menu → ⚔️ Clan!</td></tr>'
          : clans
              .map((c, i) => {
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
                return `<tr>
                  <td><strong>${medal}</strong></td>
                  <td>⚔️ <strong>${c.clanName}</strong></td>
                  <td><strong>${formatMins(c.totalMins || 0)}</strong></td>
                  <td>${c.memberCount || 1}</td>
                </tr>`;
              })
              .join('');
    } catch {
      tbody.innerHTML = '<tr><td colspan="4" style="color:#aaa; padding:16px;">Could not load clan standings.</td></tr>';
    }
    return;
  }

  const myStats = getLocalStats();
  const board = getFilteredBoard();

  if (board.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="4" style="color:#aaa; padding:16px;">No ranked users in this country yet — claim your Nickname in Menu → Account!</td></tr>';
    return;
  }

  tbody.innerHTML = board
    .map((u, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
      const isMe = myStats.name && u.name.toLowerCase() === myStats.name.toLowerCase();
      const flag = countryToFlag(u.region);
      return `<tr class="${isMe ? 'col-super' : ''}">
        <td><strong>${medal}</strong></td>
        <td>${flag} ${u.name}${isMe ? ' <small style="color:#ffe20b;">(You)</small>' : ''}</td>
        <td><strong>${formatMins(u.mins)}</strong></td>
        <td>${u.tasks}</td>
      </tr>`;
    })
    .join('');
}
// ============================================================================
// PART 3 OF 3: SHARE MY RANK PODIUM CARD & LIVE 15-SECOND SYNC LOOP
// ============================================================================
async function generateAndShareRankCard() {
  const myStats = getLocalStats();
  if (!myStats.name) {
    alert('Please claim or log in to your Nickname in Menu → Account first!');
    return;
  }

  const scopeSelect = document.getElementById('lbScopeSelect') as HTMLSelectElement | null;
  const scopeVal = scopeSelect?.value || 'global';
  const myFlag = countryToFlag(myStats.region);
  const scopeLabel =
    scopeVal === 'global' || scopeVal === 'clans' ? 'GLOBAL RANK' : `${scopeVal.toUpperCase()} RANK`;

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

  const bg = ctx.createRadialGradient(540, 380, 60, 540, 675, 980);
  bg.addColorStop(0, '#292107');
  bg.addColorStop(0.55, '#0b0b0b');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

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

  ctx.strokeStyle = 'rgba(255, 226, 11, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 992, 1262);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText('CALTHI™', 90, 135);

  ctx.fillStyle = '#a3a3a3';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`LIVE LEADERBOARD • ${scopeLabel}`, 90, 175);

  ctx.textAlign = 'center';
  ctx.font = '96px system-ui, -apple-system, sans-serif';
  ctx.fillText(medal, 540, 330);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '900 132px system-ui, -apple-system, sans-serif';
  ctx.fillText(`#${rankNum}`, 540, 475);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${myFlag} ${entry.name}`, 540, 548);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`🔥 ${streak}-Day Streak`, 540, 592);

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

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('Can you beat my focus rank on CALTHI™?', 90, 1115);

  ctx.fillStyle = '#ffe20b';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('Join the Live Leaderboard → raghavsinghalvsi.github.io/CALTHI', 90, 1235);

  const shareText = `I'm ranked #${rankNum} ${medal} (${myFlag} ${scopeLabel}) on CALTHI™ with ${formatMins(entry.mins)} focus time & a ${streak}-day streak 🔥! Join at https://github.io`;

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
    populateCountryOptions();
    await renderTable();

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
