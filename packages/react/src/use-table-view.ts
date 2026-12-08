/**
 * A table's view: which columns show, their order, widths and pins, the row density and the sort.
 * Changes save as the person makes them, per table and per `scope` (a user id keeps two people on
 * one computer apart). People can also save the current view under a name and switch between named
 * views. Storage is pluggable (`storage`), defaults to guarded `localStorage`, and `null` turns
 * saving off.
 */
import type { SortSpec } from "@kuameh/gridworks-core";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { usePersistence } from "./context";
import { defaultStorage, PREFIX, readJson, subscribe, type ViewStorage, writeJson } from "./storage";

export type Density = "compact" | "comfortable" | "spacious";

export type ViewState = {
  /** Every column id in display order (pinned columns are drawn first, in this order). */
  order: string[];
  hidden: string[];
  /** Widths someone set, in px. */
  sizes: Record<string, number>;
  /** Columns stuck to the start edge. */
  pinned: string[];
  density: Density;
  sorting: SortSpec[];
};

export type ViewDefaults = Partial<Pick<ViewState, "hidden" | "pinned" | "density" | "sorting" | "sizes">>;

type Stored = {
  v: 1;
  current: Partial<ViewState> | null;
  named: Record<string, Partial<ViewState>>;
  active: string | null;
};

export type UseTableViewOptions = {
  /** Names the table: "orders", "admin.people". */
  id: string;
  /** Every column id the table can show, in default order. */
  columns: readonly string[];
  defaults?: ViewDefaults;
  /** Keeps views apart per person: a user id. Default: GridworksProvider's scope, else "anon". */
  scope?: string | null;
  /** `null`: keep the view in memory only. Default: GridworksProvider's storage, else guarded localStorage. */
  storage?: ViewStorage | null;
};

export type TableView = {
  state: ViewState;
  /** Shown columns in drawn order: pinned first. */
  visible: string[];
  /** The view differs from the defaults. */
  customised: boolean;
  toggle(column: string, show?: boolean): void;
  /** Moves a column to another column's place, or by a number of steps (-1 = one earlier). */
  move(column: string, to: string | number): void;
  setOrder(order: string[]): void;
  setSize(column: string, px: number | null): void;
  setSizes(sizes: Record<string, number>): void;
  togglePin(column: string): void;
  setDensity(density: Density): void;
  setSorting(sorting: SortSpec[]): void;
  /** Back to the defaults (named views are kept). */
  reset(): void;
  /** Saved view names, A to Z. */
  views: string[];
  /** The named view last applied or saved, or null. */
  activeView: string | null;
  /** The active named view has been changed since it was applied. */
  activeViewModified: boolean;
  saveView(name: string): void;
  applyView(name: string): void;
  deleteView(name: string): void;
};

const EMPTY: Stored = { v: 1, current: null, named: {}, active: null };
const memory = new Map<string, Stored>();
const memoryStore: ViewStorage = {
  getItem: (k) => (memory.has(k) ? JSON.stringify(memory.get(k)) : null),
  setItem: (k, v) => void memory.set(k, JSON.parse(v) as Stored),
  removeItem: (k) => void memory.delete(k),
};

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Fits a saved state to today's columns: removed columns drop out, new ones are placed next to their default neighbour. */
function reconcile(
  saved: Partial<ViewState> | null | undefined,
  base: ViewState,
  columns: readonly string[],
): ViewState {
  if (!saved) return base;
  const known = (saved.order ?? []).filter((c) => columns.includes(c));
  const order = [...known];
  // A column added since the view was saved goes right after the column it follows by default.
  columns.forEach((c, i) => {
    if (order.includes(c)) return;
    const before = i > 0 ? order.indexOf(columns[i - 1] as string) : -1;
    order.splice(before + 1, 0, c);
  });
  const keep = (list: unknown) =>
    Array.isArray(list) ? list.filter((c): c is string => columns.includes(c)) : undefined;
  return {
    order,
    hidden: keep(saved.hidden) ?? base.hidden,
    sizes: Object.fromEntries(
      Object.entries(saved.sizes ?? {}).filter(([c, px]) => columns.includes(c) && typeof px === "number"),
    ),
    pinned: keep(saved.pinned) ?? base.pinned,
    density:
      saved.density === "compact" || saved.density === "comfortable" || saved.density === "spacious"
        ? saved.density
        : base.density,
    sorting: Array.isArray(saved.sorting)
      ? saved.sorting.filter((s) => columns.includes(s.key))
      : base.sorting,
  };
}

export function useTableView({ id, columns, defaults, ...own }: UseTableViewOptions): TableView {
  const { scope, storage } = usePersistence(own.scope, own.storage);
  const store = storage === null ? memoryStore : (storage ?? defaultStorage);
  const key = `${PREFIX}view:v1:${scope ?? "anon"}:${id}`;
  const colKey = columns.join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the joined lists so new arrays with the same items don't rebuild
  const base = useMemo<ViewState>(
    () => ({
      order: [...columns],
      hidden: defaults?.hidden ?? [],
      sizes: defaults?.sizes ?? {},
      pinned: defaults?.pinned ?? [],
      density: defaults?.density ?? "comfortable",
      sorting: defaults?.sorting ?? [],
    }),
    [colKey, JSON.stringify(defaults ?? null)],
  );
  // The server render (and a browser without storage) uses the defaults; the saved view arrives
  // after hydration without a mismatch.
  const stored =
    useSyncExternalStore(
      subscribe,
      () => readJson<Stored>(store, key),
      () => null,
    ) ?? EMPTY;
  // biome-ignore lint/correctness/useExhaustiveDependencies: columns is represented by colKey
  const state = useMemo(() => reconcile(stored.current, base, columns), [stored.current, base, colKey]);

  const write = useCallback((next: Stored) => writeJson(store, key, next), [store, key]);
  const update = useCallback(
    (patch: Partial<ViewState>) => write({ ...stored, current: { ...state, ...patch } }),
    [write, stored, state],
  );

  const visible = useMemo(() => {
    const shown = state.order.filter((c) => !state.hidden.includes(c));
    return [
      ...shown.filter((c) => state.pinned.includes(c)),
      ...shown.filter((c) => !state.pinned.includes(c)),
    ];
  }, [state]);

  const activeNamed = stored.active ? stored.named[stored.active] : undefined;

  return {
    state,
    visible,
    customised: !sameJson(state, base),
    toggle(column, show) {
      const hide = show === undefined ? !state.hidden.includes(column) : !show;
      // Never hide the last column.
      if (hide && visible.length <= 1 && visible.includes(column)) return;
      update({
        hidden: hide ? [...new Set([...state.hidden, column])] : state.hidden.filter((c) => c !== column),
      });
    },
    move(column, to) {
      const from = state.order.indexOf(column);
      if (from < 0) return;
      const order = state.order.filter((c) => c !== column);
      const index =
        typeof to === "number"
          ? Math.max(0, Math.min(order.length, from + to))
          : order.indexOf(to) + (state.order.indexOf(to) > from ? 1 : 0);
      if (typeof to === "string" && !order.includes(to)) return;
      order.splice(index, 0, column);
      update({ order });
    },
    setOrder: (order) => update({ order }),
    setSize(column, px) {
      const sizes = { ...state.sizes };
      if (px === null) delete sizes[column];
      else sizes[column] = Math.round(px);
      update({ sizes });
    },
    setSizes: (sizes) =>
      update({ sizes: Object.fromEntries(Object.entries(sizes).map(([c, px]) => [c, Math.round(px)])) }),
    togglePin: (column) =>
      update({
        pinned: state.pinned.includes(column)
          ? state.pinned.filter((c) => c !== column)
          : [...state.pinned, column],
      }),
    setDensity: (density) => update({ density }),
    setSorting: (sorting) => update({ sorting }),
    reset: () => write({ ...stored, current: null, active: null }),
    views: Object.keys(stored.named).sort((a, b) => a.localeCompare(b)),
    activeView: stored.active,
    activeViewModified: !!activeNamed && !sameJson(reconcile(activeNamed, base, columns), state),
    saveView(name) {
      const n = name.trim();
      if (!n) return;
      write({ ...stored, current: state, named: { ...stored.named, [n]: state }, active: n });
    },
    applyView(name) {
      const v = stored.named[name];
      if (v) write({ ...stored, current: v, active: name });
    },
    deleteView(name) {
      const { [name]: _gone, ...named } = stored.named;
      write({ ...stored, named, active: stored.active === name ? null : stored.active });
    },
  };
}

/** A small remembered choice (the export format), stored like views, with the same scope and storage defaults. */
export function useRememberedChoice<T extends string>(
  name: string,
  fallback: T,
  options: { scope?: string | null; storage?: ViewStorage | null } = {},
): [T, (value: T) => void] {
  const { scope, storage } = usePersistence(options.scope, options.storage);
  const store = storage === null ? memoryStore : (storage ?? defaultStorage);
  const key = `${PREFIX}choice:v1:${scope ?? "anon"}:${name}`;
  const saved = useSyncExternalStore(
    subscribe,
    () => readJson<T>(store, key),
    () => null,
  );
  return [saved ?? fallback, useCallback((v: T) => writeJson(store, key, v), [store, key])];
}
