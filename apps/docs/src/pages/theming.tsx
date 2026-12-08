import { columnsFrom, DataTable, GridworksProvider, useTableView } from "@kuameh/gridworks-react";
import { type CSSProperties, useMemo, useState } from "react";
import { cedis, INVOICES, makeInvoices } from "../data";
import { Code, Demo, Page, PropsTable, Section, Select, Status } from "../ui";

const ROWS = makeInvoices(30);

const THEMES = {
  default: {},
  warm: {
    "--gw-accent": "#b4471f",
    "--gw-focus": "#b4471f",
    "--gw-accent-soft": "#fbeee6",
    "--gw-row-selected": "#fbeee6",
    "--gw-header-bg": "#fbf7f2",
    "--gw-border": "#eadfd3",
    "--gw-radius": "0.875rem",
    "--gw-font": "Georgia, 'Times New Roman', serif",
  },
  dense: {
    "--gw-row-comfortable": "2rem",
    "--gw-header-height": "2rem",
    "--gw-font-size": "0.8125rem",
    "--gw-radius": "0.25rem",
    "--gw-cell-padding": "0.5rem",
  },
} as const;

const TOKENS: [string, string, string][] = [
  ["--gw-bg / --gw-fg", "colour", "Table background and text."],
  ["--gw-muted / --gw-muted-fg", "colour", "Quiet surfaces (hover, chips) and secondary text."],
  ["--gw-border / --gw-border-strong", "colour", "Cell lines; control outlines."],
  ["--gw-header-bg", "colour", "The sticky header row."],
  ["--gw-row-hover / --gw-row-selected / --gw-row-active", "colour", "Row states."],
  [
    "--gw-accent / --gw-accent-fg / --gw-accent-soft",
    "colour",
    "Primary buttons, sort marks, selected options.",
  ],
  ["--gw-focus", "colour", "Focus rings on cells and controls."],
  ["--gw-danger / --gw-danger-soft", "colour", "Error states."],
  [
    "--gw-skeleton / --gw-shadow / --gw-overlay",
    "colour",
    "Loading bars, pinned-column shadows, the dialog backdrop.",
  ],
  ["--gw-font / --gw-font-mono", "font", "Text and id columns. Default: the system font."],
  [
    "--gw-font-numeric",
    "font",
    "Number and money cells, in the grid and on cards. Unset by default: follows --gw-font.",
  ],
  [
    "--gw-font-variant-numeric",
    "font-variant-numeric",
    "Figures in the table, cards, pager and counts. Unset by default: tabular-nums.",
  ],
  ["--gw-font-size / -sm / -xs", "length", "Body, secondary and small text."],
  ["--gw-radius / --gw-radius-sm", "length", "The table box and popovers; buttons and inputs."],
  ["--gw-space-1 … --gw-space-6", "length", "Spacing scale: 4, 8, 12, 16, 24, 32 px."],
  ["--gw-row-compact / -comfortable / -spacious", "length", "Row height per density."],
  ["--gw-header-height / --gw-cell-padding", "length", "Header row height; inline padding of cells."],
  ["--gw-max-height", "length", "The scroll box's height before it scrolls (default 36rem)."],
  [
    "--gw-control-height / --gw-touch-target",
    "length",
    "Buttons and inputs. On a coarse pointer every Gridworks part takes the 44px touch target, inside the table or not.",
  ],
  ["--gw-checkbox-size", "length", "The checkbox. Default 1rem; 1.25rem on cards."],
  ["--gw-duration / --gw-ease", "time", "Hover and open transitions. Reduced motion turns them off."],
];

export function ThemingPage() {
  const [theme, setTheme] = useState<keyof typeof THEMES>("warm");
  const [dir, setDir] = useState<"ltr" | "rtl">("ltr");
  const columns = useMemo(
    () =>
      columnsFrom(INVOICES, {
        number: { card: "meta" },
        customer: { card: "title", grow: true },
        issued: {},
        due: {},
        amount: { cell: (i) => cedis(i.amount) },
        status: { cell: (i) => <Status value={i.status} />, card: "badge" },
      }),
    [],
  );
  const view = useTableView({
    id: "docs.theming",
    columns: columns.map((c) => c.id),
    defaults: { pinned: ["number"] },
    storage: null,
  });
  const [selected, setSelected] = useState<string[]>(["INV-2026-0002"]);
  const arabic = dir === "rtl";

  return (
    <Page
      title="Theming"
      lead="Gridworks styles everything through --gw-* custom properties. Map your design tokens onto them once and the table, its menus and its dialog follow. Nothing needs !important, and you don't need Tailwind."
    >
      <Section title="Load the styles">
        <Code>{`import "@kuameh/gridworks-react/styles.css";`}</Code>
        <p>
          Every rule is wrapped in <code>:where()</code>, so it has no specificity: any class of yours wins.
          Colours follow <code>prefers-color-scheme</code>. Put <code>data-theme="light"</code> or{" "}
          <code>data-theme="dark"</code> on any ancestor (usually <code>&lt;html&gt;</code>) to force one.
        </p>
      </Section>

      <Section title="Map your tokens">
        <p>Point the Gridworks variables at your own, once, in your global stylesheet:</p>
        <Code label="app.css">{`
:root {
  --gw-font: var(--font-sans);
  --gw-bg: var(--surface);
  --gw-fg: var(--text);
  --gw-muted: var(--surface-subtle);
  --gw-muted-fg: var(--text-muted);
  --gw-border: var(--border);
  --gw-accent: var(--brand);
  --gw-accent-fg: var(--on-brand);
  --gw-focus: var(--focus-ring);
  --gw-radius: var(--radius-lg);
}`}</Code>
        <p>
          If your tokens already switch for dark mode, you're done: the <code>--gw-*</code> values follow
          them. With Tailwind v4, the theme variables are plain custom properties, so the same mapping works:
        </p>
        <Code label="app.css (Tailwind v4)">{`
@import "tailwindcss";
@import "@kuameh/gridworks-react/styles.css";

:root {
  --gw-font: var(--font-sans);
  --gw-accent: var(--color-indigo-600);
  --gw-border: var(--color-zinc-200);
  --gw-radius: var(--radius-lg);
}`}</Code>
        <p>
          A CSS reset such as Tailwind's preflight is fine in any order: the dialog centres itself rather than
          relying on the browser's <code>margin: auto</code>, and buttons and inputs take{" "}
          <code>--gw-font-size</code> rather than the page's size.
        </p>
      </Section>

      <Section title="Checkboxes">
        <p>
          The checkbox is the native input drawn from tokens: <code>--gw-bg</code> and{" "}
          <code>--gw-border-strong</code> when empty, <code>--gw-accent</code> with an{" "}
          <code>--gw-accent-fg</code> tick when checked, a dash when some rows on the page are. It follows
          light and dark like everything else. Use it in your own toolbars with <code>{"<Checkbox />"}</code>{" "}
          or the <code>gw-checkbox</code> class.
        </p>
      </Section>

      <Section title="Try it">
        <Demo
          toolbar={
            <>
              <Select
                label="Tokens"
                value={theme}
                onChange={setTheme}
                options={[
                  ["default", "Default"],
                  ["warm", "Warm, rounded, serif"],
                  ["dense", "Dense"],
                ]}
              />
              <Select
                label="Direction"
                value={dir}
                onChange={setDir}
                options={[
                  ["ltr", "Left to right"],
                  ["rtl", "Right to left (Arabic labels)"],
                ]}
              />
            </>
          }
          note="The same component with three sets of token values. Right to left mirrors the layout, the pinned column, the shadows and the arrow keys, from logical CSS properties alone."
        >
          <div style={THEMES[theme] as CSSProperties} dir={dir}>
            <GridworksProvider
              labels={
                arabic
                  ? {
                      selectAllOnPage: "تحديد كل الصفوف في هذه الصفحة",
                      selectRow: (r) => `تحديد ${r}`,
                      rowsPerPage: "صفوف في الصفحة",
                      pageOf: (p, c) => `صفحة ${p} من ${c}`,
                      rangeOf: (a, b, t) => `${a}–${b} من ${t}`,
                      nextPage: "الصفحة التالية",
                      previousPage: "الصفحة السابقة",
                      firstPage: "الصفحة الأولى",
                      lastPage: "الصفحة الأخيرة",
                      pagination: "الصفحات",
                    }
                  : undefined
              }
            >
              <DataTable
                caption="Invoices"
                columns={columns}
                rows={ROWS}
                getRowId={(i) => i.number}
                view={view}
                selection={{ selected, onChange: setSelected }}
                defaultPageSize={8}
                dir={dir}
              />
            </GridworksProvider>
          </div>
        </Demo>
      </Section>

      <Section title="Tokens">
        <PropsTable rows={TOKENS} />
      </Section>

      <Section title="Classes and data attributes">
        <p>
          Every part has a <code>gw-*</code> class and a <code>data-part</code> attribute, and state is in
          data attributes, so you can style anything with plain CSS or Tailwind's <code>data-*</code>{" "}
          variants:
        </p>
        <Code label="app.css">{`
.gw-row[data-selected] .gw-td { background: var(--brand-50); }
.gw-th[data-sorted] { color: var(--brand); }
.gw-root[data-density="compact"] { --gw-font-size: 0.8125rem; }
[data-part="card"][data-active] { outline: 2px solid var(--brand); }`}</Code>
        <p>
          Or pass classes per part with <code>classNames</code>, which is handy with utility classes:
        </p>
        <Code>{`<DataTable classNames={{ root: "shadow-sm", headerCell: "uppercase tracking-wide" }} … />`}</Code>
        <PropsTable
          rows={[
            ["data-density", "compact | comfortable | spacious", "On the root."],
            ["data-layout", "grid | cards", "On the root: which layout is showing."],
            ["data-state", "loading | empty | error | rows", "On the root."],
            [
              "data-scrolled-start, data-overflow-end",
              "boolean",
              "On the root: draws the pinned-column shadows.",
            ],
            ["data-sorted", "asc | desc", "On sorted header cells."],
            ["data-pinned", "start | end", "On pinned cells."],
            ["data-selected, data-active", "boolean", "On rows and cards."],
            ["data-type, data-align", "column type, start | center | end", "On body cells."],
            ["data-entering", "boolean", "On the root while a new page's rows fade in."],
            ["data-side, data-align", "bottom | top, end | start", "On a menu: where it opened."],
            ['data-part="card-content"', "", "The slot on a card that holds the built-in or custom body."],
          ]}
        />
      </Section>

      <Section title="Icons">
        <p>
          The default icons are from coolicons. Replace any of them, for one table with the <code>icons</code>{" "}
          prop or for the whole app with <code>GridworksProvider</code>. An icon is any component that takes
          SVG props.
        </p>
        <Code>{`
import { ArrowUpIcon, ArrowDownIcon } from "your-icons";

<GridworksProvider icons={{ sortAscending: ArrowUpIcon, sortDescending: ArrowDownIcon }}>
  <App />
</GridworksProvider>`}</Code>
      </Section>
    </Page>
  );
}
