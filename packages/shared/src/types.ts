/**
 * Tipos compartilhados entre cliente, servidor e telão.
 * Mantenha este pacote livre de dependências de runtime.
 */

export type CharacterId = "lion" | "panda" | "rabbit" | "fox" | "dino" | "cat";
export type VehicleId = "sport" | "buggy" | "turbo" | "future";
export type AccessoryId = "engine" | "tires" | "suspension" | "magnet" | "startTurbo" | "startShield";
export type ItemType = "turbo" | "shield" | "rocket" | "magnet" | "star";
export type RacePhase = "waiting" | "countdown" | "racing" | "paused" | "finished";
export type Difficulty = "facil" | "medio" | "dificil";
export type ChallengeCategory = "matematica" | "portugues" | "ciencias" | "geral" | "logica";
export type RoomMode = "single" | "championship";
export type SpecialEventName =
  | "chuva_estrelas"
  | "pista_escorregadia"
  | "superaceleracao"
  | "chuva_moedas"
  | "portal_surpresa"
  | "desafio_relampago";

export interface CharacterInfo {
  id: CharacterId;
  name: string;
  emoji: string;
  color: number;
  accent: number;
  description: string;
}

export interface VehicleInfo {
  id: VehicleId;
  name: string;
  emoji: string;
  color: number;
  accent: number;
  description: string;
}

export interface ItemInfo {
  id: ItemType;
  name: string;
  emoji: string;
  color: number;
  description: string;
  weight: number;
}

export interface AccessoryInfo {
  id: AccessoryId;
  name: string;
  emoji: string;
  description: string;
  price: number;
}

export interface RoomConfig {
  name: string;
  code: string;
  maxPlayers: number;
  laps: number;
  trackId: string;
  trackIds: string[];
  mode: RoomMode;
  challengesEnabled: boolean;
  difficulty: Difficulty;
  maxRaceSeconds: number;
}

export interface TrackTheme {
  skyTop: number;
  skyBottom: number;
  fog: number;
  ground: number;
  groundDark: number;
  road: number;
  curbA: number;
  curbB: number;
  tree: number;
  treeDark: number;
  mountain: number;
  accent: number;
  stars?: boolean;
}

export interface TrackInfo {
  id: string;
  name: string;
  description: string;
  laps: number;
  width: number;
  difficulty: Difficulty;
  order: number;
  theme: TrackTheme;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CoinSpec {
  id: number;
  x: number;
  z: number;
  angle: number;
}

export interface ItemBoxSpec {
  id: number;
  x: number;
  z: number;
  angle: number;
}

export interface BoostPadSpec {
  id: number;
  x: number;
  z: number;
  angle: number;
}

export interface ChallengeQuestion {
  id: string;
  category: ChallengeCategory;
  difficulty: Difficulty;
  question: string;
  alternatives: string[];
  correctAnswer: number;
  active: boolean;
}

export interface ChallengeStartedPayload {
  id: string;
  category: ChallengeCategory;
  question: string;
  alternatives: string[];
  durationMs: number;
  attempt?: number;
}

export interface ChallengeResultPayload {
  correct: boolean;
  correctIndex: number;
  scoreGained: number;
}

export interface InputState {
  forward: boolean;
  brake: boolean;
  steer: number;
  sequence: number;
}

export interface PlayerSnapshot {
  id: string;
  nickname: string;
  character: CharacterId;
  vehicle: VehicleId;
  x: number;
  z: number;
  heading: number;
  speed: number;
  lap: number;
  place: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  score: number;
  coins: number;
  item: ItemType | null;
  boost: number;
  shield: number;
  magnet: number;
  star: number;
  connected: boolean;
  ready: boolean;
}

export interface RaceResult {
  playerId: string;
  nickname: string;
  character: CharacterId;
  vehicle: VehicleId;
  position: number;
  score: number;
  coins: number;
  finishTime: number;
  completed: boolean;
  achievements: string[];
  championshipPoints: number;
}

export interface ChampionshipStanding {
  playerId: string;
  nickname: string;
  character: CharacterId;
  points: number;
  races: number;
  position: number;
}

export interface ChampionshipPayload {
  enabled: boolean;
  standings: ChampionshipStanding[];
  round: number;
  totalRounds: number;
  isFinal: boolean;
  nextTrackId: string | null;
  nextTrackName: string | null;
  tracks: string[];
}

export interface RoomSummary {
  roomId: string;
  code: string;
  name: string;
  players: number;
  spectators: number;
  maxPlayers: number;
  phase: RacePhase;
  laps: number;
  trackId: string;
  trackName: string;
  trackIndex: number;
  trackCount: number;
  mode: RoomMode;
  championshipComplete: boolean;
  challengesEnabled: boolean;
  difficulty: Difficulty;
  locked: boolean;
  raceTime: number;
  createdAt: number;
}

export interface MatchHistoryEntry {
  id: string;
  roomCode: string;
  roomName: string;
  trackId: string;
  laps: number;
  startedAt: number;
  finishedAt: number;
  results: RaceResult[];
}

export type GraphicsQuality = "baixa" | "media" | "alta";
