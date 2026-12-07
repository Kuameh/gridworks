import { columnsFrom, DataTable, ResultCount, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import { useMemo, useState } from "react";
import { cedis, makeOrders, ORDERS } from "../data";
import { Code, Demo, Page, Search, Section, Status } from "../ui";

export function VirtualPage() {
  const [made] = useState(() => {
    const start = performance.now();
    const rows = makeOrders(100_000, 42);
    return { rows, ms: Math.round(performance.now() - start) };
  });
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(made.rows.length);
  const [selected, setSelected] = useState<string[]>([]);
  const columns = useMemo(
    () =>
      columnsFrom(ORDERS, {
        id: { card: "meta" },
        customer: { card: "title", grow: true },
        city: {},
        product: {},
        quantity: {},
        total: { cell: (o) => cedis(o.total) },
        placed: {},
        status: { cell: (o) => <Status value={o.status} />, card: "badge" },
      }),
    [],
  );
  const view = useTableView({
    id: "docs.virtual",
    columns: columns.map((c) => c.id),
    defaults: { pinned: ["id"], density: "compact" },
  });

  return (
    <Page
      title="100,000 rows"
      lead="Past virtualizeAt rows (100 by default) the table only draws the rows in view, plus a few either side. Sorting, searching, selection and the keyboard still cover every row."
    >
      <Demo
        toolbar={
          <>
            <Search value={search} onChange={setSearch} label="Search 100,000 orders" />
            <ResultCount
              shown={shown}
              total={made.rows.length}
              noun={ORDERS.noun}
              onReset={() => setSearch("")}
            />
            <span className="doc-toolbar-spacer" />
            {selected.length > 0 && (
              <span className="doc-hint">{selected.length.toLocaleString()} selected</span>
            )}
            <ViewMenu columns={columns} view={view} compact />
          </>
        }
        note={`Generated in ${made.ms} ms. Press Ctrl+End in the grid to jump to the last row; screen readers still hear "row 100,001 of 100,001".`}
      >
        <DataTable
          caption="Orders"
          columns={columns}
          rows={made.rows}
          getRowId={(o) => o.id}
          view={view}
          search={search}
          onResultChange={(r) => setShown(r.total)}
          selection={{ selected, onChange: setSelected }}
          maxHeight="32rem"
        />
      </Demo>

      <Section title="How">
        <p>
          TanStack Virtual measures the rows it draws and pads the rest, inside the table's own scroll box, so
          the sticky header and pinned columns keep working. The scroll box needs a height:{" "}
          <code>maxHeight</code>, or <code>--gw-max-height</code> (36rem by default). Rows with{" "}
          <code>renderExpanded</code> aren't virtualised, since their height changes as they open.
        </p>
        <Code>{`<DataTable rows={orders} virtualizeAt={100} maxHeight="70vh" … />`}</Code>
        <p>
          With this many rows in the browser, sort and search run on every change. Past a few hundred
          thousand, page them on the server instead (see Server mode).
        </p>
      </Section>
    </Page>
  );
}
