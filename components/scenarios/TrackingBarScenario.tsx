"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnBar } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BAR_WIDTH = 28;
const BAR_HEIGHT = 240;
const DEFAULT_MIN_SPEED = 0.9;
const DEFAULT_MAX_SPEED = 7.8;
const HOLD_MIN_MS = 1500;
const HOLD_MAX_MS = 2500;
const FIRE_RATE_MS = 90;

interface TrackingBarScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
  minSpeed?: number;
  maxSpeed?: number;
  reverseMidPath?: boolean;
  holdMinMs?: number;
  holdMaxMs?: number;
}

function randomHoldMs(minMs: number, maxMs: number): number {
  return minMs + Math.random() * (maxMs - minMs);
}

export function TrackingBarScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
  minSpeed = DEFAULT_MIN_SPEED,
  maxSpeed = DEFAULT_MAX_SPEED,
  reverseMidPath = false,
  holdMinMs = HOLD_MIN_MS,
  holdMaxMs = HOLD_MAX_MS,
}: TrackingBarScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const barRef = useRef({
    x: 100,
    vx: DEFAULT_MIN_SPEED,
    speed: DEFAULT_MIN_SPEED,
    nextChangeAt: 0,
  });
  const minSpeedRef = useRef(minSpeed);
  const maxSpeedRef = useRef(maxSpeed);
  const reverseMidPathRef = useRef(reverseMidPath);
  const holdMinRef = useRef(holdMinMs);
  const holdMaxRef = useRef(holdMaxMs);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  minSpeedRef.current = minSpeed;
  maxSpeedRef.current = maxSpeed;
  reverseMidPathRef.current = reverseMidPath;
  holdMinRef.current = holdMinMs;
  holdMaxRef.current = holdMaxMs;
  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [barPos, setBarPos] = useState({ x: 100, y: 100 });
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
    const barY = Math.max(40, (rect.height - BAR_HEIGHT) / 2);

    const pickSpeed = () =>
      minSpeedRef.current +
      Math.random() * (maxSpeedRef.current - minSpeedRef.current);

    const startSpeed = pickSpeed();
    barRef.current = {
      x: rect.width / 2 - BAR_WIDTH / 2,
      vx: startSpeed,
      speed: startSpeed,
      nextChangeAt: performance.now() + randomHoldMs(holdMinRef.current, holdMaxRef.current),
    };
    onTargetMsRef.current = 0;
    hitsRef.current = 0;
    lastSoundRef.current = 0;
    startTimeRef.current = performance.now();
    lastFrameRef.current = startTimeRef.current;
    setBarPos({ x: barRef.current.x, y: barY });

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;

      const bounds = el.getBoundingClientRect();
      const bar = barRef.current;
      const y = Math.max(40, (bounds.height - BAR_HEIGHT) / 2);

      if (now >= bar.nextChangeAt) {
        bar.speed = pickSpeed();
        let dir = bar.vx < 0 ? -1 : 1;
        if (reverseMidPathRef.current) {
          const margin = bounds.width * 0.16;
          const nearEdge =
            bar.x <= 40 + margin ||
            bar.x + BAR_WIDTH >= bounds.width - 40 - margin;
          if (!nearEdge && Math.random() < 0.82) dir *= -1;
        }
        bar.vx = dir * bar.speed;
        bar.nextChangeAt =
          now + randomHoldMs(holdMinRef.current, holdMaxRef.current);
      }

      bar.x += bar.vx;

      if (bar.x <= 40) {
        bar.vx = Math.abs(bar.speed);
        bar.x = 40;
      } else if (bar.x + BAR_WIDTH >= bounds.width - 40) {
        bar.vx = -Math.abs(bar.speed);
        bar.x = bounds.width - 40 - BAR_WIDTH;
      }

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnBar(
        bar.x,
        y,
        BAR_WIDTH,
        BAR_HEIGHT,
        cx,
        cy,
        bounds,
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
      setBarPos({ x: bar.x, y });
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <div
        className={`tracking-bar pointer-events-none absolute ${onTargetNow ? "tracking-bar-active" : ""}`}
        style={{
          left: barPos.x,
          top: barPos.y,
          width: BAR_WIDTH,
          height: BAR_HEIGHT,
        }}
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
