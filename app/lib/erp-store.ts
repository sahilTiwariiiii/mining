import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CUSTOMERS, SITES, STOCKYARDS } from "@/lib/sag-data";
import { isValidGstin, type GstApi, type GstState } from "@/lib/gst-api";
import { MONTHS } from "@/lib/dates";

export const TODAY = "2026-12-10";

export const TEST_STATUSES = ["Pending Testing", "Testing In Progress", "Testing Completed", "Approved", "Rejected", "On Hold"] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];

const SEED_TEST: TestStatus[] = ["Pending Testing", "Testing Completed", "Approved", "Testing In Progress", "Approved", "On Hold", "Pending Testing"];

export type Payment = { date: string; amount: number; challan: string; ref: string };

export type RoyaltyEntry = {
  id: string;
  siteId: number;
  date: string;
  kind: "Opening" | "Paid";
  qty: number;
  challan: string;
  ref: string;
  document: string;
};

export type ItemKind = "Goods" | "Service";

export type Item = { id: string; name: string; description: string; kind: ItemKind; code: string; gstRate: number };

export type PurchaseOrder = { id: string; poNo: string; date: string; material: string; contractQty: number; rate: number };

export type Party = { id: string; name: string; gstin: string; pan?: string | undefined; address: string; shipToAddress?: string | undefined; pos: PurchaseOrder[] };

export type SiteInfo = { id: number; name: string; place: string; mineral: string };

export type Yard = { name: string; capacity: number; opening: number; siteId?: number | undefined };

export type SiteGst = { gstin: string; address: string };

export type DayEntry = {
  siteId: number;
  date: string;
  material: string;
  produced: number;
  royaltyDue: number;
  royaltyPaid: number;
  testStatus: TestStatus;
  approvedBy?: string | undefined;
  payments: Payment[];
};

export type MovementKind = "customer" | "stockyard" | "own";

export type DispatchRecord = {
  vehicleNo: string;
  lrNo: string;
  biltyNo?: string | undefined;
  etpNo?: string | undefined;
  driver: string;
  date: string;
  slipNo: string;
  gross: number;
  tare: number;
  net: number;
  grn: number;
};

export type NoteKind = "Debit Note" | "Credit Note";

export type AccountingNote = {
  id: string;
  siteId: number;
  kind: NoteKind;
  noteNo: string;
  date: string;
  customer: string;
  invoiceNo?: string | undefined;
  amount: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  reason: string;
};

export type CustomerPayment = {
  id: string;
  date: string;
  siteId: number;
  movementId: string;
  docNo: string;
  customer: string;
  amount: number;
  tds?: number | undefined;
  mode: string;
  ref: string;
};

export type MovementSource = "production" | "stockyard";

export type Movement = {
  id: string;
  date: string;
  kind: MovementKind;
  source?: MovementSource | undefined;
  sourceYard?: string | undefined;
  siteId: number;
  target: string;
  toSiteId?: number | undefined;
  material: string;
  qty: number;
  loss: number;
  deductLoss?: boolean | undefined;
  rate: number;
  taxable: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  docNo: string;
  vehicle?: string | undefined;
  dispatches?: DispatchRecord[] | undefined;
  signature?: string | undefined;
  footnote?: string | undefined;
  details: Record<string, string>;
  status: "Completed" | "In Transit" | "Received";
  gst: Record<GstApi, GstState>;
};

export type MoveInput = {
  kind: MovementKind;
  source?: MovementSource | undefined;
  sourceYard?: string | undefined;
  siteId: number;
  target: string;
  toSiteId?: number | undefined;
  material: string;
  date: string;
  qty: number;
  loss: number;
  deductLoss?: boolean | undefined;
  rate: number;
  gstRate: number;
  docNo: string;
  vehicle?: string | undefined;
  dispatches?: DispatchRecord[] | undefined;
  signature?: string | undefined;
  footnote?: string | undefined;
  details: Record<string, string>;
};

type ErpState = {
  sites: SiteInfo[];
  days: DayEntry[];
  movements: Movement[];
  customerPayments: CustomerPayment[];
  notes: AccountingNote[];
  royaltyEntries: RoyaltyEntry[];
  minStock: Record<number, number>;
  items: Item[];
  parties: Party[];
  yards: Yard[];
  siteGst: Record<number, SiteGst>;
  addSite: (input: { name: string; place: string; mineral: string; gstin?: string; address?: string }) => string | null;
  addItem: (input: Omit<Item, "id">) => string | null;
  addParty: (input: { name: string; gstin: string; pan?: string; address: string; shipToAddress?: string }) => string | null;
  addPurchaseOrder: (input: { partyId: string; poNo: string; date: string; material: string; contractQty: number; rate: number }) => string | null;
  addStockyard: (input: Yard) => string | null;
  updateStockyard: (name: string, patch: { capacity?: number; opening?: number; siteId?: number | undefined }) => string | null;
  resetAllData: () => void;
  setSiteGst: (siteId: number, input: SiteGst) => string | null;
  recordRoyaltyEntry: (input: { siteId: number; kind: RoyaltyEntry["kind"]; date: string; qty: number; challan: string; ref: string; document?: string }) => string | null;
  setMinStock: (siteId: number, qty: number | null) => string | null;
  recordCustomerPayment: (input: { siteId: number; movementId: string; date: string; amount: number; tds?: number; mode: string; ref: string }) => string | null;
  addNote: (input: { siteId: number; kind: NoteKind; noteNo: string; date: string; customer: string; invoiceNo?: string; amount: number; gstRate: number; reason: string }) => string | null;
  addProductionDay: (input: { siteId: number; date: string; material: string; produced: number }) => string | null;
  setTestStatus: (siteId: number, date: string, status: TestStatus, by: string) => string | null;
  createMovement: (input: MoveInput) => string | null;
  receiveTransfer: (id: string) => void;
  setMovementSignature: (id: string, signature: string) => void;
  setGstResult: (id: string, api: GstApi, state: Omit<GstState, "at">) => string | null;
};

const freshGst = (): Record<GstApi, GstState> => ({
  "E-way Bill": { status: "Not Submitted", message: "", at: "" },
  "E-invoice": { status: "Not Submitted", message: "", at: "" },
});

const seedDays = (): DayEntry[] =>
  SITES.flatMap((s) =>
    s.days.map((d, i) => ({
      siteId: s.id,
      date: d.date,
      material: s.mineral,
      produced: d.produced,
      royaltyDue: d.royaltyDue,
      royaltyPaid: d.royaltyPaid,
      testStatus: SEED_TEST[i] ?? "Pending Testing",
      payments: [],
    })),
  );

const seedRoyaltyEntries = (): RoyaltyEntry[] =>
  SITES.map((s) => {
    const mine = seedDays().filter((d) => d.siteId === s.id);
    const paid = mine.reduce((a, d) => a + d.royaltyPaid, 0);
    const produced = mine.reduce((a, d) => a + d.produced, 0);
    return { id: `ROY-OPEN-${s.id}`, siteId: s.id, date: "", kind: "Opening", qty: Math.max(paid, produced), challan: "", ref: "Opening balance", document: "" };
  });

const seedParties = (): Party[] =>
  CUSTOMERS.map((name, i) => ({
    id: `PTY-${i + 1}`,
    name,
    gstin: "",
    address: ["New Delhi", "Jamshedpur, Jharkhand", "Mumbai, Maharashtra", "Ahmedabad, Gujarat"][i] ?? "India",
    pos: [],
  }));

const seedYards = (): Yard[] => STOCKYARDS.map((name) => ({ name, capacity: 0, opening: 0 }));

const seedSites = (): SiteInfo[] => SITES.map(({ id, name, place, mineral }) => ({ id, name, place, mineral }));

const noopStorage = { getItem: () => null, setItem: () => { }, removeItem: () => { } };

export const useErp = create<ErpState>()(
  persist(
    (set, get) => ({
      sites: seedSites(),
      days: [],
      movements: [],
      customerPayments: [],
      notes: [],
      royaltyEntries: [],
      minStock: {},
      items: [],
      parties: seedParties(),
      yards: [],
      siteGst: {},

      resetAllData: () => {
        set({
          sites: seedSites(),
          days: [],
          movements: [],
          customerPayments: [],
          notes: [],
          royaltyEntries: [],
          minStock: {},
          items: [],
          parties: seedParties(),
          yards: [],
          siteGst: {},
        });
      },

      addSite: (input) => {
        const name = input.name.trim();
        const place = input.place.trim();
        const mineral = input.mineral.trim();
        const gstin = (input.gstin ?? "").trim().toUpperCase();
        const address = (input.address ?? "").trim();
        if (!name) return "Enter the mine / location name";
        if (get().sites.some((s) => s.name.toLowerCase() === name.toLowerCase())) return `Mine ${name} already exists`;
        if (!place) return "Enter the mine place / district";
        if (!mineral) return "Enter the primary mineral";
        if (gstin && !isValidGstin(gstin)) return "Enter a valid 15-character GSTIN, or leave it blank";
        const nextId = Math.max(0, ...get().sites.map((s) => s.id)) + 1;
        const nextSiteGst = gstin && address ? { ...get().siteGst, [nextId]: { gstin, address } } : get().siteGst;
        set({
          sites: [...get().sites, { id: nextId, name, place, mineral }],
          siteGst: nextSiteGst,
        });
        return null;
      },

      addItem: (input) => {
        const name = input.name.trim();
        const code = input.code.trim();
        if (!name) return "Enter the item name";
        if (get().items.some((i) => i.name.toLowerCase() === name.toLowerCase())) return `Item ${name} already exists`;
        if (input.kind === "Goods" && !/^\d{4,8}$/.test(code)) return "Enter a valid HSN code (4 to 8 digits) for goods";
        if (input.kind === "Service" && !/^\d{6}$/.test(code)) return "Enter a valid SAC code (6 digits) for services";
        if (!(input.gstRate >= 0 && input.gstRate <= 100)) return "GST rate must be between 0 and 100";
        set({ items: [...get().items, { id: `ITM-${Date.now().toString(36).toUpperCase()}`, name, description: input.description.trim(), kind: input.kind, code, gstRate: input.gstRate }] });
        return null;
      },

      addParty: (input) => {
        const name = input.name.trim();
        const gstin = input.gstin.trim().toUpperCase();
        const pan = (input.pan ?? "").trim().toUpperCase();
        const address = input.address.trim();
        const shipToAddress = (input.shipToAddress ?? "").trim() || address;
        if (!name) return "Enter the party name";
        if (get().parties.some((p) => p.name.toLowerCase() === name.toLowerCase())) return `Party ${name} already exists`;
        if (gstin && !isValidGstin(gstin)) return "Enter a valid 15-character GSTIN, or leave it blank";
        if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) return "Enter a valid 10-character PAN, or leave it blank";
        if (!address) return "Enter the billing address";
        set({
          parties: [
            ...get().parties,
            { id: `PTY-${Date.now().toString(36).toUpperCase()}`, name, gstin, pan: pan || undefined, address, shipToAddress, pos: [] },
          ],
        });
        return null;
      },

      addPurchaseOrder: (input) => {
        const { partyId, poNo: rawPo, date, material, contractQty, rate } = input;
        const poNo = rawPo.trim();
        if (!get().parties.some((p) => p.id === partyId)) return "Select a party";
        if (!poNo) return "Enter the PO number";
        if (get().parties.some((p) => p.pos.some((po) => po.poNo.toLowerCase() === poNo.toLowerCase()))) return `PO ${poNo} already exists`;
        if (!date.trim()) return "Select the PO date";
        if (!material.trim()) return "Select the material";
        if (!(contractQty > 0)) return "Enter the contracted quantity greater than zero";
        if (!(rate > 0)) return "Enter the rate greater than zero";
        const po: PurchaseOrder = { id: `PO-${Date.now().toString(36).toUpperCase()}`, poNo, date, material, contractQty, rate };
        set({ parties: get().parties.map((p) => (p.id === partyId ? { ...p, pos: [...p.pos, po] } : p)) });
        return null;
      },

      addStockyard: (input) => {
        const name = input.name.trim();
        if (!name) return "Enter the stockyard name";
        if (get().yards.some((y) => y.name.toLowerCase() === name.toLowerCase())) return `Stockyard ${name} already exists`;
        if (input.capacity < 0 || input.opening < 0) return "Capacity and opening balance cannot be negative";
        set({ yards: [...get().yards, { name, capacity: input.capacity, opening: input.opening, siteId: input.siteId }] });
        return null;
      },

      updateStockyard: (name, patch) => {
        const yard = get().yards.find((y) => y.name === name);
        if (!yard) return "Stockyard not found";
        const capacity = patch.capacity ?? yard.capacity;
        const opening = patch.opening ?? yard.opening;
        if (capacity < 0 || opening < 0) return "Capacity and opening balance cannot be negative";
        set({
          yards: get().yards.map((y) =>
            y.name === name ? { ...y, capacity, opening, siteId: "siteId" in patch ? patch.siteId : y.siteId } : y,
          ),
        });
        return null;
      },

      setSiteGst: (siteId, input) => {
        const gstin = input.gstin.trim().toUpperCase();
        if (!isValidGstin(gstin)) return "Enter a valid 15-character GSTIN";
        if (!input.address.trim()) return "Enter the GST address";
        set({ siteGst: { ...get().siteGst, [siteId]: { gstin, address: input.address.trim() } } });
        return null;
      },

      setMinStock: (siteId, qty) => {
        if (qty !== null && !(qty > 0)) return "Minimum stock must be greater than zero, or leave it blank";
        const next = { ...get().minStock };
        if (qty === null) delete next[siteId];
        else next[siteId] = qty;
        set({ minStock: next });
        return null;
      },

      recordRoyaltyEntry: (input) => {
        if (!input.date.trim()) return "Select the date";
        if (!(input.qty > 0)) return "Enter a quantity greater than zero";
        if (!input.challan.trim() || !input.ref.trim()) return "Challan number and payment reference are required";
        set({
          royaltyEntries: [
            ...get().royaltyEntries,
            { id: `ROY-${Date.now().toString(36).toUpperCase()}`, siteId: input.siteId, date: input.date, kind: input.kind, qty: input.qty, challan: input.challan.trim(), ref: input.ref.trim(), document: input.document?.trim() ?? "" },
          ],
        });
        return null;
      },

      addNote: (input) => {
        const noteNo = input.noteNo.trim();
        if (!noteNo) return "Enter the note number";
        if (get().notes.some((n) => n.noteNo.toLowerCase() === noteNo.toLowerCase())) return `Note ${noteNo} already exists`;
        if (!input.date.trim()) return "Select the note date";
        if (!input.customer.trim()) return "Select a customer";
        if (!(input.amount > 0)) return "Enter an amount greater than zero";
        if (input.gstRate < 0 || input.gstRate > 100) return "GST rate must be between 0 and 100";
        const gstAmount = (input.amount * input.gstRate) / 100;
        set({
          notes: [
            {
              id: `NT-${Date.now().toString(36).toUpperCase()}`,
              siteId: input.siteId,
              kind: input.kind,
              noteNo,
              date: input.date,
              customer: input.customer,
              invoiceNo: input.invoiceNo?.trim() || undefined,
              amount: input.amount,
              gstRate: input.gstRate,
              gstAmount,
              total: input.amount + gstAmount,
              reason: input.reason.trim(),
            },
            ...get().notes,
          ],
        });
        return null;
      },

      recordCustomerPayment: (input) => {
        const { movements, customerPayments } = get();
        const m = movements.find((x) => x.id === input.movementId && x.kind === "customer" && x.siteId === input.siteId);
        if (!m) return "Select a customer invoice";
        const tds = input.tds ?? 0;
        if (input.amount < 0 || tds < 0) return "Amount and TDS cannot be negative";
        if (!(input.amount > 0 || tds > 0)) return "Enter a payment amount or TDS greater than zero";
        if (!input.ref.trim()) return "Enter the payment reference (UTR, cheque or receipt number)";
        const balance = invoiceBalance(m, customerPayments);
        if (input.amount + tds > balance + 0.005) return `Payment + TDS exceeds the balance of ${balance.toFixed(2)} on ${m.docNo}`;
        set({
          customerPayments: [
            {
              id: `PAY-${Date.now().toString(36).toUpperCase()}`,
              date: input.date,
              siteId: input.siteId,
              movementId: m.id,
              docNo: m.docNo,
              customer: m.target,
              amount: input.amount,
              tds: tds > 0 ? tds : undefined,
              mode: input.mode,
              ref: input.ref.trim(),
            },
            ...customerPayments,
          ],
        });
        return null;
      },

      addProductionDay: (input) => {
        const { days } = get();
        if (!input.date.trim()) return "Select the production date";
        if (!(input.produced > 0)) return "Enter the produced quantity greater than zero";
        if (days.some((d) => d.siteId === input.siteId && d.date === input.date)) {
          return `A production day for ${input.date} already exists at this location`;
        }
        const balance = royaltyBalance({ days, royaltyEntries: get().royaltyEntries }, input.siteId);
        if (input.produced > balance + 0.005) {
          return `Royalty balance is ${fmt2(balance)} T. Pay royalty for at least ${fmt2(input.produced)} T before producing`;
        }
        set({
          days: [
            ...days,
            {
              siteId: input.siteId,
              date: input.date,
              material: input.material,
              produced: input.produced,
              royaltyDue: 0,
              royaltyPaid: input.produced,
              testStatus: "Pending Testing",
              payments: [],
            },
          ],
        });
        return null;
      },

      setTestStatus: (siteId, date, status, by) => {
        const { days, movements } = get();
        const day = days.find((d) => d.siteId === siteId && d.date === date);
        if (!day) return "Production day not found";
        const wasApproved = day.testStatus === "Approved";
        if (wasApproved && status !== "Approved") {
          const remaining = poolFor({ days: days.map((d) => (d === day ? { ...d, testStatus: status } : d)), movements }, siteId);
          if (remaining < 0) return `Cannot change status: ${day.royaltyPaid} T of this day is already dispatched`;
        }
        set({
          days: days.map((d) =>
            d === day ? { ...d, testStatus: status, approvedBy: status === "Approved" ? by : undefined } : d,
          ),
        });
        return null;
      },

      createMovement: (input) => {
        const { days, movements } = get();
        if (!input.docNo.trim()) return "Document number is required";
        if (movements.some((m) => m.docNo === input.docNo.trim())) return `Document ${input.docNo} already exists`;
        if (!(input.qty > 0)) return "Quantity must be greater than zero";
        if (input.loss < 0 || input.loss > input.qty) return "Loss in transit must be between 0 and the quantity";
        if (!(input.rate > 0)) return "Rate must be greater than zero";
        if (input.gstRate < 0 || input.gstRate > 100) return "GST rate must be between 0 and 100";
        if (input.kind === "stockyard") {
          const yard = get().yards.find((y) => y.name === input.target);
          if (!yard) return "Select a valid stockyard";
          const closing = yardClosing(yard, movements);
          if (yard.capacity > 0 && closing + input.qty > yard.capacity + 0.005) {
            return `${yard.name} capacity is ${fmt2(yard.capacity)} T; only ${fmt2(yard.capacity - closing)} T is free`;
          }
        }
        if (input.kind === "own" && input.toSiteId === input.siteId) return "Destination must be a different location";
        if (input.dispatches) {
          const list = input.dispatches;
          if (list.length === 0) return "Add at least one vehicle";
          const used = new Set(movements.flatMap((m) => m.dispatches ?? []).map((x) => x.slipNo.trim().toLowerCase()));
          for (const x of list) {
            if (!x.vehicleNo.trim()) return "Enter the vehicle number for every vehicle";
            if (!x.slipNo.trim()) return `Enter the weighbridge slip number for vehicle ${x.vehicleNo}`;
            if (!(x.net > 0)) return `Net weight must be greater than zero for vehicle ${x.vehicleNo}`;
            if (!(x.grn >= 0 && x.grn <= x.net + 0.001)) return `GRN quantity must be between 0 and the net weight for vehicle ${x.vehicleNo}`;
            const key = x.slipNo.trim().toLowerCase();
            if (used.has(key)) return `Weighbridge slip ${x.slipNo} is already used`;
            used.add(key);
          }
          const sum = list.reduce((a, x) => a + x.net, 0);
          const grnSum = list.reduce((a, x) => a + x.grn, 0);
          if (Math.abs(sum - input.qty) > 0.01) return "Invoice quantity must equal the total net weight of all vehicles";
          if (Math.abs(sum - grnSum - input.loss) > 0.01) return "Lost in transit must equal the net weight minus the GRN quantity";
        }
        const fromStockyard = input.kind === "customer" && input.source === "stockyard";
        if (fromStockyard) {
          const yard = get().yards.find((y) => y.name === input.sourceYard);
          if (!yard) return "Select a valid source stockyard";
          const closing = yardClosing(yard, movements);
          if (input.qty > closing + 0.005) {
            return `${yard.name} only has ${fmt2(closing)} T in stock; ${input.qty} T requested`;
          }
        } else {
          const available = poolFor({ days, movements }, input.siteId);
          if (input.qty > available) return `Only ${available} T is eligible at this location; ${input.qty} T requested`;
          const minimum = get().minStock[input.siteId];
          if (minimum !== undefined && available - input.qty < minimum - 0.005) {
            return `Location must keep at least ${fmt2(minimum)} T in stock. Only ${fmt2(available - minimum)} T can be moved`;
          }
        }
        if (input.kind === "customer") {
          const pos = get().parties.find((p) => p.name === input.target)?.pos.filter((po) => po.material === input.material) ?? [];
          if (pos.length > 0) {
            const contracted = pos.reduce((a, po) => a + po.contractQty, 0);
            const supplied = movements.filter((m) => m.kind === "customer" && m.target === input.target && m.material === input.material).reduce((a, m) => a + m.qty, 0);
            if (supplied + input.qty > contracted + 0.005) {
              return `${input.target} has ${fmt2(contracted - supplied)} T left on its PO for ${input.material}; ${input.qty} T requested`;
            }
          }
        }
        const deductLoss = input.deductLoss ?? true;
        const taxable = (deductLoss ? Math.max(0, input.qty - input.loss) : input.qty) * input.rate;
        const gstAmount = (taxable * input.gstRate) / 100;
        const movement: Movement = {
          id: `MV-${Date.now().toString(36).toUpperCase()}`,
          date: input.date,
          kind: input.kind,
          source: input.kind === "customer" ? (input.source ?? "production") : "production",
          sourceYard: fromStockyard ? input.sourceYard : undefined,
          siteId: input.siteId,
          target: input.target,
          toSiteId: input.toSiteId,
          material: input.material,
          qty: input.qty,
          loss: input.loss,
          deductLoss,
          rate: input.rate,
          taxable,
          gstRate: input.gstRate,
          gstAmount,
          total: taxable + gstAmount,
          docNo: input.docNo.trim(),
          vehicle: input.vehicle?.trim() || undefined,
          dispatches: input.dispatches,
          signature: input.signature || undefined,
          footnote: input.footnote?.trim() || undefined,
          details: input.details,
          status: input.kind === "own" ? "In Transit" : "Completed",
          gst: freshGst(),
        };
        set({ movements: [movement, ...movements] });
        return null;
      },

      receiveTransfer: (id) => {
        set({
          movements: get().movements.map((m) => (m.id === id && m.status === "In Transit" ? { ...m, status: "Received" } : m)),
        });
      },

      setMovementSignature: (id, signature) => {
        set({
          movements: get().movements.map((m) => (m.id === id ? { ...m, signature } : m)),
        });
      },

      setGstResult: (id, api, state) => {
        const m = get().movements.find((x) => x.id === id);
        if (!m) return "Document not found";
        if (m.gst[api].status === "Generated") return `${api} is already generated for ${m.docNo}`;
        set({
          movements: get().movements.map((x) =>
            x.id === id ? { ...x, gst: { ...x.gst, [api]: { ...state, at: TODAY } } } : x,
          ),
        });
        return null;
      },
    }),
    {
      name: "sag-erp-ledger-v5",
      storage: createJSONStorage(() => (typeof localStorage === "undefined" ? noopStorage : localStorage)),
    },
  ),
);

export function poolFor(state: { days: DayEntry[]; movements: Movement[] }, siteId: number) {
  const eligible = state.days
    .filter((d) => d.siteId === siteId && d.testStatus === "Approved")
    .reduce((a, d) => a + d.royaltyPaid, 0);
  const inbound = state.movements
    .filter((m) => m.kind === "own" && m.status === "Received" && m.toSiteId === siteId)
    .reduce((a, m) => a + (m.qty - m.loss), 0);
  const outbound = state.movements
    .filter((m) => m.siteId === siteId && m.source !== "stockyard")
    .reduce((a, m) => a + m.qty, 0);
  return eligible + inbound - outbound;
}

export function royaltyBalance(state: { days: DayEntry[]; royaltyEntries: RoyaltyEntry[] }, siteId: number) {
  const credited = state.royaltyEntries.filter((e) => e.siteId === siteId).reduce((a, e) => a + e.qty, 0);
  const consumed = state.days.filter((d) => d.siteId === siteId).reduce((a, d) => a + d.produced, 0);
  return credited - consumed;
}

const fmt2 = (n: number) => n.toFixed(2);

const monthOf = (date: string) => {
  const [, mon, year] = date.split("-");
  const index = MONTHS.indexOf(mon ?? "");
  return index < 0 || !year ? "" : `${year}-${String(index + 1).padStart(2, "0")}`;
};

export function royaltyMonthly(state: { days: DayEntry[]; royaltyEntries: RoyaltyEntry[] }, siteId: number) {
  const entries = state.royaltyEntries.filter((e) => e.siteId === siteId);
  const days = state.days.filter((d) => d.siteId === siteId);
  const months = [...new Set([...entries.map((e) => monthOf(e.date)), ...days.map((d) => monthOf(d.date))])].filter(Boolean).sort();
  let carried = entries.filter((e) => !monthOf(e.date)).reduce((a, e) => a + e.qty, 0);
  return months.map((month) => {
    const opening = carried;
    const purchased = entries.filter((e) => monthOf(e.date) === month).reduce((a, e) => a + e.qty, 0);
    const consumed = days.filter((d) => monthOf(d.date) === month).reduce((a, d) => a + d.produced, 0);
    carried = opening + purchased - consumed;
    return { month, opening, purchased, consumed, closing: carried };
  });
}

export function royaltyYearly(state: { days: DayEntry[]; royaltyEntries: RoyaltyEntry[] }, siteId: number) {
  const monthly = royaltyMonthly(state, siteId);
  const years = [...new Set(monthly.map((m) => m.month.slice(0, 4)))].sort();
  return years.map((year) => {
    const rows = monthly.filter((m) => m.month.startsWith(`${year}-`));
    return {
      year,
      opening: rows[0]?.opening ?? 0,
      purchased: rows.reduce((a, r) => a + r.purchased, 0),
      consumed: rows.reduce((a, r) => a + r.consumed, 0),
      closing: rows[rows.length - 1]?.closing ?? 0,
    };
  });
}

export function invoiceBalance(m: Movement, payments: CustomerPayment[]) {
  return m.total - payments.filter((p) => p.movementId === m.id).reduce((a, p) => a + p.amount + (p.tds ?? 0), 0);
}

export function invoiceTdsTotal(m: Movement, payments: CustomerPayment[]) {
  return payments.filter((p) => p.movementId === m.id).reduce((a, p) => a + (p.tds ?? 0), 0);
}

export function stockyardReceived(movements: Movement[], yard: string) {
  return movements
    .filter((m) => m.kind === "stockyard" && m.target === yard && m.status === "Completed")
    .reduce((a, m) => a + (m.qty - m.loss), 0);
}

export function stockyardDispatched(movements: Movement[], yard: string) {
  return movements
    .filter((m) => m.kind === "customer" && m.source === "stockyard" && m.sourceYard === yard)
    .reduce((a, m) => a + m.qty, 0);
}

export function stockyardBalance(movements: Movement[], yard: string) {
  return stockyardReceived(movements, yard) - stockyardDispatched(movements, yard);
}

export function yardClosing(yard: Yard, movements: Movement[]) {
  return yard.opening + stockyardBalance(movements, yard.name);
}

export function siteTotals(days: DayEntry[], siteId: number) {
  return days
    .filter((d) => d.siteId === siteId)
    .reduce(
      (a, d) => ({
        produced: a.produced + d.produced,
        paid: a.paid + d.royaltyPaid,
        due: a.due + d.royaltyDue,
        approved: a.approved + (d.testStatus === "Approved" ? d.produced : 0),
        pendingTest: a.pendingTest + (d.testStatus === "Approved" || d.testStatus === "Rejected" ? 0 : d.produced),
      }),
      { produced: 0, paid: 0, due: 0, approved: 0, pendingTest: 0 },
    );
}

const STATE_BY_CODE: Record<string, string> = {
  "01": "jammu and kashmir", "02": "himachal pradesh", "03": "punjab", "04": "chandigarh",
  "05": "uttarakhand", "06": "haryana", "07": "delhi", "08": "rajasthan", "09": "uttar pradesh",
  "10": "bihar", "11": "sikkim", "12": "arunachal pradesh", "13": "nagaland", "14": "manipur",
  "15": "mizoram", "16": "tripura", "17": "meghalaya", "18": "assam", "19": "west bengal",
  "20": "jharkhand", "21": "odisha", "22": "chhattisgarh", "23": "madhya pradesh", "24": "gujarat",
  "26": "dadra and nagar haveli", "27": "maharashtra", "29": "karnataka", "30": "goa",
  "32": "kerala", "33": "tamil nadu", "34": "puducherry", "36": "telangana", "37": "andhra pradesh",
};

const detectState = (gstin?: string, text?: string): string | null => {
  const code = (gstin ?? "").trim().slice(0, 2);
  if (STATE_BY_CODE[code]) return STATE_BY_CODE[code]!;
  const low = (text ?? "").toLowerCase();
  for (const name of Object.values(STATE_BY_CODE)) {
    if (low.includes(name)) return name;
  }
  return null;
};

/** Returns true when source and destination are in different states (IGST applies instead of CGST + SGST). */
export function isInterState(opts: {
  sourceGstin?: string | undefined;
  sourcePlace?: string | undefined;
  buyerGstin?: string | undefined;
  destination?: string | undefined;
}): boolean {
  const sCode = (opts.sourceGstin ?? "").trim().slice(0, 2);
  const bCode = (opts.buyerGstin ?? "").trim().slice(0, 2);
  if (/^\d{2}$/.test(sCode) && /^\d{2}$/.test(bCode)) {
    return sCode !== bCode;
  }
  const sState = detectState(opts.sourceGstin, opts.sourcePlace);
  const dState = detectState(opts.buyerGstin, opts.destination);
  if (sState && dState) return sState !== dState;
  return false;
}

export type RoyaltyState = "Paid" | "Partially Paid" | "Pending";
export const royaltyStatus = (d: DayEntry): RoyaltyState => (d.royaltyDue === 0 ? "Paid" : d.royaltyPaid > 0 ? "Partially Paid" : "Pending");
