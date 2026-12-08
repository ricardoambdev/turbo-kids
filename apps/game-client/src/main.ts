import "./styles/main.css";
import * as THREE from "three";
import { Client, Room } from "colyseus.js";
import {
  ACCESSORIES,
  CHARACTERS,
  DEFAULT_TRACK_ID,
  ITEMS,
  KART,
  SPECIAL_EVENTS,
  TRACKS,
  VEHICLES,
  characterById,
  clamp,
  formatTime,
  getTrackData,
  getTrackInfo,
  itemById,
  lerpAngle,
  ordinal,
  vehicleById,
  type AccessoryId,
  type ChallengeStartedPayload,
  type ChampionshipPayload,
  type CharacterId,
  type GraphicsQuality,
  type ItemType,
  type RaceResult,
  type TrackData,
  type VehicleId,
} from "@turbo-kids/shared";
import { SERVER_URL } from "./config";
import { api } from "./net/api";
import { TrackWorld } from "./engine/world";
import { GameRenderer } from "./engine/renderer";
import { createKart, createNameTag, type KartModel } from "./engine/kart";
import { isMuted, setMuted, sfx, playEndMusic, stopEndMusic, startEngineSound, stopEngineSound, updateEngineSound } from "./audio";
import { addCoins, buyAccessory, loadProfile, saveProfile, type PlayerProfile } from "./profile";

/* ------------------------------- tipos --------------------------------- */

interface NetPlayer {
  nickname: string;
  character: CharacterId;
  vehicle: VehicleId;
  accessories: string;
  x: number;
  z: number;
  heading: number;
  moveHeading: number;
  speed: number;
  drift: number;
  lap: number;
  place: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  score: number;
  coins: number;
  item: string;
  boost: number;
  shield: number;
  magnet: number;
  star: number;
  connected: boolean;
  ready: boolean;
  inRace: boolean;
  inChampionship: boolean;
  challengesCorrect: number;
  itemsUsed: number;
  challengeJson: string;
  challengeBlocked: boolean;
  challengeAttempts: number;
  championshipPoints: number;
  championshipRaces: number;
}

interface PlayerMap {
  forEach(callback: (player: NetPlayer, id: string) => void): void;
  get(id: string): NetPlayer | undefined;
  size: number;
}

interface NetState {
  roomCode: string;
  roomName: string;
  trackId: string;
  trackName: string;
  phase: "waiting" | "countdown" | "racing" | "paused" | "finished";
  mode: "single" | "championship";
  laps: number;
  maxPlayers: number;
  countdown: number;
  raceTime: number;
  maxRaceSeconds: number;
  spectators: number;
  locked: boolean;
  challengesEnabled: boolean;
  activeEvent: string;
  eventRemaining: number;
  challengeJson: string;
  challengeBlockedCount: number;
  challengeActiveCount: number;
  trackIndex: number;
  trackCount: number;
  championshipStarted: boolean;
  championshipComplete: boolean;
  players: PlayerMap;
}

interface VisualKart {
  model: KartModel;
  tag: THREE.Sprite;
  character: CharacterId;
  vehicle: VehicleId;
  x: number;
  z: number;
  heading: number;
  speed: number;
}

interface LocalKart {
  x: number;
  z: number;
  heading: number;
  moveHeading: number;
  speed: number;
  drift: number;
  active: boolean;
}

interface RaceEndPayload {
  results: RaceResult[];
  reason: string;
  roomCode: string;
  roomName: string;
  trackId?: string;
  trackName?: string;
  mode?: "single" | "championship";
  trackIndex?: number;
  trackCount?: number;
  championship?: ChampionshipPayload;
}

/* ------------------------------ utilidades ------------------------------ */

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const KEYS = {
  nickname: "tk-nickname",
  character: "tk-character",
  vehicle: "tk-vehicle",
  quality: "tk-quality",
  muted: "tk-muted",
};

function steerWorld(): number {
  // A câmera olha para +Z, então +X do mundo aparece à esquerda na tela.
  // Seta direita = heading negativo; seta esquerda = heading positivo.
  return (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
}

function steerScreen(): number {
  return (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
}

const FUN_NAMES = ["TurboLeo", "Foguete", "Relâmpago", "PilotoAzul", "Trovão", "Cometa", "Velozinho", "Estrela", "KartKid", "BalaDeCanhão"];

function loadStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento indisponível */
  }
}

function randomName(): string {
  return FUN_NAMES[Math.floor(Math.random() * FUN_NAMES.length)] + Math.floor(10 + Math.random() * 90);
}

function hexColor(value: number): string {
  return `#${value.toString(16).padStart(6, "0")}`;
}

function updateWalletDisplay(): void {
  for (const id of ["home-wallet", "lobby-wallet", "garage-wallet"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(profile.coins);
  }
  const resultsWallet = document.getElementById("results-wallet");
  if (resultsWallet) resultsWallet.textContent = `🪙 Carteira: ${profile.coins}`;
}

function renderGarage(): void {
  updateWalletDisplay();
  const container = $("garage-items");
  container.innerHTML = ACCESSORIES.map((accessory) => {
    const owned = profile.owned.includes(accessory.id);
    const canBuy = !owned && profile.coins >= accessory.price;
    return `<div class="garage-item${owned ? " owned" : ""}">
      <div class="garage-item-icon">${accessory.emoji}</div>
      <div class="garage-item-info">
        <b>${accessory.name}</b>
        <small>${accessory.description}</small>
        ${
          owned
            ? '<span class="garage-owned">✅ INSTALADO</span>'
            : `<button class="garage-buy" data-buy="${accessory.id}" ${canBuy ? "" : "disabled"}>🪙 ${accessory.price}</button>`
        }
      </div>
    </div>`;
  }).join("");
}

function openGarage(): void {
  garageOpen = true;
  renderGarage();
  $("garage-modal").classList.remove("hidden");
  sfx.click();
}

function closeGarage(): void {
  garageOpen = false;
  $("garage-modal").classList.add("hidden");
}

function purchaseAccessory(id: AccessoryId): void {
  const result = buyAccessory(profile, id);
  if (!result.ok) {
    showToast(result.message, 2600);
    sfx.wrong();
    return;
  }
  updateWalletDisplay();
  renderGarage();
  room?.send("player:loadout", { accessories: profile.owned });
  showToast(`🛠️ ${result.message}`, 2600);
  sfx.item();
}

/* ------------------------------- estado UI ------------------------------ */

const canvas = $<HTMLCanvasElement>("game-canvas");
const homeEl = $("home");
const lobbyEl = $("lobby");
const hudEl = $("hud");
const resultsEl = $("results");
const loadingEl = $("loading");
const loadingText = $("loading-text");
const fatalEl = $("fatal");
const fatalMessage = $("fatal-message");

let character: CharacterId = loadStored(KEYS.character, CHARACTERS[0].id);
let vehicle: VehicleId = loadStored(KEYS.vehicle, VEHICLES[0].id);
let quality: GraphicsQuality = loadStored(KEYS.quality, "media");
let nickname = loadStored(KEYS.nickname, randomName());
const profile: PlayerProfile = loadProfile();

let room: Room<NetState> | null = null;
let sessionClient: Client | null = null;
let world: TrackWorld | null = null;
let renderer: GameRenderer | null = null;
let currentTrack: TrackData = getTrackData(DEFAULT_TRACK_ID);
let myId = "";
let leaving = false;
let lastPhase = "";
let lastCountdown = -1;
let goTimeout = 0;

const visuals = new Map<string, VisualKart>();
const local: LocalKart = { x: 0, z: 0, heading: 0, moveHeading: 0, speed: 0, drift: 0, active: false };
const keys = { forward: false, brake: false, left: false, right: false };
let sequence = 0;
let lastInputAt = 0;
let raceEndData: RaceEndPayload | null = null;
let resultsShown = false;
let shakeUntil = 0;
let toastTimer = 0;
let lastHudUpdate = 0;
let lastLobbyRender = 0;
let lastLeaderboard = 0;
let lastMinimap = 0;
let elapsed = 0;
let lastFrame = performance.now();
let currentChallengeId = "";
let challengeAnswered = false;
let cameraMode: "orbit" | "chase" = "orbit";
let pendingWorldSync: {
  coins: number[];
  boxes: number[];
} | null = null;
let garageOpen = false;
let lastUiKey = "";
let loopStarted = false;
let camYaw = 0;
let camReady = false;
const camLookPoint = new THREE.Vector3();

let startPoint = currentTrack.samples[0];

/* ------------------------------- pickers -------------------------------- */

function buildPickers(): void {
  const charContainer = $("character-picker");
  charContainer.innerHTML = CHARACTERS.map(
    (c) =>
      `<button type="button" class="picker-item${c.id === character ? " selected" : ""}" data-character="${c.id}" style="--card-color:${hexColor(c.color)}">
        <span class="picker-emoji">${c.emoji}</span>
        <span class="picker-name">${c.name.replace(" ", "<br>")}</span>
      </button>`,
  ).join("");

  const vehicleContainer = $("vehicle-picker");
  vehicleContainer.innerHTML = VEHICLES.map(
    (v) =>
      `<button type="button" class="picker-item${v.id === vehicle ? " selected" : ""}" data-vehicle="${v.id}" style="--card-color:${hexColor(v.color)}">
        <span class="picker-emoji">${v.emoji}</span>
        <span class="picker-name">${v.name.replace(" ", "<br>")}</span>
      </button>`,
  ).join("");

  charContainer.querySelectorAll<HTMLButtonElement>("[data-character]").forEach((button) => {
    button.addEventListener("click", () => {
      character = button.dataset.character as CharacterId;
      store(KEYS.character, character);
      charContainer.querySelectorAll(".picker-item").forEach((el) => el.classList.remove("selected"));
      button.classList.add("selected");
      sfx.click();
    });
  });

  vehicleContainer.querySelectorAll<HTMLButtonElement>("[data-vehicle]").forEach((button) => {
    button.addEventListener("click", () => {
      vehicle = button.dataset.vehicle as VehicleId;
      store(KEYS.vehicle, vehicle);
      vehicleContainer.querySelectorAll(".picker-item").forEach((el) => el.classList.remove("selected"));
      button.classList.add("selected");
      sfx.click();
    });
  });
}

function initHome(): void {
  const nicknameInput = $<HTMLInputElement>("nickname");
  const codeInput = $<HTMLInputElement>("room-code");
  const qualitySelect = $<HTMLSelectElement>("quality-select");

  nicknameInput.value = nickname;
  qualitySelect.value = quality;

  const urlCode = new URLSearchParams(location.search).get("code");
  if (urlCode) codeInput.value = urlCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  nicknameInput.addEventListener("input", () => {
    nickname = nicknameInput.value;
    store(KEYS.nickname, nickname);
  });
  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  });
  qualitySelect.addEventListener("change", () => {
    quality = qualitySelect.value as GraphicsQuality;
    store(KEYS.quality, quality);
    renderer?.applyQuality(quality);
    world?.setQuality(quality);
  });

  const savedMute = loadStored(KEYS.muted, false);
  setMuted(!!savedMute);
  $("mute-btn").textContent = savedMute ? "🔇" : "🔊";

  updateWalletDisplay();
  buildPickers();

  $("play-btn").addEventListener("click", () => {
    sfx.unlock();
    void joinGame(codeInput.value.trim());
  });

  nicknameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void joinGame(codeInput.value.trim());
  });
  codeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void joinGame(codeInput.value.trim());
  });
}

/* ------------------------------- entrar --------------------------------- */

async function joinGame(code: string): Promise<void> {
  const playButton = $<HTMLButtonElement>("play-btn");
  const errorEl = $("home-error");
  errorEl.textContent = "";
  playButton.disabled = true;
  loadingText.textContent = "Entrando na sala…";
  loadingEl.classList.remove("hidden");

  try {
    nickname = ($<HTMLInputElement>("nickname").value || "").trim().slice(0, 16) || randomName();
    store(KEYS.nickname, nickname);

    let roomId: string;
    if (code) {
      const lookup = await api.lookupRoom(code);
      roomId = lookup.roomId;
    } else {
      const quick = await api.quickRoom();
      roomId = quick.roomId;
    }

    const client = new Client(SERVER_URL);
    const joined = await client.joinById<NetState>(roomId, {
      nickname,
      character,
      vehicle,
      accessories: profile.owned,
    });
    sessionClient = client;
    setupRoom(joined, client);
  } catch (error) {
    loadingEl.classList.add("hidden");
    const message = error instanceof Error ? error.message : String(error);
    errorEl.textContent = translateJoinError(message);
    sfx.wrong();
  } finally {
    playButton.disabled = false;
  }
}

function translateJoinError(message: string): string {
  const map: Array<[RegExp, string]> = [
    [/room.*not found|not found/i, "Sala não encontrada. Confira o código com o professor."],
    [/bloqueada|locked/i, "A sala está bloqueada. Aguarde o professor liberar."],
    [/cheia|full/i, "A sala está cheia. Peça outro código ao professor."],
    [/já começou|in progress|started/i, "A corrida já começou. Aguarde a próxima!"],
    [/Nenhuma sala|404/i, "Nenhuma sala aberta. Peça o código da sala ao professor."],
    [/fetch|network|Failed/i, "Não foi possível falar com o servidor. Verifique a rede local."],
  ];
  for (const [pattern, text] of map) if (pattern.test(message)) return text;
  return message || "Não foi possível entrar na sala.";
}

function setupRoom(joined: Room<NetState>, client: Client): void {
  room = joined;
  sessionClient = client;
  myId = joined.sessionId;
  leaving = false;
  lastPhase = "";
  raceEndData = null;
  resultsShown = false;

  init3d(joined.state?.trackId || DEFAULT_TRACK_ID);
  stopEngineSound();
  stopEndMusic();
  hideAllScreens();
  homeEl.classList.add("hidden");
  lobbyEl.classList.remove("hidden");
  loadingEl.classList.add("hidden");

  joined.onMessage("race:countdown", () => {
    lastCountdown = -1;
  });
  joined.onMessage("race:start", () => {
    const state = joined.state as NetState;
    const self = state?.players?.get(myId);
    if (!self?.inRace) return;
    local.active = false;
    camReady = false;
    stopEndMusic();
    sfx.carStart();
    showCountdown("VAI!", true);
    sfx.go();
  });
  joined.onMessage("race:finish", (payload: { nickname: string; place: number; playerId: string; timeLabel: string }) => {
    if (payload.playerId === myId) {
      showToast(`🏁 Você terminou em ${ordinal(payload.place)}! ${payload.timeLabel}`, 4000);
      sfx.finish();
    } else {
      showToast(`🏁 ${payload.nickname} terminou em ${ordinal(payload.place)}!`, 2400);
    }
  });
  joined.onMessage("race:end", (payload: RaceEndPayload) => {
    const isParticipant = payload.results.some((result) => result.playerId === myId);
    if (!isParticipant) {
      raceEndData = null;
      resultsShown = false;
      resultsEl.classList.add("hidden");
      showToast("🏁 A corrida terminou. Prepare-se para a próxima!", 3000);
      return;
    }
    raceEndData = payload;
    showResults(payload);
    sfx.finish();
  });
  joined.onMessage("race:reset", () => {
    raceEndData = null;
    resultsShown = false;
    resultsEl.classList.add("hidden");
    hudEl.classList.add("hidden");
    lobbyEl.classList.remove("hidden");
    local.active = false;
    camReady = false;
    stopEngineSound();
    stopEndMusic();
    hideChallenge(true);
  });
  joined.onMessage("race:paused", () => $("paused").classList.remove("hidden"));
  joined.onMessage("race:resumed", () => $("paused").classList.add("hidden"));

  joined.onMessage("room:player_joined", (payload: { nickname: string; reconnected?: boolean }) => {
    if (payload.nickname) showToast(`${payload.reconnected ? "🔌" : "👋"} ${payload.nickname} ${payload.reconnected ? "voltou" : "entrou na sala"}!`, 1800);
  });
  joined.onMessage("room:player_left", (payload: { nickname: string; temporary?: boolean }) => {
    if (payload.nickname) showToast(`${payload.temporary ? "📶" : "👋"} ${payload.nickname} ${payload.temporary ? "caiu" : "saiu"}`, 1800);
  });

  joined.onMessage("world:sync", (payload: { coins: number[]; boxes: number[] }) => {
    pendingWorldSync = { coins: payload.coins, boxes: payload.boxes };
    applyWorldSync();
  });
  joined.onMessage("world:coins", (payload: { coins: number[] }) => {
    world?.showAllCoins();
    void payload;
  });
  joined.onMessage("coin:collected", (payload: { id: number; playerId: string }) => {
    world?.setCoinActive(payload.id, false);
    if (payload.playerId === myId) {
      addCoins(profile, 1);
      updateWalletDisplay();
      sfx.coin();
    }
  });
  joined.onMessage("coin:respawned", (payload: { id: number }) => {
    world?.setCoinActive(payload.id, true);
  });
  joined.onMessage("itemBox:cooldown", (payload: { id: number }) => {
    world?.setBoxActive(payload.id, false);
  });
  joined.onMessage("itemBox:ready", (payload: { id: number }) => {
    world?.setBoxActive(payload.id, true);
  });
  joined.onMessage("item:collected", (payload: { playerId: string; item: ItemType; nickname: string }) => {
    if (payload.playerId === myId) {
      const item = itemById(payload.item);
      showToast(`${item.emoji} Você pegou ${item.name}! Aperte ESPAÇO.`, 2200);
      sfx.item();
    }
  });
  joined.onMessage("item:used", (payload: { playerId: string; nickname: string; item: ItemType }) => {
    const item = itemById(payload.item);
    if (payload.playerId === myId) {
      showToast(`${item.emoji} ${item.name} ativado!`, 1600);
      if (payload.item === "turbo" || payload.item === "rocket") sfx.boost();
    }
  });
  joined.onMessage("boostPad:used", (payload: { playerId: string }) => {
    if (payload.playerId === myId) sfx.boost();
  });
  joined.onMessage("event:started", (payload: { name: string; emoji: string; description: string }) => {
    showToast(`${payload.emoji} ${payload.name}: ${payload.description}`, 3200);
    sfx.item();
  });
  joined.onMessage("event:portal", () => {
    local.active = false;
    showToast("🌀 Portal surpresa! Todos avançaram na pista!", 2200);
  });
  joined.onMessage("challenge:started", (payload: ChallengeStartedPayload) => {
    challengeAnswered = false;
    renderChallenge(payload);
  });
  joined.onMessage("challenge:result", (payload: { correct: boolean; correctIndex: number; scoreGained: number; attempt?: number }) => {
    const feedback = $("challenge-feedback");
    if (payload.correct) {
      feedback.textContent = `✅ Resposta certa! +${payload.scoreGained} pontos e um turbo!`;
      feedback.style.color = "#2f7a44";
      sfx.correct();
      window.setTimeout(() => hideChallenge(true), 1200);
    } else {
      feedback.textContent = "❌ Quase! Preparando outra pergunta para você…";
      feedback.style.color = "#b3263f";
      sfx.wrong();
      const options = $("challenge-options").querySelectorAll<HTMLButtonElement>(".challenge-option");
      options.forEach((button, index) => {
        button.disabled = true;
        if (index === payload.correctIndex) button.classList.add("correct");
      });
      challengeAnswered = false;
      $("challenge-feedback").textContent = "❌ Quase! A resposta certa está destacada. Vem outra pergunta…";
      $("challenge").classList.remove("hidden");
    }
  });
  joined.onMessage("challenge:cleared", () => {
    window.setTimeout(() => hideChallenge(true), 900);
  });
  joined.onMessage("race:collision", (payload: { a: string; b: string; x: number; z: number }) => {
    if (payload.a === myId || payload.b === myId) {
      shakeUntil = performance.now() + 240;
      sfx.crash();
    }
  });

  joined.onLeave((code) => {
    stopEngineSound();
    stopEndMusic();
    if (leaving) return;
    void reconnectAfterDrop(joined, client, code);
  });

  $("lobby-code").textContent = joined.state?.roomCode || "----";
  $("lobby-room-name").textContent = joined.state?.roomName || "Corrida Turbo Kids";
}

function init3d(trackId: string): void {
  ensureTrackWorld(trackId);
  if (!renderer && world) renderer = new GameRenderer(canvas, world.scene, quality);
  if (!loopStarted) {
    loopStarted = true;
    requestAnimationFrame(loop);
  }
}

function ensureTrackWorld(trackId: string): void {
  const data = getTrackData(trackId || DEFAULT_TRACK_ID);
  if (world && world.track.info.id === data.info.id) return;
  if (world) {
    clearVisuals();
    world.dispose();
  }
  currentTrack = data;
  startPoint = data.samples[0];
  pendingWorldSync = null;
  world = new TrackWorld(data, quality);
  renderer?.applyQuality(quality);
}

function clearVisuals(): void {
  for (const visual of visuals.values()) disposeVisual(visual);
  visuals.clear();
}

function hideAllScreens(): void {
  for (const el of [homeEl, lobbyEl, hudEl, resultsEl]) el.classList.add("hidden");
}

/* ----------------------------- mundo / moedas --------------------------- */

function applyWorldSync(): void {
  if (!world || !pendingWorldSync) return;
  world.showAllCoins();
  world.showAllBoxes();
  const activeCoins = new Set(pendingWorldSync.coins);
  for (const id of world.coinMeshes.keys()) world.setCoinActive(id, activeCoins.has(id));
  const activeBoxes = new Set(pendingWorldSync.boxes);
  for (const id of world.boxMeshes.keys()) world.setBoxActive(id, activeBoxes.has(id));
}

/* --------------------------- karts e lobby ------------------------------ */

function getVisual(id: string, player: NetPlayer): VisualKart {
  let visual = visuals.get(id);
  if (visual && (visual.character !== player.character || visual.vehicle !== player.vehicle)) {
    disposeVisual(visual);
    visuals.delete(id);
    visual = undefined;
  }
  if (!visual) {
    const model = createKart(player.character, player.vehicle);
    const tag = createNameTag(player.nickname, characterById(player.character).color);
    model.group.add(tag);
    world?.scene.add(model.group);
    visual = {
      model,
      tag,
      character: player.character,
      vehicle: player.vehicle,
      x: player.x,
      z: player.z,
      heading: player.heading,
      speed: 0,
    };
    visuals.set(id, visual);
  }
  return visual;
}

function disposeVisual(visual: VisualKart): void {
  world?.scene.remove(visual.model.group);
  visual.model.group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
  const spriteMaterial = visual.tag.material as THREE.SpriteMaterial;
  spriteMaterial.map?.dispose();
  spriteMaterial.dispose();
}

function removeMissingVisuals(players: Array<[string, NetPlayer]>): void {
  const ids = new Set(players.map(([id]) => id));
  for (const [id, visual] of visuals) {
    if (!ids.has(id)) {
      disposeVisual(visual);
      visuals.delete(id);
    }
  }
}

function renderLobby(state: NetState): void {
  const now = performance.now();
  if (now - lastLobbyRender < 250) return;
  lastLobbyRender = now;

  const players: Array<[string, NetPlayer]> = [];
  state.players.forEach((p, id) => players.push([id, p]));

  $("lobby-code").textContent = state.roomCode || "----";
  $("lobby-room-name").textContent = state.roomName || "Corrida Turbo Kids";
  $("lobby-player-count").textContent = String(state.players.size);
  $("lobby-count-label").textContent = `${players.filter(([, p]) => p.connected).length} conectados • até ${state.maxPlayers}`;

  const self = state.players.get(myId);
  const inHall = !!self && !self.inRace && state.phase !== "waiting";
  if (self) {
    const char = characterById(self.character);
    const veh = vehicleById(self.vehicle);
    $("my-avatar").textContent = char.emoji;
    $("my-nickname").textContent = self.nickname;
    $("my-character").textContent = `${char.name} • ${veh.name}`;
    const readyEl = $("ready-flag");
    readyEl.classList.toggle("show", self.ready);
    const readyButton = $<HTMLButtonElement>("ready-btn");
    if (state.mode === "championship" && state.championshipStarted) {
      readyButton.disabled = true;
      readyButton.classList.toggle("ready", self.inChampionship);
      readyButton.textContent = self.inChampionship ? "🏆 VOCÊ ESTÁ NO CAMPEONATO" : "🏆 CAMPEONATO EM ANDAMENTO";
    } else {
      readyButton.disabled = false;
      readyButton.textContent = self.ready ? "✅ PRONTO! (clique para cancelar)" : "ESTOU PRONTO!";
      readyButton.classList.toggle("ready", self.ready);
    }

    const championshipEl = $("lobby-championship");
    if (state.mode === "championship") {
      championshipEl.classList.remove("hidden");
      championshipEl.innerHTML = `🏆 <b>Campeonato</b> • Pista ${state.trackIndex}/${state.trackCount}: <b>${escapeHtml(state.trackName)}</b><br />${
        self.inChampionship
          ? "Você está inscrito. Aproveite o hall para comprar acessórios antes da próxima corrida."
          : state.championshipStarted
            ? "O campeonato já começou. Você pode torcer pelo telão e entrar em uma próxima sala."
            : "Marque PRONTO para entrar no campeonato."
      }`;
    } else {
      championshipEl.classList.add("hidden");
    }
  }

  const statusText = $("lobby-status-text");
  if (state.phase === "waiting") {
    statusText.textContent = state.mode === "championship" && state.championshipStarted
      ? `Rodada ${state.trackIndex}/${state.trackCount} • ${state.trackName}. O professor inicia quando quiser.`
      : state.players.size >= 2
        ? "Todos na pista! Aguardando o professor iniciar…"
        : "Aguardando mais pilotos e o professor iniciar…";
  } else if (inHall) {
    statusText.textContent = self?.ready
      ? "Você está pronto para a próxima corrida. A atual continua em andamento."
      : "A corrida está em andamento. Você permanece no hall até a próxima.";
  } else if (state.phase === "finished") {
    statusText.textContent = "Corrida encerrada. Aguarde o professor preparar a próxima.";
  } else {
    statusText.textContent = "Prepare-se!";
  }

  const container = $("lobby-players");
  if (players.length === 0) {
    container.innerHTML = `<div class="empty-players">Aguardando pilotos…</div>`;
    return;
  }
  container.innerHTML = players
    .map(([id, p]) => {
      const char = characterById(p.character);
      const veh = vehicleById(p.vehicle);
      return `<div class="player-chip${id === myId ? " self" : ""}${p.connected ? "" : " offline"}">
        <div class="player-chip-emoji">${char.emoji}</div>
        <div class="player-chip-info">
          <b>${escapeHtml(p.nickname)}${id === myId ? " (você)" : ""}</b>
          <span>${veh.name}</span>
        </div>
        ${p.inRace ? '<span class="player-ready">NA PISTA</span>' : p.ready ? '<span class="player-ready">PRONTO</span>' : ""}
      </div>`;
    })
    .join("");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/* ---------------------------- desafios / HUD ---------------------------- */

function renderChallenge(payload: ChallengeStartedPayload): void {
  currentChallengeId = payload.id;
  challengeAnswered = false;
  const panel = $("challenge");
  panel.classList.remove("hidden");
  $("challenge-question").textContent = payload.question;
  $("challenge-feedback").textContent = "Responda para voltar à pista!";
  $("challenge-feedback").style.color = "#45506e";
  $("challenge-attempt").textContent = `Tentativa ${payload.attempt ?? 1}`;
  const options = $("challenge-options");
  options.innerHTML = payload.alternatives
    .map(
      (alt, index) =>
        `<button class="challenge-option" data-index="${index}"><span class="letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(alt)}</span></button>`,
    )
    .join("");
  options.querySelectorAll<HTMLButtonElement>(".challenge-option").forEach((button) => {
    button.addEventListener("click", () => answerChallenge(Number(button.dataset.index)));
  });
}

function answerChallenge(index: number): void {
  if (challengeAnswered || !room) return;
  challengeAnswered = true;
  room.send("challenge:answer", { answer: index });
  const options = $("challenge-options").querySelectorAll<HTMLButtonElement>(".challenge-option");
  options.forEach((button) => (button.disabled = true));
  $("challenge-feedback").textContent = "Resposta enviada…";
  $("challenge-feedback").style.color = "#45506e";
  sfx.click();
}

function hideChallenge(force = false): void {
  currentChallengeId = "";
  challengeAnswered = false;
  if (force) {
    $("challenge").classList.add("hidden");
    return;
  }
  window.setTimeout(() => {
    if (!currentChallengeId) $("challenge").classList.add("hidden");
  }, 900);
}

/** Mantém o modal do desafio sincronizado com o estado autoritativo do jogador. */
function syncChallenge(self: NetPlayer | undefined): void {
  if (!self) return;
  if (self.challengeBlocked) {
    if (self.challengeJson) {
      try {
        const payload = JSON.parse(self.challengeJson) as ChallengeStartedPayload;
        if (payload.id !== currentChallengeId) renderChallenge(payload);
      } catch {
        /* json inválido */
      }
    } else {
      // Errou: aguardando a próxima pergunta. Mantém o feedback visível.
      $("challenge").classList.remove("hidden");
    }
  } else if (currentChallengeId) {
    hideChallenge(true);
  }
}

function showToast(text: string, duration = 2400): void {
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add("hidden"), duration);
}

function showCountdown(text: string, go = false): void {
  const el = $("countdown");
  el.textContent = text;
  el.classList.remove("hidden");
  el.classList.toggle("go", go);
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  window.clearTimeout(goTimeout);
  if (go) {
    goTimeout = window.setTimeout(() => el.classList.add("hidden"), 900);
  }
}

function updateHud(state: NetState, self: NetPlayer | undefined): void {
  const now = performance.now();
  $("hud-timer").textContent = formatTime(state.raceTime * 1000);
  $("hud-track").textContent = state.trackName || currentTrack.info.name;
  $("hud-lap").textContent = self ? `${Math.min(self.lap + 1, state.laps)}/${state.laps}` : `1/${state.laps}`;
  $("hud-place").textContent = self ? ordinal(self.place || 1) : "-";
  $("hud-place-label").textContent = self?.place === 1 ? "lugar 🏆" : "lugar";
  $("hud-score").textContent = String(self?.score ?? 0);
  $("hud-coins").textContent = String(self?.coins ?? 0);
  $("hud-speed").textContent = String(Math.round((self?.speed ?? 0) * 3.6));

  const itemKey = self?.item || "";
  const item = itemKey ? itemById(itemKey) : null;
  $("item-emoji").textContent = item ? item.emoji : "·";
  $("item-name").textContent = item ? item.name : "Nenhum";

  const event = SPECIAL_EVENTS.find((e) => e.id === state.activeEvent);
  const banner = $("event-banner");
  if (event) {
    banner.classList.remove("hidden");
    $("event-emoji").textContent = event.emoji;
    $("event-name").textContent = event.name;
    $("event-desc").textContent = `${event.description} • ${Math.ceil(state.eventRemaining)}s`;
  } else {
    banner.classList.add("hidden");
  }

  $("paused").classList.toggle("hidden", state.phase !== "paused");

  if (now - lastLeaderboard > 380) {
    lastLeaderboard = now;
    renderLeaderboard(state);
  }
  if (now - lastMinimap > 120) {
    lastMinimap = now;
    drawMinimap(state);
  }
}

function renderLeaderboard(state: NetState): void {
  const players: Array<[string, NetPlayer]> = [];
  state.players.forEach((p, id) => {
    if (p.inRace) players.push([id, p]);
  });
  players.sort((a, b) => (a[1].place || 99) - (b[1].place || 99));
  const entries = players
    .slice(0, 8)
    .map(
      ([id, p]) => `<div class="leaderboard-row${id === myId ? " self" : ""}">
        <span class="leaderboard-place">${p.place || "-"}</span>
        <span class="leaderboard-name">${characterById(p.character).emoji} ${escapeHtml(p.nickname)}</span>
        <span class="leaderboard-lap">${p.finished ? "FIM" : `V${Math.min(p.lap + 1, state.laps)}`}</span>
      </div>`,
    )
    .join("");
  $("leaderboard").innerHTML = `<div class="leaderboard-title">CLASSIFICAÇÃO</div>${entries}`;
}

function drawMinimap(state: NetState): void {
  const canvasEl = $<HTMLCanvasElement>("minimap");
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return;
  const width = canvasEl.width;
  const height = canvasEl.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "rgba(9,15,38,0.55)";
  ctx.fillRect(0, 0, width, height);

  const pad = 16;
  const samples = currentTrack.samples;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const sample of samples) {
    if (sample.x < minX) minX = sample.x;
    if (sample.x > maxX) maxX = sample.x;
    if (sample.z < minZ) minZ = sample.z;
    if (sample.z > maxZ) maxZ = sample.z;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanZ);
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const project = (x: number, z: number) => [width / 2 + (x - centerX) * scale, height / 2 + (z - centerZ) * scale];

  ctx.beginPath();
  samples.forEach((sample, index) => {
    const [x, y] = project(sample.x, sample.z);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 10;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Linha de largada.
  const [sx, sy] = project(startPoint.x, startPoint.z);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  state.players.forEach((p, id) => {
    if (!p.inRace) return;
    const [x, y] = project(p.x, p.z);
    ctx.beginPath();
    ctx.arc(x, y, id === myId ? 5.2 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = hexColor(characterById(p.character).color);
    ctx.fill();
    if (id === myId) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
  });
}

/* ----------------------------- loop principal --------------------------- */

function loop(now: number): void {
  requestAnimationFrame(loop);
  if (!room || !renderer) return;

  const dt = Math.min(0.06, (now - lastFrame) / 1000);
  lastFrame = now;
  elapsed += dt;

  const state = room.state as NetState;
  if (!state || !state.players) return;

  if (state.trackId && state.trackId !== currentTrack.info.id) {
    ensureTrackWorld(state.trackId);
    local.active = false;
    camReady = false;
    applyWorldSync();
    showToast(`🏁 Pista: ${state.trackName}`, 2600);
  }
  if (!world) return;

  const players: Array<[string, NetPlayer]> = [];
  state.players.forEach((p, id) => players.push([id, p]));
  const self = state.players.get(myId);

  const previousPhase = lastPhase;
  if (state.phase !== lastPhase) {
    lastPhase = state.phase;
    if (state.phase === "countdown") {
      local.active = false;
      resetLocal(self);
      camReady = false;
      hideChallenge(true);
    } else if (state.phase === "racing" && previousPhase === "countdown") {
      resetLocal(self);
      local.active = !!self?.inRace;
      camReady = false;
    } else if (state.phase === "waiting") {
      raceEndData = null;
      resultsShown = false;
      local.active = false;
      hideChallenge(true);
      lastCountdown = -1;
    }
  }

  const inHall = !!self && !self.inRace && state.phase !== "waiting";
  const showLobby = state.phase === "waiting" || inHall;
  const showResults = !!self?.inRace && resultsShown && !!raceEndData;
  const showHud = !showLobby && !showResults && state.phase !== "waiting";

  lobbyEl.classList.toggle("hidden", !showLobby);
  hudEl.classList.toggle("hidden", !showHud);
  resultsEl.classList.toggle("hidden", !showResults);
  $("paused").classList.toggle("hidden", !(showHud && state.phase === "paused"));
  cameraMode = showHud ? "chase" : "orbit";

  if (showLobby) {
    renderLobby(state);
    hideChallenge(true);
  }

  if (self?.inRace && (state.phase === "racing" || state.phase === "paused")) {
    updateLocalKart(self, players, dt, state.phase === "racing");
  } else {
    local.active = false;
  }

  // Só exibe karts que estão na corrida (ou todos no lobby de espera).
  for (const [id, p] of players) {
    const showKart = state.phase === "waiting" || p.inRace;
    if (!showKart) {
      const visual = visuals.get(id);
      if (visual) {
        disposeVisual(visual);
        visuals.delete(id);
      }
      continue;
    }
    const visual = getVisual(id, p);
    visual.tag.visible = id !== myId;
    let px = p.x;
    let pz = p.z;
    let ph = p.heading;
    if (id === myId && local.active && (state.phase === "racing" || state.phase === "paused")) {
      px = local.x;
      pz = local.z;
      ph = local.heading;
    } else {
      const blend = 1 - Math.exp(-dt * 11);
      visual.x += (px - visual.x) * blend;
      visual.z += (pz - visual.z) * blend;
      visual.heading = lerpAngle(visual.heading, ph, blend);
      px = visual.x;
      pz = visual.z;
      ph = visual.heading;
    }
    visual.x = px;
    visual.z = pz;
    visual.heading = ph;
    visual.model.group.position.set(px, 0, pz);
    visual.model.group.rotation.y = ph;
    const steer = id === myId && local.active ? steerWorld() : 0;
    const displaySpeed = id === myId && local.active ? local.speed : p.speed;
    visual.model.update(dt, displaySpeed, steer, p.boost > 0 || displaySpeed > KART.maxSpeed * 0.98);
  }

  const liveIds = new Set(players.filter(([, p]) => state.phase === "waiting" || p.inRace).map(([id]) => id));
  for (const [id, visual] of visuals) {
    if (!liveIds.has(id)) {
      disposeVisual(visual);
      visuals.delete(id);
    }
  }

  world.update(dt, elapsed);

  const engineActive =
    !!self?.inRace &&
    !self.finished &&
    (state.phase === "racing" || state.phase === "paused");
  if (engineActive) {
    startEngineSound();
    updateEngineSound(
      local.active ? local.speed : self.speed,
      keys.forward && !self.challengeBlocked,
      self.boost > 0,
      Math.abs(local.drift),
      state.phase === "paused",
    );
  } else {
    stopEngineSound();
  }

  if (showHud) {
    updateHud(state, self);
    syncChallenge(self);
  }

  updateCamera(dt, state, showHud ? self : undefined);

  if (state.phase === "countdown" && self?.inRace) {
    const value = state.countdown;
    if (value !== lastCountdown && value > 0) {
      lastCountdown = value;
      showCountdown(String(value));
      sfx.countdown(value === 1);
    }
  }
  if (state.phase === "racing") lastCountdown = -1;

  renderer.render(world.scene);
}

function resetLocal(self: NetPlayer | undefined): void {
  if (!self) return;
  local.x = self.x;
  local.z = self.z;
  local.heading = self.heading;
  local.moveHeading = self.moveHeading || self.heading;
  local.speed = self.speed || 0;
  local.drift = self.drift || 0;
}

function updateLocalKart(self: NetPlayer | undefined, players: Array<[string, NetPlayer]>, dt: number, racing: boolean): void {
  if (!self) return;
  if (!local.active) {
    resetLocal(self);
    local.active = true;
  }

  const blocked = self.challengeBlocked;
  if (!racing || self.finished || blocked) {
    local.speed = 0;
    local.drift = 0;
    reconcileLocal(self, dt, 10);
    return;
  }

  const accessories = new Set(self.accessories.split(",").filter(Boolean));
  const speedAccessory = accessories.has("engine") ? 1.05 : 1;
  const steeringAccessory = accessories.has("tires") ? 1.18 : 1;
  const offRoadMaxSpeed = accessories.has("suspension") ? 18 : KART.offRoadMaxSpeed;

  const steer = steerWorld();
  let maxSpeed =
    KART.maxSpeed *
    speedAccessory *
    (self.boost > 0 ? KART.boostMultiplier : 1);
  const pos = currentTrack.progress(local.x, local.z);
  const offRoad = Math.abs(pos.lateral) > currentTrack.info.width / 2 + 1;
  if (offRoad) {
    maxSpeed = Math.min(maxSpeed, offRoadMaxSpeed);
    if (Math.abs(steer) < 0.05 && local.speed > 1) {
      const targetHeading = currentTrack.samples[pos.index].heading;
      let diff = targetHeading - local.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      local.heading += clamp(diff, -1, 1) * dt * 1.15;
    }
  }

  if (keys.forward) local.speed = Math.min(maxSpeed, local.speed + KART.acceleration * dt);
  else if (keys.brake) local.speed = Math.max(KART.reverseSpeed, local.speed - KART.brakePower * dt);
  else {
    const sign = Math.sign(local.speed);
    if (Math.abs(local.speed) < KART.coastDrag * dt) local.speed = 0;
    else local.speed -= sign * KART.coastDrag * dt;
  }
  local.speed = clamp(local.speed, KART.reverseSpeed, maxSpeed);

  const speedRatio = clamp(Math.abs(local.speed) / 14, 0.25, 1);
  const direction = local.speed < 0 ? -1 : 1;
  local.heading +=
    steer * KART.steerRate * KART.steerSpeedFactor * steeringAccessory * speedRatio * direction * dt;

  const driftGrip =
    KART.driftGripLowSpeed - (KART.driftGripLowSpeed - KART.driftGripHighSpeed) * speedRatio;
  let driftDiff = local.heading - local.moveHeading;
  while (driftDiff > Math.PI) driftDiff -= Math.PI * 2;
  while (driftDiff < -Math.PI) driftDiff += Math.PI * 2;
  driftDiff = clamp(driftDiff, -KART.driftMaxAngle, KART.driftMaxAngle);
  const gripBlend = 1 - Math.exp(-driftGrip * dt);
  local.moveHeading += driftDiff * gripBlend;
  local.drift = driftDiff;
  if (Math.abs(driftDiff) > 0.08) {
    local.speed *= Math.max(0.55, 1 - KART.driftScrub * Math.abs(driftDiff) * dt);
  }

  local.x += Math.sin(local.moveHeading) * local.speed * dt;
  local.z += Math.cos(local.moveHeading) * local.speed * dt;

  reconcileLocal(self, dt, 6.5);

  // Envia comandos em ~30 Hz.
  const now = performance.now();
  if (racing && now - lastInputAt > 34) {
    lastInputAt = now;
    sequence++;
    room?.send("input:update", {
      sequence,
      forward: keys.forward,
      brake: keys.brake,
      steer: steerWorld(),
    });
  }
  void players;
}

function reconcileLocal(self: NetPlayer, dt: number, rate: number): void {
  const distance = Math.hypot(self.x - local.x, self.z - local.z);
  if (distance > 12) {
    local.x = self.x;
    local.z = self.z;
    local.heading = self.heading;
    local.moveHeading = self.moveHeading || self.heading;
    local.speed = self.speed;
    return;
  }
  const blend = 1 - Math.exp(-dt * rate);
  local.x += (self.x - local.x) * blend;
  local.z += (self.z - local.z) * blend;
  local.heading = lerpAngle(local.heading, self.heading, blend);
  local.moveHeading = lerpAngle(local.moveHeading, self.moveHeading || self.heading, blend);
  local.speed += (self.speed - local.speed) * blend * 0.7;
}

function updateCamera(dt: number, state: NetState, chaseSelf: NetPlayer | undefined): void {
  if (!renderer) return;
  const camera = renderer.camera;

  if (cameraMode === "orbit") {
    const angle = elapsed * 0.16;
    const radius = 30;
    const gridX = startPoint.x - Math.sin(startPoint.heading) * 16;
    const gridZ = startPoint.z - Math.cos(startPoint.heading) * 16;
    const desired = new THREE.Vector3(
      gridX + Math.cos(angle) * radius,
      14 + Math.sin(elapsed * 0.4) * 1.6,
      gridZ + Math.sin(angle) * radius,
    );
    camera.position.lerp(desired, 1 - Math.exp(-dt * 2));
    const lookTarget = new THREE.Vector3(gridX, 1.6, gridZ);
    camera.lookAt(lookTarget);
    camReady = false;
    if (camera.fov !== 62) {
      camera.fov = 62;
      camera.updateProjectionMatrix();
    }
    return;
  }

  const targetPos = chaseSelf
    ? new THREE.Vector3(local.x, 0, local.z)
    : new THREE.Vector3(startPoint.x, 0, startPoint.z);
  const speed = chaseSelf ? Math.abs(local.speed) : 0;
  const targetYaw = chaseSelf ? local.moveHeading || local.heading : startPoint.heading;
  const snapCamera = !camReady;

  if (!camReady) {
    camYaw = targetYaw;
    camReady = true;
  }
  // A câmera acompanha a direção real do movimento com atraso suave.
  // Não usamos roll: isso evitava a sensação de "tela virando de lado".
  camYaw = lerpAngle(camYaw, targetYaw, 1 - Math.exp(-dt * 3.4));

  const camForward = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const behind = 9.2 + Math.min(2.8, speed * 0.06);
  const desired = targetPos
    .clone()
    .addScaledVector(camForward, -behind)
    .add(new THREE.Vector3(0, 4.3 + Math.min(0.7, speed * 0.014), 0));

  if (performance.now() < shakeUntil) {
    desired.x += (Math.random() - 0.5) * 0.55;
    desired.y += (Math.random() - 0.5) * 0.35;
    desired.z += (Math.random() - 0.5) * 0.55;
  }

  const lookTarget = targetPos
    .clone()
    .addScaledVector(camForward, 7)
    .add(new THREE.Vector3(0, 1.45, 0));

  if (snapCamera || camera.position.distanceTo(desired) > 35) {
    camera.position.copy(desired);
    camLookPoint.copy(lookTarget);
  } else {
    camera.position.lerp(desired, 1 - Math.exp(-dt * 5.4));
  }

  camLookPoint.lerp(lookTarget, 1 - Math.exp(-dt * 6.5));
  camera.lookAt(camLookPoint);

  const targetFov = 63 + Math.min(8, speed * 0.2) + (chaseSelf?.boost ? 2 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
}

/* -------------------------------- resultados ---------------------------- */

function showResults(payload: RaceEndPayload): void {
  if (!payload?.results) return;
  stopEngineSound();
  playEndMusic();
  const sorted = [...payload.results].sort((a, b) => a.position - b.position);
  resultsShown = true;
  hudEl.classList.add("hidden");
  resultsEl.classList.remove("hidden");

  const reasonText: Record<string, string> = {
    todos: "Todos os pilotos cruzaram a linha de chegada!",
    tempo: "O tempo da corrida terminou!",
    professor: "O professor encerrou a corrida.",
  };
  const trackName = payload.trackName || currentTrack.info.name;
  const roundInfo = payload.mode === "championship" ? ` • Rodada ${payload.trackIndex ?? 1}/${payload.trackCount ?? 1}` : "";
  $("results-subtitle").textContent = `${reasonText[payload.reason] || "Confira a classificação final!"} • ${trackName}${roundInfo}`;
  updateWalletDisplay();

  const podium = $("podium");
  const order = [sorted[1], sorted[0], sorted[2]].filter(Boolean);
  podium.innerHTML = order
    .map((result) => {
      const char = characterById(result.character);
      return `<div class="podium-slot place-${result.position}">
        <div class="podium-avatar">${char.emoji}</div>
        <div class="podium-name">${escapeHtml(result.nickname)}</div>
        <div class="podium-score">${result.score} pts</div>
        <div class="podium-bar">${result.position}º</div>
      </div>`;
    })
    .join("");

  const medals: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };
  const body = $("results-body");
  body.innerHTML = sorted
    .map((result) => {
      const char = characterById(result.character);
      const achievements = result.achievements.length
        ? result.achievements.map((a) => `<span class="achievement-chip">${escapeHtml(a)}</span>`).join("")
        : "<span style='opacity:.4'>—</span>";
      return `<tr class="${result.playerId === myId ? "is-self" : ""}">
        <td><span class="medal">${medals[result.position] || ""}</span> ${result.position}</td>
        <td>${char.emoji} ${escapeHtml(result.nickname)}</td>
        <td>${result.completed ? formatTime(result.finishTime) : "—"}</td>
        <td>${result.coins}</td>
        <td><b>${result.score}</b></td>
        <td><div class="results-achievements">${achievements}</div></td>
      </tr>`;
    })
    .join("");

  const championshipEl = $("championship-results");
  const championship = payload.championship;
  if (championship?.enabled) {
    championshipEl.classList.remove("hidden");
    $("championship-results-title").textContent = championship.isFinal
      ? "🏆 Classificação final do campeonato"
      : "🏆 Campeonato após esta rodada";
    $("championship-results-subtitle").textContent = championship.isFinal
      ? "Todas as pistas foram concluídas!"
      : `Rodada ${championship.round}/${championship.totalRounds} • Próxima pista: ${championship.nextTrackName ?? "—"}`;
    $("championship-results-list").innerHTML = championship.standings
      .map(
        (standing) => `<div class="championship-row${standing.playerId === myId ? " is-self" : ""}">
          <b>${standing.position}º</b>
          <span class="cname">${characterById(standing.character).emoji} ${escapeHtml(standing.nickname)}</span>
          <span>${standing.races} ${standing.races === 1 ? "corrida" : "corridas"}</span>
          <span class="cpoints">${standing.points} pts</span>
        </div>`,
      )
      .join("");
  } else {
    championshipEl.classList.add("hidden");
  }

  const waitEl = $("results-wait");
  if (championship?.enabled) {
    waitEl.textContent = championship.isFinal
      ? "Campeonato encerrado! Aguardando o professor reiniciar a sala."
      : "Aguardando o professor preparar a próxima pista…";
  } else {
    waitEl.textContent = "Aguardando o professor iniciar outra corrida…";
  }

  spawnConfetti();
}

function spawnConfetti(): void {
  const container = resultsEl.querySelector<HTMLElement>(".confetti");
  if (!container) return;
  container.innerHTML = "";
  const colors = ["#ffd23f", "#ff4d6d", "#2ec4b6", "#4361ee", "#ff9f1c", "#9b5de5"];
  for (let i = 0; i < 55; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = `${3 + Math.random() * 3.5}s`;
    piece.style.animationDelay = `${Math.random() * 2.5}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    container.appendChild(piece);
  }
}

/* ------------------------------- eventos UI ----------------------------- */

function showFatal(message: string): void {
  fatalMessage.textContent = message;
  fatalEl.classList.remove("hidden");
}

async function reconnectAfterDrop(previous: Room<NetState>, client: Client, code: number): Promise<void> {
  if (leaving) return;
  const token = previous.reconnectionToken;
  if (!token || code === 4000) {
    showFatal("Você saiu da sala. Recarregue para entrar novamente.");
    return;
  }
  loadingText.textContent = "Reconectando à sala…";
  loadingEl.classList.remove("hidden");
  for (let attempt = 1; attempt <= 5; attempt++) {
    await new Promise((resolve) => window.setTimeout(resolve, 1200 * attempt));
    try {
      const reconnected = await client.reconnect<NetState>(token);
      setupRoom(reconnected, client);
      loadingEl.classList.add("hidden");
      showToast("🔌 Conexão restabelecida! Sua corrida continua.", 3000);
      return;
    } catch {
      loadingText.textContent = `Reconectando… tentativa ${attempt} de 5`;
    }
  }
  loadingEl.classList.add("hidden");
  showFatal("Não foi possível reconectar. Verifique a rede e recarregue a página.");
}

function bindUi(): void {
  $("copy-code").addEventListener("click", () => {
    const code = $("lobby-code").textContent || "";
    void navigator.clipboard?.writeText(code);
    showToast(`Código ${code} copiado!`, 1500);
    sfx.click();
  });

  $("leave-btn").addEventListener("click", () => {
    leaving = true;
    stopEngineSound();
    stopEndMusic();
    void room?.leave();
    room = null;
    store(KEYS.nickname, nickname);
    location.reload();
  });

  $("garage-btn").addEventListener("click", () => openGarage());
  $("garage-close").addEventListener("click", () => closeGarage());
  $("garage-modal").addEventListener("click", (event) => {
    if (event.target === $("garage-modal")) closeGarage();
  });
  $("garage-items").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-buy]");
    if (!button) return;
    purchaseAccessory(button.dataset.buy as AccessoryId);
  });

  $("ready-btn").addEventListener("click", () => {
    if (!room) return;
    sfx.unlock();
    const self = room.state.players.get(myId);
    const next = !self?.ready;
    room.send("player:ready", { ready: next });
    sfx.click();
  });

  $("shuffle-btn").addEventListener("click", () => {
    if (!room) return;
    character = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id;
    vehicle = VEHICLES[Math.floor(Math.random() * VEHICLES.length)].id;
    store(KEYS.character, character);
    store(KEYS.vehicle, vehicle);
    room.send("player:select", { character, vehicle });
    sfx.click();
    showToast(`🎲 Agora você é ${characterById(character).emoji} com ${vehicleById(vehicle).name}!`, 2000);
  });

  $("results-home").addEventListener("click", () => {
    leaving = true;
    stopEngineSound();
    stopEndMusic();
    void room?.leave();
    room = null;
    location.reload();
  });

  $("fatal-button").addEventListener("click", () => location.reload());

  $("mute-btn").addEventListener("click", () => {
    const next = !isMuted();
    setMuted(next);
    store(KEYS.muted, next);
    $("mute-btn").textContent = next ? "🔇" : "🔊";
    if (!next) sfx.click();
  });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    switch (event.key) {
      case "ArrowUp":
        keys.forward = true;
        event.preventDefault();
        break;
      case "ArrowDown":
        keys.brake = true;
        event.preventDefault();
        break;
      case "ArrowLeft":
        keys.left = true;
        event.preventDefault();
        break;
      case "ArrowRight":
        keys.right = true;
        event.preventDefault();
        break;
      case " ":
        event.preventDefault();
        if (!event.repeat) {
          room?.send("item:use");
          sfx.click();
        }
        break;
      case "r":
      case "R":
        room?.send("player:respawn");
        break;
      case "1":
      case "2":
      case "3":
      case "4":
        if (currentChallengeId && !challengeAnswered) answerChallenge(Number(event.key) - 1);
        break;
    }
  });

  window.addEventListener("keyup", (event) => {
    switch (event.key) {
      case "ArrowUp":
        keys.forward = false;
        break;
      case "ArrowDown":
        keys.brake = false;
        break;
      case "ArrowLeft":
        keys.left = false;
        break;
      case "ArrowRight":
        keys.right = false;
        break;
    }
  });

  window.addEventListener("blur", () => {
    keys.forward = false;
    keys.brake = false;
    keys.left = false;
    keys.right = false;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      keys.forward = false;
      keys.brake = false;
      keys.left = false;
      keys.right = false;
    }
  });
}

/* --------------------------------- boot --------------------------------- */

initHome();
bindUi();


