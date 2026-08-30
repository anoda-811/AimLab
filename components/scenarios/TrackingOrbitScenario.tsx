"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnBar } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BASE_BAR_W = 14;
const BASE_BAR_H = 72;
const ORBIT_PERIOD_MS = 5600;
const FIRE_RATE_MS = 90;
const HIT_PADDING = 6;
/** 軌道リングの傾き（0=水平, 1=縦に近い） */
const RING_TILT = 0.62;

interface OrbitState {
  angle: number;
  cx: number;
  cy: number;
  radius: number;
}

interface OrbitRender {
  barLeft: number;
  barTop: number;
  barW: number;
  barH: number;
  depth: number;
  opacity: number;
  zIndex: number;
  behind: boolean;
  screenX: number;
  screenY: number;
}

interface OrbitScene {
  cx: number;
  cy: number;
  radius: number;
}

/** プレイヤー（中心）を軸に3Dリング上を回る — 手前/奥でパース変化 */
function computeOrbit(state: OrbitState): OrbitRender {
  const { angle, cx, cy, radius } = state;

  const x3 = Math.sin(angle) * radius;
  const z3 = Math.cos(angle) * radius;
  const y3 = Math.sin(angle) * radius * RING_TILT * 0.48;

  const focal = radius * 1.4;
  const persp = focal / (focal - z3);
  const depthNorm = (z3 / radius + 1) / 2;
  const behind = depthNorm < 0.32;

  const scale = Math.max(
    0.18,
    Math.min(1.25, (0.22 + 0.78 * Math.pow(depthNorm, 0.9)) * persp),
  );
  const barW = BASE_BAR_W * scale;
  const barH = BASE_BAR_H * scale;

  const screenX = cx + x3 * persp;
  const screenY = cy + y3 * persp;

  return {
    barLeft: screenX - barW / 2,
    barTop: screenY - barH / 2,
    barW,
    barH,
    depth: depthNorm,
    opacity: behind ? 0.22 + 0.25 * depthNorm : 0.5 + 0.5 * depthNorm,
    zIndex: Math.round(depthNorm * 30),
    behind,
    screenX,
    screenY,
  };
}

interface TrackingOrbitScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingOrbitScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingOrbitScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const orbitRef = useRef<OrbitState>({
    angle: 0,
    cx: 200,
    cy: 200,
    radius: 180,
  });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [render, setRender] = useState<OrbitRender>(() =>
    computeOrbit(orbitRef.current),
  );
  const [scene, setScene] = useState<OrbitScene>({
    cx: 200,
    cy: 200,
    radius: 180,
  });
  const [hits, setHits] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [onTargetNow, setOnTargetNow] = useState(false);

  const reportStats = useCallback(() => {
    const totalMs = Math.max(performance.now() - startTimeRef.current, 1);
    onStatsChange({
      category: "tracking",
      hits: hitsRef.current,
      accuracy: Math.round((onTargetMsRef.current / totalMs) * 100),
      timeOnTarget: Math.round(onTargetMsRef.current / 1000),
    });
  }, [onStatsChange]);

  useEffect(() => {
    if (!isPlaying) {
      cancelAnimationFrame(animRef.current);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const bounds = el.getBoundingClientRect();
    const radius = Math.min(bounds.width, bounds.height) * 0.38;

    orbitRef.current = {
      angle: Math.random() * Math.PI * 2,
      cx: bounds.width / 2,
      cy: bounds.height / 2,
      radius,
    };
    setScene({
      cx: orbitRef.current.cx,
      cy: orbitRef.current.cy,
      radius,
    });

    onTargetMsRef.current = 0;
    hitsRef.current = 0;
    lastSoundRef.current = 0;
    startTimeRef.current = performance.now();
    lastFrameRef.current = startTimeRef.current;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;

      const rect = el.getBoundingClientRect();
      const o = orbitRef.current;
      o.cx = rect.width / 2;
      o.cy = rect.height / 2;
      o.radius = Math.min(rect.width, rect.height) * 0.38;
      o.angle += ((Math.PI * 2) / ORBIT_PERIOD_MS) * dt;

      const frame = computeOrbit(o);
      const boundsRect = el.getBoundingClientRect();

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnBar(
        frame.barLeft,
        frame.barTop,
        frame.barW,
        frame.barH,
        cx,
        cy,
        boundsRect,
        HIT_PADDING,
      );

      const firing = isFiringRef.current;

      if (firing && onTarget) {
        onTargetMsRef.current += dt;

        if (now - lastSoundRef.current >= FIRE_RATE_MS) {
          playTrackingHitSound();
          hitsRef.current += 1;
          setHits(hitsRef.current);
          lastSoundRef.current = now;
        }
      }

      setOnTargetNow(firing && onTarget);
      setScene({ cx: o.cx, cy: o.cy, radius: o.radius });
      setRender(frame);

      const totalMs = now - startTimeRef.current;
      setAccuracy(Math.round((onTargetMsRef.current / totalMs) * 100));
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <div className="orbit-scene pointer-events-none absolute inset-0">
        {/* 中心 = プレイヤー位置 */}
        <div
          className="orbit-center-hub"
          style={{
            left: scene.cx,
            top: scene.cy,
          }}
        />

        {/* 3D軌道リング（自分の周り） */}
        <div
          className="orbit-ring-3d-wrap"
          style={{
            left: scene.cx,
            top: scene.cy,
            width: scene.radius * 2,
            height: scene.radius * 2,
          }}
        >
          <div className="orbit-ring-3d orbit-ring-back" />
          <div className="orbit-ring-3d orbit-ring-front" />
        </div>

        {/* 中心からターゲットへの薄い半径線 */}
        <svg
          className="orbit-radius-line absolute inset-0 h-full w-full overflow-visible"
          aria-hidden
        >
          <line
            x1={scene.cx}
            y1={scene.cy}
            x2={render.screenX}
            y2={render.screenY}
            className="orbit-spoke"
            strokeWidth={1}
          />
        </svg>
      </div>

      <div
        className={`tracking-orbit-bar pointer-events-none absolute ${onTargetNow ? "tracking-bar-active" : ""} ${render.behind ? "tracking-orbit-bar-behind" : ""}`}
        style={{
          left: render.barLeft,
          top: render.barTop,
          width: render.barW,
          height: render.barH,
          opacity: render.opacity,
          zIndex: render.zIndex + 10,
        }}
      />

      {isPlaying && (
        <div className="pointer-events-none absolute right-4 top-4 z-50 flex flex-col items-end gap-1">
          <span className="font-mono text-xs text-cyan-300">{hits} hits</span>
          <span className="font-mono text-xs text-cyan-400/60">{accuracy}%</span>
          {isFiring && (
            <span className="text-[10px] uppercase tracking-wider text-red-400/80">
              連射中
            </span>
          )}
        </div>
      )}
    </div>
  );
}
