/**
 * Where saved views live. A `ViewStorage` is the shape of `localStorage` (get, set, remove by
 * key), so `localStorage`, `sessionStorage` or your own adapter all fit. The default wraps
 * `localStorage` in try/catch: private browsing, a full disk or blocked cookies mean the table uses
 * its defaults for this visit, never an error.
 *
 * To keep views on your server, give an adapter that answers from an in-memory copy and writes
 * through to your API (see the docs' "Saved views" page). Reads must be synchronous so the table
 * can render its first frame with the saved view.
 */
export type ViewStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Optional: every key, for `clearSavedViews`. */
  keys?(): string[];
};

/** `localStorage`, guarded. Falls back to nothing (defaults) when storage is unavailable. */
export function safeLocalStorage(): ViewStorage {
  const ls = (): Storage | undefined => {
    try {
      return typeof window === "undefined" ? undefined : window.localStorage;
    } catch {
      return undefined;
    }
  };
  return {
    getItem(key) {
      try {
        return ls()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        ls()?.setItem(key, value);
      } catch {
        // Private mode or full storage: the view still changes for this visit.
      }
    },
    removeItem(key) {
      try {
        ls()?.removeItem(key);
      } catch {
        // As above.
      }
    },
    keys() {
      try {
        const s = ls();
        return s ? Object.keys(s) : [];
      } catch {
        return [];
      }
    },
  };
}

/** Keeps views for this page load only. Useful for tests, previews and server rendering. */
export function memoryStorage(initial: Record<string, string> = {}): ViewStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    keys: () => [...map.keys()],
  };
}

export const defaultStorage: ViewStorage = safeLocalStorage();

// One parsed copy per storage and key, shared by every hook reading it, so two tables with the
// same id stay in step and useSyncExternalStore gets a stable snapshot.
const caches = new WeakMap<ViewStorage, Map<string, unknown>>();
const listeners = new Set<() => void>();

function cacheOf(storage: ViewStorage) {
  let c = caches.get(storage);
  if (!c) {
    c = new Map();
    caches.set(storage, c);
  }
  return c;
}

export function readJson<T>(storage: ViewStorage, key: string): T | null {
  const cache = cacheOf(storage);
  if (cache.has(key)) return cache.get(key) as T | null;
  let value: T | null = null;
  try {
    const raw = storage.getItem(key);
    value = raw ? (JSON.parse(raw) as T) : null;
  } catch {
    value = null;
  }
  cache.set(key, value);
  return value;
}

export function writeJson(storage: ViewStorage, key: string, value: unknown) {
  cacheOf(storage).set(key, value ?? null);
  try {
    if (value === null || value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    // An adapter that throws is treated like blocked storage.
  }
  notify();
}

export function notify() {
  for (const l of listeners) l();
}

let listeningToOtherTabs = false;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed localStorage: drop the cached copy so the next read sees it.
  if (!listeningToOtherTabs && typeof window !== "undefined") {
    listeningToOtherTabs = true;
    window.addEventListener("storage", (e) => {
      if (!e.key?.startsWith(PREFIX)) return;
      cacheOf(defaultStorage).delete(e.key);
      notify();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

export const PREFIX = "gridworks:";

/** Removes every saved view and remembered choice (sign-out on a shared computer). */
export function clearSavedViews(storage: ViewStorage = defaultStorage) {
  for (const k of storage.keys?.() ?? []) if (k.startsWith(PREFIX)) storage.removeItem(k);
  caches.delete(storage);
  notify();
}
