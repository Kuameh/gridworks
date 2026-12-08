/**
 * ExportMenu: format (remembered per person), the registry's presets, "Current columns" and
 * "Choose columns…". ExportProgress: the status line while a file is being built.
 */
import type { ExportFormat, PresetMeta } from "@kuameh/gridworks-core";
import type { ReactNode } from "react";
import { cx, type Icons, useSettings } from "./context";
import type { Labels } from "./labels";
import { Button, Menu, type MenuItem, type MenuTriggerProps } from "./primitives";
import type { ViewStorage } from "./storage";
import type { TableExport } from "./use-table-export";
import { useRememberedChoice } from "./use-table-view";

/** What a custom ExportMenu trigger gets: spread `props` onto your `<button>`. */
export type ExportMenuTriggerProps = MenuTriggerProps & {
  /** A file is being built: show a spinner. */
  pending: boolean;
  disabled: boolean;
  /** "Export", from labels. */
  label: string;
};

export type ExportMenuProps = {
  exporter: TableExport;
  /** `columnMeta(registry).presets`. */
  presets?: readonly PresetMeta[];
  /** Rows each preset will hold, when the page knows (a preset with its own filters). */
  presetRows?: Record<string, number>;
  /** Registry keys of the columns on screen, in order. */
  currentColumns: readonly string[];
  /** Rows matching the page's filters. */
  total?: number;
  /** Rows someone selected. Pass their ids to your fetcher; the counts here say "selected". */
  selected?: number;
  /** Opens the ExportDialog. Omit to leave "Choose columns…" out. */
  onChooseColumns?: () => void;
  formats?: readonly ExportFormat[];
  /** For the remembered format. Default: GridworksProvider's, else "anon" and localStorage. */
  scope?: string | null;
  storage?: ViewStorage | null;
  /**
   * The button: "button" (default) shows the icon, "Export" and a chevron; "icon" only the icon, for
   * narrow toolbars. Or a function that renders your own; spread the props it gets onto a `<button>`.
   */
  trigger?: "button" | "icon" | ((props: ExportMenuTriggerProps) => ReactNode);
  /** The trigger fills its container's width and the menu matches it: a card or sheet footer. */
  fullWidth?: boolean;
  /** @deprecated Use `trigger="icon"`. */
  compact?: boolean;
  disabled?: boolean;
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
};

export function ExportMenu({
  exporter,
  presets = [],
  presetRows,
  currentColumns,
  total,
  selected,
  onChooseColumns,
  formats = ["xlsx", "csv"],
  scope,
  storage,
  trigger,
  fullWidth,
  compact,
  disabled,
  labels,
  icons,
  className,
}: ExportMenuProps) {
  const { labels: l, icons: ic } = useSettings(labels, icons);
  const [remembered, setFormat] = useRememberedChoice<ExportFormat>("export-format", formats[0] ?? "csv", {
    scope,
    storage,
  });
  const format = formats.includes(remembered) ? remembered : (formats[0] ?? "csv");
  const rows = selected || total;
  const Download = ic.download;
  const Chevron = ic.chevronDown;
  const FileIcon = ic.file;
  const TemplateIcon = ic.template;
  const Cols = ic.columns;
  const Choose = ic.chooseColumns;

  const items: MenuItem[] = [
    { kind: "label", id: "format-label", label: l.exportFormat },
    ...formats.map(
      (f): MenuItem => ({
        kind: "radio",
        id: `format-${f}`,
        label: f === "xlsx" ? l.formatXlsx : l.formatCsv,
        checked: format === f,
        onSelect: () => setFormat(f),
      }),
    ),
    { kind: "separator", id: "sep-1" },
    ...(presets.length ? [{ kind: "label" as const, id: "presets-label", label: l.presets }] : []),
    ...presets.map((p): MenuItem => {
      // A preset with its own filters (a template of one status) ignores the selection and the page's filters.
      const n = p.query ? presetRows?.[p.id] : rows;
      const Icon = p.template ? TemplateIcon : FileIcon;
      return {
        id: `preset-${p.id}`,
        icon: <Icon className="gw-icon" aria-hidden="true" />,
        label: p.label,
        description: [p.description, n !== undefined ? l.rowCount(n) : undefined].filter(Boolean).join(" · "),
        disabled: n === 0,
        onSelect: () =>
          exporter.run({ format, preset: p.id, ...(n !== undefined && { rows: n }), label: p.label }),
      };
    }),
    {
      id: "current",
      icon: <Cols className="gw-icon" aria-hidden="true" />,
      label: l.currentColumns,
      description: [
        l.currentColumnsHint(currentColumns.length),
        rows !== undefined ? l.rowCount(rows) : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
      disabled: currentColumns.length === 0,
      onSelect: () =>
        exporter.run({ format, columns: [...currentColumns], ...(rows !== undefined && { rows }) }),
    },
    ...(onChooseColumns
      ? [
          { kind: "separator" as const, id: "sep-2" },
          {
            id: "choose",
            icon: <Choose className="gw-icon" aria-hidden="true" />,
            label: l.chooseColumns,
            onSelect: onChooseColumns,
          },
        ]
      : []),
  ];

  const kind = trigger ?? (compact ? "icon" : "button");
  const iconOnly = kind === "icon";

  return (
    <Menu
      label={l.export}
      items={items}
      fullWidth={fullWidth}
      className={cx("gw-export-menu", className)}
      trigger={(p) =>
        typeof kind === "function" ? (
          kind({ ...p, pending: exporter.pending, disabled: !!disabled, label: l.export })
        ) : (
          <Button
            {...p}
            disabled={disabled}
            aria-busy={exporter.pending || undefined}
            aria-label={iconOnly ? l.export : undefined}
            className={cx(iconOnly && "gw-icon-button")}
          >
            {exporter.pending ? (
              <span className="gw-spinner" aria-hidden="true" />
            ) : (
              <Download className="gw-icon" aria-hidden="true" />
            )}
            {!iconOnly && (
              <>
                {l.export}
                <Chevron className="gw-icon" aria-hidden="true" />
              </>
            )}
          </Button>
        )
      }
    />
  );
}

/** "Exporting 214 people as Excel (.xlsx)" with a cancel button, while a file is being built. */
export function ExportProgress({
  exporter,
  noun,
  labels,
  icons,
  className,
}: {
  exporter: TableExport;
  noun: [string, string];
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  className?: string;
}) {
  const { labels: l, icons: ic } = useSettings(labels, icons);
  if (!exporter.pending || !exporter.request) return null;
  const r = exporter.request;
  const what =
    r.label ??
    (r.rows !== undefined ? `${r.rows.toLocaleString()} ${r.rows === 1 ? noun[0] : noun[1]}` : noun[1]);
  const Close = ic.close;
  return (
    <div role="status" className={cx("gw-export-progress", className)} data-part="export-progress">
      <span className="gw-spinner" aria-hidden="true" />
      <span>{l.exporting(what, r.format === "xlsx" ? l.formatXlsx : l.formatCsv)}</span>
      <Button variant="ghost" className="gw-icon-button" aria-label={l.cancel} onClick={exporter.cancel}>
        <Close className="gw-icon" aria-hidden="true" />
      </Button>
    </div>
  );
}
