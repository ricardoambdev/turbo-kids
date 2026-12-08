import crypto from "crypto";

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const tokens = new Map<string, number>();

export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "professor123";

export function login(password: unknown): string | null {
  if (String(password ?? "") !== ADMIN_PASSWORD) return null;
  const token = crypto.randomBytes(24).toString("hex");
  tokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

export function isValidToken(token: unknown): boolean {
  const value = String(token ?? "");
  const expiresAt = tokens.get(value);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    tokens.delete(value);
    return false;
  }
  return true;
}

export function logout(token: unknown): void {
  tokens.delete(String(token ?? ""));
}
