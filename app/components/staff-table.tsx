import { useMemo } from "react";
import { Link } from "react-router";
import { addDays, TODAY, toIso } from "@/lib/dates";
import { staffRowsBetween, type AttendanceStatus, type StaffRow } from "@/lib/staff-data";
import { DataTable, type Column } from "@/components/data-table";

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  Present: "text-green-800 font-semibold",
  Absent: "text-red-700 font-semibold",
  "On Leave": "text-amber-700 font-semibold",
  Weekend: "text-[#5b6675]",
};

const fmt = (v: number) => v.toLocaleString("en-IN");

const columns: Column<StaffRow>[] = [
  { header: "Date", value: (r) => r.date },
  { header: "Emp No", value: (r) => r.emp.empNo },
  {
    header: "Name",
    value: (r) => r.emp.name,
    cell: (r) => <Link to={`/hr/${r.emp.empNo}`} className="font-semibold text-[#1f3a5f] hover:underline">{r.emp.name}</Link>,
  },
  { header: "Designation", value: (r) => r.emp.designation },
  { header: "Shift", value: (r) => r.emp.shift },
  { header: "Salary (Rs/mo)", value: (r) => r.emp.salary, cell: (r) => fmt(r.emp.salary), align: "right" },
  { header: "Clock In", value: (r) => r.clockIn },
  { header: "Clock Out", value: (r) => r.clockOut },
  { header: "Status", value: (r) => r.status, cell: (r) => <span className={STATUS_STYLE[r.status]}>{r.status}</span> },
  {
    header: "Detail",
    value: (r) => r.emp.empNo,
    cell: (r) => <Link to={`/hr/${r.emp.empNo}`} className="border border-[#1f3a5f] px-2 py-0.5 text-[11px] text-[#1f3a5f] hover:bg-[#1f3a5f] hover:text-white">Full detail view</Link>,
  },
];

export function StaffTable({ empNos }: { empNos?: string[] }) {
  const rows = useMemo(() => staffRowsBetween(addDays(TODAY, -365), TODAY, empNos), [empNos]);
  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(r) => `${r.emp.empNo}-${r.date}`}
      dateOf={(r) => r.date}
      initialFrom={toIso(TODAY)}
      initialTo={toIso(TODAY)}
      empty="No attendance for this date range."
    />
  );
}
