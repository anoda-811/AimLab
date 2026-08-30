"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnBar } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BAR_WIDTH = 28;
const BAR_HEIGHT = 240;
const BAR_SPEED = 3.2;
const FIRE_RATE_MS = 90;

interface TrackingBarScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingBarScenario({
  isPlaying,
  isFiring,
  getCrosshairPos,
  onStatsChange,
}: TrackingBarScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const barRef = useRef({ x: 100, vx: BAR_SPEED });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const isFiringRef = useRef(isFiring);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;
  isFiringRef.current = isFiring;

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

    barRef.current = {
      x: rect.width / 2 - BAR_WIDTH / 2,
      vx: BAR_SPEED,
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

      bar.x += bar.vx;

      if (bar.x <= 40) {
        bar.vx = Math.abs(BAR_SPEED);
        bar.x = 40;
      } else if (bar.x + BAR_WIDTH >= bounds.width - 40) {
        bar.vx = -Math.abs(BAR_SPEED);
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
