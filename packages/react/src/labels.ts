/**
 * Every string the components show or announce. Pass a partial `labels` prop (or a
 * `GridworksProvider` around the app) to translate or reword any of them; the rest keep these
 * English defaults. Functions take the numbers and names they need, so plural rules and word order
 * stay in your hands.
 */
export type Labels = {
  // Table
  loading: string;
  empty: string;
  errorTitle: string;
  retry: string;
  selectAllOnPage: string;
  selectRow: (rowLabel: string) => string;
  actions: string;
  sortBy: (column: string) => string;
  sortedAscending: string;
  sortedDescending: string;
  resizeColumn: (column: string) => string;
  /** Read once when the grid takes focus. */
  keyboardHint: string;
  columnMoved: (column: string, position: number, total: number) => string;
  columnResized: (column: string, px: number) => string;
  rowsSelected: (n: number) => string;
  // Pager
  pagination: string;
  previousPage: string;
  nextPage: string;
  firstPage: string;
  lastPage: string;
  pageOf: (page: number, pageCount: number) => string;
  rowsPerPage: string;
  rangeOf: (from: number, to: number, total: number) => string;
  // Counts and selection
  resultCount: (shown: number, total: number | undefined, noun: [string, string]) => string;
  reset: string;
  selectAllMatching: (total: number, noun: [string, string]) => string;
  onlyThisPage: string;
  // View menu
  view: string;
  viewTitle: string;
  viewDescription: string;
  done: string;
  viewMenuLabel: (hidden: number) => string;
  columns: string;
  reorderHint: string;
  showColumn: (column: string) => string;
  pinColumn: (column: string) => string;
  unpinColumn: (column: string) => string;
  moveUp: (column: string) => string;
  moveDown: (column: string) => string;
  density: string;
  densityCompact: string;
  densityComfortable: string;
  densitySpacious: string;
  resetView: string;
  savedViews: string;
  saveViewAs: string;
  viewName: string;
  save: string;
  deleteView: (name: string) => string;
  modified: string;
  // Export
  export: string;
  exportFormat: string;
  formatCsv: string;
  formatXlsx: string;
  formatCsvHint: string;
  formatXlsxHint: string;
  presets: string;
  currentColumns: string;
  currentColumnsHint: (n: number) => string;
  chooseColumns: string;
  rowCount: (n: number) => string;
  exportTitle: (noun: [string, string]) => string;
  exportDescription: (rows: number | undefined, noun: [string, string]) => string;
  findColumn: string;
  noColumnMatches: string;
  selectAll: string;
  clear: string;
  inThisFile: string;
  columnCount: (n: number) => string;
  pickOneColumn: string;
  leaveOut: (column: string) => string;
  sensitive: string;
  sensitiveHint: string;
  cancel: string;
  exportRows: (rows: number | undefined) => string;
  exporting: (what: string, format: string) => string;
  exportFailed: string;
  close: string;
  template: string;
  steps: string;
  stepColumns: string;
  stepFormat: string;
  stepDownload: string;
  back: string;
  next: string;
  pickColumns: string;
  pickColumnsHint: string;
  whatToExport: string;
  summaryRows: (rows: number | undefined, noun: [string, string]) => string;
  summaryColumns: string;
  summaryFormat: string;
};

const n = (x: number) => x.toLocaleString();
const pick = (x: number, [one, many]: [string, string]) => (x === 1 ? one : many);

export const defaultLabels: Labels = {
  loading: "Loading",
  empty: "Nothing to show yet.",
  errorTitle: "The table couldn't load",
  retry: "Try again",
  selectAllOnPage: "Select every row on this page",
  selectRow: (row) => `Select ${row}`,
  actions: "Actions",
  sortBy: (c) => `Sort by ${c}`,
  sortedAscending: "sorted ascending",
  sortedDescending: "sorted descending",
  resizeColumn: (c) => `Resize ${c}`,
  keyboardHint:
    "Arrow keys move between cells. Enter opens a row, Space selects it. On a header, Enter sorts, Alt with Left or Right moves the column, Alt and Shift with Left or Right resizes it.",
  columnMoved: (c, p, t) => `${c} moved to position ${p} of ${t}.`,
  columnResized: (c, px) => `${c} is ${px} pixels wide.`,
  rowsSelected: (x) => `${n(x)} selected`,
  pagination: "Pages",
  previousPage: "Previous page",
  nextPage: "Next page",
  firstPage: "First page",
  lastPage: "Last page",
  pageOf: (p, c) => `Page ${n(p)} of ${n(c)}`,
  rowsPerPage: "Rows per page",
  rangeOf: (from, to, total) => `${n(from)}–${n(to)} of ${n(total)}`,
  resultCount: (shown, total, noun) =>
    total !== undefined && total !== shown
      ? `${n(shown)} of ${n(total)} ${noun[1]}`
      : `${n(shown)} ${pick(shown, noun)}`,
  reset: "Reset",
  selectAllMatching: (total, noun) => `Select all ${n(total)} ${pick(total, noun)}`,
  onlyThisPage: "Only this page",
  view: "View",
  viewTitle: "Table view",
  viewDescription: "Choose the columns, their order and the row height. Changes save as you make them.",
  done: "Done",
  viewMenuLabel: (hidden) => `View: columns, order and density${hidden ? `, ${hidden} hidden` : ""}`,
  columns: "Columns",
  reorderHint: "Drag, or Alt with Up or Down, to reorder",
  showColumn: (c) => `Show ${c}`,
  pinColumn: (c) => `Pin ${c} to the start`,
  unpinColumn: (c) => `Unpin ${c}`,
  moveUp: (c) => `Move ${c} up`,
  moveDown: (c) => `Move ${c} down`,
  density: "Density",
  densityCompact: "Compact",
  densityComfortable: "Comfortable",
  densitySpacious: "Spacious",
  resetView: "Reset view",
  savedViews: "Saved views",
  saveViewAs: "Save this view as",
  viewName: "View name",
  save: "Save",
  deleteView: (name) => `Delete the ${name} view`,
  modified: "changed",
  export: "Export",
  exportFormat: "Format",
  formatCsv: "CSV",
  formatXlsx: "Excel (.xlsx)",
  formatCsvHint: "Opens anywhere. Spreadsheets may drop leading zeros.",
  formatXlsxHint: "Keeps leading zeros in phone and account numbers.",
  presets: "Presets",
  currentColumns: "Current columns",
  currentColumnsHint: (x) => `The ${n(x)} columns shown, in this order`,
  chooseColumns: "Choose columns…",
  rowCount: (x) => `${n(x)} ${x === 1 ? "row" : "rows"}`,
  exportTitle: (noun) => `Export ${noun[1]}`,
  exportDescription: (rows, noun) =>
    rows === undefined
      ? "Every row matching your filters is exported, not just this page."
      : `${n(rows)} ${pick(rows, noun)} ${rows === 1 ? "matches" : "match"} your filters. Every one is exported, not just this page.`,
  findColumn: "Find a column",
  noColumnMatches: "No column has that name.",
  selectAll: "Select all",
  clear: "Clear",
  inThisFile: "In the file, in this order",
  columnCount: (x) => `${n(x)} ${x === 1 ? "column" : "columns"}`,
  pickOneColumn: "Pick at least one column.",
  leaveOut: (c) => `Leave out ${c}`,
  sensitive: "Sensitive",
  sensitiveHint: "Personal data. Export it only when you need it.",
  cancel: "Cancel",
  exportRows: (rows) => (rows === undefined ? "Export" : `Export ${n(rows)} ${rows === 1 ? "row" : "rows"}`),
  exporting: (what, format) => `Exporting ${what} as ${format}`,
  exportFailed: "The export didn't download",
  close: "Close",
  template: "Template",
  steps: "Steps",
  stepColumns: "Columns",
  stepFormat: "Format",
  stepDownload: "Download",
  back: "Back",
  next: "Next",
  pickColumns: "Pick columns",
  pickColumnsHint: "Choose the columns and their order",
  whatToExport: "What to export",
  summaryRows: (rows, noun) =>
    rows === undefined ? `Every matching ${noun[0]}` : `${n(rows)} ${pick(rows, noun)}`,
  summaryColumns: "Columns",
  summaryFormat: "Format",
};
