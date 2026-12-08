import { MoreHorizontal } from "@coolicons/react";
import {
  Button,
  columnsFrom,
  DataTable,
  Menu,
  SelectAllMatching,
  useTableView,
} from "@kuameh/gridworks-react";
import { useMemo, useState } from "react";
import { cedis, makeOrders, ORDERS, type Order } from "../data";
import { Code, Demo, Page, Section, Select, Status, Toggle } from "../ui";

const ROWS = makeOrders(180);

function useOrderColumns() {
  return useMemo(
    () =>
      columnsFrom(ORDERS, {
        id: { card: "meta", size: 130 },
        customer: { card: "title", grow: true, size: 180 },
        city: {},
        product: { size: 170 },
        quantity: { size: 80 },
        total: { cell: (o) => cedis(o.total) },
        placed: {},
        status: { cell: (o) => <Status value={o.status} />, card: "badge", size: 120 },
      }),
    [],
  );
}

function RowMenu({ order }: { order: Order }) {
  return (
    <Menu
      label={`Order ${order.id}`}
      items={[
        { id: "open", label: "Open", onSelect: () => undefined },
        { id: "copy", label: "Copy order number", onSelect: () => navigator.clipboard?.writeText(order.id) },
        { id: "refund", label: "Refund…", onSelect: () => undefined },
      ]}
      trigger={(p) => (
        <Button {...p} variant="ghost" className="gw-icon-button" aria-label={`Actions for ${order.id}`}>
          <MoreHorizontal className="gw-icon" aria-hidden="true" />
        </Button>
      )}
    />
  );
}

export function DataTablePage() {
  const columns = useOrderColumns();
  const view = useTableView({
    id: "docs.table",
    columns: columns.map((c) => c.id),
    defaults: { pinned: ["id"] },
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const [state, setState] = useState<"rows" | "loading" | "fetching" | "empty" | "error">("rows");
  const [open, setOpen] = useState<string | null>(null);
  const [expand, setExpand] = useState(false);
  const [sizeSelect, setSizeSelect] = useState(true);
  const [width, setWidth] = useState(100);
  const [pageSize] = useState(20);

  const rows = state === "loading" ? undefined : state === "empty" ? [] : ROWS;
  const error =
    state === "error"
      ? Object.assign(new Error("The orders couldn't load."), {
          details: { status: 503, endpoint: "GET /orders", retryAfter: "30 seconds" },
        })
      : undefined;

  return (
    <Page
      title="DataTable"
      lead="The table: sorting, paging, selection, row actions, expandable rows, loading, empty and error states, and cards when its container is narrow."
    >
      <Demo
        toolbar={
          <>
            <Select
              label="State"
              value={state}
              onChange={setState}
              options={[
                ["rows", "Rows"],
                ["loading", "First load"],
                ["fetching", "Refetching"],
                ["empty", "Empty"],
                ["error", "Error"],
              ]}
            />
            <Toggle label="Expandable rows" checked={expand} onChange={setExpand} />
            <Toggle label="Rows-per-page select" checked={sizeSelect} onChange={setSizeSelect} />
            <label className="doc-select">
              <span>Container width</span>
              <input
                type="range"
                min={30}
                max={100}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                aria-valuetext={`${width}%`}
              />
            </label>
            {selected.length > 0 && (
              <span className="doc-selection" role="status">
                {all ? `All ${ROWS.length} selected` : `${selected.length} selected`}
                <SelectAllMatching
                  all={all}
                  total={ROWS.length}
                  pageCount={pageSize}
                  onAll={setAll}
                  noun={ORDERS.noun}
                />
                <Button
                  variant="link"
                  onClick={() => {
                    setSelected([]);
                    setAll(false);
                  }}
                >
                  Clear
                </Button>
              </span>
            )}
          </>
        }
        note={
          open
            ? `Opened ${open}. Enter or a click opens a row; the row menu is reached with F2, or by clicking it.`
            : "Shift+click a checkbox (or Shift+Space) to select a range. Drag the width slider below 640px to see cards. A new page fades in (not with reduced motion)."
        }
      >
        <div style={{ width: `${width}%`, transition: "width 120ms" }}>
          <DataTable
            caption="Orders"
            columns={columns}
            rows={rows}
            getRowId={(o) => o.id}
            rowLabel={(o) => `${o.id}, ${o.customer}`}
            view={view}
            fetching={state === "fetching"}
            error={error}
            onRetry={() => setState("rows")}
            empty={
              <>
                <strong>No orders yet.</strong> Orders appear here when customers check out.
              </>
            }
            selection={{
              selected,
              onChange: (ids) => {
                setSelected(ids);
                setAll(false);
              },
            }}
            onRowActivate={(o) => setOpen(o.id)}
            activeRowId={open}
            rowActions={(o) => <RowMenu order={o} />}
            expandedFrom="customer"
            renderExpanded={
              expand
                ? (o) =>
                    o.id === open ? (
                      <dl className="doc-detail">
                        <dt>Phone</dt>
                        <dd>{o.phone}</dd>
                        <dt>Product</dt>
                        <dd>
                          {o.quantity} × {o.product}
                        </dd>
                      </dl>
                    ) : null
                : undefined
            }
            defaultPageSize={pageSize}
            pageSizes={sizeSelect ? [10, 20, 50] : false}
          />
        </div>
      </Demo>

      <Section title="Columns">
        <p>
          Build columns from a registry with <code>columnsFrom</code> (headers, types and sortability come
          from it), or write <code>TableColumn</code>s by hand. A column's <code>type</code> sets alignment
          and fonts: <code>number</code> and <code>money</code> are end-aligned with tabular figures,{" "}
          <code>id</code> is monospace, <code>date</code> is muted.
        </p>
        <Code>{`
const columns = columnsFrom(ORDERS, {
  id: { card: "meta" },
  customer: { card: "title", grow: true },
  total: { cell: (o) => formatMoney(o.total) },
  status: { cell: (o) => <StatusChip value={o.status} />, card: "badge" },
});`}</Code>
      </Section>

      <Section title="Expanded rows">
        <p>
          <code>renderExpanded</code> draws a full-width row under any row it returns content for (return{" "}
          <code>null</code> for closed rows). With <code>expandedFrom</code>, the content starts under that
          column, so it lines up with the row's text instead of its checkbox. Turn on "Expandable rows" above
          and open a row to see it start under Customer.
        </p>
        <Code>{`
<DataTable
  renderExpanded={(o) => (o.id === openId ? <OrderDetails order={o} /> : null)}
  expandedFrom="customer"
  …
/>`}</Code>
      </Section>

      <Section title="Paging">
        <p>
          <code>defaultPageSize</code> pages rows in client mode; <code>pagination</code> and{" "}
          <code>total</code> do it in server mode. <code>pageSizes</code> sets the rows-per-page choices, and{" "}
          <code>pageSizes={"{false}"}</code> leaves the select out for a fixed page size. A new page's rows
          fade in; in server mode the fade waits for them to arrive. Reduced motion turns it off.
        </p>
      </Section>

      <Section title="States">
        <p>
          <code>rows</code> undefined (or <code>loading</code>) draws skeleton rows the height of a page, so
          nothing jumps when data arrives. <code>fetching</code> keeps the rows and draws a thin bar under the
          header. <code>error</code> takes the thrown value and shows its message and every detail (a{" "}
          <code>details</code> object or array on the error), with a retry button when you pass{" "}
          <code>onRetry</code>. <code>empty</code> is your sentence: say what to do next.
        </p>
      </Section>

      <Section title="Cards in narrow containers">
        <p>
          When the table's own box is narrower than <code>cardBreakpoint</code> (640px by default), rows
          render as cards built from the same columns: <code>card: "title"</code>, <code>"badge"</code>,{" "}
          <code>"meta"</code> and the rest as labelled lines. It's the container's width that counts, not the
          window's, so a table in a side panel gets cards on a wide screen too. Pass <code>card</code> to draw
          your own, or <code>layout="grid"</code> to never switch.
        </p>
        <p>
          Your card goes in a slot that takes the card's spare width, so a badge at its end sits at the card's
          end. <code>rowActions</code> are drawn at the end of each card too; pass{" "}
          <code>cardActions={"{false}"}</code> when your card draws its own.
        </p>
        <CustomCards />
        <Code>{`
<DataTable
  layout="cards"
  card={(o) => (
    <span className="order-card">
      <span>
        <strong>{o.customer}</strong>
        <span>{o.id} · {formatMoney(o.total)}</span>
      </span>
      <StatusChip value={o.status} />
    </span>
  )}
  rowActions={(o) => <RowMenu order={o} />}
  cardActions={false}
  …
/>`}</Code>
      </Section>
    </Page>
  );
}

const CARD_ROWS = ROWS.slice(0, 4);

/** Cards with a custom body: the status chip sits at the card's end; the row menu is optional. */
function CustomCards() {
  const columns = useOrderColumns();
  const [actions, setActions] = useState(false);
  return (
    <Demo
      toolbar={<Toggle label="Row actions on cards" checked={actions} onChange={setActions} />}
      note="The card body is your own markup. The chip sits at the end because the content slot fills the card."
    >
      <div className="doc-narrow">
        <DataTable
          caption="Orders as cards"
          columns={columns}
          rows={CARD_ROWS}
          getRowId={(o) => o.id}
          layout="cards"
          onRowActivate={() => undefined}
          card={(o) => (
            <span className="doc-order-card">
              <span className="doc-order-card-text">
                <strong>{o.customer}</strong>
                <span>
                  {o.id} · {cedis(o.total)}
                </span>
              </span>
              <Status value={o.status} />
            </span>
          )}
          rowActions={(o) => <RowMenu order={o} />}
          cardActions={actions}
        />
      </div>
    </Demo>
  );
}
