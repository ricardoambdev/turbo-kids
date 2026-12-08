/**
 * Teste de reconexão: derruba a conexão WebSocket no meio da corrida e
 * reconecta usando o token de reconexão do Colyseus.
 *
 *   npm run start -w @turbo-kids/server
 *   node scripts/reconnect-test.mjs
 */
import WebSocket from "ws";

globalThis.WebSocket = WebSocket;
const { Client } = await import("colyseus.js");

const BASE = process.env.TURBO_URL || "http://localhost:2567";
const CODE = "RC" + String(Math.floor(Math.random() * 90) + 10);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failures = 0;

function check(label, ok, detail = "") {
  if (ok) console.log(`  ✅ ${label}`);
  else {
    failures++;
    console.log(`  ❌ ${label}${detail ? ` — ${detail}` : ""}`);
  }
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

async function main() {
  console.log("\n🏁 TURBO KIDS — teste de reconexão\n");
  const login = await json("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: "professor123" }),
  });
  const auth = { Authorization: `Bearer ${login.token}` };
  const created = await json("/api/rooms", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({ name: "Teste Reconexão", code: CODE, laps: 3, maxPlayers: 5, challengesEnabled: false }),
  });

  const client = new Client(BASE);
  const room = await client.joinById(created.roomId, { nickname: "Reconector", character: "cat", vehicle: "turbo" });
  room.onMessage("*", () => {});
  room.send("player:ready", { ready: true });
  await sleep(250);
  const oldSession = room.sessionId;
  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });

  const deadline = Date.now() + 9000;
  while (room.state.phase !== "racing" && Date.now() < deadline) await sleep(150);
  check("corrida iniciada", room.state.phase === "racing");

  room.send("input:update", { sequence: 1, forward: true, brake: false, steer: 0 });
  await sleep(1800);
  const before = room.state.players.get(oldSession);
  check("posição antes da queda", !!before && before.speed > 0, `speed=${before?.speed}`);

  const token = room.reconnectionToken;
  check("token de reconexão disponível", !!token);
  const transport = room.connection?.transport;
  const socket = transport?.ws;
  if (socket) socket.close();
  else if (socket === undefined) {
    // fallback: encerra a conexão via método interno
    room.connection?.close?.();
  }
  await sleep(2500);

  let reconnected = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      reconnected = await client.reconnect(token);
      break;
    } catch {
      await sleep(1000);
    }
  }
  check("reconexão concluída", !!reconnected);
  if (reconnected) {
    reconnected.onMessage("*", () => {});
    check("mesma sessão preservada", reconnected.sessionId === oldSession, `${reconnected.sessionId} vs ${oldSession}`);
    await sleep(500);
    const after = reconnected.state.players.get(oldSession);
    check("mesmo jogador na sala", reconnected.state.players.size === 1);
    check("estado de corrida preservado", reconnected.state.phase === "racing", reconnected.state.phase);
    check("posição preservada", !!after);
    await reconnected.leave();
  }

  await json(`/api/rooms/${CODE}/close`, { method: "POST", headers: auth }).catch(() => {});
  console.log("");
  if (failures) {
    console.log(`❌ ${failures} verificação(ões) falharam.\n`);
    process.exit(1);
  }
  console.log("✅ Teste de reconexão passou!\n");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Teste interrompido:", error);
  process.exit(1);
});

