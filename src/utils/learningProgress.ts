"use client";

import { useSyncExternalStore } from "react";

export const LEARNING_PROGRESS_STORAGE_KEY = "mata-hub:learning-progress";
export type LearningOutcome = "independent" | "assisted" | "retry";

export interface LearningSkillProgress {
  readonly gameId: string;
  readonly skill: string;
  readonly latest: LearningOutcome;
  readonly best: LearningOutcome;
}

const evidenceRank = { retry: 0, assisted: 1, independent: 2 } as const;
const empty: readonly LearningSkillProgress[] = [];
const listeners = new Set<() => void>();
const pending = new Map<string, LearningSkillProgress>();
let persisted = empty;
let snapshot = empty;
let lastRaw: string | null | undefined;

function stronger(a: LearningOutcome, b: LearningOutcome) {
  return evidenceRank[a] > evidenceRank[b] ? a : b;
}

function skillKey(gameId: string, skill: string) {
  return JSON.stringify([gameId, skill]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOutcome(value: unknown): value is LearningOutcome {
  return value === "retry" || value === "assisted" || value === "independent";
}

function isLabel(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function decode(raw: string | null): readonly LearningSkillProgress[] {
  if (raw === null) return empty;
  try {
    const decoded: unknown = JSON.parse(raw);
    if (!isRecord(decoded) || decoded.version !== 1 || !Array.isArray(decoded.skills)) return empty;
    const entries = new Map<string, LearningSkillProgress>();
    for (const value of decoded.skills as unknown[]) {
      if (!isRecord(value)) continue;
      const { gameId, skill, latest, best } = value;
      if (!isLabel(gameId) || !isLabel(skill) || !isOutcome(latest) || !isOutcome(best)) continue;
      if (evidenceRank[best] < evidenceRank[latest]) continue;
      const key = skillKey(gameId, skill);
      entries.set(key, { gameId, skill, latest, best: stronger(entries.get(key)?.best ?? best, best) });
    }
    return [...entries.values()];
  } catch {
    return empty;
  }
}

function updateSnapshot() {
  if (!pending.size) {
    snapshot = persisted;
    return;
  }
  const entries = new Map(persisted.map((entry) => [skillKey(entry.gameId, entry.skill), entry]));
  for (const [key, entry] of pending) {
    entries.set(key, { ...entry, best: stronger(entries.get(key)?.best ?? entry.best, entry.best) });
  }
  snapshot = [...entries.values()];
}

function syncFromStorage(eventArea?: Storage | null) {
  try {
    const storage = window.localStorage;
    if (eventArea && eventArea !== storage) return false;
    const raw = storage.getItem(LEARNING_PROGRESS_STORAGE_KEY);
    if (raw !== lastRaw) {
      lastRaw = raw;
      persisted = decode(raw);
      updateSnapshot();
    }
    return true;
  } catch {
    return false;
  }
}

export function getLearningProgress(): readonly LearningSkillProgress[] {
  if (typeof window === "undefined") return empty;
  syncFromStorage();
  return snapshot;
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key !== LEARNING_PROGRESS_STORAGE_KEY && event.key !== null) return;
  if (!syncFromStorage(event.storageArea)) return;
  if (lastRaw === null && pending.size) {
    pending.clear();
    updateSnapshot();
  }
  emitChange();
}

export function subscribeToLearningProgress(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const browser = window;
  listeners.add(listener);
  if (listeners.size === 1) browser.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) browser.removeEventListener("storage", onStorage);
  };
}

export function recordLearningResult(
  gameId: string,
  skill: string,
  outcome: LearningOutcome,
) {
  if (typeof window === "undefined" || !isLabel(gameId) || !isLabel(skill) || !isOutcome(outcome)) return;
  const readable = syncFromStorage();
  const key = skillKey(gameId, skill);
  const best = stronger(pending.get(key)?.best ?? outcome, outcome);
  pending.set(key, { gameId, skill, latest: outcome, best });
  updateSnapshot();
  // Avoid overwriting results we could not read. Pending entries can be saved
  // with the next result if localStorage becomes available again.
  if (readable) {
    try {
      const raw = JSON.stringify({ version: 1, skills: snapshot });
      window.localStorage.setItem(LEARNING_PROGRESS_STORAGE_KEY, raw);
      lastRaw = raw;
      persisted = snapshot;
      pending.clear();
    } catch {
      // Keep the result visible in this tab even if persistence fails.
    }
  }
  emitChange();
}

export function useLearningProgress() {
  return useSyncExternalStore(subscribeToLearningProgress, getLearningProgress, () => empty);
}
