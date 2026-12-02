// SOLMARINA — The Saltwind Grand Tour. APEXLINE engine.
// Shared constants: canvas size, seed, contracts, palette. No DOM here.
export const W = 1280;
export const H = 480;
export const SEED = 20261202;
export const DT = 1 / 60;

// Track geometry (world units = canvas pixels at zoom 1, full-circuit view).
export const TRACK_WIDTH = 86;
export const RUN_OFF = 30; // grass/sand strip before the barrier
export const LAP_PAR_SECONDS = 42; // Contract 1 target: beat 0:42.000 (autopilot laps ~34 s)

export const CONTRACTS = [
  { n: 1, name: 'SHAKEDOWN', sub: 'Time trial — 1 lap', laps: 1, rivals: 0, rain: false, fuel: false, target: 'Beat 0:42.000', purse: 150, gates: 0 },
  { n: 2, name: 'CHECKPOINT RUSH', sub: '8 gates before the clock dies', laps: 1, rivals: 0, rain: false, fuel: false, target: 'Clear 8 gates in 2:30', purse: 200, gates: 8 },
  { n: 3, name: 'RIVAL DUEL', sub: 'Beat MARA by 3.0 s or more', laps: 2, rivals: 1, rain: false, fuel: false, target: 'Finish 3.0 s clear of MARA', purse: 250, gates: 0 },
  { n: 4, name: 'RAIN LINE', sub: '2 laps on a wet track', laps: 2, rivals: 2, rain: true, fuel: false, target: 'Win on the wet line — grip -18%', purse: 300, gates: 0 },
  { n: 5, name: 'THE LONG WAY', sub: '3 laps — fuel or pit stop', laps: 3, rivals: 2, rain: false, fuel: true, target: 'Finish 3 laps — manage fuel', purse: 350, gates: 0 },
  { n: 6, name: 'SALTWIND GRAND TOUR', sub: '3 laps vs 3 rivals — win it', laps: 3, rivals: 3, rain: false, fuel: true, target: 'Finish P1 — save the garage', purse: 500, gates: 0 },
];

export const RIVALS = [
  { name: 'MARA', color: '#e33f2f', skill: 0.97, lateral: -14 },
  { name: 'JUNO', color: '#f2a007', skill: 0.93, lateral: 12 },
  { name: 'KAI', color: '#7a4fd0', skill: 0.90, lateral: -6 },
];

export const PLAYER_COLOR = '#0e7fd6';
export const PLAYER_NAME = 'YOU';

// Bright daylight coastal palette (winners-study rule 8: never darken the default).
export const PALETTE = {
  sky: '#8ec9ee',
  seaDeep: '#0e7fa8',
  sea: '#19a7c9',
  seaLight: '#4fd2e8',
  sand: '#f2ddab',
  grass: '#7cc46a',
  grassDark: '#5da84f',
  rock: '#cfc4ae',
  asphalt: '#3d4148',
  asphaltEdge: '#f4f6f8',
  curbRed: '#e33f2f',
  curbWhite: '#ffffff',
  townRoof: '#d96f3c',
  townWall: '#f7ead2',
  wood: '#8a5a33',
  lighthouse: '#ffffff',
  lighthouseRed: '#e33f2f',
  ink: '#10202e',
  panel: 'rgba(8, 28, 44, 0.82)',
  panelLight: 'rgba(255, 255, 255, 0.92)',
  gold: '#ffc93c',
  green: '#37c978',
  red: '#ff5347',
};

export function fmtTime(sec) {
  if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function fmtGap(sec) {
  if (sec === null || sec === undefined || !isFinite(sec)) return '--.--';
  const sign = sec >= 0 ? '+' : '-';
  return `${sign}${Math.abs(sec).toFixed(2)}`;
}

export function kmh(ms) {
  return ms * 3.6;
}

// Gearbox: 6 gears, each spanning 8 m/s. RPM sits 2600–8000 inside a gear.
export function gearOf(speedMs) {
  return Math.min(6, 1 + Math.floor(speedMs / 8));
}

export function rpmOf(speedMs) {
  const gear = gearOf(speedMs);
  const inGear = (speedMs - (gear - 1) * 8) / 8;
  return Math.round(2600 + inGear * 5400);
}
