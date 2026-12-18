import { useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table";
import { stockyardDispatched, stockyardReceived, useErp, yardClosing } from "@/lib/erp-store";

const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const input = "h-7 w-full border border-[#9aa6b5] bg-white px-2 text-[12px]";

export default function Stockyards() {
  const sites = useErp((s) => s.sites);
  const movements = useErp((s) => s.movements);
  const yardList = useErp((s) => s.yards);
  const addStockyard = useErp((s) => s.addStockyard);
  const updateStockyard = useErp((s) => s.updateStockyard);
  const [yard, setYard] = useState<string>("All");
  const [form, setForm] = useState({ name: "", capacity: "", opening: "", siteId: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [editForm, setEditForm] = useState<{ capacity: string; opening: string; siteId: string } | null>(null);
  const [editMsg, setEditMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  const selected = yard === "All" ? yardList : yardList.filter((y) => y.name === yard);
  const activeYard = yard !== "All" ? yardList.find((y) => y.name === yard) : undefined;
  const history = movements.filter(
    (m) =>
      (m.kind === "stockyard" && (yard === "All" || m.target === yard)) ||
      (m.kind === "customer" && m.source === "stockyard" && (yard === "All" || m.sourceYard === yard)),
  );
  const sum = (f: (y: (typeof yardList)[number]) => number) => selected.reduce((a, y) => a + f(y), 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = addStockyard({
      name: form.name,
      capacity: Number(form.capacity) || 0,
      opening: Number(form.opening) || 0,
      siteId: form.siteId ? Number(form.siteId) : undefined,
    });
    if (err) setMsg({ tone: "err", text: err });
    else {
      setMsg({ tone: "ok", text: `Stockyard ${form.name.trim()} added` });
      setForm({ name: "", capacity: "", opening: "", siteId: "" });
    }
  };

  return (
    <div className="space-y-3 text-[#1a2433]">
      <div className="flex items-center justify-between border border-[#9aa6b5] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] px-3 py-2">
        <div className="text-[15px] font-bold text-[#1f3a5f]">Stockyard Dashboard</div>
        <label className="flex items-center gap-2 text-[12px]">
          Stockyard:
          <select className="h-7 border border-[#9aa6b5] bg-white px-2 text-[12px]" value={yard} onChange={(e) => setYard(e.target.value)}>
            <option>All</option>
            {yardList.map((s) => <option key={s.name}>{s.name}</option>)}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Opening Stock", `${fmt(sum((y) => y.opening))} T`],
          ["Received from Production", `${fmt(sum((y) => stockyardReceived(movements, y.name)))} T`],
          ["Sold / Dispatched", `${fmt(sum((y) => stockyardDispatched(movements, y.name)))} T`],
          ["Closing Stock", `${fmt(sum((y) => yardClosing(y, movements)))} T`],
          ["Free Capacity", `${fmt(sum((y) => (y.capacity > 0 ? y.capacity - yardClosing(y, movements) : 0)))} T`],
        ].map(([k, v]) => (
          <div key={k} className="lg-panel"><div className="lg-panel-h">{k}</div><div className="px-3 py-2 text-xl font-bold text-[#1f3a5f]">{v}</div></div>
        ))}
      </div>

      <div className="lg-panel">
        <div className="lg-panel-h">Stockyard Ledger</div>
        <DataTable
          rows={selected}
          rowKey={(y) => y.name}
          columns={[
            { header: "Stockyard", value: (y) => y.name },
            { header: "Mine / Location", value: (y) => (y.siteId ? sites.find((s) => s.id === y.siteId)?.name ?? "-" : "Shared") },
            { header: "Material", value: (y) => [...new Set(movements.filter((m) => (m.kind === "stockyard" && m.target === y.name) || (m.source === "stockyard" && m.sourceYard === y.name)).map((m) => m.material))].join(", ") || "-" },
            { header: "Capacity (T)", value: (y) => y.capacity, cell: (y) => (y.capacity > 0 ? fmt(y.capacity) : "Not set"), align: "right" },
            { header: "Opening (T)", value: (y) => y.opening, cell: (y) => fmt(y.opening), align: "right" },
            { header: "Received (T)", value: (y) => stockyardReceived(movements, y.name), cell: (y) => fmt(stockyardReceived(movements, y.name)), align: "right" },
            { header: "Sold / Dispatched (T)", value: (y) => stockyardDispatched(movements, y.name), cell: (y) => fmt(stockyardDispatched(movements, y.name)), align: "right" },
            { header: "Closing (T)", value: (y) => yardClosing(y, movements), cell: (y) => <b>{fmt(yardClosing(y, movements))}</b>, align: "right" },
            {
              header: "",
              value: () => "",
              cell: (y) => (
                <button
                  type="button"
                  onClick={() => {
                    setYard(y.name);
                    setEditForm({ capacity: String(y.capacity), opening: String(y.opening), siteId: y.siteId ? String(y.siteId) : "" });
                    setEditMsg(null);
                  }}
                  className="border border-[#1f3a5f] px-2 py-0.5 text-[11px] text-[#1f3a5f] hover:bg-[#1f3a5f] hover:text-white"
                >
                  Manage
                </button>
              ),
            },
          ]}
        />
      </div>

      {activeYard && (
        <div className="lg-panel p-3 text-[12px]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-bold text-[#1f3a5f]">Stockyard Details &amp; Management: {activeYard.name}</span>
            <button type="button" onClick={() => { setYard("All"); setEditForm(null); }} className="border border-[#9aa6b5] bg-white px-2 py-0.5 text-[11px] hover:bg-[#fff3c4]">Show All Stockyards</button>
          </div>
          <form
            className="grid gap-2 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editForm) return;
              const err = updateStockyard(activeYard.name, {
                capacity: Number(editForm.capacity) || 0,
                opening: Number(editForm.opening) || 0,
                siteId: editForm.siteId ? Number(editForm.siteId) : undefined,
              });
              if (err) setEditMsg({ tone: "err", text: err });
              else setEditMsg({ tone: "ok", text: `Updated ${activeYard.name}` });
            }}
          >
            <label className="flex flex-col gap-1">Mine / Location
              <select
                className={input}
                value={editForm?.siteId ?? (activeYard.siteId ? String(activeYard.siteId) : "")}
                onChange={(e) => setEditForm({ capacity: editForm?.capacity ?? String(activeYard.capacity), opening: editForm?.opening ?? String(activeYard.opening), siteId: e.target.value })}
              >
                <option value="">Shared / Any Mine</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">Storage Capacity (T)
              <input
                className={input}
                inputMode="decimal"
                value={editForm?.capacity ?? String(activeYard.capacity)}
                onChange={(e) => setEditForm({ capacity: e.target.value, opening: editForm?.opening ?? String(activeYard.opening), siteId: editForm?.siteId ?? (activeYard.siteId ? String(activeYard.siteId) : "") })}
              />
            </label>
            <label className="flex flex-col gap-1">Opening Balance (T)
              <input
                className={input}
                inputMode="decimal"
                value={editForm?.opening ?? String(activeYard.opening)}
                onChange={(e) => setEditForm({ capacity: editForm?.capacity ?? String(activeYard.capacity), opening: e.target.value, siteId: editForm?.siteId ?? (activeYard.siteId ? String(activeYard.siteId) : "") })}
              />
            </label>
            <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Save Changes</button>
          </form>
          {editMsg && <div className={`mt-2 border p-2 ${editMsg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{editMsg.text}</div>}
        </div>
      )}

      <form onSubmit={submit} className="lg-panel grid gap-2 p-3 text-[12px] md:grid-cols-5">
        <label className="flex flex-col gap-1">Stockyard name<input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Mine / Location (optional)
          <select className={input} value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })}>
            <option value="">Shared / Any Mine</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">Storage capacity (T, optional)<input className={input} inputMode="decimal" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label>
        <label className="flex flex-col gap-1">Opening balance (T)<input className={input} inputMode="decimal" value={form.opening} onChange={(e) => setForm({ ...form, opening: e.target.value })} /></label>
        <button type="submit" className="h-7 self-end border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] px-3 text-white">Add Stockyard</button>
        {msg && <div className={`md:col-span-5 border p-2 ${msg.tone === "ok" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      </form>

      <div className="lg-panel">
        <div className="lg-panel-h">Stock Movement History (Receipts &amp; Dispatches)</div>
        {history.length === 0 ? (
          <div className="p-3 text-[12px] text-[#5b6675]">No stockyard transfers yet. Create one from a location's Sales & Transfers tab.</div>
        ) : (
          <DataTable
            rows={history}
            rowKey={(m) => m.id}
            dateOf={(m) => m.date}
            columns={[
              { header: "Date", value: (m) => m.date },
              { header: "Type", value: (m) => (m.kind === "stockyard" ? "Receipt (In)" : "Sale (Out)") },
              { header: "Doc / Challan No.", value: (m) => m.docNo },
              { header: "Stockyard", value: (m) => (m.kind === "stockyard" ? m.target : m.sourceYard ?? "-") },
              { header: "Location / Party", value: (m) => (m.kind === "stockyard" ? sites.find((s) => s.id === m.siteId)?.name ?? "" : m.target) },
              { header: "Material", value: (m) => m.material },
              { header: "Vehicle", value: (m) => m.vehicle ?? "-" },
              { header: "Qty (T)", value: (m) => m.qty, cell: (m) => fmt(m.qty), align: "right" },
              { header: "Loss (T)", value: (m) => m.loss, cell: (m) => fmt(m.loss), align: "right" },
              { header: "Rate", value: (m) => m.rate, cell: (m) => fmt(m.rate), align: "right" },
              { header: "Net Total", value: (m) => m.taxable, cell: (m) => <b>{fmt(m.taxable)}</b>, align: "right" },
              { header: "Status", value: (m) => m.status },
            ]}
          />
        )}
      </div>
    </div>
  );
}
