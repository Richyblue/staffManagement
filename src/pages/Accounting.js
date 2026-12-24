import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdminSidebar from "../components/Adminsidebar";
import { Link } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend, Filler } from "chart.js";
ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend, Filler);

const API_ROOT = (process.env.REACT_APP_BASE_URL || "").replace(/\/$/, "") + "/api/v1/accounting";
const TYPES = [
  ["service_work", "Gross service work"], ["staff_commission", "Staff commission"],
  ["staff_tip", "Staff tip"], ["collection", "Actual collection"],
  ["branch_expense", "Branch expense"], ["shared_overhead", "Shared overhead"],
  ["staff_deduction", "Staff deduction"], ["staff_tip_payout", "Staff tip payout"],
  ["adjustment", "Adjustment"]
];
const money = value => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(Number(value || 0));
const today = () => new Date().toISOString().slice(0, 10);

function Accounting({ embedded = false }) {
  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ Authorization: "Bearer " + token }), [token]);
  const [branches, setBranches] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState(null);
  const [sourceAnalysis, setSourceAnalysis] = useState(null);
  const [sourceLoading, setSourceLoading] = useState(true);
  const [sourceError, setSourceError] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showEntry, setShowEntry] = useState(false);
  const [showPeriod, setShowPeriod] = useState(false);
  const [entryForm, setEntryForm] = useState({ entry_date: today(), branch_id: "", staff_id: "", entry_type: "service_work", amount: "", payment_method: "", description: "" });
  const [periodForm, setPeriodForm] = useState({ period_start: today(), period_end: today(), notes: "" });

  const request = useCallback((method, path, data) => axios({ method, url: API_ROOT + path, data, headers }), [headers]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams();
      if (periodId) params.set("period_id", periodId);
      if (branchId) params.set("branch_id", branchId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const [b, p, e, s] = await Promise.all([
        request("get", "/branches"), request("get", "/periods"),
        request("get", "/entries?" + params.toString() + (status ? (params.toString() ? "&" : "") + "status=" + status : "") + "&limit=250"),
        request("get", "/reports/summary?" + params.toString())
      ]);
      setBranches(b.data.data || []); setPeriods(p.data.data || []);
      setEntries(e.data.data || []); setSummary(s.data || null);
      setEntryForm(current => ({ ...current, branch_id: current.branch_id || String((b.data.data || [])[0]?.id || "") }));
      setPeriodId(current => current || String((p.data.data || []).find(x => x.status === "open")?.id || ""));
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load accounting data. Confirm the accounting SQL migration has been applied and the API is deployed.");
    } finally { setLoading(false); }
  }, [request, periodId, branchId, from, to, status]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let active = true;
    const loadSourceAnalysis = async () => {
      setSourceLoading(true);
      setSourceError("");
      try {
        const response = await request("get", "/workbook/auto-analysis");
        if (active) setSourceAnalysis(response.data || null);
      } catch (err) {
        if (active) setSourceError(err?.response?.data?.message || "Unable to automatically load imported spreadsheet data.");
      } finally {
        if (active) setSourceLoading(false);
      }
    };
    loadSourceAnalysis();
    return () => { active = false; };
  }, [request]);



  const totals = summary?.totals || {};
  const selectedPeriod = periods.find(p => String(p.id) === String(periodId));
  const weeklyRows = sourceAnalysis?.reconciliation?.weekly || [];
  const weekLabels = [...new Set(weeklyRows.map(row => row.period_label))];
  const branchNames = [...new Set(weeklyRows.map(row => row.branch))];
  const [selectedWeek, setSelectedWeek] = useState("all");
  const [selectedSourceBranch, setSelectedSourceBranch] = useState("all");
  const [selectedWorksheet, setSelectedWorksheet] = useState("all");
  const worksheetNames = sourceAnalysis?.worksheet_names || [...new Set(weeklyRows.map(row => row.source_sheet).filter(Boolean))];
  const selectedSheetDetection = (sourceAnalysis?.detections || []).find(item => item.worksheet === selectedWorksheet);
  const selectedSheetIgnored = (sourceAnalysis?.ignored_sheets || []).find(item => item.worksheet === selectedWorksheet);
  const filteredWeeklyRows = weeklyRows.filter(row =>
    (selectedWeek === "all" || row.period_label === selectedWeek) &&
    (selectedSourceBranch === "all" || row.branch === selectedSourceBranch) &&
    (selectedWorksheet === "all" || row.source_sheet === selectedWorksheet)
  );
  const filteredWeekLabels = [...new Set(filteredWeeklyRows.map(row => row.period_label))];
  const filteredBranchNames = [...new Set(filteredWeeklyRows.map(row => row.branch))];
  const sourceTotals = filteredWeeklyRows.reduce((a,r) => ({work:a.work+Number(r.work||0),commission:a.commission+Number(r.commission||0),share:a.share+Number(r.expected_company_share||0),collections:a.collections+Number(r.collections||0),tips:a.tips+Number(r.tips||0),expenses:a.expenses+(r.expenses==null?0:Number(r.expenses||0)),expenseKnown:a.expenseKnown||r.expenses!=null}),{work:0,commission:0,share:0,collections:0,tips:0,expenses:0,expenseKnown:false});
  const branchTotals = filteredBranchNames.map(name => { const rows=filteredWeeklyRows.filter(r=>r.branch===name); return {name,work:rows.reduce((s,r)=>s+Number(r.work||0),0),commission:rows.reduce((s,r)=>s+Number(r.commission||0),0),share:rows.reduce((s,r)=>s+Number(r.expected_company_share||0),0),collections:rows.reduce((s,r)=>s+Number(r.collections||0),0),expenses:rows.filter(r=>r.expenses!=null).reduce((s,r)=>s+Number(r.expenses||0),0)}; });
  const fmtAxis = v => "₦"+Number(v||0).toLocaleString("en-NG",{notation:"compact",maximumFractionDigits:1});
  const weeklyChartData = {labels:filteredWeekLabels,datasets:filteredBranchNames.map((name,i)=>({label:name,data:filteredWeekLabels.map(w=>filteredWeeklyRows.filter(r=>r.period_label===w&&r.branch===name).reduce((s,r)=>s+Number(r.expected_company_share||0),0)),backgroundColor:["#173f31","#b69a63","#718b7b"][i%3],borderRadius:6}))};
  const workTrendData = {labels:filteredWeekLabels,datasets:[{label:"Gross work",data:filteredWeekLabels.map(w=>filteredWeeklyRows.filter(r=>r.period_label===w).reduce((s,r)=>s+Number(r.work||0),0)),borderColor:"#173f31",backgroundColor:"rgba(23,63,49,.10)",fill:true,tension:.35},{label:"Company share",data:filteredWeekLabels.map(w=>filteredWeeklyRows.filter(r=>r.period_label===w).reduce((s,r)=>s+Number(r.expected_company_share||0),0)),borderColor:"#b69a63",tension:.35}]};
  const chartOptions={responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:7,color:"#64748b",font:{size:11}}},tooltip:{callbacks:{label:ctx=>ctx.dataset.label+": "+money(ctx.raw)}}},scales:{x:{grid:{display:false},ticks:{color:"#64748b"}},y:{grid:{color:"#edf1ed"},ticks:{color:"#64748b",callback:fmtAxis}}}};

  const fmtDate = value => value ? new Date(value + "T00:00:00").toLocaleDateString() : "—";
  const action = async (label, path, method = "post", data = {}) => {
    setBusy(true); setError(""); setNotice("");
    try { const response = await request(method, path, data); setNotice(response.data.message || label); await load(); }
    catch (err) { setError(err?.response?.data?.message || label + " failed."); }
    finally { setBusy(false); }
  };
  const submitEntry = async event => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload = { ...entryForm, branch_id: Number(entryForm.branch_id), amount: Number(entryForm.amount), staff_id: entryForm.staff_id ? Number(entryForm.staff_id) : null };
      const response = await request("post", "/entries", payload);
      setNotice(response.data.message || "Entry saved as draft."); setShowEntry(false);
      setEntryForm(current => ({ ...current, amount: "", staff_id: "", description: "" })); await load();
    } catch (err) { setError(err?.response?.data?.message || "Unable to save entry."); }
    finally { setBusy(false); }
  };
  const submitPeriod = async event => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await request("post", "/periods", periodForm);
      setNotice(response.data.message || "Period created."); setShowPeriod(false); await load();
      if (response.data.data?.id) setPeriodId(String(response.data.data.id));
    } catch (err) { setError(err?.response?.data?.message || "Unable to create period."); }
    finally { setBusy(false); }
  };

  return <div className={embedded ? "w-full bg-[#f5f7f4] text-slate-800" : "flex min-h-screen bg-[#f4f6f3] text-slate-800"}>
    {!embedded && <AdminSidebar />}
    <main className="min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[1600px] space-y-6 p-4 md:p-8">
        <header className="flex flex-col justify-between gap-4 border-b border-[#dce4dc] pb-6 md:flex-row md:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9b8050]">Finance & controls</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#183b2d] md:text-4xl">Accounting</h1><p className="mt-2 text-sm text-slate-500">Branch performance, company share, verified collections and controlled ledger entries.</p></div>
          <div className="flex flex-wrap gap-2"><Link to="/accounting/audit-trail" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Audit trail</Link><Link to="/accounting/staff-tips" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Staff tips & payouts</Link><Link to="/accounting/import" className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Import spreadsheet</Link><Link to="/accounting/workbook-review" className="rounded-xl border border-[#1d4935] bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">Automatic spreadsheet analysis</Link><button onClick={load} disabled={loading} className="rounded-xl border border-[#cbd8cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#234735]">Refresh</button><button onClick={() => setShowPeriod(true)} className="rounded-xl border border-[#1d4935] px-4 py-2.5 text-sm font-semibold text-[#1d4935]">New period</button><button onClick={() => setShowEntry(true)} className="rounded-xl bg-[#1d4935] px-4 py-2.5 text-sm font-semibold text-white">＋ Add entry</button></div>
        </header>

        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#a88b56]">Executive performance report</p><h2 className="mt-1 text-2xl font-semibold text-[#173f31]">Business performance overview</h2><p className="mt-1 text-sm text-slate-500">Weekly financial performance across Lekki, Surulere and VGC, using the Excel reporting structure.</p></div><div className="flex items-center gap-2"><span className="rounded-full border border-[#d9e3da] bg-white px-3 py-1.5 text-xs font-semibold text-[#345b47]">{sourceLoading?"Updating…":sourceAnalysis?.has_data?"Workbook connected":"Awaiting workbook"}</span><button onClick={()=>{setSourceLoading(true);request("get","/workbook/auto-analysis").then(r=>setSourceAnalysis(r.data||null)).catch(e=>setSourceError(e?.response?.data?.message||"Unable to refresh workbook analysis.")).finally(()=>setSourceLoading(false));}} className="rounded-xl border border-[#d5dfd6] bg-white px-3 py-1.5 text-xs font-semibold text-[#234735]">Refresh</button></div></div>
          {sourceError&&<div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{sourceError}</div>}
          <div className="rounded-2xl border border-[#e1e7e1] bg-white p-4 shadow-[0_8px_28px_rgba(21,52,37,.04)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold tracking-[.16em] text-[#a88b56]">REPORT FILTERS</p><h3 className="text-sm font-semibold text-[#173f31]">Filter performance by sheet, week and branch</h3></div><button type="button" onClick={()=>{setSelectedWeek("all");setSelectedSourceBranch("all");setSelectedWorksheet("all");}} className="rounded-lg border border-[#d5dfd6] px-3 py-2 text-xs font-semibold text-[#345b47]">Clear filters</button></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Worksheet / sheet</span><select value={selectedWorksheet} onChange={e=>setSelectedWorksheet(e.target.value)} className="w-full rounded-xl border border-[#dce5dc] bg-[#fbfcfa] px-3 py-2.5 text-sm text-[#173f31] outline-none focus:border-[#8da995]"><option value="all">All sheets</option>{worksheetNames.map(sheet=><option key={sheet} value={sheet}>{sheet}</option>)}</select></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Reporting week</span><select value={selectedWeek} onChange={e=>setSelectedWeek(e.target.value)} className="w-full rounded-xl border border-[#dce5dc] bg-[#fbfcfa] px-3 py-2.5 text-sm text-[#173f31] outline-none focus:border-[#8da995]"><option value="all">All weeks</option>{weekLabels.map(week=><option key={week} value={week}>{week.replace(/_/g," ")}</option>)}</select></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Branch</span><select value={selectedSourceBranch} onChange={e=>setSelectedSourceBranch(e.target.value)} className="w-full rounded-xl border border-[#dce5dc] bg-[#fbfcfa] px-3 py-2.5 text-sm text-[#173f31] outline-none focus:border-[#8da995]"><option value="all">All branches</option>{branchNames.map(branch=><option key={branch} value={branch}>{branch}</option>)}</select></label>
            </div>
            <p className="mt-2 text-xs text-slate-400">Showing {filteredWeeklyRows.length} branch-week record(s) · {selectedWorksheet==="all"?"All sheets":selectedWorksheet} · {selectedWeek==="all"?"All reporting weeks":selectedWeek} · {selectedSourceBranch==="all"?"All branches":selectedSourceBranch}</p>
            {selectedWorksheet!=="all" && <div className="mt-3 rounded-xl bg-[#f5f8f4] p-3 text-xs text-slate-600">
              <p className="font-semibold text-[#173f31]">{selectedWorksheet}</p>
              {selectedSheetDetection ? <p className="mt-1">Detected using {selectedSheetDetection.method} · {selectedSheetDetection.confidence} confidence · {selectedSheetDetection.records_detected} records identified. {filteredWeeklyRows.length ? "Weekly financial records are available for this sheet." : "This sheet has no weekly P&L rows; it is not forced into the weekly financial totals."}</p> : <p className="mt-1">{selectedSheetIgnored?.reason || "This worksheet was imported, but its financial structure was not confidently identified. Review its source rows before using it in financial totals."}</p>}
            </div>}
          </div>

          {!sourceLoading&&!sourceAnalysis?.has_data?<div className="rounded-2xl border border-dashed border-[#cbd8cd] bg-white p-8 text-center"><h3 className="font-semibold text-[#173f31]">No imported workbook data available</h3><p className="mt-2 text-sm text-slate-500">{sourceAnalysis?.notice||"Connect Google Sheets and import the Excel reporting workbook."}</p><Link to="/integrations" className="mt-4 inline-flex rounded-xl bg-[#173f31] px-4 py-2 text-sm font-semibold text-white">Open spreadsheet integrations</Link></div>:
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["TOTAL GROSS WORK",sourceTotals.work,"Total recorded service work"],["STAFF COMMISSION",sourceTotals.commission,"Staff earnings deducted once"],["COMPANY SHARE",sourceTotals.share,"Gross work less commission"],["ACTUAL COLLECTIONS",sourceTotals.collections,"Receipts recorded in workbook"]].map(([label,value,note])=><div key={label} className="relative overflow-hidden rounded-2xl border border-[#e1e7e1] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><div className="absolute left-0 top-0 h-full w-1 bg-[#b69a63]"/><p className="text-[10px] font-bold tracking-[.16em] text-slate-500">{label}</p><p className="mt-3 text-2xl font-semibold text-[#173f31]">{sourceLoading?"—":money(value)}</p><p className="mt-1 text-xs text-slate-400">{note}</p></div>)}</div>
            <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
              <div className="rounded-2xl border border-[#e1e7e1] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><p className="text-[10px] font-bold tracking-[.16em] text-[#a88b56]">WEEKLY PERFORMANCE</p><h3 className="mt-1 text-lg font-semibold text-[#173f31]">Gross work vs company share</h3><p className="text-xs text-slate-400">Trend across populated reporting weeks</p><div className="mt-4 h-[280px]">{filteredWeekLabels.length?<Line data={workTrendData} options={chartOptions}/>:<div className="flex h-full items-center justify-center text-sm text-slate-400">No weekly totals detected yet.</div>}</div></div>
              <div className="rounded-2xl border border-[#e1e7e1] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><p className="text-[10px] font-bold tracking-[.16em] text-[#a88b56]">BRANCH COMPARISON</p><h3 className="mt-1 text-lg font-semibold text-[#173f31]">Company share by week</h3><p className="text-xs text-slate-400">Lekki · Surulere · VGC</p><div className="mt-4 h-[280px]">{filteredWeekLabels.length?<Bar data={weeklyChartData} options={chartOptions}/>:<div className="flex h-full items-center justify-center text-sm text-slate-400">No branch weekly totals detected yet.</div>}</div></div>
            </div>
            <div className="rounded-2xl border border-[#e1e7e1] bg-white p-5 shadow-[0_8px_28px_rgba(21,52,37,.05)]"><p className="text-[10px] font-bold tracking-[.16em] text-[#a88b56]">BRANCH SCORECARD</p><h3 className="mt-1 text-lg font-semibold text-[#173f31]">Branch-by-branch financial breakdown</h3><p className="mt-1 text-xs text-slate-400">Totals for the selected reporting filters</p><div className="mt-4 grid gap-3 lg:grid-cols-3">{branchTotals.map((b,i)=><div key={b.name} className="rounded-xl border border-[#e7ece7] bg-[#fbfcfa] p-4"><div className="flex items-center justify-between"><h4 className="font-semibold text-[#173f31]">{b.name}</h4><span className="rounded-full bg-[#edf3ee] px-2 py-1 text-[10px] font-semibold text-[#42664f]">BRANCH {i+1}</span></div><p className="mt-4 text-[10px] font-bold tracking-wider text-slate-400">COMPANY SHARE</p><p className="mt-1 text-xl font-semibold text-[#173f31]">{money(b.share)}</p><div className="mt-4 space-y-2 border-t border-[#e8ede8] pt-3 text-xs">{[["Gross work",b.work],["Staff commission",b.commission],["Collections",b.collections],["Recorded expenses",b.expenses]].map(([label,v])=><div key={label} className="flex justify-between"><span className="text-slate-500">{label}</span><strong>{money(v)}</strong></div>)}</div></div>)}</div></div>
            <div className="overflow-hidden rounded-2xl border border-[#e1e7e1] bg-white shadow-[0_8px_28px_rgba(21,52,37,.05)]"><div className="p-5"><p className="text-[10px] font-bold tracking-[.16em] text-[#a88b56]">WEEKLY MANAGEMENT REPORT</p><h3 className="mt-1 text-lg font-semibold text-[#173f31]">Branch performance by reporting week</h3></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead className="bg-[#f3f6f2] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="p-3 text-left">Worksheet</th><th className="p-3 text-left">Week</th><th className="p-3 text-left">Branch</th><th className="p-3 text-right">Gross work</th><th className="p-3 text-right">Commission</th><th className="p-3 text-right">Company share</th><th className="p-3 text-right">Collections</th><th className="p-3 text-right">Variance</th></tr></thead><tbody>{filteredWeeklyRows.map((r,i)=><tr key={r.period_label+r.branch+i} className="border-t border-[#edf1ed]"><td className="p-3 text-xs text-slate-500">{r.source_sheet||"—"}</td><td className="p-3 font-medium text-[#173f31]">{r.period_label}</td><td className="p-3">{r.branch}</td><td className="p-3 text-right tabular-nums">{money(r.work)}</td><td className="p-3 text-right tabular-nums">{money(r.commission)}</td><td className="p-3 text-right font-semibold tabular-nums">{money(r.expected_company_share)}</td><td className="p-3 text-right tabular-nums">{r.collections?money(r.collections):"—"}</td><td className={"p-3 text-right font-semibold tabular-nums "+(Math.abs(Number(r.collection_variance||0))>.01?"text-amber-700":"text-emerald-700")}>{r.collections?money(r.collection_variance):"—"}</td></tr>)}</tbody></table></div></div>
            <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-[#e1e7e1] bg-white p-4"><p className="text-xs text-slate-500">Staff tips recorded</p><p className="mt-2 text-lg font-semibold text-[#173f31]">{sourceTotals.tips?money(sourceTotals.tips):"Not separately recorded"}</p></div><div className="rounded-xl border border-[#e1e7e1] bg-white p-4"><p className="text-xs text-slate-500">Recorded branch expenses</p><p className="mt-2 text-lg font-semibold text-[#173f31]">{sourceTotals.expenseKnown?money(sourceTotals.expenses):"Not fully recorded"}</p></div><div className="rounded-xl border border-[#e1e7e1] bg-white p-4"><p className="text-xs text-slate-500">Reconciliation exceptions</p><p className="mt-2 text-lg font-semibold text-amber-700">{sourceAnalysis?.reconciliation?.issues?.length||0}</p></div></div>
            <p className="rounded-xl border border-[#e6dfce] bg-[#fbf8f0] p-3 text-xs leading-5 text-[#756447]">Reporting integrity: tips are staff entitlements and excluded from company share. Collection variance is a reconciliation difference, not profit. Operating profit is not finalised while expense schedules remain incomplete. Do not add daily and weekly totals together.</p>
          </>}
        </section>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}



        <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold text-[#183b2d]">Ledger filters & controls</h2><p className="text-xs text-slate-500">Summary figures include posted entries only.</p></div><button onClick={() => { setPeriodId(""); setBranchId(""); setFrom(""); setTo(""); setStatus(""); }} className="text-sm font-semibold text-[#1d4935]">Clear filters</button></div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className="text-xs font-semibold text-slate-500">Accounting period<select value={periodId} onChange={e => setPeriodId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">All periods</option>{periods.map(p => <option key={p.id} value={p.id}>{fmtDate(p.period_start)} – {fmtDate(p.period_end)} ({p.status})</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-500">Branch<select value={branchId} onChange={e => setBranchId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">All branches</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-slate-500">From date<input type="date" value={from} onChange={e => setFrom(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
            <label className="text-xs font-semibold text-slate-500">To date<input type="date" value={to} onChange={e => setTo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" /></label>
            <label className="text-xs font-semibold text-slate-500">Entry status<select value={status} onChange={e => setStatus(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"><option value="">All statuses</option><option value="draft">Draft</option><option value="posted">Posted</option><option value="void">Void</option></select></label>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><h2 className="font-semibold text-[#183b2d]">Ledger balances & staff entitlements</h2><div className="mt-4 grid grid-cols-2 gap-3">
            {[["Actual collections", totals.collections],["Collection variance", totals.collection_variance],["Staff tips", totals.staff_tips],["Tips paid out", totals.staff_tip_payouts],["Staff deductions", totals.staff_deductions],["Branch expenses", totals.branch_expenses],["Shared overhead", totals.shared_overhead]].map(([label,value]) => <div key={label} className="rounded-xl bg-[#f5f8f4] p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-semibold text-[#183b2d]">{money(value)}</p></div>)}
          </div><p className="mt-3 text-xs leading-5 text-slate-500">Tips and staff deductions are separate from company share. Collection variance is a reconciliation difference, not automatically profit.</p></div>
          <div className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-[#183b2d]">Branch contribution</h2><span className="text-xs text-slate-400">Company share less direct branch expenses</span></div>
            <div className="mt-4 space-y-3">{(summary?.branches || []).length ? summary.branches.map(item => <div key={item.branch?.id} className="rounded-xl bg-[#f5f8f4] p-3"><div className="flex justify-between gap-2"><span className="font-semibold text-[#183b2d]">{item.branch?.name || "Branch"}</span><span className="font-bold text-[#183b2d]">{money(item.operating_contribution_before_overhead)}</span></div><div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500"><span>Gross: {money(item.gross_work)}</span><span>Commission: {money(item.staff_commission)}</span><span>Share: {money(item.company_share)}</span><span>Expenses: {money(item.branch_expenses)}</span></div></div>) : <p className="text-sm text-slate-500">No posted branch entries for this filter.</p>}</div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-[#183b2d]">Accounting period administration</h2><p className="text-xs text-slate-500">Entries can only be created in an open period covering their date.</p></div>{selectedPeriod?.status === "open" && <button disabled={busy} onClick={() => { if (window.confirm("Close this accounting period? New entries will no longer be accepted for its dates.")) action("Period closed.", "/periods/" + selectedPeriod.id + "/close"); }} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800 disabled:opacity-50">Close selected period</button>}</div>
          <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Period</th><th className="p-3">Status</th><th className="p-3">Notes</th><th className="p-3">Created</th></tr></thead><tbody>{periods.map(p => <tr key={p.id} className="border-t border-slate-100"><td className="p-3 font-medium">{fmtDate(p.period_start)} – {fmtDate(p.period_end)}</td><td className="p-3"><span className={p.status === "open" ? "rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700" : "rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600"}>{p.status}</span></td><td className="p-3">{p.notes || "—"}</td><td className="p-3">{p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}</td></tr>)}</tbody></table>{!periods.length && <p className="p-4 text-sm text-slate-500">No accounting periods created yet.</p>}</div>
        </section>

        <section className="rounded-2xl border border-[#dce5dc] bg-white p-5 shadow-sm">
          <div className="mb-4"><h2 className="text-lg font-semibold text-[#183b2d]">Ledger posting controls</h2><p className="text-xs text-slate-500">New entries are saved as drafts. Posting is a separate controlled action.</p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Branch</th><th className="p-3">Entry type</th><th className="p-3">Description</th><th className="p-3 text-right">Amount</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{entries.map(entry => <tr key={entry.id} className="border-t border-slate-100"><td className="p-3">{fmtDate(entry.entry_date)}</td><td className="p-3">{entry.branch?.name || "—"}</td><td className="p-3">{TYPES.find(t => t[0] === entry.entry_type)?.[1] || entry.entry_type}</td><td className="max-w-[240px] truncate p-3">{entry.description || "—"}</td><td className="p-3 text-right font-semibold tabular-nums">{money(entry.amount)}</td><td className="p-3">{entry.status}</td><td className="p-3">{entry.status === "draft" ? <button disabled={busy} onClick={() => action("Entry posted.", "/entries/" + entry.id + "/post")} className="mr-2 rounded-lg bg-[#1d4935] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Post</button> : entry.status === "posted" ? <button disabled={busy} onClick={() => { const reason = window.prompt("Enter the reason for voiding this posted entry (minimum 5 characters):"); if (reason) action("Entry voided.", "/entries/" + entry.id + "/void", "post", { reason }); }} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">Void</button> : "—"}</td></tr>)}</tbody></table>{!entries.length && <p className="p-4 text-sm text-slate-500">No entries match the selected filters.</p>}</div>
        </section>
        <p className="text-xs leading-5 text-slate-400">{summary?.basis || "Financial summaries are based on posted entries only."}</p>
      </div>
    </main>

    {showEntry && <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"><form onSubmit={submitEntry} className="my-8 w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold text-[#183b2d]">Add ledger entry</h2><button type="button" onClick={() => setShowEntry(false)} className="text-slate-400">✕</button></div><p className="text-xs text-slate-500">The entry will be saved as a draft and will not affect reports until posted.</p><div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">Entry date<input required type="date" value={entryForm.entry_date} onChange={e => setEntryForm({...entryForm,entry_date:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Branch<select required value={entryForm.branch_id} onChange={e => setEntryForm({...entryForm,branch_id:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"><option value="">Select branch</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Entry type<select value={entryForm.entry_type} onChange={e => setEntryForm({...entryForm,entry_type:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm">{TYPES.map(t => <option key={t[0]} value={t[0]}>{t[1]}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Amount (₦)<input required min="0.01" step="0.01" type="number" value={entryForm.amount} onChange={e => setEntryForm({...entryForm,amount:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Staff ID (optional)<input type="number" min="1" value={entryForm.staff_id} onChange={e => setEntryForm({...entryForm,staff_id:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600">Payment method<input value={entryForm.payment_method} onChange={e => setEntryForm({...entryForm,payment_method:e.target.value})} placeholder="Cash, transfer, POS..." className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>
      <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Description<input value={entryForm.description} onChange={e => setEntryForm({...entryForm,description:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label>
    </div><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowEntry(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button disabled={busy} className="rounded-lg bg-[#1d4935] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : "Save draft"}</button></div></form></div>}

    {showPeriod && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={submitPeriod} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold text-[#183b2d]">Create accounting period</h2><button type="button" onClick={() => setShowPeriod(false)} className="text-slate-400">✕</button></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Start date<input required type="date" value={periodForm.period_start} onChange={e => setPeriodForm({...periodForm,period_start:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-600">End date<input required min={periodForm.period_start} type="date" value={periodForm.period_end} onChange={e => setPeriodForm({...periodForm,period_end:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Notes<input value={periodForm.notes} onChange={e => setPeriodForm({...periodForm,notes:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm" /></label></div><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowPeriod(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button disabled={busy} className="rounded-lg bg-[#1d4935] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Creating..." : "Create period"}</button></div></form></div>}
  </div>;
}

export default Accounting;
