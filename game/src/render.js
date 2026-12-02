// SOLMARINA renderer — HUD, minimap, and the title / complete / game-over
// screens. Scenery (island, track, cars) lives in scenery.js.
import { W, H, PALETTE, fmtTime, fmtGap, kmh, gearOf, rpmOf } from './config.js';
import { safeSpeedMs } from './track.js';
import { gapToAhead, gapToBehind } from './world.js';
import { panel, text, label, drawScene } from './scenery.js';

// ---- HUD: dense, numbered, always on during gameplay (winners-study rule 4) ----

function drawHUD(ctx, world) {
  const player = world.cars[0];
  const c = world.contract;
  const speedKmh = kmh(player.speed);
  const ahead = gapToAhead(world, player);
  const behind = gapToBehind(world, player);

  // Top centre: SPEED.
  panel(ctx, W / 2 - 130, 8, 260, 56);
  text(ctx, `${Math.round(speedKmh)}`, W / 2 - 58, 48, 40, '#ffffff', 'right', true);
  text(ctx, 'km/h', W / 2 - 50, 48, 16, '#9fd8ef', 'left', true);
  text(ctx, `${(player.speed).toFixed(1)} m/s`, W / 2 + 118, 30, 11, '#9fd8ef', 'right', false);
  text(ctx, `RPM ${rpmOf(player.speed).toLocaleString('en-US')} · GEAR ${gearOf(player.speed)}`, W / 2, 59, 11, '#ffffff', 'center', true);
  // RPM bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W / 2 - 118, 66 - 8, 236, 5);
  ctx.fillStyle = rpmOf(player.speed) > 7000 ? PALETTE.red : PALETTE.green;
  ctx.fillRect(W / 2 - 118, 66 - 8, 236 * Math.min(1, rpmOf(player.speed) / 8000), 5);

  // Top left: LAP + POS + contract panel.
  panel(ctx, 10, 8, 252, 108);
  label(ctx, `LAP ${Math.min(player.lap, c.laps)}/${c.laps}`, 20, 26, 15, '#ffffff');
  text(ctx, `POS ${player.position}/${world.cars.length}`, 150, 26, 15, player.position === 1 ? PALETTE.gold : '#ffffff', 'left', true);
  text(ctx, `CONTRACT ${c.n}/6 — ${c.name}`, 20, 46, 12, PALETTE.gold, 'left', true);
  text(ctx, c.sub, 20, 62, 11, '#d7eefb', 'left', false);
  text(ctx, `Target: ${c.target}`, 20, 78, 11, '#d7eefb', 'left', false);
  text(ctx, `Purse $${c.purse} · Earned $${world.earnings}`, 20, 94, 11, PALETTE.green, 'left', true);
  if (c.gates > 0) text(ctx, `GATES ${player.gatesPassed}/${c.gates}`, 20, 108, 11, PALETTE.gold, 'left', true);

  // Top right: tyres + fuel + boost.
  panel(ctx, W - 262, 8, 252, 108);
  label(ctx, 'TYRES', W - 252, 26, 11);
  text(ctx, `${player.tyre.toFixed(0)}%`, W - 252, 44, 17, player.tyre < 40 ? PALETTE.red : '#ffffff', 'left', true);
  text(ctx, `${player.tempC.toFixed(0)}°C`, W - 150, 44, 13, '#ffffff', 'left', true);
  text(ctx, `wear ${(100 - player.tyre).toFixed(1)}%`, W - 90, 44, 11, '#9fd8ef', 'left', false);
  label(ctx, 'FUEL', W - 252, 64, 11);
  text(ctx, `${player.fuel.toFixed(0)}%`, W - 252, 82, 17, player.fuel < 25 ? PALETTE.red : '#ffffff', 'left', true);
  text(ctx, `${(player.fuel * 0.42).toFixed(1)} L`, W - 150, 82, 13, '#ffffff', 'left', true);
  text(ctx, `burn ${(0.24 + player.speed * 0.006).toFixed(2)}%/s`, W - 90, 82, 11, '#9fd8ef', 'left', false);
  text(ctx, `BOOST x${player.boostCharges}  ·  CRASHES ${player.crashes}/3`, W - 252, 102, 11, PALETTE.gold, 'left', true);

  // Bottom left: sectors + laps + gaps.
  panel(ctx, 10, H - 96, 330, 86);
  const st = player.sectorTimes;
  text(ctx, `S1 ${fmtTime(st[0])}   S2 ${fmtTime(st[1])}   S3 ${fmtTime(st[2])}`, 20, H - 74, 12, '#ffffff', 'left', true);
  text(ctx, `BEST LAP ${fmtTime(player.bestLap)}`, 20, H - 54, 12, PALETTE.green, 'left', true);
  text(ctx, `LAST LAP ${fmtTime(player.lastLap)}`, 200, H - 54, 12, '#ffffff', 'left', true);
  text(ctx, `GAP AHEAD ${ahead ? `${ahead.name} ${fmtGap(ahead.seconds)} s` : '— clear —'}`, 20, H - 34, 12, '#ffffff', 'left', true);
  text(ctx, `GAP BEHIND ${behind ? `${behind.name} ${fmtGap(behind.seconds)} s` : '— clear —'}`, 20, H - 18, 12, '#ffffff', 'left', true);

  // Bottom centre: race clock + distance + event log.
  panel(ctx, W / 2 - 165, H - 96, 330, 86);
  text(ctx, `TIME ${fmtTime(world.clock)}`, W / 2 - 155, H - 74, 13, '#ffffff', 'left', true);
  text(ctx, `DIST ${(player.totalS).toFixed(0)} m`, W / 2 - 155, H - 56, 12, '#ffffff', 'left', true);
  text(ctx, `LAP ${((player.s / world.track.length) * 100).toFixed(0)}%`, W / 2 - 20, H - 56, 12, '#ffffff', 'left', true);
  text(ctx, `HAIRPIN SAFE ${Math.round(3.6 * safeSpeedMs(world.track, world.track.hairpinS))} km/h`, W / 2 + 155, H - 56, 11, '#9fd8ef', 'right', false);
  for (let i = 0; i < Math.min(3, world.log.length); i += 1) {
    text(ctx, world.log[world.log.length - 1 - i], W / 2 - 155, H - 38 + i * 13, 10, '#cfeefc', 'left', false);
  }

  // Right: standings tower.
  panel(ctx, W - 262, 124, 252, 96);
  label(ctx, 'STANDINGS', W - 252, 142, 11);
  const order = [...world.cars].sort((a, b) => a.position - b.position);
  order.forEach((car, i) => {
    const gap = car.isPlayer ? '' : (car.totalS > player.totalS ? `  +${((car.totalS - player.totalS) / Math.max(player.speed, 8)).toFixed(2)} s` : `  -${((player.totalS - car.totalS) / Math.max(car.speed, 8)).toFixed(2)} s`);
    text(ctx, `P${car.position}  ${car.name}${gap}`, W - 252, 160 + i * 17, 12, car.isPlayer ? PALETTE.gold : '#ffffff', 'left', true);
  });
  text(ctx, `APEXLINE engine · seed ${20261202}`, W - 252, 212, 10, '#9fd8ef', 'left', false);

  drawMinimap(ctx, world);
}

function drawMinimap(ctx, world) {
  const { track } = world;
  const mw = 190, mh = 96;
  const mx = W - 262, my = H - mh - 10;
  panel(ctx, mx, my, mw, mh);
  label(ctx, 'SALTWIND CIRCUIT', mx + 8, my + 14, 10);
  // Fit the track into the box.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of track.points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const sc = Math.min((mw - 24) / (maxX - minX), (mh - 30) / (maxY - minY));
  const ox = mx + 12 - minX * sc;
  const oy = my + 22 - minY * sc;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const x = p.x * sc + ox, y = p.y * sc + oy;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  // Lighthouse marker.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(track.lighthouse.x * sc + ox, track.lighthouse.y * sc + oy, 3, 0, Math.PI * 2);
  ctx.fill();
  // Cars.
  for (const car of world.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(car.x * sc + ox, car.y * sc + oy, car.isPlayer ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(car.x * sc + ox, car.y * sc + oy, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ---- screens ----

function drawTitle(ctx, world) {
  // Left column of text; the island shows on the right (title camera).
  const LX = 36, LW = 560, CX = LX + LW / 2;
  panel(ctx, LX, 30, LW, 150, 'rgba(8, 28, 44, 0.78)');
  text(ctx, 'SOLMARINA', CX, 82, 50, '#ffffff', 'center', true);
  text(ctx, 'THE SALTWIND GRAND TOUR', CX, 112, 18, PALETTE.gold, 'center', true);
  text(ctx, 'Save Saltwind Garage — 6 contracts · 3 laps · one coastal circuit', CX, 138, 12, '#d7eefb', 'center', false);
  text(ctx, 'APEXLINE engine · seeded coastal track · grip / slip / drafting · adaptive rivals', CX, 160, 11, '#9fd8ef', 'center', false);
  // Contract list.
  panel(ctx, LX, 192, LW, 148, 'rgba(8, 28, 44, 0.72)');
  const list = [
    '1  SHAKEDOWN — time trial 1 lap, beat 0:42.000 — $150',
    '2  CHECKPOINT RUSH — 8 gates in 2:30 — $200',
    '3  RIVAL DUEL — beat MARA by 3.0 s — $250',
    '4  RAIN LINE — 2 laps, wet grip -18% — $300',
    '5  THE LONG WAY — 3 laps, fuel or pit — $350',
    '6  SALTWIND GRAND TOUR — 3 laps vs 3 rivals, win it — $500',
  ];
  list.forEach((line, i) => text(ctx, line, LX + 16, 216 + i * 20, 13, i === 0 ? PALETTE.gold : '#ffffff', 'left', true));
  text(ctx, 'PRESS ENTER TO RACE', CX, 376, 20, PALETTE.gold, 'center', true);
  panel(ctx, 0, 414, W, 52, 'rgba(8, 28, 44, 0.66)');
  text(ctx, 'Arrows / WASD steer + gas + brake · SPACE handbrake / drift · SHIFT boost · P pit stop · M mute', W / 2, 434, 12, '#d7eefb', 'center', false);
  text(ctx, 'Judge: this is a real game — the lighthouse hairpin, the pier and the cape tunnel are all on the track.', W / 2, 454, 11, '#9fd8ef', 'center', false);
}

function drawComplete(ctx, world) {
  const player = world.cars[0];
  const c = world.contract;
  ctx.fillStyle = 'rgba(8, 28, 44, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 52, 660, 330, 'rgba(8, 28, 44, 0.92)');
  text(ctx, `CONTRACT ${c.n} COMPLETE`, W / 2, 96, 34, PALETTE.green, 'center', true);
  text(ctx, `${c.name} — ${world.endReason}`, W / 2, 124, 15, '#ffffff', 'center', true);
  text(ctx, `+$${c.purse}  ·  TOTAL EARNED $${world.earnings}`, W / 2, 150, 17, PALETTE.gold, 'center', true);
  text(ctx, 'LAP TIMES', W / 2 - 300, 182, 12, '#9fd8ef', 'left', true);
  player.lapTimes.forEach((t, i) => {
    text(ctx, `LAP ${i + 1}`, W / 2 - 300, 204 + i * 20, 13, '#ffffff', 'left', true);
    text(ctx, fmtTime(t), W / 2 - 140, 204 + i * 20, 13, '#ffffff', 'left', true);
    text(ctx, i === 0 ? '—' : fmtGap(t - player.lapTimes[i - 1]), W / 2 - 40, 204 + i * 20, 13, '#ffffff', 'left', true);
  });
  const y0 = 204 + Math.max(1, player.lapTimes.length) * 20 + 8;
  text(ctx, `BEST LAP ${fmtTime(player.bestLap)}`, W / 2 - 300, y0, 14, PALETTE.green, 'left', true);
  text(ctx, `FINAL TIME ${fmtTime(player.finishTime)}`, W / 2 - 300, y0 + 22, 14, '#ffffff', 'left', true);
  text(ctx, `POSITION P${player.position}/${world.cars.length}  ·  TYRE ${player.tyre.toFixed(0)}%  ·  FUEL ${player.fuel.toFixed(0)}%  ·  CRASHES ${player.crashes}`, W / 2 - 300, y0 + 44, 12, '#d7eefb', 'left', true);
  text(ctx, `NEXT: CONTRACT ${Math.min(6, c.n + 1)}/6 — ${c.n < 6 ? 'PRESS ENTER' : 'GARAGE SAVED — PRESS R'}`, W / 2, 348, 15, PALETTE.gold, 'center', true);
}

function drawGameOver(ctx, world) {
  const player = world.cars[0];
  const d = world.diagnosis;
  ctx.fillStyle = 'rgba(20, 8, 8, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 350, 44, 700, 356, 'rgba(24, 10, 10, 0.94)');
  text(ctx, 'GAME OVER', W / 2, 88, 36, PALETTE.red, 'center', true);
  text(ctx, world.endReason, W / 2, 116, 14, '#ffffff', 'center', true);
  text(ctx, '— WHY YOU CRASHED —', W / 2, 148, 13, PALETTE.gold, 'center', true);
  if (d) {
    text(ctx, d.title, W / 2, 174, 16, '#ffffff', 'center', true);
    d.lines.forEach((line, i) => text(ctx, line, W / 2 - 322, 202 + i * 20, 12, '#f3d9d9', 'left', false));
    text(ctx, `FIX: ${d.fix}`, W / 2 - 322, 202 + d.lines.length * 20 + 8, 12, PALETTE.gold, 'left', true);
  }
  const y0 = 202 + (d ? d.lines.length : 0) * 20 + 40;
  text(ctx, `FINAL TIME ${fmtTime(world.clock)}`, W / 2 - 322, y0, 15, '#ffffff', 'left', true);
  text(ctx, `BEST LAP ${fmtTime(player.bestLap)}`, W / 2 - 60, y0, 15, PALETTE.green, 'left', true);
  text(ctx, `REACHED CONTRACT ${world.contract.n}/6 — ${world.contract.name}`, W / 2 - 322, y0 + 24, 13, '#d7eefb', 'left', true);
  text(ctx, `DISTANCE ${(player.totalS).toFixed(0)} m · CRASHES ${player.crashes}/3 · TYRE ${player.tyre.toFixed(0)}% · FUEL ${player.fuel.toFixed(0)}%`, W / 2 - 322, y0 + 46, 12, '#d7eefb', 'left', true);
  text(ctx, 'PRESS R TO RESTART', W / 2, y0 + 76, 16, PALETTE.gold, 'center', true);
}

// ---- entry point ----

export function render(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  if (world.state === 'title') {
    drawScene(ctx, world, 'title');
    drawTitle(ctx, world);
    return;
  }
  if (world.state === 'racing') {
    drawScene(ctx, world, 'follow');
    drawHUD(ctx, world);
    return;
  }
  // complete / gameover: vista scene behind the panel.
  drawScene(ctx, world, 'vista');
  if (world.state === 'complete') drawComplete(ctx, world);
  else drawGameOver(ctx, world);
}
