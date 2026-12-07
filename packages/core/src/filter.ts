import type { ColumnDef, ColumnRegistry } from "./columns";
import { compareKeys, type SortSpec, sortKeyOf, sortRows } from "./sort";

export type FilterOp =
  | "eq"
  | "neq"
  | "contains"
  | "startsWith"
  | "in"
  | "notIn"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "empty"
  | "notEmpty";

/**
 * One column filter. Comparisons use the column's type: dates and numbers compare as values, text
 * without regard to case. `between` takes `[from, to]`, both ends included; `in`/`notIn` take an
 * array; `empty`/`notEmpty` take no value.
 */
export type Filter = { key: string; op?: FilterOp; value?: unknown };

export type Query = {
  /** Free text, matched against every searchable column. */
  search?: string;
  filters?: readonly Filter[];
  /** App-specific parameters for the registry's own `match` (usually the URL's). */
  params?: Readonly<Record<string, string | undefined>>;
};

/** True when the search (trimmed, any case) is in any of the values. A blank search matches everything. */
export const textMatch = (search: string | undefined | null, ...values: unknown[]) => {
  const t = search?.trim().toLowerCase();
  if (!t) return true;
  return values.some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(t));
};

const searchableOf = <Row>(c: ColumnDef<Row>) =>
  c.searchable ?? (c.type === undefined || c.type === "text" || c.type === "id");

function test<Row>(col: ColumnDef<Row>, raw: unknown, f: Filter): boolean {
  const op = f.op ?? "eq";
  const v = sortKeyOf(raw, col.type);
  if (op === "empty") return v === null;
  if (op === "notEmpty") return v !== null;
  const key = (x: unknown) => sortKeyOf(x, col.type);
  if (op === "in" || op === "notIn") {
    const list = (Array.isArray(f.value) ? f.value : [f.value]).map(key);
    const hit = list.some((x) => x === v);
    return op === "in" ? hit : !hit;
  }
  if (op === "contains" || op === "startsWith") {
    const needle = String(f.value ?? "").toLowerCase();
    const hay = raw === null || raw === undefined ? "" : String(raw).toLowerCase();
    return op === "contains" ? hay.includes(needle) : hay.startsWith(needle);
  }
  if (op === "between") {
    const [from, to] = Array.isArray(f.value) ? f.value : [];
    if (v === null) return false;
    const lo = key(from);
    const hi = key(to);
    return (lo === null || compareKeys(v, lo) >= 0) && (hi === null || compareKeys(v, hi) <= 0);
  }
  const target = key(f.value);
  if (op === "eq") return v === target;
  if (op === "neq") return v !== target;
  if (v === null || target === null) return false;
  const c = compareKeys(v, target);
  return op === "gt" ? c > 0 : op === "gte" ? c >= 0 : op === "lt" ? c < 0 : c <= 0;
}

/**
 * Whether one row passes the query: the search over searchable columns, every column filter (a
 * filter on an unknown column is ignored), then the registry's own `match` with `params`.
 */
export function matchRow<Row>(
  registry: Pick<ColumnRegistry<Row>, "columns" | "match">,
  row: Row,
  query: Query = {},
): boolean {
  if (query.search?.trim()) {
    const values = registry.columns.filter(searchableOf).map((c) => c.value(row));
    if (!textMatch(query.search, ...values)) return false;
  }
  for (const f of query.filters ?? []) {
    const col = registry.columns.find((c) => c.key === f.key);
    if (col && !test(col, col.value(row), f)) return false;
  }
  return registry.match ? registry.match(row, query.params ?? {}) : true;
}

/** The rows that pass `matchRow`, in their order. */
export function matchRows<Row>(
  registry: Pick<ColumnRegistry<Row>, "columns" | "match">,
  rows: readonly Row[],
  query: Query = {},
): Row[] {
  return rows.filter((r) => matchRow(registry, r, query));
}

export type RowsRequest = Query & {
  sort?: SortSpec | readonly SortSpec[];
  /** Zero-based. */
  pageIndex?: number;
  /** Omit for every row. */
  pageSize?: number;
};

export type RowsPage<Row> = {
  rows: Row[];
  /** Rows matching the query, across every page. */
  total: number;
  pageIndex: number;
  pageCount: number;
};

/**
 * Filter, sort and page in one call: what a server endpoint (or a fake one) does with a request
 * from a table in server mode, and what client mode does in the browser. An out-of-range page is
 * clamped to the last one.
 */
export function queryRows<Row>(
  registry: Pick<ColumnRegistry<Row>, "columns" | "match" | "defaultSort">,
  rows: readonly Row[],
  request: RowsRequest = {},
): RowsPage<Row> {
  const matched = sortRows(registry, matchRows(registry, rows, request), request.sort);
  const total = matched.length;
  if (!request.pageSize) return { rows: matched, total, pageIndex: 0, pageCount: 1 };
  const pageCount = Math.max(1, Math.ceil(total / request.pageSize));
  const pageIndex = Math.min(Math.max(0, request.pageIndex ?? 0), pageCount - 1);
  const start = pageIndex * request.pageSize;
  return { rows: matched.slice(start, start + request.pageSize), total, pageIndex, pageCount };
}
