import { describe, expect, it } from "vitest";
import { columnMeta, defineColumns, defineSchema, GridworksError, templatePreset } from "../src";
import { PEOPLE_COLUMNS, PEOPLE_IMPORT } from "./fixtures";

describe("defineColumns", () => {
  it("refuses duplicate keys, duplicate presets, unknown preset columns and an unknown default sort", () => {
    const col = { key: "a", label: "A", value: () => 1 };
    expect(() => defineColumns({ id: "t", columns: [col, col] })).toThrowError(/column "a" twice/);
    expect(() =>
      defineColumns({
        id: "t",
        columns: [col],
        presets: [
          { id: "p", label: "P", columns: "all" },
          { id: "p", label: "P", columns: "all" },
        ],
      }),
    ).toThrowError(/preset "p" twice/);
    try {
      defineColumns({ id: "t", columns: [col], presets: [{ id: "p", label: "P", columns: ["a", "nope"] }] });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(GridworksError);
      expect((e as GridworksError).details).toMatchObject({ unknown: ["nope"], allowed: ["a"] });
    }
    expect(() =>
      defineColumns({ id: "t", columns: [col], defaultSort: { key: "zz", dir: "asc" } }),
    ).toThrowError(/sorts by "zz"/);
  });

  it("defaults the noun and file name", () => {
    const r = defineColumns({ id: "t", columns: [{ key: "a", label: "A", value: () => 1 }] });
    expect(r.noun).toEqual(["row", "rows"]);
    expect(r.fileName).toBe("rows");
    expect(PEOPLE_COLUMNS.fileName).toBe("people");
  });
});

describe("columnMeta", () => {
  it("drops the getters, fills header, type and sortable, and is JSON-safe", () => {
    const meta = columnMeta(PEOPLE_COLUMNS);
    expect(meta.columns.find((c) => c.key === "name")).toEqual({
      key: "name",
      label: "Name",
      header: "Full name",
      type: "text",
      sortable: true,
    });
    expect(meta.presets.map((p) => [p.id, p.template])).toEqual([
      ["everything", false],
      ["contacts", false],
      ["import-template", true],
    ]);
    expect(JSON.parse(JSON.stringify(meta))).toEqual(meta);
  });
});

describe("templatePreset", () => {
  it("writes the schema's headers in the schema's order and types", () => {
    const p = templatePreset(PEOPLE_IMPORT);
    expect(p.id).toBe("template");
    expect(p.template).toBe(PEOPLE_IMPORT);
    expect(p.columns).toEqual([
      { key: "name", header: "Full name", type: "text" },
      { key: "phone", header: "Phone", type: "id" },
      { key: "email", header: "Email", type: "text" },
      { key: "city", header: "City", type: "text" },
      { key: "note", header: "Note", type: "text" },
    ]);
  });

  it("refuses a schema where two fields take the same header", () => {
    expect(() =>
      defineSchema([
        { key: "a", header: "Phone" },
        { key: "b", header: "Mobile", aliases: ["phone"] },
      ]),
    ).toThrowError(/Two fields accept the header/);
  });
});
