"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HumanoidTarget, type HumanoidPose } from "@/components/HumanoidTarget";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnHumanoid } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BODY_W = 92;
const STAND_H = 210;
const CROUCH_SCALE = 0.55;
const GROUND_MARGIN = 72;
const JUMP_APEX_SCREEN_RATIO = 0.46;
const BASE_SPEED = 4.2;
const FIRE_RATE_MS = 90;
const HIT_PADDING = 12;

const JUMP_DURATION_MS = 1080;
const ACTION_COOLDOWN_MIN_MS = 260;
const ACTION_COOLDOWN_RANGE_MS = 420;
const CROUCH_DURATION_MIN_MS = 380;
const CROUCH_DURATION_RANGE_MS = 320;

type Action = "jump" | "crouch" | "strafe";

interface HumanoidState {
  x: number;
  groundY: number;
  vx: number;
  pose: HumanoidPose;
  jumpT: number;
  jumpMaxLift: number;
  actionUntil: number;
  nextActionAt: number;
}

function pickAction(): Action {
  const r = Math.random();
  if (r < 0.38) return "jump";
  if (r < 0.72) return "crouch";
  return "strafe";
}

/** 頂点で人型の中心が画面中部付近になるジャンプカーブ */
function jumpOffset(t: number, maxLift: number): number {
  let phase: number;
  if (t < 0.24) {
    phase = (t / 0.24) * 0.42;
  } else if (t < 0.68) {
    phase = 0.42 + ((t - 0.24) / 0.44) * 0.16;
  } else {
    phase = 0.58 + ((t - 0.68) / 0.32) * 0.42;
  }
  return Math.sin(Math.PI * phase) * maxLift;
}

function maxJumpLift(groundY: number, screenHeight: number): number {
  const targetCenterY = screenHeight * JUMP_APEX_SCREEN_RATIO;
  return Math.max(100, groundY - STAND_H / 2 - targetCenterY);
}

interface TrackingHumanoidScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingHumanoidScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingHumanoidScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef<number>(0);
  const lastSoundRef = useRef<number>(0);
  const stateRef = useRef<HumanoidState>({
    x: 200,
    groundY: 300,
    vx: BASE_SPEED,
    pose: "stand",
    jumpT: 0,
    jumpMaxLift: 400,
    actionUntil: 0,
    nextActionAt: 0,
  });
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [renderState, setRenderState] = useState({
    x: 200,
    groundY: 300,
    pose: "stand" as HumanoidPose,
    jumpOffset: 0,
  });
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
    const groundY = rect.height - GROUND_MARGIN;

    stateRef.current = {
      x: rect.width / 2,
      groundY,
      vx: BASE_SPEED * (Math.random() > 0.5 ? 1 : -1),
      pose: "stand",
      jumpT: 0,
      jumpMaxLift: maxJumpLift(groundY, rect.height),
      actionUntil: 0,
      nextActionAt: performance.now() + 220 + Math.random() * 280,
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
      const s = stateRef.current;
      const pad = BODY_W / 2 + 40;

      s.groundY = bounds.height - GROUND_MARGIN;

      if (s.pose === "jump") {
        s.jumpT = Math.min(1, s.jumpT + dt / JUMP_DURATION_MS);
        if (now >= s.actionUntil) {
          s.pose = "stand";
          s.jumpT = 0;
        }
      } else if (s.pose === "crouch") {
        if (now >= s.actionUntil) {
          s.pose = "stand";
        }
      } else if (now >= s.nextActionAt) {
        const action = pickAction();
        if (action === "jump") {
          s.pose = "jump";
          s.jumpT = 0;
          s.jumpMaxLift = maxJumpLift(s.groundY, bounds.height);
          s.actionUntil = now + JUMP_DURATION_MS;
        } else if (action === "crouch") {
          s.pose = "crouch";
          s.actionUntil =
            now + CROUCH_DURATION_MIN_MS + Math.random() * CROUCH_DURATION_RANGE_MS;
        } else {
          s.vx =
            (Math.random() > 0.5 ? 1 : -1) *
            BASE_SPEED *
            (1.15 + Math.random() * 0.85);
        }
        s.nextActionAt =
          now + ACTION_COOLDOWN_MIN_MS + Math.random() * ACTION_COOLDOWN_RANGE_MS;
      }

      s.x += s.vx;

      if (s.x < pad) {
        s.x = pad;
        s.vx = Math.abs(s.vx);
      } else if (s.x > bounds.width - pad) {
        s.x = bounds.width - pad;
        s.vx = -Math.abs(s.vx);
      }

      if (Math.random() < 0.012 && s.pose === "stand") {
        s.vx *= -1;
      }

      const currentJump =
        s.pose === "jump" ? jumpOffset(s.jumpT, s.jumpMaxLift) : 0;
      const currentHeight =
        s.pose === "crouch" ? STAND_H * CROUCH_SCALE : STAND_H;

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnHumanoid(
        s.x,
        s.groundY,
        BODY_W,
        currentHeight,
        currentJump,
        cx,
        cy,
        bounds,
        HIT_PADDING,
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
      setRenderState({
        x: s.x,
        groundY: s.groundY,
        pose: s.pose,
        jumpOffset: currentJump,
      });
      reportStats();

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats]);

  return (
    <div ref={containerRef} className="game-area relative h-full w-full">
      <div
        className="pointer-events-none absolute inset-x-0 border-t border-cyan-500/10"
        style={{ top: renderState.groundY }}
      />

      <HumanoidTarget
        x={renderState.x}
        groundY={renderState.groundY}
        width={BODY_W}
        standHeight={STAND_H}
        crouchScale={CROUCH_SCALE}
        pose={renderState.pose}
        jumpOffset={renderState.jumpOffset}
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
