"use client";

import { useEffect, useRef, useState } from "react";
import {
  isConfirmPressed,
  isMenuNavDown,
  isMenuNavLeft,
  isMenuNavRight,
  isMenuNavUp,
  pollGamepad,
} from "@/lib/gamepad";

type MenuAxis = "horizontal" | "vertical";

interface UseGamepadMenuOptions {
  itemCount: number;
  onConfirm: (index: number) => void;
  enabled?: boolean;
  axis?: MenuAxis;
}

/** 十字キー / スティックで選択 · A で決定 */
export function useGamepadMenu({
  itemCount,
  onConfirm,
  enabled = true,
  axis = "horizontal",
}: UseGamepadMenuOptions) {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const focusedIndexRef = useRef(0);
  const onConfirmRef = useRef(onConfirm);
  const wasPrevRef = useRef(false);
  const wasNextRef = useRef(false);
  const wasConfirmRef = useRef(false);

  focusedIndexRef.current = focusedIndex;
  onConfirmRef.current = onConfirm;

  useEffect(() => {
    setFocusedIndex(0);
  }, [itemCount]);

  useEffect(() => {
    if (!enabled || itemCount <= 0) return;

    let raf = 0;
    // 画面切替直後に押しっぱなしの A を新規決定と誤認しない
    let primed = false;

    const tick = () => {
      const pad = pollGamepad();

      if (pad) {
        const prev =
          axis === "vertical" ? isMenuNavUp(pad) : isMenuNavLeft(pad);
        const next =
          axis === "vertical" ? isMenuNavDown(pad) : isMenuNavRight(pad);
        const confirm = isConfirmPressed(pad);

        if (primed) {
          if (prev && !wasPrevRef.current) {
            setFocusedIndex((i) => Math.max(0, i - 1));
          }
          if (next && !wasNextRef.current) {
            setFocusedIndex((i) => Math.min(itemCount - 1, i + 1));
          }
          if (confirm && !wasConfirmRef.current) {
            onConfirmRef.current(focusedIndexRef.current);
          }
        }

        wasPrevRef.current = prev;
        wasNextRef.current = next;
        wasConfirmRef.current = confirm;
        primed = true;
      } else {
        primed = false;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, itemCount, axis]);

  return focusedIndex;
}
