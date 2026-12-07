/**
 * CSV writing and reading, RFC 4180, no dependencies.
 *
 * Writing guards against formula injection: a spreadsheet treats a cell that starts with `=`, `+`,
 * `-`, `@`, a tab or a carriage return as a formula, so a value like `=HYPERLINK(...)` typed into
 * your app could run when someone opens the export. Such text cells get a leading apostrophe,
 * which spreadsheets show as plain text. A cell that is entirely a number (`-12.5`, `+233241234567`)
 * is left alone, since a spreadsheet reads it as a number, not a formula.
 */

export type CsvOptions = {
  /** Default ",". */
  delimiter?: string;
  /** Default "\r\n", as RFC 4180 says. */
  newline?: "\r\n" | "\n";
  /** Starts the file with a UTF-8 byte order mark, so Excel on Windows reads accents and symbols correctly. Default false. */
  bom?: boolean;
  /** Default true. Turn it off only for files no person will open in a spreadsheet. */
  escapeFormulas?: boolean;
};

const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** True when a spreadsheet would read this text as a formula. */
export const looksLikeFormula = (text: string) => FORMULA_START.test(text) && !PLAIN_NUMBER.test(text);

/** One value as CSV cell text: quoted when it must be, formula-escaped unless turned off. */
export function csvCell(
  value: unknown,
  options: Pick<CsvOptions, "delimiter" | "escapeFormulas"> = {},
): string {
  if (value === null || value === undefined) return "";
  let text: string;
  if (value instanceof Date) text = Number.isNaN(value.getTime()) ? "" : value.toISOString();
  else if (typeof value === "number") text = Number.isFinite(value) ? String(value) : "";
  else text = String(value);
  if (typeof value === "string" && options.escapeFormulas !== false && looksLikeFormula(text))
    text = `'${text}`;
  const delimiter = options.delimiter ?? ",";
  if (text.includes(delimiter) || /["\r\n]/.test(text) || text !== text.trim())
    return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** A header row and data rows as CSV text. */
export function toCsv(
  table: { headers: readonly string[]; rows: readonly (readonly unknown[])[] },
  options: CsvOptions = {},
): string {
  const newline = options.newline ?? "\r\n";
  const line = (cells: readonly unknown[]) =>
    cells.map((c) => csvCell(c, options)).join(options.delimiter ?? ",");
  const body = [line(table.headers), ...table.rows.map(line)].join(newline);
  return (options.bom ? "﻿" : "") + body + newline;
}

/**
 * Parses CSV text into rows of cells. Handles quoted cells with delimiters, doubled quotes and line
 * breaks inside them, CRLF or LF line endings, a leading byte order mark, and a missing final
 * newline. Completely empty lines are skipped. Every cell is text, exactly as written.
 */
export function parseCsv(text: string, options: Pick<CsvOptions, "delimiter"> = {}): string[][] {
  const delimiter = options.delimiter ?? detectDelimiter(text);
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let i = 0;
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (!(row.length === 1 && row[0] === "")) rows.push(row);
    row = [];
  };
  while (i < src.length) {
    const ch = src[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && cell === "") {
      quoted = true;
      i++;
    } else if (src.startsWith(delimiter, i)) {
      row.push(cell);
      cell = "";
      i += delimiter.length;
    } else if (ch === "\r" || ch === "\n") {
      endRow();
      i += ch === "\r" && src[i + 1] === "\n" ? 2 : 1;
    } else {
      cell += ch;
      i++;
    }
  }
  if (cell !== "" || row.length) endRow();
  return rows;
}

/** Comma unless the first line has more semicolons or tabs than commas (Excel in many locales saves with ";"). */
function detectDelimiter(text: string): string {
  const first = text.slice(0, text.search(/\r|\n/) === -1 ? undefined : text.search(/\r|\n/));
  const count = (d: string) => first.split(d).length - 1;
  const best = [",", ";", "\t"].map((d) => [d, count(d)] as const).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : ",";
}
