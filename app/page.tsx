"use client";

import { useCallback, useEffect, useState } from "react";
import { StartScreen } from "@/components/StartScreen";
import { PlaylistHub } from "@/components/PlaylistHub";
import { ScenarioList } from "@/components/ScenarioList";
import { BenchmarkScreen } from "@/components/BenchmarkScreen";
import { GameView } from "@/components/GameView";
import { ResultScreen } from "@/components/ResultScreen";
import { saveScenarioScore, getScenarioScores } from "@/lib/scores";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type Settings,
} from "@/lib/settings";
import { setSoundEnabled } from "@/lib/sounds";
import type { BenchmarkTier, GameResult, Scenario, Screen } from "@/lib/types";

type PlayOrigin = "benchmark" | "free";

export default function Home() {
  const [screen, setScreen] = useState<Screen>("start");
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [benchmarkTier, setBenchmarkTier] =
    useState<BenchmarkTier>("beginner");
  const [playOrigin, setPlayOrigin] = useState<PlayOrigin>("benchmark");

  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setSoundEnabled(loaded.soundEnabled);
  }, []);

  const handleSettingsChange = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
    setSoundEnabled(next.soundEnabled);
  }, []);

  const returnScreen = playOrigin === "free" ? "scenarios" : "benchmark";

  const handleSelectScenario = (scenario: Scenario) => {
    setActiveScenario(scenario);
    setGameKey((k) => k + 1);
    setScreen("game");
  };

  const handleBackFromGame = () => {
    setActiveScenario(null);
    setResult(null);
    setScreen(returnScreen);
  };

  const handleGameFinish = useCallback((gameResult: GameResult) => {
    const { isNewHighScore } = saveScenarioScore(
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
    setScreen(returnScreen);
  };

  if (screen === "start") {
    return (
      <StartScreen
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onStart={() => setScreen("hub")}
      />
    );
  }

  if (screen === "hub") {
    return (
      <PlaylistHub
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onSelectTier={(tier) => {
          setBenchmarkTier(tier);
          setPlayOrigin("benchmark");
          setScreen("benchmark");
        }}
        onFreePlay={() => {
          setPlayOrigin("free");
          setScreen("scenarios");
        }}
        onBack={() => setScreen("start")}
      />
    );
  }

  if (screen === "scenarios") {
    return (
      <ScenarioList
        settings={settings}
        onSettingsChange={handleSettingsChange}
        onSelect={handleSelectScenario}
        onBack={() => setScreen("hub")}
      />
    );
  }

  if (screen === "benchmark") {
    return (
      <BenchmarkScreen
        tier={benchmarkTier}
        onTierChange={setBenchmarkTier}
        onSelect={handleSelectScenario}
        onBack={() => setScreen("hub")}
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
        onBack={handleBackFromGame}
        onRestart={handleReplay}
      />
    );
  }

  if (screen === "result" && result) {
    const scoreRecord = getScenarioScores(result.scenarioId);
    return (
      <ResultScreen
        result={result}
        scoreRecord={scoreRecord}
        tier={benchmarkTier}
        onReplay={handleReplay}
        onComplete={handleComplete}
      />
    );
  }

  return null;
}
