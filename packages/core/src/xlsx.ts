/**
 * `@kuameh/gridworks-core/xlsx`: Excel (.xlsx) writing, on write-excel-file. A separate entry so a
 * browser that only needs CSV never downloads the writer; `runExport` loads it on demand.
 *
 * Cells are typed by the column type. `id` columns are text with the "@" (Text) number format,
 * blank cells included, so a phone or account number typed into an exported template keeps its
 * leading zeros. Text is always written as a string, never as a formula, so `=…` stays text.
 */
import writeXlsxFile from "write-excel-file/universal";
import type { ColumnType } from "./columns";
import type { ExportTable } from "./export";

export type XlsxOptions = {
  /** Max 31 characters; longer names are cut. Default "Sheet1". */
  sheetName?: string;
  /** Bold, frozen header row. Default true. */
  stickyHeader?: boolean;
};

type Cell = {
  type?: typeof String | typeof Number | typeof Date | typeof Boolean;
  value?: unknown;
  format?: string;
  fontWeight?: "bold";
} | null;

const isBlank = (v: unknown) => v === undefined || v === null || v === "";

function toDate(v: unknown): Date | undefined {
  const d = v instanceof Date ? v : new Date(typeof v === "number" ? v : String(v));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function cell(type: ColumnType, v: unknown): Cell {
  if (type === "id") return { type: String, format: "@", value: isBlank(v) ? "" : String(v) };
  if (isBlank(v)) return null;
  if ((type === "number" || type === "money") && typeof v === "number" && Number.isFinite(v))
    return { type: Number, value: v, ...(type === "money" && { format: "#,##0.00" }) };
  if (type === "date") {
    const d = toDate(v);
    if (d) {
      const midnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
      return { type: Date, value: d, format: midnight ? "yyyy-mm-dd" : "yyyy-mm-dd hh:mm" };
    }
  }
  if (typeof v === "boolean") return { type: Boolean, value: v };
  return { type: String, value: v instanceof Date ? v.toISOString() : String(v) };
}

const width = (text: string) => Math.min(60, Math.max(10, text.length + 2));

/** An export table as .xlsx bytes. */
export async function toXlsx(table: ExportTable, options: XlsxOptions = {}): Promise<Uint8Array> {
  const header = table.columns.map((c) => ({ type: String, value: c.header, fontWeight: "bold" as const }));
  const body = table.rows.map((r) => table.columns.map((c, i) => cell(c.type, r[i])));
  const sample = table.rows.slice(0, 200);
  const columns = table.columns.map((c, i) => ({
    width: Math.max(width(c.header), ...sample.map((r) => width(isBlank(r[i]) ? "" : String(r[i])))),
  }));
  const sheet = (options.sheetName ?? "Sheet1").replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1";
  const blob = await writeXlsxFile(
    [header, ...body] as never,
    {
      columns,
      sheet,
      ...(options.stickyHeader !== false && { stickyRowsCount: 1 }),
    } as never,
  ).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}
