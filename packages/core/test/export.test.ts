import { describe, expect, it } from "vitest";
import { exportFileName, type GridworksError, parseCsv, pickColumns, runExport } from "../src";
import { PEOPLE, PEOPLE_COLUMNS, type Person } from "./fixtures";

const text = (body: Uint8Array) => new TextDecoder().decode(body);
const DATE = new Date("2026-03-31T12:00:00Z");

describe("pickColumns", () => {
  it("uses the preset, then the chosen ids, then every column that isn't hidden", () => {
    expect(pickColumns(PEOPLE_COLUMNS, { preset: "contacts" }).map((c) => c.header)).toEqual([
      "Full name",
      "Phone",
      "Email address",
    ]);
    expect(pickColumns(PEOPLE_COLUMNS, { columnIds: ["city", "name", "city"] }).map((c) => c.key)).toEqual([
      "city",
      "name",
    ]);
    expect(pickColumns(PEOPLE_COLUMNS).map((c) => c.key)).not.toContain("active");
  });

  it("names unknown columns and presets", () => {
    expect(() => pickColumns(PEOPLE_COLUMNS, { columnIds: ["name", "salary"] })).toThrowError(
      /This column doesn't exist for people: salary/,
    );
    try {
      pickColumns(PEOPLE_COLUMNS, { preset: "nope" });
      expect.unreachable();
    } catch (e) {
      expect((e as GridworksError).code).toBe("unknown_preset");
      expect((e as GridworksError).details.allowed).toEqual(["everything", "contacts", "import-template"]);
    }
  });
});

describe("runExport", () => {
  it("writes CSV from rows, filtered and sorted like the screen", async () => {
    const file = await runExport({
      columns: PEOPLE_COLUMNS,
      rows: PEOPLE,
      columnIds: ["name", "balance", "joined", "active"],
      query: { filters: [{ key: "city", value: "Accra" }] },
      sort: { key: "balance", dir: "desc" },
      date: DATE,
    });
    expect(file.fileName).toBe("people-2026-03-31.csv");
    expect(file.contentType).toBe("text/csv; charset=utf-8");
    expect(file.rows).toBe(2);
    expect(text(file.body)).toBe(
      "Full name,Balance,Joined,Active\r\nYaw Owusu,15000,2022-07-04,Yes\r\nAma Mensah,1200.5,2024-03-01,Yes\r\n",
    );
    expect(await file.toBlob().text()).toBe(text(file.body));
  });

  it("escapes formula injection in exported text", async () => {
    const file = await runExport({
      columns: PEOPLE_COLUMNS,
      rows: [{ ...(PEOPLE[0] as Person), name: '=HYPERLINK("http://example.com","Click")' }],
      columnIds: ["name"],
    });
    expect(parseCsv(text(file.body))[1]?.[0]).toBe(`'=HYPERLINK("http://example.com","Click")`);
  });

  it("fetches page by page until a short page, passing the preset's query", async () => {
    const seen: number[] = [];
    const file = await runExport({
      columns: PEOPLE_COLUMNS,
      preset: { id: "kumasi", label: "Kumasi", columns: ["name"], query: { params: { city: "Kumasi" } } },
      pageSize: 2,
      fetchPage: async (req) => {
        seen.push(req.pageIndex);
        expect(req.query.params).toEqual({ city: "Kumasi" });
        return PEOPLE.slice(req.pageIndex * req.pageSize, (req.pageIndex + 1) * req.pageSize);
      },
      onProgress: () => undefined,
      date: false,
    });
    expect(seen).toEqual([0, 1, 2]);
    expect(file.rows).toBe(5);
    expect(file.fileName).toBe("people-kumasi.csv");
  });

  it("refuses more rows than maxRows, with the limit in the details", async () => {
    await expect(runExport({ columns: PEOPLE_COLUMNS, rows: PEOPLE, maxRows: 3 })).rejects.toMatchObject({
      code: "too_many_rows",
      details: { rows: 5, limit: 3 },
    });
  });

  it("refuses an unknown format by name before reading rows", async () => {
    let read = false;
    await expect(
      runExport({
        columns: PEOPLE_COLUMNS,
        format: "pdf",
        fetchPage: async () => {
          read = true;
          return [];
        },
      }),
    ).rejects.toMatchObject({ code: "unknown_format", details: { format: "pdf", allowed: ["csv", "xlsx"] } });
    expect(read).toBe(false);
  });

  it("writes a BOM when asked", async () => {
    const file = await runExport({ columns: PEOPLE_COLUMNS, rows: [], csv: { bom: true } });
    expect([...file.body.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
});

describe("exportFileName", () => {
  it("slugs the parts and adds the date", () => {
    expect(exportFileName(["People", "Import template"], DATE)).toBe("people-import-template-2026-03-31");
    expect(exportFileName(["a b"], false)).toBe("a-b");
  });
});
