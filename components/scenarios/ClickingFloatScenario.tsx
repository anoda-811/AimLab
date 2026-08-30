"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playHitSound } from "@/lib/sounds";
import { findTargetAt } from "@/lib/hit-test";
import {
  createMovingTarget,
  createMovingTargets,
  type MovingTarget,
} from "@/lib/target-utils";
import type { ClickingStats } from "@/lib/types";

const TARGET_COUNT = 6;
const TARGET_SIZE = 48;
const DRIFT_CHANCE = 0.015;
/** 動く的は当たり判定を少し広げる */
const HIT_SLOP = 10;

interface ClickingFloatScenarioProps {
  isPlaying: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onRegisterShoot: (handler: (() => void) | null) => void;
  onStatsChange: (stats: ClickingStats) => void;
}

export function ClickingFloatScenario({
  isPlaying,
  getCrosshairPos,
  onRegisterShoot,
  onStatsChange,
}: ClickingFloatScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef<MovingTarget[]>([]);
  const animRef = useRef<number>(0);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const pendingShotsRef = useRef(0);
  const [targets, setTargets] = useState<MovingTarget[]>([]);
  const [hits, setHits] = useState(0);
  const [ready, setReady] = useState(false);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  const initTargets = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const initial = createMovingTargets(
      TARGET_COUNT,
      rect.width,
      rect.height,
      TARGET_SIZE,
    );
    targetsRef.current = initial;
    setTargets(initial);
    setReady(true);
  }, []);

  useEffect(() => {
    initTargets();
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(initTargets);
    observer.observe(el);
    return () => observer.disconnect();
  }, [initTargets]);

  useEffect(() => {
    onStatsChange({ category: "clicking", hits });
  }, [hits, onStatsChange]);

  const handleHit = useCallback((id: string) => {
    playHitSound();
    setHits((h) => h + 1);

    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const newTarget = createMovingTarget(rect.width, rect.height, TARGET_SIZE);

    setTargets((prev) => {
      const next = prev.map((t) => (t.id === id ? newTarget : t));
      targetsRef.current = next;
      return next;
    });
  }, []);

  const performHitTest = useCallback(() => {
    if (!ready) return;

    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const { x, y } = getCrosshairPosRef.current();
    const hit = findTargetAt(
      targetsRef.current,
      rect,
      x,
      y,
      HIT_SLOP,
    );
    if (hit) handleHit(hit.id);
  }, [ready, handleHit]);

  const performHitTestRef = useRef(performHitTest);
  performHitTestRef.current = performHitTest;

  useEffect(() => {
    const shoot = () => {
      pendingShotsRef.current += 1;
      if (!isPlayingRef.current) {
        while (pendingShotsRef.current > 0) {
          pendingShotsRef.current -= 1;
          performHitTestRef.current();
        }
      }
    };

    onRegisterShoot(shoot);
    return () => onRegisterShoot(null);
  }, [onRegisterShoot]);

  useEffect(() => {
    if (!isPlaying || !ready) {
      cancelAnimationFrame(animRef.current);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;

      const bounds = el.getBoundingClientRect();
      const pad = TARGET_SIZE;
      const time = now * 0.001;

      const next = targetsRef.current.map((t) => {
        let { x, y, vx, vy, phase } = t;

        if (Math.random() < DRIFT_CHANCE) {
          const angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 1.2;
          const speed = Math.hypot(vx, vy) * 0.9 + 0.3;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        x += vx + Math.sin(time * 1.4 + phase) * 0.35;
        y += vy + Math.cos(time * 1.1 + phase) * 0.35;

        if (x < pad) {
          x = pad;
          vx = Math.abs(vx);
        } else if (x > bounds.width - pad - TARGET_SIZE) {
          x = bounds.width - pad - TARGET_SIZE;
          vx = -Math.abs(vx);
        }

        if (y < pad) {
          y = pad;
          vy = Math.abs(vy);
        } else if (y > bounds.height - pad - TARGET_SIZE) {
          y = bounds.height - pad - TARGET_SIZE;
          vy = -Math.abs(vy);
        }

        return { ...t, x, y, vx, vy };
      });

      targetsRef.current = next;
      setTargets(next);

      if (pendingShotsRef.current > 0) {
        const shots = pendingShotsRef.current;
        pendingShotsRef.current = 0;
        for (let i = 0; i < shots; i += 1) {
          performHitTestRef.current();
        }
      }

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, ready]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      {ready &&
        targets.map((t) => (
          <Target key={t.id} x={t.x} y={t.y} size={t.size} />
        ))}
    </div>
  );
}
