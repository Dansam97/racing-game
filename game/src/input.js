// Keyboard and mouse: arrows/WASD to drive, Space to drift, and clicks on the
// title screen's car cards and buttons. The game asks this, never the DOM, what
// the player is doing — the renderer owns the button rectangles.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
  ShiftLeft: 'handbrake', ShiftRight: 'handbrake',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let click = null;
  let mouse = { x: 0, y: 0 };

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    click = { ...mouse };
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  function action(code) {
    if (code === 'Enter' || code === 'Space') return ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') return ACTION_PAUSE;
    if (code === 'KeyM') return ACTION_MUTE;
    if (code === 'KeyR') return ACTION_RESTART;
    return null;
  }

  return {
    /** { throttle, brake, steer, handbrake } from the keys held this frame. */
    drive() {
      const up = held.has('ArrowUp') || held.has('KeyW');
      const down = held.has('ArrowDown') || held.has('KeyS');
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        handbrake: held.has('Space') || held.has('ShiftLeft') || held.has('ShiftRight'),
      };
    },
    /** Actions pressed since the last call (Enter, P, M, R), each once. */
    actions() {
      const out = [];
      for (const code of pressed) {
        const a = action(code);
        if (a) out.push(a);
      }
      pressed.clear();
      return out;
    },
    /** Keys pressed since the last call, for car-select shortcuts (1/2/3). Does not
     * consume them — actions() clears the set once a frame, after this is read. */
    keys() {
      return [...pressed];
    },
    /** The last click in canvas coordinates, once; null when there was none. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    get mouse() {
      return mouse;
    },
  };
}
