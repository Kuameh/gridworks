/**
 * useTableExport: runs one export at a time and saves the file. It knows nothing about your API:
 * you pass a `fetcher` that turns an export request into a file, by calling your server, or by
 * running core's `runExport` on rows already in the browser.
 */
import type { ExportFile, ExportFormat } from "@kuameh/gridworks-core";
import { useCallback, useEffect, useRef, useState } from "react";

export type ExportRequest = {
  format: ExportFormat;
  /** A preset id ... */
  preset?: string;
  /** ... or registry keys in file order. */
  columns?: string[];
  /** Rows the file should hold, when known (for progress text). */
  rows?: number;
  /** What progress text calls this export ("the import template"). */
  label?: string;
};

/** What a fetcher may return: a Blob, a fetch `Response`, core's `ExportFile`, or a blob with its name. */
export type ExportFetcherResult = Blob | Response | ExportFile | { blob: Blob; fileName?: string };

export type ExportFetcher = (
  request: ExportRequest,
  context: { signal: AbortSignal },
) => Promise<ExportFetcherResult>;

export type SavedExport = { fileName: string; blob: Blob; request: ExportRequest };

export type UseTableExportOptions = {
  fetcher: ExportFetcher;
  /** Name for a file whose fetcher didn't name it. Default `export-<date>.<format>`. */
  fileName?: (request: ExportRequest) => string;
  /** Saves the file. Default: a download through a temporary link. */
  save?: (file: SavedExport) => void;
  onSuccess?: (file: SavedExport) => void;
  onError?: (error: unknown, request: ExportRequest) => void;
};

export type TableExport = {
  run(request: ExportRequest): void;
  /** Like `run`, but resolves with the saved file or rejects with the error. */
  runAsync(request: ExportRequest): Promise<SavedExport>;
  cancel(): void;
  pending: boolean;
  /** The running (or last) request. */
  request: ExportRequest | undefined;
  error: unknown;
  /** The last file saved. */
  result: SavedExport | undefined;
  reset(): void;
};

/** The `filename` in a Content-Disposition header (RFC 6266, with the `filename*` UTF-8 form). */
export function fileNameFromDisposition(header: string | null | undefined): string | undefined {
  if (!header) return undefined;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // Fall through to the plain form.
    }
  }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/.exec(header);
  return (plain?.[2] ?? plain?.[1])?.trim() || undefined;
}

/** Saves a blob through a temporary link. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Some browsers start the download after the click handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const isExportFile = (x: unknown): x is ExportFile =>
  typeof x === "object" && x !== null && "toBlob" in x && typeof (x as ExportFile).toBlob === "function";

async function normalise(
  result: ExportFetcherResult,
  request: ExportRequest,
  fallback: (r: ExportRequest) => string,
): Promise<{ blob: Blob; fileName: string }> {
  if (typeof Response !== "undefined" && result instanceof Response) {
    if (!result.ok) {
      let body: { message?: string; details?: unknown } = {};
      try {
        body = (await result.clone().json()) as typeof body;
      } catch {
        // Not JSON: use the status line.
      }
      const err = new Error(
        body.message ?? `The server answered ${result.status} ${result.statusText}.`,
      ) as Error & {
        details?: unknown;
        status?: number;
      };
      err.details = body.details ?? { status: result.status };
      err.status = result.status;
      throw err;
    }
    return {
      blob: await result.blob(),
      fileName: fileNameFromDisposition(result.headers.get("content-disposition")) ?? fallback(request),
    };
  }
  if (isExportFile(result)) return { blob: result.toBlob(), fileName: result.fileName };
  if (result instanceof Blob) return { blob: result, fileName: (result as File).name || fallback(request) };
  const named = result as { blob: Blob; fileName?: string };
  return { blob: named.blob, fileName: named.fileName ?? fallback(request) };
}

export function useTableExport({
  fetcher,
  fileName,
  save,
  onSuccess,
  onError,
}: UseTableExportOptions): TableExport {
  const [pending, setPending] = useState(false);
  const [request, setRequest] = useState<ExportRequest>();
  const [error, setError] = useState<unknown>();
  const [result, setResult] = useState<SavedExport>();
  const controller = useRef<AbortController | null>(null);
  const latest = useRef({ fetcher, fileName, save, onSuccess, onError });
  latest.current = { fetcher, fileName, save, onSuccess, onError };
  useEffect(() => () => controller.current?.abort(), []);

  const runAsync = useCallback(async (req: ExportRequest) => {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    setPending(true);
    setRequest(req);
    setError(undefined);
    const o = latest.current;
    try {
      const raw = await o.fetcher(req, { signal: ac.signal });
      const { blob, fileName: name } = await normalise(
        raw,
        req,
        o.fileName ?? ((r) => `export-${new Date().toISOString().slice(0, 10)}.${r.format}`),
      );
      if (ac.signal.aborted) throw new DOMException("The export was cancelled.", "AbortError");
      const file = { fileName: name, blob, request: req };
      (o.save ?? ((f: SavedExport) => downloadBlob(f.blob, f.fileName)))(file);
      setResult(file);
      o.onSuccess?.(file);
      return file;
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setError(e);
        o.onError?.(e, req);
      }
      throw e;
    } finally {
      if (controller.current === ac) {
        controller.current = null;
        setPending(false);
      }
    }
  }, []);

  return {
    run: (req) => {
      if (!pending) runAsync(req).catch(() => undefined);
    },
    runAsync,
    cancel: () => {
      controller.current?.abort();
      controller.current = null;
      setPending(false);
    },
    pending,
    request,
    error,
    result,
    reset: () => {
      setError(undefined);
      setResult(undefined);
    },
  };
}
