// SOLMARINA scenery — the island of Saltwind drawn in code: sea, sand, grass,
// the coastal circuit, cape tunnel, pier, town and the lighthouse hairpin.
// Also the small shared canvas helpers (panel, text) the HUD reuses.
import { W, H, PALETTE } from './config.js';
import { pointAtS } from './track.js';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
}

export function text(ctx, s, x, y, size, color, align = 'left', bold = true) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold' : ''} ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

export function label(ctx, s, x, y, size = 10, color = '#9fd8ef') {
  text(ctx, s, x, y, size, color, 'left', true);
}

function drawSea(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.seaLight);
  g.addColorStop(0.5, PALETTE.sea);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 26; i += 1) {
    const wx = ((i * 173) % 1240) + 10;
    const wy = ((i * 97) % 440) + 18;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 18, wy - 5, wx + 38, wy);
    ctx.stroke();
  }
  drawBoat(ctx, 108, 66, 1);
  drawBoat(ctx, 1150, 418, 0.7);
}

function drawBoat(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(16, 0); ctx.lineTo(12, 7); ctx.lineTo(3, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e33f2f';
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(8, -16); ctx.lineTo(18, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function islandOutline(track, factor) {
  const c = track.centroid;
  return track.points.map((p) => ({
    x: c.x + (p.x - c.x) * factor,
    y: c.y + (p.y - c.y) * factor,
  }));
}

function drawIsland(ctx, world) {
  const { track } = world;
  for (const [pts, fill] of [[islandOutline(track, 1.5), PALETTE.sand], [islandOutline(track, 1.28), PALETTE.grass]]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 40; i += 1) {
    const p = track.points[(i * 37) % track.points.length];
    ctx.beginPath();
    ctx.arc(p.x + ((i * 53) % 90) - 45, p.y + ((i * 29) % 70) - 35, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx, world) {
  const { track } = world;
  const pts = track.points;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = track.width + 6;
  trace(); ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.width;
  trace(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 18]);
  trace(); ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs at the lighthouse hairpin (outside edge).
  const hp = track.hairpin;
  for (let k = -6; k <= 6; k += 1) {
    const i = (hp + k + pts.length) % pts.length;
    const p = pts[i];
    const h = track.heading[i];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    ctx.strokeStyle = k % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * (track.width / 2 + 1), p.y + ny * (track.width / 2 + 1));
    ctx.lineTo(p.x + nx * (track.width / 2 + 8), p.y + ny * (track.width / 2 + 8));
    ctx.stroke();
  }
  // Start / finish: chequered line across the track at s = 0.
  const s0 = pointAtS(track, 0);
  const nx = Math.cos(s0.heading + Math.PI / 2);
  const ny = Math.sin(s0.heading + Math.PI / 2);
  for (let r = -3; r < 3; r += 1) {
    for (let cIdx = 0; cIdx < 2; cIdx += 1) {
      ctx.fillStyle = (r + cIdx) % 2 === 0 ? '#111111' : '#ffffff';
      const cxp = s0.x + nx * r * 14 + Math.cos(s0.heading) * cIdx * 7;
      const cyp = s0.y + ny * r * 14 + Math.sin(s0.heading) * cIdx * 7;
      ctx.save();
      ctx.translate(cxp, cyp);
      ctx.rotate(s0.heading);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  }
  // FINISH label on the inside of the track; the PIT label sits outside,
  // so the two never collide.
  text(ctx, 'FINISH', s0.x - nx * (track.width / 2 + 16), s0.y - ny * (track.width / 2 + 16), 11, '#ffffff', 'center', true);
  // Pit lane dashes beside the start straight.
  ctx.strokeStyle = 'rgba(255,201,60,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  const p0 = pointAtS(track, track.pitS0);
  const p1 = pointAtS(track, track.pitS1);
  ctx.moveTo(p0.x + Math.cos(p0.heading + Math.PI / 2) * (track.width / 2 + 12), p0.y + Math.sin(p0.heading + Math.PI / 2) * (track.width / 2 + 12));
  ctx.lineTo(p1.x + Math.cos(p1.heading + Math.PI / 2) * (track.width / 2 + 12), p1.y + Math.sin(p1.heading + Math.PI / 2) * (track.width / 2 + 12));
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTunnel(ctx, world) {
  const { track } = world;
  const a = pointAtS(track, track.tunnelS0 - 8);
  const b = pointAtS(track, track.tunnelS1 + 8);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  ctx.fillStyle = '#6f9e57';
  ctx.beginPath();
  ctx.ellipse(mx, my, 78, 66, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a8a48';
  ctx.beginPath();
  ctx.ellipse(mx, my - 12, 52, 40, 0.4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of [a, b]) {
    ctx.fillStyle = '#20262b';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.rock;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, 'CAPE TUNNEL', mx, my - 72, 11, '#ffffff', 'center', true);
}

function drawPier(ctx, world) {
  const { track } = world;
  const base = track.pierBase;
  const d = track.pierDir;
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(base.x + d.x * 10, base.y + d.y * 10);
  ctx.lineTo(base.x + d.x * 92, base.y + d.y * 92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 6; k += 1) {
    const x = base.x + d.x * (18 + k * 13);
    const y = base.y + d.y * (18 + k * 13);
    ctx.beginPath();
    ctx.moveTo(x - d.y * 8, y + d.x * 8);
    ctx.lineTo(x + d.y * 8, y - d.x * 8);
    ctx.stroke();
  }
  text(ctx, 'SALTWIND PIER', base.x + d.x * 108, base.y + d.y * 108, 10, '#ffffff', 'center', true);
}

function drawLighthouse(ctx, world) {
  const lh = world.track.lighthouse;
  ctx.fillStyle = '#9a938a';
  for (const [dx, dy, r] of [[-14, 10, 9], [12, 14, 11], [0, 18, 8]]) {
    ctx.beginPath();
    ctx.arc(lh.x + dx, lh.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 244, 170, 0.30)';
  ctx.beginPath();
  ctx.moveTo(lh.x, lh.y - 26);
  ctx.lineTo(lh.x + 150, lh.y - 78);
  ctx.lineTo(lh.x + 150, lh.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.lighthouse;
  ctx.fillRect(lh.x - 8, lh.y - 34, 16, 36);
  ctx.fillStyle = PALETTE.lighthouseRed;
  ctx.fillRect(lh.x - 8, lh.y - 26, 16, 6);
  ctx.fillRect(lh.x - 8, lh.y - 12, 16, 6);
  ctx.fillStyle = '#222222';
  ctx.fillRect(lh.x - 10, lh.y - 40, 20, 7);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(lh.x, lh.y - 36, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'LIGHTHOUSE', lh.x, lh.y + 34, 10, '#ffffff', 'center', true);
  // Pit label, drawn late so the town houses never cover it. Dark pill behind
  // the gold text — the pit lane sits on busy ground.
  const { track } = world;
  const p0 = pointAtS(track, track.pitS0);
  const plx = p0.x + Math.cos(p0.heading + Math.PI / 2) * (track.width / 2 + 26);
  const ply = p0.y + Math.sin(p0.heading + Math.PI / 2) * (track.width / 2 + 26);
  ctx.fillStyle = 'rgba(8, 28, 44, 0.8)';
  rr(ctx, plx - 52, ply - 10, 104, 16, 8);
  ctx.fill();
  text(ctx, 'PIT — press P', plx, ply + 2, 10, PALETTE.gold, 'center', true);
}

function drawTown(ctx, world) {
  const { track } = world;
  const p = pointAtS(track, track.length * 0.32);
  const c = track.centroid;
  const len = Math.hypot(c.x - p.x, c.y - p.y) || 1;
  const dx = (c.x - p.x) / len;
  const dy = (c.y - p.y) / len;
  const bx = p.x + dx * 150;
  const by = p.y + dy * 130;
  for (let i = 0; i < 7; i += 1) {
    const hx = bx + ((i % 4) - 1.5) * 26;
    const hy = by + Math.floor(i / 4) * 24;
    ctx.fillStyle = PALETTE.townWall;
    ctx.fillRect(hx - 9, hy - 8, 18, 14);
    ctx.fillStyle = PALETTE.townRoof;
    ctx.beginPath();
    ctx.moveTo(hx - 11, hy - 8); ctx.lineTo(hx, hy - 18); ctx.lineTo(hx + 11, hy - 8);
    ctx.closePath();
    ctx.fill();
  }
  text(ctx, 'SALTWIND TOWN', bx, by + 52, 10, PALETTE.ink, 'center', true);
}

function drawGates(ctx, world) {
  if (world.contract.gates === 0) return;
  const player = world.cars[0];
  for (let g = 0; g < world.track.gates.length; g += 1) {
    const s = world.track.gates[g];
    if (g < player.gatesPassed) continue;
    const p = pointAtS(world.track, s);
    const nx = Math.cos(p.heading + Math.PI / 2);
    const ny = Math.sin(p.heading + Math.PI / 2);
    ctx.strokeStyle = g === player.gatesPassed ? PALETTE.gold : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x - nx * 40, p.y - ny * 40);
    ctx.lineTo(p.x + nx * 40, p.y + ny * 40);
    ctx.stroke();
    text(ctx, `GATE ${g + 1}`, p.x, p.y - 48, 11, PALETTE.gold, 'center', true);
  }
}

function drawSkids(ctx, world) {
  ctx.strokeStyle = 'rgba(20,20,20,0.4)';
  ctx.lineWidth = 3;
  for (const car of world.cars) {
    for (let i = 1; i < car.skid.length; i += 1) {
      const a = car.skid[i - 1];
      const b = car.skid[i];
      ctx.globalAlpha = Math.max(0, b.a);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 15, 8, car.heading, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.heading + (car.drifting ? 0.35 : 0));
  ctx.fillStyle = car.color;
  rr(ctx, -14, -8, 28, 16, 5);
  ctx.fill();
  if (isPlayer) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    rr(ctx, -14, -8, 28, 16, 5);
    ctx.stroke();
  }
  ctx.fillStyle = '#bfe6f5';
  ctx.fillRect(2, -6, 6, 12);
  ctx.fillStyle = '#10202e';
  ctx.fillRect(-11, -6, 4, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-14, -2, 28, 4);
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(12, -6, 2, 3);
  ctx.fillRect(12, 3, 2, 3);
  if (car.boostTimer > 0) {
    ctx.fillStyle = '#ff9a1f';
    ctx.beginPath();
    ctx.moveTo(-14, -5); ctx.lineTo(-24, 0); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  text(ctx, car.name, car.x, car.y - 18, 10, '#ffffff', 'center', true);
  if (car.pitting) text(ctx, 'PIT 4.0s', car.x, car.y + 26, 10, PALETTE.gold, 'center', true);
  if (car.drafting && isPlayer) text(ctx, 'DRAFTING +8 km/h', car.x, car.y + 26, 10, PALETTE.gold, 'center', true);
}

function drawRain(ctx, world) {
  if (!world.rain) return;
  ctx.strokeStyle = 'rgba(200,225,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i += 1) {
    const x = ((i * 211 + world.clock * 340) % 1300) - 10;
    const y = ((i * 137 + world.clock * 520) % 500) - 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 14);
    ctx.stroke();
  }
  text(ctx, 'WET — GRIP -18%', W / 2, 66, 12, '#bfe6f5', 'center', true);
}

export function drawScene(ctx, world, view) {
  ctx.save();
  if (view === 'follow') {
    const player = world.cars[0];
    const zoom = 1.55;
    const lookX = player.x + Math.cos(player.heading) * 46;
    const lookY = player.y + Math.sin(player.heading) * 46;
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-lookX, -lookY);
  } else if (view === 'title') {
    // Title vista: the island sits on the right, text panels on the left.
    const c = world.track.centroid;
    ctx.translate(880, 250);
    ctx.scale(1.3, 1.3);
    ctx.translate(-c.x, -c.y);
  } else {
    // Vista for complete / game-over: zoomed so the circuit's edges peek
    // around the centred panel instead of drowning in sea.
    const c = world.track.centroid;
    ctx.translate(W / 2, H / 2);
    ctx.scale(1.3, 1.3);
    ctx.translate(-c.x, -c.y);
  }
  drawSea(ctx);
  drawIsland(ctx, world);
  drawTrack(ctx, world);
  drawTunnel(ctx, world);
  drawPier(ctx, world);
  drawTown(ctx, world);
  drawLighthouse(ctx, world);
  drawGates(ctx, world);
  drawSkids(ctx, world);
  for (const car of world.cars) drawCar(ctx, car, car.isPlayer);
  ctx.restore();
  if (world.rain) drawRain(ctx, world);
}
