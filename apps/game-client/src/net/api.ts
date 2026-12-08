import type { RoomSummary } from "@turbo-kids/shared";
import { SERVER_URL } from "../config";

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${SERVER_URL}${path}`, { ...options, headers });
  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Falha na requisição (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  uptimeSeconds: number;
  rooms: number;
  players: number;
  maxPlayers: number;
  dataDir: string;
  tracks: Array<{ id: string; name: string; description: string; laps: number; width: number }>;
  challengeCategories: Record<string, string>;
}

export interface RoomLookupResponse {
  roomId: string;
  room: RoomSummary;
  players: Array<Record<string, unknown>>;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),

  login: (password: string) =>
    request<{ token: string; passwordIsDefault: boolean }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  logout: (token: string) => request<{ ok: boolean }>("/api/admin/logout", { method: "POST" }, token),

  listRooms: () => request<{ rooms: RoomSummary[] }>("/api/rooms"),

  quickRoom: () => request<{ roomId: string; code: string; name: string }>("/api/rooms/quick"),

  lookupRoom: (code: string) => request<RoomLookupResponse>(`/api/rooms/${encodeURIComponent(code)}`),

  createRoom: (token: string, body: Record<string, unknown>) =>
    request<{ ok: boolean; code: string; roomId: string; room: RoomSummary }>("/api/rooms", {
      method: "POST",
      body: JSON.stringify(body),
    }, token),

  roomAction: (token: string, code: string, action: string) =>
    request<{ ok: boolean; message?: string }>(`/api/rooms/${code}/${action}`, { method: "POST" }, token),

  kickPlayer: (token: string, code: string, sessionId: string) =>
    request<{ ok: boolean; message?: string }>(`/api/rooms/${code}/players/${sessionId}`, {
      method: "DELETE",
    }, token),

  listQuestions: (token: string) =>
    request<{ questions: import("@turbo-kids/shared").ChallengeQuestion[] }>("/api/questions", {}, token),

  createQuestion: (token: string, body: Record<string, unknown>) =>
    request<{ question: import("@turbo-kids/shared").ChallengeQuestion }>("/api/questions", {
      method: "POST",
      body: JSON.stringify(body),
    }, token),

  updateQuestion: (token: string, id: string, body: Record<string, unknown>) =>
    request<{ question: import("@turbo-kids/shared").ChallengeQuestion }>(`/api/questions/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }, token),

  deleteQuestion: (token: string, id: string) =>
    request<{ ok: boolean }>(`/api/questions/${id}`, { method: "DELETE" }, token),

  matches: (token: string, limit = 30) =>
    request<{ matches: import("@turbo-kids/shared").MatchHistoryEntry[] }>(`/api/matches?limit=${limit}`, {}, token),
};

export function tokenStorageKey(): string {
  return "turbo-kids-admin-token";
}
