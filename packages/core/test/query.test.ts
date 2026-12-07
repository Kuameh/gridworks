import { describe, expect, it } from "vitest";
import { type Filter, matchRows, parseSort, queryRows, sortRows, textMatch } from "../src";
import { PEOPLE, PEOPLE_COLUMNS } from "./fixtures";

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe("sortRows", () => {
  it("sorts text A to Z without regard to case, and Z to A", () => {
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "name", dir: "asc" }))).toEqual([
      "P-005",
      "P-001",
      "P-003",
      "P-002",
      "P-004",
    ]);
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "name", dir: "desc" }))).toEqual([
      "P-004",
      "P-002",
      "P-003",
      "P-001",
      "P-005",
    ]);
  });

  it("sorts numbers and dates by value, blanks last in both directions", () => {
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "balance", dir: "desc" }))).toEqual([
      "P-004",
      "P-001",
      "P-005",
      "P-002",
      "P-003",
    ]);
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "joined", dir: "asc" })).at(-1)).toBe("P-005");
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "joined", dir: "desc" })).at(-1)).toBe("P-005");
  });

  it("sorts by several columns and is stable", () => {
    const r = sortRows(PEOPLE_COLUMNS, PEOPLE, [
      { key: "city", dir: "asc" },
      { key: "balance", dir: "asc" },
    ]);
    expect(ids(r).slice(0, 2)).toEqual(["P-001", "P-004"]);
  });

  it("compares numbers inside text naturally", () => {
    const reg = { columns: [{ key: "n", label: "N", value: (r: { n: string }) => r.n }] };
    expect(
      sortRows(reg, [{ n: "Item 10" }, { n: "Item 2" }], { key: "n", dir: "asc" }).map((r) => r.n),
    ).toEqual(["Item 2", "Item 10"]);
  });

  it("falls back to the default sort for an unknown key", () => {
    expect(ids(sortRows(PEOPLE_COLUMNS, PEOPLE, { key: "nope", dir: "desc" }))[0]).toBe("P-005");
  });
});

describe("matchRows", () => {
  it("searches text and id columns", () => {
    expect(ids(matchRows(PEOPLE_COLUMNS, PEOPLE, { search: "  ACCRA " }))).toEqual(["P-001", "P-004"]);
    expect(ids(matchRows(PEOPLE_COLUMNS, PEOPLE, { search: "p-003" }))).toEqual(["P-003"]);
    expect(textMatch("", "x")).toBe(true);
  });

  it("applies typed filters", () => {
    const q = (filters: Filter[]) => ids(matchRows(PEOPLE_COLUMNS, PEOPLE, { filters }));
    expect(q([{ key: "balance", op: "gte", value: 1000 }])).toEqual(["P-001", "P-004"]);
    expect(q([{ key: "city", op: "in", value: ["accra", "Tamale"] }])).toEqual(["P-001", "P-004", "P-005"]);
    expect(q([{ key: "joined", op: "between", value: ["2024-01-01", "2025-12-31"] }])).toEqual([
      "P-001",
      "P-003",
    ]);
    expect(q([{ key: "email", op: "empty" }])).toEqual(["P-002"]);
    expect(q([{ key: "name", op: "startsWith", value: "ko" }])).toEqual(["P-002"]);
    expect(q([{ key: "active", value: true }])).toEqual(["P-001", "P-003", "P-004"]);
    expect(q([{ key: "unknown", value: 1 }])).toHaveLength(5);
  });

  it("runs the registry's own match with params", () => {
    expect(ids(matchRows(PEOPLE_COLUMNS, PEOPLE, { params: { city: "Kumasi" } }))).toEqual(["P-002"]);
  });
});

describe("queryRows", () => {
  it("filters, sorts and pages, clamping an out-of-range page", () => {
    const r = queryRows(PEOPLE_COLUMNS, PEOPLE, {
      sort: { key: "balance", dir: "asc" },
      pageIndex: 9,
      pageSize: 2,
    });
    expect(r.total).toBe(5);
    expect(r.pageCount).toBe(3);
    expect(r.pageIndex).toBe(2);
    expect(ids(r.rows)).toEqual(["P-004"]);
  });
});

describe("parseSort", () => {
  it("accepts known keys and falls back otherwise", () => {
    expect(parseSort(PEOPLE_COLUMNS, { sort: "balance", dir: "desc" })).toEqual({
      key: "balance",
      dir: "desc",
    });
    expect(parseSort(PEOPLE_COLUMNS, { sort: "nope" })).toEqual({ key: "name", dir: "asc" });
    expect(parseSort(PEOPLE_COLUMNS, { sort: "city" })).toEqual({ key: "city", dir: "asc" });
  });
});
