import type { RoomSummary } from "@turbo-kids/shared";

export interface ManagedRoom {
  getSummary(): RoomSummary;
  startRace(): { ok: boolean; message?: string };
  pauseRace(): { ok: boolean; message?: string };
  resumeRace(): { ok: boolean; message?: string };
  endRace(): { ok: boolean; message?: string };
  resetRace(): { ok: boolean; message?: string };
  nextRace(): { ok: boolean; message?: string };
  setLocked(locked: boolean): void;
  kickPlayer(sessionId: string): { ok: boolean; message?: string };
  getDetailedPlayers(): Array<Record<string, unknown>>;
  disposeRoom(): void;
}

export interface RoomEntry {
  code: string;
  roomId: string;
  room: ManagedRoom;
  createdAt: number;
}

const rooms = new Map<string, RoomEntry>();

export function registerRoom(entry: RoomEntry): void {
  rooms.set(entry.code, entry);
}

export function unregisterRoom(code: string): void {
  const entry = rooms.get(code);
  if (entry) rooms.delete(code);
}

export function getRoomEntry(code: string): RoomEntry | undefined {
  return rooms.get(code.toUpperCase());
}

export function getRoomEntryByRoomId(roomId: string): RoomEntry | undefined {
  for (const entry of rooms.values()) {
    if (entry.roomId === roomId) return entry;
  }
  return undefined;
}

export function listRoomEntries(): RoomEntry[] {
  return Array.from(rooms.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export function roomCodeExists(code: string): boolean {
  return rooms.has(code.toUpperCase());
}

export function countConnectedPlayers(): number {
  return listRoomEntries().reduce((total, entry) => total + entry.room.getSummary().players, 0);
}
