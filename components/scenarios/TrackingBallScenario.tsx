"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnTarget } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const TARGET_SIZE = 56;
const TRACK_RADIUS = 28;
const MIN_SPEED = 0.9;
const MAX_SPEED = 7.8;
const HOLD_MIN_MS = 1500;
const HOLD_MAX_MS = 2500;
const FIRE_RATE_MS = 90;

function randomSpeed(): number {
  return MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
}

function randomHoldMs(): number {
  return HOLD_MIN_MS + Math.random() * (HOLD_MAX_MS - HOLD_MIN_MS);
}

function randomHeading(): number {
  return Math.random() * Math.PI * 2;
}

interface TrackingBallScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingBallScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingBallScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef(0);
  const startTimeRef = useRef(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef(0);
  const lastSoundRef = useRef(0);
  const ballRef = useRef({
    x: 200,
    y: 200,
    angle: 0,
    speed: MIN_SPEED,
    nextChangeAt: 0,
  });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [pos, setPos] = useState({ x: 200, y: 200 });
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
    ballRef.current = {
      x: rect.width / 2,
      y: rect.height / 2,
      angle: randomHeading(),
      speed: randomSpeed(),
      nextChangeAt: performance.now() + randomHoldMs(),
    };
    onTargetMsRef.current = 0;
    hitsRef.current = 0;
    lastSoundRef.current = 0;
    startTimeRef.current = performance.now();
    lastFrameRef.current = startTimeRef.current;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const dtMs = now - lastFrameRef.current;
      lastFrameRef.current = now;
      const dt = Math.min(dtMs / 16.67, 2);

      const bounds = el.getBoundingClientRect();
      const pad = TARGET_SIZE;
      const ball = ballRef.current;

      if (now >= ball.nextChangeAt) {
        ball.angle = randomHeading();
        ball.speed = randomSpeed();
        ball.nextChangeAt = now + randomHoldMs();
      }

      ball.x += Math.cos(ball.angle) * ball.speed * dt;
      ball.y += Math.sin(ball.angle) * ball.speed * dt;

      if (ball.x < pad) {
        ball.x = pad;
        ball.angle = Math.PI - ball.angle;
      } else if (ball.x > bounds.width - pad) {
        ball.x = bounds.width - pad;
        ball.angle = Math.PI - ball.angle;
      }

      if (ball.y < pad) {
        ball.y = pad;
        ball.angle = -ball.angle;
      } else if (ball.y > bounds.height - pad) {
        ball.y = bounds.height - pad;
        ball.angle = -ball.angle;
      }

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnTarget(
        ball.x,
        ball.y,
        TARGET_SIZE / 2,
        cx,
        cy,
        bounds,
        TRACK_RADIUS,
      );

      const firing = isFiringRef.current;

      if (firing && onTarget) {
        onTargetMsRef.current += dtMs;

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
      setPos({
        x: ball.x - TARGET_SIZE / 2,
        y: ball.y - TARGET_SIZE / 2,
      });
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <Target
        x={pos.x}
        y={pos.y}
        size={TARGET_SIZE}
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
