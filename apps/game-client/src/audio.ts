/** Efeitos sonoros sintetizados (WebAudio) + música de fim de corrida. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

interface EngineNodes {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

interface DriftNodes {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

let engineNodes: EngineNodes | null = null;
let driftNodes: DriftNodes | null = null;
let engineFrequency = 62;
let endMusic: HTMLAudioElement | null = null;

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
  if (endMusic) endMusic.muted = value;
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

function makeNoiseBuffer(audio: AudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Liga o motor sintetizado (loop contínuo). Idempotente. */
export function startEngineSound(): void {
  const audio = ensure();
  if (!audio || !master || engineNodes) return;

  const gain = audio.createGain();
  gain.gain.value = 0.0001;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 520;
  filter.Q.value = 1.1;

  const oscA = audio.createOscillator();
  oscA.type = "sawtooth";
  oscA.frequency.value = engineFrequency;
  const oscB = audio.createOscillator();
  oscB.type = "square";
  oscB.frequency.value = engineFrequency * 0.52;

  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  oscA.start();
  oscB.start();
  gain.gain.exponentialRampToValueAtTime(0.075, audio.currentTime + 0.35);

  const driftSource = audio.createBufferSource();
  driftSource.buffer = makeNoiseBuffer(audio);
  driftSource.loop = true;
  const driftFilter = audio.createBiquadFilter();
  driftFilter.type = "bandpass";
  driftFilter.frequency.value = 1900;
  driftFilter.Q.value = 0.9;
  const driftGain = audio.createGain();
  driftGain.gain.value = 0.0001;
  driftSource.connect(driftFilter);
  driftFilter.connect(driftGain);
  driftGain.connect(master);
  driftSource.start();

  engineNodes = { oscA, oscB, filter, gain };
  driftNodes = { source: driftSource, filter: driftFilter, gain: driftGain };
  engineFrequency = 62;
}

/** Atualiza pitch/volume do motor e o chiado de pneus. */
export function updateEngineSound(
  speed: number,
  throttle: boolean,
  boosting: boolean,
  drift: number,
  paused = false,
): void {
  if (!engineNodes || !driftNodes || !ctx) return;
  const now = ctx.currentTime;
  const absSpeed = Math.abs(speed);
  const targetFrequency = paused
    ? 54
    : 62 + absSpeed * 4.1 + (throttle ? 18 : 0) + (boosting ? 55 : 0);
  engineFrequency += (targetFrequency - engineFrequency) * 0.16;
  const targetGain = paused ? 0.012 : throttle || absSpeed > 1 ? 0.085 : 0.045;
  engineNodes.oscA.frequency.setTargetAtTime(engineFrequency, now, 0.05);
  engineNodes.oscB.frequency.setTargetAtTime(engineFrequency * 0.52, now, 0.05);
  engineNodes.filter.frequency.setTargetAtTime(380 + absSpeed * 26 + (boosting ? 240 : 0), now, 0.08);
  engineNodes.gain.gain.setTargetAtTime(targetGain, now, 0.08);

  const driftTarget = paused ? 0 : Math.min(0.11, Math.max(0, drift - 0.06) * 0.32 + (drift > 0.16 ? 0.02 : 0));
  driftNodes.gain.gain.setTargetAtTime(driftTarget, now, 0.06);
  driftNodes.filter.frequency.setTargetAtTime(1500 + Math.min(1800, absSpeed * 30), now, 0.08);
}

/** Desliga o motor com fade curto. Idempotente. */
export function stopEngineSound(): void {
  if (!engineNodes) return;
  const audio = ctx;
  if (audio) {
    const now = audio.currentTime;
    engineNodes.gain.gain.setTargetAtTime(0.0001, now, 0.05);
    driftNodes?.gain.gain.setTargetAtTime(0.0001, now, 0.03);
  }
  const nodes = engineNodes;
  const drift = driftNodes;
  engineNodes = null;
  driftNodes = null;
  window.setTimeout(() => {
    try {
      nodes.oscA.stop();
      nodes.oscB.stop();
      nodes.gain.disconnect();
      nodes.filter.disconnect();
      drift?.source.stop();
      drift?.gain.disconnect();
      drift?.filter.disconnect();
    } catch {
      /* já parado */
    }
  }, 280);
}

/** Música de fim de corrida (resources/music_endrace.mp3 copiada para /public). */
export function playEndMusic(): void {
  if (!endMusic) {
    endMusic = new Audio("/sounds/music_endrace.mp3");
    endMusic.loop = false;
    endMusic.volume = 0.65;
    endMusic.preload = "auto";
  }
  endMusic.muted = muted;
  endMusic.currentTime = 0;
  void endMusic.play().catch(() => {
    /* autoplay bloqueado até uma interação; não interrompe o jogo */
  });
}

export function stopEndMusic(): void {
  if (!endMusic) return;
  endMusic.pause();
  endMusic.currentTime = 0;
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
  carStart(): void {
    // Partida: motor de arranque, pequenas explosões e aceleração inicial.
    tone(68, 0.14, "square", 0.35, 52);
    window.setTimeout(() => tone(74, 0.12, "square", 0.32, 96), 150);
    window.setTimeout(() => tone(110, 0.28, "sawtooth", 0.28, 210), 330);
    window.setTimeout(() => tone(180, 0.35, "sawtooth", 0.2, 330), 520);
    startEngineSound();
  },
};
