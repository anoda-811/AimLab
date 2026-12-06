"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnTarget } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const TARGET_SIZE = 58;
const TRACK_RADIUS = 29;
const FIRE_RATE_MS = 90;
const BASE_SPEED = 2.95;
const TURN_NOISE = 0.01;
const MAX_TURN = 0.03;
const SNAP_MIN_MS = 260;
const SNAP_MAX_MS = 820;

interface TrackingRawScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingRawScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingRawScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef(0);
  const startTimeRef = useRef(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef(0);
  const lastSoundRef = useRef(0);
  const motionRef = useRef({
    x: 200,
    y: 200,
    angle: 0,
    turn: 0,
    speed: BASE_SPEED,
    nextSnapAt: 0,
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
    motionRef.current = {
      x: rect.width / 2,
      y: rect.height / 2,
      angle: Math.random() * Math.PI * 2,
      turn: 0,
      speed: BASE_SPEED,
      nextSnapAt: performance.now() + 400,
    };
    onTargetMsRef.current = 0;
    hitsRef.current = 0;
    lastSoundRef.current = 0;
    startTimeRef.current = performance.now();
    lastFrameRef.current = startTimeRef.current;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const elapsed = now - lastFrameRef.current;
      lastFrameRef.current = now;
      const dt = Math.min(elapsed / 16.67, 2);

      const bounds = el.getBoundingClientRect();
      const pad = TARGET_SIZE;
      const m = motionRef.current;

      m.turn += (Math.random() - 0.5) * TURN_NOISE * dt;
      m.turn *= Math.pow(0.9, dt);
      m.turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, m.turn));
      m.angle += m.turn * dt;

      if (now >= m.nextSnapAt) {
        const roll = Math.random();
        if (roll < 0.3) {
          m.angle += Math.PI;
        } else if (roll < 0.55) {
          m.angle += (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
        } else if (roll < 0.85) {
          m.angle += (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 4);
        } else {
          m.angle = Math.random() * Math.PI * 2;
        }
        m.turn = 0;
        m.speed = BASE_SPEED * (0.85 + Math.random() * 0.4);
        m.nextSnapAt =
          now + SNAP_MIN_MS + Math.random() * (SNAP_MAX_MS - SNAP_MIN_MS);
      }

      m.speed += (BASE_SPEED - m.speed) * 0.03 * dt;
      m.speed = Math.max(2.2, Math.min(3.6, m.speed));

      m.x += Math.cos(m.angle) * m.speed * dt;
      m.y += Math.sin(m.angle) * m.speed * dt;

      if (m.x < pad) {
        m.x = pad;
        m.angle = Math.PI - m.angle;
        m.turn *= -0.4;
      } else if (m.x > bounds.width - pad) {
        m.x = bounds.width - pad;
        m.angle = Math.PI - m.angle;
        m.turn *= -0.4;
      }

      if (m.y < pad) {
        m.y = pad;
        m.angle = -m.angle;
        m.turn *= -0.4;
      } else if (m.y > bounds.height - pad) {
        m.y = bounds.height - pad;
        m.angle = -m.angle;
        m.turn *= -0.4;
      }

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnTarget(
        m.x,
        m.y,
        TARGET_SIZE / 2,
        cx,
        cy,
        bounds,
        TRACK_RADIUS,
      );

      const firing = isFiringRef.current;

      if (firing && onTarget) {
        onTargetMsRef.current += elapsed;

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
      setPos({ x: m.x - TARGET_SIZE / 2, y: m.y - TARGET_SIZE / 2 });
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <Target x={pos.x} y={pos.y} size={TARGET_SIZE} active={onTargetNow} />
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
