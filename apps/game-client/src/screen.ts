import "./styles/screen.css";
import * as THREE from "three";
import { Client, Room } from "colyseus.js";
import {
  SPECIAL_EVENTS,
  getTrackData,
  characterById,
  formatTime,
  itemById,
  lerpAngle,
  ordinal,
  type ChampionshipPayload,
  type CharacterId,
  type ChallengeStartedPayload,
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
import { isMuted, setMuted, playEndMusic, stopEndMusic } from "./audio";

interface NetPlayer {
  nickname: string;
  character: CharacterId;
  vehicle: VehicleId;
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
  connected: boolean;
  inRace: boolean;
  challengeBlocked: boolean;
  championshipPoints: number;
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
}

interface RaceEndPayload {
  results: RaceResult[];
  reason: string;
  trackName?: string;
  mode?: "single" | "championship";
  trackIndex?: number;
  trackCount?: number;
  championship?: ChampionshipPayload;
}

type CameraKind = "overview" | "leader" | "battle" | "finish" | "results";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);

const canvas = $<HTMLCanvasElement>("screen-canvas");
let world: TrackWorld | null = null;
let renderer: GameRenderer | null = null;
let room: Room<NetState> | null = null;
let currentTrack: TrackData = getTrackData("parque-turbo");
let connected = false;
let elapsed = 0;
let lastFrame = performance.now();
let autoCamera = true;
let cameraKind: CameraKind = "overview";
let autoTimer = 0;
const autoModes: CameraKind[] = ["overview", "leader", "battle"];
let autoIndex = 0;
let finishFocusUntil = 0;
let lastToast = 0;
let lastRankingRender = 0;
let lastWaitingRender = 0;
let resultsShown = false;
let toastTimer = 0;
let lastPhase = "";
let currentChallengeId = "";
const visuals = new Map<string, VisualKart>();
const prevPlaces = new Map<string, number>();
const cameraTarget = new THREE.Vector3(0, 0, 0);
const cameraLook = new THREE.Vector3(0, 0, 0);
let cameraInitialized = false;

let startPoint = currentTrack.samples[0];

/* -------------------------------- conexão ------------------------------- */

function setupUi(): void {
  $("setup-connect").addEventListener("click", () => {
    const code = $<HTMLInputElement>("setup-code").value.trim();
    if (!code) {
      showSetupError("Digite o código da sala.");
      return;
    }
    void connect(code);
  });

  $("setup-code").addEventListener("keydown", (event) => {
    if (event.key === "Enter") $<HTMLButtonElement>("setup-connect").click();
  });

  $("setup-quick").addEventListener("click", () => {
    void connectQuick();
  });

  $("screen-fatal-button").addEventListener("click", () => location.reload());

  $("screen-sound").addEventListener("click", () => {
    const next = !isMuted();
    setMuted(next);
    $("screen-sound").textContent = next ? "🔇" : "🔊";
    if (!next && resultsShown) playEndMusic();
  });

  document.querySelectorAll<HTMLButtonElement>(".screen-camera [data-cam]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.cam as CameraKind | "auto" | "fullscreen";
      if (mode === "auto") {
        autoCamera = true;
        autoTimer = 0;
        setCameraButtons("auto");
      } else if (mode === "fullscreen") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
      } else {
        autoCamera = false;
        cameraKind = mode;
        setCameraButtons(mode);
      }
    });
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "1") {
      autoCamera = false;
      cameraKind = "overview";
      setCameraButtons("overview");
    } else if (event.key === "2") {
      autoCamera = false;
      cameraKind = "leader";
      setCameraButtons("leader");
    } else if (event.key === "3") {
      autoCamera = false;
      cameraKind = "battle";
      setCameraButtons("battle");
    } else if (event.key === "4") {
      autoCamera = false;
      cameraKind = "finish";
      setCameraButtons("finish");
    } else if (event.key.toLowerCase() === "a") {
      autoCamera = true;
      autoTimer = 0;
      setCameraButtons("auto");
    } else if (event.key.toLowerCase() === "f") {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
    }
  });

  const code = params.get("code") || params.get("sala") || "";
  if (code) {
    $<HTMLInputElement>("setup-code").value = code.toUpperCase();
    void connect(code);
  }
}

function setCameraButtons(mode: string): void {
  document.querySelectorAll<HTMLButtonElement>(".screen-camera [data-cam]").forEach((button) => {
    button.classList.toggle("active", button.dataset.cam === mode);
  });
}

function showSetupError(message: string): void {
  $("setup-error").textContent = message;
}

async function connectQuick(): Promise<void> {
  try {
    const quick = await api.quickRoom();
    await connect(quick.code);
  } catch (error) {
    showSetupError(error instanceof Error ? error.message : "Nenhuma sala aberta no momento.");
  }
}

async function connect(code: string): Promise<void> {
  if (connected) return;
  connected = true;
  $<HTMLButtonElement>("setup-connect").disabled = true;
  $("setup-error").textContent = "";
  try {
    const lookup = await api.lookupRoom(code.toUpperCase());
    const client = new Client(SERVER_URL);
    const joined = await client.joinById<NetState>(lookup.roomId, { spectator: true });
    setupRoom(joined);
  } catch (error) {
    connected = false;
    $<HTMLButtonElement>("setup-connect").disabled = false;
    showSetupError(error instanceof Error ? error.message : "Não foi possível conectar o telão.");
  }
}

function setupRoom(joined: Room<NetState>): void {
  room = joined;
  $("screen-setup").classList.add("hidden");
  $("screen-hud").classList.remove("hidden");

  const quality: GraphicsQuality = (params.get("quality") as GraphicsQuality) || "media";
  const initialState = joined.state as NetState;
  currentTrack = getTrackData(initialState?.trackId || "parque-turbo");
  startPoint = currentTrack.samples[0];
  world = new TrackWorld(currentTrack, quality === "alta" ? "alta" : "media");
  renderer = new GameRenderer(canvas, world.scene, quality === "alta" ? "alta" : "media");
  requestAnimationFrame(loop);

  joined.onLeave(() => {
    $("screen-fatal").classList.remove("hidden");
    $("screen-fatal-message").textContent = "O telão perdeu a conexão com a sala. Verifique o servidor e tente novamente.";
  });

  joined.onMessage("world:sync", (payload: { coins: number[]; boxes: number[] }) => {
    if (!world) return;
    world.showAllCoins();
    world.showAllBoxes();
    const coins = new Set(payload.coins);
    for (const id of world.coinMeshes.keys()) world.setCoinActive(id, coins.has(id));
    const boxes = new Set(payload.boxes);
    for (const id of world.boxMeshes.keys()) world.setBoxActive(id, boxes.has(id));
  });
  joined.onMessage("coin:collected", (payload: { id: number }) => world?.setCoinActive(payload.id, false));
  joined.onMessage("coin:respawned", (payload: { id: number }) => world?.setCoinActive(payload.id, true));
  joined.onMessage("world:coins", () => world?.showAllCoins());
  joined.onMessage("itemBox:cooldown", (payload: { id: number }) => world?.setBoxActive(payload.id, false));
  joined.onMessage("itemBox:ready", (payload: { id: number }) => world?.setBoxActive(payload.id, true));

  joined.onMessage("race:countdown", () => {
    lastPhase = "countdown";
  });
  joined.onMessage("race:start", () => {
    hideResults();
    stopEndMusic();
    showToast("🏁 VAI COMEÇAR! BOA SORTE, PILOTOS!", 2200);
    if (autoCamera) {
      cameraKind = "leader";
      autoIndex = 1;
      autoTimer = 0;
    }
  });
  joined.onMessage("race:reset", () => {
    hideResults();
    lastPhase = "waiting";
    showToast("🔁 O professor preparou uma nova corrida!", 2400);
  });
  joined.onMessage("race:finish", (payload: { nickname: string; place: number; timeLabel: string }) => {
    finishFocusUntil = performance.now() + 8000;
    if (autoCamera) {
      cameraKind = "finish";
      autoTimer = 0;
    }
    showToast(
      payload.place === 1
        ? `🏆 ${payload.nickname} CRUZOU A LINHA EM 1º LUGAR! ${payload.timeLabel}`
        : `🏁 ${payload.nickname} chegou em ${ordinal(payload.place)}! ${payload.timeLabel}`,
      3000,
    );
  });
  joined.onMessage("race:end", (payload: RaceEndPayload) => {
    showResults(payload);
  });
  joined.onMessage("race:paused", () => $("screen-phase").textContent = "PAUSADO");
  joined.onMessage("race:resumed", () => $("screen-phase").textContent = "AO VIVO");

  joined.onMessage("item:collected", (payload: { nickname: string; item: ItemType }) => {
    const item = itemById(payload.item);
    showToast(`${item.emoji} ${payload.nickname} pegou ${item.name}!`, 1600);
  });
  joined.onMessage("item:used", (payload: { nickname: string; item: ItemType }) => {
    const item = itemById(payload.item);
    if (payload.item === "rocket" || payload.item === "turbo") {
      showToast(`💨 ${payload.nickname} ativou ${item.name}!`, 1500);
    }
  });
  joined.onMessage("event:started", (payload: { name: string; emoji: string; description: string }) => {
    showToast(`${payload.emoji} ${payload.name.toUpperCase()}! ${payload.description}`, 3000);
  });
  joined.onMessage("challenge:started", (payload: ChallengeStartedPayload) => {
    renderChallenge(payload);
  });

  joined.onMessage("leaderboard:update", () => {
    /* a classificação é lida diretamente do estado sincronizado */
  });

  const state = joined.state as NetState;
  $("screen-code").textContent = state.roomCode || "----";
  $("screen-room-name").textContent = state.roomName || "Corrida Turbo Kids";
  $("screen-waiting-code").textContent = state.roomCode || "----";
}

/* --------------------------------- HUD ---------------------------------- */

function showToast(text: string, duration = 2400): void {
  const now = performance.now();
  if (now - lastToast < 700) return;
  lastToast = now;
  const el = $("screen-toast");
  el.textContent = text;
  el.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.add("hidden"), duration);
}

function rankPlayers(state: NetState): Array<[string, NetPlayer]> {
  const racing = state.phase !== "waiting" && state.phase !== "countdown";
  const players: Array<[string, NetPlayer]> = [];
  state.players.forEach((p, id) => {
    if (!racing || p.inRace) players.push([id, p]);
  });
  players.sort((a, b) => (a[1].place || 99) - (b[1].place || 99));
  return players;
}

function updateHud(state: NetState): void {
  if (state.roomCode) $("screen-code").textContent = state.roomCode;
  if (state.roomName) $("screen-room-name").textContent = state.roomName;
  $("screen-timer").textContent = formatTime(state.raceTime * 1000);
  const ranked = rankPlayers(state);
  const leader = ranked[0]?.[1];
  $("screen-lap").textContent = `${Math.min((leader?.lap ?? 0) + 1, state.laps)}/${state.laps}`;
  $("screen-players").textContent = String(ranked.length);
  $("screen-leader").textContent = leader ? leader.nickname : "—";
  $("screen-phase").textContent =
    state.phase === "waiting" ? "AGUARDANDO" : state.phase === "countdown" ? "PREPARANDO" : state.phase === "finished" ? "ENCERRADA" : state.phase === "paused" ? "PAUSADO" : "AO VIVO";
  $("screen-room-name").textContent =
    state.mode === "championship"
      ? `${state.trackName} • ${state.trackIndex}/${state.trackCount}`
      : state.trackName || state.roomName;

  const now = performance.now();
  if (now - lastRankingRender > 300) {
    lastRankingRender = now;
    renderRanking(ranked);
    detectOvertakes(ranked);
  }

  const waiting = $("screen-waiting");
  waiting.classList.toggle("hidden", state.phase !== "waiting" && state.phase !== "countdown");
  if (state.phase === "waiting" || state.phase === "countdown") {
    $("screen-waiting-title").textContent =
      state.phase === "countdown"
        ? `A corrida começa em ${Math.max(1, state.countdown)}…`
        : `${state.trackName} — o professor vai iniciar a corrida…`;
    if (now - lastWaitingRender > 500) {
      lastWaitingRender = now;
      const container = $("screen-waiting-players");
      container.innerHTML = ranked
        .map(([, p]) => `<span class="waiting-player">${characterById(p.character).emoji} ${escapeHtml(p.nickname)}</span>`)
        .join("");
    }
  }

  const event = SPECIAL_EVENTS.find((e) => e.id === state.activeEvent);
  const eventEl = $("screen-event");
  if (event) {
    eventEl.classList.remove("hidden");
    $("screen-event-emoji").textContent = event.emoji;
    $("screen-event-name").textContent = event.name;
    $("screen-event-desc").textContent = `${event.description} • ${Math.ceil(state.eventRemaining)}s`;
  } else {
    eventEl.classList.add("hidden");
  }

  const blocked = state.challengeBlockedCount || 0;
  if (blocked > 0 && state.challengeJson) {
    try {
      const payload = JSON.parse(state.challengeJson) as ChallengeStartedPayload;
      if (payload.id !== currentChallengeId) renderChallenge(payload);
      $("screen-challenge-timer").textContent = `${blocked} piloto${blocked === 1 ? "" : "s"}`;
      $("screen-challenge").classList.remove("hidden");
    } catch {
      /* ignore */
    }
  } else {
    $("screen-challenge").classList.add("hidden");
    currentChallengeId = "";
  }
}

function renderRanking(ranked: Array<[string, NetPlayer]>): void {
  const container = $("screen-ranking-list");
  container.innerHTML = ranked
    .map(
      ([, p]) => `<div class="ranking-row${p.place === 1 ? " top1" : ""}">
        <span class="ranking-place">${p.place || "-"}</span>
        <span class="ranking-avatar">${characterById(p.character).emoji}</span>
        <span class="ranking-name">${escapeHtml(p.nickname)}</span>
        <span class="ranking-lap">${p.finished ? "FIM" : `V${p.lap + 1}`}</span>
      </div>`,
    )
    .join("");
}

function detectOvertakes(ranked: Array<[string, NetPlayer]>): void {
  if (ranked.length === 0) return;
  const currentLeader = ranked[0][0];
  const previousLeader = Array.from(prevPlaces.entries()).sort((a, b) => a[1] - b[1])[0]?.[0];
  if (previousLeader && currentLeader !== previousLeader && prevPlaces.size > 1) {
    const leader = ranked[0][1];
    showToast(`👑 NOVO LÍDER: ${leader.nickname.toUpperCase()}!`, 2200);
  } else {
    for (const [id, player] of ranked) {
      const before = prevPlaces.get(id);
      if (before && player.place < before && player.place <= 3 && player.place > 1) {
        showToast(`⚡ ULTRAPASSAGEM! ${player.nickname} assumiu ${ordinal(player.place)}!`, 1900);
        break;
      }
    }
  }
  prevPlaces.clear();
  for (const [id, player] of ranked) prevPlaces.set(id, player.place);
}

function renderChallenge(payload: ChallengeStartedPayload): void {
  currentChallengeId = payload.id;
  $("screen-challenge").classList.remove("hidden");
  $("screen-challenge-question").textContent = payload.question;
  $("screen-challenge-options").innerHTML = payload.alternatives
    .map(
      (alt, index) =>
        `<div class="screen-challenge-option" data-index="${index}"><span class="letter">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(alt)}</span></div>`,
    )
    .join("");
}

function revealChallengeAnswer(correctIndex: number): void {
  document.querySelectorAll<HTMLElement>(".screen-challenge-option").forEach((el, index) => {
    if (index === correctIndex) el.classList.add("correct");
  });
  window.setTimeout(() => $("screen-challenge").classList.add("hidden"), 2400);
}

/* ------------------------------- resultados ----------------------------- */

function showResults(payload: RaceEndPayload): void {
  if (!payload?.results) return;
  resultsShown = true;
  const sorted = [...payload.results].sort((a, b) => a.position - b.position);
  const podium = $("screen-podium");
  const order = [sorted[1], sorted[0], sorted[2]].filter(Boolean);
  podium.innerHTML = order
    .map(
      (result) => `<div class="podium-slot place-${result.position}">
        <div class="avatar">${characterById(result.character).emoji}</div>
        <div class="name">${escapeHtml(result.nickname)}</div>
        <div class="pts">${result.score} pts</div>
        <div class="bar">${result.position}º</div>
      </div>`,
    )
    .join("");

  const list = $("screen-results-list");
  list.innerHTML = sorted
    .map(
      (result) => `<div class="screen-results-row">
        <b>${result.position}</b>
        <span>${characterById(result.character).emoji}</span>
        <span class="rname">${escapeHtml(result.nickname)}</span>
        <span>${result.completed ? formatTime(result.finishTime) : "-"}</span>
        <span class="rscore">${result.score} pts</span>
      </div>`,
    )
    .join("");

  const championship = payload.championship;
  const championshipEl = $("screen-championship");
  if (championship?.enabled) {
    championshipEl.classList.remove("hidden");
    championshipEl.innerHTML = `<h3>🏆 ${championship.isFinal ? "Classificação final do campeonato" : "Campeonato"}</h3>
      <p>${championship.isFinal ? "Todas as pistas concluídas!" : `Rodada ${championship.round}/${championship.totalRounds} • Próxima pista: ${escapeHtml(championship.nextTrackName ?? "—")}`}</p>
      ${championship.standings
        .map(
          (standing) => `<div class="screen-results-row">
            <b>${standing.position}</b>
            <span>${characterById(standing.character).emoji}</span>
            <span class="rname">${escapeHtml(standing.nickname)}</span>
            <span>${standing.races} corridas</span>
            <span class="rscore">${standing.points} pts</span>
          </div>`,
        )
        .join("")}`;
  } else {
    championshipEl.classList.add("hidden");
  }

  $("screen-results").classList.remove("hidden");
  playEndMusic();
}

function hideResults(): void {
  resultsShown = false;
  $("screen-results").classList.add("hidden");
  stopEndMusic();
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

/* -------------------------------- mundo --------------------------------- */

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

/* --------------------------------- loop --------------------------------- */

function loop(now: number): void {
  requestAnimationFrame(loop);
  if (!room || !renderer) return;
  const dt = Math.min(0.06, (now - lastFrame) / 1000);
  lastFrame = now;
  elapsed += dt;

  const state = room.state as NetState;
  if (!state || !state.players) return;

  if (state.trackId && state.trackId !== currentTrack.info.id) {
    for (const visual of visuals.values()) disposeVisual(visual);
    visuals.clear();
    world?.dispose();
    currentTrack = getTrackData(state.trackId);
    startPoint = currentTrack.samples[0];
    world = new TrackWorld(currentTrack, renderer.qualityLevel);
    cameraInitialized = false;
    hideResults();
    showToast(`🏁 ${currentTrack.info.name}`, 2400);
  }
  if (!world) return;

  const racing = state.phase !== "waiting" && state.phase !== "countdown";
  const players: Array<[string, NetPlayer]> = [];
  state.players.forEach((p, id) => {
    if (!racing || p.inRace) players.push([id, p]);
  });

  const alive = new Set(players.map(([id]) => id));
  for (const [id, visual] of visuals) {
    if (!alive.has(id)) {
      disposeVisual(visual);
      visuals.delete(id);
    }
  }

  for (const [id, p] of players) {
    const visual = getVisual(id, p);
    const blend = 1 - Math.exp(-dt * 9);
    visual.x += (p.x - visual.x) * blend;
    visual.z += (p.z - visual.z) * blend;
    visual.heading = lerpAngle(visual.heading, p.heading, blend);
    visual.model.group.position.set(visual.x, 0, visual.z);
    visual.model.group.rotation.y = visual.heading;
    visual.model.update(dt, p.speed, 0, p.speed > 30);
  }

  world.update(dt, elapsed);
  updateHud(state);
  updateCamera(dt, state, players);
  renderer.render(world.scene);

  if (state.phase === "racing") {
    if (autoCamera) {
      autoTimer += dt;
      if (now < finishFocusUntil) {
        cameraKind = "finish";
      } else if (autoTimer > 9) {
        autoTimer = 0;
        autoIndex = (autoIndex + 1) % autoModes.length;
        cameraKind = autoModes[autoIndex];
      }
    }
  } else if (state.phase === "waiting" || state.phase === "countdown") {
    cameraKind = "overview";
  } else if (state.phase === "finished") {
    cameraKind = "results";
  }
}

function updateCamera(dt: number, state: NetState, players: Array<[string, NetPlayer]>): void {
  if (!renderer) return;
  const camera = renderer.camera;
  const ranked = [...players]
    .filter(([, p]) => state.phase === "waiting" || state.phase === "countdown" || p.inRace)
    .sort((a, b) => (a[1].place || 99) - (b[1].place || 99));
  const leader = ranked[0]?.[1];

  let desired = new THREE.Vector3();
  let look = new THREE.Vector3();

  const chase = (player: NetPlayer | undefined, distance: number, height: number, ahead: number) => {
    if (!player) return false;
    const forward = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    desired.set(player.x, 0, player.z).addScaledVector(forward, -distance).add(new THREE.Vector3(0, height, 0));
    look.set(player.x, 0, player.z).addScaledVector(forward, ahead).add(new THREE.Vector3(0, 1.4, 0));
    return true;
  };

  if (cameraKind === "leader" && leader) {
    chase(leader, 11, 5.4, 7);
  } else if (cameraKind === "battle") {
    const pack = ranked.slice(1, 4).map(([, p]) => p);
    if (pack.length >= 2) {
      const center = new THREE.Vector3();
      for (const p of pack) center.add(new THREE.Vector3(p.x, 0, p.z));
      center.multiplyScalar(1 / pack.length);
      const forward = new THREE.Vector3(Math.sin(pack[0].heading), 0, Math.cos(pack[0].heading));
      desired.copy(center).addScaledVector(forward, -17).add(new THREE.Vector3(0, 11, 0));
      look.copy(center).add(new THREE.Vector3(0, 1.2, 0));
    } else if (!chase(leader, 15, 9, 6)) {
      desired.set(0, 60, 0);
    }
  } else if (cameraKind === "finish") {
    const forward = new THREE.Vector3(Math.sin(startPoint.heading), 0, Math.cos(startPoint.heading));
    const side = new THREE.Vector3(startPoint.normalX, 0, startPoint.normalZ);
    desired.set(startPoint.x, 8, startPoint.z).addScaledVector(forward, -26).addScaledVector(side, 26);
    look.set(startPoint.x, 1.2, startPoint.z).addScaledVector(forward, 8);
  } else if (cameraKind === "results") {
    const angle = elapsed * 0.2;
    desired.set(
      startPoint.x - Math.sin(startPoint.heading) * 14 + Math.cos(angle) * 26,
      16,
      startPoint.z - Math.cos(startPoint.heading) * 14 + Math.sin(angle) * 26,
    );
    look.set(startPoint.x - Math.sin(startPoint.heading) * 14, 1.6, startPoint.z - Math.cos(startPoint.heading) * 14);
  } else if (cameraKind === "overview") {
    if (leader) {
      const forward = new THREE.Vector3(Math.sin(leader.heading), 0, Math.cos(leader.heading));
      desired.set(leader.x, 40, leader.z).addScaledVector(forward, -28);
      look.set(leader.x, 0, leader.z).addScaledVector(forward, 14);
    } else {
      const angle = elapsed * 0.1;
      desired.set(Math.cos(angle) * 300, 230, Math.sin(angle) * 300);
      look.set(0, 0, 0);
    }
  }

  if (!desired.lengthSq()) {
    const angle = elapsed * 0.12;
    desired.set(Math.cos(angle) * 30, 16, Math.sin(angle) * 30);
    look.set(0, 1, 0);
  }

  if (!cameraInitialized) {
    camera.position.copy(desired);
    cameraLook.copy(look);
    cameraInitialized = true;
  }

  const posBlend = 1 - Math.exp(-dt * (cameraKind === "overview" ? 2.2 : 4.2));
  camera.position.lerp(desired, posBlend);
  cameraLook.lerp(look, 1 - Math.exp(-dt * 5));
  camera.lookAt(cameraLook);

  const targetFov = cameraKind === "overview" ? 58 : cameraKind === "battle" ? 70 : 64;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 2);
  camera.updateProjectionMatrix();
  void state;
  void resultsShown;
}

setupUi();

