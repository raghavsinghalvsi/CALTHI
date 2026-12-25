const WORKER_BASE = 'https://' + 'calthi.raghavsinghalff1214.workers.dev';

export function initFriend1v1Arena(
  getMyInfo: () => { name: string; code: string },
  getFriendInfo: () => { name: string; code: string } | null
) {
  const stage = document.getElementById('friendDuelStage');
  const statusEl = document.getElementById('friendDuelStatus');
  const tabs = document.querySelectorAll('.fgame-tab-btn');
  if (!stage) return;

  let activeGame = 'ttt';
  let sharedState: any = null;
  let pollTimer: number | null = null;

  const getDuelRoomCode = () => {
    const me = getMyInfo();
    const fr = getFriendInfo();
    if (!me.code || !fr?.code) return '';
    const sorted = [me.code, fr.code].sort();
    const raw = (sorted[0].slice(4, 10) + '_' + sorted[1].slice(4, 10)).replace(/[^A-Z0-9_-]/gi, '');
    return 'DUEL_' + raw.toUpperCase();
  };

  const syncDuel = async (newGame?: any) => {
    const roomCode = getDuelRoomCode();
    const me = getMyInfo();
    if (!roomCode || !me.name) return;

    try {
      const payload = newGame
        ? { type: 'game', name: me.name, game: newGame }
        : { type: 'sync', name: me.name, mins: 0, tasks: 0 };

      const res = await fetch(`${WORKER_BASE}/clan?code=${encodeURIComponent(roomCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (statusEl) {
        statusEl.textContent = '● 1v1 Live Room Ready';
        statusEl.style.color = '#86efac';
      }
      if (data.game) {
        sharedState = data.game;
        if (sharedState.kind === activeGame) renderActive();
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = '● Offline';
        statusEl.style.color = '#ff580b';
      }
    }
  };

  // 1. 1v1 TIC-TAC-TOE
  const renderTTT = () => {
    const me = getMyInfo().name;
    const fr = getFriendInfo()?.name || 'Friend';
    const g =
      sharedState?.kind === 'ttt'
        ? sharedState
        : { kind: 'ttt', board: Array(9).fill(''), turn: 'X', p1: me, p2: fr };

    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let win = '';
    for (const [a, b, c] of wins) {
      if (g.board[a] && g.board[a] === g.board[b] && g.board[a] === g.board[c]) win = g.board[a];
    }

    stage.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:8px;">
        <span>X: <strong>${g.p1}</strong> vs O: <strong>${g.p2}</strong></span>
        <button type="button" id="fTttReset" class="t-btn t-reset" style="width:auto; padding:3px 8px; font-size:0.72rem;">Reset</button>
      </div>
      <div style="color:#ffe20b; font-weight:800; font-size:0.82rem; margin-bottom:8px;">
        ${win ? `🏆 Winner: ${win}!` : g.board.every((x: string) => x) ? '🤝 Draw!' : `Turn: ${g.turn}`}
      </div>
      <div id="fTttGrid" style="display:grid; grid-template-columns:repeat(3, 54px); gap:6px; justify-content:center;"></div>
    `;

    const grid = document.getElementById('fTttGrid')!;
    g.board.forEach((cell: string, idx: number) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = cell;
      b.style.cssText = 'height:54px; font-size:1.3rem; font-weight:900; background:#1c1c1c; border:1px solid #444; color:#ffe20b; border-radius:8px; cursor:pointer;';
      b.onclick = async () => {
        if (cell || win) return;
        g.board[idx] = g.turn;
        g.turn = g.turn === 'X' ? 'O' : 'X';
        sharedState = g;
        renderTTT();
        await syncDuel(g);
      };
      grid.appendChild(b);
    });

    document.getElementById('fTttReset')!.onclick = async () => {
      const fresh = { kind: 'ttt', board: Array(9).fill(''), turn: 'X', p1: me, p2: fr };
      sharedState = fresh;
      renderTTT();
      await syncDuel(fresh);
    };
  };

  // 2. 1v1 MINI 5x5 CHESS
  const renderChess = () => {
    const init = ['♜','♞','♝','♛','♚','♟','♟','♟','♟','♟','','','','','','♙','♙','♙','♙','♙','♖','♘','♗','♕','♔'];
    const g = sharedState?.kind === 'chess' ? sharedState : { kind: 'chess', board: [...init], turn: 'White' };
    let sel = -1;

    const draw = () => {
      stage.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:6px;">
          <strong style="color:#ffe20b;">♟️ 1v1 Speed Chess • Turn: ${g.turn}</strong>
          <button type="button" id="fChessReset" class="t-btn t-reset" style="width:auto; padding:3px 8px; font-size:0.72rem;">Reset</button>
        </div>
        <div id="fChessGrid" style="display:grid; grid-template-columns:repeat(5, 44px); gap:2px; justify-content:center;"></div>
      `;
      const grid = document.getElementById('fChessGrid')!;
      g.board.forEach((p: string, i: number) => {
        const sq = document.createElement('button');
        sq.type = 'button';
        const dark = (Math.floor(i / 5) + (i % 5)) % 2 === 1;
        sq.style.cssText = `height:44px; font-size:1.3rem; border:1px solid ${sel === i ? '#ffe20b' : '#333'}; background:${dark ? '#262626' : '#3f3f46'}; color:#fff; cursor:pointer; padding:0;`;
        sq.textContent = p;
        sq.onclick = async () => {
          if (sel === -1) {
            if (p) { sel = i; draw(); }
          } else {
            if (sel !== i) {
              g.board[i] = g.board[sel];
              g.board[sel] = '';
              g.turn = g.turn === 'White' ? 'Black' : 'White';
              sel = -1;
              sharedState = g;
              draw();
              await syncDuel(g);
            } else { sel = -1; draw(); }
          }
        };
        grid.appendChild(sq);
      });
      document.getElementById('fChessReset')!.onclick = async () => {
        sharedState = { kind: 'chess', board: [...init], turn: 'White' };
        draw();
        await syncDuel(sharedState);
      };
    };
    draw();
  };

  // 3. 1v1 CONNECT-4 DROP (6x7)
  const renderConnect4 = () => {
    const g = sharedState?.kind === 'c4' ? sharedState : { kind: 'c4', grid: Array(42).fill(''), turn: '🔴' };
    stage.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:6px;">
        <strong style="color:#ffe20b;">🔴🟡 Connect-4 • Next Disc: ${g.turn}</strong>
        <button type="button" id="fC4Reset" class="t-btn t-reset" style="width:auto; padding:3px 8px; font-size:0.72rem;">Reset</button>
      </div>
      <div id="fC4Grid" style="display:grid; grid-template-columns:repeat(7, 36px); gap:4px; justify-content:center;"></div>
    `;
    const grid = document.getElementById('fC4Grid')!;
    g.grid.forEach((cell: string, idx: number) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = cell || '⚪';
      b.style.cssText = 'height:36px; font-size:1rem; background:#1c1c1c; border:1px solid #333; border-radius:6px; cursor:pointer; padding:0;';
      b.onclick = async () => {
        const col = idx % 7;
        for (let r = 5; r >= 0; r--) {
          const targetIdx = r * 7 + col;
          if (!g.grid[targetIdx]) {
            g.grid[targetIdx] = g.turn;
            g.turn = g.turn === '🔴' ? '🟡' : '🔴';
            sharedState = g;
            renderConnect4();
            await syncDuel(g);
            return;
          }
        }
      };
      grid.appendChild(b);
    });
    document.getElementById('fC4Reset')!.onclick = async () => {
      sharedState = { kind: 'c4', grid: Array(42).fill(''), turn: '🔴' };
      renderConnect4();
      await syncDuel(sharedState);
    };
  };

  // 4. 1v1 ROCK-PAPER-SCISSORS
  const renderRPS = () => {
    const me = getMyInfo().name;
    const g = sharedState?.kind === 'rps' ? sharedState : { kind: 'rps', picks: {} as Record<string, string> };
    const players = Object.keys(g.picks);
    const bothPicked = players.length >= 2;

    stage.innerHTML = `
      <div style="font-size:0.8rem; margin-bottom:8px;">
        <strong>✊✋✌️ 1v1 Rock-Paper-Scissors</strong> (${bothPicked ? 'Both locked in!' : 'Pick your move secretly'})
      </div>
      <div style="display:flex; gap:8px; justify-content:center; margin-bottom:10px;">
        <button type="button" class="t-btn rps-pick" data-m="✊ Rock" style="width:auto; padding:8px 12px;">✊ Rock</button>
        <button type="button" class="t-btn rps-pick" data-m="✋ Paper" style="width:auto; padding:8px 12px;">✋ Paper</button>
        <button type="button" class="t-btn rps-pick" data-m="✌️ Scissors" style="width:auto; padding:8px 12px;">✌️ Scissors</button>
      </div>
      <div style="font-size:0.82rem; color:#ffe20b; margin-bottom:8px;">
        ${bothPicked ? players.map(p => `${p}: <strong>${g.picks[p]}</strong>`).join(' vs ') : g.picks[me] ? `You locked in: ${g.picks[me]} (Waiting for friend...)` : 'Tap a button above!'}
      </div>
      <button type="button" id="fRpsReset" class="t-btn t-reset" style="width:auto; padding:4px 10px; font-size:0.74rem;">Next Round</button>
    `;

    stage.querySelectorAll('.rps-pick').forEach(btn => {
      (btn as HTMLElement).onclick = async () => {
        g.picks[me] = (btn as HTMLElement).dataset.m || '✊ Rock';
        sharedState = g;
        renderRPS();
        await syncDuel(g);
      };
    });
    document.getElementById('fRpsReset')!.onclick = async () => {
      sharedState = { kind: 'rps', picks: {} };
      renderRPS();
      await syncDuel(sharedState);
    };
  };

  // 5. 1v1 MINI BATTLESHIP (5x5 Ship Hunter)
  const renderBattleship = () => {
    const g = sharedState?.kind === 'ship' ? sharedState : { kind: 'ship', hits: Array(25).fill(''), ships: [2, 7, 13, 18, 22] };
    const found = g.hits.filter((x: string) => x === '💥').length;
    stage.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:6px;">
🚢 5×5 Ship Hunter (${found}/5 Hits)
New Fleet


`;
const grid = document.getElementById('fShipGrid')!;
g.hits.forEach((cell: string, idx: number) => {
const b = document.createElement('button');
b.type = 'button';
b.textContent = cell || '🌊';
b.style.cssText = 'height:42px; font-size:1.1rem; background:#1c1c1c; border:1px solid #333; border-radius:6px; cursor:pointer; padding:0;';
b.onclick = async () => {
if (cell) return;
g.hits[idx] = g.ships.includes(idx) ? '💥' : '•';
sharedState = g;
renderBattleship();
await syncDuel(g);
};
grid.appendChild(b);
});
document.getElementById('fShipReset')!.onclick = async () => {
const randomShips = Array.from({ length: 25 }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, 5);
sharedState = { kind: 'ship', hits: Array(25).fill(''), ships: randomShips };
renderBattleship();
await syncDuel(sharedState);
};
};
const renderActive = () => {
if (activeGame === 'ttt') renderTTT();
else if (activeGame === 'chess') renderChess();
else if (activeGame === 'c4') renderConnect4();
else if (activeGame === 'rps') renderRPS();
else renderBattleship();
};
tabs.forEach(btn => {
(btn as HTMLElement).onclick = () => {
tabs.forEach(b => b.classList.add('t-reset'));
btn.classList.remove('t-reset');
activeGame = (btn as HTMLElement).dataset.game || 'ttt';
renderActive();
};
});
renderActive();
return {
startPolling() {
if (pollTimer) clearInterval(pollTimer);
syncDuel();
pollTimer = window.setInterval(() => syncDuel(), 3500);
}
};
}