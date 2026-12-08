# Gridworks

An accessible, keyboard-first data table for React, and the column, export and import logic behind it. MIT licensed.

- **`@kuameh/gridworks-core`**: column registries, presets and import schemas, sorting and filtering, CSV and Excel export, and a checked CSV/Excel upload reader. No React; runs in browsers, Node, workers and edge runtimes.
- **`@kuameh/gridworks-react`**: `DataTable` and the parts around it: saved views, the view and export menus, URL state, result counts.

Docs and live examples: https://kuameh.github.io/gridworks/

## Install

The packages are on GitHub Packages. Tell npm where `@kuameh` packages live, in an `.npmrc` next to your `package.json`:

```ini
@kuameh:registry=https://npm.pkg.github.com
```

GitHub Packages asks for a token even for public packages. Create a personal access token with the `read:packages` scope and put it in your user `~/.npmrc` (not in the project):

```ini
//npm.pkg.github.com/:_authToken=YOUR_TOKEN
```

Then:

```sh
pnpm add @kuameh/gridworks-react @kuameh/gridworks-core
```

React 19 is a peer dependency.

## A table in 30 seconds

```tsx
import { defineColumns } from "@kuameh/gridworks-core";
import { columnsFrom, DataTable, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import "@kuameh/gridworks-react/styles.css";

type Person = { id: string; name: string; city: string; joined: string };

// One column list, read by the table, the view menu and any export.
const PEOPLE = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [
    { key: "name", label: "Name", value: (p) => p.name },
    { key: "city", label: "City", value: (p) => p.city },
    { key: "joined", label: "Joined", type: "date", value: (p) => p.joined },
  ],
});
const columns = columnsFrom(PEOPLE);

export function PeopleTable({ people }: { people: Person[] }) {
  const view = useTableView({ id: "people", columns: columns.map((c) => c.id) });
  return (
    <>
      <ViewMenu columns={columns} view={view} />
      <DataTable
        caption="People"
        columns={columns}
        rows={people}
        getRowId={(p) => p.id}
        view={view}
        defaultPageSize={25}
      />
    </>
  );
}
```

## Features

- **Keyboard grid.** A WAI-ARIA grid with one tab stop: arrows, Home/End, Ctrl+Home/End and Page Up/Down move between cells; Enter opens a row; Space selects, Shift+Space selects a range, Ctrl+A selects the page; F2 reaches a cell's own buttons. Headers sort with Enter, move with Alt+Left/Right and resize with Alt+Shift+Left/Right, and both are announced.
- **Columns people control.** Drag to resize and reorder, pin to the start (with edge shadows once content scrolls under), hide, change density. All of it is the saved view.
- **Saved views.** Per table and per person, saved as they change, with named views to switch between. Storage is pluggable; the default is guarded `localStorage` that never throws. Set the person's `scope` (and the `storage`) once on `GridworksProvider`.
- **Client or server mode.** Give it every row and it sorts, searches, filters and pages them with core's `queryRows`; or give it a page and it reports sort and page changes. `useUrlState` keeps the request in the address bar.
- **100,000 rows.** Past 100 rows only the rows in view are drawn (TanStack Virtual), with the real row count still announced.
- **Selection.** Checkboxes, Shift-click ranges, and "Select all 214 people" across pages.
- **States.** Skeleton rows on first load, a progress bar on refetch, an error state that shows the message and every detail, and your own empty message.
- **Cards in narrow containers.** Below 640px of its own width (not the window's), rows become cards built from the same columns, or from your own `card` renderer (`cardActions={false}` leaves the row menu to it).
- **Exports that match the screen.** CSV (RFC 4180, optional BOM, formula-injection escaping) and Excel with typed cells, from presets, the current columns, or a stepped modal to pick and order them. Transport-agnostic: `useTableExport` takes a `fetcher`, so the file can come from your API or from `runExport` in the browser.
- **Imports that match the export.** `templatePreset(schema)` writes exactly the columns `readUpload(file, { schema })` reads. Uploads are checked: size caps, a zip-bomb guard that unpacks Excel files as a stream and stops past 20 MB or 200 parts, header mapping with aliases, and per-cell issues with the spreadsheet's row number.
- **Your design system.** Every colour, radius, space, row height and font is a `--gw-*` custom property; light and dark built in; every part has a `gw-*` class and `data-part`. No Tailwind needed.
- **Any language, either direction.** Every string is in `labels`, every icon in `icons` (coolicons by default). Logical CSS properties, so right-to-left needs nothing extra. Reduced motion turns animation off.
- **Modals, not drawers.** The view settings and the export flow are centred modals that become bottom sheets on narrow screens. Menus open upward when there's no room below, so an `ExportMenu` with `fullWidth` works in a card or sheet footer.

## Theming

Map your tokens onto Gridworks once:

```css
:root {
  --gw-font: var(--font-sans);
  --gw-bg: var(--surface);
  --gw-fg: var(--text);
  --gw-border: var(--border);
  --gw-accent: var(--brand);
  --gw-accent-fg: var(--on-brand);
  --gw-focus: var(--focus-ring);
  --gw-radius: var(--radius-lg);
}
```

Every rule is inside `:where()`, so your own classes win without `!important`. Dark mode follows `prefers-color-scheme`; set `data-theme="light"` or `"dark"` on any ancestor to force one. A CSS reset such as Tailwind's preflight is fine: dialogs centre themselves and controls take `--gw-font-size`, not the page's. Number and money columns read `--gw-font-numeric` and `--gw-font-variant-numeric` (default: `--gw-font`, tabular figures). The full token list is on the [Theming page](https://kuameh.github.io/gridworks/#/theming).

## Packages

| Package                                     | What it is                                                                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@kuameh/gridworks-core`](packages/core)   | Column registries, presets, import schemas, `sortRows`, `matchRows`, `queryRows`, `toCsv`, `parseCsv`, `runExport`. Subpaths: `/xlsx` (Excel writer), `/upload` (`readUpload`). |
| [`@kuameh/gridworks-react`](packages/react) | `DataTable`, `useTableView`, `ViewMenu`, `ExportMenu`, `ExportDialog`, `useTableExport`, `useUrlState`, `ResultCount`, `SelectAllMatching`, and `styles.css`.                   |
| [`apps/docs`](apps/docs)                    | The docs site and playground (not published).                                                                                                                                   |

## Roadmap

Gridworks is meant to hold more data components than the table. Each one will be its own package, scaffolded with `pnpm new <name>`:

- **Filter bar**: typed column filters (text, number and date ranges, one-of) that produce core `Filter`s, with the same URL state.
- **Import wizard**: drop a file, map unknown headers by hand, fix cells inline, then submit `valid` rows.
- **Pivot and group-by**: grouped rows with subtotals, from the same registry.
- **Editable cells**: in-grid editing with validation from an import schema.
- **Charts from a table**: a summary chart over the current query.

## Development

```sh
pnpm install
pnpm docs        # the docs site at http://localhost:5173/gridworks/
pnpm test        # Vitest: core in Node, React in jsdom
pnpm lint        # Biome
pnpm typecheck
pnpm build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding a component and releasing.

## License

[MIT](LICENSE)
