import type { Vec3, CoinSpec, ItemBoxSpec, BoostPadSpec, TrackInfo } from "./types";
import { TRACKS } from "./config";

/**
 * Pista "Parque Turbo".
 *
 * A pista é uma curva fechada e suave definida em coordenadas polares:
 *   raio(t) = 118 + 24*sin(3t) + 11*sin(5t + 0.7)
 *
 * Isso garante uma pista sem auto-interseções, com curvas e retas variadas,
 * e permite que cliente e servidor usem exatamente os mesmos dados.
 * A pista é plana (y = 0) para manter a física simples e previsível.
 */

export const TRACK_SAMPLES_COUNT = 720;
export const TRACK_WIDTH = 18;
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

function radiusAt(theta: number): number {
  return 118 + 24 * Math.sin(3 * theta) + 11 * Math.sin(5 * theta + 0.7);
}

export function trackPoint(theta: number): Vec3 {
  const r = radiusAt(theta);
  return { x: Math.cos(theta) * r, y: 0, z: Math.sin(theta) * r };
}

function rawHeading(theta: number): number {
  const eps = 0.0005;
  const a = trackPoint(theta - eps);
  const b = trackPoint(theta + eps);
  // heading 0 = +Z, igual ao three.js (rotação em Y).
  return Math.atan2(b.x - a.x, b.z - a.z);
}

export const TRACK_SAMPLES: TrackSample[] = (() => {
  const samples: TrackSample[] = [];
  for (let i = 0; i < TRACK_SAMPLES_COUNT; i++) {
    const theta = (i / TRACK_SAMPLES_COUNT) * Math.PI * 2;
    const p = trackPoint(theta);
    const heading = rawHeading(theta);
    const tangentX = Math.sin(heading);
    const tangentZ = Math.cos(heading);
    samples.push({
      index: i,
      theta,
      x: p.x,
      z: p.z,
      tangentX,
      tangentZ,
      normalX: tangentZ,
      normalZ: -tangentX,
      heading,
      width: TRACK_WIDTH,
      s: 0,
    });
  }

  // Comprimento acumulado (inclui o segmento de fechamento).
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i].s = length;
    const next = samples[(i + 1) % samples.length];
    length += Math.hypot(next.x - samples[i].x, next.z - samples[i].z);
  }
  (samples as { trackLength?: number }).trackLength = length;
  return samples;
})();

export const TRACK_LENGTH: number = (() => {
  let length = 0;
  for (let i = 0; i < TRACK_SAMPLES.length; i++) {
    const a = TRACK_SAMPLES[i];
    const b = TRACK_SAMPLES[(i + 1) % TRACK_SAMPLES.length];
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return length;
})();

export const TRACK: TrackInfo = TRACKS[0];
export const WORLD_RADIUS = 240;
export const SAMPLE_SPACING = TRACK_LENGTH / TRACK_SAMPLES_COUNT;

export const CHECKPOINT_INDICES: number[] = Array.from({ length: CHECKPOINT_COUNT }, (_, i) =>
  Math.floor((i / CHECKPOINT_COUNT) * TRACK_SAMPLES_COUNT),
);

export interface GridSlot {
  x: number;
  z: number;
  heading: number;
}

/** Posições de largada atrás da linha de largada, em duas colunas. */
export function gridStartPositions(count: number): GridSlot[] {
  const slots: GridSlot[] = [];
  const start = TRACK_SAMPLES[0];
  const back = start.heading + Math.PI;
  const perRow = 2;
  const rowGap = 7.5;
  const columnGap = 6;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const backDistance = 10 + row * rowGap;
    const lateral = (col === 0 ? -1 : 1) * columnGap;
    // Para trás = oposto ao heading da pista.
    slots.push({
      x: start.x + Math.sin(back) * backDistance + start.normalX * lateral,
      z: start.z + Math.cos(back) * backDistance + start.normalZ * lateral,
      heading: start.heading,
    });
  }
  return slots;
}

/** Índice do sample mais próximo. "hint" limita a busca para desempenho. */
export function nearestTrackIndex(x: number, z: number, hint?: number): number {
  let best = 0;
  let bestDist = Infinity;
  if (hint !== undefined && hint >= 0) {
    for (let offset = -45; offset <= 45; offset++) {
      const idx = (hint + offset + TRACK_SAMPLES_COUNT) % TRACK_SAMPLES_COUNT;
      const s = TRACK_SAMPLES[idx];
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
    const s = TRACK_SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** Posição contínua ao longo da pista (0..TRACK_LENGTH), com sub-amostragem. */
export function trackProgress(x: number, z: number, hint?: number): { index: number; s: number; lateral: number } {
  const index = nearestTrackIndex(x, z, hint);
  const sample = TRACK_SAMPLES[index];
  const dx = x - sample.x;
  const dz = z - sample.z;
  const along = dx * sample.tangentX + dz * sample.tangentZ;
  const lateral = dx * sample.normalX + dz * sample.normalZ;
  const s = (sample.s + along + TRACK_LENGTH) % TRACK_LENGTH;
  return { index, s, lateral };
}

export function trackPointAtDistance(s: number): TrackSample {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let index = Math.floor((wrapped / TRACK_LENGTH) * TRACK_SAMPLES_COUNT);
  index = Math.min(TRACK_SAMPLES_COUNT - 1, Math.max(0, index));
  // Refina para o trecho exato entre amostras.
  let sample = TRACK_SAMPLES[index];
  while (sample.s > wrapped && index > 0) {
    index--;
    sample = TRACK_SAMPLES[index];
  }
  while (index < TRACK_SAMPLES_COUNT - 1 && TRACK_SAMPLES[index + 1].s <= wrapped) {
    index++;
    sample = TRACK_SAMPLES[index];
  }
  return sample;
}

/* ------------------------------------------------------------------ */
/* Moedas, caixas de itens e placas de turbo                          */
/* ------------------------------------------------------------------ */

function pointWithOffset(index: number, lateral: number): { x: number; z: number; angle: number } {
  const s = TRACK_SAMPLES[(index + TRACK_SAMPLES_COUNT) % TRACK_SAMPLES_COUNT];
  return {
    x: s.x + s.normalX * lateral,
    z: s.z + s.normalZ * lateral,
    angle: s.heading,
  };
}

export const COINS: CoinSpec[] = (() => {
  const coins: CoinSpec[] = [];
  let id = 0;
  for (let i = 12; i < TRACK_SAMPLES_COUNT - 6; i += 6) {
    if (i % 60 < 6) continue; // espaços das caixas de itens
    const lateral = Math.sin(i * 0.7) * 4.6;
    const p = pointWithOffset(i, lateral);
    coins.push({ id: id++, ...p });
  }
  return coins;
})();

export const ITEM_BOXES: ItemBoxSpec[] = (() => {
  const boxes: ItemBoxSpec[] = [];
  let id = 0;
  for (let i = 60; i < TRACK_SAMPLES_COUNT - 20; i += 62) {
    const p = pointWithOffset(i, (id % 2 === 0 ? 1 : -1) * 4);
    boxes.push({ id: id++, ...p });
  }
  return boxes;
})();

export const BOOST_PADS: BoostPadSpec[] = (() => {
  const indices = [96, 214, 342, 470, 588, 676];
  return indices.map((idx, id) => {
    const p = pointWithOffset(idx, 0);
    return { id, ...p };
  });
})();

/** Posição visual de um item no mundo (y fixo para coincidir com a pista). */
export const COIN_Y = 1.1;
export const ITEM_BOX_Y = 1.4;

/** Ajuda o cliente a estimar a classificação visual sem o servidor. */
export function progressPercent(s: number): number {
  return ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH / TRACK_LENGTH;
}
