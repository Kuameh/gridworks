/**
 * DataTable: TanStack Table for the column model (order, widths, pins), TanStack Virtual for long
 * lists, Gridworks markup and `--gw-*` styles. See the docs' DataTable page for every prop.
 *
 * - A WAI-ARIA grid: one cell is a tab stop; arrows, Home/End, Ctrl+Home/End and PageUp/PageDown
 *   move it; Enter opens a row (or sorts, on a header); Space selects (Shift+Space selects a range);
 *   Ctrl/Cmd+A selects the page; F2 moves into a cell's own controls and Escape comes back out.
 * - Headers: click or Enter to sort (Shift adds a second sort), drag or Alt+Left/Right to reorder,
 *   drag the edge or Alt+Shift+Left/Right to resize, double-click the edge to reset the width.
 * - A sticky header, sticky pinned columns and a sticky actions column, with edge shadows once the
 *   grid scrolls under them. Logical properties throughout, so right-to-left just works.
 * - Client mode sorts, searches, filters and pages `rows` itself (with core's `queryRows`); server
 *   mode shows `rows` as given and reports sort and page changes.
 * - Past `virtualizeAt` rows only the rows in view are in the DOM.
 * - In a narrow container the rows render as cards from the same columns.
 */
import { type Filter, queryRows, type SortSpec } from "@kuameh/gridworks-core";
import {
  type ColumnDef,
  type ColumnSizingState,
  getCoreRowModel,
  type Header,
  type Updater,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { alignOf, sizeOf, type TableColumn } from "./columns";
import { cx, type Icons, useSettings } from "./context";
import type { Labels } from "./labels";
import { ErrorState, TablePagination } from "./parts";
import { Checkbox } from "./primitives";
import { type Density, type TableView, useTableView } from "./use-table-view";

export type DataTablePart =
  | "root"
  | "scroller"
  | "table"
  | "header"
  | "headerCell"
  | "body"
  | "row"
  | "cell"
  | "cards"
  | "card"
  | "pagination"
  | "empty"
  | "error";

export type Pagination = { pageIndex: number; pageSize: number };

export type Selection = {
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
};

export type DataTableProps<T> = {
  /** The grid's accessible name ("Orders"). */
  caption: string;
  columns: readonly TableColumn<T>[];
  /** Undefined while the first load runs (skeleton rows). */
  rows?: readonly T[];
  getRowId: (row: T, index: number) => string;
  /** From `useTableView`, to save the view. Without it the view lives only while the table is mounted. */
  view?: TableView;
  /** `client` (default) sorts, filters and pages `rows`; `server` shows them as given. */
  mode?: "client" | "server";

  /** Controlled sort. Without it, the sort lives in the view. */
  sort?: readonly SortSpec[];
  onSortChange?: (sort: SortSpec[]) => void;
  /** Shift+click or Shift+Enter adds a column to the sort. Default true. */
  multiSort?: boolean;
  /** Client mode: free-text search across searchable columns. */
  search?: string;
  /** Client mode: column filters (core's `Filter`). */
  filters?: readonly Filter[];

  /** Controlled page. Server mode needs it (with `total`) to show the pager. */
  pagination?: Pagination;
  onPaginationChange?: (next: Pagination) => void;
  /** Client mode without `pagination`: page the rows this many at a time. */
  defaultPageSize?: number;
  /** The pager's rows-per-page choices. Default [25, 50, 100]; false leaves the select out. */
  pageSizes?: readonly number[] | false;
  /** Server mode: rows matching across every page. */
  total?: number;
  /** Client mode: called when the search, filters or rows change the match count (for a `ResultCount`). */
  onResultChange?: (result: { total: number; pageIndex: number; pageCount: number }) => void;

  /** First load: skeleton rows. Also true while `rows` is undefined. */
  loading?: boolean;
  /** A refetch with the old rows still shown: a thin bar under the header, rows stay put. */
  fetching?: boolean;
  /** Shows the message and every detail (see core's `errorText`). */
  error?: unknown;
  onRetry?: () => void;
  renderError?: (error: unknown) => ReactNode;
  /** What to show with no rows. Say what to do next. */
  empty?: ReactNode;
  /** Skeleton rows while loading. Default: the page size, or 8. */
  loadingRows?: number;

  /** Enter or a click on a row. */
  onRowActivate?: (row: T) => void;
  /** Drawn as current (its detail is open). */
  activeRowId?: string | null;
  /** How a row is named in labels ("Select Ama Mensah"). Default: its id. */
  rowLabel?: (row: T) => string;
  /** A trailing cell (row menu), sticky at the end. Clicks inside don't open the row. */
  rowActions?: (row: T) => ReactNode;
  /** Width of the actions cell in px. Default 56. */
  actionsSize?: number;
  /** Content of a full-width row under a row, or null when closed. Turns virtualisation off. */
  renderExpanded?: (row: T) => ReactNode | null;
  /**
   * A column id: the expanded content starts under that column instead of at the row's start (the
   * band still spans the row). Ignored while that column is hidden.
   */
  expandedFrom?: string;
  selection?: Selection;

  /** `auto` (default): cards when the table's own box is narrower than `cardBreakpoint`. */
  layout?: "auto" | "grid" | "cards";
  /** px. Default 640. */
  cardBreakpoint?: number;
  /**
   * Card body. Default: built from the columns' `card` slots. It goes in a slot that takes the
   * card's spare width, so a trailing badge or chevron in it sits at the card's end.
   */
  card?: (row: T) => ReactNode;
  /** Draw `rowActions` at the end of each card. Default true; false when your `card` draws its own. */
  cardActions?: boolean;
  /** The scroll box's max height. Default `var(--gw-max-height)`. */
  maxHeight?: number | string;
  /** Virtualise from this many rows. Default 100. */
  virtualizeAt?: number;
  /** Default: read from the page. */
  dir?: "ltr" | "rtl";
  /** For server rendering and tests: the scroll box size before it is measured. */
  initialRect?: { width: number; height: number };

  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  classNames?: Partial<Record<DataTablePart, string>>;
  className?: string;
  style?: CSSProperties;
};

const SELECT = "__select";
const ACTIONS = "__actions";
const ROW_HEIGHT: Record<Density, number> = { compact: 32, comfortable: 40, spacious: 52 };
const CARD_HEIGHT = 76;
const INTERACTIVE =
  "a[href], button, input, select, textarea, label, summary, [contenteditable], [data-gw-stop]";
const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]";

type Cell = { r: number; c: number };

function useContainerWidth(ref: React.RefObject<HTMLElement | null>, initial: number) {
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    setWidth(el.getBoundingClientRect().width || initial);
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, initial]);
  return width;
}

export function DataTable<T>(props: DataTableProps<T>) {
  const {
    caption,
    columns,
    rows,
    getRowId,
    mode = "client",
    multiSort = true,
    search,
    filters,
    pagination,
    onPaginationChange,
    defaultPageSize,
    pageSizes,
    loading,
    fetching,
    error,
    onRetry,
    renderError,
    empty,
    onRowActivate,
    activeRowId,
    rowLabel,
    rowActions,
    actionsSize = 56,
    renderExpanded,
    expandedFrom,
    selection,
    layout = "auto",
    cardBreakpoint = 640,
    card,
    cardActions = true,
    maxHeight,
    virtualizeAt = 100,
    initialRect,
    classNames,
    className,
    style,
  } = props;
  const { labels: l, icons: ic } = useSettings(props.labels, props.icons);
  const ids = useMemo(() => columns.map((c) => c.id), [columns]);
  const ownView = useTableView({ id: useId(), columns: ids, storage: null });
  const view = props.view ?? ownView;
  const client = mode === "client";
  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  // ── Data: sort, filter and page (client) or pass through (server) ──
  const sorting = useMemo(() => [...(props.sort ?? view.state.sorting)], [props.sort, view.state.sorting]);
  const [innerPage, setInnerPage] = useState<Pagination>({ pageIndex: 0, pageSize: defaultPageSize ?? 0 });
  const page = pagination ?? (defaultPageSize ? innerPage : undefined);
  const setPage = useCallback(
    (next: Pagination) => {
      if (!pagination) setInnerPage(next);
      onPaginationChange?.(next);
    },
    [pagination, onPaginationChange],
  );
  const registry = useMemo(
    () => ({
      columns: columns
        .filter((c) => c.value)
        .map((c) => ({
          key: c.id,
          label: c.header,
          value: c.value as (row: T) => unknown,
          ...(c.type && { type: c.type }),
          sortable: c.sortable !== false,
          searchable:
            c.searchable !== false && (c.type === undefined || c.type === "text" || c.type === "id"),
        })),
    }),
    [columns],
  );
  const filterKey = JSON.stringify([search ?? "", filters ?? []]);
  const lastFilterKey = useRef(filterKey);
  // A new search or filter starts at page 1.
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    if (client && page && page.pageIndex !== 0) setPage({ ...page, pageIndex: 0 });
  }, [filterKey, client, page, setPage]);
  const result = useMemo(() => {
    if (!client || !rows) return undefined;
    return queryRows(registry, rows, {
      ...(search && { search }),
      ...(filters && { filters }),
      sort: sorting,
      ...(page?.pageSize && { pageIndex: page.pageIndex, pageSize: page.pageSize }),
    });
  }, [client, rows, registry, search, filters, sorting, page?.pageIndex, page?.pageSize]);
  const onResultChange = props.onResultChange;
  useEffect(() => {
    if (result)
      onResultChange?.({ total: result.total, pageIndex: result.pageIndex, pageCount: result.pageCount });
  }, [result, onResultChange]);
  const shownRows = client ? result?.rows : rows;
  const total = client ? result?.total : (props.total ?? rows?.length);
  const state: "error" | "loading" | "empty" | "rows" =
    error !== undefined && error !== null && error !== false
      ? "error"
      : loading || !shownRows
        ? "loading"
        : shownRows.length === 0
          ? "empty"
          : "rows";

  const setSorting = (next: SortSpec[]) => {
    if (props.sort === undefined) view.setSorting(next);
    props.onSortChange?.(next);
    if (client && page && page.pageIndex !== 0) setPage({ ...page, pageIndex: 0 });
  };
  const toggleSort = (id: string, additive: boolean) => {
    const col = byId.get(id);
    if (!col || !isSortable(col)) return;
    const first: SortSpec["dir"] =
      col.type === "date" || col.type === "number" || col.type === "money" ? "desc" : "asc";
    const current = sorting.find((s) => s.key === id);
    const nextDir = !current ? first : current.dir === first ? (first === "asc" ? "desc" : "asc") : null;
    if (additive && multiSort) {
      const rest = sorting.filter((s) => s.key !== id);
      setSorting(
        nextDir
          ? current
            ? sorting.map((s) => (s.key === id ? { key: id, dir: nextDir } : s))
            : [...rest, { key: id, dir: nextDir }]
          : rest,
      );
    } else setSorting(nextDir ? [{ key: id, dir: nextDir }] : []);
  };
  const isSortable = (c: TableColumn<T>) => c.sortable ?? (!client || !!c.value);

  // ── Column model ──
  const visible = useMemo(() => view.visible.filter((c) => byId.has(c)), [view.visible, byId]);
  const pinned = visible.filter((c) => view.state.pinned.includes(c));
  const [sizing, setSizing] = useState<ColumnSizingState>(view.state.sizes);
  const sizesKey = JSON.stringify(view.state.sizes);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-sync when the saved sizes change (reset, another tab)
  useEffect(() => setSizing(view.state.sizes), [sizesKey]);

  const defs = useMemo<ColumnDef<T>[]>(
    () => [
      ...(selection
        ? [{ id: SELECT, size: 44, minSize: 44, enableResizing: false } satisfies ColumnDef<T>]
        : []),
      ...columns.map(
        (c): ColumnDef<T> => ({
          id: c.id,
          size: sizeOf(c),
          minSize: c.minSize ?? 56,
          maxSize: c.maxSize ?? 960,
          enableResizing: true,
        }),
      ),
      ...(rowActions
        ? [
            {
              id: ACTIONS,
              size: actionsSize,
              minSize: actionsSize,
              enableResizing: false,
            } satisfies ColumnDef<T>,
          ]
        : []),
    ],
    [columns, selection, rowActions, actionsSize],
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoDir, setAutoDir] = useState<"ltr" | "rtl">("ltr");
  useLayoutEffect(() => {
    if (props.dir || !rootRef.current) return;
    setAutoDir(getComputedStyle(rootRef.current).direction === "rtl" ? "rtl" : "ltr");
  }, [props.dir]);
  const dir = props.dir ?? autoDir;
  const rtl = dir === "rtl";

  const table = useReactTable<T>({
    data: (shownRows ?? []) as T[],
    columns: defs,
    getRowId: (row, index) => getRowId(row, index),
    state: {
      columnOrder: [...(selection ? [SELECT] : []), ...visible, ...(rowActions ? [ACTIONS] : [])],
      columnVisibility: Object.fromEntries(columns.map((c) => [c.id, visible.includes(c.id)])),
      columnPinning: {
        left: [...(selection ? [SELECT] : []), ...pinned],
        right: rowActions ? [ACTIONS] : [],
      },
      columnSizing: sizing,
    },
    onColumnSizingChange: (u: Updater<ColumnSizingState>) =>
      setSizing((s) => (typeof u === "function" ? u(s) : u)),
    manualSorting: true,
    manualPagination: true,
    manualFiltering: true,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    columnResizeDirection: dir,
    getCoreRowModel: getCoreRowModel(),
  });
  // A drag resizes live from local state and saves once, when it ends, not on every pixel.
  const resizing = table.getState().columnSizingInfo.isResizingColumn;
  const wasResizing = useRef<string | false>(false);
  useEffect(() => {
    if (wasResizing.current && !resizing) view.setSizes(sizing);
    wasResizing.current = resizing;
  });
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const tableRows = table.getRowModel().rows;
  const growId = columns.find((c) => c.grow && visible.includes(c.id))?.id;
  const widthOf = (h: Header<T, unknown>) =>
    h.column.id === growId && !sizing[h.column.id] ? undefined : h.getSize();

  // ── Layout: grid or cards, by the table's own width ──
  const width = useContainerWidth(rootRef, initialRect?.width ?? 1024);
  const cards = layout === "cards" || (layout === "auto" && width > 0 && width < cardBreakpoint);

  // ── Virtual rows ──
  const density = view.state.density;
  const virtual = state === "rows" && tableRows.length >= virtualizeAt && !renderExpanded;
  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (cards ? CARD_HEIGHT : ROW_HEIGHT[density]),
    overscan: 8,
    enabled: virtual,
    ...(initialRect && { initialRect }),
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: row heights change with density and layout
  useEffect(() => {
    if (virtual) virtualizer.measure();
  }, [density, cards]);
  const items = virtual ? virtualizer.getVirtualItems() : null;
  const padTop = items?.length ? (items[0]?.start ?? 0) : 0;
  const padBottom = items?.length ? virtualizer.getTotalSize() - (items[items.length - 1]?.end ?? 0) : 0;
  const shown = items
    ? items.flatMap((v) =>
        tableRows[v.index] ? [{ row: tableRows[v.index] as (typeof tableRows)[number], index: v.index }] : [],
      )
    : tableRows.map((row, index) => ({ row, index }));

  // ── Selection ──
  const picked = useMemo(() => new Set(selection?.selected ?? []), [selection?.selected]);
  const pageIds = useMemo(() => tableRows.map((r) => r.id), [tableRows]);
  const anchor = useRef<number | null>(null);
  const allOn = pageIds.length > 0 && pageIds.every((i) => picked.has(i));
  const someOn = !allOn && pageIds.some((i) => picked.has(i));
  const toggleRow = (index: number, range: boolean) => {
    if (!selection || selection.disabled) return;
    const id = pageIds[index];
    if (id === undefined) return;
    if (range && anchor.current !== null) {
      const [a, b] = [Math.min(anchor.current, index), Math.max(anchor.current, index)];
      selection.onChange([...new Set([...selection.selected, ...pageIds.slice(a, b + 1)])]);
    } else {
      selection.onChange(
        picked.has(id) ? selection.selected.filter((x) => x !== id) : [...selection.selected, id],
      );
      anchor.current = index;
    }
  };
  const toggleAll = () => {
    if (!selection || selection.disabled) return;
    selection.onChange(
      allOn
        ? selection.selected.filter((x) => !pageIds.includes(x))
        : [...new Set([...selection.selected, ...pageIds])],
    );
  };

  // ── Keyboard: a grid with one tab stop ──
  const [active, setActive] = useState<Cell>({ r: 0, c: 0 });
  const pendingFocus = useRef<Cell | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const lastRow = state === "rows" ? tableRows.length - 1 : -1;
  const cur: Cell = {
    r: Math.max(-1, Math.min(active.r, lastRow)),
    c: Math.max(0, Math.min(active.c, headers.length - 1)),
  };
  const cellSelector = (cell: Cell) => `[data-gw-cell][data-row="${cell.r}"][data-col="${cell.c}"]`;
  /** `afterRender`: the cell moves (a column reorder), so focus it once React has drawn the new order. */
  const focusCell = (cell: Cell, afterRender = false) => {
    const next = {
      r: Math.max(-1, Math.min(lastRow, cell.r)),
      c: Math.max(0, Math.min(headers.length - 1, cell.c)),
    };
    setActive(next);
    pendingFocus.current = next;
    if (virtual && next.r >= 0) virtualizer.scrollToIndex(next.r, { align: "auto" });
    if (afterRender) return;
    const el = scrollRef.current?.querySelector<HTMLElement>(cellSelector(next));
    if (el) {
      el.focus();
      pendingFocus.current = null;
    }
  };
  useLayoutEffect(() => {
    // A cell scrolled into the virtual window after the key press: focus it once it exists.
    const p = pendingFocus.current;
    if (!p) return;
    const el = scrollRef.current?.querySelector<HTMLElement>(cellSelector(p));
    if (el) {
      el.focus();
      pendingFocus.current = null;
    }
  });
  useLayoutEffect(() => {
    // Controls inside cells (row menus, links) are reached with F2, not Tab: one tab stop per grid.
    for (const el of scrollRef.current?.querySelectorAll<HTMLElement>(`[data-gw-cell] :is(${FOCUSABLE})`) ??
      []) {
      if (el.getAttribute("tabindex") !== "-1") el.setAttribute("tabindex", "-1");
    }
  });

  const pageRows = () => {
    const h = scrollRef.current?.clientHeight ?? 400;
    return Math.max(1, Math.floor(h / ROW_HEIGHT[density]) - 1);
  };
  const moveColumn = (id: string, step: 1 | -1, c: number) => {
    const group = view.state.pinned.includes(id) ? pinned : visible.filter((v) => !pinned.includes(v));
    const neighbour = group[group.indexOf(id) + step];
    if (!neighbour) return;
    view.move(id, neighbour);
    const pos = visible.indexOf(neighbour) + 1;
    setAnnouncement(l.columnMoved(byId.get(id)?.header ?? id, pos, visible.length));
    focusCell({ r: -1, c: c + step }, true);
  };
  const resizeColumn = (id: string, delta: number) => {
    const col = table.getColumn(id);
    if (!col?.getCanResize()) return;
    const px = Math.max(
      col.columnDef.minSize ?? 56,
      Math.min(col.columnDef.maxSize ?? 960, col.getSize() + delta),
    );
    setSizing((s) => ({ ...s, [id]: px }));
    view.setSize(id, px);
    setAnnouncement(l.columnResized(byId.get(id)?.header ?? id, px));
  };

  const onGridKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const cellEl = (e.target as HTMLElement).closest<HTMLElement>("[data-gw-cell]");
    if (!cellEl) return;
    const r = Number(cellEl.dataset.row);
    const c = Number(cellEl.dataset.col);
    // A click on a row's checkbox leaves focus on it: treat keys there as keys on its cell.
    if ((e.target as HTMLElement).hasAttribute("data-gw-cell-control")) cellEl.focus();
    else if (e.target !== cellEl) {
      // Inside a cell's own controls: Escape (or F2) goes back to the cell; everything else is theirs.
      if (e.key === "Escape" || e.key === "F2") {
        e.preventDefault();
        cellEl.focus();
      }
      return;
    }
    const colId = headers[c]?.column.id ?? "";
    const isData = colId !== SELECT && colId !== ACTIONS;
    const forward = (key: string) => (key === "ArrowRight") !== rtl;
    if (r === -1 && e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && isData) {
      e.preventDefault();
      if (e.shiftKey) resizeColumn(colId, forward(e.key) ? 16 : -16);
      else moveColumn(colId, forward(e.key) ? 1 : -1, c);
      return;
    }
    const last = headers.length - 1;
    const mod = e.ctrlKey || e.metaKey;
    const go: Partial<Record<string, Cell>> = {
      ArrowRight: { r, c: c + (rtl ? -1 : 1) },
      ArrowLeft: { r, c: c + (rtl ? 1 : -1) },
      ArrowDown: { r: r + 1, c },
      ArrowUp: { r: r - 1, c },
      Home: mod ? { r: -1, c: 0 } : { r, c: 0 },
      End: mod ? { r: lastRow, c: last } : { r, c: last },
      PageDown: { r: r === -1 ? Math.min(lastRow, pageRows() - 1) : r + pageRows(), c },
      PageUp: { r: Math.max(r === -1 ? -1 : 0, r - pageRows()), c },
    };
    const target = go[e.key];
    if (target) {
      e.preventDefault();
      focusCell(target);
      return;
    }
    if (e.key === "F2") {
      const inner = cellEl.querySelector<HTMLElement>(FOCUSABLE);
      if (inner) {
        e.preventDefault();
        inner.focus();
      }
      return;
    }
    if (r === -1) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (colId === SELECT) toggleAll();
        else if (isData) toggleSort(colId, e.shiftKey);
      }
      return;
    }
    const row = tableRows[r];
    if (!row) return;
    if (e.key === "Enter") {
      e.preventDefault();
      const inner = colId === ACTIONS ? cellEl.querySelector<HTMLElement>(FOCUSABLE) : null;
      if (inner) inner.focus();
      else onRowActivate?.(row.original);
    } else if (e.key === " " && selection) {
      e.preventDefault();
      toggleRow(r, e.shiftKey);
    } else if (mod && e.key.toLowerCase() === "a" && selection) {
      e.preventDefault();
      if (!selection.disabled) selection.onChange([...new Set([...selection.selected, ...pageIds])]);
    }
  };
  const onGridFocus = (e: React.FocusEvent<HTMLElement>) => {
    const cellEl = (e.target as HTMLElement).closest<HTMLElement>("[data-gw-cell]");
    if (!cellEl) return;
    const next = { r: Number(cellEl.dataset.row), c: Number(cellEl.dataset.col) };
    if (next.r !== active.r || next.c !== active.c) setActive(next);
  };

  // ── A new page fades in (CSS, and only without reduced motion) ──
  // When a different set of rows is drawn for a different page. In server mode the rows arrive
  // after the page changes, so it waits for them; a sort or a search on the same page doesn't fade.
  const pageNow = page ? (result?.pageIndex ?? page.pageIndex) : 0;
  const idsKey = pageIds.join("\u0000");
  const drawn = useRef<{ page: number; ids: string } | null>(null);
  const [entering, setEntering] = useState(false);
  useLayoutEffect(() => {
    if (state !== "rows") return;
    const last = drawn.current;
    if (last?.ids === idsKey) return;
    drawn.current = { page: pageNow, ids: idsKey };
    if (last && last.page !== pageNow && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      setEntering(true);
  }, [idsKey, state, pageNow]);
  useEffect(() => {
    const root = rootRef.current;
    if (!entering || !root) return;
    // The fade on a row or card has finished (the only animation they have).
    const done = (e: Event) => {
      if ((e.target as Element).matches(".gw-row, .gw-card")) setEntering(false);
    };
    root.addEventListener("animationend", done);
    return () => root.removeEventListener("animationend", done);
  }, [entering]);

  // ── Edge shadows on pinned columns ──
  const updateEdges = useCallback(() => {
    const s = scrollRef.current;
    const root = rootRef.current;
    if (!s || !root) return;
    const x = Math.abs(s.scrollLeft);
    root.toggleAttribute("data-scrolled-start", x > 0);
    root.toggleAttribute("data-overflow-end", x + s.clientWidth < s.scrollWidth - 1);
  }, []);
  useLayoutEffect(updateEdges);

  // ── Header drag to reorder ──
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const offset = page?.pageSize ? (result?.pageIndex ?? page.pageIndex) * page.pageSize : 0;
  const totalForAria = (client ? total : (props.total ?? total)) ?? 0;
  const span = headers.length;
  // Columns the expanded content leaves empty before it: those before `expandedFrom`.
  const lead = expandedFrom
    ? Math.max(
        0,
        headers.findIndex((h) => h.column.id === expandedFrom),
      )
    : 0;
  const tabIndexOf = (r: number, c: number) => (r === cur.r && c === cur.c ? 0 : -1);
  const labelOf = (row: T, id: string) => rowLabel?.(row) ?? id;

  const pinStyle = (h: {
    column: {
      getIsPinned: () => false | "left" | "right";
      getStart: (p?: "left") => number;
      getAfter: (p?: "right") => number;
      getIsLastColumn: (p?: "left") => boolean;
      getIsFirstColumn: (p?: "right") => boolean;
    };
  }) => {
    const p = h.column.getIsPinned();
    if (p === "left")
      return {
        pin: "start" as const,
        edge: h.column.getIsLastColumn("left") ? ("start" as const) : undefined,
        style: { insetInlineStart: h.column.getStart("left") } satisfies CSSProperties,
      };
    if (p === "right")
      return {
        pin: "end" as const,
        edge: h.column.getIsFirstColumn("right") ? ("end" as const) : undefined,
        style: { insetInlineEnd: h.column.getAfter("right") } satisfies CSSProperties,
      };
    return { pin: undefined, edge: undefined, style: undefined };
  };

  const SortAsc = ic.sortAscending;
  const SortDesc = ic.sortDescending;
  const SortNone = ic.sortNone;

  const headCell = (h: Header<T, unknown>, c: number) => {
    const id = h.column.id;
    const pin = pinStyle(h);
    const common = {
      "data-gw-cell": "",
      "data-row": -1,
      "data-col": c,
      "data-pinned": pin.pin,
      "data-pin-edge": pin.edge,
      tabIndex: tabIndexOf(-1, c),
      "aria-colindex": c + 1,
      style: { ...pin.style, width: widthOf(h) },
    };
    if (id === SELECT)
      return (
        <th
          key={id}
          role="columnheader"
          className={cx("gw-th", "gw-th-select", classNames?.headerCell)}
          data-part="header-cell"
          data-kind="select"
          {...common}
          aria-label={l.selectAllOnPage}
        >
          <Checkbox
            data-gw-cell-control=""
            tabIndex={-1}
            aria-label={l.selectAllOnPage}
            checked={allOn}
            indeterminate={someOn}
            disabled={selection?.disabled || state !== "rows"}
            onChange={toggleAll}
          />
        </th>
      );
    if (id === ACTIONS)
      return (
        <th
          key={id}
          role="columnheader"
          className={cx("gw-th", "gw-th-actions", classNames?.headerCell)}
          data-part="header-cell"
          data-kind="actions"
          {...common}
        >
          <span className="gw-sr-only">{l.actions}</span>
        </th>
      );
    const col = byId.get(id) as TableColumn<T>;
    const sortable = isSortable(col);
    const s = sorting.find((x) => x.key === id);
    const sortIndex = sorting.length > 1 && s ? sorting.indexOf(s) + 1 : undefined;
    const align = alignOf(col);
    return (
      <th
        key={id}
        role="columnheader"
        scope="col"
        className={cx("gw-th", classNames?.headerCell, col.headerClassName)}
        data-part="header-cell"
        data-column={id}
        data-align={align}
        data-sortable={sortable || undefined}
        data-sorted={s?.dir}
        data-dragging={dragging === id || undefined}
        data-drop-target={over === id || undefined}
        aria-sort={s ? (s.dir === "asc" ? "ascending" : "descending") : sortable ? "none" : undefined}
        aria-description={sortable ? l.sortBy(col.header) : undefined}
        {...common}
        onClick={(e) => {
          if (sortable && !(e.target as HTMLElement).closest("[data-gw-resizer]")) toggleSort(id, e.shiftKey);
        }}
        onDragOver={(e) => {
          if (!dragging || dragging === id) return;
          e.preventDefault();
          setOver(id);
        }}
        onDragLeave={() => setOver((o) => (o === id ? null : o))}
        onDrop={(e) => {
          e.preventDefault();
          if (dragging && dragging !== id) view.move(dragging, id);
          setDragging(null);
          setOver(null);
        }}
      >
        {/* The label drags (not the whole cell), so a drag on the edge resizes instead of moving the column. */}
        <span
          className="gw-th-inner"
          draggable
          onDragStart={(e) => {
            setDragging(id);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
          }}
          onDragEnd={() => {
            setDragging(null);
            setOver(null);
          }}
        >
          <span className="gw-th-label">{col.header}</span>
          {sortable && (
            <span className="gw-sort-icon" aria-hidden="true" data-sorted={s?.dir}>
              {s?.dir === "asc" ? (
                <SortAsc className="gw-icon" />
              ) : s?.dir === "desc" ? (
                <SortDesc className="gw-icon" />
              ) : (
                <SortNone className="gw-icon" />
              )}
              {sortIndex && <span className="gw-sort-index">{sortIndex}</span>}
            </span>
          )}
        </span>
        {h.column.getCanResize() && (
          <span
            data-gw-resizer=""
            className="gw-resizer"
            data-resizing={h.column.getIsResizing() || undefined}
            aria-hidden="true"
            onMouseDown={h.getResizeHandler()}
            onTouchStart={h.getResizeHandler()}
            onDoubleClick={() => {
              setSizing((x) => {
                const { [id]: _drop, ...rest } = x;
                return rest;
              });
              view.setSize(id, null);
            }}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </th>
    );
  };

  const skeletonCount = props.loadingRows ?? (page?.pageSize ? Math.min(page.pageSize, 12) : 8);

  const grid = (
    <table
      role="grid"
      aria-label={caption}
      aria-busy={state === "loading" || fetching || undefined}
      aria-rowcount={state === "rows" ? totalForAria + 1 : -1}
      aria-colcount={headers.length}
      aria-multiselectable={selection ? true : undefined}
      aria-description={l.keyboardHint}
      className={cx("gw-table", classNames?.table)}
      data-part="table"
      style={{ width: table.getTotalSize() }}
      onKeyDown={onGridKeyDown}
      onFocus={onGridFocus}
    >
      <colgroup>
        {headers.map((h) => (
          <col key={h.id} style={{ width: widthOf(h) }} />
        ))}
      </colgroup>
      <thead className={cx("gw-thead", classNames?.header)} data-part="header">
        <tr role="row" aria-rowindex={1}>
          {headers.map(headCell)}
        </tr>
      </thead>
      <tbody className={cx("gw-tbody", classNames?.body)} data-part="body">
        {state === "error" || state === "empty" ? (
          <tr role="row" aria-rowindex={2}>
            <td role="gridcell" colSpan={span} className="gw-td gw-td-message">
              {state === "error" ? (
                (renderError?.(error) ?? (
                  <ErrorState
                    error={error}
                    {...(onRetry && { onRetry })}
                    labels={l}
                    icons={ic}
                    className={classNames?.error}
                  />
                ))
              ) : (
                <div className={cx("gw-empty", classNames?.empty)} data-part="empty">
                  {empty ?? l.empty}
                </div>
              )}
            </td>
          </tr>
        ) : state === "loading" ? (
          Array.from({ length: skeletonCount }, (_, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
            <tr key={r} role="row" className="gw-row gw-row-skeleton" aria-hidden="true">
              {headers.map((h, c) => (
                <td
                  key={h.id}
                  role="gridcell"
                  className="gw-td"
                  data-pinned={pinStyle(h).pin}
                  style={pinStyle(h).style}
                >
                  {h.column.id !== SELECT && h.column.id !== ACTIONS && (
                    <span
                      className="gw-skeleton"
                      style={{ inlineSize: `${[72, 48, 60, 36][(r + c) % 4]}%` }}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))
        ) : (
          <>
            {padTop > 0 && (
              <tr role="presentation" aria-hidden="true" className="gw-spacer">
                <td colSpan={span} style={{ height: padTop }} />
              </tr>
            )}
            {shown.map(({ row, index }) => {
              const id = row.id;
              const selected = picked.has(id);
              const more = renderExpanded?.(row.original) ?? null;
              return (
                <Fragment key={id}>
                  <tr
                    role="row"
                    ref={virtual ? virtualizer.measureElement : undefined}
                    data-index={index}
                    aria-rowindex={offset + index + 2}
                    aria-selected={selection ? selected : undefined}
                    aria-expanded={renderExpanded ? more !== null : undefined}
                    className={cx("gw-row", classNames?.row)}
                    data-part="row"
                    data-selected={selected || undefined}
                    data-active={activeRowId === id || undefined}
                    data-clickable={onRowActivate ? "" : undefined}
                    onClick={(e) => {
                      if (!onRowActivate || (e.target as HTMLElement).closest(INTERACTIVE)) return;
                      onRowActivate(row.original);
                    }}
                  >
                    {row.getVisibleCells().map((cell, c) => {
                      const cid = cell.column.id;
                      const pin = pinStyle(cell);
                      const common = {
                        role: "gridcell",
                        "data-gw-cell": "",
                        "data-row": index,
                        "data-col": c,
                        "data-pinned": pin.pin,
                        "data-pin-edge": pin.edge,
                        "aria-colindex": c + 1,
                        tabIndex: tabIndexOf(index, c),
                        style: pin.style,
                      };
                      if (cid === SELECT)
                        return (
                          <td
                            key={cid}
                            className={cx("gw-td", "gw-td-select", classNames?.cell)}
                            data-part="cell"
                            {...common}
                            aria-selected={selected}
                          >
                            <Checkbox
                              data-gw-cell-control=""
                              tabIndex={-1}
                              aria-label={l.selectRow(labelOf(row.original, id))}
                              checked={selected}
                              disabled={selection?.disabled}
                              onChange={(e) =>
                                toggleRow(index, (e.nativeEvent as MouseEvent).shiftKey === true)
                              }
                            />
                          </td>
                        );
                      if (cid === ACTIONS)
                        return (
                          <td
                            key={cid}
                            className={cx("gw-td", "gw-td-actions", classNames?.cell)}
                            data-part="cell"
                            {...common}
                          >
                            {rowActions?.(row.original)}
                          </td>
                        );
                      const col = byId.get(cid) as TableColumn<T>;
                      return (
                        <td
                          key={cid}
                          className={cx("gw-td", classNames?.cell, col.className)}
                          data-part="cell"
                          data-column={cid}
                          data-type={col.type ?? "text"}
                          data-align={alignOf(col)}
                          data-wrap={col.wrap || undefined}
                          {...common}
                        >
                          {renderCell(col, row.original)}
                        </td>
                      );
                    })}
                  </tr>
                  {more !== null && (
                    <tr role="row" className="gw-row-expanded" data-part="expanded-row">
                      {lead > 0 && <td role="gridcell" colSpan={lead} className="gw-td gw-td-expanded" />}
                      <td role="gridcell" colSpan={span - lead} className="gw-td gw-td-expanded">
                        {more}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {padBottom > 0 && (
              <tr role="presentation" aria-hidden="true" className="gw-spacer">
                <td colSpan={span} style={{ height: padBottom }} />
              </tr>
            )}
          </>
        )}
      </tbody>
    </table>
  );

  // ── Cards: the same columns, one card per row ──
  const slot = (s: TableColumn<T>["card"]) => columns.filter((c) => visible.includes(c.id) && c.card === s);
  const firstVisible = columns.find((c) => visible.includes(c.id) && c.card !== false);
  const title = slot("title")[0] ?? firstVisible;
  const lines = columns.filter(
    (c) =>
      visible.includes(c.id) &&
      c !== title &&
      (c.card === "line" || (c.card === undefined && !slot("title").includes(c))),
  );
  const autoCard = (row: T) => (
    <span className="gw-card-body-inner">
      <span className="gw-card-head">
        <span className="gw-card-title">{title && renderCell(title, row)}</span>
        {slot("badge").map((c) => (
          <span key={c.id} className="gw-card-badge">
            {renderCell(c, row)}
          </span>
        ))}
      </span>
      {slot("meta").length > 0 && (
        <span className="gw-card-meta">
          {slot("meta").map((c) => (
            <span key={c.id} data-type={c.type}>
              {renderCell(c, row)}
            </span>
          ))}
        </span>
      )}
      {lines.slice(0, 4).map((c) => (
        <span key={c.id} className="gw-card-line">
          <span className="gw-card-line-label">{c.header}</span>
          <span className="gw-card-line-value" data-type={c.type}>
            {renderCell(c, row)}
          </span>
        </span>
      ))}
    </span>
  );
  const cardBody = card ?? autoCard;
  const cardList = (
    <div
      className={cx("gw-cards", classNames?.cards)}
      data-part="cards"
      role="region"
      aria-label={caption}
      aria-busy={state === "loading" || fetching || undefined}
    >
      {state === "error" ? (
        (renderError?.(error) ?? (
          <ErrorState
            error={error}
            {...(onRetry && { onRetry })}
            labels={l}
            icons={ic}
            className={classNames?.error}
          />
        ))
      ) : state === "empty" ? (
        <div className={cx("gw-empty", classNames?.empty)} data-part="empty">
          {empty ?? l.empty}
        </div>
      ) : (
        <ul className="gw-card-list">
          {padTop > 0 && <li aria-hidden="true" className="gw-spacer" style={{ height: padTop }} />}
          {state === "loading"
            ? Array.from({ length: Math.min(skeletonCount, 6) }, (_, r) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholder cards have no identity
                <li key={r} className="gw-card gw-card-skeleton" aria-hidden="true">
                  <span className="gw-skeleton" style={{ inlineSize: "55%" }} />
                  <span className="gw-skeleton" style={{ inlineSize: "80%" }} />
                  <span className="gw-skeleton" style={{ inlineSize: "40%" }} />
                </li>
              ))
            : shown.map(({ row, index }) => {
                const id = row.id;
                const selected = picked.has(id);
                return (
                  <li
                    key={id}
                    ref={virtual ? virtualizer.measureElement : undefined}
                    data-index={index}
                    className={cx("gw-card", classNames?.card)}
                    data-part="card"
                    data-selected={selected || undefined}
                    data-active={activeRowId === id || undefined}
                  >
                    {selection && (
                      <label className="gw-card-select">
                        <Checkbox
                          aria-label={l.selectRow(labelOf(row.original, id))}
                          checked={selected}
                          disabled={selection.disabled}
                          onChange={(e) => toggleRow(index, (e.nativeEvent as MouseEvent).shiftKey === true)}
                        />
                      </label>
                    )}
                    {onRowActivate ? (
                      <button
                        type="button"
                        className="gw-card-body"
                        onClick={() => onRowActivate(row.original)}
                      >
                        <span className="gw-card-content" data-part="card-content">
                          {cardBody(row.original)}
                        </span>
                        <ic.chevronNext className="gw-icon gw-flip gw-card-chevron" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="gw-card-body">
                        <span className="gw-card-content" data-part="card-content">
                          {cardBody(row.original)}
                        </span>
                      </div>
                    )}
                    {rowActions && cardActions && (
                      <div className="gw-card-actions">{rowActions(row.original)}</div>
                    )}
                  </li>
                );
              })}
          {padBottom > 0 && <li aria-hidden="true" className="gw-spacer" style={{ height: padBottom }} />}
        </ul>
      )}
    </div>
  );

  const pagerTotal = client ? (result?.total ?? 0) : props.total;
  return (
    <div
      ref={rootRef}
      className={cx("gw-root", classNames?.root, className)}
      data-part="root"
      data-density={density}
      data-layout={cards ? "cards" : "grid"}
      data-state={state}
      data-fetching={fetching || undefined}
      data-entering={entering || undefined}
      dir={props.dir}
      style={style}
    >
      <div
        ref={scrollRef}
        className={cx("gw-scroller", classNames?.scroller)}
        data-part="scroller"
        onScroll={updateEdges}
        style={maxHeight !== undefined ? { maxHeight } : undefined}
      >
        {cards ? cardList : grid}
      </div>
      {fetching && state === "rows" && (
        <span className="gw-progress" aria-hidden="true">
          <span className="gw-progress-bar" />
        </span>
      )}
      {page?.pageSize && pagerTotal !== undefined && state !== "error" ? (
        <TablePagination
          pageIndex={result?.pageIndex ?? page.pageIndex}
          pageSize={page.pageSize}
          total={pagerTotal}
          onChange={setPage}
          labels={l}
          icons={ic}
          {...(pageSizes !== undefined && { pageSizes })}
          {...(classNames?.pagination && { className: classNames.pagination })}
        />
      ) : null}
      <span className="gw-sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

function renderCell<T>(col: TableColumn<T>, row: T): ReactNode {
  if (col.cell) return col.cell(row);
  const v = col.value?.(row);
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toLocaleDateString();
  if (typeof v === "number") return v.toLocaleString();
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}
