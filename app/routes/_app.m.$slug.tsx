import * as Icons from "@tabler/icons-react";
import { useParams } from "react-router";
import { DataTable, type Column } from "@/components/data-table";
import { StaffTable } from "@/components/staff-table";
import { MODULES } from "@/lib/mining-data";
import { Ico } from "./_app";

const badge = (v: string) => {
  const g=["Approved","Active","Operational","Completed","Posted","Passed","Delivered","Verified"],r=["Rejected","Failed","Locked","Suspended","Maintenance","Absent"],a=["Pending","Investigating","In Transit","Dispatching","Assigned","Reported","Scheduled","Idle"];
  const c=g.includes(v)?"bg-green-100 text-green-800 border-green-400":r.includes(v)?"bg-red-100 text-red-800 border-red-400":a.includes(v)?"bg-amber-100 text-amber-800 border-amber-400":"";
  return c?<span className={`border px-1.5 text-[11px] ${c}`}>{v}</span>:v;
};

export default function ModulePage() {
  const { slug } = useParams();
  const mod = MODULES.find(x=>x.slug===slug);
  if (!mod) return <p>Module not found.</p>;
  const I = Ico(mod.icon);
  const columns: Column<(string | number)[]>[] = mod.cols.map((header, j) => ({
    header,
    value: (r) => String(r[j] ?? ""),
    cell: (r) => (typeof r[j] === "string" ? badge(r[j]) : r[j]),
    align: typeof mod.rows[0]?.[j] === "number" ? "right" : undefined,
  }));
  return (
    <div className="space-y-3 text-[#1a2433]">
      <div className="flex items-center gap-2 text-[15px] font-bold text-[#1f3a5f]"><I size={20}/>{mod.name}<span className="text-[11px] font-normal text-muted-foreground">/ {mod.group}</span></div>
      <div className="flex flex-wrap gap-1 border border-[#b8c1cc] bg-gradient-to-b from-[#f6f8fb] to-[#d9e0e8] p-1">
        {[["IconPlus","New"],["IconEdit","Edit"],["IconTrash","Delete"],["IconCheck","Approve"],["IconPrinter","Print"],["IconFileSpreadsheet","Export Excel"],["IconFileTypePdf","Export PDF"],["IconRefresh","Refresh"]].map(([i,t])=>{const B=Ico(i!);return <button key={t} className="flex items-center gap-1 border border-[#9aa6b5] bg-white px-2 py-0.5 text-[11px] hover:bg-[#fff3c4]"><B size={14}/>{t}</button>})}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {mod.kpis.map(([k,v])=><div key={k} className="lg-panel"><div className="lg-panel-h">{k}</div><div className="px-3 py-2 text-xl font-bold text-[#1f3a5f]">{v}</div></div>)}
      </div>
      <div className="lg-panel"><div className="lg-panel-h"><Icons.IconTable size={14}/>{mod.name} - Records</div>
        {mod.slug === "hr" ? <StaffTable /> : (
          <DataTable rows={mod.rows} columns={columns} rowKey={(_, i) => String(i)} />
        )}
      </div>
    </div>
  );
}
