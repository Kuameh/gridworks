import { columnsFrom, DataTable, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import { useMemo } from "react";
import { cedis, makeOrders, ORDERS } from "../data";
import { Code, Demo, Page, PropsTable, Section, Status } from "../ui";

const ROWS = makeOrders(60, 5);

export function ViewsPage() {
  const columns = useMemo(
    () =>
      columnsFrom(ORDERS, {
        id: {},
        customer: { grow: true },
        phone: {},
        city: {},
        product: {},
        total: { cell: (o) => cedis(o.total) },
        placed: {},
        status: { cell: (o) => <Status value={o.status} /> },
      }),
    [],
  );
  const view = useTableView({
    id: "docs.views",
    columns: columns.map((c) => c.id),
    defaults: {
      hidden: ["phone"],
      pinned: ["id"],
      density: "comfortable",
      sorting: [{ key: "placed", dir: "desc" }],
    },
  });

  return (
    <Page
      title="Saved views"
      lead="What a person does to a table (columns shown, their order, widths and pins, density and sort) is their view. It saves as they go, and they can keep named views to switch between."
    >
      <Demo
        toolbar={
          <>
            <ViewMenu columns={columns} view={view} />
            <span className="doc-hint">
              {view.activeView
                ? `View: ${view.activeView}${view.activeViewModified ? " (changed)" : ""}`
                : view.customised
                  ? "Your changes are saved"
                  : "Default view"}
            </span>
          </>
        }
        note="Hide a column, pin one, change the density, then save the view under a name. Reload the page: it's all still here."
      >
        <DataTable
          caption="Orders"
          columns={columns}
          rows={ROWS}
          getRowId={(o) => o.id}
          view={view}
          defaultPageSize={10}
        />
      </Demo>

      <Section title="useTableView">
        <Code>{`
const view = useTableView({
  id: "orders",                       // names the table
  columns: columns.map((c) => c.id),  // every column, in default order
  scope: currentUser.id,              // keeps two people on one computer apart
  defaults: { hidden: ["phone"], pinned: ["id"], sorting: [{ key: "placed", dir: "desc" }] },
});

<ViewMenu columns={columns} view={view} />
<DataTable view={view} … />`}</Code>
        <p>
          A column added after someone saved their view appears next to its default neighbour; a removed one
          drops out. The server render uses the defaults and the saved view arrives right after hydration,
          without a mismatch.
        </p>
        <PropsTable
          rows={[
            ["state", "ViewState", "order, hidden, sizes, pinned, density, sorting."],
            ["visible", "string[]", "Shown columns in drawn order (pinned first)."],
            ["customised", "boolean", "The view differs from the defaults."],
            [
              "toggle / move / togglePin / setSize / setDensity / setSorting",
              "functions",
              "Each change saves straight away.",
            ],
            ["reset()", "", "Back to the defaults; named views are kept."],
            [
              "views / activeView / activeViewModified",
              "",
              "Named views, the one applied, and whether it has changed since.",
            ],
            ["saveView(name) / applyView(name) / deleteView(name)", "", "Manage named views."],
          ]}
        />
      </Section>

      <Section title="Where views are kept">
        <p>
          By default, in <code>localStorage</code>, with every read and write guarded: private browsing or
          blocked storage means the defaults, never an error. Changes in another tab show up here. Pass{" "}
          <code>storage</code> to keep them elsewhere, or <code>storage: null</code> to keep them only while
          the page is open. Call <code>clearSavedViews()</code> at sign-out on shared computers.
        </p>
        <p>
          A storage is anything shaped like <code>localStorage</code>. To keep views on your server, answer
          reads from a copy you loaded at sign-in and write changes through. Create it once, outside render:
        </p>
        <Code label="server-views.ts">{`
import type { ViewStorage } from "@kuameh/gridworks-react";

export function serverViews(initial: Record<string, string>, save: (key: string, value: string | null) => void): ViewStorage {
  const copy = new Map(Object.entries(initial));
  return {
    getItem: (key) => copy.get(key) ?? null,
    setItem: (key, value) => { copy.set(key, value); save(key, value); },
    removeItem: (key) => { copy.delete(key); save(key, null); },
    keys: () => [...copy.keys()],
  };
}`}</Code>
      </Section>

      <Section title="Set the scope once">
        <p>
          Give <code>GridworksProvider</code> the <code>scope</code> (and, if you keep views elsewhere, the{" "}
          <code>storage</code>) and every <code>useTableView</code>, <code>ExportMenu</code> and{" "}
          <code>ExportDialog</code> below it uses them. A hook's or component's own <code>scope</code> or{" "}
          <code>storage</code> still wins, and a nested provider keeps them unless it sets its own.
        </p>
        <Code label="app layout">{`
<GridworksProvider scope={currentUser.id} storage={serverViews(savedViews, saveView)}>
  <App />
</GridworksProvider>

// No scope needed here any more:
const view = useTableView({ id: "orders", columns: columns.map((c) => c.id) });`}</Code>
      </Section>
    </Page>
  );
}
