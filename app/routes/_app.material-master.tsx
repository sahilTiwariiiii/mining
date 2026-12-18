import { useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table";
import { useErp, type ItemKind } from "@/lib/erp-store";

const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const input = "h-7 w-full border border-[#9aa6b5] bg-white px-2 text-[12px]";
const button = "h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white disabled:opacity-40";

export default function MaterialMaster() {
  const items = useErp((s) => s.items);
  const addItem = useErp((s) => s.addItem);
  const [form, setForm] = useState({ name: "", description: "", kind: "Goods" as ItemKind, code: "", gstRate: "5" });
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = addItem({
      name: form.name,
      description: form.description,
      kind: form.kind,
      code: form.code,
      gstRate: Number(form.gstRate) || 0,
    });
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: `${form.name.trim()} (${form.kind}: ${form.code.trim()}) added to Material Master` });
      setForm({ name: "", description: "", kind: "Goods", code: "", gstRate: "5" });
    }
  };

  return (
    <div className="space-y-3 text-[#1a2433]">
      <div className="border border-[#9aa6b5] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] px-3 py-2">
        <div className="text-[15px] font-bold text-[#1f3a5f]">Material Master (HSN &amp; SAC)</div>
        <div className="text-[11px] text-[#4a5668]">
          Add materials and services with their HSN (for Goods) or SAC (for Service). Selecting an item on any invoice automatically fills its HSN/SAC code and GST rate.
        </div>
      </div>

      <form onSubmit={submit} className="lg-panel grid gap-3 p-3 text-[12px] md:grid-cols-6">
        <label className="flex flex-col gap-1">
          Material / Item Name
          <input className={input} placeholder="e.g. Laterite, Bauxite" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          Description of Service / Material
          <input className={input} placeholder="Optional description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="flex flex-col gap-1">
          <span>Item Type</span>
          <div className="flex h-7 items-center gap-3 border border-[#9aa6b5] bg-white px-2">
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={form.kind === "Goods"}
                onChange={() => setForm({ ...form, kind: "Goods", code: "" })}
              />
              Goods
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={form.kind === "Service"}
                onChange={() => setForm({ ...form, kind: "Service", code: "" })}
              />
              Service
            </label>
          </div>
        </div>
        <label className="flex flex-col gap-1">
          {form.kind === "Goods" ? "HSN Code (4–8 digits)" : "SAC Code (6 digits)"}
          <input
            className={input}
            inputMode="numeric"
            placeholder={form.kind === "Goods" ? "e.g. 26060010" : "e.g. 996511"}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1">
          GST Rate (%)
          <input className={input} inputMode="decimal" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })} />
        </label>
        <button type="submit" className={button}>Add Material</button>
        {msg && (
          <div className={`md:col-span-6 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>
            {msg.text}
          </div>
        )}
      </form>

      <div className="lg-panel">
        <div className="lg-panel-h">Material &amp; Service List ({items.length})</div>
        {items.length === 0 ? (
          <div className="p-3 text-[12px] text-[#5b6675]">No materials added yet. Add a material above with its HSN or SAC code.</div>
        ) : (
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
        )}
      </div>
    </div>
  );
}
