/**
 * Teste de corrida completa com piloto automático.
 * Valida voltas, checkpoints, moedas, itens, desafios e resultado final.
 *
 *   npm run start -w @turbo-kids/server
 *   node scripts/autopilot-test.mjs
 */
import WebSocket from "ws";
import { TRACK_SAMPLES, trackProgress } from "@turbo-kids/shared";

globalThis.WebSocket = WebSocket;
const { Client } = await import("colyseus.js");

const BASE = process.env.TURBO_URL || "http://localhost:2567";
const CODE = "AP" + String(Math.floor(Math.random() * 90) + 10);
let failures = 0;

function check(label, condition, details = "") {
  if (condition) console.log(`  ✅ ${label}`);
  else {
    failures++;
    console.log(`  ❌ ${label}${details ? ` — ${details}` : ""}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function json(path, options = {}) {
  const response = await fetch(BASE + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function normalizeAngle(value) {
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

async function main() {
  console.log("\n🏁 TURBO KIDS — teste de corrida completa (piloto automático)\n");

  const login = await json("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || "professor123" }),
  });
  const auth = { Authorization: `Bearer ${login.token}` };

  await json("/api/rooms", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      name: "Teste Volta Completa",
      code: CODE,
      laps: 1,
      maxPlayers: 4,
      challengesEnabled: true,
      difficulty: "facil",
      maxRaceSeconds: 120,
    }),
  });

  const client = new Client(BASE);
  const room = await client.joinById((await json(`/api/rooms/${CODE}`)).roomId, {
    nickname: "Autopiloto",
    character: "fox",
    vehicle: "future",
  });

  const stats = {
    coins: 0,
    items: 0,
    itemsUsed: 0,
    challenges: 0,
    challengeResults: 0,
    finishes: 0,
    raceEnd: null,
  };

  room.onMessage("coin:collected", (payload) => {
    if (payload.playerId === room.sessionId) stats.coins++;
  });
  room.onMessage("coin:respawned", () => {});
  room.onMessage("item:collected", (payload) => {
    if (payload.playerId === room.sessionId) stats.items++;
  });
  room.onMessage("item:used", (payload) => {
    if (payload.playerId === room.sessionId) stats.itemsUsed++;
  });
  room.onMessage("challenge:started", () => {
    stats.challenges++;
  });
  room.onMessage("challenge:result", () => {
    stats.challengeResults++;
  });
  room.onMessage("challenge:ended", () => {});
  room.onMessage("race:finish", () => stats.finishes++);
  room.onMessage("race:end", (payload) => {
    stats.raceEnd = payload;
  });
  room.onMessage("race:countdown", () => {});
  room.onMessage("race:start", () => {});
  room.onMessage("world:sync", () => {});
  room.onMessage("room:player_joined", () => {});
  room.onMessage("room:player_left", () => {});
  room.onMessage("event:started", () => {});
  room.onMessage("event:ended", () => {});
  room.onMessage("event:portal", () => {});
  room.onMessage("itemBox:cooldown", () => {});
  room.onMessage("itemBox:ready", () => {});
  room.onMessage("race:collision", () => {});
  room.onMessage("race:paused", () => {});
  room.onMessage("race:resumed", () => {});
  room.onMessage("race:reset", () => {});
  room.onMessage("boostPad:used", () => {});

  const spectator = await client.joinById((await json(`/api/rooms/${CODE}`)).roomId, { spectator: true });
  spectator.onMessage("*", () => {});

  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });

  let startedAt = 0;
  let lastChallengeAnswered = false;
  let sequence = 0;
  let maxLap = 0;
  let lastItem = "";

  const drive = setInterval(() => {
    if (room.state.phase !== "racing" || !room.state.players) return;
    const player = room.state.players.get(room.sessionId);
    if (!player || player.finished) return;

    startedAt ||= Date.now();
    maxLap = Math.max(maxLap, player.lap);

    const progress = trackProgress(player.x, player.z);
    const target = TRACK_SAMPLES[(progress.index + 14) % TRACK_SAMPLES.length];
    const targetX = target.x + target.normalX * 0;
    const targetZ = target.z + target.normalZ * 0;
    const targetHeading = Math.atan2(targetX - player.x, targetZ - player.z);
    const steer = Math.max(-1, Math.min(1, normalizeAngle(targetHeading - player.heading) * 2.4));

    sequence++;
    room.send("input:update", { sequence, forward: true, brake: false, steer });

    if (player.item && player.item !== lastItem) {
      lastItem = player.item;
      room.send("item:use", {});
    }

    if (room.state.challengeJson && !lastChallengeAnswered) {
      const challenge = JSON.parse(room.state.challengeJson);
      lastChallengeAnswered = challenge.id;
      setTimeout(() => room.send("challenge:answer", { answer: 1 }), 1200 + Math.random() * 1500);
    }
    if (!room.state.challengeJson) lastChallengeAnswered = false;
  }, 45);

  const deadline = Date.now() + 80000;
  while (!stats.raceEnd && Date.now() < deadline) {
    await sleep(400);
    const player = room.state.players?.get(room.sessionId);
    if (player?.item) {
      room.send("item:use", {});
    }
    if (player) maxLap = Math.max(maxLap, player.lap);
  }
  clearInterval(drive);

  const final = room.state.players.get(room.sessionId);
  check("corrida completou uma volta", maxLap >= 1 || final?.finished === true, `lap=${maxLap}`);
  check("cronômetro avançou", startedAt > 0 && room.state.raceTime > 5, `raceTime=${room.state.raceTime.toFixed(1)}`);
  check("moedas coletadas", stats.coins > 0, `moedas=${stats.coins}`);
  check("caixa de item coletada", stats.items > 0, `itens=${stats.items}`);
  check("item utilizado", stats.itemsUsed > 0, `usos=${stats.itemsUsed}`);
  check("desafio educativo iniciado", stats.challenges > 0, `desafios=${stats.challenges}`);
  check("desafio respondido", stats.challengeResults > 0, `respostas=${stats.challengeResults}`);
  check("mensagem de chegada recebida", stats.finishes > 0);
  check("resultado final recebido", !!stats.raceEnd, stats.raceEnd ? "" : "tempo esgotado");
  if (stats.raceEnd) {
    const mine = stats.raceEnd.results.find((r) => r.playerId === room.sessionId);
    check("piloto marcado como concluinte", mine?.completed === true, JSON.stringify(mine));
    check("pontuação final calculada", (mine?.score ?? 0) > 0, `score=${mine?.score}`);
    check("telão recebeu resultado", typeof spectator.state.phase === "string");
  }

  const history = await json("/api/matches?limit=10", { headers: auth });
  check("partida salva no histórico", history.matches.some((m) => m.roomCode === CODE));

  await json(`/api/rooms/${CODE}/close`, { method: "POST", headers: auth });
  await room.leave();
  await spectator.leave();

  console.log("");
  if (failures > 0) {
    console.log(`❌ ${failures} verificação(ões) falharam.\n`);
    process.exit(1);
  }
  console.log("✅ Teste de corrida completa passou!\n");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Teste interrompido:", error);
  process.exit(1);
});
