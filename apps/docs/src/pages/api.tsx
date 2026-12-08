import { Code, Page, PropsTable, Section } from "../ui";

export function ApiPage() {
  return (
    <Page
      title="API reference"
      lead="Every export of both packages. Types are in the published .d.ts files; this page says what each piece is for."
    >
      <Section id="data-table" title="<DataTable>">
        <PropsTable
          rows={[
            ["caption", "string", "The grid's accessible name. Required."],
            ["columns", "TableColumn<T>[]", "From columnsFrom(registry, defs) or written by hand."],
            ["rows", "T[] | undefined", "Undefined while the first load runs (skeleton rows)."],
            [
              "getRowId",
              "(row, index) => string",
              "A stable id per row: selection, focus and saved state key on it.",
            ],
            [
              "view",
              "TableView",
              "From useTableView, to save the view. Without it, the view lasts while the table is mounted.",
            ],
            [
              "mode",
              '"client" | "server"',
              "Client (default) sorts, searches, filters and pages rows; server shows them as given.",
            ],
            [
              "sort / onSortChange",
              "SortSpec[]",
              "Controlled sort. Without sort, the sort lives in the view.",
            ],
            ["multiSort", "boolean", "Shift adds a column to the sort. Default true."],
            [
              "search / filters",
              "string / Filter[]",
              "Client mode: free text and typed column filters (core's matchRows).",
            ],
            [
              "pagination / onPaginationChange",
              "{ pageIndex, pageSize }",
              "Controlled page. Server mode needs it, with total, for the pager.",
            ],
            [
              "defaultPageSize / pageSizes",
              "number / number[] | false",
              "Client mode: page rows without controlling the page. pageSizes false: no rows-per-page select.",
            ],
            ["total", "number", "Server mode: rows matching across all pages (aria-rowcount, pager)."],
            [
              "onResultChange",
              "({ total, pageIndex, pageCount }) => void",
              "Client mode: the match count, for ResultCount.",
            ],
            ["loading / fetching", "boolean", "Skeleton rows; a thin progress bar over kept rows."],
            [
              "error / onRetry / renderError",
              "unknown",
              "Shows the message and every detail; retry button when onRetry is set.",
            ],
            ["empty", "ReactNode", "What to show with no rows."],
            ["loadingRows", "number", "Skeleton rows. Default: the page size (max 12), or 8."],
            ["onRowActivate", "(row) => void", "Enter or a click on a row (not on its controls)."],
            ["activeRowId", "string | null", "Draws a row as current (its detail is open)."],
            ["rowLabel", "(row) => string", "Names a row in labels (Select …). Default: its id."],
            [
              "rowActions / actionsSize",
              "(row) => ReactNode / number",
              "A trailing cell, sticky at the end. Reached with F2 or Enter.",
            ],
            [
              "renderExpanded / expandedFrom",
              "(row) => ReactNode | null / column id",
              "Full-width content under a row; null when closed. expandedFrom starts it under that column.",
            ],
            [
              "selection",
              "{ selected, onChange, disabled? }",
              "Checkbox column, Shift range select, Space and Ctrl+A.",
            ],
            [
              "layout / cardBreakpoint / card",
              '"auto" | "grid" | "cards" / px / (row) => ReactNode',
              "Cards when the table's box is narrow. A custom card fills the card's content slot.",
            ],
            ["cardActions", "boolean", "Draw rowActions at the end of each card. Default true."],
            ["maxHeight", "number | string", "The scroll box's height. Default var(--gw-max-height)."],
            ["virtualizeAt", "number", "Draw only visible rows from this many rows. Default 100."],
            ["dir", '"ltr" | "rtl"', "Default: read from the page."],
            ["initialRect", "{ width, height }", "Size before measuring: server rendering and tests."],
            ["labels / icons", "Partial<Labels> / Partial<Icons>", "Override any string or icon."],
            ["classNames / className / style", "Partial<Record<Part, string>>", "Extra classes per part."],
          ]}
        />
      </Section>

      <Section title="TableColumn<T>">
        <PropsTable
          rows={[
            ["id / header", "string", "Unique id (the registry key when it exports) and header text."],
            [
              "value",
              "(row) => unknown",
              "The raw value: client mode sorts, searches and filters by it; default cell text.",
            ],
            ["cell", "(row) => ReactNode", "Renders the cell."],
            [
              "type",
              '"text" | "number" | "money" | "date" | "id" | "boolean"',
              "Alignment, fonts and the first sort direction.",
            ],
            ["align", '"start" | "center" | "end"', "Overrides the type's alignment."],
            [
              "size / minSize / maxSize / grow",
              "number / boolean",
              "Widths in px; grow takes the spare width.",
            ],
            ["sortable / searchable / hideable", "boolean", "Opt out of sorting, search, or the view menu."],
            ["wrap", "boolean", "Wrap long text instead of truncating."],
            ["card", '"title" | "badge" | "meta" | "line" | false', "Where it sits on a card."],
            ["exportKeys", "string[]", "Registry keys Current columns exports for it."],
            ["className / headerClassName", "string", "Classes on its cells."],
          ]}
        />
        <p>
          <code>columnsFrom(registry, defs?)</code> builds them from a registry or its <code>columnMeta</code>
          . <code>hiddenByDefault(registry)</code> lists the registry's <code>hidden</code> columns for{" "}
          <code>useTableView</code>'s defaults; <code>exportKeysOf(columns, view.visible)</code> gives
          "Current columns".
        </p>
      </Section>

      <Section title="Hooks">
        <PropsTable
          rows={[
            [
              "useTableView({ id, columns, defaults?, scope?, storage? })",
              "TableView",
              "The saved view; see Saved views. scope and storage default to GridworksProvider's.",
            ],
            [
              "useTableExport({ fetcher, fileName?, save?, onSuccess?, onError? })",
              "TableExport",
              "Runs one export at a time: run, runAsync, cancel, pending, error.",
            ],
            [
              "useUrlState({ adapter?, prefix?, pageKey? })",
              "{ get, set, params }",
              "State in the query string; set drops the page unless given.",
            ],
            [
              "useRememberedChoice(name, fallback, { scope?, storage? })",
              "[value, set]",
              "A small saved choice (the export format).",
            ],
            [
              "useSettings(labels?, icons?)",
              "{ labels, icons }",
              "The labels and icons in effect, for your own toolbar parts.",
            ],
          ]}
        />
        <Code label="An export fetcher">{`
// Server: return the Response; the file name comes from Content-Disposition.
const exporter = useTableExport({
  fetcher: (req, { signal }) =>
    fetch(\`/api/orders/export?\${new URLSearchParams({ format: req.format, ...(req.preset ? { preset: req.preset } : { columns: req.columns!.join(",") }) })}\`, { signal }),
});

// Browser: run the export on rows you already have.
const exporter = useTableExport({
  fetcher: (req) => runExport({ columns: ORDERS, rows, format: req.format, preset: req.preset, columnIds: req.columns }),
});`}</Code>
      </Section>

      <Section title="Components">
        <PropsTable
          rows={[
            [
              "<ViewMenu columns view savedViews? compact? />",
              "",
              "A button that opens a centred modal (a bottom sheet on narrow screens): show, hide, reorder, pin, density, named views, reset.",
            ],
            [
              "<ExportMenu exporter presets currentColumns total? selected? onChooseColumns? formats? trigger? fullWidth? />",
              "",
              'Format, presets, Current columns, Choose columns. trigger: "button", "icon" or a function rendering your own; fullWidth fills a footer. Opens upward when there is no room below.',
            ],
            [
              "<ExportDialog open onOpenChange exporter columns initial noun rows? presets? />",
              "",
              "A stepped modal: Columns (a preset, or pick and order them), Format, Download. Back and Next; errors show on the last step.",
            ],
            ["<ExportProgress exporter noun />", "", "Status line while a file builds, with Cancel."],
            ["<ResultCount shown total? noun onReset? />", "", "38 of 214 people · Reset."],
            [
              "<SelectAllMatching all total pageCount onAll noun />",
              "",
              "Select every matching row, across pages.",
            ],
            [
              "<TablePagination pageIndex pageSize total onChange pageSizes? /> (pageSizes false: no select)",
              "",
              "The pager DataTable draws; usable on its own.",
            ],
            ["<ErrorState error title? onRetry? />", "", "Message and details, as an alert."],
            [
              "<GridworksProvider labels? icons? scope? storage?>",
              "",
              "Labels, icons, and the scope and storage of saved views and choices, for everything inside.",
            ],
            [
              "Button, Checkbox, Menu, Dialog, Steps",
              "",
              "The small primitives the components use. Menu opens where it fits and takes fullWidth; its trigger gets MenuTriggerProps. Dialog is the only panel: a centred modal, never a side drawer.",
            ],
          ]}
        />
      </Section>

      <Section title="@kuameh/gridworks-core">
        <PropsTable
          rows={[
            [
              "defineColumns({ id, noun, columns, presets?, defaultSort?, match? })",
              "ColumnRegistry",
              "One column list per table, checked when defined.",
            ],
            [
              "columnMeta(registry)",
              "RegistryMeta",
              "The registry without getters: JSON-safe, for the browser.",
            ],
            [
              "templatePreset(schema, options?)",
              "Preset",
              "An export preset that writes exactly an import schema's columns.",
            ],
            [
              "sortRows(registry, rows, sort)",
              "Row[]",
              "Stable; numbers and dates by value, text naturally, blanks last.",
            ],
            [
              "matchRows / matchRow(registry, rows, { search, filters, params })",
              "Row[] / boolean",
              "Search, typed filters, and the registry's match.",
            ],
            [
              "queryRows(registry, rows, request)",
              "{ rows, total, pageIndex, pageCount }",
              "Filter, sort and page in one call.",
            ],
            ["parseSort(registry, { sort, dir })", "SortSpec", "A URL's sort, checked against the registry."],
            [
              "toCsv / csvCell / parseCsv",
              "string / string[][]",
              "RFC 4180; formula escaping; BOM option; delimiter detection.",
            ],
            [
              "runExport({ columns, rows | fetchPage, preset | columnIds, format, query?, sort? })",
              "ExportFile",
              "The exporter. Excel loads on demand.",
            ],
            [
              "pickColumns, buildTable, tableToCsv, exportFormat, exportFileName",
              "",
              "The exporter's steps, for custom pipelines.",
            ],
            [
              "defineSchema(fields, options?)",
              "UploadSchema",
              "An importer's columns: header, aliases, required, type, oneOf, validate.",
            ],
            [
              "mapHeaders / validateRows / parseCell",
              "",
              "The importer's steps, usable on rows from anywhere.",
            ],
            ["errorText(error)", "{ message, details }", "Any thrown value as text for an error state."],
            ["GridworksError", "Error & { code, details }", "Every error Gridworks throws on purpose."],
          ]}
        />
        <PropsTable
          rows={[
            [
              "@kuameh/gridworks-core/xlsx",
              "toXlsx(table, { sheetName? })",
              "Excel writing (write-excel-file). Typed cells; id columns stay text.",
            ],
            [
              "@kuameh/gridworks-core/upload",
              "readUpload(input, { schema?, maxBytes?, maxUnpackedBytes?, maxEntries?, maxRows? })",
              "CSV and Excel reading with limits and checks.",
            ],
          ]}
        />
      </Section>
    </Page>
  );
}
