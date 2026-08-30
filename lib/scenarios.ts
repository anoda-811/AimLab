import type { Scenario, ScenarioCategory } from "./types";

export const DEFAULT_DURATION = 60;

export const scenarios: Scenario[] = [
  {
    id: "click-grid",
    name: "Gridshot",
    description: "6個の的を素早くクリック。的を倒すと新しい的が出現。",
    category: "clicking",
    duration: DEFAULT_DURATION,
  },
  {
    id: "click-float",
    name: "Floatshot",
    description: "6個の的がふわふわ漂う。動く的を狙ってクリック。",
    category: "clicking",
    duration: DEFAULT_DURATION,
  },
  {
    id: "track-sphere",
    name: "Smooth Track",
    description: "動く的を追いながら左クリック長押しで連射。当て続けると音が鳴る。",
    category: "tracking",
    duration: DEFAULT_DURATION,
  },
  {
    id: "track-bar",
    name: "Bar Track",
    description: "縦長の棒が左右に往復。長押し連射で棒を追い続けよう。",
    category: "tracking",
    duration: DEFAULT_DURATION,
  },
  {
    id: "switch-flick",
    name: "Target Switch",
    description: "光っている的だけを素早くクリック。次の的へ切り替え。",
    category: "switching",
    duration: DEFAULT_DURATION,
  },
];

export const categoryLabels: Record<
  ScenarioCategory,
  { label: string; emoji: string }
> = {
  clicking: { label: "Clicking", emoji: "◎" },
  tracking: { label: "Tracking", emoji: "◉" },
  switching: { label: "Switching", emoji: "◈" },
};

export function getScenarioById(id: string): Scenario | undefined {
  return scenarios.find((s) => s.id === id);
}
