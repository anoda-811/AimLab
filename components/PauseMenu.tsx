"use client";

import { useCallback, useEffect, useRef } from "react";
import { useGamepadMenu } from "@/hooks/useGamepadMenu";
import { isCancelPressed, pollGamepad } from "@/lib/gamepad";

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onLeave: () => void;
}

const ACTIONS = ["resume", "restart", "leave"] as const;

export function PauseMenu({ onResume, onRestart, onLeave }: PauseMenuProps) {
  const handleConfirm = useCallback(
    (index: number) => {
      const action = ACTIONS[index];
      if (action === "resume") onResume();
      else if (action === "restart") onRestart();
      else onLeave();
    },
    [onResume, onRestart, onLeave],
  );

  const focusedIndex = useGamepadMenu({
    itemCount: 3,
    onConfirm: handleConfirm,
    axis: "vertical",
  });

  const onResumeRef = useRef(onResume);
  onResumeRef.current = onResume;

  useEffect(() => {
    let raf = 0;
    let primed = false;
    let wasCancel = false;

    const tick = () => {
      const pad = pollGamepad();
      if (pad) {
        const cancel = isCancelPressed(pad);
        if (primed && cancel && !wasCancel) onResumeRef.current();
        wasCancel = cancel;
        primed = true;
      } else {
        primed = false;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const items = [
    { label: "続ける", action: onResume, primary: true },
    { label: "最初から", action: onRestart, primary: false },
    { label: "シナリオ一覧に戻る", action: onLeave, primary: false },
  ];

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70">
      <div className="result-card w-full max-w-sm">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.3em] text-cyan-400/70">
            Pause
          </div>
          <h2 className="mt-2 text-xl font-bold text-white">メニュー</h2>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {items.map((item, index) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`${item.primary ? "btn-primary" : "btn-secondary"} w-full ${
                focusedIndex === index ? "gamepad-focus" : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-600">
          パッド: ↑ ↓ で選択 · A で決定 · Options / B で続ける
        </p>
      </div>
    </div>
  );
}
