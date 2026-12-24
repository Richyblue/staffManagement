import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileExcel, faRotate, faTableCellsLarge, faDatabase, faColumns, faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router-dom";
import AdminSidebar from "../components/Adminsidebar";

const API_ROOT = process.env.REACT_APP_BASE_URL + "api/v1/google-sheets";

function ImportedSheets() {
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const [imports, setImports] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadImports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(API_ROOT + "/imported-data", { headers });
      const list = response.data.imports || [];
      setImports(list);
      setSelectedId((current) => list.some((item) => String(item.id) === String(current))
        ? current
        : list.length ? String(list[0].id) : "");
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load saved spreadsheet data.");
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => { loadImports(); }, [loadImports]);

  const selected = imports.find((item) => String(item.id) === String(selectedId)) || null;
  const totals = useMemo(() => {
    const rows = imports.reduce((sum, item) => sum + Number(item.rowCount || 0), 0);
    const columns = imports.reduce((sum, item) => sum + Number(item.columnCount || 0), 0);
    const cells = imports.reduce((sum, item) => sum + (item.rows || []).reduce((rowSum, row) =>
      rowSum + (Array.isArray(row) ? row.filter((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "").length : 0), 0), 0);
    const latest = imports.reduce((date, item) => !date || new Date(item.importedAt) > new Date(date) ? item.importedAt : date, null);
    return { sheets: imports.length, rows, columns, cells, latest };
  }, [imports]);

  const analysis = useMemo(() => {
    if (!selected) return { dataRows: 0, blankCells: 0, numericColumns: [], textColumns: [], businessMetrics: [], domain: "General" };
    const headers = selected.headers || [];
    const rows = selected.rows || [];
    const headerIndex = rows.findIndex((row) => Array.isArray(row) && headers.length > 0 &&
      headers.every((value, index) => String(row[index] ?? "").trim() === String(value ?? "").trim()));
    const bodyRows = rows.filter((row, index) => Array.isArray(row) && index !== headerIndex);
    const width = Math.max(Number(selected.columnCount || 0), headers.length);
    let blankCells = 0;
    const numericColumns = [];
    const textColumns = [];
    const businessMetrics = [];
    const headerText = headers.join(" ").toLowerCase();
    const domain = /stock|inventory|item|product|qty|quantity|warehouse/.test(headerText) ? "Stock & Inventory"
      : /expense|cost|spend|purchase|vendor|supplier/.test(headerText) ? "Expenses & Procurement"
      : /sales|revenue|invoice|customer|receipt|turnover/.test(headerText) ? "Sales & Revenue"
      : /attendance|clock.?in|clock.?out|present|absent|shift/.test(headerText) ? "Attendance"
      : /salary|payroll|wage|allowance|deduction|commission/.test(headerText) ? "Payroll & Compensation"
      : /staff|employee|department|designation/.test(headerText) ? "Staff Records" : "General";
    const numberFrom = (value) => {
      if (value === null || value === undefined) return null;
      const raw = String(value).trim();
      if (!raw || /^(—|-|n\/a)$/i.test(raw)) return null;
      const cleaned = raw.replace(/[₦$£€,\\s%]/g, "");
      if (!/^-?\\d+(\\.\\d+)?$/.test(cleaned)) return null;
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : null;
    };
    for (let column = 0; column < width; column += 1) {
      const values = bodyRows.map((row) => row[column]);
      const nonEmpty = values.map((value) => value === null || value === undefined ? "" : String(value).trim()).filter(Boolean);
      blankCells += values.length - nonEmpty.length;
      const numbers = nonEmpty.map(numberFrom).filter((value) => value !== null);
      const label = String(headers[column] || "Column " + (column + 1));
      const key = label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const numericRatio = numbers.length / Math.max(nonEmpty.length, 1);
      const looksLikeIdentifier = /(^| )(id|code|phone|mobile|account|serial|s n|no|number|year|week)( |$)/.test(key);
      if (numbers.length >= 2 && numericRatio >= 0.7 && !looksLikeIdentifier) {
        const sum = numbers.reduce((total, value) => total + value, 0);
        const metric = { label, count: numbers.length, sum, average: sum / numbers.length, min: Math.min(...numbers), max: Math.max(...numbers) };
        numericColumns.push(metric);
        if (/qty|quantity|units|pieces|items|stock|balance|available/.test(key)) businessMetrics.push({ label, kind: "Quantity total", value: sum, format: "number" });
        else if (/amount|total|sales|revenue|price|cost|expense|paid|payment|value|salary|wage|commission|profit/.test(key)) businessMetrics.push({ label, kind: "Financial total", value: sum, format: "currency" });
        else if (/discount|rate|percent|margin/.test(key)) businessMetrics.push({ label, kind: "Rate / percentage total", value: sum, format: "number" });
      } else if (nonEmpty.length) {
        const counts = new Map();
        nonEmpty.forEach((value) => counts.set(String(value), (counts.get(String(value)) || 0) + 1));
        const topValues = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
        textColumns.push({ label, count: nonEmpty.length, unique: counts.size, topValues });
      }
    }
    return { dataRows: bodyRows.length, blankCells, numericColumns, textColumns, businessMetrics, domain };
  }, [selected]);

  const formatDate = (value) => value ? new Date(value).toLocaleString() : "—";
  const headersRow = selected?.headers || [];
  const dataRows = selected?.rows || [];
  const columnCount = Number(selected?.columnCount || 0);

  return (
    <div className="flex min-h-screen bg-[#f4f6f3] text-slate-800">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1600px] space-y-6 p-4 md:p-8">
          <header className="flex flex-col justify-between gap-4 border-b border-[#dce4dc] pb-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9b8050]">Google Sheets archive</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#183b2d] md:text-4xl">Imported Spreadsheet Data</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Saved worksheet copies, preserved in their original column order and available after refreshing or signing in again.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={loadImports} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735] shadow-sm disabled:opacity-50"><FontAwesomeIcon icon={faRotate} /> Refresh data</button>
              <Link to="/integrations" className="inline-flex items-center gap-2 rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">Manage sheets <FontAwesomeIcon icon={faArrowUpRightFromSquare} /></Link>
            </div>
          </header>

          {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Saved worksheets", value: totals.sheets, icon: faFileExcel, note: "Imported worksheets" },
              { label: "Total rows", value: totals.rows.toLocaleString(), icon: faTableCellsLarge, note: "Across saved worksheets" },
              { label: "Total columns", value: totals.columns.toLocaleString(), icon: faColumns, note: "Original worksheet columns" },
              { label: "Non-empty cells", value: totals.cells.toLocaleString(), icon: faDatabase, note: "Values retained in storage" }
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{kpi.label}</p><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf4ed] text-[#24583b]"><FontAwesomeIcon icon={kpi.icon} /></span></div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-[#183b2d]">{loading ? "—" : kpi.value}</p>
                <p className="mt-1 text-xs text-slate-400">{kpi.note}</p>
              </div>
            ))}
          </section>

          {selected && <section className="space-y-4 rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div><p className="text-xs font-bold uppercase tracking-wider text-[#9b8050]">Automatic data analysis</p><h2 className="mt-1 text-xl font-semibold text-[#183b2d]">Worksheet insights</h2><p className="mt-1 text-sm text-slate-500">Calculated directly from the saved values. Original spreadsheet data remains unchanged.</p></div>
              <span className="rounded-full bg-[#edf4ed] px-3 py-1.5 text-xs font-semibold text-[#24583b]">{analysis.dataRows.toLocaleString()} data rows analysed</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Numeric columns</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.numericColumns.length}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Blank cells</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.blankCells.toLocaleString()}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Text/category columns</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.textColumns.length}</p></div>
            </div>
            <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 text-xs font-semibold text-[#24583b]">Detected data type: {analysis.domain}</span><span className="text-xs text-slate-400">Based on worksheet headings; review totals before using them for financial decisions.</span></div>
            {analysis.businessMetrics.length > 0 && <div><h3 className="mb-2 font-semibold text-[#183b2d]">Business KPIs detected automatically</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{analysis.businessMetrics.map((metric) => <div key={metric.label} className="rounded-xl border border-[#dce5dc] bg-[#fbfdfb] p-4"><p className="text-xs text-slate-500">{metric.kind}</p><p className="mt-1 truncate text-sm font-semibold text-[#183b2d]">{metric.label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-[#24583b]">{metric.format === "currency" ? "₦" + metric.value.toLocaleString(undefined,{maximumFractionDigits:2}) : metric.value.toLocaleString(undefined,{maximumFractionDigits:2})}</p></div>)}</div></div>}
            {analysis.numericColumns.length > 0 && <div><h3 className="mb-2 font-semibold text-[#183b2d]">Totals and numeric summaries</h3><div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-3">Column</th><th className="px-3 py-3 text-right">Values</th><th className="px-3 py-3 text-right">Total / Sum</th><th className="px-3 py-3 text-right">Average</th><th className="px-3 py-3 text-right">Minimum</th><th className="px-3 py-3 text-right">Maximum</th></tr></thead><tbody>{analysis.numericColumns.map((item) => <tr key={item.label} className="border-t border-slate-100"><td className="px-3 py-3 font-medium text-slate-700">{item.label}</td><td className="px-3 py-3 text-right tabular-nums">{item.count.toLocaleString()}</td><td className="px-3 py-3 text-right tabular-nums">{item.sum.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td className="px-3 py-3 text-right tabular-nums">{item.average.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td className="px-3 py-3 text-right tabular-nums">{item.min.toLocaleString()}</td><td className="px-3 py-3 text-right tabular-nums">{item.max.toLocaleString()}</td></tr>)}</tbody></table></div></div>}
            {analysis.textColumns.length > 0 && <div><h3 className="mb-2 font-semibold text-[#183b2d]">Category and text insights</h3><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{analysis.textColumns.map((item) => <div key={item.label} className="rounded-xl border border-slate-100 p-4"><div className="flex justify-between gap-2"><p className="truncate text-sm font-semibold text-[#183b2d]">{item.label}</p><span className="text-xs text-slate-400">{item.unique} unique</span></div><div className="mt-3 space-y-2">{item.topValues.map(([value,count]) => <div key={value} className="flex justify-between gap-3 text-xs"><span className="truncate text-slate-600">{value}</span><span className="font-semibold tabular-nums text-slate-700">{count}</span></div>)}</div></div>)}</div></div>}
            {!analysis.numericColumns.length && !analysis.textColumns.length && <p className="text-sm text-slate-500">There is not enough non-empty data to calculate summaries yet.</p>}
          </section>}

          <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="rounded-2xl border border-[#dce5dc] bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-[#183b2d]">Saved worksheets</h2><span className="rounded-full bg-[#edf4ed] px-2.5 py-1 text-xs font-bold text-[#24583b]">{imports.length}</span></div>
              {loading ? <p className="py-8 text-center text-sm text-slate-400">Loading saved data…</p> : imports.length ? (
                <div className="space-y-2">
                  {imports.map((item) => (
                    <button key={item.id} onClick={() => setSelectedId(String(item.id))} className={"w-full rounded-xl border p-3 text-left transition " + (String(item.id) === String(selectedId) ? "border-[#9bb9a1] bg-[#f0f6f0]" : "border-slate-100 hover:bg-slate-50")}>
                      <p className="truncate text-sm font-semibold text-[#183b2d]">{item.spreadsheetName || "Untitled spreadsheet"}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">{item.worksheetName} · {Number(item.rowCount || 0).toLocaleString()} rows</p>
                      <p className="mt-1 text-[11px] text-slate-400">Imported {formatDate(item.importedAt)}</p>
                    </button>
                  ))}
                </div>
              ) : <div className="py-8 text-center"><FontAwesomeIcon icon={faFileExcel} className="text-3xl text-slate-300" /><p className="mt-3 text-sm text-slate-500">No imported worksheets yet.</p><Link to="/integrations" className="mt-3 inline-block text-sm font-semibold text-[#24583b] underline">Go to Google Sheets</Link></div>}
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">Latest import: {formatDate(totals.latest)}</div>
            </aside>

            <section className="min-w-0 rounded-2xl border border-[#dce5dc] bg-white p-4 shadow-sm md:p-5">
              {selected ? <>
                <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div><p className="text-xs font-bold uppercase tracking-wider text-[#9b8050]">Worksheet contents</p><h2 className="mt-1 text-xl font-semibold text-[#183b2d]">{selected.spreadsheetName || "Spreadsheet"} / {selected.worksheetName}</h2><p className="mt-1 text-xs text-slate-500">Last saved {formatDate(selected.importedAt)}</p></div>
                  <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 font-semibold text-[#24583b]">{Number(selected.rowCount || 0).toLocaleString()} rows</span><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 font-semibold text-[#24583b]">{columnCount} columns</span></div>
                </div>
                <div className="max-h-[68vh] overflow-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-max border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-slate-600"><tr><th className="border-b border-r border-slate-200 px-3 py-3">#</th>{Array.from({ length: columnCount }, (_, index) => <th key={index} className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3 font-semibold">{headersRow[index] === undefined || headersRow[index] === "" ? "Column " + (index + 1) : String(headersRow[index])}</th>)}</tr></thead>
                    <tbody>{dataRows.map((row, rowIndex) => <tr key={rowIndex} className="border-b border-slate-100 last:border-0 hover:bg-slate-50"><td className="border-r border-slate-100 px-3 py-2.5 text-slate-400">{rowIndex + 1}</td>{Array.from({ length: columnCount }, (_, colIndex) => <td key={colIndex} className="max-w-[320px] whitespace-nowrap border-r border-slate-100 px-3 py-2.5 text-slate-700">{row?.[colIndex] === undefined || row?.[colIndex] === null ? "" : String(row[colIndex])}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </> : <div className="flex min-h-[320px] items-center justify-center text-center text-sm text-slate-400">{loading ? "Loading saved worksheet…" : "Select a saved worksheet to view its data."}</div>}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default ImportedSheets;
