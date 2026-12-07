/**
 * Import schemas: the columns an uploaded file must have and what each cell must hold. One schema
 * drives three things, so they cannot drift apart: the importer (`readUpload` maps and checks the
 * file against it), the export template (`templatePreset` writes exactly these headers, in this
 * order) and any "download a blank template" button (a template export with no rows).
 *
 * Pure and dependency-free: safe to import in a browser.
 */
import { GridworksError } from "./errors";

export type FieldType = "text" | "id" | "number" | "integer" | "money" | "date" | "boolean" | "email";
export type FieldValue = string | number | boolean | null;

export type UploadField<K extends string = string> = {
  /** The key the parsed record uses. */
  key: K;
  /** The header cell the template writes and the importer looks for first. */
  header: string;
  /** Other headers the importer accepts for this field ("Mobile" for "Phone"). */
  aliases?: readonly string[];
  /** The column must be in the file and every row must fill it. */
  required?: boolean;
  /**
   * How the cell is read. `id` keeps text exactly as typed (phone numbers, account numbers, codes
   * with leading zeros). `date` becomes `YYYY-MM-DD` (or a full ISO instant when it has a time).
   * Default `text`.
   */
  type?: FieldType;
  /** Allowed values, matched without regard to case; the record gets the value as written here. */
  oneOf?: readonly string[];
  maxLength?: number;
  /** Extra check after parsing. Return a sentence to reject the cell, or nothing to accept it. */
  validate?: (value: FieldValue, record: Readonly<Record<string, FieldValue>>) => string | undefined;
  /** Shown next to the field in docs and templates. */
  description?: string;
};

export type UploadSchema<K extends string = string> = {
  fields: readonly UploadField<K>[];
  /** Columns the schema doesn't know are ignored (true, the default) or rejected (false). */
  allowUnknownHeaders?: boolean;
};

export type SchemaKey<S> = S extends UploadSchema<infer K> ? K : string;

/**
 * Checks the schema once (no duplicate keys or headers) and keeps the literal key types, so
 * `readUpload(file, { schema })` returns records typed by those keys.
 */
export function defineSchema<const K extends string>(
  fields: readonly UploadField<K>[],
  options: Omit<UploadSchema<K>, "fields"> = {},
): UploadSchema<K> {
  const seen = new Map<string, string>();
  for (const f of fields) {
    for (const name of [f.header, ...(f.aliases ?? [])]) {
      const n = normaliseHeader(name);
      const other = seen.get(n);
      if (other !== undefined && other !== f.key)
        throw new GridworksError("invalid_registry", `Two fields accept the header "${name}".`, {
          fields: [other, f.key],
        });
      seen.set(n, f.key);
    }
  }
  const keys = fields.map((f) => f.key);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dup.length)
    throw new GridworksError("invalid_registry", `The schema has the key "${dup[0]}" twice.`, { keys: dup });
  return { ...options, fields };
}

/** "Full name", "full_name", " FULLNAME " → "fullname". */
export const normaliseHeader = (h: string) =>
  h
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

export type HeaderMapping<K extends string = string> = {
  /** For each header in the file, in file order, the field it fills (or null). */
  columns: (UploadField<K> | null)[];
  /** Required fields with no column in the file. */
  missing: UploadField<K>[];
  /** Headers in the file that no field accepts. */
  unknown: string[];
};

/** Matches a file's headers to the schema by header, key or alias, ignoring case, spaces and punctuation. */
export function mapHeaders<K extends string>(
  headers: readonly string[],
  schema: UploadSchema<K>,
): HeaderMapping<K> {
  const byName = new Map<string, UploadField<K>>();
  for (const f of schema.fields)
    for (const n of [f.header, f.key, ...(f.aliases ?? [])]) byName.set(normaliseHeader(n), f);
  const used = new Set<string>();
  const columns = headers.map((h) => {
    const f = byName.get(normaliseHeader(h));
    // A second column for the same field is ignored: the first one wins.
    if (!f || used.has(f.key)) return null;
    used.add(f.key);
    return f;
  });
  return {
    columns,
    missing: schema.fields.filter((f) => f.required && !used.has(f.key)),
    unknown: headers.filter((h, i) => h.trim() !== "" && columns[i] === null),
  };
}

export type UploadIssue = {
  /** The row number as the spreadsheet shows it: the header is row 1, the first data row is 2. */
  row: number;
  /** The header as written in the file (or the schema's header for a missing value). */
  column: string;
  /** The schema key, when the column maps to one. */
  field?: string;
  /** The raw cell text. */
  value: string;
  message: string;
};

export type ValidationMessages = {
  required: (header: string) => string;
  number: (header: string) => string;
  integer: (header: string) => string;
  date: (header: string) => string;
  boolean: (header: string) => string;
  email: (header: string) => string;
  oneOf: (header: string, allowed: readonly string[]) => string;
  maxLength: (header: string, max: number) => string;
};

export const defaultValidationMessages: ValidationMessages = {
  required: (h) => `${h} is blank. Every row needs one.`,
  number: (h) => `${h} must be a number.`,
  integer: (h) => `${h} must be a whole number.`,
  date: (h) => `${h} must be a date written as YYYY-MM-DD.`,
  boolean: (h) => `${h} must be yes or no.`,
  email: (h) => `${h} must be an email address.`,
  oneOf: (h, allowed) => `${h} must be one of: ${allowed.join(", ")}.`,
  maxLength: (h, max) => `${h} must be ${max} characters or fewer.`,
};

const TRUE = new Set(["yes", "y", "true", "1"]);
const FALSE = new Set(["no", "n", "false", "0"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;
// Excel stores dates as days since 1899-12-30; a date cell saved without its format arrives as that number.
const EXCEL_SERIAL = /^\d{4,5}(\.\d+)?$/;

function parseDate(raw: string): string | undefined {
  if (ISO_DATE.test(raw)) return Number.isNaN(Date.parse(raw)) ? undefined : raw;
  if (ISO_INSTANT.test(raw)) {
    const t = Date.parse(raw);
    if (Number.isNaN(t)) return undefined;
    const iso = new Date(t).toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
  }
  if (EXCEL_SERIAL.test(raw)) {
    const iso = new Date(Math.round((Number(raw) - 25569) * 86_400_000)).toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso;
  }
  return undefined;
}

function parseNumber(raw: string): number | undefined {
  const cleaned = raw.replace(/[\s,]/g, "");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(cleaned)) return undefined;
  return Number(cleaned);
}

/** One cell → its value, or the sentence that rejects it. */
export function parseCell<K extends string>(
  field: UploadField<K>,
  raw: string,
  messages: ValidationMessages = defaultValidationMessages,
): { value: FieldValue } | { error: string } {
  const text = field.type === "id" ? raw : raw.trim();
  if (text.trim() === "")
    return field.required ? { error: messages.required(field.header) } : { value: null };
  if (field.maxLength !== undefined && text.length > field.maxLength)
    return { error: messages.maxLength(field.header, field.maxLength) };
  if (field.oneOf) {
    const hit = field.oneOf.find((o) => o.toLowerCase() === text.toLowerCase());
    return hit === undefined ? { error: messages.oneOf(field.header, field.oneOf) } : { value: hit };
  }
  switch (field.type ?? "text") {
    case "number":
    case "money": {
      const n = parseNumber(text);
      return n === undefined ? { error: messages.number(field.header) } : { value: n };
    }
    case "integer": {
      const n = parseNumber(text);
      return n === undefined || !Number.isInteger(n)
        ? { error: messages.integer(field.header) }
        : { value: n };
    }
    case "date": {
      const d = parseDate(text);
      return d === undefined ? { error: messages.date(field.header) } : { value: d };
    }
    case "boolean": {
      const t = text.toLowerCase();
      return TRUE.has(t)
        ? { value: true }
        : FALSE.has(t)
          ? { value: false }
          : { error: messages.boolean(field.header) };
    }
    case "email":
      return EMAIL.test(text) ? { value: text } : { error: messages.email(field.header) };
    default:
      return { value: text };
  }
}

export type UploadRecord<K extends string = string> = {
  /** The spreadsheet row number (header = 1). */
  row: number;
  data: Record<K, FieldValue>;
  issues: UploadIssue[];
};

export type ValidatedRows<K extends string = string> = {
  records: UploadRecord<K>[];
  /** The data of every row without an issue. */
  valid: Record<K, FieldValue>[];
  issues: UploadIssue[];
};

/**
 * Checks data rows (header row excluded) against the schema. Missing required columns are a
 * file-level problem and throw `missing_headers`; everything else is a per-cell issue with its row
 * and column, so a person can fix all of them in one pass.
 */
export function validateRows<K extends string>(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  schema: UploadSchema<K>,
  options: { firstRow?: number; messages?: Partial<ValidationMessages> } = {},
): ValidatedRows<K> & { unknownHeaders: string[] } {
  const messages = { ...defaultValidationMessages, ...options.messages };
  const mapping = mapHeaders(headers, schema);
  if (mapping.missing.length) {
    const names = mapping.missing.map((f) => f.header);
    throw new GridworksError(
      "missing_headers",
      `The file has no ${listOf(names)} ${names.length === 1 ? "column" : "columns"}. Add ${names.length === 1 ? "it" : "them"} as the first row's headers and upload it again.`,
      { missing: names, found: headers.filter((h) => h.trim() !== "") },
    );
  }
  if (schema.allowUnknownHeaders === false && mapping.unknown.length)
    throw new GridworksError(
      "unsupported_file",
      `The file has ${mapping.unknown.length === 1 ? "a column" : "columns"} this upload doesn't take: ${mapping.unknown.join(", ")}.`,
      { unknown: mapping.unknown, allowed: schema.fields.map((f) => f.header) },
    );
  const firstRow = options.firstRow ?? 2;
  const records: UploadRecord<K>[] = rows.map((cells, i) => {
    const row = firstRow + i;
    const data = Object.fromEntries(schema.fields.map((f) => [f.key, null])) as Record<K, FieldValue>;
    const issues: UploadIssue[] = [];
    const raw = new Map<K, string>();
    mapping.columns.forEach((f, c) => {
      if (!f) return;
      const value = cells[c] ?? "";
      raw.set(f.key, value);
      const parsed = parseCell(f, value, messages);
      if ("error" in parsed)
        issues.push({ row, column: headers[c] ?? f.header, field: f.key, value, message: parsed.error });
      else data[f.key] = parsed.value;
    });
    // Custom checks run once every cell is parsed, so they can compare fields.
    for (const f of schema.fields) {
      if (!f.validate || issues.some((x) => x.field === f.key)) continue;
      const message = f.validate(data[f.key], data);
      if (message) {
        const c = mapping.columns.indexOf(f);
        issues.push({
          row,
          column: headers[c] ?? f.header,
          field: f.key,
          value: raw.get(f.key) ?? "",
          message,
        });
      }
    }
    return { row, data, issues };
  });
  return {
    records,
    valid: records.filter((r) => r.issues.length === 0).map((r) => r.data),
    issues: records.flatMap((r) => r.issues),
    unknownHeaders: mapping.unknown,
  };
}

const listOf = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
