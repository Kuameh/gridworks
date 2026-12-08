# @kuameh/gridworks-react

The [Gridworks](https://github.com/Kuameh/gridworks) data table for React 19: a keyboard-first ARIA grid with saved views, column resize, reorder and pinning, virtualised rows, selection, card mode for narrow containers, and CSV/Excel export menus.

```sh
pnpm add @kuameh/gridworks-react @kuameh/gridworks-core
```

(Published to GitHub Packages: add `@kuameh:registry=https://npm.pkg.github.com` to your `.npmrc`.)

```tsx
import { columnsFrom, DataTable, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import "@kuameh/gridworks-react/styles.css";

const columns = columnsFrom(PEOPLE);

function People({ rows }: { rows: Person[] }) {
  const view = useTableView({ id: "people", columns: columns.map((c) => c.id) });
  return (
    <>
      <ViewMenu columns={columns} view={view} />
      <DataTable caption="People" columns={columns} rows={rows} getRowId={(p) => p.id} view={view} />
    </>
  );
}
```

Styles are `--gw-*` custom properties; see the [Theming page](https://kuameh.github.io/gridworks/#/theming). Every string is in the `labels` prop and every icon in `icons`. `GridworksProvider` sets labels, icons and the saved views' `scope` and `storage` for everything inside it:

```tsx
export function Providers({ user, children }: { user: User; children: ReactNode }) {
  return <GridworksProvider scope={user.id}>{children}</GridworksProvider>;
}
```

Docs and live examples: https://kuameh.github.io/gridworks/
