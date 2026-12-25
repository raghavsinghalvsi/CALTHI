let clanGamePoints = 0;

function getMyGamePts(): number {
  return clanGamePoints;
}

function initClanGames(
  _getName: () => string,
  _onGameState: (gameState: any) => void | Promise<void>,
  _onChatMessage: (message: string) => void | Promise<void>
) {
  return {
    onRemoteGameState(_gameState: any) {
      // Clan games are not configured in this build; keep clan sync working.
    }
  };
}

const WORKER_BASE = 'https://' + 'calthi.raghavsinghalff1214.workers.dev';
const STORAGE_KEY = 'calthi_v2';
const ALIAS_KEY = 'calthi_alias';
const CLAN_KEY = 'calthi_active_clan';
const CLAN_NAME_KEY = 'calthi_active_clan_name';

const CLAN_EMOJIS = ['🔥', '🚀', '⚡', '💯', '👑', '🎯', '💪', '🧠', '🏆', '✨', '🎉', '🙌'];

function getLocalStats() {
  const name = (localStorage.getItem(ALIAS_KEY) || '').trim();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const days = raw.days || {};
    let totalSec = 0;
    let doneTasks = 0;
    for (const dateKey of Object.keys(days)) {
      for (const t of days[dateKey] || []) {
        totalSec += Math.max(0, (Number(t.totalSec) || 0) - (Number(t.remSec) || 0));
        if (t.done) doneTasks++;
      }
    }
    return { name, mins: Math.round(totalSec / 60), tasks: doneTasks };
  } catch {
    return { name, mins: 0, tasks: 0 };
  }
}

function formatMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function generateSpecificClanCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let mid = '';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 6; i++) mid += chars[arr[i] % chars.length];
  return `CLAN-${mid}-XYZ`;
}

const setupCard = document.getElementById('clanSetupCard');
const liveCard = document.getElementById('clanLiveCard');
const leaveClanBtn = document.getElementById('leaveClanBtn');
const tabJoinBtn = document.getElementById('tabJoinClanBtn');
const tabCreateBtn = document.getElementById('tabCreateClanBtn');
const joinPanel = document.getElementById('joinClanPanel');
const createPanel = document.getElementById('createClanPanel');
const statusEl = document.getElementById('clanActionStatus');

let pollTimer: number | null = null;
let renderedChatCount = 0;

if (tabJoinBtn && tabCreateBtn && joinPanel && createPanel) {
  tabJoinBtn.onclick = () => {
    joinPanel.style.display = 'block';
    createPanel.style.display = 'none';
    tabJoinBtn.classList.remove('t-reset');
    tabCreateBtn.classList.add('t-reset');
  };
  tabCreateBtn.onclick = () => {
    createPanel.style.display = 'block';
    joinPanel.style.display = 'none';
    tabCreateBtn.classList.remove('t-reset');
    tabJoinBtn.classList.add('t-reset');
  };
}

const clanGames = initClanGames(
  () => getLocalStats().name || 'Member',
  async gameState => {
    const code = localStorage.getItem(CLAN_KEY);
    if (code) await syncClan(code, { type: 'game', name: getLocalStats().name, game: gameState });
  },
  async msg => {
    const code = localStorage.getItem(CLAN_KEY);
    if (code) await syncClan(code, { type: 'chat', name: getLocalStats().name, text: msg });
  }
);

async function syncClan(code: string, customBody?: any) {
  const stats = getLocalStats();
  if (!stats.name) return;

  const body = customBody || {
    type: 'sync',
    name: stats.name,
    mins: stats.mins,
    tasks: stats.tasks,
    gamePts: getMyGamePts()
  };

  const res = await fetch(`${WORKER_BASE}/clan?code=${encodeURIComponent(code)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Clan error');

  if (setupCard) setupCard.style.display = 'none';
  if (liveCard) liveCard.style.display = 'block';
  if (leaveClanBtn) leaveClanBtn.style.display = 'inline-block';

  const titleEl = document.getElementById('activeClanTitle');
  const codeTextEl = document.getElementById('activeClanCodeText');
  const totalEl = document.getElementById('clanTotalMins');
  const tbody = document.getElementById('clanMembersBody');
  const chips = document.getElementById('clanFriendsChips');
  const feed = document.getElementById('clanChatFeed');

  if (titleEl) titleEl.textContent = `⚔️ ${data.clanName || code}`;
  if (codeTextEl) codeTextEl.textContent = data.code || code;
  if (totalEl) totalEl.textContent = `Clan Total: ${formatMins(data.totalClanMins || 0)}`;

  const roster: any[] = data.roster || [];
  if (chips) {
    chips.innerHTML = roster
      .map(
        m =>
          `<span style="padding:3px 9px; border-radius:999px; font-size:0.74rem; border:1px solid ${m.online ? '#86efac' : '#444'};">
            ${m.online ? '🟢' : '⚪'} <strong>${m.name}</strong> • 🎮 ${m.gamePts || 0} pts
          </span>`
      )
      .join('');
  }

  if (tbody) {
    tbody.innerHTML = roster
      .map((m, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
        const badge = m.online
          ? '<span style="color:#86efac; font-weight:700;">🟢 Live</span>'
          : '<span style="opacity:0.55;">⚪ Offline</span>';
        return `<tr>
          <td><strong>${medal}</strong></td>
          <td><strong>${m.name}</strong></td>
          <td>${badge}</td>
          <td><strong>${formatMins(m.mins)}</strong></td>
          <td>${m.tasks}</td>
        </tr>`;
      })
      .join('');
  }

  const chatList: any[] = data.chat || [];
  if (feed && chatList.length !== renderedChatCount) {
    renderedChatCount = chatList.length;
    feed.innerHTML = chatList
      .map(c => `<div style="margin-bottom:4px;"><strong style="color:#ffe20b;">${c.name}</strong> <small style="opacity:0.55;">${c.time || ''}</small>: <span>${c.text}</span></div>`)
      .join('');
    feed.scrollTop = feed.scrollHeight;
  }

  if (data.game) clanGames.onRemoteGameState(data.game);
}

function enterClanRoom(code: string) {
  localStorage.setItem(CLAN_KEY, code);
  renderedChatCount = 0;
  if (pollTimer) clearInterval(pollTimer);
  syncClan(code).catch(() => {});
  pollTimer = window.setInterval(() => syncClan(code).catch(() => {}), 3500);
}

// Create Clan Button -> Generates Specific CLAN-XXXXXX-XYZ Code
const createBtn = document.getElementById('createClanSubmitBtn');
if (createBtn) {
  createBtn.onclick = async () => {
    const stats = getLocalStats();
    if (!stats.name) {
      alert('Claim your Nickname in Menu → Account first!');
      return;
    }
    const nameIn = document.getElementById('newClanNameIn') as HTMLInputElement | null;
    const clanName = (nameIn?.value || '').trim() || `${stats.name}'s Clan`;
    const specificCode = generateSpecificClanCode();

    if (statusEl) {
      statusEl.style.color = '#ffe20b';
      statusEl.textContent = 'Creating clan...';
    }
    try {
      await syncClan(specificCode, {
        type: 'create',
        name: stats.name,
        clanName,
        mins: stats.mins,
        tasks: stats.tasks,
        gamePts: getMyGamePts()
      });
      localStorage.setItem(CLAN_NAME_KEY, clanName);
      enterClanRoom(specificCode);
    } catch (err: any) {
      if (statusEl) {
        statusEl.style.color = '#ff580b';
        statusEl.textContent = err.message;
      }
    }
  };
}

// Join Clan by Specific Code Button
const joinBtn = document.getElementById('joinClanSubmitBtn');
if (joinBtn) {
  joinBtn.onclick = async () => {
    const stats = getLocalStats();
    if (!stats.name) {
      alert('Claim your Nickname in Menu → Account first!');
      return;
    }
    const codeIn = document.getElementById('joinClanCodeIn') as HTMLInputElement | null;
    const code = (codeIn?.value || '').trim().toUpperCase();
    if (!code) return;

    if (statusEl) {
      statusEl.style.color = '#ffe20b';
      statusEl.textContent = 'Joining clan...';
    }
    try {
      await syncClan(code, {
        type: 'join',
        name: stats.name,
        mins: stats.mins,
        tasks: stats.tasks,
        gamePts: getMyGamePts()
      });
      enterClanRoom(code);
    } catch (err: any) {
      if (statusEl) {
        statusEl.style.color = '#ff580b';
        statusEl.textContent = err.message;
      }
    }
  };
}

// Copy Clan Code, Chat, Random Emoji & Leave Clan
const copyCodeBtn = document.getElementById('copyClanCodeBtn');
if (copyCodeBtn) {
  copyCodeBtn.onclick = async () => {
    const code = localStorage.getItem(CLAN_KEY) || '';
    if (!code) return;
    await navigator.clipboard.writeText(code);
    alert('Copied Clan Code: ' + code);
  };
}

const chatIn = document.getElementById('clanChatInput') as HTMLInputElement | null;
const sendBtn = document.getElementById('clanSendBtn');
if (sendBtn && chatIn) {
  sendBtn.onclick = async () => {
    const code = localStorage.getItem(CLAN_KEY);
    const val = chatIn.value.trim();
    if (!code || !val) return;
    chatIn.value = '';
    await syncClan(code, { type: 'chat', name: getLocalStats().name, text: val });
  };
  chatIn.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendBtn.click();
    }
  };
}

const cheerBtn = document.getElementById('clanCheerBtn');
if (cheerBtn) {
  cheerBtn.onclick = async () => {
    const code = localStorage.getItem(CLAN_KEY);
    if (code) await syncClan(code, { type: 'chat', name: getLocalStats().name, text: '🔥 Keep locking in! Let’s win today’s sprint!' });
  };
}

const randEmojiBtn = document.getElementById('clanRandEmojiBtn');
if (randEmojiBtn) {
  randEmojiBtn.onclick = async () => {
    const code = localStorage.getItem(CLAN_KEY);
    if (!code) return;
    const pick = CLAN_EMOJIS[Math.floor(Math.random() * CLAN_EMOJIS.length)];
    await syncClan(code, { type: 'chat', name: getLocalStats().name, text: `${pick}${pick}${pick}` });
  };
}

if (leaveClanBtn) {
  leaveClanBtn.onclick = () => {
    if (pollTimer) clearInterval(pollTimer);
    localStorage.removeItem(CLAN_KEY);
    localStorage.removeItem(CLAN_NAME_KEY);
    if (liveCard) liveCard.style.display = 'none';
    if (leaveClanBtn) leaveClanBtn.style.display = 'none';
    if (setupCard) setupCard.style.display = 'block';
    if (statusEl) statusEl.textContent = '';
  };
}

