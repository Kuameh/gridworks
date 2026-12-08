import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronLeftToLine,
  ChevronRight,
  ChevronRightToLine,
  Close,
  Columns,
  Download,
  DragVertical,
  FileSpreadsheet,
  ListFilter,
  ListRestart,
  Pin,
  PinOff,
  Search,
  Table,
  Trash,
  TriangleWarning,
} from "@coolicons/react";
import { type ComponentType, createContext, type ReactNode, type SVGProps, useContext, useMemo } from "react";
import { defaultLabels, type Labels } from "./labels";
import type { ViewStorage } from "./storage";

/** Any component that renders an icon from SVG props (`aria-hidden`, `className`, `width`...). */
export type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;

export type Icons = {
  sortAscending: IconComponent;
  sortDescending: IconComponent;
  sortNone: IconComponent;
  chevronDown: IconComponent;
  /** "Next" in the reading direction; flipped by CSS in right-to-left layouts. */
  chevronNext: IconComponent;
  chevronPrevious: IconComponent;
  pageFirst: IconComponent;
  pageLast: IconComponent;
  close: IconComponent;
  columns: IconComponent;
  download: IconComponent;
  dragHandle: IconComponent;
  file: IconComponent;
  template: IconComponent;
  chooseColumns: IconComponent;
  resetView: IconComponent;
  pin: IconComponent;
  unpin: IconComponent;
  search: IconComponent;
  moveUp: IconComponent;
  moveDown: IconComponent;
  check: IconComponent;
  remove: IconComponent;
  error: IconComponent;
};

/** The default set, from coolicons (line, regular). */
export const defaultIcons: Icons = {
  sortAscending: ArrowUp,
  sortDescending: ArrowDown,
  sortNone: ArrowDown,
  chevronDown: ChevronDown,
  chevronNext: ChevronRight,
  chevronPrevious: ChevronLeft,
  pageFirst: ChevronLeftToLine,
  pageLast: ChevronRightToLine,
  close: Close,
  columns: Columns,
  download: Download,
  dragHandle: DragVertical,
  file: Table,
  template: FileSpreadsheet,
  chooseColumns: ListFilter,
  resetView: ListRestart,
  pin: Pin,
  unpin: PinOff,
  search: Search,
  moveUp: ArrowUp,
  moveDown: ArrowDown,
  check: Check,
  remove: Trash,
  error: TriangleWarning,
};

type Settings = {
  labels: Labels;
  icons: Icons;
  /** Undefined: not set here, so the hooks' own default ("anon", localStorage). */
  scope?: string | null;
  storage?: ViewStorage | null;
};
const GridworksContext = createContext<Settings>({ labels: defaultLabels, icons: defaultIcons });

/**
 * Settings for every Gridworks component and hook below it: labels, icons, and where saved views
 * and remembered choices live (`scope`, usually the signed-in user's id, and `storage`). Nested
 * providers merge with the one above, and a component's or hook's own props win over both.
 */
export function GridworksProvider({
  labels,
  icons,
  scope,
  storage,
  children,
}: {
  labels?: Partial<Labels>;
  icons?: Partial<Icons>;
  /** Keeps saved views apart per person, for every `useTableView`, `ExportMenu` and `ExportDialog` below. */
  scope?: string | null;
  /** Where they save. `null`: memory only. Default: guarded localStorage. */
  storage?: ViewStorage | null;
  children: ReactNode;
}) {
  const parent = useContext(GridworksContext);
  const value = useMemo(
    () => ({
      labels: { ...parent.labels, ...labels },
      icons: { ...parent.icons, ...icons },
      scope: scope !== undefined ? scope : parent.scope,
      storage: storage !== undefined ? storage : parent.storage,
    }),
    [parent, labels, icons, scope, storage],
  );
  return <GridworksContext.Provider value={value}>{children}</GridworksContext.Provider>;
}

/** The scope and storage in effect: the caller's own when given, else the nearest provider's. */
export function usePersistence(scope?: string | null, storage?: ViewStorage | null) {
  const ctx = useContext(GridworksContext);
  return {
    scope: scope !== undefined ? scope : ctx.scope,
    storage: storage !== undefined ? storage : ctx.storage,
  };
}

/** The labels and icons in effect, with a component's own overrides on top. */
export function useSettings(labels?: Partial<Labels>, icons?: Partial<Icons>): Settings {
  const ctx = useContext(GridworksContext);
  return useMemo(
    () => ({
      labels: labels ? { ...ctx.labels, ...labels } : ctx.labels,
      icons: icons ? { ...ctx.icons, ...icons } : ctx.icons,
    }),
    [ctx, labels, icons],
  );
}

/** Joins class names, skipping falsy ones. */
export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ") || undefined;
