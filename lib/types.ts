export type ScenarioCategory = "clicking" | "tracking" | "switching";

export type ScenarioSubcategory =
  | "static"
  | "dynamic"
  | "precise"
  | "linear"
  | "reactive"
  | "control"
  | "speed";

export type BenchmarkTier = "beginner" | "intermediate" | "advanced";

export type BenchmarkRank = "iron" | "bronze" | "silver" | "gold";

export type Screen =
  | "start"
  | "hub"
  | "scenarios"
  | "benchmark"
  | "game"
  | "result";

export interface Scenario {
  id: string;
  name: string;
  description: string;
  category: ScenarioCategory;
  subcategory: ScenarioSubcategory;
  duration: number;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  focus: string;
}

export interface TargetPosition {
  id: string;
  x: number;
  y: number;
  size: number;
}

export interface ClickingStats {
  category: "clicking";
  hits: number;
}

export interface TrackingStats {
  category: "tracking";
  hits: number;
  accuracy: number;
  timeOnTarget: number;
}

export interface SwitchingStats {
  category: "switching";
  hits: number;
  misses: number;
  accuracy: number;
}

export type GameStats = ClickingStats | TrackingStats | SwitchingStats;

export interface GameResult {
  scenarioId: string;
  scenarioName: string;
  category: ScenarioCategory;
  score: number;
  detail: string;
  stats: GameStats;
  isNewHighScore: boolean;
}

export interface ScenarioScoreRecord {
  highScore: number;
  recentScores: number[];
}

export type ScoreStore = Record<string, ScenarioScoreRecord>;
