"use client";

import { useEffect } from "react";
import type { Settings } from "@/lib/settings";
import { preloadSounds } from "@/lib/sounds";
import { SettingsPanel } from "./SettingsPanel";
import { SpaceBackground } from "./SpaceBackground";

interface StartScreenProps {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onStart: () => void;
}

export function StartScreen({
  settings,
  onSettingsChange,
  onStart,
}: StartScreenProps) {
  useEffect(() => {
    preloadSounds();
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden">
      <SpaceBackground />

      <div className="relative z-10 flex flex-col items-center gap-8 px-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs font-medium uppercase tracking-[0.4em] text-cyan-400/70">
            Aim Training
          </div>
          <h1 className="title-glow text-6xl font-bold tracking-wider sm:text-7xl">
            AIMLAB
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Kovaaks風エイム練習 — クリッキング・トラッキング・スイッチングで
            <br className="hidden sm:block" />
            エイムを鍛えよう
          </p>
        </div>

        <SettingsPanel settings={settings} onChange={onSettingsChange} />

        <button type="button" onClick={onStart} className="btn-primary">
          START
        </button>

        <a href="/gamepad" className="text-xs text-cyan-600 underline">
          コントローラー診断ページ
        </a>

        <p className="text-xs text-slate-600">
          ゲーム中はクリック/Aボタンで開始 · Options/ESCで一時停止
          <br />
          USBコントローラー対応（右スティック + R1）
        </p>
      </div>
    </div>
  );
}
