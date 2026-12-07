/**
 * Table state in the URL (search, filters, sort, page), so a view can be shared and survives a
 * reload. Works with plain `history` out of the box; pass an `adapter` for a router (Next.js,
 * React Router, TanStack Router) so navigation goes through it.
 */
import type { SortSpec } from "@kuameh/gridworks-core";
import { useCallback, useMemo, useSyncExternalStore } from "react";

export type UrlAdapter = {
  /** The current query string, without "?". */
  read(): string;
  /** Replace the query string (no new history entry). */
  write(query: string): void;
  subscribe(onChange: () => void): () => void;
};

const historyListeners = new Set<() => void>();

/** The default adapter: `location.search` and `history.replaceState`, plus back/forward. */
export const historyAdapter: UrlAdapter = {
  read: () => (typeof window === "undefined" ? "" : window.location.search.replace(/^\?/, "")),
  write(query) {
    const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
    for (const l of historyListeners) l();
  },
  subscribe(onChange) {
    historyListeners.add(onChange);
    window.addEventListener("popstate", onChange);
    return () => {
      historyListeners.delete(onChange);
      window.removeEventListener("popstate", onChange);
    };
  },
};

export type UrlPatch = Record<string, string | number | null | undefined>;

export type UrlState = {
  get(key: string): string;
  /** Sets keys; blank, null and undefined remove them. Resets `page` unless the patch sets it. */
  set(patch: UrlPatch): void;
  params: URLSearchParams;
};

/**
 * `prefix` namespaces the keys ("orders.") so two tables on one page don't collide. A new filter
 * starts at page 1: `set` drops the page key unless the patch sets it.
 */
export function useUrlState({
  adapter = historyAdapter,
  prefix = "",
  pageKey = "page",
}: {
  adapter?: UrlAdapter;
  prefix?: string;
  pageKey?: string;
} = {}): UrlState {
  const query = useSyncExternalStore(adapter.subscribe, adapter.read, () => "");
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const get = useCallback((k: string) => params.get(prefix + k) ?? "", [params, prefix]);
  const set = useCallback(
    (patch: UrlPatch) => {
      const next = new URLSearchParams(adapter.read());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === "") next.delete(prefix + k);
        else next.set(prefix + k, String(v));
      }
      if (!(pageKey in patch)) next.delete(prefix + pageKey);
      adapter.write(next.toString());
    },
    [adapter, prefix, pageKey],
  );
  return { get, set, params };
}

/**
 * `?sort=name,-createdAt` as a sort list (a leading "-" is descending), and back. A key not in
 * `allowed` is dropped; with nothing left, `fallback`.
 */
export function sortFromUrl(
  value: string,
  allowed: readonly string[],
  fallback: SortSpec[] = [],
): SortSpec[] {
  const out = value
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p): SortSpec => (p.startsWith("-") ? { key: p.slice(1), dir: "desc" } : { key: p, dir: "asc" }))
    .filter((s) => allowed.includes(s.key));
  return out.length ? out : fallback;
}

export const sortToUrl = (sort: readonly SortSpec[]) =>
  sort.map((s) => (s.dir === "desc" ? `-${s.key}` : s.key)).join(",");
