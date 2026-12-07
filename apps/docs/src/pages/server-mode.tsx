import type { RowsPage } from "@kuameh/gridworks-core";
import {
  columnsFrom,
  DataTable,
  ResultCount,
  sortFromUrl,
  sortToUrl,
  useTableView,
  useUrlState,
  ViewMenu,
} from "@kuameh/gridworks-react";
import { useEffect, useMemo, useState } from "react";
import { cedis, fakeOrdersApi, ORDER_STATUSES, ORDERS, type Order } from "../data";
import { Code, Demo, Page, Search, Section, Select, Status, Toggle } from "../ui";

const SORTABLE = ORDERS.columns.map((c) => c.key);

/** Loads a page whenever the request changes, keeping the old rows on screen while it does. */
function useOrders(request: Parameters<typeof fakeOrdersApi>[0], fail: boolean, attempt: number) {
  const [data, setData] = useState<RowsPage<Order>>();
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>();
  const key = JSON.stringify(request);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the request is keyed by its JSON
  useEffect(() => {
    const ac = new AbortController();
    setFetching(true);
    setError(undefined);
    fakeOrdersApi(request, { fail, signal: ac.signal }).then(
      (page) => {
        setData(page);
        setFetching(false);
      },
      (e) => {
        if (ac.signal.aborted) return;
        setError(e);
        setFetching(false);
      },
    );
    return () => ac.abort();
  }, [key, fail, attempt]);
  return { data, fetching, error };
}

export function ServerModePage() {
  const url = useUrlState({ prefix: "o." });
  const search = url.get("q");
  const status = url.get("status");
  const sort = sortFromUrl(url.get("sort"), SORTABLE, [{ key: "placed", dir: "desc" }]);
  const pageIndex = Math.max(0, Number(url.get("page") || 1) - 1);
  const pageSize = Number(url.get("size")) || 25;
  const [fail, setFail] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { data, fetching, error } = useOrders({ search, status, sort, pageIndex, pageSize }, fail, attempt);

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
  const view = useTableView({ id: "docs.server", columns: columns.map((c) => c.id) });

  return (
    <Page
      title="Server mode"
      lead="With mode=&quot;server&quot; the table shows the rows you give it and tells you when the sort or page changes. Here a pretend API filters, sorts and pages 5,000 orders with a 450ms delay, and the request lives in the URL."
    >
      <Demo
        toolbar={
          <>
            <Search value={search} onChange={(v) => url.set({ q: v })} label="Search orders" />
            <Select
              label="Status"
              value={status}
              onChange={(v) => url.set({ status: v })}
              options={[["", "Any"], ...ORDER_STATUSES.map((s) => [s, s] as const)]}
            />
            <ResultCount
              shown={data?.total}
              total={5000}
              noun={ORDERS.noun}
              onReset={() => url.set({ q: null, status: null })}
            />
            <span className="doc-toolbar-spacer" />
            <Toggle label="Make the API fail" checked={fail} onChange={setFail} />
            <ViewMenu columns={columns} view={view} compact />
          </>
        }
        note="Sort, page and search, then reload or copy the address: the same page comes back. Back and forward work too."
      >
        <DataTable
          caption="Orders"
          mode="server"
          columns={columns}
          rows={error ? undefined : data?.rows}
          getRowId={(o) => o.id}
          view={view}
          total={data?.total}
          loading={!data && !error}
          fetching={fetching && !!data}
          error={error}
          onRetry={() => {
            setFail(false);
            setAttempt((a) => a + 1);
          }}
          sort={sort}
          onSortChange={(s) => url.set({ sort: sortToUrl(s) || null })}
          pagination={{ pageIndex: data?.pageIndex ?? pageIndex, pageSize }}
          onPaginationChange={(p) =>
            url.set({ page: p.pageIndex + 1, size: p.pageSize === 25 ? null : p.pageSize })
          }
          pageSizes={[25, 50, 100]}
          empty="No orders match. Clear the search or pick another status."
        />
      </Demo>

      <Section title="Wiring it to an API">
        <Code>{`
const url = useUrlState();
const sort = sortFromUrl(url.get("sort"), SORTABLE, [{ key: "placed", dir: "desc" }]);
const page = Number(url.get("page") || 1) - 1;
const list = useQuery({
  queryKey: ["orders", url.params.toString()],
  queryFn: () => api.get(\`/orders?\${url.params}\`),
  placeholderData: keepPreviousData,
});

<DataTable
  mode="server"
  rows={list.data?.items}
  total={list.data?.total}
  loading={list.isPending}
  fetching={list.isPlaceholderData}
  error={list.error}
  onRetry={list.refetch}
  sort={sort}
  onSortChange={(s) => url.set({ sort: sortToUrl(s) })}
  pagination={{ pageIndex: page, pageSize: 25 }}
  onPaginationChange={(p) => url.set({ page: p.pageIndex + 1 })}
  …
/>`}</Code>
        <p>
          On the server, the same registry and core's <code>queryRows</code> (or your database) do the
          filtering, so the table, the API and any export agree on column names and sort keys.{" "}
          <code>useUrlState</code> uses <code>history.replaceState</code> by default; give it an{" "}
          <code>adapter</code> to go through your router, and a <code>prefix</code> when two tables share a
          page. Setting a filter drops the page number, so a new search starts on page 1.
        </p>
      </Section>
    </Page>
  );
}
