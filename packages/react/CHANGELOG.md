# @kuameh/gridworks-react

## 0.2.0

### Minor Changes

- 8a79620: Fixes and options from using 0.1 in a real app.
  
  - `ExportMenu` takes `trigger` (`"button"`, `"icon"`, or a function that renders your own button) and `fullWidth` for a card or sheet footer. Every `Menu` now opens upward when there's no room below and lines up with its trigger's start when its end would run off the screen. `compact` still works and means `trigger="icon"`.
  - Cards: a custom `card` renderer goes in a slot that takes the card's spare width, so a trailing badge or chevron sits at the end, and `cardActions={false}` leaves `rowActions` off the cards.
  - `DataTable`: `pageSizes={false}` (also on `TablePagination`) leaves out the rows-per-page select; a new page's rows fade in (not with reduced motion, and in server mode only once they arrive); `expandedFrom` starts `renderExpanded` content under a given column.
  - `GridworksProvider` takes `scope` and `storage`, used by `useTableView`, `useRememberedChoice`, `ExportMenu` and `ExportDialog` unless they're given their own.
  - styles.css: dialogs centre themselves, so a CSS reset that zeroes margins (Tailwind's preflight) no longer pins them to the top-left; buttons, inputs and selects use `--gw-font-size` instead of the page's font size; on coarse pointers every Gridworks part gets 44px targets, including menu buttons outside the table; new `--gw-font-numeric` and `--gw-font-variant-numeric` tokens for number and money columns; the checkbox is drawn from tokens (`--gw-checkbox-size`, accent, border) in light and dark.
  - Packaging: the published `package.json` no longer lists the workspace-only `@kuameh/source` export condition (which pointed at unpublished `src/` files), and every export has a `default` condition.

### Patch Changes

- Updated dependencies [8a79620]
  - @kuameh/gridworks-core@0.2.0

## 0.1.0

### Minor Changes

- fb8784f: First release. `@kuameh/gridworks-core` has column registries, presets and import templates, sorting and filtering, CSV and Excel export, and a checked CSV/Excel upload reader. `@kuameh/gridworks-react` has `DataTable` with keyboard grid navigation, saved views, column resize, reorder and pinning, virtualised rows, selection, card mode, and the view and export menus.

### Patch Changes

- Updated dependencies [fb8784f]
  - @kuameh/gridworks-core@0.1.0
