"use client";

import { useCallback } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import { getScoreLabel } from "@/lib/scoring";
import type { GameResult, ScenarioScoreRecord } from "@/lib/types";
import { SpaceBackground } from "./SpaceBackground";

interface ResultScreenProps {
  result: GameResult;
  scoreRecord: ScenarioScoreRecord;
  onReplay: () => void;
  onComplete: () => void;
}

export function ResultScreen({
  result,
  scoreRecord,
  onReplay,
  onComplete,
}: ResultScreenProps) {
  const handleConfirm = useCallback(
    (index: number) => {
      if (index === 0) onReplay();
      else onComplete();
    },
    [onReplay, onComplete],
  );

  const focusedIndex = useGamepadMenu({
    itemCount: 2,
    onConfirm: handleConfirm,
  });

  const maxBar = Math.max(
    result.score,
    scoreRecord.highScore,
    ...scoreRecord.recentScores,
    1,
  );

  const chartScores = [...scoreRecord.recentScores].reverse();

  return (
    <div className="relative min-h-screen overflow-hidden">
      <SpaceBackground />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-8 px-6 py-10">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.3em] text-cyan-400/70">
            Result
          </div>
          <h2 className="mt-2 text-2xl font-bold text-white">
            {result.scenarioName}
          </h2>
          {result.isNewHighScore && (
            <div className="mt-2 inline-block rounded-full border border-yellow-500/50 bg-yellow-500/10 px-4 py-1 text-xs font-bold tracking-wider text-yellow-400">
              NEW HIGH SCORE!
            </div>
          )}
        </div>

        <div className="result-card w-full">
          <div className="text-center">
            <div className="text-xs uppercase tracking-wider text-slate-500">
              スコア
            </div>
            <div className="score-display mt-1">{result.score}</div>
            <div className="mt-1 text-sm text-slate-400">{result.detail}</div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-cyan-900/40 pt-4">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                ハイスコア
              </div>
              <div className="font-mono text-xl font-bold text-yellow-400">
                {scoreRecord.highScore}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                {getScoreLabel()}
              </div>
              <div className="text-sm text-slate-400">
                {result.category.toUpperCase()}
              </div>
            </div>
          </div>
        </div>

        <div className="result-card w-full">
          <div className="mb-4 text-xs uppercase tracking-wider text-slate-500">
            直近スコア
          </div>
          <div className="flex h-32 items-end justify-center gap-2">
            {chartScores.length === 0 ? (
              <p className="text-sm text-slate-600">記録なし</p>
            ) : (
              chartScores.map((score, i) => {
                const isLatest = i === chartScores.length - 1;
                const height = `${(score / maxBar) * 100}%`;
                return (
                  <div
                    key={`${score}-${i}`}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <div className="relative flex h-24 w-full items-end justify-center">
                      <div
                        className={`score-bar w-full max-w-[28px] ${isLatest ? "score-bar-latest" : ""}`}
                        style={{ height }}
                        title={String(score)}
                      />
                    </div>
                    <span
                      className={`font-mono text-[10px] ${isLatest ? "text-cyan-300" : "text-slate-600"}`}
                    >
                      {score}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex w-full flex-col gap-3">
          <div className="flex w-full gap-3">
            <button
              type="button"
              onClick={onReplay}
              className={`btn-primary flex-1 ${focusedIndex === 0 ? "gamepad-focus" : ""}`}
            >
              リプレイ
            </button>
            <button
              type="button"
              onClick={onComplete}
              className={`btn-secondary flex-1 ${focusedIndex === 1 ? "gamepad-focus" : ""}`}
            >
              完了
            </button>
          </div>
          <p className="text-center text-[10px] text-slate-600">
            パッド: ← → で選択 · A で決定
          </p>
        </div>
      </div>
    </div>
  );
}
