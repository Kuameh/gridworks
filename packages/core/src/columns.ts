/**
 * Column registries: one list of columns per table, read by everything that shows or writes the
 * table. The UI reads keys, labels, types and sortability (through `columnMeta`, which drops the
 * getters so it can be sent to a browser as JSON). Exports and in-memory sorting and filtering read
 * the `value` getters. Because both sides read the same list, the column picker, the export file
 * and the server can't disagree about what a column is called or holds.
 *
 * Pure and dependency-free: safe to import in a browser.
 */
import { GridworksError } from "./errors";
import type { Query } from "./filter";
import type { FieldType, UploadSchema } from "./schema";
import type { SortSpec } from "./sort";

/**
 * `id` is text that must stay text (references, phone and account numbers, anything with leading
 * zeros). `number` and `money` are numeric; `date` takes a `Date`, a timestamp or an ISO string.
 */
export type ColumnType = "text" | "number" | "money" | "date" | "id" | "boolean";

export type ColumnDef<Row> = {
  /** The id everywhere: the table column, the URL's `sort=`, the export's column list. */
  key: string;
  /** What the table header and the column picker say. */
  label: string;
  /** The export file's header cell. Default: `label`. */
  header?: string;
  /** Default `text`. */
  type?: ColumnType;
  /** Reads the cell from a row. Exports, `sortRows` and `matchRows` call it; the UI renders its own cell. */
  value: (row: Row) => unknown;
  /** Left out of a fresh table view and of an export with no columns chosen. */
  hidden?: boolean;
  /** Personal data: the export column picker marks it so nobody exports it by accident. */
  sensitive?: boolean;
  /** Default true. */
  sortable?: boolean;
  /** The field a server sorts on, when it isn't `key` (a database path, say). */
  sortField?: string;
  /** Whether the free-text search reads this column. Default: true for `text` and `id` columns. */
  searchable?: boolean;
  /** The export picker's group heading. */
  group?: string;
  description?: string;
};

/** A preset's column: a registry key, or a key with the header, type or value the preset needs instead. */
export type PresetColumn<Row> =
  | string
  | { key: string; header?: string; type?: ColumnType; value?: (row: Row) => unknown };

export type Preset<Row> = {
  id: string;
  label: string;
  description?: string;
  /** `all`: every column. `default`: every column that isn't `hidden`. Or a list, in file order. */
  columns: "all" | "default" | readonly PresetColumn<Row>[];
  /** Filters the preset always applies, on top of (and winning over) the page's. */
  query?: Query;
  /** Rows in this order instead of the caller's. */
  sort?: SortSpec;
  /** File name stem ("import-template"). Default: the registry's `fileName`. */
  fileName?: string;
  /** false keeps it out of export menus (server-only files). Default true. */
  menu?: boolean;
  /**
   * The import schema this preset writes, when it is a template (see `templatePreset`). A file
   * exported with it can be filled in and uploaded straight back.
   */
  template?: UploadSchema;
};

export type ColumnRegistry<Row> = {
  id: string;
  /** Singular and plural, for counts and messages: ["person", "people"]. */
  noun: [string, string];
  /** File name stem when no preset names one. Default: the plural noun. */
  fileName: string;
  columns: readonly ColumnDef<Row>[];
  presets: readonly Preset<Row>[];
  /** The list's own order. */
  defaultSort?: SortSpec;
  /**
   * App-specific filters (`params` from the URL: `?status=paid`). `matchRows` runs it after its own
   * search and column filters, so the screen and an export of the same query hold the same rows.
   */
  match?: (row: Row, params: Readonly<Record<string, string | undefined>>) => boolean;
};

export type ColumnRegistryInput<Row> = Omit<ColumnRegistry<Row>, "fileName" | "presets" | "noun"> & {
  noun?: [string, string];
  fileName?: string;
  presets?: readonly Preset<Row>[];
};

/**
 * Builds a registry and checks it once, at definition time: unique column keys, unique preset ids,
 * and every preset column naming a registry column (template presets may add columns the registry
 * doesn't have; those are blank for people to fill in).
 */
export function defineColumns<Row>(input: ColumnRegistryInput<Row>): ColumnRegistry<Row> {
  const keys = input.columns.map((c) => c.key);
  const dupKeys = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (dupKeys.length)
    throw new GridworksError(
      "invalid_registry",
      `Table "${input.id}" has the column "${dupKeys[0]}" twice.`,
      {
        table: input.id,
        duplicates: [...new Set(dupKeys)],
      },
    );
  const presets = input.presets ?? [];
  const ids = presets.map((p) => p.id);
  const dupIds = ids.filter((k, i) => ids.indexOf(k) !== i);
  if (dupIds.length)
    throw new GridworksError("invalid_registry", `Table "${input.id}" has the preset "${dupIds[0]}" twice.`, {
      table: input.id,
      duplicates: [...new Set(dupIds)],
    });
  for (const p of presets) {
    if (typeof p.columns === "string" || p.template) continue;
    const unknown = p.columns.map(presetKey).filter((k) => !keys.includes(k));
    if (unknown.length)
      throw new GridworksError(
        "invalid_registry",
        `Preset "${p.id}" of table "${input.id}" names columns the table doesn't have: ${unknown.join(", ")}.`,
        { table: input.id, preset: p.id, unknown, allowed: keys },
      );
  }
  if (input.defaultSort && !keys.includes(input.defaultSort.key))
    throw new GridworksError(
      "invalid_registry",
      `Table "${input.id}" sorts by "${input.defaultSort.key}", which isn't a column.`,
      {
        table: input.id,
        allowed: keys,
      },
    );
  const noun = input.noun ?? ["row", "rows"];
  return { ...input, noun, fileName: input.fileName ?? noun[1], presets };
}

export const presetKey = <Row>(c: PresetColumn<Row>) => (typeof c === "string" ? c : c.key);

const FIELD_TO_COLUMN: Record<FieldType, ColumnType> = {
  text: "text",
  id: "id",
  number: "number",
  integer: "number",
  money: "money",
  date: "date",
  boolean: "boolean",
  email: "text",
};

/**
 * A preset that writes exactly an import schema's columns: its headers, in its order. Export it,
 * fill it in, upload it back: `readUpload` with the same schema reads it without any mapping. Give
 * `values` for template columns whose value isn't the registry column of the same key; a template
 * column with neither is left blank for people to fill in.
 */
export function templatePreset<Row, K extends string>(
  schema: UploadSchema<K>,
  options: {
    id?: string;
    label?: string;
    description?: string;
    fileName?: string;
    query?: Query;
    sort?: SortSpec;
    menu?: boolean;
    values?: Partial<Record<K, (row: Row) => unknown>>;
  } = {},
): Preset<Row> {
  return {
    id: options.id ?? "template",
    label: options.label ?? "Import template",
    description:
      options.description ?? "The columns the importer reads, in its order. Fill it in and upload it back.",
    columns: schema.fields.map((f) => ({
      key: f.key,
      header: f.header,
      type: FIELD_TO_COLUMN[f.type ?? "text"],
      ...(options.values?.[f.key] && { value: options.values[f.key] }),
    })),
    ...(options.query && { query: options.query }),
    ...(options.sort && { sort: options.sort }),
    ...(options.fileName && { fileName: options.fileName }),
    ...(options.menu !== undefined && { menu: options.menu }),
    template: schema as UploadSchema,
  };
}

export type ColumnMeta = Omit<ColumnDef<unknown>, "value"> & {
  header: string;
  type: ColumnType;
  sortable: boolean;
};
export type PresetMeta = {
  id: string;
  label: string;
  description?: string;
  query?: Query;
  template: boolean;
};
export type RegistryMeta = {
  id: string;
  noun: [string, string];
  columns: ColumnMeta[];
  presets: PresetMeta[];
  defaultSort?: SortSpec;
};

/** Everything a UI needs, without the getters: plain data, safe to serialise and send to a browser. */
export function columnMeta<Row>(registry: ColumnRegistry<Row>): RegistryMeta {
  return {
    id: registry.id,
    noun: registry.noun,
    columns: registry.columns.map(({ value: _value, ...c }) => ({
      ...c,
      header: c.header ?? c.label,
      type: c.type ?? "text",
      sortable: c.sortable !== false,
    })),
    presets: registry.presets
      .filter((p) => p.menu !== false)
      .map((p) => ({
        id: p.id,
        label: p.label,
        ...(p.description !== undefined && { description: p.description }),
        ...(p.query && { query: p.query }),
        template: !!p.template,
      })),
    ...(registry.defaultSort && { defaultSort: registry.defaultSort }),
  };
}

/** The registry column for a key, or undefined. */
export const columnOf = <Row>(registry: Pick<ColumnRegistry<Row>, "columns">, key: string) =>
  registry.columns.find((c) => c.key === key);
