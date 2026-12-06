"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAimStickInput,
  getGamepadDebugInfo,
  hasAnyGamepadInput,
  isFirePressed,
  isOptionsPressed,
  pollGamepad,
  stickToMovement,
  type GamepadDebugInfo,
} from "@/lib/gamepad";

interface UseAimInputOptions {
  sensitivity: number;
  enabled: boolean;
  onFireEdge?: () => void;
  onFireHoldChange?: (held: boolean) => void;
  onSessionActiveChange?: (active: boolean) => void;
  useFireHold?: boolean;
  fireRepeatWhileHeld?: boolean;
  fireRepeatMs?: number;
}

export function useAimInput({
  sensitivity,
  enabled,
  onFireEdge,
  onFireHoldChange,
  onSessionActiveChange,
  useFireHold = false,
  fireRepeatWhileHeld = false,
  fireRepeatMs = 80,
}: UseAimInputOptions) {
  const crosshairRef = useRef<HTMLDivElement>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const sensitivityRef = useRef(sensitivity);
  const sessionActiveRef = useRef(false);
  const lockedRef = useRef(false);
  const fireWasPressedRef = useRef(false);
  const lastFireRepeatRef = useRef(0);
  const onFireEdgeRef = useRef(onFireEdge);
  const onFireHoldChangeRef = useRef(onFireHoldChange);
  const onSessionActiveChangeRef = useRef(onSessionActiveChange);
  const useFireHoldRef = useRef(useFireHold);
  const fireRepeatWhileHeldRef = useRef(fireRepeatWhileHeld);
  const fireRepeatMsRef = useRef(fireRepeatMs);
  const enabledRef = useRef(enabled);

  const [isActive, setIsActive] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const [gamepadDebug, setGamepadDebug] = useState<GamepadDebugInfo | null>(
    null,
  );

  sensitivityRef.current = sensitivity;
  onFireEdgeRef.current = onFireEdge;
  onFireHoldChangeRef.current = onFireHoldChange;
  onSessionActiveChangeRef.current = onSessionActiveChange;
  useFireHoldRef.current = useFireHold;
  fireRepeatWhileHeldRef.current = fireRepeatWhileHeld;
  fireRepeatMsRef.current = fireRepeatMs;
  enabledRef.current = enabled;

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
    setIsActive(sessionActiveRef.current);
  }, []);

  /** ゲーム開始 — マウス・コントローラー両方有効 */
  const startSession = useCallback(
    (element?: HTMLElement) => {
      sessionActiveRef.current = true;
      fireWasPressedRef.current = false;
      lastFireRepeatRef.current = 0;
      onSessionActiveChangeRef.current?.(true);
      syncActiveState();

      const hasPad = !!pollGamepad();
      if (element && !hasPad) {
        element.requestPointerLock();
      }
    },
    [syncActiveState],
  );

  const requestLock = useCallback(
    (element: HTMLElement) => {
      startSession(element);
    },
    [startSession],
  );

  const exitInput = useCallback(() => {
    sessionActiveRef.current = false;
    lockedRef.current = false;
    fireWasPressedRef.current = false;
    lastFireRepeatRef.current = 0;
    setIsLocked(false);
    setIsActive(false);
    onSessionActiveChangeRef.current?.(false);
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
    const now = performance.now();
    const rising = fireNow && !fireWasPressedRef.current;

    if (useFireHoldRef.current) {
      if (fireNow !== fireWasPressedRef.current) {
        onFireHoldChangeRef.current?.(fireNow);
      }
    } else if (fireNow) {
      const shouldFire =
        rising ||
        (fireRepeatWhileHeldRef.current &&
          now - lastFireRepeatRef.current >= fireRepeatMsRef.current);

      if (shouldFire) {
        onFireEdgeRef.current?.();
        lastFireRepeatRef.current = now;
      }
    }

    if (!fireNow) {
      lastFireRepeatRef.current = 0;
    }

    fireWasPressedRef.current = fireNow;
  }, []);

  useEffect(() => {
    initPosition();

    const onMove = (e: MouseEvent) => {
      if (!sessionActiveRef.current || !enabledRef.current) return;

      if (lockedRef.current) {
        const s = sensitivityRef.current;
        posRef.current.x += e.movementX * s;
        posRef.current.y += e.movementY * s;
      } else {
        posRef.current.x = e.clientX;
        posRef.current.y = e.clientY;
      }

      clampPosition();
      updateDOM();
    };

    const onLockChange = () => {
      const locked = document.pointerLockElement !== null;
      lockedRef.current = locked;
      setIsLocked(locked);
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onLockChange);

    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
  }, [initPosition, updateDOM, clampPosition]);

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
  }, []);

  useEffect(() => {
    let raf = 0;

    const tick = () => {
      const debug = getGamepadDebugInfo();
      setGamepadDebug(debug);

      const pad = pollGamepad();
      setGamepadConnected(debug.slots.some((s) => s.connected));
      setGamepadName(pad?.id ?? null);

      if (!enabledRef.current) {
        fireWasPressedRef.current = true;
        onFireHoldChangeRef.current?.(false);
        raf = requestAnimationFrame(tick);
        return;
      }

      if (
        pad &&
        !sessionActiveRef.current &&
        hasAnyGamepadInput(pad) &&
        !isOptionsPressed(pad)
      ) {
        startSession();
      }

      if (pad && sessionActiveRef.current) {
        applyStick(pad);
        applyFire(pad);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [startSession, applyStick, applyFire]);

  return {
    crosshairRef,
    getPosition,
    requestLock,
    startSession,
    exitInput,
    isActive,
    isLocked,
    gamepadConnected,
    gamepadName,
    gamepadDebug,
    initPosition,
  };
}
