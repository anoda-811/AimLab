"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnTarget } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const TARGET_SIZE = 56;
const TRACK_RADIUS = 28;
const FIRE_RATE_MS = 90;

interface TrackingScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingScenario({
  isPlaying,
  isFiring,
  getCrosshairPos,
  onStatsChange,
}: TrackingScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const posRef = useRef({ x: 200, y: 200, vx: 2.2, vy: 1.8 });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const isFiringRef = useRef(isFiring);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;
  isFiringRef.current = isFiring;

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
    posRef.current = {
      x: rect.width / 2,
      y: rect.height / 2,
      vx: 2.5,
      vy: 2.0,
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
      const p = posRef.current;
      const pad = TARGET_SIZE;

      p.x += p.vx;
      p.y += p.vy;

      if (p.x < pad || p.x > bounds.width - pad) {
        p.vx *= -1;
        p.x = Math.max(pad, Math.min(bounds.width - pad, p.x));
      }
      if (p.y < pad || p.y > bounds.height - pad) {
        p.vy *= -1;
        p.y = Math.max(pad, Math.min(bounds.height - pad, p.y));
      }

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnTarget(
        p.x,
        p.y,
        TARGET_SIZE / 2,
        cx,
        cy,
        bounds,
        TRACK_RADIUS,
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
      setPos({ x: p.x - TARGET_SIZE / 2, y: p.y - TARGET_SIZE / 2 });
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
      <div
        className="pointer-events-none absolute rounded-full border border-cyan-400/20"
        style={{
          left: pos.x + TARGET_SIZE / 2 - TRACK_RADIUS,
          top: pos.y + TARGET_SIZE / 2 - TRACK_RADIUS,
          width: TRACK_RADIUS * 2,
          height: TRACK_RADIUS * 2,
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
