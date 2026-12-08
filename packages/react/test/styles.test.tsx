/**
 * styles.css in the cascade: jsdom computes styles with specificity and custom properties, so these
 * render real components under the shipped stylesheet (and a CSS reset loaded after it, the worst
 * order for Gridworks) and read what the browser would draw. jsdom skips @media rules, so a test
 * that needs one (a coarse pointer, a narrow screen) adds that block's rules unwrapped.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button, Checkbox, DataTable, Dialog, ExportMenu, type TableExport } from "../src";
import { getId, makeOrders, ORDER_COLUMNS } from "./fixtures";

const CSS = readFileSync(resolve(import.meta.dirname, "../src/styles.css"), "utf8");
// What Tailwind's preflight does to every element, plus a page font that isn't Gridworks'.
const RESET = `
*, ::before, ::after, ::backdrop { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
body { font-family: Georgia, serif; font-size: 20px; line-height: 1.6; }
`;

/** The rules inside `@media <query> { … }`, to apply as if the query matched. */
function media(query: string): string {
  const start = CSS.indexOf(`@media ${query} {`);
  if (start < 0) throw new Error(`No @media ${query} block in styles.css`);
  let depth = 0;
  for (let i = CSS.indexOf("{", start); i < CSS.length; i++) {
    if (CSS[i] === "{") depth++;
    else if (CSS[i] === "}" && --depth === 0) return CSS.slice(CSS.indexOf("{", start) + 1, i);
  }
  throw new Error(`Unclosed @media ${query} block`);
}

function sheet(text: string) {
  const el = document.createElement("style");
  el.textContent = text;
  document.head.append(el);
}
afterEach(() => {
  for (const el of document.head.querySelectorAll("style")) el.remove();
});

const style = (el: Element) => getComputedStyle(el);
const exporter: TableExport = {
  run: () => undefined,
  runAsync: () => Promise.reject(new Error("unused")),
  cancel: () => undefined,
  pending: false,
  request: undefined,
  error: undefined,
  result: undefined,
  reset: () => undefined,
};

describe("styles.css", () => {
  it("centres a dialog itself, even under a reset that zeroes margins", () => {
    sheet(CSS);
    sheet(RESET);
    render(
      <Dialog open onOpenChange={() => undefined} title="Columns">
        Body
      </Dialog>,
    );
    const dialog = document.querySelector("dialog") as HTMLDialogElement;
    expect(style(dialog).position).toBe("fixed");
    expect(style(dialog).marginTop).toBe("auto");
    expect(style(dialog).marginLeft).toBe("auto");
    expect(style(dialog).borderTopWidth).toBe("1px");

    // Narrow screens: a bottom sheet, pinned to the bottom edge.
    sheet(media("(max-width: 40rem)"));
    expect(style(dialog).marginTop).toBe("auto");
    expect(style(dialog).marginBottom).toBe("0px");
    expect(style(dialog).borderBottomWidth).toBe("0px");
  });

  it("sizes buttons and inputs from its own font tokens, not the page's", () => {
    sheet(CSS);
    sheet(RESET);
    render(
      <>
        <Button>Export</Button>
        <input className="gw-input" aria-label="Search" />
      </>,
    );
    for (const el of [screen.getByRole("button"), screen.getByRole("textbox")]) {
      expect(style(el).fontSize).toBe("14px");
      expect(style(el).fontFamily).toContain("system-ui");
    }
  });

  it("gives every part 44px targets on a coarse pointer, outside the table too", () => {
    sheet(CSS);
    render(<ExportMenu exporter={exporter} currentColumns={["id"]} />);
    const trigger = screen.getByRole("button", { name: /export/i });
    expect(style(trigger).minBlockSize).toBe("36px");
    sheet(media("(pointer: coarse)"));
    expect(style(trigger).minBlockSize).toBe("44px");
  });

  it("draws number and money cells with the numeric font tokens, and ids in mono", () => {
    sheet(CSS);
    sheet(`:root { --gw-font-numeric: "Figures"; --gw-font-variant-numeric: slashed-zero; }`);
    render(<DataTable caption="Orders" columns={ORDER_COLUMNS} rows={makeOrders(2)} getRowId={getId} />);
    const total = document.querySelector('[data-column="total"][data-type="money"]') as HTMLElement;
    const id = document.querySelector('td[data-column="id"]') as HTMLElement;
    const city = document.querySelector('td[data-column="city"]') as HTMLElement;
    expect(style(total).fontFamily).toContain("Figures");
    expect(style(total).fontVariantNumeric).toBe("slashed-zero");
    expect(style(id).fontFamily).toContain("ui-monospace");
    expect(style(city).fontFamily).toContain("system-ui");
  });

  it("gives card content, built-in or custom, the card's spare width", () => {
    sheet(CSS);
    render(
      <DataTable
        caption="Orders"
        columns={ORDER_COLUMNS}
        rows={makeOrders(1)}
        getRowId={getId}
        layout="cards"
        card={(o) => <span>{o.customer}</span>}
      />,
    );
    const slot = document.querySelector('[data-part="card-content"]') as HTMLElement;
    expect(style(slot).flexGrow).toBe("1");
    expect(style(slot).minInlineSize).toBe("0px");
  });

  it("draws the checkbox from tokens, in light and dark", () => {
    sheet(CSS);
    render(
      <>
        <Checkbox aria-label="Light, off" />
        <Checkbox aria-label="Light, on" checked readOnly />
        <div data-theme="dark">
          <Checkbox aria-label="Dark, on" checked readOnly />
        </div>
      </>,
    );
    const off = screen.getByRole("checkbox", { name: "Light, off" });
    expect(style(off).appearance).toBe("none");
    expect(style(off).backgroundColor).toBe("rgb(255, 255, 255)");
    expect(style(off).borderTopColor).toBe("rgb(212, 212, 216)");
    expect(style(screen.getByRole("checkbox", { name: "Light, on" })).backgroundColor).toBe(
      "rgb(36, 87, 214)",
    );
    expect(style(screen.getByRole("checkbox", { name: "Dark, on" })).backgroundColor).toBe(
      "rgb(122, 162, 255)",
    );
  });
});
