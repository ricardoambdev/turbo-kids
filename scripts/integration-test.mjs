/**
 * Teste de integração do TURBO KIDS (servidor precisa estar rodando).
 *
 *   npm run start -w @turbo-kids/server   # em outro terminal
 *   node scripts/integration-test.mjs
 *
 * Cria uma sala, conecta dois pilotos, inicia a corrida, envia comandos,
 * pausa/retoma, encerra e confere o histórico. Não depende de navegador.
 */
import WebSocket from "ws";

// O WebSocket nativo do Node (undici) não é compatível com o binário do Colyseus.
// O colyseus.js captura o WebSocket global no momento do import, por isso o import dinâmico.
globalThis.WebSocket = WebSocket;
const { Client } = await import("colyseus.js");

const BASE = process.env.TURBO_URL || "http://localhost:2567";
const CODE = "IT" + String(Math.floor(Math.random() * 90) + 10);
let failures = 0;

function check(label, condition, details = "") {
  if (condition) {
    console.log(`  ✅ ${label}`);
  } else {
    failures++;
    console.log(`  ❌ ${label}${details ? ` — ${details}` : ""}`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function json(path, options = {}) {
  const response = await fetch(BASE + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}

function snapshot(room) {
  const players = [];
  room.state.players.forEach((p, id) => players.push({ id, ...JSON.parse(JSON.stringify(p)) }));
  return {
    phase: room.state.phase,
    raceTime: room.state.raceTime,
    countdown: room.state.countdown,
    players,
  };
}

async function waitFor(room, predicate, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (predicate(snapshot(room))) return true;
    await sleep(120);
  }
  return false;
}

async function main() {
  console.log("\n🏁 TURBO KIDS — teste de integração\n");

  const health = await json("/api/health");
  check("API de saúde responde", health.ok === true);
  check("versão informada", typeof health.version === "string");

  const login = await json("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || "professor123" }),
  });
  check("login do professor", typeof login.token === "string");
  const auth = { Authorization: `Bearer ${login.token}` };

  const created = await json("/api/rooms", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      name: "Teste Automático",
      code: CODE,
      laps: 1,
      maxPlayers: 8,
      challengesEnabled: true,
      difficulty: "facil",
      maxRaceSeconds: 90,
    }),
  });
  check("sala criada", created.code === CODE && !!created.roomId, JSON.stringify(created));
  console.log(`  ℹ️  código da sala: ${CODE}`);

  const client = new Client(BASE);
  const roomA = await client.joinById(created.roomId, { nickname: "TesteA", character: "lion", vehicle: "sport" });
  const roomB = await client.joinById(created.roomId, { nickname: "TesteB", character: "panda", vehicle: "buggy" });\n  roomA.onMessage("*", () => {});\n  roomB.onMessage("*", () => {});
  check("dois pilotos conectados", roomA.sessionId !== roomB.sessionId);

  await sleep(400);
  check("estado inicial aguardando", snapshot(roomA).phase === "waiting");
  check("dois jogadores no estado", snapshot(roomA).players.length === 2);

  roomA.send("player:ready", { ready: true });
  roomA.send("player:select", { character: "fox", vehicle: "future" });
  roomB.send("player:ready", { ready: true });
  await sleep(300);
  const readyState = snapshot(roomA);
  check("prontidão sincronizada", readyState.players.every((p) => p.ready));
  const fox = readyState.players.find((p) => p.nickname === "TesteA");
  check("seleção de personagem aplicada", fox.character === "fox" && fox.vehicle === "future");

  const spectator = await client.joinById(created.roomId, { spectator: true });\n  spectator.onMessage("*", () => {});
  await sleep(200);
  check("telão/expectador conectado", spectator.state.spectators === 1);

  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });
  const counting = await waitFor(roomA, (s) => s.phase === "countdown");
  check("contagem regressiva iniciada", counting);
  const racing = await waitFor(roomA, (s) => s.phase === "racing", 8000);
  check("corrida iniciada", racing);

  const before = snapshot(roomA);
  const startPos = new Map(before.players.map((p) => [p.nickname, { x: p.x, z: p.z }]));

  const interval = setInterval(() => {
    const sequence = Date.now() % 100000;
    roomA.send("input:update", { sequence, forward: true, brake: false, steer: 0 });
    roomB.send("input:update", { sequence: sequence + 1, forward: true, brake: false, steer: 0.6 });
  }, 45);

  await sleep(2800);
  clearInterval(interval);

  const after = snapshot(roomA);
  const movedA = after.players.find((p) => p.nickname === "TesteA");
  const movedB = after.players.find((p) => p.nickname === "TesteB");
  check("simulação avança o cronômetro", after.raceTime > 1.5, `raceTime=${after.raceTime}`);
  check("piloto A se moveu", movedA && startPos.get("TesteA") && Math.hypot(movedA.x - startPos.get("TesteA").x, movedA.z - startPos.get("TesteA").z) > 1);
  check("piloto B se moveu", movedB && startPos.get("TesteB") && Math.hypot(movedB.x - startPos.get("TesteB").x, movedB.z - startPos.get("TesteB").z) > 1);
  check("aceleração autoritativa", movedA.speed > 3, `speed=${movedA.speed}`);
  check("classificação calculada", after.players.every((p) => p.place >= 1));

  await json(`/api/rooms/${CODE}/pause`, { method: "POST", headers: auth });
  check("pausa aplicada", await waitFor(roomA, (s) => s.phase === "paused"));
  const pausedTime = snapshot(roomA).raceTime;
  await sleep(700);
  check("cronômetro congela na pausa", Math.abs(snapshot(roomA).raceTime - pausedTime) < 0.05);

  await json(`/api/rooms/${CODE}/resume`, { method: "POST", headers: auth });
  check("corrida retomada", await waitFor(roomA, (s) => s.phase === "racing"));

  await json(`/api/rooms/${CODE}/end`, { method: "POST", headers: auth });
  check("corrida encerrada", await waitFor(roomA, (s) => s.phase === "finished"));

  const history = await json("/api/matches?limit=5", { headers: auth });
  check("histórico registrado", history.matches.some((m) => m.roomCode === CODE));

  const details = await json(`/api/rooms/${CODE}`);
  check("sala consultável por código", details.room.code === CODE);

  await json(`/api/rooms/${CODE}/close`, { method: "POST", headers: auth });
  await roomA.leave();
  await roomB.leave();
  await spectator.leave();
  await sleep(300);

  console.log("");
  if (failures > 0) {
    console.log(`❌ ${failures} verificação(ões) falharam.\n`);
    process.exit(1);
  }
  console.log("✅ Todas as verificações passaram!\n");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Teste interrompido:", error);
  process.exit(1);
});


