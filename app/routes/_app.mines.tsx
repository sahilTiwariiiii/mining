import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { IconArrowRight } from "@tabler/icons-react";
import { DataTable } from "@/components/data-table";
import { poolFor, siteTotals, useErp } from "@/lib/erp-store";
import { MineIcon } from "@/components/mine-icon";

const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const input = "h-7 w-full border border-[#9aa6b5] bg-white px-2 text-[12px]";

export default function Mines() {
  const sites = useErp((s) => s.sites);
  const addSite = useErp((s) => s.addSite);
  const days = useErp((s) => s.days);
  const movements = useErp((s) => s.movements);
  const [form, setForm] = useState({ name: "", place: "", mineral: "", gstin: "", address: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = addSite(form);
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: `Mine ${form.name.trim()} added` });
      setForm({ name: "", place: "", mineral: "", gstin: "", address: "" });
    }
  };

  return (
    <div className="space-y-3 text-[#1a2433]">
      <div className="flex items-center gap-3 border border-[#9aa6b5] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] px-3 py-2">
        <MineIcon size={36} />
        <div>
          <div className="text-[15px] font-bold text-[#1f3a5f]">Mines - Onsite Locations</div>
          <div className="text-[11px] text-[#4a5668]">Select a location to view production, testing, royalty and sales.</div>
          <form onSubmit={submit} className="lg-panel grid gap-2 p-3 text-[12px] md:grid-cols-6">
        <div className="md:col-span-6 text-[13px] font-bold text-[#1f3a5f]">Add New Mine / Location</div>
        <label className="flex flex-col gap-1">Mine / Location Name<input className={input} placeholder="e.g. Location 10" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Place / District<input className={input} placeholder="e.g. Korba, Chhattisgarh" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Primary Mineral<input className={input} placeholder="e.g. Bauxite" value={form.mineral} onChange={(e) => setForm({ ...form, mineral: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GSTIN (optional)<input className={input} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GST Address (optional)<input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Mine</button>
        {msg && <div className={`md:col-span-6 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      </form>
    </div>
        <form onSubmit={submit} className="lg-panel grid gap-2 p-3 text-[12px] md:grid-cols-6">
        <div className="md:col-span-6 text-[13px] font-bold text-[#1f3a5f]">Add New Mine / Location</div>
        <label className="flex flex-col gap-1">Mine / Location Name<input className={input} placeholder="e.g. Location 10" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Place / District<input className={input} placeholder="e.g. Korba, Chhattisgarh" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Primary Mineral<input className={input} placeholder="e.g. Bauxite" value={form.mineral} onChange={(e) => setForm({ ...form, mineral: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GSTIN (optional)<input className={input} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GST Address (optional)<input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Mine</button>
        {msg && <div className={`md:col-span-6 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      </form>
    </div>

      <div className="lg-panel">
        <DataTable
          rows={sites}
          rowKey={(s) => String(s.id)}
          columns={[
            {
              header: "Location",
              value: (s) => s.name,
              cell: (s) => (
                <Link to={`/site/${s.id}`} className="flex items-center gap-2 font-semibold text-[#1f3a5f] hover:underline">
                  <MineIcon size={18} />{s.name}
                </Link>
              ),
            },
            { header: "Mineral", value: (s) => s.mineral },
            { header: "Total Extracted (T)", value: (s) => siteTotals(days, s.id).produced, cell: (s) => fmt(siteTotals(days, s.id).produced), align: "right" },
            { header: "Royalty Paid (T)", value: (s) => siteTotals(days, s.id).paid, cell: (s) => fmt(siteTotals(days, s.id).paid), align: "right" },
            { header: "Royalty Pending (T)", value: (s) => siteTotals(days, s.id).due, cell: (s) => fmt(siteTotals(days, s.id).due), align: "right" },
            {
              header: "Available for Sale / Transfer (T)",
              value: (s) => poolFor({ days, movements }, s.id),
              cell: (s) => <span className="font-semibold text-green-800">{fmt(poolFor({ days, movements }, s.id))}</span>,
              align: "right",
            },
            {
              header: "",
              value: () => "",
              cell: (s) => (
                <Link to={`/site/${s.id}`} className="inline-flex items-center gap-1 border border-[#1f3a5f] px-2 py-0.5 text-[11px] text-[#1f3a5f] hover:bg-[#1f3a5f] hover:text-white">
                  Open <IconArrowRight size={12} />
                </Link>
              ),
            },
          ]}
        />
        <form onSubmit={submit} className="lg-panel grid gap-2 p-3 text-[12px] md:grid-cols-6">
        <div className="md:col-span-6 text-[13px] font-bold text-[#1f3a5f]">Add New Mine / Location</div>
        <label className="flex flex-col gap-1">Mine / Location Name<input className={input} placeholder="e.g. Location 10" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Place / District<input className={input} placeholder="e.g. Korba, Chhattisgarh" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Primary Mineral<input className={input} placeholder="e.g. Bauxite" value={form.mineral} onChange={(e) => setForm({ ...form, mineral: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GSTIN (optional)<input className={input} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GST Address (optional)<input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Mine</button>
        {msg && <div className={`md:col-span-6 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      </form>
    </div>
      <form onSubmit={submit} className="lg-panel grid gap-2 p-3 text-[12px] md:grid-cols-6">
        <div className="md:col-span-6 text-[13px] font-bold text-[#1f3a5f]">Add New Mine / Location</div>
        <label className="flex flex-col gap-1">Mine / Location Name<input className={input} placeholder="e.g. Location 10" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Place / District<input className={input} placeholder="e.g. Korba, Chhattisgarh" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Primary Mineral<input className={input} placeholder="e.g. Bauxite" value={form.mineral} onChange={(e) => setForm({ ...form, mineral: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GSTIN (optional)<input className={input} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></label>
        <label className="flex flex-col gap-1">GST Address (optional)<input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Mine</button>
        {msg && <div className={`md:col-span-6 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      </form>
    </div>
  );
}
