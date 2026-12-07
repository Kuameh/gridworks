import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Keeps names that must never appear in this public repository (clients, products, people) out
// of every tracked file and path, without writing the names down here. The list comes from the
// GRIDWORKS_PRIVATE_NAMES environment variable, comma-separated (CI reads it from a secret).
// Unset, the guard skips; with GRIDWORKS_REQUIRE_PRIVATE_NAMES=1 (the release workflow) an unset
// list fails instead. A hit reports the file, the line and the name's position in the list, never
// the name itself, so logs stay clean.
const root = resolve(import.meta.dirname, "..");
const decoder = new TextDecoder("utf-8", { fatal: true });

const names = (process.env.GRIDWORKS_PRIVATE_NAMES ?? "")
  .split(",")
  .map((n) => n.trim().toLowerCase())
  .filter(Boolean);
const required = process.env.GRIDWORKS_REQUIRE_PRIVATE_NAMES === "1";

/** Words of a line: split on anything that isn't a letter or digit, and on camelCase humps. */
const tokens = (line: string) =>
  line
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * Line numbers and list positions of every hit. A name of five or more letters matches anywhere,
 * even inside a longer word ("acmecorp" in "acmecorpGh"). A shorter one (three-letter acronyms)
 * only matches as whole words, so it doesn't fire inside ordinary words. A name with spaces
 * matches those words in a row, or run together.
 */
export function scan(text: string, list: readonly string[]): string[] {
  const hits: string[] = [];
  const lines = text.split(/\r\n|\n|\r/);
  lines.forEach((line, i) => {
    const words = tokens(line);
    const joined = words.join(" ");
    const squashed = words.join("");
    list.forEach((name, n) => {
      const parts = tokens(name);
      const phrase = parts.join(" ");
      const glued = parts.join("");
      const hit =
        glued.length >= 5
          ? squashed.includes(glued)
          : parts.length > 1
            ? ` ${joined} `.includes(` ${phrase} `)
            : words.includes(glued);
      if (hit) hits.push(`line ${i + 1}: private name #${n + 1}`);
    });
  });
  return hits;
}

function readText(path: string): string | undefined {
  try {
    return decoder.decode(readFileSync(path));
  } catch {
    // Binary files (images, fonts) aren't text: skip them.
    return undefined;
  }
}

it("the scanner finds names as words, inside longer words and across punctuation", () => {
  const list = ["zzqcorp", "zq", "acme widgets"];
  expect(scan("made by ZzqCorpGh\nfine", list)).toEqual(["line 1: private name #1"]);
  expect(scan("the zq team", list)).toEqual(["line 1: private name #2"]);
  expect(scan("zqx is a different word", list)).toEqual([]);
  expect(scan("@acme-widgets/ui", list)).toEqual(["line 1: private name #3"]);
  expect(scan("AcmeWidgets", list)).toEqual(["line 1: private name #3"]);
});

if (!names.length && required) {
  it("has a private-name list (GRIDWORKS_REQUIRE_PRIVATE_NAMES=1)", () => {
    expect.fail(
      "GRIDWORKS_PRIVATE_NAMES is empty. Set it to the comma-separated names to keep out of the repo.",
    );
  });
}

describe.skipIf(!names.length)("private-name guard", () => {
  it("finds no private name in any tracked file or path", () => {
    const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: root,
      encoding: "utf8",
    })
      .split("\0")
      .filter(Boolean);
    const hits: string[] = [];
    for (const file of files) {
      for (const hit of scan(file, names)) hits.push(`${file} (path) ${hit}`);
      const text = readText(resolve(root, file));
      if (text === undefined) continue;
      for (const hit of scan(text, names)) hits.push(`${file} ${hit}`);
    }
    expect(hits).toEqual([]);
  });
});
