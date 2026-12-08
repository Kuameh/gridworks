import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The workspace resolves packages to their source through the "@kuameh/source" export condition.
// `src/` isn't published, so the published manifest (pnpm applies `publishConfig.exports` when it
// packs) must carry the same exports without that condition, and every entry needs a `default`
// so tools that don't set `import` (some bundlers, `require(esm)`) still resolve it.
const root = resolve(import.meta.dirname, "..");
const SOURCE = "@kuameh/source";

type Exports = Record<string, string | Record<string, string>>;
type Manifest = { name: string; private?: boolean; exports: Exports; publishConfig?: { exports?: Exports } };

const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as Manifest;
const withoutSource = (exports: Exports): Exports =>
  Object.fromEntries(
    Object.entries(exports).map(([path, target]) => [
      path,
      typeof target === "string"
        ? target
        : Object.fromEntries(Object.entries(target).filter(([condition]) => condition !== SOURCE)),
    ]),
  );

const manifests = [
  ...readdirSync(resolve(root, "packages")).map((dir) => ({
    file: `packages/${dir}/package.json`,
    pkg: read(resolve(root, "packages", dir, "package.json")),
  })),
  {
    file: "templates/component/package.json.tpl",
    pkg: read(resolve(root, "templates/component/package.json.tpl")),
  },
].filter(({ pkg }) => !pkg.private);

describe.each(manifests)("$file", ({ pkg }) => {
  it("publishes the workspace exports without the source condition", () => {
    expect(pkg.publishConfig?.exports).toEqual(withoutSource(pkg.exports));
    expect(JSON.stringify(pkg.publishConfig?.exports)).not.toContain(SOURCE);
  });

  it("gives every conditional export a default", () => {
    for (const target of Object.values(pkg.exports)) {
      if (typeof target === "string") continue;
      expect(target.default).toBe(target.import);
      // `default` must come last: Node and bundlers take the first matching condition.
      expect(Object.keys(target).at(-1)).toBe("default");
    }
  });
});
