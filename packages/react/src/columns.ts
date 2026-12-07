import type { ColumnMeta, ColumnRegistry, ColumnType, RegistryMeta } from "@kuameh/gridworks-core";
import type { ReactNode } from "react";

/** Where a column sits on a card when the table is narrow. */
export type CardSlot = "title" | "badge" | "meta" | "line";

export type TableColumn<T> = {
  /** Unique; the registry key when the column exports. */
  id: string;
  /** Header text, also the view menu's label. */
  header: string;
  /** Renders the cell. Default: the column's `value` as text. */
  cell?: (row: T) => ReactNode;
  /** The raw value: client mode sorts, filters and searches by it. */
  value?: (row: T) => unknown;
  /** number and money: tabular figures, aligned to the end. id: monospace. date: muted. Default text. */
  type?: ColumnType;
  /** Overrides the alignment the type gives. */
  align?: "start" | "center" | "end";
  /** Default width in px. People can drag or key it wider; their width is saved in the view. */
  size?: number;
  minSize?: number;
  maxSize?: number;
  /** Takes the spare width (one per table, usually the longest text). */
  grow?: boolean;
  /** Default: true when the column has a `value` or the table is in server mode. */
  sortable?: boolean;
  /** Default true. False keeps it out of client-side search. */
  searchable?: boolean;
  /** false keeps it out of the view menu (always shown). */
  hideable?: boolean;
  /** Registry keys "Current columns" exports for this column. Default: [id] when the registry has it. */
  exportKeys?: string[];
  /** Wrap long text instead of truncating it. */
  wrap?: boolean;
  /** Card mode slot. Default: the first column is the title, the rest are lines. false: not on the card. */
  card?: CardSlot | false;
  /** Classes on this column's body cells. */
  className?: string;
  /** Classes on this column's header cell. */
  headerClassName?: string;
};

const DEFAULT_SIZE: Record<ColumnType, number> = {
  id: 140,
  date: 132,
  number: 112,
  money: 128,
  text: 180,
  boolean: 96,
};
export const sizeOf = (c: Pick<TableColumn<unknown>, "size" | "type">) =>
  c.size ?? DEFAULT_SIZE[c.type ?? "text"];
export const alignOf = (c: Pick<TableColumn<unknown>, "align" | "type">) =>
  c.align ?? (c.type === "number" || c.type === "money" ? "end" : "start");

export type ColumnOverrides<T> = Partial<Omit<TableColumn<T>, "id">>;

type Source<T> = ColumnRegistry<T> | RegistryMeta | readonly ColumnMeta[];

const isRegistry = <T>(s: Source<T>): s is ColumnRegistry<T> =>
  !Array.isArray(s) && "columns" in s && s.columns.some((c) => "value" in c && typeof c.value === "function");

/**
 * Table columns from a core registry (or its `columnMeta`): the header, type and sortability come
 * from the registry, so the view menu, the export and the server can't disagree.
 *
 * Without `defs`, every registry column, in registry order, with `hidden` ones hidden by the view's
 * defaults (see `hiddenByDefault`). With `defs`, the keys of `defs` in their order; a key the
 * registry doesn't have is a UI-only column (actions, progress bars): give it a `header` and `cell`.
 * From a full registry, each column also gets the registry's `value`, so client mode sorts and
 * searches by exactly what the export writes.
 */
export function columnsFrom<T>(
  source: Source<T>,
  defs?: Record<string, ColumnOverrides<T>>,
): TableColumn<T>[] {
  const metas: readonly (ColumnMeta | ColumnRegistry<T>["columns"][number])[] = Array.isArray(source)
    ? source
    : (source as RegistryMeta).columns;
  const getters = isRegistry(source) ? new Map(source.columns.map((c) => [c.key, c.value])) : undefined;
  const make = (id: string, d: ColumnOverrides<T> = {}): TableColumn<T> => {
    const m = metas.find((c) => c.key === id);
    const value = d.value ?? getters?.get(id);
    const type = d.type ?? m?.type;
    return {
      ...d,
      id,
      header: d.header ?? m?.label ?? id,
      ...(type && { type }),
      ...(value && { value }),
      sortable: d.sortable ?? (m ? m.sortable !== false : !!value),
      exportKeys: d.exportKeys ?? (m ? [id] : []),
    };
  };
  if (defs) return Object.entries(defs).map(([id, d]) => make(id, d));
  return metas.map((m) => make(m.key));
}

/** The registry's `hidden` columns: pass as `useTableView({ defaults: { hidden } })`. */
export function hiddenByDefault(source: Source<unknown>): string[] {
  const metas = Array.isArray(source) ? source : (source as RegistryMeta).columns;
  return metas.filter((c: { hidden?: boolean }) => c.hidden).map((c: { key: string }) => c.key);
}

/** The registry keys a "Current columns" export writes for the columns on screen, in order. */
export function exportKeysOf<T>(columns: readonly TableColumn<T>[], visible: readonly string[]): string[] {
  return [...new Set(visible.flatMap((id) => columns.find((c) => c.id === id)?.exportKeys ?? []))];
}
