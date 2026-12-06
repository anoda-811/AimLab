"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HumanoidTarget, type HumanoidPose } from "@/components/HumanoidTarget";
import { playTrackingHitSound } from "@/lib/sounds";
import { isPointOnHumanoid } from "@/lib/hit-test";
import type { TrackingStats } from "@/lib/types";

const BODY_W = 68;
const STAND_H = 158;
const CROUCH_SCALE = 0.58;
const FIRE_RATE_MS = 90;
const HIT_PADDING = 10;
const PLATFORM_THICK = 18;
const COVER_PAD = 36;

const STRAFE_MIN = 0.28;
const STRAFE_MAX = 0.58;
const CLIMB_UP = 0.36;
const CLIMB_DOWN = 0.55;
const PEEK_SPEED = 0.92;
const GRAVITY = 0.00235;
const JUMP_MS = 720;
const JUMP_LIFT = 78;

type PlatformId = "ground" | "midL" | "midR" | "top";
type Mode = "strafe" | "goto" | "climb" | "peek" | "drop" | "jump";

interface Platform {
  id: PlatformId;
  x0: number;
  x1: number;
  y: number;
}

interface Stair {
  from: PlatformId;
  to: PlatformId;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

interface Cover {
  platform: PlatformId;
  x: number;
  w: number;
  h: number;
}

interface Arena {
  w: number;
  h: number;
  platforms: Record<PlatformId, Platform>;
  stairs: Stair[];
  covers: Cover[];
}

interface BotState {
  platform: PlatformId;
  x: number;
  y: number;
  vx: number;
  pose: HumanoidPose;
  jumpT: number;
  facing: 1 | -1;
  mode: Mode;
  modeUntil: number;
  nextDecisionAt: number;
  gotoX: number;
  climb: { ax: number; ay: number; bx: number; by: number; t: number; to: PlatformId } | null;
  peekFrom: number;
  peekTo: number;
  peekT: number;
  dropVy: number;
  dropTargetY: number;
  dropTarget: PlatformId;
  path: PlatformId[];
}

const NEIGHBORS: Record<PlatformId, PlatformId[]> = {
  ground: ["midL", "midR"],
  midL: ["ground", "top"],
  midR: ["ground", "top"],
  top: ["midL", "midR"],
};

const PLATFORM_IDS: PlatformId[] = ["ground", "midL", "midR", "top"];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function randomStrafeSpeed(dir?: number) {
  const sign = dir ?? (Math.random() > 0.5 ? 1 : -1);
  return sign * rand(STRAFE_MIN, STRAFE_MAX);
}

function buildArena(w: number, h: number): Arena {
  const plat = (id: PlatformId, x0: number, x1: number, y: number): Platform => ({
    id,
    x0: x0 * w,
    x1: x1 * w,
    y: y * h,
  });

  const platforms: Record<PlatformId, Platform> = {
    ground: plat("ground", 0.04, 0.96, 0.9),
    midL: plat("midL", 0.05, 0.4, 0.63),
    midR: plat("midR", 0.6, 0.95, 0.55),
    top: plat("top", 0.26, 0.74, 0.3),
  };

  const stairs: Stair[] = [
    {
      from: "ground",
      to: "midL",
      ax: 0.17 * w,
      ay: platforms.ground.y,
      bx: 0.32 * w,
      by: platforms.midL.y,
    },
    {
      from: "ground",
      to: "midR",
      ax: 0.83 * w,
      ay: platforms.ground.y,
      bx: 0.68 * w,
      by: platforms.midR.y,
    },
    {
      from: "midL",
      to: "top",
      ax: 0.36 * w,
      ay: platforms.midL.y,
      bx: 0.4 * w,
      by: platforms.top.y,
    },
    {
      from: "midR",
      to: "top",
      ax: 0.64 * w,
      ay: platforms.midR.y,
      bx: 0.6 * w,
      by: platforms.top.y,
    },
  ];

  const covers: Cover[] = [
    { platform: "ground", x: 0.5 * w, w: 0.075 * w, h: 0.09 * h },
    { platform: "midL", x: 0.18 * w, w: 0.055 * w, h: 0.1 * h },
    { platform: "midR", x: 0.82 * w, w: 0.055 * w, h: 0.1 * h },
    { platform: "top", x: 0.5 * w, w: 0.06 * w, h: 0.095 * h },
  ];

  return { w, h, platforms, stairs, covers };
}

function findPath(from: PlatformId, to: PlatformId): PlatformId[] | null {
  if (from === to) return [from];
  const queue: PlatformId[][] = [[from]];
  const seen = new Set<PlatformId>([from]);
  while (queue.length) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    for (const next of NEIGHBORS[last]) {
      if (seen.has(next)) continue;
      const nextPath = [...path, next];
      if (next === to) return nextPath;
      seen.add(next);
      queue.push(nextPath);
    }
  }
  return null;
}

function findStair(arena: Arena, from: PlatformId, to: PlatformId): Stair | null {
  return (
    arena.stairs.find(
      (s) => (s.from === from && s.to === to) || (s.from === to && s.to === from),
    ) ?? null
  );
}

function climbEnds(stair: Stair, from: PlatformId) {
  if (stair.from === from) {
    return { ax: stair.ax, ay: stair.ay, bx: stair.bx, by: stair.by, to: stair.to };
  }
  return { ax: stair.bx, ay: stair.by, bx: stair.ax, by: stair.ay, to: stair.from };
}

function clampToPlatform(x: number, platform: Platform) {
  return Math.max(platform.x0 + BODY_W / 2, Math.min(platform.x1 - BODY_W / 2, x));
}

function jumpOffset(t: number) {
  return Math.sin(Math.PI * Math.min(1, t)) * JUMP_LIFT;
}

function coversOn(arena: Arena, id: PlatformId) {
  return arena.covers.filter((c) => c.platform === id);
}

function beginClimb(
  bot: BotState,
  arenaNow: Arena,
  from: PlatformId,
  to: PlatformId,
) {
  const stair = findStair(arenaNow, from, to);
  if (!stair) {
    bot.mode = "strafe";
    bot.path = [];
    return;
  }
  const ends = climbEnds(stair, from);
  bot.gotoX = ends.ax;
  bot.mode = "goto";
  bot.climb = { ...ends, t: 0, to };
  bot.pose = "stand";
  bot.vx = Math.sign(ends.ax - bot.x) * rand(STRAFE_MIN, STRAFE_MAX) || STRAFE_MIN;
}

function startRelocate(bot: BotState, arenaNow: Arena) {
  const others = PLATFORM_IDS.filter((id) => id !== bot.platform);
  const dest = others[Math.floor(Math.random() * others.length)];
  const path = findPath(bot.platform, dest);
  if (!path || path.length < 2) return;
  bot.path = path.slice(1);
  const next = bot.path[0];
  const canDrop =
    bot.platform !== "ground" && next === "ground" && Math.random() < 0.55;
  if (canDrop || (bot.platform === "top" && Math.random() < 0.28)) {
    bot.mode = "drop";
    bot.pose = "jump";
    bot.dropVy = -0.18;
    bot.dropTarget = "ground";
    bot.dropTargetY = arenaNow.platforms.ground.y;
    bot.vx = randomStrafeSpeed(bot.x > arenaNow.w / 2 ? -1 : 1) * 0.7;
    bot.path = [];
    return;
  }
  beginClimb(bot, arenaNow, bot.platform, next);
}

function startPeek(bot: BotState, arenaNow: Arena, now: number) {
  const local = coversOn(arenaNow, bot.platform);
  if (!local.length) {
    bot.vx *= -1;
    bot.nextDecisionAt = now + rand(500, 1100);
    return;
  }
  const cover = local[Math.floor(Math.random() * local.length)];
  const left = cover.x - cover.w / 2 - COVER_PAD;
  const right = cover.x + cover.w / 2 + COVER_PAD;
  const plat = arenaNow.platforms[bot.platform];
  const toLeft = clampToPlatform(left, plat);
  const toRight = clampToPlatform(right, plat);
  const goRight = bot.x <= cover.x;
  bot.x = goRight ? toLeft : toRight;
  bot.peekFrom = bot.x;
  bot.peekTo = goRight ? toRight : toLeft;
  bot.peekT = 0;
  bot.mode = "peek";
  bot.pose = "crouch";
  bot.modeUntil = now + rand(140, 260);
}

interface TrackingStairsScenarioProps {
  isPlaying: boolean;
  isFiring: boolean;
  isFiringRef: React.RefObject<boolean>;
  getCrosshairPos: () => { x: number; y: number };
  onStatsChange: (stats: TrackingStats) => void;
}

export function TrackingStairsScenario({
  isPlaying,
  isFiring,
  isFiringRef,
  getCrosshairPos,
  onStatsChange,
}: TrackingStairsScenarioProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef(0);
  const startTimeRef = useRef(0);
  const onTargetMsRef = useRef(0);
  const hitsRef = useRef(0);
  const lastFrameRef = useRef(0);
  const lastSoundRef = useRef(0);
  const startedRef = useRef(false);
  const arenaRef = useRef<Arena>(buildArena(1280, 720));
  const botRef = useRef<BotState | null>(null);
  const getCrosshairPosRef = useRef(getCrosshairPos);
  const isPlayingRef = useRef(isPlaying);

  getCrosshairPosRef.current = getCrosshairPos;
  isPlayingRef.current = isPlaying;

  const [arena, setArena] = useState<Arena>(arenaRef.current);
  const [render, setRender] = useState({
    x: 400,
    y: 640,
    pose: "stand" as HumanoidPose,
    jumpOffset: 0,
    facing: 1 as 1 | -1,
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

  const spawnBot = useCallback((nextArena: Arena, now: number): BotState => {
    const ground = nextArena.platforms.ground;
    const x = clampToPlatform(ground.x0 + (ground.x1 - ground.x0) * 0.28, ground);
    return {
      platform: "ground",
      x,
      y: ground.y,
      vx: randomStrafeSpeed(),
      pose: "stand",
      jumpT: 0,
      facing: 1,
      mode: "strafe",
      modeUntil: 0,
      nextDecisionAt: now + rand(480, 900),
      gotoX: x,
      climb: null,
      peekFrom: x,
      peekTo: x,
      peekT: 0,
      dropVy: 0,
      dropTargetY: ground.y,
      dropTarget: "ground",
      path: [],
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      cancelAnimationFrame(animRef.current);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const now = performance.now();
    const rect = el.getBoundingClientRect();
    const nextArena = buildArena(rect.width, rect.height);
    arenaRef.current = nextArena;
    setArena(nextArena);

    if (!startedRef.current || !botRef.current) {
      botRef.current = spawnBot(nextArena, now);
      onTargetMsRef.current = 0;
      hitsRef.current = 0;
      lastSoundRef.current = 0;
      startTimeRef.current = now;
      startedRef.current = true;
    } else {
      const bot = botRef.current;
      const plat = nextArena.platforms[bot.platform];
      bot.y = plat.y;
      bot.x = clampToPlatform(bot.x, plat);
    }

    lastFrameRef.current = now;

    const tick = (t: number) => {
      if (!isPlayingRef.current) return;
      const dt = Math.min(32, t - lastFrameRef.current);
      lastFrameRef.current = t;

      const bounds = el.getBoundingClientRect();
      const arenaNow = buildArena(bounds.width, bounds.height);
      arenaRef.current = arenaNow;
      const bot = botRef.current;
      if (!bot) return;

      const plat = arenaNow.platforms[bot.platform];

      if (bot.mode === "strafe") {
        bot.y = plat.y;
        bot.x += bot.vx * dt;
        if (bot.x < plat.x0 + BODY_W / 2) {
          bot.x = plat.x0 + BODY_W / 2;
          bot.vx = Math.abs(bot.vx);
        } else if (bot.x > plat.x1 - BODY_W / 2) {
          bot.x = plat.x1 - BODY_W / 2;
          bot.vx = -Math.abs(bot.vx);
        }
        if (Math.random() < 0.006) bot.vx *= -1;

        if (t >= bot.nextDecisionAt) {
          const roll = Math.random();
          if (roll < 0.4) {
            startRelocate(bot, arenaNow);
          } else if (roll < 0.62) {
            startPeek(bot, arenaNow, t);
          } else if (roll < 0.74 && bot.platform !== "ground") {
            bot.mode = "drop";
            bot.pose = "jump";
            bot.dropVy = -0.12;
            bot.dropTarget = "ground";
            bot.dropTargetY = arenaNow.platforms.ground.y;
            bot.vx = randomStrafeSpeed();
            bot.path = [];
          } else if (roll < 0.84) {
            bot.mode = "jump";
            bot.pose = "jump";
            bot.jumpT = 0;
            bot.modeUntil = t + JUMP_MS;
            bot.vx = randomStrafeSpeed(Math.sign(bot.vx) || 1);
          } else {
            bot.vx = randomStrafeSpeed(Math.random() < 0.65 ? -Math.sign(bot.vx) || 1 : undefined);
            bot.nextDecisionAt = t + rand(700, 1600);
          }
          if (bot.mode === "strafe") {
            bot.nextDecisionAt = t + rand(700, 1700);
          }
        }
      } else if (bot.mode === "goto" && bot.climb) {
        bot.y = plat.y;
        const dir = Math.sign(bot.climb.ax - bot.x) || 1;
        const speed = Math.max(STRAFE_MIN, Math.abs(bot.vx));
        bot.vx = dir * speed;
        bot.x += bot.vx * dt;
        if (Math.abs(bot.x - bot.climb.ax) < 10) {
          bot.x = bot.climb.ax;
          bot.mode = "climb";
          bot.climb.t = 0;
          bot.pose = "stand";
        }
      } else if (bot.mode === "climb" && bot.climb) {
        const span = Math.hypot(bot.climb.bx - bot.climb.ax, bot.climb.by - bot.climb.ay) || 1;
        const goingUp = bot.climb.by < bot.climb.ay;
        const speed = goingUp ? CLIMB_UP : CLIMB_DOWN;
        bot.climb.t = Math.min(1, bot.climb.t + (speed * dt) / span);
        bot.x = lerp(bot.climb.ax, bot.climb.bx, bot.climb.t);
        bot.y = lerp(bot.climb.ay, bot.climb.by, bot.climb.t);
        bot.vx = bot.climb.bx - bot.climb.ax;
        if (bot.climb.t >= 1) {
          bot.platform = bot.climb.to;
          bot.y = arenaNow.platforms[bot.platform].y;
          bot.x = clampToPlatform(bot.x, arenaNow.platforms[bot.platform]);
          bot.path = bot.path.slice(1);
          bot.climb = null;
          if (bot.path.length) {
            beginClimb(bot, arenaNow, bot.platform, bot.path[0]);
          } else {
            bot.mode = "strafe";
            bot.vx = randomStrafeSpeed();
            bot.nextDecisionAt = t + rand(500, 1400);
          }
        }
      } else if (bot.mode === "peek") {
        bot.y = plat.y;
        if (t < bot.modeUntil) {
          bot.pose = "crouch";
        } else {
          bot.pose = "stand";
          const dist = bot.peekTo - bot.peekFrom;
          const span = Math.max(40, Math.abs(dist));
          bot.peekT = Math.min(1, bot.peekT + (PEEK_SPEED * dt) / span);
          bot.x = lerp(bot.peekFrom, bot.peekTo, bot.peekT);
          bot.vx = dist;
          if (bot.peekT >= 1) {
            bot.x = bot.peekTo;
            bot.mode = "strafe";
            bot.vx = randomStrafeSpeed(Math.sign(dist) || 1);
            bot.nextDecisionAt = t + rand(420, 1100);
          }
        }
      } else if (bot.mode === "drop") {
        bot.dropVy += GRAVITY * dt;
        bot.y += bot.dropVy * dt;
        bot.x += bot.vx * dt;
        bot.pose = "jump";
        const ground = arenaNow.platforms.ground;
        bot.x = clampToPlatform(bot.x, ground);
        if (bot.y >= bot.dropTargetY) {
          bot.y = bot.dropTargetY;
          bot.platform = bot.dropTarget;
          bot.mode = "strafe";
          bot.pose = "stand";
          bot.vx = randomStrafeSpeed();
          bot.nextDecisionAt = t + rand(500, 1200);
        }
      } else if (bot.mode === "jump") {
        bot.y = plat.y;
        bot.jumpT = Math.min(1, bot.jumpT + dt / JUMP_MS);
        bot.x += bot.vx * dt;
        bot.x = clampToPlatform(bot.x, plat);
        if (t >= bot.modeUntil) {
          bot.mode = "strafe";
          bot.pose = "stand";
          bot.jumpT = 0;
          bot.nextDecisionAt = t + rand(380, 1000);
        }
      }

      bot.facing = bot.vx >= 0 ? 1 : -1;
      const lift = bot.mode === "jump" ? jumpOffset(bot.jumpT) : 0;
      const height = bot.pose === "crouch" ? STAND_H * CROUCH_SCALE : STAND_H;

      const { x: cx, y: cy } = getCrosshairPosRef.current();
      const onTarget = isPointOnHumanoid(
        bot.x,
        bot.y,
        BODY_W,
        height,
        lift,
        cx,
        cy,
        bounds,
        HIT_PADDING,
      );
      const firing = isFiringRef.current;

      if (firing && onTarget) {
        onTargetMsRef.current += dt;
        if (t - lastSoundRef.current >= FIRE_RATE_MS) {
          playTrackingHitSound();
          hitsRef.current += 1;
          setHits(hitsRef.current);
          lastSoundRef.current = t;
        }
      }

      setOnTargetNow(firing && onTarget);
      const totalMs = t - startTimeRef.current;
      setAccuracy(Math.round((onTargetMsRef.current / Math.max(1, totalMs)) * 100));
      setRender({
        x: bot.x,
        y: bot.y,
        pose: bot.pose,
        jumpOffset: lift,
        facing: bot.facing,
      });
      reportStats();
      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, reportStats, spawnBot]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || startedRef.current) return;
    const rect = el.getBoundingClientRect();
    const next = buildArena(rect.width, rect.height);
    arenaRef.current = next;
    setArena(next);
    const ground = next.platforms.ground;
    setRender({
      x: clampToPlatform(ground.x0 + (ground.x1 - ground.x0) * 0.28, ground),
      y: ground.y,
      pose: "stand",
      jumpOffset: 0,
      facing: 1,
    });
  }, []);

  const stepCount = 7;

  return (
    <div ref={containerRef} className="game-area relative h-full w-full overflow-hidden">
      <div
        className="arena-floor pointer-events-none absolute inset-x-0 bottom-0"
        style={{ height: `${Math.max(24, arena.h - arena.platforms.ground.y)}px` }}
      />

      {arena.stairs.map((stair) =>
        Array.from({ length: stepCount - 1 }, (_, i) => {
          const t = (i + 1) / stepCount;
          const x = lerp(stair.ax, stair.bx, t);
          const y = lerp(stair.ay, stair.by, t);
          const w = 54;
          return (
            <div
              key={`${stair.from}-${stair.to}-${i}`}
              className="arena-step pointer-events-none absolute"
              style={{
                left: x - w / 2,
                top: y - 10,
                width: w,
                height: 12,
              }}
            />
          );
        }),
      )}

      {PLATFORM_IDS.map((id) => {
        const p = arena.platforms[id];
        return (
          <div
            key={id}
            className="arena-platform pointer-events-none absolute"
            style={{
              left: p.x0,
              top: p.y,
              width: p.x1 - p.x0,
              height: PLATFORM_THICK,
            }}
          />
        );
      })}

      {arena.covers.map((cover, i) => {
        const p = arena.platforms[cover.platform];
        return (
          <div
            key={`cover-${i}`}
            className="arena-cover pointer-events-none absolute"
            style={{
              left: cover.x - cover.w / 2,
              top: p.y - cover.h,
              width: cover.w,
              height: cover.h,
            }}
          />
        );
      })}

      <HumanoidTarget
        x={render.x}
        groundY={render.y}
        width={BODY_W}
        standHeight={STAND_H}
        crouchScale={CROUCH_SCALE}
        pose={render.pose}
        jumpOffset={render.jumpOffset}
        facing={render.facing}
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
