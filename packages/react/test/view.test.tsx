import { act, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  clearSavedViews,
  ExportMenu,
  GridworksProvider,
  memoryStorage,
  safeLocalStorage,
  type TableExport,
  useTableView,
  ViewMenu,
} from "../src";
import { ORDER_COLUMNS } from "./fixtures";

const IDS = ORDER_COLUMNS.map((c) => c.id);

describe("useTableView", () => {
  it("saves every change and reads it back after a remount", () => {
    const storage = memoryStorage();
    const first = renderHook(() => useTableView({ id: "orders", columns: IDS, storage, scope: "u1" }));
    act(() => first.result.current.toggle("city", false));
    act(() => first.result.current.move("total", "id"));
    act(() => first.result.current.togglePin("customer"));
    act(() => first.result.current.setDensity("compact"));
    act(() => first.result.current.setSize("customer", 240.6));
    act(() => first.result.current.setSorting([{ key: "total", dir: "desc" }]));
    first.unmount();

    const again = renderHook(() => useTableView({ id: "orders", columns: IDS, storage, scope: "u1" }));
    const v = again.result.current;
    expect(v.state.hidden).toEqual(["city"]);
    expect(v.state.order.slice(0, 2)).toEqual(["total", "id"]);
    expect(v.visible[0]).toBe("customer");
    expect(v.state.density).toBe("compact");
    expect(v.state.sizes).toEqual({ customer: 241 });
    expect(v.state.sorting).toEqual([{ key: "total", dir: "desc" }]);
    expect(v.customised).toBe(true);

    const otherPerson = renderHook(() => useTableView({ id: "orders", columns: IDS, storage, scope: "u2" }));
    expect(otherPerson.result.current.customised).toBe(false);
  });

  it("fits a saved view to today's columns", () => {
    const storage = memoryStorage({
      "gridworks:view:v1:anon:orders": JSON.stringify({
        v: 1,
        current: {
          order: ["status", "gone", "id"],
          hidden: ["gone", "city"],
          pinned: ["gone"],
          sizes: { gone: 9 },
        },
        named: {},
        active: null,
      }),
    });
    const { result } = renderHook(() => useTableView({ id: "orders", columns: IDS, storage }));
    expect(result.current.state.order).toEqual(["status", "id", "customer", "city", "total", "placed"]);
    expect(result.current.state.hidden).toEqual(["city"]);
    expect(result.current.state.pinned).toEqual([]);
    expect(result.current.state.sizes).toEqual({});
  });

  it("never hides the last visible column", () => {
    const storage = memoryStorage();
    const { result } = renderHook(() => useTableView({ id: "t", columns: ["a", "b"], storage }));
    act(() => result.current.toggle("a"));
    act(() => result.current.toggle("b"));
    expect(result.current.visible).toEqual(["b"]);
  });

  it("saves, applies, marks as changed and deletes named views", () => {
    const storage = memoryStorage();
    const { result } = renderHook(() => useTableView({ id: "orders", columns: IDS, storage }));
    act(() => result.current.toggle("city", false));
    act(() => result.current.saveView("Finance"));
    expect(result.current.views).toEqual(["Finance"]);
    expect(result.current.activeView).toBe("Finance");
    act(() => result.current.reset());
    expect(result.current.state.hidden).toEqual([]);
    act(() => result.current.applyView("Finance"));
    expect(result.current.state.hidden).toEqual(["city"]);
    expect(result.current.activeViewModified).toBe(false);
    act(() => result.current.setDensity("spacious"));
    expect(result.current.activeViewModified).toBe(true);
    act(() => result.current.deleteView("Finance"));
    expect(result.current.views).toEqual([]);
    expect(result.current.activeView).toBeNull();
  });

  it("uses localStorage by default, and survives storage that throws", () => {
    const { result } = renderHook(() => useTableView({ id: "ls", columns: IDS }));
    act(() => result.current.setDensity("compact"));
    expect(JSON.parse(window.localStorage.getItem("gridworks:view:v1:anon:ls") ?? "{}").current.density).toBe(
      "compact",
    );
    clearSavedViews();
    expect(window.localStorage.getItem("gridworks:view:v1:anon:ls")).toBeNull();

    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const b = renderHook(() => useTableView({ id: "b", columns: IDS, storage: broken }));
    expect(b.result.current.state.density).toBe("comfortable");
    expect(() => act(() => b.result.current.setDensity("compact"))).not.toThrow();
    expect(safeLocalStorage().getItem("missing")).toBeNull();
  });
});

describe("GridworksProvider scope and storage", () => {
  it("gives every hook and menu below it a scope and storage, and their own props still win", async () => {
    const storage = memoryStorage();
    const mine = memoryStorage();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <GridworksProvider scope="u1" storage={storage}>
        {/* A nested provider that only changes labels keeps the scope and storage. */}
        <GridworksProvider labels={{ export: "Download" }}>{children}</GridworksProvider>
      </GridworksProvider>
    );
    const fromProvider = renderHook(() => useTableView({ id: "orders", columns: IDS }), { wrapper });
    act(() => fromProvider.result.current.setDensity("compact"));
    expect(storage.getItem("gridworks:view:v1:u1:orders")).toContain("compact");

    const own = renderHook(() => useTableView({ id: "orders", columns: IDS, scope: "u2", storage: mine }), {
      wrapper,
    });
    act(() => own.result.current.setDensity("spacious"));
    expect(mine.getItem("gridworks:view:v1:u2:orders")).toContain("spacious");
    expect(storage.getItem("gridworks:view:v1:u2:orders")).toBeNull();

    const exporter = { run: () => undefined, pending: false } as unknown as TableExport;
    render(<ExportMenu exporter={exporter} currentColumns={["id"]} formats={["xlsx", "csv"]} />, { wrapper });
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "CSV" }));
    expect(storage.getItem("gridworks:choice:v1:u1:export-format")).toBe('"csv"');
  });
});

const STORAGE = memoryStorage();

function Harness() {
  const view = useTableView({ id: "menu", columns: IDS, storage: STORAGE });
  return (
    <>
      <ViewMenu columns={ORDER_COLUMNS} view={view} />
      <output data-testid="state">{JSON.stringify(view.state)}</output>
    </>
  );
}

describe("ViewMenu", () => {
  const state = () => JSON.parse(screen.getByTestId("state").textContent ?? "{}");

  it("opens as a modal: hides, reorders, pins, changes density, saves a view, closes on Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: /View: columns, order and density/ });
    await user.click(trigger);
    const panel = screen.getByRole("dialog", { name: "Table view" });
    expect(panel).toHaveAttribute("aria-modal", "true");
    const a11y = await axe.run(panel, { rules: { "color-contrast": { enabled: false } } });
    expect(a11y.violations.map((v) => v.id)).toEqual([]);
    await user.click(within(panel).getByRole("checkbox", { name: "Show City" }));
    expect(state().hidden).toEqual(["city"]);
    await user.click(within(panel).getByRole("button", { name: "Move Total up" }));
    expect(state().order.indexOf("total")).toBe(2);
    within(panel).getByRole("checkbox", { name: "Show Customer" }).focus();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(state().order.indexOf("customer")).toBe(2);
    await user.click(within(panel).getByRole("button", { name: "Pin Order to the start" }));
    expect(state().pinned).toEqual(["id"]);
    await user.click(within(panel).getByRole("radio", { name: "Compact" }));
    expect(state().density).toBe("compact");
    await user.type(within(panel).getByRole("textbox", { name: "View name" }), "Mine{Enter}");
    expect(within(panel).getByRole("button", { name: "Mine" })).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Table view" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(trigger).toHaveAccessibleName("View: columns, order and density, 1 hidden");
  });
});
