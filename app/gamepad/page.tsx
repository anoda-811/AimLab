"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SpaceBackground } from "@/components/SpaceBackground";

interface SlotInfo {
  index: number;
  id: string;
  connected: boolean;
  mapping: string;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
}

export default function GamepadTestPage() {
  const [armed, setArmed] = useState(false);
  const [slots, setSlots] = useState<(SlotInfo | null)[]>([]);
  const armedRef = useRef(false);

  useEffect(() => {
    let raf = 0;

    const tick = () => {
      const pads = navigator.getGamepads();
      const next: (SlotInfo | null)[] = [];

      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad) {
          next.push(null);
          continue;
        }
        next.push({
          index: pad.index,
          id: pad.id || "(no id)",
          connected: pad.connected,
          mapping: pad.mapping || "none",
          axes: Array.from(pad.axes).map((v) => Math.round(v * 1000) / 1000),
          buttons: Array.from(pad.buttons).map((b) => ({
            pressed: b.pressed,
            value: Math.round(b.value * 1000) / 1000,
          })),
        });
      }

      setSlots(next);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const hasInput = slots.some(
    (s) =>
      s?.connected &&
      (s.axes.some((a) => Math.abs(a) > 0.05) ||
        s.buttons.some((b) => b.pressed || b.value > 0.1)),
  );

  return (
    <div className="relative min-h-screen overflow-auto">
      <SpaceBackground />
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-10">
        <Link href="/" className="btn-ghost mb-6 inline-block text-xs">
          ← 戻る
        </Link>

        <h1 className="text-2xl font-bold text-white">Gamepad 診断</h1>
        <p className="mt-2 text-sm text-slate-400">
          ブラウザがコントローラーを認識しているか確認します
        </p>

        <button
          type="button"
          onClick={() => {
            armedRef.current = true;
            setArmed(true);
          }}
          className="btn-primary mt-6"
        >
          {armed ? "✓ 有効化済み" : "① ここをクリックして有効化"}
        </button>

        <p className="mt-3 text-sm text-cyan-400/80">
          {armed
            ? "② コントローラーのボタンを押すか、スティックを動かしてください"
            : "↑ 先にこのボタンをクリックしてからパッドを操作"}
        </p>

        {hasInput && (
          <p className="mt-2 text-sm font-bold text-green-400">
            ✓ 入力を検出しました！
          </p>
        )}

        <div className="mt-8 flex flex-col gap-4">
          {slots.length === 0 && (
            <p className="text-slate-500">スロットなし — パッド未接続</p>
          )}
          {slots.map((slot, i) =>
            slot ? (
              <div key={i} className="result-card font-mono text-xs">
                <div className="mb-2 text-sm text-white">
                  Slot {slot.index}: {slot.connected ? "🟢" : "🔴"}{" "}
                  {slot.id}
                </div>
                <div className="text-slate-500">mapping: {slot.mapping}</div>
                <div className="mt-1 text-cyan-300">
                  axes ({slot.axes.length}): [{slot.axes.join(", ")}]
                </div>
                <div className="mt-1 text-yellow-300">
                  buttons:{" "}
                  {slot.buttons
                    .map((b, bi) =>
                      b.pressed || b.value > 0.1 ? `${bi}:${b.value}` : null,
                    )
                    .filter(Boolean)
                    .join(", ") || "—"}
                </div>
              </div>
            ) : (
              <div key={i} className="text-slate-700">
                Slot {i}: (empty)
              </div>
            ),
          )}
        </div>

        <div className="result-card mt-8 text-sm text-slate-400">
          <p className="font-semibold text-slate-300">動かない場合</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs">
            <li>Chrome または Edge を使う</li>
            <li>USBで直接接続（Bluetoothより安定）</li>
            <li>Steam を起動している場合は一度終了</li>
            <li>PSコントローラーは DS4Windows 等で XInput モードに</li>
            <li>Switch Pro はブラウザ非対応のことが多い</li>
            <li>Xbox コントローラーが最も確実</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
