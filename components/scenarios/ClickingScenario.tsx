"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playHitSound } from "@/lib/sounds";
import { findTargetAt } from "@/lib/hit-test";
import { createTarget, createTargets } from "@/lib/target-utils";
import type { ClickingStats, TargetPosition } from "@/lib/types";

const TARGET_COUNT = 6;
const TARGET_SIZE = 48;

interface ClickingScenarioProps {
  isPlaying: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onRegisterShoot: (handler: (() => void) | null) => void;
  onStatsChange: (stats: ClickingStats) => void;
}

export function ClickingScenario({
  isPlaying,
  getCrosshairPos,
  onRegisterShoot,
  onStatsChange,
}: ClickingScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef<TargetPosition[]>([]);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const [targets, setTargets] = useState<TargetPosition[]>([]);
  const [hits, setHits] = useState(0);
  const [ready, setReady] = useState(false);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const init = () => {
      const rect = el.getBoundingClientRect();
      const initial = createTargets(TARGET_COUNT, rect.width, rect.height, TARGET_SIZE);
      targetsRef.current = initial;
      setTargets(initial);
      setReady(true);
    };

    init();
    const observer = new ResizeObserver(init);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    onStatsChange({ category: "clicking", hits });
  }, [hits, onStatsChange]);

  const handleHit = useCallback((id: string) => {
    playHitSound();
    setHits((h) => h + 1);

    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const newTarget = createTarget(rect.width, rect.height, TARGET_SIZE);

    setTargets((prev) => {
      const next = prev.map((t) => (t.id === id ? newTarget : t));
      targetsRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!ready) return;

    const shoot = () => {
      if (!isPlayingRef.current) return;

      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const { x, y } = getCrosshairPosRef.current();
      const hit = findTargetAt(targetsRef.current, rect, x, y);
      if (hit) handleHit(hit.id);
    };

    onRegisterShoot(shoot);
    return () => onRegisterShoot(null);
  }, [ready, handleHit, onRegisterShoot]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      {ready &&
        targets.map((t) => (
          <Target key={t.id} x={t.x} y={t.y} size={t.size} />
        ))}
    </div>
  );
}
