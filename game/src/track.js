// The circuit: a closed Catmull-Rom spline through the config's control points,
// sampled into a dense polyline so every car can ask "where am I on the track?".
import { TRACK_POINTS, TRACK_HALF_WIDTH, BOOST_PADS } from './config.js';

const SAMPLES_PER_SEGMENT = 44;

/** One Catmull-Rom point between p1 and p2, pulled by p0 and p3. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the track: dense centreline points, cumulative distances and boost pads. */
export function createTrack() {
  const points = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const cum = new Array(count + 1).fill(0);
  for (let i = 1; i <= count; i += 1) {
    const a = points[i - 1];
    const b = points[i % count];
    cum[i] = cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[count];
  const pads = BOOST_PADS.map((fraction) => Math.floor(fraction * count));
  return { points, count, cum, length, pads, halfWidth: TRACK_HALF_WIDTH };
}

/** The centreline point `ahead` samples in front of `index`, with its heading. */
export function pointAhead(track, index, ahead) {
  const i = ((index + ahead) % track.count + track.count) % track.count;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return { x: a[0], y: a[1], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

/** Index of the centreline sample nearest (x, y), plus the distance to it. */
export function nearestSample(track, x, y, hint) {
  let best = hint ?? 0;
  let bestDist = Infinity;
  // Search the whole loop once, then refine around the hint: cheap and exact enough.
  for (let i = 0; i < track.count; i += 1) {
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

/** Is (x, y) on the asphalt? */
export function onTrack(track, x, y, hint) {
  return nearestSample(track, x, y, hint).distance <= track.halfWidth;
}

/** Distance along the loop to a sample index. */
export function distanceAt(track, index) {
  return track.cum[((index % track.count) + track.count) % track.count];
}
