"use client";

import { useCallback, useMemo } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import {
  BENCHMARK_TIERS,
  TIER_LABELS,
} from "@/lib/benchmarks";
import type { BenchmarkTier } from "@/lib/types";
import type { Settings } from "@/lib/settings";
import { SettingsPanel } from "./SettingsPanel";
import { SpaceBackground } from "./SpaceBackground";

interface PlaylistHubProps {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onSelectTier: (tier: BenchmarkTier) => void;
  onFreePlay: () => void;
  onBack: () => void;
}

const TIER_COPY: Record<BenchmarkTier, string> = {
  beginner: "まずは基礎。Iron〜Goldの基準で今の実力を測る",
  intermediate: "反応と精度を一段上げたランク基準",
  advanced: "上位帯。Gold到達がひとつの目標",
};

export function PlaylistHub({
  settings,
  onSettingsChange,
  onSelectTier,
  onFreePlay,
  onBack,
}: PlaylistHubProps) {
  const items = useMemo(
    () => [
      ...BENCHMARK_TIERS.map((tier) => ({ kind: "tier" as const, tier })),
      { kind: "free" as const },
    ],
    [],
  );

  const handleConfirm = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (item.kind === "tier") onSelectTier(item.tier);
      else onFreePlay();
    },
    [items, onSelectTier, onFreePlay],
  );

  const focusedIndex = useGamepadMenu({
    itemCount: items.length,
    onConfirm: handleConfirm,
    axis: "vertical",
  });

  return (
    <div className="space-scroll relative h-dvh overflow-y-auto overflow-x-hidden overscroll-y-contain">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <SpaceBackground />
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-6 py-10 pb-16">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-wide text-white">
              Benchmarks
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              難易度を選ぶとランク表が開きます。スコアに応じて Iron〜Gold
              が見えます。
            </p>
          </div>
          <button type="button" onClick={onBack} className="btn-ghost">
            ← 戻る
          </button>
        </div>

        <div className="mb-10">
          <SettingsPanel settings={settings} onChange={onSettingsChange} />
        </div>

        <div className="flex flex-col gap-3">
          {BENCHMARK_TIERS.map((tier, index) => {
            const labels = TIER_LABELS[tier];
            const focused = focusedIndex === index;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => onSelectTier(tier)}
                className={`scenario-card group text-left ${focused ? "gamepad-focus" : ""}`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-white group-hover:text-cyan-300">
                        {labels.ja}
                      </span>
                      <span className="text-[10px] uppercase tracking-[0.2em] text-cyan-400/70">
                        {labels.en}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-400">
                      {TIER_COPY[tier]}
                    </p>
                  </div>
                  <span className="shrink-0 text-cyan-400/80 group-hover:text-cyan-200">
                    Open →
                  </span>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onFreePlay}
            className={`scenario-card group mt-4 text-left ${focusedIndex === 3 ? "gamepad-focus" : ""}`}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-white group-hover:text-cyan-300">
                  フリープレイ
                </span>
                <p className="mt-1 text-sm text-slate-400">
                  ランクなしでシナリオを自由に選ぶ
                </p>
              </div>
              <span className="shrink-0 text-cyan-400/80">Play →</span>
            </div>
          </button>
        </div>

        <p className="mt-8 text-center text-[10px] text-slate-600">
          パッド: ↑ ↓ で選択 · A で決定
        </p>
      </div>
    </div>
  );
}
