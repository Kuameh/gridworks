import { describe, expect, it } from "vitest";
import { csvCell, looksLikeFormula, parseCsv, toCsv } from "../src";

describe("csvCell", () => {
  it("quotes cells with delimiters, quotes, line breaks and edge spaces", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect(csvCell("cr\rhere")).toBe('"cr\rhere"');
    expect(csvCell(" padded ")).toBe('" padded "');
    expect(csvCell("a;b", { delimiter: ";" })).toBe('"a;b"');
  });

  it("writes blanks, numbers and dates plainly", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(-12.5)).toBe("-12.5");
    expect(csvCell(Number.NaN)).toBe("");
    expect(csvCell(new Date("2026-03-31T10:00:00Z"))).toBe("2026-03-31T10:00:00.000Z");
  });

  it.each([
    ["=1+1", "'=1+1"],
    ['=HYPERLINK("http://example.com","x")', `"'=HYPERLINK(""http://example.com"",""x"")"`],
    ["+SUM(A1:A2)", "'+SUM(A1:A2)"],
    ["-2+3", "'-2+3"],
    ["@cmd", "'@cmd"],
    ["\tleading tab", "'\tleading tab"],
    ["\rleading cr", '"\'\rleading cr"'],
  ])("escapes formula-looking text %j", (input, expected) => {
    expect(csvCell(input)).toBe(expected);
  });

  it("leaves text that is wholly a number alone", () => {
    expect(looksLikeFormula("-12.5")).toBe(false);
    expect(looksLikeFormula("+233241234567")).toBe(false);
    expect(csvCell("+233241234567")).toBe("+233241234567");
    expect(csvCell("+233 24 123 4567")).toBe("'+233 24 123 4567");
  });

  it("can turn escaping off", () => {
    expect(csvCell("=1+1", { escapeFormulas: false })).toBe("=1+1");
  });
});

describe("toCsv", () => {
  it("writes RFC 4180 lines with CRLF and an optional BOM", () => {
    const text = toCsv({
      headers: ["Name", "Note"],
      rows: [
        ["Ama", "a,b"],
        ["Kofi", null],
      ],
    });
    expect(text).toBe('Name,Note\r\nAma,"a,b"\r\nKofi,\r\n');
    expect(toCsv({ headers: ["A"], rows: [] }, { bom: true }).charCodeAt(0)).toBe(0xfeff);
    expect(toCsv({ headers: ["A"], rows: [["x"]] }, { newline: "\n" })).toBe("A\nx\n");
  });
});

describe("parseCsv", () => {
  it("reads quoted cells, doubled quotes and line breaks inside quotes", () => {
    expect(parseCsv('a,b\r\n"x,1","say ""hi"""\r\n"two\nlines",z')).toEqual([
      ["a", "b"],
      ["x,1", 'say "hi"'],
      ["two\nlines", "z"],
    ]);
  });

  it("strips a BOM, skips empty lines, keeps blank cells and handles no final newline", () => {
    expect(parseCsv("﻿a,b\n\n1,\n,2")).toEqual([
      ["a", "b"],
      ["1", ""],
      ["", "2"],
    ]);
  });

  it("detects semicolon and tab delimiters from the header line", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("round-trips what toCsv writes", () => {
    const rows = [
      ["Ama Mensah", 'He said "yes"', "multi\nline", "", "a,b"],
      ["Kofi", "x", "y", "z", "w"],
    ];
    const text = toCsv({ headers: ["a", "b", "c", "d", "e"], rows }, { escapeFormulas: false });
    expect(parseCsv(text)).toEqual([["a", "b", "c", "d", "e"], ...rows]);
  });
});
