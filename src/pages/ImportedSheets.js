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
  const [selectedBranch, setSelectedBranch] = useState("All branches");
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
  const branchView = useMemo(() => {
    if (!selected) return { columnIndex: -1, values: [], rows: [] };
    const sheetHeaders = selected.headers || [];
    const sheetRows = Array.isArray(selected.rows) ? selected.rows : [];
    const headerIndex = sheetRows.findIndex((row) => Array.isArray(row) && sheetHeaders.length > 0 &&
      sheetHeaders.every((value, index) => String(row[index] ?? "").trim() === String(value ?? "").trim()));
    const data = sheetRows.filter((row, index) => Array.isArray(row) && index !== headerIndex);
    const columnIndex = sheetHeaders.findIndex((heading) => /^(branch|branch name|outlet|outlet name|location|store|store name)$/i.test(String(heading || "").trim()));
    if (columnIndex < 0) return { columnIndex, values: [], rows: data, rowBranches: [] };
    let currentBranch = "";
    const rowBranches = data.map((row) => {
      const cellValue = String(row[columnIndex] ?? "").trim();
      if (cellValue) currentBranch = cellValue;
      return currentBranch;
    });
    const values = Array.from(new Set(rowBranches.filter(Boolean))).sort((a, b) => a.localeCompare(b));
    return { columnIndex, values, rows: data, rowBranches };
  }, [selected]);
  const visibleBranchRows = useMemo(() => {
    if (selectedBranch === "All branches" || branchView.columnIndex < 0) return branchView.rows;
    return branchView.rows.filter((row, index) => branchView.rowBranches[index] === selectedBranch);
  }, [branchView, selectedBranch]);
  useEffect(() => { setSelectedBranch("All branches"); }, [selectedId]);
  const totals = useMemo(() => {
    const rows = imports.reduce((sum, item) => sum + Number(item.rowCount || 0), 0);
    const columns = imports.reduce((sum, item) => sum + Number(item.columnCount || 0), 0);
    const cells = imports.reduce((sum, item) => sum + (item.rows || []).reduce((rowSum, row) =>
      rowSum + (Array.isArray(row) ? row.filter((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "").length : 0), 0), 0);
    const latest = imports.reduce((date, item) => !date || new Date(item.importedAt) > new Date(date) ? item.importedAt : date, null);
    return { sheets: imports.length, rows, columns, cells, latest };
  }, [imports]);

  const consolidated = useMemo(() => {
    const workbookMap = new Map();
    const metricMap = new Map();
    let totalDataRows = 0;
    let totalBlankCells = 0;
    imports.forEach((sheet) => {
      const workbookKey = String(sheet.spreadsheetId || sheet.spreadsheetName || sheet.connectionId);
      if (!workbookMap.has(workbookKey)) workbookMap.set(workbookKey, { name: sheet.spreadsheetName || "Spreadsheet", sheets: 0, rows: 0 });
      const workbook = workbookMap.get(workbookKey);
      workbook.sheets += 1;
      workbook.rows += Number(sheet.rowCount || 0);
      const headers = sheet.headers || [];
      const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
      const headerIndex = rows.findIndex((row) => Array.isArray(row) && headers.length > 0 &&
        headers.every((value, index) => String(row[index] ?? "").trim() === String(value ?? "").trim()));
      const body = rows.filter((row, index) => Array.isArray(row) && index !== headerIndex);
      totalDataRows += body.length;
      headers.forEach((heading, column) => {
        const label = String(heading || "").trim();
        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        if (!key || /(^| )(id|code|phone|mobile|account|serial|number|year)( |$)/.test(key)) return;
        const values = body.map((row) => row[column]).filter((value) => value !== null && value !== undefined && String(value).trim() !== "");
        const numbers = values.map((value) => {
          const raw = String(value).trim().replace(/[₦$£€,\s%]/g, "");
          return /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : null;
        }).filter((value) => value !== null && Number.isFinite(value));
        if (numbers.length < 2 || numbers.length / Math.max(values.length, 1) < 0.7) return;
        if (!/(qty|quantity|units|pieces|items|stock|balance|available|amount|total|sales|revenue|price|cost|expense|paid|payment|value|salary|wage|commission|profit)/.test(key)) return;
        if (!metricMap.has(key)) metricMap.set(key, { label, sheets: new Set(), count: 0, total: 0, min: Infinity, max: -Infinity });
        const metric = metricMap.get(key);
        metric.sheets.add(workbookKey + "::" + sheet.worksheetName);
        metric.count += numbers.length;
        metric.total += numbers.reduce((sum, value) => sum + value, 0);
        metric.min = Math.min(metric.min, ...numbers);
        metric.max = Math.max(metric.max, ...numbers);
      });
    });
    const metrics = Array.from(metricMap.values()).filter((metric) => metric.sheets.size >= 2)
      .map((metric) => ({ ...metric, sheetCount: metric.sheets.size, average: metric.total / metric.count }))
      .sort((a, b) => b.total - a.total);
    return { workbooks: Array.from(workbookMap.values()), workbookCount: workbookMap.size, worksheetCount: imports.length, totalDataRows, totalBlankCells, metrics };
  }, [imports]);

  const analysis = useMemo(() => {
    if (!selected) return { dataRows: 0, blankCells: 0, numericColumns: [], textColumns: [], businessMetrics: [], domain: "General" };
    const headers = selected.headers || [];
    const rows = selected.rows || [];
    const headerIndex = rows.findIndex((row) => Array.isArray(row) && headers.length > 0 &&
      headers.every((value, index) => String(row[index] ?? "").trim() === String(value ?? "").trim()));
    const bodyRows = branchView.rows.filter((row) => Array.isArray(row));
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
      const cleaned = raw.replace(/[₦$£€,\s%]/g, "");
      if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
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
      const looksLikeIdentifier = /(^| )(id|code|phone|mobile|account|serial|s n|sn|no|number|year|week|op|np)( |$)/.test(key);
      const isBusinessQuantity = /(qty|quantity|units|pieces|items|stock|balance|available)/.test(key);
      const isBusinessFinancial = /(amount|total|sales|revenue|price|cost|expense|paid|payment|value|salary|wage|commission|profit)/.test(key);
      const isBusinessRate = /(discount|rate|percent|margin)/.test(key);
      if (numbers.length >= 2 && numericRatio >= 0.7 && !looksLikeIdentifier &&
          (isBusinessQuantity || isBusinessFinancial || isBusinessRate)) {
        const sum = numbers.reduce((total, value) => total + value, 0);
        const metric = { label, count: numbers.length, sum, average: sum / numbers.length, min: Math.min(...numbers), max: Math.max(...numbers) };
        numericColumns.push(metric);
        if (isBusinessQuantity) businessMetrics.push({ label, kind: "Quantity total", value: sum, format: "number" });
        else if (isBusinessFinancial) businessMetrics.push({ label, kind: "Financial total", value: sum, format: "currency" });
        else if (isBusinessRate) businessMetrics.push({ label, kind: "Rate / percentage total", value: sum, format: "number" });
      } else if (nonEmpty.length && !looksLikeIdentifier &&
          !/^column\s+\d+$/i.test(label) &&
          /^(item|product|category|department|staff|employee|status|payment method|supplier|vendor|branch|service|customer|location|type|description|name)$/i.test(label) &&
          new Set(nonEmpty).size >= 2 && new Set(nonEmpty).size <= Math.min(12, Math.max(4, Math.ceil(bodyRows.length * 0.35)))) {
        const counts = new Map();
        nonEmpty.forEach((value) => counts.set(String(value), (counts.get(String(value)) || 0) + 1));
        const topValues = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
        textColumns.push({ label, count: nonEmpty.length, unique: counts.size, topValues });
      }
    }
    return { dataRows: bodyRows.length, blankCells, numericColumns, textColumns, businessMetrics, domain };
  }, [selected, branchView]);

  const formatDate = (value) => value ? new Date(value).toLocaleString() : "—";
  const headersRow = selected?.headers || [];
  const dataRows = visibleBranchRows;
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

          <section className="space-y-4 rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b8050]">Cross-worksheet analytics</p><h2 className="mt-1 text-xl font-semibold text-[#183b2d]">Consolidated overview</h2><p className="mt-1 text-sm text-slate-500">Combines matching numeric columns across saved worksheets. Different worksheets remain separate unless their column headings match.</p></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Spreadsheets</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{loading ? "—" : consolidated.workbookCount.toLocaleString()}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Worksheets</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{loading ? "—" : consolidated.worksheetCount.toLocaleString()}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Data rows analysed</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{loading ? "—" : consolidated.totalDataRows.toLocaleString()}</p></div>
            </div>
            {consolidated.workbooks.length > 0 && <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{consolidated.workbooks.map((book) => <div key={book.name} className="rounded-xl border border-slate-100 p-3"><p className="truncate text-sm font-semibold text-[#183b2d]">{book.name}</p><p className="mt-1 text-xs text-slate-500">{book.sheets} worksheets · {book.rows.toLocaleString()} imported rows</p></div>)}</div>}
            <div><h3 className="mb-2 font-semibold text-[#183b2d]">Consolidated matching-column totals</h3>{consolidated.metrics.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-3">Matching column</th><th className="px-3 py-3 text-right">Worksheets</th><th className="px-3 py-3 text-right">Values</th><th className="px-3 py-3 text-right">Combined total</th><th className="px-3 py-3 text-right">Average</th></tr></thead><tbody>{consolidated.metrics.map((metric) => <tr key={metric.label} className="border-t border-slate-100"><td className="px-3 py-3 font-medium text-slate-700">{metric.label}</td><td className="px-3 py-3 text-right">{metric.sheetCount}</td><td className="px-3 py-3 text-right tabular-nums">{metric.count.toLocaleString()}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{metric.total.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td className="px-3 py-3 text-right tabular-nums">{metric.average.toLocaleString(undefined,{maximumFractionDigits:2})}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No matching numeric business columns were found across multiple worksheets yet. Individual worksheet analysis remains available below.</p>}</div>
          </section>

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
              <span className="rounded-full bg-[#edf4ed] px-3 py-1.5 text-xs font-semibold text-[#24583b]">{visibleBranchRows.length.toLocaleString()} {selectedBranch === "All branches" ? "data rows" : "branch records"} analysed</span>
            </div>
            {branchView.columnIndex >= 0 && branchView.values.length > 0 && <div className="rounded-xl border border-[#e2e9e2] bg-[#fbfdfb] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-[#183b2d]">Branch view</h3><p className="text-xs text-slate-500">Select a branch to view its records and branch-specific analysis.</p></div><span className="text-xs text-slate-400">{branchView.values.length} branches</span></div>
              <div className="flex flex-wrap gap-2">
                {["All branches", ...branchView.values].map((branch) => <button key={branch} onClick={() => setSelectedBranch(branch)} className={"rounded-lg border px-4 py-2 text-sm font-semibold transition " + (selectedBranch === branch ? "border-[#1d4935] bg-[#1d4935] text-white shadow-sm" : "border-[#dce5dc] bg-white text-[#355544] hover:bg-[#f0f6f0]")}>{branch}</button>)}
              </div>
            </div>}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Numeric columns</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.numericColumns.length}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Blank cells</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.blankCells.toLocaleString()}</p></div>
              <div className="rounded-xl bg-[#f5f8f4] p-4"><p className="text-xs text-slate-500">Text/category columns</p><p className="mt-1 text-2xl font-bold text-[#183b2d]">{analysis.textColumns.length}</p></div>
            </div>
            <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 text-xs font-semibold text-[#24583b]">Detected data type: {analysis.domain}</span><span className="text-xs text-slate-400">Based on worksheet headings; review totals before using them for financial decisions.</span></div>
            {analysis.businessMetrics.length > 0 && <div><h3 className="mb-2 font-semibold text-[#183b2d]">Business KPIs detected automatically</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{analysis.businessMetrics.map((metric) => <div key={metric.label} className="rounded-xl border border-[#dce5dc] bg-[#fbfdfb] p-4"><p className="text-xs text-slate-500">{metric.kind}</p><p className="mt-1 truncate text-sm font-semibold text-[#183b2d]">{metric.label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-[#24583b]">{metric.format === "currency" ? "₦" + metric.value.toLocaleString(undefined,{maximumFractionDigits:2}) : metric.value.toLocaleString(undefined,{maximumFractionDigits:2})}</p></div>)}</div></div>}
            {analysis.numericColumns.length > 0 && <div><h3 className="mb-2 font-semibold text-[#183b2d]">Totals and numeric summaries</h3><div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-3">Column</th><th className="px-3 py-3 text-right">Values</th><th className="px-3 py-3 text-right">Total / Sum</th><th className="px-3 py-3 text-right">Average</th><th className="px-3 py-3 text-right">Minimum</th><th className="px-3 py-3 text-right">Maximum</th></tr></thead><tbody>{analysis.numericColumns.map((item) => <tr key={item.label} className="border-t border-slate-100"><td className="px-3 py-3 font-medium text-slate-700">{item.label}</td><td className="px-3 py-3 text-right tabular-nums">{item.count.toLocaleString()}</td><td className="px-3 py-3 text-right tabular-nums">{item.sum.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td className="px-3 py-3 text-right tabular-nums">{item.average.toLocaleString(undefined,{maximumFractionDigits:2})}</td><td className="px-3 py-3 text-right tabular-nums">{item.min.toLocaleString()}</td><td className="px-3 py-3 text-right tabular-nums">{item.max.toLocaleString()}</td></tr>)}</tbody></table></div></div>}
            {analysis.textColumns.length > 0 && <div><div className="mb-3 flex items-end justify-between"><div><h3 className="font-semibold text-[#183b2d]">Key category breakdowns</h3><p className="mt-1 text-xs text-slate-500">Only recognised business categories with useful, repeatable values are shown.</p></div><span className="text-xs text-slate-400">{analysis.textColumns.length} insights</span></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{analysis.textColumns.slice(0, 6).map((item) => <div key={item.label} className="rounded-xl border border-[#e4ebe4] bg-[#fbfdfb] p-4"><div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3"><p className="truncate text-sm font-semibold text-[#183b2d]">{item.label}</p><span className="text-xs text-slate-400">{item.unique} categories</span></div><div className="mt-3 space-y-2">{item.topValues.map(([value,count]) => <div key={value} className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-slate-600">{value}</span><span className="font-semibold tabular-nums text-slate-700">{count.toLocaleString()}</span></div>)}</div></div>)}</div></div>}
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
                  <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 font-semibold text-[#24583b]">{dataRows.length.toLocaleString()} visible rows</span><span className="rounded-full bg-[#edf4ed] px-3 py-1.5 font-semibold text-[#24583b]">{columnCount} columns</span></div>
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
