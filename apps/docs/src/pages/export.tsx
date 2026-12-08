import { columnMeta, matchRows, runExport, type UploadIssue } from "@kuameh/gridworks-core";
import { readUpload, type UploadResult } from "@kuameh/gridworks-core/upload";
import {
  Button,
  columnsFrom,
  DataTable,
  downloadBlob,
  ErrorState,
  ExportDialog,
  type ExportFetcher,
  ExportMenu,
  ExportProgress,
  exportKeysOf,
  type TableColumn,
  useTableExport,
  useTableView,
  ViewMenu,
} from "@kuameh/gridworks-react";
import { useMemo, useState } from "react";
import { cedis, makeOrders, makePeople, ORDERS, PEOPLE, PEOPLE_IMPORT } from "../data";
import { Code, Demo, Page, Search, Section, Status } from "../ui";

const ROWS = makeOrders(320, 9);
const META = columnMeta(ORDERS);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Record_ = UploadResult<"name" | "phone" | "email" | "city">["records"][number];

const RECORD_COLUMNS: TableColumn<Record_>[] = [
  { id: "row", header: "Row", type: "number", size: 72, value: (r) => r.row },
  { id: "name", header: "Full name", value: (r) => r.data.name, grow: true, card: "title" },
  { id: "phone", header: "Phone", type: "id", value: (r) => r.data.phone },
  { id: "email", header: "Email", value: (r) => r.data.email },
  { id: "city", header: "City", value: (r) => r.data.city },
  {
    id: "check",
    header: "Check",
    size: 130,
    value: (r) => (r.issues.length ? "Fix" : "Ready"),
    cell: (r) => <Status value={r.issues.length ? `${r.issues.length} to fix` : "Ready"} />,
    card: "badge",
  },
];
const ISSUE_COLUMNS: TableColumn<UploadIssue>[] = [
  { id: "row", header: "Row", type: "number", size: 72, value: (i) => i.row },
  { id: "column", header: "Column", size: 120, value: (i) => i.column, card: "meta" },
  { id: "value", header: "Value", type: "id", size: 150, value: (i) => i.value },
  { id: "message", header: "What to fix", value: (i) => i.message, grow: true, wrap: true, card: "title" },
];

const MISTAKES = [
  "Name,Mobile,Email,City,Notes",
  "Ama Mensah,0241234567,ama@example.com,Accra,first customer",
  ",0209876543,kofi@example.com,Kumasi,",
  "Efua Asante,,efua@example,Takoradi,",
  "Yaw Owusu,0271112233,yaw@example.com,Lagos,",
  '"Owusu, Akosua",0554443322,,cape coast,',
].join("\n");

export function ExportPage() {
  const columns = useMemo(
    () =>
      columnsFrom(ORDERS, {
        id: { card: "meta" },
        customer: { card: "title", grow: true },
        city: {},
        product: {},
        total: { cell: (o) => cedis(o.total) },
        placed: {},
        status: { cell: (o) => <Status value={o.status} />, card: "badge" },
      }),
    [],
  );
  const view = useTableView({ id: "docs.export", columns: columns.map((c) => c.id) });
  const [search, setSearch] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [saved, setSaved] = useState<string>();
  const matching = useMemo(() => matchRows(ORDERS, ROWS, { search }), [search]);

  // Exports in the browser: core's runExport over the rows the page holds, with a pause so the
  // progress line shows. A server fetcher would call your API with the same request instead.
  const fetcher: ExportFetcher = async (req) => {
    await wait(700);
    return runExport({
      columns: ORDERS,
      rows: ROWS,
      query: { search },
      format: req.format,
      ...(req.preset ? { preset: req.preset } : { columnIds: req.columns ?? [] }),
    });
  };
  const exporter = useTableExport({
    fetcher,
    onSuccess: (f) => setSaved(`${f.fileName} · ${(f.blob.size / 1024).toFixed(1)} KB`),
  });
  const current = exportKeysOf(columns, view.visible);

  return (
    <Page
      title="Export and import"
      lead="Exports run from one column registry, so the file has the same columns, names and order as the screen. An import template is an export preset built from the importer's own schema, so the file you download is the file the importer reads."
    >
      <Demo
        toolbar={
          <>
            <Search value={search} onChange={setSearch} label="Search orders" />
            <span className="doc-toolbar-spacer" />
            <ViewMenu columns={columns} view={view} />
            <ExportMenu
              exporter={exporter}
              presets={META.presets}
              presetRows={{ refunds: ROWS.filter((o) => o.status === "Refunded").length }}
              currentColumns={current}
              total={matching.length}
              onChooseColumns={() => setChoosing(true)}
            />
          </>
        }
        note={
          saved
            ? `Downloaded ${saved}.`
            : "Exports every order matching the search, not just this page. The Refunds preset has its own filter and sort."
        }
      >
        <ExportProgress exporter={exporter} noun={ORDERS.noun} />
        <DataTable
          caption="Orders"
          columns={columns}
          rows={ROWS}
          getRowId={(o) => o.id}
          view={view}
          search={search}
          defaultPageSize={10}
        />
        <ExportDialog
          open={choosing}
          onOpenChange={setChoosing}
          exporter={exporter}
          columns={META.columns}
          initial={current}
          presets={META.presets}
          noun={ORDERS.noun}
          rows={matching.length}
        />
      </Demo>

      <Section title="In a card or sheet footer">
        <p>
          <code>fullWidth</code> stretches the button across its container and the menu to match. Every menu
          opens below its button unless there's more room above, so one at the bottom of a card or a bottom
          sheet opens upward. Scroll until this card sits at the bottom of the window, then open it.
        </p>
        <FooterExport />
        <p>
          <code>trigger="icon"</code> draws the icon alone, for narrow toolbars. For a button of your own,
          pass a function: it gets the menu button's props to spread, plus <code>pending</code>,{" "}
          <code>disabled</code> and the <code>label</code>.
        </p>
        <Code>{`
<ExportMenu exporter={exporter} currentColumns={current} fullWidth />

<ExportMenu
  exporter={exporter}
  currentColumns={current}
  trigger={({ pending, label, ...props }) => (
    <button {...props} className="my-button">{pending ? "Preparing…" : label}</button>
  )}
/>`}</Code>
      </Section>

      <Section title="Round trip: template out, file in">
        <RoundTrip />
      </Section>

      <Section title="How it fits together">
        <Code label="people.ts (shared by browser and server)">{`
import { defineColumns, defineSchema, templatePreset } from "@kuameh/gridworks-core";

// What the importer reads. One constant for the importer and the template.
export const PEOPLE_IMPORT = defineSchema([
  { key: "name", header: "Full name", required: true, aliases: ["Name"] },
  { key: "phone", header: "Phone", type: "id", required: true, aliases: ["Mobile"] },
  { key: "email", header: "Email", type: "email" },
  { key: "city", header: "City", oneOf: ["Accra", "Kumasi", "Takoradi", "Tamale"] },
]);

export const PEOPLE = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [/* … */],
  presets: [
    { id: "everything", label: "Everything", columns: "all" },
    templatePreset(PEOPLE_IMPORT, { id: "import-template" }),
  ],
});`}</Code>
        <Code label="server: export">{`
import { runExport } from "@kuameh/gridworks-core";

const file = await runExport({
  columns: PEOPLE,
  format: req.query.format,            // "csv" | "xlsx", checked
  preset: req.query.preset,            // or columnIds: req.query.columns.split(",")
  query: { search: req.query.q },
  fetchPage: ({ pageIndex, pageSize, query, sort }) => db.people.page({ pageIndex, pageSize, query, sort }),
});
res.setHeader("content-disposition", \`attachment; filename="\${file.fileName}"\`);
res.type(file.contentType).send(file.body);`}</Code>
        <Code label="server: import">{`
import { readUpload } from "@kuameh/gridworks-core/upload";

const result = await readUpload({ name: upload.name, data: upload.bytes }, { schema: PEOPLE_IMPORT });
if (result.issues.length) return res.status(422).json({ message: "Some rows need fixing.", details: result.issues });
await db.people.insertMany(result.valid);`}</Code>
        <p>
          <code>readUpload</code> checks the size before reading, unpacks an Excel file as a stream and stops
          past 20 MB unpacked or 200 parts (a small zip can unpack to gigabytes), refuses old{" "}
          <code>.xls</code> files in words a person can act on, and caps rows. Every limit is an option. File
          problems throw a <code>GridworksError</code> with a <code>message</code> and <code>details</code>.
          Cell problems come back as <code>issues</code> with the spreadsheet's own row number and the file's
          header.
        </p>
      </Section>
    </Page>
  );
}

function RoundTrip() {
  const [result, setResult] = useState<UploadResult<"name" | "phone" | "email" | "city">>();
  const [source, setSource] = useState("");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  const read = async (label: string, input: Parameters<typeof readUpload>[0]) => {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    setSource(label);
    try {
      setResult(await readUpload(input, { schema: PEOPLE_IMPORT }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const template = (format: "csv" | "xlsx") =>
    runExport({ columns: PEOPLE, rows: makePeople(8, 31), preset: "import-template", format });

  return (
    <>
      <p>
        Download the people import template (filled with eight invented people), edit it in a spreadsheet, and
        upload it back. Or skip the spreadsheet: send the template straight back in, or try a file with
        mistakes.
      </p>
      <div className="doc-toolbar">
        <Button
          onClick={async () => {
            const f = await template("xlsx");
            downloadBlob(f.toBlob(), f.fileName);
          }}
        >
          Download template (.xlsx)
        </Button>
        <Button
          onClick={async () => {
            const f = await template("csv");
            downloadBlob(f.toBlob(), f.fileName);
          }}
        >
          Download template (.csv)
        </Button>
        <label className="gw-button doc-file">
          Upload a file…
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) read(file.name, file);
              e.target.value = "";
            }}
          />
        </label>
        <Button
          variant="primary"
          onClick={async () => {
            const f = await template("xlsx");
            read(`${f.fileName}, straight back in`, { name: f.fileName, data: f.body });
          }}
        >
          Round-trip the template
        </Button>
        <Button onClick={() => read("a CSV with mistakes", MISTAKES)}>Try a file with mistakes</Button>
      </div>
      {busy && <p className="doc-hint">Reading {source}…</p>}
      {error !== undefined && <ErrorState error={error} title="That file couldn't be read" />}
      {result && (
        <div className="doc-stack">
          <p role="status">
            Read {source} ({result.format.toUpperCase()}): {result.records.length} rows,{" "}
            <strong>{result.valid.length} ready</strong>, {result.records.length - result.valid.length} to fix
            {result.unknownHeaders.length > 0 && `. Ignored columns: ${result.unknownHeaders.join(", ")}`}.
          </p>
          <DataTable
            caption="Rows read"
            columns={RECORD_COLUMNS}
            rows={result.records}
            getRowId={(r) => String(r.row)}
            maxHeight="20rem"
          />
          {result.issues.length > 0 && (
            <DataTable
              caption="Cells to fix"
              columns={ISSUE_COLUMNS}
              rows={result.issues}
              getRowId={(i) => `${i.row}:${i.column}`}
              maxHeight="20rem"
            />
          )}
        </div>
      )}
    </>
  );
}

/** A summary card with the export menu across its footer. */
function FooterExport() {
  const exporter = useTableExport({
    fetcher: (req) =>
      runExport({
        columns: ORDERS,
        rows: ROWS,
        format: req.format,
        ...(req.preset ? { preset: req.preset } : { columnIds: req.columns ?? [] }),
      }),
  });
  const refunded = ROWS.filter((o) => o.status === "Refunded");
  return (
    <div className="doc-footer-card">
      <div className="doc-footer-card-body">
        <p>
          <strong>Refunds this year</strong>
        </p>
        <p className="doc-hint">
          {refunded.length} orders · {cedis(refunded.reduce((sum, o) => sum + o.total, 0))}
        </p>
      </div>
      <footer>
        <ExportMenu
          exporter={exporter}
          presets={META.presets}
          presetRows={{ refunds: refunded.length }}
          currentColumns={META.columns.map((c) => c.key)}
          total={ROWS.length}
          fullWidth
        />
      </footer>
    </div>
  );
}
