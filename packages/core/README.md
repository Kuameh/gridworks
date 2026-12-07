# @kuameh/gridworks-core

The table logic behind [Gridworks](https://github.com/Kuameh/gridworks), with no React: column registries, presets and import schemas, sorting and filtering, CSV and Excel export, and a checked CSV/Excel upload reader. Runs in browsers, Node, workers and edge runtimes.

```sh
pnpm add @kuameh/gridworks-core
```

(Published to GitHub Packages: add `@kuameh:registry=https://npm.pkg.github.com` to your `.npmrc`.)

## Entries

| Import                          | What's in it                                                                                                                                                                        | Dependencies                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `@kuameh/gridworks-core`        | `defineColumns`, `columnMeta`, `templatePreset`, `defineSchema`, `sortRows`, `matchRows`, `queryRows`, `parseSort`, `toCsv`, `parseCsv`, `runExport`, `errorText`, `GridworksError` | none (the Excel writer loads on demand) |
| `@kuameh/gridworks-core/xlsx`   | `toXlsx`                                                                                                                                                                            | write-excel-file                        |
| `@kuameh/gridworks-core/upload` | `readUpload`                                                                                                                                                                        | read-excel-file, fflate                 |

## Example

```ts
import { defineColumns, defineSchema, runExport, templatePreset } from "@kuameh/gridworks-core";
import { readUpload } from "@kuameh/gridworks-core/upload";

const PEOPLE_IMPORT = defineSchema([
  { key: "name", header: "Full name", required: true },
  { key: "phone", header: "Phone", type: "id", required: true },
]);

const PEOPLE = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [
    { key: "name", label: "Name", header: "Full name", value: (p) => p.name },
    { key: "phone", label: "Phone", type: "id", value: (p) => p.phone, sensitive: true },
  ],
  presets: [templatePreset(PEOPLE_IMPORT, { id: "import-template" })],
});

const file = await runExport({ columns: PEOPLE, rows: people, preset: "import-template", format: "xlsx" });
const back = await readUpload({ name: file.fileName, data: file.body }, { schema: PEOPLE_IMPORT });
// back.valid: [{ name, phone }, …]; back.issues: [] — the template reads straight back in.
```

Docs: https://kuameh.github.io/gridworks/
