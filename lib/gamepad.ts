const STICK_WAKE_THRESHOLD = 0.01;

/** 全スロットから入力があるパッドを優先的に返す */
export function pollGamepad(): Gamepad | null {
  const pads = navigator.getGamepads();

  let best: Gamepad | null = null;
  let bestActivity = 0;

  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad?.connected) continue;

    const activity = getPadActivity(pad);
    if (activity > bestActivity) {
      bestActivity = activity;
      best = pad;
    } else if (!best) {
      best = pad;
    }
  }

  return best;
}

function getPadActivity(pad: Gamepad): number {
  let activity = 0;
  for (const axis of pad.axes) activity += Math.abs(axis);
  for (const btn of pad.buttons) activity += btn.value;
  return activity;
}

export function pollAllGamepads(): Gamepad[] {
  const pads = navigator.getGamepads();
  const result: Gamepad[] = [];
  for (let i = 0; i < pads.length; i++) {
    if (pads[i]?.connected) result.push(pads[i]!);
  }
  return result;
}

export function hasRawStickInput(pad: Gamepad): boolean {
  for (let i = 0; i < pad.axes.length; i++) {
    if (Math.abs(pad.axes[i]) > STICK_WAKE_THRESHOLD) return true;
  }
  return false;
}

export function hasAnyButtonPressed(pad: Gamepad): boolean {
  return pad.buttons.some((btn) => btn.pressed || btn.value > 0.5);
}

export function hasAnyGamepadInput(pad: Gamepad): boolean {
  return hasRawStickInput(pad) || hasAnyButtonPressed(pad);
}

export function getAimStickInput(pad: Gamepad): { x: number; y: number } {
  const pairs: [number, number][] = [[2, 3], [0, 1]];

  for (let i = 0; i + 1 < pad.axes.length; i += 2) {
    const pair: [number, number] = [i, i + 1];
    if (!pairs.some(([a, b]) => a === pair[0] && b === pair[1])) {
      pairs.push(pair);
    }
  }

  let bestX = 0;
  let bestY = 0;
  let bestMag = 0;

  for (const [xi, yi] of pairs) {
    const x = pad.axes[xi] ?? 0;
    const y = pad.axes[yi] ?? 0;
    const mag = x * x + y * y;
    if (mag > bestMag) {
      bestMag = mag;
      bestX = x;
      bestY = y;
    }
  }

  return { x: bestX, y: bestY };
}

const FIRE_BUTTONS = [0, 4, 5, 6, 7];

export function isFirePressed(pad: Gamepad): boolean {
  for (const index of FIRE_BUTTONS) {
    const btn = pad.buttons[index];
    if (btn?.pressed || (btn?.value ?? 0) > 0.35) return true;
  }
  return false;
}

const CONFIRM_BUTTONS = [0];
const DPAD_UP = 12;
const DPAD_DOWN = 13;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;
const NAV_STICK_THRESHOLD = 0.45;

function isButtonActive(pad: Gamepad, index: number): boolean {
  const btn = pad.buttons[index];
  return !!(btn?.pressed || (btn?.value ?? 0) > 0.35);
}

/** A / Cross など決定 */
export function isConfirmPressed(pad: Gamepad): boolean {
  return CONFIRM_BUTTONS.some((i) => isButtonActive(pad, i));
}

/** 十字キー左 / スティック左 */
export function isMenuNavLeft(pad: Gamepad): boolean {
  if (isButtonActive(pad, DPAD_LEFT)) return true;
  return (pad.axes[0] ?? 0) < -NAV_STICK_THRESHOLD;
}

/** 十字キー右 / スティック右 */
export function isMenuNavRight(pad: Gamepad): boolean {
  if (isButtonActive(pad, DPAD_RIGHT)) return true;
  return (pad.axes[0] ?? 0) > NAV_STICK_THRESHOLD;
}

/** 十字キー上 / スティック上 */
export function isMenuNavUp(pad: Gamepad): boolean {
  if (isButtonActive(pad, DPAD_UP)) return true;
  return (pad.axes[1] ?? 0) < -NAV_STICK_THRESHOLD;
}

/** 十字キー下 / スティック下 */
export function isMenuNavDown(pad: Gamepad): boolean {
  if (isButtonActive(pad, DPAD_DOWN)) return true;
  return (pad.axes[1] ?? 0) > NAV_STICK_THRESHOLD;
}

const STICK_BASE_SPEED = 20;

export function stickToMovement(
  x: number,
  y: number,
  sensitivity: number,
): { dx: number; dy: number } {
  return {
    dx: x * STICK_BASE_SPEED * sensitivity,
    dy: y * STICK_BASE_SPEED * sensitivity,
  };
}

export interface GamepadSlotDebug {
  index: number;
  id: string;
  connected: boolean;
  axes: number[];
  pressedButtons: number[];
  mapping: string;
}

export function getAllSlotsDebug(): GamepadSlotDebug[] {
  const pads = navigator.getGamepads();
  const result: GamepadSlotDebug[] = [];

  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    if (!pad) continue;

    const pressedButtons: number[] = [];
    pad.buttons.forEach((btn, bi) => {
      if (btn.pressed || btn.value > 0.5) pressedButtons.push(bi);
    });

    result.push({
      index: pad.index,
      id: pad.id,
      connected: pad.connected,
      axes: Array.from(pad.axes).map((v) => Math.round(v * 100) / 100),
      pressedButtons,
      mapping: pad.mapping || "none",
    });
  }

  return result;
}

export interface GamepadDebugInfo {
  slots: GamepadSlotDebug[];
  activeIndex: number | null;
  hasInput: boolean;
}

export function getGamepadDebugInfo(): GamepadDebugInfo {
  const slots = getAllSlotsDebug();
  const active = pollGamepad();
  const hasInput = slots.some(
    (s) =>
      s.connected &&
      (s.axes.some((a) => Math.abs(a) > 0.05) || s.pressedButtons.length > 0),
  );
  return {
    slots,
    activeIndex: active?.index ?? null,
    hasInput,
  };
}
