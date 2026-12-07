import { columnsFrom, DataTable, ResultCount, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import { useMemo, useState } from "react";
import { cedis, makePeople, PEOPLE } from "../data";
import { Code, Demo, Page, Search, Section } from "../ui";

const ROWS = makePeople(240);

export function GettingStartedPage() {
  const [search, setSearch] = useState("");
  const columns = useMemo(
    () =>
      columnsFrom(PEOPLE, {
        name: { card: "title", grow: true, size: 190 },
        id: { card: "meta", size: 120 },
        city: { size: 140 },
        phone: { size: 140 },
        joined: { size: 120 },
        orders: { size: 90 },
        spent: { cell: (p) => cedis(p.spent), size: 130 },
      }),
    [],
  );
  const view = useTableView({
    id: "docs.start",
    columns: columns.map((c) => c.id),
    defaults: { pinned: ["name"] },
  });
  const [shown, setShown] = useState(ROWS.length);

  return (
    <Page
      title="Gridworks"
      lead={
        <>
          An accessible, keyboard-first data table for React, and the column, export and import logic behind
          it. Two packages:
          <code>@kuameh/gridworks-core</code> runs anywhere (browser, Node, workers),{" "}
          <code>@kuameh/gridworks-react</code> is the table.
        </>
      }
    >
      <Demo
        toolbar={
          <>
            <Search value={search} onChange={setSearch} label="Search people" />
            <ResultCount shown={shown} total={ROWS.length} noun={PEOPLE.noun} onReset={() => setSearch("")} />
            <span className="doc-toolbar-spacer" />
            <ViewMenu columns={columns} view={view} />
          </>
        }
        note="240 invented customers. Click a header to sort, drag its edge to resize, drag its label to move it, or open View. Your changes are saved in this browser."
      >
        <DataTable
          caption="Customers"
          columns={columns}
          rows={ROWS}
          getRowId={(p) => p.id}
          view={view}
          search={search}
          defaultPageSize={25}
          onResultChange={(r) => setShown(r.total)}
        />
      </Demo>

      <Section title="Install">
        <p>
          The packages are published to GitHub Packages. Tell npm where <code>@kuameh</code> packages live, in
          an <code>.npmrc</code> next to your <code>package.json</code>:
        </p>
        <Code label=".npmrc">{`@kuameh:registry=https://npm.pkg.github.com`}</Code>
        <p>
          GitHub Packages asks for a token even for public packages. Create a personal access token with the{" "}
          <code>read:packages</code> scope and add it to your user <code>~/.npmrc</code> (not the project
          one):
        </p>
        <Code label="~/.npmrc">{`//npm.pkg.github.com/:_authToken=YOUR_TOKEN`}</Code>
        <Code label="Terminal">{`pnpm add @kuameh/gridworks-react @kuameh/gridworks-core`}</Code>
        <p>
          React 19 is a peer dependency. The table uses TanStack Table and TanStack Virtual, and coolicons for
          its default icons; all three install with it.
        </p>
      </Section>

      <Section title="A table in 30 seconds">
        <Code label="people-table.tsx">{`
import { defineColumns } from "@kuameh/gridworks-core";
import { columnsFrom, DataTable, useTableView, ViewMenu } from "@kuameh/gridworks-react";
import "@kuameh/gridworks-react/styles.css";

type Person = { id: string; name: string; city: string; joined: string };

// One column list, read by the table, the view menu and any export.
const PEOPLE = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [
    { key: "name", label: "Name", value: (p) => p.name },
    { key: "city", label: "City", value: (p) => p.city },
    { key: "joined", label: "Joined", type: "date", value: (p) => p.joined },
  ],
});
const columns = columnsFrom(PEOPLE);

export function PeopleTable({ people }: { people: Person[] }) {
  const view = useTableView({ id: "people", columns: columns.map((c) => c.id) });
  return (
    <>
      <ViewMenu columns={columns} view={view} />
      <DataTable
        caption="People"
        columns={columns}
        rows={people}
        getRowId={(p) => p.id}
        view={view}
        defaultPageSize={25}
      />
    </>
  );
}`}</Code>
        <p>
          That table sorts, pages, resizes, reorders and pins columns, saves its view per browser, works from
          the keyboard, turns into cards in a narrow container, and switches to only drawing visible rows past
          100 rows.
        </p>
      </Section>

      <Section title="What's in it">
        <ul className="doc-list">
          <li>
            <strong>Keyboard grid.</strong> One tab stop; arrows, Home, End, Page Up and Page Down move
            between cells; Enter opens a row; Space selects, Shift+Space selects a range. Headers sort, move
            and resize from the keyboard too.
          </li>
          <li>
            <strong>Columns people control.</strong> Resize, reorder, pin to the start, hide, change density,
            and save the result under a name. Storage is pluggable; the default is <code>localStorage</code>,
            guarded.
          </li>
          <li>
            <strong>Client or server.</strong> Hand it every row and it sorts, searches, filters and pages
            them; or hand it a page and it reports sort and page changes for your API.
          </li>
          <li>
            <strong>Long lists.</strong> 100,000 rows scroll smoothly; only the rows in view are in the page.
          </li>
          <li>
            <strong>Exports and imports that agree.</strong> CSV (with formula-injection escaping) and Excel,
            from presets or hand-picked columns. An import template is an export preset built from the
            importer's own schema, so the file you download is the file the importer reads.
          </li>
          <li>
            <strong>Your design system.</strong> Every colour, radius, space and row height is a{" "}
            <code>--gw-*</code> custom property. Light and dark built in. Every part has a class and a{" "}
            <code>data-part</code> for your own styles.
          </li>
          <li>
            <strong>Any language, either direction.</strong> Every string is a <code>labels</code> prop; every
            icon is an <code>icons</code> prop. Logical CSS properties, so right-to-left needs nothing extra.
          </li>
        </ul>
      </Section>
    </Page>
  );
}
