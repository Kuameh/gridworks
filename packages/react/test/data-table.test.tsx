import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, type DataTableProps, memoryStorage, useTableView } from "../src";
import { getId, makeOrders, ORDER_COLUMNS, type Order } from "./fixtures";

function Table(props: Partial<DataTableProps<Order>> & { initialSelected?: string[] }) {
  const [selected, setSelected] = useState<string[]>(props.initialSelected ?? []);
  // One storage for the table's lifetime: a new one per render would forget every change.
  const [storage] = useState(() => memoryStorage());
  const view = useTableView({ id: "orders", columns: ORDER_COLUMNS.map((c) => c.id), storage });
  return (
    <DataTable<Order>
      caption="Orders"
      columns={ORDER_COLUMNS}
      rows={makeOrders(5)}
      getRowId={getId}
      view={view}
      selection={{ selected, onChange: setSelected }}
      {...props}
    />
  );
}

/** Server mode: the page changes first, its rows arrive when the button says so. */
function ServerPages() {
  const [page, setPage] = useState({ pageIndex: 0, pageSize: 5 });
  const [rows, setRows] = useState(makeOrders(5));
  return (
    <>
      <button type="button" onClick={() => setRows(makeOrders(10).slice(5))}>
        Rows arrive
      </button>
      <Table mode="server" rows={rows} total={10} pagination={page} onPaginationChange={setPage} />
    </>
  );
}

const grid = () => screen.getByRole("grid", { name: "Orders" });
const headerNames = () =>
  within(grid())
    .getAllByRole("columnheader")
    .map((h) => h.textContent);
const focusedCell = () => {
  const el = document.activeElement as HTMLElement;
  return { r: Number(el.dataset.row), c: Number(el.dataset.col) };
};

describe("DataTable grid semantics", () => {
  it("renders an ARIA grid with row and column counts and has no axe violations", async () => {
    const { container } = render(<Table onRowActivate={() => undefined} />);
    expect(grid()).toHaveAttribute("aria-rowcount", "6");
    expect(grid()).toHaveAttribute("aria-colcount", "7");
    expect(grid()).toHaveAttribute("aria-multiselectable", "true");
    expect(within(grid()).getAllByRole("row")).toHaveLength(6);
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    ).toEqual([]);
  });

  it("has no axe violations in the loading, empty and error states, or as cards", async () => {
    for (const ui of [
      <Table key="l" rows={undefined} />,
      <Table key="e" rows={[]} empty="No orders yet." />,
      <Table
        key="x"
        error={Object.assign(new Error("The server is busy."), { details: { retryAfter: "30s" } })}
      />,
      <Table key="c" layout="cards" onRowActivate={() => undefined} />,
    ]) {
      const { container, unmount } = render(ui);
      const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
      expect(results.violations.map((v) => v.id)).toEqual([]);
      unmount();
    }
  });

  it("keeps exactly one cell in the tab order", () => {
    render(<Table />);
    expect(grid().querySelectorAll('[data-gw-cell][tabindex="0"]')).toHaveLength(1);
    expect(grid().querySelectorAll("input[type=checkbox]:not([tabindex='-1'])")).toHaveLength(0);
  });
});

describe("DataTable keyboard", () => {
  it("moves with arrows, Home/End, Ctrl+Home/End and PageUp/PageDown", async () => {
    const user = userEvent.setup();
    render(<Table />);
    await user.tab();
    expect(focusedCell()).toEqual({ r: 0, c: 0 });
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    expect(focusedCell()).toEqual({ r: 1, c: 2 });
    await user.keyboard("{End}");
    expect(focusedCell()).toEqual({ r: 1, c: 6 });
    await user.keyboard("{Home}");
    expect(focusedCell()).toEqual({ r: 1, c: 0 });
    await user.keyboard("{Control>}{End}{/Control}");
    expect(focusedCell()).toEqual({ r: 4, c: 6 });
    await user.keyboard("{Control>}{Home}{/Control}");
    expect(focusedCell()).toEqual({ r: -1, c: 0 });
    await user.keyboard("{PageDown}");
    expect(focusedCell().r).toBeGreaterThanOrEqual(0);
    await user.keyboard("{PageUp}");
    expect(focusedCell().r).toBe(0);
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowLeft}");
    expect(focusedCell()).toEqual({ r: -1, c: 0 });
  });

  it("opens a row with Enter and sorts from a header with Enter", async () => {
    const user = userEvent.setup();
    const onRowActivate = vi.fn();
    render(<Table onRowActivate={onRowActivate} />);
    await user.tab();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onRowActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "ORD-00002" }));

    await user.keyboard("{Control>}{Home}{/Control}{ArrowRight}{ArrowRight}");
    const customer = screen.getByRole("columnheader", { name: /Customer/ });
    expect(document.activeElement).toBe(customer);
    expect(customer).toHaveAttribute("aria-sort", "none");
    await user.keyboard("{Enter}");
    expect(customer).toHaveAttribute("aria-sort", "ascending");
    const firstRow = within(grid()).getAllByRole("row")[1] as HTMLElement;
    expect(within(firstRow).getByText("Akosua Darko")).toBeTruthy();
    await user.keyboard("{Enter}");
    expect(customer).toHaveAttribute("aria-sort", "descending");
  });

  it("reorders a column with Alt+Arrow and resizes it with Alt+Shift+Arrow, and announces both", async () => {
    const user = userEvent.setup();
    render(<Table />);
    await user.tab();
    await user.keyboard("{Control>}{Home}{/Control}{ArrowRight}{ArrowRight}");
    expect(headerNames().slice(1, 4)).toEqual(["Order", "Customer", "City"]);
    await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
    expect(headerNames().slice(1, 4)).toEqual(["Order", "City", "Customer"]);
    expect(screen.getByText("Customer moved to position 3 of 6.")).toBeTruthy();
    expect(document.activeElement?.textContent).toContain("Customer");
    await user.keyboard("{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}");
    expect(screen.getByText(/Customer is \d+ pixels wide\./)).toBeTruthy();
  });

  it("treats Left and Right as reading direction in right-to-left tables", async () => {
    const user = userEvent.setup();
    render(<Table dir="rtl" />);
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(focusedCell()).toEqual({ r: 0, c: 1 });
  });

  it("moves into a cell's own controls with F2 and back out with Escape", async () => {
    const user = userEvent.setup();
    render(<Table rowActions={(o) => <button type="button">Menu for {o.id}</button>} />);
    const button = screen.getByRole("button", { name: "Menu for ORD-00001" });
    expect(button).toHaveAttribute("tabindex", "-1");
    await user.tab();
    await user.keyboard("{End}{F2}");
    expect(document.activeElement).toBe(button);
    await user.keyboard("{Escape}");
    expect(focusedCell()).toEqual({ r: 0, c: 7 });
  });
});

describe("DataTable selection", () => {
  const selectedIds = () =>
    within(grid())
      .getAllByRole("row")
      .filter((r) => r.getAttribute("aria-selected") === "true")
      .map((r) => r.querySelector("[data-column=id]")?.textContent);

  it("selects a range with Shift+click", async () => {
    const user = userEvent.setup();
    render(<Table />);
    await user.click(screen.getByRole("checkbox", { name: "Select ORD-00002" }));
    await user.keyboard("{Shift>}");
    await user.click(screen.getByRole("checkbox", { name: "Select ORD-00004" }));
    await user.keyboard("{/Shift}");
    expect(selectedIds()).toEqual(["ORD-00002", "ORD-00003", "ORD-00004"]);
  });

  it("keeps grid keys working after a checkbox is clicked", async () => {
    const user = userEvent.setup();
    render(<Table />);
    await user.click(screen.getByRole("checkbox", { name: "Select ORD-00002" }));
    expect(selectedIds()).toEqual(["ORD-00002"]);
    await user.keyboard(" ");
    expect(selectedIds()).toEqual([]);
    await user.keyboard("{Control>}{End}{/Control}");
    expect(focusedCell()).toEqual({ r: 4, c: 6 });
  });

  it("toggles with Space, extends with Shift+Space and selects the page with Ctrl+A", async () => {
    const user = userEvent.setup();
    render(<Table />);
    await user.tab();
    await user.keyboard(" ");
    expect(selectedIds()).toEqual(["ORD-00001"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Shift>} {/Shift}");
    expect(selectedIds()).toEqual(["ORD-00001", "ORD-00002", "ORD-00003"]);
    await user.keyboard(" ");
    expect(selectedIds()).toEqual(["ORD-00001", "ORD-00002"]);
    await user.keyboard("{Control>}a{/Control}");
    expect(selectedIds()).toHaveLength(5);
    const all = screen.getByRole("checkbox", { name: "Select every row on this page" }) as HTMLInputElement;
    expect(all.checked).toBe(true);
  });
});

describe("DataTable states and modes", () => {
  it("shows the error message and every detail, with a retry", async () => {
    const onRetry = vi.fn();
    const error = Object.assign(new Error("The orders couldn't load."), {
      details: { status: 503, retry: "in 30 seconds" },
    });
    render(<Table error={error} onRetry={onRetry} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("The orders couldn't load.");
    expect(alert).toHaveTextContent("status: 503");
    expect(alert).toHaveTextContent("retry: in 30 seconds");
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("shows skeleton rows while loading and the empty message with no rows", () => {
    const { rerender } = render(<Table rows={undefined} />);
    expect(grid()).toHaveAttribute("aria-busy", "true");
    expect(grid().querySelectorAll(".gw-skeleton").length).toBeGreaterThan(0);
    rerender(<Table rows={[]} empty="No orders yet." />);
    expect(screen.getByText("No orders yet.")).toBeTruthy();
  });

  it("searches, filters and pages in client mode", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Table rows={makeOrders(12)} defaultPageSize={5} />);
    expect(within(grid()).getAllByRole("row")).toHaveLength(6);
    expect(screen.getByText("1–5 of 12")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("6–10 of 12")).toBeTruthy();
    rerender(<Table rows={makeOrders(12)} defaultPageSize={5} search="kumasi" />);
    expect(screen.getByText("1–2 of 2")).toBeTruthy();
    rerender(
      <Table rows={makeOrders(12)} defaultPageSize={5} filters={[{ key: "total", op: "gt", value: 500 }]} />,
    );
    for (const cell of grid().querySelectorAll("td[data-column=total]"))
      expect(Number(cell.textContent?.replace(/[^\d.]/g, ""))).toBeGreaterThan(500);
  });

  it("leaves the rows-per-page select out of the pager with pageSizes={false}", () => {
    const { unmount } = render(<Table rows={makeOrders(12)} defaultPageSize={5} pageSizes={[5, 10]} />);
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toBeTruthy();
    unmount();
    render(<Table rows={makeOrders(12)} defaultPageSize={5} pageSizes={false} />);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("1–5 of 12")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next page" })).toBeTruthy();
  });

  it("reports sort and page changes in server mode without sorting itself", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    const onPaginationChange = vi.fn();
    const rows = makeOrders(5).reverse();
    render(
      <Table
        mode="server"
        rows={rows}
        total={240}
        sort={[]}
        onSortChange={onSortChange}
        pagination={{ pageIndex: 0, pageSize: 5 }}
        onPaginationChange={onPaginationChange}
      />,
    );
    expect(grid()).toHaveAttribute("aria-rowcount", "241");
    await user.click(screen.getByRole("columnheader", { name: /Customer/ }));
    expect(onSortChange).toHaveBeenCalledWith([{ key: "customer", dir: "asc" }]);
    expect(within(grid()).getAllByRole("row")[1]).toHaveTextContent("ORD-00005");
    await user.click(screen.getByRole("button", { name: "Last page" }));
    expect(onPaginationChange).toHaveBeenCalledWith({ pageIndex: 47, pageSize: 5 });
  });

  it("fades a new page in, but not the first draw or a sort on the same page", async () => {
    const user = userEvent.setup();
    render(<Table rows={makeOrders(12)} defaultPageSize={5} />);
    const root = grid().closest(".gw-root") as HTMLElement;
    expect(root).not.toHaveAttribute("data-entering");
    await user.click(screen.getByRole("columnheader", { name: /Customer/ }));
    expect(root).not.toHaveAttribute("data-entering");
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(root).toHaveAttribute("data-entering");
    fireEvent.animationEnd(within(grid()).getAllByRole("row")[1] as HTMLElement, {
      animationName: "gw-row-in",
    });
    expect(root).not.toHaveAttribute("data-entering");
  });

  it("waits for a server page's rows before fading them in", async () => {
    const user = userEvent.setup();
    render(<ServerPages />);
    const root = grid().closest(".gw-root") as HTMLElement;
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(root).not.toHaveAttribute("data-entering");
    await user.click(screen.getByRole("button", { name: "Rows arrive" }));
    expect(root).toHaveAttribute("data-entering");
  });

  it("doesn't fade pages in with reduced motion", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") }) as MediaQueryList);
    const user = userEvent.setup();
    render(<Table rows={makeOrders(12)} defaultPageSize={5} />);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(grid().closest(".gw-root")).not.toHaveAttribute("data-entering");
    vi.unstubAllGlobals();
  });

  it("starts expanded content under the expandedFrom column", () => {
    render(
      <Table
        renderExpanded={(o) => (o.id === "ORD-00001" ? <p>Details of {o.id}</p> : null)}
        expandedFrom="customer"
      />,
    );
    const expanded = document.querySelector('[data-part="expanded-row"]') as HTMLElement;
    const [lead, content] = within(expanded).getAllByRole("gridcell");
    // Checkbox and Order come before Customer: two empty columns, then the rest of the row.
    expect(lead).toHaveAttribute("colspan", "2");
    expect(lead).toBeEmptyDOMElement();
    expect(content).toHaveAttribute("colspan", "5");
    expect(content).toHaveTextContent("Details of ORD-00001");
  });

  it("virtualises 100,000 rows: only the rows in view are in the DOM", () => {
    // jsdom has no layout: give the scroll box and the rows a size.
    const h = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains("gw-scroller") ? 600 : 0;
    });
    const o = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.tagName === "TR" ? 40 : 0;
    });
    render(
      <Table rows={makeOrders(100_000)} selection={undefined} initialRect={{ width: 1200, height: 600 }} />,
    );
    expect(grid()).toHaveAttribute("aria-rowcount", "100001");
    const rendered = grid().querySelectorAll("tbody tr[data-index]").length;
    expect(rendered).toBeGreaterThan(5);
    expect(rendered).toBeLessThan(60);
    h.mockRestore();
    o.mockRestore();
  });

  it("renders cards from the same columns in card layout", async () => {
    const onRowActivate = vi.fn();
    render(<Table layout="cards" onRowActivate={onRowActivate} />);
    expect(screen.queryByRole("grid")).toBeNull();
    const cards = screen.getByRole("region", { name: "Orders" });
    expect(within(cards).getAllByRole("listitem")).toHaveLength(5);
    await userEvent.click(within(cards).getByText("Kofi Boateng"));
    expect(onRowActivate).toHaveBeenCalledWith(expect.objectContaining({ id: "ORD-00002" }));
  });

  it("puts a custom card in the growing content slot, and leaves row actions out with cardActions={false}", () => {
    const card = (o: Order) => (
      <span className="my-card">
        {o.customer} <span className="my-badge">{o.status}</span>
      </span>
    );
    const actions = (o: Order) => <button type="button">Actions for {o.id}</button>;
    const { unmount } = render(
      <Table layout="cards" card={card} rowActions={actions} onRowActivate={() => undefined} />,
    );
    const first = screen.getAllByRole("listitem")[0] as HTMLElement;
    const slot = first.querySelector('[data-part="card-content"]') as HTMLElement;
    expect(slot.firstElementChild).toHaveClass("my-card");
    // The chevron comes after the slot, so it sits at the card's end, not after the content.
    expect(slot.nextElementSibling).toHaveClass("gw-card-chevron");
    expect(within(first).getByRole("button", { name: "Actions for ORD-00001" })).toBeTruthy();
    unmount();

    render(<Table layout="cards" card={card} rowActions={actions} cardActions={false} />);
    expect(screen.queryByRole("button", { name: /Actions for/ })).toBeNull();
    expect(document.querySelector(".gw-card-actions")).toBeNull();
  });

  it("switches to cards when its own box is narrower than the breakpoint", () => {
    let callback: ResizeObserverCallback = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: ResizeObserverCallback) {
          callback = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    render(<Table />);
    expect(screen.getByRole("grid")).toBeTruthy();
    act(() => callback([{ contentRect: { width: 360 } } as ResizeObserverEntry], {} as ResizeObserver));
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.getByRole("region", { name: "Orders" })).toBeTruthy();
    vi.unstubAllGlobals();
  });
});
