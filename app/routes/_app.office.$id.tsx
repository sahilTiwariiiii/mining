import * as Icons from "@tabler/icons-react";
import { useParams } from "react-router";
import { DataTable } from "@/components/data-table";
import { StaffTable } from "@/components/staff-table";
import { CHEQUES, OFFICES } from "@/lib/sag-data";

export default function OfficePage() {
  const { id } = useParams();
  const office = OFFICES.find(o=>String(o.id)===id);
  if (!office) return <p>Office not found.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[15px] font-bold text-[#1f3a5f]"><Icons.IconBuildingSkyscraper size={20}/>{office.name} - {office.city}</div>
      <div className="lg-panel"><div className="lg-panel-h">a. Status of Attendance</div>
        <StaffTable />
      </div>
      <div className="lg-panel"><div className="lg-panel-h">b. Cheque Management</div>
        <DataTable
          rows={CHEQUES}
          rowKey={(r) => r[0]}
          columns={[
            { header: "Cheque No", value: (r) => r[0] },
            { header: "Party", value: (r) => r[1] },
            { header: "Direction", value: (r) => r[2] },
            { header: "Amount (Rs)", value: (r) => r[3], align: "right" },
            { header: "Clearing Date", value: (r) => r[4] },
            { header: "Status", value: (r) => r[5] },
          ]}
          dateOf={(r) => r[4]}
        />
      </div>
    </div>
  );
}
