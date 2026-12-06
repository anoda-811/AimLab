"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import { scenarios, categoryLabels } from "@/lib/scenarios";
import { loadScoreStore } from "@/lib/scores";
import type { Settings } from "@/lib/settings";
import type { Scenario, ScenarioCategory, ScoreStore } from "@/lib/types";
import { SettingsPanel } from "./SettingsPanel";
import { SpaceBackground } from "./SpaceBackground";

interface ScenarioListProps {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onSelect: (scenario: Scenario) => void;
  onBack: () => void;
}

const categories: ScenarioCategory[] = ["clicking", "tracking", "switching"];

const difficultyStyle = {
  Beginner: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  Intermediate: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  Advanced: "border-rose-400/30 bg-rose-400/10 text-rose-300",
} as const;

export function ScenarioList({
  settings,
  onSettingsChange,
  onSelect,
  onBack,
}: ScenarioListProps) {
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [scoreStore, setScoreStore] = useState<ScoreStore>({});

  useEffect(() => {
    const timer = window.setTimeout(() => setScoreStore(loadScoreStore()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const flatScenarios = useMemo(
    () =>
      categories.flatMap((category) =>
        scenarios.filter((s) => s.category === category),
      ),
    [],
  );

  const scenarioIndexById = useMemo(() => {
    const map = new Map<string, number>();
    flatScenarios.forEach((s, i) => map.set(s.id, i));
    return map;
  }, [flatScenarios]);

  const handleConfirm = useCallback(
    (index: number) => {
      const scenario = flatScenarios[index];
      if (scenario) onSelect(scenario);
    },
    [flatScenarios, onSelect],
  );

  const focusedIndex = useGamepadMenu({
    itemCount: flatScenarios.length,
    onConfirm: handleConfirm,
    axis: "vertical",
  });

  useEffect(() => {
    itemRefs.current[focusedIndex]?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [focusedIndex]);

  return (
    <div className="space-scroll relative h-dvh overflow-y-auto overflow-x-hidden overscroll-y-contain">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <SpaceBackground />
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-6 py-10 pb-16">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-wide text-white">
              Training Arena
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              狙いたいスキルを選択。記録はこの端末に保存されます。
            </p>
          </div>
          <button type="button" onClick={onBack} className="btn-ghost">
            ← 戻る
          </button>
        </div>

        <div className="mb-10">
          <SettingsPanel settings={settings} onChange={onSettingsChange} />
        </div>

        <div className="flex flex-col gap-10">
          {categories.map((category) => {
            const { label, emoji } = categoryLabels[category];
            const items = scenarios.filter((s) => s.category === category);
            const personalBest = Math.max(
              0,
              ...items.map((item) => scoreStore[item.id]?.highScore ?? 0),
            );

            return (
              <section key={category}>
                <div className="mb-4 flex items-center gap-3">
                  <span className="text-xl text-red-400">{emoji}</span>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
                    {label}
                  </h3>
                  <span className="text-[10px] uppercase tracking-wider text-slate-600">
                    {items.length} scenarios
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-r from-cyan-900/60 to-transparent" />
                  <span className="font-mono text-[10px] text-slate-500">
                    BEST {personalBest || "—"}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {items.map((scenario) => {
                    const index = scenarioIndexById.get(scenario.id) ?? -1;
                    const focused = index === focusedIndex;
                    const scoreRecord = scoreStore[scenario.id];

                    return (
                      <button
                        key={scenario.id}
                        ref={(el) => {
                          if (index >= 0) itemRefs.current[index] = el;
                        }}
                        type="button"
                        onClick={() => onSelect(scenario)}
                        className={`scenario-card group text-left ${focused ? "gamepad-focus" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-white transition-colors group-hover:text-cyan-300">
                                {scenario.name}
                              </span>
                              <span
                                className={`rounded border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${difficultyStyle[scenario.difficulty]}`}
                              >
                                {scenario.difficulty}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-cyan-300/70">
                              {scenario.focus}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-mono text-sm font-bold text-cyan-200">
                              {scoreRecord?.highScore ?? "—"}
                            </div>
                            <div className="text-[9px] uppercase tracking-wider text-slate-600">
                              personal best
                            </div>
                          </div>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">
                          {scenario.description}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500">
                          <span>{scenario.duration}s session</span>
                          <span className="text-cyan-400/80 group-hover:text-cyan-200">
                            Play →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <p className="mt-8 text-center text-[10px] text-slate-600">
          パッド: ↑ ↓ で選択 · A で決定
        </p>
      </div>
    </div>
  );
}
