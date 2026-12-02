// Everything the player sees: the neon circuit, the cars, the skid marks, the HUD,
// the title screen and the results table. One canvas, 1280 x 800, drawn each frame.
import { VIEW, LAPS, PLAYER_CARS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

const FONT = (size, weight = 800) => `${weight} ${size}px "Arial Black", Arial, sans-serif`;
const MONO = (size) => `700 ${size}px "Courier New", monospace`;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const renderer = { buttons: { cards: [], start: null, again: null } };

  function drawTrack(track, camera) {
    const pts = track.points;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    // Neon glow under the asphalt, then the asphalt itself.
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.scale(camera.scale, camera.scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 26;
    ctx.strokeStyle = '#164e63';
    ctx.lineWidth = track.halfWidth * 2 + 14;
    path();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#1d2138';
    ctx.lineWidth = track.halfWidth * 2;
    path();
    ctx.stroke();
    // Edge lines: cyan outside, magenta inside.
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.9;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.55;
    path();
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Centre dashes.
    ctx.setLineDash([26, 34]);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    // Kerbs: red/white blocks along both edges where the track bends.
    for (let i = 0; i < track.count; i += 8) {
      const a = pts[i];
      const b = pts[(i + 1) % track.count];
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      const bend = Math.abs(((Math.atan2(pts[(i + 8) % track.count][1] - a[1], pts[(i + 8) % track.count][0] - a[0]) - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (bend < 0.06) continue;
      ctx.fillStyle = (i / 8) % 2 === 0 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(a[0] + nx * (track.halfWidth - 4) - 5, a[1] + ny * (track.halfWidth - 4) - 5, 10, 10);
      ctx.fillRect(a[0] - nx * (track.halfWidth - 4) - 5, a[1] - ny * (track.halfWidth - 4) - 5, 10, 10);
    }
    // Boost pads: glowing chevrons across the road.
    for (const pad of track.pads) {
      const a = pts[pad];
      const b = pts[(pad + 1) % track.count];
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      ctx.save();
      ctx.translate(a[0], a[1]);
      ctx.rotate(angle);
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 18;
      ctx.globalAlpha = 0.9;
      for (const off of [-26, 0, 26]) {
        ctx.beginPath();
        ctx.moveTo(off - 14, -30);
        ctx.lineTo(off + 14, 0);
        ctx.lineTo(off - 14, 30);
        ctx.lineTo(off + 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Start / finish: a checkered band across the road at sample 0.
    const s0 = pts[0];
    const s1 = pts[1];
    const angle = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
    ctx.save();
    ctx.translate(s0[0], s0[1]);
    ctx.rotate(angle);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 12; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#111827';
        ctx.fillRect(-8 + row * 8, -72 + col * 12, 8, 12);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  function drawSkids(skids, camera) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.scale(camera.scale, camera.scale);
    ctx.lineCap = 'round';
    for (const mark of skids) {
      ctx.strokeStyle = `rgba(8, 8, 16, ${mark.alpha})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCar(car, isPlayer, camera) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Boost flame. Its flicker comes from the boost timer, so the same race state
    // always draws the same flame — the screenshots stay reproducible.
    if (car.boostTimer > 0) {
      ctx.fillStyle = '#fb923c';
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(-20, -9);
      ctx.lineTo(-34 - Math.sin(car.boostTimer * 47) * 5, 0);
      ctx.lineTo(-20, 9);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Body: nose, cockpit, spoiler — a silhouette you can tell apart at a glance.
    ctx.fillStyle = car.dark;
    rr(ctx, -24, -13, 48, 26, 7);
    ctx.fill();
    ctx.fillStyle = car.color;
    rr(ctx, -22, -11, 44, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    rr(ctx, -4, -8, 14, 16, 4);
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-24, -14, 7, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = FONT(13);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.name[0], 8, 1);
    ctx.restore();
  }

  function drawSpeedLines(speedRatio) {
    if (speedRatio < 0.55) return;
    ctx.save();
    ctx.globalAlpha = (speedRatio - 0.55) * 1.1;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2 + 0.35;
      const r1 = 340 + (i % 3) * 40;
      const r2 = r1 + 46 + speedRatio * 40;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(3).padStart(6, '0')}`;
  }

  function drawHud(state, player, standings) {
    const pos = standings.findIndex((c) => c === player) + 1;
    ctx.save();
    // Top bar.
    ctx.fillStyle = 'rgba(8, 10, 26, 0.82)';
    rr(ctx, 12, 12, 1256, 64, 12);
    ctx.fill();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    rr(ctx, 12, 12, 1256, 64, 12);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(13);
    ctx.fillText('LAP', 32, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(30);
    ctx.fillText(`${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(13);
    ctx.fillText('POSITION', 168, 30);
    ctx.fillStyle = pos === 1 ? '#facc15' : '#ffffff';
    ctx.font = FONT(30);
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / ${standings.length}`, 168, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(13);
    ctx.fillText('TIME', 360, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = MONO(24);
    ctx.fillText(formatTime(state.elapsed), 360, 54);
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(13);
    ctx.fillText('BEST LAP', 540, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = MONO(24);
    ctx.fillText(formatTime(player.bestLap), 540, 54);
    // Speed, big, right.
    const kmh = Math.round(player.speed * 0.62);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(13);
    ctx.fillText('SPEED', 1248, 30);
    ctx.fillStyle = '#22d3ee';
    ctx.font = FONT(34);
    ctx.fillText(`${kmh}`, 1180, 54);
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(15);
    ctx.fillText('km/h', 1248, 56);
    // Boost meter under the speed.
    ctx.fillStyle = '#1e293b';
    rr(ctx, 1060, 82, 190, 12, 6);
    ctx.fill();
    ctx.fillStyle = player.boostTimer > 0 ? '#fb923c' : '#facc15';
    if (player.boost > 0.02 || player.boostTimer > 0) {
      rr(ctx, 1060, 82, 190 * (player.boostTimer > 0 ? 1 : player.boost), 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(11);
    ctx.textAlign = 'left';
    ctx.fillText(player.boostTimer > 0 ? 'BOOST!' : 'DRIFT TO CHARGE BOOST', 1060, 110);
    // Standings, right edge.
    ctx.fillStyle = 'rgba(8, 10, 26, 0.72)';
    rr(ctx, 1092, 128, 176, 30 + standings.length * 26, 10);
    ctx.fill();
    standings.forEach((car, i) => {
      const y = 152 + i * 26;
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(1112, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = car === player ? '#ffffff' : '#cbd5e1';
      ctx.font = FONT(14);
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${car.name}`, 1126, y);
      if (car.finished) {
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'right';
        ctx.fillText(formatTime(car.finishTime), 1252, y);
      }
    });
    // Flash messages.
    if (state.flash && state.flashUntil > state.elapsed) {
      ctx.textAlign = 'center';
      ctx.font = FONT(40);
      ctx.fillStyle = '#facc15';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 22;
      ctx.fillText(state.flash, VIEW.width / 2, 150);
      ctx.shadowBlur = 0;
    }
    if (player.offTrack) {
      ctx.textAlign = 'center';
      ctx.font = FONT(20);
      ctx.fillStyle = '#fb7185';
      ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW.width / 2, 760);
    }
    ctx.restore();
  }

  function drawTitle(state, track, cars) {
    // Full-circuit backdrop.
    ctx.fillStyle = '#07081a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const camera = { x: -40, y: -20, scale: 0.52 };
    drawTrack(track, camera);
    for (const car of cars) drawCar(car, false, camera);
    ctx.fillStyle = 'rgba(7, 8, 26, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22d3ee';
    ctx.font = FONT(64);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 30;
    ctx.fillText('NEON DRIFT GP', VIEW.width / 2, 108);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.font = FONT(20);
    ctx.fillText('3 LAPS  •  6 CARS  •  DRIFT TO BOOST  •  FIRST ACROSS THE LINE WINS', VIEW.width / 2, 148);
    // Car cards.
    renderer.buttons.cards = [];
    PLAYER_CARS.forEach((spec, i) => {
      const x = 290 + i * 240;
      const y = 210;
      const selected = state.selectedCar === i;
      ctx.fillStyle = selected ? 'rgba(34, 211, 238, 0.18)' : 'rgba(8, 10, 26, 0.85)';
      rr(ctx, x, y, 210, 190, 14);
      ctx.fill();
      ctx.strokeStyle = selected ? '#22d3ee' : '#334155';
      ctx.lineWidth = selected ? 3 : 2;
      rr(ctx, x, y, 210, 190, 14);
      ctx.stroke();
      // Car top view.
      ctx.save();
      ctx.translate(x + 105, y + 62);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = spec.dark;
      rr(ctx, -24, -13, 48, 26, 7);
      ctx.fill();
      ctx.fillStyle = spec.color;
      rr(ctx, -22, -11, 44, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, -4, -8, 14, 16, 4);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = spec.color;
      ctx.font = FONT(26);
      ctx.fillText(spec.name, x + 105, y + 128);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = FONT(13);
      ctx.fillText(spec.desc, x + 105, y + 156);
      ctx.fillStyle = '#94a3b8';
      ctx.font = MONO(13);
      ctx.fillText(`TOP ${Math.round(spec.topSpeed * 0.62)} km/h  •  GRIP ${spec.grip.toFixed(1)}`, x + 105, y + 178);
      if (selected) {
        ctx.fillStyle = '#22d3ee';
        ctx.font = FONT(14);
        ctx.fillText('▼ SELECTED — PRESS 1/2/3 OR CLICK', x + 105, y + 208);
      }
      renderer.buttons.cards.push({ x, y, w: 210, h: 190, index: i });
    });
    // Start button.
    const bx = VIEW.width / 2 - 150;
    const by = 470;
    ctx.fillStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 24;
    rr(ctx, bx, by, 300, 64, 14);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#082f49';
    ctx.font = FONT(28);
    ctx.fillText('START RACE', VIEW.width / 2, by + 33);
    renderer.buttons.start = { x: bx, y: by, w: 300, h: 64 };
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(15);
    ctx.fillText('DRIVE: ↑ ACCELERATE  •  ↓ BRAKE  •  ← → STEER  •  SPACE DRIFT  •  P PAUSE  •  M MUTE', VIEW.width / 2, 570);
    ctx.fillText('YELLOW CHEVRONS ARE BOOST PADS  •  BEST LAP SAVED ON THIS BROWSER', VIEW.width / 2, 598);
    if (state.best > 0) {
      ctx.fillStyle = '#facc15';
      ctx.font = FONT(16);
      ctx.fillText(`BEST FINISH: ${formatTime(state.best)}`, VIEW.width / 2, 640);
    }
  }

  function drawCountdown(number) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 26, 0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = FONT(150);
    ctx.fillStyle = number === 'GO!' ? '#a3e635' : '#facc15';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 40;
    ctx.fillText(number, VIEW.width / 2, VIEW.height / 2 + 50);
    ctx.shadowBlur = 0;
    ctx.font = FONT(24);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('LIGHTS OUT WHEN IT SAYS GO', VIEW.width / 2, VIEW.height / 2 + 120);
    ctx.restore();
  }

  function drawFinished(state, standings) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 26, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const playerPos = standings.findIndex((c) => c === state.player) + 1;
    ctx.fillStyle = playerPos === 1 ? '#facc15' : '#22d3ee';
    ctx.font = FONT(54);
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 26;
    ctx.fillText(playerPos === 1 ? 'YOU WIN THE GP!' : `P${playerPos} — RACE OVER`, VIEW.width / 2, 110);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.font = FONT(19);
    ctx.fillText(`YOUR TIME ${formatTime(state.player.finishTime)}  •  BEST LAP ${formatTime(state.player.bestLap)}`, VIEW.width / 2, 150);
    // Results table.
    const x = VIEW.width / 2 - 260;
    let y = 200;
    ctx.fillStyle = 'rgba(8, 10, 26, 0.9)';
    rr(ctx, x, y - 28, 520, 52 + standings.length * 40, 14);
    ctx.fill();
    standings.forEach((car, i) => {
      const rowY = y + i * 40;
      ctx.textAlign = 'left';
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(x + 34, rowY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = car === state.player ? '#ffffff' : '#cbd5e1';
      ctx.font = FONT(20);
      ctx.fillText(`${i + 1}.  ${car.name}${car === state.player ? '  (YOU)' : ''}`, x + 54, rowY + 7);
      ctx.textAlign = 'right';
      ctx.font = MONO(20);
      ctx.fillStyle = '#f8fafc';
      // Finished cars show their time; the rest show a live gap estimated from the
      // distance still to cover at their current speed (the race ends when you do).
      let gap;
      if (car.finished) {
        gap = i === 0 ? formatTime(car.finishTime) : `+${(car.finishTime - standings[0].finishTime).toFixed(3)}s`;
      } else {
        const total = LAPS * state.track.length;
        const remaining = Math.max(0, total - car.progress);
        const estFinish = state.elapsed + remaining / Math.max(120, car.speed);
        const winnerTime = standings[0].finished ? standings[0].finishTime : state.player.finishTime;
        gap = `+${Math.max(0, estFinish - winnerTime).toFixed(3)}s`;
      }
      ctx.fillText(gap, x + 490, rowY + 7);
    });
    const by = y + standings.length * 40 + 40;
    ctx.fillStyle = '#22d3ee';
    rr(ctx, VIEW.width / 2 - 150, by, 300, 60, 14);
    ctx.fill();
    ctx.fillStyle = '#082f49';
    ctx.font = FONT(24);
    ctx.textAlign = 'center';
    ctx.fillText('RACE AGAIN (R)', VIEW.width / 2, by + 31);
    renderer.buttons.again = { x: VIEW.width / 2 - 150, y: by, w: 300, h: 60 };
    ctx.fillStyle = '#94a3b8';
    ctx.font = FONT(15);
    ctx.fillText('NEON DRIFT GP — an original game. No commercial cars, tracks or names.', VIEW.width / 2, by + 92);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 26, 0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = FONT(48);
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = FONT(18);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('P TO RESUME  •  R TO RESTART', VIEW.width / 2, VIEW.height / 2 + 44);
    ctx.restore();
  }

  renderer.draw = function draw(state) {
    renderer.buttons = { cards: [], start: null, again: null };
    ctx.fillStyle = '#07081a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (state.screen === SCREEN_TITLE) {
      drawTitle(state, state.track, state.cars);
      return;
    }
    const player = state.player;
    const camera = { x: 0, y: 0, scale: 1 };
    if (state.screen === SCREEN_FINISHED) {
      camera.x = player.x - VIEW.width / 2;
      camera.y = player.y - VIEW.height / 2;
    } else {
      camera.x = player.x - VIEW.width / 2;
      camera.y = player.y - VIEW.height / 2;
    }
    drawTrack(state.track, camera);
    drawSkids(state.skids, camera);
    const order = [...state.cars].sort((a, b) => (a === player ? 1 : 0) - (b === player ? 1 : 0));
    for (const car of order) drawCar(car, car === player, camera);
    drawSpeedLines(player.speed / player.topSpeed);
    drawHud(state, player, state.standings);
    if (state.screen === SCREEN_COUNTDOWN) {
      drawCountdown(state.countdownText);
    } else if (state.screen === SCREEN_PAUSED) {
      drawPaused();
    } else if (state.screen === SCREEN_FINISHED) {
      drawFinished(state, state.standings);
    }
  };

  renderer.formatTime = formatTime;
  return renderer;
}
