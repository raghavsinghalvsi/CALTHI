// ============================================================================
// PART 1 OF 4: AUTO CALENDAR SWITCHER (CHRISTMAS -> KITE FESTIVAL -> SOLAR)
// ============================================================================
export {};

function getActiveSeasonalScene(): 'christmas' | 'kite' | 'fireworks-ny' | 'diwali' | 'solar' {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1; // 1 = Jan, 12 = Dec
  const d = now.getDate();

  // 1. Christmas Day (Dec 25)
  if (m === 12 && d === 25) return 'christmas';

  // 2. New Year Eve & New Year Days (Dec 31 – Jan 2)
  if ((m === 12 && d === 31) || (m === 1 && (d === 1 || d === 2))) {
    return 'fireworks-ny';
  }

  // 3. Diwali Festival Week (Nov 7–10, 2026 | Oct 28–31, 2027)
  if ((y === 2026 && m === 11 && d >= 7 && d <= 10) || (y === 2027 && m === 10 && d >= 28 && d <= 31)) {
    return 'diwali';
  }

  // 4. Kite Festival: Makar Sankranti (Jan 14–15) & Feb Kite Festival (Feb 10–12)
  if ((m === 1 && (d === 14 || d === 15)) || (m === 2 && d >= 10 && d <= 12)) {
    return 'kite';
  }

  // 5. Default Year-Round Theme: Bright 3D Solar System
  return 'solar';
}

function initSeasonal3DEngine() {
  const activeScene = getActiveSeasonalScene();

  const wrap = document.createElement('div');
  wrap.id = 'calthi3dScene';
  Object.assign(wrap.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100vw',
    height: '100vh',
    zIndex: '0',
    pointerEvents: 'none',
    overflow: 'hidden',
    transition: 'opacity 0.35s ease'
  });
  document.body.prepend(wrap);

  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { width: '100vw', height: '100vh', display: 'block' });
  wrap.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let targetX = 0;
  let targetY = 0;
  let camX = 0;
  let camY = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = document.documentElement.clientWidth || window.innerWidth;
    h = document.documentElement.clientHeight || window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', e => {
    targetX = e.clientX / Math.max(w, 1) - 0.5;
    targetY = e.clientY / Math.max(h, 1) - 0.5;
  });

  window.addEventListener(
    'touchmove',
    e => {
      if (e.touches?.[0]) {
        targetX = e.touches[0].clientX / Math.max(w, 1) - 0.5;
        targetY = e.touches[0].clientY / Math.max(h, 1) - 0.5;
      }
    },
    { passive: true }
  );

  // Shared Datasets: Twinkling Stars, Solar System Planets, Snowflakes & Kites
  const stars = Array.from({ length: 190 }, (_, i) => ({
    x: (Math.random() - 0.5) * 2.2,
    y: (Math.random() - 0.5) * 2.2,
    z: Math.random() * 1.5 + 0.35,
    size: i % 6 === 0 ? 3.0 : Math.random() * 1.7 + 0.7,
    twinkle: Math.random() * Math.PI * 2,
    bright: i % 6 === 0
  }));

  const planets = [
    { name: 'Mercury', orbit: 0.72, radius: 5.2, speed: 1.65, angle: 0.4, tilt: 0.06, c1: '#ffffff', c2: '#a8a29e' },
    { name: 'Venus', orbit: 1.02, radius: 7.6, speed: 1.25, angle: 2.1, tilt: 0.04, c1: '#fef08a', c2: '#eab308' },
    { name: 'Earth', orbit: 1.34, radius: 8.8, speed: 1.0, angle: 3.8, tilt: 0.02, c1: '#93c5fd', c2: '#2563eb', hasMoon: true },
    { name: 'Mars', orbit: 1.66, radius: 6.8, speed: 0.82, angle: 5.1, tilt: 0.05, c1: '#fda4af', c2: '#e11d48' },
    { name: 'Jupiter', orbit: 2.16, radius: 16.0, speed: 0.52, angle: 1.2, tilt: 0.03, c1: '#ffedd5', c2: '#ea580c' },
    { name: 'Saturn', orbit: 2.68, radius: 13.5, speed: 0.38, angle: 4.4, tilt: 0.05, c1: '#fef9c3', c2: '#ca8a04', hasRing: true },
    { name: 'Uranus', orbit: 3.16, radius: 10.5, speed: 0.27, angle: 2.7, tilt: 0.04, c1: '#cffafe', c2: '#06b6d4' },
    { name: 'Neptune', orbit: 3.6, radius: 10.0, speed: 0.21, angle: 0.9, tilt: 0.05, c1: '#bfdbfe', c2: '#3b82f6' },
    { name: 'Pluto', orbit: 4.04, radius: 5.4, speed: 0.15, angle: 4.9, tilt: 0.24, c1: '#fae8ff', c2: '#c026d3' }
  ];

  const snowflakes = Array.from({ length: 150 }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: Math.random() * 1.7 + 0.5,
    r: Math.random() * 3.0 + 1.3,
    drift: Math.random() * Math.PI * 2
  }));

  const giftBoxes = [
    { xOff: -0.68, zOff: 0.25, w: 34, h: 28, box: '#ef4444', ribbon: '#ffe20b' },
    { xOff: -0.34, zOff: 0.42, w: 40, h: 32, box: '#2563eb', ribbon: '#ffffff' },
    { xOff: 0.02, zOff: 0.48, w: 32, h: 26, box: '#16a34a', ribbon: '#ffe20b' },
    { xOff: 0.36, zOff: 0.38, w: 42, h: 34, box: '#d97706', ribbon: '#ef4444' },
    { xOff: 0.68, zOff: 0.22, w: 34, h: 28, box: '#9333ea', ribbon: '#ffe20b' }
  ];

  const kites = Array.from({ length: 12 }, (_, i) => ({
    x: i / 12 + Math.random() * 0.08,
    y: 0.15 + Math.random() * 0.55,
    size: 20 + (i % 4) * 7,
    speed: 0.0008 + (i % 3) * 0.0004,
    sway: Math.random() * Math.PI * 2,
    c1: ['#ef4444', '#ffe20b', '#3b82f6', '#22c55e', '#f97316', '#a855f7'][i % 6],
    c2: ['#ffe20b', '#ef4444', '#38bdf8', '#fde047', '#ffffff', '#ec4899'][i % 6]
  }));
  // ==========================================================================
  // PART 2 OF 4: CHRISTMAS ORCHESTRA + VOCALS (DEC 25 ONLY) & 3D MATH
  // ==========================================================================
  if (activeScene === 'christmas') {
    let audioCtx: AudioContext | null = null;
    let musicPlaying = false;
    let musicTimer: number | null = null;
    let mp3Audio: HTMLAudioElement | null = null;

    const score: [number, number, number[], number, boolean][] = [
      [261.63, 130.81, [261.63, 329.63, 392.0], 1, false],
      [349.23, 174.61, [349.23, 440.0, 523.25], 1, true],
      [349.23, 174.61, [], 0.5, false],
      [392.0, 174.61, [], 0.5, true],
      [349.23, 174.61, [], 0.5, false],
      [329.63, 174.61, [], 0.5, true],
      [293.66, 146.83, [293.66, 349.23, 440.0], 1, true],
      [293.66, 146.83, [], 1, true],
      [293.66, 146.83, [], 1, false],
      [392.0, 196.0, [392.0, 493.88, 587.33], 1, true],
      [392.0, 196.0, [], 0.5, false],
      [440.0, 196.0, [], 0.5, true],
      [392.0, 196.0, [], 0.5, false],
      [349.23, 196.0, [], 0.5, true],
      [329.63, 130.81, [261.63, 329.63, 392.0], 1, true],
      [261.63, 130.81, [], 1, true],
      [261.63, 130.81, [], 1, false],
      [440.0, 220.0, [220.0, 261.63, 329.63], 1, true],
      [440.0, 220.0, [], 0.5, false],
      [466.16, 220.0, [], 0.5, true],
      [440.0, 220.0, [], 0.5, false],
      [392.0, 220.0, [], 0.5, true],
      [349.23, 146.83, [293.66, 349.23, 440.0], 1, true],
      [293.66, 146.83, [], 1, true],
      [261.63, 130.81, [], 0.5, false],
      [261.63, 130.81, [], 0.5, false],
      [293.66, 196.0, [293.66, 349.23, 493.88], 1, true],
      [392.0, 196.0, [], 1, true],
      [329.63, 130.81, [261.63, 329.63, 392.0], 1, true],
      [349.23, 174.61, [349.23, 440.0, 523.25], 2.5, true]
    ];

     const musicBtn = document.createElement('button');
    musicBtn.type = 'button';
    musicBtn.className = 'wp-btn';
    musicBtn.textContent = '🎄 Music';
    Object.assign(musicBtn.style, {
      position: 'fixed',
      top: '44px',
      right: '10px',
      zIndex: '25',
      padding: '4px 9px',
      fontSize: '0.72rem',
      fontWeight: '800',
      borderRadius: '8px',
      border: '1px solid #ffe20b',
      background: 'rgba(15, 15, 15, 0.85)',
      color: '#615815',
      cursor: 'pointer'
    });
    document.body.appendChild(musicBtn);


    const singLyrics = () => {
      if (!musicPlaying || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const lines = [
        'We wish you a Merry Christmas!',
        'We wish you a Merry Christmas!',
        'We wish you a Merry Christmas, and a Happy New Year!'
      ];
      lines.forEach((line, idx) => {
        const u = new SpeechSynthesisUtterance(line);
        u.rate = 0.92;
        u.pitch = 1.25;
        setTimeout(() => {
          if (musicPlaying) window.speechSynthesis.speak(u);
        }, idx * 3200);
      });
    };

    const playLoop = () => {
      if (!musicPlaying) return;
      singLyrics();
      if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      let offset = 0;
      const tempo = 0.34;
      for (const [leadHz, bassHz, chords, beats] of score) {
        const start = audioCtx.currentTime + offset;
        const dur = beats * tempo;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(leadHz, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0005, start + dur * 0.95);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + dur);

        for (const cHz of chords) {
          const co = audioCtx.createOscillator();
          const cg = audioCtx.createGain();
          co.type = 'sine';
          co.frequency.setValueAtTime(cHz, start);
          cg.gain.setValueAtTime(0.0005, start);
          cg.gain.exponentialRampToValueAtTime(0.02, start + 0.06);
          cg.gain.exponentialRampToValueAtTime(0.0004, start + tempo * 2.5);
          co.connect(cg);
          cg.connect(audioCtx.destination);
          co.start(start);
          co.stop(start + tempo * 2.5);
        }

        const bo = audioCtx.createOscillator();
        const bg = audioCtx.createGain();
        bo.type = 'sine';
        bo.frequency.setValueAtTime(bassHz, start);
        bg.gain.setValueAtTime(0.001, start);
        bg.gain.exponentialRampToValueAtTime(0.05, start + 0.04);
        bg.gain.exponentialRampToValueAtTime(0.0005, start + dur * 0.9);
        bo.connect(bg);
        bg.connect(audioCtx.destination);
        bo.start(start);
        bo.stop(start + dur);
        offset += dur;
      }
      musicTimer = window.setTimeout(playLoop, (offset + 0.5) * 1000);
    };

    const toggleMusic = () => {
      musicPlaying = !musicPlaying;
      if (musicPlaying) {
        musicBtn.textContent = '🔊 Xmas Music: ON';
        if (!mp3Audio) {
          mp3Audio = new Audio('./xmas.mp3');
          mp3Audio.loop = true;
          mp3Audio.onerror = () => {
            mp3Audio = null;
            playLoop();
          };
        }
        mp3Audio.play().catch(() => playLoop());
      } else {
        musicBtn.textContent = '🎄 Play Xmas Music';
        if (musicTimer) clearTimeout(musicTimer);
        if (mp3Audio) mp3Audio.pause();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      }
    };

    musicBtn.onclick = toggleMusic;
    window.addEventListener('pointerdown', () => { if (!musicPlaying) toggleMusic(); }, { once: true });
  }
  // ==========================================================================
  // CUSTOM USER .MP3 SONG PLAYER + BUILT-IN FOCUS SOUNDS (OFFLINE INDEXEDDB)
  // ==========================================================================
  let focusAudioCtx: AudioContext | null = null;
  let focusPlaying = false;
  let focusTimer: number | null = null;
  let focusModeIdx = 0;
  let customAudioEl: HTMLAudioElement | null = null;
  let customTrackName = '';

  const focusModes = ['🎧 Lo-Fi', '🎹 Piano', '🌧️ Rain'];
  const topOffset = activeScene === 'christmas' ? '76px' : '44px';

  // Hidden file picker for user's .mp3 / audio file
  const mp3Input = document.createElement('input');
  mp3Input.type = 'file';
  mp3Input.accept = 'audio/*,.mp3,.wav,.ogg,.m4a';
  mp3Input.style.display = 'none';
  document.body.appendChild(mp3Input);

  // 1. Compact "✕" button (appears only when a custom .mp3 is attached)
  const clearMp3Btn = document.createElement('button');
  clearMp3Btn.type = 'button';
  clearMp3Btn.className = 'wp-btn';
  clearMp3Btn.textContent = '✕';
  clearMp3Btn.title = 'Remove attached .mp3 song';
  Object.assign(clearMp3Btn.style, {
    display: 'none',
    position: 'fixed',
    top: topOffset,
    right: '10px',
    zIndex: '25',
    padding: '4px 7px',
    fontSize: '0.72rem',
    fontWeight: '800',
    borderRadius: '8px',
    border: '1px solid #ff580b',
    background: 'rgba(15, 15, 15, 0.88)',
    color: '#ff580b',
    cursor: 'pointer'
  });
  document.body.appendChild(clearMp3Btn);

  // 2. Compact "+MP3" button to attach user's own song
  const addMp3Btn = document.createElement('button');
  addMp3Btn.type = 'button';
  addMp3Btn.className = 'wp-btn';
  addMp3Btn.textContent = '🎵 +MP3';
  addMp3Btn.title = 'Attach your own .mp3 song to play while working';
  Object.assign(addMp3Btn.style, {
    position: 'fixed',
    top: topOffset,
    right: '10px',
    zIndex: '25',
    padding: '4px 8px',
    fontSize: '0.72rem',
    fontWeight: '800',
    borderRadius: '8px',
    border: '1px solid rgba(189, 169, 12, 0.75)',
    background: 'rgba(15, 15, 15, 0.88)',
    color: '#443d09',
    cursor: 'pointer'
  });
  document.body.appendChild(addMp3Btn);

  // 3. Compact Play / Pause / Focus Sound button
  const focusMusicBtn = document.createElement('button');
  focusMusicBtn.type = 'button';
  focusMusicBtn.className = 'wp-btn';
  focusMusicBtn.textContent = '🎧 Focus';
  Object.assign(focusMusicBtn.style, {
    position: 'fixed',
    top: topOffset,
    right: '74px',
    zIndex: '25',
    padding: '4px 9px',
    fontSize: '0.72rem',
    fontWeight: '800',
    borderRadius: '8px',
    border: '1px solid rgba(103, 93, 21, 0.75)',
    background: 'rgba(15, 15, 15, 0.88)',
    color: '#574f15',
    cursor: 'pointer'
  });
  document.body.appendChild(focusMusicBtn);

  function updateMp3Layout(hasCustomTrack: boolean) {
    if (hasCustomTrack) {
      clearMp3Btn.style.display = 'inline-block';
      addMp3Btn.style.right = '38px';
      focusMusicBtn.style.right = '102px';
    } else {
      clearMp3Btn.style.display = 'none';
      addMp3Btn.style.right = '10px';
      focusMusicBtn.style.right = '74px';
    }
  }

  function saveCustomMp3ToDB(file: File) {
    const req = indexedDB.open('calthi_music_db', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('tracks');
    req.onsuccess = () => {
      const tx = req.result.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').put({ blob: file, name: file.name }, 'active_mp3');
    };
  }

  function clearCustomMp3FromDB() {
    const req = indexedDB.open('calthi_music_db', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('tracks');
    req.onsuccess = () => {
      const tx = req.result.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').delete('active_mp3');
    };
  }

  function loadCustomMp3FromDB() {
    const req = indexedDB.open('calthi_music_db', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('tracks');
    req.onsuccess = () => {
      const tx = req.result.transaction('tracks', 'readonly');
      const getReq = tx.objectStore('tracks').get('active_mp3');
      getReq.onsuccess = () => {
        const rec = getReq.result;
        if (rec?.blob) {
          const url = URL.createObjectURL(rec.blob);
          customAudioEl = new Audio(url);
          customAudioEl.loop = true;
          customAudioEl.volume = 0.7;
          customTrackName = (rec.name || 'My Song').replace(/\.[^.]+$/, '').slice(0, 12);
          focusMusicBtn.textContent = `▶ ${customTrackName}`;
          updateMp3Layout(true);
        }
      };
    };
  }
  loadCustomMp3FromDB();

  addMp3Btn.onclick = () => mp3Input.click();

  mp3Input.onchange = () => {
    const file = mp3Input.files?.[0];
    if (!file) return;

    focusPlaying = false;
    if (focusTimer) clearTimeout(focusTimer);
    if (customAudioEl) customAudioEl.pause();

    const objUrl = URL.createObjectURL(file);
    customAudioEl = new Audio(objUrl);
    customAudioEl.loop = true;
    customAudioEl.volume = 0.7;
    customTrackName = file.name.replace(/\.[^.]+$/, '').slice(0, 12);
    saveCustomMp3ToDB(file);
    updateMp3Layout(true);

    customAudioEl.play();
    focusPlaying = true;
    focusMusicBtn.textContent = `🔊 ${customTrackName}`;
  };

  clearMp3Btn.onclick = () => {
    if (customAudioEl) {
      customAudioEl.pause();
      customAudioEl = null;
    }
    customTrackName = '';
    focusPlaying = false;
    clearCustomMp3FromDB();
    updateMp3Layout(false);
    focusMusicBtn.textContent = '🎧 Focus';
  };

  function playFocusLoop() {
    if (!focusPlaying) return;
    if (!focusAudioCtx) {
      focusAudioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (focusAudioCtx.state === 'suspended') focusAudioCtx.resume();

    const mode = focusModes[focusModeIdx];

    if (mode.includes('Rain')) {
      const dur = 3.5;
      const bufSize = Math.floor(focusAudioCtx.sampleRate * dur);
      const buf = focusAudioCtx.createBuffer(1, bufSize, focusAudioCtx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.18;
      }
      const src = focusAudioCtx.createBufferSource();
      src.buffer = buf;
      const filter = focusAudioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, focusAudioCtx.currentTime);
      const gain = focusAudioCtx.createGain();
      gain.gain.setValueAtTime(0.08, focusAudioCtx.currentTime);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(focusAudioCtx.destination);
      src.start();
      focusTimer = window.setTimeout(playFocusLoop, (dur - 0.1) * 1000);
      return;
    }

    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94]
    ];
    const chordDur = 2.4;
    chords.forEach((notes, barIdx) => {
      const start = focusAudioCtx!.currentTime + barIdx * chordDur;
      notes.forEach((freq, nIdx) => {
        const osc = focusAudioCtx!.createOscillator();
        const gain = focusAudioCtx!.createGain();
        osc.type = mode.includes('Piano') ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start + nIdx * 0.08);
        gain.gain.setValueAtTime(0.0005, start + nIdx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.028, start + nIdx * 0.08 + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0004, start + chordDur * 0.96);
        osc.connect(gain);
        gain.connect(focusAudioCtx!.destination);
        osc.start(start + nIdx * 0.08);
        osc.stop(start + chordDur);
      });
    });

    focusTimer = window.setTimeout(playFocusLoop, chords.length * chordDur * 1000);
  }

  focusMusicBtn.onclick = () => {
    if (customAudioEl) {
      if (customAudioEl.paused) {
        customAudioEl.play();
        focusPlaying = true;
        focusMusicBtn.textContent = `🔊 ${customTrackName}`;
      } else {
        customAudioEl.pause();
        focusPlaying = false;
        focusMusicBtn.textContent = `⏸ ${customTrackName}`;
      }
      return;
    }

    if (!focusPlaying) {
      focusPlaying = true;
      focusModeIdx = 0;
      focusMusicBtn.textContent = focusModes[focusModeIdx];
      playFocusLoop();
    } else if (focusModeIdx < focusModes.length - 1) {
      if (focusTimer) clearTimeout(focusTimer);
      focusModeIdx++;
      focusMusicBtn.textContent = focusModes[focusModeIdx];
      playFocusLoop();
    } else {
      focusPlaying = false;
      if (focusTimer) clearTimeout(focusTimer);
      focusMusicBtn.textContent = '🎧 Focus';
    }
  };

  function project3D(x: number, y: number, z: number, tiltX: number, tiltZ: number, cx: number, cy: number, scaleX: number, scaleY: number) {
    const cz = Math.cos(tiltZ);
    const sz = Math.sin(tiltZ);
    const x1 = x * cz - y * sz;
    const y1 = x * sz + y * cz;
    const cxA = Math.cos(tiltX);
    const sxA = Math.sin(tiltX);
    const y2 = y1 * cxA - z * sxA;
    const z2 = y1 * sxA + z * cxA;
    const fov = 5.4;
    const depth = z2 + fov;
    if (depth <= 0.35) return null;
    const f = fov / depth;
    return { x: cx + x1 * f * scaleX, y: cy + y2 * f * scaleY, z: z2, factor: f };
  }

  function drawBrightStars(t: number, isLight: boolean) {
    for (const st of stars) {
      const sx = w * 0.5 + (st.x + (camX * 0.35) / st.z) * (w * 0.5);
      const sy = h * 0.5 + (st.y + (camY * 0.35) / st.z) * (h * 0.5);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + st.twinkle);
      const alpha = 0.55 + 0.45 * pulse;
      if (st.bright) {
        const glowR = st.size * (3.4 + pulse * 1.6);
        const g = ctx!.createRadialGradient(sx, sy, 0.2, sx, sy, glowR);
        g.addColorStop(0, isLight ? `rgba(217,119,6,${alpha})` : `rgba(255,255,255,${alpha})`);
        g.addColorStop(0.45, isLight ? `rgba(234,179,8,${alpha * 0.55})` : `rgba(255,226,11,${alpha * 0.6})`);
        g.addColorStop(1, 'transparent');
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(sx, sy, glowR, 0, Math.PI * 2);
        ctx!.fill();
      } else {
        ctx!.beginPath();
        ctx!.arc(sx, sy, st.size, 0, Math.PI * 2);
        ctx!.fillStyle = isLight ? `rgba(180,120,0,${alpha * 0.6})` : `rgba(255,252,230,${alpha})`;
        ctx!.fill();
      }
    }
  }
  // ==========================================================================
  // PART 3 OF 4: CHRISTMAS SCENE & KITE FESTIVAL SCENE RENDERERS
  // ==========================================================================
  function drawChristmas(t: number, isLight: boolean, isPortrait: boolean, cx: number, cy: number) {
    drawBrightStars(t, isLight);
    const scaleX = isPortrait ? w * 0.38 : Math.min(w * 0.26, 330);
    const scaleY = isPortrait ? h * 0.32 : h * 0.35;
    const tiltX = 0.2 + camY * 0.3;
    const tiltZ = camX * 0.2;

    // Banner
    ctx!.save();
    ctx!.textAlign = 'center';
    ctx!.font = `900 ${isPortrait ? 19 : 27}px system-ui, -apple-system, sans-serif`;
    ctx!.shadowColor = 'rgba(106, 96, 19, 0.75)';
    ctx!.shadowBlur = 14;
    ctx!.fillStyle = isLight ? '#b45309' : '#69601f';
    ctx!.fillText('✨ HAPPY MERRY CHRISTMAS ✨', w * 0.5 + camX * 20, h * 0.11);
    ctx!.restore();

    // Realistic Santa in Red/Gold Sleigh Flying Right -> Left
    const sleighProgress = ((t * 0.13) % 1.45) - 0.2;
    const sleighX = w * (1 - sleighProgress);
    const sleighY = h * 0.19 + Math.sin(t * 2.4) * 14;
    const sc = isPortrait ? 0.72 : 1.0;

    ctx!.save();
    ctx!.translate(sleighX, sleighY);
    ctx!.scale(sc, sc);

    const drawReindeer = (rx: number, ry: number, phase: number, redNose: boolean) => {
      const gallop = Math.sin(t * 9 + phase) * 5;
      ctx!.save();
      ctx!.translate(rx, ry + gallop * 0.35);
      ctx!.fillStyle = '#854d0e';
      ctx!.beginPath();
      ctx!.ellipse(0, 0, 16, 8, -0.1, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.beginPath();
      ctx!.ellipse(-14, -9, 7, 10, -0.45, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.beginPath();
      ctx!.ellipse(-20, -15, 8, 5, 0.1, 0, Math.PI * 2);
      ctx!.fill();
      if (redNose) {
        ctx!.fillStyle = '#ef4444';
        ctx!.beginPath();
        ctx!.arc(-28, -15, 3.2, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.strokeStyle = '#713f12';
      ctx!.lineWidth = 2.4;
      ctx!.beginPath();
      ctx!.moveTo(-10, 5);
      ctx!.lineTo(-18 - gallop, 16);
      ctx!.moveTo(10, 5);
      ctx!.lineTo(18 + gallop, 16);
      ctx!.stroke();
      ctx!.restore();
    };
    drawReindeer(-115, 2, 0, true);
    drawReindeer(-68, 5, 1.3, false);

    ctx!.strokeStyle = 'rgba(255, 226, 11, 0.75)';
    ctx!.lineWidth = 1.3;
    ctx!.beginPath();
    ctx!.moveTo(-115, -4);
    ctx!.lineTo(-22, -4);
    ctx!.stroke();

    // Santa & Red/Gold Sleigh
    ctx!.fillStyle = '#dc2626';
    ctx!.beginPath();
    ctx!.ellipse(4, -12, 13, 15, 0.15, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.fillStyle = '#fed7aa';
    ctx!.beginPath();
    ctx!.arc(1, -28, 7.5, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.fillStyle = '#ffffff';
    ctx!.beginPath();
    ctx!.arc(-2, -25, 7, 0.1, Math.PI * 1.1);
    ctx!.fill();

    ctx!.fillStyle = '#b91c1c';
    ctx!.strokeStyle = '#ffe20b';
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.moveTo(-26, -6);
    ctx!.quadraticCurveTo(-18, 12, 0, 12);
    ctx!.lineTo(32, 12);
    ctx!.quadraticCurveTo(40, 2, 34, -14);
    ctx!.lineTo(14, -6);
    ctx!.lineTo(-10, -6);
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();
    ctx!.restore();

    // 3D Tree + Star + Gift Boxes
    const queue: { z: number; draw: () => void }[] = [];
    const ornamentColors = ['#22c55e', '#ffe20b', '#ef4444', '#38bdf8'];
    for (let i = 0; i < 85; i++) {
      const frac = i / 85;
      const radius = (1 - frac) * 1.15;
      const yPos = 0.78 - frac * 1.65;
      const angle = frac * Math.PI * 12 + t * 1.4;
      const pt = project3D(Math.cos(angle) * radius, yPos, Math.sin(angle) * radius, tiltX, tiltZ, cx, cy, scaleX, scaleY);
      if (!pt) continue;
      const col = ornamentColors[i % ornamentColors.length];
      const r = Math.max(3.4, (6.2 - frac * 2.2) * pt.factor);
      queue.push({
        z: pt.z,
        draw: () => {
          const g = ctx!.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r * 2.5);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, col);
          g.addColorStop(1, 'transparent');
          ctx!.fillStyle = g;
          ctx!.beginPath();
          ctx!.arc(pt.x, pt.y, r * 2.5, 0, Math.PI * 2);
          ctx!.fill();
        }
      });
    }

    const starPt = project3D(0, -0.95, 0, tiltX, tiltZ, cx, cy, scaleX, scaleY);
    if (starPt) {
      queue.push({
        z: starPt.z,
        draw: () => {
          const sr = 20 * starPt.factor;
          const halo = ctx!.createRadialGradient(starPt.x, starPt.y, 2, starPt.x, starPt.y, sr * 2.8);
          halo.addColorStop(0, '#ffffff');
          halo.addColorStop(0.35, '#ffe20b');
          halo.addColorStop(1, 'transparent');
          ctx!.fillStyle = halo;
          ctx!.beginPath();
          ctx!.arc(starPt.x, starPt.y, sr * 2.8, 0, Math.PI * 2);
          ctx!.fill();
        }
      });
    }

    for (const gb of giftBoxes) {
      const gp = project3D(gb.xOff, 0.92, gb.zOff, tiltX, tiltZ, cx, cy, scaleX, scaleY);
      if (!gp) continue;
      queue.push({
        z: gp.z,
        draw: () => {
          const bw = gb.w * gp.factor;
          const bh = gb.h * gp.factor;
          ctx!.fillStyle = gb.box;
          ctx!.fillRect(gp.x - bw / 2, gp.y - bh / 2, bw, bh);
          ctx!.fillStyle = gb.ribbon;
          ctx!.fillRect(gp.x - bw * 0.08, gp.y - bh / 2, bw * 0.16, bh);
        }
      });
    }

    queue.sort((a, b) => b.z - a.z);
    queue.forEach(item => item.draw());

    for (const sf of snowflakes) {
      sf.y += 0.0022 * sf.z;
      if (sf.y > 1.02) sf.y = -0.02;
      const sx = ((sf.x + Math.sin(t + sf.drift) * 0.03 + camX * 0.15 * sf.z + 1) % 1) * w;
      ctx!.beginPath();
      ctx!.arc(sx, sf.y * h, sf.r * (0.65 + sf.z * 0.45), 0, Math.PI * 2);
      ctx!.fillStyle = isLight ? 'rgba(2, 132, 199, 0.55)' : 'rgba(255, 255, 255, 0.92)';
      ctx!.fill();
    }
  }

  function drawKiteFestival(t: number, isLight: boolean, isPortrait: boolean) {
    ctx!.save();
    ctx!.textAlign = 'center';
    ctx!.font = `900 ${isPortrait ? 19 : 26}px system-ui, -apple-system, sans-serif`;
    ctx!.fillStyle = isLight ? '#b45309' : '#ffe20b';
    ctx!.fillText('🪁 HAPPY KITE FESTIVAL • KAI PO CHE! 🪁', w * 0.5 + camX * 20, h * 0.11);
    ctx!.restore();

    for (const k of kites) {
      k.x = (k.x + k.speed) % 1.15;
      const kx = (k.x - 0.07) * w + Math.sin(t * 2 + k.sway) * 18 + camX * 35;
      const ky = k.y * h + Math.cos(t * 1.7 + k.sway) * 16 + camY * 25;
      const tilt = Math.sin(t * 2.2 + k.sway) * 0.28;
      const s = k.size * (isPortrait ? 0.82 : 1.05);

      ctx!.strokeStyle = isLight ? 'rgba(120, 53, 15, 0.25)' : 'rgba(255, 255, 255, 0.22)';
      ctx!.lineWidth = 1;
      ctx!.beginPath();
      ctx!.moveTo(kx, ky);
      ctx!.quadraticCurveTo(kx - 45, ky + 90, kx - 90, h);
      ctx!.stroke();

      ctx!.save();
      ctx!.translate(kx, ky);
      ctx!.rotate(tilt);
      ctx!.fillStyle = k.c1;
      ctx!.beginPath();
      ctx!.moveTo(0, -s);
      ctx!.lineTo(-s * 0.85, 0);
      ctx!.lineTo(0, s);
      ctx!.closePath();
      ctx!.fill();

      ctx!.fillStyle = k.c2;
      ctx!.beginPath();
      ctx!.moveTo(0, -s);
      ctx!.lineTo(s * 0.85, 0);
      ctx!.lineTo(0, s);
      ctx!.closePath();
      ctx!.fill();
      ctx!.restore();
    }
  }
  // ==========================================================================
  // PART 4 OF 4: BRIGHT 3D SOLAR SYSTEM (ALL OTHER DAYS) & MAIN LOOP
  // ==========================================================================
  function drawSolarSystem(t: number, isLight: boolean, isPortrait: boolean, cx: number, cy: number) {
    drawBrightStars(t, isLight);
    const scaleX = isPortrait ? Math.max(w * 0.36, h * 0.22) : w * 0.24;
    const scaleY = isPortrait ? scaleX : Math.max(h * 0.34, w * 0.16);
    const tiltX = (isPortrait ? 0.52 : 0.72) + camY * 0.45;
    const tiltZ = (isPortrait ? -0.45 : -0.16) + camX * 0.35;

    for (const p of planets) {
      ctx!.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const pt = project3D(Math.cos(a) * p.orbit, Math.sin(a) * p.tilt, Math.sin(a) * p.orbit, tiltX, tiltZ, cx, cy, scaleX, scaleY);
        if (!pt) continue;
        i === 0 ? ctx!.moveTo(pt.x, pt.y) : ctx!.lineTo(pt.x, pt.y);
      }
      ctx!.strokeStyle = isLight ? 'rgba(180,120,0,0.34)' : 'rgba(255,226,11,0.32)';
      ctx!.lineWidth = 1.3;
      ctx!.stroke();
    }

    const queue: { z: number; draw: () => void }[] = [];
    const sun = project3D(0, 0, 0, tiltX, tiltZ, cx, cy, scaleX, scaleY);
    if (sun) {
      queue.push({
        z: sun.z,
        draw: () => {
          const sr = 22 * sun.factor;
          const g = ctx!.createRadialGradient(sun.x, sun.y, sr * 0.15, sun.x, sun.y, sr * 2.7);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, '#ffe20b');
          g.addColorStop(0.7, 'rgba(251, 191, 36, 0.35)');
          g.addColorStop(1, 'transparent');
          ctx!.fillStyle = g;
          ctx!.beginPath();
          ctx!.arc(sun.x, sun.y, sr * 2.7, 0, Math.PI * 2);
          ctx!.fill();
        }
      });
    }

    for (const p of planets) {
      const a = p.angle + t * p.speed;
      const px = Math.cos(a) * p.orbit;
      const py = Math.sin(a) * p.tilt;
      const pz = Math.sin(a) * p.orbit;
      const pt = project3D(px, py, pz, tiltX, tiltZ, cx, cy, scaleX, scaleY);
      if (!pt) continue;

      queue.push({
        z: pt.z,
        draw: () => {
          const r = Math.max(3.2, p.radius * pt.factor);
          if (p.hasRing) {
            ctx!.save();
            ctx!.translate(pt.x, pt.y);
            ctx!.rotate(-0.35);
            ctx!.strokeStyle = 'rgba(254,240,138,0.85)';
            ctx!.lineWidth = 2.8 * pt.factor;
            ctx!.beginPath();
            ctx!.ellipse(0, 0, r * 2.2, r * 0.65, 0, 0, Math.PI * 2);
            ctx!.stroke();
            ctx!.restore();
          }
          const g = ctx!.createRadialGradient(pt.x - r * 0.32, pt.y - r * 0.32, r * 0.1, pt.x, pt.y, r);
          g.addColorStop(0, p.c1);
          g.addColorStop(1, p.c2);
          ctx!.fillStyle = g;
          ctx!.beginPath();
          ctx!.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx!.fill();
        }
      });

      if (p.hasMoon) {
        const ma = t * 4.2;
        const mPt = project3D(px + Math.cos(ma) * 0.12, py + Math.sin(ma) * 0.03, pz + Math.sin(ma) * 0.12, tiltX, tiltZ, cx, cy, scaleX, scaleY);
        if (mPt) {
          queue.push({
            z: mPt.z,
            draw: () => {
              ctx!.beginPath();
              ctx!.arc(mPt.x, mPt.y, Math.max(1.8, 2.6 * mPt.factor), 0, Math.PI * 2);
              ctx!.fillStyle = isLight ? '#64748b' : '#f8fafc';
              ctx!.fill();
            }
          });
        }
      }
    }

    queue.sort((a, b) => b.z - a.z);
    queue.forEach(q => q.draw());
  }

  interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
  }
  const sparks: Spark[] = [];
  let lastBurstTick = 0;

  function spawnFireworkBurst(bx: number, by: number) {
    const palette = ['#ffe20b', '#ff580b', '#38bdf8', '#f43f5e', '#a855f7', '#4ade80'];
    const baseColor = palette[Math.floor(Math.random() * palette.length)];
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
      const speed = 1.6 + Math.random() * 3.4;
      sparks.push({
        x: bx,
        y: by,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 48 + Math.floor(Math.random() * 24),
        color: i % 4 === 0 ? '#ffffff' : baseColor
      });
    }
  }

  function drawFireworksAndDiwali(t: number, isLight: boolean, isPortrait: boolean, isDiwali: boolean) {
    const context = ctx;
    if (!context) return;

    drawBrightStars(t, isLight);

    const yr = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear();
    const bannerText = isDiwali
      ? '🪔 HAPPY DIWALI • FESTIVAL OF LIGHTS 🪔'
      : `🎆 HAPPY NEW YEAR ${yr} • BUILD & WIN! 🎆`;

    context.save();
    context.textAlign = 'center';
    context.font = `900 ${isPortrait ? 18 : 26}px system-ui, -apple-system, sans-serif`;
    context.shadowColor = 'rgba(255, 226, 11, 0.75)';
    context.shadowBlur = 14;
    context.fillStyle = isLight ? '#b45309' : '#ffe20b';
    context.fillText(bannerText, w * 0.5 + camX * 20, h * 0.11);
    context.restore();

    if (t - lastBurstTick > 0.75) {
      lastBurstTick = t;
      const bx = w * (0.18 + Math.random() * 0.64);
      const by = h * (0.18 + Math.random() * 0.34);
      spawnFireworkBurst(bx, by);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.045;
      sp.vx *= 0.985;
      sp.life++;

      const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
      context.beginPath();
      context.arc(sp.x + camX * 25, sp.y + camY * 20, 2.4 * alpha + 0.6, 0, Math.PI * 2);
      context.fillStyle = sp.color;
      context.globalAlpha = alpha;
      context.fill();
      context.globalAlpha = 1;

      if (sp.life >= sp.maxLife) sparks.splice(i, 1);
    }

    if (isDiwali) {
      const diyaCount = isPortrait ? 5 : 9;
      for (let i = 0; i < diyaCount; i++) {
        const dx = ((i + 0.5) / diyaCount) * w + camX * 35;
        const dy = h * 0.91 + Math.sin(i * 1.3) * 6;
        const flicker = 0.85 + 0.15 * Math.sin(t * 14 + i * 2.1);

        const halo = context.createRadialGradient(dx, dy - 16, 2, dx, dy - 16, 36 * flicker);
        halo.addColorStop(0, 'rgba(255, 250, 200, 0.85)');
        halo.addColorStop(0.45, 'rgba(255, 190, 11, 0.38)');
        halo.addColorStop(1, 'transparent');
        context.fillStyle = halo;
        context.beginPath();
        context.arc(dx, dy - 16, 36 * flicker, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = '#b45309';
        context.strokeStyle = '#7a6d12';
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(dx, dy, 16, 0, Math.PI, false);
        context.closePath();
        context.fill();
        context.stroke();

        context.fillStyle = '#706513';
        context.beginPath();
        context.moveTo(dx, dy - 24 * flicker);
        context.quadraticCurveTo(dx + 7, dy - 10, dx, dy - 4);
        context.quadraticCurveTo(dx - 7, dy - 10, dx, dy - 24 * flicker);
        context.fill();
      }
    }
  }

  let t = 0;
  function renderFrame() {
    t += 0.008;
    camX += (targetX - camX) * 0.07;
    camY += (targetY - camY) * 0.07;

    const hasWp = document.body.classList.contains('has-wallpaper');
    wrap.style.opacity = hasWp ? '0' : '1';
    if (hasWp) {
      requestAnimationFrame(renderFrame);
      return;
    }

    const isLight = document.body.classList.contains('light-mode');
    const isPortrait = h > w;
    const cx = w * 0.5 + camX * (isPortrait ? 30 : 75);
    const cy = h * 0.5 + camY * (isPortrait ? 40 : 55);

    ctx!.clearRect(0, 0, w, h);

    if (activeScene === 'christmas') {
      drawChristmas(t, isLight, isPortrait, cx, cy);
    } else if (activeScene === 'kite') {
      drawKiteFestival(t, isLight, isPortrait);
    } else if (activeScene === 'fireworks-ny') {
      drawFireworksAndDiwali(t, isLight, isPortrait, false);
    } else if (activeScene === 'diwali') {
      drawFireworksAndDiwali(t, isLight, isPortrait, true);
    } else {
      drawSolarSystem(t, isLight, isPortrait, cx, cy);
    }

    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSeasonal3DEngine);
} else {
  initSeasonal3DEngine();
}