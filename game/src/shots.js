// Screenshot scenes for SOLMARINA (?shot=title|action|complete|gameover).
// Each scene plays the real rules forward from a fresh world for a fixed number
// of steps, steered by the autopilot, so the frame is what a real race looks
// like and the same seed always gives the same frame. Same pattern as the
// kit starter's shots.js.
import { DT } from './config.js';
import { createWorld, startContract, step, autopilotInput } from './world.js';

const SAMPLE = DT;

// Step the world with the player on autopilot until `until(world)` is true
// or `maxSeconds` of simulated racing have passed.
function simulate(world, until, maxSeconds, reckless = false, pace = 1) {
  const maxSteps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < maxSteps; i += 1) {
    if (until(world)) break;
    if (world.state !== 'racing') break;
    const player = world.cars[0];
    step(world, autopilotInput(world, player, reckless, pace));
  }
  return world;
}

// Contract 3 (index 2, RIVAL DUEL, 2 laps vs MARA).
export function stageShot(name) {
  if (name === 'title') {
    const world = createWorld(0); // state 'title', cars on the grid
    return world;
  }
  if (name === 'action') {
    const world = createWorld(2);
    startContract(world, 2);
    // Race into lap 2, past the first sector so S1 shows a time — HUD shows
    // LAP 2/2, POS, gaps, sectors, tyre/fuel mid-race. Pace 0.94 keeps MARA
    // close: a duel, not a procession.
    simulate(world, (w) => w.cars[0].lap >= 2 && w.cars[0].s > w.track.length * 0.4, 400, false, 0.94);
    return world;
  }
  if (name === 'complete') {
    const world = createWorld(2);
    startContract(world, 2);
    // A brisk but clean drive (pace 1.04) beats MARA by more than 3 s.
    simulate(world, (w) => w.state === 'complete', 400, false, 1.04);
    return world;
  }
  if (name === 'gameover') {
    const world = createWorld(2);
    startContract(world, 2);
    // A reckless driver who never brakes: three crashes at the hairpin.
    simulate(world, (w) => w.state === 'gameover', 400, true);
    return world;
  }
  return createWorld(0);
}

export const SHOTS = [
  { name: '1-title.png', query: '?shot=title' },
  { name: '2-action.png', query: '?shot=action' },
  { name: '3-complete.png', query: '?shot=complete' },
  { name: '4-gameover.png', query: '?shot=gameover' },
];
