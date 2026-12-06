import { categoryLabels, getScenarioById, scenarios } from "./scenarios";
import type {
  BenchmarkRank,
  BenchmarkTier,
  Scenario,
  ScenarioCategory,
  ScenarioSubcategory,
  ScoreStore,
} from "./types";

export const BENCHMARK_TIERS: BenchmarkTier[] = [
  "beginner",
  "intermediate",
  "advanced",
];

export const BENCHMARK_RANKS: BenchmarkRank[] = [
  "iron",
  "bronze",
  "silver",
  "gold",
];

export const MAX_SCENARIO_ENERGY = 50;

export const RANK_ENERGY: Record<BenchmarkRank | "unranked", number> = {
  unranked: 0,
  iron: 12,
  bronze: 24,
  silver: 36,
  gold: MAX_SCENARIO_ENERGY,
};

export const TIER_LABELS: Record<BenchmarkTier, { ja: string; en: string }> = {
  beginner: { ja: "初級", en: "Beginner" },
  intermediate: { ja: "中級", en: "Intermediate" },
  advanced: { ja: "上級", en: "Advanced" },
};

export const RANK_LABELS: Record<BenchmarkRank, string> = {
  iron: "Iron",
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
};

export const SUBCATEGORY_LABELS: Record<ScenarioSubcategory, string> = {
  static: "Static",
  dynamic: "Dynamic",
  precise: "Precise",
  linear: "Linear",
  reactive: "Reactive",
  control: "Control",
  speed: "Speed",
};

const CATEGORY_ORDER: ScenarioCategory[] = [
  "clicking",
  "tracking",
  "switching",
];

const SUBCATEGORY_ORDER: Record<ScenarioCategory, ScenarioSubcategory[]> = {
  clicking: ["dynamic", "static"],
  tracking: ["precise", "linear", "reactive", "control"],
  switching: ["speed"],
};

export interface RankThresholds {
  iron: number;
  bronze: number;
  silver: number;
  gold: number;
}

/** 60秒セッションのヒット数を目安にしたランク閾値 */
const THRESHOLDS: Record<string, Record<BenchmarkTier, RankThresholds>> = {
  "click-grid": {
    beginner: { iron: 40, bronze: 60, silver: 80, gold: 110 },
    intermediate: { iron: 80, bronze: 110, silver: 150, gold: 200 },
    advanced: { iron: 150, bronze: 200, silver: 260, gold: 330 },
  },
  "click-pasu": {
    beginner: { iron: 28, bronze: 48, silver: 68, gold: 92 },
    intermediate: { iron: 55, bronze: 85, silver: 115, gold: 155 },
    advanced: { iron: 110, bronze: 155, silver: 205, gold: 265 },
  },
  "click-float": {
    beginner: { iron: 30, bronze: 50, silver: 70, gold: 95 },
    intermediate: { iron: 60, bronze: 90, silver: 120, gold: 160 },
    advanced: { iron: 120, bronze: 170, silver: 220, gold: 280 },
  },
  "click-popcorn": {
    beginner: { iron: 25, bronze: 42, silver: 60, gold: 82 },
    intermediate: { iron: 50, bronze: 75, silver: 100, gold: 135 },
    advanced: { iron: 95, bronze: 130, silver: 170, gold: 220 },
  },
  "track-sphere": {
    beginner: { iron: 180, bronze: 280, silver: 380, gold: 480 },
    intermediate: { iron: 280, bronze: 380, silver: 480, gold: 560 },
    advanced: { iron: 380, bronze: 480, silver: 560, gold: 640 },
  },
  "track-bar": {
    beginner: { iron: 160, bronze: 250, silver: 340, gold: 430 },
    intermediate: { iron: 250, bronze: 340, silver: 430, gold: 520 },
    advanced: { iron: 340, bronze: 430, silver: 520, gold: 600 },
  },
  "track-bar-adv": {
    beginner: { iron: 130, bronze: 210, silver: 290, gold: 370 },
    intermediate: { iron: 210, bronze: 290, silver: 370, gold: 450 },
    advanced: { iron: 290, bronze: 370, silver: 450, gold: 530 },
  },
  "track-bar-switch": {
    beginner: { iron: 140, bronze: 220, silver: 300, gold: 390 },
    intermediate: { iron: 220, bronze: 300, silver: 390, gold: 480 },
    advanced: { iron: 300, bronze: 390, silver: 480, gold: 560 },
  },
  "track-ball": {
    beginner: { iron: 150, bronze: 240, silver: 330, gold: 420 },
    intermediate: { iron: 240, bronze: 330, silver: 420, gold: 510 },
    advanced: { iron: 330, bronze: 420, silver: 510, gold: 590 },
  },
  "track-strafe": {
    beginner: { iron: 150, bronze: 240, silver: 330, gold: 420 },
    intermediate: { iron: 240, bronze: 330, silver: 420, gold: 510 },
    advanced: { iron: 330, bronze: 420, silver: 510, gold: 590 },
  },
  "track-human": {
    beginner: { iron: 130, bronze: 210, silver: 300, gold: 390 },
    intermediate: { iron: 210, bronze: 300, silver: 390, gold: 480 },
    advanced: { iron: 300, bronze: 390, silver: 480, gold: 560 },
  },
  "track-stairs": {
    beginner: { iron: 110, bronze: 180, silver: 250, gold: 330 },
    intermediate: { iron: 180, bronze: 250, silver: 330, gold: 420 },
    advanced: { iron: 250, bronze: 330, silver: 420, gold: 500 },
  },
  "track-raw": {
    beginner: { iron: 170, bronze: 260, silver: 360, gold: 460 },
    intermediate: { iron: 260, bronze: 360, silver: 460, gold: 540 },
    advanced: { iron: 360, bronze: 460, silver: 540, gold: 620 },
  },
  "track-orbit": {
    beginner: { iron: 100, bronze: 180, silver: 260, gold: 350 },
    intermediate: { iron: 180, bronze: 260, silver: 350, gold: 440 },
    advanced: { iron: 260, bronze: 350, silver: 440, gold: 530 },
  },
  "switch-flick": {
    beginner: { iron: 25, bronze: 40, silver: 55, gold: 75 },
    intermediate: { iron: 50, bronze: 70, silver: 95, gold: 125 },
    advanced: { iron: 90, bronze: 120, silver: 160, gold: 210 },
  },
};

export function getThresholds(
  scenarioId: string,
  tier: BenchmarkTier,
): RankThresholds {
  return (
    THRESHOLDS[scenarioId]?.[tier] ?? {
      iron: 20,
      bronze: 40,
      silver: 60,
      gold: 80,
    }
  );
}

export function getRankForScore(
  score: number,
  thresholds: RankThresholds,
): BenchmarkRank | "unranked" {
  if (score >= thresholds.gold) return "gold";
  if (score >= thresholds.silver) return "silver";
  if (score >= thresholds.bronze) return "bronze";
  if (score >= thresholds.iron) return "iron";
  return "unranked";
}

export function getEnergyForScore(
  score: number,
  thresholds: RankThresholds,
): number {
  if (score <= 0) return 0;
  if (score >= thresholds.gold) return MAX_SCENARIO_ENERGY;

  const points: { threshold: number; energy: number }[] = [
    { threshold: 0, energy: 0 },
    { threshold: thresholds.iron, energy: RANK_ENERGY.iron },
    { threshold: thresholds.bronze, energy: RANK_ENERGY.bronze },
    { threshold: thresholds.silver, energy: RANK_ENERGY.silver },
    { threshold: thresholds.gold, energy: RANK_ENERGY.gold },
  ];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const next = points[i];
    if (score <= next.threshold) {
      const span = next.threshold - prev.threshold;
      if (span <= 0) return next.energy;
      const t = (score - prev.threshold) / span;
      return Math.round(prev.energy + (next.energy - prev.energy) * t);
    }
  }

  return MAX_SCENARIO_ENERGY;
}

export function getNextRank(
  rank: BenchmarkRank | "unranked",
): BenchmarkRank | null {
  if (rank === "unranked") return "iron";
  const index = BENCHMARK_RANKS.indexOf(rank);
  return BENCHMARK_RANKS[index + 1] ?? null;
}

export interface BenchmarkRow {
  scenario: Scenario;
  score: number;
  rank: BenchmarkRank | "unranked";
  energy: number;
  thresholds: RankThresholds;
}

export interface BenchmarkSubgroup {
  subcategory: ScenarioSubcategory;
  label: string;
  rows: BenchmarkRow[];
}

export interface BenchmarkCategoryGroup {
  category: ScenarioCategory;
  label: string;
  energy: number;
  subgroups: BenchmarkSubgroup[];
}

export interface PlaylistProgress {
  tier: BenchmarkTier;
  totalEnergy: number;
  maxEnergy: number;
  completeRank: BenchmarkRank | "unranked";
  allPlayed: boolean;
  groups: BenchmarkCategoryGroup[];
  rows: BenchmarkRow[];
}

function rankIndex(rank: BenchmarkRank | "unranked"): number {
  if (rank === "unranked") return -1;
  return BENCHMARK_RANKS.indexOf(rank);
}

function toRow(
  scenario: Scenario,
  scoreStore: ScoreStore,
  tier: BenchmarkTier,
): BenchmarkRow {
  const score = scoreStore[scenario.id]?.highScore ?? 0;
  const thresholds = getThresholds(scenario.id, tier);
  return {
    scenario,
    score,
    rank: getRankForScore(score, thresholds),
    energy: getEnergyForScore(score, thresholds),
    thresholds,
  };
}

export function evaluatePlaylist(
  tier: BenchmarkTier,
  scoreStore: ScoreStore,
): PlaylistProgress {
  const groups: BenchmarkCategoryGroup[] = CATEGORY_ORDER.map((category) => {
    const categoryScenarios = scenarios.filter((s) => s.category === category);
    const subgroups = SUBCATEGORY_ORDER[category]
      .map((subcategory) => ({
        subcategory,
        label: SUBCATEGORY_LABELS[subcategory],
        rows: categoryScenarios
          .filter((s) => s.subcategory === subcategory)
          .map((s) => toRow(s, scoreStore, tier)),
      }))
      .filter((group) => group.rows.length > 0);
    const categoryRows = subgroups.flatMap((group) => group.rows);

    return {
      category,
      label: categoryLabels[category].label,
      energy: categoryRows.reduce((sum, row) => sum + row.energy, 0),
      subgroups,
    };
  });

  const rows = groups.flatMap((group) =>
    group.subgroups.flatMap((sub) => sub.rows),
  );

  const allPlayed = rows.every((row) => row.score > 0);
  const minRank = rows.reduce<BenchmarkRank | "unranked">((lowest, row) => {
    return rankIndex(row.rank) < rankIndex(lowest) ? row.rank : lowest;
  }, "gold");

  return {
    tier,
    totalEnergy: rows.reduce((sum, row) => sum + row.energy, 0),
    maxEnergy: rows.length * MAX_SCENARIO_ENERGY,
    completeRank: allPlayed ? minRank : "unranked",
    allPlayed,
    groups,
    rows,
  };
}

export function evaluateScenarioRank(
  scenarioId: string,
  score: number,
  tier: BenchmarkTier,
) {
  const scenario = getScenarioById(scenarioId);
  const thresholds = getThresholds(scenarioId, tier);
  const rank = getRankForScore(score, thresholds);
  const next = getNextRank(rank);
  return {
    scenario,
    thresholds,
    rank,
    energy: getEnergyForScore(score, thresholds),
    nextRank: next,
    nextThreshold: next ? thresholds[next] : null,
  };
}
