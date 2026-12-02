// APEXLINE track generator: a seeded closed coastal circuit on the island of
// Saltwind. The centreline is a sum of sinusoids on a circle, auto-fitted to the
// canvas, with curvature measured so the sharpest corner becomes the lighthouse
// hairpin. Deterministic for a fixed seed.
import { W, H, TRACK_WIDTH } from './config.js';
import { mulberry32, range } from './random.js';

const N = 360; // centreline samples

export function buildTrack(seed) {
  const rng = mulberry32(seed);
  // Seeded harmonic shape: one island loop, never self-intersecting for these bands.
  const p1 = range(rng, 0, Math.PI * 2);
  const p2 = range(rng, 0, Math.PI * 2);
  const p3 = range(rng, 0, Math.PI * 2);
  const a1 = range(rng, 38, 50);
  const a2 = range(rng, 18, 28);
  const a3 = range(rng, 8, 14);
  const raw = [];
  for (let i = 0; i < N; i += 1) {
    const t = (i / N) * Math.PI * 2;
    const r = 165 + a1 * Math.sin(2 * t + p1) + a2 * Math.sin(3 * t + p2) + a3 * Math.sin(5 * t + p3);
    raw.push({ x: Math.cos(t) * r, y: Math.sin(t) * r });
  }
  // Auto-fit into the play area, leaving sea visible all around.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of raw) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const boxX0 = 118, boxY0 = 58, boxX1 = W - 118, boxY1 = H - 62;
  const sx = (boxX1 - boxX0) / (maxX - minX);
  const sy = (boxY1 - boxY0) / (maxY - minY);
  const s = Math.min(sx, sy);
  const cx = (boxX0 + boxX1) / 2 - ((minX + maxX) / 2) * s;
  const cy = (boxY0 + boxY1) / 2 - ((minY + maxY) / 2) * s;
  let points = raw.map((p) => ({ x: p.x * s + cx, y: p.y * s + cy }));
  // Two smoothing passes round the hairpin so the 86 px-wide asphalt never
  // folds back on itself (a pinched loop lets cars cut corners and breaks
  // the nearest-point tracker).
  for (let pass = 0; pass < 2; pass += 1) {
    points = points.map((p, i) => {
      const m2 = points[(i - 2 + N) % N], m1 = points[(i - 1 + N) % N];
      const p1n = points[(i + 1) % N], p2n = points[(i + 2) % N];
      return {
        x: (m2.x + m1.x + 2 * p.x + p1n.x + p2n.x) / 6,
        y: (m2.y + m1.y + 2 * p.y + p1n.y + p2n.y) / 6,
      };
    });
  }

  // Cumulative length + heading + curvature per sample.
  const cum = [0];
  for (let i = 1; i <= N; i += 1) {
    const a = points[(i - 1) % N];
    const b = points[i % N];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[N];
  const heading = [];
  const curvature = [];
  for (let i = 0; i < N; i += 1) {
    const a = points[(i - 1 + N) % N];
    const b = points[(i + 1) % N];
    heading.push(Math.atan2(b.y - a.y, b.x - a.x));
    const h1 = Math.atan2(points[i].y - a.y, points[i].x - a.x);
    const h2 = Math.atan2(b.y - points[i].y, b.x - points[i].x);
    let d = h2 - h1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curvature.push(Math.abs(d));
  }
  // Hairpin = sharpest corner. Lighthouse stands outside it.
  let hairpin = 0;
  for (let i = 0; i < N; i += 1) if (curvature[i] > curvature[hairpin]) hairpin = i;
  const hp = points[hairpin];
  const centroid = { x: cx, y: cy };
  const out = norm({ x: hp.x - centroid.x, y: hp.y - centroid.y });
  const lighthouse = { x: hp.x + out.x * (TRACK_WIDTH / 2 + 34), y: hp.y + out.y * (TRACK_WIDTH / 2 + 34) };

  // Tunnel: a hill covers the track for one stretch on the far (north) side.
  const tunnelS0 = length * 0.56;
  const tunnelS1 = length * 0.63;
  // Pier: juts into the sea from the east straight.
  const pierS = length * 0.80;
  const pierBase = pointAtS({ points, cum, length }, pierS);
  const pierDir = norm({ x: pierBase.x - centroid.x, y: pierBase.y - centroid.y });
  // Pit lane sits beside the start/finish straight.
  const pitS0 = length * 0.965;
  const pitS1 = length * 0.995;
  // Checkpoints for Contract 2: 8 gates evenly spaced.
  const gates = [];
  for (let g = 0; g < 8; g += 1) gates.push((length * (g + 0.5)) / 8);

  const track = { points, cum, length, heading, curvature, hairpin, hairpinS: cum[hairpin], lighthouse, tunnelS0, tunnelS1, pierS, pierBase, pierDir, pitS0, pitS1, gates, centroid, width: TRACK_WIDTH };
  return track;
}

function norm(v) {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
}

// Interpolate centreline at arc distance s (wraps).
export function pointAtS(track, s) {
  const L = track.length;
  let x = ((s % L) + L) % L;
  // Binary search over cum.
  let lo = 0, hi = track.cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] <= x) lo = mid; else hi = mid;
  }
  const segLen = track.cum[lo + 1] - track.cum[lo] || 1;
  const f = (x - track.cum[lo]) / segLen;
  const a = track.points[lo % N];
  const b = track.points[(lo + 1) % N];
  const px = a.x + (b.x - a.x) * f;
  const py = a.y + (b.y - a.y) * f;
  const h = Math.atan2(b.y - a.y, b.x - a.x);
  return { x: px, y: py, heading: h, index: lo };
}

// Signed lateral distance from the centreline + nearest arc distance.
// When `prevIndex` is given, only samples near it are considered, so the
// tracker can never snap across to a neighbouring straight where the loop
// runs close to itself. Without it, a coarse global scan runs first.
export function nearestS(track, x, y, prevIndex = null) {
  let best = 0;
  let bestD = Infinity;
  if (prevIndex === null) {
    for (let i = 0; i < N; i += 6) {
      const p = track.points[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let k = -6; k <= 6; k += 1) {
      const i = (best + k + N) % N;
      const p = track.points[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  } else {
    // Windowed: ±10 samples (~40 m of track) around where the car was.
    for (let k = -10; k <= 10; k += 1) {
      const i = (prevIndex + k + N) % N;
      const p = track.points[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  // Refine with the neighbouring segment.
  const a = track.points[best];
  const b = track.points[(best + 1) % N];
  const abx = b.x - a.x, aby = b.y - a.y;
  const len2 = abx * abx + aby * aby || 1;
  let t = ((x - a.x) * abx + (y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const nx = a.x + abx * t, ny = a.y + aby * t;
  const s = track.cum[best] + t * Math.sqrt(len2);
  const h = Math.atan2(aby, abx);
  // Lateral: positive = left of travel direction.
  const lat = -(x - nx) * Math.sin(h) + (y - ny) * Math.cos(h);
  const dist = Math.hypot(x - nx, y - ny);
  return { s, lat, dist, heading: h, index: best };
}

// Safe corner speed (m/s) from local curvature — the number the HUD's
// "SAFE nn km/h" advice and the AI both use. Physics: v = sqrt(a * R) with
// a = 9.5 m/s^2 lateral grip and R = segment length / angle change.
// Curvature is averaged over a small window so one noisy sample cannot
// halve the target speed.
export function safeSpeedMs(track, s) {
  const p = pointAtS(track, s + 26);
  let c = 0;
  for (let k = -3; k <= 3; k += 1) c += track.curvature[(p.index + k + track.curvature.length) % track.curvature.length];
  c /= 7;
  const segLen = track.length / track.points.length;
  const R = segLen / Math.max(c, 0.004);
  const v = Math.sqrt(9.5 * R);
  return Math.max(13, Math.min(42, v));
}
