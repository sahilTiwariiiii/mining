import * as Icons from "@tabler/icons-react";
import { Link } from "react-router";
import { DataTable } from "@/components/data-table";
import { OFFICES } from "@/lib/sag-data";
import { invoiceBalance, poolFor, royaltyBalance, siteTotals, useErp } from "@/lib/erp-store";
import { ROLES, useSession } from "@/lib/session";

export function meta() { return [{ title: "SAG ERP - Dashboard" }]; }

const Panel = ({ title, icon: I, children }: { title: string; icon: any; children: React.ReactNode }) => (
  <div className="lg-panel"><div className="lg-panel-h"><I size={14} />{title}</div><div className="p-2">{children}</div></div>
);

const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <DataTable
    rows={rows}
    rowKey={(_, i) => String(i)}
    columns={head.map((header, j) => ({ header, value: (r: (string | number)[]) => r[j] ?? "" }))}
  />
);

export default function Dashboard() {
  const session = useSession();
  const sites = useErp((s) => s.sites);
  const days = useErp((s) => s.days);
  const movements = useErp((s) => s.movements);
  const customerPayments = useErp((s) => s.customerPayments);
  const royaltyEntries = useErp((s) => s.royaltyEntries);
  const resetAllData = useErp((s) => s.resetAllData);
  if (!session) return null;
  const show = (k: string) => ROLES[session.role].sections.includes(k);

  const debtorMap = new Map<string, number>();
  for (const m of movements.filter((x) => x.kind === "customer")) {
    const bal = invoiceBalance(m, customerPayments);
    if (bal > 0.005) debtorMap.set(m.target, (debtorMap.get(m.target) ?? 0) + bal);
  }
  const debtorRows = [...debtorMap.entries()].map(([name, bal]) => [name, bal.toLocaleString("en-IN", { maximumFractionDigits: 2 }), "Active"]);
  const pendingTests = days.filter((d) => d.testStatus !== "Approved" && d.testStatus !== "Rejected");
  const pendingGst = movements.filter((m) => m.kind !== "stockyard" && (m.gst["E-way Bill"].status !== "Generated" || m.gst["E-invoice"].status !== "Generated"));

  return (
    <div className="space-y-3">
      <div className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden border border-[#b8c1cc] bg-gradient-to-r from-[#16304f] via-[#2d4f7c] to-[#7a5a1e] p-4 text-white">
        <div>
          <div className="text-lg font-bold">Welcome, {session.name}</div>
          <div className="text-[11px] opacity-80">{ROLES[session.role].label} dashboard &middot; 10-Dec-2026 &middot; Sections shown are based on your role</div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Reset all ERP transactions, parties, items, royalty, and stockyards to 0?")) resetAllData();
          }}
          className="border border-white/50 bg-black/20 px-2.5 py-1 text-[11px] text-white hover:bg-black/40"
        >
          Reset All Data (Start Fresh)
        </button>
      </div>

      {show("onsite") && <Panel title={`A. Onsite Work - Locations 1 to ${sites.length}`} icon={Icons.IconMapPin}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {sites.map(s=>{const t=siteTotals(days, s.id);const royBal=royaltyBalance({days,royaltyEntries},s.id);return(
            <Link key={s.id} to={`/site/${s.id}`} className="border border-[#c9d1db] bg-[#f3f6fa] p-2 hover:bg-[#fff3c4]">
              <div className="font-bold text-[#1f3a5f]">{s.name}</div>
              <div className="text-[11px]">Extracted: {t.produced} T &middot; {s.mineral}</div>
              <div className="text-[11px] text-green-800">Available: {poolFor({ days, movements }, s.id)} T</div>
              <div className={`text-[11px] ${royBal > 0 ? "text-green-700" : "text-[#5b6675]"}`}>Royalty Bal: {royBal} T</div>
            </Link>);})}
        </div>
      </Panel>}

      {show("offsite") && <Panel title="B. Offsite Work - Offices" icon={Icons.IconBuildingSkyscraper}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {OFFICES.map(o=><Link key={o.id} to={`/office/${o.id}`} className="border border-[#c9d1db] bg-[#f3f6fa] p-2 hover:bg-[#fff3c4]"><div className="font-bold text-[#1f3a5f]">{o.name}</div><div className="text-[11px]">{o.city} &middot; Attendance and cheque management</div></Link>)}
        </div>
      </Panel>}

      <div className="grid gap-3 lg:grid-cols-2">
        {show("reminders") && <Panel title="C. Reminders" icon={Icons.IconBell}>
          {pendingTests.length === 0 && pendingGst.length === 0 ? (
            <div className="p-2 text-[12px] text-[#5b6675]">No pending reminders.</div>
          ) : (
            <ul className="divide-y divide-[#d5dbe3]">
              {pendingTests.length > 0 && <li className="flex items-center gap-2 py-1.5"><Icons.IconPointFilled size={12} className="text-amber-600" />{pendingTests.length} production day(s) awaiting Material Testing approval</li>}
              {pendingGst.length > 0 && <li className="flex items-center gap-2 py-1.5"><Icons.IconPointFilled size={12} className="text-amber-600" />{pendingGst.length} invoice(s) pending E-way Bill / E-invoice</li>}
            </ul>
          )}
        </Panel>}
        {show("debtors") && <Panel title="D. Status of Debtors" icon={Icons.IconUsers}>
          {debtorRows.length === 0 ? <div className="p-2 text-[12px] text-[#5b6675]">No outstanding customer balances.</div> : <Table head={["Customer","Outstanding (Rs)","Status"]} rows={debtorRows} />}
        </Panel>}
        {show("compliance") && <Panel title="E. Compliance Status" icon={Icons.IconShieldCheck}>
          <Table head={["Item","Count","Status"]} rows={[["Production Days Pending Test", String(pendingTests.length), pendingTests.length ? "Pending" : "OK"],["Invoices Pending GST", String(pendingGst.length), pendingGst.length ? "Pending" : "OK"]]} />
        </Panel>}
        {show("approvals") && <Panel title="F. Approvals Required" icon={Icons.IconCheckbox}>
          {pendingTests.length === 0 ? (
            <div className="p-2 text-[12px] text-[#5b6675]">No pending testing approvals.</div>
          ) : (
            <ul className="divide-y divide-[#d5dbe3]">
              {pendingTests.slice(0, 5).map((d) => {
                const siteName = sites.find((s) => s.id === d.siteId)?.name ?? `Location ${d.siteId}`;
                return (
                  <li key={`${d.siteId}-${d.date}`} className="flex items-center justify-between py-1.5 text-[12px]">
                    <span>{siteName} &middot; {d.date} &middot; {d.produced} T ({d.material})</span>
                    <Link to={`/site/${d.siteId}`} className="border border-[#9aa6b5] bg-white px-2 text-[11px] hover:bg-[#fff3c4]">Review</Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>}
      </div>
    </div>
  );
}
