/**
 * The exporter: a registry, the rows (in hand, or fetched page by page), the caller's choice of
 * preset or columns, and a format → a CSV or Excel file. It runs the same in a browser (export what
 * the table holds) and on a server (export every row matching the filters). Everything the caller
 * chose is checked before any row is read, so a bad request fails fast and says why.
 */
import { type ColumnDef, type ColumnRegistry, type ColumnType, type Preset, presetKey } from "./columns";
import { type CsvOptions, toCsv } from "./csv";
import { GridworksError } from "./errors";
import { matchRows, type Query } from "./filter";
import { type SortSpec, sortRows } from "./sort";

export type ExportFormat = "csv" | "xlsx";

export const EXPORT_CONTENT_TYPES: Record<ExportFormat, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** A finished table of cells, before it becomes a file. `toCsv` and `toXlsx` both take it. */
export type ExportTable = {
  columns: { key: string; header: string; type: ColumnType }[];
  rows: unknown[][];
};

export type PickedColumn<Row> = {
  key: string;
  header: string;
  type: ColumnType;
  value: (row: Row) => unknown;
};

/** Checks a format string. Anything but `csv` or `xlsx` is refused, by name. */
export function exportFormat(raw: string | undefined | null): ExportFormat {
  if (!raw || raw === "csv") return "csv";
  if (raw === "xlsx") return "xlsx";
  throw new GridworksError(
    "unknown_format",
    `"${raw}" isn't a file format we can export. Choose CSV or Excel.`,
    {
      format: raw,
      allowed: ["csv", "xlsx"],
    },
  );
}

/** The preset with this id, or a `unknown_preset` error naming the ones that exist. */
export function findPreset<Row>(registry: ColumnRegistry<Row>, id: string): Preset<Row> {
  const p = registry.presets.find((x) => x.id === id);
  if (!p)
    throw new GridworksError("unknown_preset", `There's no "${id}" export for ${registry.noun[1]}.`, {
      preset: id,
      allowed: registry.presets.map((x) => x.id),
    });
  return p;
}

const blank = () => "";

/**
 * The columns to write: the preset's; else `columnIds` in that order (duplicates dropped, unknown
 * keys refused by name); else every column that isn't `hidden`.
 */
export function pickColumns<Row>(
  registry: ColumnRegistry<Row>,
  choice: { preset?: string | Preset<Row>; columnIds?: readonly string[] } = {},
): PickedColumn<Row>[] {
  const byKey = new Map(registry.columns.map((c) => [c.key, c]));
  const from = (c: ColumnDef<Row>): PickedColumn<Row> => ({
    key: c.key,
    header: c.header ?? c.label,
    type: c.type ?? "text",
    value: c.value,
  });
  const preset = typeof choice.preset === "string" ? findPreset(registry, choice.preset) : choice.preset;
  if (preset) {
    if (preset.columns === "all") return registry.columns.map(from);
    if (preset.columns === "default") return registry.columns.filter((c) => !c.hidden).map(from);
    return preset.columns.map((pc) => {
      const def = byKey.get(presetKey(pc));
      const o = typeof pc === "string" ? { key: pc } : pc;
      return {
        key: o.key,
        header: ("header" in o && o.header) || (def ? (def.header ?? def.label) : o.key),
        type: ("type" in o && o.type) || def?.type || "text",
        value: ("value" in o && o.value) || def?.value || blank,
      };
    });
  }
  const ids = [...new Set((choice.columnIds ?? []).map((k) => k.trim()).filter(Boolean))];
  if (!ids.length) {
    const cols = registry.columns.filter((c) => !c.hidden).map(from);
    if (!cols.length)
      throw new GridworksError("no_columns", "Choose at least one column to export.", { table: registry.id });
    return cols;
  }
  const unknown = ids.filter((k) => !byKey.has(k));
  if (unknown.length)
    throw new GridworksError(
      "unknown_columns",
      `${unknown.length === 1 ? "This column doesn't" : "These columns don't"} exist for ${registry.noun[1]}: ${unknown.join(", ")}.`,
      { unknown, allowed: registry.columns.map((c) => c.key) },
    );
  return ids.map((k) => from(byKey.get(k) as ColumnDef<Row>));
}

/** Rows through the picked columns' getters: the cells of the file. */
export function buildTable<Row>(columns: readonly PickedColumn<Row>[], rows: readonly Row[]): ExportTable {
  return {
    columns: columns.map(({ key, header, type }) => ({ key, header, type })),
    rows: rows.map((r) => columns.map((c) => c.value(r))),
  };
}

/** CSV cells: dates as ISO instants (or plain dates at midnight UTC), booleans as Yes/No. */
function csvValue(type: ColumnType, v: unknown): unknown {
  if (v === undefined || v === null || v === "") return "";
  if (type === "date") {
    const d = v instanceof Date ? v : new Date(typeof v === "number" ? v : String(v));
    if (Number.isNaN(d.getTime())) return String(v);
    const iso = d.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
  }
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if ((type === "number" || type === "money") && typeof v === "number") return v;
  return typeof v === "string" ? v : String(v);
}

/** An export table as CSV text. */
export function tableToCsv(table: ExportTable, options: CsvOptions = {}): string {
  return toCsv(
    {
      headers: table.columns.map((c) => c.header),
      rows: table.rows.map((r) => r.map((v, i) => csvValue(table.columns[i]?.type ?? "text", v))),
    },
    options,
  );
}

/** "people" + "template" + 2026-03-31 → "people-template-2026-03-31". */
export function exportFileName(
  parts: readonly (string | undefined | null)[],
  date: Date | false = new Date(),
) {
  return [...parts, date ? date.toISOString().slice(0, 10) : undefined]
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export type FetchPageRequest = {
  pageIndex: number;
  pageSize: number;
  /** The caller's query with the preset's on top. Apply it on your server. */
  query: Query;
  sort?: SortSpec;
  signal?: AbortSignal;
};

/** Return fewer than `pageSize` rows (or `done: true`) to end the export. */
export type FetchPage<Row> = (
  request: FetchPageRequest,
) => Promise<readonly Row[] | { rows: readonly Row[]; done?: boolean }>;

export type RunExportOptions<Row> = {
  /** The registry. */
  columns: ColumnRegistry<Row>;
  /** The rows in hand. The query and sort are applied to them (as `matchRows`/`sortRows` do). */
  rows?: readonly Row[];
  /** Or fetch them page by page; the fetcher applies the query and sort itself. */
  fetchPage?: FetchPage<Row>;
  /** Default 1,000. */
  pageSize?: number;
  /** A preset id (or the preset itself) ... */
  preset?: string | Preset<Row>;
  /** ... or registry keys in file order. Neither: every column that isn't `hidden`. */
  columnIds?: readonly string[];
  /** `csv` or `xlsx`. A string from a request is checked. Default `csv`. */
  format?: ExportFormat | string;
  query?: Query;
  sort?: SortSpec;
  /** Without the extension. Default: `<preset file or registry file>-<date>`. */
  fileName?: string;
  /** The date in the default file name; false leaves it out. Default today. */
  date?: Date | false;
  /** Refuse an export of more rows than this. Default 100,000. */
  maxRows?: number;
  /** CSV only. */
  csv?: CsvOptions;
  /** xlsx only: the sheet's name. Default: the plural noun. */
  sheetName?: string;
  signal?: AbortSignal;
  /** Rows read so far, after each page. */
  onProgress?: (rows: number) => void;
};

export type ExportFile = {
  fileName: string;
  format: ExportFormat;
  contentType: string;
  /** Rows written (header not counted). */
  rows: number;
  /** The registry keys written, in order. */
  columns: string[];
  body: Uint8Array;
  /** The file as a Blob, ready for a download link or a `Response`. */
  toBlob(): Blob;
};

const abortError = () => new DOMException("The export was cancelled.", "AbortError");

/**
 * One export, start to finish. Checks the format, preset and columns first; reads the rows (all at
 * once, or page by page until a short page); refuses more than `maxRows`; writes the file.
 * The Excel writer loads only when an Excel file is asked for.
 */
export async function runExport<Row>(options: RunExportOptions<Row>): Promise<ExportFile> {
  const { columns: registry } = options;
  const format = exportFormat(options.format);
  const preset =
    typeof options.preset === "string" ? findPreset(registry, options.preset) : (options.preset ?? undefined);
  const picked = pickColumns(registry, {
    ...(preset && { preset }),
    ...(options.columnIds && { columnIds: options.columnIds }),
  });
  const maxRows = options.maxRows ?? 100_000;
  const query: Query = {
    ...options.query,
    ...preset?.query,
    filters: [...(options.query?.filters ?? []), ...(preset?.query?.filters ?? [])],
    params: { ...options.query?.params, ...preset?.query?.params },
  };
  const sort = preset?.sort ?? options.sort ?? registry.defaultSort;
  const tooMany = (n: number) =>
    new GridworksError(
      "too_many_rows",
      `That's more than ${maxRows.toLocaleString("en")} ${registry.noun[1]} for one file. Narrow the filters and export again.`,
      { rows: n, limit: maxRows },
    );

  let rows: Row[];
  if (options.rows) {
    rows = sortRows(registry, matchRows(registry, options.rows, query), sort);
    if (rows.length > maxRows) throw tooMany(rows.length);
  } else if (options.fetchPage) {
    const pageSize = options.pageSize ?? 1000;
    rows = [];
    for (let pageIndex = 0; ; pageIndex++) {
      if (options.signal?.aborted) throw abortError();
      const res = await options.fetchPage({
        pageIndex,
        pageSize,
        query,
        ...(sort && { sort }),
        ...(options.signal && { signal: options.signal }),
      });
      const page = Array.isArray(res) ? (res as readonly Row[]) : (res as { rows: readonly Row[] }).rows;
      const done = Array.isArray(res) ? false : !!(res as { done?: boolean }).done;
      rows.push(...page);
      options.onProgress?.(rows.length);
      if (rows.length > maxRows) throw tooMany(rows.length);
      if (done || page.length < pageSize) break;
    }
  } else {
    rows = [];
  }

  const table = buildTable(picked, rows);
  const name =
    options.fileName ??
    exportFileName(
      [preset?.fileName ?? (preset ? `${registry.fileName}-${preset.id}` : registry.fileName)],
      options.date,
    );
  let body: Uint8Array;
  if (format === "csv") {
    body = new TextEncoder().encode(tableToCsv(table, options.csv));
  } else {
    const { toXlsx } = await import("./xlsx");
    body = await toXlsx(table, { sheetName: options.sheetName ?? registry.noun[1] });
  }
  const contentType = EXPORT_CONTENT_TYPES[format];
  return {
    fileName: `${name}.${format}`,
    format,
    contentType,
    rows: rows.length,
    columns: picked.map((c) => c.key),
    body,
    toBlob: () => new Blob([body as BlobPart], { type: contentType }),
  };
}
