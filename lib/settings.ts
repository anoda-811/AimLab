export interface Settings {
  sensitivity: number;
  soundEnabled: boolean;
}

const STORAGE_KEY = "aimlab-settings";

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1.0,
  soundEnabled: true,
};

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      sensitivity:
        typeof parsed.sensitivity === "number"
          ? parsed.sensitivity
          : DEFAULT_SETTINGS.sensitivity,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
