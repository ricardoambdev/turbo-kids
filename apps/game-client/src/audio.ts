/** Efeitos sonoros sintetizados (WebAudio), sem arquivos externos. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(value: boolean): void {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.32;
}

export function isMuted(): boolean {
  return muted;
}

function tone(freq: number, duration: number, type: OscillatorType = "sine", volume = 0.6, slideTo?: number): void {
  const audio = ensure();
  if (!audio || !master || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), audio.currentTime + duration);
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, audio.currentTime + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(audio.currentTime + duration + 0.02);
}

export const sfx = {
  unlock(): void {
    ensure();
  },
  click(): void {
    tone(520, 0.07, "triangle", 0.35);
  },
  countdown(final = false): void {
    tone(final ? 880 : 440, final ? 0.5 : 0.16, "square", 0.3);
  },
  go(): void {
    tone(660, 0.16, "square", 0.35);
    window.setTimeout(() => tone(990, 0.3, "square", 0.35), 120);
  },
  coin(): void {
    tone(1180, 0.08, "sine", 0.3);
    window.setTimeout(() => tone(1560, 0.1, "sine", 0.25), 60);
  },
  item(): void {
    tone(420, 0.12, "triangle", 0.35, 720);
  },
  boost(): void {
    tone(180, 0.35, "sawtooth", 0.18, 620);
  },
  correct(): void {
    tone(720, 0.12, "sine", 0.3);
    window.setTimeout(() => tone(1080, 0.16, "sine", 0.3), 110);
  },
  wrong(): void {
    tone(280, 0.2, "sawtooth", 0.22, 160);
  },
  crash(): void {
    tone(120, 0.12, "sawtooth", 0.12, 60);
  },
  finish(): void {
    [523, 659, 784, 1046].forEach((f, i) => window.setTimeout(() => tone(f, 0.25, "triangle", 0.3), i * 140));
  },
};
