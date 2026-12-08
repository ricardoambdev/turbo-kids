import type {
  CharacterInfo,
  VehicleInfo,
  ItemInfo,
  AccessoryInfo,
  GraphicsQuality,
} from "./types";

export const GAME_NAME = "TURBO KIDS";
export const GAME_TAGLINE = "Corrida 3D multiplayer da escola";
export const MAX_PLAYERS = 30;
export const MIN_PLAYERS = 1;
export const DEFAULT_LAPS = 3;
export const MAX_LAPS = 15;
export const DEFAULT_MAX_RACE_SECONDS = 240;
export const DEFAULT_ROOM_CODE_LENGTH = 4;

export const SERVER_TICK_RATE = 30;
export const STATE_PATCH_RATE = 50; // ms (20 Hz)
export const COUNTDOWN_SECONDS = 3;
export const CHALLENGE_INTERVAL_MS = 26000;
export const CHALLENGE_DURATION_MS = 12000;
export const SPECIAL_EVENT_INTERVAL_MS = 42000;

export const KART = {
  maxSpeed: 32,
  reverseSpeed: -11,
  acceleration: 20,
  brakePower: 34,
  coastDrag: 5.5,
  offRoadMaxSpeed: 14,
  offRoadDrag: 16,
  steerRate: 2.3,
  steerSpeedFactor: 0.6,
  collisionRadius: 1.6,
  collisionBounce: 0.55,
  boostMultiplier: 1.55,
  rocketMultiplier: 1.95,
  boostDurationMs: 2400,
  rocketDurationMs: 2200,
  shieldDurationMs: 8000,
  magnetDurationMs: 9000,
  magnetRadius: 16,
  coinRadius: 2.6,
  itemBoxRadius: 3.4,
  boostPadRadius: 3.2,
  boostPadDurationMs: 1400,
  // Derrapagem: quanto menor a aderência, mais o kart desliza na curva.
  driftGripLowSpeed: 11,
  driftGripHighSpeed: 4.6,
  driftScrub: 0.35,
  driftMaxAngle: 0.7,
};

export const SCORE_TABLE = [100, 85, 75, 65, 60, 55, 50, 45, 40, 36, 33, 30, 28, 26, 24, 22, 20, 18, 16, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4];
export const COIN_SCORE = 2;
export const CHALLENGE_SCORE = 25;

export const CHARACTERS: CharacterInfo[] = [
  { id: "lion", name: "Leão Piloto", emoji: "🦁", color: 0xf5a623, accent: 0x8a4b08, description: "Corajoso e veloz" },
  { id: "panda", name: "Panda Aventureiro", emoji: "🐼", color: 0xf4f6f8, accent: 0x2b2b2b, description: "Calmo e esperto" },
  { id: "rabbit", name: "Coelho Veloz", emoji: "🐰", color: 0xf3e5ff, accent: 0xff7bac, description: "Ligeiro nas curvas" },
  { id: "fox", name: "Raposa Esperta", emoji: "🦊", color: 0xff7a2f, accent: 0x7a2f0b, description: "Acha todos os atalhos" },
  { id: "dino", name: "Dinossauro Corredor", emoji: "🦖", color: 0x46c76b, accent: 0x126b31, description: "Força e energia" },
  { id: "cat", name: "Gato Campeão", emoji: "🐱", color: 0x8d8ff5, accent: 0x3d3f9e, description: "Sempre cai em pé" },
];

export const VEHICLES: VehicleInfo[] = [
  { id: "sport", name: "Kart Esportivo", emoji: "🏎️", color: 0xe63946, accent: 0xffffff, description: "Clássico e rápido" },
  { id: "buggy", name: "Mini Buggy", emoji: "🚙", color: 0x2a9d8f, accent: 0xf4d35e, description: "Aventureiro" },
  { id: "turbo", name: "Carrinho Turbo", emoji: "🚗", color: 0x4361ee, accent: 0x4cc9f0, description: "Turbinado" },
  { id: "future", name: "Kart Futurista", emoji: "🛸", color: 0x9b5de5, accent: 0x00f5d4, description: "Direto do futuro" },
];

export const ITEMS: ItemInfo[] = [
  { id: "turbo", name: "Turbo", emoji: "⚡", color: 0xffd60a, description: "Aceleração por alguns segundos", weight: 30 },
  { id: "shield", name: "Escudo", emoji: "🛡️", color: 0x4cc9f0, description: "Protege contra colisões", weight: 20 },
  { id: "rocket", name: "Foguete", emoji: "🚀", color: 0xff006e, description: "Impulso poderoso", weight: 15 },
  { id: "magnet", name: "Ímã", emoji: "🧲", color: 0xf72585, description: "Atrai moedas próximas", weight: 15 },
  { id: "star", name: "Estrela", emoji: "⭐", color: 0xffbe0b, description: "Pontuação extra", weight: 20 },
];

/**
 * Acessórios comprados na garagem (hall de entrada) com as moedas do perfil.
 * O perfil fica no navegador do jogador (localStorage); o servidor apenas
 * recebe a lista de IDs no momento da entrada e aplica os bônus na física.
 */
export const ACCESSORIES: AccessoryInfo[] = [
  {
    id: "engine",
    name: "Motor Turbo",
    emoji: "🔧",
    description: "+5% de velocidade máxima",
    price: 120,
  },
  {
    id: "tires",
    name: "Pneus de Corrida",
    emoji: "🛞",
    description: "+18% de resposta na direção",
    price: 90,
  },
  {
    id: "suspension",
    name: "Suspensão Off-Road",
    emoji: "🪛",
    description: "Mais velocidade e controle fora da pista",
    price: 80,
  },
  {
    id: "magnet",
    name: "Ímã de Bolso",
    emoji: "🧲",
    description: "Coleta moedas em um raio maior",
    price: 100,
  },
  {
    id: "startTurbo",
    name: "Turbina de Largada",
    emoji: "🚀",
    description: "Começa cada corrida com 1,5 s de turbo",
    price: 150,
  },
  {
    id: "startShield",
    name: "Escudo de Largada",
    emoji: "🛡️",
    description: "Começa cada corrida protegido por 4 s",
    price: 130,
  },
];

export const CHALLENGE_CATEGORIES: Record<string, string> = {
  matematica: "Matemática",
  portugues: "Português",
  ciencias: "Ciências",
  geral: "Conhecimentos Gerais",
  logica: "Raciocínio Lógico",
};

export const SPECIAL_EVENTS: Array<{
  id: import("./types").SpecialEventName;
  name: string;
  emoji: string;
  description: string;
  durationMs: number;
}> = [
  { id: "chuva_estrelas", name: "Chuva de Estrelas", emoji: "🌟", description: "Ganhe pontos extras a cada instante!", durationMs: 12000 },
  { id: "pista_escorregadia", name: "Pista Escorregadia", emoji: "🧊", description: "Cuidado nas curvas!", durationMs: 12000 },
  { id: "superaceleracao", name: "Superaceleração", emoji: "🔥", description: "Todos os karts ficam mais rápidos!", durationMs: 12000 },
  { id: "chuva_moedas", name: "Chuva de Moedas", emoji: "🪙", description: "Moedas por todo lado!", durationMs: 12000 },
  { id: "portal_surpresa", name: "Portal Surpresa", emoji: "🌀", description: "Um salto mágico na pista!", durationMs: 8000 },
  { id: "desafio_relampago", name: "Desafio Relâmpago", emoji: "⚡", description: "Responda rápido e ganhe turbo!", durationMs: 10000 },
];

export const QUALITY_SETTINGS: Record<GraphicsQuality, { pixelRatio: number; shadows: boolean; particles: number; trees: number }> = {
  baixa: { pixelRatio: 0.85, shadows: false, particles: 80, trees: 80 },
  media: { pixelRatio: 1.25, shadows: false, particles: 180, trees: 140 },
  alta: { pixelRatio: 2, shadows: true, particles: 320, trees: 200 },
};

export function characterById(id: string): CharacterInfo {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function vehicleById(id: string): VehicleInfo {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function itemById(id: string): ItemInfo {
  return ITEMS.find((i) => i.id === id) ?? ITEMS[0];
}

export function accessoryById(id: string): AccessoryInfo | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}

/** Sorteia um item respeitando os pesos definidos em ITEMS. */
export function pickRandomItem(): ItemInfo["id"] {
  const total = ITEMS.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of ITEMS) {
    roll -= item.weight;
    if (roll <= 0) return item.id;
  }
  return ITEMS[0].id;
}

export function sanitizeNickname(value: unknown): string {
  const raw = String(value ?? "").replace(/[<>]/g, "").trim();
  return raw.slice(0, 16) || "Corredor";
}

export function sanitizeCode(value: unknown): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}
