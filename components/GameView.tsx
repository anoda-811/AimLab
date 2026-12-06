"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isOptionsPressed, pollGamepad } from "@/lib/gamepad";
import { useAimInput } from "@/hooks/useAimInput";
import { computeScore, formatTime } from "@/lib/scoring";
import type { Settings } from "@/lib/settings";
import type { GameResult, GameStats, Scenario } from "@/lib/types";
import { SpaceBackground } from "./SpaceBackground";
import { ClickingScenario } from "./scenarios/ClickingScenario";
import { ClickingPasuScenario } from "./scenarios/ClickingPasuScenario";
import { ClickingFloatScenario } from "./scenarios/ClickingFloatScenario";
import { ClickingPopcornScenario } from "./scenarios/ClickingPopcornScenario";
import { TrackingScenario } from "./scenarios/TrackingScenario";
import { TrackingBarScenario } from "./scenarios/TrackingBarScenario";
import { TrackingBallScenario } from "./scenarios/TrackingBallScenario";
import { TrackingHumanoidScenario } from "./scenarios/TrackingHumanoidScenario";
import { TrackingStrafeScenario } from "./scenarios/TrackingStrafeScenario";
import { TrackingRawScenario } from "./scenarios/TrackingRawScenario";
import { TrackingOrbitScenario } from "./scenarios/TrackingOrbitScenario";
import { TrackingStairsScenario } from "./scenarios/TrackingStairsScenario";
import { SwitchingScenario } from "./scenarios/SwitchingScenario";
import { PauseMenu } from "./PauseMenu";

interface GameViewProps {
  scenario: Scenario;
  settings: Settings;
  onFinish: (result: GameResult) => void;
  onBack: () => void;
  onRestart: () => void;
}

export function GameView({
  scenario,
  settings,
  onFinish,
  onBack,
  onRestart,
}: GameViewProps) {
  const [timeLeft, setTimeLeft] = useState(scenario.duration);
  const [finished, setFinished] = useState(false);
  const [paused, setPaused] = useState(false);
  const [liveStats, setLiveStats] = useState<GameStats | null>(null);
  const [isFiring, setIsFiring] = useState(false);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const shootRef = useRef<(() => void) | null>(null);
  const finishedRef = useRef(false);
  const pausedRef = useRef(false);
  const sessionActiveRef = useRef(false);
  const isFiringRef = useRef(false);
  const mouseFiringRef = useRef(false);
  const padFiringRef = useRef(false);
  const statsRef = useRef<GameStats | null>(null);

  const isTracking = scenario.category === "tracking";

  const syncFiring = useCallback(() => {
    const firing = mouseFiringRef.current || padFiringRef.current;
    if (isFiringRef.current === firing) return;
    isFiringRef.current = firing;
    setIsFiring(firing);
  }, []);

  const handleSessionActiveChange = useCallback((active: boolean) => {
    sessionActiveRef.current = active;
    if (!active) {
      mouseFiringRef.current = false;
      padFiringRef.current = false;
      syncFiring();
    }
  }, [syncFiring]);

  const handleFireEdge = useCallback(() => {
    if (finishedRef.current || !sessionActiveRef.current) return;
    shootRef.current?.();
  }, []);

  const handleFireHoldChange = useCallback((held: boolean) => {
    if (!sessionActiveRef.current) return;
    if (padFiringRef.current === held) return;
    padFiringRef.current = held;
    syncFiring();
  }, [syncFiring]);

  const {
    crosshairRef,
    getPosition,
    exitInput,
    startSession,
    isActive,
    isLocked,
    gamepadConnected,
    gamepadName,
    gamepadDebug,
    initPosition,
  } = useAimInput({
    sensitivity: settings.sensitivity,
    enabled: !finished && !paused,
    onFireEdge: isTracking ? undefined : handleFireEdge,
    onFireHoldChange: isTracking ? handleFireHoldChange : undefined,
    onSessionActiveChange: handleSessionActiveChange,
    useFireHold: isTracking,
    fireRepeatWhileHeld: !isTracking,
  });

  finishedRef.current = finished;
  pausedRef.current = paused;
  const isPlaying = isActive && !finished && !paused;

  useEffect(() => {
    initPosition();
    setFinished(false);
    finishedRef.current = false;
    setPaused(false);
    setTimeLeft(scenario.duration);
    statsRef.current = null;
    setLiveStats(null);
    setIsFiring(false);
    isFiringRef.current = false;
    mouseFiringRef.current = false;
    padFiringRef.current = false;
  }, [scenario.id, scenario.duration, initPosition]);

  const handleTimeUp = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinished(true);
    exitInput();

    const stats = statsRef.current;
    if (!stats) return;

    const { score, detail } = computeScore(stats);
    onFinish({
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      category: scenario.category,
      score,
      detail,
      stats,
      isNewHighScore: false,
    });
  }, [scenario, onFinish, exitInput]);

  const handleTimeUpRef = useRef(handleTimeUp);
  handleTimeUpRef.current = handleTimeUp;

  useEffect(() => {
    if (!isPlaying) return;

    const id = setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);

    return () => clearInterval(id);
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying || timeLeft > 0) return;
    handleTimeUpRef.current();
  }, [timeLeft, isPlaying]);

  const openPause = useCallback(() => {
    mouseFiringRef.current = false;
    padFiringRef.current = false;
    syncFiring();
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setPaused(true);
  }, [syncFiring]);

  const closePause = useCallback(() => {
    setPaused(false);
  }, []);

  const handleLeave = useCallback(() => {
    exitInput();
    onBack();
  }, [exitInput, onBack]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (finishedRef.current) return;
      setPaused((p) => {
        if (p) return false;
        mouseFiringRef.current = false;
        padFiringRef.current = false;
        syncFiring();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        return true;
      });
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [syncFiring]);

  useEffect(() => {
    if (finished) return;

    let raf = 0;
    let primed = false;
    let wasOptions = false;

    const tick = () => {
      const pad = pollGamepad();
      if (pad) {
        const options = isOptionsPressed(pad);
        if (primed && options && !wasOptions) {
          setPaused((p) => {
            if (p) return false;
            mouseFiringRef.current = false;
            padFiringRef.current = false;
            syncFiring();
            if (document.pointerLockElement) {
              document.exitPointerLock();
            }
            return true;
          });
        }
        wasOptions = options;
        primed = true;
      } else {
        primed = false;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [finished, syncFiring]);

  useEffect(() => {
    return () => exitInput();
  }, [exitInput]);

  useEffect(() => {
    if (!isTracking) return;

    const setMouseFiring = (down: boolean) => {
      mouseFiringRef.current = down;
      syncFiring();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!sessionActiveRef.current || finishedRef.current || pausedRef.current) return;
      setMouseFiring(true);
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      setMouseFiring(false);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", () => setMouseFiring(false));

    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [isTracking, syncFiring]);

  const handleStatsChange = useCallback((stats: GameStats) => {
    statsRef.current = stats;
    setLiveStats(stats);
  }, []);

  const registerShoot = useCallback((handler: (() => void) | null) => {
    shootRef.current = handler;
  }, []);

  const handleGameAreaMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (finishedRef.current || pausedRef.current) return;
    if (!isActive) {
      startSession(gameAreaRef.current ?? undefined);
      if (isTracking) {
        mouseFiringRef.current = true;
        syncFiring();
      }
      return;
    }
    if (!isTracking) {
      shootRef.current?.();
    }
  };

  const renderStats = () => {
    if (!liveStats) return null;

    if (liveStats.category === "tracking") {
      return (
        <>
          <Stat label="ヒット" value={String(liveStats.hits)} />
          <Stat label="精度" value={`${liveStats.accuracy}%`} />
        </>
      );
    }

    if (liveStats.category === "switching") {
      return (
        <>
          <Stat label="ヒット" value={String(liveStats.hits)} />
          <Stat label="ミス" value={String(liveStats.misses)} />
          <Stat label="精度" value={`${liveStats.accuracy}%`} />
        </>
      );
    }

    return <Stat label="ヒット" value={String(liveStats.hits)} />;
  };

  const startHint = "クリックまたはコントローラーで開始";

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <SpaceBackground />

      <div className="absolute inset-0 z-10 flex flex-col">
        <header className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-4">
            <button type="button" onClick={openPause} className="btn-ghost text-xs">
              ← メニュー
            </button>
            <div>
              <div className="text-xs uppercase tracking-widest text-cyan-500/70">
                {scenario.category}
              </div>
              <div className="text-sm font-semibold text-white">
                {scenario.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-5">
            {gamepadConnected && (
              <Stat
                label="PAD"
                value="接続中"
                title={gamepadName ?? undefined}
              />
            )}
            <Stat
              label="残り"
              value={formatTime(timeLeft)}
              highlight={timeLeft <= 10}
            />
            <Stat label="感度" value={settings.sensitivity.toFixed(1)} />
            {renderStats()}
          </div>
        </header>

        <div
          ref={gameAreaRef}
          className="relative flex-1"
          onMouseDown={handleGameAreaMouseDown}
        >
          {scenario.category === "clicking" && scenario.id === "click-pasu" && (
            <ClickingPasuScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "clicking" && scenario.id === "click-float" && (
            <ClickingFloatScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "clicking" && scenario.id === "click-popcorn" && (
            <ClickingPopcornScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "clicking" &&
            scenario.id !== "click-float" &&
            scenario.id !== "click-popcorn" &&
            scenario.id !== "click-pasu" && (
            <ClickingScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {(scenario.category === "tracking" &&
            (scenario.id === "track-bar" ||
              scenario.id === "track-bar-adv" ||
              scenario.id === "track-bar-switch")) && (
            <TrackingBarScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
              minSpeed={scenario.id === "track-bar-adv" ? 4.6 : 0.9}
              maxSpeed={scenario.id === "track-bar-adv" ? 12.2 : 7.8}
              reverseMidPath={scenario.id === "track-bar-switch"}
              holdMinMs={scenario.id === "track-bar-switch" ? 700 : 1500}
              holdMaxMs={scenario.id === "track-bar-switch" ? 1600 : 2500}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-ball" && (
            <TrackingBallScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-human" && (
            <TrackingHumanoidScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-strafe" && (
            <TrackingStrafeScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-raw" && (
            <TrackingRawScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-stairs" && (
            <TrackingStairsScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-orbit" && (
            <TrackingOrbitScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" &&
            scenario.id !== "track-bar" &&
            scenario.id !== "track-bar-adv" &&
            scenario.id !== "track-bar-switch" &&
            scenario.id !== "track-ball" &&
            scenario.id !== "track-human" &&
            scenario.id !== "track-strafe" &&
            scenario.id !== "track-orbit" &&
            scenario.id !== "track-stairs" &&
            scenario.id !== "track-raw" && (
            <TrackingScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              isFiringRef={isFiringRef}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "switching" && (
            <SwitchingScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}

          {!isActive && !finished && !paused && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/40">
              <button
                type="button"
                onClick={() => startSession(gameAreaRef.current ?? undefined)}
                className="btn-primary z-20"
              >
                開始
              </button>

              <p className="pointer-events-none rounded border border-cyan-500/30 bg-black/60 px-6 py-3 text-sm text-cyan-300">
                {startHint}
              </p>

              <p className="pointer-events-none text-xs text-slate-500">
                マウス + コントローラー同時操作OK
                {gamepadConnected && " · 右スティック + R1 · Optionsでメニュー"}
              </p>

              {gamepadConnected && gamepadDebug && (
                <div className="pointer-events-none max-h-32 overflow-auto rounded bg-black/50 px-3 py-2 font-mono text-[10px] text-slate-500">
                  {gamepadDebug.slots.map((slot) => (
                    <div key={slot.index} className="mb-1">
                      [{slot.index}] axes: [{slot.axes.join(", ")}] btn: [
                      {slot.pressedButtons.join(", ") || "—"}]
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {paused && !finished && (
        <PauseMenu
          onResume={closePause}
          onRestart={onRestart}
          onLeave={handleLeave}
        />
      )}

      <div
        ref={crosshairRef}
        className={`crosshair pointer-events-none fixed z-50 ${paused ? "hidden" : ""}`}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  highlight = false,
  title,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  title?: string;
}) {
  return (
    <div className="text-right" title={title}>
      <div className="text-[10px] uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div
        className={`font-mono text-sm font-bold ${highlight ? "text-red-400" : "text-cyan-300"}`}
      >
        {value}
      </div>
    </div>
  );
}
