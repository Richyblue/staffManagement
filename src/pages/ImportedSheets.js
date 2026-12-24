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
