// app/lib/sounds.ts
// Syntezowane na żywo w Web Audio API ciepłe dźwięki interfejsu (bez opóźnień i bez plików MP3)

export type SoundType = "click" | "success" | "error";
export type SoundProfile = "thock" | "kalimba" | "paper" | "muted";

const SOUND_PROFILE_KEY = "cozy_sound_profile";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let unlockBound = false;

const getAudioContext = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  return audioCtx;
};

// Odblokuj AudioContext przy pierwszym dotknięciu / wciśnięciu klawisza (ważne w Safari/iOS)
const bindAudioUnlock = () => {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
};

if (typeof window !== "undefined") {
  bindAudioUnlock();
}

const getNoiseBuffer = (ctx: AudioContext): AudioBuffer => {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.05); // 50 ms krótkiego szumu
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
};

export const getSoundProfile = (): SoundProfile => {
  if (typeof window === "undefined") return "thock";
  const saved = localStorage.getItem(SOUND_PROFILE_KEY);
  if (saved === "thock" || saved === "kalimba" || saved === "paper" || saved === "muted") {
    return saved;
  }
  return "thock";
};

export const setSoundProfile = (profile: SoundProfile) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(SOUND_PROFILE_KEY, profile);
};

// Miękki, ciepły „thock” jak cicha klawiatura mechaniczna / drewniany klocek
const playThockClick = (ctx: AudioContext, now: number) => {
  const jitter = 0.96 + Math.random() * 0.08; // ±4% naturalnej wariacji

  // 1. Ciepłe ciało dźwięku (niski rezonans)
  const osc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(260 * jitter, now);
  osc.frequency.exponentialRampToValueAtTime(98 * jitter, now + 0.045);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.linearRampToValueAtTime(0.28, now + 0.004);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

  osc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);

  // 2. Krótki, przytłumiony dotyk klawisza (przefiltrowany szum)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1250 * jitter, now);
  filter.Q.setValueAtTime(1.3, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.linearRampToValueAtTime(0.11, now + 0.002);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.024);
};

// Delikatna kalimba / drewniana marimba
const playKalimbaClick = (ctx: AudioContext, now: number) => {
  const jitter = 0.97 + Math.random() * 0.06;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = "sine";
  osc.frequency.setValueAtTime(520 * jitter, now);
  osc.frequency.exponentialRampToValueAtTime(495 * jitter, now + 0.085);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1500, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
};

// Organiczne stuknięcie w kartkę / książkę
const playPaperClick = (ctx: AudioContext, now: number) => {
  const jitter = 0.94 + Math.random() * 0.12;
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(880 * jitter, now);
  filter.Q.setValueAtTime(0.9, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + 0.042);
};

// Ciepły dwudźwięk sukcesu (kwinta w miękkim rejestrze)
const playSuccessChime = (ctx: AudioContext, now: number) => {
  const notes = [523.25, 659.25]; // C5 -> E5
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.075;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.27);
  });
};

// Łagodny, przytłumiony dwuton błędu (bez ostrego brzęczenia)
const playSoftError = (ctx: AudioContext, now: number) => {
  const notes = [220, 174.61]; // A3 -> F3
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.08;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(650, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.2, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.17);
  });
};

const triggerSound = (ctx: AudioContext, type: SoundType, profile: SoundProfile) => {
  const now = ctx.currentTime;
  if (type === "click") {
    if (profile === "kalimba") playKalimbaClick(ctx, now);
    else if (profile === "paper") playPaperClick(ctx, now);
    else playThockClick(ctx, now);
  } else if (type === "success") {
    playSuccessChime(ctx, now);
  } else if (type === "error") {
    playSoftError(ctx, now);
  }
};

export const playSound = (type: SoundType, overrideProfile?: SoundProfile) => {
  if (typeof window === "undefined") return;

  const profile = overrideProfile ?? getSoundProfile();
  if (profile === "muted") return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx
        .resume()
        .then(() => triggerSound(ctx, type, profile))
        .catch(() => {});
    } else {
      triggerSound(ctx, type, profile);
    }
  } catch (error) {
    console.warn("Odtwarzanie dźwięku pominięte:", error);
  }
};
