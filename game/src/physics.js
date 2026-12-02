// Car physics: an arcade model with a real drift. Each car has a heading and a velocity
// that does not have to agree with it — when the handbrake is down the velocity lags
// behind, the car slides, leaves skid marks and fills its boost meter.
import { STEP, LAPS } from './config.js';
import { nearestSample, distanceAt } from './track.js';

const OFF_TRACK_MAX = 190;
const REVERSE_MAX = 140;
const BOOST_SECONDS = 1.4;

/** Wrap an angle to (-PI, PI]. */
export function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** A car on the grid: `spec` is its config entry, `index` its place on the grid. */
export function createCar(spec, track, gridIndex, totalCars) {
  const start = track.points[0];
  const angle = Math.atan2(track.points[1][1] - start[1], track.points[1][0] - start[0]);
  // Grid: two columns behind the line, staggered, facing down the straight.
  const row = Math.floor(gridIndex / 2);
  const col = gridIndex % 2;
  const back = 34 + row * 46;
  const side = col === 0 ? -34 : 34;
  const x = start[0] - Math.cos(angle) * back - Math.sin(angle) * side;
  const y = start[1] - Math.sin(angle) * back + Math.cos(angle) * side;
  return {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    topSpeed: spec.topSpeed,
    accel: spec.accel,
    grip: spec.grip,
    x, y,
    heading: angle,
    vx: 0, vy: 0,
    speed: 0,
    sample: 0,
    lap: 1,
    progress: 0,
    finished: false,
    finishTime: 0,
    crossings: 0,
    offTrack: false,
    drifting: false,
    boost: 0,
    boostTimer: 0,
    bestLap: 0,
    lapStart: 0,
    lapTimes: [],
    skid: 0,
  };
}

/**
 * Advance one car a fixed step. `drive` is { throttle 0..1, brake 0..1, steer -1..1,
 * handbrake bool }; `elapsed` is race time, for lap timing.
 */
export function stepCar(car, drive, track, elapsed) {
  const maxSpeed = car.topSpeed * (car.boostTimer > 0 ? 1.38 : 1);
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;

  // Longitudinal: throttle, brake, drag, and the off-track speed cap.
  let accel = 0;
  if (drive.throttle > 0) accel += car.accel * drive.throttle;
  if (drive.brake > 0) {
    accel -= forwardSpeed > 20 ? 720 * drive.brake : 260 * drive.brake;
  }
  accel -= forwardSpeed * 0.22;
  let nextForward = forwardSpeed + accel * STEP;
  const cap = car.offTrack ? OFF_TRACK_MAX : maxSpeed;
  if (nextForward > cap) nextForward = Math.max(cap, nextForward - 500 * STEP);
  if (nextForward < -REVERSE_MAX) nextForward = -REVERSE_MAX;

  // Steering: sharper at low speed, and the handbrake swings the tail out.
  const steerAuthority = 2.7 * Math.min(1, Math.abs(nextForward) / 160 + 0.25);
  const steer = drive.steer * steerAuthority * (nextForward >= 0 ? 1 : -1) * (drive.handbrake ? 1.55 : 1);
  car.heading += steer * STEP;

  // Velocity follows the heading through the grip: full grip kills the slide at once,
  // the handbrake lets it live, and that slide is the drift.
  const newForwardX = Math.cos(car.heading);
  const newForwardY = Math.sin(car.heading);
  const lateralX = -newForwardY;
  const lateralY = newForwardX;
  let lateralSpeed = car.vx * lateralX + car.vy * lateralY;
  const gripRate = drive.handbrake ? 1.6 : car.grip * 2.4;
  lateralSpeed *= Math.max(0, 1 - gripRate * STEP);
  car.drifting = drive.handbrake && Math.abs(nextForward) > 120 && Math.abs(lateralSpeed) > 40;
  car.vx = newForwardX * nextForward + lateralX * lateralSpeed;
  car.vy = newForwardY * nextForward + lateralY * lateralSpeed;
  car.speed = Math.hypot(car.vx, car.vy);
  car.x += car.vx * STEP;
  car.y += car.vy * STEP;

  // Drift fills the boost meter; a full meter fires a surge on its own.
  if (car.drifting) car.boost = Math.min(1, car.boost + STEP * 0.45);
  if (car.boost >= 1 && car.boostTimer <= 0) {
    car.boostTimer = BOOST_SECONDS;
    car.boost = 0;
  }
  if (car.boostTimer > 0) car.boostTimer -= STEP;

  // Where am I on the track, and did I cross the line? The grid sits just behind the
  // line, so the FIRST crossing only starts the race clock — a lap is completed by
  // the second crossing, the third, and the fourth ends the race (3 laps).
  const near = nearestSample(track, car.x, car.y, car.sample);
  const prevSample = car.sample;
  car.sample = near.index;
  car.offTrack = near.distance > track.halfWidth + 6;
  const total = track.count;
  if (prevSample > total * 0.75 && car.sample < total * 0.25 && !car.finished) {
    car.crossings += 1;
    if (car.crossings >= 2) {
      const lapTime = elapsed - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap = car.crossings;
      if (car.crossings > LAPS) {
        car.finished = true;
        car.finishTime = elapsed;
        car.lap = LAPS;
      }
    }
    car.lapStart = elapsed;
  } else if (prevSample < total * 0.25 && car.sample > total * 0.75 && !car.finished && car.crossings > 0) {
    car.crossings -= 1;
    car.lap = Math.max(1, car.crossings);
  }
  // Progress up the race: before the first crossing a car behind the line is a
  // little behind zero, not nearly a lap ahead.
  if (car.crossings >= 1) {
    car.progress = (car.crossings - 1) * track.length + distanceAt(track, car.sample);
  } else {
    car.progress = car.sample > total / 2
      ? distanceAt(track, car.sample) - track.length
      : distanceAt(track, car.sample);
  }

  // Boost pads: crossing one fires the surge.
  for (const pad of track.pads) {
    if (Math.abs(car.sample - pad) < 4 && car.boostTimer <= 0) car.boostTimer = BOOST_SECONDS;
  }
}

/** Push two overlapping cars apart; a light tap bleeds speed along the impact line. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = 44;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Only the closing speed along the impact line is damped, once per pair:
  // multiplying whole velocities per pair ground a bunched field to a halt.
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing < 0) {
    const damp = -closing * 0.25;
    a.vx -= nx * damp;
    a.vy -= ny * damp;
    b.vx += nx * damp;
    b.vy += ny * damp;
  }
}
