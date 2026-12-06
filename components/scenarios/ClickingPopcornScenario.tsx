"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playHitSound } from "@/lib/sounds";
import { findTargetAt } from "@/lib/hit-test";
import { randomId, randomPosition } from "@/lib/target-utils";
import type { ClickingStats } from "@/lib/types";

const TARGET_COUNT = 5;
const TARGET_SIZE = 42;
const HIT_SLOP = 10;
const GRAVITY = 0.22;
const PEAK_RATIO = 0.78;

interface PopcornTarget {
  id: string;
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
}

interface ClickingPopcornScenarioProps {
  isPlaying: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onRegisterShoot: (handler: (() => void) | null) => void;
  onStatsChange: (stats: ClickingStats) => void;
}

function bounceSpeed(travel: number): number {
  return Math.sqrt(2 * GRAVITY * Math.max(travel, 160));
}

function createPopcornTarget(
  width: number,
  height: number,
  size: number,
): PopcornTarget {
  const pos = randomPosition(width, height, size, 56);
  const travel = Math.max(height - size - 24, 160) * PEAK_RATIO;
  const speed = bounceSpeed(travel);
  const vx = (Math.random() * 2 - 1) * 3.6;
  return {
    id: randomId(),
    x: pos.x,
    y: Math.min(pos.y, height * 0.4),
    size,
    vx,
    vy: -speed * (0.55 + Math.random() * 0.45),
  };
}

function createPopcornTargets(
  count: number,
  width: number,
  height: number,
  size: number,
): PopcornTarget[] {
  const targets: PopcornTarget[] = [];
  const minDistance = size * 1.6;
  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let target: PopcornTarget;
    do {
      target = createPopcornTarget(width, height, size);
      attempts++;
    } while (
      attempts < 50 &&
      targets.some((t) => Math.hypot(t.x - target.x, t.y - target.y) < minDistance)
    );
    targets.push(target);
  }
  return targets;
}

export function ClickingPopcornScenario({
  isPlaying,
  getCrosshairPos,
  onRegisterShoot,
  onStatsChange,
}: ClickingPopcornScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef<PopcornTarget[]>([]);
  const animRef = useRef(0);
  const lastTimeRef = useRef(0);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const pendingShotsRef = useRef(0);
  const [targets, setTargets] = useState<PopcornTarget[]>([]);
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
    const initial = createPopcornTargets(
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
    const spawned = createPopcornTarget(rect.width, rect.height, TARGET_SIZE);

    setTargets((prev) => {
      const next = prev.map((t) => (t.id === id ? spawned : t));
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
    const hit = findTargetAt(targetsRef.current, rect, x, y, HIT_SLOP);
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
      lastTimeRef.current = 0;
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;
      const last = lastTimeRef.current || now;
      lastTimeRef.current = now;
      const dt = Math.min((now - last) / 16.67, 2);

      const bounds = el.getBoundingClientRect();
      const minX = 8;
      const minY = 8;
      const maxX = bounds.width - TARGET_SIZE - 8;
      const maxY = bounds.height - TARGET_SIZE - 8;

      const next = targetsRef.current.map((t) => {
        let { x, y, vx, vy } = t;

        vy += GRAVITY * dt;
        x += vx * dt;
        y += vy * dt;

        const travel = Math.max(maxY - minY, 160) * PEAK_RATIO;
        const pop = bounceSpeed(travel);

        if (x < minX) {
          x = minX;
          vx = Math.abs(vx);
        } else if (x > maxX) {
          x = maxX;
          vx = -Math.abs(vx);
        }

        if (y < minY) {
          y = minY;
          vy = Math.abs(vy);
        } else if (y > maxY) {
          y = maxY;
          vy = -pop;
        }

        vx = Math.max(-4.8, Math.min(4.8, vx));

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
