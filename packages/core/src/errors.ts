/**
 * Every error Gridworks throws on purpose is a `GridworksError`: a sentence a person can act on in
 * `message`, a stable `code` for programs, and `details` with the specifics (which column, which
 * limit, which values are allowed). Show both the message and the details; `errorText` turns any
 * thrown value into that pair.
 */
export type GridworksErrorCode =
  | "invalid_registry"
  | "unknown_columns"
  | "unknown_preset"
  | "unknown_format"
  | "no_columns"
  | "too_many_rows"
  | "file_too_large"
  | "unpacked_too_large"
  | "too_many_entries"
  | "unreadable_file"
  | "unsupported_file"
  | "missing_headers"
  | "empty_file";

export class GridworksError extends Error {
  override readonly name = "GridworksError";
  readonly code: GridworksErrorCode;
  readonly details: Record<string, unknown>;

  constructor(code: GridworksErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export const isGridworksError = (e: unknown): e is GridworksError =>
  e instanceof GridworksError ||
  (typeof e === "object" && e !== null && (e as { name?: unknown }).name === "GridworksError");

export type ErrorText = { message: string; details: string[] };

const describe = (v: unknown): string => {
  if (Array.isArray(v)) return v.map(describe).join(", ");
  if (v && typeof v === "object") return JSON.stringify(v);
  return String(v);
};

/**
 * A thrown value as text for an error state: the message, plus each detail as "key: value".
 * Works on `GridworksError`, on any error with a `details` object or array (API clients often
 * attach one), on plain `Error`s and on strings.
 */
export function errorText(error: unknown, fallback = "Something went wrong."): ErrorText {
  if (error === null || error === undefined) return { message: fallback, details: [] };
  if (typeof error === "string") return { message: error || fallback, details: [] };
  const e = error as { message?: unknown; details?: unknown };
  const message = typeof e.message === "string" && e.message ? e.message : fallback;
  const raw = e.details;
  let details: string[] = [];
  if (Array.isArray(raw)) details = raw.map(describe);
  else if (typeof raw === "string" && raw) details = [raw];
  else if (raw && typeof raw === "object")
    details = Object.entries(raw)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}: ${describe(v)}`);
  return { message, details };
}
