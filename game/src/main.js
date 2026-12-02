// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. Screens: title, countdown, play,
// paused, finished.
//
// ?seed=N fixes the race. ?shot=start|race|drift|finish (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, COUNTDOWN_SECONDS, LAPS, PLAYER_CARS, RIVALS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createCar, stepCar, collideCars } from './physics.js';
import { driveAi } from './ai.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_FINISHED } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const RACE_LIMIT_SECONDS = 300;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const random = createRandom(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

/** A fresh race: the player plus five rivals on the grid, clock at zero. */
function createWorld(selectedCar) {
  const spec = PLAYER_CARS[selectedCar];
  const cars = [createCar(spec, track, 0, 6)];
  RIVALS.forEach((rival, i) => cars.push(createCar(rival, track, i + 1, 6)));
  return {
    screen: SCREEN_TITLE,
    track,
    cars,
    player: cars[0],
    standings: [...cars],
    skids: [],
    elapsed: 0,
    countdown: COUNTDOWN_SECONDS,
    countdownText: '3',
    countdownBeeped: 0,
    flash: '',
    flashUntil: 0,
    finalLapFlashed: false,
    selectedCar,
    best: readBest(),
    finishedAt: 0,
  };
}

const world = createWorld(0);

/** One fixed step of the race: rivals, player, collisions, skid marks, standings. */
function step(dt, playerDrive) {
  if (world.screen !== SCREEN_COUNTDOWN && world.screen !== SCREEN_PLAY) return;
  world.elapsed += dt;
  const player = world.player;
  for (const car of world.cars) {
    const drive = car === player
      ? playerDrive
      : driveAi(car, track, player.progress, random() - 0.5);
    const prevX = car.x;
    const prevY = car.y;
    stepCar(car, drive, track, world.elapsed);
    if (car.drifting) {
      world.skids.push({
        x1: prevX - Math.cos(car.heading) * 18, y1: prevY - Math.sin(car.heading) * 18,
        x2: car.x - Math.cos(car.heading) * 18, y2: car.y - Math.sin(car.heading) * 18,
        alpha: 0.55,
      });
      if (world.skids.length > 420) world.skids.splice(0, world.skids.length - 420);
    }
  }
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      collideCars(world.cars[i], world.cars[j]);
    }
  }
  // Standings: finished cars by time, the rest by progress up the track.
  world.standings = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  // Flashes: final lap, and the finish.
  if (player.lap === LAPS && !world.finalLapFlashed) {
    world.finalLapFlashed = true;
    world.flash = 'FINAL LAP!';
    world.flashUntil = world.elapsed + 2.5;
  }
  if (player.finished && world.screen === SCREEN_PLAY) {
    world.screen = SCREEN_FINISHED;
    world.finishedAt = world.elapsed;
    if (!world.best || player.finishTime < world.best) {
      world.best = player.finishTime;
      saveBest(world.best);
    }
    audio.stop();
  }
  if (world.elapsed > RACE_LIMIT_SECONDS && world.screen === SCREEN_PLAY) {
    world.screen = SCREEN_FINISHED;
    world.finishedAt = world.elapsed;
    audio.stop();
  }
  audio.engine(Math.min(1, player.speed / player.topSpeed), player.drifting);
}

world.step = step;

function reset() {
  const fresh = createWorld(world.selectedCar);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

world.reset = reset;

function inRect(point, rect) {
  return point && rect && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function startRace() {
  world.reset();
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = COUNTDOWN_SECONDS;
  world.countdownText = '3';
  world.countdownBeeped = 0;
  audio.resume();
}

function announce(text) {
  status.textContent = text;
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - lastTime) / 1000);
  lastTime = now;
  const actions = input.actions();
  const click = input.takeClick();

  if (world.screen === SCREEN_TITLE) {
    for (const code of input.keys()) {
      const n = Number.parseInt(code.replace('Digit', ''), 10);
      if (n >= 1 && n <= PLAYER_CARS.length) world.selectedCar = n - 1;
    }
    if (click) {
      for (const card of renderer.buttons.cards) {
        if (inRect(click, card)) {
          world.selectedCar = card.index;
          audio.resume();
        }
      }
      if (inRect(click, renderer.buttons.start)) startRace();
    }
    if (actions.includes(ACTION_CONFIRM)) startRace();
  } else if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= dt;
    const shown = world.countdown > 2 ? '3' : world.countdown > 1 ? '2' : world.countdown > 0 ? '1' : 'GO!';
    if (shown !== world.countdownText) {
      world.countdownText = shown;
      audio.countdown(shown === 'GO!');
    }
    if (world.countdown <= -0.7) {
      world.screen = SCREEN_PLAY;
      world.elapsed = 0;
      for (const car of world.cars) {
        car.lapStart = 0;
      }
      announce('Race on. Three laps, first across the line wins.');
    }
  } else if (world.screen === SCREEN_PLAY) {
    if (actions.includes(ACTION_PAUSE)) {
      world.screen = SCREEN_PAUSED;
      audio.stop();
    } else {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        world.step(STEP, input.drive());
      }
      if (actions.includes(ACTION_RESTART)) startRace();
      const pos = world.standings.findIndex((c) => c === world.player) + 1;
      announce(`Lap ${Math.min(world.player.lap, LAPS)} of ${LAPS}, position ${pos} of 6, ${Math.round(world.player.speed * 0.62)} kilometres per hour.`);
    }
  } else if (world.screen === SCREEN_PAUSED) {
    if (actions.includes(ACTION_PAUSE)) world.screen = SCREEN_PLAY;
    if (actions.includes(ACTION_RESTART)) startRace();
  } else if (world.screen === SCREEN_FINISHED) {
    if (actions.includes(ACTION_RESTART)) startRace();
    if (click && inRect(click, renderer.buttons.again)) startRace();
    if (actions.includes(ACTION_CONFIRM)) startRace();
  }

  if (actions.includes(ACTION_MUTE)) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }

  renderer.draw(world);
  requestAnimationFrame(frame);
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  requestAnimationFrame(frame);
}
