"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import {
  BENCHMARK_RANKS,
  BENCHMARK_TIERS,
  RANK_LABELS,
  TIER_LABELS,
  evaluatePlaylist,
} from "@/lib/benchmarks";
import { loadScoreStore } from "@/lib/scores";
import type { BenchmarkTier, Scenario, ScoreStore } from "@/lib/types";

interface BenchmarkScreenProps {
  tier: BenchmarkTier;
  onTierChange: (tier: BenchmarkTier) => void;
  onSelect: (scenario: Scenario) => void;
  onBack: () => void;
}


export function BenchmarkScreen({
  tier,
  onTierChange,
  onSelect,
  onBack,
}: BenchmarkScreenProps) {
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [scoreStore, setScoreStore] = useState<ScoreStore>({});

  useEffect(() => {
    const timer = window.setTimeout(() => setScoreStore(loadScoreStore()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const progress = useMemo(
    () => evaluatePlaylist(tier, scoreStore),
    [tier, scoreStore],
  );

  const handleConfirm = useCallback(
    (index: number) => {
      const scenario = progress.rows[index]?.scenario;
      if (scenario) onSelect(scenario);
    },
    [progress.rows, onSelect],
  );

  const focusedIndex = useGamepadMenu({
    itemCount: progress.rows.length,
    onConfirm: handleConfirm,
    axis: "vertical",
  });

  useEffect(() => {
    rowRefs.current[focusedIndex]?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [focusedIndex]);

  const tableRows = useMemo(() => {
    const items: {
      row: (typeof progress.rows)[number];
      category: string;
      categoryClass: string;
      categoryEnergy: number;
      categoryRowCount: number;
      showCategory: boolean;
      subLabel: string;
      subClass: string;
      subRowCount: number;
      showSub: boolean;
      index: number;
    }[] = [];

    let index = 0;
    for (const group of progress.groups) {
      const categoryRowCount = group.subgroups.reduce(
        (sum, sub) => sum + sub.rows.length,
        0,
      );
      let showCategory = true;
      for (const subgroup of group.subgroups) {
        let showSub = true;
        for (const row of subgroup.rows) {
          items.push({
            row,
            category: group.label,
            categoryClass: group.category,
            categoryEnergy: group.energy,
            categoryRowCount,
            showCategory,
            subLabel: subgroup.label,
            subClass: subgroup.subcategory,
            subRowCount: subgroup.rows.length,
            showSub,
            index,
          });
          showCategory = false;
          showSub = false;
          index += 1;
        }
      }
    }
    return items;
  }, [progress]);

  const completeLabel =
    progress.allPlayed && progress.completeRank !== "unranked"
      ? `${RANK_LABELS[progress.completeRank]} Complete`
      : "In Progress";

  return (
    <div className="benchmark-page space-scroll relative h-dvh overflow-y-auto overflow-x-hidden overscroll-y-contain">
      <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 pb-16 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={onBack} className="btn-ghost">
              ← 戻る
            </button>
            <div>
              <div className="text-[10px] uppercase tracking-[0.28em] text-[#7a7a7a]">
                AIMLAB Benchmarks
              </div>
              <h2 className="text-xl font-bold text-[#f2f2f2]">
                {TIER_LABELS[tier].ja}{" "}
                <span className="text-sm font-medium text-[#7a7a7a]">
                  {TIER_LABELS[tier].en}
                </span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="benchmark-tier-switch flex rounded p-1">
              {BENCHMARK_TIERS.map((option) => (
                <button
                  key={option}
                  type="button"
                  data-active={option === tier}
                  onClick={() => onTierChange(option)}
                  className="rounded px-3 py-1 text-xs font-semibold tracking-wider text-[#7a7a7a] hover:text-[#d4d4d4]"
                >
                  {TIER_LABELS[option].ja}
                </button>
              ))}
            </div>
            <div className="benchmark-energy-chip">
              <span className="font-mono text-sm font-bold">
                {progress.totalEnergy}
              </span>
              <span className="text-xs font-semibold">{completeLabel}</span>
            </div>
          </div>
        </div>

        <div className="benchmark-table overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr>
                <th className="px-2 py-2" colSpan={2}>
                  Category
                </th>
                <th className="px-2 py-2">Scenario</th>
                <th className="px-2 py-2 text-right">Score</th>
                {BENCHMARK_RANKS.map((rank) => (
                  <th key={rank} className="px-1 py-2 text-center">
                    <span className="rank-label">
                      <span className={`rank-gem rank-gem-${rank}`} />
                      {RANK_LABELS[rank]}
                    </span>
                  </th>
                ))}
                <th className="px-2 py-2 text-right">Energy</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((item) => {
                const focused = item.index === focusedIndex;
                return (
                  <tr
                    key={item.row.scenario.id}
                    className={`benchmark-row ${focused ? "benchmark-row-focus" : ""}`}
                  >
                    {item.showCategory && (
                      <td
                        rowSpan={item.categoryRowCount}
                        className="benchmark-category-cell"
                      >
                        <span
                          className={`category-stripe category-stripe-${item.categoryClass}`}
                        >
                          {item.category}
                        </span>
                      </td>
                    )}
                    {item.showSub && (
                      <td
                        rowSpan={item.subRowCount}
                        className="benchmark-sub-cell"
                      >
                        <span
                          className={`subcategory-stripe subcategory-stripe-${item.subClass}`}
                        >
                          {item.subLabel}
                        </span>
                      </td>
                    )}
                    <td className="px-2 py-1">
                      <button
                        ref={(el) => {
                          rowRefs.current[item.index] = el;
                        }}
                        type="button"
                        onClick={() => onSelect(item.row.scenario)}
                        className="benchmark-play flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left hover:bg-white/5"
                      >
                        <span className="truncate font-medium text-[#f2f2f2]">
                          {item.row.scenario.name}
                        </span>
                        <span className="shrink-0 text-[11px]">▶</span>
                      </button>
                    </td>
                    <td className="benchmark-score px-2 py-1 text-right font-mono text-sm font-bold">
                      {item.row.score || "—"}
                    </td>
                    {BENCHMARK_RANKS.map((rank) => (
                      <td key={rank} className="px-px py-1">
                        <RankBar
                          rank={rank}
                          threshold={item.row.thresholds[rank]}
                          reached={item.row.score >= item.row.thresholds[rank]}
                        />
                      </td>
                    ))}
                    {item.showCategory && (
                      <td
                        rowSpan={item.categoryRowCount}
                        className="benchmark-energy px-3 py-1 text-right font-mono text-sm"
                      >
                        {item.categoryEnergy}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-6 text-center text-[10px] text-[#5a5a5a]">
          パッド: ↑ ↓ で選択 · A でプレイ
        </p>
      </div>
    </div>
  );
}

function RankBar({
  rank,
  threshold,
  reached,
}: {
  rank: (typeof BENCHMARK_RANKS)[number];
  threshold: number;
  reached: boolean;
}) {
  return (
    <div
      className={`rank-bar ${reached ? "rank-bar-reached" : ""}`}
      title={`${RANK_LABELS[rank]} ${threshold}`}
    >
      {threshold}
    </div>
  );
}
