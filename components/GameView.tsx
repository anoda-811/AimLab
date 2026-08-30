"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAimInput } from "@/hooks/useAimInput";
import { computeScore, formatTime } from "@/lib/scoring";
import type { Settings } from "@/lib/settings";
import type { GameResult, GameStats, Scenario } from "@/lib/types";
import { SpaceBackground } from "./SpaceBackground";
import { ClickingScenario } from "./scenarios/ClickingScenario";
import { ClickingFloatScenario } from "./scenarios/ClickingFloatScenario";
import { TrackingScenario } from "./scenarios/TrackingScenario";
import { TrackingBarScenario } from "./scenarios/TrackingBarScenario";
import { SwitchingScenario } from "./scenarios/SwitchingScenario";

interface GameViewProps {
  scenario: Scenario;
  settings: Settings;
  onFinish: (result: GameResult) => void;
  onBack: () => void;
}

export function GameView({
  scenario,
  settings,
  onFinish,
  onBack,
}: GameViewProps) {
  const [timeLeft, setTimeLeft] = useState(scenario.duration);
  const [finished, setFinished] = useState(false);
  const [liveStats, setLiveStats] = useState<GameStats | null>(null);
  const [isFiring, setIsFiring] = useState(false);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const shootRef = useRef<(() => void) | null>(null);
  const finishedRef = useRef(false);
  const isFiringRef = useRef(false);
  const statsRef = useRef<GameStats | null>(null);

  const isTracking = scenario.category === "tracking";

  const handleFireEdge = useCallback(() => {
    if (finishedRef.current) return;
    shootRef.current?.();
  }, []);

  const handleFireHoldChange = useCallback((held: boolean) => {
    setIsFiring(held);
    isFiringRef.current = held;
  }, []);

  const {
    crosshairRef,
    getPosition,
    requestLock,
    exitInput,
    armGamepad,
    isActive,
    isLocked,
    gamepadConnected,
    gamepadArmed,
    gamepadName,
    gamepadDebug,
    initPosition,
  } = useAimInput({
    sensitivity: settings.sensitivity,
    enabled: !finished,
    onFireEdge: isTracking ? undefined : handleFireEdge,
    onFireHoldChange: isTracking ? handleFireHoldChange : undefined,
    useFireHold: isTracking,
  });

  finishedRef.current = finished;
  const isPlaying = isActive && !finished;

  useEffect(() => {
    initPosition();
    setFinished(false);
    finishedRef.current = false;
    setTimeLeft(scenario.duration);
    statsRef.current = null;
    setLiveStats(null);
    setIsFiring(false);
    isFiringRef.current = false;
    shootRef.current = null;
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

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        exitInput();
        onBack();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack, exitInput]);

  useEffect(() => {
    return () => exitInput();
  }, [exitInput]);

  useEffect(() => {
    const stopFiring = () => {
      if (!isTracking) return;
      setIsFiring(false);
      isFiringRef.current = false;
    };
    document.addEventListener("mouseup", stopFiring);
    return () => document.removeEventListener("mouseup", stopFiring);
  }, [isTracking]);

  const handleStatsChange = useCallback((stats: GameStats) => {
    statsRef.current = stats;
    setLiveStats(stats);
  }, []);

  const registerShoot = useCallback((handler: (() => void) | null) => {
    shootRef.current = handler;
  }, []);

  const handleGameAreaMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (finishedRef.current) return;
    if (!isActive) {
      if (gameAreaRef.current) requestLock(gameAreaRef.current);
      return;
    }
    if (isTracking) {
      setIsFiring(true);
      isFiringRef.current = true;
      return;
    }
    shootRef.current?.();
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

  const startHint = gamepadConnected
    ? "下のボタンを押してからスティック操作"
    : "クリックして開始";

  const handleArmGamepad = () => {
    armGamepad();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <SpaceBackground />

      <div className="absolute inset-0 z-10 flex flex-col">
        <header className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-4">
            <button type="button" onClick={onBack} className="btn-ghost text-xs">
              ← ESC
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
          {scenario.category === "clicking" && scenario.id === "click-float" && (
            <ClickingFloatScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "clicking" && scenario.id !== "click-float" && (
            <ClickingScenario
              isPlaying={isPlaying}
              getCrosshairPos={getPosition}
              onRegisterShoot={registerShoot}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id === "track-bar" && (
            <TrackingBarScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
              getCrosshairPos={getPosition}
              onStatsChange={handleStatsChange}
            />
          )}
          {scenario.category === "tracking" && scenario.id !== "track-bar" && (
            <TrackingScenario
              isPlaying={isPlaying}
              isFiring={isFiring}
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

          {!isActive && !finished && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/40">
              {gamepadConnected && !gamepadArmed && (
                <button
                  type="button"
                  onClick={handleArmGamepad}
                  className="btn-primary z-20"
                >
                  コントローラーを有効化
                </button>
              )}

              <p className="pointer-events-none rounded border border-cyan-500/30 bg-black/60 px-6 py-3 text-sm text-cyan-300">
                {gamepadArmed && gamepadConnected
                  ? "スティックを動かすか R1 で開始"
                  : startHint}
              </p>

              {!gamepadConnected && (
                <button
                  type="button"
                  onClick={() => {
                    if (gameAreaRef.current) requestLock(gameAreaRef.current);
                  }}
                  className="btn-secondary z-20 text-xs"
                >
                  マウスで開始
                </button>
              )}

              {gamepadConnected && (
                <div className="pointer-events-none flex flex-col items-center gap-2">
                  <p className="text-xs text-slate-500">
                    右スティック: エイム · R1: 射撃
                  </p>
                  {gamepadDebug && (
                    <div className="max-h-40 overflow-auto rounded bg-black/50 px-3 py-2 font-mono text-[10px] text-slate-500">
                      {gamepadDebug.slots.length === 0 ? (
                        <div>パッド未検出 — ボタンを1回押してください</div>
                      ) : (
                        gamepadDebug.slots.map((slot) => (
                          <div key={slot.index} className="mb-2">
                            <div className="text-slate-400">
                              [{slot.index}] {slot.connected ? "🟢" : "🔴"}{" "}
                              {slot.id.slice(0, 30)}
                            </div>
                            <div>
                              axes: [{slot.axes.join(", ")}]
                            </div>
                            <div>
                              btn: [{slot.pressedButtons.join(", ") || "—"}]
                            </div>
                          </div>
                        ))
                      )}
                      {gamepadDebug.hasInput && (
                        <div className="text-green-400">✓ 入力検出中</div>
                      )}
                    </div>
                  )}
                  <a
                    href="/gamepad"
                    className="pointer-events-auto text-xs text-cyan-600 underline"
                  >
                    詳細診断ページ →
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div ref={crosshairRef} className="crosshair pointer-events-none fixed z-50" />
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
