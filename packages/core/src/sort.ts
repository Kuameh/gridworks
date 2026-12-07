import type { ColumnDef, ColumnRegistry, ColumnType } from "./columns";

export type SortDirection = "asc" | "desc";
export type SortSpec = { key: string; dir: SortDirection };

type SortKey = number | string | boolean | null;

/** A cell value as something comparable: dates and numbers as numbers, text lower-cased, blanks as null. */
export function sortKeyOf(value: unknown, type: ColumnType = "text"): SortKey {
  if (value === undefined || value === null || value === "") return null;
  if (type === "date") {
    const t =
      value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(String(value));
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === "number") return Number.isNaN(value) ? null : value;
  if (typeof value === "boolean") return value;
  if (value instanceof Date) return value.getTime();
  if ((type === "number" || type === "money") && typeof value === "string") {
    const n = Number(value.replace(/[\s,]/g, ""));
    if (!Number.isNaN(n)) return n;
  }
  return String(value).toLowerCase();
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Compares two sort keys ascending. Blanks (null) are not handled here; callers put them last. */
export function compareKeys(a: Exclude<SortKey, null>, b: Exclude<SortKey, null>): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return a === b ? 0 : a ? -1 : 1;
  return collator.compare(String(a), String(b));
}

/**
 * Sorts rows by one or more registry columns, by each column's `value`. Numbers and dates sort by
 * value, text A to Z with numbers in it compared as numbers ("Item 2" before "Item 10"), and blanks
 * always last whichever way the sort runs. Stable: equal rows keep their order. An unknown or
 * unsortable key falls back to the registry's `defaultSort`, then to the rows as given.
 *
 * The same function sorts the rows on screen and the rows of an export, so both orders agree.
 */
export function sortRows<Row>(
  registry: Pick<ColumnRegistry<Row>, "columns" | "defaultSort">,
  rows: readonly Row[],
  sort: SortSpec | readonly SortSpec[] | undefined,
): Row[] {
  const specs = (Array.isArray(sort) ? sort : sort ? [sort] : []) as readonly SortSpec[];
  const usable = (s: SortSpec) => registry.columns.find((c) => c.key === s.key && c.sortable !== false);
  let picked = specs
    .map((s) => ({ s, c: usable(s) }))
    .filter((x): x is { s: SortSpec; c: ColumnDef<Row> } => !!x.c);
  if (!picked.length && registry.defaultSort) {
    const c = usable(registry.defaultSort);
    if (c) picked = [{ s: registry.defaultSort, c }];
  }
  if (!picked.length) return [...rows];
  const keyed = rows.map((row, i) => ({ row, i, k: picked.map(({ c }) => sortKeyOf(c.value(row), c.type)) }));
  keyed.sort((a, b) => {
    for (let n = 0; n < picked.length; n++) {
      const x = a.k[n] ?? null;
      const y = b.k[n] ?? null;
      if (x === null || y === null) {
        if (x === y) continue;
        return x === null ? 1 : -1;
      }
      const c = compareKeys(x, y);
      if (c) return picked[n]?.s.dir === "desc" ? -c : c;
    }
    return a.i - b.i;
  });
  return keyed.map((x) => x.row);
}

/**
 * Reads `?sort=key&dir=asc` style input into a sort the registry allows. An unknown key falls back
 * to `fallback` (the registry's default sort); a missing direction is the fallback's for the
 * default key, otherwise ascending.
 */
export function parseSort<Row>(
  registry: Pick<ColumnRegistry<Row>, "columns" | "defaultSort">,
  input: { sort?: string | null; dir?: string | null },
  fallback: SortSpec | undefined = registry.defaultSort,
): SortSpec | undefined {
  const ok = input.sort && registry.columns.some((c) => c.key === input.sort && c.sortable !== false);
  const key = ok ? (input.sort as string) : fallback?.key;
  if (!key) return undefined;
  const dir: SortDirection =
    input.dir === "asc" || input.dir === "desc" ? input.dir : key === fallback?.key ? fallback.dir : "asc";
  return { key, dir };
}
