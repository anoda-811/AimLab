"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HumanoidTarget } from "@/components/HumanoidTarget";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnHumanoid } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BODY_W = 92;
const STAND_H = 210;
const GROUND_MARGIN = 72;
const BASE_SPEED = 4.6;
const FIRE_RATE_MS = 90;
const HIT_PADDING = 12;

const DIRECTION_SWITCH_MIN_MS = 900;
const DIRECTION_SWITCH_RANGE_MS = 1400;

interface StrafeState {
  x: number;
  groundY: number;
  vx: number;
  nextSwitchAt: number;
}

function randomSpeed(): number {
  return BASE_SPEED * (0.85 + Math.random() * 0.9);
}

function pickDirection(currentVx: number): number {
  if (Math.random() < 0.72) {
    return (currentVx >= 0 ? -1 : 1) * randomSpeed();
  }
  return (Math.random() > 0.5 ? 1 : -1) * randomSpeed();
}

interface TrackingStrafeScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingStrafeScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingStrafeScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const stateRef = useRef<StrafeState>({
    x: 200,
    groundY: 300,
    vx: BASE_SPEED,
    nextSwitchAt: 0,
  });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [renderX, setRenderX] = useState(200);
  const [groundY, setGroundY] = useState(300);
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

    const rect = el.getBoundingClientRect();
    const initialGroundY = rect.height - GROUND_MARGIN;

    stateRef.current = {
      x: rect.width / 2,
      groundY: initialGroundY,
      vx: randomSpeed() * (Math.random() > 0.5 ? 1 : -1),
      nextSwitchAt:
        performance.now() +
        DIRECTION_SWITCH_MIN_MS +
        Math.random() * DIRECTION_SWITCH_RANGE_MS,
    };
    onTargetMsRef.current = 0;
    hitsRef.current = 0;
    lastSoundRef.current = 0;
    startTimeRef.current = performance.now();
    lastFrameRef.current = startTimeRef.current;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;

      const bounds = el.getBoundingClientRect();
      const s = stateRef.current;
      const pad = BODY_W / 2 + 40;

      s.groundY = bounds.height - GROUND_MARGIN;

      if (now >= s.nextSwitchAt) {
        s.vx = pickDirection(s.vx);
        s.nextSwitchAt =
          now +
          DIRECTION_SWITCH_MIN_MS +
          Math.random() * DIRECTION_SWITCH_RANGE_MS;
      }

      s.x += s.vx;

      if (s.x < pad) {
        s.x = pad;
        s.vx = Math.abs(s.vx);
      } else if (s.x > bounds.width - pad) {
        s.x = bounds.width - pad;
        s.vx = -Math.abs(s.vx);
      }

      if (Math.random() < 0.004) {
        s.vx = pickDirection(s.vx);
      }

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnHumanoid(
        s.x,
        s.groundY,
        BODY_W,
        STAND_H,
        0,
        cx,
        cy,
        bounds,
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

      const totalMs = now - startTimeRef.current;
      setAccuracy(Math.round((onTargetMsRef.current / totalMs) * 100));
      setRenderX(s.x);
      setGroundY(s.groundY);
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <div
        className="pointer-events-none absolute inset-x-0 border-t border-cyan-500/10"
        style={{ top: groundY }}
      />

      <HumanoidTarget
        x={renderX}
        groundY={groundY}
        width={BODY_W}
        standHeight={STAND_H}
        pose="stand"
        jumpOffset={0}
        active={onTargetNow}
      />

      {isPlaying && (
        <div className="pointer-events-none absolute right-4 top-4 flex flex-col items-end gap-1">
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
