// SOLMARINA — main loop. ?shot=title|action|complete|gameover renders one
// staged frame (used for the screenshots); without it, the game plays live.
import { W, H, rpmOf } from './config.js';
import { createWorld, startContract, step } from './world.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createInput } from './input.js';
import { ensureAudio, updateEngine, chime, crashThud, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

if (shot) {
  // Staged screenshot: one deterministic frame, no audio, no loop.
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const world = stageShot(shot);
  document.title = `SOLMARINA — ${shot}`;
  render(ctx, world);
  document.body.dataset.ready = 'true';
} else {
  const world = createWorld(0);
  // Debug handle for playtests (read-only from the console).
  window.SOLMARINA = { world };
  const input = createInput();
  let last = performance.now();
  let lastCrashes = 0;
  let lastGates = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    input.poll();

    if (input.consume('Enter')) {
      ensureAudio();
      if (world.state === 'title') startContract(world, 0);
      else if (world.state === 'complete') {
        const next = Math.min(5, world.contractIndex + 1);
        startContract(world, next);
      }
    }
    if (input.consume('KeyR') && (world.state === 'gameover' || world.state === 'complete')) {
      startContract(world, world.contractIndex);
    }
    if (input.consume('KeyM')) toggleMute();
    if (input.pressed.has('KeyP')) ensureAudio();

    if (world.state === 'racing') {
      const steps = Math.max(1, Math.round(dt / (1 / 60)));
      for (let i = 0; i < steps; i += 1) step(world, input);
      const player = world.cars[0];
      if (player.crashes > lastCrashes) { crashThud(); lastCrashes = player.crashes; }
      if (player.gatesPassed > lastGates) { chime(); lastGates = player.gatesPassed; }
      updateEngine(rpmOf(player.speed), player.speed, player.drifting);
    }
    render(ctx, world);
    document.body.dataset.ready = 'true';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
