/**
 * `@kuameh/gridworks-core/upload`: reads an uploaded CSV or Excel (.xlsx) file into rows, maps its
 * headers to an import schema and checks every cell. A separate entry so the Excel reader is only
 * bundled where uploads are read. Runs in browsers and in Node.
 *
 * Every limit is checked before the file is parsed:
 * - `maxBytes`: the file as uploaded (default 5 MB).
 * - A workbook is a zip, and a small zip can be built to unpack to gigabytes (a "zip bomb"). Before
 *   the Excel reader sees it, the zip is unpacked as a stream and what actually comes out is
 *   counted (sizes written in a zip's headers can lie), stopping at `maxUnpackedBytes` (default
 *   20 MB) or `maxEntries` files (default 200).
 * - `maxRows` data rows (default 50,000).
 *
 * Excel: one sheet (the first by default), row 1 is the header row, blank rows at the bottom are
 * dropped, and every cell is read as text, so a number in a Text-formatted cell keeps its leading
 * zeros. Old .xls files are refused with a sentence that says how to fix it.
 */
import { Unzip, UnzipInflate } from "fflate";
import { readSheet } from "read-excel-file/universal";
import { parseCsv } from "./csv";
import { GridworksError } from "./errors";
import {
  type FieldValue,
  type UploadIssue,
  type UploadRecord,
  type UploadSchema,
  type ValidationMessages,
  validateRows,
} from "./schema";

export type UploadFormat = "csv" | "xlsx";

/** A File or Blob, raw bytes, CSV text, or any of those with the file's name (used to tell formats apart). */
export type UploadInput =
  | Blob
  | ArrayBuffer
  | Uint8Array
  | string
  | { name?: string; data: Blob | ArrayBuffer | Uint8Array | string };

export type UploadLimits = {
  /** Default 5 MB. */
  maxBytes?: number;
  /** Default 20 MB. */
  maxUnpackedBytes?: number;
  /** Default 200. */
  maxEntries?: number;
  /** Default 50,000. */
  maxRows?: number;
};

export const DEFAULT_UPLOAD_LIMITS: Required<UploadLimits> = {
  maxBytes: 5 * 1024 * 1024,
  maxUnpackedBytes: 20 * 1024 * 1024,
  maxEntries: 200,
  maxRows: 50_000,
};

export type ReadUploadOptions<K extends string = string> = UploadLimits & {
  schema?: UploadSchema<K>;
  /** Skip detection. By default the bytes decide (a zip is .xlsx), then the file name. */
  format?: UploadFormat;
  /** Excel: sheet number (1-based) or name. Default 1. */
  sheet?: number | string;
  /** CSV: default detected from the header line (comma, semicolon or tab). */
  delimiter?: string;
  messages?: Partial<ValidationMessages>;
};

export type UploadResult<K extends string = string> = {
  format: UploadFormat;
  /** The header row as written in the file. */
  headers: string[];
  /** Every data row with its spreadsheet row number, parsed data and issues. */
  records: UploadRecord<K>[];
  /** The data of every row without an issue. */
  valid: Record<K, FieldValue>[];
  /** Every cell problem, in row order. Empty when the file is clean. */
  issues: UploadIssue[];
  /** Headers the schema doesn't take (ignored). */
  unknownHeaders: string[];
};

const NOT_A_WORKBOOK =
  "This file isn't an Excel workbook we can read. Open it in Excel, save it as an Excel Workbook (.xlsx) or CSV, and upload it again.";

const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0];
const startsWith = (b: Uint8Array, sig: number[]) => sig.every((x, i) => b[i] === x);

const mb = (n: number) => `${Math.round((n / 1024 / 1024) * 10) / 10} MB`;

async function bytesOf(data: Blob | ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(await data.arrayBuffer());
}

/**
 * Unpacks the zip as a stream, counting entries and decompressed bytes, and throws as soon as
 * either passes its limit. Nothing is kept: this only measures.
 */
export function assertUnpacksSmall(
  bytes: Uint8Array,
  limits: Pick<UploadLimits, "maxUnpackedBytes" | "maxEntries"> = {},
) {
  const maxUnpacked = limits.maxUnpackedBytes ?? DEFAULT_UPLOAD_LIMITS.maxUnpackedBytes;
  const maxEntries = limits.maxEntries ?? DEFAULT_UPLOAD_LIMITS.maxEntries;
  let unpacked = 0;
  let entries = 0;
  const unzip = new Unzip((entry) => {
    if (++entries > maxEntries)
      throw new GridworksError(
        "too_many_entries",
        "This Excel file has too many parts to read. Save it again as a plain workbook or as CSV, and upload it again.",
        { limit: maxEntries },
      );
    entry.ondata = (err, chunk) => {
      if (err) throw err;
      unpacked += chunk.length;
      if (unpacked > maxUnpacked)
        throw new GridworksError(
          "unpacked_too_large",
          "This Excel file is too large to read. Delete unused sheets and formatting, or save it as CSV, and upload it again.",
          { limit: maxUnpacked, unpackedAtLeast: unpacked },
        );
    };
    entry.start();
  });
  unzip.register(UnzipInflate);
  try {
    unzip.push(bytes, true);
  } catch (e) {
    if (e instanceof GridworksError) throw e;
    throw new GridworksError("unreadable_file", NOT_A_WORKBOOK, { format: "xlsx", reason: "zip" });
  }
}

const cellText = (v: unknown) =>
  v === null || v === undefined
    ? ""
    : v instanceof Date
      ? dateText(v)
      : typeof v === "string"
        ? v
        : String(v);
const dateText = (d: Date) => {
  const iso = d.toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
};

async function readXlsxRows(bytes: Uint8Array, options: ReadUploadOptions<string>): Promise<string[][]> {
  if (startsWith(bytes, OLE))
    throw new GridworksError(
      "unsupported_file",
      "This is an old Excel file (.xls). Open it in Excel, save it as an Excel Workbook (.xlsx) or CSV, and upload it again.",
      { format: "xls" },
    );
  if (!startsWith(bytes, ZIP))
    throw new GridworksError("unreadable_file", NOT_A_WORKBOOK, { format: "unknown" });
  assertUnpacksSmall(bytes, options);
  let sheet: unknown[][];
  try {
    sheet = (await readSheet(bytes, options.sheet ?? 1, { parseNumber: (n: string) => n })) as unknown[][];
  } catch (e) {
    // A zip that isn't a workbook, or one too damaged to read: the person can only save it again.
    throw new GridworksError("unreadable_file", NOT_A_WORKBOOK, {
      format: "xlsx",
      reason: (e as { message?: string })?.message ?? "unreadable",
    });
  }
  return sheet.map((r) => r.map(cellText));
}

/** Reads, maps and checks an uploaded file. See the module comment for the limits and rules. */
export async function readUpload<K extends string = string>(
  input: UploadInput,
  options: ReadUploadOptions<K> = {},
): Promise<UploadResult<K>> {
  const limits = { ...DEFAULT_UPLOAD_LIMITS, ...stripUndefined(options) };
  const named =
    typeof input === "object" && input !== null && "data" in input && !(input instanceof Uint8Array);
  const name = named
    ? input.name
    : input instanceof Blob && "name" in input
      ? String((input as File).name)
      : undefined;
  const data = named ? input.data : input;

  let format: UploadFormat;
  let table: string[][];
  if (typeof data === "string") {
    if (data.length > limits.maxBytes) throw tooBig(data.length, limits.maxBytes);
    format = "csv";
    table = parseCsv(data, options.delimiter ? { delimiter: options.delimiter } : {});
  } else {
    const bytes = await bytesOf(data);
    if (bytes.length > limits.maxBytes) throw tooBig(bytes.length, limits.maxBytes);
    const isZip = startsWith(bytes, ZIP);
    const lower = name?.toLowerCase() ?? "";
    format =
      options.format ??
      (isZip || lower.endsWith(".xlsx") || lower.endsWith(".xls") || startsWith(bytes, OLE) ? "xlsx" : "csv");
    if (format === "xlsx") table = await readXlsxRows(bytes, options as ReadUploadOptions<string>);
    else {
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        throw new GridworksError(
          "unreadable_file",
          "This file isn't text we can read as CSV. Save it as CSV UTF-8 or as an Excel Workbook (.xlsx), and upload it again.",
          { format: "csv", reason: "encoding" },
        );
      }
      table = parseCsv(text, options.delimiter ? { delimiter: options.delimiter } : {});
    }
  }

  const [head, ...rest] = table;
  if (!head || head.every((h) => h.trim() === ""))
    throw new GridworksError(
      "empty_file",
      "The file is empty. Put the column headers in the first row and upload it again.",
      {},
    );
  const headers = head.map((h) => h.trim());
  // Blank rows at the bottom (formatted but never typed in) aren't rows. A blank row between rows
  // is kept, so every record's row number is the spreadsheet's own.
  let end = rest.length;
  while (end > 0 && (rest[end - 1] ?? []).every((c) => c.trim() === "")) end--;
  const body = rest.slice(0, end);
  if (body.length > limits.maxRows)
    throw new GridworksError(
      "too_many_rows",
      `The file has ${body.length.toLocaleString("en")} rows. Upload at most ${limits.maxRows.toLocaleString("en")} at a time.`,
      { rows: body.length, limit: limits.maxRows },
    );

  if (options.schema) {
    const checked = validateRows(
      headers,
      body,
      options.schema,
      options.messages ? { messages: options.messages } : {},
    );
    return { format, headers, ...checked };
  }
  const keys = headers.filter(Boolean);
  const records = body.map((cells, i) => ({
    row: i + 2,
    data: Object.fromEntries(headers.map((h, c) => [h, cells[c] ?? ""]).filter(([h]) => h)) as Record<
      K,
      FieldValue
    >,
    issues: [],
  }));
  return {
    format,
    headers: keys,
    records,
    valid: records.map((r) => r.data),
    issues: [],
    unknownHeaders: [],
  };
}

function tooBig(size: number, limit: number) {
  return new GridworksError(
    "file_too_large",
    `The file is ${mb(size)}, over the ${mb(limit)} limit. Split it into smaller files and upload each one.`,
    { bytes: size, limit },
  );
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export type { FieldValue, UploadIssue, UploadRecord, UploadSchema } from "./schema";
