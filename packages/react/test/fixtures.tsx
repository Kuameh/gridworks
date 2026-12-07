import type { TableColumn } from "../src";

export type Order = {
  id: string;
  customer: string;
  city: string;
  total: number;
  placed: string;
  status: string;
};

const NAMES = [
  "Ama Mensah",
  "Kofi Boateng",
  "Efua Asante",
  "Yaw Owusu",
  "Akosua Darko",
  "Kwame Agyeman",
  "Abena Ofori",
  "Kojo Antwi",
];
const CITIES = ["Accra", "Kumasi", "Takoradi", "Tamale", "Ho", "Cape Coast"];
const STATUSES = ["Paid", "Pending", "Refunded"];

export function makeOrders(n: number): Order[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `ORD-${String(i + 1).padStart(5, "0")}`,
    customer: NAMES[i % NAMES.length] as string,
    city: CITIES[i % CITIES.length] as string,
    total: ((i * 7919) % 10000) / 10,
    placed: new Date(Date.UTC(2026, 0, 1 + (i % 300))).toISOString().slice(0, 10),
    status: STATUSES[i % STATUSES.length] as string,
  }));
}

export const ORDER_COLUMNS: TableColumn<Order>[] = [
  { id: "id", header: "Order", type: "id", value: (o) => o.id, card: "meta" },
  { id: "customer", header: "Customer", value: (o) => o.customer, card: "title", grow: true },
  { id: "city", header: "City", value: (o) => o.city },
  {
    id: "total",
    header: "Total",
    type: "money",
    value: (o) => o.total,
    cell: (o) => `GH₵ ${o.total.toFixed(2)}`,
  },
  { id: "placed", header: "Placed", type: "date", value: (o) => o.placed },
  { id: "status", header: "Status", value: (o) => o.status, card: "badge" },
];

export const getId = (o: Order) => o.id;
