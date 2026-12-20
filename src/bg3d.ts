export {};

function init3DBackground() {
  const canvas = document.createElement('canvas');
  canvas.id = 'calthi3dBg';
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '-1',
    pointerEvents: 'none',
    transition: 'opacity 0.3s ease'
  });
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let mx = 0;
  let my = 0;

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
    mx = (e.clientX / Math.max(w, 1) - 0.5) * 0.9;
    my = (e.clientY / Math.max(h, 1) - 0.5) * 0.9;
  });

  // 3D Octahedron vertices & edges
  const octVerts = [
    [0, 1.4, 0], [0, -1.4, 0],
    [1.2, 0, 0], [-1.2, 0, 0],
    [0, 0, 1.2], [0, 0, -1.2]
  ];
  const octEdges: [number, number][] = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2]
  ];

  // Floating 3D background particles
  const stars = Array.from({ length: 48 }, () => ({
    x: (Math.random() - 0.5) * 14,
    y: (Math.random() - 0.5) * 10,
    z: Math.random() * 8 + 2,
    r: Math.random() * 1.8 + 0.8
  }));

  function project(x: number, y: number, z: number, cx: number, cy: number, scale: number) {
    const fov = 4.2;
    const pz = z + fov;
    if (pz <= 0.2) return null;
    const f = (fov / pz) * scale;
    return { x: cx + x * f, y: cy + y * f, s: f };
  }

  function rotate(x: number, y: number, z: number, ax: number, ay: number) {
    // Rotate around Y
    const cosY = Math.cos(ay);
    const sinY = Math.sin(ay);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    // Rotate around X
    const cosX = Math.cos(ax);
    const sinX = Math.sin(ax);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    return [x1, y2, z2];
  }

  let t = 0;
  function frame() {
    t += 0.008;

    // Hide 3D canvas automatically if user uploaded a custom wallpaper
    const hasWp = document.body.classList.contains('has-wallpaper');
    canvas.style.opacity = hasWp ? '0' : '1';
    if (hasWp) {
      requestAnimationFrame(frame);
      return;
    }

    const isLight = document.body.classList.contains('light-mode');
    ctx!.clearRect(0, 0, w, h);

    const goldStroke = isLight ? 'rgba(154, 114, 0, 0.24)' : 'rgba(255, 226, 11, 0.22)';
    const goldGlow = isLight ? 'rgba(154, 114, 0, 0.10)' : 'rgba(255, 226, 11, 0.08)';
    const dotFill = isLight ? 'rgba(154, 114, 0, 0.35)' : 'rgba(255, 226, 11, 0.40)';

    // 1. Floating 3D Depth Particles
    for (const st of stars) {
      st.z -= 0.012;
      if (st.z < 1) st.z = 9;
      const p = project(st.x + mx * 1.4, st.y + my * 1.4, st.z, w * 0.5, h * 0.5, Math.min(w, h) * 0.22);
      if (!p) continue;
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, st.r * (p.s / 120), 0, Math.PI * 2);
      ctx!.fillStyle = dotFill;
      ctx!.fill();
    }

    // 2. Hero 3D Wireframe Polyhedron (Top-Right) & Secondary Polyhedron (Bottom-Left)
    const shapes = [
      { cx: w * 0.82, cy: h * 0.24, scale: Math.min(w, h) * 0.16, ax: t * 0.9 + my, ay: t * 1.2 + mx },
      { cx: w * 0.16, cy: h * 0.78, scale: Math.min(w, h) * 0.13, ax: -t * 0.7 + my, ay: -t * 1.0 + mx }
    ];

    for (const sh of shapes) {
      const projected = octVerts.map(([vx, vy, vz]) => {
        const [rx, ry, rz] = rotate(vx, vy, vz, sh.ax, sh.ay);
        return project(rx, ry, rz, sh.cx, sh.cy, sh.scale);
      });

      // Subtle radial glow behind 3D object
      const grad = ctx!.createRadialGradient(sh.cx, sh.cy, 4, sh.cx, sh.cy, sh.scale * 1.3);
      grad.addColorStop(0, goldGlow);
      grad.addColorStop(1, 'transparent');
      ctx!.fillStyle = grad;
      ctx!.beginPath();
      ctx!.arc(sh.cx, sh.cy, sh.scale * 1.3, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.strokeStyle = goldStroke;
      ctx!.lineWidth = 1.3;
      for (const [a, b] of octEdges) {
        const pa = projected[a];
        const pb = projected[b];
        if (!pa || !pb) continue;
        ctx!.beginPath();
        ctx!.moveTo(pa.x, pa.y);
        ctx!.lineTo(pb.x, pb.y);
        ctx!.stroke();
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init3DBackground);
} else {
  init3DBackground();
}
