// Keyboard and pointer input. Held keys steer the gardener; one-shot presses (end the day,
// pause, restart, mute, tool and seed picks) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. Pointer moves
// and clicks are reported in playfield coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyE']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const CAN = new Set(['KeyQ']);
const SHOVEL = new Set(['KeyX']);
const HAND = new Set(['KeyH']);
const SEED_KEYS = { Digit1: 'lettuce', Digit2: 'carrot', Digit3: 'sunflower', Digit4: 'tomato', Digit5: 'pumpkin' };

export function createInput(canvas, toField) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let toolKey = null;
  let seedKey = null;
  let click = null;
  let hover = { x: 640, y: 360 };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CAN.has(event.code)) toolKey = 'can';
    else if (SHOVEL.has(event.code)) toolKey = 'shovel';
    else if (HAND.has(event.code)) toolKey = 'hand';
    else if (SEED_KEYS[event.code]) seedKey = SEED_KEYS[event.code];
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = toField(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    click = toField(event.clientX, event.clientY);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1/0/1 on each axis for the held steering keys. */
    steer() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A tool key pressed since the last call ('can' | 'shovel' | 'hand'), or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** A seed key pressed since the last call (a crop name), or null. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = null;
      return taken;
    },
    /** A pointer click since the last call, in playfield coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** The pointer's current position, in playfield coordinates. */
    hover() {
      return hover;
    },
  };
}
