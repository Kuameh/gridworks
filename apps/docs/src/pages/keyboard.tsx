import { columnsFrom, DataTable, useTableView } from "@kuameh/gridworks-react";
import { useMemo, useState } from "react";
import { cedis, makePeople, PEOPLE } from "../data";
import { Demo, Page, PropsTable, Section } from "../ui";

const ROWS = makePeople(40, 19);

export function KeyboardPage() {
  const columns = useMemo(
    () =>
      columnsFrom(PEOPLE, {
        name: { grow: true },
        id: {},
        city: {},
        orders: {},
        spent: { cell: (p) => cedis(p.spent) },
      }),
    [],
  );
  const view = useTableView({ id: "docs.keyboard", columns: columns.map((c) => c.id), storage: null });
  const [selected, setSelected] = useState<string[]>([]);
  const [opened, setOpened] = useState<string>();

  return (
    <Page
      title="Keyboard and screen readers"
      lead="The table is a WAI-ARIA grid: one tab stop, arrow keys between cells, and every pointer action (sort, move, resize, select, open) has a key."
    >
      <Demo
        note={
          opened
            ? `Opened ${opened}.`
            : "Tab into the table, then use the keys below. A screen reader announces column moves and new widths."
        }
      >
        <DataTable
          caption="Customers"
          columns={columns}
          rows={ROWS}
          getRowId={(p) => p.id}
          rowLabel={(p) => p.name}
          view={view}
          selection={{ selected, onChange: setSelected }}
          onRowActivate={(p) => setOpened(p.name)}
          maxHeight="22rem"
        />
      </Demo>

      <Section title="In the grid">
        <PropsTable
          rows={[
            [
              "Tab",
              "",
              "Into the grid (to the last cell you were on), and out of it. The grid is one tab stop.",
            ],
            ["← → ↑ ↓", "", "One cell. Left and Right follow reading direction in right-to-left pages."],
            ["Home / End", "", "First or last cell of the row."],
            [
              "Ctrl+Home / Ctrl+End",
              "⌘ on a Mac",
              "First cell of the header row; last cell of the last row.",
            ],
            ["Page Up / Page Down", "", "A screenful of rows. Long lists scroll the row into view first."],
            ["Enter", "row", "Opens the row (onRowActivate). On the actions cell, moves into its buttons."],
            ["Space", "row", "Selects or clears the row."],
            ["Shift+Space", "row", "Selects every row from the last one you picked to this one."],
            ["Ctrl+A", "row", "Selects every row on the page."],
            [
              "F2",
              "cell",
              "Moves into the cell's own buttons and links. Escape or F2 comes back to the cell.",
            ],
          ]}
        />
      </Section>

      <Section title="On a header">
        <PropsTable
          rows={[
            [
              "Enter or Space",
              "",
              "Sorts: ascending, then descending, then back to the list's own order. Dates and numbers start descending.",
            ],
            [
              "Shift+Enter",
              "",
              "Adds the column to the sort instead of replacing it. Headers show 1, 2… for the order.",
            ],
            ["Alt+← / Alt+→", "", "Moves the column one place. The new position is announced."],
            [
              "Alt+Shift+← / Alt+Shift+→",
              "",
              "Narrows or widens the column by 16px. The new width is announced.",
            ],
            ["Space", "select column", "Selects or clears every row on the page."],
          ]}
        />
      </Section>

      <Section title="What a screen reader hears">
        <ul className="doc-list">
          <li>
            The grid by its <code>caption</code>, with its real row count (<code>aria-rowcount</code>) even
            when only a slice of 100,000 rows is drawn, and each row's position (<code>aria-rowindex</code>).
          </li>
          <li>
            Sortable headers with <code>aria-sort</code>, selected rows with <code>aria-selected</code>, open
            rows with <code>aria-expanded</code>, and the grid as busy while it loads.
          </li>
          <li>
            Errors as an alert, with the message and each detail; result counts and page ranges as polite
            updates.
          </li>
          <li>
            Every label can be translated with the <code>labels</code> prop or <code>GridworksProvider</code>.
          </li>
        </ul>
        <p>
          The test suite runs axe on the table in its loaded, loading, empty, error and card states, and
          checks keyboard movement, sorting, reordering, resizing and selection.
        </p>
      </Section>
    </Page>
  );
}
