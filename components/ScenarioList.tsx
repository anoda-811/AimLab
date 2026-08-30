"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import { scenarios, categoryLabels } from "@/lib/scenarios";
import type { Settings } from "@/lib/settings";
import type { Scenario, ScenarioCategory } from "@/lib/types";
import { SettingsPanel } from "./SettingsPanel";
import { SpaceBackground } from "./SpaceBackground";

interface ScenarioListProps {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onSelect: (scenario: Scenario) => void;
  onBack: () => void;
}

const categories: ScenarioCategory[] = ["clicking", "tracking", "switching"];

export function ScenarioList({
  settings,
  onSettingsChange,
  onSelect,
  onBack,
}: ScenarioListProps) {
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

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
              シナリオ選択
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              カテゴリを選んでトレーニングを開始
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

            return (
              <section key={category}>
                <div className="mb-4 flex items-center gap-3">
                  <span className="text-xl text-red-400">{emoji}</span>
                  <h3 className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
                    {label}
                  </h3>
                  <div className="h-px flex-1 bg-gradient-to-r from-cyan-900/60 to-transparent" />
                </div>

                <div className="flex flex-col gap-3">
                  {items.map((scenario) => {
                    const index = scenarioIndexById.get(scenario.id) ?? -1;
                    const focused = index === focusedIndex;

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
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white group-hover:text-cyan-300 transition-colors">
                            {scenario.name}
                          </span>
                          {scenario.duration && (
                            <span className="text-xs text-slate-500">
                              {scenario.duration}s
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-400">
                          {scenario.description}
                        </p>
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
