import type { TargetPosition } from "./types";

export interface MovingTarget extends TargetPosition {
  vx: number;
  vy: number;
  phase: number;
}

export function randomId(): string {
  return Math.random().toString(36).slice(2, 11);
}

export function randomVelocity(speed = 1.6): { vx: number; vy: number } {
  const angle = Math.random() * Math.PI * 2;
  const s = speed * (0.7 + Math.random() * 0.6);
  return { vx: Math.cos(angle) * s, vy: Math.sin(angle) * s };
}

export function randomPosition(
  width: number,
  height: number,
  size: number,
  padding = 40,
): { x: number; y: number } {
  const maxX = width - size - padding;
  const maxY = height - size - padding;
  const min = padding;

  return {
    x: min + Math.random() * Math.max(maxX - min, min),
    y: min + Math.random() * Math.max(maxY - min, min),
  };
}

export function createTarget(
  width: number,
  height: number,
  size = 48,
): TargetPosition {
  const pos = randomPosition(width, height, size);
  return { id: randomId(), ...pos, size };
}

export function createMovingTarget(
  width: number,
  height: number,
  size = 48,
): MovingTarget {
  const pos = randomPosition(width, height, size);
  const { vx, vy } = randomVelocity();
  return { id: randomId(), ...pos, size, vx, vy, phase: Math.random() * Math.PI * 2 };
}

export function createTargets(
  count: number,
  width: number,
  height: number,
  size = 48,
): TargetPosition[] {
  const targets: TargetPosition[] = [];
  const minDistance = size * 1.5;

  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let target: TargetPosition;

    do {
      target = createTarget(width, height, size);
      attempts++;
    } while (
      attempts < 50 &&
      targets.some((t) => {
        const dx = t.x - target.x;
        const dy = t.y - target.y;
        return Math.sqrt(dx * dx + dy * dy) < minDistance;
      })
    );

    targets.push(target);
  }

  return targets;
}

export function createMovingTargets(
  count: number,
  width: number,
  height: number,
  size = 48,
): MovingTarget[] {
  const targets: MovingTarget[] = [];
  const minDistance = size * 1.5;

  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let target: MovingTarget;

    do {
      target = createMovingTarget(width, height, size);
      attempts++;
    } while (
      attempts < 50 &&
      targets.some((t) => {
        const dx = t.x - target.x;
        const dy = t.y - target.y;
        return Math.sqrt(dx * dx + dy * dy) < minDistance;
      })
    );

    targets.push(target);
  }

  return targets;
}
