/**
 * ExportDialog: pick the columns for a file and their order. Search, groups, "Sensitive" marks,
 * start from a preset, reorder by dragging, Alt+Up/Down or the arrow buttons. Failures show the
 * message and its details in the dialog, so the person can change the request and try again.
 */
import type { ColumnMeta, ExportFormat, PresetMeta } from "@kuameh/gridworks-core";
import { useEffect, useId, useMemo, useState } from "react";
import { cx, type Icons, useSettings } from "./context";
import type { Labels } from "./labels";
import { ErrorState } from "./parts";
import { Button, Checkbox, Dialog } from "./primitives";
import type { ViewStorage } from "./storage";
import type { TableExport } from "./use-table-export";
import { useRememberedChoice } from "./use-table-view";

export type ExportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exporter: TableExport;
  /** Every exportable column (`columnMeta(registry).columns`). */
  columns: readonly ColumnMeta[];
  /** Picked when the dialog opens (usually the columns on screen). */
  initial: readonly string[];
  noun: [string, string];
  /** Rows the file will hold. */
  rows?: number;
  /** Offer "start from" buttons for these presets (their column lists). */
  presets?: readonly (PresetMeta & { columns?: readonly string[] })[];
  formats?: readonly ExportFormat[];
  scope?: string | null;
  storage?: ViewStorage | null;
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
};

export function ExportDialog({
  open,
  onOpenChange,
  exporter,
  columns,
  initial,
  noun,
  rows,
  presets = [],
  formats = ["xlsx", "csv"],
  scope,
  storage,
  labels,
  icons,
  className,
}: ExportDialogProps) {
  const { labels: l, icons: ic } = useSettings(labels, icons);
  const [remembered, setFormat] = useRememberedChoice<ExportFormat>("export-format", formats[0] ?? "csv", {
    scope: scope ?? null,
    ...(storage !== undefined && { storage }),
  });
  const format = formats.includes(remembered) ? remembered : (formats[0] ?? "csv");
  const byKey = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns]);
  const [picked, setPicked] = useState<string[]>(() => initial.filter((k) => byKey.has(k)));
  const [q, setQ] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const ids = { search: useId(), format: useId(), list: useId() };
  const initialKey = initial.join("|");

  // Each time it opens: start from the columns on screen, clear the search and any old error.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on open, keyed by the initial list
  useEffect(() => {
    if (!open) return;
    setPicked(initial.filter((k) => byKey.has(k)));
    setQ("");
    exporter.reset();
  }, [open, initialKey]);

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = new Map<string, ColumnMeta[]>();
    for (const c of columns) {
      if (t && !c.label.toLowerCase().includes(t) && !c.header.toLowerCase().includes(t)) continue;
      const g = c.group ?? l.columns;
      out.set(g, [...(out.get(g) ?? []), c]);
    }
    return [...out];
  }, [columns, q, l.columns]);

  const toggle = (key: string) =>
    setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]));
  const move = (key: string, by: number) =>
    setPicked((p) => {
      const i = p.indexOf(key);
      const j = Math.max(0, Math.min(p.length - 1, i + by));
      const next = p.filter((k) => k !== key);
      next.splice(j, 0, key);
      return next;
    });
  const dropOn = (target: string) =>
    setPicked((p) => {
      if (!drag || drag === target) return p;
      const next = p.filter((k) => k !== drag);
      next.splice(next.indexOf(target) + (p.indexOf(target) > p.indexOf(drag) ? 1 : 0), 0, drag);
      return next;
    });
  const labelOf = (key: string) => byKey.get(key)?.label ?? key;

  const submit = () =>
    exporter.runAsync({ format, columns: picked, ...(rows !== undefined && { rows }) }).then(
      () => onOpenChange(false),
      () => undefined,
    );

  const Search = ic.search;
  const Handle = ic.dragHandle;
  const Up = ic.moveUp;
  const Down = ic.moveDown;
  const Close = ic.close;
  const Download = ic.download;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) exporter.cancel();
        onOpenChange(o);
      }}
      title={l.exportTitle(noun)}
      description={l.exportDescription(rows, noun)}
      className={cx("gw-export-dialog", className)}
      closeLabel={l.close}
      closeIcon={<Close className="gw-icon" aria-hidden="true" />}
      footer={
        <>
          <Button onClick={() => onOpenChange(false)} disabled={exporter.pending}>
            {l.cancel}
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!picked.length || exporter.pending}
            aria-busy={exporter.pending || undefined}
          >
            {exporter.pending ? (
              <span className="gw-spinner" aria-hidden="true" />
            ) : (
              <Download className="gw-icon" aria-hidden="true" />
            )}
            {l.exportRows(rows)}
          </Button>
        </>
      }
    >
      <div role="radiogroup" aria-label={l.exportFormat} className="gw-format-options">
        {formats.map((f) => (
          <label key={f} className="gw-format-option" data-checked={format === f || undefined}>
            <input
              type="radio"
              name={ids.format}
              value={f}
              checked={format === f}
              onChange={() => setFormat(f)}
            />
            <span className="gw-format-text">
              <span className="gw-format-title">{f === "xlsx" ? l.formatXlsx : l.formatCsv}</span>
              <span className="gw-hint">{f === "xlsx" ? l.formatXlsxHint : l.formatCsvHint}</span>
            </span>
          </label>
        ))}
      </div>

      {presets.some((p) => p.columns?.length) && (
        <div className="gw-preset-starts">
          {presets
            .filter((p) => p.columns?.length)
            .map((p) => (
              <Button
                key={p.id}
                variant="ghost"
                onClick={() => setPicked((p.columns ?? []).filter((k) => byKey.has(k)))}
              >
                {p.label}
              </Button>
            ))}
        </div>
      )}

      <div className="gw-picker">
        <div className="gw-picker-pane">
          <div className="gw-search">
            <Search className="gw-icon" aria-hidden="true" />
            <input
              id={ids.search}
              className="gw-input"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={l.findColumn}
              aria-label={l.findColumn}
            />
          </div>
          <div className="gw-picker-actions">
            <Button
              variant="link"
              onClick={() =>
                setPicked((p) => [...p, ...columns.map((c) => c.key).filter((k) => !p.includes(k))])
              }
            >
              {l.selectAll}
            </Button>
            <Button variant="link" onClick={() => setPicked([])}>
              {l.clear}
            </Button>
          </div>
          <div className="gw-picker-groups">
            {groups.length === 0 && <p className="gw-hint">{l.noColumnMatches}</p>}
            {groups.map(([group, cols]) => (
              <fieldset key={group} className="gw-picker-group">
                <legend className="gw-menu-label">{group}</legend>
                {cols.map((c) => (
                  <label key={c.key} className="gw-picker-option">
                    <Checkbox checked={picked.includes(c.key)} onChange={() => toggle(c.key)} />
                    <span className="gw-truncate">{c.label}</span>
                    {c.sensitive && (
                      <span className="gw-badge" data-tone="warning" title={l.sensitiveHint}>
                        {l.sensitive}
                      </span>
                    )}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </div>
        <div className="gw-picker-pane">
          <p className="gw-picker-heading">
            <span id={ids.list}>{l.inThisFile}</span>
            <span className="gw-hint">{l.columnCount(picked.length)}</span>
          </p>
          {picked.length === 0 ? (
            <p className="gw-hint gw-picker-empty">{l.pickOneColumn}</p>
          ) : (
            <ol aria-labelledby={ids.list} className="gw-picked">
              {picked.map((key, i) => (
                <li
                  key={key}
                  draggable
                  data-dragging={drag === key || undefined}
                  className="gw-picked-item"
                  onDragStart={(e) => {
                    setDrag(key);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", key);
                  }}
                  onDragOver={(e) => {
                    if (drag && drag !== key) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    dropOn(key);
                    setDrag(null);
                  }}
                  onDragEnd={() => setDrag(null)}
                  onKeyDown={(e) => {
                    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
                    e.preventDefault();
                    move(key, e.key === "ArrowUp" ? -1 : 1);
                  }}
                >
                  <Handle className="gw-icon gw-drag-handle" aria-hidden="true" />
                  <span className="gw-picked-index" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="gw-truncate">{labelOf(key)}</span>
                  <Button
                    variant="ghost"
                    className="gw-icon-button"
                    aria-label={l.moveUp(labelOf(key))}
                    disabled={i === 0}
                    onClick={() => move(key, -1)}
                  >
                    <Up className="gw-icon" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    className="gw-icon-button"
                    aria-label={l.moveDown(labelOf(key))}
                    disabled={i === picked.length - 1}
                    onClick={() => move(key, 1)}
                  >
                    <Down className="gw-icon" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    className="gw-icon-button"
                    aria-label={l.leaveOut(labelOf(key))}
                    onClick={() => toggle(key)}
                  >
                    <Close className="gw-icon" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      {exporter.error !== undefined && !exporter.pending && (
        <ErrorState error={exporter.error} title={l.exportFailed} labels={l} icons={ic} />
      )}
    </Dialog>
  );
}
