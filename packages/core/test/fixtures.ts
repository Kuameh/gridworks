import { defineColumns, defineSchema, templatePreset } from "../src";

export type Person = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string;
  joined: string;
  balance: number;
  active: boolean;
};

export const PEOPLE: Person[] = [
  {
    id: "P-001",
    name: "Ama Mensah",
    phone: "0241234567",
    email: "ama@example.com",
    city: "Accra",
    joined: "2024-03-01",
    balance: 1200.5,
    active: true,
  },
  {
    id: "P-002",
    name: "Kofi Boateng",
    phone: "0209876543",
    email: null,
    city: "Kumasi",
    joined: "2023-11-20",
    balance: 80,
    active: false,
  },
  {
    id: "P-003",
    name: "Efua Asante",
    phone: "0554443322",
    email: "efua@example.com",
    city: "Takoradi",
    joined: "2025-01-15",
    balance: 0,
    active: true,
  },
  {
    id: "P-004",
    name: "Yaw Owusu",
    phone: "0271112233",
    email: "yaw@example.com",
    city: "Accra",
    joined: "2022-07-04",
    balance: 15000,
    active: true,
  },
  {
    id: "P-005",
    name: "Akosua Darko",
    phone: "0263334455",
    email: "akosua@example.com",
    city: "Tamale",
    joined: "",
    balance: 310.25,
    active: false,
  },
];

export const PEOPLE_IMPORT = defineSchema([
  { key: "name", header: "Full name", required: true, aliases: ["Name"] },
  { key: "phone", header: "Phone", type: "id", required: true, aliases: ["Mobile"] },
  { key: "email", header: "Email", type: "email" },
  { key: "city", header: "City", oneOf: ["Accra", "Kumasi", "Takoradi", "Tamale", "Cape Coast"] },
  { key: "note", header: "Note" },
]);

export const PEOPLE_COLUMNS = defineColumns<Person>({
  id: "people",
  noun: ["person", "people"],
  columns: [
    { key: "id", label: "ID", type: "id", value: (p) => p.id },
    { key: "name", label: "Name", header: "Full name", value: (p) => p.name },
    { key: "phone", label: "Phone", type: "id", value: (p) => p.phone, sensitive: true },
    { key: "email", label: "Email", value: (p) => p.email, sensitive: true },
    { key: "city", label: "City", value: (p) => p.city },
    { key: "joined", label: "Joined", type: "date", value: (p) => p.joined },
    { key: "balance", label: "Balance", type: "money", value: (p) => p.balance },
    { key: "active", label: "Active", type: "boolean", value: (p) => p.active, hidden: true },
  ],
  presets: [
    { id: "everything", label: "Everything", columns: "all" },
    {
      id: "contacts",
      label: "Contacts",
      columns: ["name", "phone", { key: "email", header: "Email address" }],
    },
    templatePreset(PEOPLE_IMPORT, { id: "import-template" }),
  ],
  defaultSort: { key: "name", dir: "asc" },
  match: (p, params) => !params.city || p.city === params.city,
});
