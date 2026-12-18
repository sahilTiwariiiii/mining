import { useState, type ReactNode } from "react";
import { parseDate } from "@/lib/dates";

export type Column<T> = {
  header: string;
  value: (row: T) => string | number;
  cell?: (row: T) => ReactNode;
  align?: "right" | undefined;
};

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string;
  dateOf?: (row: T) => string;
  initialFrom?: string;
  initialTo?: string;
  pageSize?: number;
  empty?: string;
};

const input = "h-6 border border-[#9aa6b5] bg-white px-1 text-[11px]";
const PAGE_SIZES = [10, 25, 50];

export function DataTable<T>({ rows, columns, rowKey, dateOf, initialFrom = "", initialTo = "", pageSize = 10, empty }: Props<T>) {
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [size, setSize] = useState(pageSize);
  const [page, setPage] = useState(1);

  const q = query.trim().toLowerCase();
  const fromDate = from ? parseDate(from) : null;
  const toDate = to ? parseDate(to) : null;
  const filtered = rows.filter((row) => {
    if (q && !columns.some((c) => String(c.value(row)).toLowerCase().includes(q))) return false;
    if (dateOf && (fromDate || toDate)) {
      const d = parseDate(dateOf(row));
      if (!d) return false;
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
    }
    return true;
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * size;
  const visible = filtered.slice(start, start + size);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-[#b8c1cc] bg-gradient-to-b from-[#f6f8fb] to-[#e4e9f0] px-2 py-1.5 text-[11px]">
        <label className="flex items-center gap-1">
          Search:
          <input className={`${input} w-44`} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        </label>
        {dateOf && (
          <>
            <label className="flex items-center gap-1">
              Date from:
              <input type="date" className={input} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
            </label>
            <label className="flex items-center gap-1">
              Date to:
              <input type="date" className={input} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
            </label>
            <button type="button" onClick={() => { setFrom(""); setTo(""); setPage(1); }} className="border border-[#9aa6b5] bg-white px-2 py-0.5 hover:bg-[#fff3c4]">Clear dates</button>
          </>
        )}
        <span className="ml-auto text-[#4a5668]">{filtered.length} of {rows.length} records</span>
      </div>

      <div className="overflow-auto">
        <table className="lg-table w-full border-collapse">
          <thead>
            <tr>{columns.map((c) => <th key={c.header} className={c.align === "right" ? "text-right" : undefined}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={columns.length} className="text-center text-[#5b6675]">{empty ?? "No records match the filters."}</td></tr>
            ) : (
              visible.map((row, i) => (
                <tr key={rowKey(row, start + i)}>
                  {columns.map((c) => (
                    <td key={c.header} className={c.align === "right" ? "text-right" : undefined}>{c.cell ? c.cell(row) : c.value(row)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#b8c1cc] bg-[#eef2f6] px-2 py-1 text-[11px]">
        <span>Showing {filtered.length === 0 ? 0 : start + 1} - {start + visible.length} of {filtered.length}</span>
        <label className="ml-auto flex items-center gap-1">
          Rows per page:
          <select className={input} value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }}>
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)} className="border border-[#9aa6b5] bg-white px-2 py-0.5 disabled:opacity-40">Prev</button>
        <span>Page {current} of {pageCount}</span>
        <button type="button" disabled={current >= pageCount} onClick={() => setPage(current + 1)} className="border border-[#9aa6b5] bg-white px-2 py-0.5 disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}
