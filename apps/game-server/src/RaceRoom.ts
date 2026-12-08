import { Client, Room, ServerError } from "@colyseus/core";
import {
  BOOST_PADS,
  CHALLENGE_DURATION_MS,
  CHALLENGE_INTERVAL_MS,
  CHALLENGE_SCORE,
  CHECKPOINT_COUNT,
  COINS,
  COIN_SCORE,
  COUNTDOWN_SECONDS,
  DEFAULT_LAPS,
  DEFAULT_MAX_RACE_SECONDS,
  ITEM_BOXES,
  KART,
  SCORE_TABLE,
  SPECIAL_EVENT_INTERVAL_MS,
  SPECIAL_EVENTS,
  TRACK_LENGTH,
  TRACK_SAMPLES,
  TRACK_SAMPLES_COUNT,
  clamp,
  formatTime,
  gridStartPositions,
  nearestTrackIndex,
  pickRandomItem,
  trackPointAtDistance,
  type CharacterId,
  type Difficulty,
  type ItemType,
  type RaceResult,
  type RoomConfig,
  type RoomSummary,
  type SpecialEventName,
  type VehicleId,
} from "@turbo-kids/shared";
import { PlayerState, RoomState } from "./state";
import { registerRoom, unregisterRoom, type ManagedRoom, type RoomEntry } from "./registry";
import { addMatchHistory, pickRandomQuestion } from "./store";

interface KartInput {
  forward: boolean;
  brake: boolean;
  steer: number;
  sequence: number;
}

interface Kart {
  sessionId: string;
  nickname: string;
  character: CharacterId;
  vehicle: VehicleId;
  x: number;
  z: number;
  heading: number;
  speed: number;
  input: KartInput;
  lastSequence: number;
  inputWindowStart: number;
  inputWindowCount: number;
  lap: number;
  lastS: number;
  lastIndex: number;
  checkpointMask: number;
  checkpointCount: number;
  progress: number;
  place: number;
  finished: boolean;
  finishTime: number;
  finishPlace: number;
  score: number;
  coins: number;
  challengesCorrect: number;
  itemsUsed: number;
  usedItems: Set<ItemType>;
  item: ItemType | null;
  boostUntil: number;
  shieldUntil: number;
  magnetUntil: number;
  starUntil: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number;
  offRoadTime: number;
  respawnCooldownUntil: number;
  lastPadUse: number[];
  achievements: string[];
}

interface ActiveChallenge {
  id: string;
  correctAnswer: number;
  endsAt: number;
  answered: Set<string>;
  alternatives: string[];
  question: string;
  category: string;
}

interface ActiveEvent {
  id: SpecialEventName;
  endsAt: number;
}

const TICK_MS = 1000 / 30;
const PATCH_RATE_MS = 50;
const COIN_RESPAWN_MS = 9000;
const ITEM_BOX_COOLDOWN_MS = 4000;
const DISCONNECT_GRACE_MS = 25000;
const SERVER_VERSION = "1.0.0";

function popcount(n: number): number {
  let count = 0;
  while (n) {
    count += n & 1;
    n >>= 1;
  }
  return count;
}

function randomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function sanitizeConfig(options: Partial<RoomConfig>): RoomConfig {
  const difficulty: Difficulty = ["facil", "medio", "dificil"].includes(String(options.difficulty))
    ? (options.difficulty as Difficulty)
    : "facil";
  return {
    name: String(options.name || "Corrida Turbo Kids").slice(0, 40),
    code: String(options.code || randomCode()).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8),
    maxPlayers: clamp(Math.round(Number(options.maxPlayers) || 30), 1, 30),
    laps: clamp(Math.round(Number(options.laps) || DEFAULT_LAPS), 1, 5),
    trackId: String(options.trackId || "parque-turbo"),
    challengesEnabled: options.challengesEnabled !== false,
    difficulty,
    maxRaceSeconds: clamp(Math.round(Number(options.maxRaceSeconds) || DEFAULT_MAX_RACE_SECONDS), 60, 900),
  };
}

export class RaceRoom extends Room<RoomState> implements ManagedRoom {
  private config!: RoomConfig;
  private karts = new Map<string, Kart>();
  private spectators = new Set<string>();
  private createdAt = Date.now();

  private countdownEndsAt = 0;
  private lastCountdownValue = -1;
  private pausedAt = 0;
  private nextChallengeAt = 0;
  private nextEventAt = 0;
  private activeChallenge: ActiveChallenge | null = null;
  private activeEvent: ActiveEvent | null = null;
  private lastStarScoreAt = 0;
  private lastCoinRainAt = 0;
  private lastPlaceBroadcast = 0;

  private coinActive = new Uint8Array(COINS.length);
  private coinRespawnAt = new Float64Array(COINS.length);
  private boxReadyAt = new Float64Array(ITEM_BOXES.length);
  private cleanupToken = 0;

  onCreate(options: Partial<RoomConfig> & { code?: string }): void {
    this.config = sanitizeConfig(options);
    this.maxClients = this.config.maxPlayers + 40; // jogadores + espectadores
    // O controle de limpeza é feito pela própria sala para que uma sala
    // criada pelo professor não desapareça antes dos alunos entrarem.
    this.autoDispose = false;
    this.patchRate = PATCH_RATE_MS;
    this.setState(new RoomState());
    this.state.roomCode = this.config.code;
    this.state.roomName = this.config.name;
    this.state.trackId = this.config.trackId;
    this.state.laps = this.config.laps;
    this.state.maxPlayers = this.config.maxPlayers;
    this.state.challengesEnabled = this.config.challengesEnabled;
    this.state.difficulty = this.config.difficulty;
    this.state.maxRaceSeconds = this.config.maxRaceSeconds;
    this.state.phase = "waiting";

    this.resetWorld();

    this.onMessage("input:update", (client, payload) => this.handleInput(client, payload));
    this.onMessage("item:use", (client) => this.handleUseItem(client));
    this.onMessage("challenge:answer", (client, payload) => this.handleChallengeAnswer(client, payload));
    this.onMessage("player:ready", (client, payload) => this.handleReady(client, payload));
    this.onMessage("player:select", (client, payload) => this.handleSelect(client, payload));
    this.onMessage("player:respawn", (client) => this.handleRespawnRequest(client));
    this.onMessage("player:ping", (client, payload) => {
      client.send("player:pong", { t: payload?.t ?? Date.now(), serverTime: Date.now() });
    });

    this.setSimulationInterval((deltaMs) => this.update(deltaMs), TICK_MS);

    const entry: RoomEntry = {
      code: this.config.code,
      roomId: this.roomId,
      room: this,
      createdAt: this.createdAt,
    };
    registerRoom(entry);
    console.log(`[sala ${this.config.code}] criada (${this.roomId})`);

    // Sala criada e nunca usada é removida após 30 minutos.
    this.clock.setTimeout(() => {
      if (this.karts.size === 0 && this.spectators.size === 0) this.disconnect();
    }, 30 * 60 * 1000);
  }

  onAuth(_client: Client, options: { spectator?: boolean } = {}): boolean {
    if (options?.spectator) return true;
    if (this.state.locked) throw new ServerError(403, "A sala está bloqueada pelo professor.");
    if (this.state.phase === "racing" || this.state.phase === "paused" || this.state.phase === "finished") {
      throw new ServerError(409, "A corrida já começou. Entre como espectador.");
    }
    if (this.state.players.size >= this.state.maxPlayers) {
      throw new ServerError(409, "A sala está cheia.");
    }
    return true;
  }

  onJoin(client: Client, options: {
    nickname?: string;
    character?: string;
    vehicle?: string;
    spectator?: boolean;
  } = {}): void {
    this.cleanupToken++;
    if (options.spectator) {
      this.spectators.add(client.sessionId);
      this.state.spectators = this.spectators.size;
      client.send("world:sync", this.worldSyncPayload());
      console.log(`[sala ${this.config.code}] espectador conectado: ${client.sessionId}`);
      return;
    }

    const nickname = String(options.nickname || "Corredor").replace(/[<>]/g, "").trim().slice(0, 16) || "Corredor";
    const character = (["lion", "panda", "rabbit", "fox", "dino", "cat"].includes(String(options.character))
      ? options.character
      : "lion") as CharacterId;
    const vehicle = (["sport", "buggy", "turbo", "future"].includes(String(options.vehicle))
      ? options.vehicle
      : "sport") as VehicleId;

    const player = new PlayerState();
    player.nickname = nickname;
    player.character = character;
    player.vehicle = vehicle;
    player.connected = true;
    player.ready = false;

    const slot = gridStartPositions(this.state.players.size + 1)[this.state.players.size];
    const kart: Kart = {
      sessionId: client.sessionId,
      nickname,
      character,
      vehicle,
      x: slot.x,
      z: slot.z,
      heading: slot.heading,
      speed: 0,
      input: { forward: false, brake: false, steer: 0, sequence: 0 },
      lastSequence: -1,
      inputWindowStart: 0,
      inputWindowCount: 0,
      lap: 0,
      lastS: 0,
      lastIndex: 0,
      checkpointMask: 0,
      checkpointCount: 0,
      progress: 0,
      place: this.state.players.size + 1,
      finished: false,
      finishTime: 0,
      finishPlace: 0,
      score: 0,
      coins: 0,
      challengesCorrect: 0,
      itemsUsed: 0,
      usedItems: new Set(),
      item: null,
      boostUntil: 0,
      shieldUntil: 0,
      magnetUntil: 0,
      starUntil: 0,
      ready: false,
      connected: true,
      disconnectedAt: 0,
      offRoadTime: 0,
      respawnCooldownUntil: 0,
      lastPadUse: BOOST_PADS.map(() => 0),
      achievements: [],
    };

    player.x = kart.x;
    player.z = kart.z;
    player.heading = kart.heading;
    this.karts.set(client.sessionId, kart);
    this.state.players.set(client.sessionId, player);

    client.send("world:sync", this.worldSyncPayload());
    this.broadcast("room:player_joined", { nickname, id: client.sessionId });
    console.log(`[sala ${this.config.code}] jogador entrou: ${nickname} (${client.sessionId})`);
  }

  async onLeave(client: Client, consented?: boolean): Promise<void> {
    if (this.spectators.delete(client.sessionId)) {
      this.state.spectators = this.spectators.size;
      if (this.karts.size === 0 && this.spectators.size === 0) this.scheduleEmptyCleanup();
      return;
    }

    const kart = this.karts.get(client.sessionId);
    if (!kart) return;

    if (consented) {
      this.removeKart(client.sessionId);
      return;
    }

    kart.connected = false;
    kart.disconnectedAt = Date.now();
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    this.broadcast("room:player_left", { nickname: kart.nickname, id: client.sessionId, temporary: true });

    try {
      await this.allowReconnection(client, DISCONNECT_GRACE_MS / 1000);
      kart.connected = true;
      kart.disconnectedAt = 0;
      const restored = this.state.players.get(client.sessionId);
      if (restored) restored.connected = true;
      this.broadcast("room:player_joined", { nickname: kart.nickname, id: client.sessionId, reconnected: true });
    } catch {
      this.removeKart(client.sessionId);
    }
  }

  onDispose(): void {
    unregisterRoom(this.config.code);
    console.log(`[sala ${this.config.code}] encerrada`);
  }

  /* ------------------------------------------------------------------ */
  /* API usada pelo painel do professor                                 */
  /* ------------------------------------------------------------------ */

  getSummary(): RoomSummary {
    return {
      roomId: this.roomId,
      code: this.config.code,
      name: this.config.name,
      players: this.state.players.size,
      spectators: this.state.spectators,
      maxPlayers: this.state.maxPlayers,
      phase: this.state.phase as RoomSummary["phase"],
      laps: this.state.laps,
      trackId: this.state.trackId,
      challengesEnabled: this.state.challengesEnabled,
      difficulty: this.state.difficulty as Difficulty,
      locked: this.state.locked,
      raceTime: this.state.raceTime,
      createdAt: this.createdAt,
    };
  }

  getDetailedPlayers(): Array<Record<string, unknown>> {
    return Array.from(this.state.players.entries()).map(([id, p]) => ({
      id,
      nickname: p.nickname,
      character: p.character,
      vehicle: p.vehicle,
      lap: p.lap,
      place: p.place,
      score: p.score,
      coins: p.coins,
      speed: Math.round(p.speed * 10) / 10,
      finished: p.finished,
      ready: p.ready,
      connected: p.connected,
      item: p.item || null,
    }));
  }

  startRace(): { ok: boolean; message?: string } {
    if (this.state.phase === "racing" || this.state.phase === "countdown") {
      return { ok: false, message: "A corrida já está em andamento." };
    }
    if (this.state.players.size < 1) return { ok: false, message: "Nenhum jogador na sala." };
    this.beginRace();
    return { ok: true };
  }

  pauseRace(): { ok: boolean; message?: string } {
    if (this.state.phase !== "racing") return { ok: false, message: "A corrida não está em andamento." };
    this.state.phase = "paused";
    this.pausedAt = this.clock.currentTime;
    this.broadcast("race:paused", {});
    return { ok: true };
  }

  resumeRace(): { ok: boolean; message?: string } {
    if (this.state.phase !== "paused") return { ok: false, message: "A corrida não está pausada." };
    const delta = this.clock.currentTime - this.pausedAt;
    for (const kart of this.karts.values()) {
      kart.boostUntil += delta;
      kart.shieldUntil += delta;
      kart.magnetUntil += delta;
      kart.starUntil += delta;
      kart.respawnCooldownUntil += delta;
    }
    if (this.activeChallenge) this.activeChallenge.endsAt += delta;
    if (this.activeEvent) this.activeEvent.endsAt += delta;
    this.nextChallengeAt += delta;
    this.nextEventAt += delta;
    this.pausedAt = 0;
    this.state.phase = "racing";
    this.broadcast("race:resumed", {});
    return { ok: true };
  }

  endRace(): { ok: boolean; message?: string } {
    if (this.state.phase !== "racing" && this.state.phase !== "paused") {
      return { ok: false, message: "Nenhuma corrida em andamento." };
    }
    this.finishRace("professor");
    return { ok: true };
  }

  resetRace(): { ok: boolean; message?: string } {
    this.state.phase = "waiting";
    this.state.countdown = 0;
    this.state.raceTime = 0;
    this.activeChallenge = null;
    this.activeEvent = null;
    this.state.challengeJson = "";
    this.state.challengeRemaining = 0;
    this.state.activeEvent = "";
    this.state.eventRemaining = 0;
    this.nextChallengeAt = 0;
    this.nextEventAt = 0;
    this.resetWorld();
    this.resetKarts();
    this.broadcast("race:reset", {});
    return { ok: true };
  }

  setLocked(locked: boolean): void {
    this.state.locked = locked;
    if (locked) this.lock();
    else this.unlock();
  }

  kickPlayer(sessionId: string): { ok: boolean; message?: string } {
    const client = this.clients.find((c) => c.sessionId === sessionId);
    if (client) {
      client.leave(4000);
      return { ok: true };
    }
    if (this.karts.has(sessionId)) {
      this.removeKart(sessionId);
      return { ok: true };
    }
    return { ok: false, message: "Jogador não encontrado." };
  }

  disposeRoom(): void {
    this.disconnect();
  }

  /* ------------------------------------------------------------------ */
  /* Entrada de mensagens                                                */
  /* ------------------------------------------------------------------ */

  private handleInput(client: Client, payload: unknown): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart || this.state.phase !== "racing") return;
    if (!payload || typeof payload !== "object") return;
    const data = payload as Record<string, unknown>;

    const now = this.clock.currentTime;
    if (now - kart.inputWindowStart > 1000) {
      kart.inputWindowStart = now;
      kart.inputWindowCount = 0;
    }
    kart.inputWindowCount++;
    if (kart.inputWindowCount > 45) return; // limite anti-flood

    const sequence = Number(data.sequence) || 0;
    if (sequence && sequence <= kart.lastSequence) return;
    kart.lastSequence = sequence || kart.lastSequence;

    kart.input.forward = data.forward === true;
    kart.input.brake = data.brake === true;
    const rawSteer = Number(data.steer);
    kart.input.steer = Number.isFinite(rawSteer) ? Math.max(-1, Math.min(1, rawSteer)) : 0;
  }

  private handleUseItem(client: Client): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart || !kart.item || this.state.phase !== "racing" || kart.finished) return;
    const item = kart.item;
    kart.item = null;
    kart.itemsUsed++;
    kart.usedItems.add(item);
    const now = this.clock.currentTime;

    switch (item) {
      case "turbo":
        kart.boostUntil = Math.max(kart.boostUntil, now + KART.boostDurationMs);
        break;
      case "rocket":
        kart.boostUntil = Math.max(kart.boostUntil, now + KART.rocketDurationMs);
        kart.speed = Math.max(kart.speed, KART.maxSpeed * 0.6);
        break;
      case "shield":
        kart.shieldUntil = Math.max(kart.shieldUntil, now + KART.shieldDurationMs);
        break;
      case "magnet":
        kart.magnetUntil = Math.max(kart.magnetUntil, now + KART.magnetDurationMs);
        break;
      case "star":
        kart.score += 30;
        kart.starUntil = now + 2500;
        break;
    }

    this.broadcast("item:used", {
      playerId: kart.sessionId,
      nickname: kart.nickname,
      item,
    });
  }

  private handleReady(client: Client, payload: unknown): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart) return;
    if (this.state.phase !== "waiting" && this.state.phase !== "countdown") return;
    const ready = (payload as { ready?: boolean })?.ready !== false;
    kart.ready = ready;
    const player = this.state.players.get(client.sessionId);
    if (player) player.ready = ready;
  }

  private handleSelect(client: Client, payload: unknown): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart) return;
    if (this.state.phase !== "waiting" && this.state.phase !== "countdown") return;
    const data = payload as Record<string, unknown>;
    const character = String(data?.character ?? "");
    const vehicle = String(data?.vehicle ?? "");
    if (["lion", "panda", "rabbit", "fox", "dino", "cat"].includes(character)) {
      kart.character = character as CharacterId;
    }
    if (["sport", "buggy", "turbo", "future"].includes(vehicle)) {
      kart.vehicle = vehicle as VehicleId;
    }
    const player = this.state.players.get(client.sessionId);
    if (player) {
      player.character = kart.character;
      player.vehicle = kart.vehicle;
    }
  }

  private handleChallengeAnswer(client: Client, payload: unknown): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart || !this.activeChallenge || this.state.phase !== "racing") return;
    if (this.activeChallenge.answered.has(client.sessionId)) return;
    const index = Number((payload as { answer?: number })?.answer);
    if (!Number.isInteger(index) || index < 0 || index > 3) return;

    this.activeChallenge.answered.add(client.sessionId);
    const correct = index === this.activeChallenge.correctAnswer;
    if (correct) {
      kart.score += CHALLENGE_SCORE;
      kart.challengesCorrect++;
      kart.boostUntil = Math.max(kart.boostUntil, this.clock.currentTime + 1800);
    }
    client.send("challenge:result", {
      correct,
      correctIndex: correct ? index : -1,
      scoreGained: correct ? CHALLENGE_SCORE : 0,
    });

    if (this.activeChallenge.answered.size >= this.karts.size) {
      this.finishChallenge();
    }
  }

  private handleRespawnRequest(client: Client): void {
    const kart = this.karts.get(client.sessionId);
    if (!kart || this.state.phase !== "racing" || kart.finished) return;
    if (this.clock.currentTime < kart.respawnCooldownUntil) return;
    this.respawnKart(kart);
    kart.respawnCooldownUntil = this.clock.currentTime + 3000;
  }

  /* ------------------------------------------------------------------ */
  /* Loop de simulação                                                  */
  /* ------------------------------------------------------------------ */

  private update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    const now = this.clock.currentTime;

    if (this.state.phase === "countdown") {
      const remaining = Math.max(0, Math.ceil((this.countdownEndsAt - now) / 1000));
      this.state.countdown = remaining;
      if (remaining !== this.lastCountdownValue) {
        this.lastCountdownValue = remaining;
        this.broadcast("race:countdown", { seconds: remaining });
      }
      if (remaining <= 0) this.startRaceNow();
      return;
    }

    if (this.state.phase !== "racing") return;

    this.state.raceTime += dt;

    this.updateEvent(now);
    this.updateChallenge(now);
    this.updateWorldRespawns(now);

    for (const kart of this.karts.values()) {
      if (!kart.connected) continue;
      if (kart.finished) {
        kart.speed = Math.max(0, kart.speed - 22 * dt);
        kart.x += Math.sin(kart.heading) * kart.speed * dt;
        kart.z += Math.cos(kart.heading) * kart.speed * dt;
        continue;
      }
      this.updateKart(kart, dt, now);
    }

    this.resolveCollisions();
    this.updateRanking();

    // Efeitos globais (chuva de estrelas / moedas)
    if (this.activeEvent?.id === "chuva_estrelas" && now - this.lastStarScoreAt > 1500) {
      this.lastStarScoreAt = now;
      for (const kart of this.karts.values()) {
        if (kart.connected && !kart.finished) kart.score += 3;
      }
    }
    if (this.activeEvent?.id === "chuva_moedas" && now - this.lastCoinRainAt > 2000) {
      this.lastCoinRainAt = now;
      for (const kart of this.karts.values()) {
        if (kart.connected && !kart.finished) {
          kart.coins++;
          kart.score += COIN_SCORE;
        }
      }
      this.respawnAllCoins();
    }

    if (this.state.raceTime >= this.state.maxRaceSeconds) {
      this.finishRace("tempo");
      return;
    }

    const allFinished =
      this.karts.size > 0 &&
      Array.from(this.karts.values()).every((k) => k.connected && k.finished);
    if (allFinished) {
      this.clock.setTimeout(() => {
        if (this.state.phase === "racing") this.finishRace("todos");
      }, 1500);
    }

    this.updateEffectTimers(now);
    this.syncPlayers();
  }

  private updateKart(kart: Kart, dt: number, now: number): void {
    const boostActive = now < kart.boostUntil;
    const superEvent = this.activeEvent?.id === "superaceleracao";
    const slippery = this.activeEvent?.id === "pista_escorregadia";

    let maxSpeed = KART.maxSpeed * (boostActive ? (kart.usedItems.has("rocket") ? KART.rocketMultiplier : KART.boostMultiplier) : 1);
    if (superEvent) maxSpeed *= 1.25;
    let acceleration = KART.acceleration * (boostActive ? 1.8 : 1);

    const pos = this.trackPosition(kart);
    const offRoad = Math.abs(pos.lateral) > pos.width / 2 + 1;
    if (offRoad) {
      kart.offRoadTime += dt;
      maxSpeed = Math.min(maxSpeed, KART.offRoadMaxSpeed);
      if (kart.speed > KART.offRoadMaxSpeed) {
        kart.speed = Math.max(KART.offRoadMaxSpeed, kart.speed - KART.offRoadDrag * dt);
      }
      // Assistência suave: longe da pista e sem comando de direção, o kart
      // reaponta para o sentido da pista. Ajuda as crianças a voltarem ao traçado.
      if (Math.abs(kart.input.steer) < 0.05 && kart.speed > 1) {
        const targetHeading = TRACK_SAMPLES[pos.index].heading;
        let diff = targetHeading - kart.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        kart.heading += clamp(diff, -1, 1) * dt * 1.15;
      }
    } else {
      kart.offRoadTime = 0;
    }

    const { forward, brake, steer } = kart.input;

    if (forward) {
      kart.speed = Math.min(maxSpeed, kart.speed + acceleration * dt);
    } else if (brake) {
      kart.speed = Math.max(KART.reverseSpeed, kart.speed - KART.brakePower * dt);
    } else {
      const sign = Math.sign(kart.speed);
      if (Math.abs(kart.speed) < KART.coastDrag * dt) kart.speed = 0;
      else kart.speed -= sign * KART.coastDrag * dt;
    }

    kart.speed = clamp(kart.speed, KART.reverseSpeed, maxSpeed);

    const speedRatio = clamp(Math.abs(kart.speed) / 14, 0.25, 1);
    const grip = slippery ? 0.52 : 1;
    const direction = kart.speed < 0 ? -1 : 1;
    const steerPower = KART.steerRate * KART.steerSpeedFactor * speedRatio * grip * direction;
    kart.heading += steer * steerPower * dt;

    kart.x += Math.sin(kart.heading) * kart.speed * dt;
    kart.z += Math.cos(kart.heading) * kart.speed * dt;

    // Fora dos limites do mundo ou muito tempo fora da pista: resgata o kart.
    if (kart.offRoadTime > 4 || Math.abs(kart.x) > 400 || Math.abs(kart.z) > 400) {
      this.respawnKart(kart);
      return;
    }

    this.updateTrackProgress(kart, pos.index, pos.s, pos.lateral);

    this.collectCoins(kart, now);
    this.collectItemBoxes(kart, now);
    this.checkBoostPads(kart, now);
  }

  private trackPosition(kart: Kart): { index: number; s: number; lateral: number; width: number } {
    const result = this.trackCache(kart);
    return { ...result, width: TRACK_SAMPLES[result.index].width };
  }

  private trackCache(kart: Kart): { index: number; s: number; lateral: number } {
    const index = nearestTrackIndex(kart.x, kart.z, kart.lastIndex);
    const sample = TRACK_SAMPLES[index];
    const dx = kart.x - sample.x;
    const dz = kart.z - sample.z;
    const along = dx * sample.tangentX + dz * sample.tangentZ;
    const lateral = dx * sample.normalX + dz * sample.normalZ;
    const s = (sample.s + along + TRACK_LENGTH) % TRACK_LENGTH;
    return { index, s, lateral };
  }

  private updateTrackProgress(kart: Kart, index: number, s: number, _lateral: number): void {
    const prevS = kart.lastS;
    const slot = Math.floor((index / TRACK_SAMPLES_COUNT) * CHECKPOINT_COUNT);
    kart.checkpointMask |= 1 << slot;
    kart.checkpointCount = popcount(kart.checkpointMask);

    let lapCompleted = false;
    if (prevS > TRACK_LENGTH * 0.7 && s < TRACK_LENGTH * 0.3) {
      lapCompleted = true;
    } else if (prevS < TRACK_LENGTH * 0.3 && s > TRACK_LENGTH * 0.7) {
      kart.lap = Math.max(0, kart.lap - 1);
      kart.checkpointMask = 0;
      kart.checkpointCount = 0;
    }

    kart.lastS = s;
    kart.lastIndex = index;

    if (lapCompleted) {
      if (kart.checkpointCount >= 5) {
        kart.lap++;
        kart.checkpointMask = 0;
        kart.checkpointCount = 0;
        if (kart.lap >= this.state.laps) {
          this.finishKart(kart);
        }
      } else {
        kart.checkpointMask = 0;
        kart.checkpointCount = 0;
      }
    }

    kart.progress = kart.lap * TRACK_LENGTH + s;
  }

  private finishKart(kart: Kart): void {
    if (kart.finished) return;
    const finishedCount = Array.from(this.karts.values()).filter((k) => k.finished).length;
    kart.finished = true;
    kart.finishTime = this.state.raceTime * 1000;
    kart.finishPlace = finishedCount + 1;
    kart.speed = 0;
    const player = this.state.players.get(kart.sessionId);
    if (player) {
      player.finished = true;
      player.finishTime = kart.finishTime;
    }
    this.broadcast("race:finish", {
      playerId: kart.sessionId,
      nickname: kart.nickname,
      place: kart.finishPlace,
      finishTime: kart.finishTime,
      timeLabel: formatTime(kart.finishTime),
    });
  }

  private respawnKart(kart: Kart): void {
    const sample = trackPointAtDistance(kart.lastS);
    kart.x = sample.x;
    kart.z = sample.z;
    kart.heading = sample.heading;
    kart.speed = 0;
    kart.offRoadTime = 0;
    kart.lastIndex = sample.index;
    kart.lastS = sample.s;
    kart.input.forward = false;
    kart.input.brake = false;
    kart.input.steer = 0;
  }

  private collectCoins(kart: Kart, now: number): void {
    const magnet = now < kart.magnetUntil;
    const radius = magnet ? KART.magnetRadius : KART.coinRadius;
    const radiusSq = radius * radius;
    for (let i = 0; i < COINS.length; i++) {
      if (!this.coinActive[i]) continue;
      const coin = COINS[i];
      const dx = kart.x - coin.x;
      const dz = kart.z - coin.z;
      if (dx * dx + dz * dz <= radiusSq) {
        this.coinActive[i] = 0;
        this.coinRespawnAt[i] = now + (this.activeEvent?.id === "chuva_moedas" ? 2500 : COIN_RESPAWN_MS);
        kart.coins++;
        kart.score += COIN_SCORE;
        this.broadcast("coin:collected", { id: coin.id, playerId: kart.sessionId, nickname: kart.nickname });
      }
    }
  }

  private collectItemBoxes(kart: Kart, now: number): void {
    for (let i = 0; i < ITEM_BOXES.length; i++) {
      if (now < this.boxReadyAt[i]) continue;
      const box = ITEM_BOXES[i];
      const dx = kart.x - box.x;
      const dz = kart.z - box.z;
      if (dx * dx + dz * dz <= KART.itemBoxRadius * KART.itemBoxRadius) {
        this.boxReadyAt[i] = now + ITEM_BOX_COOLDOWN_MS;
        if (!kart.item) {
          kart.item = pickRandomItem();
          this.broadcast("item:collected", {
            playerId: kart.sessionId,
            nickname: kart.nickname,
            item: kart.item,
            boxId: box.id,
          });
        }
        this.broadcast("itemBox:cooldown", { id: box.id, ms: ITEM_BOX_COOLDOWN_MS });
      }
    }
  }

  private checkBoostPads(kart: Kart, now: number): void {
    for (let i = 0; i < BOOST_PADS.length; i++) {
      if (now - kart.lastPadUse[i] < 2500) continue;
      const pad = BOOST_PADS[i];
      const dx = kart.x - pad.x;
      const dz = kart.z - pad.z;
      if (dx * dx + dz * dz <= KART.boostPadRadius * KART.boostPadRadius) {
        kart.lastPadUse[i] = now;
        kart.boostUntil = Math.max(kart.boostUntil, now + KART.boostPadDurationMs);
        kart.speed = Math.min(KART.maxSpeed * KART.boostMultiplier, kart.speed + 6);
        this.broadcast("boostPad:used", { id: pad.id, playerId: kart.sessionId });
      }
    }
  }

  private resolveCollisions(): void {
    const list = Array.from(this.karts.values()).filter((k) => k.connected && !k.finished);
    const minDist = KART.collisionRadius * 2;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dz);
        if (dist > minDist || dist === 0) continue;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const now = this.clock.currentTime;
        const aShield = now < a.shieldUntil;
        const bShield = now < b.shieldUntil;
        if (aShield && !bShield) {
          b.speed *= 0.55;
          a.speed *= 0.97;
        } else if (bShield && !aShield) {
          a.speed *= 0.55;
          b.speed *= 0.97;
        } else {
          a.speed *= 0.9;
          b.speed *= 0.9;
        }
        if (Math.abs(a.speed - b.speed) > 20) {
          this.broadcast("race:collision", {
            a: a.sessionId,
            b: b.sessionId,
            x: (a.x + b.x) / 2,
            z: (a.z + b.z) / 2,
          });
        }
      }
    }
  }

  private updateRanking(): void {
    const ranked = Array.from(this.karts.values())
      .filter((k) => k.connected)
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      });
    ranked.forEach((kart, index) => {
      kart.place = index + 1;
      const player = this.state.players.get(kart.sessionId);
      if (player) player.place = index + 1;
    });
  }

  private updateEffectTimers(now: number): void {
    for (const kart of this.karts.values()) {
      const player = this.state.players.get(kart.sessionId);
      if (!player) continue;
      player.boost = Math.max(0, (kart.boostUntil - now) / 1000);
      player.shield = Math.max(0, (kart.shieldUntil - now) / 1000);
      player.magnet = Math.max(0, (kart.magnetUntil - now) / 1000);
      player.star = Math.max(0, (kart.starUntil - now) / 1000);
      player.item = kart.item || "";
    }
  }

  private syncPlayers(): void {
    for (const [id, kart] of this.karts) {
      const player = this.state.players.get(id);
      if (!player) continue;
      player.nickname = kart.nickname;
      player.character = kart.character;
      player.vehicle = kart.vehicle;
      player.x = kart.x;
      player.z = kart.z;
      player.heading = kart.heading;
      player.speed = kart.speed;
      player.lap = kart.lap;
      player.place = kart.place;
      player.progress = kart.progress;
      player.finished = kart.finished;
      player.finishTime = kart.finishTime || 0;
      player.score = kart.score;
      player.coins = kart.coins;
      player.item = kart.item || "";
      player.challengesCorrect = kart.challengesCorrect;
      player.itemsUsed = kart.itemsUsed;
      player.connected = kart.connected;
      player.ready = kart.ready;
      if (kart.finished) player.finishTime = kart.finishTime;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Corrida                                                             */
  /* ------------------------------------------------------------------ */

  private beginRace(): void {
    this.resetWorld();
    this.resetKarts();
    this.state.phase = "countdown";
    this.state.raceTime = 0;
    this.state.countdown = COUNTDOWN_SECONDS;
    this.lastCountdownValue = -1;
    this.countdownEndsAt = this.clock.currentTime + COUNTDOWN_SECONDS * 1000;
    this.activeChallenge = null;
    this.activeEvent = null;
    this.state.challengeJson = "";
    this.state.challengeRemaining = 0;
    this.state.activeEvent = "";
    this.state.eventRemaining = 0;
    this.broadcast("race:countdown", { seconds: COUNTDOWN_SECONDS });
    this.broadcast("world:sync", this.worldSyncPayload());
    console.log(`[sala ${this.config.code}] contagem regressiva iniciada`);
  }

  private startRaceNow(): void {
    this.state.phase = "racing";
    this.state.countdown = 0;
    this.state.raceTime = 0;
    this.nextChallengeAt = this.clock.currentTime + 12000;
    this.nextEventAt = this.clock.currentTime + 22000;
    this.broadcast("race:start", { startedAt: Date.now() });
    console.log(`[sala ${this.config.code}] corrida iniciada`);
  }

  private resetKarts(): void {
    const slots = gridStartPositions(this.karts.size);
    let index = 0;
    for (const kart of this.karts.values()) {
      const slot = slots[index++] ?? slots[0];
      kart.x = slot.x;
      kart.z = slot.z;
      kart.heading = slot.heading;
      kart.speed = 0;
      kart.lap = 0;
      kart.lastS = 0;
      kart.lastIndex = 0;
      kart.checkpointMask = 0;
      kart.checkpointCount = 0;
      kart.progress = 0;
      kart.finished = false;
      kart.finishTime = 0;
      kart.finishPlace = 0;
      kart.score = 0;
      kart.coins = 0;
      kart.challengesCorrect = 0;
      kart.itemsUsed = 0;
      kart.usedItems.clear();
      kart.item = null;
      kart.boostUntil = 0;
      kart.shieldUntil = 0;
      kart.magnetUntil = 0;
      kart.starUntil = 0;
      kart.ready = false;
      kart.offRoadTime = 0;
      kart.achievements = [];
      kart.lastPadUse = BOOST_PADS.map(() => 0);
      kart.input = { forward: false, brake: false, steer: 0, sequence: kart.input.sequence };
      const player = this.state.players.get(kart.sessionId);
      if (player) {
        player.x = kart.x;
        player.z = kart.z;
        player.heading = kart.heading;
        player.speed = 0;
        player.lap = 0;
        player.place = 0;
        player.progress = 0;
        player.finished = false;
        player.finishTime = 0;
        player.score = 0;
        player.coins = 0;
        player.item = "";
        player.boost = 0;
        player.shield = 0;
        player.magnet = 0;
        player.star = 0;
        player.ready = false;
        player.challengesCorrect = 0;
        player.itemsUsed = 0;
      }
    }
  }

  private finishRace(reason: string): void {
    if (this.state.phase === "finished") return;
    this.state.phase = "finished";
    this.state.challengeJson = "";
    this.state.challengeRemaining = 0;
    this.state.activeEvent = "";
    this.state.eventRemaining = 0;
    this.activeChallenge = null;
    this.activeEvent = null;

    const ranked = Array.from(this.karts.values())
      .filter((k) => k.connected || k.finished)
      .sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      });

    const maxCoins = Math.max(0, ...ranked.map((k) => k.coins));
    const maxCorrect = Math.max(0, ...ranked.map((k) => k.challengesCorrect));

    const results: RaceResult[] = ranked.map((kart, index) => {
      const place = index + 1;
      const placementBonus = SCORE_TABLE[Math.min(place - 1, SCORE_TABLE.length - 1)] ?? 4;
      kart.score += placementBonus;
      const achievements: string[] = [];
      if (place === 1) achievements.push("🏆 Campeão da Corrida");
      if (place <= 3) achievements.push("🥇 Pódio");
      if (maxCoins > 0 && kart.coins === maxCoins) achievements.push("🪙 Colecionador de Moedas");
      if (maxCorrect > 0 && kart.challengesCorrect === maxCorrect) achievements.push("🧠 Cérebro Turbo");
      if (kart.usedItems.has("rocket")) achievements.push("🚀 Foguete Humano");
      if (kart.usedItems.has("shield")) achievements.push("🛡️ Inabalável");
      if (!kart.finished) achievements.push("💪 Na Pista");
      kart.achievements = Array.from(new Set(achievements));

      const player = this.state.players.get(kart.sessionId);
      if (player) {
        player.score = kart.score;
        player.place = place;
        player.finished = kart.finished;
        if (kart.finished) player.finishTime = kart.finishTime;
      }

      return {
        playerId: kart.sessionId,
        nickname: kart.nickname,
        character: kart.character,
        vehicle: kart.vehicle,
        position: place,
        score: kart.score,
        coins: kart.coins,
        finishTime: kart.finished ? kart.finishTime : 0,
        completed: kart.finished,
        achievements: kart.achievements,
      };
    });

    this.broadcast("race:end", {
      results,
      reason,
      roomCode: this.config.code,
      roomName: this.config.name,
      finishedAt: Date.now(),
    });

    addMatchHistory({
      id: `${this.config.code}-${Date.now()}`,
      roomCode: this.config.code,
      roomName: this.config.name,
      trackId: this.config.trackId,
      laps: this.state.laps,
      startedAt: Date.now() - this.state.raceTime * 1000,
      finishedAt: Date.now(),
      results,
    });

    console.log(`[sala ${this.config.code}] corrida encerrada (${reason})`);
  }

  /* ------------------------------------------------------------------ */
  /* Itens, eventos e desafios                                           */
  /* ------------------------------------------------------------------ */

  private updateEvent(now: number): void {
    if (this.activeEvent) {
      if (now >= this.activeEvent.endsAt) {
        this.broadcast("event:ended", { event: this.activeEvent.id });
        this.activeEvent = null;
        this.state.activeEvent = "";
        this.state.eventRemaining = 0;
      } else {
        this.state.eventRemaining = Math.max(0, (this.activeEvent.endsAt - now) / 1000);
      }
      return;
    }

    if (now < this.nextEventAt) return;
    this.nextEventAt = now + SPECIAL_EVENT_INTERVAL_MS;
    const options = SPECIAL_EVENTS.filter((e) => e.id !== "desafio_relampago" || this.state.challengesEnabled);
    const meta = options[Math.floor(Math.random() * options.length)];
    this.activeEvent = { id: meta.id, endsAt: now + meta.durationMs };
    this.state.activeEvent = meta.id;
    this.state.eventRemaining = meta.durationMs / 1000;
    this.lastStarScoreAt = now;
    this.lastCoinRainAt = now;
    this.broadcast("event:started", {
      event: meta.id,
      name: meta.name,
      emoji: meta.emoji,
      description: meta.description,
      durationMs: meta.durationMs,
    });

    if (meta.id === "portal_surpresa") {
      for (const kart of this.karts.values()) {
        if (!kart.connected || kart.finished) continue;
        const forwardS = (kart.lastS + 18) % TRACK_LENGTH;
        const sample = trackPointAtDistance(forwardS);
        kart.x = sample.x;
        kart.z = sample.z;
        kart.heading = sample.heading;
        kart.lastIndex = sample.index;
        kart.lastS = sample.s;
        kart.progress = kart.lap * TRACK_LENGTH + sample.s;
        kart.speed = Math.min(KART.maxSpeed, kart.speed + 8);
      }
      this.broadcast("event:portal", {});
    }

    if (meta.id === "desafio_relampago") {
      this.startChallenge(true);
    }
  }

  private updateChallenge(now: number): void {
    if (!this.state.challengesEnabled) return;
    if (this.activeChallenge) {
      if (now >= this.activeChallenge.endsAt) {
        this.finishChallenge();
      } else {
        this.state.challengeRemaining = Math.max(0, (this.activeChallenge.endsAt - now) / 1000);
      }
      return;
    }
    if (now >= this.nextChallengeAt) this.startChallenge();
  }

  private startChallenge(forced = false): void {
    if (this.activeChallenge || this.state.phase !== "racing") return;
    if (!this.state.challengesEnabled && !forced) return;
    const question = pickRandomQuestion(this.state.difficulty);
    if (!question) return;
    const now = this.clock.currentTime;
    this.activeChallenge = {
      id: question.id,
      correctAnswer: question.correctAnswer,
      endsAt: now + CHALLENGE_DURATION_MS,
      answered: new Set(),
      alternatives: question.alternatives,
      question: question.question,
      category: question.category,
    };
    this.nextChallengeAt = now + CHALLENGE_INTERVAL_MS;
    this.state.challengeJson = JSON.stringify({
      id: question.id,
      category: question.category,
      question: question.question,
      alternatives: question.alternatives,
      durationMs: CHALLENGE_DURATION_MS,
    });
    this.state.challengeRemaining = CHALLENGE_DURATION_MS / 1000;
    this.broadcast("challenge:started", {
      id: question.id,
      category: question.category,
      question: question.question,
      alternatives: question.alternatives,
      durationMs: CHALLENGE_DURATION_MS,
    });
  }

  private finishChallenge(): void {
    if (!this.activeChallenge) return;
    const { id, correctAnswer } = this.activeChallenge;
    this.activeChallenge = null;
    this.state.challengeJson = "";
    this.state.challengeRemaining = 0;
    this.broadcast("challenge:ended", { id, correctIndex: correctAnswer });
  }

  private resetWorld(): void {
    this.coinActive = new Uint8Array(COINS.length);
    this.coinRespawnAt = new Float64Array(COINS.length);
    this.coinActive.fill(1);
    this.boxReadyAt = new Float64Array(ITEM_BOXES.length);
  }

  private updateWorldRespawns(now: number): void {
    for (let i = 0; i < COINS.length; i++) {
      if (!this.coinActive[i] && now >= this.coinRespawnAt[i]) {
        this.coinActive[i] = 1;
        this.coinRespawnAt[i] = 0;
        this.broadcast("coin:respawned", { id: COINS[i].id });
      }
    }
    for (let i = 0; i < ITEM_BOXES.length; i++) {
      if (this.boxReadyAt[i] > 0 && now >= this.boxReadyAt[i]) {
        this.boxReadyAt[i] = 0;
        this.broadcast("itemBox:ready", { id: ITEM_BOXES[i].id });
      }
    }
  }

  private respawnAllCoins(): void {
    this.coinActive.fill(1);
    this.coinRespawnAt.fill(0);
    this.broadcast("world:coins", { coins: COINS.map((c) => c.id) });
  }

  private worldSyncPayload(): Record<string, unknown> {
    const now = this.clock.currentTime;
    return {
      coins: COINS.map((c, i) => (this.coinActive[i] ? c.id : -1)).filter((id) => id >= 0),
      boxes: ITEM_BOXES.map((b, i) => (now >= this.boxReadyAt[i] ? b.id : -1)).filter((id) => id >= 0),
      config: this.config,
      coinsCatalog: COINS,
      boxesCatalog: ITEM_BOXES,
      boostPadsCatalog: BOOST_PADS,
    };
  }

  private removeKart(sessionId: string): void {
    const kart = this.karts.get(sessionId);
    this.karts.delete(sessionId);
    this.state.players.delete(sessionId);
    if (kart) {
      this.broadcast("room:player_left", { nickname: kart.nickname, id: sessionId, temporary: false });
    }
    this.updateRanking();
    if (this.karts.size === 0) {
      // Deixa a sala disponível para uma nova partida por alguns instantes.
      this.state.phase = "waiting";
    }
    if (this.karts.size === 0 && this.spectators.size === 0) {
      this.scheduleEmptyCleanup();
    }
  }

  private scheduleEmptyCleanup(seconds = 60): void {
    const token = ++this.cleanupToken;
    this.clock.setTimeout(() => {
      if (token !== this.cleanupToken) return;
      if (this.karts.size === 0 && this.spectators.size === 0) {
        console.log(`[sala ${this.config.code}] vazia por ${seconds}s, encerrando`);
        this.disconnect();
      }
    }, seconds * 1000);
  }
}
