// Keyboard and mouse for Embervale: held keys for movement, pressed keys for
// one-shot actions, and the mouse position in world coordinates for gathering.

export const ACTION_GATHER = 'gather';
export const ACTION_SWING = 'swing';
export const ACTION_EAT = 'eat';
export const ACTION_CAMPFIRE = 'campfire';
export const ACTION_SHELTER = 'shelter';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const KEY_ACTIONS = {
  KeyE: ACTION_GATHER,
  Space: ACTION_SWING,
  KeyQ: ACTION_EAT,
  KeyF: ACTION_CAMPFIRE,
  KeyG: ACTION_SHELTER,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
};

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

/** Listen on the canvas and the window; the game polls this every frame. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 };

  function onKeyDown(event) {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) pressed.add(KEY_ACTIONS[event.code] ?? event.code);
    if (MOVE_KEYS[event.code]) held.add(MOVE_KEYS[event.code]);
  }
  function onKeyUp(event) {
    if (MOVE_KEYS[event.code]) held.delete(MOVE_KEYS[event.code]);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    pressed.add(ACTION_GATHER);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    mouse,
    /** The movement direction held right now, as a unit vector. */
    moveDirection() {
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** True once, the frame an action key or the mouse was pressed. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** True while a movement direction is held. */
    isMoving() {
      return held.size > 0;
    },
    /** Forget this frame's one-shot presses; call once per frame. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
