import { Link, useParams } from "react-router";
import { DataTable, type Column } from "@/components/data-table";
import { addDays, MONTHS, parseDate, TODAY } from "@/lib/dates";
import {
  attendanceBetween,
  attendanceOn,
  employeeByNo,
  salaryBreakup,
  type AttendanceRecord,
  type AttendanceStatus,
  type Employee,
} from "@/lib/staff-data";

const fmt = (v: number) => v.toLocaleString("en-IN");
const WEEKS = 53;
const FIRST = addDays(TODAY, -(WEEKS * 7 - 1));

const CELL_COLOR: Record<AttendanceStatus, string> = {
  Present: "bg-[#216e39]",
  Absent: "bg-[#c0392b]",
  "On Leave": "bg-[#e0a800]",
  Weekend: "bg-[#d0d7de]",
};

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  Present: "text-green-800 font-semibold",
  Absent: "text-red-700 font-semibold",
  "On Leave": "text-amber-700 font-semibold",
  Weekend: "text-[#5b6675]",
};

const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
};

const hoursWorked = (r: AttendanceRecord) => {
  if (r.clockIn === "-" || r.clockOut === "-") return "-";
  let minutes = toMinutes(r.clockOut) - toMinutes(r.clockIn);
  if (minutes < 0) minutes += 1440;
  return (minutes / 60).toFixed(1);
};

function Avatar({ emp, size }: { emp: Employee; size: number }) {
  if (emp.photo) {
    return <img src={emp.photo} alt={emp.name} style={{ width: size, height: size }} className="shrink-0 border border-[#9aa6b5] object-cover" />;
  }
  const initials = emp.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <div style={{ width: size, height: size, fontSize: size / 3 }} className="flex shrink-0 items-center justify-center border border-[#16304f] bg-gradient-to-b from-[#3b5f8f] to-[#1f3a5f] font-bold text-white">
      {initials}
    </div>
  );
}

function Heatmap({ emp }: { emp: Employee }) {
  const startSunday = addDays(FIRST, -FIRST.getDay());
  const weeks: (AttendanceRecord | null)[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const week: (AttendanceRecord | null)[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const d = addDays(startSunday, w * 7 + dow);
      week.push(d < FIRST || d > TODAY ? null : attendanceOn(emp, d));
    }
    weeks.push(week);
  }
  const labels = weeks.map((_, w) => {
    const sunday = addDays(startSunday, w * 7);
    const prev = addDays(sunday, -7);
    return w === 0 || sunday.getMonth() !== prev.getMonth() ? MONTHS[sunday.getMonth()] : "";
  });

  return (
    <div className="overflow-x-auto">
      <div className="inline-block">
        <div className="flex gap-[3px] text-[10px] text-[#5b6675]">
          {labels.map((l, w) => <div key={w} className="w-[12px] shrink-0 whitespace-nowrap">{l}</div>)}
        </div>
        <div className="mt-1 flex gap-[3px]">
          {weeks.map((week, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              {week.map((r, dow) => (
                <div
                  key={dow}
                  title={r ? `${r.date}: ${r.status}${r.clockIn !== "-" ? ` (${r.clockIn} - ${r.clockOut})` : ""}` : ""}
                  className={`size-[12px] rounded-[2px] ${r ? CELL_COLOR[r.status] : ""}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const logColumns: Column<AttendanceRecord>[] = [
  { header: "Date", value: (r) => r.date },
  { header: "Day", value: (r) => parseDate(r.date)?.toLocaleDateString("en-IN", { weekday: "long" }) ?? "" },
  { header: "Clock In", value: (r) => r.clockIn },
  { header: "Clock Out", value: (r) => r.clockOut },
  { header: "Hours", value: (r) => hoursWorked(r), align: "right" },
  { header: "Status", value: (r) => r.status, cell: (r) => <span className={STATUS_STYLE[r.status]}>{r.status}</span> },
];

export default function EmployeePage() {
  const { empNo } = useParams();
  const emp = employeeByNo(empNo ?? "");
  if (!emp) {
    return (
      <div className="space-y-2">
        <p>Employee not found.</p>
        <Link to="/m/hr" className="text-[#1f3a5f] underline">Back to HRMS</Link>
      </div>
    );
  }

  const log = attendanceBetween(emp, FIRST, TODAY);
  const count = (s: AttendanceStatus) => log.filter((r) => r.status === s).length;
  const present = count("Present");
  const absent = count("Absent");
  const leave = count("On Leave");
  const workingDays = present + absent + leave;
  const attendancePct = workingDays ? ((present / workingDays) * 100).toFixed(1) : "0.0";
  const today = attendanceOn(emp, TODAY);
  const pay = salaryBreakup(emp.salary);

  const profile: [string, string][] = [
    ["Employee No", emp.empNo],
    ["Designation", emp.designation],
    ["Department", emp.department],
    ["Shift", emp.shift],
    ["Location", emp.location],
    ["Joined", emp.joined],
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Link to="/m/hr" className="text-[12px] text-[#1f3a5f] underline">Back to HRMS</Link>
        <span className="text-[11px] text-[#5b6675]">Records as of 10-Dec-2026</span>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="lg-panel">
          <div className="lg-panel-h">Profile</div>
          <div className="flex items-center gap-3 p-3">
            <Avatar emp={emp} size={72} />
            <div>
              <div className="text-[15px] font-bold text-[#1f3a5f]">{emp.name}</div>
              <div className="text-[12px] text-[#4a5668]">{emp.designation}</div>
            </div>
          </div>
          <table className="lg-table w-full border-collapse">
            <tbody>{profile.map(([k, v]) => <tr key={k}><th className="w-36 text-left">{k}</th><td>{v}</td></tr>)}</tbody>
          </table>
        </div>

        <div className="lg-panel">
          <div className="lg-panel-h">Salary (monthly)</div>
          <table className="lg-table w-full border-collapse">
            <tbody>
              <tr><th className="text-left">Basic</th><td className="text-right">Rs {fmt(pay.basic)}</td></tr>
              <tr><th className="text-left">HRA</th><td className="text-right">Rs {fmt(pay.hra)}</td></tr>
              <tr><th className="text-left">Special allowance</th><td className="text-right">Rs {fmt(pay.special)}</td></tr>
              <tr><th className="text-left">Gross</th><td className="text-right font-semibold">Rs {fmt(pay.gross)}</td></tr>
              <tr><th className="text-left">PF deduction (12% of basic)</th><td className="text-right">- Rs {fmt(pay.pf)}</td></tr>
              <tr><th className="text-left">Net pay</th><td className="text-right font-bold text-[#1f3a5f]">Rs {fmt(pay.net)}</td></tr>
              <tr><th className="text-left">Annual CTC</th><td className="text-right">Rs {fmt(pay.gross * 12)}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="lg-panel">
          <div className="lg-panel-h">Today - 10-Dec-2026</div>
          <div className="grid grid-cols-2 gap-2 p-3">
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Clock In</div><div className="text-lg font-bold">{today.clockIn}</div></div>
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Clock Out</div><div className="text-lg font-bold">{today.clockOut}</div></div>
          </div>
          <div className="px-3 pb-3 text-[12px]">Status: <span className={STATUS_STYLE[today.status]}>{today.status}</span></div>
        </div>
      </div>

      <div className="lg-panel">
        <div className="lg-panel-h">Attendance - last 12 months</div>
        <div className="space-y-3 p-3">
          <div className="grid grid-cols-2 gap-2 text-[12px] md:grid-cols-5">
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Present days</div><div className="text-lg font-bold">{present}</div></div>
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Absent days</div><div className="text-lg font-bold">{absent}</div></div>
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">On leave</div><div className="text-lg font-bold">{leave}</div></div>
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Weekly offs</div><div className="text-lg font-bold">{count("Weekend")}</div></div>
            <div className="border border-[#c9d1db] bg-[#f3f6fa] p-2"><div className="text-[11px] text-[#5b6675]">Attendance</div><div className="text-lg font-bold">{attendancePct}%</div></div>
          </div>
          <Heatmap emp={emp} />
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4a5668]">
            {(Object.keys(CELL_COLOR) as AttendanceStatus[]).map((s) => (
              <span key={s} className="flex items-center gap-1"><span className={`size-[11px] rounded-[2px] ${CELL_COLOR[s]}`} />{s}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="lg-panel">
        <div className="lg-panel-h">Attendance log</div>
        <DataTable rows={log} columns={logColumns} rowKey={(r) => r.date} dateOf={(r) => r.date} empty="No attendance records." />
      </div>
    </div>
  );
}
