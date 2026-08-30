import type { GameStats } from "./types";

export function computeScore(stats: GameStats): { score: number; detail: string } {
  switch (stats.category) {
    case "clicking":
      return { score: stats.hits, detail: `${stats.hits} ヒット` };
    case "tracking":
      return {
        score: stats.hits,
        detail: `${stats.hits} ヒット · 精度 ${stats.accuracy}%`,
      };
    case "switching":
      return {
        score: stats.hits,
        detail: `${stats.hits} ヒット · 精度 ${stats.accuracy}%`,
      };
  }
}

export function getScoreLabel(): string {
  return "ヒット数";
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
