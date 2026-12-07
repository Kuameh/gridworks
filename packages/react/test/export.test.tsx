import { columnMeta, defineColumns, runExport } from "@kuameh/gridworks-core";
import { render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  ExportDialog,
  type ExportFetcher,
  ExportMenu,
  fileNameFromDisposition,
  memoryStorage,
  type SavedExport,
  useTableExport,
} from "../src";
import { makeOrders, type Order } from "./fixtures";

const ORDERS = defineColumns<Order>({
  id: "orders",
  noun: ["order", "orders"],
  columns: [
    { key: "id", label: "Order", type: "id", value: (o) => o.id },
    { key: "customer", label: "Customer", value: (o) => o.customer, sensitive: true },
    { key: "city", label: "City", value: (o) => o.city, group: "Delivery" },
    { key: "total", label: "Total", type: "money", value: (o) => o.total },
  ],
  presets: [{ id: "everything", label: "Everything", description: "Every column", columns: "all" }],
});
const META = columnMeta(ORDERS);

function Harness({ fetcher, save }: { fetcher: ExportFetcher; save: (f: SavedExport) => void }) {
  const [open, setOpen] = useState(false);
  const [storage] = useState(() => memoryStorage());
  const exporter = useTableExport({ fetcher, save });
  return (
    <>
      <ExportMenu
        exporter={exporter}
        presets={META.presets}
        currentColumns={["id", "customer"]}
        total={12}
        onChooseColumns={() => setOpen(true)}
        storage={storage}
      />
      <ExportDialog
        open={open}
        onOpenChange={setOpen}
        exporter={exporter}
        columns={META.columns}
        initial={["id", "customer"]}
        noun={META.noun}
        rows={12}
        storage={storage}
      />
    </>
  );
}

const localFetcher: ExportFetcher = (req) =>
  runExport({
    columns: ORDERS,
    rows: makeOrders(12),
    format: req.format,
    ...(req.preset ? { preset: req.preset } : { columnIds: req.columns ?? [] }),
  });

describe("ExportMenu", () => {
  it("picks a format and runs a preset, by keyboard", async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn(localFetcher);
    const save = vi.fn();
    render(<Harness fetcher={fetcher} save={save} />);
    screen.getByRole("button", { name: "Export" }).focus();
    await user.keyboard("{ArrowDown}");
    const menu = screen.getByRole("menu", { name: "Export" });
    expect(document.activeElement).toBe(within(menu).getByRole("menuitemradio", { name: /Excel/ }));
    await user.keyboard("{ArrowDown}{Enter}");
    expect(within(menu).getByRole("menuitemradio", { name: "CSV" })).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(fetcher.mock.calls[0]?.[0]).toMatchObject({ format: "csv", preset: "everything", rows: 12 });
    const file = save.mock.calls[0]?.[0] as SavedExport;
    expect(file.fileName).toMatch(/^orders-everything-\d{4}-\d{2}-\d{2}\.csv$/);
    expect((await file.blob.text()).split("\r\n")[0]).toBe("Order,Customer,City,Total");
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("ExportDialog", () => {
  it("chooses and orders columns, then exports exactly those", async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn(localFetcher);
    const save = vi.fn();
    render(<Harness fetcher={fetcher} save={save} />);
    await user.click(screen.getByRole("button", { name: "Export" }));
    await user.click(screen.getByRole("menuitem", { name: /Choose columns/ }));
    const dialog = screen.getByRole("dialog", { name: "Export orders" });
    expect(within(dialog).getByText("Sensitive")).toBeTruthy();
    expect(within(dialog).getByRole("group", { name: "Delivery" })).toBeTruthy();
    await user.click(within(dialog).getByRole("checkbox", { name: "Total" }));
    await user.click(within(dialog).getByRole("button", { name: "Leave out Customer" }));
    await user.click(within(dialog).getByRole("button", { name: "Move Total up" }));
    within(dialog).getByRole("button", { name: "Move Order down" }).focus();
    await user.keyboard("{Alt>}{ArrowUp}{/Alt}");
    const list = within(dialog).getByRole("list", { name: "In the file, in this order" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent?.replace(/^\d+/, "")),
    ).toEqual(["Total", "Order"]);
    expect(within(dialog).getByRole("list", { name: "Steps" })).toHaveTextContent("1Columns2Format3Download");
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getByRole("heading", { name: "Format" })).toBeTruthy();
    await user.click(within(dialog).getByRole("radio", { name: /CSV/ }));
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getByText("Total, Order")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Export 12 rows" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(fetcher.mock.calls[0]?.[0]).toMatchObject({ format: "csv", columns: ["total", "id"] });
    const file = save.mock.calls[0]?.[0] as SavedExport;
    expect((await file.blob.text()).split("\r\n")[0]).toBe("Total,Order");
  });

  it("shows the error's message and details and stays open", async () => {
    const user = userEvent.setup();
    const fetcher: ExportFetcher = async () =>
      new Response(
        JSON.stringify({
          message: "That's more rows than one file can hold.",
          details: { rows: 250000, limit: 100000 },
        }),
        {
          status: 400,
          headers: { "content-type": "application/json" },
        },
      );
    render(<Harness fetcher={fetcher} save={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Export" }));
    await user.click(screen.getByRole("menuitem", { name: /Choose columns/ }));
    const dialog = screen.getByRole("dialog", { name: "Export orders" });
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    await user.click(within(dialog).getByRole("button", { name: "Export 12 rows" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("The export didn't download");
    expect(alert).toHaveTextContent("That's more rows than one file can hold.");
    expect(alert).toHaveTextContent("rows: 250000");
    expect(alert).toHaveTextContent("limit: 100000");
  });
});

function WithPresets({ fetcher, save }: { fetcher: ExportFetcher; save: (f: SavedExport) => void }) {
  const [storage] = useState(() => memoryStorage());
  const exporter = useTableExport({ fetcher, save });
  return (
    <ExportDialog
      open
      onOpenChange={() => undefined}
      exporter={exporter}
      columns={META.columns}
      initial={["id"]}
      noun={META.noun}
      rows={12}
      presets={META.presets}
      storage={storage}
    />
  );
}

describe("ExportDialog steps", () => {
  it("starts from a preset, goes back and forward, and exports the preset", async () => {
    const user = userEvent.setup();
    const fetcher = vi.fn(localFetcher);
    const save = vi.fn();
    render(<WithPresets fetcher={fetcher} save={save} />);
    const dialog = screen.getByRole("dialog", { name: "Export orders" });
    const a11y = await axe.run(dialog, { rules: { "color-contrast": { enabled: false } } });
    expect(a11y.violations.map((v) => v.id)).toEqual([]);
    await user.click(within(dialog).getByRole("radio", { name: /Everything/ }));
    expect(within(dialog).queryByRole("searchbox", { name: "Find a column" })).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    await user.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(within(dialog).getByRole("radio", { name: /Everything/ })).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    await user.click(within(dialog).getByRole("button", { name: "Next" }));
    await user.click(within(dialog).getByRole("button", { name: "Export 12 rows" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(fetcher.mock.calls[0]?.[0]).toMatchObject({ preset: "everything", format: "xlsx" });
  });
});

describe("useTableExport", () => {
  it("names a Response's file from Content-Disposition", async () => {
    const save = vi.fn();
    const { result } = renderHook(() =>
      useTableExport({
        fetcher: async () =>
          new Response("a,b\r\n", {
            headers: { "content-disposition": `attachment; filename*=UTF-8''orders%20march.csv` },
          }),
        save,
      }),
    );
    await result.current.runAsync({ format: "csv" });
    expect(save.mock.calls[0]?.[0].fileName).toBe("orders march.csv");
    expect(fileNameFromDisposition('attachment; filename="people.xlsx"')).toBe("people.xlsx");
    expect(fileNameFromDisposition(null)).toBeUndefined();
  });
});
