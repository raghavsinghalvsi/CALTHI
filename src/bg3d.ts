// ============================================================================
// PART 1 OF 3: 3D SOLAR SYSTEM SETUP, BRIGHT STARS & 9 PLANETS (+ PLUTO)
// ============================================================================
export {};

function init3DSolarSystem() {
  const wrap = document.createElement('div');
  wrap.id = 'calthi3dScene';
  Object.assign(wrap.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '0',
    pointerEvents: 'none',
    overflow: 'hidden',
    transition: 'opacity 0.35s ease'
  });
  document.body.prepend(wrap);

  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    width: '100%',
    height: '100%',
    display: 'block'
  });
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
    w = window.innerWidth;
    h = window.innerHeight;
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
      if (e.touches && e.touches[0]) {
        targetX = e.touches[0].clientX / Math.max(w, 1) - 0.5;
        targetY = e.touches[0].clientY / Math.max(h, 1) - 0.5;
      }
    },
    { passive: true }
  );

  // Bright Twinkling Starfield (with hero sparkle stars)
  const stars = Array.from({ length: 165 }, (_, idx) => ({
    x: (Math.random() - 0.5) * 2.3,
    y: (Math.random() - 0.5) * 2.3,
    z: Math.random() * 1.6 + 0.4,
    size: idx % 7 === 0 ? Math.random() * 2.4 + 1.8 : Math.random() * 1.5 + 0.7,
    twinkle: Math.random() * Math.PI * 2,
    speed: 2.2 + Math.random() * 2.8,
    isBrightStar: idx % 7 === 0
  }));

  // Well-spaced orbits so Sun & all 9 bodies (including Pluto) never overlap
  const planets = [
    { name: 'Mercury', orbit: 0.68, radius: 4.0, speed: 1.65, angle: 0.4, tilt: 0.06, c1: '#e7e5e4', c2: '#57534e' },
    { name: 'Venus',   orbit: 0.96, radius: 6.2, speed: 1.25, angle: 2.1, tilt: 0.04, c1: '#fef08a', c2: '#b45309' },
    { name: 'Earth',   orbit: 1.26, radius: 7.2, speed: 1.00, angle: 3.8, tilt: 0.02, c1: '#60a5fa', c2: '#1d4ed8', hasMoon: true },
    { name: 'Mars',    orbit: 1.56, radius: 5.4, speed: 0.82, angle: 5.1, tilt: 0.05, c1: '#fda4af', c2: '#9f1239' },
    { name: 'Jupiter', orbit: 2.04, radius: 13.5, speed: 0.52, angle: 1.2, tilt: 0.03, c1: '#fed7aa', c2: '#9a3412' },
    { name: 'Saturn',  orbit: 2.54, radius: 11.4, speed: 0.38, angle: 4.4, tilt: 0.05, c1: '#fef9c3', c2: '#a16207', hasRing: true },
    { name: 'Uranus',  orbit: 3.00, radius: 8.8, speed: 0.27, angle: 2.7, tilt: 0.04, c1: '#a5f3fc', c2: '#0e7490' },
    { name: 'Neptune', orbit: 3.42, radius: 8.4, speed: 0.21, angle: 0.9, tilt: 0.05, c1: '#93c5fd', c2: '#1e3a8a' },
    { name: 'Pluto',   orbit: 3.86, radius: 4.2, speed: 0.15, angle: 4.9, tilt: 0.24, c1: '#f5d0fe', c2: '#701a75' }
  ];

  // Asteroid Belt cleanly positioned between Mars (1.56) and Jupiter (2.04)
  const asteroids = Array.from({ length: 95 }, () => ({
    orbit: 1.72 + Math.random() * 0.16,
    angle: Math.random() * Math.PI * 2,
    speed: 0.62 + Math.random() * 0.12,
    yOff: (Math.random() - 0.5) * 0.05,
    size: Math.random() * 1.4 + 0.6
  }));
  // ==========================================================================
  // PART 2 OF 3: 3D PROJECTION, BRIGHT SPARKLE STARS, ORBITS & SUN RENDERER
  // ==========================================================================
  function project3D(x: number, y: number, z: number, tiltX: number, tiltZ: number, cx: number, cy: number, scale: number) {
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
    const f = (fov / depth) * scale;
    return { x: cx + x1 * f, y: cy + y2 * f, z: z2, factor: f / scale };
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
    ctx!.clearRect(0, 0, w, h);

    const isMobile = w < 700;
    const cx = w * 0.5 + camX * (isMobile ? 28 : 65);
    const cy = h * 0.5 + camY * (isMobile ? 35 : 50);

    const baseScale = isMobile
      ? Math.max(w * 0.34, h * 0.21)
      : Math.max(w * 0.24, h * 0.30);

    // Wide camera elevation prevents inner orbits from squashing across the Sun
    const tiltX = (isMobile ? 0.50 : 0.74) + camY * 0.45;
    const tiltZ = (isMobile ? -0.45 : -0.20) + camX * 0.35;

    // 1. Bright Twinkling Stars + 4-Point Sparkle Flares
    for (const st of stars) {
      const sx = w * 0.5 + (st.x + (camX * 0.35) / st.z) * (w * 0.5);
      const sy = h * 0.5 + (st.y + (camY * 0.35) / st.z) * (h * 0.5);
      const pulse = 0.5 + 0.5 * Math.sin(t * st.speed + st.twinkle);
      const alpha = 0.45 + 0.55 * pulse;

      if (st.isBrightStar) {
        const glowR = st.size * (3.2 + pulse * 1.8);
        const halo = ctx!.createRadialGradient(sx, sy, 0.2, sx, sy, glowR);
        halo.addColorStop(0, isLight ? `rgba(180, 130, 0, ${alpha})` : `rgba(255, 252, 220, ${alpha})`);
        halo.addColorStop(0.4, isLight ? `rgba(212, 175, 55, ${alpha * 0.45})` : `rgba(255, 226, 11, ${alpha * 0.45})`);
        halo.addColorStop(1, 'transparent');
        ctx!.fillStyle = halo;
        ctx!.beginPath();
        ctx!.arc(sx, sy, glowR, 0, Math.PI * 2);
        ctx!.fill();

        // Crisp 4-point star cross flare
        ctx!.strokeStyle = isLight ? `rgba(154, 114, 0, ${alpha * 0.8})` : `rgba(255, 255, 255, ${alpha * 0.85})`;
        ctx!.lineWidth = 1;
        ctx!.beginPath();
        ctx!.moveTo(sx - glowR * 0.9, sy);
        ctx!.lineTo(sx + glowR * 0.9, sy);
        ctx!.moveTo(sx, sy - glowR * 0.9);
        ctx!.lineTo(sx, sy + glowR * 0.9);
        ctx!.stroke();
      } else {
        ctx!.beginPath();
        ctx!.arc(sx, sy, st.size, 0, Math.PI * 2);
        ctx!.fillStyle = isLight
          ? `rgba(140, 100, 0, ${alpha * 0.65})`
          : `rgba(255, 250, 230, ${alpha})`;
        ctx!.fill();
      }
    }

    // 2. 3D Orbital Paths for All 9 Bodies (Mercury -> Pluto)
    const orbitSteps = 100;
    for (const p of planets) {
      ctx!.beginPath();
      let started = false;
      for (let i = 0; i <= orbitSteps; i++) {
        const a = (i / orbitSteps) * Math.PI * 2;
        const ox = Math.cos(a) * p.orbit;
        const oy = Math.sin(a) * p.tilt;
        const oz = Math.sin(a) * p.orbit;
        const pt = project3D(ox, oy, oz, tiltX, tiltZ, cx, cy, baseScale);
        if (!pt) continue;
        if (!started) {
          ctx!.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx!.lineTo(pt.x, pt.y);
        }
      }
      ctx!.strokeStyle =
        p.name === 'Pluto'
          ? isLight ? 'rgba(134, 25, 143, 0.22)' : 'rgba(245, 208, 254, 0.18)'
          : isLight ? 'rgba(154, 114, 0, 0.20)' : 'rgba(255, 226, 11, 0.16)';
      ctx!.lineWidth = 1;
      ctx!.stroke();
    }

    // 3. Depth-Sorted Render Queue
    type RenderItem = { z: number; draw: () => void };
    const queue: RenderItem[] = [];

    const sunProj = project3D(0, 0, 0, tiltX, tiltZ, cx, cy, baseScale);
    if (sunProj) {
      queue.push({
        z: sunProj.z,
        draw: () => {
          const sr = 18 * sunProj.factor;
          const corona = ctx!.createRadialGradient(sunProj.x, sunProj.y, sr * 0.2, sunProj.x, sunProj.y, sr * 2.5);
          corona.addColorStop(0, 'rgba(255, 240, 140, 0.85)');
          corona.addColorStop(0.4, 'rgba(255, 195, 11, 0.30)');
          corona.addColorStop(1, 'transparent');
          ctx!.fillStyle = corona;
          ctx!.beginPath();
          ctx!.arc(sunProj.x, sunProj.y, sr * 2.5, 0, Math.PI * 2);
          ctx!.fill();

          const core = ctx!.createRadialGradient(
            sunProj.x - sr * 0.25,
            sunProj.y - sr * 0.25,
            sr * 0.1,
            sunProj.x,
            sunProj.y,
            sr
          );
          core.addColorStop(0, '#ffffff');
          core.addColorStop(0.45, '#ffe20b');
          core.addColorStop(1, '#d97706');
          ctx!.fillStyle = core;
          ctx!.beginPath();
          ctx!.arc(sunProj.x, sunProj.y, sr, 0, Math.PI * 2);
          ctx!.fill();
        }
      });
    }
    // ========================================================================
    // PART 3 OF 3: ASTEROIDS, 9 PLANETS (+ PLUTO), MOON, RINGS & PAINTER LOOP
    // ========================================================================
    for (const ast of asteroids) {
      const a = ast.angle + t * ast.speed;
      const pt = project3D(Math.cos(a) * ast.orbit, ast.yOff, Math.sin(a) * ast.orbit, tiltX, tiltZ, cx, cy, baseScale);
      if (!pt) continue;
      queue.push({
        z: pt.z,
        draw: () => {
          ctx!.beginPath();
          ctx!.arc(pt.x, pt.y, ast.size * pt.factor, 0, Math.PI * 2);
          ctx!.fillStyle = isLight ? 'rgba(120, 100, 70, 0.38)' : 'rgba(215, 205, 175, 0.42)';
          ctx!.fill();
        }
      });
    }

    for (const p of planets) {
      const a = p.angle + t * p.speed;
      const px = Math.cos(a) * p.orbit;
      const py = Math.sin(a) * p.tilt;
      const pz = Math.sin(a) * p.orbit;
      const pt = project3D(px, py, pz, tiltX, tiltZ, cx, cy, baseScale);
      if (!pt) continue;

      queue.push({
        z: pt.z,
        draw: () => {
          const r = Math.max(2.4, p.radius * pt.factor);

          if (p.hasRing) {
            ctx!.save();
            ctx!.translate(pt.x, pt.y);
            ctx!.rotate(-0.35);
            ctx!.strokeStyle = isLight ? 'rgba(161, 98, 7, 0.62)' : 'rgba(254, 240, 138, 0.62)';
            ctx!.lineWidth = Math.max(1.5, 3.0 * pt.factor);
            ctx!.beginPath();
            ctx!.ellipse(0, 0, r * 2.2, r * 0.65, 0, 0, Math.PI * 2);
            ctx!.stroke();
            ctx!.restore();
          }

          const grad = ctx!.createRadialGradient(pt.x - r * 0.32, pt.y - r * 0.32, r * 0.1, pt.x, pt.y, r);
          grad.addColorStop(0, p.c1);
          grad.addColorStop(1, p.c2);
          ctx!.fillStyle = grad;
          ctx!.beginPath();
          ctx!.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx!.fill();
        }
      });

      if (p.hasMoon) {
        const ma = t * 4.2;
        const mPt = project3D(
          px + Math.cos(ma) * 0.11,
          py + Math.sin(ma) * 0.025,
          pz + Math.sin(ma) * 0.11,
          tiltX,
          tiltZ,
          cx,
          cy,
          baseScale
        );
        if (mPt) {
          queue.push({
            z: mPt.z,
            draw: () => {
              ctx!.beginPath();
              ctx!.arc(mPt.x, mPt.y, Math.max(1.5, 2.3 * mPt.factor), 0, Math.PI * 2);
              ctx!.fillStyle = isLight ? '#64748b' : '#f1f5f9';
              ctx!.fill();
            }
          });
        }
      }
    }

    queue.sort((a, b) => b.z - a.z);
    for (const item of queue) item.draw();

    requestAnimationFrame(renderFrame);
  }

  requestAnimationFrame(renderFrame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init3DSolarSystem);
} else {
  init3DSolarSystem();
}
