// APEXLINE world: car physics (grip/slip/drafting), adaptive rival AI, the six
// Saltwind Garage contracts, pit stops, fuel + tyre wear, sectors and laps.
// Pure logic — no DOM, no canvas — so node can simulate it for tests.
import { CONTRACTS, RIVALS, PLAYER_COLOR, PLAYER_NAME, LAP_PAR_SECONDS, DT } from './config.js';
import { buildTrack, pointAtS, nearestS, safeSpeedMs } from './track.js';
import { mulberry32 } from './random.js';

export const SEED = 20261202;
const MAX_SPEED = 46; // m/s ≈ 166 km/h
const MAX_SPEED_WET = 41;

export function createWorld(contractIndex = 0) {
  const track = buildTrack(SEED);
  const contract = CONTRACTS[contractIndex];
  const world = {
    track, contract, contractIndex,
    state: 'title', // title | racing | complete | gameover
    clock: 0, // race clock, seconds
    cars: [],
    log: [],
    earnings: 0,
    win: false,
    endReason: '',
    diagnosis: null,
    bestLapEver: null,
    rng: mulberry32(SEED + contractIndex * 7919),
    rain: contract.rain,
    gatesTotal: contract.gates,
  };
  resetGrid(world);
  return world;
}

function resetGrid(world) {
  const { track, contract } = world;
  const cars = [];
  const gridS = [0, -14, -28, -42]; // staggered start, metres behind the line
  const gridLat = [0, -16, 16, -8];
  // Player first.
  cars.push(makeCar(PLAYER_NAME, PLAYER_COLOR, true, track, gridS[0], gridLat[0]));
  for (let i = 0; i < contract.rivals; i += 1) {
    const r = RIVALS[i];
    cars.push(makeCar(r.name, r.color, false, track, gridS[i + 1], gridLat[i + 1], r.skill, r.lateral));
  }
  world.cars = cars;
  world.clock = 0;
  world.log = [`GREEN LIGHT — ${contract.name}`, `Target: ${contract.target}`];
}

function makeCar(name, color, isPlayer, track, sBehind, lat, skill = 1, lateral = 0) {
  const s = ((track.length + sBehind) % track.length);
  const p = pointAtS(track, s);
  const nx = p.x + Math.cos(p.heading + Math.PI / 2) * lat;
  const ny = p.y + Math.sin(p.heading + Math.PI / 2) * lat;
  return {
    name, color, isPlayer, skill, lateral,
    x: nx, y: ny, heading: p.heading, speed: 0,
    s, prevS: s, prevIndex: p.index, lap: 1, totalS: sBehind, // totalS grows from the line
    timingStarted: isPlayer, // the player starts ON the line; rivals start behind it
    tyre: 100, fuel: 100, tempC: 64,
    boostCharges: 2, boostTimer: 0,
    crashes: 0, crashLog: [],
    sector: 0, sectorStart: 0, sectorTimes: [null, null, null],
    lapStart: 0, lapTimes: [], bestLap: null, lastLap: null,
    finished: false, finishTime: null, position: 1,
    gatesPassed: 0, pitTimer: 0, pitting: false,
    offTrack: false, drafting: false, drifting: false,
    skid: [], // recent skid-mark points
    mistake: 0, // AI human-error timer
  };
}

export function log(world, msg) {
  world.log.push(`${fmtClock(world.clock)}  ${msg}`);
  if (world.log.length > 6) world.log.shift();
}

function fmtClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export function startContract(world, index) {
  world.contractIndex = index;
  world.contract = CONTRACTS[index];
  world.rain = world.contract.rain;
  world.gatesTotal = world.contract.gates;
  world.state = 'racing';
  world.win = false;
  world.endReason = '';
  world.diagnosis = null;
  world.bestLapEver = null;
  resetGrid(world);
}

// One physics step. `input` is the player's control for this step.
export function step(world, input) {
  if (world.state !== 'racing') return;
  world.clock += DT;
  const L = world.track.length;
  for (const car of world.cars) {
    if (car.finished) continue;
    const ctl = car.isPlayer ? input : aiInput(world, car);
    stepCar(world, car, ctl);
  }
  updatePositions(world);
  checkGates(world);
  checkFinish(world);
  checkGameOver(world);
}

function stepCar(world, car, ctl) {
  const { track } = world;
  const L = track.length;
  if (car.pitTimer > 0) {
    car.pitTimer -= DT;
    car.speed = 0;
    if (car.pitTimer <= 0) {
      car.fuel = 100; car.tyre = 100; car.pitting = false;
      log(world, `${car.name} PIT DONE — fuel 100% · tyres 100%`);
    }
    return;
  }
  const gripBase = (0.55 + 0.45 * (car.tyre / 100)) * (world.rain ? 0.82 : 1);
  const near = nearestS(track, car.x, car.y, car.prevIndex);
  car.offTrack = near.dist > track.width / 2;
  const grip = car.offTrack ? gripBase * 0.45 : gripBase;

  // Steering is grip-limited: max turn rate = lateral grip / speed, so a car
  // that enters a corner too fast understeers wide instead of gripping.
  // (Matches safeSpeedMs: v = sqrt(9.5 * R).)
  const latAcc = 9.5 * grip;
  const wMax = Math.min(2.5, latAcc / Math.max(car.speed, 6)) * Math.min(1, car.speed / 8);
  const handbrake = ctl.handbrake ? 1.6 : 1;
  car.heading += ctl.steer * wMax * handbrake * DT;
  car.drifting = !!ctl.handbrake && car.speed > 12;

  // Drafting: tucked behind a car ahead, within one car length sideways.
  car.drafting = false;
  for (const other of world.cars) {
    if (other === car || other.finished) continue;
    const ds = other.totalS - car.totalS;
    if (ds > 2 && ds < 26 && Math.abs(near.lat) < 14) { car.drafting = true; break; }
  }
  const draftAccel = car.drafting ? 5 : 0;
  const boostAccel = car.boostTimer > 0 ? 9 : 0;
  if (car.boostTimer > 0) car.boostTimer -= DT;

  const maxSpd = (world.rain ? MAX_SPEED_WET : MAX_SPEED) * (0.72 + 0.28 * grip) + (car.boostTimer > 0 ? 6 : 0);
  if (ctl.throttle && car.fuel > 0) car.speed += (13 + draftAccel + boostAccel) * DT * (car.offTrack ? 0.45 : 1);
  if (ctl.brake) car.speed -= 27 * DT;
  // Drag + rolling resistance; fuel starvation crawls.
  car.speed -= car.speed * 0.10 * DT;
  if (car.fuel <= 0) car.speed = Math.min(car.speed, 6);
  car.speed = Math.max(0, Math.min(car.speed, maxSpd));
  if (car.drifting) car.speed -= car.speed * 0.25 * DT;

  car.x += Math.cos(car.heading) * car.speed * DT;
  car.y += Math.sin(car.heading) * car.speed * DT;

  // Skid marks while drifting or hard cornering.
  if ((car.drifting || Math.abs(ctl.steer) > 0.85) && car.speed > 14) {
    car.skid.push({ x: car.x, y: car.y, a: 0.5 });
    if (car.skid.length > 90) car.skid.shift();
  }
  for (const m of car.skid) m.a -= 0.002;

  // Progress along the track (windowed tracker — never snaps across the loop).
  const n2 = nearestS(track, car.x, car.y, car.prevIndex);
  car.prevIndex = n2.index;
  car.prevS = car.s;
  car.s = n2.s;
  let dS = car.s - car.prevS;
  if (dS < -L / 2) dS += L; // crossed the line
  if (dS > L / 2) dS -= L;
  car.totalS += Math.max(0, dS);
  if (car.s < car.prevS - L / 2) {
    // Crossed the start/finish line.
    if (!car.timingStarted) {
      // A grid car behind the line: timing starts here, lap 1 begins.
      car.timingStarted = true;
      car.lapStart = world.clock;
      car.sectorStart = world.clock;
    } else {
      // A timed lap is complete.
      const lapTime = world.clock - car.lapStart;
      car.lapStart = world.clock;
      car.lastLap = lapTime;
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap = car.lapTimes.length + 1;
      car.boostCharges = 2;
      car.sector = 0;
      car.sectorTimes = [null, null, null];
      car.sectorStart = world.clock;
      if (car.isPlayer) log(world, `${car.name} LAP ${car.lapTimes.length} — ${lapTime.toFixed(3)} s`);
    }
  }
  // Sectors: 3 per lap.
  const sectorNow = Math.floor((car.s / L) * 3);
  if (sectorNow !== car.sector) {
    car.sectorTimes[car.sector] = world.clock - car.sectorStart;
    car.sectorStart = world.clock;
    car.sector = sectorNow;
  }

  // Tyre wear + temperature.
  let wear = 0.05 + car.speed * 0.002;
  if (car.drifting) wear += 0.55;
  if (car.offTrack) wear += 0.35;
  car.tyre = Math.max(0, car.tyre - wear * DT);
  car.tempC = Math.min(118, 62 + car.speed * 0.85 + (100 - car.tyre) * 0.22 + (car.drifting ? 9 : 0));
  // Fuel burn.
  if (ctl.throttle) car.fuel = Math.max(0, car.fuel - (0.24 + car.speed * 0.006) * DT);

  // Barrier: run-off then wall. A fast hit is a crash. Running wide at speed
  // for more than 0.6 s is also a crash (lost control into the barrier).
  const half = track.width / 2 + 30;
  car.offTime = car.offTrack ? (car.offTime || 0) + DT : 0;
  if (n2.dist > half || (car.offTrack && car.offTime > 0.6 && car.speed > 30)) {
    const impactKmh = car.speed * 3.6;
    const safeKmh = safeSpeedMs(track, car.s) * 3.6;
    car.crashes += 1;
    const entry = { at: turnName(world, car.s), impactKmh, safeKmh, s: car.s };
    car.crashLog.push(entry);
    if (car.isPlayer) {
      log(world, `CRASH ${car.crashes}/3 — ${entry.at} at ${impactKmh.toFixed(0)} km/h (safe ${safeKmh.toFixed(0)})`);
    }
    // Reset onto the centreline, stopped.
    const p = pointAtS(track, car.s);
    car.x = p.x; car.y = p.y; car.heading = p.heading; car.speed = 0;
    car.prevIndex = p.index;
    car.offTime = 0;
  } else if (car.offTrack && car.speed > 4) {
    car.speed -= car.speed * 0.5 * DT;
  }

  // Pit entry: P in the pit zone.
  if (ctl.pit && car.isPlayer && !car.pitting) {
    const inPit = (car.s >= track.pitS0 && car.s <= track.pitS1) || car.s < 4;
    if (inPit && car.speed < 20) {
      car.pitting = true; car.pitTimer = 4; car.speed = 0;
      log(world, 'PIT STOP — 4.0 s · fuel + tyres');
    }
  }
  // Boost: Shift, 2 charges per lap.
  if (ctl.boost && car.isPlayer && car.boostCharges > 0 && car.boostTimer <= 0) {
    car.boostCharges -= 1;
    car.boostTimer = 1.5;
    log(world, `BOOST — ${car.boostCharges} left this lap`);
  }
}

function turnName(world, s) {
  const L = world.track.length;
  const frac = s / L;
  if (Math.abs(frac - world.track.hairpinS / L) < 0.06) return 'LIGHTHOUSE HAIRPIN';
  if (s > world.track.tunnelS0 && s < world.track.tunnelS1) return 'CAPE TUNNEL';
  if (Math.abs(s - world.track.pierS) < L * 0.04) return 'PIER SWEEP';
  return `T${1 + Math.floor(frac * 12)}`;
}

// Rival AI: follow the racing line with a skill-scaled target speed and
// seeded human mistakes (a late brake now and then).
export function aiInput(world, car) {
  const { track } = world;
  const look = 16 + car.speed * 0.85;
  const target = pointAtS(track, car.s + look);
  const lat = car.lateral + (car.mistake > 0 ? 22 * Math.sin(world.clock * 2 + car.totalS) : 0);
  const tx = target.x + Math.cos(target.heading + Math.PI / 2) * lat;
  const ty = target.y + Math.sin(target.heading + Math.PI / 2) * lat;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let dh = want - car.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, dh * 1.9));
  // 0.92 margin under the grip limit so the AI holds its line.
  const safe = safeSpeedMs(track, car.s + 30) * car.skill * (world.rain ? 0.92 : 1) * 0.92;
  const throttle = car.speed < safe;
  const brake = car.speed > safe * 1.08;
  // Seeded mistake: every ~25 s of racing, one rival brakes 0.4 s late.
  if (world.rng() < 0.0009 && car.mistake <= 0) car.mistake = 1.2;
  if (car.mistake > 0) car.mistake -= DT;
  return { steer, throttle, brake, handbrake: false, boost: false, pit: false };
}

// Good autopilot for the player (used by the shot stager): brake for corners,
// hold the racing line, never handbrake.
export function autopilotInput(world, car, reckless = false, pace = 1) {
  const { track } = world;
  const look = 16 + car.speed * 0.9;
  const target = pointAtS(track, car.s + look);
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  let dh = want - car.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, dh * 2.0));
  // 0.92 margin under the grip limit so the pilot holds its line.
  const safe = reckless ? 999 : safeSpeedMs(track, car.s + 30) * pace * 0.92;
  return {
    steer,
    throttle: car.speed < safe,
    brake: !reckless && car.speed > safe * 1.06,
    handbrake: false,
    boost: false,
    pit: false,
  };
}

function updatePositions(world) {
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalS - a.totalS;
  });
  order.forEach((car, i) => { car.position = i + 1; });
}

function checkGates(world) {
  if (world.contract.gates === 0) return;
  const player = world.cars[0];
  for (const g of world.track.gates) {
    if (player.prevS < g && player.s >= g && player.gatesPassed < 8) {
      player.gatesPassed += 1;
      log(world, `GATE ${player.gatesPassed}/8 — +$25`);
    }
  }
}

function checkFinish(world) {
  const L = world.track.length;
  for (const car of world.cars) {
    if (!car.finished && car.lapTimes.length >= world.contract.laps) {
      car.finished = true;
      car.finishTime = world.clock;
      if (car.isPlayer) log(world, `${car.name} FINISH — ${car.finishTime.toFixed(3)} s`);
    }
  }
  const player = world.cars[0];
  if (player.finished && world.state === 'racing') {
    // Everyone else gets a finish time if they are close; else they keep racing virtually.
    const rivalsDone = world.cars.slice(1).every((c) => c.finished || c.totalS > player.totalS - 400);
    if (rivalsDone || world.cars.slice(1).every((c) => c.finished)) return finishContract(world);
    // Wait until rivals finish or fall 400 m behind, then settle.
    if (world.clock - player.finishTime > 12) return finishContract(world);
  }
}

function finishContract(world) {
  const player = world.cars[0];
  const c = world.contract;
  let win = false;
  let why = '';
  if (c.n === 1) {
    win = (player.bestLap ?? 999) <= LAP_PAR_SECONDS;
    why = win ? `Best lap ${player.bestLap.toFixed(3)} s beats 0:42.000` : `Best lap ${player.bestLap?.toFixed(3) ?? '--'} s misses 0:42.000`;
  } else if (c.n === 2) {
    win = player.gatesPassed >= 8 && world.clock <= 150;
    why = win ? `All 8 gates cleared in ${world.clock.toFixed(1)} s` : `${player.gatesPassed}/8 gates in ${world.clock.toFixed(1)} s`;
  } else if (c.n === 3) {
    const mara = world.cars.find((x) => x.name === 'MARA');
    // If MARA has not crossed the line yet, measure the gap in metres → seconds.
    const gap = mara.finishTime !== null && mara.finishTime !== undefined
      ? mara.finishTime - player.finishTime
      : (player.totalS - mara.totalS) / Math.max(mara.speed, 8);
    win = gap >= 3;
    why = win ? `Beat MARA by ${gap.toFixed(2)} s` : `Only ${gap.toFixed(2)} s clear of MARA — need 3.00 s`;
  } else if (c.n === 4 || c.n === 6) {
    win = player.position === 1;
    why = win ? `P1 — ${c.n === 4 ? 'wet line mastered' : 'Grand Tour won'}` : `Finished P${player.position} — need P1`;
  } else {
    win = true; // Contract 5: finish the distance with fuel managed.
    why = `3 laps done — fuel ${player.fuel.toFixed(0)}% left`;
  }
  world.win = win;
  world.endReason = why;
  if (win) {
    world.earnings += c.purse;
    world.state = 'complete';
    log(world, `CONTRACT ${c.n} COMPLETE — +$${c.purse}`);
  } else {
    world.state = 'gameover';
    world.diagnosis = diagnosisFor(world, 'target');
  }
}

function checkGameOver(world) {
  if (world.state !== 'racing') return;
  const player = world.cars[0];
  if (player.crashes >= 3) {
    world.state = 'gameover';
    world.endReason = '3 crashes — the car is done';
    world.diagnosis = diagnosisFor(world, 'crash');
    log(world, 'GAME OVER — 3 crashes');
  } else if (player.fuel <= 0 && player.speed < 1 && !player.pitting) {
    world.state = 'gameover';
    world.endReason = 'Out of fuel — stranded on the coast road';
    world.diagnosis = diagnosisFor(world, 'fuel');
    log(world, 'GAME OVER — fuel empty');
  }
}

function diagnosisFor(world, kind) {
  const player = world.cars[0];
  const last = player.crashLog[player.crashLog.length - 1];
  if (kind === 'fuel') {
    return {
      title: 'OUT OF FUEL',
      lines: [
        `Fuel hit 0% at ${fmtClock(world.clock)} — ${player.totalS.toFixed(0)} m into the race.`,
        `Burn rate ${(0.24 + 24 * 0.006).toFixed(2)}%/s at full throttle — 3 laps need a pit stop.`,
        `FIX: press P in the pit lane (before the start line) — 4.0 s, fuel + tyres to 100%.`,
      ],
      fix: 'Pit on lap 2, or lift off on the straights to save 12% a lap.',
    };
  }
  if (kind === 'target') {
    return {
      title: 'TARGET MISSED',
      lines: [
        `${world.endReason}.`,
        `Best lap ${player.bestLap?.toFixed(3) ?? '--'} s · crashes ${player.crashes} · tyre ${player.tyre.toFixed(0)}%.`,
        'FIX: brake at the 100 m board, not the 50 m board — the hairpin punishes late braking.',
      ],
      fix: 'Brake earlier, carry speed through the Pier Sweep, use the draft on the main straight.',
    };
  }
  const impact = last ? last.impactKmh : 0;
  const safe = last ? last.safeKmh : 96;
  return {
    title: 'CRASHED AT ' + (last ? last.at : 'THE HAIRPIN'),
    lines: [
      `Braked too late — entry ${impact.toFixed(0)} km/h vs safe ${safe.toFixed(0)} km/h at ${last ? last.at : 'the hairpin'}.`,
      `3 crashes in ${fmtClock(world.clock)} — tyre ${player.tyre.toFixed(0)}%, fuel ${player.fuel.toFixed(0)}% left.`,
      `Slow in, fast out: brake at the 100 m board, down to ${safe.toFixed(0)} km/h before turn-in.`,
    ],
    fix: `Brake ${Math.max(20, Math.round((impact - safe) * 0.9))} m earlier next lap — ${last.at} is a 2nd-gear corner, not a flat-out kink.`,
  };
}

export function gapToAhead(world, car) {
  const ahead = world.cars.filter((c) => c !== car && c.totalS > car.totalS)
    .sort((a, b) => a.totalS - b.totalS)[0];
  if (!ahead) return null;
  const ds = ahead.totalS - car.totalS;
  return { name: ahead.name, seconds: ds / Math.max(car.speed, 8), metres: ds };
}

export function gapToBehind(world, car) {
  const behind = world.cars.filter((c) => c !== car && c.totalS < car.totalS)
    .sort((a, b) => b.totalS - a.totalS)[0];
  if (!behind) return null;
  const ds = car.totalS - behind.totalS;
  return { name: behind.name, seconds: ds / Math.max(behind.speed, 8), metres: ds };
}
