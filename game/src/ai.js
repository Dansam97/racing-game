// The rivals' autopilot: chase a point up the racing line, brake for the corner ahead,
// and rubber-band so the field stays close for the whole race.
//
// Lookaheads are distances in world pixels, converted to centreline samples —
// counting samples directly once sent cars steering at a point half a lap away,
// straight across the infield.
import { pointAhead } from './track.js';
import { angleDelta } from './physics.js';

function samplesFor(track, distance) {
  return Math.max(1, Math.floor(distance / (track.length / track.count)));
}

/** Steer + throttle for one rival. `leaderProgress` is the player car's progress. */
export function driveAi(car, track, leaderProgress, randomJitter) {
  const nearDist = 110 + car.speed * 0.28;
  const near = pointAhead(track, car.sample, samplesFor(track, nearDist));
  let targetAngle;
  if (car.offTrack) {
    // Aim at the nearest piece of road, not at a point across the infield.
    // (Centreline points are [x, y] arrays, not {x, y} objects.)
    const p = track.points[car.sample];
    targetAngle = Math.atan2(p[1] - car.y, p[0] - car.x);
  } else {
    targetAngle = Math.atan2(near.y - car.y, near.x - car.x);
  }
  const steer = Math.max(-1, Math.min(1, angleDelta(targetAngle, car.heading) * 1.6));

  // Look two corners ahead: a sharp bend means lift off now, not at the kerb.
  // Corner speed comes from the bend's curvature (radius = the distance between
  // the two lookahead points over the direction change), not from the raw angle:
  // a long sweeper bends a lot over 300 px yet is flat out, a hairpin is not.
  const farDist = 300 + car.speed * 0.5;
  const far = pointAhead(track, car.sample, samplesFor(track, farDist));
  const bend = Math.abs(angleDelta(far.angle, near.angle));
  const separation = Math.max(60, farDist - nearDist);
  const radius = bend > 0.02 ? separation / bend : Infinity;
  const cornerSpeed = Math.min(560, Math.sqrt(380 * radius));
  let throttle = 1;
  let brake = 0;
  if (car.offTrack) throttle = 0.6;
  if (car.speed > cornerSpeed) {
    throttle = 0.25;
    brake = Math.min(1, 0.3 + (car.speed - cornerSpeed) / 200);
  }

  // Rubber-band: a rival a long way behind the player finds a little extra pace,
  // one a long way ahead eases off, so nobody runs away with the race.
  const gap = leaderProgress - car.progress;
  const band = Math.max(-1, Math.min(1, gap / 900));
  const bandedTop = car.topSpeed * (1 + band * 0.09 + randomJitter * 0.02);
  if (car.speed > bandedTop) throttle = Math.min(throttle, 0.3);

  return { throttle, brake, steer, handbrake: false };
}

/** The same brain, driving the player's car for the screenshot scenes. */
export function drivePlayerAuto(car, track) {
  const drive = driveAi(car, track, car.progress, 0);
  // The autopilot drifts the hairpin on purpose: it reads on camera.
  const near = pointAhead(track, car.sample, samplesFor(track, 110));
  const far = pointAhead(track, car.sample, samplesFor(track, 260));
  const bend = Math.abs(angleDelta(far.angle, near.angle));
  if (bend > 0.5 && car.speed > 240) drive.handbrake = true;
  return drive;
}
