/**
 * Invented sample data for the docs: people, orders and invoices from a seeded generator, so every
 * visit (and every screenshot) shows the same rows.
 */
import {
  defineColumns,
  defineSchema,
  type Query,
  queryRows,
  type SortSpec,
  templatePreset,
} from "@kuameh/gridworks-core";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)] as T;

const FIRST = [
  "Ama",
  "Kofi",
  "Efua",
  "Yaw",
  "Akosua",
  "Kwame",
  "Abena",
  "Kojo",
  "Adwoa",
  "Kwabena",
  "Esi",
  "Kwesi",
  "Afua",
  "Fiifi",
  "Araba",
  "Selorm",
  "Dzifa",
  "Mawuli",
  "Naa",
  "Nii",
];
const LAST = [
  "Mensah",
  "Boateng",
  "Asante",
  "Owusu",
  "Darko",
  "Agyeman",
  "Ofori",
  "Antwi",
  "Appiah",
  "Addo",
  "Quaye",
  "Tetteh",
  "Amoah",
  "Nkrumah",
  "Badu",
  "Sarpong",
  "Danso",
  "Kyei",
];
const CITIES = [
  "Accra",
  "Kumasi",
  "Takoradi",
  "Tamale",
  "Cape Coast",
  "Ho",
  "Koforidua",
  "Sunyani",
  "Tema",
  "Bolgatanga",
];
const PREFIXES = ["024", "054", "055", "020", "050", "027", "026", "057"];
const PRODUCTS = [
  "Solar lantern",
  "Rice, 25 kg",
  "School bag",
  "Phone charger",
  "Cooking oil, 5 L",
  "Water filter",
  "Kente scarf",
  "Desk lamp",
];
export const ORDER_STATUSES = ["Paid", "Pending", "Shipped", "Refunded", "Cancelled"] as const;
export const INVOICE_STATUSES = ["Draft", "Sent", "Paid", "Overdue"] as const;

export type Person = {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  joined: string;
  orders: number;
  spent: number;
  active: boolean;
};

export type Order = {
  id: string;
  customer: string;
  phone: string;
  city: string;
  product: string;
  quantity: number;
  total: number;
  placed: string;
  status: (typeof ORDER_STATUSES)[number];
};

export type Invoice = {
  number: string;
  customer: string;
  issued: string;
  due: string;
  amount: number;
  status: (typeof INVOICE_STATUSES)[number];
};

const day = (r: () => number, from: number, span: number) =>
  new Date(Date.UTC(2026, 0, 1) + Math.floor(r() * span + from) * 86_400_000).toISOString().slice(0, 10);

export function makePeople(n: number, seed = 7): Person[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const first = pick(r, FIRST);
    const last = pick(r, LAST);
    const orders = Math.floor(r() * 40);
    return {
      id: `C-${String(i + 1).padStart(5, "0")}`,
      name: `${first} ${last}`,
      phone: `${pick(r, PREFIXES)}${String(Math.floor(r() * 10_000_000)).padStart(7, "0")}`,
      email: `${first}.${last}${i}@example.com`.toLowerCase(),
      city: pick(r, CITIES),
      joined: day(r, -900, 1200),
      orders,
      spent: Math.round(orders * (20 + r() * 400) * 100) / 100,
      active: r() > 0.2,
    };
  });
}

export function makeOrders(n: number, seed = 11): Order[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const quantity = 1 + Math.floor(r() * 6);
    return {
      id: `ORD-${String(100_000 + i)}`,
      customer: `${pick(r, FIRST)} ${pick(r, LAST)}`,
      phone: `+233${pick(r, PREFIXES).slice(1)}${String(Math.floor(r() * 10_000_000)).padStart(7, "0")}`,
      city: pick(r, CITIES),
      product: pick(r, PRODUCTS),
      quantity,
      total: Math.round(quantity * (15 + r() * 600) * 100) / 100,
      placed: day(r, 0, 340),
      status: pick(r, ORDER_STATUSES),
    };
  });
}

export function makeInvoices(n: number, seed = 3): Invoice[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const issued = day(r, 0, 320);
    return {
      number: `INV-2026-${String(i + 1).padStart(4, "0")}`,
      customer: `${pick(r, FIRST)} ${pick(r, LAST)}`,
      issued,
      due: new Date(Date.parse(issued) + 30 * 86_400_000).toISOString().slice(0, 10),
      amount: Math.round((50 + r() * 9000) * 100) / 100,
      status: pick(r, INVOICE_STATUSES),
    };
  });
}

export const cedis = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Registries: one column list each, for the table, the menus and the files ──

/** What the people importer reads. The "Import template" export writes exactly these columns. */
export const PEOPLE_IMPORT = defineSchema([
  { key: "name", header: "Full name", required: true, aliases: ["Name"] },
  { key: "phone", header: "Phone", type: "id", required: true, aliases: ["Mobile", "Phone number"] },
  { key: "email", header: "Email", type: "email" },
  { key: "city", header: "City", oneOf: CITIES },
]);

export const PEOPLE = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [
    { key: "id", label: "Customer", type: "id", value: (p) => p.id },
    { key: "name", label: "Name", header: "Full name", value: (p) => p.name },
    { key: "phone", label: "Phone", type: "id", value: (p) => p.phone, sensitive: true, group: "Contact" },
    { key: "email", label: "Email", value: (p) => p.email, sensitive: true, group: "Contact" },
    { key: "city", label: "City", value: (p) => p.city, group: "Contact" },
    { key: "joined", label: "Joined", type: "date", value: (p) => p.joined, group: "Activity" },
    { key: "orders", label: "Orders", type: "number", value: (p) => p.orders, group: "Activity" },
    { key: "spent", label: "Spent", type: "money", value: (p) => p.spent, group: "Activity" },
    {
      key: "active",
      label: "Active",
      type: "boolean",
      value: (p) => p.active,
      hidden: true,
      group: "Activity",
    },
  ],
  presets: [
    { id: "everything", label: "Everything", description: "Every column", columns: "all" },
    templatePreset(PEOPLE_IMPORT, {
      id: "import-template",
      description: "The importer's columns, to fill in and upload",
    }),
  ],
  defaultSort: { key: "name", dir: "asc" },
});

export const ORDERS = defineColumns<Order>({
  id: "orders",
  noun: ["order", "orders"],
  columns: [
    { key: "id", label: "Order", type: "id", value: (o) => o.id },
    { key: "customer", label: "Customer", value: (o) => o.customer },
    { key: "phone", label: "Phone", type: "id", value: (o) => o.phone, sensitive: true, hidden: true },
    { key: "city", label: "City", value: (o) => o.city },
    { key: "product", label: "Product", value: (o) => o.product },
    { key: "quantity", label: "Qty", type: "number", value: (o) => o.quantity },
    { key: "total", label: "Total", type: "money", value: (o) => o.total },
    { key: "placed", label: "Placed", type: "date", value: (o) => o.placed },
    { key: "status", label: "Status", value: (o) => o.status },
  ],
  presets: [
    { id: "everything", label: "Everything", description: "Every column", columns: "all" },
    {
      id: "refunds",
      label: "Refunds",
      description: "Refunded orders, newest first",
      columns: ["id", "customer", "phone", "total", "placed"],
      query: { filters: [{ key: "status", value: "Refunded" }] },
      sort: { key: "placed", dir: "desc" },
    },
  ],
  defaultSort: { key: "placed", dir: "desc" },
});

export const INVOICES = defineColumns<Invoice>({
  id: "invoices",
  noun: ["invoice", "invoices"],
  columns: [
    { key: "number", label: "Invoice", type: "id", value: (i) => i.number },
    { key: "customer", label: "Customer", value: (i) => i.customer },
    { key: "issued", label: "Issued", type: "date", value: (i) => i.issued },
    { key: "due", label: "Due", type: "date", value: (i) => i.due },
    { key: "amount", label: "Amount", type: "money", value: (i) => i.amount },
    { key: "status", label: "Status", value: (i) => i.status },
  ],
  defaultSort: { key: "issued", dir: "desc" },
});

/**
 * A pretend server for the server-mode demo: it filters, sorts and pages 5,000 orders with core's
 * `queryRows`, after a delay, and fails on request so the error state can be seen.
 */
const SERVER_ORDERS = makeOrders(5000, 21);
export async function fakeOrdersApi(
  request: { search?: string; status?: string; sort: SortSpec[]; pageIndex: number; pageSize: number },
  options: { fail?: boolean; signal?: AbortSignal } = {},
) {
  await new Promise((resolve, reject) => {
    const t = setTimeout(resolve, 450);
    options.signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
  if (options.fail)
    throw Object.assign(new Error("The orders service didn't answer in time."), {
      details: { status: 504, endpoint: "GET /orders", tryAgain: "in a few seconds" },
    });
  const query: Query = {
    ...(request.search && { search: request.search }),
    ...(request.status && { filters: [{ key: "status", value: request.status }] }),
  };
  return queryRows(ORDERS, SERVER_ORDERS, {
    ...query,
    sort: request.sort,
    pageIndex: request.pageIndex,
    pageSize: request.pageSize,
  });
}
