import * as Icons from "@tabler/icons-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router";
import { OFFICES } from "@/lib/sag-data";
import { DataTable, type Column } from "@/components/data-table";
import { StaffTable } from "@/components/staff-table";
import { SignaturePad } from "@/components/signature-pad";
import {
  TEST_STATUSES,
  TODAY,
  poolFor,
  royaltyBalance,
  royaltyMonthly,
  royaltyYearly,
  royaltyStatus,
  siteTotals,
  type RoyaltyState,
  useErp,
  type CustomerPayment,
  type DispatchRecord,
  type Movement,
  type MovementSource,
  type NoteKind,
  type Item,
  type Party,
  type Yard,
  type SiteGst,
  type SiteInfo,
  invoiceBalance,
  invoiceTdsTotal,
  isInterState,
  yardClosing,
  type TestStatus,
} from "@/lib/erp-store";
import { isValidGstin, submitGst, type GstApi, type GstStatus } from "@/lib/gst-api";
import { useSession, type Role } from "@/lib/session";
import { fmtDmy, parseDate } from "@/lib/dates";

type Tab = "prod" | "test" | "royalty" | "sales" | "att";
type Dest = "customer" | "stockyard" | "own";
type V = Record<string, string>;
type Field = { name: string; label: string; kind?: "text" | "date" | "num" | "area" | "ro" | "select"; options?: string[]; optionsFor?: (current: V) => string[]; def?: string };
type VRow = { lrNo: string; biltyNo: string; etpNo: string; vehicleNo: string; driver: string; date: string; slipNo: string; gross: string; tare: string; grn: string };
type FormCfg = {
  title: string;
  fields: Field[];
  multiVehicle?: boolean;
  maxVehicles?: number;
  sourceSelect?: boolean;
  deductLossToggle?: boolean;
  signatureField?: boolean;
  yards?: { name: string; closing: number }[];
  onFieldChange?: (name: string, value: string, current: V) => Record<string, string>;
  derive: (v: V, rows: VRow[], deductLoss: boolean) => V;
  validate: (v: V, rows: VRow[], source: MovementSource, sourceYard: string) => string | null;
  save: (v: V, rows: VRow[], source: MovementSource, sourceYard: string, signature: string, deductLoss: boolean) => string | null;
};

const newRow = (): VRow => ({ lrNo: "", biltyNo: "", etpNo: "", vehicleNo: "", driver: "", date: TODAY, slipNo: "", gross: "", tare: "", grn: "" });
const rowNet = (r: VRow) => Math.max(0, num(r.gross) - num(r.tare));
const rowGrn = (r: VRow) => (r.grn.trim() ? num(r.grn) : rowNet(r));
const rowLost = (r: VRow) => Math.max(0, rowNet(r) - rowGrn(r));

const input = "h-7 w-full border border-[#9aa6b5] bg-white px-2 text-[12px]";
const area = "w-full border border-[#9aa6b5] bg-white px-2 py-1 text-[12px]";
const btn = "border border-[#9aa6b5] bg-white px-2 py-0.5 text-[11px] hover:bg-[#fff3c4] disabled:opacity-40 disabled:hover:bg-white";
const num = (v: string | undefined) => Number(v) || 0;
const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });

const TEST_STYLE: Record<TestStatus, string> = {
  "Pending Testing": "border-slate-400 bg-slate-100 text-slate-700",
  "Testing In Progress": "border-sky-400 bg-sky-100 text-sky-800",
  "Testing Completed": "border-amber-400 bg-amber-100 text-amber-800",
  Approved: "border-green-500 bg-green-100 text-green-800",
  Rejected: "border-red-400 bg-red-100 text-red-800",
  "On Hold": "border-orange-400 bg-orange-100 text-orange-800",
};
const ROYALTY_STYLE: Record<RoyaltyState, string> = {
  Paid: "border-green-400 bg-green-100 text-green-800",
  "Partially Paid": "border-amber-400 bg-amber-100 text-amber-800",
  Pending: "border-red-400 bg-red-100 text-red-800",
};
const GST_STYLE: Record<GstStatus, string> = {
  "Not Submitted": "border-slate-400 bg-slate-100 text-slate-700",
  "Not Configured": "border-amber-400 bg-amber-100 text-amber-800",
  Generated: "border-green-500 bg-green-100 text-green-800",
  Failed: "border-red-400 bg-red-100 text-red-800",
};

const Badge = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={`border px-1.5 text-[11px] ${className}`}>{children}</span>
);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[200px_1fr] items-center gap-2 border-b border-[#e3e8ee] py-1">
      <span className="text-[12px] font-semibold text-[#1f3a5f]">{label}</span>
      {children}
    </div>
  );
}

function Msg({ tone, children }: { tone: "ok" | "err"; children: ReactNode }) {
  return (
    <div className={`mt-2 border p-2 text-[12px] ${tone === "ok" ? "border-green-400 bg-green-50 text-green-800" : "border-red-400 bg-red-50 text-red-800"}`}>
      {children}
    </div>
  );
}

function perms(role?: Role) {
  return {
    test: role === "owner" || role === "site" || role === "compliance",
    approve: role === "owner" || role === "compliance",
    produce: role === "owner" || role === "site",
    pay: role === "owner" || role === "accounts",
    move: role === "owner" || role === "site",
  };
}

function DocForm({ cfg, canSubmit }: { cfg: FormCfg; canSubmit: boolean }) {
  const baseInitial = Object.fromEntries(cfg.fields.map((f) => [f.name, f.def ?? ""])) as V;
  const initial = cfg.onFieldChange && baseInitial.item
    ? { ...baseInitial, ...cfg.onFieldChange("item", baseInitial.item, baseInitial) }
    : baseInitial;
  const [v, setV] = useState<V>(initial);
  const [rows, setRows] = useState<VRow[]>([newRow()]);
  const [source, setSource] = useState<MovementSource>("production");
  const [sourceYard, setSourceYard] = useState<string>(cfg.yards?.[0]?.name ?? "");
  const [deductLoss, setDeductLoss] = useState<boolean>(false);
  const [signature, setSignature] = useState<string>("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const shown = { ...v, ...cfg.derive(v, rows, deductLoss) };
  const setRow = (i: number, patch: Partial<VRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const maxVeh = cfg.maxVehicles ?? 5;

  function submit(e: FormEvent) {
    e.preventDefault();
    const bad = cfg.validate(shown, rows, source, sourceYard);
    const storeErr = bad ?? cfg.save(shown, rows, source, sourceYard, signature, deductLoss);
    if (storeErr) {
      setErr(storeErr);
      setOk(null);
      return;
    }
    setErr(null);
    setOk(`${cfg.title} saved. It is recorded in the movement history below.`);
    setV(initial);
    setRows([newRow()]);
    setDeductLoss(false);
    setSignature("");
  }

  return (
    <form onSubmit={submit}>
      <div className="mb-2 text-[13px] font-bold text-[#1f3a5f]">{cfg.title}</div>
      {cfg.sourceSelect && (
        <div className="mb-3 border border-[#c9d3df] bg-[#f4f7fb] p-2 text-[12px]">
          <div className="mb-1 font-bold text-[#1f3a5f]">Material Dispatch Source</div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={source === "production"} onChange={() => setSource("production")} />
              From Mine Production
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={source === "stockyard"} onChange={() => setSource("stockyard")} />
              From Stockyard
            </label>
            {source === "stockyard" && (
              <select className="h-7 border border-[#9aa6b5] bg-white px-2 text-[12px]" value={sourceYard} onChange={(e) => setSourceYard(e.target.value)}>
                <option value="">Select Stockyard</option>
                {(cfg.yards ?? []).map((y) => (
                  <option key={y.name} value={y.name}>{y.name} (Available: {fmt(y.closing)} T)</option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}
      {cfg.multiVehicle && (
        <div className="mb-3 border border-[#c9d3df]">
          <div className="flex items-center justify-between bg-[#eef3f8] px-2 py-1 text-[12px] font-bold text-[#1f3a5f]">
            <span>Vehicle dispatch records ({rows.length} / {maxVeh})</span>
            <button type="button" disabled={rows.length >= maxVeh} onClick={() => setRows([...rows, newRow()])} className={btn}>Add vehicle</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="text-left">
                  {["#", "LR No.", "Builty No.", "ETP No.", "Vehicle No.", "Transporter Name", "Date", "Weighbridge Slip No.", "Gross Qty", "Vehicle Wt.", "Net Qty", "GRN", "Loss in Transit", ""].map((h) => <th key={h} className="border-b border-[#c9d3df] px-1 py-1">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td className="px-1">{i + 1}</td>
                    <td className="p-1"><input className={input} value={r.lrNo} onChange={(e) => setRow(i, { lrNo: e.target.value })} /></td>
                    <td className="p-1"><input className={input} value={r.biltyNo} onChange={(e) => setRow(i, { biltyNo: e.target.value })} /></td>
                    <td className="p-1"><input className={input} value={r.etpNo} onChange={(e) => setRow(i, { etpNo: e.target.value })} /></td>
                    <td className="p-1"><input className={input} value={r.vehicleNo} onChange={(e) => setRow(i, { vehicleNo: e.target.value })} /></td>
                    <td className="p-1"><input className={input} value={r.driver} onChange={(e) => setRow(i, { driver: e.target.value })} /></td>
                    <td className="p-1"><input type="date" className={input} value={r.date} onChange={(e) => setRow(i, { date: e.target.value })} /></td>
                    <td className="p-1"><input className={input} value={r.slipNo} onChange={(e) => setRow(i, { slipNo: e.target.value })} /></td>
                    <td className="p-1"><input className={input} inputMode="decimal" value={r.gross} onChange={(e) => setRow(i, { gross: e.target.value })} /></td>
                    <td className="p-1"><input className={input} inputMode="decimal" value={r.tare} onChange={(e) => setRow(i, { tare: e.target.value })} /></td>
                    <td className="p-1"><input className={`${input} bg-[#f0f3f7] font-semibold`} readOnly value={rowNet(r) ? fmt(rowNet(r)) : ""} /></td>
                    <td className="p-1"><input className={input} inputMode="decimal" placeholder={rowNet(r) ? fmt(rowNet(r)) : ""} value={r.grn} onChange={(e) => setRow(i, { grn: e.target.value })} /></td>
                    <td className="p-1"><input className={`${input} bg-[#f0f3f7]`} readOnly value={rowNet(r) ? fmt(rowLost(r)) : ""} /></td>
                    <td className="p-1"><button type="button" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))} className={btn}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {cfg.fields.map((f) => {
        const value = shown[f.name] ?? "";
        const set = (x: string) => {
          const next = { ...v, [f.name]: x };
          const patch = cfg.onFieldChange ? cfg.onFieldChange(f.name, x, next) : {};
          setV({ ...next, ...patch });
        };
        let el: ReactNode;
        if (f.kind === "ro") el = <input className={`${input} bg-[#f0f3f7] font-semibold`} readOnly value={value ? fmt(num(value)) : value} />;
        else if (f.kind === "select") {
          const opts = f.optionsFor ? f.optionsFor(shown) : (f.options ?? []);
          el = (
            <select className={input} value={v[f.name] ?? ""} onChange={(e) => set(e.target.value)}>
              <option value="">Select</option>
              {opts.map((o) => <option key={o}>{o}</option>)}
            </select>
          );
        }
        else if (f.kind === "area") el = <textarea rows={2} className={area} value={v[f.name] ?? ""} onChange={(e) => set(e.target.value)} />;
        else el = <input className={input} type={f.kind === "date" ? "date" : "text"} inputMode={f.kind === "num" ? "decimal" : undefined} value={v[f.name] ?? ""} onChange={(e) => set(e.target.value)} />;
        return <Row key={f.name} label={f.label}>{el}</Row>;
      })}
      {cfg.deductLossToggle && (
        <div className="mt-2 border-b border-[#e3e8ee] py-1.5">
          <label className="flex items-center gap-2 text-[12px] font-semibold text-[#1f3a5f]">
            <input type="checkbox" checked={deductLoss} onChange={(e) => setDeductLoss(e.target.checked)} />
            Loss in Transit (deduct loss in transit from invoice amount)
          </label>
        </div>
      )}
      {cfg.signatureField && (
        <div className="mt-3 border border-[#c9d3df] bg-[#f8fafc] p-2">
          <SignaturePad value={signature} onChange={setSignature} label="Authorised Signatory (Sign on the spot)" />
        </div>
      )}
      {err && <Msg tone="err">{err}</Msg>}
      {ok && <Msg tone="ok">{ok}</Msg>}
      <div className="mt-3 flex items-center gap-2">
        <button type="submit" disabled={!canSubmit} className="flex items-center gap-1 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white disabled:opacity-40">
          <Icons.IconDeviceFloppy size={14} />Save
        </button>
        {!canSubmit && <span className="text-[11px] text-[#5b6675]">Your role cannot create movements.</span>}
      </div>
    </form>
  );
}

const taxOf = (taxable: number, rate: string | undefined) => {
  const gst = (taxable * num(rate)) / 100;
  return { gstAmount: gst.toFixed(2), invoiceTotal: (taxable + gst).toFixed(2) };
};

const taxCheck = (v: V) => {
  if (!(v.gstRate ?? "").trim()) return "Enter the GST rate";
  if ((v.gstin ?? "").trim() && !isValidGstin(v.gstin ?? "")) return "GSTIN must be 15 characters in the GST format";
  return null;
};

const weights = (v: V) => {
  const net = Math.max(0, num(v.gross) - num(v.tare));
  const taxable = Math.max(0, net - num(v.loss)) * num(v.rate);
  return {
    net: net.toFixed(2),
    grossTotal: (net * num(v.rate)).toFixed(2),
    netTotal: taxable.toFixed(2),
    ...taxOf(taxable, v.gstRate),
  };
};

const taxFields: Field[] = [
  { name: "gstin", label: "Buyer GSTIN" },
  { name: "gstRate", label: "GST Rate (%)", kind: "num" },
  { name: "gstAmount", label: "GST Amount", kind: "ro" },
  { name: "invoiceTotal", label: "Invoice Total (incl. GST)", kind: "ro" },
];

type Save = ReturnType<typeof useErp.getState>["createMovement"];

const DEFAULT_FOOTNOTE = "Subject to local jurisdiction. Goods once sold will not be taken back.";

function makeCustomerHandler(parties: Party[], items: Item[]) {
  return (name: string, value: string, current: V): Record<string, string> => {
    if (name === "customer") {
      const party = parties.find((p) => p.name === value);
      if (!party) return {};
      const po = party.pos[0];
      return {
        gstin: party.gstin || current.gstin || "",
        billTo: party.address || current.billTo || "",
        shipTo: party.shipToAddress || party.address || current.shipTo || "",
        poNo: po?.poNo ?? "",
        ...(po ? { item: po.material, rate: String(po.rate) } : {}),
      };
    }
    if (name === "poNo") {
      const party = parties.find((p) => p.name === current.customer);
      const po = party?.pos.find((x) => x.poNo === value);
      if (!po) return {};
      return { item: po.material, rate: String(po.rate) };
    }
    if (name === "item") {
      const it = items.find((i) => i.name === value);
      if (!it) return {};
      return { description: it.description, hsnSac: it.code, gstRate: String(it.gstRate) };
    }
    return {};
  };
}

function vehicleForm(
  siteId: number,
  mineral: string,
  save: Save,
  parties: Party[],
  items: Item[],
  yards: { name: string; closing: number }[],
): FormCfg {
  const customers = parties.map((p) => p.name);
  const itemOptions = [...new Set([mineral, ...items.map((i) => i.name)])];
  const allPos = [...new Set(parties.flatMap((p) => p.pos.map((po) => po.poNo)))];
  const poOptionsFor = (current: V) => {
    const party = parties.find((p) => p.name === current.customer);
    return party ? party.pos.map((po) => po.poNo) : allPos;
  };
  const fields: Field[] = [
    { name: "customer", label: "Customer Name", kind: "select", options: customers },
    { name: "invoiceNo", label: "Invoice Number" },
    { name: "invoiceDate", label: "Invoice Date", kind: "date", def: TODAY },
    { name: "billTo", label: "Bill To Address", kind: "area" },
    { name: "shipTo", label: "Ship To Address", kind: "area" },
    { name: "poNo", label: "PO Number", kind: allPos.length > 0 ? "select" : "text", options: allPos, optionsFor: poOptionsFor },
    { name: "item", label: "Name of Item", kind: "select", options: itemOptions, def: mineral },
    { name: "description", label: "Description of Service" },
    { name: "hsnSac", label: "HSN / SAC Code" },
    { name: "net", label: "Total Dispatched Net Qty (T)", kind: "ro" },
    { name: "weightOfVehicles", label: "Weight of Vehicles / Tare (T)", kind: "ro" },
    { name: "loss", label: "Loss in Transit (T)", kind: "ro" },
    { name: "rate", label: "Rate (Rs/T)", kind: "num" },
    { name: "grossTotal", label: "Amount", kind: "ro" },
    { name: "netTotal", label: "Taxable Value", kind: "ro" },
    ...taxFields,
    { name: "footnote", label: "Invoice Footnote", kind: "area", def: DEFAULT_FOOTNOTE },
  ];
  const dispatchesOf = (rows: VRow[]): DispatchRecord[] =>
    rows.map((r) => ({ vehicleNo: r.vehicleNo.trim(), lrNo: r.lrNo.trim(), biltyNo: r.biltyNo.trim(), etpNo: r.etpNo.trim(), driver: r.driver.trim(), date: r.date, slipNo: r.slipNo.trim(), gross: num(r.gross), tare: num(r.tare), net: rowNet(r), grn: rowGrn(r) }));
  const grnSum = (rows: VRow[]) => rows.reduce((a, r) => a + rowGrn(r), 0);
  return {
    title: "Invoice by Vehicle (1 to 5 Vehicles)",
    fields,
    multiVehicle: true,
    maxVehicles: 5,
    sourceSelect: true,
    deductLossToggle: true,
    signatureField: true,
    yards,
    onFieldChange: makeCustomerHandler(parties, items),
    derive: (v, rows, deductLoss) => {
      const net = rows.reduce((a, r) => a + rowNet(r), 0);
      const lost = Math.max(0, net - grnSum(rows));
      return {
        ...weights({ ...v, gross: String(net), tare: "0", loss: deductLoss ? String(lost) : "0" }),
        loss: lost.toFixed(2),
        weightOfVehicles: rows.reduce((a, r) => a + num(r.tare), 0).toFixed(2),
      };
    },
    validate: (v, rows, source, sourceYard) => {
      if (!v.customer) return "Select a customer";
      if (source === "stockyard" && !sourceYard) return "Select a source stockyard";
      for (const [i, r] of rows.entries()) {
        if (!r.lrNo.trim()) return `Enter the LR number for vehicle ${i + 1}`;
        if (!r.vehicleNo.trim()) return `Enter the vehicle number for vehicle ${i + 1}`;
        if (!r.slipNo.trim()) return `Enter the weighbridge slip number for vehicle ${i + 1}`;
        if (num(r.gross) <= num(r.tare)) return `Gross weight must be greater than tare weight for vehicle ${i + 1}`;
        if (r.grn.trim() && !(Number(r.grn) >= 0)) return `Enter a valid GRN quantity for vehicle ${i + 1}`;
        if (rowGrn(r) > rowNet(r) + 0.001) return `GRN quantity cannot exceed the net weight for vehicle ${i + 1}`;
      }
      const slips = rows.map((r) => r.slipNo.trim().toLowerCase());
      if (new Set(slips).size !== slips.length) return "Weighbridge slip numbers must be unique within the invoice";
      return taxCheck(v);
    },
    save: (v, rows, source, sourceYard, signature, deductLoss) =>
      save({
        kind: "customer",
        source,
        sourceYard: source === "stockyard" ? sourceYard : undefined,
        siteId,
        target: v.customer ?? "",
        material: v.item || mineral,
        date: v.invoiceDate ?? "",
        qty: num(v.net),
        loss: num(v.loss),
        deductLoss,
        rate: num(v.rate),
        gstRate: num(v.gstRate),
        docNo: v.invoiceNo ?? "",
        vehicle: [...new Set(rows.map((r) => r.vehicleNo.trim()))].join(", "),
        dispatches: dispatchesOf(rows),
        signature: signature || undefined,
        footnote: v.footnote,
        details: { billingMode: "Vehicle-wise", ...v },
      }),
  };
}

function directForm(
  siteId: number,
  mineral: string,
  save: Save,
  parties: Party[],
  items: Item[],
  yards: { name: string; closing: number }[],
): FormCfg {
  const customers = parties.map((p) => p.name);
  const itemOptions = [...new Set([mineral, ...items.map((i) => i.name)])];
  const allPos = [...new Set(parties.flatMap((p) => p.pos.map((po) => po.poNo)))];
  const poOptionsFor = (current: V) => {
    const party = parties.find((p) => p.name === current.customer);
    return party ? party.pos.map((po) => po.poNo) : allPos;
  };
  const fields: Field[] = [
    { name: "customer", label: "Customer Name", kind: "select", options: customers },
    { name: "invoiceNo", label: "Invoice Number" },
    { name: "invoiceDate", label: "Invoice Date", kind: "date", def: TODAY },
    { name: "poNo", label: "PO Number", kind: allPos.length > 0 ? "select" : "text", options: allPos, optionsFor: poOptionsFor },
    { name: "billTo", label: "Bill To Address", kind: "area" },
    { name: "shipTo", label: "Ship To Address", kind: "area" },
    { name: "item", label: "Name of Item", kind: "select", options: itemOptions, def: mineral },
    { name: "description", label: "Description of Service" },
    { name: "hsnSac", label: "HSN / SAC Code" },
    { name: "qty", label: "Quantity (T)", kind: "num" },
    { name: "rate", label: "Rate (Rs/T)", kind: "num" },
    { name: "grossTotal", label: "Gross Total (Qty x Rate)", kind: "ro" },
    { name: "loss", label: "Loss in Transit (T)", kind: "num" },
    { name: "netTotal", label: "Taxable Value", kind: "ro" },
    ...taxFields,
    { name: "footnote", label: "Invoice Footnote", kind: "area", def: DEFAULT_FOOTNOTE },
  ];
  const calc = (v: V, _rows: VRow[], deductLoss: boolean) => {
    const taxable = (deductLoss ? Math.max(0, num(v.qty) - num(v.loss)) : num(v.qty)) * num(v.rate);
    return { grossTotal: (num(v.qty) * num(v.rate)).toFixed(2), netTotal: taxable.toFixed(2), ...taxOf(taxable, v.gstRate) };
  };
  return {
    title: "Direct Invoice",
    fields,
    sourceSelect: true,
    deductLossToggle: true,
    signatureField: true,
    yards,
    onFieldChange: makeCustomerHandler(parties, items),
    derive: calc,
    validate: (v, _rows, source, sourceYard) => {
      if (!v.customer) return "Select a customer";
      if (source === "stockyard" && !sourceYard) return "Select a source stockyard";
      return taxCheck(v);
    },
    save: (v, _rows, source, sourceYard, signature, deductLoss) =>
      save({
        kind: "customer",
        source,
        sourceYard: source === "stockyard" ? sourceYard : undefined,
        siteId,
        target: v.customer ?? "",
        material: v.item || mineral,
        date: v.invoiceDate ?? "",
        qty: num(v.qty),
        loss: num(v.loss),
        deductLoss,
        rate: num(v.rate),
        gstRate: num(v.gstRate),
        docNo: v.invoiceNo ?? "",
        signature: signature || undefined,
        footnote: v.footnote,
        details: { billingMode: "Direct", ...v },
      }),
  };
}

function stockyardForm(siteId: number, mineral: string, save: Save, yards: string[]): FormCfg {
  const fields: Field[] = [
    { name: "yard", label: "Stockyard", kind: "select", options: yards },
    { name: "challanNo", label: "Delivery Challan No. (C. No.)" },
    { name: "challanDate", label: "Challan Date", kind: "date", def: TODAY },
    { name: "vehicle", label: "Vehicle Number" },
    { name: "transporter", label: "Transporter Name" },
    { name: "qty", label: "Quantity (T)", kind: "num" },
    { name: "rate", label: "Rate (Rs/T)", kind: "num" },
    { name: "loss", label: "Loss (T)", kind: "num" },
    { name: "netTotal", label: "Total Amount", kind: "ro" },
    { name: "remarks", label: "Remarks", kind: "area" },
  ];
  return {
    title: "Delivery Challan - Transfer to Stockyard",
    fields,
    derive: (v) => ({ netTotal: (Math.max(0, num(v.qty) - num(v.loss)) * num(v.rate)).toFixed(2) }),
    validate: (v) => (!v.yard ? "Select a stockyard" : null),
    save: (v) =>
      save({
        kind: "stockyard",
        siteId,
        target: v.yard ?? "",
        material: mineral,
        date: v.challanDate ?? "",
        qty: num(v.qty),
        loss: num(v.loss),
        rate: num(v.rate),
        gstRate: 0,
        docNo: v.challanNo ?? "",
        vehicle: v.vehicle ?? "",
        details: { ...v },
      }),
  };
}

function ownForm(siteId: number, siteName: string, mineral: string, save: Save, sites: SiteInfo[], items: Item[]): FormCfg {
  const others = sites.filter((s) => s.id !== siteId);
  const itemOptions = [...new Set([mineral, ...items.map((i) => i.name)])];
  const fields: Field[] = [
    { name: "dest", label: "Destination Location", kind: "select", options: others.map((s) => s.name) },
    { name: "invoiceNo", label: "Invoice No." },
    { name: "invoiceDate", label: "Invoice Date", kind: "date", def: TODAY },
    { name: "poNo", label: "PO Number" },
    { name: "billTo", label: "Bill To Address", kind: "area" },
    { name: "shipTo", label: "Ship To Address", kind: "area" },
    { name: "item", label: "Name of Item", kind: "select", options: itemOptions, def: mineral },
    { name: "description", label: "Description of Service" },
    { name: "hsnSac", label: "HSN / SAC Code" },
    { name: "gross", label: "Gross Weight (T)", kind: "num" },
    { name: "tare", label: "Weight of Vehicle (T)", kind: "num" },
    { name: "net", label: "Net Weight (T)", kind: "ro" },
    { name: "rate", label: "Rate (Rs/T)", kind: "num" },
    { name: "grossTotal", label: "Amount", kind: "ro" },
    { name: "netTotal", label: "Total Amount", kind: "ro" },
    { name: "remarks", label: "Remarks", kind: "area" },
  ];
  return {
    title: `Transfer to Own Location - from ${siteName}`,
    fields,
    onFieldChange: makeCustomerHandler([], items),
    derive: weights,
    validate: (v) => {
      if (!v.dest) return "Select a destination location";
      if (num(v.gross) <= num(v.tare)) return "Gross weight must be greater than vehicle weight";
      return null;
    },
    save: (v) => {
      const to = sites.find((s) => s.name === v.dest);
      return save({
        kind: "own",
        siteId,
        target: v.dest ?? "",
        toSiteId: to?.id,
        material: v.item || mineral,
        date: v.invoiceDate ?? "",
        qty: num(v.net),
        loss: 0,
        rate: num(v.rate),
        gstRate: 0,
        docNo: v.invoiceNo ?? "",
        details: { ...v },
      });
    },
  };
}

function GstCell({ m, canGst }: { m: Movement; canGst: boolean }) {
  const setGstResult = useErp((s) => s.setGstResult);
  const [msg, setMsg] = useState<string | null>(null);

  async function run(api: GstApi) {
    const r = await submitGst(api, { docNo: m.docNo, date: m.date, total: m.total, vehicle: m.vehicle, gstin: m.details.gstin });
    setMsg(setGstResult(m.id, api, r));
  }

  const needs: Record<GstApi, { ok: boolean; hint: string }> = {
    "E-way Bill": { ok: Boolean(m.vehicle), hint: "Needs vehicle number" },
    "E-invoice": { ok: Boolean(m.details.gstin), hint: "Needs buyer GSTIN" },
  };

  return (
    <div className="flex flex-col gap-1">
      {(["E-way Bill", "E-invoice"] as const).map((api) => {
        const st = m.gst[api];
        const locked = st.status === "Generated";
        return (
          <div key={api} className="flex items-center gap-1">
            <button disabled={!canGst || locked || !needs[api].ok} onClick={() => run(api)} className={btn} title={needs[api].ok ? "" : needs[api].hint}>
              {locked ? `${api} done` : `Submit ${api}`}
            </button>
            <Badge className={GST_STYLE[st.status]}>{st.status}</Badge>
            {st.message ? <span className="text-[10px] text-[#5b6675]">{st.message}</span> : !needs[api].ok && <span className="text-[10px] text-[#5b6675]">{needs[api].hint}</span>}
          </div>
        );
      })}
      {msg && <span className="text-[10px] text-red-700">{msg}</span>}
    </div>
  );
}

const docTitle = (m: Movement) =>
  m.kind === "stockyard" ? "DELIVERY CHALLAN" : m.kind === "own" ? "INVOICE" : m.details.taxInvoice?.trim() || "TAX INVOICE";

function DocLine({ label, value }: { label: string; value?: string | undefined }) {
  return (
    <div className="flex gap-2 border-b border-[#d5dde7] py-0.5 text-[12px]">
      <span className="w-36 shrink-0 font-semibold text-[#1f3a5f]">{label}</span>
      <span className="min-w-0 flex-1 whitespace-pre-line break-words">{value?.trim() || "-"}</span>
    </div>
  );
}

function SheetFrame({ title, note, site, gst, children }: { title: string; note: string; site?: SiteInfo | undefined; gst?: SiteGst | undefined; children: ReactNode }) {
  const heading = site?.name || "SHRI ANAND GROUP";
  const watermark = `${heading.toUpperCase()} ${heading.toUpperCase()}`;
  return (
    <div className="invoice-sheet relative overflow-hidden bg-white text-[#1b2430] shadow-2xl" style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-around overflow-hidden">
        {[0, 1, 2, 3].map((r) => (
          <div key={r} className={`-rotate-[30deg] whitespace-nowrap text-[46px] font-black tracking-[0.2em] text-[#1f3a5f]/[0.07] ${r % 2 ? "ml-24" : ""}`}>
            {watermark}
          </div>
        ))}
      </div>
      <div className="relative z-10 p-8">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#1f3a5f] pb-3">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 48 40" className="h-12 w-14" aria-hidden>
              <path d="M24 2 L46 38 H2 Z" fill="#1f3a5f" />
              <path d="M24 2 L34 20 L28 20 L24 13 L20 20 L14 20 Z" fill="#f2b705" />
              <path d="M14 38 L24 22 L34 38 Z" fill="#f2b705" />
            </svg>
            <div>
              <div className="text-2xl font-extrabold tracking-wide text-[#1f3a5f]">{heading}</div>
              <div className="text-[12px] text-[#33507a]">{site ? `${site.place} · ${site.mineral}` : `Head Office: ${OFFICES[0]?.city}, India`}</div>
              {gst?.address && <div className="text-[11px] text-[#5b6675]">{gst.address}</div>}
              {gst?.gstin && <div className="text-[11px] font-semibold text-[#1f3a5f]">GSTIN: {gst.gstin}</div>}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold text-[#1f3a5f]">{title}</div>
            <div className="text-[11px] text-[#5b6675]">{note}</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function DispatchReport({ m, sites, siteGst }: { m: Movement; sites: SiteInfo[]; siteGst: Record<number, SiteGst> }) {
  const site = sites.find((s) => s.id === m.siteId);
  const list = m.dispatches ?? [];
  const sum = (pick: (x: DispatchRecord) => number) => list.reduce((a, x) => a + pick(x), 0);
  const grnOf = (x: DispatchRecord) => x.grn ?? x.net;
  const th = "border border-[#1f3a5f] px-2 py-1";
  const td = "border border-[#c9d3df] px-2 py-1";
  return (
    <SheetFrame title="DETAILS OF GOODS DISPATCH" note={`Annexure to Invoice No. ${m.details.invoiceNo || m.docNo}`} site={site} gst={siteGst[m.siteId]}>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-[#eef3f8] px-3 py-2 text-[12px]">
        <span><b className="text-[#1f3a5f]">Location:</b> {site?.name}, {site?.place}</span>
        <span><b className="text-[#1f3a5f]">Material:</b> {m.material}</span>
      </div>
      <div className="mt-3 grid gap-x-8 md:grid-cols-2">
        <div>
          <DocLine label="Invoice No." value={m.details.invoiceNo || m.docNo} />
          <DocLine label="Invoice Date" value={m.details.invoiceDate || m.date} />
          <DocLine label="Customer" value={m.target} />
        </div>
        <div>
          <DocLine label="PO No." value={m.details.poNo} />
          <DocLine label="ETP No." value={m.details.etpNo} />
          <DocLine label="Total vehicles" value={String(list.length)} />
        </div>
      </div>
      <table className="mt-4 w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#1f3a5f] text-white">
            <th className={`${th} text-left`}>S.No</th>
            <th className={`${th} text-left`}>LR No.</th>
            <th className={`${th} text-left`}>Builty No.</th>
            <th className={`${th} text-left`}>ETP No.</th>
            <th className={`${th} text-left`}>Date</th>
            <th className={`${th} text-left`}>Vehicle No.</th>
            <th className={`${th} text-left`}>Transporter Name</th>
            <th className={`${th} text-left`}>Slip No.</th>
            <th className={`${th} text-right`}>Vehicle Wt.</th>
            <th className={`${th} text-right`}>Gross Qty</th>
            <th className={`${th} text-right`}>Net Qty</th>
            <th className={`${th} text-right`}>GRN</th>
            <th className={`${th} text-right`}>Loss in Transit</th>
          </tr>
        </thead>
        <tbody>
          {list.map((x, i) => (
            <tr key={`${x.slipNo}-${i}`}>
              <td className={td}>{i + 1}</td>
              <td className={td}>{x.lrNo || "-"}</td>
              <td className={td}>{x.biltyNo || "-"}</td>
              <td className={td}>{x.etpNo || "-"}</td>
              <td className={td}>{x.date}</td>
              <td className={td}>{x.vehicleNo}</td>
              <td className={td}>{x.driver || "-"}</td>
              <td className={td}>{x.slipNo}</td>
              <td className={`${td} text-right`}>{fmt(x.tare)}</td>
              <td className={`${td} text-right`}>{fmt(x.gross)}</td>
              <td className={`${td} text-right`}>{fmt(x.net)}</td>
              <td className={`${td} text-right`}>{fmt(grnOf(x))}</td>
              <td className={`${td} text-right`}>{fmt(x.net - grnOf(x))}</td>
            </tr>
          ))}
          <tr className="bg-[#eef3f8] font-bold text-[#1f3a5f]">
            <td className={td} colSpan={8}>Total ({list.length} vehicle{list.length === 1 ? "" : "s"})</td>
            <td className={`${td} text-right`}>{fmt(sum((x) => x.tare))}</td>
            <td className={`${td} text-right`}>{fmt(sum((x) => x.gross))}</td>
            <td className={`${td} text-right`}>{fmt(sum((x) => x.net))}</td>
            <td className={`${td} text-right`}>{fmt(sum(grnOf))}</td>
            <td className={`${td} text-right`}>{fmt(sum((x) => x.net - grnOf(x)))}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 text-[11px] text-[#5b6675]">Annexure to Invoice No. {m.details.invoiceNo || m.docNo}. Net weight total equals the dispatched quantity; lost in transit is net weight minus GRN.</div>
      <div className="mt-12 flex justify-between text-[12px]">
        <div className="border-t border-[#1b2430] pt-1">Weighbridge Operator</div>
        <div className="text-right">
          <div className="font-semibold">For {site?.name || "SHRI ANAND GROUP"}</div>
          <div className="mt-8 border-t border-[#1b2430] pt-1">Authorised Signatory</div>
        </div>
      </div>
    </SheetFrame>
  );
}

function VehicleInvoiceBody({ m, interState }: { m: Movement; interState: boolean }) {
  const th = "border border-[#1f3a5f] px-2 py-1";
  const td = "border border-[#c9d3df] px-2 py-1";
  const line = "flex justify-between border-b border-[#d5dde7] py-1";
  const halfGst = m.gstAmount / 2;
  const showLoss = m.deductLoss !== false && m.loss > 0;
  return (
    <>
      <table className="mt-4 w-full border-collapse text-[12px]">
        <thead>
          <tr className="bg-[#1f3a5f] text-white">
            <th className={`${th} text-left`}>S.No</th>
            <th className={`${th} text-left`}>Name of Item</th>
            <th className={`${th} text-left`}>HSN / SAC</th>
            <th className={`${th} text-right`}>Quantity</th>
            <th className={`${th} text-right`}>Rate</th>
            <th className={`${th} text-right`}>Amount (Rs)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={td}>1</td>
            <td className={td}>{m.material}</td>
            <td className={td}>{m.details.hsnSac || "-"}</td>
            <td className={`${td} text-right`}>{fmt(m.qty)}</td>
            <td className={`${td} text-right`}>{fmt(m.rate)}</td>
            <td className={`${td} text-right`}>{fmt(m.qty * m.rate)}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 flex justify-end">
        <div className="w-96 text-[12px]">
          <div className={line}><span>Amount</span><span>Rs {fmt(m.qty * m.rate)}</span></div>
          {showLoss && <div className={line}><span>Less: loss in transit ({fmt(m.loss)} T at Rs {fmt(m.rate)})</span><span>- Rs {fmt(m.loss * m.rate)}</span></div>}
          <div className={line}><span>Taxable value</span><span>Rs {fmt(m.taxable)}</span></div>
          {interState ? (
            <div className={line}><span>IGST</span><span>Rs {fmt(m.gstAmount)}</span></div>
          ) : (
            <>
              <div className={line}><span>CGST</span><span>Rs {fmt(halfGst)}</span></div>
              <div className={line}><span>SGST</span><span>Rs {fmt(halfGst)}</span></div>
            </>
          )}
          <div className="flex justify-between bg-[#eef3f8] py-1.5 font-bold text-[#1f3a5f]"><span>Invoice total</span><span>Rs {fmt(m.total)}</span></div>
        </div>
      </div>
    </>
  );
}

function InvoicePayments({ m, canPay }: { m: Movement; canPay: boolean }) {
  const payments = useErp((s) => s.customerPayments);
  const record = useErp((s) => s.recordCustomerPayment);
  const mine = payments.filter((p) => p.movementId === m.id);
  const balance = invoiceBalance(m, payments);
  const tdsTotal = invoiceTdsTotal(m, payments);
  const [form, setForm] = useState({ date: TODAY, amount: "", tds: "", mode: PAY_MODES[0] ?? "", ref: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const err = record({ siteId: m.siteId, movementId: m.id, date: form.date, amount: num(form.amount), tds: num(form.tds), mode: form.mode, ref: form.ref });
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: `Payment of Rs ${fmt(num(form.amount))}${num(form.tds) > 0 ? ` + TDS Rs ${fmt(num(form.tds))}` : ""} recorded` });
      setForm({ ...form, amount: "", tds: "", ref: "" });
    }
  }
  const th = "border border-[#9aa6b5] bg-[#e8edf3] px-2 py-1 text-left";
  const td = "border border-[#c9d1db] px-2 py-1";
  return (
    <div className="no-print mx-auto mb-3 w-full max-w-[860px] bg-white p-3 text-[12px]">
      <div className="mb-2 flex flex-wrap gap-4 font-bold text-[#1f3a5f]">
        <span>Invoice total: Rs {fmt(m.total)}</span>
        <span>Paid: Rs {fmt(m.total - balance - tdsTotal)}</span>
        <span>TDS Deducted: Rs {fmt(tdsTotal)}</span>
        <span>Balance: Rs {fmt(balance)}</span>
      </div>
      {mine.length === 0 ? (
        <div className="text-[#5b6675]">No payments or TDS recorded against this invoice yet.</div>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Date</th>
              <th className={th}>Mode</th>
              <th className={th}>Reference</th>
              <th className={`${th} text-right`}>Amount (Rs)</th>
              <th className={`${th} text-right`}>TDS (Rs)</th>
            </tr>
          </thead>
          <tbody>
            {mine.map((p) => (
              <tr key={p.id}>
                <td className={td}>{p.date}</td>
                <td className={td}>{p.mode}</td>
                <td className={td}>{p.ref}</td>
                <td className={`${td} text-right`}>{fmt(p.amount)}</td>
                <td className={`${td} text-right`}>{p.tds ? fmt(p.tds) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {balance > 0.005 && (
        <form onSubmit={submit} className="mt-3 grid gap-2 border-t border-[#c9d1db] pt-3 md:grid-cols-6">
          <input type="date" aria-label="Payment date" className={input} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <input aria-label="Amount (Rs)" placeholder="Amount (Rs)" className={input} inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input aria-label="TDS (Rs)" placeholder="TDS (Rs, optional)" className={input} inputMode="decimal" value={form.tds} onChange={(e) => setForm({ ...form, tds: e.target.value })} />
          <select aria-label="Mode" className={input} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
            {PAY_MODES.map((o) => <option key={o}>{o}</option>)}
          </select>
          <input aria-label="Reference" placeholder="Reference (UTR / Cheque No.)" className={input} value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
          <button type="submit" disabled={!canPay} className="border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white disabled:opacity-40">Record Payment / TDS</button>
        </form>
      )}
      {!canPay && <div className="mt-2 text-[#5b6675]">Only the owner or accountant can record customer payments and TDS.</div>}
      {msg && <div className="mt-2"><Msg tone={msg.tone}>{msg.text}</Msg></div>}
    </div>
  );
}

function InvoiceModal({ m, onClose, canPay, sites }: { m: Movement; onClose: () => void; canPay: boolean; sites: SiteInfo[] }) {
  const site = sites.find((s) => s.id === m.siteId);
  const siteGst = useErp((s) => s.siteGst);
  const payments = useErp((s) => s.customerPayments);
  const setMovementSignature = useErp((s) => s.setMovementSignature);
  const tdsTotal = invoiceTdsTotal(m, payments);
  const dispatches = m.dispatches ?? [];
  const hasDispatch = dispatches.length > 0;
  const tareTotal = dispatches.reduce((a, x) => a + x.tare, 0);
  const [view, setView] = useState<"invoice" | "report" | "both">(hasDispatch ? "both" : "invoice");
  const [signOpen, setSignOpen] = useState(false);
  const showInvoice = !hasDispatch || view !== "report";
  const showReport = hasDispatch && view !== "invoice";
  const d = m.details;
  const isStock = m.kind === "stockyard";
  const isOwn = m.kind === "own";
  const weights = d.gross ? `Gross ${d.gross} T, Tare ${d.tare || "-"} T, Net ${fmt(m.qty)} T` : "";
  const sourceLabel = m.source === "stockyard" ? `Stockyard (${m.sourceYard})` : `${site?.name ?? ""}, ${site?.place ?? ""}`;
  const interState = isInterState({
    sourceGstin: siteGst[m.siteId]?.gstin,
    sourcePlace: site?.place,
    buyerGstin: d.gstin,
    destination: d.shipTo || d.billTo,
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 print:static print:bg-white print:p-0">
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .print-area, .print-area * { visibility: visible !important; }
        .print-area { position: absolute; left: 0; top: 0; width: 100%; }
        .invoice-sheet { box-shadow: none !important; margin: 0 !important; }
        .invoice-sheet + .invoice-sheet { break-before: page; }
        .no-print { display: none !important; }
      }`}</style>
      <div className="mx-auto w-full max-w-[860px]">
        <div className="no-print sticky top-0 z-20 mb-2 flex items-center justify-between bg-white px-3 py-2 shadow">
          <span className="text-[13px] font-bold text-[#1f3a5f]">{docTitle(m)} - {m.docNo}</span>
          <div className="flex items-center gap-2">
            {hasDispatch && (
              <div className="flex border border-[#9aa6b5] text-[11px]">
                {([["invoice", "Invoice"], ["report", "Dispatch Report"], ["both", "Invoice + Report"]] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setView(k)} className={`px-2 py-1 ${view === k ? "bg-[#1f3a5f] text-white" : "bg-white hover:bg-[#fff3c4]"}`}>{l}</button>
                ))}
              </div>
            )}
            <button onClick={() => window.print()} className="flex items-center gap-1 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white">
              <Icons.IconDownload size={14} />{!hasDispatch ? "Download PDF" : view === "invoice" ? "Download Invoice" : view === "report" ? "Download Dispatch Report" : "Download Invoice + Report"}
            </button>
            <button onClick={onClose} aria-label="Close" className="border border-[#9aa6b5] bg-white p-1 hover:bg-[#fff3c4]">
              <Icons.IconX size={16} />
            </button>
          </div>
        </div>

        {m.kind === "customer" && <InvoicePayments m={m} canPay={canPay} />}
        {!m.signature && (
          <div className="no-print mx-auto mb-3 w-full max-w-[860px] bg-white p-3 text-[12px]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1f3a5f]">On-the-spot Signature</span>
              <button type="button" onClick={() => setSignOpen(!signOpen)} className={btn}>{signOpen ? "Hide Signature Pad" : "Sign Invoice Now"}</button>
            </div>
            {signOpen && (
              <div className="mt-2">
                <SignaturePad value={m.signature} onChange={(sig) => { if (sig) setMovementSignature(m.id, sig); }} />
              </div>
            )}
          </div>
        )}

        <div className="print-area space-y-4">
          {showInvoice && (
            <SheetFrame title={docTitle(m)} note="Original for Buyer" site={site} gst={siteGst[m.siteId]}>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-[#eef3f8] px-3 py-2 text-[12px]">
                <span><b className="text-[#1f3a5f]">Source:</b> {sourceLabel}</span>
                <span><b className="text-[#1f3a5f]">Material:</b> {m.material}</span>
              </div>

              <div className="mt-3 grid gap-x-8 md:grid-cols-2">
                <div>
                  <DocLine label={isStock ? "Challan No." : "Invoice No."} value={isStock ? m.docNo : d.invoiceNo || m.docNo} />
                  <DocLine label={isStock ? "Challan Date" : "Invoice Date"} value={isStock ? d.challanDate || m.date : d.invoiceDate || m.date} />
                  {!isOwn && !hasDispatch && <DocLine label="Vehicle No." value={m.vehicle} />}
                  {isStock && <DocLine label="Transporter Name" value={d.transporter} />}
                  {!isStock && !isOwn && !hasDispatch && <DocLine label="LR No(s)." value={d.lrNo} />}
                  {hasDispatch && <DocLine label="Weight of Vehicles (T)" value={fmt(tareTotal)} />}
                  {!isStock && !isOwn && !hasDispatch && <DocLine label="Builty No." value={d.biltyNo} />}
                </div>
                <div>
                  <DocLine label={isStock ? "Stockyard" : isOwn ? "Destination" : "Customer"} value={m.target} />
                  {!isStock && !isOwn && <DocLine label="Buyer GSTIN" value={d.gstin} />}
                  {!isStock && <DocLine label="PO No." value={d.poNo} />}
                  {!isStock && !isOwn && !hasDispatch && <DocLine label="ETP No." value={d.etpNo} />}
                </div>
              </div>

              {!isStock && (
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <div className="border border-[#c9d3df] p-2 text-[12px]">
                    <div className="mb-1 font-bold text-[#1f3a5f]">Bill To</div>
                    <div className="whitespace-pre-line">{d.billTo || "-"}</div>
                  </div>
                  <div className="border border-[#c9d3df] p-2 text-[12px]">
                    <div className="mb-1 font-bold text-[#1f3a5f]">Ship To</div>
                    <div className="whitespace-pre-line">{d.shipTo || "-"}</div>
                  </div>
                </div>
              )}

              {hasDispatch ? <VehicleInvoiceBody m={m} interState={interState} /> : (<>
                <table className="mt-4 w-full border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#1f3a5f] text-white">
                      <th className="border border-[#1f3a5f] px-2 py-1 text-left">S.No</th>
                      <th className="border border-[#1f3a5f] px-2 py-1 text-left">Name of Item</th>
                      <th className="border border-[#1f3a5f] px-2 py-1 text-left">HSN / SAC</th>
                      <th className="border border-[#1f3a5f] px-2 py-1 text-right">Quantity</th>
                      <th className="border border-[#1f3a5f] px-2 py-1 text-right">Rate</th>
                      <th className="border border-[#1f3a5f] px-2 py-1 text-right">Amount (Rs)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-[#c9d3df] px-2 py-1">1</td>
                      <td className="border border-[#c9d3df] px-2 py-1">
                        {m.material}
                        {weights && <div className="text-[10px] text-[#5b6675]">{weights}</div>}
                      </td>
                      <td className="border border-[#c9d3df] px-2 py-1">{d.hsnSac || "-"}</td>
                      <td className="border border-[#c9d3df] px-2 py-1 text-right">{fmt(m.qty)}</td>
                      <td className="border border-[#c9d3df] px-2 py-1 text-right">{fmt(m.rate)}</td>
                      <td className="border border-[#c9d3df] px-2 py-1 text-right">{fmt(m.qty * m.rate)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="mt-3 flex justify-end">
                  <div className="w-72 text-[12px]">
                    <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>Amount</span><span>Rs {fmt(m.qty * m.rate)}</span></div>
                    {!isOwn && m.deductLoss !== false && m.loss > 0 && (
                      <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>Less: loss in transit ({fmt(m.loss)} T)</span><span>- Rs {fmt(m.loss * m.rate)}</span></div>
                    )}
                    <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>{isStock ? "Total Amount" : "Taxable value"}</span><span>Rs {fmt(m.taxable)}</span></div>
                    {!isStock && !isOwn && (
                      interState ? (
                        <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>IGST</span><span>Rs {fmt(m.gstAmount)}</span></div>
                      ) : (
                        <>
                          <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>CGST</span><span>Rs {fmt(m.gstAmount / 2)}</span></div>
                          <div className="flex justify-between border-b border-[#d5dde7] py-1"><span>SGST</span><span>Rs {fmt(m.gstAmount / 2)}</span></div>
                        </>
                      )
                    )}
                    <div className="flex justify-between bg-[#eef3f8] py-1.5 font-bold text-[#1f3a5f]"><span>{isStock || isOwn ? "Total Amount" : "Invoice total"}</span><span>Rs {fmt(isStock || isOwn ? m.taxable : m.total)}</span></div>
                    {tdsTotal > 0 && (
                      <>
                        <div className="flex justify-between border-b border-[#d5dde7] py-1 text-[#5b6675]"><span>Less: TDS Deducted</span><span>- Rs {fmt(tdsTotal)}</span></div>
                        <div className="flex justify-between py-1 font-bold text-[#1f3a5f]"><span>Net Payable after TDS</span><span>Rs {fmt(m.total - tdsTotal)}</span></div>
                      </>
                    )}
                  </div>
                </div>
              </>)}

              {!isStock && (
                <div className="mt-3 text-[11px] text-[#5b6675]">
                  E-way Bill: {m.gst["E-way Bill"].status} | E-invoice: {m.gst["E-invoice"].status}
                </div>
              )}
              {d.remarks?.trim() && <div className="mt-2 text-[12px]"><b>Remarks:</b> {d.remarks}</div>}
              {(m.footnote || d.footnote)?.trim() && (
                <div className="mt-3 border-t border-[#d5dde7] pt-2 text-[11px] text-[#4a5668]">
                  <b>Note:</b> {m.footnote || d.footnote}
                  {hasDispatch && <span> &middot; Vehicles (1 to {dispatches.length}): {dispatches.map((x, idx) => `${idx + 1}. ${x.vehicleNo}`).join(", ")}</span>}
                </div>
              )}

              <div className="mt-10 flex justify-between text-[12px]">
                <div className="self-end border-t border-[#1b2430] pt-1">Receiver&apos;s Signature</div>
                <div className="text-right">
                  <div className="font-semibold">For {site?.name || "SHRI ANAND GROUP"}</div>
                  {m.signature ? (
                    <img src={m.signature} alt="Authorised Signature" className="ml-auto mt-1 h-12 object-contain" />
                  ) : (
                    <div className="mt-8" />
                  )}
                  <div className="border-t border-[#1b2430] pt-1">Authorised Signatory</div>
                </div>
              </div>
            </SheetFrame>
          )}
          {showReport && <DispatchReport m={m} sites={sites} siteGst={siteGst} />}
        </div>
      </div>
    </div>
  );
}

const PAY_MODES = ["NEFT / RTGS", "Cheque", "Cash", "UPI"];
function historyColumns(siteId: number, canGst: boolean, openId: string | null, setOpenId: (id: string | null) => void, payments: CustomerPayment[]): Column<Movement>[] {
  const labelOf = (m: Movement) => (m.kind === "customer" ? "Customer sale" : m.kind === "stockyard" ? "Stockyard (challan)" : "Own location");
  return [
    { header: "Date", value: (m) => m.date },
    { header: "Type", value: (m) => labelOf(m) + (m.siteId === siteId ? "" : " (incoming)"), cell: (m) => `${labelOf(m)}${m.siteId === siteId ? "" : " (incoming)"}` },
    { header: "Source", value: (m) => (m.source === "stockyard" ? `Stockyard: ${m.sourceYard}` : "Production") },
    { header: "Party / Destination", value: (m) => m.target },
    { header: "Doc No.", value: (m) => m.docNo },
    { header: "Vehicle", value: (m) => m.vehicle ?? "-" },
    { header: "Qty (T)", value: (m) => m.qty, cell: (m) => fmt(m.qty), align: "right" },
    { header: "Loss (T)", value: (m) => m.loss, cell: (m) => fmt(m.loss), align: "right" },
    { header: "Rate", value: (m) => m.rate, cell: (m) => fmt(m.rate), align: "right" },
    { header: "Taxable", value: (m) => m.taxable, cell: (m) => fmt(m.taxable), align: "right" },
    { header: "GST", value: (m) => m.gstAmount, cell: (m) => (m.kind === "stockyard" ? "-" : `${fmt(m.gstAmount)} (${m.gstRate}%)`), align: "right" },
    { header: "Invoice Total", value: (m) => (m.kind === "stockyard" ? m.taxable : m.total), cell: (m) => <b>{fmt(m.kind === "stockyard" ? m.taxable : m.total)}</b>, align: "right" },
    {
      header: "Customer payments received",
      value: (m) => (m.kind === "customer" ? m.total - invoiceBalance(m, payments) : 0),
      cell: (m) => (m.kind === "customer" ? fmt(m.total - invoiceBalance(m, payments)) : "-"),
      align: "right",
    },
    {
      header: "Balance",
      value: (m) => (m.kind === "customer" ? invoiceBalance(m, payments) : 0),
      cell: (m) => (m.kind === "customer" ? <b>{fmt(invoiceBalance(m, payments))}</b> : "-"),
      align: "right",
    },
    { header: "Status", value: (m) => m.status },
    { header: "E-way / E-invoice", value: () => "", cell: (m) => (m.kind !== "stockyard" && m.siteId === siteId ? <GstCell m={m} canGst={canGst} /> : "-") },
    { header: "", value: () => "", cell: (m) => <button onClick={() => setOpenId(openId === m.id ? null : m.id)} className={btn}>View</button> },
  ];
}

function History({ movements, siteId, canGst, canPay, sites }: { movements: Movement[]; siteId: number; canGst: boolean; canPay: boolean; sites: SiteInfo[] }) {
  const receive = useErp((s) => s.receiveTransfer);
  const payments = useErp((s) => s.customerPayments);
  const [openId, setOpenId] = useState<string | null>(null);
  const incoming = movements.filter((m) => m.kind === "own" && m.toSiteId === siteId && m.status === "In Transit");
  const opened = movements.find((m) => m.id === openId);

  return (
    <div className="space-y-3">
      {incoming.length > 0 && (
        <div className="lg-panel">
          <div className="lg-panel-h">Incoming transfers awaiting receipt</div>
          <DataTable
            rows={incoming}
            rowKey={(m) => m.id}
            dateOf={(m) => m.date}
            columns={[
              { header: "Date", value: (m) => m.date },
              { header: "Doc No.", value: (m) => m.docNo },
              { header: "From", value: (m) => sites.find((s) => s.id === m.siteId)?.name ?? "" },
              { header: "Vehicle", value: (m) => m.vehicle ?? "-" },
              { header: "Qty (T)", value: (m) => m.qty - m.loss, cell: (m) => fmt(m.qty - m.loss), align: "right" },
              { header: "Status", value: (m) => m.status, cell: () => <Badge className="border-amber-400 bg-amber-100 text-amber-800">In Transit</Badge> },
              { header: "", value: () => "", cell: (m) => <button disabled={!canGst} onClick={() => receive(m.id)} className={btn}>Confirm Receipt</button> },
            ]}
          />
        </div>
      )}
      {opened && <InvoiceModal m={opened} onClose={() => setOpenId(null)} canPay={canPay} sites={sites} />}
      <div className="lg-panel">
        <div className="lg-panel-h">Movement history</div>
        {movements.length === 0 ? (
          <div className="p-3 text-[12px] text-[#5b6675]">No movements recorded yet for this location.</div>
        ) : (
          <DataTable
            rows={movements}
            rowKey={(m) => m.id}
            dateOf={(m) => m.date}
            columns={historyColumns(siteId, canGst, openId, setOpenId, payments)}
          />
        )}
      </div>
    </div>
  );
}

export default function SitePage() {
  const { id } = useParams();
  const sites = useErp((s) => s.sites);
  const site = sites.find((s) => String(s.id) === id);
  const session = useSession();
  const days = useErp((s) => s.days);
  const movements = useErp((s) => s.movements);
  const setTestStatus = useErp((s) => s.setTestStatus);
  const recordRoyaltyEntry = useErp((s) => s.recordRoyaltyEntry);
  const royaltyEntries = useErp((s) => s.royaltyEntries);
  const parties = useErp((s) => s.parties);
  const items = useErp((s) => s.items);
  const addItem = useErp((s) => s.addItem);
  const yards = useErp((s) => s.yards);
  const addStockyard = useErp((s) => s.addStockyard);
  const minStock = useErp((s) => s.minStock);
  const setMinStock = useErp((s) => s.setMinStock);
  const [minMsg, setMinMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [minInput, setMinInput] = useState("");
  const createMovement = useErp((s) => s.createMovement);
  const [tab, setTab] = useState<Tab>("prod");
  const [salesSection, setSalesSection] = useState<"invoice" | "notes">("invoice");
  const [dest, setDest] = useState<Dest | null>(null);
  const [mode, setMode] = useState<"vehicle" | "direct">("vehicle");
  const notes = useErp((s) => s.notes);
  const addNote = useErp((s) => s.addNote);
  const [noteForm, setNoteForm] = useState<{ kind: NoteKind; noteNo: string; date: string; customer: string; invoiceNo: string; amount: string; gstRate: string; reason: string }>({
    kind: "Debit Note",
    noteNo: "",
    date: TODAY,
    customer: "",
    invoiceNo: "",
    amount: "",
    gstRate: "0",
    reason: "",
  });
  const [noteMsg, setNoteMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<"All" | TestStatus>("All");
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [royPeriod, setRoyPeriod] = useState<"monthly" | "yearly">("monthly");
  const [roy, setRoy] = useState<{ kind: "Paid" | "Opening"; date: string; qty: string; challan: string; ref: string; document: string }>({ kind: "Paid", date: "", qty: "", challan: "", ref: "", document: "" });
  const [royMsg, setRoyMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [prod, setProd] = useState({ date: "", material: "", produced: "" });
  const [prodMsg, setProdMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [newMatOpen, setNewMatOpen] = useState(false);
  const [newMat, setNewMat] = useState({ name: "", code: "2701", gstRate: "5" });
  const [newYardOpen, setNewYardOpen] = useState(false);
  const [newYard, setNewYard] = useState({ name: "", capacity: "", opening: "" });
  const [yardMsg, setYardMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const addProductionDay = useErp((s) => s.addProductionDay);

  if (!site) return <p>Location not found.</p>;

  const p = perms(session?.role);
  const totals = siteTotals(days, site.id);
  const siteDays = days.filter((d) => d.siteId === site.id);
  const available = poolFor({ days, movements }, site.id);
  const yardBalances = yards.map((y) => ({ name: y.name, closing: yardClosing(y, movements) }));
  const totalYardStock = yardBalances.reduce((a, y) => a + y.closing, 0);
  const blocked = available <= 0;
  const customerBlocked = available <= 0 && totalYardStock <= 0;
  const siteMoves = movements.filter((m) => m.siteId === site.id || m.toSiteId === site.id);
  const shownDays = siteDays.filter((d) => statusFilter === "All" || d.testStatus === statusFilter);
  const royBalance = royaltyBalance({ days, royaltyEntries }, site.id);
  const siteRoyalty = royaltyEntries.filter((e) => e.siteId === site.id);
  const royOpening = siteRoyalty.filter((e) => e.kind === "Opening").reduce((a, e) => a + e.qty, 0);
  const royPaid = siteRoyalty.filter((e) => e.kind === "Paid").reduce((a, e) => a + e.qty, 0);
  const royMonths = royaltyMonthly({ days, royaltyEntries }, site.id);
  const royYears = royaltyYearly({ days, royaltyEntries }, site.id);
  const materialOptions = [...new Set([site.mineral, ...items.filter((i) => i.kind === "Goods").map((i) => i.name)])];
  const selectedMaterial = prod.material || site.mineral;

  const yardNames = yards.map((y) => y.name);

  const forms: Record<Dest, FormCfg> = {
    customer: directForm(site.id, site.mineral, createMovement, parties, items, yardBalances),
    stockyard: stockyardForm(site.id, site.mineral, createMovement, yardNames),
    own: ownForm(site.id, site.name, site.mineral, createMovement, sites, items),
  };

  const submitProductionDay = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDate(prod.date);
    const err = addProductionDay({
      siteId: site.id,
      date: parsed ? fmtDmy(parsed) : "",
      material: selectedMaterial,
      produced: num(prod.produced),
    });
    if (err) setProdMsg({ tone: "err", text: err });
    else {
      setProdMsg({ tone: "ok", text: `Production day ${fmtDmy(parsed!)} (${selectedMaterial}) added. It is pending material testing.` });
      setProd({ date: "", material: selectedMaterial, produced: "" });
    }
  };

  const submitNewMaterial = (e: FormEvent) => {
    e.preventDefault();
    const err = addItem({ name: newMat.name, description: "", kind: "Goods", code: newMat.code, gstRate: num(newMat.gstRate) });
    if (err) setProdMsg({ tone: "err", text: err });
    else {
      const created = newMat.name.trim();
      setProd({ ...prod, material: created });
      setNewMat({ name: "", code: "2701", gstRate: "5" });
      setNewMatOpen(false);
      setProdMsg({ tone: "ok", text: `Material ${created} created and selected` });
    }
  };

  const submitRoyalty = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDate(roy.date);
    const err = recordRoyaltyEntry({
      siteId: site.id,
      kind: roy.kind,
      date: parsed ? fmtDmy(parsed) : "",
      qty: num(roy.qty),
      challan: roy.challan,
      ref: roy.ref,
      document: roy.document,
    });
    if (err) setRoyMsg({ tone: "err", text: err });
    else {
      setRoyMsg({ tone: "ok", text: `Royalty of ${fmt(num(roy.qty))} T recorded` });
      setRoy({ kind: "Paid", date: "", qty: "", challan: "", ref: "", document: "" });
    }
  };

  const tabs: [Tab, string][] = [
    ["prod", "Production Dashboard"],
    ["test", "Material Testing"],
    ["royalty", "Royalty"],
    ["sales", "Invoice / Debit & Credit Note"],
    ["att", "Attendance"],
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[15px] font-bold text-[#1f3a5f]"><Icons.IconMapPin size={20} />{site.name} - {site.mineral}</div>
      <div className="flex flex-wrap gap-1 border-b border-[#9aa6b5]">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`border border-b-0 px-3 py-1 text-[12px] ${tab === k ? "bg-white font-bold" : "bg-[#e8edf3] hover:bg-[#fff3c4]"}`}>{l}</button>
        ))}
      </div>

      {tab === "prod" && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ["Opening Balance", `${fmt(royOpening)} T`],
              ["Total Extracted", `${fmt(totals.produced)} T`],
              ["Pending Material Testing", `${fmt(totals.pendingTest)} T`],
              ["Available for Sale / Transfer", `${fmt(available)} T`],
              ["Closing Balance (Royalty)", `${fmt(royBalance)} T`],
            ].map(([k, v]) => (
              <div key={k} className="lg-panel"><div className="lg-panel-h">{k}</div><div className="px-3 py-2 text-xl font-bold text-[#1f3a5f]">{v}</div></div>
            ))}
          </div>

          <div className="lg-panel p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#1f3a5f]">Add Production Day Entry</span>
              <button type="button" onClick={() => setNewMatOpen(!newMatOpen)} className={btn}>{newMatOpen ? "Cancel New Material" : "+ Add Material"}</button>
            </div>
            {!p.produce && <div className="mb-2 text-[12px] text-[#5b6675]">Only the owner or site in-charge can add production days.</div>}
            <div className="mb-2 flex flex-wrap gap-4 text-[12px] text-[#1f3a5f]">
              <span>Opening Royalty Balance: <b>{fmt(royOpening)} T</b></span>
              <span>Royalty Balance Available: <b>{fmt(royBalance)} T</b></span>
              <span>Monthly Production ({royMonths[royMonths.length - 1]?.month ?? "Current"}): <b>{fmt(royMonths[royMonths.length - 1]?.consumed ?? totals.produced)} T</b></span>
            </div>
            {newMatOpen && (
              <form onSubmit={submitNewMaterial} className="mb-3 grid max-w-xl gap-2 border border-[#c9d3df] bg-[#f4f7fb] p-2 md:grid-cols-4">
                <input className={input} placeholder="Material (e.g. Laterite)" value={newMat.name} onChange={(e) => setNewMat({ ...newMat, name: e.target.value })} />
                <input className={input} placeholder="HSN Code" value={newMat.code} onChange={(e) => setNewMat({ ...newMat, code: e.target.value })} />
                <input className={input} placeholder="GST %" value={newMat.gstRate} onChange={(e) => setNewMat({ ...newMat, gstRate: e.target.value })} />
                <button type="submit" className={btn}>Save Material</button>
              </form>
            )}
            <form onSubmit={submitProductionDay} className="max-w-xl">
              <Row label="Production Date"><input type="date" className={input} value={prod.date} onChange={(e) => setProd({ ...prod, date: e.target.value })} /></Row>
              <Row label="Material">
                <select className={input} value={selectedMaterial} onChange={(e) => setProd({ ...prod, material: e.target.value })}>
                  {materialOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </Row>
              <Row label="Produced Quantity (T)"><input className={input} inputMode="decimal" value={prod.produced} onChange={(e) => setProd({ ...prod, produced: e.target.value })} /></Row>
              {prodMsg && <Msg tone={prodMsg.tone}>{prodMsg.text}</Msg>}
              <button type="submit" disabled={!p.produce} className="mt-3 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white disabled:opacity-40">Add Production Day</button>
            </form>
          </div>

          <div className="lg-panel">
            <div className="lg-panel-h flex items-center justify-between">
              <span>Day-wise Production Status</span>
              <label className="flex items-center gap-2 text-[11px] font-normal">
                Testing status:
                <select className="h-6 border border-[#9aa6b5] bg-white px-1 text-[11px]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "All" | TestStatus)}>
                  <option>All</option>
                  {TEST_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            </div>
            <DataTable
              rows={shownDays}
              rowKey={(d) => d.date}
              dateOf={(d) => d.date}
              columns={[
                { header: "Date", value: (d) => d.date },
                { header: "Material", value: (d) => d.material },
                { header: "Produced (T)", value: (d) => d.produced, cell: (d) => fmt(d.produced), align: "right" },
                { header: "Testing Status", value: (d) => d.testStatus, cell: (d) => <Badge className={TEST_STYLE[d.testStatus]}>{d.testStatus}</Badge> },
                { header: "Royalty Paid (T)", value: (d) => d.royaltyPaid, cell: (d) => fmt(d.royaltyPaid), align: "right" },
                { header: "Royalty Due (T)", value: (d) => d.royaltyDue, cell: (d) => fmt(d.royaltyDue), align: "right" },
                { header: "Royalty Status", value: (d) => royaltyStatus(d), cell: (d) => <Badge className={ROYALTY_STYLE[royaltyStatus(d)]}>{royaltyStatus(d)}</Badge> },
                { header: "Eligible (T)", value: (d) => (d.testStatus === "Approved" ? d.royaltyPaid : 0), cell: (d) => <b>{fmt(d.testStatus === "Approved" ? d.royaltyPaid : 0)}</b>, align: "right" },
              ]}
            />
          </div>

          <div className="lg-panel p-3 text-[12px]">
            Eligible for sale or transfer = approved testing and royalty already paid. Currently available at this location: <b>{fmt(available)} T</b> (after dispatches and receipts).
          </div>
        </>
      )}

      {tab === "test" && (
        <div className="lg-panel">
          <div className="lg-panel-h">Material Testing - {site.name}</div>
          {testMsg && <div className="m-2"><Msg tone="err">{testMsg}</Msg></div>}
          {!p.test && <div className="m-2 text-[12px] text-[#5b6675]">Your role can view testing status only.</div>}
          <DataTable
            rows={siteDays}
            rowKey={(d) => d.date}
            dateOf={(d) => d.date}
            columns={[
              { header: "Date", value: (d) => d.date },
              { header: "Material", value: (d) => d.material },
              { header: "Produced (T)", value: (d) => d.produced, cell: (d) => fmt(d.produced), align: "right" },
              { header: "Current Status", value: (d) => d.testStatus, cell: (d) => <Badge className={TEST_STYLE[d.testStatus]}>{d.testStatus}</Badge> },
              {
                header: "Set Status",
                value: () => "",
                cell: (d) => (
                  <select
                    disabled={!p.test}
                    className="h-6 border border-[#9aa6b5] bg-white px-1 text-[11px] disabled:opacity-50"
                    value={d.testStatus}
                    onChange={(e) => setTestMsg(setTestStatus(site.id, d.date, e.target.value as TestStatus, session?.name ?? ""))}
                  >
                    {TEST_STATUSES.map((s) => (
                      <option key={s} disabled={(s === "Approved" || s === "Rejected") && !p.approve}>{s}</option>
                    ))}
                  </select>
                ),
              },
              { header: "Approved By", value: (d) => d.approvedBy ?? "-" },
            ]}
          />
        </div>
      )}

      {tab === "royalty" && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Opening Balance", `${fmt(royOpening)} T`],
              ["Purchased / Paid", `${fmt(royPaid)} T`],
              ["Consumed by Production", `${fmt(totals.produced)} T`],
              ["Closing Balance", `${fmt(royBalance)} T`],
            ].map(([k, v]) => (
              <div key={k} className="lg-panel"><div className="lg-panel-h">{k}</div><div className="px-3 py-2 text-xl font-bold text-[#1f3a5f]">{v}</div></div>
            ))}
          </div>
          <div className="lg-panel">
            <div className="lg-panel-h flex items-center justify-between">
              <span>{royPeriod === "monthly" ? "Monthly" : "Yearly"} Royalty Statement ({site.name})</span>
              <div className="flex border border-[#9aa6b5] text-[11px] font-normal">
                <button type="button" onClick={() => setRoyPeriod("monthly")} className={`px-2 py-0.5 ${royPeriod === "monthly" ? "bg-[#1f3a5f] text-white" : "bg-white hover:bg-[#fff3c4]"}`}>Monthly</button>
                <button type="button" onClick={() => setRoyPeriod("yearly")} className={`px-2 py-0.5 ${royPeriod === "yearly" ? "bg-[#1f3a5f] text-white" : "bg-white hover:bg-[#fff3c4]"}`}>Yearly</button>
              </div>
            </div>
            {royPeriod === "monthly" ? (
              <DataTable
                rows={royMonths}
                rowKey={(r) => r.month}
                dateOf={(r) => r.month}
                columns={[
                  { header: "Month", value: (r) => r.month },
                  { header: "Opening (T)", value: (r) => r.opening, cell: (r) => fmt(r.opening), align: "right" },
                  { header: "Purchased (T)", value: (r) => r.purchased, cell: (r) => fmt(r.purchased), align: "right" },
                  { header: "Consumed (T)", value: (r) => r.consumed, cell: (r) => fmt(r.consumed), align: "right" },
                  { header: "Closing (T)", value: (r) => r.closing, cell: (r) => <b>{fmt(r.closing)}</b>, align: "right" },
                ]}
              />
            ) : (
              <DataTable
                rows={royYears}
                rowKey={(r) => r.year}
                columns={[
                  { header: "Year", value: (r) => r.year },
                  { header: "Opening (T)", value: (r) => r.opening, cell: (r) => fmt(r.opening), align: "right" },
                  { header: "Purchased (T)", value: (r) => r.purchased, cell: (r) => fmt(r.purchased), align: "right" },
                  { header: "Consumed (T)", value: (r) => r.consumed, cell: (r) => fmt(r.consumed), align: "right" },
                  { header: "Closing (T)", value: (r) => r.closing, cell: (r) => <b>{fmt(r.closing)}</b>, align: "right" },
                ]}
              />
            )}
          </div>
          <div className="lg-panel p-3">
            <div className="mb-2 text-[13px] font-bold text-[#1f3a5f]">Record Royalty Payment</div>
            {!p.pay && <div className="mb-2 text-[12px] text-[#5b6675]">Only the owner or accountant can record royalty.</div>}
            <form onSubmit={submitRoyalty} className="max-w-xl">
              <Row label="Entry Type">
                <select className={input} value={roy.kind} onChange={(e) => setRoy({ ...roy, kind: e.target.value as "Paid" | "Opening" })}>
                  <option value="Paid">Royalty paid to government</option>
                  <option value="Opening">Opening balance</option>
                </select>
              </Row>
              <Row label="Payment Date"><input type="date" className={input} value={roy.date} onChange={(e) => setRoy({ ...roy, date: e.target.value })} /></Row>
              <Row label="Quantity (T)"><input className={input} inputMode="decimal" value={roy.qty} onChange={(e) => setRoy({ ...roy, qty: e.target.value })} /></Row>
              <Row label="Client / Govt Challan No."><input className={input} value={roy.challan} onChange={(e) => setRoy({ ...roy, challan: e.target.value })} /></Row>
              <Row label="Payment Reference No."><input className={input} value={roy.ref} onChange={(e) => setRoy({ ...roy, ref: e.target.value })} /></Row>
              <Row label="Attach Document"><input type="file" className={input} onChange={(e) => setRoy({ ...roy, document: e.target.files?.[0]?.name ?? "" })} /></Row>
              {royMsg && <Msg tone={royMsg.tone}>{royMsg.text}</Msg>}
              <button type="submit" disabled={!p.pay} className="mt-3 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white disabled:opacity-40">Record Royalty</button>
            </form>
          </div>
          <div className="lg-panel">
            <div className="lg-panel-h">Royalty Ledger &amp; Documents</div>
            <DataTable
              rows={siteRoyalty}
              rowKey={(e) => e.id}
              dateOf={(e) => e.date}
              columns={[
                { header: "Date", value: (e) => e.date || "-" },
                { header: "Entry", value: (e) => (e.kind === "Opening" ? "Opening balance" : "Royalty paid") },
                { header: "Qty (T)", value: (e) => e.qty, cell: (e) => fmt(e.qty), align: "right" },
                { header: "Challan / Client No.", value: (e) => e.challan || "-" },
                { header: "Reference No.", value: (e) => e.ref },
                { header: "Document", value: (e) => e.document || "-" },
              ]}
            />
          </div>
        </>
      )}

      {tab === "sales" && (
        <>
          <div className="flex flex-wrap gap-2 border border-[#c9d3df] bg-[#eef3f8] p-2 text-[12px]">
            <button
              type="button"
              onClick={() => setSalesSection("invoice")}
              className={`border px-3 py-1 font-semibold ${salesSection === "invoice" ? "border-[#16304f] bg-[#1f3a5f] text-white" : "border-[#9aa6b5] bg-white text-[#1f3a5f] hover:bg-[#fff3c4]"}`}
            >
              1. Invoices
            </button>
            <button
              type="button"
              onClick={() => setSalesSection("notes")}
              className={`border px-3 py-1 font-semibold ${salesSection === "notes" ? "border-[#16304f] bg-[#1f3a5f] text-white" : "border-[#9aa6b5] bg-white text-[#1f3a5f] hover:bg-[#fff3c4]"}`}
            >
              2. Debit Note &amp; Credit Note
            </button>
          </div>

          {salesSection === "invoice" && (
            <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Total Produced", `${fmt(totals.produced)} T`],
              ["Approved (Eligible)", `${fmt(totals.approved)} T`],
              ["Pending Testing", `${fmt(totals.pendingTest)} T`],
              ["Available for Sale / Transfer", `${fmt(available)} T`],
            ].map(([k, v]) => (
              <div key={k} className="lg-panel"><div className="lg-panel-h">{k}</div><div className="px-3 py-2 text-xl font-bold text-[#1f3a5f]">{v}</div></div>
            ))}
          </div>

          <div className="lg-panel">
            <div className="lg-panel-h">Production Stock Breakdown (Day-wise)</div>
            {siteDays.length === 0 ? (
              <div className="p-3 text-[12px] text-[#5b6675]">No production entries yet. Add production in the Production Dashboard tab first.</div>
            ) : (
              <DataTable
                rows={siteDays}
                rowKey={(d) => d.date}
                dateOf={(d) => d.date}
                columns={[
                  { header: "Date", value: (d) => d.date },
                  { header: "Material", value: (d) => d.material },
                  { header: "Produced (T)", value: (d) => d.produced, cell: (d) => fmt(d.produced), align: "right" },
                  { header: "Testing Status", value: (d) => d.testStatus, cell: (d) => <Badge className={TEST_STYLE[d.testStatus]}>{d.testStatus}</Badge> },
                  { header: "Eligible for Sale (T)", value: (d) => (d.testStatus === "Approved" ? d.royaltyPaid : 0), cell: (d) => <b>{fmt(d.testStatus === "Approved" ? d.royaltyPaid : 0)}</b>, align: "right" },
                ]}
              />
            )}
          </div>

          <div className="lg-panel">
            <div className="lg-panel-h">Material Available for Sale / Transfer: {fmt(available)} T</div>
            {blocked && (
              <div className="m-2 border border-red-400 bg-red-50 p-2 text-[12px] text-red-800">
                No eligible production material at this location.
                {totals.pendingTest > 0
                  ? ` You have ${fmt(totals.pendingTest)} T in Pending Testing — approve it in the Material Testing tab to make it eligible for sale/transfer.`
                  : " Material must be produced, tested, approved, and royalty-paid before it can be sold or transferred from production."}
              </div>
            )}
            <form
              className="m-2 flex flex-wrap items-end gap-2 text-[12px]"
              onSubmit={(e) => {
                e.preventDefault();
                const err = setMinStock(site.id, minInput.trim() === "" ? null : num(minInput));
                if (err) setMinMsg({ tone: "err", text: err });
                else {
                  setMinMsg({ tone: "ok", text: minInput.trim() === "" ? "Minimum stock removed" : `Minimum stock set to ${fmt(num(minInput))} T` });
                  setMinInput("");
                }
              }}
            >
              <label className="flex flex-col gap-1">
                Minimum stock to keep at this location (T, optional){site.id in minStock && <span className="text-[11px] text-[#5b6675]">Current: {fmt(minStock[site.id]!)} T</span>}
                <input className={input} inputMode="decimal" value={minInput} placeholder="Not set" onChange={(e) => setMinInput(e.target.value)} />
              </label>
              <button type="submit" disabled={!p.move} className="h-7 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white disabled:opacity-40">Save</button>
              {minMsg && <div className="w-full"><Msg tone={minMsg.tone}>{minMsg.text}</Msg></div>}
            </form>
            <div className="grid gap-2 p-2 md:grid-cols-3">
              {([
                ["customer", "1. Direct transfer to customer", "Vehicle-wise or direct invoice (from Production or Stockyard)", customerBlocked],
                ["stockyard", "2. Transfer to stockyard", "Delivery challan; updates stockyard stock", blocked],
                ["own", "3. Transfer to own location (mine)", "Invoice; stock updates after receipt", blocked],
              ] as const).map(([k, l, d, isBlocked]) => (
                <button key={k} disabled={isBlocked || !p.move} onClick={() => setDest(k)} className={`border p-2 text-left text-[12px] disabled:opacity-40 ${dest === k ? "border-[#1f3a5f] bg-[#fff3c4]" : "border-[#c9d1db] bg-[#f3f6fa] hover:bg-[#fff3c4]"}`}>
                  <div className="font-bold text-[#1f3a5f]">{l}</div><div className="text-[11px] text-[#5b6675]">{d}</div>
                </button>
              ))}
            </div>
            <div className="border-t border-[#e3e8ee] px-2 py-2 text-[12px]">
              <button type="button" onClick={() => setNewYardOpen(!newYardOpen)} className={btn}>
                {newYardOpen ? "Hide Add Stockyard" : "+ Add Stockyard & Capacity for this Mine"}
              </button>
              {newYardOpen && (
                <form
                  className="mt-2 grid gap-2 md:grid-cols-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const err = addStockyard({ name: newYard.name, capacity: num(newYard.capacity), opening: num(newYard.opening), siteId: site.id });
                    if (err) setYardMsg({ tone: "err", text: err });
                    else {
                      setYardMsg({ tone: "ok", text: `Stockyard ${newYard.name.trim()} added for ${site.name}` });
                      setNewYard({ name: "", capacity: "", opening: "" });
                      setNewYardOpen(false);
                    }
                  }}
                >
                  <input className={input} placeholder="Stockyard name" value={newYard.name} onChange={(e) => setNewYard({ ...newYard, name: e.target.value })} />
                  <input className={input} inputMode="decimal" placeholder="Capacity (T)" value={newYard.capacity} onChange={(e) => setNewYard({ ...newYard, capacity: e.target.value })} />
                  <input className={input} inputMode="decimal" placeholder="Opening (T)" value={newYard.opening} onChange={(e) => setNewYard({ ...newYard, opening: e.target.value })} />
                  <button type="submit" className="h-7 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Stockyard</button>
                </form>
              )}
              {yardMsg && <Msg tone={yardMsg.tone}>{yardMsg.text}</Msg>}
            </div>
          </div>

          {dest === "customer" && (
            <div className="lg-panel p-3">
              <div className="mb-3 flex gap-4 text-[12px]">
                <label className="flex items-center gap-1"><input type="radio" checked={mode === "vehicle"} onChange={() => setMode("vehicle")} />Vehicle-wise invoice</label>
                <label className="flex items-center gap-1"><input type="radio" checked={mode === "direct"} onChange={() => setMode("direct")} />Direct invoice</label>
              </div>
              {mode === "vehicle" ? <DocForm key="veh" cfg={vehicleForm(site.id, site.mineral, createMovement, parties, items, yardBalances)} canSubmit={p.move && !customerBlocked} /> : <DocForm key="dir" cfg={forms.customer} canSubmit={p.move && !customerBlocked} />}
            </div>
          )}
          {dest === "stockyard" && <div className="lg-panel p-3"><DocForm key="yard" cfg={forms.stockyard} canSubmit={p.move && !blocked} /></div>}
          {dest === "own" && <div className="lg-panel p-3"><DocForm key="own" cfg={forms.own} canSubmit={p.move && !blocked} /></div>}

          <History movements={siteMoves} siteId={site.id} canGst={p.move} canPay={p.pay} sites={sites} />
            </>
          )}

          {salesSection === "notes" && (
            <>
              <div className="lg-panel p-3">
                <div className="mb-2 text-[13px] font-bold text-[#1f3a5f]">Create Debit Note / Credit Note</div>
                {!p.move && <div className="mb-2 text-[12px] text-[#5b6675]">Your role cannot create debit or credit notes.</div>}
                <form
                  className="max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = parseDate(noteForm.date);
                    const err = addNote({
                      siteId: site.id,
                      kind: noteForm.kind,
                      noteNo: noteForm.noteNo,
                      date: parsed ? fmtDmy(parsed) : noteForm.date,
                      customer: noteForm.customer,
                      invoiceNo: noteForm.invoiceNo,
                      amount: num(noteForm.amount),
                      gstRate: num(noteForm.gstRate),
                      reason: noteForm.reason,
                    });
                    if (err) setNoteMsg({ tone: "err", text: err });
                    else {
                      setNoteMsg({ tone: "ok", text: `${noteForm.kind} ${noteForm.noteNo.trim()} saved` });
                      setNoteForm({ kind: noteForm.kind, noteNo: "", date: TODAY, customer: "", invoiceNo: "", amount: "", gstRate: "0", reason: "" });
                    }
                  }}
                >
                  <Row label="Note Type">
                    <div className="flex gap-4 text-[12px]">
                      <label className="flex items-center gap-1"><input type="radio" checked={noteForm.kind === "Debit Note"} onChange={() => setNoteForm({ ...noteForm, kind: "Debit Note" })} />Debit Note</label>
                      <label className="flex items-center gap-1"><input type="radio" checked={noteForm.kind === "Credit Note"} onChange={() => setNoteForm({ ...noteForm, kind: "Credit Note" })} />Credit Note</label>
                    </div>
                  </Row>
                  <Row label="Note Number"><input className={input} placeholder="e.g. DN-001 / CN-001" value={noteForm.noteNo} onChange={(e) => setNoteForm({ ...noteForm, noteNo: e.target.value })} /></Row>
                  <Row label="Date"><input type="date" className={input} value={noteForm.date} onChange={(e) => setNoteForm({ ...noteForm, date: e.target.value })} /></Row>
                  <Row label="Customer Name">
                    <select className={input} value={noteForm.customer} onChange={(e) => setNoteForm({ ...noteForm, customer: e.target.value, invoiceNo: "" })}>
                      <option value="">Select</option>
                      {parties.map((pt) => <option key={pt.id} value={pt.name}>{pt.name}</option>)}
                    </select>
                  </Row>
                  <Row label="Against Invoice No. (optional)">
                    <select className={input} value={noteForm.invoiceNo} onChange={(e) => setNoteForm({ ...noteForm, invoiceNo: e.target.value })}>
                      <option value="">None / General</option>
                      {siteMoves.filter((m) => m.kind === "customer" && (!noteForm.customer || m.target === noteForm.customer)).map((m) => (
                        <option key={m.id} value={m.docNo}>{m.docNo} (Rs {fmt(m.total)})</option>
                      ))}
                    </select>
                  </Row>
                  <Row label="Amount (Rs)"><input className={input} inputMode="decimal" value={noteForm.amount} onChange={(e) => setNoteForm({ ...noteForm, amount: e.target.value })} /></Row>
                  <Row label="GST Rate (%)"><input className={input} inputMode="decimal" value={noteForm.gstRate} onChange={(e) => setNoteForm({ ...noteForm, gstRate: e.target.value })} /></Row>
                  <Row label="Total Amount (incl. GST)"><input className={`${input} bg-[#f0f3f7] font-semibold`} readOnly value={fmt(num(noteForm.amount) * (1 + num(noteForm.gstRate) / 100))} /></Row>
                  <Row label="Reason / Remarks"><textarea rows={2} className={area} value={noteForm.reason} onChange={(e) => setNoteForm({ ...noteForm, reason: e.target.value })} /></Row>
                  {noteMsg && <Msg tone={noteMsg.tone}>{noteMsg.text}</Msg>}
                  <button type="submit" disabled={!p.move} className="mt-3 border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 py-1 text-[12px] text-white disabled:opacity-40">
                    Save {noteForm.kind}
                  </button>
                </form>
              </div>

              <div className="lg-panel">
                <div className="lg-panel-h">Debit &amp; Credit Notes Ledger</div>
                {notes.filter((n) => n.siteId === site.id).length === 0 ? (
                  <div className="p-3 text-[12px] text-[#5b6675]">No debit or credit notes recorded yet for this location.</div>
                ) : (
                  <DataTable
                    rows={notes.filter((n) => n.siteId === site.id)}
                    rowKey={(n) => n.id}
                    dateOf={(n) => n.date}
                    columns={[
                      { header: "Date", value: (n) => n.date },
                      { header: "Note No.", value: (n) => n.noteNo },
                      {
                        header: "Type",
                        value: (n) => n.kind,
                        cell: (n) => (
                          <Badge className={n.kind === "Debit Note" ? "border-amber-400 bg-amber-100 text-amber-800" : "border-sky-400 bg-sky-100 text-sky-800"}>
                            {n.kind}
                          </Badge>
                        ),
                      },
                      { header: "Customer", value: (n) => n.customer },
                      { header: "Against Invoice", value: (n) => n.invoiceNo || "-" },
                      { header: "Amount (Rs)", value: (n) => n.amount, cell: (n) => fmt(n.amount), align: "right" },
                      { header: "GST (Rs)", value: (n) => n.gstAmount, cell: (n) => `${fmt(n.gstAmount)} (${n.gstRate}%)`, align: "right" },
                      { header: "Total (Rs)", value: (n) => n.total, cell: (n) => <b>{fmt(n.total)}</b>, align: "right" },
                      { header: "Reason", value: (n) => n.reason || "-" },
                    ]}
                  />
                )}
              </div>
            </>
          )}
        </>
      )}

      {tab === "att" && (
        <div className="lg-panel">
          <div className="lg-panel-h">Attendance - {site.name}</div>
          <StaffTable />
        </div>
      )}
    </div>
  );
}
