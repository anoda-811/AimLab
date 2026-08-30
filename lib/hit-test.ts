import type { TargetPosition } from "./types";

export function findTargetAt(
  targets: TargetPosition[],
  containerRect: DOMRect,
  clientX: number,
  clientY: number,
): TargetPosition | null {
  const x = clientX - containerRect.left;
  const y = clientY - containerRect.top;

  for (const t of targets) {
    const cx = t.x + t.size / 2;
    const cy = t.y + t.size / 2;
    if (Math.hypot(x - cx, y - cy) <= t.size / 2) return t;
  }

  return null;
}

export function isPointOnTarget(
  targetCenterX: number,
  targetCenterY: number,
  targetRadius: number,
  clientX: number,
  clientY: number,
  containerRect: DOMRect,
  trackRadius = 0,
): boolean {
  const x = clientX - containerRect.left;
  const y = clientY - containerRect.top;
  return (
    Math.hypot(x - targetCenterX, y - targetCenterY) <=
    targetRadius + trackRadius
  );
}

export function isPointOnBar(
  barX: number,
  barY: number,
  barWidth: number,
  barHeight: number,
  clientX: number,
  clientY: number,
  containerRect: DOMRect,
  padding = 8,
): boolean {
  const x = clientX - containerRect.left;
  const y = clientY - containerRect.top;
  return (
    x >= barX - padding &&
    x <= barX + barWidth + padding &&
    y >= barY - padding &&
    y <= barY + barHeight + padding
  );
}
