import { useState, type FormEvent, type ReactNode } from "react";
import { DataTable } from "@/components/data-table";
import { useErp, type ItemKind } from "@/lib/erp-store";
import { fmtDmy, parseDate } from "@/lib/dates";

type Tab = "mines" | "items" | "parties";
type Msg = { tone: "ok" | "err"; text: string } | null;

const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const input = "h-7 w-full border border-[#9aa6b5] bg-white px-2 text-[12px]";
const button = "h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white disabled:opacity-40";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex flex-col gap-1 text-[12px]">{label}{children}</label>;
}

function Notice({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return <div className={`md:col-span-full border p-2 text-[12px] ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>;
}

export default function Masters() {
  const [tab, setTab] = useState<Tab>("mines");
  const tabs: [Tab, string][] = [
    ["mines", "Mine GST Addresses"],
    ["items", "Item & Service Master"],
    ["parties", "Party Master & POs"],
  ];

  return (
    <div className="space-y-3 text-[#1a2433]">
      <div className="border border-[#9aa6b5] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] px-3 py-2 text-[15px] font-bold text-[#1f3a5f]">Masters</div>
      <div className="flex flex-wrap gap-1 border-b border-[#9aa6b5]">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`border border-b-0 px-3 py-1 text-[12px] ${tab === k ? "bg-white font-bold" : "bg-[#e8edf3] hover:bg-[#fff3c4]"}`}>{l}</button>
        ))}
      </div>
      {tab === "mines" && <MineGst />}
      {tab === "items" && <Items />}
      {tab === "parties" && <Parties />}
    </div>
  );
}

function MineGst() {
  const sites = useErp((s) => s.sites);
  const addSite = useErp((s) => s.addSite);
  const siteGst = useErp((s) => s.siteGst);
  const setSiteGst = useErp((s) => s.setSiteGst);
  const [siteId, setSiteId] = useState(String(sites[0]?.id ?? 1));
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [newMine, setNewMine] = useState({ name: "", place: "", mineral: "", gstin: "", address: "" });
  const [mineMsg, setMineMsg] = useState<Msg>(null);

  const submitNewMine = (e: FormEvent) => {
    e.preventDefault();
    const err = addSite(newMine);
    if (err) setMineMsg({ tone: "err", text: err });
    else {
      setMineMsg({ tone: "ok", text: `Mine ${newMine.name.trim()} added` });
      setNewMine({ name: "", place: "", mineral: "", gstin: "", address: "" });
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = setSiteGst(Number(siteId), { gstin, address });
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: "GST address saved" });
      setGstin("");
      setAddress("");
    }
  };

  return (
    <>
      <form onSubmit={submitNewMine} className="lg-panel grid gap-2 p-3 md:grid-cols-6">
        <div className="md:col-span-6 text-[13px] font-bold text-[#1f3a5f]">Add Mine / Location Master</div>
        <Field label="Mine / Location Name"><input className={input} placeholder="e.g. Location 10" value={newMine.name} onChange={(e) => setNewMine({ ...newMine, name: e.target.value })} /></Field>
        <Field label="Place / District"><input className={input} placeholder="e.g. Korba, CG" value={newMine.place} onChange={(e) => setNewMine({ ...newMine, place: e.target.value })} /></Field>
        <Field label="Primary Mineral"><input className={input} placeholder="e.g. Laterite" value={newMine.mineral} onChange={(e) => setNewMine({ ...newMine, mineral: e.target.value })} /></Field>
        <Field label="GSTIN (optional)"><input className={input} value={newMine.gstin} onChange={(e) => setNewMine({ ...newMine, gstin: e.target.value })} /></Field>
        <Field label="GST Address (optional)"><input className={input} value={newMine.address} onChange={(e) => setNewMine({ ...newMine, address: e.target.value })} /></Field>
        <button type="submit" className={button}>Add Mine</button>
        <Notice msg={mineMsg} />
      </form>
      <form onSubmit={submit} className="lg-panel grid gap-2 p-3 md:grid-cols-4">
        <div className="md:col-span-4 text-[13px] font-bold text-[#1f3a5f]">Update Mine GST Address</div>
        <Field label="Mine / Location">
          <select className={input} value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="GSTIN"><input className={input} value={gstin} onChange={(e) => setGstin(e.target.value)} /></Field>
        <Field label="GST Registered Address"><input className={input} value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
        <button type="submit" className={button}>Save GST Address</button>
        <Notice msg={msg} />
      </form>
      <div className="lg-panel">
        <div className="lg-panel-h">Mines and GST Addresses</div>
        <DataTable
          rows={sites}
          rowKey={(s) => String(s.id)}
          columns={[
            { header: "Mine / Location", value: (s) => s.name },
            { header: "Place", value: (s) => s.place },
            { header: "Mineral", value: (s) => s.mineral },
            { header: "GSTIN", value: (s) => siteGst[s.id]?.gstin ?? "Not set" },
            { header: "GST Address", value: (s) => siteGst[s.id]?.address ?? "Not set" },
          ]}
        />
      </div>
    </>
  );
}

function Items() {
  const items = useErp((s) => s.items);
  const addItem = useErp((s) => s.addItem);
  const [form, setForm] = useState({ name: "", description: "", kind: "Goods" as ItemKind, code: "", gstRate: "18" });
  const [msg, setMsg] = useState<Msg>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = addItem({ name: form.name, description: form.description, kind: form.kind, code: form.code, gstRate: Number(form.gstRate) || 0 });
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: `${form.name.trim()} added to the item master` });
      setForm({ name: "", description: "", kind: "Goods", code: "", gstRate: "18" });
    }
  };

  return (
    <>
      <form onSubmit={submit} className="lg-panel grid gap-2 p-3 md:grid-cols-6">
        <Field label="Item / Service Name"><input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><input className={input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <div className="flex flex-col gap-1 text-[12px]">
          Type
          <div className="flex h-7 items-center gap-3 border border-[#9aa6b5] bg-white px-2">
            <label className="flex items-center gap-1"><input type="checkbox" checked={form.kind === "Goods"} onChange={() => setForm({ ...form, kind: "Goods", code: "" })} />Goods</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={form.kind === "Service"} onChange={() => setForm({ ...form, kind: "Service", code: "" })} />Service</label>
          </div>
        </div>
        <Field label={form.kind === "Goods" ? "HSN Code" : "SAC Code"}><input className={input} inputMode="numeric" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
        <Field label="GST Rate (%)"><input className={input} inputMode="decimal" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} /></Field>
        <button type="submit" className={button}>Add Item</button>
        <Notice msg={msg} />
      </form>
      <div className="lg-panel">
        <div className="lg-panel-h">Item and Service Master</div>
        <DataTable
          rows={items}
          rowKey={(i) => i.id}
          columns={[
            { header: "Name", value: (i) => i.name },
            { header: "Description", value: (i) => i.description || "-" },
            { header: "Type", value: (i) => i.kind },
            { header: "HSN / SAC", value: (i) => i.code },
            { header: "GST %", value: (i) => i.gstRate, cell: (i) => fmt(i.gstRate), align: "right" },
            { header: "CGST %", value: (i) => i.gstRate / 2, cell: (i) => fmt(i.gstRate / 2), align: "right" },
            { header: "SGST %", value: (i) => i.gstRate / 2, cell: (i) => fmt(i.gstRate / 2), align: "right" },
            { header: "IGST %", value: (i) => i.gstRate, cell: (i) => fmt(i.gstRate), align: "right" },
          ]}
        />
      </div>
    </>
  );
}

function Parties() {
  const sites = useErp((s) => s.sites);
  const parties = useErp((s) => s.parties);
  const items = useErp((s) => s.items);
  const movements = useErp((s) => s.movements);
  const addParty = useErp((s) => s.addParty);
  const addPurchaseOrder = useErp((s) => s.addPurchaseOrder);
  const [partyForm, setPartyForm] = useState({ name: "", gstin: "", pan: "", address: "", shipToAddress: "" });
  const [partyMsg, setPartyMsg] = useState<Msg>(null);
  const [poForm, setPoForm] = useState({ partyId: "", poNo: "", date: "", material: "", contractQty: "", rate: "" });
  const [poMsg, setPoMsg] = useState<Msg>(null);
  const [partyFilter, setPartyFilter] = useState<string>("All");

  const goods = items.filter((i) => i.kind === "Goods").map((i) => i.name);
  const materials = [...new Set([...goods, ...sites.map((s) => s.mineral)])];
  const selectedParty = poForm.partyId || parties[0]?.id || "";
  const allPos = parties.flatMap((p) => p.pos.map((po) => ({ ...po, party: p.name, partyId: p.id })));
  const shownParties = partyFilter === "All" ? parties : parties.filter((p) => p.id === partyFilter);
  const pos = partyFilter === "All" ? allPos : allPos.filter((po) => po.partyId === partyFilter);
  const suppliedTo = (party: string, material: string) =>
    movements.filter((m) => m.kind === "customer" && m.target === party && m.material === material).reduce((a, m) => a + m.qty, 0);

  const submitParty = (e: FormEvent) => {
    e.preventDefault();
    const err = addParty(partyForm);
    if (err) setPartyMsg({ tone: "err", text: err });
    else {
      setPartyMsg({ tone: "ok", text: `${partyForm.name.trim()} added to the party master` });
      setPartyForm({ name: "", gstin: "", pan: "", address: "", shipToAddress: "" });
    }
  };

  const submitPo = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDate(poForm.date);
    const err = addPurchaseOrder({
      partyId: selectedParty,
      poNo: poForm.poNo,
      date: parsed ? fmtDmy(parsed) : "",
      material: poForm.material || materials[0] || "",
      contractQty: Number(poForm.contractQty) || 0,
      rate: Number(poForm.rate) || 0,
    });
    if (err) setPoMsg({ tone: "err", text: err });
    else {
      setPoMsg({ tone: "ok", text: `PO ${poForm.poNo.trim()} added` });
      setPoForm({ partyId: selectedParty, poNo: "", date: "", material: "", contractQty: "", rate: "" });
    }
  };

  return (
    <>
      <form onSubmit={submitParty} className="lg-panel grid gap-2 p-3 md:grid-cols-6">
        <Field label="Customer / Party Name"><input className={input} value={partyForm.name} onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })} /></Field>
        <Field label="Bill To Address"><input className={input} value={partyForm.address} onChange={(e) => setPartyForm({ ...partyForm, address: e.target.value })} /></Field>
        <Field label="Ship To Address (optional)"><input className={input} placeholder="Defaults to Bill To" value={partyForm.shipToAddress} onChange={(e) => setPartyForm({ ...partyForm, shipToAddress: e.target.value })} /></Field>
        <Field label="PAN (optional)"><input className={input} placeholder="ABCDE1234F" value={partyForm.pan} onChange={(e) => setPartyForm({ ...partyForm, pan: e.target.value })} /></Field>
        <Field label="GST No. (optional)"><input className={input} value={partyForm.gstin} onChange={(e) => setPartyForm({ ...partyForm, gstin: e.target.value })} /></Field>
        <button type="submit" className={button}>Add Party</button>
        <Notice msg={partyMsg} />
      </form>

      <div className="lg-panel">
        <div className="lg-panel-h flex items-center justify-between">
          <span>Party Master ({shownParties.length})</span>
          <label className="flex items-center gap-2 text-[11px] font-normal">
            Filter by Customer / Party:
            <select className="h-6 border border-[#9aa6b5] bg-white px-1 text-[11px]" value={partyFilter} onChange={(e) => setPartyFilter(e.target.value)}>
              <option value="All">All Customers</option>
              {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        </div>
        <DataTable
          rows={shownParties}
          rowKey={(p) => p.id}
          columns={[
            { header: "Customer Name", value: (p) => p.name },
            { header: "Bill To Address", value: (p) => p.address || "Not set" },
            { header: "Ship To Address", value: (p) => p.shipToAddress || p.address || "Not set" },
            { header: "PAN", value: (p) => p.pan || "-" },
            { header: "GST No.", value: (p) => p.gstin || "Not set" },
            { header: "PO(s)", value: (p) => (p.pos.length > 0 ? p.pos.map((po) => po.poNo).join(", ") : "-") },
          ]}
        />
      </div>

      <form onSubmit={submitPo} className="lg-panel grid gap-2 p-3 md:grid-cols-6">
        <Field label="Party">
          <select className={input} value={selectedParty} onChange={(e) => setPoForm({ ...poForm, partyId: e.target.value })}>
            {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="PO Number"><input className={input} value={poForm.poNo} onChange={(e) => setPoForm({ ...poForm, poNo: e.target.value })} /></Field>
        <Field label="PO Date"><input type="date" className={input} value={poForm.date} onChange={(e) => setPoForm({ ...poForm, date: e.target.value })} /></Field>
        <Field label="Material">
          <select className={input} value={poForm.material || materials[0] || ""} onChange={(e) => setPoForm({ ...poForm, material: e.target.value })}>
            {materials.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Contracted Qty (T)"><input className={input} inputMode="decimal" value={poForm.contractQty} onChange={(e) => setPoForm({ ...poForm, contractQty: e.target.value })} /></Field>
        <Field label="Rate (Rs/T)"><input className={input} inputMode="decimal" value={poForm.rate} onChange={(e) => setPoForm({ ...poForm, rate: e.target.value })} /></Field>
        <button type="submit" disabled={parties.length === 0} className={button}>Add PO</button>
        <Notice msg={poMsg} />
      </form>

      <div className="lg-panel">
        <div className="lg-panel-h">Purchase Orders and Contracted Quantities</div>
        <DataTable
          rows={pos}
          rowKey={(po) => po.id}
          dateOf={(po) => po.date}
          columns={[
            { header: "Party", value: (po) => po.party },
            { header: "PO No.", value: (po) => po.poNo },
            { header: "PO Date", value: (po) => po.date },
            { header: "Material", value: (po) => po.material },
            { header: "Contracted (T)", value: (po) => po.contractQty, cell: (po) => fmt(po.contractQty), align: "right" },
            { header: "Supplied to Party (T)", value: (po) => suppliedTo(po.party, po.material), cell: (po) => fmt(suppliedTo(po.party, po.material)), align: "right" },
            { header: "Rate", value: (po) => po.rate, cell: (po) => fmt(po.rate), align: "right" },
          ]}
        />
      </div>
    </>
  );
}
