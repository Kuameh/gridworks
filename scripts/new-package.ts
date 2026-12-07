/**
 * `pnpm new <name>`: scaffolds packages/<name> as @kuameh/gridworks-<name> from templates/component,
 * plus a docs page stub and a changeset for its first release.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const name = process.argv[2]?.trim().toLowerCase();

if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
  console.error("Usage: pnpm new <name>   (lower case letters, digits and dashes, starting with a letter)");
  process.exit(1);
}
const dest = join(root, "packages", name);
if (existsSync(dest)) {
  console.error(`packages/${name} already exists. Pick another name.`);
  process.exit(1);
}

const Name = name.replace(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase());
const Title = name.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const fill = (text: string) =>
  text.replaceAll("__name__", name).replaceAll("__Name__", Name).replaceAll("__Title__", Title);

const templates = join(root, "templates", "component");
const written: string[] = [];
function write(to: string, text: string) {
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, fill(text));
  written.push(relative(root, to));
}

/** Every template except the two that go outside the package. */
function copy(dir: string) {
  for (const entry of readdirSync(dir)) {
    const from = join(dir, entry);
    if (statSync(from).isDirectory()) copy(from);
    else if (entry.endsWith(".tpl") && !["docs-page.tsx.tpl", "changeset.md.tpl"].includes(entry)) {
      const to = join(dest, relative(templates, from)).replace(/\.tpl$/, "");
      write(to, readFileSync(from, "utf8"));
    }
  }
}

copy(templates);
write(join(dest, "LICENSE"), readFileSync(join(root, "LICENSE"), "utf8"));
write(
  join(root, "apps", "docs", "src", "pages", `${name}.tsx`),
  readFileSync(join(templates, "docs-page.tsx.tpl"), "utf8"),
);
write(join(root, ".changeset", `new-${name}.md`), readFileSync(join(templates, "changeset.md.tpl"), "utf8"));

console.log(`Created @kuameh/gridworks-${name}:\n${written.map((f) => `  ${f}`).join("\n")}

Next:
  1. pnpm install                      (links the new package)
  2. Add "@kuameh/gridworks-${name}": "workspace:*" to apps/docs/package.json, and its src
     to the aliases in apps/docs/vite.config.ts and the paths in apps/docs/tsconfig.json
  3. Add ${Name}Page to the ROUTES list in apps/docs/src/App.tsx
  4. pnpm test && pnpm build`);
