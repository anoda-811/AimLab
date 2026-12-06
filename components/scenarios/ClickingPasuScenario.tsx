"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playHitSound } from "@/lib/sounds";
import { findTargetAt } from "@/lib/hit-test";
import { randomId, randomPosition } from "@/lib/target-utils";
import type { ClickingStats } from "@/lib/types";

const TARGET_COUNT = 6;
const TARGET_SIZE = 46;
const HIT_SLOP = 10;
const BASE_SPEED = 2.7;
const TURN_NOISE = 0.01;
const MAX_TURN = 0.03;
const SNAP_MIN_MS = 260;
const SNAP_MAX_MS = 820;

interface PasuTarget {
  id: string;
  x: number;
  y: number;
  size: number;
  angle: number;
  turn: number;
  speed: number;
  nextSnapAt: number;
}

interface ClickingPasuScenarioProps {
  isPlaying: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onRegisterShoot: (handler: (() => void) | null) => void;
  onStatsChange: (stats: ClickingStats) => void;
}

function snapDelay(): number {
  return SNAP_MIN_MS + Math.random() * (SNAP_MAX_MS - SNAP_MIN_MS);
}

function snapAngle(angle: number): number {
  const roll = Math.random();
  if (roll < 0.3) return angle + Math.PI;
  if (roll < 0.55) return angle + (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
  if (roll < 0.85) return angle + (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 4);
  return Math.random() * Math.PI * 2;
}

function createPasuTarget(
  width: number,
  height: number,
  size: number,
  now: number,
  avoid: PasuTarget[] = [],
): PasuTarget {
  const minDistance = size * 1.7;
  let pos = randomPosition(width, height, size, 48);
  for (let i = 0; i < 40; i++) {
    const tooClose = avoid.some(
      (t) => Math.hypot(t.x - pos.x, t.y - pos.y) < minDistance,
    );
    if (!tooClose) break;
    pos = randomPosition(width, height, size, 48);
  }
  return {
    id: randomId(),
    x: pos.x,
    y: pos.y,
    size,
    angle: Math.random() * Math.PI * 2,
    turn: 0,
    speed: BASE_SPEED * (0.85 + Math.random() * 0.35),
    nextSnapAt: now + snapDelay(),
  };
}

function createPasuTargets(
  count: number,
  width: number,
  height: number,
  size: number,
  now: number,
): PasuTarget[] {
  const targets: PasuTarget[] = [];
  for (let i = 0; i < count; i++) {
    targets.push(createPasuTarget(width, height, size, now, targets));
  }
  return targets;
}

export function ClickingPasuScenario({
  isPlaying,
  getCrosshairPos,
  onRegisterShoot,
  onStatsChange,
}: ClickingPasuScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef<PasuTarget[]>([]);
  const animRef = useRef(0);
  const lastTimeRef = useRef(0);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const pendingShotsRef = useRef(0);
  const [targets, setTargets] = useState<PasuTarget[]>([]);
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
    const initial = createPasuTargets(
      TARGET_COUNT,
      rect.width,
      rect.height,
      TARGET_SIZE,
      performance.now(),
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
    const others = targetsRef.current.filter((t) => t.id !== id);
    const spawned = createPasuTarget(
      rect.width,
      rect.height,
      TARGET_SIZE,
      performance.now(),
      others,
    );

    setTargets(() => {
      const next = others.concat(spawned);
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
      const pad = 8;
      const minX = pad;
      const minY = pad;
      const maxX = bounds.width - TARGET_SIZE - pad;
      const maxY = bounds.height - TARGET_SIZE - pad;

      const next = targetsRef.current.map((t) => {
        let { x, y, angle, turn, speed, nextSnapAt } = t;

        turn += (Math.random() - 0.5) * TURN_NOISE * dt;
        turn *= Math.pow(0.9, dt);
        turn = Math.max(-MAX_TURN, Math.min(MAX_TURN, turn));
        angle += turn * dt;

        if (now >= nextSnapAt) {
          angle = snapAngle(angle);
          turn = 0;
          speed = BASE_SPEED * (0.85 + Math.random() * 0.4);
          nextSnapAt = now + snapDelay();
        }

        speed += (BASE_SPEED - speed) * 0.03 * dt;
        speed = Math.max(2.0, Math.min(3.4, speed));

        x += Math.cos(angle) * speed * dt;
        y += Math.sin(angle) * speed * dt;

        if (x < minX) {
          x = minX;
          angle = Math.PI - angle;
          turn *= -0.4;
        } else if (x > maxX) {
          x = maxX;
          angle = Math.PI - angle;
          turn *= -0.4;
        }

        if (y < minY) {
          y = minY;
          angle = -angle;
          turn *= -0.4;
        } else if (y > maxY) {
          y = maxY;
          angle = -angle;
          turn *= -0.4;
        }

        return { ...t, x, y, angle, turn, speed, nextSnapAt };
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
