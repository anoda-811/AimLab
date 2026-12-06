let hitAudio: HTMLAudioElement | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function isSoundEnabled() {
  return soundEnabled;
}

function getHitAudio(): HTMLAudioElement {
  if (!hitAudio) {
    hitAudio = new Audio("/sounds/hit.mp3");
    hitAudio.volume = 0.6;
    hitAudio.preload = "auto";
  }
  return hitAudio;
}

let audioContext: AudioContext | null = null;

function getContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext();
  }
  return audioContext;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = "sine",
  volume = 0.25,
) {
  if (!soundEnabled) return;
  const ctx = getContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}

export function playHitSound() {
  if (!soundEnabled) return;
  const audio = getHitAudio();
  audio.currentTime = 0;
  void audio.play().catch(() => {});
}

/** 連射用 — 重ねて再生 */
export function playTrackingHitSound() {
  if (!soundEnabled) return;
  const base = getHitAudio();
  const clone = base.cloneNode() as HTMLAudioElement;
  clone.volume = base.volume;
  void clone.play().catch(() => {});
}

export function playMissSound() {
  playTone(180, 0.15, "triangle", 0.15);
}

export function playSwitchSound() {
  playTone(660, 0.06, "sine", 0.18);
  setTimeout(() => playTone(990, 0.06, "sine", 0.15), 50);
}

export function preloadSounds() {
  getHitAudio().load();
}
