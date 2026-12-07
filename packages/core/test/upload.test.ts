import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { runExport } from "../src";
import { assertUnpacksSmall, readUpload } from "../src/upload";
import { toXlsx } from "../src/xlsx";
import { PEOPLE, PEOPLE_COLUMNS, PEOPLE_IMPORT } from "./fixtures";

describe("xlsx round trip", () => {
  it("writes a workbook that reads back with the same text, leading zeros kept", async () => {
    const bytes = await toXlsx(
      {
        columns: [
          { key: "phone", header: "Phone", type: "id" },
          { key: "name", header: "Name", type: "text" },
          { key: "n", header: "Amount", type: "money" },
          { key: "f", header: "Formula", type: "text" },
        ],
        rows: [
          ["0241234567", "Ama Mensah", 1200.5, "=1+1"],
          ["", "Kofi Boateng", 80, null],
        ],
      },
      { sheetName: "People" },
    );
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const r = await readUpload(bytes);
    expect(r.format).toBe("xlsx");
    expect(r.headers).toEqual(["Phone", "Name", "Amount", "Formula"]);
    expect(r.records.map((x) => x.data)).toEqual([
      { Phone: "0241234567", Name: "Ama Mensah", Amount: "1200.5", Formula: "=1+1" },
      { Phone: "", Name: "Kofi Boateng", Amount: "80", Formula: "" },
    ]);
  });

  it("exports the import template and reads it straight back with the same schema", async () => {
    const file = await runExport({
      columns: PEOPLE_COLUMNS,
      rows: PEOPLE,
      preset: "import-template",
      format: "xlsx",
    });
    expect(file.fileName).toMatch(/^people-import-template-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const r = await readUpload({ name: file.fileName, data: file.body }, { schema: PEOPLE_IMPORT });
    expect(r.headers).toEqual(["Full name", "Phone", "Email", "City", "Note"]);
    expect(r.issues).toEqual([]);
    expect(r.valid).toHaveLength(5);
    expect(r.valid.find((v) => v.name === "Ama Mensah")).toEqual({
      name: "Ama Mensah",
      phone: "0241234567",
      email: "ama@example.com",
      city: "Accra",
      note: null,
    });
  });

  it("does the same round trip as CSV", async () => {
    const file = await runExport({
      columns: PEOPLE_COLUMNS,
      rows: PEOPLE,
      preset: "import-template",
      csv: { bom: true },
    });
    const r = await readUpload(file.toBlob(), { schema: PEOPLE_IMPORT });
    expect(r.format).toBe("csv");
    expect(r.issues).toEqual([]);
    expect(r.valid.map((v) => v.phone)).toContain("0209876543");
  });
});

describe("header mapping and validation", () => {
  it("maps headers by header, key or alias, ignoring case and punctuation, and ignores unknown columns", async () => {
    const csv = "NAME,mobile,E-mail,Favourite colour\nAma Mensah,0241234567,ama@example.com,blue\n";
    const r = await readUpload(csv, { schema: PEOPLE_IMPORT });
    expect(r.unknownHeaders).toEqual(["Favourite colour"]);
    expect(r.valid[0]).toMatchObject({ name: "Ama Mensah", phone: "0241234567", email: "ama@example.com" });
  });

  it("reports every bad cell with its spreadsheet row and the file's header", async () => {
    const csv = [
      "Full name,Phone,Email,City",
      "Ama Mensah,0241234567,ama@example.com,accra",
      ",0209876543,not-an-email,Lagos",
      "Yaw Owusu,,yaw@example.com,",
    ].join("\n");
    const r = await readUpload(csv, { schema: PEOPLE_IMPORT });
    expect(r.valid).toEqual([
      { name: "Ama Mensah", phone: "0241234567", email: "ama@example.com", city: "Accra", note: null },
    ]);
    expect(r.issues.map((i) => [i.row, i.column, i.field])).toEqual([
      [3, "Full name", "name"],
      [3, "Email", "email"],
      [3, "City", "city"],
      [4, "Phone", "phone"],
    ]);
    expect(r.issues[0]?.message).toBe("Full name is blank. Every row needs one.");
    expect(r.issues[2]?.message).toMatch(/^City must be one of: Accra, Kumasi/);
  });

  it("parses typed fields and runs custom checks", async () => {
    const { defineSchema } = await import("../src");
    const schema = defineSchema([
      { key: "qty", header: "Qty", type: "integer" },
      { key: "amount", header: "Amount", type: "money" },
      { key: "due", header: "Due", type: "date" },
      { key: "paid", header: "Paid", type: "boolean" },
      {
        key: "ref",
        header: "Ref",
        validate: (v) =>
          typeof v === "string" && !v.startsWith("INV-") ? "Ref must start with INV-." : undefined,
      },
    ]);
    const r = await readUpload(
      'Qty,Amount,Due,Paid,Ref\n3,"1,250.50",2026-03-31,yes,INV-1\n2.5,abc,31/03/2026,maybe,X-9\n',
      { schema },
    );
    expect(r.records[0]?.data).toEqual({
      qty: 3,
      amount: 1250.5,
      due: "2026-03-31",
      paid: true,
      ref: "INV-1",
    });
    expect(r.records[1]?.issues.map((i) => i.field)).toEqual(["qty", "amount", "due", "paid", "ref"]);
  });

  it("throws missing_headers naming every missing required column", async () => {
    await expect(readUpload("Email\nama@example.com\n", { schema: PEOPLE_IMPORT })).rejects.toMatchObject({
      code: "missing_headers",
      message:
        "The file has no Full name and Phone columns. Add them as the first row's headers and upload it again.",
      details: { missing: ["Full name", "Phone"], found: ["Email"] },
    });
  });

  it("keeps blank rows in the middle (row numbers stay the sheet's) and drops them at the end", async () => {
    const r = await readUpload("a,b\n1,2\n,\n3,4\n,\n,\n");
    expect(r.records.map((x) => x.row)).toEqual([2, 3, 4]);
  });
});

describe("limits", () => {
  it("rejects a small zip that unpacks past the limit (zip bomb)", () => {
    // 30 MB of zeros compresses to a few KB.
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(30 * 1024 * 1024) }, { level: 9 });
    expect(bomb.length).toBeLessThan(100 * 1024);
    expect(() => assertUnpacksSmall(bomb)).toThrowError(
      expect.objectContaining({ code: "unpacked_too_large" }),
    );
  });

  it("rejects the zip bomb through readUpload before the Excel reader sees it", async () => {
    const bomb = zipSync({ "a.xml": new Uint8Array(4 * 1024 * 1024) }, { level: 9 });
    await expect(readUpload(bomb, { maxUnpackedBytes: 1024 * 1024 })).rejects.toMatchObject({
      code: "unpacked_too_large",
      details: { limit: 1024 * 1024 },
    });
  });

  it("rejects a zip with too many entries", () => {
    const files = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`f${i}.xml`, new Uint8Array(1)]));
    expect(() => assertUnpacksSmall(zipSync(files), { maxEntries: 10 })).toThrowError(
      expect.objectContaining({ code: "too_many_entries" }),
    );
  });

  it("rejects files over maxBytes, too many rows, old .xls and garbage", async () => {
    await expect(readUpload("a\n1\n", { maxBytes: 2 })).rejects.toMatchObject({ code: "file_too_large" });
    await expect(readUpload("a\n1\n2\n3\n", { maxRows: 2 })).rejects.toMatchObject({
      code: "too_many_rows",
      details: { rows: 3, limit: 2 },
    });
    await expect(readUpload(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).rejects.toMatchObject({
      code: "unsupported_file",
      details: { format: "xls" },
    });
    await expect(readUpload({ name: "x.xlsx", data: new Uint8Array([1, 2, 3, 4]) })).rejects.toMatchObject({
      code: "unreadable_file",
    });
    await expect(readUpload(zipSync({ "hello.txt": new TextEncoder().encode("hi") }))).rejects.toMatchObject({
      code: "unreadable_file",
    });
    await expect(readUpload(new Uint8Array([0xff, 0xfe, 0xfd]))).rejects.toMatchObject({
      code: "unreadable_file",
      details: { reason: "encoding" },
    });
    await expect(readUpload("")).rejects.toMatchObject({ code: "empty_file" });
  });
});
