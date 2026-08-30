"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Target } from "@/components/Target";
import { playHitSound, playMissSound, playSwitchSound } from "@/lib/sounds";
import { findTargetAt } from "@/lib/hit-test";
import { createTargets } from "@/lib/target-utils";
import type { SwitchingStats, TargetPosition } from "@/lib/types";

const TARGET_COUNT = 4;
const TARGET_SIZE = 52;

interface SwitchingScenarioProps {
  isPlaying: boolean;
  getCrosshairPos: () => { x: number; y: number };
  onRegisterShoot: (handler: (() => void) | null) => void;
  onStatsChange: (stats: SwitchingStats) => void;
}

export function SwitchingScenario({
  isPlaying,
  getCrosshairPos,
  onRegisterShoot,
  onStatsChange,
}: SwitchingScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef<TargetPosition[]>([]);
  const activeIdRef = useRef("");
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);
  const [targets, setTargets] = useState<TargetPosition[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [ready, setReady] = useState(false);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    targetsRef.current = targets;
  }, [targets]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  const pickActive = useCallback((ids: string[], exclude?: string) => {
    const pool = exclude ? ids.filter((id) => id !== exclude) : ids;
    return pool[Math.floor(Math.random() * pool.length)];
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const init = () => {
      const rect = el.getBoundingClientRect();
      const newTargets = createTargets(
        TARGET_COUNT,
        rect.width,
        rect.height,
        TARGET_SIZE,
      );
      targetsRef.current = newTargets;
      activeIdRef.current = newTargets[0].id;
      setTargets(newTargets);
      setActiveId(newTargets[0].id);
      setReady(true);
    };

    init();
    const observer = new ResizeObserver(init);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const total = hits + misses;
    onStatsChange({
      category: "switching",
      hits,
      misses,
      accuracy: total > 0 ? Math.round((hits / total) * 100) : 100,
    });
  }, [hits, misses, onStatsChange]);

  useEffect(() => {
    if (!ready) return;

    const shoot = () => {
      if (!isPlayingRef.current) return;

      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const { x, y } = getCrosshairPosRef.current();
      const hit = findTargetAt(targetsRef.current, rect, x, y);
      const currentActiveId = activeIdRef.current;

      if (hit) {
        if (hit.id === currentActiveId) {
          playHitSound();
          playSwitchSound();
          setHits((h) => h + 1);
          const nextActive = pickActive(
            targetsRef.current.map((t) => t.id),
            currentActiveId,
          );
          activeIdRef.current = nextActive;
          setActiveId(nextActive);
        } else {
          playMissSound();
          setMisses((m) => m + 1);
        }
      } else {
        playMissSound();
        setMisses((m) => m + 1);
      }
    };

    onRegisterShoot(shoot);
    return () => onRegisterShoot(null);
  }, [ready, pickActive, onRegisterShoot]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      {ready &&
        targets.map((t) => (
          <Target
            key={t.id}
            x={t.x}
            y={t.y}
            size={t.size}
            active={t.id === activeId}
          />
        ))}
    </div>
  );
}
