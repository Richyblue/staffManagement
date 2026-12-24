import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import AdminSidebar from "../components/Adminsidebar";

const BASE = (process.env.REACT_APP_BASE_URL || "").replace(/\/$/, "");
const GOOGLE_API = BASE + "/api/v1/google-sheets";
const ACCOUNTING_API = BASE + "/api/v1/accounting";
const money = value => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(Number(value || 0));

export default function AccountingWorkbookReview() {
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const [sheets, setSheets] = useState([]);
  const [connectionId, setConnectionId] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedKeys, setSelectedKeys] = useState([]);

  const loadConnections = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await axios.get(GOOGLE_API + "/status", { headers });
      const list = response.data.spreadsheets || [];
      setSheets(list);
      setConnectionId(current => current && list.some(item => String(item.id) === String(current)) ? current : String(list[0]?.id || ""));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load saved workbook connections.");
    } finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { loadConnections(); }, [loadConnections]);

  const runPreview = async () => {
    if (!connectionId) return;
    setBusy(true); setError(""); setNotice(""); setPreview(null); setSelectedKeys([]);
    try {
      const response = await axios.post(ACCOUNTING_API + "/workbook/preview", { connection_id: Number(connectionId) }, { headers });
      setPreview(response.data);
      setNotice("Workbook parsed for review only. No accounting entries have been created.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to parse this workbook. Confirm the backend Phase 9 update is deployed.");
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!loading && connectionId) runPreview();
  // Automatically analyse the initially selected workbook and any newly selected workbook.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId, loading]);

  const rows = preview?.rows || [];
  const eligibleRows = rows.filter(row => row.review_status === "eligible_draft" && row.source_key);
  const commitDrafts = async () => {
    if (!selectedKeys.length || !connectionId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await axios.post(ACCOUNTING_API + "/workbook/commit-drafts", { connection_id: Number(connectionId), source_keys: selectedKeys }, { headers });
      setNotice(response.data.message || "Selected rows were imported as drafts.");
      setSelectedKeys([]);
      await runPreview();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to import selected rows as drafts.");
    } finally { setBusy(false); }
  };
  const filtered = rows.filter(row => {
    const matchesFilter = filter === "all" ||
      (filter === "reconciliation" ? row.reconciliation_only : row.review_status === filter);
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [row.branch_name,row.staff_name,row.description,row.entry_type,row.source_sheet,row.source_cell,row.period_label].some(v => String(v || "").toLowerCase().includes(term));
    return matchesFilter && matchesSearch;
  });
  const counts = {
    total: rows.length,
    reconciliation: rows.filter(row => row.reconciliation_only).length,
    unmatched: rows.filter(row => row.review_status === "branch_unmatched").length,
    noPeriod: rows.filter(row => row.review_status === "no_open_period").length,
    issues: preview?.issue_count || 0
  };

  return <div className="flex min-h-screen bg-[#f4f6f3] text-slate-800">
    <AdminSidebar />
    <main className="min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1600px] space-y-6 p-4 md:p-8">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dce4dc] pb-5">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b8050]">Accounting controls · Phase 8</p><h1 className="mt-2 text-3xl font-semibold text-[#183b2d]">Workbook reconciliation</h1><p className="mt-2 max-w-3xl text-sm text-slate-500">Automatically detect financial worksheet layouts, inspect source references and resolve exceptions before any ledger import.</p></div>
          <div className="flex flex-wrap gap-2"><Link to="/accounting" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">← Accounting dashboard</Link><Link to="/accounting/import" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Generic import</Link></div>
        </header>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

        <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-[#183b2d]">1. Select imported workbook</h2>
          <p className="mt-1 text-xs text-slate-500">The workbook must first be registered and imported through Integrations → Google Sheets. This action reads its saved worksheet snapshots.</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="min-w-[260px] flex-1 text-xs font-semibold text-slate-600">Google Sheets connection
              <select value={connectionId} onChange={e => { setConnectionId(e.target.value); setPreview(null); }} disabled={loading} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm">
                <option value="">Select workbook</option>{sheets.map(item => <option key={item.id} value={item.id}>{item.spreadsheetName || item.spreadsheetId} · {item.worksheetName}</option>)}
              </select>
            </label>
            <button disabled={busy || loading || !connectionId} onClick={runPreview} className="rounded-xl bg-[#1d4935] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Parsing workbook..." : "Parse and reconcile"}</button>
          </div>
          {!loading && !sheets.length && <p className="mt-3 text-sm text-amber-700">No registered Google Sheets workbooks were found. Connect and import the workbook first.</p>}
        </section>

        {preview && <>
          <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-[#183b2d]">Automatic workbook detection</h2><p className="mt-1 text-xs text-slate-500">The system identifies financial headings, columns and worksheet layouts without manual column mapping.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{preview.detections?.length || 0} worksheet(s) detected</span></div>
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{(preview.detections || []).map((item,index)=><div key={item.worksheet+index} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><div className="font-semibold text-slate-800">{item.worksheet}</div><div className="mt-1 text-xs text-slate-600">Method: {item.method?.replaceAll("_"," ")} · Confidence: {item.confidence}</div><div className="mt-1 text-xs text-slate-500">{item.records_detected} records · {item.detected_fields?.join(", ") || "Recognised layout"}</div></div>)}</div>
            <p className="mt-3 text-xs text-slate-500">Workbooks are analysed automatically when selected. Detection does not post entries or silently assume missing values are zero.</p>
          </section>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[["Parsed records",counts.total],["Eligible daily rows",counts.eligible],["Reconciliation-only",counts.reconciliation],["Unmatched branches",counts.unmatched],["Missing open periods",counts.noPeriod],["Parser warnings",counts.issues]].map(([label,value]) => <div key={label} className="rounded-2xl border border-[#dce5dc] bg-white p-4 shadow-sm"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-[#183b2d]">{value}</p></div>)}
          </section>

          <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-[#183b2d]">2. Weekly branch reconciliation</h2>
            <p className="mt-1 text-xs text-slate-500">Company share is calculated once as gross work less commission. BALANCE is a check; collection variance is not profit.</p>
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Week</th><th className="p-3">Branch</th><th className="p-3 text-right">Gross work</th><th className="p-3 text-right">Commission</th><th className="p-3 text-right">Expected share</th><th className="p-3 text-right">BALANCE variance</th><th className="p-3 text-right">Collection variance</th></tr></thead>
              <tbody>{(preview.reconciliation?.weekly || []).map((item,index)=><tr key={item.period_label+"-"+item.branch+"-"+index} className="border-t border-slate-100"><td className="p-3">{item.period_label}</td><td className="p-3">{item.branch}</td><td className="p-3 text-right">{money(item.work)}</td><td className="p-3 text-right">{money(item.commission)}</td><td className="p-3 text-right font-semibold">{money(item.expected_company_share)}</td><td className="p-3 text-right">{item.balance_variance == null ? "Not available" : money(item.balance_variance)}</td><td className="p-3 text-right">{money(item.collection_variance)}</td></tr>)}</tbody>
            </table>{!(preview.reconciliation?.weekly || []).length && <p className="p-3 text-sm text-slate-500">No weekly branch totals were parsed.</p>}</div>
          </section>

          <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold text-[#183b2d]">3. Parsed records and controlled draft selection</h2><p className="mt-1 text-xs text-slate-500">{preview.workbook?.spreadsheet_name || "Workbook"} · {preview.worksheet_count} worksheets · showing up to 1,000 records</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Draft import only — never auto-posted</span></div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_220px]">
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search branch, staff, source cell or description" className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"/>
              <select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white p-2.5 text-sm">
                <option value="all">All records</option><option value="review_required">Review required</option><option value="branch_unmatched">Unmatched branch</option><option value="no_open_period">No open period</option><option value="reconciliation">Reconciliation only</option>
              </select>
            </div>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Select</th><th className="p-3">Date / Period</th><th className="p-3">Branch / Staff</th><th className="p-3">Classification</th><th className="p-3 text-right">Amount</th><th className="p-3">Review status</th><th className="p-3">Source reference</th></tr></thead>
              <tbody>{filtered.map((row,index)=><tr key={row.source_sheet+"-"+row.source_row+"-"+row.source_cell+"-"+index} className="border-t border-slate-100 align-top">
                <td className="p-3">{row.review_status === "eligible_draft" && row.source_key ? <input aria-label={"Select source row "+row.source_row} type="checkbox" checked={selectedKeys.includes(row.source_key)} onChange={e=>setSelectedKeys(current=>e.target.checked?[...current,row.source_key]:current.filter(k=>k!==row.source_key))}/> : <span className="text-slate-300">—</span>}</td><td className="p-3">{row.entry_date || row.period_label || "Date not assigned"}</td><td className="p-3">{row.branch_name || "Branch not identified"}{row.staff_name && <div className="text-xs text-slate-500">{row.staff_name}</div>}</td>
                <td className="p-3"><div>{row.entry_type}</div><div className="max-w-[260px] text-xs text-slate-500">{row.description || "—"}</div></td>
                <td className="p-3 text-right font-semibold tabular-nums">{row.amount == null ? "—" : money(row.amount)}</td>
                <td className="p-3"><span className={row.reconciliation_only ? "text-amber-700" : row.review_status === "branch_unmatched" || row.review_status === "no_open_period" ? "text-rose-700" : "text-slate-600"}>{row.reconciliation_only ? "Reconciliation only" : row.review_status?.replaceAll("_"," ") || "Review required"}</span></td>
                <td className="p-3 text-xs"><div className="font-medium">{row.source_sheet}</div><div className="text-slate-500">Row {row.source_row} · Cell {row.source_cell}</div></td>
              </tr>)}</tbody>
            </table>{!filtered.length && <p className="p-5 text-sm text-slate-500">No records match this filter.</p>}</div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><h2 className="font-semibold text-[#183b2d]">4. Parser warnings and reconciliation checks</h2>{preview.issues?.length ? <ul className="mt-3 space-y-2">{preview.issues.map((item,index)=><li key={index} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><span className="font-semibold uppercase">{item.severity}</span> · {item.message}<div className="mt-1 text-xs text-amber-700">{item.source_sheet} · row {item.source_row} · {item.source_cell}</div></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No parser warnings were returned. This does not mean all source schedules have been reconciled.</p>}</div>
            <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><h2 className="font-semibold text-[#183b2d]">5. Worksheets excluded from the ledger</h2>{preview.ignored_sheets?.length ? <ul className="mt-3 space-y-2">{preview.ignored_sheets.map((item,index)=><li key={index} className="rounded-lg bg-slate-50 p-3 text-sm"><div className="font-semibold text-slate-700">{item.worksheet}</div><p className="mt-1 text-xs text-slate-500">{item.reason}</p></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No excluded worksheets.</p>}</div>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dce5dc] bg-white p-4"><div><p className="font-semibold text-[#183b2d]">Controlled draft import</p><p className="mt-1 text-xs text-slate-500">Only dated, positive daily gross-work and commission rows with a matched branch and open accounting period can be selected. Weekly totals, tips, collections, expenses, BALANCE and staff deductions remain excluded.</p><p className="mt-1 text-xs font-semibold text-slate-600">{selectedKeys.length} selected · {eligibleRows.length} eligible in this preview</p></div><button disabled={busy || !selectedKeys.length} onClick={commitDrafts} className="rounded-xl bg-[#1d4935] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Importing..." : "Import selected as drafts"}</button></div><p className="text-xs leading-5 text-slate-500">{preview.notice} Imported records remain drafts until separately reviewed and posted by an administrator.</p>
        </>}
      </div>
    </main>
  </div>;
}
