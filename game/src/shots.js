// The screenshot scenes behind ?shot=start|race|drift|finish. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, steered by the same
// autopilot the rivals use, so every frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { drivePlayerAuto } from './ai.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_FINISHED } from './render.js';

const PLAY_SECONDS = 24;
const DRIFT_SECONDS = 31;
const FINISH_LIMIT_SECONDS = 300;

/** Advance the race `seconds` with the autopilot driving the player's car. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, drivePlayerAuto(world.player, world.track));
    if (world.player.finished) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen over the full circuit, cars on the grid.
 * race: mid-pack, lap 2, duelling for position.
 * drift: the player sliding through the hairpin, skid marks behind.
 * finish: the results table after the player takes the chequered flag.
 */
export function stageShot(name, world) {
  world.reset();
  // The step function only advances a race in progress, so stage the race first.
  world.screen = SCREEN_PLAY;
  if (name === 'race') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'drift') {
    simulate(world, DRIFT_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    simulate(world, FINISH_LIMIT_SECONDS);
    return { screen: SCREEN_FINISHED };
  }
  return { screen: SCREEN_TITLE };
}
