"use client";

import { useCallback, useState } from "react";
import { StartScreen } from "@/components/StartScreen";
import { ScenarioList } from "@/components/ScenarioList";
import { GameView } from "@/components/GameView";
import { ResultScreen } from "@/components/ResultScreen";
import { saveScenarioScore, getScenarioScores } from "@/lib/scores";
import {
  loadSettings,
  saveSettings,
  type Settings,
} from "@/lib/settings";
import type { GameResult, Scenario, Screen } from "@/lib/types";

export default function Home() {
  const [screen, setScreen] = useState<Screen>("start");
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());

  const handleSettingsChange = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const handleSelectScenario = (scenario: Scenario) => {
    setActiveScenario(scenario);
    setGameKey((k) => k + 1);
    setScreen("game");
  };

  const handleBackToScenarios = () => {
    setActiveScenario(null);
    setResult(null);
    setScreen("scenarios");
  };

  const handleGameFinish = useCallback((gameResult: GameResult) => {
    const { record, isNewHighScore } = saveScenarioScore(
      gameResult.scenarioId,
      gameResult.score,
    );
    setResult({ ...gameResult, isNewHighScore });
    setScreen("result");
  }, []);

  const handleReplay = () => {
    setGameKey((k) => k + 1);
    setResult(null);
    setScreen("game");
  };

  const handleComplete = () => {
    setResult(null);
    setActiveScenario(null);
    setScreen("scenarios");
  };

  if (screen === "start") {
    return (
      <StartScreen
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onStart={() => setScreen("scenarios")}
      />
    );
  }

  if (screen === "scenarios") {
    return (
      <ScenarioList
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onSelect={handleSelectScenario}
        onBack={() => setScreen("start")}
      />
    );
  }

  if (screen === "game" && activeScenario) {
    return (
      <GameView
        key={gameKey}
        scenario={activeScenario}
        settings={settings}
        onFinish={handleGameFinish}
        onBack={handleBackToScenarios}
      />
    );
  }

  if (screen === "result" && result) {
    const scoreRecord = getScenarioScores(result.scenarioId);
    return (
      <ResultScreen
        result={result}
        scoreRecord={scoreRecord}
        onReplay={handleReplay}
        onComplete={handleComplete}
      />
    );
  }

  return null;
}
