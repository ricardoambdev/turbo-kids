/**
 * Teste de campeonato e regra de prontidão.
 *
 *   npm run start -w @turbo-kids/server
 *   node scripts/championship-test.mjs
 */
import WebSocket from "ws";
import { TRACKS, getTrackInfo } from "@turbo-kids/shared";

globalThis.WebSocket = WebSocket;
const { Client } = await import("colyseus.js");

const BASE = process.env.TURBO_URL || "http://localhost:2567";
const CODE = "CH" + String(Math.floor(Math.random() * 90) + 10);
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

async function waitFor(room, predicate, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (predicate(room.state)) return true;
    await sleep(120);
  }
  return false;
}

function snapshot(room) {
  const players = [];
  room.state.players.forEach((p, id) => players.push({ id, ...JSON.parse(JSON.stringify(p)) }));
  return players;
}

async function main() {
  console.log("\n🏁 TURBO KIDS — teste de campeonato\n");

  const login = await json("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD || "professor123" }),
  });
  const auth = { Authorization: `Bearer ${login.token}` };
  const tracks = TRACKS.slice(0, 2);
  const created = await json("/api/rooms", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      name: "Campeonato Teste",
      code: CODE,
      mode: "championship",
      trackIds: tracks.map((track) => track.id),
      laps: 15,
      maxPlayers: 6,
      challengesEnabled: true,
      maxRaceSeconds: 600,
    }),
  });

  const client = new Client(BASE);
  const roomA = await client.joinById(created.roomId, { nickname: "ProntoA", character: "lion", vehicle: "sport" });
  const roomB = await client.joinById(created.roomId, { nickname: "ProntoB", character: "panda", vehicle: "buggy" });
  const roomC = await client.joinById(created.roomId, { nickname: "HallC", character: "cat", vehicle: "turbo" });
  for (const room of [roomA, roomB, roomC]) room.onMessage("*", () => {});

  let raceEnd = null;
  roomA.onMessage("race:end", (payload) => {
    raceEnd = payload;
  });

  roomA.send("player:ready", { ready: true });
  roomB.send("player:ready", { ready: true });
  await sleep(300);

  check("campeonato criado com 2 pistas", created.room.trackCount === 2, JSON.stringify(created.room));
  check("limite de 15 voltas aceito", created.room.laps === 15, `laps=${created.room.laps}`);

  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });
  check("corrida iniciada", await waitFor(roomA, (s) => s.phase === "racing"));
  let players = snapshot(roomA);
  check("apenas pilotos PRONTOS entram na pista", players.filter((p) => p.inRace).length === 2);
  const hallPlayer = players.find((p) => p.nickname === "HallC");
  check("jogador sem PRONTO permanece no hall", hallPlayer && hallPlayer.inRace === false);
  check("campeonato está na pista 1", roomA.state.trackName === getTrackInfo(tracks[0].id).name, roomA.state.trackName);

  roomC.send("player:ready", { ready: true });
  await sleep(300);
  const hallReady = snapshot(roomA).find((p) => p.nickname === "HallC");
  check("quem está no hall pode se preparar para a próxima", hallReady?.ready === true);

  await json(`/api/rooms/${CODE}/end`, { method: "POST", headers: auth });
  check("primeira corrida encerrada", await waitFor(roomA, (s) => s.phase === "finished"));
  await sleep(300);
  check("resultado de campeonato recebido", !!raceEnd?.championship?.enabled);
  check("rodada 1 de 2", raceEnd?.championship?.round === 1 && raceEnd?.championship?.totalRounds === 2);
  check("próxima pista informada", raceEnd?.championship?.nextTrackName === getTrackInfo(tracks[1].id).name);
  check("jogador do hall não aparece no resultado", !raceEnd?.results.some((r) => r.nickname === "HallC"));

  await json(`/api/rooms/${CODE}/next`, { method: "POST", headers: auth });
  check("próxima pista preparada", await waitFor(roomA, (s) => s.phase === "waiting" && s.trackName === getTrackInfo(tracks[1].id).name));
  players = snapshot(roomA);
  const a = players.find((p) => p.nickname === "ProntoA");
  const c = players.find((p) => p.nickname === "HallC");
  check("inscritos continuam no campeonato", a?.inChampionship === true);
  check("jogador do hall continua fora do campeonato", c?.inChampionship === false);
  check("pista mudou", roomA.state.trackId === tracks[1].id);

  // Ninguém clica em PRONTO novamente: o roster do campeonato deve continuar.
  await json(`/api/rooms/${CODE}/start`, { method: "POST", headers: auth });
  check("segunda corrida inicia", await waitFor(roomA, (s) => s.phase === "racing"));
  players = snapshot(roomA);
  check("inscritos correm sem novo PRONTO", players.filter((p) => p.inRace).length === 2);
  check("jogador do hall fica de fora", players.find((p) => p.nickname === "HallC")?.inRace === false);

  raceEnd = null;
  await json(`/api/rooms/${CODE}/end`, { method: "POST", headers: auth });
  await waitFor(roomA, (s) => s.phase === "finished");
  await sleep(300);
  check("campeonato final detectado", raceEnd?.championship?.isFinal === true, JSON.stringify(raceEnd?.championship));
  check("ranking acumulado do campeonato", (raceEnd?.championship?.standings.length ?? 0) === 2);

  await json(`/api/rooms/${CODE}/reset`, { method: "POST", headers: auth });
  await sleep(400);
  check("reset limpa o campeonato", roomA.state.championshipStarted === false && roomA.state.championshipComplete === false);
  check("volta para a primeira pista", roomA.state.trackId === tracks[0].id);

  await json(`/api/rooms/${CODE}/close`, { method: "POST", headers: auth });
  await roomA.leave();
  await roomB.leave();
  await roomC.leave();

  console.log("");
  if (failures) {
    console.log(`❌ ${failures} verificação(ões) falharam.\n`);
    process.exit(1);
  }
  console.log("✅ Teste de campeonato passou!\n");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Teste interrompido:", error);
  process.exit(1);
});
