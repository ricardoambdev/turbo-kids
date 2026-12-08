import type {
  Vec3,
  CoinSpec,
  ItemBoxSpec,
  BoostPadSpec,
  TrackInfo,
  TrackTheme,
} from "./types";

/**
 * TURBO KIDS — definição das pistas.
 *
 * Cada pista é uma curva fechada em coordenadas polares:
 *
 *   raio(θ) = R0 + Σ Aₖ · sin(kθ + φₖ)
 *
 * Os parâmetros foram escolhidos para produzir traçados variados, com
 * chicanes e curvas de raios diferentes (de ~44 m a ~19 m). O raio mínimo
 * é sempre maior que metade da largura da pista, evitando dobras na malha.
 * O carro derrapa nas curvas fechadas, então é preciso dosar a velocidade.
 */

export const TRACK_SAMPLES_COUNT = 720;
export const CHECKPOINT_COUNT = 8;

export interface TrackSample {
  index: number;
  theta: number;
  x: number;
  z: number;
  tangentX: number;
  tangentZ: number;
  normalX: number;
  normalZ: number;
  heading: number;
  width: number;
  s: number;
}

interface TrackWave {
  k: number;
  A: number;
  phase: number;
}

interface TrackDefinition extends TrackInfo {
  R0: number;
  waves: TrackWave[];
  startOffset: number;
}

function theme(partial: TrackTheme): TrackTheme {
  return partial;
}

const DEFINITIONS: TrackDefinition[] = [
  {
    id: "parque-turbo",
    name: "Parque Turbo",
    description: "O clássico colorido da escola, com curvas mistas e bom espaço para ultrapassagens.",
    laps: 3,
    width: 16.6,
    difficulty: "facil",
    order: 1,
    R0: 133.55,
    startOffset: 2.3213,
    waves: [
      { k: 3, A: 12.36, phase: 1.518 },
      { k: 4, A: 13.56, phase: 4.853 },
      { k: 5, A: 5.6, phase: 3.979 },
    ],
    theme: theme({
      skyTop: 0x2f80ed,
      skyBottom: 0xd6f0ff,
      fog: 0xcdeaff,
      ground: 0x76c96a,
      groundDark: 0x63b95c,
      road: 0x4c5161,
      curbA: 0xe84141,
      curbB: 0xf8f4e8,
      tree: 0x2f9e44,
      treeDark: 0x1f7a34,
      mountain: 0x74b3a0,
      accent: 0xffd23f,
    }),
  },
  {
    id: "floresta-veloz",
    name: "Floresta Veloz",
    description: "Curvas sinuosas entre árvores gigantes; cuidado com as chicanes.",
    laps: 3,
    width: 17.6,
    difficulty: "facil",
    order: 2,
    R0: 143.92,
    startOffset: 4.0143,
    waves: [
      { k: 5, A: 7.92, phase: 0.233 },
      { k: 6, A: 7.77, phase: 3.823 },
    ],
    theme: theme({
      skyTop: 0x2f8f5b,
      skyBottom: 0xc7f9d0,
      fog: 0xbfeecb,
      ground: 0x3f8f4a,
      groundDark: 0x2f7038,
      road: 0x4a4f45,
      curbA: 0xf4a261,
      curbB: 0xfff3e0,
      tree: 0x1f6f3a,
      treeDark: 0x14502a,
      mountain: 0x4f8a6b,
      accent: 0xffd23f,
    }),
  },
  {
    id: "deserto-ardente",
    name: "Deserto Ardente",
    description: "Curvas rápidas e cactos no horizonte. A areia esconde as zebras!",
    laps: 3,
    width: 15.6,
    difficulty: "medio",
    order: 3,
    R0: 120.09,
    startOffset: 1.7453,
    waves: [
      { k: 2, A: 24.71, phase: 6.128 },
      { k: 3, A: 22.71, phase: 2.655 },
      { k: 4, A: 10.38, phase: 6.262 },
      { k: 5, A: 10.85, phase: 0.62 },
      { k: 6, A: 2.34, phase: 4.797 },
    ],
    theme: theme({
      skyTop: 0xf4a261,
      skyBottom: 0xffe8c2,
      fog: 0xffe0b0,
      ground: 0xe9c46a,
      groundDark: 0xd4a373,
      road: 0x61554a,
      curbA: 0xe76f51,
      curbB: 0xfefae0,
      tree: 0x2a9d8f,
      treeDark: 0x1f7a70,
      mountain: 0xc78b52,
      accent: 0xffb703,
    }),
  },
  {
    id: "montanha-nevada",
    name: "Montanha Nevada",
    description: "Subidas e curvas geladas no topo da montanha. Boa sorte na descida!",
    laps: 3,
    width: 17.5,
    difficulty: "medio",
    order: 4,
    R0: 124.71,
    startOffset: 4.7298,
    waves: [
      { k: 2, A: 4.35, phase: 1.814 },
      { k: 3, A: 7.56, phase: 0.911 },
      { k: 4, A: 5.73, phase: 1.731 },
      { k: 6, A: 2.9, phase: 2.789 },
      { k: 7, A: 5.74, phase: 1.049 },
    ],
    theme: theme({
      skyTop: 0x5b8fd9,
      skyBottom: 0xe8f4ff,
      fog: 0xdceeff,
      ground: 0xe8f4ff,
      groundDark: 0xc9dcef,
      road: 0x5a6472,
      curbA: 0x4361ee,
      curbB: 0xffffff,
      tree: 0x3f6f5f,
      treeDark: 0x2d5548,
      mountain: 0xbcd6e8,
      accent: 0x90e0ef,
    }),
  },
  {
    id: "fazenda-saltitante",
    name: "Fazenda Saltitante",
    description: "Curvas fechadas entre celeiros e plantações. O trator deixou marcas na pista!",
    laps: 3,
    width: 16.1,
    difficulty: "medio",
    order: 5,
    R0: 114.57,
    startOffset: 2.1642,
    waves: [
      { k: 2, A: 15.0, phase: 1.567 },
      { k: 3, A: 23.27, phase: 4.799 },
      { k: 5, A: 3.1, phase: 4.638 },
      { k: 6, A: 2.92, phase: 4.82 },
    ],
    theme: theme({
      skyTop: 0x6bbf59,
      skyBottom: 0xf6ffcc,
      fog: 0xeaf7c9,
      ground: 0xa7d86a,
      groundDark: 0x8cc352,
      road: 0x6b5b4b,
      curbA: 0xf4a261,
      curbB: 0xfff3e0,
      tree: 0x4f9d40,
      treeDark: 0x3a7a2e,
      mountain: 0x8fbf6a,
      accent: 0xffd23f,
    }),
  },
  {
    id: "cidade-neon",
    name: "Cidade Neon",
    description: "À noite, sob letreiros brilhantes, a pista encadeia curvas em S.",
    laps: 3,
    width: 17.2,
    difficulty: "medio",
    order: 6,
    R0: 133.58,
    startOffset: 4.948,
    waves: [
      { k: 2, A: 21.18, phase: 4.917 },
      { k: 3, A: 23.24, phase: 5.554 },
      { k: 4, A: 11.0, phase: 4.875 },
      { k: 5, A: 11.94, phase: 2.774 },
    ],
    theme: theme({
      skyTop: 0x1b1f3b,
      skyBottom: 0x4b2c83,
      fog: 0x2a2452,
      ground: 0x2a2d4a,
      groundDark: 0x1f2238,
      road: 0x1c1f33,
      curbA: 0x00f5d4,
      curbB: 0xff4d6d,
      tree: 0x5d3fd3,
      treeDark: 0x3c2a8c,
      mountain: 0x3a2d6b,
      accent: 0x00f5d4,
    }),
  },
  {
    id: "praia-radical",
    name: "Praia Radical",
    description: "Curvas longas à beira-mar, com areia fofa e muito sol.",
    laps: 3,
    width: 16.6,
    difficulty: "dificil",
    order: 7,
    R0: 146.56,
    startOffset: 0.2007,
    waves: [
      { k: 4, A: 14.8, phase: 0.351 },
      { k: 5, A: 13.67, phase: 1.197 },
      { k: 6, A: 4.34, phase: 3.324 },
    ],
    theme: theme({
      skyTop: 0x35c9e8,
      skyBottom: 0xfff6d5,
      fog: 0xd8f6ff,
      ground: 0xf4d35e,
      groundDark: 0xe0b84a,
      road: 0x6b7280,
      curbA: 0xee6c4d,
      curbB: 0xfff8e7,
      tree: 0x2a9d8f,
      treeDark: 0x1f7a70,
      mountain: 0x7ec8e3,
      accent: 0xff9f1c,
    }),
  },
  {
    id: "castelo-magico",
    name: "Castelo Mágico",
    description: "Curvas apertadas ao redor do castelo. A magia deixa a pista traiçoeira.",
    laps: 3,
    width: 17.8,
    difficulty: "dificil",
    order: 8,
    R0: 149.38,
    startOffset: 3.9095,
    waves: [
      { k: 3, A: 20.43, phase: 1.491 },
      { k: 4, A: 10.2, phase: 0.258 },
      { k: 5, A: 4.9, phase: 5.74 },
      { k: 7, A: 14.13, phase: 0.535 },
    ],
    theme: theme({
      skyTop: 0x7b2cbf,
      skyBottom: 0xe0aaff,
      fog: 0xd9b8ff,
      ground: 0x7ebc6f,
      groundDark: 0x5c9a50,
      road: 0x5a4a6a,
      curbA: 0x9b5de5,
      curbB: 0xffd6ff,
      tree: 0x3c7a4a,
      treeDark: 0x2b5b36,
      mountain: 0x8e7dbe,
      accent: 0xffd23f,
    }),
  },
  {
    id: "vulcao-turbulento",
    name: "Vulcão Turbulento",
    description: "Curvas em gancho na lava. Derrapar aqui é quase certo.",
    laps: 3,
    width: 16.4,
    difficulty: "dificil",
    order: 9,
    R0: 127.2,
    startOffset: 1.597,
    waves: [
      { k: 2, A: 28.43, phase: 4.54 },
      { k: 5, A: 9.2, phase: 0.746 },
      { k: 6, A: 2.8, phase: 3.707 },
      { k: 7, A: 10.78, phase: 4.172 },
    ],
    theme: theme({
      skyTop: 0x2b1b17,
      skyBottom: 0xd1491e,
      fog: 0xa34b2a,
      ground: 0x5c3a2e,
      groundDark: 0x432a21,
      road: 0x3a3335,
      curbA: 0xff6b35,
      curbB: 0xffd166,
      tree: 0x6b4f3a,
      treeDark: 0x4a3426,
      mountain: 0x7f4f24,
      accent: 0xff9f1c,
    }),
  },
  {
    id: "espaco-sideral",
    name: "Espaço Sideral",
    description: "A pista mais difícil: curvas em laço entre estrelas e nebulosas.",
    laps: 3,
    width: 16.0,
    difficulty: "dificil",
    order: 10,
    R0: 143.98,
    startOffset: 0.4581,
    waves: [
      { k: 2, A: 10.83, phase: 0.506 },
      { k: 3, A: 19.66, phase: 0.1535 },
      { k: 4, A: 17.64, phase: 0.063 },
      { k: 7, A: 13.6, phase: 5.764 },
    ],
    theme: theme({
      skyTop: 0x050816,
      skyBottom: 0x1b2a4a,
      fog: 0x0f1a33,
      ground: 0x141a2e,
      groundDark: 0x0d1222,
      road: 0x2a2f45,
      curbA: 0x00f5d4,
      curbB: 0x9b5de5,
      tree: 0x3c096c,
      treeDark: 0x240046,
      mountain: 0x432874,
      accent: 0x00f5d4,
      stars: true,
    }),
  },
];

export const TRACKS: TrackInfo[] = DEFINITIONS.map(({ R0, waves, startOffset, ...info }) => info);

export const DEFAULT_TRACK_ID = "parque-turbo";
export const COIN_Y = 1.1;
export const ITEM_BOX_Y = 1.4;
export const WORLD_RADIUS = 300;

function pointWithOffset(sample: TrackSample, lateral: number): { x: number; z: number; angle: number } {
  return {
    x: sample.x + sample.normalX * lateral,
    z: sample.z + sample.normalZ * lateral,
    angle: sample.heading,
  };
}

export class TrackData {
  readonly info: TrackInfo;
  readonly samples: TrackSample[];
  readonly length: number;
  readonly coins: CoinSpec[];
  readonly itemBoxes: ItemBoxSpec[];
  readonly boostPads: BoostPadSpec[];
  readonly checkpoints: number[];
  private readonly definition: TrackDefinition;

  constructor(definition: TrackDefinition) {
    this.definition = definition;
    const { R0, waves, startOffset, width } = definition;
    this.info = {
      id: definition.id,
      name: definition.name,
      description: definition.description,
      laps: definition.laps,
      width,
      difficulty: definition.difficulty,
      order: definition.order,
      theme: definition.theme,
    };

    const radius = (theta: number): number => {
      const angle = theta + startOffset;
      let r = R0;
      for (const wave of waves) r += wave.A * Math.sin(wave.k * angle + wave.phase);
      return r;
    };

    const pointAt = (theta: number): Vec3 => {
      const angle = theta + startOffset;
      const r = radius(theta);
      return { x: Math.cos(angle) * r, y: 0, z: Math.sin(angle) * r };
    };

    const headingAt = (theta: number): number => {
      const eps = 0.0005;
      const a = pointAt(theta - eps);
      const b = pointAt(theta + eps);
      return Math.atan2(b.x - a.x, b.z - a.z);
    };

    const samples: TrackSample[] = [];
    for (let i = 0; i < TRACK_SAMPLES_COUNT; i++) {
      const theta = (i / TRACK_SAMPLES_COUNT) * Math.PI * 2;
      const p = pointAt(theta);
      const heading = headingAt(theta);
      const tangentX = Math.sin(heading);
      const tangentZ = Math.cos(heading);
      samples.push({
        index: i,
        theta: theta + startOffset,
        x: p.x,
        z: p.z,
        tangentX,
        tangentZ,
        normalX: tangentZ,
        normalZ: -tangentX,
        heading,
        width,
        s: 0,
      });
    }

    let length = 0;
    for (let i = 0; i < samples.length; i++) {
      samples[i].s = length;
      const next = samples[(i + 1) % samples.length];
      length += Math.hypot(next.x - samples[i].x, next.z - samples[i].z);
    }
    this.samples = samples;
    this.length = length;
    this.checkpoints = Array.from({ length: CHECKPOINT_COUNT }, (_, i) =>
      Math.floor((i / CHECKPOINT_COUNT) * TRACK_SAMPLES_COUNT),
    );

    const coins: CoinSpec[] = [];
    let coinId = 0;
    for (let i = 12; i < TRACK_SAMPLES_COUNT - 6; i += 6) {
      if (i % 62 < 7) continue;
      const lateral = Math.sin(i * 0.7) * (width * 0.26);
      coins.push({ id: coinId++, ...pointWithOffset(samples[i], lateral) });
    }
    this.coins = coins;

    const boxes: ItemBoxSpec[] = [];
    let boxId = 0;
    for (let i = 60; i < TRACK_SAMPLES_COUNT - 20; i += 62) {
      boxes.push({ id: boxId++, ...pointWithOffset(samples[i], (boxId % 2 === 0 ? 1 : -1) * Math.min(4.2, width * 0.24)) });
    }
    this.itemBoxes = boxes;

    const padIndices = [96, 214, 342, 470, 588, 676];
    this.boostPads = padIndices.map((idx, id) => ({ id, ...pointWithOffset(samples[idx % TRACK_SAMPLES_COUNT], 0) }));
  }

  nearestIndex(x: number, z: number, hint?: number): number {
    let best = 0;
    let bestDist = Infinity;
    if (hint !== undefined && hint >= 0) {
      for (let offset = -45; offset <= 45; offset++) {
        const idx = (hint + offset + TRACK_SAMPLES_COUNT) % TRACK_SAMPLES_COUNT;
        const s = this.samples[idx];
        const d = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = idx;
        }
      }
      if (bestDist < 40 * 40) return best;
    }
    bestDist = Infinity;
    for (let i = 0; i < TRACK_SAMPLES_COUNT; i++) {
      const s = this.samples[i];
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  progress(
    x: number,
    z: number,
    hint?: number,
  ): { index: number; s: number; lateral: number } {
    const index = this.nearestIndex(x, z, hint);
    const sample = this.samples[index];
    const dx = x - sample.x;
    const dz = z - sample.z;
    const along = dx * sample.tangentX + dz * sample.tangentZ;
    const lateral = dx * sample.normalX + dz * sample.normalZ;
    const s = (sample.s + along + this.length) % this.length;
    return { index, s, lateral };
  }

  pointAtDistance(s: number): TrackSample {
    const wrapped = ((s % this.length) + this.length) % this.length;
    let index = Math.min(
      TRACK_SAMPLES_COUNT - 1,
      Math.max(0, Math.floor((wrapped / this.length) * TRACK_SAMPLES_COUNT)),
    );
    let sample = this.samples[index];
    while (sample.s > wrapped && index > 0) {
      index--;
      sample = this.samples[index];
    }
    while (index < TRACK_SAMPLES_COUNT - 1 && this.samples[index + 1].s <= wrapped) {
      index++;
      sample = this.samples[index];
    }
    return sample;
  }

  gridSlots(count: number): Array<{ x: number; z: number; heading: number }> {
    const slots: Array<{ x: number; z: number; heading: number }> = [];
    const perRow = 2;
    const rowGap = 7.5;
    const columnGap = Math.min(6, this.info.width * 0.34);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const backDistance = 10 + row * rowGap;
      const sample = this.pointAtDistance(this.length - backDistance);
      const lateral = (col === 0 ? -1 : 1) * columnGap;
      slots.push({
        x: sample.x + sample.normalX * lateral,
        z: sample.z + sample.normalZ * lateral,
        heading: sample.heading,
      });
    }
    return slots;
  }

  progressPercent(s: number): number {
    return (((s % this.length) + this.length) % this.length) / this.length;
  }
}

const cache = new Map<string, TrackData>();

export function getTrackData(id: string): TrackData {
  const key = TRACKS.some((track) => track.id === id) ? id : DEFAULT_TRACK_ID;
  let data = cache.get(key);
  if (!data) {
    const definition = DEFINITIONS.find((track) => track.id === key) ?? DEFINITIONS[0];
    data = new TrackData(definition);
    cache.set(key, data);
  }
  return data;
}

export function getTrackInfo(id: string): TrackInfo {
  return getTrackData(id).info;
}

/* ------------------------------------------------------------------ */
/* Aliases para a pista padrão (compatibilidade e testes)             */
/* ------------------------------------------------------------------ */

export const DEFAULT_TRACK = getTrackData(DEFAULT_TRACK_ID);
export const TRACK = DEFAULT_TRACK.info;
export const TRACK_SAMPLES = DEFAULT_TRACK.samples;
export const TRACK_LENGTH = DEFAULT_TRACK.length;
export const TRACK_WIDTH = DEFAULT_TRACK.info.width;
export const CHECKPOINT_INDICES = DEFAULT_TRACK.checkpoints;
export const COINS = DEFAULT_TRACK.coins;
export const ITEM_BOXES = DEFAULT_TRACK.itemBoxes;
export const BOOST_PADS = DEFAULT_TRACK.boostPads;
export const SAMPLE_SPACING = TRACK_LENGTH / TRACK_SAMPLES_COUNT;

export function trackPoint(theta: number): Vec3 {
  const offset = 2.3213;
  const definition = DEFINITIONS[0];
  let r = definition.R0;
  for (const wave of definition.waves) r += wave.A * Math.sin(wave.k * (theta + offset) + wave.phase);
  const angle = theta + offset;
  return { x: Math.cos(angle) * r, y: 0, z: Math.sin(angle) * r };
}

export function nearestTrackIndex(x: number, z: number, hint?: number): number {
  return DEFAULT_TRACK.nearestIndex(x, z, hint);
}

export function trackProgress(x: number, z: number, hint?: number): { index: number; s: number; lateral: number } {
  return DEFAULT_TRACK.progress(x, z, hint);
}

export function trackPointAtDistance(s: number): TrackSample {
  return DEFAULT_TRACK.pointAtDistance(s);
}

export function gridStartPositions(count: number): Array<{ x: number; z: number; heading: number }> {
  return DEFAULT_TRACK.gridSlots(count);
}

export function progressPercent(s: number): number {
  return DEFAULT_TRACK.progressPercent(s);
}
