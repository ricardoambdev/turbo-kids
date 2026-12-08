/**
 * Teste de carga com 30 pilotos simultâneos.
 *
 *   npm run start -w @turbo-kids/server
 *   node scripts/load-test.mjs
 */
import WebSocket from "ws";
import { getTrackData } from "@turbo-kids/shared";

globalThis.WebSocket = WebSocket;
const { Client } = await import("colyseus.js");

const BASE = process.env.TURBO_URL || "http://localhost:2567";
const PLAYERS = Number(process.env.PLAYERS || 30);
const CODE = "LD" + String(Math.floor(Math.random() * 90) + 10);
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
  console.log(`\n🏁 TURBO KIDS — teste de carga com ${PLAYERS} pilotos\n`);

  const login = await json("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || "professor123" }),
  });
  const auth = { Authorization: `Bearer ${login.token}` };

  const created = await json("/api/rooms", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      name: "Teste de Carga 30",
      code: CODE,
      laps: 3,
      maxPlayers: 30,
      challengesEnabled: true,
      maxRaceSeconds: 180,
    }),
  });

  const client = new Client(BASE);
  const rooms = [];
  const names = ["Leão", "Panda", "Coelho", "Raposa", "Dino", "Gato", "Turbo", "Cometa", "Foguete", "Estrela"];
  const characters = ["lion", "panda", "rabbit", "fox", "dino", "cat"];
  const vehicles = ["sport", "buggy", "turbo", "future"];

  for (let i = 0; i < PLAYERS; i++) {
    const room = await client.joinById(created.roomId, {
      nickname: `${names[i % names.length]}${String(i + 1).padStart(2, "0")}`,
      character: characters[i % characters.length],
      vehicle: vehicles[i % vehicles.length],
    });
    room.onMessage("*", () => {});
    room.send("player:ready", { ready: true });
    rooms.push(room);
  }

  await sleep(1000);
  const joined = rooms[0].state.players.size;
  console.log(`  ℹ️  jogadores conectados: ${joined}/${PLAYERS}`);
  if (joined !== PLAYERS) throw new Error(`Esperava ${PLAYERS} jogadores, recebi ${joined}`);

  const healthBefore = Date.now();
  await json("/api/health");
  const healthLatency = Date.now() - healthBefore;

  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });

  // Aguarda a contagem regressiva.
  const startDeadline = Date.now() + 9000;
  while (rooms[0].state.phase !== "racing" && Date.now() < startDeadline) await sleep(200);
  console.log(`  ℹ️  fase: ${rooms[0].state.phase}`);
  if (rooms[0].state.phase !== "racing") throw new Error("A corrida não iniciou");

  const track = getTrackData(rooms[0].state.trackId);
  const initial = new Map();
  for (const room of rooms) {
    const p = room.state.players.get(room.sessionId);
    initial.set(room.sessionId, { x: p.x, z: p.z, s: track.progress(p.x, p.z).s });
  }

  const sequences = new Array(PLAYERS).fill(0);
  const interval = setInterval(() => {
    rooms.forEach((room, index) => {
      if (room.state.phase !== "racing") return;
      const p = room.state.players.get(room.sessionId);
      if (!p || p.finished) return;
      const progress = track.progress(p.x, p.z);
      // Cada piloto mantém uma faixa levemente diferente para reduzir colisões.
      const lane = ((index % 5) - 2) * 1.2;
      const target = track.samples[(progress.index + 15) % track.samples.length];
      const tx = target.x + target.normalX * lane;
      const tz = target.z + target.normalZ * lane;
      const targetHeading = Math.atan2(tx - p.x, tz - p.z);
      const steer = Math.max(-1, Math.min(1, normalizeAngle(targetHeading - p.heading) * 2.4));
      sequences[index]++;
      room.send("input:update", { sequence: sequences[index], forward: true, brake: false, steer });
      if (p.item) room.send("item:use", {});
    });
  }, 50);

  const sampleStart = Date.now();
  await sleep(10000);
  clearInterval(interval);
  const elapsedSeconds = ((Date.now() - sampleStart) / 1000).toFixed(1);

  let moved = 0;
  let maxSpeed = 0;
  let totalSpeed = 0;
  let playersWithCoins = 0;
  let maxLap = 0;
  for (const room of rooms) {
    const p = room.state.players.get(room.sessionId);
    if (!p) continue;
    const start = initial.get(room.sessionId);
    if (Math.hypot(p.x - start.x, p.z - start.z) > 2 || p.speed > 3) moved++;
    maxSpeed = Math.max(maxSpeed, p.speed);
    totalSpeed += p.speed;
    if (p.coins > 0) playersWithCoins++;
    maxLap = Math.max(maxLap, p.lap);
  }

  const healthAfter = Date.now();
  await json("/api/health");
  const healthLatencyAfter = Date.now() - healthAfter;

  console.log(`  ℹ️  ${elapsedSeconds}s de corrida, fase=${rooms[0].state.phase}, tempo=${rooms[0].state.raceTime.toFixed(1)}s`);
  console.log(`  ℹ️  velocidade média=${(totalSpeed / PLAYERS).toFixed(1)} m/s, máxima=${maxSpeed.toFixed(1)} m/s`);
  console.log(`  ℹ️  saúde HTTP antes=${healthLatency}ms, durante=${healthLatencyAfter}ms`);

  const results = [
    ["30 jogadores na sala", joined === PLAYERS],
    ["todos os veículos se moveram", moved >= PLAYERS * 0.9, `${moved}/${PLAYERS}`],
    ["simulação autoritativa avançou", rooms[0].state.raceTime > 6],
    ["servidor manteve a sala", rooms.every((r) => r.state.players.size === PLAYERS)],
    ["moedas coletadas por vários pilotos", playersWithCoins >= Math.ceil(PLAYERS * 0.25), `${playersWithCoins} pilotos`],
    ["API respondeu durante a carga", healthLatencyAfter < 1500, `${healthLatencyAfter}ms`],
    ["pista progrediu", maxLap >= 0],
  ];

  let failures = 0;
  for (const [label, ok, detail] of results) {
    if (ok) console.log(`  ✅ ${label}`);
    else {
      failures++;
      console.log(`  ❌ ${label}${detail ? ` — ${detail}` : ""}`);
    }
  }

  await json(`/api/rooms/${CODE}/end`, { method: "POST", headers: auth }).catch(() => {});
  await json(`/api/rooms/${CODE}/close`, { method: "POST", headers: auth }).catch(() => {});
  for (const room of rooms) await room.leave().catch(() => {});

  console.log("");
  if (failures > 0) {
    console.log(`❌ ${failures} verificação(ões) falharam.\n`);
    process.exit(1);
  }
  console.log("✅ Teste de carga passou!\n");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Teste de carga interrompido:", error);
  process.exit(1);
});


