"use client";

import { useEffect, useState } from "react";
import type { Settings } from "@/lib/settings";
import { pollGamepad } from "@/lib/gamepad";

interface SettingsPanelProps {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

export function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const [gamepadName, setGamepadName] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      const pad = pollGamepad();
      setGamepadName(pad?.id ?? null);
    };

    const onConnected = (e: GamepadEvent) => {
      setGamepadName(e.gamepad.id);
    };

    refresh();
    window.addEventListener("gamepadconnected", onConnected);
    window.addEventListener("gamepaddisconnected", refresh);
    return () => {
      window.removeEventListener("gamepadconnected", onConnected);
      window.removeEventListener("gamepaddisconnected", refresh);
    };
  }, []);

  return (
    <div className="settings-panel w-full max-w-xs">
      <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400/80">
        設定
      </div>

      <label className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-400">感度</span>
          <span className="font-mono text-cyan-300">
            {settings.sensitivity.toFixed(1)}
          </span>
        </div>
        <input
          type="range"
          min={0.1}
          max={5}
          step={0.1}
          value={settings.sensitivity}
          onChange={(e) =>
            onChange({ ...settings, sensitivity: parseFloat(e.target.value) })
          }
          className="sensitivity-slider w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-600">
          <span>0.1</span>
          <span>1.0</span>
          <span>5.0</span>
        </div>
      </label>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-slate-400">音</span>
        <button
          type="button"
          onClick={() =>
            onChange({ ...settings, soundEnabled: !settings.soundEnabled })
          }
          className={`sound-toggle ${settings.soundEnabled ? "sound-toggle-on" : ""}`}
          aria-pressed={settings.soundEnabled}
        >
          <span className="sound-toggle-knob" />
          <span className="font-mono text-xs">
            {settings.soundEnabled ? "オン" : "オフ"}
          </span>
        </button>
      </div>

      <div className="mt-4 border-t border-cyan-900/30 pt-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-400">コントローラー</span>
          <span
            className={`font-mono text-xs ${gamepadName ? "text-green-400" : "text-slate-600"}`}
          >
            {gamepadName ? "接続済" : "未接続"}
          </span>
        </div>
        {gamepadName && (
          <p className="mt-1 truncate text-[10px] text-slate-600" title={gamepadName}>
            {gamepadName}
          </p>
        )}
      </div>
    </div>
  );
}
