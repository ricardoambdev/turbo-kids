import "./styles/admin.css";
import {
  CHALLENGE_CATEGORIES,
  TRACKS,
  getTrackInfo,
  type ChallengeQuestion,
  type MatchHistoryEntry,
  type RoomSummary,
} from "@turbo-kids/shared";
import { api, tokenStorageKey, type HealthResponse } from "./net/api";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

interface RoomPlayer {
  id: string;
  nickname: string;
  character: string;
  vehicle: string;
  lap: number;
  place: number;
  score: number;
  coins: number;
  speed: number;
  finished: boolean;
  ready: boolean;
  inRace: boolean;
  inChampionship: boolean;
  connected: boolean;
  item: string | null;
}

let token = localStorage.getItem(tokenStorageKey()) || "";
let health: HealthResponse | null = null;
let rooms: RoomSummary[] = [];
let questions: ChallengeQuestion[] = [];
const roomPlayers = new Map<string, RoomPlayer[]>();
let matches: MatchHistoryEntry[] = [];
let activeTab = "dashboard";
let lastMatchLoad = 0;
let lastQuestionsLoad = 0;
let toastTimer = 0;
let pollTimer = 0;
let refreshing = false;

const CHARACTER_EMOJI: Record<string, string> = {
  lion: "🦁",
  panda: "🐼",
  rabbit: "🐰",
  fox: "🦊",
  dino: "🦖",
  cat: "🐱",
};

const PHASE_LABEL: Record<string, string> = {
  waiting: "Aguardando",
  countdown: "Preparando",
  racing: "Em corrida",
  paused: "Pausada",
  finished: "Encerrada",
};

const TAB_TITLES: Record<string, [string, string]> = {
  dashboard: ["Painel", "Visão geral do servidor e das partidas."],
  rooms: ["Salas e partidas", "Crie salas, acompanhe pilotos e controle a corrida."],
  questions: ["Banco de perguntas", "Gerencie os desafios educativos da corrida."],
  history: ["Histórico", "Resultados e pontuações das últimas partidas."],
};

/* ------------------------------- utilidades ----------------------------- */

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

function formatDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function formatUptime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}min`;
  return `${minutes}min`;
}

function showToast(message: string, kind: "success" | "error" | "" = ""): void {
  const el = $("admin-toast");
  el.textContent = message;
  el.className = `admin-toast ${kind}`.trim();
  el.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.add("hidden"), 3200);
}

function isAuthError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /não autorizado|unauthorized|401/i.test(message);
}

/* --------------------------------- login -------------------------------- */

function showLogin(): void {
  $("admin-login").classList.remove("hidden");
  $("admin-app").classList.add("hidden");
  window.clearInterval(pollTimer);
  pollTimer = 0;
}

async function showApp(): Promise<void> {
  $("admin-login").classList.add("hidden");
  $("admin-app").classList.remove("hidden");
  await refreshAll();
  if (!pollTimer) {
    pollTimer = window.setInterval(() => {
      if (!document.hidden) void refreshAll(true);
    }, 2500);
  }
}

function bindLogin(): void {
  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("login-form").querySelector("button");
    const password = $<HTMLInputElement>("login-password").value;
    $("login-error").textContent = "";
    button?.setAttribute("disabled", "true");
    try {
      const result = await api.login(password);
      token = result.token;
      localStorage.setItem(tokenStorageKey(), token);
      await showApp();
      if (result.passwordIsDefault) {
        showToast("Você está usando a senha padrão. Considere alterá-la em produção.", "success");
      }
    } catch (error) {
      $("login-error").textContent = error instanceof Error ? error.message : "Falha ao entrar.";
    } finally {
      button?.removeAttribute("disabled");
    }
  });
}

/* --------------------------------- abas --------------------------------- */

function bindTabs(): void {
  document.querySelectorAll<HTMLButtonElement>(".nav-item").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab || "dashboard"));
  });
  document.querySelectorAll<HTMLButtonElement>("[data-goto-tab]").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.gotoTab || "dashboard"));
  });
}

function switchTab(tab: string): void {
  activeTab = tab;
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.getAttribute("data-tab") === tab);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tab}`);
  });
  const [title, subtitle] = TAB_TITLES[tab] || TAB_TITLES.dashboard;
  $("page-title").textContent = title;
  $("page-subtitle").textContent = subtitle;

  if (tab === "questions") void loadQuestions();
  if (tab === "history") void loadMatches();
  if (tab === "rooms") void refreshRoomDetails();
}

/* --------------------------------- dados -------------------------------- */

async function refreshAll(silent = false): Promise<void> {
  if (refreshing) return;
  refreshing = true;
  try {
    const [healthData, roomsData] = await Promise.all([api.health(), api.listRooms()]);
    health = healthData;
    rooms = roomsData.rooms;
    renderHealth();
    renderRooms();
    if (activeTab === "rooms") await refreshRoomDetails();
    if (activeTab === "history" && Date.now() - lastMatchLoad > 8000) await loadMatches();
    else if (Date.now() - lastMatchLoad > 20000) await loadMatches(true);
    if (activeTab === "questions" && Date.now() - lastQuestionsLoad > 20000) await loadQuestions();
  } catch (error) {
    if (isAuthError(error)) {
      localStorage.removeItem(tokenStorageKey());
      token = "";
      showLogin();
      return;
    }
    const message = error instanceof Error ? error.message : "Falha ao consultar o servidor.";
    if (!silent) showToast(message, "error");
    setServerStatus(false, message);
  } finally {
    refreshing = false;
  }
}

async function loadQuestions(force = true): Promise<void> {
  if (!force && questions.length > 0 && Date.now() - lastQuestionsLoad < 20000) return;
  try {
    const data = await api.listQuestions(token);
    questions = data.questions;
    lastQuestionsLoad = Date.now();
    renderQuestions();
  } catch (error) {
    if (isAuthError(error)) return showLogin();
    showToast(error instanceof Error ? error.message : "Falha ao carregar perguntas.", "error");
  }
}

async function loadMatches(silent = false): Promise<void> {
  try {
    const data = await api.matches(token, 30);
    matches = data.matches;
    lastMatchLoad = Date.now();
    renderHistory();
    renderDashboardHistory();
    $("dash-matches").textContent = String(matches.length);
  } catch (error) {
    if (isAuthError(error)) return showLogin();
    if (!silent) showToast(error instanceof Error ? error.message : "Falha ao carregar histórico.", "error");
  }
}

async function refreshRoomDetails(): Promise<void> {
  const results = await Promise.allSettled(
    rooms.map(async (room) => {
      const detail = await api.lookupRoom(room.code);
      return [room.code, detail.players as unknown as RoomPlayer[]] as const;
    }),
  );
  for (const result of results) {
    if (result.status === "fulfilled") roomPlayers.set(result.value[0], result.value[1]);
  }
  renderRooms();
}

/* -------------------------------- render -------------------------------- */

function setServerStatus(online: boolean, message?: string): void {
  const badge = $("server-badge");
  const sidebar = $("sidebar-server");
  badge.classList.toggle("offline", !online);
  badge.innerHTML = `<span class="status-dot${online ? "" : " off"}"></span>${online ? " Online" : " Offline"}`;
  sidebar.innerHTML = `<span class="status-dot${online ? "" : " off"}"></span><span>${online ? "Servidor conectado" : "Servidor offline"}</span>`;
  if (!online && message) badge.title = message;
}

function renderHealth(): void {
  if (!health) return;
  setServerStatus(true);
  $("dash-rooms").textContent = String(health.rooms);
  $("dash-players").textContent = String(health.players);
  $("dash-uptime").textContent = formatUptime(health.uptimeSeconds);
  $("dash-matches").textContent = String(matches.length);
  $("server-badge").innerHTML = `<span class="status-dot"></span> Online • v${health.version}`;
  $("dash-uptime").title = `Dados em ${health.dataDir}`;
}

function renderRooms(): void {
  $("live-room-count").textContent = `${rooms.length} ${rooms.length === 1 ? "sala" : "salas"}`;
  const compact = $("dash-rooms-list");
  const detailed = $("rooms-detailed");

  if (rooms.length === 0) {
    compact.innerHTML = `<div class="empty-state">Nenhuma sala criada ainda.<br />Use o formulário para criar a primeira partida.</div>`;
    detailed.innerHTML = `<div class="empty-state">Nenhuma sala criada ainda. Crie uma partida no painel.</div>`;
    return;
  }

  const sorted = [...rooms].sort((a, b) => b.createdAt - a.createdAt);
  compact.innerHTML = sorted.map((room) => roomCard(room, false)).join("");
  detailed.innerHTML = sorted.map((room) => roomCard(room, true)).join("");
}

function roomCard(room: RoomSummary, detailed: boolean): string {
  const phaseClass = room.phase;
  const players = roomPlayers.get(room.code) || [];
  const connected = players.filter((p) => p.connected).length;
  const modeChip =
    room.mode === "championship"
      ? `<span class="room-mode-chip">🏆 Campeonato ${room.trackIndex}/${room.trackCount}</span>`
      : '<span class="room-mode-chip single">Corrida única</span>';

  const action = (label: string, actionName: string, style = "") =>
    `<button data-room-action="${actionName}" data-code="${room.code}" class="${style}">${label}</button>`;

  const actions: string[] = [];
  if (room.phase === "waiting") actions.push(action("▶ Iniciar corrida", "start", "primary"));
  if (room.phase === "racing") actions.push(action("⏸ Pausar", "pause", "warn"));
  if (room.phase === "paused") actions.push(action("▶ Retomar", "resume", "primary"));
  if (room.phase === "racing" || room.phase === "paused" || room.phase === "countdown") {
    actions.push(action("⏹ Encerrar", "end", "danger"));
  }
  if (room.phase === "finished" && room.mode === "championship" && !room.championshipComplete) {
    actions.push(action("➡ Próxima pista", "next", "primary"));
  }
  if (room.phase !== "waiting") actions.push(action("↺ Reiniciar sala", "reset"));
  actions.push(action(room.locked ? "🔓 Desbloquear" : "🔒 Bloquear", room.locked ? "unlock" : "lock"));
  actions.push(`<a class="room-action-link" href="/screen?code=${room.code}" target="_blank" rel="noopener" style="border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:8px;padding:6px 10px;font-size:10.5px;font-weight:800;text-decoration:none">📺 Telão</a>`);
  actions.push(`<button data-copy-join="${room.code}">🔗 Link</button>`);
  actions.push(action("✕ Excluir", "close", "danger"));

  const playerRows = detailed
    ? `<div class="room-players">
        <div class="players-divider">PILOTOS (${connected} conectados)</div>
        ${players.length === 0 ? `<div style="font-size:11px;color:var(--muted);padding:4px 0">Nenhum piloto conectado.</div>` : ""}
        ${players
          .map(
            (p) => `<div class="room-player-row">
              <span class="emoji">${CHARACTER_EMOJI[p.character] || "🏎️"}</span>
              <span class="nick">${escapeHtml(p.nickname)}</span>
              ${p.inRace ? '<span class="self-ready">NA PISTA</span>' : p.inChampionship ? '<span class="self-ready">CAMPEONATO</span>' : p.ready ? '<span class="self-ready">PRONTO</span>' : ""}
              <span class="score">${p.finished ? "FIM" : `V${p.lap + 1}`} • ${p.score} pts</span>
              <button class="kick" data-kick="${p.id}" data-code="${room.code}" title="Remover jogador">remover</button>
            </div>`,
          )
          .join("")}
      </div>`
    : "";

  return `<div class="room-card">
    <div class="room-card-head">
      <span class="room-code">${room.code}</span>
      <span class="room-name">${escapeHtml(room.name)}</span>
      ${modeChip}
      <span class="phase-pill ${phaseClass}">${PHASE_LABEL[room.phase] || room.phase}</span>
    </div>
    <div class="room-meta">
      <span>👥 ${room.players}/${room.maxPlayers} pilotos</span>
      <span>🏁 ${escapeHtml(room.trackName || getTrackInfo(room.trackId).name)}</span>
      <span>🔁 ${room.laps} voltas</span>
      <span>🧠 ${room.challengesEnabled ? `desafios ${room.difficulty}` : "sem desafios"}</span>
      ${room.spectators ? `<span>📺 ${room.spectators} espectador(es)</span>` : ""}
      ${room.phase === "racing" || room.phase === "paused" ? `<span>⏱️ ${Math.floor(room.raceTime)}s</span>` : ""}
      ${room.locked ? "<span>🔒 bloqueada</span>" : ""}
    </div>
    <div class="room-actions">${actions.join("")}</div>
    ${playerRows}
  </div>`;
}

function renderQuestions(): void {
  const body = $("questions-body");
  if (questions.length === 0) {
    body.innerHTML = `<tr><td colspan="6" class="empty-row">Nenhuma pergunta cadastrada. Clique em “Nova pergunta”.</td></tr>`;
    return;
  }
  body.innerHTML = questions
    .map(
      (question) => `<tr>
        <td class="question-text-cell">${escapeHtml(question.question)}</td>
        <td><span class="category-chip">${CHALLENGE_CATEGORIES[question.category] || question.category}</span></td>
        <td><span class="difficulty-chip ${question.difficulty}">${question.difficulty}</span></td>
        <td>${String.fromCharCode(65 + question.correctAnswer)}</td>
        <td><span class="status-chip${question.active ? "" : " off"}">${question.active ? "Ativa" : "Inativa"}</span></td>
        <td style="white-space:nowrap">
          <button class="icon-action" data-edit-question="${question.id}" title="Editar">✏️</button>
          <button class="icon-action" data-delete-question="${question.id}" title="Excluir">🗑️</button>
        </td>
      </tr>`,
    )
    .join("");
}

function renderDashboardHistory(): void {
  const body = $("dash-history-body");
  if (matches.length === 0) {
    body.innerHTML = `<tr><td colspan="5" class="empty-row">Nenhuma partida registrada.</td></tr>`;
    return;
  }
  body.innerHTML = matches
    .slice(0, 6)
    .map((match) => {
      const winner = match.results[0];
      return `<tr>
        <td>${formatDate(match.finishedAt)}</td>
        <td>${match.roomCode} — ${escapeHtml(match.roomName)}</td>
        <td>${winner ? `${CHARACTER_EMOJI[winner.character] || "🏎️"} ${escapeHtml(winner.nickname)}` : "—"}</td>
        <td>${match.results.length}</td>
        <td><b>${winner?.score ?? 0}</b></td>
      </tr>`;
    })
    .join("");
}

function renderHistory(): void {
  const container = $("history-list");
  if (matches.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhuma partida registrada ainda. As corridas concluídas aparecem aqui.</div>`;
    return;
  }
  container.innerHTML = matches
    .map((match) => {
      const winner = match.results[0];
      const rows = match.results
        .map(
          (result) => `<div class="history-result-row">
            <b>${result.position}</b>
            <span>${CHARACTER_EMOJI[result.character] || "🏎️"}</span>
            <span class="rname">${escapeHtml(result.nickname)}${result.completed ? "" : " (não concluiu)"}</span>
            <span>${result.coins} 🪙</span>
            <span class="rscore">${result.score} pts</span>
          </div>`,
        )
        .join("");
      return `<div class="history-card">
        <div class="history-summary">
          <span class="history-date">${formatDate(match.finishedAt)}</span>
          <span class="history-room">${match.roomCode} — ${escapeHtml(match.roomName)}</span>
          <span class="history-winner">🏆 ${winner ? escapeHtml(winner.nickname) : "—"}</span>
          <span class="history-count">${match.laps} voltas • ${match.results.length} ${match.results.length === 1 ? "piloto" : "pilotos"}</span>
        </div>
        <details>
          <summary>Ver classificação completa</summary>
          <div class="history-results">${rows}</div>
        </details>
      </div>`;
    })
    .join("");
}

/* ------------------------------- ações UI ------------------------------- */

function initRoomForm(): void {
  const trackSelect = $<HTMLSelectElement>("new-track");
  trackSelect.innerHTML = TRACKS.map(
    (track) => `<option value="${track.id}">${track.order}. ${track.name} (${track.difficulty})</option>`,
  ).join("");

  $("new-tracks").innerHTML = TRACKS.map(
    (track) => `<label class="track-check">
      <input type="checkbox" value="${track.id}" checked />
      <span>${track.order}. ${track.name}</span>
    </label>`,
  ).join("");

  const updateMode = () => {
    const championship = $<HTMLSelectElement>("new-mode").value === "championship";
    $("championship-tracks").classList.toggle("hidden", !championship);
    $("single-track-row").classList.toggle("hidden", championship);
  };
  $("new-mode").addEventListener("change", updateMode);
  updateMode();
}

function bindActions(): void {
  initRoomForm();

  $("refresh-btn").addEventListener("click", () => {
    void refreshAll();
    if (activeTab === "questions") void loadQuestions();
    if (activeTab === "history") void loadMatches();
    showToast("Dados atualizados.", "success");
  });

  $("logout-btn").addEventListener("click", async () => {
    try {
      if (token) await api.logout(token);
    } catch {
      /* ignore */
    }
    localStorage.removeItem(tokenStorageKey());
    token = "";
    showLogin();
  });

  $("create-room-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $<HTMLButtonElement>("create-room-btn");
    const mode = $<HTMLSelectElement>("new-mode").value === "championship" ? "championship" : "single";
    const trackIds = Array.from(
      document.querySelectorAll<HTMLInputElement>("#new-tracks input:checked"),
    ).map((input) => input.value);
    if (mode === "championship" && trackIds.length === 0) {
      showToast("Selecione pelo menos uma pista para o campeonato.", "error");
      return;
    }
    button.disabled = true;
    try {
      const created = await api.createRoom(token, {
        name: $<HTMLInputElement>("new-name").value || "Corrida Turbo Kids",
        code: $<HTMLInputElement>("new-code").value || undefined,
        mode,
        trackId: $<HTMLSelectElement>("new-track").value,
        trackIds,
        laps: Number($<HTMLInputElement>("new-laps").value),
        maxPlayers: Number($<HTMLInputElement>("new-players").value),
        maxRaceSeconds: Number($<HTMLInputElement>("new-max-time").value) * 60,
        difficulty: $<HTMLSelectElement>("new-difficulty").value,
        challengesEnabled: $<HTMLInputElement>("new-challenges").checked,
      });
      showToast(
        mode === "championship"
          ? `Campeonato ${created.code} criado com ${trackIds.length} pistas!`
          : `Sala ${created.code} criada! Informe o código aos alunos.`,
        "success",
      );
      $<HTMLInputElement>("new-name").value = "";
      $<HTMLInputElement>("new-code").value = "";
      await refreshAll();
    } catch (error) {
      if (isAuthError(error)) return showLogin();
      showToast(error instanceof Error ? error.message : "Não foi possível criar a sala.", "error");
    } finally {
      button.disabled = false;
    }
  });

  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const actionButton = target.closest<HTMLButtonElement>("[data-room-action]");
    if (actionButton) {
      const code = actionButton.dataset.code || "";
      const action = actionButton.dataset.roomAction || "";
      void runRoomAction(code, action);
      return;
    }

    const copyButton = target.closest<HTMLButtonElement>("[data-copy-join]");
    if (copyButton) {
      const code = copyButton.dataset.copyJoin || "";
      const link = `${location.origin}/?code=${code}`;
      void navigator.clipboard?.writeText(link);
      showToast(`Link copiado: ${link}`, "success");
      return;
    }

    const kickButton = target.closest<HTMLButtonElement>("[data-kick]");
    if (kickButton) {
      const code = kickButton.dataset.code || "";
      const sessionId = kickButton.dataset.kick || "";
      if (confirm("Remover este jogador da sala?")) {
        void api
          .kickPlayer(token, code, sessionId)
          .then(() => {
            showToast("Jogador removido.", "success");
            return refreshAll();
          })
          .catch((error) => showToast(error instanceof Error ? error.message : "Falha ao remover jogador.", "error"));
      }
      return;
    }

    const editButton = target.closest<HTMLButtonElement>("[data-edit-question]");
    if (editButton) {
      const question = questions.find((q) => q.id === editButton.dataset.editQuestion);
      if (question) openQuestionModal(question);
      return;
    }

    const deleteButton = target.closest<HTMLButtonElement>("[data-delete-question]");
    if (deleteButton) {
      const id = deleteButton.dataset.deleteQuestion || "";
      const question = questions.find((q) => q.id === id);
      if (question && confirm(`Excluir a pergunta “${question.question}”?`)) {
        void api
          .deleteQuestion(token, id)
          .then(() => {
            questions = questions.filter((q) => q.id !== id);
            renderQuestions();
            showToast("Pergunta excluída.", "success");
          })
          .catch((error) => showToast(error instanceof Error ? error.message : "Falha ao excluir.", "error"));
      }
    }
  });

  $("new-question-btn").addEventListener("click", () => openQuestionModal());
  $("question-modal-close").addEventListener("click", closeQuestionModal);
  $("question-cancel").addEventListener("click", closeQuestionModal);
  $("question-modal").addEventListener("click", (event) => {
    if (event.target === $("question-modal")) closeQuestionModal();
  });
  $("question-form").addEventListener("submit", (event) => {
    event.preventDefault();
    void saveQuestion();
  });
}

async function runRoomAction(code: string, action: string): Promise<void> {
  try {
    await api.roomAction(token, code, action);
    const labels: Record<string, string> = {
      start: "Corrida iniciada!",
      pause: "Corrida pausada.",
      resume: "Corrida retomada.",
      end: "Corrida encerrada.",
      next: "Próxima pista preparada.",
      reset: "Sala reiniciada.",
      lock: "Sala bloqueada.",
      unlock: "Sala liberada.",
      close: "Sala excluída.",
    };
    showToast(labels[action] || "Ação executada.", "success");
    await refreshAll();
  } catch (error) {
    if (isAuthError(error)) return showLogin();
    showToast(error instanceof Error ? error.message : "Falha ao executar a ação.", "error");
  }
}

/* ------------------------------- perguntas ------------------------------ */

function openQuestionModal(question?: ChallengeQuestion): void {
  $("question-modal-title").textContent = question ? "Editar pergunta" : "Nova pergunta";
  $<HTMLInputElement>("question-id").value = question?.id || "";
  $<HTMLTextAreaElement>("question-text").value = question?.question || "";
  $<HTMLSelectElement>("question-category").value = question?.category || "matematica";
  $<HTMLSelectElement>("question-difficulty").value = question?.difficulty || "facil";
  $<HTMLSelectElement>("question-correct").value = String(question?.correctAnswer ?? 0);
  $<HTMLInputElement>("question-active").checked = question?.active !== false;
  for (let i = 0; i < 4; i++) {
    $<HTMLInputElement>(`alt-${i}`).value = question?.alternatives[i] || "";
  }
  $("question-modal").classList.remove("hidden");
  $<HTMLTextAreaElement>("question-text").focus();
}

function closeQuestionModal(): void {
  $("question-modal").classList.add("hidden");
}

async function saveQuestion(): Promise<void> {
  const id = $<HTMLInputElement>("question-id").value;
  const body = {
    question: $<HTMLTextAreaElement>("question-text").value.trim(),
    category: $<HTMLSelectElement>("question-category").value,
    difficulty: $<HTMLSelectElement>("question-difficulty").value,
    correctAnswer: Number($<HTMLSelectElement>("question-correct").value),
    active: $<HTMLInputElement>("question-active").checked,
    alternatives: [0, 1, 2, 3].map((i) => $<HTMLInputElement>(`alt-${i}`).value.trim()),
  };
  if (!body.question || body.alternatives.some((a) => !a)) {
    showToast("Preencha a pergunta e as quatro alternativas.", "error");
    return;
  }
  try {
    if (id) {
      const updated = await api.updateQuestion(token, id, body);
      questions = questions.map((q) => (q.id === id ? updated.question : q));
    } else {
      const created = await api.createQuestion(token, body);
      questions = [created.question, ...questions];
    }
    renderQuestions();
    closeQuestionModal();
    showToast(id ? "Pergunta atualizada." : "Pergunta criada.", "success");
  } catch (error) {
    if (isAuthError(error)) return showLogin();
    showToast(error instanceof Error ? error.message : "Falha ao salvar pergunta.", "error");
  }
}

/* --------------------------------- boot --------------------------------- */

async function boot(): Promise<void> {
  bindLogin();
  bindTabs();
  bindActions();

  if (!token) {
    showLogin();
    return;
  }

  try {
    $("admin-login").classList.add("hidden");
    $("admin-app").classList.remove("hidden");
    await showApp();
  } catch (error) {
    localStorage.removeItem(tokenStorageKey());
    token = "";
    showLogin();
    void error;
  }
}

void boot();

