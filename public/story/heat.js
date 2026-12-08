window.heatField = ({ canvas: heatEl, hero = null, logo: logoEl = null, motto: subEl = null, footer: footerEl = null, quiet = () => [] }) => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ink = heatEl.getContext('2d');
  const PITCH = 6;
  const COARSE = 4;
  const LEVELS = 20;
  const shades = Array.from({ length: LEVELS }, (_, i) => {
    const v = (i + 0.5) / LEVELS;
    return `rgba(255, ${Math.round(100 + 68 * v)}, ${Math.round(54 * v * v)}, ${(0.8 * Math.pow(v, 0.9)).toFixed(3)})`;
  });
  const buckets = shades.map(() => []);
  const view = { w: 0, h: 0, cols: 0, rows: 0, x0: 0, sum: new Float32Array(0), phase: new Float32Array(0), wide: 0, tall: 0, rough: new Float32Array(0), nearX: new Float32Array(0) };
  const lay = { cx: 0, cy: 0, sx: 1, sy: 1, end: 0 };
  const born = performance.now();
  let heatStamp = 0;
  let heatMoved = true;

  const perm = new Uint8Array(512);
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = order[i & 255];
  const slopeX = [1, -1, 1, -1, 1, -1, 0, 0];
  const slopeY = [1, 1, -1, -1, 0, 0, 1, -1];
  const ease = (v) => v * v * v * (v * (v * 6 - 15) + 10);
  const pull = (hash, x, y) => slopeX[hash & 7] * x + slopeY[hash & 7] * y;
  const noise = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const left = perm[xi & 255];
    const right = perm[(xi + 1) & 255];
    const u = ease(xf);
    const upper = pull(perm[left + (yi & 255)], xf, yf);
    const lower = pull(perm[left + ((yi + 1) & 255)], xf, yf - 1);
    const a = upper + u * (pull(perm[right + (yi & 255)], xf - 1, yf) - upper);
    const b = lower + u * (pull(perm[right + ((yi + 1) & 255)], xf - 1, yf - 1) - lower);
    return a + ease(yf) * (b - a);
  };

  const measureHeat = () => {
    view.w = heatEl.clientWidth;
    view.h = heatEl.clientHeight;
    heatEl.width = view.w;
    heatEl.height = view.h;
    const centre = Math.round(view.w / 2);
    view.cols = Math.ceil(view.w / PITCH) + 1;
    view.rows = Math.ceil(view.h / PITCH) + 1;
    view.x0 = centre - Math.round(centre / PITCH) * PITCH - 1;
    view.sum = new Float32Array(view.cols * view.rows);
    view.phase = Float32Array.from({ length: view.cols * view.rows }, () => Math.random() * 6.283);
    view.wide = Math.ceil(view.cols / COARSE) + 2;
    view.tall = Math.ceil(view.rows / COARSE) + 2;
    view.rough = new Float32Array(view.wide * view.tall);
    view.nearX = new Float32Array(view.cols);
    lay.cx = centre;
    if (hero && logoEl) {
      lay.cy = logoEl.offsetTop + logoEl.offsetHeight * 0.78;
      lay.sx = Math.max(150, Math.min(view.w * 0.3, logoEl.offsetWidth * 0.52));
      lay.sy = Math.max(110, hero.offsetHeight * 0.2);
    }
    lay.end = footerEl ? footerEl.offsetTop : document.documentElement.scrollHeight;
    for (let c = 0; c < view.cols; c++) {
      const dx = view.x0 + c * PITCH - lay.cx;
      view.nearX[c] = Math.exp(-(dx * dx) / (2 * lay.sx * lay.sx));
    }
    heatMoved = true;
  };

  const hush = (box, floor, soft) => {
    const c0 = Math.max(0, Math.floor((box.left - soft - view.x0) / PITCH));
    const c1 = Math.min(view.cols - 1, Math.ceil((box.right + soft - view.x0) / PITCH));
    const r0 = Math.max(0, Math.floor((box.top - soft) / PITCH));
    const r1 = Math.min(view.rows - 1, Math.ceil((box.bottom + soft) / PITCH));
    for (let r = r0; r <= r1; r++) {
      const y = r * PITCH;
      const dy = Math.max(0, box.top - y, y - box.bottom);
      for (let c = c0; c <= c1; c++) {
        const x = view.x0 + c * PITCH;
        const away = Math.min(1, Math.max(dy, box.left - x, x - box.right, 0) / soft);
        view.sum[r * view.cols + c] *= floor + (1 - floor) * away * away;
      }
    }
  };

  const drawHeat = (now) => {
    const t = reduced ? 0 : now - born;
    const top = scrollY;
    const cols = view.cols;
    const rows = view.rows;
    const sum = view.sum;
    const grow = reduced ? 1 : Math.min(1, Math.max(0, (t - 250) / 1600));
    const amp = 1 - Math.pow(1 - grow, 3);
    const block = PITCH * COARSE;
    for (let j = 0; j < view.tall; j++) {
      const y = j * block + top;
      for (let i = 0; i < view.wide; i++) {
        const x = view.x0 + i * block;
        view.rough[j * view.wide + i] = 0.5
          + 0.42 * noise((x + t * 0.0028) / 250, (y - t * 0.0018) / 250)
          + 0.24 * noise((x - t * 0.0042) / 104 + 31.7, (y + t * 0.0032) / 104 + 11.3)
          + 0.16 * noise(x / 620 + 7.1, (y + t * 0.0014) / 620 + 3.9);
      }
    }
    for (let r = 0; r < rows; r++) {
      const pageY = r * PITCH + top;
      const dy = pageY - lay.cy;
      const nearY = Math.exp(-(dy * dy) / (2 * lay.sy * lay.sy));
      const fadeOut = Math.min(1, Math.max(0, (lay.end - pageY) / 320));
      const j = Math.floor(r / COARSE);
      const fy = (r % COARSE) / COARSE;
      const upper = j * view.wide;
      const lower = upper + view.wide;
      for (let c = 0; c < cols; c++) {
        const i = Math.floor(c / COARSE);
        const fx = (c % COARSE) / COARSE;
        const a = view.rough[upper + i] + (view.rough[upper + i + 1] - view.rough[upper + i]) * fx;
        const b = view.rough[lower + i] + (view.rough[lower + i + 1] - view.rough[lower + i]) * fx;
        const near = hero ? view.nearX[c] * nearY : 0;
        const edge = ((a + (b - a) * fy) - (0.66 - 0.1 * near)) / 0.2;
        if (edge <= 0) { sum[r * cols + c] = 0; continue; }
        const body = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge);
        sum[r * cols + c] = body * (0.32 + 0.3 * near) * amp * fadeOut;
      }
    }
    quiet().forEach(([element, floor, soft]) => {
      const box = element.getBoundingClientRect();
      if (box.width && box.bottom > 0 && box.top < view.h) hush(box, floor, soft);
    });
    if (hero && subEl && top < hero.offsetHeight) hush(subEl.getBoundingClientRect(), 0.2, 20);
    buckets.forEach((bucket) => { bucket.length = 0; });
    for (let r = 0; r < rows; r++) {
      const row = r * cols;
      for (let c = 0; c < cols; c++) {
        let value = sum[row + c] - 0.04;
        if (value < 0.012) continue;
        if (!reduced) value *= 0.84 + 0.16 * Math.sin(t * 0.0011 + view.phase[row + c]);
        buckets[Math.min(LEVELS - 1, (value * LEVELS) | 0)].push(view.x0 + c * PITCH, r * PITCH);
      }
    }
    ink.clearRect(0, 0, view.w, view.h);
    buckets.forEach((bucket, level) => {
      if (!bucket.length) return;
      ink.fillStyle = shades[level];
      for (let k = 0; k < bucket.length; k += 2) ink.fillRect(bucket[k], bucket[k + 1], 2, 2);
    });
  };

  let alive = true;
  const heatTick = (now) => {
    if (!alive) return;
    requestAnimationFrame(heatTick);
    if (document.hidden) return;
    if (!heatMoved && (reduced || now - heatStamp < 33)) return;
    heatMoved = false;
    heatStamp = now;
    drawHeat(now);
  };
  const moved = () => { heatMoved = true; };
  addEventListener('load', measureHeat);
  addEventListener('resize', measureHeat);
  addEventListener('scroll', moved, { passive: true });
  measureHeat();
  requestAnimationFrame(heatTick);
  return () => {
    alive = false;
    removeEventListener('load', measureHeat);
    removeEventListener('resize', measureHeat);
    removeEventListener('scroll', moved);
  };
};
