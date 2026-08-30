export type ScenarioCategory = "clicking" | "tracking" | "switching";

export type Screen = "start" | "scenarios" | "game" | "result";

export interface Scenario {
  id: string;
  name: string;
  description: string;
  category: ScenarioCategory;
  duration: number;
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
