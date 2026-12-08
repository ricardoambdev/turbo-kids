import http from "http";
import fs from "fs";
import path from "path";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { matchMaker, Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import {
  CHALLENGE_CATEGORIES,
  DEFAULT_LAPS,
  DEFAULT_MAX_RACE_SECONDS,
  MAX_LAPS,
  MAX_PLAYERS,
  TRACKS,
  sanitizeCode,
  type ChallengeQuestion,
  type RoomConfig,
  type RoomMode,
} from "@turbo-kids/shared";
import { RaceRoom } from "./RaceRoom";
import {
  countConnectedPlayers,
  getRoomEntry,
  listRoomEntries,
  roomCodeExists,
} from "./registry";
import {
  createQuestion,
  deleteQuestion,
  getDataPath,
  initStore,
  listMatchHistory,
  listQuestions,
  REPO_ROOT,
  updateQuestion,
} from "./store";
import { ADMIN_PASSWORD, isValidToken, login, logout } from "./auth";

const PORT = Number(process.env.PORT || 2567);
const HOST = process.env.HOST || "0.0.0.0";
const VERSION = "1.0.0";

initStore();

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "200kb" }));

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
  greet: true,
});
gameServer.define("race", RaceRoom);

/* ----------------------------- autenticação ----------------------------- */

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const token = bearer || String(req.headers["x-admin-token"] || "");
  if (!isValidToken(token)) {
    res.status(401).json({ error: "Acesso não autorizado. Faça login no painel." });
    return;
  }
  next();
}

/* --------------------------------- API --------------------------------- */

app.get("/api/health", (_req, res) => {
  const rooms = listRoomEntries();
  res.json({
    ok: true,
    version: VERSION,
    uptimeSeconds: Math.round(process.uptime()),
    rooms: rooms.length,
    players: countConnectedPlayers(),
    dataDir: getDataPath(),
    tracks: TRACKS,
    maxPlayers: MAX_PLAYERS,
    challengeCategories: CHALLENGE_CATEGORIES,
  });
});

app.post("/api/admin/login", (req, res) => {
  const token = login(req.body?.password);
  if (!token) {
    res.status(401).json({ error: "Senha incorreta." });
    return;
  }
  res.json({ token, passwordIsDefault: ADMIN_PASSWORD === "professor123" });
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  const header = req.headers.authorization || "";
  logout(header.startsWith("Bearer ") ? header.slice(7) : req.headers["x-admin-token"]);
  res.json({ ok: true });
});

/** Lista pública de salas (usada pelo jogador para entrar rapidamente). */
app.get("/api/rooms", (_req, res) => {
  const rooms = listRoomEntries().map((entry) => entry.room.getSummary());
  res.json({ rooms });
});

/** Entra rapidamente na sala com mais jogadores aguardando. */
app.get("/api/rooms/quick", (_req, res) => {
  const candidates = listRoomEntries()
    .map((entry) => entry.room.getSummary())
    .filter(
      (room) =>
        !room.locked &&
        room.phase === "waiting" &&
        room.players < room.maxPlayers,
    )
    .sort((a, b) => b.players - a.players);

  if (candidates.length === 0) {
    res.status(404).json({ error: "Nenhuma sala aberta. Peça o código ao professor." });
    return;
  }
  const room = candidates[0];
  res.json({ roomId: room.roomId, code: room.code, name: room.name });
});

/** Consulta pública de uma sala pelo código (jogador e telão). */
app.get("/api/rooms/:code", (req, res) => {
  const entry = getRoomEntry(String(req.params.code));
  if (!entry) {
    res.status(404).json({ error: "Sala não encontrada. Confira o código." });
    return;
  }
  res.json({
    roomId: entry.roomId,
    room: entry.room.getSummary(),
    players: entry.room.getDetailedPlayers(),
  });
});

app.post("/api/rooms", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    let code = sanitizeCode(body.code) || generateCode();
    if (roomCodeExists(code)) {
      if (body.code) {
        res.status(409).json({ error: `Já existe uma sala com o código ${code}.` });
        return;
      }
      code = generateCode();
    }

    const requestedTracks: string[] = Array.isArray(body.trackIds)
      ? (body.trackIds as unknown[]).map(String).filter((id: string) => TRACKS.some((track) => track.id === id))
      : [];
    const singleTrack: string = TRACKS.some((track) => track.id === String(body.trackId))
      ? String(body.trackId)
      : TRACKS[0].id;
    const mode: RoomMode = body.mode === "championship" ? "championship" : "single";
    const trackIds: string[] =
      mode === "championship"
        ? requestedTracks.length > 0
          ? Array.from(new Set<string>(requestedTracks))
          : TRACKS.map((track) => track.id)
        : [singleTrack];

    const config: RoomConfig = {
      name: String(body.name || "Corrida Turbo Kids").slice(0, 40),
      code,
      maxPlayers: Math.max(1, Math.min(MAX_PLAYERS, Math.round(Number(body.maxPlayers) || MAX_PLAYERS))),
      laps: Math.max(1, Math.min(MAX_LAPS, Math.round(Number(body.laps) || DEFAULT_LAPS))),
      trackId: trackIds[0],
      trackIds,
      mode,
      challengesEnabled: body.challengesEnabled !== false,
      difficulty: ["facil", "medio", "dificil"].includes(String(body.difficulty))
        ? body.difficulty
        : "facil",
      maxRaceSeconds: Math.max(
        60,
        Math.min(3600, Math.round(Number(body.maxRaceSeconds) || DEFAULT_MAX_RACE_SECONDS)),
      ),
    };

    const listing = await matchMaker.createRoom("race", config);
    const entry = getRoomEntry(code);
    res.status(201).json({
      ok: true,
      code,
      roomId: listing.roomId,
      room: entry ? entry.room.getSummary() : null,
    });
  } catch (error) {
    console.error("[api] erro ao criar sala:", error);
    res.status(500).json({ error: "Não foi possível criar a sala." });
  }
});

function roomAction(action: "start" | "pause" | "resume" | "end" | "reset" | "next" | "lock" | "unlock" | "close") {
  return (req: Request, res: Response): void => {
    const entry = getRoomEntry(String(req.params.code));
    if (!entry) {
      res.status(404).json({ error: "Sala não encontrada." });
      return;
    }
    const room = entry.room;
    let result: { ok: boolean; message?: string } = { ok: true };
    switch (action) {
      case "start":
        result = room.startRace();
        break;
      case "pause":
        result = room.pauseRace();
        break;
      case "resume":
        result = room.resumeRace();
        break;
      case "end":
        result = room.endRace();
        break;
      case "reset":
        result = room.resetRace();
        break;
      case "next":
        result = room.nextRace();
        break;
      case "lock":
        room.setLocked(true);
        break;
      case "unlock":
        room.setLocked(false);
        break;
      case "close":
        room.disposeRoom();
        break;
    }
    res.status(result.ok ? 200 : 400).json(result);
  };
}

app.post("/api/rooms/:code/start", requireAdmin, roomAction("start"));
app.post("/api/rooms/:code/pause", requireAdmin, roomAction("pause"));
app.post("/api/rooms/:code/resume", requireAdmin, roomAction("resume"));
app.post("/api/rooms/:code/end", requireAdmin, roomAction("end"));
app.post("/api/rooms/:code/reset", requireAdmin, roomAction("reset"));
app.post("/api/rooms/:code/next", requireAdmin, roomAction("next"));
app.post("/api/rooms/:code/lock", requireAdmin, roomAction("lock"));
app.post("/api/rooms/:code/unlock", requireAdmin, roomAction("unlock"));
app.post("/api/rooms/:code/close", requireAdmin, roomAction("close"));

app.delete("/api/rooms/:code/players/:sessionId", requireAdmin, (req, res) => {
  const entry = getRoomEntry(String(req.params.code));
  if (!entry) {
    res.status(404).json({ error: "Sala não encontrada." });
    return;
  }
  const result = entry.room.kickPlayer(String(req.params.sessionId));
  res.status(result.ok ? 200 : 404).json(result);
});

/* ------------------------------ perguntas ------------------------------ */

app.get("/api/questions", requireAdmin, (_req, res) => {
  res.json({ questions: listQuestions() });
});

app.post("/api/questions", requireAdmin, (req, res) => {
  const body = req.body as Partial<ChallengeQuestion>;
  if (!body?.question || !Array.isArray(body.alternatives) || body.alternatives.length !== 4) {
    res.status(400).json({ error: "Informe a pergunta e exatamente 4 alternativas." });
    return;
  }
  res.status(201).json({ question: createQuestion(body) });
});

app.put("/api/questions/:id", requireAdmin, (req, res) => {
  const updated = updateQuestion(String(req.params.id), req.body as Partial<ChallengeQuestion>);
  if (!updated) {
    res.status(404).json({ error: "Pergunta não encontrada." });
    return;
  }
  res.json({ question: updated });
});

app.delete("/api/questions/:id", requireAdmin, (req, res) => {
  if (!deleteQuestion(String(req.params.id))) {
    res.status(404).json({ error: "Pergunta não encontrada." });
    return;
  }
  res.json({ ok: true });
});

/* ------------------------------- histórico ----------------------------- */

app.get("/api/matches", requireAdmin, (req, res) => {
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));
  res.json({ matches: listMatchHistory(limit) });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Rota não encontrada." });
});

/* --------------------------- arquivos do jogo -------------------------- */

const clientDist = process.env.CLIENT_DIST
  ? path.resolve(process.env.CLIENT_DIST)
  : path.join(REPO_ROOT, "apps", "game-client", "dist");

if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
  const page = (file: string) => (_req: Request, res: Response) => res.sendFile(path.join(clientDist, file));
  app.get("/", page("index.html"));
  app.get("/jogar", page("index.html"));
  app.get("/screen", page("screen.html"));
  app.get("/telao", page("screen.html"));
  app.get("/admin", page("admin.html"));
  app.get("/professor", page("admin.html"));
} else {
  app.get("/", (_req, res) => {
    res
      .status(200)
      .type("text/plain")
      .send(
        "TURBO KIDS: o cliente ainda não foi compilado.\n" +
          "Execute `npm run build` na raiz do projeto e reinicie o servidor.\n" +
          "Em desenvolvimento, abra http://localhost:5173",
      );
  });
  console.warn(`[servidor] cliente não encontrado em ${clientDist}. Rode "npm run build".`);
}

app.use((_req, res) => {
  res.status(404).send("Página não encontrada.");
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[api] erro inesperado:", error);
  res.status(500).json({ error: "Erro interno do servidor." });
});

/* -------------------------------- start -------------------------------- */

function generateCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    if (!roomCodeExists(code)) return code;
  }
  return `TK${Math.floor(Math.random() * 90 + 10)}`;
}

async function main(): Promise<void> {
  await gameServer.listen(PORT, HOST);
  const nets = require("os").networkInterfaces() as Record<string, Array<{ family: string; address: string }>>;
  const addresses: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === "IPv4" && !net.address.startsWith("127.")) addresses.push(net.address);
    }
  }
  console.log("");
  console.log("  ============================================");
  console.log("        TURBO KIDS - SERVIDOR ONLINE");
  console.log("  ============================================");
  console.log(`  Jogador:  http://localhost:${PORT}/`);
  console.log(`  Telão:    http://localhost:${PORT}/screen`);
  console.log(`  Professor:http://localhost:${PORT}/admin`);
  if (addresses.length > 0) {
    console.log(`  Rede local: http://${addresses[0]}:${PORT}/`);
  }
  console.log(`  Senha padrão do painel: ${ADMIN_PASSWORD}`);
  console.log("  ============================================");
  console.log("");
}

main().catch((error) => {
  console.error("Falha ao iniciar o servidor:", error);
  process.exit(1);
});

process.on("SIGINT", async () => {
  await gameServer.gracefullyShutdown();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await gameServer.gracefullyShutdown();
  process.exit(0);
});
