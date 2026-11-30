import { useSyncExternalStore } from "react";

const STORAGE_KEY = "bustani:saved-venues";

type SavedList = readonly string[];

let cachedList: SavedList | null = null;
const listeners = new Set<() => void>();

function readStorage(): SavedList {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  cachedList = readStorage();
  notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("storage", handleStorageEvent);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

function getSnapshot(): SavedList | null {
  if (cachedList === null) {
    cachedList = readStorage();
  }
  return cachedList;
}

function getServerSnapshot(): SavedList | null {
  return null;
}

function save(next: SavedList): void {
  cachedList = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked (private mode). The list still works until the tab closes.
  }
  notify();
}

function toggleSaved(slug: string): void {
  const current = getSnapshot() ?? [];
  save(
    current.includes(slug)
      ? current.filter((item) => item !== slug)
      : [slug, ...current],
  );
}

const EMPTY: SavedList = [];

export function useSavedVenues() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const saved = snapshot ?? EMPTY;

  return {
    saved,
    isReady: snapshot !== null,
    isSaved: (slug: string): boolean => saved.includes(slug),
    toggle: toggleSaved,
  };
}