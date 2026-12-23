// Sunset Cove circuit: a closed Catmull-Rom loop on a little island.
// The whole island is painted once onto an offscreen canvas (sea, sand,
// grass, asphalt, kerbs, grandstand, palms, lighthouse); each frame only
// blits the camera window, so the race itself stays fast.

export const WORLD = { w: 2800, h: 2000 };
export const TRACK_WIDTH = 216;
export const HALF = TRACK_WIDTH / 2;

// Control points, clockwise from the start straight (bottom, heading east).
const CONTROL = [
  [900, 1585], [1400, 1615], [1960, 1550], [2370, 1310], [2450, 980],
  [2190, 700], [2290, 420], [1910, 255], [1460, 385], [1110, 235],
  [710, 300], [435, 560], [565, 905], [360, 1170],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampled centerline with tangent, normal and cumulative arc length.
export const SAMPLES = [];
{
  const per = 64, n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      SAMPLES.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, s: 0, curve: 0 });
    }
  }
  const m = SAMPLES.length;
  let length = 0;
  for (let i = 0; i < m; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 1) % m];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    const prev = SAMPLES[(i - 1 + m) % m];
    const dx = b.x - prev.x, dy = b.y - prev.y, d = Math.hypot(dx, dy) || 1;
    a.tx = dx / d; a.ty = dy / d; a.nx = -a.ty; a.ny = a.tx;
  }
  for (let i = 0; i < m; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 14) % m];
    a.curve = Math.abs(Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty));
  }
  SAMPLES.totalLength = length;
}
export const TRACK_LENGTH = SAMPLES.totalLength;

// Point on the centerline at arc distance s (wraps), with lateral offset.
export function pointAt(s, lateral = 0) {
  const m = SAMPLES.length;
  let wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  // Binary search the sample whose arc length brackets s.
  let lo = 0, hi = m - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo], b = SAMPLES[(lo + 1) % m];
  const segLen = ((b.s - a.s) + TRACK_LENGTH) % TRACK_LENGTH || 1;
  const f = Math.min(1, (wrapped - a.s) / segLen);
  const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
  let tx = a.tx + (b.tx - a.tx) * f, ty = a.ty + (b.ty - a.ty) * f;
  const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
  return { x: x - ty * lateral, y: y + tx * lateral, tx, ty, angle: Math.atan2(ty, tx), index: lo, curve: a.curve };
}

// Nearest centerline sample to (x, y), searching a window around a hint
// index so a kart can never snap to a far-away part of the loop.
export function nearestOnTrack(x, y, hintIndex = 0) {
  const m = SAMPLES.length;
  let best = hintIndex, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hintIndex + k) % m + m) % m;
    const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = SAMPLES[best];
  const lateral = (x - a.x) * a.nx + (y - a.y) * a.ny;
  const along = (x - a.x) * a.tx + (y - a.y) * a.ty;
  return { index: best, s: a.s + along, lateral, dist: Math.sqrt(bestD), angle: Math.atan2(a.ty, a.tx) };
}

// Deterministic pseudo-random for scenery so every load paints the same island.
function rng(seed) {
  let v = seed >>> 0;
  return () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; };
}

function centerlinePath(ctx) {
  ctx.beginPath();
  SAMPLES.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
}

function paintSeaAndIsland(ctx, rand) {
  const sea = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  sea.addColorStop(0, '#1d6f8e'); sea.addColorStop(0.55, '#155e7d'); sea.addColorStop(1, '#0f4c6b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // Sun glitter on the water.
  for (let i = 0; i < 900; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    ctx.fillStyle = `rgba(255,214,150,${0.05 + rand() * 0.16})`;
    ctx.fillRect(x, y, 14 + rand() * 42, 2.4);
  }
  // Island: sand rim, then grass.
  const island = (inset) => {
    ctx.beginPath();
    const pts = [[300, 620], [520, 300], [1050, 130], [1750, 110], [2350, 240], [2620, 620],
      [2600, 1250], [2380, 1680], [1750, 1860], [950, 1880], [420, 1700], [230, 1150]];
    pts.forEach(([x, y], i) => {
      const cx = WORLD.w / 2, cy = WORLD.h / 2;
      const px = cx + (x - cx) * (1 - inset), py = cy + (y - cy) * (1 - inset);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
  };
  island(0); ctx.fillStyle = '#e8cf9a'; ctx.fill();
  island(0.035); ctx.fillStyle = '#dcbf82'; ctx.fill();
  island(0.075);
  const grass = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  grass.addColorStop(0, '#5da354'); grass.addColorStop(0.6, '#4c9247'); grass.addColorStop(1, '#3f7f3e');
  ctx.fillStyle = grass; ctx.fill();
  ctx.save(); island(0.075); ctx.clip();
  // Mowing stripes.
  ctx.rotate(0.5);
  for (let x = -1600; x < 3400; x += 190) {
    ctx.fillStyle = 'rgba(255,255,230,0.055)';
    ctx.fillRect(x, -1600, 95, 4200);
  }
  ctx.restore();
  ctx.save(); island(0.075); ctx.clip();
  for (let i = 0; i < 5200; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(30,80,30,0.20)' : 'rgba(190,230,140,0.16)';
    ctx.fillRect(x, y, 3.4, 6 + rand() * 6);
  }
  ctx.restore();
}

function paintTrackSurface(ctx, rand) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Long sunset shadow of the whole road bed.
  ctx.save(); ctx.translate(16, 20);
  centerlinePath(ctx); ctx.strokeStyle = 'rgba(24,48,28,0.35)'; ctx.lineWidth = TRACK_WIDTH + 34; ctx.stroke();
  ctx.restore();
  // Dirt shoulder.
  centerlinePath(ctx); ctx.strokeStyle = '#b99a63'; ctx.lineWidth = TRACK_WIDTH + 30; ctx.stroke();
  // Kerbs: alternating coral / cream dashes on both edges.
  for (const [color, offset] of [['#e4573d', 0], ['#f6ead2', 46]]) {
    centerlinePath(ctx);
    ctx.strokeStyle = color; ctx.lineWidth = TRACK_WIDTH + 14;
    ctx.setLineDash([46, 46]); ctx.lineDashOffset = offset; ctx.stroke();
  }
  ctx.setLineDash([]);
  // Asphalt with a warm centre and darker wheel lines.
  centerlinePath(ctx); ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  centerlinePath(ctx); ctx.strokeStyle = '#55555f'; ctx.lineWidth = TRACK_WIDTH - 34; ctx.stroke();
  for (const lat of [-52, 52]) {
    ctx.beginPath();
    SAMPLES.forEach((p, i) => {
      const x = p.x + p.nx * lat, y = p.y + p.ny * lat;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(30,30,38,0.30)'; ctx.lineWidth = 30; ctx.stroke();
  }
  // Asphalt grain.
  ctx.save();
  centerlinePath(ctx); ctx.lineWidth = TRACK_WIDTH; ctx.clip('evenodd');
  for (let i = 0; i < 2600; i++) {
    const p = SAMPLES[Math.floor(rand() * SAMPLES.length)];
    const lat = (rand() - 0.5) * TRACK_WIDTH;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(p.x + p.nx * lat, p.y + p.ny * lat, 3, 3);
  }
  ctx.restore();
  // Painted edge lines and centre dashes.
  for (const lat of [-HALF + 9, HALF - 9]) {
    ctx.beginPath();
    SAMPLES.forEach((p, i) => {
      const x = p.x + p.nx * lat, y = p.y + p.ny * lat;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(246,234,210,0.85)'; ctx.lineWidth = 5; ctx.stroke();
  }
  centerlinePath(ctx);
  ctx.strokeStyle = 'rgba(246,234,210,0.55)'; ctx.lineWidth = 6;
  ctx.setLineDash([34, 44]); ctx.stroke(); ctx.setLineDash([]);
}

function paintStartFinish(ctx) {
  // Checkered finish band across the track at s = 0.
  const p = pointAt(0);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const rows = 4, cols = 12, cell = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#20242c' : '#f4f1e6';
    ctx.fillRect(-cell * 2 + r * cell, -HALF + c * cell, cell, cell);
  }
  ctx.restore();
  // Painted grid slots behind the line (8 karts, 2 columns).
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2), col = i % 2;
    const g = pointAt(-122 - row * 102, col === 0 ? -50 : 50);
    ctx.save();
    ctx.translate(g.x, g.y); ctx.rotate(g.angle);
    ctx.strokeStyle = 'rgba(246,234,210,0.9)'; ctx.lineWidth = 4;
    ctx.strokeRect(-34, -27, 68, 54);
    ctx.fillStyle = 'rgba(246,234,210,0.95)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), -52, 0);
    ctx.restore();
  }
  // Start gantry: two posts and a banner over the line.
  const a = pointAt(0, -HALF - 34), b = pointAt(0, HALF + 34);
  ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  for (const post of [a, b]) {
    ctx.fillStyle = '#6d452a';
    ctx.beginPath(); ctx.arc(post.x, post.y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a35';
    ctx.beginPath(); ctx.arc(post.x, post.y, 10, 0, Math.PI * 2); ctx.fill();
  }
  const mid = pointAt(0);
  ctx.save();
  ctx.translate(mid.x, mid.y); ctx.rotate(mid.angle); ctx.translate(58, 0);
  ctx.fillStyle = '#7c2d3e';
  ctx.fillRect(-30, -150, 60, 300);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4; ctx.strokeRect(-30, -150, 60, 300);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET COVE', 0, 2);
  ctx.restore();
}

function paintBoostPads(ctx) {
  for (const s of [TRACK_LENGTH * 0.31, TRACK_LENGTH * 0.78]) {
    for (const lat of [-48, 48]) {
      const p = pointAt(s, lat);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(38,120,160,0.92)';
      ctx.beginPath(); ctx.roundRect(-42, -34, 84, 68, 10); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      for (const dx of [-24, 2, 28]) {
        ctx.beginPath();
        ctx.moveTo(dx - 10, -20); ctx.lineTo(dx + 12, 0); ctx.lineTo(dx - 10, 20);
        ctx.lineTo(dx - 2, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
}

function paintScenery(ctx, rand) {
  // Grandstand south of the start straight.
  const gs = pointAt(300, HALF + 112);
  ctx.save(); ctx.translate(gs.x, gs.y); ctx.rotate(gs.angle);
  ctx.fillStyle = 'rgba(24,48,28,0.35)'; ctx.fillRect(-232, -58, 480, 150);
  ctx.fillStyle = '#8a5a35'; ctx.fillRect(-240, -78, 480, 150);
  for (let row = 0; row < 5; row++) {
    ctx.fillStyle = ['#a06a3e', '#96633a', '#a87444', '#96633a', '#a06a3e'][row];
    ctx.fillRect(-232, -70 + row * 28, 464, 26);
    for (let i = 0; i < 46; i++) {
      const hue = ['#e4573d', '#f2c14e', '#4ea5c9', '#f6ead2', '#7fb069', '#c97fb8'][Math.floor(rand() * 6)];
      ctx.fillStyle = hue;
      ctx.beginPath();
      ctx.arc(-222 + i * 9.8 + rand() * 4, -58 + row * 28 + rand() * 5, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#7c2d3e'; ctx.fillRect(-248, -104, 496, 34);
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET COVE GRAND PRIX', 0, -86);
  ctx.restore();

  // Lighthouse on the north-east point.
  const lh = { x: 2505, y: 330 };
  ctx.fillStyle = 'rgba(24,48,28,0.35)';
  ctx.beginPath(); ctx.ellipse(lh.x + 42, lh.y + 30, 74, 30, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4573d';
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 46, 0.4, 1.7); ctx.lineTo(lh.x, lh.y); ctx.fill();
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 46, 3.5, 4.8); ctx.lineTo(lh.x, lh.y); ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(lh.x, lh.y, 12, 0, Math.PI * 2); ctx.fill();

  // Trees and palms kept clear of the asphalt.
  let placed = 0, guard = 0;
  while (placed < 150 && guard++ < 4000) {
    const x = 180 + rand() * (WORLD.w - 360), y = 140 + rand() * (WORLD.h - 280);
    let clear = true;
    for (let i = 0; i < SAMPLES.length; i += 7) {
      const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
      if (dx * dx + dy * dy < 210 * 210) { clear = false; break; }
    }
    if (!clear) continue;
    placed++;
    const palm = y > 1620 || x < 330 || x > 2520;
    ctx.fillStyle = 'rgba(24,48,28,0.38)';
    ctx.beginPath(); ctx.ellipse(x + 26, y + 20, 40, 17, 0.45, 0, Math.PI * 2); ctx.fill();
    if (palm) {
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.quadraticCurveTo(x + 8, y - 8, x + 20, y - 26); ctx.stroke();
      ctx.strokeStyle = '#3e8e4f'; ctx.lineWidth = 7;
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2 + rand() * 0.4;
        ctx.beginPath();
        ctx.moveTo(x + 20, y - 26);
        ctx.quadraticCurveTo(x + 20 + Math.cos(a) * 34, y - 26 + Math.sin(a) * 20 - 12,
          x + 20 + Math.cos(a) * 56, y - 26 + Math.sin(a) * 34 + 12);
        ctx.stroke();
      }
    } else {
      const r = 30 + rand() * 26;
      ctx.fillStyle = '#265c2e';
      ctx.beginPath(); ctx.arc(x, y + 4, r * 1.04, 0, Math.PI * 2); ctx.fill();
      for (const [dx, dy, rr, col] of [[0, 0, r, '#2f7038'], [-r * 0.45, -r * 0.3, r * 0.68, '#3c8a44'],
        [r * 0.42, -r * 0.36, r * 0.62, '#479a4c'], [0, -r * 0.55, r * 0.55, '#55ab58']]) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,220,150,0.30)';
      ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.6, r * 0.26, 0, Math.PI * 2); ctx.fill();
      if (rand() < 0.4) {
        ctx.fillStyle = rand() < 0.5 ? '#f2a7c3' : '#ffd94d';
        for (let f = 0; f < 5; f++) {
          ctx.beginPath();
          ctx.arc(x + (rand() - 0.5) * r * 1.3, y + (rand() - 0.5) * r * 1.3, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Tire stacks on the outside of the tight corners.
  for (const frac of [0.155, 0.265, 0.415, 0.545, 0.685, 0.845, 0.945]) {
    const s = TRACK_LENGTH * frac;
    const p = pointAt(s);
    const side = p.curve > 0 ? 1 : 1;
    for (let i = -2; i <= 2; i++) {
      const q = pointAt(s + i * 46, side * (HALF + 44));
      ctx.fillStyle = i % 2 ? '#e8e2d2' : '#d84f38';
      ctx.beginPath(); ctx.arc(q.x, q.y, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath(); ctx.arc(q.x, q.y, 10, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Beach umbrellas along the south sand.
  for (let i = 0; i < 6; i++) {
    const x = 1720 + i * 165 + rand() * 50, y = 1805 + rand() * 55;
    ctx.fillStyle = 'rgba(24,48,28,0.30)';
    ctx.beginPath(); ctx.ellipse(x + 18, y + 12, 34, 13, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ['#e4573d', '#4ea5c9', '#f2c14e', '#7fb069'][i % 4];
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(246,234,210,0.9)';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.arc(x, y, 34, -0.5, 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5b3a24';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }
}

let worldCanvas = null;
export function paintWorld() {
  if (worldCanvas) return worldCanvas;
  worldCanvas = document.createElement('canvas');
  worldCanvas.width = WORLD.w; worldCanvas.height = WORLD.h;
  const ctx = worldCanvas.getContext('2d');
  const rand = rng(20261223);
  paintSeaAndIsland(ctx, rand);
  paintTrackSurface(ctx, rand);
  paintBoostPads(ctx);
  paintScenery(ctx, rand);
  paintStartFinish(ctx);
  // Warm sunset wash over everything.
  const wash = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  wash.addColorStop(0, 'rgba(255,170,80,0.10)');
  wash.addColorStop(0.6, 'rgba(255,120,90,0.05)');
  wash.addColorStop(1, 'rgba(90,60,140,0.10)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  return worldCanvas;
}

// Item box rows and boost pads in arc coordinates.
export const ITEM_ROWS = [0.085, 0.36, 0.62, 0.885].map((f) => TRACK_LENGTH * f);
export const BOOST_PADS = [0.31, 0.78].map((f) => TRACK_LENGTH * f);
