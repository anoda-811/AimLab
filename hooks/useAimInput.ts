"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAimStickInput,
  getGamepadDebugInfo,
  hasAnyGamepadInput,
  isFirePressed,
  pollGamepad,
  stickToMovement,
  type GamepadDebugInfo,
} from "@/lib/gamepad";

interface UseAimInputOptions {
  sensitivity: number;
  enabled: boolean;
  onFireEdge?: () => void;
  onFireHoldChange?: (held: boolean) => void;
  useFireHold?: boolean;
}

export function useAimInput({
  sensitivity,
  enabled,
  onFireEdge,
  onFireHoldChange,
  useFireHold = false,
}: UseAimInputOptions) {
  const crosshairRef = useRef<HTMLDivElement>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const sensitivityRef = useRef(sensitivity);
  const lockedRef = useRef(false);
  const gamepadActiveRef = useRef(false);
  const gamepadArmedRef = useRef(false);
  const fireWasPressedRef = useRef(false);
  const onFireEdgeRef = useRef(onFireEdge);
  const onFireHoldChangeRef = useRef(onFireHoldChange);
  const useFireHoldRef = useRef(useFireHold);
  const enabledRef = useRef(enabled);

  const [isActive, setIsActive] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadArmed, setGamepadArmed] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [gamepadDebug, setGamepadDebug] = useState<GamepadDebugInfo | null>(
    null,
  );

  sensitivityRef.current = sensitivity;
  onFireEdgeRef.current = onFireEdge;
  onFireHoldChangeRef.current = onFireHoldChange;
  useFireHoldRef.current = useFireHold;
  enabledRef.current = enabled;

  const armGamepad = useCallback(() => {
    gamepadArmedRef.current = true;
    setGamepadArmed(true);
  }, []);

  const updateDOM = useCallback(() => {
    const el = crosshairRef.current;
    if (!el) return;
    const { x, y } = posRef.current;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
  }, []);

  const clampPosition = useCallback(() => {
    posRef.current.x = Math.max(
      0,
      Math.min(window.innerWidth, posRef.current.x),
    );
    posRef.current.y = Math.max(
      0,
      Math.min(window.innerHeight, posRef.current.y),
    );
  }, []);

  const initPosition = useCallback(() => {
    posRef.current = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    };
    updateDOM();
  }, [updateDOM]);

  const syncActiveState = useCallback(() => {
    setIsActive(lockedRef.current || gamepadActiveRef.current);
  }, []);

  const startGamepadMode = useCallback(() => {
    gamepadActiveRef.current = true;
    lockedRef.current = false;
    fireWasPressedRef.current = false;
    setIsLocked(false);
    syncActiveState();
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [syncActiveState]);

  const requestLock = useCallback((element: HTMLElement) => {
    armGamepad();
    gamepadActiveRef.current = false;
    element.requestPointerLock();
  }, [armGamepad]);

  const exitInput = useCallback(() => {
    gamepadActiveRef.current = false;
    lockedRef.current = false;
    fireWasPressedRef.current = false;
    setIsLocked(false);
    setIsActive(false);
    onFireHoldChangeRef.current?.(false);
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, []);

  const getPosition = useCallback(() => posRef.current, []);

  const applyStick = useCallback(
    (pad: Gamepad) => {
      const stick = getAimStickInput(pad);
      const { dx, dy } = stickToMovement(
        stick.x,
        stick.y,
        sensitivityRef.current,
      );
      if (dx === 0 && dy === 0) return;
      posRef.current.x += dx;
      posRef.current.y += dy;
      clampPosition();
      updateDOM();
    },
    [clampPosition, updateDOM],
  );

  const applyFire = useCallback((pad: Gamepad) => {
    const fireNow = isFirePressed(pad);
    if (useFireHoldRef.current) {
      onFireHoldChangeRef.current?.(fireNow);
    } else if (fireNow && !fireWasPressedRef.current) {
      onFireEdgeRef.current?.();
    }
    fireWasPressedRef.current = fireNow;
  }, []);

  useEffect(() => {
    initPosition();

    const onMove = (e: MouseEvent) => {
      if (!lockedRef.current) return;
      const s = sensitivityRef.current;
      posRef.current.x += e.movementX * s;
      posRef.current.y += e.movementY * s;
      clampPosition();
      updateDOM();
    };

    const onLockChange = () => {
      const locked = document.pointerLockElement !== null;
      lockedRef.current = locked;
      setIsLocked(locked);
      if (locked) gamepadActiveRef.current = false;
      syncActiveState();
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onLockChange);

    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
  }, [initPosition, updateDOM, clampPosition, syncActiveState]);

  useEffect(() => {
    const onConnected = (e: GamepadEvent) => {
      setGamepadConnected(true);
      setGamepadName(e.gamepad.id);
    };

    const onDisconnected = () => {
      const pad = pollGamepad();
      setGamepadConnected(!!pad);
      setGamepadName(pad?.id ?? null);
      if (!pad) {
        gamepadActiveRef.current = false;
        syncActiveState();
        onFireHoldChangeRef.current?.(false);
      }
    };

    window.addEventListener("gamepadconnected", onConnected);
    window.addEventListener("gamepaddisconnected", onDisconnected);

    const existing = pollGamepad();
    if (existing) {
      setGamepadConnected(true);
      setGamepadName(existing.id);
    }

    return () => {
      window.removeEventListener("gamepadconnected", onConnected);
      window.removeEventListener("gamepaddisconnected", onDisconnected);
    };
  }, [syncActiveState]);

  useEffect(() => {
    let raf = 0;

    const tick = () => {
      const debug = getGamepadDebugInfo();
      setGamepadDebug(debug);

      const pad = pollGamepad();
      setGamepadConnected(debug.slots.some((s) => s.connected));
      setGamepadName(pad?.id ?? null);

      if (pad && enabledRef.current && gamepadArmedRef.current) {
        const inputActive = lockedRef.current || gamepadActiveRef.current;

        if (!inputActive && hasAnyGamepadInput(pad)) {
          startGamepadMode();
        }

        if (lockedRef.current || gamepadActiveRef.current) {
          applyStick(pad);
          applyFire(pad);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [startGamepadMode, applyStick, applyFire]);

  return {
    crosshairRef,
    getPosition,
    requestLock,
    exitInput,
    armGamepad,
    isActive,
    isLocked,
    gamepadConnected,
    gamepadArmed,
    gamepadName,
    gamepadDebug,
    initPosition,
  };
}
