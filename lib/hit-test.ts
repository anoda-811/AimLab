import type { TargetPosition } from "./types";

export function findTargetAt(
  targets: TargetPosition[],
  containerRect: DOMRect,
  clientX: number,
  clientY: number,
  hitSlop = 0,
): TargetPosition | null {
  const x = clientX - containerRect.left;
  const y = clientY - containerRect.top;

  for (const t of targets) {
    const cx = t.x + t.size / 2;
    const cy = t.y + t.size / 2;
    if (Math.hypot(x - cx, y - cy) <= t.size / 2 + hitSlop) return t;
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

/** 人型ターゲット（足元 groundY 基準・ジャンプで上にずれる） */
export function isPointOnHumanoid(
  centerX: number,
  groundY: number,
  width: number,
  height: number,
  jumpOffset: number,
  clientX: number,
  clientY: number,
  containerRect: DOMRect,
  padding = 10,
): boolean {
  const x = clientX - containerRect.left;
  const y = clientY - containerRect.top;
  const left = centerX - width / 2 - padding;
  const right = centerX + width / 2 + padding;
  const top = groundY - height - jumpOffset - padding;
  const bottom = groundY - jumpOffset + padding;
  return x >= left && x <= right && y >= top && y <= bottom;
}
