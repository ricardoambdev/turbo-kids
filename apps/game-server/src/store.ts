import fs from "fs";
import path from "path";
import {
  DEFAULT_QUESTIONS,
  type ChallengeQuestion,
  type MatchHistoryEntry,
} from "@turbo-kids/shared";

/** Descobre a raiz do monorepo independentemente de onde o processo foi iniciado. */
export function findRepoRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "apps", "game-client"))) return cwd;
  if (path.basename(cwd) === "game-server") return path.resolve(cwd, "..", "..");
  if (fs.existsSync(path.join(cwd, "..", "apps", "game-client"))) return path.resolve(cwd, "..");
  return cwd;
}

export const REPO_ROOT = findRepoRoot();
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(REPO_ROOT, "data");

const QUESTIONS_FILE = path.join(DATA_DIR, "questions.json");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJson<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    console.error(`[store] falha ao ler ${file}:`, error);
    return fallback;
  }
}

function writeJson(file: string, value: unknown): void {
  ensureDataDir();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(tmp, file);
}

let questions: ChallengeQuestion[] = [];
let history: MatchHistoryEntry[] = [];

function normalizeQuestion(input: Partial<ChallengeQuestion>): ChallengeQuestion {
  const alternatives = Array.isArray(input.alternatives)
    ? input.alternatives.map((a) => String(a).slice(0, 120)).slice(0, 4)
    : [];
  while (alternatives.length < 4) alternatives.push("");
  return {
    id: String(input.id || `q-${Date.now()}-${Math.floor(Math.random() * 9999)}`),
    category: (input.category as ChallengeQuestion["category"]) || "geral",
    difficulty: (input.difficulty as ChallengeQuestion["difficulty"]) || "facil",
    question: String(input.question || "Pergunta sem título").slice(0, 240),
    alternatives,
    correctAnswer: Math.max(0, Math.min(3, Number(input.correctAnswer) || 0)),
    active: input.active !== false,
  };
}

export function initStore(): void {
  ensureDataDir();
  questions = readJson<ChallengeQuestion[]>(QUESTIONS_FILE, []).map(normalizeQuestion);
  if (questions.length === 0) {
    questions = DEFAULT_QUESTIONS.map(normalizeQuestion);
    writeJson(QUESTIONS_FILE, questions);
  }
  history = readJson<MatchHistoryEntry[]>(HISTORY_FILE, []);
}

export function listQuestions(): ChallengeQuestion[] {
  return questions;
}

export function createQuestion(input: Partial<ChallengeQuestion>): ChallengeQuestion {
  const question = normalizeQuestion(input);
  questions.push(question);
  writeJson(QUESTIONS_FILE, questions);
  return question;
}

export function updateQuestion(id: string, input: Partial<ChallengeQuestion>): ChallengeQuestion | null {
  const index = questions.findIndex((q) => q.id === id);
  if (index === -1) return null;
  questions[index] = normalizeQuestion({ ...questions[index], ...input, id });
  writeJson(QUESTIONS_FILE, questions);
  return questions[index];
}

export function deleteQuestion(id: string): boolean {
  const before = questions.length;
  questions = questions.filter((q) => q.id !== id);
  if (questions.length === before) return false;
  writeJson(QUESTIONS_FILE, questions);
  return true;
}

export function pickRandomQuestion(difficulty: string, excludeId?: string): ChallengeQuestion | null {
  const order: Record<string, number> = { facil: 0, medio: 1, dificil: 2 };
  const maxDifficulty = order[difficulty] ?? 0;
  const usable = questions.filter(
    (q) => q.active && q.alternatives.every((a) => a.trim().length > 0),
  );
  let pool = usable.filter(
    (q) =>
      (order[q.difficulty] ?? 0) <= maxDifficulty &&
      q.id !== excludeId,
  );
  if (pool.length === 0) {
    pool = usable.filter((q) => q.id !== excludeId);
  }
  if (pool.length === 0) {
    pool = usable;
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function addMatchHistory(entry: MatchHistoryEntry): void {
  history.unshift(entry);
  history = history.slice(0, 300);
  writeJson(HISTORY_FILE, history);
}

export function listMatchHistory(limit = 30): MatchHistoryEntry[] {
  return history.slice(0, limit);
}

export function getDataPath(): string {
  return DATA_DIR;
}
