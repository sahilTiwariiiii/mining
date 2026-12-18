import { TODAY, TODAY_DMY, fmtDmy } from "@/lib/dates";

export type Shift = "Morning" | "Evening" | "Night" | "General";
export type AttendanceStatus = "Present" | "Absent" | "On Leave" | "Weekend";

export type Employee = {
  empNo: string;
  name: string;
  designation: string;
  department: string;
  shift: Shift;
  location: string;
  salary: number;
  joined: string;
  photo?: string;
};

export type AttendanceRecord = {
  date: string;
  status: AttendanceStatus;
  clockIn: string;
  clockOut: string;
};

export type StaffRow = AttendanceRecord & { emp: Employee };

export const EMPLOYEES: Employee[] = [
  { empNo: "E-1001", name: "Ramesh Yadav", designation: "Excavator Operator", department: "Production", shift: "Morning", location: "Location 1", salary: 38500, joined: "14-Mar-2019" },
  { empNo: "E-1002", name: "Suresh Das", designation: "Truck Driver", department: "Fleet", shift: "Morning", location: "Location 2", salary: 34200, joined: "02-Jul-2020" },
  { empNo: "E-1003", name: "Pooja Verma", designation: "HR Manager", department: "HR", shift: "General", location: "Office 1 - Head Office", salary: 85000, joined: "18-Jan-2018" },
  { empNo: "E-1004", name: "Imran Khan", designation: "Technician", department: "Maintenance", shift: "Evening", location: "Location 4", salary: 27800, joined: "09-Sep-2021" },
  { empNo: "E-1005", name: "Gopal Mishra", designation: "Shift Supervisor", department: "Production", shift: "Night", location: "Location 5", salary: 52000, joined: "21-Feb-2016" },
  { empNo: "E-1006", name: "Lakshmi Iyer", designation: "Safety Officer", department: "Safety", shift: "General", location: "Location 3", salary: 61000, joined: "05-Nov-2017" },
];

const TODAY_RECORDS: Record<string, [AttendanceStatus, string, string]> = {
  "E-1001": ["Present", "06:02", "14:05"],
  "E-1002": ["Present", "06:10", "14:20"],
  "E-1003": ["Present", "09:30", "18:00"],
  "E-1004": ["Absent", "-", "-"],
  "E-1005": ["Present", "13:58", "-"],
  "E-1006": ["On Leave", "-", "-"],
};

const SHIFT_START: Record<Shift, number> = { Morning: 360, Evening: 840, Night: 1320, General: 570 };

const hhmm = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const seeded = (key: string) => {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};

export function attendanceOn(emp: Employee, d: Date): AttendanceRecord {
  const date = fmtDmy(d);
  if (date === TODAY_DMY) {
    const [status, clockIn, clockOut] = TODAY_RECORDS[emp.empNo] ?? ["Absent", "-", "-"];
    return { date, status, clockIn, clockOut };
  }
  if (d.getDay() === 0) return { date, status: "Weekend", clockIn: "-", clockOut: "-" };
  const r = seeded(`${emp.empNo}:${date}:status`);
  if (r < 0.86) {
    const clockIn = SHIFT_START[emp.shift] + Math.floor(seeded(`${emp.empNo}:${date}:in`) * 25) - 5;
    const clockOut = clockIn + 480 + Math.floor(seeded(`${emp.empNo}:${date}:out`) * 40);
    return { date, status: "Present", clockIn: hhmm(clockIn), clockOut: hhmm(clockOut) };
  }
  if (r < 0.92) return { date, status: "Absent", clockIn: "-", clockOut: "-" };
  if (r < 0.97) return { date, status: "On Leave", clockIn: "-", clockOut: "-" };
  return { date, status: "Present", clockIn: hhmm(SHIFT_START[emp.shift] + 40), clockOut: hhmm(SHIFT_START[emp.shift] + 520) };
}

export function attendanceBetween(emp: Employee, from: Date, to: Date): AttendanceRecord[] {
  const out: AttendanceRecord[] = [];
  const end = to > TODAY ? TODAY : to;
  for (let d = new Date(end); d >= from; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)) {
    out.push(attendanceOn(emp, d));
  }
  return out;
}

export function staffRowsBetween(from: Date, to: Date, empNos?: string[]): StaffRow[] {
  const emps = empNos ? EMPLOYEES.filter((e) => empNos.includes(e.empNo)) : EMPLOYEES;
  return emps.flatMap((emp) => attendanceBetween(emp, from, to).map((r) => ({ ...r, emp })));
}

export function employeeByNo(empNo: string): Employee | undefined {
  return EMPLOYEES.find((e) => e.empNo === empNo);
}

export function salaryBreakup(gross: number) {
  const basic = Math.round(gross * 0.5);
  const hra = Math.round(gross * 0.2);
  const special = gross - basic - hra;
  const pf = Math.round(basic * 0.12);
  return { gross, basic, hra, special, pf, net: gross - pf };
}
