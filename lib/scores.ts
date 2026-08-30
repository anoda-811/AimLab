import type { ScenarioScoreRecord, ScoreStore } from "./types";

const STORAGE_KEY = "aimlab-scores";
const MAX_RECENT = 10;

const EMPTY_RECORD: ScenarioScoreRecord = {
  highScore: 0,
  recentScores: [],
};

export function loadScoreStore(): ScoreStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ScoreStore;
  } catch {
    return {};
  }
}

export function getScenarioScores(scenarioId: string): ScenarioScoreRecord {
  const store = loadScoreStore();
  return store[scenarioId] ?? { ...EMPTY_RECORD };
}

export function saveScenarioScore(
  scenarioId: string,
  score: number,
): { record: ScenarioScoreRecord; isNewHighScore: boolean } {
  const store = loadScoreStore();
  const current = store[scenarioId] ?? { ...EMPTY_RECORD };
  const isNewHighScore = score > current.highScore;

  const record: ScenarioScoreRecord = {
    highScore: Math.max(current.highScore, score),
    recentScores: [score, ...current.recentScores].slice(0, MAX_RECENT),
  };

  store[scenarioId] = record;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));

  return { record, isNewHighScore };
}
